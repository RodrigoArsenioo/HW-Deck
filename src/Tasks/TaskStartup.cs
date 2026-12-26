using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32;

// the programs that start with Windows, on or off the way Windows' own Startup page does it (its StartupApproved note
// beside each entry; the entry itself is never touched). This account's change at once; everyone's need an administrator
static class TaskStartup
{
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", Run32Key = @"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run", Approved = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\";
    const string AppModel = @"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\";
    public class Entry { public string Kind, Key, Name, File, Path, Icon; public bool All, On, Gone; }   // Kind: Run, Run32, StartupFolder, Store
    static RegistryKey Lm() { return RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64); }
    static RegistryKey Cu() { return RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry64); }
    static bool IsOn(RegistryKey root, string kind, string key) { using (var k = root.OpenSubKey(Approved + kind)) { var b = k == null ? null : k.GetValue(key) as byte[]; return b == null || b.Length == 0 || (b[0] & 1) == 0; } }
    // the program in a command line: quoted, or up to .exe (null: none that can be a file, as in cmd /c start "" C:\x.exe)
    static string Exe(string cmd)
    {
        if (string.IsNullOrWhiteSpace(cmd)) return null; cmd = Environment.ExpandEnvironmentVariables(cmd.Trim());
        if (cmd[0] == '"') { int e = cmd.IndexOf('"', 1); return e > 0 ? cmd.Substring(1, e - 1) : null; }
        var m = Regex.Match(cmd, @"^.*?\.exe(?=\s|$)", RegexOptions.IgnoreCase); string f = m.Success ? m.Value : cmd.Split(' ')[0]; return f.IndexOfAny(Path.GetInvalidPathChars()) >= 0 ? null : f;
    }
    // what a shortcut opens (null: no program)
    [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink { }
    [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShellLinkW { void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, int max, IntPtr data, uint flags); }
    static string Target(string f)
    {
        if (!f.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase)) return null;
        object l = null; try { l = new ShellLink(); ((System.Runtime.InteropServices.ComTypes.IPersistFile)l).Load(f, 0); var b = new StringBuilder(1024); ((IShellLinkW)l).GetPath(b, b.Capacity, IntPtr.Zero, 0); return b.Length > 0 ? b.ToString() : null; }
        catch { return null; } finally { if (l != null) Marshal.ReleaseComObject(l); }
    }
    static Entry Make(string kind, string key, string path, bool all, bool on, string name)
    {
        var e = new Entry { Kind = kind, Key = key, All = all, On = on, Path = path, File = path == null ? null : Path.GetFileName(path) }; string n = name;
        if (n == null && path != null && File.Exists(path)) try { n = System.Diagnostics.FileVersionInfo.GetVersionInfo(path).FileDescription; } catch { }
        // (an installer's own stub, or a file that says nothing: the entry's name)
        if (string.IsNullOrWhiteSpace(n) || n.Trim().Length > 44 || Regex.IsMatch(n, @"^(Update|Setup|Launcher|Electron|SquirrelTemp|Microsoft® Windows®)", RegexOptions.IgnoreCase) || Regex.IsMatch(e.File ?? "", @"^(Update|rundll32|cmd|powershell|wscript|explorer)\.exe$", RegexOptions.IgnoreCase)) n = Regex.Replace(key, @"\.lnk$", "", RegexOptions.IgnoreCase);
        e.Name = Regex.Replace(n.Trim(), @"\s+-\s+https?://.*$", ""); if (Regex.IsMatch(e.Name, "-[0-9A-F]{16}$")) e.Name = Regex.Replace(e.Name, "-[0-9A-F]{16}$", "").Replace('-', ' ');   // (Mozilla-Firefox-308046B0AF4A39CB)
        e.Gone = path != null && Path.IsPathRooted(path) && !File.Exists(path); if (path != null) e.Icon = TaskNames.FileIcon(path); return e;
    }
    public static List<Entry> All()
    {
        var r = new List<Entry>();
        using (var cu = Cu()) using (var lm = Lm())
        {
            foreach (var q in new[] { new { root = cu, path = RunKey, all = false, kind = "Run" }, new { root = lm, path = RunKey, all = true, kind = "Run" }, new { root = lm, path = Run32Key, all = true, kind = "Run32" } })
                using (var k = q.root.OpenSubKey(q.path)) if (k != null) foreach (string n in k.GetValueNames()) if (n.Length > 0)
                {
                    bool on = IsOn(q.root, q.kind, n); try { r.Add(Make(q.kind, n, Exe(Convert.ToString(k.GetValue(n))), q.all, on, null)); }
                    catch { r.Add(new Entry { Kind = q.kind, Key = n, Name = n, All = q.all, On = on }); }   // (one that can't be read is still in the list, and hides no other)
                }
            foreach (var q in new[] { new { root = cu, dir = Environment.SpecialFolder.Startup, all = false }, new { root = lm, dir = Environment.SpecialFolder.CommonStartup, all = true } })
                try { foreach (string f in Directory.GetFiles(Environment.GetFolderPath(q.dir))) { string n = Path.GetFileName(f); if (n.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue; var e = Make("StartupFolder", n, Target(f) ?? f, q.all, IsOn(q.root, "StartupFolder", n), Path.GetFileNameWithoutExtension(n)); e.Icon = TaskNames.FileIcon(f) ?? e.Icon; r.Add(e); } } catch { }
            try { Store(cu, r); } catch { }
        }
        // (two of one name: each by its entry's own)
        foreach (var g in r.Where(e => e.Kind != "Store").GroupBy(e => e.Name + "|" + e.All).Where(g => g.Count() > 1)) foreach (var e in g.ToList()) e.Name = Regex.Replace(e.Key, @"\.lnk$", "", RegexOptions.IgnoreCase);
        return r.OrderBy(e => e.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }
    // Store apps that start with Windows: Windows keeps their switch as State (2 on, 0 or 1 off, 4 an administrator's)
    static void Store(RegistryKey cu, List<Entry> r)
    {
        using (var data = cu.OpenSubKey(AppModel + "SystemAppData")) using (var packs = cu.OpenSubKey(AppModel + @"Repository\Packages"))
        {
            if (data == null) return; string[] full = packs == null ? new string[0] : packs.GetSubKeyNames();
            foreach (string fam in data.GetSubKeyNames()) using (var f = data.OpenSubKey(fam)) if (f != null) foreach (string task in f.GetSubKeyNames()) using (var k = f.OpenSubKey(task)) try
            {
                object st = k == null ? null : k.GetValue("State"); if (!(st is int) || k.GetValue("LastDisabledTime") == null && (int)st != 2 && (int)st != 4) continue;
                int u = fam.LastIndexOf('_'); if (u < 0) continue; string pre = fam.Substring(0, u + 1), post = fam.Substring(u), hit = full.FirstOrDefault(x => x.StartsWith(pre, StringComparison.OrdinalIgnoreCase) && x.EndsWith(post, StringComparison.OrdinalIgnoreCase) && x.IndexOf("_neutral_~_", StringComparison.Ordinal) < 0); if (hit == null) continue;   // (gone from the PC)
                using (var p = packs.OpenSubKey(hit))
                {
                    string dir = p.GetValue("PackageRootFolder") as string, exe = null, name = null; if (dir == null) continue; string x = ""; try { x = File.ReadAllText(Path.Combine(dir, "AppxManifest.xml")); } catch { }   // (on a drive that isn't there: by its package's name)
                    var m = Regex.Match(x, "<([a-z0-9]+:)?Extension[^>]*windows\\.startupTask[^>]*>", RegexOptions.IgnoreCase); foreach (Match a in Regex.Matches(x, "<([a-z0-9]+:)?Application\\s[^>]*>")) if (a.Index < m.Index || exe == null) exe = Regex.Match(a.Value, "Executable=\"([^\"]+)\"").Groups[1].Value;
                    var id = string.IsNullOrEmpty(exe) ? null : TaskNames.File(Path.Combine(dir, exe)); if (id != null) name = id.Name; if (string.IsNullOrEmpty(name)) name = pre.TrimEnd('_');
                    r.Add(new Entry { Kind = "Store", Key = fam + "\\" + task, Name = name, File = string.IsNullOrEmpty(exe) ? null : Path.GetFileName(exe), Path = string.IsNullOrEmpty(exe) ? dir : Path.Combine(dir, exe), Icon = id == null ? null : id.Icon, On = (int)st == 2 || (int)st == 4 });
                }
            }
            catch { }   // (a broken one: the others stay)
        }
    }
    // Windows' own note: even = on, odd = off since that time
    public static bool Approve(RegistryKey root, string kind, string key, bool on)
    {
        if (kind != "Run" && kind != "Run32" && kind != "StartupFolder") return false; var b = new byte[12]; b[0] = (byte)(on ? 2 : 3); if (!on) BitConverter.GetBytes(DateTime.UtcNow.ToFileTimeUtc()).CopyTo(b, 4);
        using (var k = root.CreateSubKey(Approved + kind)) k.SetValue(key, b, RegistryValueKind.Binary); return true;
    }
    public static bool Mine(string kind, string key, bool on)   // this account's own entry
    {
        using (var cu = Cu()) { if (kind != "Store") return Approve(cu, kind, key, on); using (var k = cu.OpenSubKey(AppModel + "SystemAppData\\" + key, true)) { if (k == null) return false; k.SetValue("State", on ? 2 : 1, RegistryValueKind.DWord); if (!on) k.SetValue("LastDisabledTime", (int)Source.Unix(), RegistryValueKind.DWord); return true; } }
    }
}
