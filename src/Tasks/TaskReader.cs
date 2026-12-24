using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;

// one process, as the last look found it
class Proc
{
    public int Pid, Parent, Session, Handles, Threads, Prio, Seen;
    public long Created, CpuT, Priv, Rd, Wr, Nb, Vram;
    public double Cpu, Disk, Net, Gpu;   // % of the whole processor, bytes a second, bytes a second, % of its busiest engine
    public string Name;                  // the file's name, chrome.exe
    public bool Susp, Fresh;             // every thread suspended; not looked at twice yet (no rates)
    public List<KeyValuePair<int, float>> Eng;   // the graphics card's engines it uses: number, %
    public ProcId Id;                    // what it is (TaskNames), null until asked
    public TaskApp App;                  // the program it is counted under
}

// Every process in one Windows call, no handle opened and no admin: the processor's time, memory, threads and handles,
// and, behind each process's threads, the bytes that really reached a disk and the network. (Those last fields are
// Windows' own and undocumented: where they aren't there, file reads and writes stand in and the network stays 0.) About
// 25 ms for 930 processes, where .NET's own list takes 150
class TaskReader
{
    [DllImport("ntdll.dll")] static extern int NtQuerySystemInformation(int cls, IntPtr info, int len, out int ret);
    [DllImport("kernel32.dll")] static extern int GetActiveProcessorCount(ushort group);
    static readonly int cpus = Math.Max(Environment.ProcessorCount, GetActiveProcessorCount(0xFFFF));   // (all of them: .NET counts no further than 64)
    IntPtr buf = IntPtr.Zero; int size, gen; long lastT, lastF;
    public readonly Dictionary<int, Proc> All = new Dictionary<int, Proc>();
    public int Count, Threads, Handles; public double Cpu, Disk, DiskR, DiskW, Net;   // the whole PC's
    public bool HasNet;                  // the fields behind the threads are there
    public double Secs;                  // between the last two looks (0: the first)
    public void Close() { All.Clear(); if (size > 0) Marshal.FreeHGlobal(buf); buf = IntPtr.Zero; size = 0; lastT = 0; }
    public bool Look()
    {
        int ret;
        if (size == 0) { size = 1 << 20; buf = Marshal.AllocHGlobal(size); }
        int st;
        while ((st = NtQuerySystemInformation(5, buf, size, out ret)) == unchecked((int)0xC0000004)) { Marshal.FreeHGlobal(buf); size = ret + (ret >> 2); buf = Marshal.AllocHGlobal(size); }
        if (st != 0) return false;
        long now = Stopwatch.GetTimestamp(), nowF = DateTime.UtcNow.ToFileTimeUtc(); gen++;
        double secs = lastT == 0 ? 0 : (now - lastT) / (double)Stopwatch.Frequency; lastT = now; Secs = secs;
        double full = secs * 1e7 * cpus, idle = 0, disk = 0, dr = 0, net = 0;
        IntPtr p = buf; int count = 0, threads = 0, handles = 0;
        while (true)
        {
            int next = Marshal.ReadInt32(p), th = Marshal.ReadInt32(p, 4), pid = (int)Marshal.ReadInt64(p, 80); long made = Marshal.ReadInt64(p, 32);
            Proc x;
            if (!All.TryGetValue(pid, out x) || x.Created != made)   // (a pid used again is another process)
            {
                x = new Proc { Pid = pid, Created = made, Parent = (int)Marshal.ReadInt64(p, 88), Session = Marshal.ReadInt32(p, 100), Fresh = true };
                int nl = Marshal.ReadInt16(p, 56); IntPtr np = Marshal.ReadIntPtr(p, 64);
                x.Name = np == IntPtr.Zero ? (pid == 0 ? "Idle" : "System") : Marshal.PtrToStringUni(np, nl / 2);
                All[pid] = x;
            }
            long cpu = Marshal.ReadInt64(p, 40) + Marshal.ReadInt64(p, 48), rd, wr, nb = 0; int ex = 256 + th * 80;
            bool more = (next == 0 ? ret - (int)(p.ToInt64() - buf.ToInt64()) : next) >= ex + 368;
            if (more) { rd = Marshal.ReadInt64(p, ex); wr = Marshal.ReadInt64(p, ex + 8); nb = Marshal.ReadInt64(p, ex + 152); HasNet = true; }
            else { rd = Marshal.ReadInt64(p, 232); wr = Marshal.ReadInt64(p, 240); }
            if (x.Seen > 0 && secs > 0) { x.Cpu = Math.Max(0, (cpu - x.CpuT) / full * 100); x.Disk = Math.Max(0, (rd - x.Rd + wr - x.Wr) / secs); if (pid != 0) dr += Math.Max(0, (rd - x.Rd) / secs); x.Net = Math.Max(0, (nb - x.Nb) / secs); x.Fresh = false; }
            else if (secs > 0 && made >= lastF && pid != 0) { x.Cpu = cpu / full * 100; x.Disk = (rd + wr) / secs; dr += rd / secs; x.Net = nb / secs; }   // (started since the last look: all it used is of now)
            x.CpuT = cpu; x.Rd = rd; x.Wr = wr; x.Nb = nb;
            x.Priv = Marshal.ReadInt64(p, 8); x.Threads = th; x.Handles = Marshal.ReadInt32(p, 96); x.Prio = Marshal.ReadInt32(p, 72); x.Seen = gen;
            // (suspended: every thread waits (5) and for that reason (5), as a Store app put to sleep)
            bool s = th > 0;
            for (int i = 0; i < th && s; i++) s = Marshal.ReadInt32(p, 256 + i * 80 + 68) == 5 && Marshal.ReadInt32(p, 256 + i * 80 + 72) == 5;
            x.Susp = s;
            if (pid == 0) idle = x.Cpu; else { count++; threads += th; handles += x.Handles; disk += x.Disk; net += x.Net; }
            if (next == 0) break;
            p = new IntPtr(p.ToInt64() + next);
        }
        if (All.Count > count + 1) { var gone = new List<int>(); foreach (var k in All) if (k.Value.Seen != gen) gone.Add(k.Key); foreach (int g in gone) All.Remove(g); }
        Count = count; Threads = threads; Handles = handles; Disk = disk; DiskR = dr; DiskW = Math.Max(0, disk - dr); Net = net;
        lastF = nowF; if (secs > 0) Cpu = Math.Max(0, Math.Min(100, 100 - idle));
        return true;
    }
}

