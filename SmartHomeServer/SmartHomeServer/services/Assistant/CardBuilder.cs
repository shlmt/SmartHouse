using SmartHomeServer.Classes;
using System.Text.Json;

namespace SmartHomeServer.services.Assistant
{
    public record CardText(string Title, List<string> Lines, string? Warning);

    // Card text is generated here from the VALIDATED payload only, never from model-written text.
    public static class CardBuilder
    {
        private static string Label(string type, string key) => key switch
        {
            "tmp" => type == "light" ? "Color temperature" : "Temperature",
            "power" when type == "light" => "Brightness",
            "fun" => "Fan speed",
            "isTurbo" => "Turbo",
            "percents" => "Open",
            _ => key.Length == 0 ? key : char.ToUpperInvariant(key[0]) + key[1..],
        };

        private static string Value(string type, string key, string value) => key switch
        {
            "tmp" when type is "air conditioner" or "smart fridge" or "oven" => value + "\u00B0C",
            "tmp" when type == "light" => value + "K",
            "brightness" or "power" => value + (type == "smart fridge" ? "" : "%"),
            "duration" or "timer" => value + " min",
            _ => value,
        };

        private static string OnOff(bool on) => on ? "on" : "off";

        public static string Describe(Actuator d) => $"{d.Name} ({d.Room})";

        private static void ChangeLines(List<string> lines, string type, bool? isOn, Dictionary<string, string> status, Actuator? current)
        {
            if (isOn != null)
                lines.Add(current == null ? $"Power: {OnOff(isOn.Value)}" : $"Power: {OnOff(current.IsOn)} \u2192 {OnOff(isOn.Value)}");
            foreach (var (k, v) in status)
            {
                var to = Value(type, k, v);
                lines.Add(current != null && current.Status.TryGetValue(k, out var from)
                    ? $"{Label(type, k)}: {Value(type, k, from)} \u2192 {to}" : $"{Label(type, k)}: {to}");
            }
        }

        public static CardText Build(ProposedAction action, Risk risk, HomeSnapshot? snap, string? existingName)
        {
            var lines = new List<string>();
            string title;
            string? warning = null;
            switch (action)
            {
                case SetDeviceAction a:
                {
                    var d = ActionValidator.FindDevice(snap!, a.DeviceId)!;
                    title = $"Change {Describe(d)}";
                    ChangeLines(lines, d.Name, a.IsOn, a.Status, d);
                    if (risk == Risk.High) warning = SensitiveWarning(d.Name);
                    break;
                }
                case SetDevicesByTypeAction a:
                {
                    var list = ActionValidator.DevicesOfType(snap!, a.DeviceType);
                    title = $"Change all {a.DeviceType} devices ({list.Count})";
                    lines.Add("Where: " + string.Join(", ", list.Select(d => d.Room)));
                    ChangeLines(lines, a.DeviceType, a.IsOn, a.Status, null);
                    if (risk == Risk.High) warning = SensitiveWarning(a.DeviceType);
                    break;
                }
                case CreateScheduleAction a:
                {
                    title = $"Create schedule \"{a.Name}\"";
                    lines.Add("When: " + When(a));
                    lines.Add(a.Target == "DeviceId"
                        ? "Device: " + (ActionValidator.FindDevice(snap!, a.DeviceId!) is Actuator d ? Describe(d) : a.DeviceId)
                        : $"All {a.DeviceType} devices");
                    ChangeLines(lines, a.DeviceType ?? ActionValidator.FindDevice(snap!, a.DeviceId!)?.Name ?? "", a.IsOn, a.Status, null);
                    if (risk == Risk.High) warning = SensitiveWarning(a.DeviceType ?? ActionValidator.FindDevice(snap!, a.DeviceId!)?.Name ?? "a sensitive device") + " It will run automatically.";
                    break;
                }
                case DeleteScheduleAction:
                    title = $"Delete schedule \"{existingName}\"";
                    warning = "Deleting cannot be undone.";
                    break;
                case CreateScenarioAction a:
                    title = $"Create scenario \"{a.Name}\"";
                    lines.Add("Trigger: " + Trigger(a.Trigger, snap!));
                    foreach (var c in a.Conditions.EnumerateArray()) lines.Add("Only if: " + Condition(c));
                    foreach (var act in a.Actions.EnumerateArray()) lines.Add("Do: " + ActionText(act, snap!));
                    if (risk == Risk.High) warning = "This scenario controls a security- or safety-sensitive device and will run automatically whenever its trigger fires.";
                    break;
                case SetScenarioEnabledAction a:
                    title = $"{(a.Enabled ? "Enable" : "Pause")} scenario \"{existingName}\"";
                    break;
                case RunScenarioAction:
                    title = $"Run scenario \"{existingName}\" now";
                    lines.Add("Its actions will run immediately, ignoring the trigger.");
                    break;
                case DeleteScenarioAction:
                    title = $"Delete scenario \"{existingName}\"";
                    warning = "Deleting cannot be undone.";
                    break;
                default: throw new InvalidOperationException();
            }
            return new CardText(title, lines, warning);
        }

