using Microsoft.EntityFrameworkCore;
using SmartHomeServer.Classes;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SmartHomeServer.services.Assistant
{
    public class TurnContext
    {
        public Guid UserId { get; init; }
        public bool IsPro { get; init; }
        public bool AutoApproveLowRisk { get; init; }
        public List<ChatStepDto> Steps { get; } = new();
        public List<ActionCard> Cards { get; } = new();
        public HashSet<string> ToolsRan { get; } = new();
        public int Calls { get; set; }
    }

    // Runs one tool call from the model: read tools immediately; write tools only through
    // validate -> classify -> (auto-execute low risk if opted in | store as pending).
    public class ToolRunner
    {
        private const int MaxCallsPerTurn = 12;
        private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

        private readonly HomeGateway _home;
        private readonly MyDbContext _db;
        private readonly DbActionChecker _checker;
        private readonly ActionExecutor _executor;
        private readonly PendingActionStore _store;
        private readonly ILogger<ToolRunner> _logger;

        public ToolRunner(HomeGateway home, MyDbContext db, DbActionChecker checker, ActionExecutor executor,
            PendingActionStore store, ILogger<ToolRunner> logger)
        {
            _home = home; _db = db; _checker = checker; _executor = executor; _store = store; _logger = logger;
        }

        // returns the JSON text for the "tool" message
        public async Task<string> RunAsync(TurnContext ctx, LlmToolCall call, CancellationToken ct)
        {
            var (json, status) = await DispatchAsync(ctx, call, ct);
            ctx.Steps.Add(new ChatStepDto { Tool = call.Name, Label = ToolCatalog.Label(call.Name), Status = status });
            return json;
        }

        private static (string, string) Err(string message, string status = "error") =>
            (JsonSerializer.Serialize(new { error = message }), status);

        private async Task<(string, string)> DispatchAsync(TurnContext ctx, LlmToolCall call, CancellationToken ct)
        {
            if (!AssistantPolicy.Tools.TryGetValue(call.Name, out var policy)) return Err($"unknown tool '{call.Name}'");
            if (++ctx.Calls > MaxCallsPerTurn) return Err("too many tool calls in one turn", "denied");
            if (policy.ProOnly && !ctx.IsPro) return Err("this needs a Pro account; tell the user so", "denied");

            JsonElement args;
            try
            {
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(call.ArgumentsJson) ? "{}" : call.ArgumentsJson);
                args = doc.RootElement.Clone();
                if (args.ValueKind != JsonValueKind.Object) return Err("arguments must be a JSON object");
            }
            catch (JsonException) { return Err("arguments were not valid JSON"); }

            ctx.ToolsRan.Add(call.Name);
            try
            {
                return call.Name switch
                {
                    "get_home_state" => await GetHomeState(ctx, args, ct),
                    "list_schedules" => await ListSchedules(ctx, ct),
                    "list_scenarios" => await ListScenarios(ctx, ct),
                    _ => await Propose(ctx, call.Name, args, ct),
                };
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
            catch (Exception ex)
            {
                _logger.LogError("Assistant tool crashed: tool={Tool} {Type}", call.Name, ex.GetType().Name);
                return Err("internal error while running the tool");
            }
        }

        // ---------- read tools ----------

        private async Task<(string, string)> GetHomeState(TurnContext ctx, JsonElement args, CancellationToken ct)
        {
            var snap = await _home.GetSnapshotAsync(ctx.UserId, ct);
            if (snap == null) return Err("the home is not connected right now, so its state cannot be read or changed");
            string? room = ArgReader.OptString(args, "room"), type = ArgReader.OptString(args, "device_type");
            var devices = snap.Actuators
                .Where(d => (room == null || string.Equals(d.Room, room, StringComparison.OrdinalIgnoreCase)) &&
                            (type == null || string.Equals(d.Name, type, StringComparison.OrdinalIgnoreCase)))
                .Take(150)
                .Select(d => new
                {
                    id = d.Id, type = d.Name, room = d.Room, isOn = d.IsOn, status = d.Status,
                    permission = AssistantPolicy.ClassOf(d.Name) switch { DeviceClass.Normal => "normal", DeviceClass.Sensitive => "sensitive", _ => "read_only" },
                    allowedStatus = AssistantPolicy.AllowedKeys(d.Name, d.Status),
                });
            return (JsonSerializer.Serialize(new { devices, meters = snap.Meters, environment = snap.Environment }, Web), "ok");
        }

        private async Task<(string, string)> ListSchedules(TurnContext ctx, CancellationToken ct)
        {
            var rows = await _db.Scheduledtasks.Where(t => t.UserId == ctx.UserId).OrderBy(t => t.Id).Take(60).ToListAsync(ct);
            var list = rows.Select(t => new
            {
                id = t.Id, name = t.Name, startTime = t.StartTime.ToString("yyyy-MM-ddTHH:mm"), recurrence = t.Recurrence,
                recurrenceDay = t.RecurrenceDay, target = t.Target, deviceId = t.DeviceId, deviceType = t.DeviceType, isOn = t.IsOn,
                status = string.IsNullOrEmpty(t.Payload) ? null : JsonNode.Parse(t.Payload),
            });
            return (JsonSerializer.Serialize(new { schedules = list }, Web), "ok");
        }

        private async Task<(string, string)> ListScenarios(TurnContext ctx, CancellationToken ct)
        {
            var rows = await _db.Scenarios.Where(s => s.UserId == ctx.UserId).OrderBy(s => s.Id).Take(60).ToListAsync(ct);
            var list = rows.Select(s => new
            {
                id = s.Id, name = s.Name, isEnabled = s.IsEnabled, runCount = s.RunCount,
                definition = TryParse(s.Definition),
            });
            return (JsonSerializer.Serialize(new { scenarios = list }, Web), "ok");
        }

        private static JsonNode? TryParse(string json) { try { return JsonNode.Parse(json); } catch (JsonException) { return null; } }

        // ---------- write tools ----------

        private async Task<(string, string)> Propose(TurnContext ctx, string tool, JsonElement args, CancellationToken ct)
        {
            if (ctx.Cards.Count >= AssistantPolicy.MaxProposalsPerTurn)
                return Err($"at most {AssistantPolicy.MaxProposalsPerTurn} actions can be proposed per request", "denied");

            ProposedAction parsed;
            try { parsed = ActionValidator.Parse(tool, args); }
            catch (RuleException ex) { return Rejected(ctx, tool, ex.Message); }

            HomeSnapshot? snap = null;
            if (ActionValidator.NeedsSnapshot(parsed) || parsed is RunScenarioAction or SetScenarioEnabledAction)
            {
                snap = await _home.GetSnapshotAsync(ctx.UserId, ct);
                if (snap == null && ActionValidator.NeedsSnapshot(parsed))
                    return Err("the home is not connected right now, so devices cannot be changed or referenced");
            }

            var v = ActionValidator.Validate(parsed, snap, IsraelTime.Now());
            if (v.Error != null) return Rejected(ctx, tool, v.Error);
            var chk = await _checker.CheckAsync(ctx.UserId, v.Action!, v.Risk, snap, ct);
            if (chk.Error != null) return Rejected(ctx, tool, chk.Error);

            var action = v.Action!;
            var risk = chk.Risk;
            var text = CardBuilder.Build(action, risk, snap, chk.ExistingName);

            if (AssistantPolicy.MayAutoExecute(risk, ctx.AutoApproveLowRisk))
            {
                var r = await _executor.ExecuteAsync(ctx.UserId, ctx.IsPro, action, risk, ct);
                var card = new ActionCard
                {
                    Id = Guid.NewGuid().ToString("N"), Kind = tool, Risk = "low", Title = text.Title, Lines = text.Lines, Warning = text.Warning,
                    Status = r.Ok ? "executed" : "failed", Result = r.Message, ExpiresAt = DateTime.UtcNow,
                };
                ctx.Cards.Add(card);
                return (JsonSerializer.Serialize(new { status = card.Status, result = r.Message, summary = card.Title }), r.Ok ? "ok" : "error");
            }

            var pending = _store.Add(ctx.UserId, action, risk, text);
            ctx.Cards.Add(pending.Card);
            _logger.LogInformation("Assistant action proposed: user={UserId} tool={Tool} risk={Risk}", ctx.UserId, tool, risk);
            return (JsonSerializer.Serialize(new
            {
                status = "pending_user_approval",
                note = "NOT executed. A card was shown to the user, who must approve it. Say it is prepared for approval.",
                summary = text.Title,
            }), "ok");
        }

        private (string, string) Rejected(TurnContext ctx, string tool, string reason)
        {
            _logger.LogInformation("Assistant action rejected: user={UserId} tool={Tool}", ctx.UserId, tool);
            return Err(reason, "denied");
        }
    }
}
