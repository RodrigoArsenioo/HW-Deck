using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;

// what a program file is: the name people know, who made it, its icon. Read once per file
class ProcId
{
    public string Path, Name, Maker, Version, Icon;   // Icon: a key into TaskNames.Icons (null: none of its own)
    public bool Windows, Shell, Store;                // a part of Windows; a console or a small tool that only runs others; a Store app
}

static class TaskNames
{
    // names for files that say little about themselves (their own description otherwise)
    static readonly Dictionary<string, string> known = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { "System", "System" }, { "Registry", "Registry" }, { "Memory Compression", "Memory Compression" }, { "Secure System", "Secure System" }, { "vmmem", "Virtual machine memory" }, { "vmmemWSL", "WSL memory" },
        { "svchost.exe", "Windows services" }, { "csrss.exe", "Windows session" }, { "services.exe", "Services" }, { "MsMpEng.exe", "Windows Defender" }, { "NisSrv.exe", "Windows Defender" }, { "MpDefenderCoreService.exe", "Windows Defender" },
        { "explorer.exe", "Windows Explorer" }, { "audiodg.exe", "Windows Audio" }, { "node.exe", "Node.js" }, { "python.exe", "Python" }, { "pythonw.exe", "Python" }, { "powershell.exe", "PowerShell" }, { "pwsh.exe", "PowerShell" }, { "msedgewebview2.exe", "WebView2" }, { "steamwebhelper.exe", "Steam" }, { "WhatsApp.Root.exe", "WhatsApp" }, { "nvcontainer.exe", "NVIDIA Container" }, { "NVDisplay.Container.exe", "NVIDIA Display Container" }, { "SearchHost.exe", "Windows Search" }, { "ShellHost.exe", "Windows Shell" }, { "StartMenuExperienceHost.exe", "Start menu" }, { "LockApp.exe", "Lock screen" }, { "TextInputHost.exe", "Windows text input" }, { "CrossDeviceResume.exe", "Cross-device resume" }, { "AdGuardHome.exe", "AdGuard Home" }, { "HWiNFO64.EXE", "HWiNFO" }, { "HWiNFO32.EXE", "HWiNFO" } };
    static readonly HashSet<string> shells = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "cmd.exe", "conhost.exe", "powershell.exe", "pwsh.exe", "bash.exe", "sh.exe", "wscript.exe", "cscript.exe", "sleep.exe", "timeout.exe", "nice.exe", "env.exe", "tail.exe", "head.exe", "cat.exe", "grep.exe", "sed.exe", "tee.exe", "xargs.exe" };
    static readonly Dictionary<string, ProcId> ids = new Dictionary<string, ProcId>(StringComparer.OrdinalIgnoreCase);
    static Dictionary<string, string> devices; static readonly string win = Environment.GetFolderPath(Environment.SpecialFolder.Windows).TrimEnd('\\') + "\\";
    static readonly string mine = Process.GetCurrentProcess().MainModule.FileName;
    public static ProcId Of(int pid, string exe)
    {
        if (devices == null) devices = Procs.Devices();
        string path = pid > 4 ? Procs.ImagePath(pid, devices) : null; ProcId r;
        if (path == null && pid > 4) { devices = Procs.Devices(); path = Procs.ImagePath(pid, devices); }   // (on a drive that came later? Asked once per process)
        string key = path ?? exe;
        if (ids.TryGetValue(key, out r)) return r;
        r = new ProcId { Path = path, Shell = shells.Contains(exe) };
        r.Windows = path == null || path.StartsWith(win, StringComparison.OrdinalIgnoreCase) || path.IndexOf("\\Microsoft\\Windows Defender\\", StringComparison.OrdinalIgnoreCase) > 0;
        if (path != null) try { var v = FileVersionInfo.GetVersionInfo(path); r.Name = Clean(v.FileDescription); r.Maker = Clean(v.CompanyName); r.Version = Clean(v.FileVersion); r.Name = Better(r.Name, Clean(v.ProductName)); } catch { }
        string nice;
        if (path != null && path.IndexOf("\\WindowsApps\\", StringComparison.OrdinalIgnoreCase) > 0) { r.Store = true; StoreApp(r); }
        if (path != null && path.Equals(mine, StringComparison.OrdinalIgnoreCase)) r.Name = Brand.Name;
        else if (known.TryGetValue(exe, out nice)) r.Name = nice;
        else if (path != null && path.IndexOf("\\Git\\", StringComparison.OrdinalIgnoreCase) > 0) { r.Name = "Git"; r.Shell = true; }
        if (string.IsNullOrEmpty(r.Name) && path != null) { var g = Regex.Match(path, @"\\steamapps\\common\\([^\\]{2,44})\\", RegexOptions.IgnoreCase); if (g.Success) r.Name = g.Groups[1].Value; }   // (a game that says nothing: its folder)
        if (string.IsNullOrEmpty(r.Name) || r.Name.Length > 44 || r.Name.IndexOf('\uFFFD') >= 0) r.Name = exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? exe.Substring(0, exe.Length - 4) : exe;
        if (path != null || pid <= 4) ids[key] = r; return r;   // (one without a path isn't kept: the next of that name may have one)
    }
    // a file by its path alone, running or not
    public static ProcId File(string path)
    {
        ProcId r; if (ids.TryGetValue(path, out r)) return r; r = new ProcId { Path = path, Windows = path.StartsWith(win, StringComparison.OrdinalIgnoreCase) };
        try { var v = FileVersionInfo.GetVersionInfo(path); r.Name = Clean(v.FileDescription); r.Maker = Clean(v.CompanyName); r.Version = Clean(v.FileVersion); r.Name = Better(r.Name, Clean(v.ProductName)); } catch { }
        if (path.IndexOf("\\WindowsApps\\", StringComparison.OrdinalIgnoreCase) > 0) { r.Store = true; StoreApp(r); }
        if (string.IsNullOrEmpty(r.Name)) r.Name = System.IO.Path.GetFileNameWithoutExtension(path); ids[path] = r; return r;
    }
    // a file that says nothing about itself has its product's name; PowerToys.Runner and its like are PowerToys
    static string Better(string n, string product)
    {
        if (n != null && n.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) n = Clean(n.Substring(0, n.Length - 4)); if (n != null) n = Regex.Replace(n, "^The (.+) executable$", "$1"); if (product == null || product.IndexOf("Operating System", StringComparison.OrdinalIgnoreCase) >= 0) return n;
        return n == null || n.StartsWith(product + ".", StringComparison.OrdinalIgnoreCase) ? product : n;
    }
    static string Clean(string s) { s = s == null ? null : s.Trim(); return string.IsNullOrEmpty(s) ? null : s; }
    // a Store app's name and picture are in its package's manifest
    static void StoreApp(ProcId r)
    {
        try
        {
            string dir = Regex.Match(r.Path, @"^.*?\\WindowsApps\\[^\\]+", RegexOptions.IgnoreCase).Value, x = System.IO.File.ReadAllText(System.IO.Path.Combine(dir, "AppxManifest.xml"));
            string n = Regex.Match(x, @"<DisplayName>([^<]+)</DisplayName>").Groups[1].Value; if (n.Length > 0 && !n.StartsWith("ms-resource", StringComparison.OrdinalIgnoreCase)) r.Name = System.Net.WebUtility.HtmlDecode(n);
            string logo = Regex.Match(x, "Square44x44Logo=\"([^\"]+)\"").Groups[1].Value; if (logo.Length == 0) return;
            string p = System.IO.Path.Combine(dir, logo), stem = System.IO.Path.GetFileNameWithoutExtension(p), folder = System.IO.Path.GetDirectoryName(p);
            // (the picture made for a list, with nothing behind it, near 48 px; else any)
            var all = Directory.GetFiles(folder, stem + "*.png").Where(f => f.IndexOf("contrast", StringComparison.OrdinalIgnoreCase) < 0).ToList();
            Func<string, int> size = f => { var m = Regex.Match(f, @"targetsize-(\d+)"); if (m.Success) return int.Parse(m.Groups[1].Value); m = Regex.Match(f, @"scale-(\d+)"); return m.Success ? 44 * int.Parse(m.Groups[1].Value) / 100 : 44; };
            string best = all.OrderBy(f => f.IndexOf("altform-unplated", StringComparison.OrdinalIgnoreCase) > 0 ? 0 : 1).ThenBy(f => size(f) >= 48 ? size(f) - 48 : 1000 - size(f)).FirstOrDefault(); if (best == null) return;
            using (var im = Image.FromFile(best)) using (var b = new Bitmap(48, 48)) { using (var g = Graphics.FromImage(b)) { g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g.DrawImage(im, 0, 0, 48, 48); } r.Icon = Keep("s:" + dir, b); }
        }
        catch { }
    }

    // ---- icons: each picture once, as a PNG the page can show ----
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct SHFI { public IntPtr hIcon; public int iIcon, attr; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string d; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)] public string t; }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SHGetFileInfoW(string p, int attr, ref SHFI i, int cb, int flags);
    [ComImport, Guid("46EB5926-582E-4017-9FDF-E8998DAA0950"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IImageList { int a(); int b(); int c(); int d(); int e(); int f(); int g(); int GetIcon(int i, int f, out IntPtr h); }
    [DllImport("shell32.dll", EntryPoint = "#727")] static extern int SHGetImageList(int k, ref Guid g, out IImageList l);
    [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
    public static readonly Dictionary<string, string> Icons = new Dictionary<string, string>();   // key: PNG in base64
    static readonly HashSet<ProcId> looked = new HashSet<ProcId>(); static int plain = -1; static IImageList list;
    static string Keep(string key, Bitmap b) { if (!Icons.ContainsKey(key)) using (var ms = new MemoryStream()) { b.Save(ms, ImageFormat.Png); Icons[key] = Convert.ToBase64String(ms.ToArray()); } return key; }
    // (on the reader's thread, a few at a time: the first look at a file's icon can take a few ms)
    public static bool IconFor(ProcId r)
    {
        if (r == null || r.Icon != null || !looked.Add(r) || r.Path == null) return false;
        r.Icon = FileIcon(r.Path); return true;
    }
    public static string FileIcon(string path)
    {
        try
        {
            var i = new SHFI(); int cb = Marshal.SizeOf(i);
            if (plain < 0) { SHGetFileInfoW("x.exe", 0x80, ref i, cb, 0x4000 | 0x10); plain = i.iIcon; Guid g = new Guid("46EB5926-582E-4017-9FDF-E8998DAA0950"); if (SHGetImageList(2, ref g, out list) != 0) list = null; }
            i = new SHFI(); if (SHGetFileInfoW(path, 0, ref i, cb, 0x4000) == IntPtr.Zero || i.iIcon == plain || list == null) return null;   // (Windows' blank program icon: the page draws its own)
            string key = "i" + i.iIcon; if (Icons.ContainsKey(key)) return key;
            IntPtr h; if (list.GetIcon(i.iIcon, 1, out h) != 0 || h == IntPtr.Zero) return null;
            try { using (var ic = Icon.FromHandle(h)) using (var b = ic.ToBitmap()) return Keep(key, b); } finally { DestroyIcon(h); }
        }
        catch { return null; }
    }
}

// the windows on the desktop: which programs have one, and which stopped answering
static class TaskWindows
{
    delegate bool EW(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EW e, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, int c);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr after, string cls, string name);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
    public static void Read(HashSet<int> with, HashSet<int> hung)
    {
        with.Clear(); hung.Clear(); var cls = new StringBuilder(64);
        EnumWindows((h, l) =>
        {
            int cl; if (!IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero || (GetWindowLong(h, -20) & 0x80) != 0 || GetWindowTextLength(h) == 0) return true;
            DwmGetWindowAttribute(h, 14, out cl, 4); if (cl != 0) return true;   // (cloaked: a sleeping Store app, another desktop's)
            cls.Length = 0; GetClassName(h, cls, 64); string c = cls.ToString(); if (c == "Progman" || c == "WorkerW") return true;   // (the desktop itself)
            int pid; GetWindowThreadProcessId(h, out pid);
            if (c == "ApplicationFrameWindow") { IntPtr k = FindWindowEx(h, IntPtr.Zero, "Windows.UI.Core.CoreWindow", null); if (k == IntPtr.Zero) return true; GetWindowThreadProcessId(k, out pid); }   // (a Store app's window sits in Windows' own frame)
            with.Add(pid); if (IsHungAppWindow(h)) hung.Add(pid); return true;
        }, IntPtr.Zero);
    }
}
