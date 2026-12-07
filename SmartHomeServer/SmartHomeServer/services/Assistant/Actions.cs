using System.Text.Json;

namespace SmartHomeServer.services.Assistant
{
    // Typed, validated payloads of write tools. The model never gets to execute these directly.
    public abstract record ProposedAction(string Tool);

    public sealed record SetDeviceAction(string DeviceId, bool? IsOn, Dictionary<string, string> Status) : ProposedAction("set_device");

    public sealed record SetDevicesByTypeAction(string DeviceType, bool? IsOn, Dictionary<string, string> Status) : ProposedAction("set_devices_by_type");

    // StartTime is Israel local time
    public sealed record CreateScheduleAction(string Name, DateTime StartTime, string Recurrence, string? RecurrenceDay,
        string Target, string? DeviceId, string? DeviceType, bool IsOn, Dictionary<string, string> Status) : ProposedAction("create_schedule");

    public sealed record DeleteScheduleAction(int Id) : ProposedAction("delete_schedule");

    // Trigger / Conditions / Actions are the normalized scenario definition parts
    public sealed record CreateScenarioAction(string Name, string? Icon, JsonElement Trigger, JsonElement Conditions, JsonElement Actions) : ProposedAction("create_scenario");

    public sealed record SetScenarioEnabledAction(int Id, bool Enabled) : ProposedAction("set_scenario_enabled");

    public sealed record RunScenarioAction(int Id) : ProposedAction("run_scenario");

    public sealed record DeleteScenarioAction(int Id) : ProposedAction("delete_scenario");

    public record Validated(ProposedAction? Action, Risk Risk, string? Error)
    {
        public static Validated Fail(string error) => new(null, Risk.Low, error);
    }

    // a validation failure that the model can relay
    public class RuleException : Exception
    {
        public RuleException(string message) : base(message) { }
    }
}
