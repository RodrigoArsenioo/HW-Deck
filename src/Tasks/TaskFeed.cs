using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Threading;

// a program: a process with everything it started, so 900 processes read as about 100 rows
class TaskApp
{
    public int Id, Count, Threads, Handles; public string Name, Kind; public Proc Main; public bool Hung, Susp; public string Sig;
    public double Cpu, Disk, Net, Gpu; public long Ram, Vram; public float[] Eng; public float[] Hist; public double[] Sum = new double[5]; public int SumN; public int Seen;
    public readonly List<Proc> Procs = new List<Proc>();
}

// The Tasks tab's readings. Its own thread, a look every 5 s while nobody looks at the tab (what each
// program used is recorded as long as the app runs): each look reads every process, folds them into programs and posts one message
class TaskFeed
{
    public const int Slots = 180, Step = 5;   // each program's last 15 min, a value every 5 s
    readonly Action<string> post; readonly Action<string> log; readonly AutoResetEvent wake = new AutoResetEvent(false); readonly object lk = new object();
    readonly Queue<Action> asks = new Queue<Action>(); Thread th; volatile bool stop;
    // what the page shows (under lk)
    bool on, flat, vram, calm; string tab = "programs"; int speed = 1000; HashSet<int> open = new HashSet<int>(); int sel; int selPid;
    public readonly TaskReader Reader = new TaskReader(); readonly TaskGpu gpu = new TaskGpu(); bool live;
    readonly Dictionary<string, TaskApp> apps = new Dictionary<string, TaskApp>(StringComparer.OrdinalIgnoreCase); readonly Dictionary<int, TaskApp> byId = new Dictionary<int, TaskApp>(); int nextId = 1, look;
    readonly HashSet<int> withWin = new HashSet<int>(), hung = new HashSet<int>(), own = new HashSet<int>(); int winAt = Environment.TickCount - 100000, gpuAt; readonly HashSet<string> sentIcons = new HashSet<string>();
    long slot = -1; readonly double[] total = new double[5]; bool full = true, redo;
    static readonly HashSet<string> starters = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "explorer.exe", "services.exe", "winlogon.exe", "wininit.exe", "svchost.exe", "smss.exe", "csrss.exe", "System", "userinit.exe", "sihost.exe", "RuntimeBroker.exe" };
    public TaskFeed(Action<string> post, Action<string> log) { this.post = post; this.log = log; }

    public void View(bool on, string tab, bool flat, bool vram, int speed, IEnumerable<int> open, int sel, int selPid, bool fresh)
    {
        lock (lk) { if (on && (!this.on || fresh)) full = true; if (on && this.on && (tab != this.tab || flat != this.flat || sel != this.sel || selPid != this.selPid || !this.open.SetEquals(open))) redo = true; this.on = on; this.tab = tab; this.flat = flat; this.vram = vram; this.speed = speed; this.open = new HashSet<int>(open); this.sel = sel; this.selPid = selPid; }
        if (th == null) { th = new Thread(Run) { IsBackground = true, Name = "tasks", Priority = ThreadPriority.BelowNormal }; th.SetApartmentState(ApartmentState.STA); th.Start(); }
        Rank(); wake.Set();
    }
    // (in front of him its looks don't wait behind a busy PC; else they do)
    void Rank() { var t = th; if (t != null) t.Priority = on && !calm ? ThreadPriority.Normal : ThreadPriority.BelowNormal; }
    // nobody is in front of it (another window in use, or a game): fewer looks
    public void Calm(bool c) { bool was; lock (lk) { was = calm; calm = c; } if (was != c) Rank(); if (was && !c) wake.Set(); }
    public void Ask(Action a) { lock (lk) { asks.Enqueue(a); if (th == null) return; } wake.Set(); }
    public void Now() { lock (lk) full = full || on; wake.Set(); }   // (a look at once: something ended)
    public void Stop() { stop = true; wake.Set(); }

    const int Late = 8000;   // (a last look older than this says nothing about now)
    void Run()
    {
        int last = Environment.TickCount - 100000;
        while (!stop)
        {
            bool o, c; int sp; string t; lock (lk) { o = on; c = calm; sp = speed; t = tab; }
            bool on1 = o && (t == "programs" || t == "performance" || t == "users"), need = on1 && sp > 0; int every = need ? (c ? Math.Max(sp, 2000) : sp) : Step * 1000;
            Action a = null; lock (lk) if (asks.Count > 0) a = asks.Dequeue();
            if (a != null) { try { a(); } catch (Exception ex) { log("task manager: " + ex.Message); } continue; }
            int wait = every - (Environment.TickCount - last);
            bool first; lock (lk) first = full && on1;   // (one look even when paused: what it shows and acts on is what runs now)
            // (another program picked or opened: the last look sent again with its processes in it, not a new look a moment after the last)
            bool more; lock (lk) { more = redo && on1 && !first && (!need || Environment.TickCount - last < Late); redo = false; }
            if (more && live && Reader.Secs > 0) { try { bool fl; HashSet<int> op; int se, sp2; lock (lk) { fl = flat; op = open; se = sel; sp2 = selPid; } Send(false, fl, op, se, sp2, t); } catch (Exception ex) { log("task manager send failed: " + ex.Message); } }
            if (wait > 0 && !first) { wake.WaitOne(wait); continue; }
            last = Environment.TickCount;
            try { Look(need || first); } catch (Exception ex) { log("task manager look failed: " + ex); wake.WaitOne(2000); }
        }
        gpu.Close(); Reader.Close();
    }

    // ---- which program a process belongs to: up through what started it, to the last one Windows itself did not start.
    // A program with a window of its own and another name stands alone (a game a launcher started) ----
    static readonly int me = System.Diagnostics.Process.GetCurrentProcess().Id;
    TaskApp AppOf(Proc p, int depth)
    {
        if (p.App != null) return p.App;
        if (p.Id == null) p.Id = TaskNames.Of(p.Pid, p.Name);
        Proc q; bool up = Reader.All.TryGetValue(p.Parent, out q) && q != p && q.Pid != 0 && q.Created <= p.Created && !starters.Contains(q.Name) && depth < 64;
        if (up && q.Pid == me && !p.Name.Equals("msedgewebview2.exe", StringComparison.OrdinalIgnoreCase) && p.Name != q.Name) up = false;   // (what Run and Restart started is no part of HW Deck)
        if (up)
        {
            var a = AppOf(q, depth + 1);
            if (!(own.Contains(p.Pid) || (p.Id.Path != null && p.Id.Path.IndexOf("\\steamapps\\common\\", StringComparison.OrdinalIgnoreCase) > 0 && (q.Id.Path == null || q.Id.Path.IndexOf("\\steamapps\\common\\", StringComparison.OrdinalIgnoreCase) < 0)))) return p.App = a;
        }
        string name = p.Id.Name;
        if (p.Id.Shell && !own.Contains(p.Pid)) { var k = Inside(p); if (k != null) name = k; }   // (a console that only runs something: called by what it runs)
        return p.App = App(name);
    }
    string Inside(Proc p)
    {
        Proc best = null;
        foreach (var x in Reader.All.Values)
        {
            var q = x; int d = 0; while (d++ < 32 && q != p && Reader.All.TryGetValue(q.Parent, out q) && q.Pid != 0) { } if (q != p || x == p) continue;
            if (x.Id == null) x.Id = TaskNames.Of(x.Pid, x.Name); if (!x.Id.Shell && !x.Name.Equals("msedgewebview2.exe", StringComparison.OrdinalIgnoreCase) && (best == null || x.Priv > best.Priv)) best = x;
        }
        return best == null ? null : best.Id.Name;
    }
    TaskApp App(string name) { TaskApp a; if (!apps.TryGetValue(name, out a)) { a = new TaskApp { Id = nextId++, Name = name }; apps[name] = a; byId[a.Id] = a; } return a; }

    void Look(bool send)
    {
        bool fl, vr, fr, seen; HashSet<int> op; int se, sp; string t; lock (lk) { seen = send || on; fl = flat; vr = vram; op = open; se = sel; sp = selPid; t = tab; fr = full && send; if (send) full = false; }
        if (!live || (!gpu.Ok || gpu.Bad) && Environment.TickCount - gpuAt > 60000) { if (live) gpu.Close(); gpu.Open(); live = true; gpuAt = Environment.TickCount; }   // (the graphics driver renewed, or not up yet: again every minute)
        if (!Reader.Look()) return;
        bool first = Reader.Secs == 0; if (first) { gpu.Into(Reader.All, true); }
        gpu.Into(Reader.All, seen && (vr || se != 0)); look = (int)Source.Unix();
        // the windows, every 2 s: a process whose window just came, under another program and with a name of its own, is a
        // program of its own from now on, with everything it started
        if (Environment.TickCount - winAt >= 2000)
        {
            winAt = Environment.TickCount; TaskWindows.Read(withWin, hung);
            foreach (int pid in withWin)
            {
                Proc p, q; if (own.Contains(pid) || !Reader.All.TryGetValue(pid, out p)) continue; if (p.Id == null) p.Id = TaskNames.Of(p.Pid, p.Name);
                if (!Reader.All.TryGetValue(p.Parent, out q) || q.Created > p.Created) continue; if (q.Id == null) q.Id = TaskNames.Of(q.Pid, q.Name);
                if (string.Equals(q.Id.Name, p.Id.Name, StringComparison.OrdinalIgnoreCase)) continue;
                own.Add(pid); foreach (var x in Reader.All.Values) if (Under(x, p)) x.App = null;
            }
            own.RemoveWhere(x => !Reader.All.ContainsKey(x));
        }
        foreach (var a in apps.Values) { a.Procs.Clear(); a.Cpu = a.Disk = a.Net = a.Gpu = 0; a.Ram = a.Vram = 0; a.Threads = a.Handles = a.Count = 0; a.Hung = false; a.Susp = true; if (a.Eng != null) Array.Clear(a.Eng, 0, a.Eng.Length); }
        int ne = Math.Max(1, gpu.Engines);
        foreach (var p in Reader.All.Values)
        {
            if (p.Pid == 0) continue;
            var a = AppOf(p, 0); a.Procs.Add(p); a.Count++; a.Seen = look;
            a.Cpu += p.Cpu; a.Disk += p.Disk; a.Net += p.Net; a.Ram += p.Priv; a.Vram += p.Vram; a.Threads += p.Threads; a.Handles += p.Handles; if (!p.Susp) a.Susp = false; if (hung.Contains(p.Pid)) a.Hung = true;
            if (p.Eng != null && p.Eng.Count > 0) { if (a.Eng == null || a.Eng.Length < ne) { var n = new float[ne + 4]; if (a.Eng != null) a.Eng.CopyTo(n, 0); a.Eng = n; } foreach (var e in p.Eng) { a.Eng[e.Key] += e.Value; if (a.Eng[e.Key] > a.Gpu) a.Gpu = Math.Min(100, a.Eng[e.Key]); } }
        }
        foreach (var a in apps.Values) if (a.Count > 0) What(a);
        if (!first && Reader.Secs * 1000 <= Late) Record(op, se);
        if ((first || Reader.Secs * 1000 > Late) && send) { lock (lk) full = true; Thread.Sleep(250); return; }   // (the first look has no rates: the next one, a moment later, is the first shown)
        if (send) Send(fr, fl, op, se, sp, t);
        if (Environment.TickCount - swept > 60000) { swept = Environment.TickCount; foreach (var a in apps.Values.Where(x => x.Count == 0 && look - x.Seen > 900).ToList()) { apps.Remove(a.Name); byId.Remove(a.Id); } }
    }
    int swept = Environment.TickCount;
    bool Under(Proc x, Proc p) { for (int d = 0; d < 64; d++) { if (x == p) return true; Proc q; if (!Reader.All.TryGetValue(x.Parent, out q) || q.Created > x.Created || q == x) return false; x = q; } return false; }
    // its kind (a window: app; all of it Windows' own: win; else background) and the process that stands for it: the one with
    // the window, or rather the one of the same name that started it (Steam itself, not the helper that shows its window)
    void What(TaskApp a)
    {
        Proc m = null; bool win = false, sys = true; int rank = -1;
        foreach (var p in a.Procs)
        {
            bool w = withWin.Contains(p.Pid), nm = string.Equals(p.Id.Name, a.Name, StringComparison.OrdinalIgnoreCase); if (w && nm) win = true; if (!p.Id.Windows) sys = false;
            int r = (w ? 4 : 0) + (nm ? 2 : 0) + (p.Id.Path != null ? 1 : 0); if (r > rank || (r == rank && p.Created < m.Created)) { rank = r; m = p; }
        }
        Proc q; for (int d = 0; d < 64 && m != null && Reader.All.TryGetValue(m.Parent, out q) && q != m && q.Created <= m.Created && q.App == a && q.Id != null && string.Equals(q.Id.Name, a.Name, StringComparison.OrdinalIgnoreCase); d++) m = q;
        a.Main = m; a.Kind = win ? "app" : sys && a.Kind != "bg" ? "win" : "bg";   // (once in the background it stays there: one foreign helper coming and going must not move it between the groups)
    }
    void Record(HashSet<int> op, int se)
    {
        long s = Source.Unix() / Step;
        if (s != slot)
        {
            int gap = slot < 0 ? Slots : (int)Math.Min(Slots, Math.Max(1, s - slot)), at = (int)(slot % Slots);
            foreach (var a in apps.Values)
            {
                if (a.Hist == null) { a.Hist = new float[Slots * 5]; for (int i = 0; i < a.Hist.Length; i++) a.Hist[i] = float.NaN; }
                if (slot >= 0) Close(a.Hist, a.Sum, a.SumN, at, gap);
                // (one step without a look between two: this look's numbers are of all the time since the last one, so of that step too)
                if (slot >= 0 && gap == 2 && a.Count > 0) { int i = (at + 1) % Slots * 5; a.Hist[i] = (float)a.Cpu; a.Hist[i + 1] = a.Ram; a.Hist[i + 2] = (float)a.Gpu; a.Hist[i + 3] = (float)a.Disk; a.Hist[i + 4] = (float)a.Net; }
                a.SumN = 0; Array.Clear(a.Sum, 0, 5);
            }
            slot = s;
        }
        foreach (var a in apps.Values) if (a.Count > 0) { a.Sum[0] += a.Cpu; a.Sum[1] += a.Ram; a.Sum[2] += a.Gpu; a.Sum[3] += a.Disk; a.Sum[4] += a.Net; a.SumN++; }
    }
    static void Close(float[] h, double[] sum, int n, int at, int gap)
    {
        for (int k = 0; k < 5; k++) h[at * 5 + k] = n > 0 ? (float)(sum[k] / n) : float.NaN;
        for (int g = 1; g < gap; g++) { int i = (at + g) % Slots; for (int k = 0; k < 5; k++) h[i * 5 + k] = float.NaN; }   // (the time it wasn't looking)
    }

    // ---- to the page ----
    static readonly CultureInfo inv = CultureInfo.InvariantCulture;
    public static StringBuilder Str(StringBuilder b, string s)
    {
        if (s == null) return b.Append("null"); b.Append('"');
        foreach (char c in s) { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32 || c == 0x2028 || c == 0x2029) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); }
        return b.Append('"');
    }
    static StringBuilder N(StringBuilder b, double v, int dec = 0) { if (double.IsNaN(v) || double.IsInfinity(v)) return b.Append("null"); if (dec == 0) return b.Append((long)Math.Round(v)); long t = (long)Math.Round(v * 100); if (t < 0) { b.Append('-'); t = -t; } b.Append(t / 100); if (t % 100 != 0) b.Append('.').Append((char)('0' + t / 10 % 10)).Append((char)('0' + t % 10)); return b; }
    // a row: id, cpu %, memory KB, gpu %, disk B/s, network B/s, threads, handles, graphics memory KB, then the row's own
    static StringBuilder Row(StringBuilder b, int id, double cpu, long ram, double gpu, double disk, double net, int th, int hd, long vram)
    {
        b.Append('[').Append(id).Append(','); N(b, cpu, 2).Append(',').Append(ram >> 10).Append(','); N(b, gpu, 2).Append(','); N(b, disk).Append(','); N(b, net);
        return b.Append(',').Append(th).Append(',').Append(hd).Append(',').Append(vram >> 10);
    }
    public static long Unix(long ft) { return ft <= 0 ? 0 : (ft - 116444736000000000L) / 10000000L; }
    void Send(bool fresh, bool fl, HashSet<int> op, int se, int sp, string t)
    {
        if (fresh) { sentIcons.Clear(); foreach (var a in apps.Values) a.Sig = null; }
        var b = new StringBuilder(16384); long ramNow, ramAll; TaskActs.Memory(out ramNow, out ramAll);
        b.Append("{\"t\":\"tk\",\"ts\":").Append(Source.Unix()).Append(",\"fresh\":").Append(fresh ? "true" : "false");
        b.Append(",\"tot\":["); N(b, Reader.Cpu, 2).Append(',').Append(ramNow >> 10).Append(','); N(b, gpu.Total, 2).Append(','); N(b, Reader.Disk).Append(','); N(b, Reader.Net).Append(',').Append(Reader.Threads).Append(',').Append(Reader.Handles).Append(',').Append(Reader.Count).Append(',').Append(ramAll >> 10).Append(',').Append(TaskActs.UpSecs()).Append(']');
        b.Append(",\"has\":[").Append(gpu.Ok ? 1 : 0).Append(',').Append(Reader.HasNet ? 1 : 0).Append(']');
        // what is new or changed about the programs: their names, kinds, icons
        var need = new List<string>(); b.Append(",\"apps\":["); bool c = false;
        foreach (var a in apps.Values)
        {
            if (a.Count == 0) continue; var m = a.Main; string sig = a.Kind + "|" + m.Pid + "|" + m.Id.Icon; if (a.Sig == sig) continue; a.Sig = sig;
            if (c) b.Append(','); c = true; b.Append('[').Append(a.Id).Append(','); Str(b, a.Name).Append(','); Str(b, a.Kind).Append(','); Str(b, m.Id.Icon).Append(','); Str(b, m.Id.Maker).Append(','); Str(b, m.Id.Path).Append(',').Append(m.Pid).Append(',').Append(Unix(m.Created)).Append(','); Str(b, m.Name).Append(']');
            if (m.Id.Icon != null && sentIcons.Add(m.Id.Icon)) need.Add(m.Id.Icon);
        }
        b.Append("],\"rows\":["); c = false;
        foreach (var a in apps.Values) { if (a.Count == 0) continue; if (c) b.Append(','); c = true; Row(b, a.Id, a.Cpu, a.Ram, a.Gpu, a.Disk, a.Net, a.Threads, a.Handles, a.Vram).Append(',').Append(a.Count).Append(',').Append(a.Main.Prio).Append(',').Append((a.Hung ? 1 : 0) + (a.Susp ? 2 : 0)).Append(',').Append(a.Procs.Sum(x => x.CpuT) / 10000000).Append(']'); }
        // the processes of the programs that are open (or of all of them, not grouped): program, name, icon, started
        b.Append("],\"kids\":["); c = false; int budget = 60; var svc = t == "programs" && (fl || op.Count > 0 || se != 0) ? TaskServices.Hosted() : null;
        if (t == "programs") foreach (var a in apps.Values)
        {
            if (a.Count == 0 || !(fl || op.Contains(a.Id) || a.Id == se)) continue;
            foreach (var p in a.Procs)
            {
                if (TaskNames.IconFor(p.Id)) budget--; if (p.Id.Icon != null && sentIcons.Add(p.Id.Icon)) need.Add(p.Id.Icon); string nm = p.Id.Name, s; if (svc != null && svc.TryGetValue(p.Pid, out s)) nm = s;
                if (c) b.Append(','); c = true; Row(b, p.Pid, p.Cpu, p.Priv, p.Gpu, p.Disk, p.Net, p.Threads, p.Handles, p.Vram).Append(",1,").Append(p.Prio).Append(',').Append((hung.Contains(p.Pid) ? 1 : 0) + (p.Susp ? 2 : 0)).Append(',').Append(p.CpuT / 10000000).Append(',').Append(a.Id).Append(','); Str(b, nm).Append(','); Str(b, p.Id.Icon).Append(',').Append(Unix(p.Created)).Append(','); Str(b, p.Name).Append(',').Append(p.Parent).Append(']');
            }
        }
        b.Append(']');
        if (t == "performance") { b.Append(",\"pc\":{\"read\":"); N(b, Reader.DiskR); b.Append(",\"write\":"); N(b, Reader.DiskW); b.Append(",\"past\":"); TaskDisks.Json(b, Source.Unix()); TaskActs.Pc(b); b.Append('}'); }
        if (t == "users") { b.Append(",\"users\":"); TaskUsers.Json(b, Reader.All.Values); }
        if (need.Count > 0) { b.Append(",\"icons\":{"); c = false; foreach (var k in need) { if (c) b.Append(','); c = true; Str(b, k).Append(':'); Str(b, TaskNames.Icons[k]); } b.Append('}'); }
        b.Append('}'); post(b.ToString());
        // (icons not looked at yet: some now, sent at once, the rest with the next look)
        bool got = false; foreach (var a in apps.Values.Where(x => x.Count > 0).OrderBy(x => x.Kind == "app" ? 0 : x.Kind == "bg" ? 1 : 2).ThenByDescending(x => x.Cpu)) { if (budget <= 0) break; if (TaskNames.IconFor(a.Main.Id)) { budget--; got = true; } }
        if (got) Icons();
    }
    // the icons just read, at once instead of with the next look
    void Icons()
    {
        var b = new StringBuilder("{\"t\":\"tkIcons\",\"of\":["); var need = new List<string>(); bool c = false;
        foreach (var a in apps.Values) { if (a.Count == 0 || a.Sig == null) continue; string sig = a.Kind + "|" + a.Main.Pid + "|" + a.Main.Id.Icon; if (sig == a.Sig || a.Main.Id.Icon == null) continue; a.Sig = sig; if (c) b.Append(','); c = true; b.Append('[').Append(a.Id).Append(','); Str(b, a.Main.Id.Icon).Append(']'); if (sentIcons.Add(a.Main.Id.Icon)) need.Add(a.Main.Id.Icon); }
        if (!c) return;
        b.Append("],\"icons\":{"); c = false; foreach (var k in need) { if (c) b.Append(','); c = true; Str(b, k).Append(':'); Str(b, TaskNames.Icons[k]); } post(b.Append("}}").ToString());
    }

    // ---- what the page asks for, answered on this thread ----
    // the last 15 min of some programs: [id, five lists]
    public void History(IEnumerable<int> ids)
    {
        var want = ids.ToList(); Ask(() =>
        {
            var b = new StringBuilder("{\"t\":\"tkHist\",\"step\":" + Step + ",\"ts\":").Append(slot * Step).Append(",\"of\":["); bool c = false;
            foreach (int id in want) { TaskApp a; if (!byId.TryGetValue(id, out a) || a.Hist == null) continue; if (c) b.Append(','); c = true; b.Append('[').Append(id); for (int k = 0; k < 5; k++) { b.Append(",["); for (int i = 0; i < Slots; i++) { if (i > 0) b.Append(','); float v = a.Hist[((slot + i) % Slots) * 5 + k]; if (float.IsNaN(v)) b.Append("null"); else N(b, k == 1 ? v / 1024 : v, k == 0 || k == 2 ? 2 : 0); } b.Append(']'); } b.Append(']'); }
            post(b.Append("]}").ToString());
        });
    }
    // a program's processes, the ones it started first last (End takes the parents first, so nothing is started again)
    public List<Proc> ProcsOf(int id) { TaskApp a; return byId.TryGetValue(id, out a) ? a.Procs.OrderBy(p => p.Created).ToList() : new List<Proc>(); }
    public TaskApp Program(int id) { TaskApp a; return byId.TryGetValue(id, out a) ? a : null; }
    public Proc Process(int pid) { Proc p; return Reader.All.TryGetValue(pid, out p) ? p : null; }
}
