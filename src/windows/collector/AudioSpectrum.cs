using NAudio.CoreAudioApi;
using NAudio.Dsp;
using NAudio.Wave;

sealed class AudioSpectrum : IDisposable {
    const int SampleCount = 2048;
    const int BandCount = 24;
    readonly WasapiLoopbackCapture capture;
    readonly Complex[] samples = new Complex[SampleCount];
    int count;
    int[] bands = new int[BandCount];
    long updated;
    public string DeviceId { get; }

    public AudioSpectrum(MMDevice device) {
        DeviceId = device.ID;
        capture = new WasapiLoopbackCapture(device);
        capture.DataAvailable += (_, args) => Analyze(args.Buffer, args.BytesRecorded);
        try { capture.StartRecording(); }
        catch { capture.Dispose(); throw; }
    }

    void Analyze(byte[] buffer, int length) {
        var format = capture.WaveFormat;
        var encoding = format is WaveFormatExtensible extended ? extended.ToStandardWaveFormat().Encoding : format.Encoding;
        bool floating = encoding == WaveFormatEncoding.IeeeFloat && format.BitsPerSample == 32;
        if (!floating && (encoding != WaveFormatEncoding.Pcm || format.BitsPerSample != 16)) return;
        for (int offset = 0; offset + format.BlockAlign <= length; offset += format.BlockAlign) {
            float value = 0;
            int bytes = floating ? 4 : 2;
            for (int channel = 0; channel < format.Channels; channel++) {
                int index = offset + channel * bytes;
                value += floating ? BitConverter.ToSingle(buffer, index) : BitConverter.ToInt16(buffer, index) / 32768f;
            }
            samples[count] = new Complex { X = value / format.Channels * (float)FastFourierTransform.HannWindow(count, SampleCount) };
            if (++count == SampleCount) {
                count = 0;
                Publish(format.SampleRate);
            }
        }
    }

    void Publish(int rate) {
        FastFourierTransform.FFT(true, 11, samples);
        var result = new int[BandCount];
        for (int band = 0; band < BandCount; band++) {
            int start = Math.Max(1, (int)(50 * Math.Pow(320, band / (double)BandCount) * SampleCount / rate));
            int end = Math.Min(SampleCount / 2, Math.Max(start + 1,
                (int)(50 * Math.Pow(320, (band + 1d) / BandCount) * SampleCount / rate)));
            double peak = 0;
            for (int bin = start; bin < end; bin++) {
                var sample = samples[bin];
                peak = Math.Max(peak, sample.X * sample.X + sample.Y * sample.Y);
            }
            result[band] = (int)Math.Clamp((10 * Math.Log10(peak) + 70) * 2, 0, 100);
        }
        Volatile.Write(ref bands, result);
        Volatile.Write(ref updated, Environment.TickCount64);
    }

    public int[] Read() => Environment.TickCount64 - Volatile.Read(ref updated) < 500
        ? Volatile.Read(ref bands) : new int[BandCount];

    public void Dispose() => capture.Dispose();
}
