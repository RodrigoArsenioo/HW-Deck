using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

// what limits the fps while a game runs, one call a second: the GPU at 95%+ is gpu-bound ('g'); under 85% the GPU
// waits: on an fps cap or vsync ('f') when the game's frames come at a held pace (Frames.Pace), else on the CPU side
// ('c'); 85-95% keeps the previous call.
// Read from HWiNFO by name: GPU core load, and Max CPU/Thread Usage (else the busiest per-thread or per-core usage)
class Bottleneck
{
    public const string Key = "hwdeck.0/bneck";
    static readonly Regex MaxRe = new Regex(@"^Max CPU/Thread Usage$"), ThreadRe = new Regex(@"^(?:[PE]-)?Core ?\d+(?: T\d+)? Usage$", RegexOptions.IgnoreCase);
    public static bool Named(Regex re, Reading r) { return re.IsMatch(r.Label) || (!string.IsNullOrEmpty(r.Orig) && re.IsMatch(r.Orig)); }
    int gpuI = -1, maxI = -1, pmI = -1; int[] threads = new int[0];
    char last = '-'; bool wasGame; int capRun;
    public double Gpu = double.NaN, Cpu = double.NaN;   // this second's inputs (for pace.log)
    public char Call = '-';                 // this second's; '-' no game, no readings or HWiNFO not sharing
    public char Live = '-';                 // the same call game or not (the cell shows it outside a game too); '-' no readings
    public double Value = double.NaN;       // this second's call for the history: 1 gpu, 2 cpu, 3 capped
    public bool Blind;                      // a game whose frames HW Deck doesn't count: no cap but vsync can be seen
    // and as three readings only the history keeps (not in the catalog): 1 for the call this second, 0 for the others
    // and with no game, so a minute's averages are the share of it each call held (the long ranges of its popup)
    public static readonly string[] ShareKeys = { Key + ".g", Key + ".c", Key + ".f" };
    public readonly double[] Shares = new double[3];
    public object[] Inputs = new object[3]; // for the page: the GPU usage key, the Max CPU/Thread Usage key, how many per-thread ones
    public void Find(Source src)
    {
        gpuI = Games.GpuUsage(src); maxI = -1;
        var th = new List<int>();
        for (int i = 0; i < src.Readings.Count; i++)
        {
            var r = src.Readings[i];
            if (r.Unit != "%") continue;
            if (Named(MaxRe, r)) { if (maxI < 0) maxI = i; }
            else if (Named(ThreadRe, r)) th.Add(i);
        }
        pmI = -1;
        for (int i = 0; i < src.Readings.Count && pmI < 0; i++) { var r = src.Readings[i]; if (r.Sensor >= 0 && r.Sensor < src.Sensors.Count && src.Sensors[r.Sensor].Name.StartsWith("PresentMon") && PmFpsRe.IsMatch(r.Label)) pmI = i; }
        threads = th.ToArray();
        Inputs = new object[] { gpuI >= 0 ? src.Readings[gpuI].Key : null, maxI >= 0 ? src.Readings[maxI].Key : null, threads.Length };
    }
    static double At(Source src, int i) { return i >= 0 && i < src.Values.Length && !double.IsInfinity(src.Values[i]) ? src.Values[i] : double.NaN; }
    static readonly Regex PmFpsRe = new Regex(@"^Framerate( Presented)?( \(avg\))?$");
    public double PmFps(Source src) { return At(src, pmI); }   // HWiNFO's PresentMon fps (NaN: none)
    public const int CapRun = 6;   // seconds HWiNFO's fps must stay at the screen's rate (2 or more of its polls)
    // steady: the pace of the game's frames, when HW Deck counts them (see Frames.Pace; null: not counted, or nothing to
    // tell by). Capped only when the pace is held: a game's threads wait on each other and move between cores, so a GPU
    // waiting while no CPU thread reads busy is no proof of a cap. HWiNFO's PresentMon fps is left out: it stays the
    // same between its polls and can follow another app
    // counted: the game in front has its frames counted (steady null then: nothing to tell by yet, a load, back in front)
    // stable: the game's fps held within 3% for the last 30 s (a cap stays put; a CPU limit drifts with the scene)
    // hz, pm: for a game whose frames aren't counted, the screen's refresh rate and HWiNFO's fps (NaN: none)
    public void Second(Source src, bool game, bool? steady = null, bool counted = false, bool stable = false, double hz = double.NaN, double pm = double.NaN)
    {
        double gpu = At(src, gpuI), cpu = At(src, maxI);
        if (maxI < 0) foreach (int i in threads) { double v = At(src, i); if (!double.IsNaN(v) && (double.IsNaN(cpu) || v > cpu)) cpu = v; }
        Gpu = gpu; Cpu = cpu;
        if (game && !wasGame) last = '-';   // (a game starting: no call carried over from the desktop)
        wasGame = game;
        char live = '-';
        if (src.Status == "ok" && !double.IsNaN(gpu) && !double.IsNaN(cpu))
        {
            // the GPU not busy: what it waits on. Held: capped, even with a thread at 80% when the rate has stayed put for 30 s
            // (a CPU limit drifts with the scene, so a busy thread with a rate that moves stays CPU bound). Counted but nothing to
            // tell by yet: the call as it was (a load, back from an alt-tab). Not counted: HWiNFO's fps at the screen's refresh
            // rate, or at the cap NVIDIA Reflex sets for it (hz - hz^2/3600, from user measurements, not NVIDIA), for CapRun
            // seconds: vsync; any other cap can't be seen, so CPU bound (Blind). With no game: the desktop at the screen's pace
            double tol = Math.Max(0.01 * hz, 1);   // (a 59.94 Hz mode reports 59)
            bool atCap = !double.IsNaN(pm) && hz > 0 && (Math.Abs(pm - hz) <= tol || Math.Abs(pm - (hz - hz * hz / 3600)) <= tol);
            capRun = game && !counted && atCap ? capRun + 1 : 0;
            char waits = steady == true && (cpu < 80 || stable) ? 'f' : cpu >= 80 || steady == false ? 'c' : counted ? (last == 'c' || last == 'f' ? last : 'c') : game ? (capRun >= CapRun ? 'f' : 'c') : 'f';
            // 85 to 95%: a GPU-bound call holds on (the GPU near its top, dipping) unless the pace is held; with none before,
            // 90%+ is the GPU; else the pace decides, as under 85% (keeping any other call let a CPU bound from before the pace
            // was known hold a capped game all session)
            live = gpu >= 95 ? 'g' : gpu < 85 ? waits : (last == 'g' || (last == '-' && gpu >= 90)) && steady != true ? 'g' : waits;
        }
        if (live != '-') last = live;   // (a second with no value keeps the last call for the band)
        Live = live;
        Blind = game && !counted;
        char call = game ? live : '-';
        Call = call;
        // each second's call as it is, the same ones the game report counts; the page shows the most common of the last 5 s
        Value = call == 'g' ? 1 : call == 'c' ? 2 : call == 'f' ? 3 : double.NaN;
        Shares[0] = call == 'g' ? 1 : 0; Shares[1] = call == 'c' ? 1 : 0; Shares[2] = call == 'f' ? 1 : 0;
    }
}
