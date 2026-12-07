using SmartHomeServer.Classes;
using System.Globalization;
using System.Text.Json;

namespace SmartHomeServer.services.Assistant
{
    // Plain functions: tool args -> typed action (Parse), typed action + fresh snapshot -> verdict (Validate).
    // Validate is idempotent, so it is run again when the user confirms.
    public static class ActionValidator
    {
        public static ProposedAction Parse(string tool, JsonElement a)
        {
            ArgReader.Object(a, "arguments");
            switch (tool)
            {
                case "set_device":
                    return new SetDeviceAction(ArgReader.String(a, "device_id"), ArgReader.OptBool(a, "is_on"), ArgReader.StatusMap(a, "status"));
                case "set_devices_by_type":
                    return new SetDevicesByTypeAction(ArgReader.String(a, "device_type").ToLowerInvariant(), ArgReader.OptBool(a, "is_on"), ArgReader.StatusMap(a, "status"));
                case "create_schedule":
                    return ParseSchedule(a);
                case "delete_schedule": return new DeleteScheduleAction(ArgReader.Int(a, "id"));
                case "create_scenario":
                    return new CreateScenarioAction(ArgReader.String(a, "name"), ArgReader.OptString(a, "icon"),
                        a.TryGetProperty("trigger", out var t) ? t : default,
                        a.TryGetProperty("conditions", out var c) ? c : default,
                        a.TryGetProperty("actions", out var ac) ? ac : default);
                case "set_scenario_enabled": return new SetScenarioEnabledAction(ArgReader.Int(a, "id"), ArgReader.Bool(a, "enabled"));
                case "run_scenario": return new RunScenarioAction(ArgReader.Int(a, "id"));
                case "delete_scenario": return new DeleteScenarioAction(ArgReader.Int(a, "id"));
                default: throw new RuleException($"unknown tool '{tool}'");
            }
        }

