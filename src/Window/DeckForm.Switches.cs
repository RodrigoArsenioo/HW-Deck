using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// the main window, continued: Accurate game fps, Start with Windows, and starting again after the page's browser died
partial class DeckForm
{
    // ---- Accurate game fps (Frames): Windows lets admins and the Performance Log Users group trace frames. On unless
    // turned off here. The installer puts the account installing in that group (Elevated, noted in HKLM\Software\<name>\
    // PerfLogUsers, so the uninstall takes back only what HW Deck gave); an account not in it yet gets in through one
    // Windows prompt when it turns this on. A new group counts from the next sign-in. Off stops the counting only: the
    // group stays until the uninstall (taking it back took a prompt of its own). An account already in the group (or HW
    // Deck run as admin) needs no prompt ----
    const string PerfLogUsers = "S-1-5-32-559";
    bool fpsBusy;
    // the account in the group as Windows has it now (the sign-in's token may be older)
    [DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr token, int cls, out int info, int len, out int ret);
    // this account is an admin's: unelevated, Windows gives an admin a limited token (TokenElevationType 3); elevated, or
    // with UAC off, the token is in Administrators
    static bool AdminAccount()
    {
        try
        {
            using (var me = System.Security.Principal.WindowsIdentity.GetCurrent())
            {
                int t, n;
                if (GetTokenInformation(me.Token, 18, out t, 4, out n) && t == 3) return true;
                return new System.Security.Principal.WindowsPrincipal(me).IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator);
            }
        }
        catch { return true; }   // (can't tell: no note)
    }
    static bool InPerfLogUsers()
    {
        try { return Elevated.InGroup(PerfLogUsers, System.Security.Principal.WindowsIdentity.GetCurrent().User); }
        catch { return false; }
    }
    // for the page: on (counting) | signin (allowed from the next sign-in) | denied | failed | off (not wanted)
    string FpsState()
    {
        if (src.Frames == null || !FpsWanted) return "off";
        if (src.Frames.On) return "on";
        return src.Frames.State == "denied" ? (InPerfLogUsers() ? "signin" : "denied") : "failed";
    }
    void SetGameFps(bool on)
    {
        var r = Msg("toast");
        if (src.Frames == null) { r["text"] = "Demo data: there is no game to count"; Post(r); SendSettings(fpsDone: true); return; }
        if (Brand.NoActions) { r["text"] = "Test copy: Accurate game fps isn't changed"; Post(r); SendSettings(fpsDone: true); return; }
        if (fpsBusy) { SendSettings(fpsDone: true); return; }
        settings["gameFps"] = on; SaveSettings();
        if (!on) { src.Frames.Stop(); r["text"] = "Accurate game fps is off"; Post(r); SendSettings(fpsDone: true); return; }
        // (a trace that runs proves only this sign-in's token: the group is what decides)
        src.Frames.Start();
        if (src.Frames.State == "failed" || InPerfLogUsers() || new System.Security.Principal.WindowsPrincipal(System.Security.Principal.WindowsIdentity.GetCurrent()).IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator))
        { r["text"] = FpsText(); Post(r); SendSettings(fpsDone: true); return; }
        // into the group: this exe, through one Windows prompt
        try
        {
            var proc = Elevated.Prompt("--admin-fps " + System.Security.Principal.WindowsIdentity.GetCurrent().User.Value);
            fpsBusy = true;
            Log("game fps on: group change asked");
            System.Threading.ThreadPool.QueueUserWorkItem(delegate
            {
                int code = -1;
                try { if (proc != null && proc.WaitForExit(60000)) code = proc.ExitCode; } catch { }
                Log("game fps on: " + code);
                Try(() => BeginInvoke((Action)(() =>
                {
                    fpsBusy = false;
                    var t = Msg("toast");
                    if (code != 0 && code != 3) { settings["gameFps"] = false; SaveSettings(); src.Frames.Stop(); }   // (the trace started to try it stops too)
                    t["text"] = code != 0 && code != 3 ? "Couldn't turn Accurate game fps on" + (code == -1 ? ": Windows didn't finish the change in time" : "") : FpsText();
                    Post(t); SendSettings(fpsDone: true);
                })));
            });
        }
        catch (Exception ex)
        {
            bool no = Elevated.Declined(ex);   // No in the Windows prompt
            settings["gameFps"] = false; SaveSettings(); src.Frames.Stop();
            if (!no) Log("game fps failed: " + ex.Message);
            r["text"] = no ? "Cancelled: Accurate game fps stays off" : "Couldn't change Accurate game fps: " + ex.Message;
            Post(r); SendSettings(fpsDone: true);
        }
    }
    string FpsText()
    {
        string st = FpsState();
        return st == "on" ? "Accurate game fps is on: " + Brand.Name + " counts the game's own frames" : st == "signin" ? "Almost: sign out of Windows and back in, and " + Brand.Name + " counts the game's own frames"
             : st == "denied" ? "Windows doesn't let this account count frames: turn this off and on to ask again" : "Couldn't start counting frames";
    }

    // ---- start with Windows: a Run entry for this exe, in the tray ----
    // on only when the entry starts this copy (after a move or a fresh unzip the old entry points elsewhere) and Task
    // Manager's Startup apps hasn't turned it off (StartupApproved: an odd first byte is disabled)
    const string ApprovedKey = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
    bool Autostart()
    {
        try
        {
            using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(RunKey))
            {
                string v = k != null ? k.GetValue(runName) as string : null;
                if (v == null || v.IndexOf(Application.ExecutablePath, StringComparison.OrdinalIgnoreCase) < 0) return false;
            }
            using (var a = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(ApprovedKey))
            {
                var b = a != null ? a.GetValue(runName) as byte[] : null;
                return b == null || b.Length == 0 || (b[0] & 1) == 0;
            }
        }
        catch { return false; }
    }
    public static int Relaunches, GpuRelaunches;   // the page's browser died / its GPU process died and this copy was started again: how many times in a row, each counted on its own (one shared count took GPU starts after a driver update for a browser that keeps closing)
    static bool RelaunchRecent() { return (DateTime.Now - Process.GetCurrentProcess().StartTime).TotalMinutes < 10; }
    int NextRelaunch(bool gpu) { return RelaunchRecent() ? (gpu ? GpuRelaunches : Relaunches) + 1 : 1; }
    // a new copy that waits for this one to save and quit, and comes back as the window is now
    // (and for the page's browser too: one still closing would be joined by the new copy's page, GPU state and all)
    void Relaunch(int next, bool gpu)
    {
        int other = RelaunchRecent() ? (gpu ? Relaunches : GpuRelaunches) : 0;   // (the other tally carried on while it is recent)
        Process.Start(Application.ExecutablePath, RestartArgs() + " --after " + Process.GetCurrentProcess().Id + (browserPid != 0 ? " --after-browser " + browserPid : "") + " --relaunch " + (gpu ? other : next) + " --gpu-relaunch " + (gpu ? next : other) + (Visible && !IsIconic(Handle) ? "" : " -min"));
        ArmExitWatch();   // (the new copy is on its way: this one won't keep it waiting, wherever its quit gets stuck)
        exiting = true; tray.Visible = false; Application.Exit();
    }
    uint browserPid;   // the page's WebView2 browser process
    bool gpuLost, gpuWaitLogged; int gpuLostAt;   // the page's GPU process died (ProcessFailed), at this TickCount
    // the new start for a lost GPU process: 30 s after the last loss (a driver install can take it down more than once);
    // a start that shows the window waits while a game or another full-screen app is in front (a new window can take
    // the focus); after two starts within minutes the next one waits until this copy has run 10 minutes
    bool MaybeGpuRestart()
    {
        if (!gpuLost || exiting || ending || asleep || unchecked(Environment.TickCount - gpuLostAt) < 30000) return false;
        if (Visible && !IsIconic(Handle) && (gameFront || FullScreenInFront())) return false;
        int next = NextRelaunch(true);
        if (next > 2) { if (!gpuWaitLogged) Log("the page's GPU process keeps closing: starting again once this copy has run 10 minutes"); gpuWaitLogged = true; return false; }
        gpuLost = false;
        Log("starting again: the page's GPU process closed");
        if (!Try(() => Relaunch(next, true))) Log("starting again failed");
        return exiting;
    }
    [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
    static bool FullScreenInFront() { int q; return SHQueryUserNotificationState(out q) == 0 && (q == 2 || q == 3 || q == 4 || q == 7); }   // (busy: full screen, D3D full screen, presentation mode, a full-screen store app)
    public static readonly List<string> OtherArgs = new List<string>();   // what Main didn't know: a build's own switches
    string RestartArgs()
    {
        // a trailing backslash before the closing quote would escape it
        Func<string, string> q = a => a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0 ? a : "\"" + a.Replace("\"", "\\\"") + (a.EndsWith("\\") ? "\\" : "") + "\"";
        return ((customData ? "--data \"" + (dataDir.EndsWith("\\") ? dataDir + "\\" : dataDir) + "\"" : "") + (fake ? " --fake " + src.Inner.Readings.Count : "") +
                string.Concat(OtherArgs.Select(a => " " + q(a)))).Trim();
    }
    void SetAutostart(bool on)
    {
        if (Brand.NoActions) { Toast("Test copy: Start with Windows isn't changed"); return; }
        try
        {
            using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(RunKey))
            {
                if (on) k.SetValue(runName, "\"" + Application.ExecutablePath + "\" -min " + RestartArgs());
                else k.DeleteValue(runName, false);
            }
            // turned on here, it starts again even if Task Manager had it off (no approval entry: on)
            using (var a = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(ApprovedKey, true))
                if (a != null) a.DeleteValue(runName, false);
        }
        catch (Exception ex) { Log("autostart failed: " + ex.Message); Toast("Couldn't change Start with Windows"); }
    }
}
