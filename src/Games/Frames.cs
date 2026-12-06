using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;

// the game's own frames, counted by HW Deck: a real-time Windows trace (ETW) of DXGI's Present calls, the events
// PresentMon goes by (Microsoft-Windows-DXGI, event 42 = Present start), kept only for the game's process. HWiNFO's
// PresentMon sensor reports whichever app presents the most frames (a browser, Discord, a game's own launcher), so its
// fps can be another app's under the game's name. Windows lets admins and the Performance Log Users group start such
// a trace. DirectX 10 to 12 games; Vulkan and OpenGL ones present elsewhere (their fps stay HWiNFO's)
class Frames
{
    public const string FpsKey = "hwdeck.0/fps", LowKey = "hwdeck.0/fps1", FtKey = "hwdeck.0/ft";
    static readonly Guid Dxgi = new Guid("CA11C036-0102-4A2D-A6AD-F03CFED5D3C9");
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern int StartTraceW(out ulong handle, string name, IntPtr props);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern int ControlTraceW(ulong handle, string name, IntPtr props, uint code);
    [DllImport("advapi32.dll")] static extern int EnableTraceEx2(ulong handle, ref Guid provider, uint code, byte level, ulong any, ulong all, uint timeout, IntPtr parms);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern ulong OpenTraceW(IntPtr logfile);
    [DllImport("advapi32.dll")] static extern int ProcessTrace(ulong[] handles, uint count, IntPtr start, IntPtr end);
    [DllImport("advapi32.dll")] static extern int CloseTrace(ulong handle);
    [UnmanagedFunctionPointer(CallingConvention.Winapi)] delegate void RecordCallback(IntPtr rec);
    const int PropsSize = 120, NameMax = 512;   // EVENT_TRACE_PROPERTIES on x64, then the session's name

    readonly string name;                   // one session per HW Deck data folder and account (a test copy beside the real one)
    ulong session, trace;
    RecordCallback cb;                      // (kept alive: the trace calls it from its own thread)
    System.Threading.Thread thread;
    volatile int gamePid;                   // the game's process (0: none): only its frames are kept
    public int Pid
    {
        get { return gamePid; }
        set
        {
            if ((gamePid == 0) != (value == 0)) { var t = flushTimer; if (t != null && flushFails < 5) try { if (value == 0) t.Change(System.Threading.Timeout.Infinite, System.Threading.Timeout.Infinite); else t.Change(FlushMs, FlushMs); } catch { } }   // (the flush timer sleeps with no game)
            // (the provider goes off after 10 s with no game, see Second; a game in front turns it on at once)
            if (gamePid == 0 && value != 0 && provOff && State == "on") try { Enable(); } catch { }
            if (gamePid != 0 && value == 0) zeroAt = Environment.TickCount;
            gamePid = value;
        }
    }
    readonly long[] ring = new long[16384]; int head, count, ringPid;   // present times (QPC), the newest at head - 1
    volatile int seenPid;                   // the last process whose frames came in (it presents through DXGI)
    int lastPid; long pidAt;                // the process the last second looked at, and since when (QPC)
    readonly object lk = new object();
    public string State = "off";            // off | on | denied (no rights: not admin, not in Performance Log Users) | failed
    public bool On { get { return State == "on"; } }
    public double Fps = double.NaN, Low = double.NaN, Ft = double.NaN;   // this second's, for the game (NaN: no game)
    public Frames(string name) { this.name = name; cb = OnRecord; stallAt = unchecked(Environment.TickCount - 10000); zeroAt = Environment.TickCount; }

