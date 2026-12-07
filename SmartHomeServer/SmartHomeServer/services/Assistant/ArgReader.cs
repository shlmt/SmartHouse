using System.Globalization;
using System.Text.Json;

namespace SmartHomeServer.services.Assistant
{
    // Lenient-but-strict readers for model-produced JSON. All throw RuleException with a relayable reason.
    public static class ArgReader
    {
        public static JsonElement Object(JsonElement e, string what)
        {
            if (e.ValueKind != JsonValueKind.Object) throw new RuleException($"{what} must be an object");
            return e;
        }

        public static bool Has(JsonElement o, string name) =>
            o.ValueKind == JsonValueKind.Object && o.TryGetProperty(name, out var p) && p.ValueKind != JsonValueKind.Null;

        public static string? OptString(JsonElement o, string name)
        {
            if (!Has(o, name)) return null;
            var p = o.GetProperty(name);
            if (p.ValueKind != JsonValueKind.String) throw new RuleException($"'{name}' must be a string");
            var s = p.GetString()!.Trim();
            return s.Length == 0 ? null : s;
        }

        public static string String(JsonElement o, string name) =>
            OptString(o, name) ?? throw new RuleException($"'{name}' is required");

        public static string OneOf(JsonElement o, string name, params string[] allowed)
        {
            var s = String(o, name);
            var hit = allowed.FirstOrDefault(a => string.Equals(a, s, StringComparison.OrdinalIgnoreCase));
            return hit ?? throw new RuleException($"'{name}' must be one of {string.Join("|", allowed)}");
        }

        public static bool? OptBool(JsonElement o, string name)
        {
            if (!Has(o, name)) return null;
            var p = o.GetProperty(name);
            if (p.ValueKind == JsonValueKind.True) return true;
            if (p.ValueKind == JsonValueKind.False) return false;
            if (p.ValueKind == JsonValueKind.String && bool.TryParse(p.GetString(), out var b)) return b;
            throw new RuleException($"'{name}' must be true or false");
        }

        public static bool Bool(JsonElement o, string name) => OptBool(o, name) ?? throw new RuleException($"'{name}' is required (true or false)");

        public static double? OptNumber(JsonElement o, string name, double? min = null, double? max = null)
        {
            if (!Has(o, name)) return null;
            var p = o.GetProperty(name);
            double v;
            if (p.ValueKind == JsonValueKind.Number) v = p.GetDouble();
            else if (p.ValueKind == JsonValueKind.String && double.TryParse(p.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var d)) v = d;
            else throw new RuleException($"'{name}' must be a number");
            if (double.IsNaN(v) || double.IsInfinity(v)) throw new RuleException($"'{name}' must be a number");
            if (min != null && v < min || max != null && v > max)
                throw new RuleException($"'{name}' must be between {min?.ToString(CultureInfo.InvariantCulture) ?? "-inf"} and {max?.ToString(CultureInfo.InvariantCulture) ?? "inf"}");
            return v;
        }

        public static double Number(JsonElement o, string name, double? min = null, double? max = null) =>
            OptNumber(o, name, min, max) ?? throw new RuleException($"'{name}' is required (a number)");

        public static int Int(JsonElement o, string name)
        {
            var v = Number(o, name);
            if (v != Math.Floor(v) || v < 1 || v > int.MaxValue) throw new RuleException($"'{name}' must be a positive integer");
            return (int)v;
        }

        // scalar (string / number / bool) -> string
        public static string Scalar(JsonElement p, string what) => p.ValueKind switch
        {
            JsonValueKind.String => p.GetString()!.Trim(),
            JsonValueKind.Number => AssistantPolicy.FormatNumber(p.GetDouble()),
            JsonValueKind.True => "true",
            JsonValueKind.False => "false",
            _ => throw new RuleException($"{what} must be a string, number or boolean"),
        };

        // {key: value} -> string dictionary (empty if absent)
        public static Dictionary<string, string> StatusMap(JsonElement o, string name)
        {
            var result = new Dictionary<string, string>();
            if (!Has(o, name)) return result;
            var p = o.GetProperty(name);
            if (p.ValueKind != JsonValueKind.Object) throw new RuleException($"'{name}' must be an object like {{\"tmp\": \"22\"}}");
            foreach (var prop in p.EnumerateObject())
            {
                if (prop.Value.ValueKind == JsonValueKind.Null) continue;
                result[prop.Name.Trim()] = Scalar(prop.Value, $"status value of '{prop.Name}'");
            }
            return result;
        }
    }
}
