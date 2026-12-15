using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

public sealed class SttWebSocketClient(Uri endpointUri, string? bearerToken = null) : ISttClient
{
    private ClientWebSocket? _socket;
    private CancellationTokenSource? _receiveCts;

    public event Action<TranscriptEvent>? OnPartial;
    public event Action<TranscriptEvent>? OnFinal;
    public event Action<string>? OnStatusChanged;

    public async Task StartAsync(CancellationToken ct = default)
    {
        _socket = new ClientWebSocket();
        if (!string.IsNullOrWhiteSpace(bearerToken))
            _socket.Options.SetRequestHeader("Authorization", $"Token {bearerToken}");

        OnStatusChanged?.Invoke("Connecting");
        await _socket.ConnectAsync(endpointUri, ct);
        OnStatusChanged?.Invoke("Connected");

        _receiveCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        _ = Task.Run(() => ReceiveLoopAsync(_receiveCts.Token), _receiveCts.Token);
    }

    public async Task SendAsync(AudioChunk chunk, CancellationToken ct = default)
    {
        if (_socket is not { State: WebSocketState.Open }) return;
        await _socket.SendAsync(chunk.Pcm16Data, WebSocketMessageType.Binary, true, ct);
    }

    public async Task FlushAsync(CancellationToken ct = default)
    {
        if (_socket is not { State: WebSocketState.Open }) return;
        var finalizeBytes = Encoding.UTF8.GetBytes("{\"type\":\"Finalize\"}");
        await _socket.SendAsync(finalizeBytes, WebSocketMessageType.Text, true, ct);
    }

    private async Task ReceiveLoopAsync(CancellationToken ct)
    {
        if (_socket is null) return;
        var buffer = new byte[8192];

        try
        {
            while (!ct.IsCancellationRequested && _socket.State == WebSocketState.Open)
            {
                var result = await _socket.ReceiveAsync(buffer, ct);
                if (result.MessageType == WebSocketMessageType.Close) break;

                var json = Encoding.UTF8.GetString(buffer, 0, result.Count);
                ParseDeepgramPayload(json);
            }
        }
        catch (OperationCanceledException)
        {
            // Expected on shutdown.
        }
        catch (Exception ex)
        {
            OnStatusChanged?.Invoke($"Reconnecting ({ex.Message})");
        }
    }

    private void ParseDeepgramPayload(string json)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        if (!root.TryGetProperty("channel", out var channel)) return;
        if (!channel.TryGetProperty("alternatives", out var alts) || alts.GetArrayLength() == 0) return;

        var transcript = alts[0].GetProperty("transcript").GetString();
        if (string.IsNullOrWhiteSpace(transcript)) return;

        var isFinal = root.TryGetProperty("is_final", out var finalProp) && finalProp.GetBoolean();
        var evt = new TranscriptEvent(transcript, isFinal, DateTimeOffset.UtcNow);
        if (isFinal)
            OnFinal?.Invoke(evt);
        else
            OnPartial?.Invoke(evt);
    }

    public async ValueTask DisposeAsync()
    {
        _receiveCts?.Cancel();
        if (_socket is { State: WebSocketState.Open })
        {
            await _socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Session ended", CancellationToken.None);
        }
        _socket?.Dispose();
        _receiveCts?.Dispose();
    }
}
