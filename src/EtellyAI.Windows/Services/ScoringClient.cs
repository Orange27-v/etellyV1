using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using EtellyAI.Core.Api;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

public sealed class ScoringClient(EtellyApiClient? apiClient = null) : IScoringClient
{
    private static readonly HttpClient OpenRouterHttp = new()
    {
        BaseAddress = new Uri("https://openrouter.ai/api/v1/"),
        Timeout = TimeSpan.FromSeconds(30)
    };

    public string? OpenRouterApiKey { get; set; }
    public string OpenRouterModel { get; set; } = "openai/gpt-4o-mini";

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
                // Fall back to direct OpenRouter or local structured response.
            }
        }

        if (!string.IsNullOrWhiteSpace(OpenRouterApiKey))
        {
            try
            {
                var live = await CallOpenRouterAsync(question, profile, cvProfile, screenshotPng, ct);
                if (live is not null) return live;
            }
            catch (Exception ex)
            {
                return new TeleprompterResponse(
                    Id: Guid.NewGuid().ToString("N"),
                    Question: string.IsNullOrWhiteSpace(question) ? "OpenRouter Request" : question.Trim(),
                    LeadThesis: $"OpenRouter error: {ex.Message}",
                    Bullets:
                    [
                        new("Check Key", "Verify your OpenRouter API key in Settings (gear icon)."),
                        new("Model", OpenRouterModel),
                        new("Fallback", "Check internet connection and retry.")
                    ],
                    ClosingCue: "Update your key in Settings and press Ctrl+Enter to retry.",
                    Timestamp: DateTime.Now.ToString("HH:mm"));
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
            : "Upload your CV at the top bar to personalize answers with your projects.";

        var shotNote = hasShot
            ? $"Attached screenshot ({screenshotPng!.Length / 1024} KB PNG) to AI vision input."
            : "Triggered via text/voice transcript.";

        return new TeleprompterResponse(
            Id: Guid.NewGuid().ToString("N"),
            Question: displayQuestion,
            LeadThesis: hasShot
                ? $"[{profile.Name}] Screenshot captured and ready for AI vision analysis."
                : "Push state to the edges and keep core logic predictable, observable, and idempotent.",
            Bullets:
            [
                new("Active Profile", profile.Description),
                new("CV Context", cvNote),
                new("AI Key", "Add your OpenRouter key in Settings (gear icon) for live AI answers.")
            ],
            ClosingCue: shotNote,
            Timestamp: now);
    }

    private async Task<TeleprompterResponse?> CallOpenRouterAsync(
        string question,
        PromptProfile profile,
        CvProfile? cvProfile,
        byte[]? screenshotPng,
        CancellationToken ct)
    {
        var cvBlock = cvProfile is not null && !string.IsNullOrWhiteSpace(cvProfile.RawText)
            ? $"\n\nCandidate CV ({cvProfile.FileName}):\n{cvProfile.ToPromptContext(3500)}"
            : string.Empty;

        var systemPrompt =
            $"{profile.SystemPrompt}{cvBlock}\n\n" +
            "Respond ONLY as valid JSON with this exact schema: " +
            "{\"leadThesis\":\"...\",\"bullets\":[{\"label\":\"...\",\"detail\":\"...\"}],\"closingCue\":\"...\"}. " +
            "Keep leadThesis to 1 crisp sentence, bullets to exactly 3 concise items, and closingCue to 1 brief tactical line.";

        var userText = string.IsNullOrWhiteSpace(question)
            ? (screenshotPng is { Length: > 0 } ? "Analyze the attached screenshot and provide the best answer." : "Provide a concise interview tip.")
            : question.Trim();

        object userContent = screenshotPng is { Length: > 0 }
            ? new object[]
            {
                new { type = "text", text = userText },
                new { type = "image_url", image_url = new { url = $"data:image/png;base64,{Convert.ToBase64String(screenshotPng)}" } }
            }
            : userText;

        var payload = new
        {
            model = OpenRouterModel,
            temperature = 0.3,
            messages = new object[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user", content = userContent }
            }
        };

        using var req = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", OpenRouterApiKey);
        req.Headers.TryAddWithoutValidation("HTTP-Referer", "https://etelly.ai");
        req.Headers.TryAddWithoutValidation("X-Title", "EtellyAI Windows");
        req.Content = JsonContent.Create(payload);

        using var res = await OpenRouterHttp.SendAsync(req, ct);
        res.EnsureSuccessStatusCode();

        using var doc = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        var content = doc.RootElement
            .GetProperty("choices")[0]
            .GetProperty("message")
            .GetProperty("content")
            .GetString() ?? string.Empty;

        return ParseTeleprompterJson(userText, content);
    }

    private static TeleprompterResponse ParseTeleprompterJson(string question, string raw)
    {
        var cleaned = raw.Trim();
        if (cleaned.StartsWith("```"))
        {
            var firstNewline = cleaned.IndexOf('\n');
            if (firstNewline >= 0) cleaned = cleaned[(firstNewline + 1)..];
            if (cleaned.EndsWith("```")) cleaned = cleaned[..^3];
            cleaned = cleaned.Trim();
        }

        try
        {
            using var doc = JsonDocument.Parse(cleaned);
            var root = doc.RootElement;
            var thesis = root.TryGetProperty("leadThesis", out var t) ? t.GetString() ?? "" : "";
            var cue = root.TryGetProperty("closingCue", out var c) ? c.GetString() ?? "" : "";
            var bullets = new List<BulletAnchor>();
            if (root.TryGetProperty("bullets", out var bArr) && bArr.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in bArr.EnumerateArray())
                {
                    var label = item.TryGetProperty("label", out var l) ? l.GetString() ?? "Point" : "Point";
                    var detail = item.TryGetProperty("detail", out var d) ? d.GetString() ?? "" : "";
                    bullets.Add(new BulletAnchor(label, detail));
                }
            }

            if (!string.IsNullOrWhiteSpace(thesis))
            {
                return new TeleprompterResponse(
                    Id: Guid.NewGuid().ToString("N"),
                    Question: question,
                    LeadThesis: thesis,
                    Bullets: bullets,
                    ClosingCue: cue,
                    Timestamp: DateTime.Now.ToString("HH:mm"));
            }
        }
        catch
        {
            // Fall through to plain-text formatting if model didn't emit strict JSON.
        }

        return new TeleprompterResponse(
            Id: Guid.NewGuid().ToString("N"),
            Question: question,
            LeadThesis: cleaned,
            Bullets: [],
            ClosingCue: string.Empty,
            Timestamp: DateTime.Now.ToString("HH:mm"));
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
