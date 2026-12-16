using EtellyAI.Core.Interfaces;
using NAudio.Wave;
using NAudio.Wave.SampleProviders;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Captures computer playback audio via WASAPI loopback, averages all channels to mono,
/// resamples to 16 kHz PCM16, and emits clean 100 ms (3200-byte) chunks with thread-safe teardown.
/// </summary>
public sealed class WasapiSystemAudioCapture : IAudioCapture
{
    private const int ChunkBytes = 1280; // 40 ms at 16 kHz mono 16-bit PCM for low-latency streaming

    private readonly object _sync = new();
    private WasapiLoopbackCapture? _capture;
    private BufferedWaveProvider? _bufferedProvider;
    private IWaveProvider? _pcm16Provider;
    private byte[] _frameAccum = new byte[ChunkBytes];
    private int _frameOffset;

    public event Action<AudioChunk>? OnChunk;
    public event Action<double>? OnLevelChanged;

    public bool IsCapturing { get; private set; }

    public Task StartAsync(CancellationToken ct = default)
    {
        lock (_sync)
        {
            if (IsCapturing) return Task.CompletedTask;

            var capture = new WasapiLoopbackCapture();
            var srcFormat = capture.WaveFormat;
            var buffered = new BufferedWaveProvider(srcFormat)
            {
                DiscardOnBufferOverflow = true,
                ReadFully = false
            };

            ISampleProvider sampleProvider = buffered.ToSampleProvider();
            if (srcFormat.Channels > 1)
            {
                sampleProvider = new AllChannelsToMonoSampleProvider(sampleProvider);
            }

            if (srcFormat.SampleRate != 16000)
            {
                sampleProvider = new WdlResamplingSampleProvider(sampleProvider, 16000);
            }

            var pcm16 = new SampleToWaveProvider16(sampleProvider);
            var readBuffer = new byte[ChunkBytes];
            _frameOffset = 0;

            capture.DataAvailable += (_, args) =>
            {
                if (args.BytesRecorded <= 0) return;

                List<byte[]>? readyChunks = null;
                lock (_sync)
                {
                    if (!IsCapturing || _bufferedProvider is null || _pcm16Provider is null) return;

                    _bufferedProvider.AddSamples(args.Buffer, 0, args.BytesRecorded);

                    int read;
                    while ((read = _pcm16Provider.Read(readBuffer, 0, readBuffer.Length)) > 0)
                    {
                        var offset = 0;
                        while (offset < read)
                        {
                            var toCopy = Math.Min(ChunkBytes - _frameOffset, read - offset);
                            Buffer.BlockCopy(readBuffer, offset, _frameAccum, _frameOffset, toCopy);
                            _frameOffset += toCopy;
                            offset += toCopy;

                            if (_frameOffset == ChunkBytes)
                            {
                                var completed = new byte[ChunkBytes];
                                Buffer.BlockCopy(_frameAccum, 0, completed, 0, ChunkBytes);
                                (readyChunks ??= []).Add(completed);
                                _frameOffset = 0;
                            }
                        }
                    }
                }

                if (readyChunks is null) return;
                foreach (var chunk in readyChunks)
                {
                    OnChunk?.Invoke(new AudioChunk(chunk, 16000, 1));
                    OnLevelChanged?.Invoke(CalculateRmsLevel(chunk));
                }
            };

            capture.RecordingStopped += (_, _) =>
            {
                lock (_sync)
                {
                    IsCapturing = false;
                }
                OnLevelChanged?.Invoke(0);
            };

            _capture = capture;
            _bufferedProvider = buffered;
            _pcm16Provider = pcm16;
            IsCapturing = true;

            capture.StartRecording();
        }

        return Task.CompletedTask;
    }

    public Task StopAsync()
    {
        WasapiLoopbackCapture? captureToDispose;
        lock (_sync)
        {
            captureToDispose = _capture;
            _capture = null;
            _bufferedProvider = null;
            _pcm16Provider = null;
            _frameOffset = 0;
            IsCapturing = false;
        }

        if (captureToDispose is not null)
        {
            try
            {
                captureToDispose.StopRecording();
            }
            catch
            {
                // Ignore stop race if device already stopped.
            }
            captureToDispose.Dispose();
        }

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

    private sealed class AllChannelsToMonoSampleProvider(ISampleProvider source) : ISampleProvider
    {
        private readonly int _channels = source.WaveFormat.Channels;
        private float[] _srcBuffer = [];

        public WaveFormat WaveFormat { get; } = WaveFormat.CreateIeeeFloatWaveFormat(source.WaveFormat.SampleRate, 1);

        public int Read(float[] buffer, int offset, int count)
        {
            var required = count * _channels;
            if (_srcBuffer.Length < required)
                _srcBuffer = new float[required];

            var samplesRead = source.Read(_srcBuffer, 0, required);
            var framesRead = samplesRead / _channels;
            var invChannels = 1.0f / _channels;

            for (var frame = 0; frame < framesRead; frame++)
            {
                var baseIdx = frame * _channels;
                float sum = 0;
                for (var ch = 0; ch < _channels; ch++)
                {
                    sum += _srcBuffer[baseIdx + ch];
                }
                buffer[offset + frame] = sum * invChannels;
            }

            return framesRead;
        }
    }
}
