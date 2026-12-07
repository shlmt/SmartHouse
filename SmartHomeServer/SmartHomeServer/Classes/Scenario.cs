namespace SmartHomeServer.Classes;

// A trigger-based automation ("when X happens, do Y").
// The server only stores it; the house evaluates the trigger and runs the actions.
public partial class Scenario
{
    public int Id { get; set; }

    public string Name { get; set; } = null!;

    public Guid UserId { get; set; }

    public string? Icon { get; set; }

    // key of the ready-made template this scenario was created from (null = custom)
    public string? TemplateKey { get; set; }

    public bool IsEnabled { get; set; }

    // JSON: { trigger: {...}, conditions: [...], actions: [...] } - opaque to the server
    public string Definition { get; set; } = null!;

    public DateTime? LastTriggeredAt { get; set; } // UTC

    public int RunCount { get; set; }

    public virtual User User { get; set; } = null!;
}
