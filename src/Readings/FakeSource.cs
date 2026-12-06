using System;
using System.Collections.Generic;
using System.Diagnostics;

// a made-up machine: N readings over a few dozen sensors, values that move like a PC under a slow load cycle
class FakeSource : Source
{
    readonly double[] bases, pin;
    readonly Stopwatch clock = Stopwatch.StartNew();
    readonly Random rnd = new Random(7);
    double[] sum; int n;
    int gpuI = -1, cpuI = -1;   // what the bottleneck goes by, named as HWiNFO names them, swinging through all three calls
    int fpsI = -1, lowI = -1;   // the 1% low stays under the fps
    public FakeSource(int count)
    {
        string[][] kinds = {
            new[] { "CPU [#0]: Fake Ryzen 9 9950X: Enhanced", "f0000501" }, new[] { "dGPU [#0]: Fake GeForce RTX 5090", "e0002000" },
            new[] { "Fake Motherboard (Nuvoton NCT6799D)", "f7067010" }, new[] { "S.M.A.R.T.: Fake NVMe 2TB [C:]", "f0000100" },
            new[] { "DDR5 DIMM [#1]: Fake 32GB", "f3000005" }, new[] { "PresentMon", "f0000ff0" } };
        string[][] labels = {
            new[] { "1", "Temperature", "\u00b0C", "55" }, new[] { "2", "Voltage", "V", "1.2" }, new[] { "3", "Fan", "RPM", "1100" },
            new[] { "5", "Power", "W", "60" }, new[] { "6", "Clock", "MHz", "4800" }, new[] { "7", "Usage", "%", "35" },
            new[] { "4", "Current", "A", "8" }, new[] { "8", "Framerate", "FPS", "200" } };
        int perSensor = Math.Max(1, (int)Math.Ceiling(count / 24.0));
        int sCount = (int)Math.Ceiling(count / (double)perSensor);
        bases = new double[count];
        for (int s = 0; s < sCount; s++)
        {
            var k = kinds[s % kinds.Length];
            int copy = s / kinds.Length;
            Sensors.Add(new Sensor { Key = k[1] + "." + copy, Name = copy == 0 ? k[0] : k[0] + " #" + (copy + 1) });
        }
        for (int i = 0; i < count; i++)
        {
            int s = i / perSensor, j = i % perSensor;
            var l = labels[(j + s) % labels.Length];
            int type = int.Parse(l[0]);
            Readings.Add(new Reading { Key = Sensors[s].Key + "/" + (type << 24 | j).ToString("x8"), Label = l[1] + " " + (j + 1), Unit = l[2], Sensor = s, Type = type });
            bases[i] = double.Parse(l[3], System.Globalization.CultureInfo.InvariantCulture) * (0.8 + 0.4 * ((i * 37) % 11) / 10.0);
        }
        for (int i = 0; i < count; i++)
        {
            var r = Readings[i];
            if (r.Type != 7) continue;
            string sn = Sensors[r.Sensor].Name;
            if (cpuI < 0 && sn.StartsWith("CPU")) { cpuI = i; r.Label = "Max CPU/Thread Usage"; }
            else if (gpuI < 0 && sn.StartsWith("dGPU")) { gpuI = i; r.Label = "GPU Core Load"; }
        }
        // and what a game report picks by name: sensor, type, HWiNFO's label, a unit instead of the made-up one
        string[][] named = {
            new[] { "CPU", "1", "CPU (Tctl/Tdie)", "" }, new[] { "CPU", "5", "CPU Package Power", "" }, new[] { "CPU", "7", "Total CPU Usage", "" },
            new[] { "dGPU", "1", "GPU Temperature", "" }, new[] { "dGPU", "1", "GPU Hot Spot Temperature", "" }, new[] { "dGPU", "1", "GPU Memory Junction Temperature", "" },
            new[] { "dGPU", "5", "GPU Power", "" }, new[] { "dGPU", "6", "GPU Memory Allocated", "MB" },
            new[] { "DDR5", "6", "Physical Memory Used", "MB" }, new[] { "DDR5", "6", "Physical Memory Available", "MB" },
            new[] { "PresentMon", "8", "Framerate", "" }, new[] { "PresentMon", "8", "Framerate (1% low)", "" } };
        var taken = new HashSet<int> { cpuI, gpuI };
        foreach (var nm in named)
            for (int i = 0; i < count; i++)
            {
                var r = Readings[i];
                if (taken.Contains(i) || r.Type != int.Parse(nm[1]) || !Sensors[r.Sensor].Name.StartsWith(nm[0])) continue;
                r.Label = nm[2]; if (nm[3].Length > 0) r.Unit = nm[3];
                taken.Add(i); break;
            }
        // tests (HWDECK_FAKEPINS=1): a 12V-2x6 connector's six pins on the GPU, from made-up currents and powers there
        if (Environment.GetEnvironmentVariable("HWDECK_FAKEPINS") == "1")
            foreach (var spec in new[] { new[] { "4", "Current" }, new[] { "5", "Power" }, new[] { "2", "Voltage" } })
            {
                int k = 0;
                for (int i = 0; i < count && k < 6; i++)
                {
                    var r = Readings[i];
                    if (taken.Contains(i) || r.Type != int.Parse(spec[0]) || !Sensors[r.Sensor].Name.StartsWith("dGPU")) continue;
                    r.Label = "GPU 12VHPWR Pin" + (++k) + " " + spec[1]; taken.Add(i);
                }
            }
        // tests (HWDECK_FAKEZERO=1): fans at 0 rpm all along, one on the board (an empty header: hidden by default) and
        // one on the GPU ("GPU Fan1", stopped at idle on purpose: stays in sight)
        if (Environment.GetEnvironmentVariable("HWDECK_FAKEZERO") == "1")
            foreach (var sn in new[] { "dGPU", "Fake Motherboard" })
            {
                int i = 0;
                while (i < count && (taken.Contains(i) || Readings[i].Type != 3 || !Sensors[Readings[i].Sensor].Name.StartsWith(sn))) i++;
                if (i >= count) continue;
                bases[i] = 0; taken.Add(i);
                if (sn == "dGPU") Readings[i].Label = "GPU Fan1";
            }
        fpsI = Readings.FindIndex(r => r.Label == "Framerate"); lowI = Readings.FindIndex(r => r.Label == "Framerate (1% low)");
        Size(count); sum = new double[count]; pin = new double[count];
        for (int i = 0; i < count; i++) { Min[i] = double.MaxValue; Max[i] = double.MinValue; pin[i] = double.NaN; }
        Version = 1;
    }
    // tests: hold a reading at a value (NaN lets it go)
    public void Pin(string key, double v) { int i = Readings.FindIndex(r => r.Key == key); if (i >= 0) pin[i] = v; }
    // tests: made-up frames for the bottleneck, as if HW Deck counted the game's (fps 0: none). Without swing they are held
    // to a clock (a cap), each off its time by up to jitter (a part of the frame time, either way); with swing each takes
    // its own time off the one before (uncapped), the rate swinging by swing (a part of it) over 1.7 s
    double frFps, frJitter, frSwing;
    bool frStable;   // (its rate held for 30 s, as Frames.Stable: set by the test, off unless asked)
    public void SetFrames(double fps, double jitter, double swing, bool stable = false) { frFps = fps; frJitter = jitter; frSwing = swing; frStable = stable; }
    public bool Counted { get { return frFps > 0; } }
    public bool Stable { get { return frFps > 0 && frStable; } }
    public bool? Steady()
    {
        if (!(frFps > 0)) return null;
        long f = 10000000, now = clock.Elapsed.Ticks; var r = new Random(7); var ts = new List<long>(); double step = f / frFps;
        if (frSwing == 0) for (int k = 0; k * step < 6 * f && ts.Count < 20000; k++) ts.Add(now - (long)(k * step) + (long)(step * frJitter * (2 * r.NextDouble() - 1)));
        else
            for (long t = now; t > now - 6 * f && ts.Count < 20000; )
            {
                ts.Add(t);
                double fps = frFps * (1 + frSwing * Math.Sin(2 * Math.PI * t / (1.7 * f)));
                t -= (long)(f / fps * (1 + frJitter * (2 * r.NextDouble() - 1)));
            }
        ts.Sort();
        return global::Frames.Pace(ts, now, f);
    }
    public override void Poll()
    {
        double t = clock.Elapsed.TotalSeconds, load = 0.5 + 0.5 * Math.Sin(t / 26);
        n++;
        for (int i = 0; i < Values.Length; i++)
        {
            int type = Readings[i].Type; double b = bases[i];
            double v = type == 1 ? b * (0.82 + 0.38 * load) : type == 2 ? b + (rnd.NextDouble() - 0.5) * 0.01
                     : type == 8 ? b * (1.2 - 0.6 * load) : b * (0.5 + 1.0 * load);
            if (i == gpuI) v = 62 + 42 * Math.Sin(t / 40); else if (i == cpuI) v = 70 + 30 * Math.Sin(t / 23 + 1);
            v *= 1 + (rnd.NextDouble() - 0.5) * 0.02;
            if (i == gpuI || i == cpuI) v = Math.Max(0, Math.Min(100, v));
            if (i == lowI && fpsI >= 0 && fpsI < i) v = Values[fpsI] * (0.62 + 0.1 * rnd.NextDouble());
            if (!double.IsNaN(pin[i])) v = pin[i];
            Values[i] = v; sum[i] += v; Avg[i] = sum[i] / n;
            if (v < Min[i]) Min[i] = v;
            if (v > Max[i]) Max[i] = v;
        }
        Status = "ok"; Age = 0;
    }
}
