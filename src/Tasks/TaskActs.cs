using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

// what the Tasks tab does to a process. Plain Windows calls on that one process; what only an administrator may do goes
// through one Windows prompt to this exe's own --admin-tasks (see Elevated)
static class TaskActs
{
    [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(int access, bool inherit, int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool TerminateProcess(IntPtr h, uint code);
    [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr h, out long made, out long gone, out long kernel, out long user);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetPriorityClass(IntPtr h, int c);
    [DllImport("kernel32.dll")] static extern int GetPriorityClass(IntPtr h);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetProcessAffinityMask(IntPtr h, UIntPtr mask);
    [DllImport("kernel32.dll")] static extern bool GetProcessAffinityMask(IntPtr h, out UIntPtr mask, out UIntPtr all);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetProcessInformation(IntPtr h, int cls, int[] v, int cb);
    [DllImport("kernel32.dll")] static extern bool GetProcessInformation(IntPtr h, int cls, int[] v, int cb);
    [DllImport("kernel32.dll")] static extern bool IsProcessCritical(IntPtr h, out bool critical);
    [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr h, int cls, IntPtr info, int len, out int ret);
    [DllImport("advapi32.dll")] static extern bool OpenProcessToken(IntPtr h, int access, out IntPtr token);
    [DllImport("advapi32.dll")] static extern bool GetTokenInformation(IntPtr token, int cls, out int info, int len, out int ret);
    [DllImport("advapi32.dll")] static extern bool GetTokenInformation(IntPtr token, int cls, IntPtr info, int len, out int ret);
    [DllImport("kernel32.dll")] static extern bool GlobalMemoryStatusEx(IntPtr s);
    [DllImport("kernel32.dll")] static extern ulong GetTickCount64();
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern bool ShellExecuteExW(ref SHX i);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct SHX { public int cb, mask; public IntPtr hwnd; public string verb, file, args, dir; public int show; public IntPtr inst, idl; public string cls; public IntPtr key; public int hot; public IntPtr icon, proc; }
    const int TERMINATE = 1, READ = 0x10, SETINFO = 0x200, QUERY = 0x400, QUERYLIM = 0x1000;

    public static void Memory(out long now, out long all)
    {
        IntPtr p = Marshal.AllocHGlobal(64); try { Marshal.WriteInt32(p, 64); bool ok = GlobalMemoryStatusEx(p); all = ok ? Marshal.ReadInt64(p, 8) : 0; now = ok ? all - Marshal.ReadInt64(p, 16) : 0; } finally { Marshal.FreeHGlobal(p); }
    }
    // the PC's own numbers for Performance: cores, what is committed and cached (KB), each fixed drive's free space (GB, looked
    // at once a minute and not on the reader's thread: a disk that sleeps answers late)
    [DllImport("psapi.dll")] static extern bool GetPerformanceInfo(IntPtr p, int cb);
    [DllImport("kernel32.dll")] static extern bool GetLogicalProcessorInformation(IntPtr p, ref int cb);
    [DllImport("kernel32.dll")] static extern bool GetPhysicallyInstalledSystemMemory(out long kb);
    static int cores = -1, drivesAt, drivesBusy; static volatile string drives; static readonly System.Threading.ManualResetEvent drivesIn = new System.Threading.ManualResetEvent(false);
    public static void Pc(StringBuilder b)
    {
        if (cores < 0)
        {
            cores = 0; int cb = 0; GetLogicalProcessorInformation(IntPtr.Zero, ref cb); if (cb > 0) { IntPtr q = Marshal.AllocHGlobal(cb); try { if (GetLogicalProcessorInformation(q, ref cb)) for (int i = 0; i + 32 <= cb; i += 32) if (Marshal.ReadInt32(q, i + 8) == 0) cores++; } finally { Marshal.FreeHGlobal(q); } }
        }
        long fit; if (GetPhysicallyInstalledSystemMemory(out fit)) b.Append(",\"ram\":").Append(fit); b.Append(",\"cores\":").Append(cores); IntPtr p = Marshal.AllocHGlobal(104);
        try { Marshal.WriteInt32(p, 104); if (GetPerformanceInfo(p, 104)) { long pg = Marshal.ReadInt64(p, 80) / 1024; b.Append(",\"commit\":").Append(Marshal.ReadInt64(p, 8) * pg).Append(",\"commitMax\":").Append(Marshal.ReadInt64(p, 16) * pg).Append(",\"cache\":").Append(Marshal.ReadInt64(p, 48) * pg); } } finally { Marshal.FreeHGlobal(p); }
        if ((drives == null || Environment.TickCount - drivesAt > 60000) && System.Threading.Interlocked.Exchange(ref drivesBusy, 1) == 0)
        {
            drivesAt = Environment.TickCount; System.Threading.ThreadPool.QueueUserWorkItem(delegate
            {
                try { var d = new StringBuilder(); foreach (var v in DriveInfo.GetDrives()) try { if (v.DriveType == DriveType.Fixed && v.IsReady) d.Append(d.Length > 0 ? "," : "").Append("[\"").Append(v.Name[0]).Append("\",").Append(v.AvailableFreeSpace >> 30).Append(',').Append(v.TotalSize >> 30).Append(']'); } catch { } drives = d.ToString(); } catch { }
                drivesIn.Set(); drivesBusy = 0;
            });
        }
        if (drives == null) drivesIn.WaitOne(300);
        b.Append(",\"drives\":[").Append(drives).Append(']');
    }
    public static long UpSecs() { return (long)(GetTickCount64() / 1000); }

    // tests: a made-up copy (--fake) touches nothing but the one program HWDECK_TASKTEST names
    public static bool Only; public static string OnlyName = Environment.GetEnvironmentVariable("HWDECK_TASKTEST");
    static bool May(string exe) { return !Only || (!string.IsNullOrEmpty(OnlyName) && string.Equals(exe, OnlyName, StringComparison.OrdinalIgnoreCase)); }

    // Windows stops with these: never ended, not even asked
    static readonly HashSet<string> core = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Idle", "System", "Registry", "Memory Compression", "Secure System", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe", "services.exe", "lsass.exe", "LsaIso.exe" };
    public static bool Core(string exe) { return core.Contains(exe); }
    // the services' hosts all at once are Windows too; one of them can be ended
    public static bool Core(List<Proc> l, bool whole) { return l.Any(p => Core(p.Name) || (whole && Host(p.Name))); }
    public static bool Host(string exe) { return string.Equals(exe, "svchost.exe", StringComparison.OrdinalIgnoreCase); }

    // a handle on that very process (a pid Windows gave to another one since is not it), or 0
    static IntPtr Open(int pid, long made, int access, out int err)
    {
        IntPtr h = OpenProcess(access | QUERYLIM, false, pid); err = h == IntPtr.Zero ? Marshal.GetLastWin32Error() : 0; if (h == IntPtr.Zero) return h;
        long m, a, b, c; if (made > 0 && (!GetProcessTimes(h, out m, out a, out b, out c) || m != made)) { CloseHandle(h); err = 87; return IntPtr.Zero; }
        return h;
    }
    // 0 done, 1 already gone, 2 needs an administrator, 3 Windows needs it, 4 refused
    public static int End(int pid, long made, string exe)
    {
        if (Core(exe) || !May(exe)) return 3; int err; IntPtr h = Open(pid, made, TERMINATE, out err); if (h == IntPtr.Zero) return err == 87 ? 1 : err == 5 ? 2 : 4;
        try { bool cr; if (IsProcessCritical(h, out cr) && cr) return 3; if (TerminateProcess(h, 1)) return 0; err = Marshal.GetLastWin32Error(); return err == 5 ? 1 : 4; } finally { CloseHandle(h); }   // (5 with a handle to end it: it is ending already)
    }
    public static bool CanEnd(int pid, long made) { int err; IntPtr h = Open(pid, made, TERMINATE, out err); if (h == IntPtr.Zero) return err == 87; CloseHandle(h); return true; }
    static int Set(Proc p, Func<IntPtr, bool> f)
    {
        if (!May(p.Name)) return 3; int err; IntPtr h = Open(p.Pid, p.Created, SETINFO, out err); if (h == IntPtr.Zero) return err == 87 ? 1 : err == 5 ? 2 : 4;
        try { if (f(h)) return 0; return Marshal.GetLastWin32Error() == 5 ? 2 : 4; } finally { CloseHandle(h); }
    }
    public static readonly int[] Classes = { 0x40, 0x4000, 0x20, 0x8000, 0x80, 0x100 };   // low, below normal, normal, above normal, high, realtime
    public static int Priority(Proc p, int i) { return i < 0 || i >= Classes.Length ? 4 : Set(p, h => SetPriorityClass(h, Classes[i])); }
    public static int Affinity(Proc p, ulong mask) { return mask == 0 ? 4 : Set(p, h => SetProcessAffinityMask(h, new UIntPtr(mask))); }
    // efficiency mode as Windows' own: the slow, cool way of running (EcoQoS) and low priority; off: the priority it had
    // before (back: an index into Classes; normal when it isn't known)
    public static int Eco(Proc p, bool on, int back) { return Set(p, h => SetProcessInformation(h, 4, new[] { 1, on ? 1 : 0, on ? 1 : 0 }, 12) && SetPriorityClass(h, on ? 0x40 : Classes[back >= 0 && back < 5 ? back : 2])); }
    static readonly Dictionary<string, int> before = new Dictionary<string, int>();
    public static void EcoWas(Proc p) { int err; IntPtr h = Open(p.Pid, p.Created, 0, out err); if (h == IntPtr.Zero) return; try { int i = Array.IndexOf(Classes, GetPriorityClass(h)); var q = new[] { 1, 0, 0 }; bool on = GetProcessInformation(h, 4, q, 12) && (q[1] & q[2] & 1) == 1; if (i >= 0 && !(on && i == 0)) { if (before.Count > 2000) before.Clear(); before[p.Pid + ":" + p.Created] = i; } } finally { CloseHandle(h); } }
    public static int EcoBack(Proc p) { int i; return before.TryGetValue(p.Pid + ":" + p.Created, out i) ? i : 2; }

    static bool Elevated_(IntPtr h, out string user)
    {
        user = null; IntPtr t; if (!OpenProcessToken(h, 8, out t)) return false;
        try
        {
            int v, r; bool el = GetTokenInformation(t, 20, out v, 4, out r) && v != 0;
            GetTokenInformation(t, 1, IntPtr.Zero, 0, out r); IntPtr b = Marshal.AllocHGlobal(Math.Max(16, r));
            try { if (GetTokenInformation(t, 1, b, r, out r)) user = User(Marshal.ReadIntPtr(b)); } finally { Marshal.FreeHGlobal(b); }
            return el;
        }
        finally { CloseHandle(t); }
    }
    static readonly Dictionary<string, string> users = new Dictionary<string, string>();
    static string User(IntPtr sid)
    {
        var s = new System.Security.Principal.SecurityIdentifier(sid); string k = s.Value, n; lock (users) if (users.TryGetValue(k, out n)) return n;
        try { n = s.Translate(typeof(System.Security.Principal.NTAccount)).Value; n = n.Substring(n.IndexOf('\\') + 1); } catch { n = k; } lock (users) users[k] = n; return n;
    }
    static string CommandLine(IntPtr h)
    {
        int need; NtQueryInformationProcess(h, 60, IntPtr.Zero, 0, out need); if (need <= 16) return null; IntPtr b = Marshal.AllocHGlobal(need);
        try { return NtQueryInformationProcess(h, 60, b, need, out need) == 0 ? Marshal.PtrToStringUni(Marshal.ReadIntPtr(b, 8), (Marshal.ReadInt16(b) & 0xFFFF) / 2) : null; } finally { Marshal.FreeHGlobal(b); }
    }
    [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h, IntPtr at, IntPtr to, IntPtr len, out IntPtr got);
    static byte[] Bytes(IntPtr h, long at, int n) { IntPtr b = Marshal.AllocHGlobal(n), got; try { if (at == 0 || !ReadProcessMemory(h, new IntPtr(at), b, new IntPtr(n), out got) || got.ToInt64() != n) return null; var r = new byte[n]; Marshal.Copy(b, r, 0, n); return r; } finally { Marshal.FreeHGlobal(b); } }
    // the folder it runs in, which words like server.jar or .\conf mean (null: Windows doesn't let us look)
    static string RunsIn(Proc p)
    {
        int err, n; IntPtr h = Open(p.Pid, p.Created, READ | QUERY, out err); if (h == IntPtr.Zero) return null; IntPtr b = Marshal.AllocHGlobal(48);
        try
        {
            // (a 32-bit program keeps its own at the 32-bit places: the 64-bit ones say Windows' folder)
            long at; bool old = NtQueryInformationProcess(h, 26, b, 8, out n) == 0 && Marshal.ReadInt64(b) != 0; if (old) at = Marshal.ReadInt64(b); else { if (NtQueryInformationProcess(h, 0, b, 48, out n) != 0) return null; at = Marshal.ReadInt64(b, 8); }
            byte[] q = Bytes(h, at + (old ? 0x10 : 0x20), old ? 4 : 8); if (q == null) return null; q = Bytes(h, (old ? BitConverter.ToUInt32(q, 0) : BitConverter.ToInt64(q, 0)) + (old ? 0x24 : 0x38), old ? 8 : 16); if (q == null) return null;
            n = BitConverter.ToUInt16(q, 0); q = n == 0 ? null : Bytes(h, old ? BitConverter.ToUInt32(q, 4) : BitConverter.ToInt64(q, 8), n); if (q == null) return null; string d = Encoding.Unicode.GetString(q); return Directory.Exists(d) ? d : null;
        }
        catch { return null; } finally { Marshal.FreeHGlobal(b); CloseHandle(h); }
    }
    public static string CommandLine(Proc p) { int err; IntPtr h = Open(p.Pid, p.Created, 0, out err); if (h == IntPtr.Zero) return null; try { return CommandLine(h); } finally { CloseHandle(h); } }
    // what the side panel and the menu say about one process
    public static void Info(StringBuilder b, Proc p, bool whole, int again)
    {
        int err; IntPtr h = Open(p.Pid, p.Created, 0, out err); int prio = -1; bool eco = false, el = false; UIntPtr m = UIntPtr.Zero, all = UIntPtr.Zero; string user = null, cmd = null;
        if (h != IntPtr.Zero) try
        {
            prio = Array.IndexOf(Classes, GetPriorityClass(h)); GetProcessAffinityMask(h, out m, out all); var q = new[] { 1, 0, 0 }; eco = GetProcessInformation(h, 4, q, 12) && (q[1] & q[2] & 1) == 1 && prio == 0; el = Elevated_(h, out user); cmd = CommandLine(h);
        }
        finally { CloseHandle(h); }
        bool can = CanEnd(p.Pid, p.Created); int err2; IntPtr hs = Open(p.Pid, p.Created, SETINFO, out err2); if (hs != IntPtr.Zero) CloseHandle(hs);
        b.Append("\"prio\":").Append(prio).Append(",\"eco\":").Append(eco ? "true" : "false").Append(",\"adm\":").Append(!can || el ? "true" : "false").Append(",\"set\":").Append(hs != IntPtr.Zero ? "true" : "false").Append(",\"core\":").Append(Core(p.Name) || (whole && Host(p.Name)) ? "true" : "false").Append(",\"again\":").Append(again)
         .Append(",\"cpus\":\"").Append(m.ToUInt64()).Append("\",\"cpuAll\":\"").Append(all.ToUInt64()).Append("\",\"user\":"); TaskFeed.Str(b, user).Append(",\"cmd\":"); TaskFeed.Str(b, cmd).Append(",\"ver\":"); TaskFeed.Str(b, p.Id == null ? null : p.Id.Version);
    }

    // the ones nothing else of these started: more than one, and they are separate copies
    static List<Proc> Tops(List<Proc> l) { var by = new Dictionary<int, Proc>(); foreach (var p in l) by[p.Pid] = p; Proc q; return l.Where(p => !by.TryGetValue(p.Parent, out q) || q == p || q.Created > p.Created).ToList(); }
    // what an End would take that its name doesn't say: how many separate copies, and which programs with a name of their
    // own. No program of their own: consoles, Windows' and WebView2's helpers and what lies in its own folder
    static readonly HashSet<string> helpers = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "msedgewebview2.exe", "splwow64.exe", "dllhost.exe", "rundll32.exe", "WerFault.exe", "crashpad_handler.exe" };
    public static void With(List<Proc> l, Proc main, string name, out int copies, out List<string> also)
    {
        copies = Math.Max(1, Tops(l).Count(p => main == null || p.Session == main.Session));   // (its service is no copy of it; that one asks for an administrator)
        var home = main == null || main.Id == null || main.Id.Path == null || main.Id.Windows || main.Id.Shell || !Same(main.Id.Name, name) ? null : Home(main.Id.Path, name);
        also = l.Where(p => p.Id != null && !p.Id.Shell && !Same(p.Id.Name, name) && !helpers.Contains(p.Name) && !(home != null && p.Id.Path != null && p.Id.Path.StartsWith(home, StringComparison.OrdinalIgnoreCase) && p.Id.Path.IndexOf("\\steamapps\\common\\", StringComparison.OrdinalIgnoreCase) < 0))
            .GroupBy(p => p.Id.Name, StringComparer.OrdinalIgnoreCase).OrderByDescending(g => g.Sum(p => p.Priv)).Select(g => g.Key).ToList();
    }
    // a program's own folder: the one called as it is (Steam's helpers lie beside it in \Steam\), else two deep in Program
    // Files and the like (a maker's folder holds several programs), else the one its file is in
    static readonly string[] shelves = new[] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolder.ApplicationData, Environment.SpecialFolder.CommonApplicationData }.Select(f => Environment.GetFolderPath(f).TrimEnd('\\')).Where(f => f.Length > 3).ToArray();
    static string Plain(string s) { return new string((s ?? "").Where(char.IsLetterOrDigit).ToArray()); }
    static string Home(string path, string name)
    {
        var q = path.Split('\\'); string n = Plain(name); for (int i = 1; i < q.Length - 1; i++) if (n.Length > 0 && Same(Plain(q[i]), n)) return string.Join("\\", q, 0, i + 1) + "\\";
        foreach (string f in shelves) if (path.StartsWith(f + "\\", StringComparison.OrdinalIgnoreCase)) { int k = f.Split('\\').Length + 2; if (q.Length - 1 > k) return string.Join("\\", q, 0, k) + "\\"; }
        return q.Length < 3 ? null : Path.GetDirectoryName(path) + "\\";   // (a file loose on a drive has no folder of its own)
    }
    static bool Same(string a, string b) { return string.Equals(a, b, StringComparison.OrdinalIgnoreCase); }

    // can it be started again: 0 yes, 1 it runs in several copies (which one?), 2 no (a service, a part of a program, no file)
    public static int CanAgain(List<Proc> l, Proc main)
    {
        if (main == null || main.Session == 0 || main.Id == null || main.Id.Path == null) return 2; if (main.Name.Equals("explorer.exe", StringComparison.OrdinalIgnoreCase)) return 0;
        return Tops(l).Count > 1 ? 1 : 0;
    }
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr h, out int code);
    public static bool Gone(Proc p) { int err, c; IntPtr h = Open(p.Pid, p.Created, 0, out err); if (h == IntPtr.Zero) return err == 87; try { return GetExitCodeProcess(h, out c) && c != 259; } finally { CloseHandle(h); } }
    // how to start it again: its file and words, or, for a Store app, its id
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern int GetApplicationUserModelId(IntPtr h, ref int len, StringBuilder id);
    static readonly HashSet<string> runners = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "node.exe", "python.exe", "pythonw.exe", "java.exe", "javaw.exe", "ruby.exe", "perl.exe", "php.exe", "deno.exe", "bun.exe" };   // (they run a file, often by a name that only holds in its folder)
    public static void Again(Proc p, out string file, out string args, out string dir, out string app, out bool adm)
    {
        file = args = dir = app = null; adm = false; int err; IntPtr h = Open(p.Pid, p.Created, 0, out err); if (h == IntPtr.Zero) return;
        try
        {
            var s = new StringBuilder(260); int n = s.Capacity; if (GetApplicationUserModelId(h, ref n, s) == 0 && p.Id != null && p.Id.Store) { app = s.ToString(); return; }
            string u; adm = Elevated_(h, out u); if (p.Id == null || p.Id.Path == null || !File.Exists(p.Id.Path)) return; file = p.Id.Path; string c = (CommandLine(h) ?? "").Trim(); if (c.Length == 0) return;
            if (c[0] == '"') { int e = c.IndexOf('"', 1); args = e > 0 ? c.Substring(e + 1).Trim() : ""; }
            else if (c.StartsWith(file, StringComparison.OrdinalIgnoreCase)) args = c.Substring(file.Length).Trim();
            else { int e = c.IndexOf(' '); args = e > 0 ? c.Substring(e + 1).Trim() : ""; }
            dir = RunsIn(p); if (dir == null && args.Length > 0 && (p.Id.Shell || runners.Contains(p.Name))) file = null;   // (ended and not coming back is worse than a no)
        }
        finally { CloseHandle(h); }
    }
    public static void StartAgain(string file, string args, string dir, string app, bool adm)
    {
        System.Threading.Thread.Sleep(600);   // (its files and its single-instance lock let go)
        if (app != null) { Process.Start("explorer.exe", "shell:AppsFolder\\" + app); return; }
        if (file.EndsWith("\\explorer.exe", StringComparison.OrdinalIgnoreCase)) { System.Threading.Thread.Sleep(1500); if (Process.GetProcessesByName("explorer").Length > 0) return; args = ""; }   // (Windows brings its own back)
        Process.Start(new ProcessStartInfo(file, args ?? "") { UseShellExecute = true, Verb = adm ? "runas" : "", WorkingDirectory = dir ?? Path.GetDirectoryName(file), ErrorDialog = false });   // (one that wants an administrator, or had one, asks again)
    }

    // ---- folder, properties, search, run ----
    public static bool Folder(string path) { if (path == null || !File.Exists(path)) return false; Process.Start("explorer.exe", "/select,\"" + path + "\""); return true; }
    public static bool Shell(string file, string verb, string args, string dir, IntPtr owner, bool wait, out int err)
    {
        var i = new SHX { cb = Marshal.SizeOf(typeof(SHX)), mask = (verb == "properties" ? 0xC : 0) | 0x400 | (wait ? 0x40 : 0), hwnd = owner, verb = verb, file = file, args = args, dir = dir, show = 1 }; bool ok = ShellExecuteExW(ref i); err = ok ? 0 : Marshal.GetLastWin32Error(); if (i.proc != IntPtr.Zero) CloseHandle(i.proc); return ok;
    }
    // what was typed in Run: a program with its words, a folder, a file or an address, as Windows' own Run box
    public static string Run(string line, bool admin, IntPtr owner)
    {
        line = Environment.ExpandEnvironmentVariables((line ?? "").Trim()); if (line.Length == 0) return null; string file = line, args = "";
        if (line[0] == '"') { int e = line.IndexOf('"', 1); if (e > 0) { file = line.Substring(1, e - 1); args = line.Substring(e + 1).Trim(); } }
        else if (!File.Exists(line) && !Directory.Exists(line)) { int s = line.IndexOf(' '); while (s > 0 && !(File.Exists(line.Substring(0, s)) || File.Exists(line.Substring(0, s) + ".exe"))) s = line.IndexOf(' ', s + 1); if (s < 0) s = line.IndexOf(' '); if (s > 0 && line.IndexOf("://", StringComparison.Ordinal) < 0) { file = line.Substring(0, s); args = line.Substring(s + 1).Trim(); } }
        if (Only) return "Test copy: nothing is started";
        try { Process.Start(new ProcessStartInfo(file, args) { UseShellExecute = true, Verb = admin ? "runas" : "", WorkingDirectory = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ErrorDialog = false }); return null; }
        catch (Win32Exception ex) { return ex.NativeErrorCode == 1223 ? "" : ex.NativeErrorCode == 2 || ex.NativeErrorCode == 3 ? "Windows can't find " + file : ex.Message; }
        catch (Exception ex) { return ex.Message; }
    }

    // ---- the admin part (Elevated, --admin-tasks <job> ...), after the Windows prompt ----
    //   end <pid:made>,...        those very processes
    //   prio|eco|cores <pid:made>,... <value>       eco: on, or off,<each one's priority from before>
    //   svc start|stop|restart <name>
    //   startup on|off <Run|Run32|StartupFolder> <name>       a program that starts with Windows for everyone
    //   0 done, 1 bad words, 4 refused
    public static int Admin(string[] a)
    {
        try
        {
            if (a.Length < 3) return 1; string job = a[1];
            if (job == "svc") return a.Length < 4 ? 1 : TaskServices.Do(a[2], a[3]); if (job == "startup") return a.Length < 5 ? 1 : TaskStartup.Approve(Elevated.LmForTasks(), a[3], a[4], a[2] == "on") ? 0 : 4;
            int worst = 0, at = -1; foreach (string s in a[2].Split(','))
            {
                at++;
                var q = s.Split(':'); int pid; long made; if (q.Length != 2 || !int.TryParse(q[0], out pid) || !long.TryParse(q[1], out made) || made <= 0) return 1;
                string exe; try { using (var p = Process.GetProcessById(pid)) exe = p.ProcessName + ".exe"; } catch { continue; }   // (gone meanwhile)
                var x = new Proc { Pid = pid, Created = made, Name = exe }; int r = 1, v; ulong m;
                if (job == "end") r = End(pid, made, exe); else if (a.Length < 4) return 1; else if (job == "prio") r = int.TryParse(a[3], out v) ? Priority(x, v) : 4; else if (job == "eco") { var w = a[3].Split(','); r = Eco(x, w[0] == "on", at + 1 < w.Length && int.TryParse(w[at + 1], out v) ? v : 2); } else if (job == "cores") r = ulong.TryParse(a[3], out m) ? Affinity(x, m) : 4; else return 1;
                if (r > 1) worst = 4;
            }
            return worst;
        }
        catch { return 4; }
    }
}

