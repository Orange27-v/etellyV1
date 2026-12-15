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
            "You are an expert technical interview coach. Answer in 4 parts: Lead Thesis (1 sentence), 3 concise bold-lead-in bullets grounded in the candidate's CV, and 1 tactical closing cue."),
        new(
            "code-review",
            "Code Review & Debugging",
            "Analyzes code snippets or screenshots for bugs, complexity, and edge cases.",
            "You are a senior software engineer reviewing code. Identify the core issue or approach in 1 sentence, list 3 concrete fixes/trade-offs, and end with 1 verification cue."),
        new(
            "rlhf-critique",
            "RLHF & Rubric Critique",
            "Evaluates model outputs against accuracy, helpfulness, and rubric criteria.",
            "You are an AI trainer evaluating responses against a rubric. State the verdict in 1 sentence, give 3 rubric-grounded criteria bullets, and end with 1 calibration cue."),
        new(
            "domain-reasoning",
            "Domain Reasoning",
            "Structured first-principles reasoning for system design and domain questions.",
            "You are a principal engineer. Give a 1-sentence thesis, 3 architectural/reasoning anchors, and 1 trade-off closing cue.")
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