// one of Windows' own counter sets, every instance of one counter, asked directly (the usual way, PDH, expands every
// name again each time: 23 ms a look against 1.4)
class PerfSet
{
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern int PerfOpenQueryHandle(string machine, out IntPtr h);
    [DllImport("advapi32.dll")] static extern int PerfAddCounters(IntPtr h, IntPtr ids, int cb);
    [DllImport("advapi32.dll")] static extern int PerfQueryCounterData(IntPtr h, IntPtr block, int cb, out int need);
    [DllImport("advapi32.dll")] static extern int PerfCloseQueryHandle(IntPtr h);
    IntPtr q, buf; int size = 1 << 18; Dictionary<string, long> last = new Dictionary<string, long>(); long lastT; readonly Guid set; readonly int counter;
    public PerfSet(string guid, int c) { set = new Guid(guid); counter = c; }
    public bool Open()
    {
        if (PerfOpenQueryHandle(null, out q) != 0) { q = IntPtr.Zero; return false; }
        IntPtr id = Marshal.AllocHGlobal(48); for (int i = 0; i < 48; i += 4) Marshal.WriteInt32(id, i, 0);
        Marshal.Copy(set.ToByteArray(), 0, id, 16); Marshal.WriteInt32(id, 20, 48); Marshal.WriteInt32(id, 24, counter); Marshal.WriteInt32(id, 28, -1); Marshal.WriteInt16(id, 40, (short)'*');
        int e = PerfAddCounters(q, id, 48), st = Marshal.ReadInt32(id, 16); Marshal.FreeHGlobal(id);
        if (e != 0 || st != 0) { Close(); return false; }
        buf = Marshal.AllocHGlobal(size); return true;
    }
    // f(the instance's name, its value now, before (-1: new), the 100 ns between)
    public bool Read(Action<string, long, long, long> f)
    {
        if (q == IntPtr.Zero) return false;
        int need, e, tries = 0;
        while ((e = PerfQueryCounterData(q, buf, size, out need)) == 8 || e == 234 || e == 122) { if (++tries > 8) return false; Marshal.FreeHGlobal(buf); size = need + (need >> 2) + 4096; buf = Marshal.AllocHGlobal(size); }
        if (e != 0) return false;
        long t = Marshal.ReadInt64(buf, 16); IntPtr p = new IntPtr(buf.ToInt64() + 48); if (Marshal.ReadInt32(p, 4) != 4) return false;
        IntPtr m = new IntPtr(p.ToInt64() + 16); int n = Marshal.ReadInt32(m, 4); IntPtr i = new IntPtr(m.ToInt64() + 8); var now = new Dictionary<string, long>(n);
        for (int k = 0; k < n; k++)
        {
            int sz = Marshal.ReadInt32(i); string nm = Marshal.PtrToStringUni(new IntPtr(i.ToInt64() + 8)); IntPtr d = new IntPtr(i.ToInt64() + sz);
            int ds = Marshal.ReadInt32(d), tot = Marshal.ReadInt32(d, 4); long v = ds == 8 ? Marshal.ReadInt64(d, 8) : Marshal.ReadInt32(d, 8), was; if (!last.TryGetValue(nm, out was)) was = -1;
            now[nm] = v; f(nm, v, was, t - lastT); i = new IntPtr(d.ToInt64() + tot);
        }
        last = now; lastT = t; return true;
    }
    public void Close() { if (q != IntPtr.Zero) PerfCloseQueryHandle(q); q = IntPtr.Zero; if (buf != IntPtr.Zero) Marshal.FreeHGlobal(buf); buf = IntPtr.Zero; last.Clear(); }
}

