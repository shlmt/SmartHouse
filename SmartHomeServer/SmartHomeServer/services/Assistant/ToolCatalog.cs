using System.Text.Json.Nodes;

namespace SmartHomeServer.services.Assistant
{
    // Tool definitions sent to the model. Pro-only tools are not even offered to non-Pro users.
    public static class ToolCatalog
    {
        private const string ScenarioHelp =
            "trigger: {type, ...} with type one of: " +
            "sun {event: sunrise|sunset, offset: minutes -180..180}; " +
            "weather {metric: temp|humidity|wind, op: above|below, value: number} or {metric: rain, op: starts|stops}; " +
            "presence {event: left|arrived}; " +
            "device {target: DeviceId|DeviceType, deviceId|deviceType, field: isOn or a status key, op: is|above|below, value}; " +
            "meter {meterId, op: above|below, value: number}. Any trigger may also carry for (minutes >= 0). " +
            "conditions (0..5): {type: time, from: HH:MM, to: HH:MM} | {type: sun, state: day|night} | {type: presence, state: home|away} | {type: weather, state: dry|raining}. " +
            "actions (1..10): {kind: device, target: DeviceId|DeviceType, deviceId|deviceType, isOn: true|false (required), status?: {key: value}} | {kind: notify, message: text}. " +
            "Use the exact ids/types/meter ids from get_home_state.";

        private static JsonObject Tool(string name, string description, string parametersJson) => new()
        {
            ["type"] = "function",
            ["function"] = new JsonObject
            {
                ["name"] = name,
                ["description"] = description,
                ["parameters"] = JsonNode.Parse(parametersJson),
            },
        };

        private const string StatusProp = "\"status\":{\"type\":\"object\",\"description\":\"status keys to change, e.g. {\\\"tmp\\\":\\\"22\\\"}; keys must already exist on the device\"}";

        public static JsonArray For(bool isPro)
        {
            var all = new List<(string name, JsonObject def)>
            {
                ("get_home_state", Tool("get_home_state", "Read the current devices, meters and environment of the home, with what the assistant may change on each device. Optional filters.",
                    "{\"type\":\"object\",\"properties\":{\"room\":{\"type\":\"string\"},\"device_type\":{\"type\":\"string\"}}}")),
                ("list_schedules", Tool("list_schedules", "List the user's scheduled device tasks.", "{\"type\":\"object\",\"properties\":{}}")),
                ("list_scenarios", Tool("list_scenarios", "List the user's trigger-based scenarios.", "{\"type\":\"object\",\"properties\":{}}")),
                ("set_device", Tool("set_device", "Propose changing ONE device (power and/or status). The user may need to approve.",
                    "{\"type\":\"object\",\"properties\":{\"device_id\":{\"type\":\"string\"},\"is_on\":{\"type\":\"boolean\"}," + StatusProp + "},\"required\":[\"device_id\"]}")),
                ("set_devices_by_type", Tool("set_devices_by_type", "Propose changing ALL devices of one type (e.g. all lights). The user must approve.",
                    "{\"type\":\"object\",\"properties\":{\"device_type\":{\"type\":\"string\"},\"is_on\":{\"type\":\"boolean\"}," + StatusProp + "},\"required\":[\"device_type\"]}")),
                ("create_schedule", Tool("create_schedule", "Propose a schedule that changes a device or a device type at a time (Pro). start_time is Israel local time.",
                    "{\"type\":\"object\",\"properties\":{\"name\":{\"type\":\"string\"},\"start_time\":{\"type\":\"string\",\"description\":\"yyyy-MM-ddTHH:mm\"},\"recurrence\":{\"type\":\"string\",\"enum\":[\"None\",\"Daily\",\"Weekly\"]},\"recurrence_day\":{\"type\":\"string\",\"description\":\"English day name, only for Weekly\"},\"target\":{\"type\":\"string\",\"enum\":[\"DeviceId\",\"DeviceType\"]},\"device_id\":{\"type\":\"string\"},\"device_type\":{\"type\":\"string\"},\"is_on\":{\"type\":\"boolean\"}," + StatusProp + "},\"required\":[\"name\",\"start_time\",\"recurrence\",\"target\",\"is_on\"]}")),
                ("delete_schedule", Tool("delete_schedule", "Propose deleting a schedule by id (Pro).",
                    "{\"type\":\"object\",\"properties\":{\"id\":{\"type\":\"integer\"}},\"required\":[\"id\"]}")),
                ("create_scenario", Tool("create_scenario", "Propose a new scenario (Pro). " + ScenarioHelp,
                    "{\"type\":\"object\",\"properties\":{\"name\":{\"type\":\"string\"},\"icon\":{\"type\":\"string\"},\"trigger\":{\"type\":\"object\"},\"conditions\":{\"type\":\"array\",\"items\":{\"type\":\"object\"}},\"actions\":{\"type\":\"array\",\"items\":{\"type\":\"object\"}}},\"required\":[\"name\",\"trigger\",\"actions\"]}")),
                ("set_scenario_enabled", Tool("set_scenario_enabled", "Propose enabling or pausing a scenario by id (Pro).",
                    "{\"type\":\"object\",\"properties\":{\"id\":{\"type\":\"integer\"},\"enabled\":{\"type\":\"boolean\"}},\"required\":[\"id\",\"enabled\"]}")),
                ("run_scenario", Tool("run_scenario", "Propose running a scenario's actions now (Pro).",
                    "{\"type\":\"object\",\"properties\":{\"id\":{\"type\":\"integer\"}},\"required\":[\"id\"]}")),
                ("delete_scenario", Tool("delete_scenario", "Propose deleting a scenario by id (Pro).",
                    "{\"type\":\"object\",\"properties\":{\"id\":{\"type\":\"integer\"}},\"required\":[\"id\"]}")),
            };
            return new JsonArray(all.Where(t => isPro || !AssistantPolicy.Tools[t.name].ProOnly).Select(t => (JsonNode)t.def).ToArray());
        }

        public static string Label(string tool) => tool switch
        {
            "get_home_state" => "Checking the state of the home",
            "list_schedules" => "Reading your schedules",
            "list_scenarios" => "Reading your scenarios",
            "set_device" => "Preparing a device change",
            "set_devices_by_type" => "Preparing a change for a group of devices",
            "create_schedule" => "Preparing a schedule",
            "delete_schedule" => "Preparing to delete a schedule",
            "create_scenario" => "Preparing a scenario",
            "set_scenario_enabled" => "Preparing a scenario change",
            "run_scenario" => "Preparing to run a scenario",
            "delete_scenario" => "Preparing to delete a scenario",
            _ => "Unknown tool",
        };
    }
}
