using System.Collections.Concurrent;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text.Json;
using System.Text.RegularExpressions;
using EtellyAI.Core.Api;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

public sealed class ScoringClient(EtellyApiClient? apiClient = null) : IScoringClient
{
    private static readonly HttpClient OpenRouterHttp = new(DnsResolver.CreateResilientHandler())
    {
        BaseAddress = new Uri("https://openrouter.ai/api/v1/"),
        Timeout = TimeSpan.FromSeconds(30)
    };

    public static async Task PrewarmConnectionAsync()
    {
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            using var req = new HttpRequestMessage(HttpMethod.Head, "models");
            using var _ = await OpenRouterHttp.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, cts.Token);
        }
        catch
        {
            // Best-effort TLS warm-up.
        }
    }

    public string? OpenRouterApiKey { get; set; }
    public string OpenRouterModel { get; set; } = "openai/gpt-4o-mini";
    public string? AdditionalMemoryContext { get; set; }
    public bool ExpandedDetailMode { get; set; }
    public int LastPromptTokens { get; private set; }
    public int LastCompletionTokens { get; private set; }
    public event Action<string>? OnStreamPreview;

    public async Task<TeleprompterResponse> GenerateAnswerAsync(
        string question,
        PromptProfile profile,
        CvProfile? cvProfile,
        byte[]? screenshotPng = null,
        CancellationToken ct = default)
    {
        LastPromptTokens = 0;
        LastCompletionTokens = 0;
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
                var isNetworkError = ex is HttpRequestException { StatusCode: null } || ex.InnerException is SocketException;
                var detail = ex.InnerException?.Message ?? ex.Message;
                return new TeleprompterResponse(
                    Id: Guid.NewGuid().ToString("N"),
                    Question: string.IsNullOrWhiteSpace(question) ? "OpenRouter Request" : question.Trim(),
                    LeadThesis: $"OpenRouter error: {detail}",
                    Bullets:
                    [
                        isNetworkError
                            ? new("Check Network", "Hotspot/DNS failed to reach openrouter.ai. Check internet and retry.")
                            : new("Check Key", "Verify your OpenRouter API key in Settings (gear icon)."),
                        new("Model", OpenRouterModel),
                        new("Fallback", "Retry with Ctrl+Enter once connection is stable.")
                    ],
                    ClosingCue: isNetworkError
                        ? "Press Ctrl+Enter to retry."
                        : "Update your key in Settings and press Ctrl+Enter to retry.",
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
        var memoryBlock = !string.IsNullOrWhiteSpace(AdditionalMemoryContext)
            ? $"\n\nLearned Context & Memory:\n{AdditionalMemoryContext}"
            : (cvProfile is not null && !string.IsNullOrWhiteSpace(cvProfile.RawText)
                ? $"\n\nCandidate CV ({cvProfile.FileName}):\n{cvProfile.ToPromptContext(2200)}"
                : string.Empty);

        var detailInstruction = ExpandedDetailMode
            ? "EXPANDED DETAIL MODE: Provide comprehensive, in-depth coverage with broader scope, concrete examples, edge cases, and architectural/practical trade-offs. " +
              "Keep leadThesis to 2 thorough spoken sentences, bullets to 5 rich detailed points, and closingCue to 1 strong strategic wrap-up."
            : "Keep leadThesis to 1 crisp spoken sentence, bullets to exactly 3 concise supporting points, and closingCue to 1 brief natural closing line.";

        var systemPrompt =
            $"{profile.SystemPrompt}{memoryBlock}\n\n" +
            "STRICT VOICE & EXPRESSIVENESS RULES:\n" +
            "1. Directly answer the EXACT question asked by the interviewer. Never ignore the question or force unrelated CV facts.\n" +
            "2. HUMANIZATION & ANTHROPOMORPHISM: Sound unmistakably human—warm, expressive, confident, and relatable, with real personal ownership, curiosity, and conviction. Always speak in first person ('I', 'I've', 'my') as a real person sharing lived experience (never third-person 'the candidate' and never coaching commands like 'Mention...').\n" +
            "3. CONVERSATIONALIZATION: Write the way a sharp, articulate person actually talks out loud—use natural contractions, varied sentence lengths, smooth spoken rhythm, and vivid concrete details instead of stiff textbook phrasing.\n" +
            "4. DE-ROBOTIZATION: Completely eliminate robotic, repetitive AI patterns and clichés. NEVER use words or phrases like 'Certainly', 'Great question', 'In conclusion', 'Furthermore', 'Moreover', 'Delve', 'Leverage', 'Robust', 'Seamless', 'Crucial', 'Paramount', or repeated sentence starters.\n" +
            "5. Respond ONLY as valid JSON with this exact schema: " +
            "{\"leadThesis\":\"...\",\"bullets\":[{\"label\":\"\",\"detail\":\"...\"}],\"closingCue\":\"...\"}. " +
            "Leave every bullet label empty (\"\") and write each bullet detail cleanly with no sub-heading, title, or colon prefix. " +
            "6. CODING ALLOWED: Whenever the question asks to write code, solve an algorithm/DSA problem, write SQL, or fix a bug (in ANY mode, especially Coding & Fix), include clean, complete, working code inside the bullet details along with a natural spoken explanation and time/space complexity. " +
            detailInstruction;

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

        var activeModel = string.IsNullOrWhiteSpace(OpenRouterModel) || OpenRouterModel.StartsWith("deepseek/", StringComparison.OrdinalIgnoreCase)
            ? "openai/gpt-4o-mini"
            : OpenRouterModel;

        var maxTokens = ExpandedDetailMode ? 700 : 360;

        object payload = activeModel.StartsWith("openai/", StringComparison.OrdinalIgnoreCase)
            ? new
            {
                model = activeModel,
                temperature = 0.25,
                max_tokens = maxTokens,
                stream = true,
                stream_options = new { include_usage = true },
                response_format = new { type = "json_object" },
                messages = new object[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = userContent }
                }
            }
            : new
            {
                model = activeModel,
                temperature = 0.25,
                max_tokens = maxTokens,
                stream = true,
                messages = new object[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = userContent }
                }
            };

        const int maxAttempts = 3;
        HttpResponseMessage? res = null;
        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", OpenRouterApiKey);
            req.Headers.TryAddWithoutValidation("HTTP-Referer", "https://etelly.ai");
            req.Headers.TryAddWithoutValidation("X-OpenRouter-Title", "EtellyAI Windows");
            req.Content = JsonContent.Create(payload);

            try
            {
                res = await OpenRouterHttp.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);
                break;
            }
            catch (HttpRequestException ex) when (attempt < maxAttempts && ex.StatusCode is null)
            {
                await Task.Delay(500, ct);
            }
            catch (SocketException) when (attempt < maxAttempts)
            {
                await Task.Delay(500, ct);
            }
        }

        using var response = res ?? throw new HttpRequestException("Failed to reach OpenRouter after retries.");
        if (!response.IsSuccessStatusCode)
        {
            var errBody = await response.Content.ReadAsStringAsync(ct);
            var apiMessage = TryExtractOpenRouterError(errBody) ?? $"HTTP {(int)response.StatusCode} ({response.ReasonPhrase})";
            throw new HttpRequestException(apiMessage, null, response.StatusCode);
        }

        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var reader = new StreamReader(stream);
        var fullContent = new System.Text.StringBuilder(512);
        var lastPreviewLen = 0;

        while (!ct.IsCancellationRequested)
        {
            var line = await reader.ReadLineAsync(ct);
            if (line is null) break;
            if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;

            var data = line.Length > 5 ? line[5..].Trim() : string.Empty;
            if (string.IsNullOrEmpty(data) || data == "[DONE]") continue;

            try
            {
                using var chunkDoc = JsonDocument.Parse(data);
                var root = chunkDoc.RootElement;
                if (root.TryGetProperty("usage", out var usage) && usage.ValueKind == JsonValueKind.Object)
                {
                    if (usage.TryGetProperty("prompt_tokens", out var pt)) LastPromptTokens = pt.GetInt32();
                    if (usage.TryGetProperty("completion_tokens", out var ctTokens)) LastCompletionTokens = ctTokens.GetInt32();
                }

                if (root.TryGetProperty("choices", out var choices) && choices.GetArrayLength() > 0 &&
                    choices[0].TryGetProperty("delta", out var delta) &&
                    delta.TryGetProperty("content", out var contentProp))
                {
                    var piece = contentProp.GetString();
                    if (!string.IsNullOrEmpty(piece))
                    {
                        fullContent.Append(piece);
                        if (OnStreamPreview is not null)
                        {
                            var preview = ExtractLivePreview(fullContent.ToString());
                            if (!string.IsNullOrEmpty(preview) && preview.Length - lastPreviewLen >= 8)
                            {
                                lastPreviewLen = preview.Length;
                                OnStreamPreview.Invoke(preview);
                            }
                        }
                    }
                }
            }
            catch
            {
                // Ignore non-JSON SSE keepalive comments.
            }
        }

        return ParseTeleprompterJson(userText, fullContent.ToString());
    }

    private static string ExtractLivePreview(string partialJson)
    {
        var idx = partialJson.IndexOf("\"leadThesis\"", StringComparison.Ordinal);
        if (idx < 0) return string.Empty;
        var colon = partialJson.IndexOf(':', idx + 12);
        if (colon < 0) return string.Empty;
        var openQuote = partialJson.IndexOf('"', colon + 1);
        if (openQuote < 0) return string.Empty;

        var sb = new System.Text.StringBuilder();
        for (var i = openQuote + 1; i < partialJson.Length; i++)
        {
            var ch = partialJson[i];
            if (ch == '\\' && i + 1 < partialJson.Length)
            {
                var next = partialJson[++i];
                sb.Append(next switch { 'n' => ' ', 't' => ' ', '"' => '"', '\\' => '\\', _ => next });
                continue;
            }
            if (ch == '"') break;
            sb.Append(ch);
        }
        return sb.ToString().Trim();
    }

    private static string? TryExtractOpenRouterError(string body)
    {
        if (string.IsNullOrWhiteSpace(body)) return null;
        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("error", out var err) &&
                err.TryGetProperty("message", out var msg))
            {
                return msg.GetString();
            }
        }
        catch
        {
            // Ignore malformed error body.
        }
        return null;
    }

    public static TeleprompterResponse ParseTeleprompterJson(string question, string raw)
    {
        var cleaned = raw.Trim();
        if (cleaned.StartsWith("```"))
        {
            var firstNewline = cleaned.IndexOf('\n');
            if (firstNewline >= 0) cleaned = cleaned[(firstNewline + 1)..];
            if (cleaned.EndsWith("```")) cleaned = cleaned[..^3];
            cleaned = cleaned.Trim();
        }

        var firstBrace = cleaned.IndexOf('{');
        var lastBrace = cleaned.LastIndexOf('}');
        var jsonCandidate = (firstBrace >= 0 && lastBrace > firstBrace)
            ? cleaned[firstBrace..(lastBrace + 1)]
            : cleaned;

        try
        {
            using var doc = JsonDocument.Parse(jsonCandidate);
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
                    if (!string.IsNullOrWhiteSpace(detail))
                        bullets.Add(new BulletAnchor(label, detail));
                }
            }

            if (!string.IsNullOrWhiteSpace(thesis))
            {
                return new TeleprompterResponse(
                    Id: Guid.NewGuid().ToString("N"),
                    Question: question,
                    LeadThesis: thesis.Trim(),
                    Bullets: bullets,
                    ClosingCue: cue.Trim(),
                    Timestamp: DateTime.Now.ToString("HH:mm"));
            }
        }
        catch
        {
            // Fall through to salvage parser for truncated JSON.
        }

        // Salvage fields from truncated/malformed JSON so raw curly braces never appear in the UI.
        var salvagedThesis = ExtractJsonStringField(cleaned, "leadThesis");
        var salvagedCue = ExtractJsonStringField(cleaned, "closingCue") ?? string.Empty;
        var salvagedBullets = ExtractJsonBullets(cleaned);

        if (!string.IsNullOrWhiteSpace(salvagedThesis))
        {
            return new TeleprompterResponse(
                Id: Guid.NewGuid().ToString("N"),
                Question: question,
                LeadThesis: salvagedThesis,
                Bullets: salvagedBullets,
                ClosingCue: salvagedCue,
                Timestamp: DateTime.Now.ToString("HH:mm"));
        }

        var safePlain = Regex.Replace(cleaned, @"[\{\}\[\]]|""(leadThesis|bullets|label|detail|closingCue)""\s*:", " ");
        safePlain = Regex.Replace(safePlain, @"\s+", " ").Trim(' ', '"', ',');
        if (string.IsNullOrWhiteSpace(safePlain))
            safePlain = "Unable to format response cleanly. Press Enter to retry.";

        return new TeleprompterResponse(
            Id: Guid.NewGuid().ToString("N"),
            Question: question,
            LeadThesis: safePlain,
            Bullets: salvagedBullets,
            ClosingCue: salvagedCue,
            Timestamp: DateTime.Now.ToString("HH:mm"));
    }

    private static string? ExtractJsonStringField(string text, string fieldName)
    {
        var m = Regex.Match(text, $"\"{Regex.Escape(fieldName)}\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");
        if (!m.Success) return null;
        try { return Regex.Unescape(m.Groups[1].Value).Trim(); }
        catch { return m.Groups[1].Value.Trim(); }
    }

    private static List<BulletAnchor> ExtractJsonBullets(string text)
    {
        var list = new List<BulletAnchor>();
        var matches = Regex.Matches(text, "\"label\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"\\s*,\\s*\"detail\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");
        foreach (Match m in matches)
        {
            try
            {
                list.Add(new BulletAnchor(
                    Regex.Unescape(m.Groups[1].Value).Trim(),
                    Regex.Unescape(m.Groups[2].Value).Trim()));
            }
            catch
            {
                list.Add(new BulletAnchor(m.Groups[1].Value.Trim(), m.Groups[2].Value.Trim()));
            }
        }
        return list;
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