        private static CreateScheduleAction ParseSchedule(JsonElement a)
        {
            var start = ArgReader.String(a, "start_time");
            if (!DateTime.TryParseExact(start, "yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt))
                throw new RuleException("'start_time' must look like 2025-03-01T18:30 (Israel local time)");
            var recurrence = ArgReader.OneOf(a, "recurrence", "None", "Daily", "Weekly");
            string? day = null;
            if (recurrence == "Weekly")
            {
                var d = ArgReader.String(a, "recurrence_day");
                if (!d.All(char.IsLetter) || !Enum.TryParse<DayOfWeek>(d, true, out var dow))
                    throw new RuleException("'recurrence_day' must be an English day name like Monday");
                day = dow.ToString();
            }
            var target = ArgReader.OneOf(a, "target", "DeviceId", "DeviceType");
            return new CreateScheduleAction(ArgReader.String(a, "name"), dt, recurrence, day, target,
                target == "DeviceId" ? ArgReader.String(a, "device_id") : null,
                target == "DeviceType" ? ArgReader.String(a, "device_type").ToLowerInvariant() : null,
                ArgReader.Bool(a, "is_on"), ArgReader.StatusMap(a, "status"));
        }

        // snapshot may be null for tools that do not look at devices
        public static Validated Validate(ProposedAction action, HomeSnapshot? snap, DateTime nowIsrael)
        {
            try
            {
                return action switch
                {
                    SetDeviceAction a => ValidateSetDevice(a, Need(snap)),
                    SetDevicesByTypeAction a => ValidateByType(a, Need(snap)),
                    CreateScheduleAction a => ValidateSchedule(a, Need(snap), nowIsrael),
                    CreateScenarioAction a => ScenarioValidator.Validate(a, Need(snap)),
                    DeleteScheduleAction or SetScenarioEnabledAction or RunScenarioAction or DeleteScenarioAction =>
                        new Validated(action, AssistantPolicy.RiskFor(action.Tool, DeviceClass.Normal), null),
                    _ => Validated.Fail("unknown action"),
                };
            }
            catch (RuleException ex) { return Validated.Fail(ex.Message); }
        }

        public static bool NeedsSnapshot(ProposedAction a) =>
            a is SetDeviceAction or SetDevicesByTypeAction or CreateScheduleAction or CreateScenarioAction;

        private static HomeSnapshot Need(HomeSnapshot? s) => s ?? throw new RuleException("the home is not connected");

        public static List<Actuator> DevicesOfType(HomeSnapshot snap, string type) =>
            snap.Actuators.Where(d => string.Equals(d.Name, type, StringComparison.OrdinalIgnoreCase)).ToList();

        public static Actuator? FindDevice(HomeSnapshot snap, string id) => snap.Actuators.FirstOrDefault(d => d.Id == id);

        // shared by schedules and scenario actions: resolves target devices and rejects read-only ones
        public static List<Actuator> ResolveWritable(HomeSnapshot snap, string target, string? id, string? type, out DeviceClass cls)
        {
            List<Actuator> list;
            if (target == "DeviceId")
            {
                var d = FindDevice(snap, id ?? "") ?? throw new RuleException($"no device with id '{id}'");
                list = new() { d };
            }
            else
            {
                list = DevicesOfType(snap, type ?? "");
                if (list.Count == 0) throw new RuleException($"no devices of type '{type}' in this home");
            }
            cls = AssistantPolicy.ClassOf(list[0].Name);
            if (cls == DeviceClass.ReadOnly)
                throw new RuleException($"'{list[0].Name}' is a read-only sensor and cannot be controlled by the assistant");
            return list;
        }

        private static Validated ValidateSetDevice(SetDeviceAction a, HomeSnapshot snap)
        {
            if (a.IsOn == null && a.Status.Count == 0) throw new RuleException("nothing to change: give is_on and/or status");
            var list = ResolveWritable(snap, "DeviceId", a.DeviceId, null, out var cls);
            var err = AssistantPolicy.CheckStatus(list[0].Name, a.Status, list, out var status);
            if (err != null) throw new RuleException(err);
            if (AlreadyInState(list, a.IsOn, status))
                throw new RuleException("nothing would change: the device is already in that state; tell the user");
            return new Validated(a with { Status = status }, AssistantPolicy.RiskFor(a.Tool, cls), null);
        }

        // true when every device already has the requested power state and status values
        private static bool AlreadyInState(List<Actuator> devices, bool? isOn, Dictionary<string, string> status) =>
            devices.All(d => (isOn == null || d.IsOn == isOn) &&
                             status.All(kv => d.Status.TryGetValue(kv.Key, out var cur) &&
                                              string.Equals(cur.Trim(), kv.Value, StringComparison.OrdinalIgnoreCase)));

        private static Validated ValidateByType(SetDevicesByTypeAction a, HomeSnapshot snap)
        {
            if (a.IsOn == null && a.Status.Count == 0) throw new RuleException("nothing to change: give is_on and/or status");
            var list = ResolveWritable(snap, "DeviceType", null, a.DeviceType, out var cls);
            var err = AssistantPolicy.CheckStatus(list[0].Name, a.Status, list, out var status);
            if (err != null) throw new RuleException(err);
            if (AlreadyInState(list, a.IsOn, status))
                throw new RuleException($"nothing would change: every {list[0].Name} is already in that state; tell the user");
            return new Validated(a with { DeviceType = list[0].Name, Status = status }, AssistantPolicy.RiskFor(a.Tool, cls), null);
        }

        private static Validated ValidateSchedule(CreateScheduleAction a, HomeSnapshot snap, DateTime nowIsrael)
        {
            if (a.Name.Length > 45) throw new RuleException("'name' must be at most 45 characters");
            if (a.Recurrence == "None" && a.StartTime <= nowIsrael)
                throw new RuleException($"a one-off schedule must be in the future (it is now {nowIsrael:yyyy-MM-ddTHH:mm} Israel time)");
            if (a.Recurrence == "Weekly" && a.RecurrenceDay == null) throw new RuleException("'recurrence_day' is required for Weekly");
            if (!a.IsOn && a.Status.Count > 0) throw new RuleException("status can only be set when is_on is true");
            var list = ResolveWritable(snap, a.Target, a.DeviceId, a.DeviceType, out var cls);
            var err = AssistantPolicy.CheckStatus(list[0].Name, a.Status, list, out var status);
            if (err != null) throw new RuleException(err);
            return new Validated(a with { Status = status, DeviceType = a.Target == "DeviceType" ? list[0].Name : null },
                AssistantPolicy.RiskFor(a.Tool, cls), null);
        }
    }
}