        private static string SensitiveWarning(string type) =>
            $"A {type} is a security- or safety-sensitive device. Make sure this is exactly what you want.";

        private static string When(CreateScheduleAction a)
        {
            var time = a.StartTime.ToString("HH:mm");
            return a.Recurrence switch
            {
                "Daily" => $"every day at {time}",
                "Weekly" => $"every {a.RecurrenceDay} at {time}",
                _ => $"once, {a.StartTime:yyyy-MM-dd} at {time} (Israel time)",
            };
        }

        private static string S(JsonElement e, string name) =>
            e.TryGetProperty(name, out var p) ? (p.ValueKind == JsonValueKind.String ? p.GetString()! : p.ToString()) : "";

        private static string Subject(JsonElement e, HomeSnapshot snap, string idKey = "deviceId", string typeKey = "deviceType")
        {
            if (S(e, "target") == "DeviceId")
            {
                var d = ActionValidator.FindDevice(snap, S(e, idKey));
                return d != null ? Describe(d) : S(e, idKey);
            }
            return $"all {S(e, typeKey)} devices";
        }

        private static string Trigger(JsonElement t, HomeSnapshot snap)
        {
            string text = S(t, "type") switch
            {
                "sun" => $"{S(t, "event")}{OffsetText(t)}",
                "weather" => S(t, "metric") == "rain" ? $"rain {S(t, "op")}" : $"{S(t, "metric")} goes {S(t, "op")} {S(t, "value")}",
                "presence" => $"someone {S(t, "event")} the house",
                "device" => $"{Subject(t, snap)}: {S(t, "field")} {(S(t, "op") == "is" ? "is" : "goes " + S(t, "op"))} {S(t, "value")}",
                "meter" => $"meter {S(t, "meterId")} goes {S(t, "op")} {S(t, "value")}",
                _ => "?",
            };
            return t.TryGetProperty("for", out var f) && f.GetDouble() > 0 ? $"{text}, for {f.GetDouble():0.##} min" : text;
        }

        private static string OffsetText(JsonElement t)
        {
            if (!t.TryGetProperty("offset", out var o) || o.GetDouble() == 0) return "";
            var v = o.GetDouble();
            return v > 0 ? $", {v:0.##} min after" : $", {-v:0.##} min before";
        }

        private static string Condition(JsonElement c) => S(c, "type") switch
        {
            "time" => $"time is between {S(c, "from")} and {S(c, "to")}",
            "sun" => $"it is {S(c, "state")}time",
            "presence" => $"someone is {S(c, "state")}",
            "weather" => $"weather is {S(c, "state")}",
            _ => "?",
        };

        private static string ActionText(JsonElement a, HomeSnapshot snap)
        {
            if (S(a, "kind") == "notify") return $"send notification \"{S(a, "message")}\"";
            var parts = new List<string> { OnOff(a.GetProperty("isOn").GetBoolean()) };
            if (a.TryGetProperty("status", out var st) && st.ValueKind == JsonValueKind.Object)
            {
                var type = S(a, "target") == "DeviceId"
                    ? ActionValidator.FindDevice(snap, S(a, "deviceId"))?.Name ?? ""
                    : S(a, "deviceType");
                foreach (var p in st.EnumerateObject())
                    parts.Add($"{Label(type, p.Name).ToLowerInvariant()} {Value(type, p.Name, p.Value.GetString() ?? "")}");
            }
            return $"set {Subject(a, snap)}: {string.Join(", ", parts)}";
        }
    }
}
