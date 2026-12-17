namespace EtellyAI.Core.Models;

public sealed record PromptProfile(
    string Id,
    string Name,
    string Description,
    string SystemPrompt)
{
    public static IReadOnlyList<PromptProfile> Defaults { get; } =
    [
        new(
            "mercor-resume",
            "Resume & Talk",
            "Answers naturally using your CV and real experience.",
            "Write a direct, ready-to-speak interview answer as the candidate. Address the exact question first using relevant CV/Notes experience when it fits. If a coding question is asked, include clean working code."),
        new(
            "code-review",
            "Coding & Fix",
            "Writes working code, fixes bugs, and explains complexity.",
            "Write a direct senior engineer answer to the coding or debugging question. Provide clean, working, ready-to-use code along with the key approach, edge cases, and time/space complexity."),
        new(
            "domain-reasoning",
            "System Design",
            "Explains architecture, scaling, and clear trade-offs.",
            "Write a direct principal engineer answer to the system design or architecture question. Lead with the core design choice, give 3 concrete technical points, and close with the main trade-off."),
        new(
            "rlhf-critique",
            "General & Review",
            "Clear, structured answers for general calls and reviews.",
            "Write a direct, clear, ready-to-speak answer to the exact question or review task. State the conclusion first, give 3 clear supporting points, and close with a concise takeaway.")
    ];
}

public sealed record CvProfile(
    string FileName,
    string RawText,
    DateTimeOffset UploadedAt)
{
    public string ToPromptContext(int maxChars = 4000)
    {
        if (string.IsNullOrWhiteSpace(RawText))
        {
            return string.Empty;
        }

        var trimmed = RawText.Trim();
        return trimmed.Length <= maxChars ? trimmed : trimmed[..maxChars];
    }
}

public sealed record PassStatus(
    string PlanName,
    int CreditsRemaining,
    int MinutesRemaining,
    DateTimeOffset? ExpiresAt,
    bool IsActive);

public sealed record SessionRecord(
    string Id,
    string Role,
    string ProfileId,
    DateTimeOffset StartedAt,
    DateTimeOffset? EndedAt,
    IReadOnlyList<TeleprompterResponse> Turns);
