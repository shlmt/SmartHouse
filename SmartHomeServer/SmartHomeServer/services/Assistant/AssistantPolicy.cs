using SmartHomeServer.Classes;
using System.Globalization;

namespace SmartHomeServer.services.Assistant
{
    public enum DeviceClass { Normal, Sensitive, ReadOnly }

    public enum Risk { Low, Medium, High }

    public record ToolPolicy(bool ProOnly, bool IsWrite, Risk BaseRisk);

    // ==========================================================================================
    // THE permission policy of the assistant, in one place. Everything here is enforced in code;
    // nothing depends on the prompt.
    // ==========================================================================================
    public static class AssistantPolicy
    {
        // ---- device table (by Actuator.Name). Unlisted types are treated as Sensitive. ----
        private static readonly Dictionary<string, DeviceClass> DeviceClasses = new(StringComparer.OrdinalIgnoreCase)
        {
            ["light"] = DeviceClass.Normal,
            ["garden lights"] = DeviceClass.Normal,
            ["tv"] = DeviceClass.Normal,
            ["stereo"] = DeviceClass.Normal,
            ["air conditioner"] = DeviceClass.Normal,
            ["robot vacuum"] = DeviceClass.Normal,
            ["sprinkler"] = DeviceClass.Normal,
            ["smart window"] = DeviceClass.Normal,

            ["smart door"] = DeviceClass.Sensitive,
            ["alarm system"] = DeviceClass.Sensitive,
            ["oven"] = DeviceClass.Sensitive,
            ["smart fridge"] = DeviceClass.Sensitive,
            ["camera"] = DeviceClass.Sensitive,

            ["smoke detector"] = DeviceClass.ReadOnly,
            ["motion sensor"] = DeviceClass.ReadOnly,
            ["water leak sensor"] = DeviceClass.ReadOnly,
            ["temperature sensor"] = DeviceClass.ReadOnly,
        };

        public static DeviceClass ClassOf(string deviceType) =>
            DeviceClasses.TryGetValue((deviceType ?? "").Trim(), out var c) ? c : DeviceClass.Sensitive;

        // ---- tool table ----
        public static readonly IReadOnlyDictionary<string, ToolPolicy> Tools = new Dictionary<string, ToolPolicy>
        {
            ["get_home_state"] = new(false, false, Risk.Low),
            ["list_schedules"] = new(true, false, Risk.Low),
            ["list_scenarios"] = new(true, false, Risk.Low),

            ["set_device"] = new(false, true, Risk.Low),               // Normal device: low. Sensitive: high.
            ["set_devices_by_type"] = new(false, true, Risk.Medium),   // Normal type: medium. Sensitive: high.
            ["create_schedule"] = new(true, true, Risk.Medium),
            ["delete_schedule"] = new(true, true, Risk.High),
            ["create_scenario"] = new(true, true, Risk.Medium),
            ["set_scenario_enabled"] = new(true, true, Risk.Medium),
            ["run_scenario"] = new(true, true, Risk.Medium),
            ["delete_scenario"] = new(true, true, Risk.High),
        };

        // touching any Sensitive device raises the risk to High
        public static Risk RiskFor(string tool, DeviceClass worstTouched) =>
            worstTouched == DeviceClass.Sensitive ? Risk.High : Tools[tool].BaseRisk;

        // only this tier may ever run without a human approving a card, and only if the request opts in
        public static bool MayAutoExecute(Risk risk, bool autoApproveLowRisk) => risk == Risk.Low && autoApproveLowRisk;

        public const int MaxProposalsPerTurn = 5;
        public const int MaxPendingPerUser = 20;
        public const int MaxSchedulesPerUser = 50;
        public const int MaxScenariosPerUser = 50;
        public static readonly TimeSpan PendingLifetime = TimeSpan.FromMinutes(10);

        // ---- status keys ----
        private record NumRange(double Min, double Max);

