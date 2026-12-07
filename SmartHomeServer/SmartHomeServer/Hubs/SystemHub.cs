using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion.Internal;
using SmartHomeServer.Classes;
using System;
using System.Collections.Concurrent;
using System.Security.Claims;

namespace SmartHomeServer.Hubs
{
    [Authorize]
    public class SystemHub:Hub
    {
        private static readonly ConcurrentDictionary<string, (string house, List<string> dashboards)> SystemConnections = new();
        private readonly MyDbContext _db;

        public SystemHub(MyDbContext db)
        {
            _db = db;
        }

        // connections of one system, for code outside the hub (controllers, background services)
        public static (string house, List<string> dashboards) GetSystem(string systemId) =>
            !string.IsNullOrEmpty(systemId) && SystemConnections.TryGetValue(systemId, out var pair) ? pair : (null, null);

        public async Task ConnectHouse(Actuator[] actuators, Meter[] meters)
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair) && pair.dashboards != null)
            {
                SystemConnections[systemId] = (Context.ConnectionId, pair.dashboards);
                foreach (var dashId in pair.dashboards)
                {
                    await Clients.Client(dashId).SendAsync("HouseConnected", new { actuators, meters });
                }
            }
            else
            {
                SystemConnections[systemId] = (Context.ConnectionId, new List<string>());
            }
            await Clients.Caller.SendAsync("Connected", "house connected successfully.");
        }

        public async Task ConnectDashboard()
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair))
            {
                if (pair.house != null)
                {
                    SystemConnections[systemId].dashboards.Add(Context.ConnectionId);
                    await Clients.Client(pair.house).SendAsync("DashboardConnected", Context.ConnectionId);
                    await Clients.Caller.SendAsync("Connected", "dashboard connected successfully.");
                }
                else
                {
                    pair.dashboards.Add(Context.ConnectionId);
                    await Clients.Caller.SendAsync("Connected", "No HOUSE found for this systemId.");
                }
            }
            else
            {
                SystemConnections[systemId] = (null, new List<string> { Context.ConnectionId });
                await Clients.Caller.SendAsync("Connected", "No SYSTEM found for this systemId.");
            }
        }

        public async Task SendMessage(string senderType, string message)
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair))
            {
                if (senderType == "HOUSE" && pair.dashboards != null)
                {
                    foreach (var dashId in pair.dashboards)
                    {
                        await Clients.Client(dashId).SendAsync("ReceiveMessage", message);
                    }
                }
                else if (senderType == "DASHBOARD" && pair.house != null)
                {
                    await Clients.Client(pair.house).SendAsync("ReceiveMessage", message);
                }
            }
        }

        public async Task SendDataToSpecificDashboard(string dashId, Actuator[] actuators, Meter[] meters)
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair))
            {
                if (pair.dashboards.Contains(dashId))
                {
                    await Clients.Client(dashId).SendAsync("ReceiveInitData", new { actuators, meters });
                }
                else
                {
                    await Clients.Caller.SendAsync("Error", "The specified dashboard is not connected under this systemId.");
                }
            }
            else
            {
                await Clients.Caller.SendAsync("Error", "systemId not found.");
            }
        }

        public async Task NotifyActuatorChange(Operation action, Actuator deviceData)
        {
            string systemId = Context?.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (deviceData == null && Clients?.Caller != null)
            {
                await Clients.Caller.SendAsync("Error", "deviceData is null.");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair))
            {
                if(pair.house != null && pair.house != Context?.ConnectionId)
                {
                    await Clients.Client(pair.house).SendAsync("ReceiveDataChangeNotification", action, DeviceType.Actuator.ToString(), deviceData);
                }
                foreach (var dashId in pair.dashboards)
                {
                    await Clients.Client(dashId).SendAsync("ReceiveDataChangeNotification", action, DeviceType.Actuator.ToString(), deviceData);
                }
            }
            else
            {
                await Clients.Caller.SendAsync("Error", "systemId not found.");
            }
        }

        public async Task NotifyActuatorChangeAll(string name, bool? isOn, Dictionary<string, string> status)
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (string.IsNullOrEmpty(name))
            {
                await Clients.Caller.SendAsync("Error", "invalid name");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair))
            {
                if (pair.house != null && pair.house != Context.ConnectionId)
                {
                    await Clients.Client(pair.house).SendAsync("RecieveActuatorChangeAll", name, isOn, status );
                }
                foreach (var dashId in pair.dashboards)
                {
                    await Clients.Client(dashId).SendAsync("RecieveActuatorChangeAll", name, isOn, status);
                }
            }
            else
            {
                await Clients.Caller.SendAsync("Error", "systemId not found.");
            }
        }

        public async Task NotifyMeterChange(Operation action, Meter data)
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (data == null)
            {
                await Clients.Caller.SendAsync("Error", "data is null.");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair))
            {
                if (pair.house != Context.ConnectionId)
                {
                    if(action == Operation.Update)
                    {
                        await Clients.Caller.SendAsync("Error", $"Dashboard can't update meter data.");
                        return;
                    }
                    await Clients.Client(pair.house).SendAsync("ReceiveDataChangeNotification", action, "meter", data);
                }
                foreach (var dashId in pair.dashboards)
                {
                    await Clients.Client(dashId).SendAsync("ReceiveDataChangeNotification", action, "meter", data);
                }
            }
            else
            {
                await Clients.Caller.SendAsync("Error", "systemId not found.");
            }
        }

        public async Task NotifySensorAlert(string sensor, string room, string msg)
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (string.IsNullOrEmpty(sensor))
            {
                await Clients.Caller.SendAsync("Error", "which sensor sent this alert?");
                return;
            }
            if (SystemConnections.TryGetValue(systemId, out var pair))
            {
                if (pair.house != Context.ConnectionId)
                {
                    await Clients.Caller.SendAsync("Error", "Dashboard can't send sonsor's alert.");
                    return;
                }
                foreach (var dashId in pair.dashboards)
                {
                    await Clients.Client(dashId).SendAsync("NotifySensorAlert", sensor, room, msg);
                }
            }
            else
            {
                await Clients.Caller.SendAsync("Error", "systemId not found.");
            }
        }

        // ===== Camera streaming: WebRTC signaling only. Video flows house <-> dashboard directly (peer-to-peer). =====

        // dashboard -> house: "start streaming cameraId to me"
        public async Task RequestCameraStream(string cameraId)
        {
            var pair = await GetCallerSystem();
            if (pair == null) return;
            if (pair.Value.house == null)
            {
                await Clients.Caller.SendAsync("CameraStreamError", cameraId, "house is not connected.");
                return;
            }
            await Clients.Client(pair.Value.house).SendAsync("CameraStreamRequested", Context.ConnectionId, cameraId);
        }

        // dashboard -> house: "stop streaming cameraId to me"
        public async Task StopCameraStream(string cameraId)
        {
            var pair = await GetCallerSystem();
            if (pair?.house == null) return;
            await Clients.Client(pair.Value.house).SendAsync("CameraStreamStopped", Context.ConnectionId, cameraId);
        }

        // relay of SDP offer/answer, ICE candidates and errors between the house and one of its dashboards.
        // type: "offer" | "answer" | "ice" | "error"; payload: JSON string (opaque to the server)
        public async Task SendWebRtcSignal(string targetConnId, string cameraId, string type, string payload)
        {
            var pair = await GetCallerSystem();
            if (pair == null) return;
            var (house, dashboards) = pair.Value;
            bool callerIsHouse = house == Context.ConnectionId;
            bool allowed = callerIsHouse ? dashboards.Contains(targetConnId) : targetConnId == house;
            if (!allowed)
            {
                await Clients.Caller.SendAsync("Error", "WebRTC target is not part of this system.");
                return;
            }
            await Clients.Client(targetConnId).SendAsync("ReceiveWebRtcSignal", Context.ConnectionId, cameraId, type, payload);
        }

        // ===== Scenarios (trigger-based automations): stored here, evaluated and run by the house. =====

        // house -> dashboards: "this scenario just ran" (also keeps the last run / run count)
        public async Task NotifyScenarioRun(int scenarioId, string? message)
        {
            var pair = await GetCallerSystem();
            if (pair == null) return;
            if (pair.Value.house != Context.ConnectionId)
            {
                await Clients.Caller.SendAsync("Error", "Only the house runs scenarios.");
                return;
            }
            var userId = new Guid(Context.User!.FindFirst(ClaimTypes.NameIdentifier)!.Value);
            var scenario = await _db.Scenarios.FirstOrDefaultAsync(s => s.Id == scenarioId && s.UserId == userId);
            if (scenario == null) return;
            scenario.LastTriggeredAt = DateTime.UtcNow;
            scenario.RunCount++;
            await _db.SaveChangesAsync();
            foreach (var dashId in pair.Value.dashboards)
            {
                await Clients.Client(dashId).SendAsync("ScenarioRan", scenario.Id, scenario.Name, scenario.LastTriggeredAt, scenario.RunCount, message);
            }
        }

        // dashboard -> house: run the actions of a scenario now, whatever its trigger says
        public async Task RunScenario(int scenarioId)
        {
            var pair = await GetCallerSystem();
            if (pair == null) return;
            if (pair.Value.house == null)
            {
                await Clients.Caller.SendAsync("Error", "house is not connected.");
                return;
            }
            await Clients.Client(pair.Value.house).SendAsync("ScenarioRunRequested", scenarioId);
        }

        // house -> dashboards: what the triggers currently see (weather, sun, who's home). Not stored.
        public async Task NotifyEnvironment(Dictionary<string, string> environment)
        {
            var pair = await GetCallerSystem();
            if (pair == null || pair.Value.house != Context.ConnectionId) return;
            foreach (var dashId in pair.Value.dashboards)
            {
                await Clients.Client(dashId).SendAsync("ReceiveEnvironment", environment);
            }
        }

        private async Task<(string house, List<string> dashboards)?> GetCallerSystem()
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return null;
            }
            if (!SystemConnections.TryGetValue(systemId, out var pair))
            {
                await Clients.Caller.SendAsync("Error", "systemId not found.");
                return null;
            }
            return pair;
        }

        public override async Task OnDisconnectedAsync(Exception exception)
        {
            string systemId = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(systemId))
            {
                await Clients.Caller.SendAsync("Auth Error", "invalid systemId. please login");
                return;
            }
            if (!string.IsNullOrEmpty(systemId))
            {
                var pair = SystemConnections[systemId];

                if (pair.house == Context.ConnectionId)
                {
                    foreach (var dashId in pair.dashboards.ToList()) // copy: other disconnects may modify the list
                    {
                        await Clients.Client(dashId).SendAsync("HouseDisconnected", "house has disconnected.");
                    }
                    if(pair.dashboards.Count == 0)
                        SystemConnections.TryRemove(systemId, out _);
                    else
                        SystemConnections[systemId] = (null, pair.dashboards);
                }
                else if (pair.dashboards.Contains(Context.ConnectionId))
                {
                    pair.dashboards.Remove(Context.ConnectionId);
                    if (pair.house != null) // close all camera streams of this dashboard
                        await Clients.Client(pair.house).SendAsync("CameraStreamStopped", Context.ConnectionId, null);
                    if (pair.dashboards.Count == 0 && pair.house==null)
                    {
                        SystemConnections.TryRemove(systemId, out _);
                    }
                }
            }
            await base.OnDisconnectedAsync(exception);
        }

        public override Task OnConnectedAsync()
        {
            Console.WriteLine("UserConnected " + Context.ConnectionId);
            Console.WriteLine(Context.User?.FindFirst(ClaimTypes.Role)?.Value);
            Console.WriteLine(Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value);
            return base.OnConnectedAsync();
        }
    }
}
