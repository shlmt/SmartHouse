using Microsoft.EntityFrameworkCore;
using SmartHomeServer.Classes;
using System.Text.Json;

namespace SmartHomeServer.services.Assistant
{
    // DB-backed checks (ownership, caps) and risk adjustments for actions on existing rows.
    // Every query is scoped to the owner's UserId.
    public class DbActionChecker
    {
        private readonly MyDbContext _db;
        public DbActionChecker(MyDbContext db) { _db = db; }

        public record Check(Risk Risk, string? ExistingName, string? Error);

        public async Task<Check> CheckAsync(Guid userId, ProposedAction action, Risk risk, HomeSnapshot? snap, CancellationToken ct)
        {
            switch (action)
            {
                case CreateScheduleAction:
                    if (await _db.Scheduledtasks.CountAsync(t => t.UserId == userId, ct) >= AssistantPolicy.MaxSchedulesPerUser)
                        return new(risk, null, $"schedule limit reached ({AssistantPolicy.MaxSchedulesPerUser})");
                    return new(risk, null, null);
                case CreateScenarioAction:
                    if (await _db.Scenarios.CountAsync(s => s.UserId == userId, ct) >= AssistantPolicy.MaxScenariosPerUser)
                        return new(risk, null, $"scenario limit reached ({AssistantPolicy.MaxScenariosPerUser})");
                    return new(risk, null, null);
                case DeleteScheduleAction d:
                {
                    var t = await _db.Scheduledtasks.FirstOrDefaultAsync(x => x.Id == d.Id && x.UserId == userId, ct);
                    return t == null ? new(risk, null, $"no schedule with id {d.Id}") : new(risk, t.Name, null);
                }
                case DeleteScenarioAction d:
                {
                    var s = await _db.Scenarios.FirstOrDefaultAsync(x => x.Id == d.Id && x.UserId == userId, ct);
                    return s == null ? new(risk, null, $"no scenario with id {d.Id}") : new(risk, s.Name, null);
                }
                case SetScenarioEnabledAction e:
                {
                    var s = await _db.Scenarios.FirstOrDefaultAsync(x => x.Id == e.Id && x.UserId == userId, ct);
                    if (s == null) return new(risk, null, $"no scenario with id {e.Id}");
                    return new(e.Enabled ? Raise(risk, s, snap) : risk, s.Name, null);
                }
                case RunScenarioAction r:
                {
                    var s = await _db.Scenarios.FirstOrDefaultAsync(x => x.Id == r.Id && x.UserId == userId, ct);
                    if (s == null) return new(risk, null, $"no scenario with id {r.Id}");
                    return new(Raise(risk, s, snap), s.Name, null);
                }
                default: return new(risk, null, null);
            }
        }

        // an existing scenario that acts on a Sensitive/unknown device is High when enabled or run.
        // Unknown ids or an unreadable definition count as Sensitive (fail closed).
        private static Risk Raise(Risk risk, Scenario s, HomeSnapshot? snap)
        {
            try
            {
                using var doc = JsonDocument.Parse(s.Definition);
                if (!doc.RootElement.TryGetProperty("actions", out var actions) || actions.ValueKind != JsonValueKind.Array) return Risk.High;
                foreach (var a in actions.EnumerateArray())
                {
                    if (a.TryGetProperty("kind", out var k) && k.GetString() == "notify") continue;
                    string? type = null;
                    if (a.TryGetProperty("target", out var tg) && tg.GetString() == "DeviceType")
                        type = a.TryGetProperty("deviceType", out var dt) ? dt.GetString() : null;
                    else if (a.TryGetProperty("deviceId", out var di))
                        type = snap?.Actuators.FirstOrDefault(d => d.Id == di.GetString())?.Name;
                    if (type == null || AssistantPolicy.ClassOf(type) != DeviceClass.Normal) return Risk.High;
                }
                return risk;
            }
            catch (JsonException) { return Risk.High; }
        }
    }
}
