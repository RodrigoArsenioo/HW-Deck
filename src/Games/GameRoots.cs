using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// where games are installed: Steam libraries (and the non-Steam shortcuts), Epic, Riot, Blizzard, EA, GOG, Ubisoft,
// Rockstar and Xbox
static class GameRoots
{
    // launchers, browsers and media apps added to Steam for its controller support, by their whole names (a game added
    // through its own launcher.exe sits in the folder that holds the game, and Mirror's Edge is a game)
    static readonly Regex NotAShortcutApp = new Regex(@"^(EA( app| Desktop)?|Origin|Steam|Battle\.net|Blizzard Battle\.net|GOG Galaxy( 2(\.0)?)?|Playnite|Heroic( Games Launcher)?|Ubisoft Connect|Uplay|Riot Client|Epic Games( Launcher| Store)?|Rockstar Games Launcher|Amazon Games|HoYoPlay|(Microsoft )?Edge|(Google )?Chrome|(Mozilla )?Firefox|Opera( GX)?|Brave|Vivaldi|Discord|Spotify|Netflix|YouTube|Twitch|Plex( HTPC| Media Player)?|Kodi|VLC( media player)?|Xbox( app)?|(Logitech )?G HUB|LGHUB)$", RegexOptions.IgnoreCase);
    static readonly Regex NotAShortcutExe = new Regex(@"^(riotclient\w*|battle\.net( launcher)?|eadesktop|origin|galaxyclient|playnite\.\w+|heroic|upc|ubisoftconnect|epicgameslauncher|rockstar\w*launcher|amazon games( ui)?|hyp|lghub(_\w+)?|steam|msedge|chrome|firefox|opera|brave|vivaldi|discord|spotify|vlc|kodi|plex( ?media ?(player|server)| ?htpc)?|netflix|twitch|xboxpcapp)$", RegexOptions.IgnoreCase);
    static readonly Regex NotAGame = new Regex(@"Wallpaper.?Engine|SteamVR|OVR.?Advanced|Steamworks|Redistributable|Proton|Steam Linux Runtime|Steam Controller|Soundpad|Lossless Scaling|Bongo.?Cat|VTube.?Studio|OBS.?Studio|Blender|DisplayFusion|Fences|Desktop.?Mate|Godot|Aseprite|Krita|Voicemod|FPS.?Monitor|Unreal.?Engine|Twinmotion|RealityCapture|RealityScan|MetaHuman", RegexOptions.IgnoreCase);

    static string Norm(string dir)
    {
        try { return Path.GetFullPath(dir.Trim().Trim('"').Replace('/', '\\')).TrimEnd('\\').ToLowerInvariant() + "\\"; }
        catch { return null; }
    }
    static void Add(List<KeyValuePair<string, string>> roots, string dir, string name)
    {
        if (string.IsNullOrEmpty(dir) || string.IsNullOrEmpty(name) || NotAGame.IsMatch(name)) return;
        string n = Norm(dir);
        if (n == null || n.Length <= 3 || !Directory.Exists(n)) return;   // never a whole drive
        // nor anything in Windows (a Steam shortcut to cmd, PowerShell or the on-screen keyboard would make System32 a
        // game: Task Manager in front would start a session), nor a whole Program Files, profile, Desktop, Documents or
        // Downloads folder (a shortcut to a .lnk on the Desktop)
        string win = Norm(Environment.GetFolderPath(Environment.SpecialFolder.Windows));
        if (win != null && win.Length > 3 && n.StartsWith(win)) return;
        foreach (var sys in new[] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.UserProfile, Environment.SpecialFolder.DesktopDirectory,
                                    Environment.SpecialFolder.CommonDesktopDirectory, Environment.SpecialFolder.MyDocuments })
            if (n == Norm(Environment.GetFolderPath(sys))) return;
        if (n == Norm(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"))) return;
        roots.Add(new KeyValuePair<string, string>(n, name.Replace("\u00AE", "").Replace("\u2122", "").Trim()));
    }

    static string ReadShared(string f) { using (var rd = new StreamReader(new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))) return rd.ReadToEnd(); }   // a whole file, read while Steam may be writing it
    // every subkey of an HKLM key
    static void Each(string key, Action<Microsoft.Win32.RegistryKey> f)
    {
        try
        {
            using (var k = Microsoft.Win32.Registry.LocalMachine.OpenSubKey(key))
                if (k != null) foreach (var sub in k.GetSubKeyNames()) try { using (var e = k.OpenSubKey(sub)) if (e != null) f(e); } catch { }
        }
        catch { }
    }

