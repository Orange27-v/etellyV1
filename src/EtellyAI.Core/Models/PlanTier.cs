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

/// <summary>
/// Implements EtellyAI prepaid credit-to-token metering rules (1 Credit = 1,000 output tokens).
/// </summary>
public static class CreditMetering
{
    public const double SttCreditsPer15Seconds = 2.5; // 10 Credits / active minute

    public static double CalculateAnswerBurn(
        int outputTokens,
        int inputTokens = 0,
        bool hasScreenshot = false,
        bool deepReasoning = false)
    {
        var safeOut = Math.Max(0, outputTokens);
        var safeIn = Math.Max(0, inputTokens);

        double credits;
        if (hasScreenshot)
        {
            credits = 5.0 + (safeOut / 1000.0) * 1.5;
        }
        else if (deepReasoning)
        {
            credits = Math.Max(1.0, (safeOut / 1000.0) * 3.0);
        }
        else
        {
            credits = Math.Max(1.0, safeOut / 1000.0);
        }

        if (safeIn > 8000)
        {
            credits += ((safeIn - 8000) / 1000.0) * 0.25;
        }

        return Math.Round(credits, 2, MidpointRounding.AwayFromZero);
    }
}