    IntPtr Props()
    {
        IntPtr p = Marshal.AllocHGlobal(PropsSize + NameMax * 2);
        for (int i = 0; i < PropsSize + NameMax * 2; i += 4) Marshal.WriteInt32(p, i, 0);
        Marshal.WriteInt32(p, 0, PropsSize + NameMax * 2);   // Wnode.BufferSize
        Marshal.WriteInt32(p, 40, 1);                        // Wnode.ClientContext: QPC time stamps
        Marshal.WriteInt32(p, 44, 0x20000);                  // Wnode.Flags: WNODE_FLAG_TRACED_GUID
        Marshal.WriteInt32(p, 48, 64);                       // BufferSize (KB)
        Marshal.WriteInt32(p, 56, 128);                      // MaximumBuffers: room for a moment the reader falls behind (made only if needed)
        Marshal.WriteInt32(p, 64, 0x100);                    // LogFileMode: EVENT_TRACE_REAL_TIME_MODE
        Marshal.WriteInt32(p, 68, 1);                        // FlushTimer (s): frames reach the counter within a second (and every FlushMs, see Flush)
        Marshal.WriteInt32(p, 116, PropsSize);               // LoggerNameOffset
        return p;
    }
    // stops a session of this name left by a run that ended without stopping it (a crash keeps it until a restart)
    void StopNamed()
    {
        IntPtr p = Props();
        try { ControlTraceW(0, name, p, 1 /*EVENT_TRACE_CONTROL_STOP*/); } finally { Marshal.FreeHGlobal(p); }
    }
    public void Start()
    {
        if (On) return;
        StopFlush();   // (started again after another program stopped the trace: the last run's flush goes first)
        try
        {
            StopNamed();
            IntPtr p = Props(); int err;
            try { err = StartTraceW(out session, name, p); } finally { Marshal.FreeHGlobal(p); }
            if (err != 0) { State = err == 5 ? "denied" : "failed"; return; }   // 5: access denied
            err = Enable();
            if (err != 0) { StopNamed(); State = err == 5 ? "denied" : "failed"; return; }
            IntPtr lf = Marshal.AllocHGlobal(448), ln = Marshal.StringToHGlobalUni(name);   // EVENT_TRACE_LOGFILEW on x64
            try
            {
                for (int i = 0; i < 448; i += 4) Marshal.WriteInt32(lf, i, 0);
                Marshal.WriteIntPtr(lf, 8, ln);                                   // LoggerName
                // real time, EVENT_RECORD, raw time stamps (the session's QPC clock, as Stopwatch; without it, system time)
                Marshal.WriteInt32(lf, 28, 0x100 | 0x1000 | 0x10000000);
                Marshal.WriteIntPtr(lf, 424, Marshal.GetFunctionPointerForDelegate(cb));   // EventRecordCallback
                trace = OpenTraceW(lf);
            }
            finally { Marshal.FreeHGlobal(ln); Marshal.FreeHGlobal(lf); }
            if (trace == ulong.MaxValue) { StopNamed(); State = "failed"; return; }
            ulong t = trace;
            State = "on";   // (before the thread starts: a trace that ends at once turns it to failed, not the other way round)
            flushProps = Props(); System.Threading.Interlocked.Exchange(ref flushAt, 0); flushFails = 0; flushTimer = new System.Threading.Timer(Flush, null, gamePid != 0 ? FlushMs : System.Threading.Timeout.Infinite, gamePid != 0 ? FlushMs : System.Threading.Timeout.Infinite);   // (asleep until a game is in front)
            thread = new System.Threading.Thread(() =>
            {
                try { ProcessTrace(new[] { t }, 1, IntPtr.Zero, IntPtr.Zero); } catch { }
                if (State == "on" && trace == t) State = "failed";   // ended without a Stop: another program stopped it
            }) { IsBackground = true, Name = "frames" };
            thread.Start();
        }
        catch { State = "failed"; }
    }
    public void Stop()
    {
        if (State != "on" && State != "failed") return;
        State = "off";
        StopFlush();   // (first: none reaches a session that is going)
        try { StopNamed(); } catch { }
        try { CloseTrace(trace); } catch { }
        trace = 0;
        lock (lk) { count = 0; }
        Fps = Low = Ft = double.NaN;
    }
    // the trace's thread, for every DXGI event of every process: EVENT_HEADER.Flags at 4, ProcessId at 12, TimeStamp at
    // 16, EventDescriptor.Id at 40; EVENT_RECORD.UserDataLength at 86, UserData at 96: Present_Start's swap chain (a
    // pointer, 4 bytes from a 32-bit process) then its Flags
    // (PresentMultiplaneOverlay_Start, 55, counts too: some games present only that way; its payload's layout isn't
    // checked, so its DXGI_PRESENT_TEST calls aren't told apart)
    void OnRecord(IntPtr rec)
    {
        int id = Marshal.ReadInt16(rec, 40);
        if (id != 42 && id != 55) return;
        int pid = Marshal.ReadInt32(rec, 12);
        if (pid == 0 || pid != Pid) return;
        int at = (Marshal.ReadInt16(rec, 4) & 0x20) != 0 ? 4 : 8;   // EVENT_HEADER_FLAG_32_BIT_HEADER
        IntPtr data = Marshal.ReadIntPtr(rec, 96); int len = Marshal.ReadInt16(rec, 86);
        long chain = 0; int sync = -1;
        if (id == 42 && data != IntPtr.Zero && len >= at + 4)
        {
            if ((Marshal.ReadInt32(data, at) & 1) != 0) return;   // DXGI_PRESENT_TEST
            chain = at == 8 ? Marshal.ReadInt64(data, 0) : Marshal.ReadInt32(data, 0);   // (the swap chain; then its Flags, its SyncInterval)
            if (len >= at + 8) sync = Marshal.ReadInt32(data, at + 4);
        }
        long ts = Marshal.ReadInt64(rec, 16);
        lock (lk)
        {
            if (ringPid != pid) { ringPid = pid; count = 0; }
            ring[head] = ts; head = (head + 1) % ring.Length; if (count < ring.Length) count++;
            if (chain != 0) chains.Add(chain);
            if (sync >= 0) lastSync = sync;
        }
        seenPid = pid;
    }
    // once a second: the fps of the last second of frames that came in, the 1% low over the last 10 s (the 99th
    // percentile frame time), the frame time; no frames for 3 s (a paused or hidden game): 0 fps. A game that hasn't
    // presented through DXGI since it came to the front (Vulkan, OpenGL, DirectX 9, or just back from an alt-tab) has
    // no number yet: nothing, not 0 (its sessions take HWiNFO's fps instead, see Games.Feed)
    int stallAt;   // the last time the trace was asked again for frames that stopped coming (TickCount, compared unchecked)
    int stallWait = 5000, zeroAt;   // (how long till the next ask for a game that never presented; when the last game left the front)
    volatile bool provOff;          // (the provider turned off: no game in front for 10 s)
    readonly List<long> tsBuf = new List<long>(4096);    // (kept between seconds: no new lists while a game runs)
    readonly List<double> gapBuf = new List<double>(4096);
    public void Second()
    {
        Steady = null; PaceLine = null; AgeMs = double.NaN;
        long f = System.Diagnostics.Stopwatch.Frequency, now = System.Diagnostics.Stopwatch.GetTimestamp();
        int pid = Pid;
        if (pid != lastPid) { lastPid = pid; pidAt = now; stallWait = 5000; }
        if (!On || pid == 0)
        {
            Fps = Low = Ft = double.NaN;
            // (no game in front for 10 s: the provider off, so no program writes its presents for nothing; 10 s: an
            // alt-tab back and forth doesn't turn it off and on)
            if (On && pid == 0 && !provOff && unchecked(Environment.TickCount - zeroAt) > 10000)
                try { var g = Dxgi; if (EnableTraceEx2(session, ref g, 0 /*EVENT_CONTROL_CODE_DISABLE_PROVIDER*/, 0, 0, 0, 0, IntPtr.Zero) == 0) provOff = true; } catch { }
            return;
        }
        // no frames for 3 s: a paused game, or another program that stopped its own trace of the same events turned
        // them off for everyone: asked again, at most every 5 s (cheap; a paused game simply stays at 0)
        // (a game that never presented through DXGI, Vulkan, OpenGL, DirectX 9: after 5 s, 30 s, then every 5 min)
        if (double.IsNaN(Fps) || Fps == 0) { int n = Environment.TickCount, wait = seenPid == pid ? 5000 : stallWait; if (unchecked(n - stallAt) > wait) { stallAt = n; if (seenPid != pid) stallWait = stallWait < 30000 ? 30000 : 300000; try { Enable(); } catch { } } }
        if (++seconds % 10 == 0) QueryLost();
        var ts = tsBuf; ts.Clear(); int nChains, sync;
        lock (lk)
        {
            if (ringPid != pid) count = 0;
            for (int i = count; i >= 1; i--) { long t = ring[(head - i + ring.Length) % ring.Length]; if (t >= now - 11 * f && t >= pidAt) ts.Add(t); }
            nChains = chains.Count; chains.Clear(); sync = lastSync;
        }
        if (pid != stablePid) { stablePid = pid; rates.Clear(); }
        ts.Sort();   // (events come one buffer per CPU, not quite in order)
        if (ts.Count == 0 && (seenPid != pid || now - pidAt < 3 * f)) { Fps = Low = Ft = double.NaN; rates.Clear(); Stable = false; return; }   // (not a DXGI game, or not yet)
        if (ts.Count == 0 || ts[ts.Count - 1] < now - 3 * f) { Fps = 0; Low = Ft = double.NaN; rates.Clear(); Stable = false; return; }
        long last = ts[ts.Count - 1];
        if (last - f < pidAt) { Fps = Low = Ft = double.NaN; return; }   // (in front for less than the whole second: a part of a second's frames)
        int n1 = 0; for (int i = ts.Count - 1; i >= 0 && ts[i] > last - f; i--) n1++;   // (sorted: the newest second's from the end)
        Fps = n1;
        rates.Enqueue(n1); while (rates.Count > StableSecs) rates.Dequeue();
        Stable = StableRate(rates);
        AgeMs = (now - last) * 1000.0 / f;
        Ft = n1 > 0 ? 1000.0 / n1 : double.NaN;
        var gaps = gapBuf; gaps.Clear();
        // (a gap of a second or more is a pause, an alt-tab or a loading screen, not a frame of the game)
        for (int i = 1; i < ts.Count; i++) if (ts[i] > last - 10 * f) { double g = (ts[i] - ts[i - 1]) * 1000.0 / f; if (g < 1000) gaps.Add(g); }
        if (gaps.Count >= 30) { gaps.Sort(); double p99 = gaps[Math.Min(gaps.Count - 1, (int)Math.Ceiling(gaps.Count * 0.99) - 1)]; Low = p99 > 0 ? 1000.0 / p99 : double.NaN; }
        else Low = double.NaN;
        // (the pace's 5 s end at the newest present it has: measured against a presenter's own list of its frames, none
        // missing in that window in any mode, with the flush every 250 ms)
        long fa = System.Threading.Interlocked.Read(ref flushAt);
        bool flushed = fa > 0 && now - fa < f;
        Steady = Pace(ts, now, f);
        if (LogPace)
        {
            var inv = System.Globalization.CultureInfo.InvariantCulture;
            PaceLine = PaceText(ts, f);
            if (PaceLine != null) PaceLine += "  age " + AgeMs.ToString("0", inv) + "  flushed " + (flushed ? 1 : 0) + "  stable " + (Stable ? 1 : 0) + "  lost " + Lost + "  chains " + nChains + "  sync " + sync;
        }
    }
    // ---- fresher frames: the 1 s FlushTimer alone leaves the newest frames up to 1.9 s old when the pace is judged.
    // While a game is counted, the session is flushed every FlushMs: a flush call takes about 0.1 ms and doesn't touch
    // the game (its events are written in its own threads whatever the flush does); with this filter, a flush every
    // 8 ms left a CPU-bound presenter's fps within noise ----
    const int FlushMs = 250;
    System.Threading.Timer flushTimer; IntPtr flushProps; long flushAt; int flushFails;
    public double AgeMs = double.NaN;       // this second's newest present's age (ms; NaN: none)
    public int Lost;                        // events and buffers the session lost so far (checked every 10 s; -1 the check refused)
    public bool Seen { get { int p = Pid; return p != 0 && seenPid == p; } }   // the game in front presents through DXGI (its frames come in)
    int seconds;
    readonly HashSet<long> chains = new HashSet<long>(); int lastSync = -1;   // this second's swap chains, the last SyncInterval
    // the flush timer stopped, waiting for a call under way, then its buffer freed
    void StopFlush()
    {
        var tm = flushTimer; flushTimer = null;
        if (tm != null) try { using (var w = new System.Threading.ManualResetEvent(false)) { if (tm.Dispose(w)) w.WaitOne(2000); } } catch { }
        var fp = flushProps; flushProps = IntPtr.Zero;
        if (fp != IntPtr.Zero) Marshal.FreeHGlobal(fp);
    }
    void Flush(object _)
    {
        var fp = flushProps;   // (read once: StopFlush frees it only after this call is done)
        if (State != "on" || Pid == 0 || fp == IntPtr.Zero) return;
        // (by the session's name, not its handle: never another session that took the number over after a stop)
        int err; try { err = ControlTraceW(0, name, fp, 3 /*EVENT_TRACE_CONTROL_FLUSH*/); } catch { err = -1; }
        if (err == 0) { System.Threading.Interlocked.Exchange(ref flushAt, System.Diagnostics.Stopwatch.GetTimestamp()); flushFails = 0; }
        else if (++flushFails >= 5) { var t = flushTimer; if (t != null) try { t.Change(System.Threading.Timeout.Infinite, System.Threading.Timeout.Infinite); } catch { } }   // (refused: the 1 s timer as before)
    }
    void QueryLost()
    {
        IntPtr q = Props();
        try { Lost = ControlTraceW(0, name, q, 0 /*EVENT_TRACE_CONTROL_QUERY*/) == 0 ? Marshal.ReadInt32(q, 88) + Marshal.ReadInt32(q, 100) : -1; }   // EventsLost, RealTimeBuffersLost (-1: the check refused)
        catch { } finally { Marshal.FreeHGlobal(q); }
    }
    // the provider, only Present_Start (42) and PresentMultiplaneOverlay_Start (55): DXGI's other events stay unwritten in
    // the game (about 5 times fewer events, measured). An older Windows that refuses the filter gets them all
    int Enable()
    {
        provOff = false;
        short[] ev = { 42, 55 };
        IntPtr ids = Marshal.AllocHGlobal(4 + 2 * ev.Length), fd = Marshal.AllocHGlobal(16), parms = Marshal.AllocHGlobal(48);
        try
        {
            Marshal.WriteByte(ids, 0, 1); Marshal.WriteByte(ids, 1, 0); Marshal.WriteInt16(ids, 2, (short)ev.Length);   // EVENT_FILTER_EVENT_ID: FilterIn, Count, Events
            for (int i = 0; i < ev.Length; i++) Marshal.WriteInt16(ids, 4 + 2 * i, ev[i]);
            Marshal.WriteInt64(fd, 0, ids.ToInt64()); Marshal.WriteInt32(fd, 8, 4 + 2 * ev.Length); Marshal.WriteInt32(fd, 12, unchecked((int)0x80000200));   // EVENT_FILTER_TYPE_EVENT_ID
            for (int i = 0; i < 48; i += 4) Marshal.WriteInt32(parms, i, 0);
            Marshal.WriteInt32(parms, 0, 2); Marshal.WriteInt32(parms, 4, 0x10); Marshal.WriteIntPtr(parms, 32, fd); Marshal.WriteInt32(parms, 40, 1);   // ENABLE_TRACE_PARAMETERS v2, IGNORE_KEYWORD_0, one filter
            var g = Dxgi;
            if (EnableTraceEx2(session, ref g, 1 /*EVENT_CONTROL_CODE_ENABLE_PROVIDER*/, 5, 0, 0, 0, parms) == 0) return 0;
        }
        finally { Marshal.FreeHGlobal(parms); Marshal.FreeHGlobal(fd); Marshal.FreeHGlobal(ids); }
        var g2 = Dxgi; return EnableTraceEx2(session, ref g2, 1, 5, 0, 0, 0, IntPtr.Zero);
    }
    // the game's fps a second held within 3% (or 2 frames) over the last StableSecs seconds (its median), as a cap holds it
    public const int StableSecs = 30;
    public bool Stable;
    readonly Queue<double> rates = new Queue<double>(); int stablePid;
    public static bool StableRate(IEnumerable<double> rs)
    {
        var x = rs.Where(r => r > 0).OrderBy(r => r).ToList();
        if (x.Count < StableSecs) return false;
        double med = x[x.Count / 2];
        return x[x.Count - 1] - x[0] <= Math.Max(0.03 * med, 2);   // (a cap's count a second goes a frame or two either way)
    }
    // the pace of the game's frames, for the bottleneck: true when something holds it (an fps cap, vsync, Reflex),
    // false when it goes up and down, null when there is nothing to tell by. The 5 s before the newest present cut into
    // 10 slices of 0.5 s, each slice's rate from the time its frames span (no +-1 frame of counting noise, a frame's own
    // jitter averages out: a driver limiter can swing 30% frame to frame and still hold its rate); held: 8 of the 10
    // within 2% of the second highest (one fast slice let go, dips under a cap allowed). Nothing to tell by: the newest
    // present over 1 s old, fewer than 8 slices with 3 frames (a load, an alt-tab, under 5 s in front), a top under 20 fps
    public const int PaceSlices = 10, PaceNeed = 8; public const double PaceBand = 0.02;
    public bool? Steady;                    // this second's (null: no game, not counted, or nothing to tell by)
    public static bool? Pace(List<long> ts, long now, long f)
    {
        if (ts.Count < PaceNeed * 3 || f <= 0) return null;
        if (now - ts[ts.Count - 1] > f) return null;
        var rate = Slices(ts, f, PaceSlices).Where(r => !double.IsNaN(r)).ToList();
        if (rate.Count < PaceNeed) return null;
        rate.Sort();
        double top = rate[rate.Count - 2];
        if (top < 20) return null;
        return rate.Count(r => r >= top * (1 - PaceBand)) >= PaceNeed;
    }
    // the 5 s before the newest present in k slices, each one's rate (fps) from the time its frames span (NaN: under 3)
    static List<double> Slices(List<long> ts, long f, int k)
    {
        long last = ts[ts.Count - 1], from = last - 5 * f;
        var rate = new List<double>(k);
        int i = 0; while (i < ts.Count && ts[i] <= from) i++;
        for (int j = 0; j < k; j++)
        {
            long end = j == k - 1 ? last : from + (j + 1) * (5 * f) / k;
            long a = 0, b = 0; int n = 0;
            for (; i < ts.Count && ts[i] <= end; i++) { if (n == 0) a = ts[i]; b = ts[i]; n++; }
            rate.Add(n >= 3 && b > a ? (n - 1) * (double)f / (b - a) : double.NaN);
        }
        return rate;
    }
    // the pace in numbers, to tune Pace from real games (settings "paceLog", see DeckForm.PaceLog): the 10 slices' rates;
    // the frame times' spread (cv) and lag-1 correlation (ac1: near -0.5 for frames held to a clock with jitter, 0 or more
    // for frames that each take their own time); q, how much more 0.125 s slices spread than 0.5 s ones (about 4 held to a
    // clock, 2 or less not). null: under 30 frames
    public bool LogPace; public string PaceLine;   // (asked for, and this second's)
    public static string PaceText(List<long> ts, long f)
    {
        if (ts.Count < 30) return null;
        var inv = System.Globalization.CultureInfo.InvariantCulture;
        long from = ts[ts.Count - 1] - 5 * f;
        var d = new List<double>(); for (int i = 1; i < ts.Count; i++) if (ts[i - 1] >= from) { double g = (ts[i] - ts[i - 1]) * 1000.0 / f; if (g < 1000) d.Add(g); }
        if (d.Count < 3) return null;
        double m = d.Average(), v = d.Sum(x => (x - m) * (x - m)), c = 0; for (int i = 1; i < d.Count; i++) c += (d[i] - m) * (d[i - 1] - m);
        Func<List<double>, double> rsd = r => { var x = r.Where(y => !double.IsNaN(y)).ToList(); if (x.Count < 3) return double.NaN; double a = x.Average(); return Math.Sqrt(x.Sum(y => (y - a) * (y - a)) / (x.Count - 1)) / a; };
        var h = Slices(ts, f, 10); double q = rsd(Slices(ts, f, 40)) / rsd(h);
        return "fps " + (1000 / m).ToString("0.0", inv) + "  slices " + string.Join(",", h.Select(r => double.IsNaN(r) ? "-" : r.ToString("0.0", inv))) +
            "  cv " + (Math.Sqrt(v / d.Count) / m).ToString("0.0000", inv) + "  ac1 " + (v > 0 ? c / v : double.NaN).ToString("0.000", inv) + "  q " + q.ToString("0.00", inv);
    }
}