// the services: read without admin; to start or stop one Windows asks for an administrator
static class TaskServices
{
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr OpenSCManagerW(string m, string db, int access);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool EnumServicesStatusExW(IntPtr scm, int level, int type, int state, IntPtr buf, int cb, out int need, out int n, ref int resume, string group);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr OpenServiceW(IntPtr scm, string name, int access);
    [DllImport("advapi32.dll", SetLastError = true)] static extern bool StartServiceW(IntPtr s, int n, IntPtr args);
    [DllImport("advapi32.dll", SetLastError = true)] static extern bool ControlService(IntPtr s, int c, int[] status);
    [DllImport("advapi32.dll")] static extern bool QueryServiceStatus(IntPtr s, int[] status);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDependentServicesW(IntPtr s, int state, IntPtr buf, int cb, out int need, out int n);
    [DllImport("advapi32.dll")] static extern bool CloseServiceHandle(IntPtr h);
    public class Svc { public string Name, Title; public int State, Accepts, Pid; }   // State: 1 stopped, 2 starting, 3 stopping, 4 running, 7 paused
    public static List<Svc> All()
    {
        var r = new List<Svc>(); IntPtr m = OpenSCManagerW(null, null, 4); if (m == IntPtr.Zero) return r;
        try
        {
            int need, n, res = 0; EnumServicesStatusExW(m, 0, 0x30, 3, IntPtr.Zero, 0, out need, out n, ref res, null); IntPtr b = Marshal.AllocHGlobal(need + 8192);
            try { res = 0; if (EnumServicesStatusExW(m, 0, 0x30, 3, b, need + 8192, out need, out n, ref res, null)) for (int i = 0; i < n; i++) { IntPtr p = new IntPtr(b.ToInt64() + i * 56); r.Add(new Svc { Name = Marshal.PtrToStringUni(Marshal.ReadIntPtr(p)), Title = Marshal.PtrToStringUni(Marshal.ReadIntPtr(p, 8)), State = Marshal.ReadInt32(p, 20), Accepts = Marshal.ReadInt32(p, 24), Pid = Marshal.ReadInt32(p, 44) }); } } finally { Marshal.FreeHGlobal(b); }
        }
        finally { CloseServiceHandle(m); }
        return r;
    }
    static Dictionary<int, string> hosted; static int hostedAt;
    // a svchost by the services it runs
    public static Dictionary<int, string> Hosted()
    {
        if (hosted != null && Environment.TickCount - hostedAt < 10000) return hosted; hostedAt = Environment.TickCount;
        try { hosted = All().Where(s => s.Pid > 0).GroupBy(s => s.Pid).ToDictionary(g => g.Key, g => string.Join(", ", g.Select(s => s.Title).OrderBy(t => t))); } catch { hosted = new Dictionary<int, string>(); } return hosted;
    }
    // what stops with it: the running services that need this one
    public static List<string> Needing(string name)
    {
        var r = new List<string>(); IntPtr m = OpenSCManagerW(null, null, 1); if (m == IntPtr.Zero) return r; IntPtr s = OpenServiceW(m, name, 8);
        try
        {
            int need, n; if (s == IntPtr.Zero) return r; EnumDependentServicesW(s, 1, IntPtr.Zero, 0, out need, out n); if (need <= 0) return r; IntPtr b = Marshal.AllocHGlobal(need);
            try { if (EnumDependentServicesW(s, 1, b, need, out need, out n)) for (int i = 0; i < n; i++) r.Add(Marshal.PtrToStringUni(Marshal.ReadIntPtr(b, i * 48 + 8))); } finally { Marshal.FreeHGlobal(b); }
        }
        finally { if (s != IntPtr.Zero) CloseServiceHandle(s); CloseServiceHandle(m); }
        return r;
    }
    static int Now(IntPtr m, string name) { IntPtr s = OpenServiceW(m, name, 4); if (s == IntPtr.Zero) return 0; try { return State(s); } finally { CloseServiceHandle(s); } }
    static int State(IntPtr s) { var q = new int[7]; return QueryServiceStatus(s, q) ? q[1] : 0; }
    // 20 s, and up to a minute while it says it is on its way
    static bool Wait(IntPtr s, int want, int max = 300) { for (int i = 0; i < max; i++) { int n = State(s); if (n == want) return true; if (i >= 100 && n != (want == 1 ? 3 : 2)) return false; System.Threading.Thread.Sleep(200); } return false; }
    static bool Stop(IntPtr m, string name, List<string> stopped)
    {
        IntPtr s = OpenServiceW(m, name, 0x20 | 4 | 8); if (s == IntPtr.Zero) return false;   // (stop, query, its dependents)
        try
        {
            if (State(s) == 1) return true; int need, n; EnumDependentServicesW(s, 1, IntPtr.Zero, 0, out need, out n);   // (what needs it stops first, as in Windows' Services)
            if (need > 0) { IntPtr b = Marshal.AllocHGlobal(need); try { if (EnumDependentServicesW(s, 1, b, need, out need, out n)) for (int i = 0; i < n; i++) if (!Stop(m, Marshal.PtrToStringUni(Marshal.ReadIntPtr(b, i * 48)), stopped)) return false; } finally { Marshal.FreeHGlobal(b); } }
            if (State(s) != 3 && !ControlService(s, 1, new int[7])) return false; stopped.Add(name); return Wait(s, 1);   // (noted before the wait: a slow one comes back too)
        }
        finally { CloseServiceHandle(s); }
    }
    static bool Start(IntPtr m, string name) { IntPtr s = OpenServiceW(m, name, 0x10 | 4); if (s == IntPtr.Zero) return false; try { if (State(s) == 3) Wait(s, 1, 1500); return State(s) == 4 || (StartServiceW(s, 0, IntPtr.Zero) && Wait(s, 4)); } finally { CloseServiceHandle(s); } }
    public static int Do(string act, string name)
    {
        IntPtr m = OpenSCManagerW(null, null, 1); if (m == IntPtr.Zero) return 4; var st = new List<string>();
        try { if (act == "start") return Start(m, name) ? 0 : 4; if (act != "stop" && act != "restart") return 1; bool ok = Stop(m, name, st), its = st.Contains(name); if (ok && !its) { if (act == "restart") st.Add(name); its = true; }
            if (act == "stop" && (ok || (its && Now(m, name) == 3))) return 0;   // (stopped, or on its way: the list says so)
            // a restart, or a stop that failed halfway: all that was stopped comes back, the last one first
            st.Reverse(); bool back = true; foreach (string s in st) back &= Start(m, s); return act == "restart" && its && back ? 0 : 4; } finally { CloseServiceHandle(m); }
    }
}

