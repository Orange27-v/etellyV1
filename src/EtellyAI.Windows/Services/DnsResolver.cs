using System.Collections.Concurrent;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Text.Json;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Shared IPv4-first DNS resolver with Cloudflare/Google DNS-over-HTTPS (DoH) fallback
/// so flaky mobile hotspot DNS (e.g. 172.20.10.1 WSANO_DATA) never breaks OpenRouter or Deepgram.
/// </summary>
public static class DnsResolver
{
    private static readonly HttpClient DohHttp = new() { Timeout = TimeSpan.FromSeconds(5) };
    private static readonly ConcurrentDictionary<string, (IPAddress[] Addresses, DateTime ExpiresUtc)> Cache = new(StringComparer.OrdinalIgnoreCase);

    public static SocketsHttpHandler CreateResilientHandler()
    {
        return new SocketsHttpHandler
        {
            PooledConnectionLifetime = TimeSpan.FromMinutes(10),
            PooledConnectionIdleTimeout = TimeSpan.FromMinutes(5),
            EnableMultipleHttp2Connections = true,
            KeepAlivePingDelay = TimeSpan.FromSeconds(25),
            KeepAlivePingTimeout = TimeSpan.FromSeconds(10),
            KeepAlivePingPolicy = HttpKeepAlivePingPolicy.WithActiveRequests,
            ConnectTimeout = TimeSpan.FromSeconds(10),
            ConnectCallback = async (context, ct) =>
            {
                var addresses = await ResolveHostAddressesAsync(context.DnsEndPoint.Host, ct);
                var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
                try
                {
                    await socket.ConnectAsync(addresses, context.DnsEndPoint.Port, ct);
                    return new NetworkStream(socket, ownsSocket: true);
                }
                catch
                {
                    socket.Dispose();
                    throw;
                }
            }
        };
    }

    public static async Task PrewarmAsync(params string[] hosts)
    {
        var tasks = hosts.Select(async h =>
        {
            try
            {
                await ResolveHostAddressesAsync(h, CancellationToken.None);
            }
            catch
            {
                // Best-effort prewarm.
            }
        });
        await Task.WhenAll(tasks);
    }

    public static async Task<IPAddress[]> ResolveHostAddressesAsync(string host, CancellationToken ct)
    {
        if (IPAddress.TryParse(host, out var directIp))
            return [directIp];

        if (Cache.TryGetValue(host, out var cached) && cached.ExpiresUtc > DateTime.UtcNow && cached.Addresses.Length > 0)
            return cached.Addresses;

        try
        {
            var ipv4 = await Dns.GetHostAddressesAsync(host, AddressFamily.InterNetwork, ct);
            if (ipv4.Length > 0)
            {
                Cache[host] = (ipv4, DateTime.UtcNow.AddMinutes(5));
                return ipv4;
            }
        }
        catch
        {
            // Fall through to DoH when system/hotspot DNS returns WSANO_DATA.
        }

        var doh = await ResolveViaDoHAsync(host, ct);
        if (doh.Length > 0)
        {
            Cache[host] = (doh, DateTime.UtcNow.AddMinutes(5));
            return doh;
        }

        return await Dns.GetHostAddressesAsync(host, ct);
    }

    private static async Task<IPAddress[]> ResolveViaDoHAsync(string host, CancellationToken ct)
    {
        var endpoints = new[]
        {
            $"https://1.1.1.1/dns-query?name={Uri.EscapeDataString(host)}&type=A",
            $"https://8.8.8.8/resolve?name={Uri.EscapeDataString(host)}&type=A"
        };

        foreach (var url in endpoints)
        {
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Get, url);
                req.Headers.TryAddWithoutValidation("Accept", "application/dns-json");
                using var res = await DohHttp.SendAsync(req, ct);
                if (!res.IsSuccessStatusCode) continue;

                using var doc = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
                if (!doc.RootElement.TryGetProperty("Answer", out var answers) || answers.ValueKind != JsonValueKind.Array)
                    continue;

                var list = new List<IPAddress>();
                foreach (var ans in answers.EnumerateArray())
                {
                    if (ans.TryGetProperty("type", out var t) && t.GetInt32() == 1 &&
                        ans.TryGetProperty("data", out var d) &&
                        IPAddress.TryParse(d.GetString(), out var ip))
                    {
                        list.Add(ip);
                    }
                }

                if (list.Count > 0) return list.ToArray();
            }
            catch
            {
                // Try next DoH resolver.
            }
        }

        return [];
    }
}
