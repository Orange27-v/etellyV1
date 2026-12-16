using System.IO;
using System.Net.Http;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Hardened Deepgram live STT WebSocket client:
/// - Shared DoH HttpMessageInvoker so flaky hotspot DNS never blocks wss://api.deepgram.com
/// - Bounded FIFO Channel&lt;AudioChunk&gt; send pump guarantees strict chronological PCM ordering
/// - Pre-connect chunks queued in the channel flush automatically when the handshake opens
/// - Optional silence gate (disabled by default, matching NovaDesktopV2, so quiet speaker audio is never dropped)
/// - 5s KeepAlive loop + auto-reconnect ladder (250ms, 2s, 4s) on unexpected disconnects
/// </summary>
public sealed class SttWebSocketClient(
    Uri endpointUri,
    string? bearerToken = null,
    bool silenceGateEnabled = false) : ISttClient
{
    private static readonly byte[] KeepAliveBytes = Encoding.UTF8.GetBytes("{\"type\":\"KeepAlive\"}");
    private static readonly byte[] FinalizeBytes = Encoding.UTF8.GetBytes("{\"type\":\"Finalize\"}");
    private static readonly byte[] CloseStreamBytes = Encoding.UTF8.GetBytes("{\"type\":\"CloseStream\"}");
    private static readonly HttpMessageInvoker SharedWsInvoker = new(DnsResolver.CreateResilientHandler());

    private const double SilenceRmsThreshold = 0.002;
    private const int SilenceHangoverMs = 2000;
    private const int MaxReconnectAttempts = 3;

    private readonly Channel<AudioChunk> _audioChannel = Channel.CreateBounded<AudioChunk>(
        new BoundedChannelOptions(40)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        });

    private ClientWebSocket? _socket;
    private CancellationTokenSource? _loopCts;
    private readonly SemaphoreSlim _sendLock = new(1, 1);

    private volatile bool _isDisposed;
    private int _disposeOnce;
    private int _reconnectAttempts;
    private DateTime _lastSpeechUtc = DateTime.MinValue;
    private bool _gateOpen;
    private bool _finalizeSent;

    public event Action<TranscriptEvent>? OnPartial;
    public event Action<TranscriptEvent>? OnFinal;
    public event Action<string>? OnStatusChanged;

    public async Task StartAsync(CancellationToken ct = default)
    {
        _isDisposed = false;
        _reconnectAttempts = 0;
        await ConnectSocketAsync(ct);
    }

    private async Task ConnectSocketAsync(CancellationToken ct)
    {
        _loopCts?.Cancel();
        _loopCts?.Dispose();
        _socket?.Dispose();

        var socket = new ClientWebSocket();
        var cleanKey = (bearerToken ?? string.Empty).Trim();
        if (!string.IsNullOrWhiteSpace(cleanKey))
            socket.Options.SetRequestHeader("Authorization", $"Token {cleanKey}");

        _socket = socket;
        OnStatusChanged?.Invoke("Connecting");

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(15));
        await socket.ConnectAsync(endpointUri, SharedWsInvoker, timeoutCts.Token);

        _reconnectAttempts = 0;
        _gateOpen = false;
        _finalizeSent = false;
        OnStatusChanged?.Invoke("Connected");

        _loopCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        var token = _loopCts.Token;
        _ = Task.Run(() => SendPumpLoopAsync(socket, token), token);
        _ = Task.Run(() => ReceiveLoopAsync(socket, token), token);
        _ = Task.Run(() => KeepAliveLoopAsync(socket, token), token);
    }

    public Task SendAsync(AudioChunk chunk, CancellationToken ct = default)
    {
        if (!_isDisposed && chunk.Pcm16Data.Length > 0)
        {
            _audioChannel.Writer.TryWrite(chunk);
        }
        return Task.CompletedTask;
    }

    public Task FlushAsync(CancellationToken ct = default)
        => SendFrameAsync(_socket, FinalizeBytes, WebSocketMessageType.Text, ct);

    private async Task SendPumpLoopAsync(ClientWebSocket socket, CancellationToken ct)
    {
        try
        {
            await foreach (var chunk in _audioChannel.Reader.ReadAllAsync(ct))
            {
                if (_isDisposed || _socket != socket || socket.State != WebSocketState.Open)
                    break;

                if (!silenceGateEnabled)
                {
                    await SendFrameAsync(socket, chunk.Pcm16Data, WebSocketMessageType.Binary, ct);
                    continue;
                }

                var rms = CalculateRms(chunk.Pcm16Data);
                var now = DateTime.UtcNow;

                if (rms >= SilenceRmsThreshold)
                {
                    _lastSpeechUtc = now;
                    _gateOpen = true;
                    _finalizeSent = false;
                    await SendFrameAsync(socket, chunk.Pcm16Data, WebSocketMessageType.Binary, ct);
                }
                else if (_gateOpen)
                {
                    if ((now - _lastSpeechUtc).TotalMilliseconds <= SilenceHangoverMs)
                    {
                        await SendFrameAsync(socket, chunk.Pcm16Data, WebSocketMessageType.Binary, ct);
                    }
                    else
                    {
                        _gateOpen = false;
                        if (!_finalizeSent)
                        {
                            _finalizeSent = true;
                            await SendFrameAsync(socket, FinalizeBytes, WebSocketMessageType.Text, ct);
                        }
                    }
                }
            }
        }
        catch (OperationCanceledException)
        {
            // Expected on shutdown or reconnect.
        }
    }

    private async Task SendFrameAsync(ClientWebSocket? socket, byte[] payload, WebSocketMessageType messageType, CancellationToken ct)
    {
        if (_isDisposed || socket is not { State: WebSocketState.Open } || _socket != socket) return;

        await _sendLock.WaitAsync(ct);
        try
        {
            if (!_isDisposed && _socket == socket && socket.State == WebSocketState.Open)
            {
                await socket.SendAsync(payload, messageType, true, ct);
            }
        }
        catch (OperationCanceledException)
        {
            // Expected on shutdown.
        }
        catch (Exception ex)
        {
            OnStatusChanged?.Invoke($"Send error ({ex.Message})");
        }
        finally
        {
            _sendLock.Release();
        }
    }

    private async Task KeepAliveLoopAsync(ClientWebSocket socket, CancellationToken ct)
    {
        try
        {
            while (!ct.IsCancellationRequested && _socket == socket && socket.State == WebSocketState.Open)
            {
                await Task.Delay(TimeSpan.FromSeconds(5), ct);
                if (_socket == socket && socket.State == WebSocketState.Open)
                {
                    await SendFrameAsync(socket, KeepAliveBytes, WebSocketMessageType.Text, ct);
                }
            }
        }
        catch (OperationCanceledException)
        {
            // Expected on shutdown.
        }
    }

    private async Task ReceiveLoopAsync(ClientWebSocket socket, CancellationToken ct)
    {
        var buffer = new byte[8192];

        try
        {
            while (!ct.IsCancellationRequested && _socket == socket && socket.State == WebSocketState.Open)
            {
                using var ms = new MemoryStream();
                WebSocketReceiveResult result;
                do
                {
                    result = await socket.ReceiveAsync(buffer, ct);
                    if (result.MessageType == WebSocketMessageType.Close)
                    {
                        await HandleUnexpectedDisconnectAsync(socket, "Socket closed by server");
                        return;
                    }
                    ms.Write(buffer, 0, result.Count);
                }
                while (!result.EndOfMessage);

                var json = Encoding.UTF8.GetString(ms.ToArray());
                ParseDeepgramPayload(json);
            }
        }
        catch (OperationCanceledException)
        {
            // Expected on shutdown.
        }
        catch (Exception ex)
        {
            await HandleUnexpectedDisconnectAsync(socket, ex.InnerException?.Message ?? ex.Message);
        }
    }

    private async Task HandleUnexpectedDisconnectAsync(ClientWebSocket closedSocket, string reason)
    {
        if (_isDisposed || _socket != closedSocket) return;

        if (_reconnectAttempts < MaxReconnectAttempts)
        {
            var delayMs = _reconnectAttempts == 0 ? 250 : (int)Math.Pow(2, _reconnectAttempts) * 1000;
            _reconnectAttempts++;
            OnStatusChanged?.Invoke($"Reconnecting ({_reconnectAttempts}/{MaxReconnectAttempts})");
            try
            {
                await Task.Delay(delayMs);
                if (!_isDisposed)
                    await ConnectSocketAsync(CancellationToken.None);
            }
            catch (Exception ex)
            {
                if (!_isDisposed && _socket is not null)
                    await HandleUnexpectedDisconnectAsync(_socket, ex.InnerException?.Message ?? ex.Message);
            }
            return;
        }

        OnStatusChanged?.Invoke($"Disconnected ({reason})");
    }

    private void ParseDeepgramPayload(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            if (root.TryGetProperty("type", out var typeProp) &&
                !string.Equals(typeProp.GetString(), "Results", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            if (!root.TryGetProperty("channel", out var channel)) return;
            if (!channel.TryGetProperty("alternatives", out var alts) || alts.GetArrayLength() == 0) return;

            var transcript = alts[0].GetProperty("transcript").GetString();
            if (string.IsNullOrWhiteSpace(transcript)) return;

            var isFinal = root.TryGetProperty("is_final", out var finalProp) && finalProp.GetBoolean();
            var evt = new TranscriptEvent(transcript.Trim(), isFinal, DateTimeOffset.UtcNow);
            if (isFinal)
                OnFinal?.Invoke(evt);
            else
                OnPartial?.Invoke(evt);
        }
        catch
        {
            // Non-fatal: ignore malformed frames.
        }
    }

    private static double CalculateRms(byte[] pcm16)
    {
        var sampleCount = pcm16.Length / 2;
        if (sampleCount == 0) return 0;

        double sumSquares = 0;
        for (var i = 0; i < pcm16.Length - 1; i += 2)
        {
            var sample = BitConverter.ToInt16(pcm16, i) / 32768.0;
            sumSquares += sample * sample;
        }

        return Math.Sqrt(sumSquares / sampleCount);
    }

    public async ValueTask DisposeAsync()
    {
        if (Interlocked.Exchange(ref _disposeOnce, 1) != 0) return;
        _isDisposed = true;
        _audioChannel.Writer.TryComplete();
        _loopCts?.Cancel();
        if (_socket is { State: WebSocketState.Open })
        {
            try
            {
                await _sendLock.WaitAsync();
                try
                {
                    if (_socket is { State: WebSocketState.Open })
                    {
                        await _socket.SendAsync(CloseStreamBytes, WebSocketMessageType.Text, true, CancellationToken.None);
                        await _socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Session ended", CancellationToken.None);
                    }
                }
                finally
                {
                    _sendLock.Release();
                }
            }
            catch
            {
                // Ignore close/lock errors during disposal.
            }
        }
        _socket?.Dispose();
        _loopCts?.Dispose();
        _sendLock.Dispose();
    }
}
