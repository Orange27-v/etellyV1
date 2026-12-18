using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;

namespace EtellyAI.Api.Services;

/// <summary>
/// Real-time WebSocket pub/sub hub for syncing credit wallet balances
/// across Web Dashboard, Windows Desktop HUD, and Chrome Extension simultaneously.
/// </summary>
public sealed class WalletSyncHub
{
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<string, WebSocket>> _connections = new();

    public async Task HandleSocketAsync(string userId, WebSocket socket, double initialBalance, CancellationToken ct)
    {
        var connId = Guid.NewGuid().ToString("N");
        var userSockets = _connections.GetOrAdd(userId, _ => new ConcurrentDictionary<string, WebSocket>());
        userSockets[connId] = socket;

        try
        {
            await SendJsonAsync(socket, new
            {
                @event = "balance_sync",
                balance = Math.Round(initialBalance, 2)
            }, ct);

            var buffer = new byte[512];
            while (socket.State == WebSocketState.Open && !ct.IsCancellationRequested)
            {
                var result = await socket.ReceiveAsync(buffer, ct);
                if (result.MessageType == WebSocketMessageType.Close)
                    break;
            }
        }
        catch
        {
            // Client disconnected cleanly or timed out.
        }
        finally
        {
            if (_connections.TryGetValue(userId, out var sockets))
            {
                sockets.TryRemove(connId, out _);
                if (sockets.IsEmpty) _connections.TryRemove(userId, out _);
            }

            if (socket.State is WebSocketState.Open or WebSocketState.CloseReceived)
            {
                try { await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "bye", CancellationToken.None); } catch { }
            }
        }
    }

    public async Task BroadcastBalanceAsync(string userId, double balance, double delta, string feature)
    {
        if (!_connections.TryGetValue(userId, out var sockets) || sockets.IsEmpty)
            return;

        var payload = new
        {
            @event = "balance_updated",
            balance = Math.Round(balance, 2),
            delta = Math.Round(delta, 2),
            feature
        };

        var stale = new List<string>();
        foreach (var (connId, ws) in sockets)
        {
            if (ws.State != WebSocketState.Open)
            {
                stale.Add(connId);
                continue;
            }
            try
            {
                await SendJsonAsync(ws, payload, CancellationToken.None);
            }
            catch
            {
                stale.Add(connId);
            }
        }

        foreach (var id in stale)
            sockets.TryRemove(id, out _);
    }

    private static Task SendJsonAsync(WebSocket ws, object payload, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(payload);
        var bytes = Encoding.UTF8.GetBytes(json);
        return ws.SendAsync(bytes, WebSocketMessageType.Text, endOfMessage: true, ct);
    }
}
