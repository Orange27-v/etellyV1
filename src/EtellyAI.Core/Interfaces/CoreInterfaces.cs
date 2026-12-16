using EtellyAI.Core.Models;

namespace EtellyAI.Core.Interfaces;

public sealed record AudioChunk(byte[] Pcm16Data, int SampleRate, int Channels);

public interface IAudioCapture : IAsyncDisposable
{
    event Action<AudioChunk>? OnChunk;
    event Action<double>? OnLevelChanged;
    bool IsCapturing { get; }
    Task StartAsync(CancellationToken ct = default);
    Task StopAsync();
}

public interface IScreenCapture
{
    /// <summary>
    /// Captures the primary display or a selected region as PNG bytes for multimodal AI input.
    /// </summary>
    Task<byte[]?> CapturePrimaryScreenPngAsync(CancellationToken ct = default);
}

public interface ISttClient : IAsyncDisposable
{
    event Action<TranscriptEvent>? OnPartial;
    event Action<TranscriptEvent>? OnFinal;
    event Action<string>? OnStatusChanged;
    Task StartAsync(CancellationToken ct = default);
    Task SendAsync(AudioChunk chunk, CancellationToken ct = default);
    Task FlushAsync(CancellationToken ct = default);
}

public interface IScoringClient
{
    Task<TeleprompterResponse> GenerateAnswerAsync(
        string question,
        PromptProfile profile,
        CvProfile? cvProfile,
        byte[]? screenshotPng = null,
        CancellationToken ct = default);

    Task<AnswerScore> ScoreAsync(
        Question question,
        string transcript,
        CvProfile? cvProfile,
        byte[]? screenshotPng = null,
        CancellationToken ct = default);
}

public interface ICvContextService
{
    CvProfile? CurrentProfile { get; }
    Task<CvProfile> LoadFromFileAsync(string filePath, CancellationToken ct = default);
    Task SaveProfileAsync(CvProfile profile, CancellationToken ct = default);
    Task<CvProfile?> GetSavedProfileAsync(CancellationToken ct = default);
    Task ClearProfileAsync(CancellationToken ct = default);
}

public interface ILocalStore
{
    Task InitializeAsync(CancellationToken ct = default);
    Task SaveSessionAsync(SessionRecord session, CancellationToken ct = default);
    Task<IReadOnlyList<SessionRecord>> GetSessionsAsync(CancellationToken ct = default);
    Task SaveCvAsync(CvProfile profile, CancellationToken ct = default);
    Task<CvProfile?> GetCvAsync(CancellationToken ct = default);
    Task DeleteCvAsync(CancellationToken ct = default);
    Task<UserOnboardingState> GetOnboardingStateAsync(CancellationToken ct = default);
    Task SaveOnboardingStateAsync(UserOnboardingState state, CancellationToken ct = default);
    Task ResetOnboardingAsync(CancellationToken ct = default);
    Task<UserWalletState> GetWalletStateAsync(CancellationToken ct = default);
    Task SaveWalletStateAsync(UserWalletState state, string? ledgerKind = null, double deltaCredits = 0, string? note = null, CancellationToken ct = default);
    Task<UserWalletState> ActivatePlanTierAsync(string tierId, CancellationToken ct = default);
    Task SaveAiMemoryAsync(AiMemoryEntry entry, CancellationToken ct = default);
    Task<IReadOnlyList<AiMemoryEntry>> GetAiMemoriesAsync(int limit = 10, CancellationToken ct = default);
    Task ClearAiMemoriesAsync(CancellationToken ct = default);
}