    public static List<KeyValuePair<string, string>> Build()
    {
        var roots = new List<KeyValuePair<string, string>>();
        SteamRoots(roots);
        EpicRoots(roots);
        UninstallRoots(roots);
        RegistryRoots(roots);
        XboxRoots(roots);
        roots = roots.GroupBy(r => r.Key).Select(g => g.First()).ToList();
        roots.Sort((a, b) => b.Key.Length.CompareTo(a.Key.Length));   // most specific folder wins
        return roots;
    }
    // Steam libraries, their manifests and common folders, and the non-Steam games added to the library
    static void SteamRoots(List<KeyValuePair<string, string>> roots)
    {
        string steam = null;
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam")) if (k != null) steam = k.GetValue("SteamPath") as string; } catch { }
        if (steam == null) return;
        steam = steam.Replace('/', '\\');
        var libs = new List<string> { steam };
        try
        {
            foreach (Match m in Regex.Matches(ReadShared(Path.Combine(steam, @"steamapps\libraryfolders.vdf")), "\"path\"\\s+\"(.+?)\""))
                libs.Add(m.Groups[1].Value.Replace("\\\\", "\\"));
        }
        catch { }
        foreach (var lib in libs)
        {
            try
            {
                foreach (var acf in Directory.GetFiles(Path.Combine(lib, "steamapps"), "appmanifest_*.acf"))
                    try   // (one manifest being written by Steam right now skips only itself)
                    {
                        string t = ReadShared(acf);
                        var dir = Regex.Match(t, "\"installdir\"\\s+\"(.+?)\"");
                        var name = Regex.Match(t, "\"name\"\\s+\"(.+?)\"");
                        if (dir.Success && name.Success) Add(roots, Path.Combine(lib, @"steamapps\common", dir.Groups[1].Value), name.Groups[1].Value);
                    }
                    catch { }
                foreach (var d in Directory.GetDirectories(Path.Combine(lib, @"steamapps\common")))
                {
                    string n = Norm(d);
                    if (n != null && !roots.Any(r => r.Key == n)) Add(roots, d, Path.GetFileName(d));
                }
            }
            catch { }
        }
        // non-Steam games added to the library (shortcuts.vdf is binary: \x01key\x00value\x00)
        var cuts = new List<string[]>();   // start folder, name, exe
        try
        {
            foreach (var f in Directory.GetFiles(Path.Combine(steam, "userdata"), "shortcuts.vdf", SearchOption.AllDirectories))
            {
                string t; try { t = ReadShared(f); } catch { continue; }   // (one account's file being written skips only itself)
                foreach (Match m in Regex.Matches(t, "\u0001appname\u0000([^\u0000]*)\u0000\u0001exe\u0000([^\u0000]*)\u0000\u0001startdir\u0000([^\u0000]*)\u0000", RegexOptions.IgnoreCase))
                {
                    // (Steam quotes the target: anything after it is arguments)
                    string exe = m.Groups[2].Value.Trim(), exeName;
                    if (exe.StartsWith("\"")) { int q = exe.IndexOf('"', 1); exe = q > 0 ? exe.Substring(1, q - 1) : exe.Trim('"'); }
                    try { exeName = Path.GetFileNameWithoutExtension(exe); } catch { exeName = ""; }
                    // (a launcher, a browser or a media app added to Steam for its controller support is no game)
                    if (NotAShortcutApp.IsMatch(m.Groups[1].Value.Trim()) || NotAShortcutExe.IsMatch(exeName)) continue;
                    string start = m.Groups[3].Value.Trim().Trim('"');
                    if (start.Length <= 3) { try { start = Path.GetDirectoryName(exe); } catch { start = null; } }
                    cuts.Add(new[] { start, m.Groups[1].Value, exe });
                }
            }
        }
        catch { }
        // games added through one emulator share its folder, and which one runs can't be told from the process: such
        // a folder goes by the program's name (Dolphin), not by the first game's
        // (one game added twice, "Skyrim" and "Skyrim SKSE", keeps the name the others start with; a script launcher's
        // folder goes by the folder's name)
        foreach (var g in cuts.Where(x => !string.IsNullOrEmpty(x[0])).GroupBy(x => Norm(x[0]) ?? x[0]))
        try
        {
            var names = g.Select(x => x[1].Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            string name = names.FirstOrDefault(a => names.All(b => b.StartsWith(a, StringComparison.OrdinalIgnoreCase)));
            if (name == null)
            {
                // (one program for several games, an emulator: the program's name; script launchers: the folder's, as it
                // is spelled; a game beside its own tools, a loader or a config exe: the game's)
                Func<string, string> prog = e => { try { return Path.GetFileNameWithoutExtension(e ?? ""); } catch { return ""; } };
                Func<string, bool> script = e => Regex.IsMatch(e ?? "", @"\.(bat|cmd|ps1|vbs|js|lnk|url)$", RegexOptions.IgnoreCase) || Regex.IsMatch(prog(e), @"^(cmd|powershell|pwsh|wscript|cscript|explorer)$", RegexOptions.IgnoreCase);
                var shared = g.Where(x => !script(x[2]) && prog(x[2]) != "").GroupBy(x => prog(x[2]), StringComparer.OrdinalIgnoreCase)
                              .Where(x => x.Select(y => y[1].Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count() > 1).OrderByDescending(x => x.Count()).FirstOrDefault();
                if (shared != null) name = shared.Key;
                else if (g.All(x => script(x[2]))) name = Path.GetFileName(Path.GetFullPath(g.First()[0].Trim()).TrimEnd('\\'));
                else name = (g.FirstOrDefault(x => !script(x[2]) && !Regex.IsMatch(prog(x[2]), @"loader|launcher|config|setup|settings|editor|tool", RegexOptions.IgnoreCase)) ?? g.First())[1];
            }
            Add(roots, g.First()[0], name);
        }
        catch { }   // (one odd entry never ends the list)
    }
    // Epic's install manifests
    static void EpicRoots(List<KeyValuePair<string, string>> roots)
    {
        try
        {
            var ser = new JavaScriptSerializer();
            string epic = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), @"Epic\EpicGamesLauncher\Data\Manifests");
            foreach (var f in Directory.GetFiles(epic, "*.item"))
                try   // (one manifest that can't be read skips only itself)
                {
                    var j = ser.Deserialize<Dictionary<string, object>>(File.ReadAllText(f));
                    object loc, name, cats, app, main;
                    if (j == null) continue;
                    // (an install that isn't a game, the Unreal editor and its tools, or a DLC, which names its game: none)
                    if (j.TryGetValue("AppCategories", out cats) && cats is System.Collections.IEnumerable && !(cats is string)
                        && !((System.Collections.IEnumerable)cats).Cast<object>().Any(x => "games".Equals(x as string, StringComparison.OrdinalIgnoreCase))) continue;
                    if (j.TryGetValue("MainGameAppName", out main) && main is string && (string)main != "" && j.TryGetValue("AppName", out app) && !string.Equals((string)main, app as string, StringComparison.OrdinalIgnoreCase)) continue;
                    if (j.TryGetValue("InstallLocation", out loc) && j.TryGetValue("DisplayName", out name)) Add(roots, loc as string, name as string);
                }
                catch { }
        }
        catch { }
    }
    // Blizzard, Riot, EA and Rockstar installs from the Uninstall keys, and the games beside a Riot install
    static void UninstallRoots(List<KeyValuePair<string, string>> roots)
    {
        var hives = new[] {
            new KeyValuePair<Microsoft.Win32.RegistryKey, string>(Microsoft.Win32.Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
            new KeyValuePair<Microsoft.Win32.RegistryKey, string>(Microsoft.Win32.Registry.LocalMachine, @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
            new KeyValuePair<Microsoft.Win32.RegistryKey, string>(Microsoft.Win32.Registry.CurrentUser, @"Software\Microsoft\Windows\CurrentVersion\Uninstall") };
        var riotParents = new HashSet<string>();
        foreach (var h in hives)
        {
            try
            {
                using (var k = h.Key.OpenSubKey(h.Value))
                {
                    if (k == null) continue;
                    foreach (var sub in k.GetSubKeyNames())
                    {
                        try
                        {
                            using (var e = k.OpenSubKey(sub))
                            {
                                string pub = e.GetValue("Publisher") as string ?? "", name = e.GetValue("DisplayName") as string ?? "", loc = e.GetValue("InstallLocation") as string ?? "";
                                if (!Regex.IsMatch(pub, @"^(Blizzard Entertainment|Riot Games|Electronic Arts|Rockstar Games)") || loc == "") continue;
                                if (pub.StartsWith("Riot"))
                                {
                                    try
                                    {
                                        string parent = Path.GetDirectoryName(loc.Replace('/', '\\').TrimEnd('\\'));
                                        if (parent != null && Path.GetFileName(parent).Equals("Riot Games", StringComparison.OrdinalIgnoreCase)) riotParents.Add(parent);
                                    }
                                    catch { }
                                }
                                if (Regex.IsMatch(name, @"Riot Client|Vanguard|Battle\.net|^EA app|^Origin|Launcher|Social Club", RegexOptions.IgnoreCase)) continue;
                                Add(roots, loc, name);
                            }
                        }
                        catch { }
                    }
                }
            }
            catch { }
        }
        foreach (var parent in riotParents)
        {
            try { foreach (var d in Directory.GetDirectories(parent)) { string n = Path.GetFileName(d); if (!Regex.IsMatch(n, "Riot Client|Vanguard", RegexOptions.IgnoreCase)) Add(roots, d, n); } }
            catch { }
        }
    }
    // GOG Galaxy, Ubisoft Connect and Rockstar list their games in the registry
    static void RegistryRoots(List<KeyValuePair<string, string>> roots)
    {
        foreach (var hk in new[] { @"SOFTWARE\WOW6432Node\GOG.com\Games", @"SOFTWARE\GOG.com\Games" })
            Each(hk, e => { if (string.IsNullOrEmpty(e.GetValue("dependsOn") as string)) Add(roots, e.GetValue("path") as string, e.GetValue("gameName") as string); });   // (a DLC names its game: dependsOn)
        Each(@"SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs", e => { string d = e.GetValue("InstallDir") as string; if (d != null) Add(roots, d, Path.GetFileName(d.Replace('/', '\\').TrimEnd('\\'))); });
        Each(@"SOFTWARE\WOW6432Node\Rockstar Games", e => { string n = Path.GetFileName(e.Name); if (!Regex.IsMatch(n, "Launcher|Social Club", RegexOptions.IgnoreCase)) Add(roots, e.GetValue("InstallFolder") as string, n); });
    }
    // Xbox / Game Pass installs go to an XboxGames folder on any drive
    static void XboxRoots(List<KeyValuePair<string, string>> roots)
    {
        try
        {
            foreach (var dr in DriveInfo.GetDrives())
            {
                if (dr.DriveType != DriveType.Fixed || !dr.IsReady) continue;
                string xg = Path.Combine(dr.RootDirectory.FullName, "XboxGames");
                if (Directory.Exists(xg)) foreach (var d in Directory.GetDirectories(xg)) Add(roots, d, Path.GetFileName(d));
            }
        }
        catch { }
    }
}
