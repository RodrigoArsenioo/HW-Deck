using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

// the main window, continued: HWiNFO restarted, started after a sign in, and Keep HWiNFO sharing
partial class DeckForm
{
    // ---- HWiNFO: remember where it runs from, so a restart (free HWiNFO turns shared memory off after 12 h) can start it again ----
    int hwinfoPid; bool hwOther;   // (the HWiNFO the last look found: while it runs, it alone is checked; hwOther: it runs in another account's sign in, this one's own goes first)
    static readonly int Session = System.Diagnostics.Process.GetCurrentProcess().SessionId;
    static int SessionOf(int pid) { try { using (var p = System.Diagnostics.Process.GetProcessById(pid)) return p.SessionId; } catch { return Session; } }
    int hwState = -1;   // (what that look found: 0 no HWiNFO on this PC, 1 one that is closed, 2 one that runs; the page's words and its button go by it)
    static bool IsHwinfo(string path) { return Elevated.HwinfoExe(path); }
    // (where it last ran from, while it is still there. None open, that one a copy in a folder of its own, and one installed since it was opened: the installed one)
    string HwPath()
    {
        string h = settings.ContainsKey("hwinfo") ? settings["hwinfo"] as string : null, f; if (h == null || !IsHwinfo(h) || !File.Exists(h)) return null;
        return hwState == 1 && settings.ContainsKey("hwinfoOnly") && true.Equals(settings["hwinfoOnly"]) && !Elevated.Standard(h) && (f = Elevated.FindHwinfo()) != null ? f : h;
    }
    void RememberHwinfo()
    {
        try
        {
            if (HwTest != null) { hwState = (int)HwT("state", 1); if (hwState == 2) HwSeen(); return; }
            var devices = Procs.Devices(); bool fresh = false;
            int had = hwinfoPid; string path = hwinfoPid > 0 && !hwOther ? Procs.ImagePath(hwinfoPid, devices) : null;
            if (!IsHwinfo(path))
            {
                hwinfoPid = 0; path = null; hwOther = false;
                foreach (int pid in Procs.Pids())
                {
                    string p = Procs.ImagePath(pid, devices); if (!IsHwinfo(p)) continue;
                    bool o = SessionOf(pid) != Session; if (o && path != null) continue;
                    hwinfoPid = pid; path = p; hwOther = o; if (!o) break;
                }
                fresh = hwinfoPid != had;
            }
            hwState = path != null ? 2 : HwPath() != null || Elevated.FindHwinfo() != null ? 1 : 0;
            if (path == null) return;
            if (!hwOther) HwSeen();
            else if (HwPath() != null || Elevated.FindHwinfo() != null) return;   // (another account's: remembered only where this one has none)
            // (hwinfoOnly: no installed one was there as this one was opened. One that comes later is the one to start, see HwPath)
            bool same = settings.ContainsKey("hwinfo") && path.Equals(settings["hwinfo"] as string, StringComparison.OrdinalIgnoreCase), was = settings.ContainsKey("hwinfoOnly") && true.Equals(settings["hwinfoOnly"]), only = fresh ? !Elevated.Standard(path) && Elevated.FindHwinfo() == null : was;
            if (same && only == was) return;
            settings["hwinfo"] = path; settings["hwinfoOnly"] = only; SaveSettings(); if (!same) SendSettings();
        }
        catch { }
    }
    // Restart HWiNFO (Settings, the setup screen, the stale banner): this copy's HWiNFO task does it with no Windows prompt
    // (the installer made it, see Elevated); without one, or for an HWiNFO outside its installer's folder, this exe as admin
    // through one Windows prompt. What a restart does: Elevated.Restart
    // (from: who asked, 'p' the page, 't' the tray's menu, answered in a balloon while the window is away, 'f' a phone:
    // never a Windows question on this screen, where nobody may be)
    char restartFrom = 'p';
    void RestartHwinfo(char from = 'p')
    {
        var r = Msg("toast");
        if (fake) { r["text"] = "Demo data: there is no HWiNFO to restart"; Post(r); Restarted(-3); return; }
        if (Brand.NoActions && HwTest == null) { r["text"] = "Test copy: HWiNFO isn't restarted"; Post(r); Restarted(-3); return; }
        if (restarting) { if (from != 'f') { restartFrom = from; hwAutoOver = true; } r["text"] = "HWiNFO is restarting already"; Post(r); return; }   // (the page's button keeps turning)
        restartFrom = from;
        RememberHwinfo();   // (one opened, or moved, in the last minute counts too)
        string exe = HwPath();
        // (none where a restart looks either: said now, without a Windows prompt for nothing)
        if (exe == null && Elevated.FindHwinfo() == null && HwTest == null)
        { Log("hwinfo restart: not found"); Restarted(3, SayRestart(3)); return; }
        restarting = true;
        Log("hwinfo restart asked");
        r["text"] = (hwState == 2 ? "Restarting" : "Starting") + " HWiNFO, this can take half a minute"; r["ms"] = 30000; Post(r);   // (until its answer takes its place)
        hwAutoOver = true;   // (asked for: however it goes, none is started by itself after it)
        AskTask(exe, false);
    }
    // (start: only where none runs by then)
    void AskTask(string exe, bool start)
    {
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            int code = exe == null || Elevated.Standard(exe) || HwTest != null ? TaskRestart(start) : -9;   // (an HWiNFO the user put somewhere else: the prompt's way, which starts that one)
            if (code != -9) Log("hwinfo restart by the task: " + code);
            // (no task to ask, or one that can't: an HWiNFO outside its installer's folder, an account without admin rights)
            // (asked on a phone, and then here too while it was tried: Windows may ask here. Started by itself after a
            // sign in: never a Windows question nobody asked for)
            if (code == -9 || code == 6 || code == 7) Try(() => BeginInvoke((Action)(() => { if (restartFrom == 'f') RestartDone(-4); else if (restartFrom == 'a' || HwTest != null) RestartDone(code); else PromptRestart(exe); })));
            else Try(() => BeginInvoke((Action)(() => RestartDone(code))));
        });
    }
    // ---- HWiNFO closed after you signed in to Windows (the PC was restarted): started again, once, through the HWiNFO
    // task, so Windows asks nothing. Only with Keep HWiNFO sharing on, and only where one ran beside this before
    // (hwinfoSeen, the sign in it last ran in): the first time on a PC is the setup screen's button, and one closed by
    // hand while this ran stays closed until the next sign in. One that Windows starts by itself (HWiNFO's own Auto
    // Start) gets 3 minutes to come first; and never while a game or another full-screen app is in front ----
    readonly int upFrom = Environment.TickCount;
    long signIn = -1, hwAutoAt; int hwAutoTries; bool hwAutoOver; bool? hwOwn;
    void HwSeen()   // (it runs now)
    {
        long si = SignIn();
        if (si == 0 || si == HwSeenAt()) return;
        settings["hwinfoSeen"] = si; SaveSettings();
    }
    long HwSeenAt() { try { return settings.ContainsKey("hwinfoSeen") ? Convert.ToInt64(settings["hwinfoSeen"]) : 0; } catch { return 0; } }
    void StartAfterSignIn(long now)
    {
        if (hwAutoOver || restarting || hwState < 0 || settingsHeld || (Brand.NoActions && HwTest == null)) return;
        if (hwState == 2 && hwOther) return;   // (another account's: it may go with that one's sign out)
        long si = SignIn(), seen = HwSeenAt();
        if (hwState != 1 || si == 0 || seen == 0 || (seen == si && hwAutoTries == 0)) { hwAutoOver = true; return; }
        int up = unchecked(Environment.TickCount - upFrom) / 1000;
        if (up < 8 || gameFront || (FullScreenInFront() && GetForegroundWindow() != Handle)) return;   // (what runs is still coming up; it takes the focus for a moment as it starts)
        if (hwOwn == null) hwOwn = HwTest != null ? HwT("own", 0) == 1 : OwnStart();
        if (up < (hwOwn == true ? 180 : 20)) return;   // (since this copy opened: the PC's clock may be put right after the sign in)
        if (hwAutoTries > 0 && now - hwAutoAt < 60 && now >= hwAutoAt) return;
        string exe = HwPath() ?? Elevated.FindHwinfo();
        if (HwTest != null ? HwT("keep", 1) != 1 : exe == null || !Elevated.Standard(exe) || Elevated.KeepOff() || KeepTaskVersion() < Elevated.TaskVersion || !AdminAccount() || !Elevated.NetConfigClean()) { hwAutoOver = true; return; }
        hwAutoAt = now; hwAutoTries++; HwSeen(); restarting = true; restartFrom = 'a';   // (noted as it is asked: this HW Deck may be closed before the answer)
        Log("hwinfo closed after the sign in: starting it");
        AskTask(exe, true);
    }
    // when this session's user signed in to Windows (unix s; an unlock or a remote visit doesn't change it; 0: Windows doesn't say)
    [DllImport("wtsapi32.dll", CharSet = CharSet.Unicode)] static extern bool WTSQuerySessionInformationW(IntPtr server, int session, int what, out IntPtr buf, out int len);
    [DllImport("wtsapi32.dll")] static extern void WTSFreeMemory(IntPtr p);
    long SignIn()
    {
        if (HwTest != null) return HwT("signin", 0);
        if (signIn >= 0) return signIn;
        signIn = 0; IntPtr b; int n;
        try
        {
            if (!WTSQuerySessionInformationW(IntPtr.Zero, -1, 24 /*WTSSessionInfo*/, out b, out n)) return 0;
            try { long t = n >= 216 ? Marshal.ReadInt64(b, 200) : 0; if (t > 0) signIn = Math.Max(0, t / 10000000 - 11644473600); }   // (WTSINFOW's LogonTime, a FILETIME)
            finally { WTSFreeMemory(b); }
        }
        catch { }
        return signIn;
    }
    // HWiNFO started by Windows itself at a sign in: its own Auto Start (a task), a Run entry, or a shortcut in Startup
    static bool OwnStart()
    {
        var re = new Regex(@"HWiNFO[^\\/""<>]*\.exe", RegexOptions.IgnoreCase);
        try
        {
            object s = Activator.CreateInstance(Type.GetTypeFromProgID("Schedule.Service"));
            try
            {
                Elevated.Com(s, "Connect", Elevated.Call);
                object l = Elevated.Com(Elevated.Com(s, "GetFolder", Elevated.Call, "\\"), "GetTasks", Elevated.Call, 0);
                for (int i = 1, n = Convert.ToInt32(Elevated.Com(l, "Count", Elevated.Get)); i <= n; i++)
                    try
                    {
                        object t = Elevated.Com(l, "Item", Elevated.Get, i); string x = Elevated.Com(t, "Xml", Elevated.Get) as string ?? "";
                        if (true.Equals(Elevated.Com(t, "Enabled", Elevated.Get)) && re.IsMatch(x) && Regex.IsMatch(x, "<(Logon|Boot)Trigger")) return true;
                    }
                    catch { }
            }
            finally { Marshal.ReleaseComObject(s); }
        }
        catch { }
        foreach (var root in new[] { Microsoft.Win32.Registry.CurrentUser, Microsoft.Win32.Registry.LocalMachine })
            foreach (var key in new[] { RunKey, @"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run" })
                try { using (var k = root.OpenSubKey(key)) if (k != null) foreach (var n in k.GetValueNames()) if (re.IsMatch(k.GetValue(n) as string ?? "")) return true; } catch { }
        foreach (var f in new[] { Environment.SpecialFolder.Startup, Environment.SpecialFolder.CommonStartup })
            try { if (Directory.GetFiles(Environment.GetFolderPath(f), "*HWiNFO*").Length > 0) return true; } catch { }
        return false;
    }
    // a TEST copy's made-up HWiNFO (a folder of small files, HWDECK_HWTEST): how it stands (state), the sign in, the
    // switch, its own start, and what the task answers; what was asked of the task goes into its file asked
    static string HwTest { get { return Brand.NoActions ? Environment.GetEnvironmentVariable("HWDECK_HWTEST") : null; } }
    static long HwT(string n, long none) { long v; try { return long.TryParse(File.ReadAllText(Path.Combine(HwTest, n)).Trim(), out v) ? v : none; } catch { return none; } }
    // Restart HWiNFO through the task: the ask goes into this account's registry (only "now": what is restarted, and
    // how, is the task's own), the task is started, and its answer comes back the same way. -9: no task of this copy's
    // for this account, or Windows wouldn't start it; -1: no answer in time
    int TaskRestart(bool start)
    {
        if (HwTest != null)
        {
            try { File.AppendAllText(Path.Combine(HwTest, "asked"), start ? "start\n" : "restart\n"); } catch { }
            System.Threading.Thread.Sleep(1500); int a = (int)HwT("code", 0);
            if (a == 0 || a == 5) try { File.WriteAllText(Path.Combine(HwTest, "state"), "2"); } catch { }
            return a;
        }
        if (KeepTaskVersion() < Elevated.TaskVersion || !Elevated.NetConfigClean()) return -9;
        long t = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Elevated.Key)) { string v = t.ToString(System.Globalization.CultureInfo.InvariantCulture); if (start) k.SetValue("StartOnly", v); else k.DeleteValue("StartOnly", false); k.SetValue("RestartAsked", v); } }
        catch { return -9; }
        if (!Elevated.StartTask()) return -9;
        int quiet = 0; bool again = false;
        for (int i = 0; i < 450; i++)
        {
            System.Threading.Thread.Sleep(200);
            int c; if (Elevated.Answered(t, out c)) return c;
            // (Windows took the start, but 8 s on nothing took the ask and the task isn't running: an antivirus or a
            // company's rule stops it. Once more, then the prompt's way)
            if (++quiet < 40 || quiet % 5 != 0 || Elevated.Taken(t) || Elevated.TaskRuns()) continue;
            if (Elevated.Answered(t, out c)) return c;
            if (again || !Elevated.StartTask()) { Elevated.DropAsk(); return -9; }
            again = true; quiet = 0;
        }
        return -1;
    }
    // this exe as admin, through one Windows prompt
    void PromptRestart(string exe)
    {
        try
        {
            var proc = Elevated.Prompt("--admin-restart " + Elevated.Arg(exe ?? ""));
            Log("hwinfo restart: through the Windows prompt");
            System.Threading.ThreadPool.QueueUserWorkItem(delegate
            {
                int code = -1;
                try { if (proc != null && proc.WaitForExit(90000)) code = proc.ExitCode; } catch { }
                Try(() => BeginInvoke((Action)(() => RestartDone(code))));
            });
        }
        catch (Exception ex)
        {
            restarting = false;
            var t = Msg("toast");
            if (Elevated.Declined(ex)) { Restarted(-2, SayRestart(-2)); return; }   // No in the Windows prompt
            Log("hwinfo restart failed: " + ex.Message); t["text"] = "Couldn't restart HWiNFO: " + ex.Message; Post(t); Restarted(-1, (string)t["text"]);
            if (restartFrom == 't' && !(pageReady && Visible && !IsIconic(Handle))) Try(() => tray.ShowBalloonTip(6000, Brand.Name, (string)t["text"], System.Windows.Forms.ToolTipIcon.None));
        }
    }
    void RestartDone(int code)
    {
        restarting = false;
        Log("hwinfo restart: " + code);
        if (code >= 0 && HwSeenAt() != 0) HwSeen();   // (this sign in had its restart, whoever asked)
        RememberHwinfo(); SendSettings();   // (the note under Keep HWiNFO sharing may be gone, or new)
        if (restartFrom == 'a')
        {
            // (its one try for this sign in; only one Windows wouldn't start is tried again, twice)
            if (code != -9 || hwAutoTries > 2) hwAutoOver = true;
            if (code <= 0 || code == 6 || code == 7) { Restarted(code); return; }   // (nobody asked: the numbers come, or the page's button stays)
        }
        Restarted(code, SayRestart(code));
    }
    // how it went: the page's toast, and a balloon for the tray's menu while the window is away
    string SayRestart(int code)
    {
        var t = Msg("toast");
        string s = code == 0 ? "HWiNFO is back and sharing. It runs next to the clock"
                 : code == 1 ? "HWiNFO didn't start. Open it yourself from the Start menu"
                 : code == 2 ? "HWiNFO is back, but its settings file couldn't be changed: tick Shared Memory Support in its Main Settings"
                 : code == 3 ? "HWiNFO isn't on this PC, or it was never opened here. Get it from hwinfo.com, or open yours once"
                 : code == 4 ? Brand.Name + " couldn't confirm that this HWiNFO comes from its maker (REALiX). Get the newest one from hwinfo.com"
                 : code == 5 ? "HWiNFO is open, but sends nothing yet. Give it a minute. Still nothing? Click its icon next to the clock: it may be asking something"
                 : code == -2 ? "HWiNFO restart cancelled"
                 : code == -4 ? "Only the PC itself can restart this HWiNFO: Windows asks there first"
                 : "No answer from the HWiNFO restart. Look if HWiNFO is open, or try again";
        t["text"] = s; if (s.Length > 90) t["ms"] = 9000;
        if (code != 0) t["hw"] = true;   // (the setup screen says it itself, where the button is)
        Post(t);
        if (restartFrom == 't' && !(pageReady && Visible && !IsIconic(Handle))) Try(() => tray.ShowBalloonTip(6000, Brand.Name, s, System.Windows.Forms.ToolTipIcon.None));
        return s;
    }
    // the page's restart button spins until this comes (code 0: restarted with shared memory on; the text, for the setup screen: why not)
    void Restarted(int code, string why = null) { var m = Msg("restarted"); m["code"] = code; if (why != null && code != 0) m["text"] = why; Post(m); }

    // ---- Keep HWiNFO sharing: the HWiNFO task (see Elevated: the installer makes it for the account installing; every
    // hour it restarts HWiNFO once it has run 10 h 50 min, so about every 11 h and always before the free version's 12 h,
    // in a quiet moment). On when the task is there, this copy's (after a move, the old folder's task starts nothing)
    // and this account's (one task per PC: another account's shows off), and not turned off here: on a task of version 6
    // or later the switch is this account's own setting (HKCU KeepOff), with no Windows prompt. With no task (another
    // account installed, or it was deleted) on makes one through one Windows prompt; an older task (a PowerShell script,
    // version 5 and before, which keeps working as it is) is deleted through one when turned off ----
    string KeepTask { get { return Elevated.TaskName; } }
    string KeepMark { get { return Elevated.TaskMark; } }
    bool keepBusy;   // the Windows prompt for the switch, or the change after it, under way
    // this copy's task for this account: its version (0: none, or not this copy's or this account's)
    int KeepTaskVersion()
    {
        if (fake) return 0;
        object svc = null;
        try
        {
            svc = Activator.CreateInstance(Type.GetTypeFromProgID("Schedule.Service"));
            Elevated.Com(svc, "Connect", Elevated.Call);
            object task = Elevated.Com(Elevated.Com(svc, "GetFolder", Elevated.Call, "\\"), "GetTask", Elevated.Call, KeepTask);   // (none: throws)
            object def = Elevated.Com(task, "Definition", Elevated.Get);
            string desc = Elevated.Com(Elevated.Com(def, "RegistrationInfo", Elevated.Get), "Description", Elevated.Get) as string, uid = Elevated.Com(Elevated.Com(def, "Principal", Elevated.Get), "UserId", Elevated.Get) as string;
            var me = System.Security.Principal.WindowsIdentity.GetCurrent();
            bool mine = string.IsNullOrEmpty(uid) || uid.Equals(me.User.Value, StringComparison.OrdinalIgnoreCase) || uid.Equals(me.Name, StringComparison.OrdinalIgnoreCase)
                     || uid.Equals(Environment.UserName, StringComparison.OrdinalIgnoreCase);
            if (!mine || !true.Equals(Elevated.Com(task, "Enabled", Elevated.Get)) || desc == null || !desc.EndsWith(KeepMark, StringComparison.OrdinalIgnoreCase)) return 0;
            var v = Regex.Match(desc, @"Task version (\d+)\.");
            return v.Success ? Math.Max(1, int.Parse(v.Groups[1].Value)) : 1;
        }
        catch { return 0; }
        finally { if (svc != null) Try(() => Marshal.ReleaseComObject(svc)); }
    }
    bool KeepSharing()
    {
        int v = KeepTaskVersion();
        if (v == 0 || (v >= Elevated.TaskVersion && Elevated.KeepOff())) return false;
        keepOld = v < 5;   // (5: the last PowerShell one, still fine as it is)
        try
        {
            using (var k = Microsoft.Win32.RegistryKey.OpenBaseKey(Microsoft.Win32.RegistryHive.LocalMachine, Microsoft.Win32.RegistryView.Registry64).OpenSubKey(Elevated.Key + @"\Keep"))
            { int c; if (k != null && int.TryParse((k.GetValue(KeepTask + " result") as string) ?? "", out c)) keepLast = c; }
        }
        catch { }
        // (where HWiNFO runs from now, not the last run's word on it: said at once, not after 11 hours, and gone once it was installed)
        if (HwPath() != null && !Elevated.Standard(HwPath()) && !Elevated.NoLimit(HwPath())) keepLast = 6; else if (keepLast == 6) keepLast = 0;
        if ((keepLast == 1 || keepLast == 5) && src != null && src.Status == "ok") keepLast = 0;   // (it came after all)
        if (!AdminAccount()) keepLast = 7;   // (its run stops there, and can't write that down)
        else if (v >= Elevated.TaskVersion && !Elevated.NetConfigClean()) keepLast = 11;   // (its cmd.exe doesn't start it, see Elevated.TaskXml)
        return true;
    }
    // the task's last result (it writes it in HKLM: Task Scheduler never sees it through conhost), and a task made by an
    // older HW Deck, read with KeepSharing
    int keepLast; bool keepOld;
    // the task is on but from an older HW Deck, or its last run couldn't restart HWiNFO: for under the switch (null: nothing)
    string KeepNote()
    {
        if (keepOld) return "Its task is from an older " + Brand.Name + ": turn this off and on once to update it.";
        return keepLast == 6 ? "It can't restart your HWiNFO, which runs from a folder of its own. Install it with HWiNFO's installer, in the folder it suggests."
             : keepLast == 7 ? "It can't run: this account isn't an administrator."
             : keepLast == 11 ? "It can't run now: another program left .NET settings in this account's registry (HKEY_CURRENT_USER\\Software\\Microsoft\\.NETFramework), and " + Brand.Name + " won't run as admin with those. Restart HWiNFO still works, with a Windows question."
             : keepLast == 1 ? "Last time HWiNFO didn't start again. Press Restart HWiNFO." : keepLast == 5 ? "Last time HWiNFO came back without sharing. Press Restart HWiNFO."
             : keepLast == 4 ? "Last time it couldn't confirm that this HWiNFO comes from its maker (REALiX). Get the newest one from hwinfo.com."
             : keepLast == 2 ? "Last time it restarted HWiNFO, but couldn't change HWiNFO's settings file." : null;
    }
    // why the switch can't be turned on here (null: it can): said at the click, before any Windows question, and the
    // page doesn't recommend it then
    string KeepCant()
    {
        if (fake || KeepTaskVersion() >= Elevated.TaskVersion) return null;   // (the task is there: KeepNote has the rest)
        if (Elevated.InstalledFolder() == null)
            return Installed() != null ? "Keep HWiNFO sharing only works when " + Brand.Name + " is in C:\\Program Files. Uninstall it, then install it again in the folder it suggests. Your layouts stay"
                                       : "Keep HWiNFO sharing needs " + Brand.Name + " installed with its installer";
        return AdminAccount() ? null : "Keep HWiNFO sharing needs an administrator account, and this one isn't. When the numbers stop, use Restart HWiNFO";
    }
    void SetKeepSharing(bool on)
    {
        var r = Msg("toast");
        if (fake) { r["text"] = "Demo data: there is no HWiNFO to keep sharing"; Post(r); SendSettings(true); return; }
        if (Brand.NoActions) { r["text"] = "Test copy: no task is made or deleted"; Post(r); SendSettings(true); return; }
        if (keepBusy) { SendSettings(true); return; }
        RememberHwinfo(); string hw = HwPath(), cant = on ? KeepCant() : null;
        if (cant != null) { r["text"] = cant; r["ms"] = 9000; Post(r); SendSettings(true); return; }
        if (on && hw != null && !Elevated.Standard(hw)) { r["text"] = "Keep HWiNFO sharing can't restart yours: it runs from " + Path.GetDirectoryName(hw) + ". Install it with HWiNFO's installer, then turn this on"; r["ms"] = 9000; Post(r); SendSettings(true); return; }
        string onText = hw != null && Elevated.NoLimit(hw) ? "Keep HWiNFO sharing is on. Your HWiNFO has no 12 hour limit, so it isn't restarted" : "Keep HWiNFO sharing is on: HWiNFO restarts after about 11 hours";
        int v = KeepTaskVersion();
        if (v >= Elevated.TaskVersion)   // (this account's own setting: no Windows prompt)
        {
            try { Elevated.SetKeepOff(!on); }
            catch (Exception ex) { Log("keep sharing failed: " + ex.Message); r["text"] = "Couldn't change Keep HWiNFO sharing: " + ex.Message; Post(r); SendSettings(true); return; }
            Log("keep sharing " + (on ? "on" : "off"));
            r["text"] = on && !Elevated.NetConfigClean() ? "On, but it can't run yet: look at the yellow line under it" : on ? onText : "Keep HWiNFO sharing is off";
            Post(r); SendSettings(true); return;
        }
        if (!on && v == 0) { SendSettings(true); return; }   // (nothing of this copy's to turn off)
        try
        {
            // a task that runs as admin takes an admin to make (or delete): this exe, through one Windows prompt
            var proc = Elevated.Prompt("--admin-task " + (on ? "on " : "off ") + System.Security.Principal.WindowsIdentity.GetCurrent().User.Value);
            keepBusy = true;
            Log("keep sharing " + (on ? "on" : "off") + " asked");
            System.Threading.ThreadPool.QueueUserWorkItem(delegate
            {
                int code = -1;
                try { if (proc != null && proc.WaitForExit(60000)) code = proc.ExitCode; } catch { }
                Log("keep sharing " + (on ? "on: " : "off: ") + code);
                Try(() => BeginInvoke((Action)(() =>
                {
                    keepBusy = false;
                    if (on && (code == 0 || code == 14)) Try(() => Elevated.SetKeepOff(false));
                    var t = Msg("toast");
                    t["text"] = code == 8 ? "Keep HWiNFO sharing needs your own account to be an admin (Windows asked for another one)"
                              : code == 9 ? "Another account on this PC has Keep HWiNFO sharing on: there is one for the whole PC"
                              : code == 14 ? "Keep HWiNFO sharing now works for this account, not the other one any more: there is one for the whole PC"
                              : code == 12 ? "Windows' Task Scheduler is switched off, and Keep HWiNFO sharing needs it"
                              : code == 13 ? "Windows refused the task: a company rule or a security program may be blocking it"
                              : code == 10 ? "Keep HWiNFO sharing needs " + Brand.Name + " installed with its installer"
                              : code == -1 ? "Couldn't turn Keep HWiNFO sharing " + (on ? "on" : "off") + ": Windows didn't finish the change in time"
                              : code != 0 ? "Couldn't turn Keep HWiNFO sharing " + (on ? "on" : "off")
                              : on ? onText : "Keep HWiNFO sharing is off, and its task is deleted";
                    Post(t); SendSettings(true);
                })));
            });
        }
        catch (Exception ex)
        {
            if (Elevated.Declined(ex)) r["text"] = "Cancelled: Keep HWiNFO sharing stays " + (on ? "off" : "on");   // No in the Windows prompt
            else { Log("keep sharing failed: " + ex.Message); r["text"] = "Couldn't change Keep HWiNFO sharing: " + ex.Message; }
            Post(r); SendSettings(true);
        }
    }
}
