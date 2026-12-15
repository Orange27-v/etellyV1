using System.Net.Http.Json;
using EtellyAI.Core.Models;

namespace EtellyAI.Core.Api;

public sealed record AnswerRequest(
    string Question,
    string ProfileId,
    string? SystemPrompt,
    string? CvContext,
    string? ScreenshotBase64);

public sealed record HeartbeatResponse(bool Ok, int MinutesRemaining, int CreditsRemaining);

public sealed class EtellyApiClient(HttpClient httpClient)
{
    public async Task<PassStatus?> GetPassStatusAsync(CancellationToken ct = default)
        => await httpClient.GetFromJsonAsync<PassStatus>("api/pass/status", ct);

    public async Task<SessionRecord?> StartSessionAsync(string role, string profileId, CancellationToken ct = default)
    {
        var response = await httpClient.PostAsJsonAsync("api/sessions/start", new { role, profileId }, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<SessionRecord>(cancellationToken: ct);
    }

    public async Task<HeartbeatResponse?> HeartbeatAsync(string sessionId, CancellationToken ct = default)
    {
        var response = await httpClient.PostAsJsonAsync($"api/sessions/{sessionId}/heartbeat", new { }, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<HeartbeatResponse>(cancellationToken: ct);
    }

    public async Task EndSessionAsync(string sessionId, CancellationToken ct = default)
    {
        var response = await httpClient.PostAsJsonAsync($"api/sessions/{sessionId}/end", new { }, ct);
        response.EnsureSuccessStatusCode();
    }

    public async Task UploadCvAsync(CvProfile cv, CancellationToken ct = default)
    {
        var response = await httpClient.PostAsJsonAsync("api/cv", new { cv.FileName, cv.RawText }, ct);
        response.EnsureSuccessStatusCode();
    }

    public async Task<TeleprompterResponse?> GenerateAnswerAsync(
        string question,
        PromptProfile profile,
        CvProfile? cv,
        byte[]? screenshotPng = null,
        CancellationToken ct = default)
    {
        var request = new AnswerRequest(
            Question: question,
            ProfileId: profile.Id,
            SystemPrompt: profile.SystemPrompt,
            CvContext: cv?.ToPromptContext(),
            ScreenshotBase64: screenshotPng is { Length: > 0 } ? Convert.ToBase64String(screenshotPng) : null);

        var response = await httpClient.PostAsJsonAsync("api/inference/answer", request, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<TeleprompterResponse>(cancellationToken: ct);
    }
}
