using System.Text.Json;

namespace SmartHomeServer.Classes
{
    public class ScenarioDTO
    {
        public int? Id { get; set; } // null for a new scenario

        public string Name { get; set; } = null!;

        public string? Icon { get; set; }

        public string? TemplateKey { get; set; }

        public bool IsEnabled { get; set; } = true;

        // { type: "sun" | "weather" | "presence" | "device" | "meter", ... }
        public JsonElement Trigger { get; set; }

        // optional "only if" list
        public JsonElement? Conditions { get; set; }

        // what to do: device changes and/or a notification
        public JsonElement Actions { get; set; }

        public DateTime? LastTriggeredAt { get; set; }

        public int RunCount { get; set; }

        private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

        private record Body(JsonElement Trigger, JsonElement? Conditions, JsonElement Actions);

        public string ToDefinition() => JsonSerializer.Serialize(new Body(Trigger, Conditions, Actions), Web);

        public static ScenarioDTO From(Scenario s)
        {
            var body = JsonSerializer.Deserialize<Body>(s.Definition, Web)!;
            return new ScenarioDTO
            {
                Id = s.Id,
                Name = s.Name,
                Icon = s.Icon,
                TemplateKey = s.TemplateKey,
                IsEnabled = s.IsEnabled,
                Trigger = body.Trigger,
                Conditions = body.Conditions,
                Actions = body.Actions,
                // stored as UTC; mark it so JSON carries the "Z"
                LastTriggeredAt = s.LastTriggeredAt is DateTime t ? DateTime.SpecifyKind(t, DateTimeKind.Utc) : null,
                RunCount = s.RunCount,
            };
        }

        // null when valid, otherwise what's wrong
        public string? Validate()
        {
            if (string.IsNullOrWhiteSpace(Name) || Name.Length > 60) return "name is required (up to 60 characters)";
            if (Trigger.ValueKind != JsonValueKind.Object || !Trigger.TryGetProperty("type", out var type) || type.ValueKind != JsonValueKind.String)
                return "trigger must have a type";
            if (Actions.ValueKind != JsonValueKind.Array || Actions.GetArrayLength() is 0 or > 10)
                return "between 1 and 10 actions are required";
            if (Conditions is JsonElement c && c.ValueKind != JsonValueKind.Null && (c.ValueKind != JsonValueKind.Array || c.GetArrayLength() > 5))
                return "conditions must be a list of up to 5";
            if (ToDefinition().Length > 8000) return "scenario is too large";
            return null;
        }
    }
}
