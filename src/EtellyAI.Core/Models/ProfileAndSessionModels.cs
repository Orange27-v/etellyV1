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
            "Mercor Resume Deep-Dive",
            "Grounds every answer in your uploaded CV, projects, and measurable outcomes.",
            "Write a direct, ready-to-speak interview answer as the candidate. Address the exact question asked first, grounded in relevant CV/Notes experience only when it directly supports the answer."),
        new(
            "code-review",
            "Code Review & Debugging",
            "Analyzes code snippets or screenshots for bugs, complexity, and edge cases.",
            "Write a direct, ready-to-speak senior engineer answer to the exact coding or debugging question. State the root cause or approach clearly, give 3 concrete technical points, and close with how to verify it."),
        new(
            "rlhf-critique",
            "RLHF & Rubric Critique",
            "Evaluates model outputs against accuracy, helpfulness, and rubric criteria.",
            "Write a direct, ready-to-speak evaluation answering the exact rubric question. State the verdict clearly, give 3 specific criteria points, and close with a concise calibration takeaway."),
        new(
            "domain-reasoning",
            "Domain Reasoning",
            "Structured first-principles reasoning for system design and domain questions.",
            "Write a direct, ready-to-speak principal engineer answer to the exact system design or domain question. Lead with the core decision, give 3 concrete architectural points, and close with the key trade-off.")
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