        private static readonly Dictionary<string, NumRange> GlobalRanges = new()
        {
            ["power"] = new(0, 100), ["fun"] = new(1, 5), ["volume"] = new(0, 100), ["channel"] = new(1, 999),
            ["bass"] = new(0, 10), ["brightness"] = new(0, 100), ["duration"] = new(1, 120),
            ["zone"] = new(1, 8), ["timer"] = new(0, 240),
        };

        // "tmp" means something different on each device
        private static readonly Dictionary<string, NumRange> TmpRanges = new(StringComparer.OrdinalIgnoreCase)
        {
            ["air conditioner"] = new(16, 30), ["light"] = new(2000, 6500), ["smart fridge"] = new(1, 8), ["oven"] = new(50, 250),
        };

        private static readonly string[] Modes = { "warm", "cool", "auto", "fan" };
        private static readonly string[] Bools = { "true", "false" };

        public static string FormatNumber(double d) => d.ToString("0.##", CultureInfo.InvariantCulture);

        // null when ok. normalized is the value as it will be sent (always a string).
        public static string? CheckValue(string deviceType, string key, string raw, out string normalized)
        {
            normalized = (raw ?? "").Trim();
            if (key == "mode")
            {
                normalized = normalized.ToLowerInvariant();
                return Modes.Contains(normalized) ? null : $"'mode' must be one of {string.Join("|", Modes)}";
            }
            if (key == "isTurbo" || key == "armed")
            {
                normalized = normalized.ToLowerInvariant();
                return Bools.Contains(normalized) ? null : $"'{key}' must be true or false";
            }
            if (key == "percents")
            {
                var digits = normalized.EndsWith('%') ? normalized[..^1].Trim() : normalized;
                if (!int.TryParse(digits, NumberStyles.None, CultureInfo.InvariantCulture, out var n) || n < 0 || n > 100)
                    return "'percents' must be like \"40%\" (0..100)";
                normalized = n + "%";
                return null;
            }
            NumRange? range = key == "tmp"
                ? (TmpRanges.TryGetValue(deviceType, out var tr) ? tr : null)
                : (GlobalRanges.TryGetValue(key, out var gr) ? gr : null);
            if (range == null) return $"status key '{key}' cannot be changed on a {deviceType}";
            if (!double.TryParse(normalized, NumberStyles.Float, CultureInfo.InvariantCulture, out var v) || double.IsNaN(v) || double.IsInfinity(v))
                return $"'{key}' must be a number";
            if (v < range.Min || v > range.Max)
                return $"'{key}' on a {deviceType} must be between {FormatNumber(range.Min)} and {FormatNumber(range.Max)}";
            normalized = FormatNumber(v);
            return null;
        }

        // Validates a requested status change against the real devices of that type (all share a type).
        // Never clamps: any problem rejects the whole call.
        public static string? CheckStatus(string deviceType, Dictionary<string, string> requested,
            IReadOnlyCollection<Actuator> devices, out Dictionary<string, string> normalized)
        {
            normalized = new();
            foreach (var (key, raw) in requested)
            {
                if (!devices.Any(d => d.Status != null && d.Status.ContainsKey(key)))
                    return $"the {deviceType} has no status key '{key}'";
                var err = CheckValue(deviceType, key, raw, out var value);
                if (err != null) return err;
                normalized[key] = value;
            }
            return null;
        }

        // for get_home_state: what the model may propose per device
        public static Dictionary<string, string> AllowedKeys(string deviceType, Dictionary<string, string> currentStatus)
        {
            var result = new Dictionary<string, string>();
            if (ClassOf(deviceType) == DeviceClass.ReadOnly) return result;
            foreach (var key in currentStatus.Keys)
            {
                string? hint = key switch
                {
                    "mode" => string.Join("|", Modes),
                    "isTurbo" or "armed" => "true|false",
                    "percents" => "0%..100%",
                    "tmp" => TmpRanges.TryGetValue(deviceType, out var t) ? $"{FormatNumber(t.Min)}..{FormatNumber(t.Max)}" : null,
                    _ => GlobalRanges.TryGetValue(key, out var r) ? $"{FormatNumber(r.Min)}..{FormatNumber(r.Max)}" : null,
                };
                if (hint != null) result[key] = hint;
            }
            return result;
        }
    }
}
