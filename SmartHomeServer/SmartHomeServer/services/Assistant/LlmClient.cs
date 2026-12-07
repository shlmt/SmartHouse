using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SmartHomeServer.services.Assistant
{
    public record LlmToolCall(string Id, string Name, string ArgumentsJson);

    public record LlmReply(string? Content, List<LlmToolCall> ToolCalls, JsonObject AssistantMessage);

    // thrown for any provider problem; Message is safe to show to the user
    public class LlmException : Exception
    {
        public LlmException(string message) : base(message) { }
    }

    // OpenAI-compatible chat-completions client (non-streaming).
    public class LlmClient
    {
        private readonly HttpClient _http;
        private readonly AssistantSettings _settings;
        private readonly ILogger<LlmClient> _logger;

        public LlmClient(HttpClient http, AssistantSettings settings, ILogger<LlmClient> logger)
        {
            _http = http;
            _settings = settings;
            _logger = logger;
        }

        public async Task<LlmReply> CompleteAsync(IEnumerable<JsonNode> messages, JsonArray tools, CancellationToken ct)
        {
            var body = new JsonObject
            {
                ["model"] = _settings.Model,
                ["temperature"] = _settings.Temperature,
                ["messages"] = new JsonArray(messages.Select(m => m.DeepClone()).ToArray()),
            };
            if (tools.Count > 0)
            {
                body["tools"] = tools.DeepClone();
                body["tool_choice"] = "auto";
            }

            using var request = new HttpRequestMessage(HttpMethod.Post, _settings.BaseUrl + "/chat/completions")
            {
                Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _settings.ApiKey);

            string text;
            try
            {
                using var response = await _http.SendAsync(request, ct);
                text = await response.Content.ReadAsStringAsync(ct);
                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("Assistant provider returned HTTP {Status}", (int)response.StatusCode);
                    throw new LlmException("The assistant service is unavailable right now. Please try again in a moment.");
                }
            }
            catch (LlmException) { throw; }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
            catch (Exception ex)
            {
                _logger.LogWarning("Assistant provider call failed: {Type}", ex.GetType().Name);
                throw new LlmException("The assistant service is unavailable right now. Please try again in a moment.");
            }

            try
            {
                var message = JsonNode.Parse(text)?["choices"]?[0]?["message"]?.AsObject()
                    ?? throw new JsonException("no message");
                var calls = new List<LlmToolCall>();
                if (message["tool_calls"] is JsonArray arr)
                {
                    int i = 0;
                    foreach (var c in arr)
                    {
                        string name = c?["function"]?["name"]?.GetValue<string>() ?? "";
                        string args = c?["function"]?["arguments"] is JsonValue v && v.TryGetValue<string>(out var s) ? s
                            : c?["function"]?["arguments"]?.ToJsonString() ?? "{}";
                        calls.Add(new LlmToolCall(c?["id"]?.GetValue<string>() ?? $"call_{i}", name, args));
                        i++;
                    }
                }
                string? content = message["content"] is JsonValue cv && cv.TryGetValue<string>(out var cs) ? cs : null;
                // keep only what must be echoed back; some providers choke on extra fields
                var echo = new JsonObject { ["role"] = "assistant", ["content"] = content ?? "" };
                if (calls.Count > 0)
                {
                    echo["tool_calls"] = new JsonArray(calls.Select(c => (JsonNode)new JsonObject
                    {
                        ["id"] = c.Id,
                        ["type"] = "function",
                        ["function"] = new JsonObject { ["name"] = c.Name, ["arguments"] = c.ArgumentsJson },
                    }).ToArray());
                }
                return new LlmReply(content, calls, echo);
            }
            catch (Exception ex) when (ex is JsonException or InvalidOperationException or FormatException)
            {
                _logger.LogWarning("Assistant provider returned an unreadable response");
                throw new LlmException("The assistant returned an unreadable answer. Please try again.");
            }
        }
    }
}
