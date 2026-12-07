using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SmartHomeServer.Classes;
using SmartHomeServer.services.Assistant;
using System.Security.Claims;

// Chat assistant. Available to every logged-in user; Pro-only tools are gated inside the assistant services.
[Authorize]
[Route("api/[controller]")]
[ApiController]
public class AssistantController : ControllerBase
{
    public const string RateLimitPolicy = "assistant-chat";
    private const int MaxMessageLength = 2000;
    private const int MaxMessages = 20;

    private readonly AssistantSettings _settings;
    private readonly AssistantAgent _agent;
    private readonly HomeGateway _home;
    private readonly PendingActionStore _store;
    private readonly ActionExecutor _executor;

    public AssistantController(AssistantSettings settings, AssistantAgent agent, HomeGateway home, PendingActionStore store, ActionExecutor executor)
    {
        _settings = settings; _agent = agent; _home = home; _store = store; _executor = executor;
    }

    private Guid? UserId => Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : null;
    private bool IsPro => User.IsInRole("Pro") || User.IsInRole("Admin");

    [HttpGet("status")]
    public ActionResult<AssistantStatusDto> Status()
    {
        if (UserId is not Guid userId) return Unauthorized();
        return new AssistantStatusDto
        {
            Configured = _settings.IsConfigured, IsPro = IsPro, HouseOnline = _home.IsHouseOnline(userId), Provider = _settings.Provider,
        };
    }

    [HttpPost("chat")]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<ActionResult<ChatResponseDto>> Chat(ChatRequestDto? request, CancellationToken ct)
    {
        if (UserId is not Guid userId) return Unauthorized();
        if (!_settings.IsConfigured) return StatusCode(503, new { message = "The assistant is not configured on this server." });

        var messages = (request?.Messages ?? new())
            .Where(m => m != null && (m.Role == "user" || m.Role == "assistant") && !string.IsNullOrWhiteSpace(m.Content))
            .Select(m => new ChatMessageDto { Role = m.Role, Content = m.Content.Length > MaxMessageLength ? m.Content[..MaxMessageLength] : m.Content })
            .TakeLast(MaxMessages).ToList();
        if (messages.Count == 0) return BadRequest(new { message = "Please write a message." });
        if (messages[^1].Role != "user") return BadRequest(new { message = "The last message must be from the user." });

        try
        {
            return await _agent.ChatAsync(userId, IsPro, messages, request!.AutoApproveLowRisk, ct);
        }
        catch (LlmException ex)
        {
            return StatusCode(502, new { message = ex.Message });
        }
    }

    [HttpPost("actions/{id}/confirm")]
    public async Task<ActionResult<ActionCard>> Confirm(string id, CancellationToken ct)
    {
        if (UserId is not Guid userId) return Unauthorized();
        var pending = _store.TryTake(userId, id);
        if (pending == null) return NotFound(new { message = "This action was not found, has expired, or was already used." });

        var result = await _executor.ExecuteAsync(userId, IsPro, pending.Action, pending.Risk, ct);
        pending.Card.Status = result.Ok ? "executed" : "failed";
        pending.Card.Result = result.Message;
        return pending.Card;
    }

    [HttpPost("actions/{id}/reject")]
    public IActionResult Reject(string id)
    {
        if (UserId is not Guid userId) return Unauthorized();
        _store.TryTake(userId, id);
        return NoContent();
    }
}
