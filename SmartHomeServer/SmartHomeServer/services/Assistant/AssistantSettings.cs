namespace SmartHomeServer.services.Assistant
{
    // Resolved once at startup from the "Assistant" config section + env vars. The key is never logged.
    public class AssistantSettings
    {
        public string? Provider { get; init; }
        public string Model { get; init; } = "";
        public string BaseUrl { get; init; } = "";
        public string? ApiKey { get; init; }
        public double Temperature { get; init; } = 0.2;
        public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);

        public static AssistantSettings Resolve(IConfiguration config)
        {
            var section = config.GetSection("Assistant");
            string? provider = Clean(section["Provider"]);
            string? configKey = Clean(section["ApiKey"]);
            string? groq = Clean(Environment.GetEnvironmentVariable("GROQ_API_KEY"));
            string? gemini = Clean(Environment.GetEnvironmentVariable("GEMINI_API_KEY"));

            if (provider == null)
                provider = configKey != null || groq != null ? "Groq" : gemini != null ? "Gemini" : null;
            bool isGemini = string.Equals(provider, "Gemini", StringComparison.OrdinalIgnoreCase);
            string? key = configKey ?? (isGemini ? gemini : groq);

            string defaultUrl = isGemini ? "https://generativelanguage.googleapis.com/v1beta/openai" : "https://api.groq.com/openai/v1";
            string defaultModel = isGemini ? "gemini-2.5-flash" : "llama-3.3-70b-versatile";
            double temp = double.TryParse(section["Temperature"], System.Globalization.NumberStyles.Float,
                System.Globalization.CultureInfo.InvariantCulture, out var t) ? t : 0.2;
            return new AssistantSettings
            {
                Provider = provider == null ? null : (isGemini ? "Gemini" : "Groq"),
                Model = Clean(section["Model"]) ?? defaultModel,
                BaseUrl = (Clean(section["BaseUrl"]) ?? defaultUrl).TrimEnd('/'),
                ApiKey = key,
                Temperature = temp,
            };
        }

        private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
    }
}
