using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows.Forms;

// the main window, continued: the new version check and the one-click update
partial class DeckForm
{
    // ---- new version check: as soon as the app starts, then once a day while it runs, asks GitHub for the latest
    // release; nothing else is sent. No answer (no network yet, as at sign-in): again in 2 minutes, 3 times, then hourly ----
    const string ReleasesApi = "https://api.github.com/repos/RodrigoArsenioo/HW-Deck/releases/latest";
    // (a --fake copy with HWDECK_UPDTEST=<base url> checks <base>/latest instead; the real app never)
    string UpdTest { get { if (!fake) return null; var u = Environment.GetEnvironmentVariable("HWDECK_UPDTEST"); return string.IsNullOrEmpty(u) ? null : u.TrimEnd('/'); } }
    const string ReleasesPage = "https://github.com/RodrigoArsenioo/HW-Deck/releases/";
    long updNext;
    int updMissed;
    volatile bool updBusy, updLogged;
    bool updAsked;   // (Settings' check now: the page gets how it went, updDone)
    bool UpdatesOn() { return Brand.Updates && !settingsHeld && (!settings.ContainsKey("updates") || !false.Equals(settings["updates"])); }   // (held: maybe turned off, so off)
    static int[] Ver(string s)
    {
        var m = Regex.Match(s ?? "", @"^v?(\d+)\.(\d+)\.(\d+)$");
        return m.Success ? new[] { int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value), int.Parse(m.Groups[3].Value) } : null;
    }
    // the oldest version started in app.log and app.log.old ("  start 2.4.1 (pid ..."): where this install began, or the
    // oldest it went back to; null: none
    static string OldestStartIn(string appLog)
    {
        string low = null;
        foreach (var f in new[] { appLog + ".old", appLog })
        {
            try
            {
                if (!File.Exists(f)) continue;
                foreach (var l in File.ReadLines(f))
                {
                    int i = l.IndexOf("  start ", StringComparison.Ordinal); if (i <= 0) continue;
                    string v = l.Substring(i + 8).Split(' ')[0];
                    if (Ver(v) != null && (low == null || Newer(low, v))) low = v;
                }
            }
            catch { }
        }
        return low;
    }
    static bool Newer(string a, string b)
    {
        int[] x = Ver(a), y = Ver(b);
        if (x == null || y == null) return false;
        for (int i = 0; i < 3; i++) if (x[i] != y[i]) return x[i] > y[i];
        return false;
    }
    void MaybeCheckUpdate(long now)
    {
        if (updBusy) return;
        if ((fake && UpdTest == null) || !UpdatesOn()) { if (updAsked) { updAsked = false; Post(new Dictionary<string, object> { { "t", "updDone" }, { "ok", false }, { "why", fake ? "test" : "off" } }); } return; }
        if (updNext == 0) updNext = now;   // (a start, or checks just turned on: now)
        if (now < updNext) return;
        updBusy = true;
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            string tag = null, url = null;
            bool answered = false;
            try
            {
                Net.UseTls12();
                var req = (HttpWebRequest)WebRequest.Create(UpdTest != null ? UpdTest + "/latest" : ReleasesApi);
                req.UserAgent = "HWDeck/" + AppInfo.Version; req.Accept = "application/vnd.github+json"; req.Timeout = 15000; req.ReadWriteTimeout = 15000;
                using (var resp = (HttpWebResponse)req.GetResponse())
                using (var rd = new StreamReader(resp.GetResponseStream(), Encoding.UTF8))
                {
                    answered = true;
                    var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(rd.ReadToEnd());
                    tag = d != null && d.ContainsKey("tag_name") ? d["tag_name"] as string : null;
                    url = d != null && d.ContainsKey("html_url") ? d["html_url"] as string : null;
                }
            }
            catch (WebException ex) { answered = ex.Response != null; if (!updLogged) Log("update check failed: " + ex.Message); updLogged = true; }
            catch (Exception ex) { if (!updLogged) Log("update check failed: " + ex.Message); updLogged = true; }
            Try(() => BeginInvoke((Action)(() =>
            {
                updBusy = false;
                bool asked = updAsked; updAsked = false;
                long t = Source.Unix();
                if (!answered) { updNext = t + (++updMissed <= 3 ? 120 : 3600); if (asked) Post(new Dictionary<string, object> { { "t", "updDone" }, { "ok", false }, { "why", "offline" } }); return; }   // offline
                updNext = t + (Ver(tag) != null ? 86400 : 3600); updLogged = false; updMissed = 0;   // (no version in the answer, GitHub's rate limit: in an hour)
                if (Ver(tag) != null)
                {
                    settings["updLatest"] = tag.TrimStart('v');
                    settings["updUrl"] = url != null && url.StartsWith(ReleasesPage, StringComparison.Ordinal) ? url : ReleasesPage + "latest";
                }
                SaveSettings();
                SendSettings();
                if (asked) Post(new Dictionary<string, object> { { "t", "updDone" }, { "ok", Ver(tag) != null }, { "latest", Ver(tag) != null ? tag.TrimStart('v') : null }, { "why", Ver(tag) != null ? "" : "answer" } });
            })));
        });
    }
    // ---- one-click update (an msi install only): the newest release's installer, checked against its SHA256SUMS.txt and
    // held open from then on, so nothing can change it, then msiexec started from here (it asks for permission, as for
    // Program Files). Once Windows said yes the installer closes HW Deck itself (util:CloseApplication in
    // installer\HWDeck.wxs) and, asked to (HWDECKRESTART), starts it again when it is done, without admin rights; a No, or an install that
    // couldn't start, comes back here (with msiexec's exit code when it ran). No script in between (Windows Defender takes a hidden
    // PowerShell one for malware). A zip copy, or anything else, gets the releases page instead ----
    bool updating;
    // the msi's install folder when this exe is the one installed there (HKLM\Software\<name>\InstallFolder), else null
    static string Installed()
    {
        try
        {
            using (var k = Microsoft.Win32.RegistryKey.OpenBaseKey(Microsoft.Win32.RegistryHive.LocalMachine, Microsoft.Win32.RegistryView.Registry64).OpenSubKey(@"Software\" + Brand.Name))
            {
                string f = k != null ? k.GetValue("InstallFolder") as string : null;
                return !string.IsNullOrEmpty(f) && string.Equals(Path.GetFullPath(Path.Combine(f, Path.GetFileName(Application.ExecutablePath))), Path.GetFullPath(Application.ExecutablePath), StringComparison.OrdinalIgnoreCase) ? f : null;
            }
        }
        catch { return null; }
    }
    void UpdateNow()
    {
        if (UpdTest != null) { Log("update now: refused in an update test copy"); Toast("Test copy: no update"); return; }   // (never a download, a browser or msiexec there)
        if (fake || Brand.NoActions || Installed() == null) { OpenRelease(); return; }
        if (updating) return;
        updating = true;
        Toast("Downloading the new HW Deck...");
        // (a thread of its own, in the background: the installer's start waits at the Windows prompt, and a HW Deck quit
        // meanwhile has to be able to end. From a pool thread .NET would start through the shell on a thread it makes
        // itself, one the process waits for)
        var worker = new System.Threading.Thread(delegate()
        {
            string msi = null, err = null, dir = null;
            FileStream held = null;
            try
            {
                Net.UseTls12();
                dir = Path.Combine(Path.GetTempPath(), "hwdeck-update-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(dir);
                using (var wc = new WebClient())
                {
                    wc.Headers[HttpRequestHeader.UserAgent] = "HWDeck/" + AppInfo.Version;
                    string sums = wc.DownloadString(ReleasesPage + "latest/download/SHA256SUMS.txt");
                    var m = Regex.Match(sums, @"(?m)^([0-9a-fA-F]{64})\s+(HWDeck-([\d.]+)\.msi)\s*$");
                    if (!m.Success) throw new Exception("the latest release has no installer");
                    // ("latest" can change after the check that showed the button: never an older or the same version)
                    if (!Newer(m.Groups[3].Value, AppInfo.Version)) throw new Exception("the latest release (" + m.Groups[3].Value + ") isn't newer than this one");
                    msi = Path.Combine(dir, m.Groups[2].Value);
                    wc.DownloadFile(ReleasesPage + "latest/download/" + m.Groups[2].Value, msi);
                    // (held from here: read, never written, by anyone else. An antivirus looks at a new installer as it
                    // lands and may hold it a moment: tried again for 10 s)
                    for (int i = 0; held == null; i++)
                        try { held = new FileStream(msi, FileMode.Open, FileAccess.Read, FileShare.Read); }
                        catch (IOException) { if (i >= 19) throw; System.Threading.Thread.Sleep(500); }
                        catch (UnauthorizedAccessException) { if (i >= 19) throw; System.Threading.Thread.Sleep(500); }
                    string hash;
                    using (var sha = System.Security.Cryptography.SHA256.Create()) hash = BitConverter.ToString(sha.ComputeHash(held)).Replace("-", "");
                    if (!hash.Equals(m.Groups[1].Value, StringComparison.OrdinalIgnoreCase)) throw new Exception("the download doesn't match its published checksum");
                }
            }
            catch (Exception ex) { Log("update failed: " + ex.Message); err = ex is System.Net.WebException ? "no connection to GitHub, or the release isn't there" : ex is IOException || ex is UnauthorizedAccessException ? "a file it needs can't be written now" : ex.Message; }
            if (err != null)
            {
                if (held != null) held.Dispose(); if (dir != null) try { Directory.Delete(dir, true); } catch { }   // (a partial or wrong download goes too)
                Try(() => BeginInvoke((Action)(() => { updating = false; Toast("Couldn't update: " + err); })));
                return;
            }
            // the installer, started from this thread (with a Windows prompt of its own, the start only comes back at the
            // answer: the window keeps running meanwhile). On an admin's account where HW Deck isn't running as admin (the
            // usual one), Windows Installer itself is started as admin: the one Windows prompt then names Windows Installer
            // and its publisher, Microsoft, with this installer's file under "Show more details". Started as the account,
            // the installer asks by itself, and that prompt names the file alone, from an unknown publisher (it isn't
            // signed). Any other account: as the account (its prompt asks for an admin's password; started as that admin,
            // the install would be that admin's). A No is Win32Exception 1223
            Process p = null; string bad = null; int code = -1;
            bool asAdmin = Elevated.LimitedAdmin();
            Elevated.SetUpdateFrom(AppInfo.Version);   // (for the copy the installer starts when it is done: see UpdateMarker)
            AllowSetForegroundWindow(-1);   // (the installer's window and the Windows prompt may take the front)
            for (int go = 0; ; go++)
            {
                p = null;
                try
                {
                    var si = new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "msiexec.exe"), "/i \"" + msi + "\" /passive /norestart HWDECKRESTART=1") { UseShellExecute = false };
                    if (asAdmin) { si.UseShellExecute = true; si.Verb = "runas"; }
                    p = Process.Start(si);
                }
                catch (Exception ex)
                {
                    bool no = Elevated.Declined(ex);
                    Log(no ? "update: No in the Windows prompt" : "update failed: " + ex.Message);
                    bad = no ? UpdateText(1602) : "Couldn't update: the installer didn't start";
                }
                if (p == null && bad == null) bad = "Couldn't update: the installer didn't start";
                if (bad != null)
                {
                    Elevated.SetUpdateFrom(null); held.Dispose(); try { Directory.Delete(dir, true); } catch { }
                    Try(() => BeginInvoke((Action)(() => { updating = false; Toast(bad); })));
                    return;
                }
                if (go == 0)
                {
                    Log("update: installing " + Path.GetFileName(msi) + (asAdmin ? " (Windows Installer started as admin)" : ""));
                    Try(() => BeginInvoke((Action)(() => { Toast(Elevated.InstalledFolder() != null ? "Installing the update: HW Deck closes and opens again" : "Installing the update: HW Deck closes. Open it again from the Start menu when it is done"); })));
                }
                // still here when msiexec is done: a No in the installer's own Windows prompt, or an install that didn't go
                // (once Windows said yes, the installer closes this copy first)
                code = -1;
                try { p.WaitForExit(); code = p.ExitCode; } catch { }
                // (as admin, Windows Installer runs in the account's other sign-in session, which has none of the drive
                // letters made in this one (subst, a network drive): a download folder on such a drive can't be opened
                // there, 1619 or 1620. Then once more as the account)
                if (asAdmin && (code == 1619 || code == 1620)) { Log("update: Windows Installer as admin couldn't open the download (" + code + "), started again as the account"); asAdmin = false; continue; }
                break;
            }
            Elevated.SetUpdateFrom(null);
            Try(() => BeginInvoke((Action)(() =>
            {
                updating = false; held.Dispose(); Try(() => Directory.Delete(dir, true));
                Log("update: the installer ended with " + code);
                Toast(code == 0 ? "The update is in: quit " + Brand.Name + " from its tray icon and start it again" : UpdateText(code));
            })));
        });
        worker.IsBackground = true; worker.SetApartmentState(System.Threading.ApartmentState.STA); worker.Start();
    }
    // a start after Update now: the installer starts HW Deck through the Windows shell, which passes no arguments, so the
    // copy that asked for the update left the version it had (HKCU UpdateFrom). This one is newer when the update went in.
    // Only the installed copy takes the note (never one next to it, on another data folder or from a zip), and a note
    // that can't be read (it is the account's own to write) is no note
    public static void UpdateMarker()
    {
        try
        {
            if (Installed() == null) return;
            string from = Elevated.TakeUpdateFrom();
            if (from == null || UpdateResult != int.MinValue) return;
            UpdateResult = Newer(AppInfo.Version, from) ? 0 : -3;
        }
        catch { }
    }
    // an update's leftovers (the installer closed HW Deck while it held the download): gone at the next start
    public static void UpdateLeftovers()
    {
        try
        {
            foreach (var d in Directory.GetDirectories(Path.GetTempPath(), "hwdeck-update-*"))
                try { if (DateTime.UtcNow - Directory.GetLastWriteTimeUtc(d) > TimeSpan.FromMinutes(5)) Directory.Delete(d, true); } catch { }
        }
        catch { }
    }
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
    // started again by the installer (or by an older HW Deck's update script) with msiexec's exit code: what the user is told once the window is up
    public static int UpdateResult = int.MinValue;   // (none: an ordinary start)
    static string UpdateNote()
    {
        int c = UpdateResult;
        if (c == int.MinValue) return null;
        return c == 0 ? Brand.Name + " is updated to " + AppInfo.Version : c == 3010 || c == 1641 ? Brand.Name + " is updated to " + AppInfo.Version + ". Windows needs a restart to finish it" : UpdateText(c);
    }
    // an install that didn't go (or not all the way)
    static string UpdateText(int c)
    {
        return c == 1602 || c == 1625 ? "The update was cancelled, so this is still " + AppInfo.Version
             : c == 1618 ? "The update didn't install: another installation was running. Try Update now again in a minute"
             : c == -2 ? "The update didn't install: the downloaded installer changed before it could run"
             : c == -3 ? "The update didn't install, so this is still " + AppInfo.Version + ". Try Update now again, or get it from the releases page"
             : c == 3010 || c == 1641 ? "The update is in: Windows needs a restart to finish it"
             : "The update didn't install (installer code " + c + "). Try Update now again, or get it from the releases page";
    }
    void OpenRelease()
    {
        string u = settings.ContainsKey("updUrl") ? settings["updUrl"] as string : null;
        if (u == null || !u.StartsWith(ReleasesPage, StringComparison.Ordinal) || u.IndexOf('"') >= 0) u = ReleasesPage + "latest";
        Try(() => Process.Start(u));
    }
}
