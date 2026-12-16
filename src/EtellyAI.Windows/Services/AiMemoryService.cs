using System.Text;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Fast, bounded AI context memory engine that learns from:
/// 1) Uploaded CV / Resume (cached in memory for zero-latency prompt injection),
/// 2) Analyzed screenshots (stores compact visual takeaways so follow-ups remember screen context without re-uploading heavy PNGs),
/// 3) Recent Q&A turns and onboarding profile (name + target role).
/// </summary>
public sealed class AiMemoryService(ILocalStore store)
{
    private const int MaxShortTermEntries = 6;
    private const int MaxCvChars = 1200;
    private const int MaxMemoryBlockChars = 1600;

    private readonly object _sync = new();
    private readonly List<AiMemoryEntry> _entries = [];
    private CvProfile? _cachedCv;
    private UserOnboardingState? _cachedOnboarding;
    private bool _loaded;

    public CvProfile? CachedCv => _cachedCv;

    public async Task InitializeAsync(CancellationToken ct = default)
    {
        if (_loaded) return;
        _cachedCv = await store.GetCvAsync(ct);
        _cachedOnboarding = await store.GetOnboardingStateAsync(ct);
        var saved = await store.GetAiMemoriesAsync(MaxShortTermEntries, ct);
        lock (_sync)
        {
            _entries.Clear();
            _entries.AddRange(saved);
            _loaded = true;
        }
    }

    public async Task LearnFromCvAsync(CvProfile? cv, CancellationToken ct = default)
    {
        _cachedCv = cv;
        if (cv is null || string.IsNullOrWhiteSpace(cv.RawText)) return;

        var snippet = cv.ToPromptContext(240).ReplaceLineEndings(" ").Trim();
        await RecordAsync("cv", $"CV loaded ({cv.FileName}): {snippet}", ct);
    }

    public void UpdateOnboardingProfile(UserOnboardingState profile)
    {
        _cachedOnboarding = profile;
    }

    public async Task LearnFromTurnAsync(
        string question,
        TeleprompterResponse response,
        bool hadScreenshot,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(response.LeadThesis) ||
            response.LeadThesis.StartsWith("OpenRouter error:", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var kind = hadScreenshot ? "screenshot" : "qa";
        var q = string.IsNullOrWhiteSpace(question) ? "Screen analysis" : Truncate(question.ReplaceLineEndings(" ").Trim(), 90);
        var a = Truncate(response.LeadThesis.ReplaceLineEndings(" ").Trim(), 160);
        var summary = hadScreenshot
            ? $"Screen [{response.Timestamp}] {q} -> {a}"
            : $"Q: {q} -> A: {a}";

        await RecordAsync(kind, summary, ct);
    }

    public async Task ClearSessionMemoryAsync(CancellationToken ct = default)
    {
        lock (_sync)
        {
            _entries.Clear();
        }
        await store.ClearAiMemoriesAsync(ct);
    }

    public string BuildCompactContextBlock(CvProfile? liveCv = null)
    {
        var cv = liveCv ?? _cachedCv;
        var sb = new StringBuilder(1024);

        if (_cachedOnboarding is not null &&
            (!string.IsNullOrWhiteSpace(_cachedOnboarding.UserName) || !string.IsNullOrWhiteSpace(_cachedOnboarding.TargetRole)))
        {
            sb.Append("Candidate Profile: ");
            if (!string.IsNullOrWhiteSpace(_cachedOnboarding.UserName))
                sb.Append(_cachedOnboarding.UserName);
            if (!string.IsNullOrWhiteSpace(_cachedOnboarding.TargetRole))
                sb.Append($" ({_cachedOnboarding.TargetRole})");
            sb.AppendLine();
        }

        if (cv is not null && !string.IsNullOrWhiteSpace(cv.RawText))
        {
            sb.AppendLine($"CV Knowledge ({cv.FileName}):");
            sb.AppendLine(cv.ToPromptContext(MaxCvChars));
        }

        List<AiMemoryEntry> snapshot;
        lock (_sync)
        {
            snapshot = _entries.TakeLast(MaxShortTermEntries).ToList();
        }

        var screenshots = snapshot.Where(e => e.Kind == "screenshot").TakeLast(3).ToList();
        if (screenshots.Count > 0)
        {
            sb.AppendLine("Recent Screen Memory:");
            foreach (var s in screenshots)
                sb.AppendLine($"- {s.Summary}");
        }

        var recentQa = snapshot.Where(e => e.Kind == "qa").TakeLast(4).ToList();
        if (recentQa.Count > 0)
        {
            sb.AppendLine("Recent Interview Memory:");
            foreach (var q in recentQa)
                sb.AppendLine($"- {q.Summary}");
        }

        var result = sb.ToString().Trim();
        return result.Length <= MaxMemoryBlockChars ? result : result[..MaxMemoryBlockChars];
    }

    private async Task RecordAsync(string kind, string summary, CancellationToken ct)
    {
        var entry = new AiMemoryEntry(kind, summary, DateTimeOffset.UtcNow);
        lock (_sync)
        {
            _entries.Add(entry);
            while (_entries.Count > MaxShortTermEntries * 2)
                _entries.RemoveAt(0);
        }

        await store.SaveAiMemoryAsync(entry, ct);
    }

    private static string Truncate(string text, int max)
        => text.Length <= max ? text : text[..max] + "...";
}
