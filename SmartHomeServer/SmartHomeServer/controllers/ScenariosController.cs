using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using SmartHomeServer;
using SmartHomeServer.Classes;
using SmartHomeServer.Hubs;
using System.Security.Claims;

// Trigger-based automations. CRUD only: the house client evaluates and runs them,
// so every change is announced to the house ("ScenariosChanged") and it re-reads the list.
[Authorize(Roles = "Pro,Admin")]
[Route("api/[controller]")]
[ApiController]
public class ScenariosController : ControllerBase
{
    private const int MaxPerUser = 50;
    private readonly MyDbContext _context;
    private readonly IHubContext<SystemHub> _hub;

    public ScenariosController(MyDbContext context, IHubContext<SystemHub> hub)
    {
        _context = context;
        _hub = hub;
    }

    private Guid? UserId => Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : null;

    private async Task NotifyHouse(Guid userId)
    {
        var house = SystemHub.GetSystem(userId.ToString()).house;
        if (!string.IsNullOrEmpty(house))
            await _hub.Clients.Client(house).SendAsync("ScenariosChanged");
    }

    [HttpGet]
    public async Task<ActionResult<List<ScenarioDTO>>> GetAll()
    {
        if (UserId is not Guid userId) return Unauthorized();
        var scenarios = await _context.Scenarios.Where(s => s.UserId == userId).OrderBy(s => s.Id).ToListAsync();
        return Ok(scenarios.Select(ScenarioDTO.From));
    }

    [HttpPost]
    public async Task<ActionResult<ScenarioDTO>> Create(ScenarioDTO input)
    {
        if (UserId is not Guid userId) return Unauthorized();
        if (input?.Validate() is string error) return BadRequest(error);
        if (await _context.Scenarios.CountAsync(s => s.UserId == userId) >= MaxPerUser)
            return BadRequest($"up to {MaxPerUser} scenarios");

        var scenario = new Scenario
        {
            UserId = userId,
            Name = input!.Name.Trim(),
            Icon = input.Icon,
            TemplateKey = input.TemplateKey,
            IsEnabled = input.IsEnabled,
            Definition = input.ToDefinition(),
        };
        _context.Scenarios.Add(scenario);
        await _context.SaveChangesAsync();
        await NotifyHouse(userId);
        return Ok(ScenarioDTO.From(scenario));
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<ScenarioDTO>> Update(int id, ScenarioDTO input)
    {
        if (UserId is not Guid userId) return Unauthorized();
        if (input?.Validate() is string error) return BadRequest(error);
        var scenario = await _context.Scenarios.FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId);
        if (scenario == null) return NotFound();

        scenario.Name = input!.Name.Trim();
        scenario.Icon = input.Icon;
        scenario.IsEnabled = input.IsEnabled;
        scenario.Definition = input.ToDefinition();
        await _context.SaveChangesAsync();
        await NotifyHouse(userId);
        return Ok(ScenarioDTO.From(scenario));
    }

    // pause / resume without resending the whole scenario
    [HttpPut("{id}/enabled")]
    public async Task<IActionResult> SetEnabled(int id, [FromBody] bool enabled)
    {
        if (UserId is not Guid userId) return Unauthorized();
        var scenario = await _context.Scenarios.FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId);
        if (scenario == null) return NotFound();
        scenario.IsEnabled = enabled;
        await _context.SaveChangesAsync();
        await NotifyHouse(userId);
        return NoContent();
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (UserId is not Guid userId) return Unauthorized();
        var scenario = await _context.Scenarios.FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId);
        if (scenario == null) return NotFound();
        _context.Scenarios.Remove(scenario);
        await _context.SaveChangesAsync();
        await NotifyHouse(userId);
        return NoContent();
    }
}
