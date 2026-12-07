using Microsoft.EntityFrameworkCore;
using SmartHomeServer.Classes;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SmartHomeServer.services.Assistant
{
    public record ExecResult(bool Ok, string Message);

    // Runs an already-approved (or auto-approved low risk) action. It re-checks everything first:
    // role, fresh snapshot / DB, and that the risk did not grow since the user saw the card.
    public class ActionExecutor
    {
        private readonly MyDbContext _db;
        private readonly HomeGateway _home;
        private readonly DbActionChecker _checker;
        private readonly ILogger<ActionExecutor> _logger;

        public ActionExecutor(MyDbContext db, HomeGateway home, DbActionChecker checker, ILogger<ActionExecutor> logger)
        {
            _db = db; _home = home; _checker = checker; _logger = logger;
        }

        public async Task<ExecResult> ExecuteAsync(Guid userId, bool isPro, ProposedAction action, Risk approvedRisk, CancellationToken ct)
        {
            var result = await RunAsync(userId, isPro, action, approvedRisk, ct);
            _logger.LogInformation("Assistant action {Outcome}: user={UserId} tool={Tool} risk={Risk}",
                result.Ok ? "executed" : "failed", userId, action.Tool, approvedRisk);
            return result;
        }

        private async Task<ExecResult> RunAsync(Guid userId, bool isPro, ProposedAction action, Risk approvedRisk, CancellationToken ct)
        {
            if (AssistantPolicy.Tools[action.Tool].ProOnly && !isPro)
                return new(false, "This needs a Pro account.");

            HomeSnapshot? snap = null;
            bool needsHouse = ActionValidator.NeedsSnapshot(action) || action is RunScenarioAction or SetScenarioEnabledAction;
            if (needsHouse)
            {
                snap = await _home.GetSnapshotAsync(userId, ct);
                if (snap == null && ActionValidator.NeedsSnapshot(action)) return new(false, "The home is not connected.");
            }

            var v = ActionValidator.Validate(action, snap, IsraelTime.Now());
            if (v.Error != null) return new(false, "No longer valid: " + v.Error);
            var checkedRisk = await _checker.CheckAsync(userId, v.Action!, v.Risk, snap, ct);
            if (checkedRisk.Error != null) return new(false, "No longer valid: " + checkedRisk.Error);
            if (checkedRisk.Risk > approvedRisk) return new(false, "The situation changed and this now needs a higher level of approval. Please ask again.");

            try
            {
                return v.Action switch
                {
                    SetDeviceAction a => await SetDevice(userId, a, snap!, ct),
                    SetDevicesByTypeAction a => await SetByType(userId, a, snap!, ct),
                    CreateScheduleAction a => await CreateSchedule(userId, a, ct),
                    DeleteScheduleAction a => await DeleteSchedule(userId, a, ct),
                    CreateScenarioAction a => await CreateScenario(userId, a, ct),
                    SetScenarioEnabledAction a => await SetEnabled(userId, a, ct),
                    RunScenarioAction a => await RunScenario(userId, a, ct),
                    DeleteScenarioAction a => await DeleteScenario(userId, a, ct),
                    _ => new ExecResult(false, "Unknown action."),
                };
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
            catch (Exception ex)
            {
                _logger.LogError("Assistant action crashed: tool={Tool} {Type}", action.Tool, ex.GetType().Name);
                return new(false, "Something went wrong while running the action.");
            }
        }

        // ---------- devices ----------

        private static Actuator Merge(Actuator d, bool? isOn, Dictionary<string, string> status)
        {
            var merged = new Dictionary<string, string>(d.Status);
            foreach (var (k, v) in status) merged[k] = v;
            return new Actuator { Id = d.Id, Name = d.Name, Room = d.Room, IsOn = isOn ?? d.IsOn, Status = merged };
        }

        private async Task<ExecResult> SetDevice(Guid userId, SetDeviceAction a, HomeSnapshot snap, CancellationToken ct)
        {
            var full = Merge(ActionValidator.FindDevice(snap, a.DeviceId)!, a.IsOn, a.Status);
            await _home.BroadcastAsync(userId, "ReceiveDataChangeNotification", Operation.Update, DeviceType.Actuator.ToString(), full);
            return await Verify(userId, new[] { a.DeviceId }, a.IsOn, a.Status, ct);
        }

        private async Task<ExecResult> SetByType(Guid userId, SetDevicesByTypeAction a, HomeSnapshot snap, CancellationToken ct)
        {
            var ids = ActionValidator.DevicesOfType(snap, a.DeviceType).Select(d => d.Id).ToArray();
            await _home.BroadcastAsync(userId, "RecieveActuatorChangeAll", a.DeviceType, a.IsOn, a.Status.Count > 0 ? a.Status : null);
            return await Verify(userId, ids, a.IsOn, a.Status, ct);
        }

        private async Task<ExecResult> Verify(Guid userId, string[] ids, bool? isOn, Dictionary<string, string> status, CancellationToken ct)
        {
            await Task.Delay(400, ct);
            var after = await _home.GetSnapshotAsync(userId, ct);
            const string unconfirmed = "Command sent, but the home did not confirm the new state.";
            if (after == null) return new(true, unconfirmed);
            foreach (var id in ids)
            {
                var d = ActionValidator.FindDevice(after, id);
                if (d == null) return new(true, unconfirmed);
                if (isOn != null && d.IsOn != isOn) return new(true, unconfirmed);
                foreach (var (k, v) in status)
                    if (!d.Status.TryGetValue(k, out var cur) || !Same(cur, v)) return new(true, unconfirmed);
            }
            return new(true, "Done. The home confirmed the new state.");
        }

        private static bool Same(string a, string b) =>
            string.Equals(a.Trim(), b.Trim(), StringComparison.OrdinalIgnoreCase) ||
            (double.TryParse(a, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var x) &&
             double.TryParse(b, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var y) && x == y);

        // ---------- schedules ----------

        private async Task<ExecResult> CreateSchedule(Guid userId, CreateScheduleAction a, CancellationToken ct)
        {
            _db.Scheduledtasks.Add(new Scheduledtask
            {
                Name = a.Name, UserId = userId, StartTime = a.StartTime, Recurrence = a.Recurrence, RecurrenceDay = a.RecurrenceDay,
                Target = a.Target, DeviceId = a.DeviceId, DeviceType = a.DeviceType, IsOn = a.IsOn,
                Payload = a.IsOn && a.Status.Count > 0 ? JsonSerializer.Serialize(a.Status) : null,
            });
            await _db.SaveChangesAsync(ct);
            return new(true, "Schedule created.");
        }

        private async Task<ExecResult> DeleteSchedule(Guid userId, DeleteScheduleAction a, CancellationToken ct)
        {
            var t = await _db.Scheduledtasks.FirstOrDefaultAsync(x => x.Id == a.Id && x.UserId == userId, ct);
            if (t == null) return new(false, "The schedule no longer exists.");
            _db.Scheduledtasks.Remove(t);
            await _db.SaveChangesAsync(ct);
            return new(true, "Schedule deleted.");
        }

        // ---------- scenarios ----------

        private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

        private async Task<ExecResult> CreateScenario(Guid userId, CreateScenarioAction a, CancellationToken ct)
        {
            var definition = JsonSerializer.Serialize(new { trigger = a.Trigger, conditions = a.Conditions, actions = a.Actions }, Web);
            if (definition.Length > 8000) return new(false, "The scenario is too large.");
            _db.Scenarios.Add(new Scenario { UserId = userId, Name = a.Name, Icon = a.Icon, IsEnabled = true, Definition = definition });
            await _db.SaveChangesAsync(ct);
            await _home.NotifyHouseAsync(userId, "ScenariosChanged");
            return new(true, "Scenario created and enabled.");
        }

        private async Task<ExecResult> SetEnabled(Guid userId, SetScenarioEnabledAction a, CancellationToken ct)
        {
            var s = await _db.Scenarios.FirstOrDefaultAsync(x => x.Id == a.Id && x.UserId == userId, ct);
            if (s == null) return new(false, "The scenario no longer exists.");
            s.IsEnabled = a.Enabled;
            await _db.SaveChangesAsync(ct);
            await _home.NotifyHouseAsync(userId, "ScenariosChanged");
            return new(true, a.Enabled ? "Scenario enabled." : "Scenario paused.");
        }

        private async Task<ExecResult> RunScenario(Guid userId, RunScenarioAction a, CancellationToken ct)
        {
            if (!await _db.Scenarios.AnyAsync(x => x.Id == a.Id && x.UserId == userId, ct)) return new(false, "The scenario no longer exists.");
            if (!_home.IsHouseOnline(userId)) return new(false, "The home is not connected.");
            await _home.NotifyHouseAsync(userId, "ScenarioRunRequested", a.Id);
            return new(true, "Run requested. The home will run it now.");
        }

        private async Task<ExecResult> DeleteScenario(Guid userId, DeleteScenarioAction a, CancellationToken ct)
        {
            var s = await _db.Scenarios.FirstOrDefaultAsync(x => x.Id == a.Id && x.UserId == userId, ct);
            if (s == null) return new(false, "The scenario no longer exists.");
            _db.Scenarios.Remove(s);
            await _db.SaveChangesAsync(ct);
            await _home.NotifyHouseAsync(userId, "ScenariosChanged");
            return new(true, "Scenario deleted.");
        }
    }
}
