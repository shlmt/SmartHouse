namespace SmartHomeServer.Classes
{
    // What the house client answers to "RequestStateSnapshot".
    public class HomeSnapshot
    {
        public List<Actuator> Actuators { get; set; } = new();
        public List<Meter> Meters { get; set; } = new();
        public Dictionary<string, string> Environment { get; set; } = new();
    }

    public class AssistantStatusDto
    {
        public bool Configured { get; set; }
        public bool IsPro { get; set; }
        public bool HouseOnline { get; set; }
        public string? Provider { get; set; }
    }

    public class ChatMessageDto
    {
        public string Role { get; set; } = "";
        public string Content { get; set; } = "";
    }

    public class ChatRequestDto
    {
        public List<ChatMessageDto>? Messages { get; set; }
        public bool AutoApproveLowRisk { get; set; }
    }

    public class ChatStepDto
    {
        public string Tool { get; set; } = "";
        public string Label { get; set; } = "";
        public string Status { get; set; } = "ok"; // ok | error | denied
    }

    public class ActionCard
    {
        public string Id { get; set; } = "";
        public string Kind { get; set; } = ""; // the tool name
        public string Risk { get; set; } = "low"; // low | medium | high
        public string Title { get; set; } = "";
        public List<string> Lines { get; set; } = new();
        public string? Warning { get; set; }
        public string Status { get; set; } = "pending"; // pending | executed | failed
        public string? Result { get; set; }
        public DateTime ExpiresAt { get; set; }
    }

    public class ChatResponseDto
    {
        public string Reply { get; set; } = "";
        public List<ChatStepDto> Steps { get; set; } = new();
        public List<ActionCard> Actions { get; set; } = new();
        public List<string> Suggestions { get; set; } = new();
        public List<string> Pages { get; set; } = new();
    }
}
