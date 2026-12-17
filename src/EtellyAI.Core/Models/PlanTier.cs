namespace EtellyAI.Core.Models;

public sealed record PlanTierDefinition(
    string Id,
    string Name,
    string PriceDisplay,
    double Credits,
    string CapacitySummary,
    int? SttCapSeconds)
{
    public static readonly IReadOnlyList<PlanTierDefinition> All =
    [
        new("free", "Free Trial", "\u20A60", 1500, "~1\u20132 mock sessions (15m STT cap)", 900),
        new("starter", "Starter", "\u20A615,000", 15000, "~15\u201320 full 30m interviews", null),
        new("standard", "Standard", "\u20A625,000", 25000, "~30\u201340 interviews + coding", null),
        new("pro", "Pro / Power", "\u20A645,000", 50000, "~65\u201380 interviews + priority", null)
    ];

    public static PlanTierDefinition GetById(string? id)
        => All.FirstOrDefault(t => string.Equals(t.Id, id, StringComparison.OrdinalIgnoreCase)) ?? All[0];
}

public sealed record UserWalletState(
    string PlanTierId,
    double CreditsRemaining,
    int SttSecondsUsed,
    bool DeepReasoningEnabled,
    DateTimeOffset UpdatedAt)
{
    public static UserWalletState Default()
    {
        var free = PlanTierDefinition.All[0];
        return new UserWalletState(free.Id, free.Credits, 0, false, DateTimeOffset.UtcNow);
    }
}

public sealed record ModelTokenRate(double InputUsdPer1M, double OutputUsdPer1M);

public sealed record AiModelCatalogItem(
    string Id,
    string Name,
    string Provider,
    string Tier,
    double InputUsdPer1M,
    double OutputUsdPer1M,
    double TypicalBurnCredits,
    string UpstreamOpenRouterModel);

/// <summary>
/// Full 14-model catalog and per-1M USD token rate registry.
/// Dynamically adjusts burn rate on selection while mapping to live OpenRouter endpoints.
/// </summary>
public static class ModelPricingRegistry
{
    public static readonly IReadOnlyList<AiModelCatalogItem> Catalog =
    [
        new("openai/gpt-4o-mini",  "GPT-4o mini",               "OpenAI",   "Budget",          0.15,  0.60,   3.21, "openai/gpt-4o-mini"),
        new("claude-haiku-5.5",    "Claude Haiku 5.5",          "Claude",   "Budget",          0.10,  0.50,   2.39, "anthropic/claude-3.5-haiku"),
        new("gpt-6-luna",          "GPT-6 Luna",                "OpenAI",   "Budget",          0.10,  0.50,   2.39, "openai/gpt-4o-mini"),
        new("deepseek-v4.1-flash", "DeepSeek V4.1 Flash",       "DeepSeek", "Budget",          0.30,  1.20,   6.63, "deepseek/deepseek-chat"),
        new("gemini-3.8-flash",    "Gemini 3.8 Flash",          "Gemini",   "Budget / Fast",   0.75,  3.75,  17.92, "google/gemini-2.5-flash"),
        new("gpt-6.1-terra",       "GPT-6.1 Terra",             "OpenAI",   "Mid-Level",       1.00,  5.00,  23.89, "openai/gpt-4o-mini"),
        new("gemini-4-hydrogen",   "Gemini 4 Hydrogen",         "Gemini",   "Mid-Level",       1.50,  7.50,  35.89, "google/gemini-2.5-flash"),
        new("claude-sonnet-5.5",   "Claude Sonnet 5.5",         "Claude",   "Mid-Flagship",    2.00, 10.00,  47.77, "anthropic/claude-sonnet-4"),
        new("gpt-6.2-sol",         "GPT-6.2 Sol",               "OpenAI",   "Mid-Flagship",    2.00, 10.00,  47.77, "openai/gpt-4o"),
        new("openai/gpt-4o",       "GPT-4o",                    "OpenAI",   "Mid-Flagship",    2.50, 10.00,  53.55, "openai/gpt-4o"),
        new("gemini-4-neon",       "Gemini 4 Neon",             "Gemini",   "High / Flagship", 3.00, 15.00,  71.77, "google/gemini-2.5-pro"),
        new("claude-opus-5.5",     "Claude Opus 5.5",           "Claude",   "High / Coding",   4.00, 20.00,  95.54, "anthropic/claude-sonnet-4"),
        new("gemini-4-carbon",     "Gemini 4 Carbon",           "Gemini",   "High / Flagship", 4.00, 20.00,  95.54, "google/gemini-2.5-pro"),
        new("claude-fable-5.2",    "Claude Fable 5.2",          "Claude",   "Heavy Reasoning", 8.00, 40.00, 192.31, "anthropic/claude-sonnet-4"),
        new("gpt-6.3-astra",       "GPT-6.3 Astra (Standard)",  "OpenAI",   "Ultra Flagship",  8.00, 40.00, 192.31, "openai/gpt-4o"),
        new("gpt-6.3-astra-fast",  "GPT-6.3 Astra (Fast)",      "OpenAI",   "Ultra Fast",     16.00, 80.00, 384.62, "openai/gpt-4o")
    ];