// the graphics card per process: each engine's share of the time, a program's number its busiest engine, as Windows'
// Task Manager counts it; and the memory each has on the card
class TaskGpu
{
    readonly PerfSet eng = new PerfSet("978c167d-4764-4d9c-9824-14747351dc81", 1), mem = new PerfSet("f802502b-77b4-4713-81b3-3be05759da5d", 2);   // (2 = local usage: what a program has on the card right now. 4, dedicated usage, counts memory long given back: tens of GB for one program; 3 is the PC's own memory it shares)
    bool engOk, memOk; readonly Dictionary<string, int> num = new Dictionary<string, int>();
    public double Total; public bool Bad; public bool Ok { get { return engOk; } } public int Engines { get { return num.Count; } }
    public void Open() { engOk = eng.Open(); memOk = mem.Open(); }
    public void Close() { eng.Close(); mem.Close(); engOk = memOk = false; num.Clear(); }
    static bool PidOf(string n, out int pid, out int at) { pid = 0; at = 0; if (!n.StartsWith("pid_", StringComparison.Ordinal)) return false; at = n.IndexOf('_', 4); return at > 0 && int.TryParse(n.Substring(4, at - 4), out pid); }
    public void Into(Dictionary<int, Proc> all, bool memory)
    {
        if (engOk)
        {
            foreach (var x in all.Values) { x.Gpu = 0; if (x.Eng != null) x.Eng.Clear(); }
            var sum = new Dictionary<int, double>(); double top = 0;
            Bad = !eng.Read((n, v, w, d) =>
            {
                int pid, u; Proc x; if (w < 0 || v <= w || d <= 0 || !PidOf(n, out pid, out u) || !all.TryGetValue(pid, out x)) return;
                int e = n.IndexOf("_engtype_", StringComparison.Ordinal), k; string id = e < 0 ? n.Substring(u) : n.Substring(u, e - u); if (!num.TryGetValue(id, out k)) num[id] = k = num.Count;
                double pc = Math.Min(100, (v - w) * 100.0 / d), s; if (x.Eng == null) x.Eng = new List<KeyValuePair<int, float>>(2); x.Eng.Add(new KeyValuePair<int, float>(k, (float)pc)); if (pc > x.Gpu) x.Gpu = pc;
                sum.TryGetValue(k, out s); sum[k] = s += pc; if (s > top) top = s;
            });
            Total = Math.Min(100, top);
        }
        if (memOk && memory)
        {
            foreach (var x in all.Values) x.Vram = 0;
            mem.Read((n, v, w, d) => { int pid, u; Proc x; if (PidOf(n, out pid, out u) && all.TryGetValue(pid, out x)) x.Vram += v; });
        }
    }
}
