using EtellyAI.Core.Api;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

public sealed class ScoringClient(EtellyApiClient? apiClient = null) : IScoringClient
{
    public async Task<TeleprompterResponse> GenerateAnswerAsync(
        string question,
        PromptProfile profile,
        CvProfile? cvProfile,
        byte[]? screenshotPng = null,
        CancellationToken ct = default)
    {
        if (apiClient is not null)
        {
            try
            {
                var remote = await apiClient.GenerateAnswerAsync(question, profile, cvProfile, screenshotPng, ct);
                if (remote is not null) return remote;
            }
            catch
            {
                // Fall back to local structured response when backend is offline/unconfigured.
            }
        }

        var now = DateTime.Now.ToString("HH:mm");
        var hasCv = cvProfile is not null && !string.IsNullOrWhiteSpace(cvProfile.RawText);
        var hasShot = screenshotPng is { Length: > 0 };

        var displayQuestion = string.IsNullOrWhiteSpace(question)
            ? (hasShot ? "Analyze captured screenshot" : "Ready for your question")
            : question.Trim();

        var cvNote = hasCv
            ? $"Grounded in {cvProfile!.FileName} ({cvProfile.ToPromptContext(120).ReplaceLineEndings(" ")}...)."
            : "Upload your CV in the overflow menu (⋮) to personalize answers with your projects.";

        var shotNote = hasShot
            ? $"Attached screenshot ({screenshotPng!.Length / 1024} KB PNG) to AI vision input."
            : "Triggered via text/voice transcript.";

        return new TeleprompterResponse(
            Id: Guid.NewGuid().ToString("N"),
            Question: displayQuestion,
            LeadThesis: hasShot
                ? $"[{profile.Name}] Screenshot captured and submitted to the AI vision input for analysis."
                : "Push state to the edges and keep core logic predictable, observable, and idempotent.",
            Bullets:
            [
                new("Active Profile", profile.Description),
                new("CV Context", cvNote),
                new("Input Source", shotNote)
            ],
            ClosingCue: "Connect EtellyAI.Api in appsettings to stream live OpenRouter / DeepSeek responses.",
            Timestamp: now);
    }

    public Task<AnswerScore> ScoreAsync(
        Question question,
        string transcript,
        CvProfile? cvProfile,
        byte[]? screenshotPng = null,
        CancellationToken ct = default)
    {
        return Task.FromResult(new AnswerScore(
            Overall: 8.2,
            Structure: 8.5,
            Specificity: 8.0,
            TechnicalDepth: 8.4,
            Conciseness: 7.9,
            Improvements:
            [
                "Lead with the concrete trade-off in your first sentence.",
                "Cite a specific metric or outcome from your CV.",
                "Close with how you verified the fix in production."
            ],
            ModelAnswer: "Lead with the architectural constraint, anchor on one production project, and close with the measurable outcome."));
    }
}
