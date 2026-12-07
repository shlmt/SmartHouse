using Microsoft.AspNetCore.SignalR;
using SmartHomeServer.Classes;
using SmartHomeServer.Hubs;

namespace SmartHomeServer.services.Assistant
{
    // The only place the assistant talks to the house. The server keeps no device state: the snapshot is
    // requested from the house client every time it is needed.
    public class HomeGateway
    {
        private static readonly TimeSpan SnapshotTimeout = TimeSpan.FromSeconds(5);
        private readonly IHubContext<SystemHub> _hub;
        private readonly ILogger<HomeGateway> _logger;

        public HomeGateway(IHubContext<SystemHub> hub, ILogger<HomeGateway> logger)
        {
            _hub = hub;
            _logger = logger;
        }

        public bool IsHouseOnline(Guid userId) => !string.IsNullOrEmpty(SystemHub.GetSystem(userId.ToString()).house);

        // null = house offline, timed out, or answered with an error
        public async Task<HomeSnapshot?> GetSnapshotAsync(Guid userId, CancellationToken ct)
        {
            string? house = SystemHub.GetSystem(userId.ToString()).house;
            if (string.IsNullOrEmpty(house)) return null;
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            cts.CancelAfter(SnapshotTimeout);
            try
            {
                var snap = await _hub.Clients.Client(house).InvokeAsync<HomeSnapshot>("RequestStateSnapshot", cts.Token);
                if (snap == null) return null;
                snap.Actuators ??= new();
                foreach (var a in snap.Actuators)
                {
                    a.Status ??= new();
                    a.Id ??= ""; a.Name ??= ""; a.Room ??= "";
                }
                snap.Meters ??= new();
                snap.Environment ??= new();
                return snap;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
            catch (Exception ex)
            {
                _logger.LogWarning("House snapshot failed: {Type}", ex.GetType().Name);
                return null;
            }
        }

        // house + every dashboard of this user, like ScheduledTaskService does
        public async Task BroadcastAsync(Guid userId, string method, params object?[] args)
        {
            var (house, dashboards) = SystemHub.GetSystem(userId.ToString());
            if (string.IsNullOrEmpty(house)) return;
            await _hub.Clients.Client(house).SendCoreAsync(method, args);
            string[] dashIds;
            try { dashIds = dashboards?.ToArray() ?? Array.Empty<string>(); }
            catch { dashIds = Array.Empty<string>(); }
            foreach (var id in dashIds)
                await _hub.Clients.Client(id).SendCoreAsync(method, args);
        }

        public async Task NotifyHouseAsync(Guid userId, string method, params object?[] args)
        {
            string? house = SystemHub.GetSystem(userId.ToString()).house;
            if (!string.IsNullOrEmpty(house)) await _hub.Clients.Client(house).SendCoreAsync(method, args);
        }
    }
}
