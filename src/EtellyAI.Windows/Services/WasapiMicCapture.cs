using EtellyAI.Core.Interfaces;
using NAudio.Wave;

namespace EtellyAI.Windows.Services;

public sealed class WasapiMicCapture : IAudioCapture
{
    private WaveInEvent? _waveIn;

    public event Action<AudioChunk>? OnChunk;
    public event Action<double>? OnLevelChanged;

    public bool IsCapturing { get; private set; }

    public Task StartAsync(CancellationToken ct = default)
    {
        if (IsCapturing) return Task.CompletedTask;

        _waveIn = new WaveInEvent
        {
            WaveFormat = new WaveFormat(16000, 16, 1),
            BufferMilliseconds = 100
        };

        _waveIn.DataAvailable += (_, args) =>
        {
            if (args.BytesRecorded <= 0) return;

            var buffer = new byte[args.BytesRecorded];
            Buffer.BlockCopy(args.Buffer, 0, buffer, 0, args.BytesRecorded);

            OnChunk?.Invoke(new AudioChunk(buffer, 16000, 1));
            OnLevelChanged?.Invoke(CalculateRmsLevel(buffer));
        };

        _waveIn.StartRecording();
        IsCapturing = true;
        return Task.CompletedTask;
    }

    public Task StopAsync()
    {
        if (!IsCapturing) return Task.CompletedTask;

        _waveIn?.StopRecording();
        _waveIn?.Dispose();
        _waveIn = null;
        IsCapturing = false;
        OnLevelChanged?.Invoke(0);
        return Task.CompletedTask;
    }

    private static double CalculateRmsLevel(byte[] pcm16)
    {
        var sampleCount = pcm16.Length / 2;
        if (sampleCount == 0) return 0;

        double sumSquares = 0;
        for (var i = 0; i < pcm16.Length - 1; i += 2)
        {
            var sample = BitConverter.ToInt16(pcm16, i) / 32768.0;
            sumSquares += sample * sample;
        }

        return Math.Clamp(Math.Sqrt(sumSquares / sampleCount) * 4.0, 0.0, 1.0);
    }

    public async ValueTask DisposeAsync()
    {
        await StopAsync();
    }
}