    private static readonly Dictionary<string, ModelTokenRate> LegacyRates = new(StringComparer.OrdinalIgnoreCase)
    {
        ["openai/gpt-4o-mini"]           = new(0.15, 0.60),
        ["openai/gpt-4o"]                = new(2.50, 10.00),
        ["google/gemini-2.5-flash"]      = new(0.30, 2.50),
        ["google/gemini-2.5-pro"]        = new(1.25, 10.00),
        ["google/gemini-4-neon"]         = new(3.00, 15.00),
        ["anthropic/claude-3.5-haiku"]   = new(0.80, 4.00),
        ["anthropic/claude-3.5-sonnet"]  = new(3.00, 15.00),
        ["anthropic/claude-sonnet-4"]    = new(3.00, 15.00),
        ["deepseek/deepseek-chat"]       = new(0.30, 1.20)
    };

    private static readonly ModelTokenRate DefaultRate = new(0.10, 0.50);

    public static AiModelCatalogItem? FindCatalogItem(string? modelId)
    {
        if (string.IsNullOrWhiteSpace(modelId)) return null;
        var key = modelId.Trim();
        return Catalog.FirstOrDefault(m => string.Equals(m.Id, key, StringComparison.OrdinalIgnoreCase));
    }

    public static string ResolveUpstreamModel(string? modelId)
    {
        if (string.IsNullOrWhiteSpace(modelId)) return "openai/gpt-4o-mini";
        var item = FindCatalogItem(modelId);
        if (item is not null) return item.UpstreamOpenRouterModel;
        return modelId.Trim();
    }

    public static ModelTokenRate GetRate(string? modelId)
    {
        if (string.IsNullOrWhiteSpace(modelId)) return DefaultRate;
        var key = modelId.Trim();

        var item = FindCatalogItem(key);
        if (item is not null) return new ModelTokenRate(item.InputUsdPer1M, item.OutputUsdPer1M);

        if (LegacyRates.TryGetValue(key, out var exact)) return exact;

        foreach (var kv in LegacyRates)
        {
            if (key.Contains(kv.Key, StringComparison.OrdinalIgnoreCase))
                return kv.Value;
        }
        return DefaultRate;
    }
}

/// <summary>
/// Implements EtellyAI token-metered credit burn with a strict 66.7% net profit floor
/// (3x markup over raw USD API cost at ₦1,530/$1 => max ₦5,000 API spend per ₦15,000 Starter plan).
/// </summary>
public static class CreditMetering
{
    public const double FxNgnPerUsd = 1530.0;
    public const double ProfitFloorMarkup = 3.0; // 33.3% max API cost -> 66.7% min net margin

    // Deepgram Nova-3 ($0.0077/min = ₦11.78/min) * 3x markup = 35.34 cr/min -> 9.0 cr per 15s (36 cr/min, 67.3% margin)
    public const double SttCreditsPer15Seconds = 9.0;

    public static double CalculateModelAnswerBurn(
        string? modelId,
        int inputTokens,
        int outputTokens,
        bool hasScreenshot = false)
    {
        var rate = ModelPricingRegistry.GetRate(modelId);
        var safeIn = Math.Max(0, inputTokens);
        var safeOut = Math.Max(0, outputTokens);

        // If upstream omitted usage counts, apply conservative baseline estimates so we never underbill.
        if (safeIn == 0) safeIn = hasScreenshot ? 3500 : 2000;
        if (safeOut == 0) safeOut = hasScreenshot ? 350 : 250;

        var usdCost = (safeIn / 1_000_000.0) * rate.InputUsdPer1M
                    + (safeOut / 1_000_000.0) * rate.OutputUsdPer1M;

        var ngnCredits = usdCost * FxNgnPerUsd * ProfitFloorMarkup;
        var minFloor = hasScreenshot ? 5.0 : 0.5;
        return Math.Round(Math.Max(minFloor, ngnCredits), 2, MidpointRounding.AwayFromZero);
    }

    public static double CalculateAnswerBurn(
        int outputTokens,
        int inputTokens = 0,
        bool hasScreenshot = false,
        bool deepReasoning = false)
    {
        var effectiveModel = (deepReasoning || hasScreenshot) ? "openai/gpt-4o" : "openai/gpt-4o-mini";
        return CalculateModelAnswerBurn(effectiveModel, inputTokens, outputTokens, hasScreenshot);
    }
}
