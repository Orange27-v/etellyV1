namespace EtellyAI.Core.Models;

/// <summary>
/// Persisted onboarding status and setup profile for the desktop application.
/// </summary>
public sealed record UserOnboardingState(
    bool IsOnboarded,
    string UserName,
    string TargetRole,
    string PreferredModel,
    DateTimeOffset? CompletedAt,
    DateTimeOffset UpdatedAt)
{
    public static UserOnboardingState Default() => new(
        IsOnboarded: false,
        UserName: string.Empty,
        TargetRole: string.Empty,
        PreferredModel: "openai/gpt-4o-mini",
        CompletedAt: null,
        UpdatedAt: DateTimeOffset.UtcNow);
}
