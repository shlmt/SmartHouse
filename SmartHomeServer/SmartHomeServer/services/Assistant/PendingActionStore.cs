using SmartHomeServer.Classes;
using System.Collections.Concurrent;
using System.Security.Cryptography;

namespace SmartHomeServer.services.Assistant
{
    public class PendingAction
    {
        public string Id { get; init; } = "";
        public Guid UserId { get; init; }
        public ProposedAction Action { get; init; } = null!;
        public Risk Risk { get; init; }
        public ActionCard Card { get; init; } = null!;
        public DateTime ExpiresAt { get; init; }
        public DateTime CreatedAt { get; init; }
    }

    // In-memory only: pending actions are short-lived (10 min) and die with the process on purpose.
    public class PendingActionStore
    {
        private readonly ConcurrentDictionary<string, PendingAction> _items = new();
        private readonly object _evictLock = new();

        public PendingAction Add(Guid userId, ProposedAction action, Risk risk, CardText text)
        {
            var now = DateTime.UtcNow;
            var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
            var pending = new PendingAction
            {
                Id = id, UserId = userId, Action = action, Risk = risk, CreatedAt = now,
                ExpiresAt = now + AssistantPolicy.PendingLifetime,
                Card = new ActionCard
                {
                    Id = id, Kind = action.Tool, Risk = risk.ToString().ToLowerInvariant(), Title = text.Title,
                    Lines = text.Lines, Warning = text.Warning, Status = "pending", ExpiresAt = now + AssistantPolicy.PendingLifetime,
                },
            };
            _items[id] = pending;
            lock (_evictLock)
            {
                foreach (var kv in _items.Where(k => k.Value.ExpiresAt <= now).ToList()) _items.TryRemove(kv);
                var mine = _items.Values.Where(p => p.UserId == userId).OrderBy(p => p.CreatedAt).ToList();
                for (int i = 0; i < mine.Count - AssistantPolicy.MaxPendingPerUser; i++)
                    _items.TryRemove(new KeyValuePair<string, PendingAction>(mine[i].Id, mine[i]));
            }
            return pending;
        }

        // atomic and single use: only one caller can ever get a given action; other users' ids are untouched
        public PendingAction? TryTake(Guid userId, string id)
        {
            if (!_items.TryGetValue(id ?? "", out var p) || p.UserId != userId) return null;
            if (!_items.TryRemove(new KeyValuePair<string, PendingAction>(id!, p))) return null;
            return p.ExpiresAt > DateTime.UtcNow ? p : null;
        }
    }
}
