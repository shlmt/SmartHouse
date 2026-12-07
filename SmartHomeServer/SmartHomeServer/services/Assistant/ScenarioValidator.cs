using SmartHomeServer.Classes;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace SmartHomeServer.services.Assistant
{
    // Full schema validation of a scenario definition (the house evaluates it blindly, so this is the only gate).
    // Output is rebuilt from validated pieces only: unknown fields never reach the database.
    public static class ScenarioValidator
    {
        private static readonly Regex Hhmm = new(@"^([01]\d|2[0-3]):[0-5]\d$");

        public static Validated Validate(CreateScenarioAction a, HomeSnapshot snap)
        {
            if (a.Name.Length > 60) throw new RuleException("'name' must be at most 60 characters");
            if (a.Icon != null && a.Icon.Length > 30) throw new RuleException("'icon' is too long");
            var worst = DeviceClass.Normal;

            var trigger = Trigger(a.Trigger, snap);

            var conditions = new JsonArray();
            if (a.Conditions.ValueKind is not (JsonValueKind.Undefined or JsonValueKind.Null))
            {
                if (a.Conditions.ValueKind != JsonValueKind.Array || a.Conditions.GetArrayLength() > 5)
                    throw new RuleException("'conditions' must be a list of at most 5");
                foreach (var c in a.Conditions.EnumerateArray()) conditions.Add(Condition(c));
            }

            if (a.Actions.ValueKind != JsonValueKind.Array || a.Actions.GetArrayLength() is 0 or > 10)
                throw new RuleException("'actions' must be a list of 1 to 10 actions");
            var actions = new JsonArray();
            foreach (var act in a.Actions.EnumerateArray())
            {
                actions.Add(Action(act, snap, out var cls));
                if (cls == DeviceClass.Sensitive) worst = DeviceClass.Sensitive;
            }

            var result = a with
            {
                Trigger = JsonSerializer.SerializeToElement(trigger),
                Conditions = JsonSerializer.SerializeToElement(conditions),
                Actions = JsonSerializer.SerializeToElement(actions),
            };
            return new Validated(result, AssistantPolicy.RiskFor(a.Tool, worst), null);
        }

        private static JsonObject Trigger(JsonElement t, HomeSnapshot snap)
        {
            ArgReader.Object(t, "'trigger'");
            var type = ArgReader.OneOf(t, "type", "sun", "weather", "presence", "device", "meter");
            var o = new JsonObject { ["type"] = type };
            switch (type)
            {
                case "sun":
                    o["event"] = ArgReader.OneOf(t, "event", "sunrise", "sunset").ToLowerInvariant();
                    o["offset"] = ArgReader.OptNumber(t, "offset", -180, 180) ?? 0;
                    break;
                case "weather":
                    var metric = ArgReader.OneOf(t, "metric", "temp", "humidity", "wind", "rain");
                    o["metric"] = metric;
                    if (metric == "rain") o["op"] = ArgReader.OneOf(t, "op", "starts", "stops");
                    else { o["op"] = ArgReader.OneOf(t, "op", "above", "below"); o["value"] = ArgReader.Number(t, "value"); }
                    break;
                case "presence":
                    o["event"] = ArgReader.OneOf(t, "event", "left", "arrived");
                    break;
                case "device":
                    DeviceTrigger(t, snap, o);
                    break;
                case "meter":
                    var meterId = ArgReader.String(t, "meterId");
                    if (!snap.Meters.Any(m => m.Id == meterId)) throw new RuleException($"no meter with id '{meterId}'");
                    o["meterId"] = meterId;
                    o["op"] = ArgReader.OneOf(t, "op", "above", "below");
                    o["value"] = ArgReader.Number(t, "value");
                    break;
            }
            var forMinutes = ArgReader.OptNumber(t, "for", 0, 1440);
            if (forMinutes != null) o["for"] = forMinutes;
            return o;
        }

        // reading a device (any class) is allowed; only writing is restricted
        private static void DeviceTrigger(JsonElement t, HomeSnapshot snap, JsonObject o)
        {
            var target = ArgReader.OneOf(t, "target", "DeviceId", "DeviceType");
            o["target"] = target;
            List<Actuator> list;
            if (target == "DeviceId")
            {
                var id = ArgReader.String(t, "deviceId");
                list = new();
                var d = ActionValidator.FindDevice(snap, id) ?? throw new RuleException($"no device with id '{id}'");
                list.Add(d);
                o["deviceId"] = id;
            }
            else
            {
                var type = ArgReader.String(t, "deviceType");
                list = ActionValidator.DevicesOfType(snap, type);
                if (list.Count == 0) throw new RuleException($"no devices of type '{type}' in this home");
                o["deviceType"] = list[0].Name;
            }
            var field = ArgReader.String(t, "field");
            var op = ArgReader.OneOf(t, "op", "is", "above", "below");
            o["field"] = field;
            o["op"] = op;
            if (!t.TryGetProperty("value", out var v) || v.ValueKind == JsonValueKind.Null) throw new RuleException("'value' is required");
            if (field == "isOn")
            {
                if (op != "is") throw new RuleException("field isOn only supports op 'is'");
                o["value"] = ArgReader.Bool(t, "value");
            }
            else
            {
                if (!list.Any(d => d.Status.ContainsKey(field))) throw new RuleException($"the device has no status key '{field}'");
                if (op == "is") o["value"] = ArgReader.Scalar(v, "'value'");
                else o["value"] = ArgReader.Number(t, "value");
            }
        }

        private static JsonObject Condition(JsonElement c)
        {
            ArgReader.Object(c, "a condition");
            var type = ArgReader.OneOf(c, "type", "time", "sun", "presence", "weather");
            var o = new JsonObject { ["type"] = type };
            switch (type)
            {
                case "time":
                    foreach (var k in new[] { "from", "to" })
                    {
                        var s = ArgReader.String(c, k);
                        if (!Hhmm.IsMatch(s)) throw new RuleException($"'{k}' must be HH:MM");
                        o[k] = s;
                    }
                    break;
                case "sun": o["state"] = ArgReader.OneOf(c, "state", "day", "night"); break;
                case "presence": o["state"] = ArgReader.OneOf(c, "state", "home", "away"); break;
                case "weather": o["state"] = ArgReader.OneOf(c, "state", "dry", "raining"); break;
            }
            return o;
        }

        private static JsonObject Action(JsonElement a, HomeSnapshot snap, out DeviceClass cls)
        {
            ArgReader.Object(a, "an action");
            cls = DeviceClass.Normal;
            var kind = ArgReader.OneOf(a, "kind", "device", "notify");
            if (kind == "notify")
            {
                var msg = ArgReader.String(a, "message");
                if (msg.Length > 200) throw new RuleException("notification message is too long (max 200)");
                return new JsonObject { ["kind"] = "notify", ["message"] = msg };
            }
            var target = ArgReader.OneOf(a, "target", "DeviceId", "DeviceType");
            string? id = target == "DeviceId" ? ArgReader.String(a, "deviceId") : null;
            string? type = target == "DeviceType" ? ArgReader.String(a, "deviceType") : null;
            var list = ActionValidator.ResolveWritable(snap, target, id, type, out cls);
            var err = AssistantPolicy.CheckStatus(list[0].Name, ArgReader.StatusMap(a, "status"), list, out var status);
            if (err != null) throw new RuleException(err);
            var o = new JsonObject { ["kind"] = "device", ["target"] = target };
            if (id != null) o["deviceId"] = id; else o["deviceType"] = list[0].Name;
            o["isOn"] = ArgReader.Bool(a, "isOn");
            if (status.Count > 0)
            {
                var s = new JsonObject();
                foreach (var (k, val) in status) s[k] = val;
                o["status"] = s;
            }
            return o;
        }
    }
}