// the people signed in: each with what their programs use
static class TaskUsers
{
    [DllImport("wtsapi32.dll", CharSet = CharSet.Unicode)] static extern bool WTSEnumerateSessionsW(IntPtr srv, int r, int v, out IntPtr p, out int n);
    [DllImport("wtsapi32.dll", CharSet = CharSet.Unicode)] static extern bool WTSQuerySessionInformationW(IntPtr srv, int id, int cls, out IntPtr p, out int cb);
    [DllImport("wtsapi32.dll")] static extern void WTSFreeMemory(IntPtr p);
    [DllImport("wtsapi32.dll", SetLastError = true)] static extern bool WTSDisconnectSession(IntPtr srv, int id, bool wait);
    [DllImport("wtsapi32.dll", SetLastError = true)] static extern bool WTSLogoffSession(IntPtr srv, int id, bool wait);
    static string Ask(int id, int cls) { IntPtr p; int cb; if (!WTSQuerySessionInformationW(IntPtr.Zero, id, cls, out p, out cb)) return ""; try { return Marshal.PtrToStringUni(p) ?? ""; } finally { WTSFreeMemory(p); } }
    public static void Json(StringBuilder b, IEnumerable<Proc> all)
    {
        IntPtr p; int n; b.Append('['); bool c = false; int me; using (var q = Process.GetCurrentProcess()) me = q.SessionId;
        if (WTSEnumerateSessionsW(IntPtr.Zero, 0, 1, out p, out n)) try
        {
            var by = all.Where(x => x.Pid != 0).GroupBy(x => x.Session).ToDictionary(g => g.Key, g => g.ToList());
            for (int i = 0; i < n; i++)
            {
                IntPtr s = new IntPtr(p.ToInt64() + i * 24); int id = Marshal.ReadInt32(s), st = Marshal.ReadInt32(s, 16); string u = Ask(id, 5); if (u.Length == 0) continue; List<Proc> l; if (!by.TryGetValue(id, out l)) l = new List<Proc>();
                if (c) b.Append(','); c = true; b.Append('[').Append(id).Append(','); TaskFeed.Str(b, u).Append(',').Append(st).Append(',').Append(id == me ? 1 : 0).Append(',').Append((long)(l.Sum(x => x.Cpu) * 100)).Append(',').Append(l.Sum(x => x.Priv) >> 10).Append(',').Append((long)(l.Count == 0 ? 0 : l.Max(x => x.Gpu) * 100)).Append(',').Append((long)l.Sum(x => x.Disk)).Append(',').Append((long)l.Sum(x => x.Net)).Append(',').Append(l.Count).Append(']');
            }
        }
        finally { WTSFreeMemory(p); }
        b.Append(']');
    }
    public static bool Leave(int id, bool off) { if (TaskActs.Only) return false; return off ? WTSLogoffSession(IntPtr.Zero, id, false) : WTSDisconnectSession(IntPtr.Zero, id, false); }
}
