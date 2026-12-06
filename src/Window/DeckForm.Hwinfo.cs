using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

// the main window, continued: HWiNFO restarted, and Keep HWiNFO sharing
partial class DeckForm
{
    // ---- HWiNFO: remember where it runs from, so a restart (free HWiNFO turns shared memory off after 12 h) can start it again ----
    int hwinfoPid;   // (the HWiNFO the last look found: while it runs, it alone is checked)
    static bool IsHwinfo(string path) { string f = Path.GetFileName(path ?? ""); return f.Equals("HWiNFO64.exe", StringComparison.OrdinalIgnoreCase) || f.Equals("HWiNFO32.exe", StringComparison.OrdinalIgnoreCase); }
    void RememberHwinfo()
    {
        try
        {
            var devices = Procs.Devices();
            string path = hwinfoPid > 0 ? Procs.ImagePath(hwinfoPid, devices) : null;
            if (!IsHwinfo(path))
            {
                hwinfoPid = 0; path = null;
                foreach (int pid in Procs.Pids()) { string p = Procs.ImagePath(pid, devices); if (IsHwinfo(p)) { hwinfoPid = pid; path = p; break; } }
            }
            if (path == null || (settings.ContainsKey("hwinfo") && path.Equals(settings["hwinfo"] as string, StringComparison.OrdinalIgnoreCase))) return;
            settings["hwinfo"] = path; SaveSettings(); SendSettings();
        }
        catch { }
    }
    // Restart HWiNFO (Settings, the setup screen, the stale banner): this copy's HWiNFO task does it with no Windows prompt
    // (the installer made it, see Elevated); without one, or for an HWiNFO outside its installer's folder, this exe as admin
    // through one Windows prompt. What a restart does: Elevated.Restart
    void RestartHwinfo()
    {
        var r = Msg("toast");
        if (fake) { r["text"] = "Demo data: there is no HWiNFO to restart"; Post(r); Restarted(-3); return; }
        if (Brand.NoActions) { r["text"] = "Test copy: HWiNFO isn't restarted"; Post(r); Restarted(-3); return; }
        if (restarting) { r["text"] = "HWiNFO is restarting already"; Post(r); return; }   // (the page's button keeps turning)
        string exe = settings.ContainsKey("hwinfo") ? settings["hwinfo"] as string : null;
        if (exe != null && (!Regex.IsMatch(Path.GetFileName(exe), @"^HWiNFO(64|32)\.exe$", RegexOptions.IgnoreCase) || !File.Exists(exe))) exe = null;
        // (none where a restart looks either: said now, without a Windows prompt for nothing)
        if (exe == null && Elevated.FindHwinfo() == null)
        { Log("hwinfo restart: not found"); r["text"] = "HWiNFO wasn't found: start it once yourself, " + Brand.Name + " remembers where it is"; Post(r); Restarted(3); return; }
        restarting = true;
        Log("hwinfo restart asked");
        r["text"] = "Restarting HWiNFO..."; Post(r);
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            int code = exe == null || Elevated.Standard(exe) ? TaskRestart() : -9;   // (an HWiNFO the user put somewhere else: the prompt's way, which starts that one)
            if (code != -9) Log("hwinfo restart by the task: " + code);
            // (no task to ask, or one that can't: an HWiNFO outside its installer's folder, an account without admin rights)
            if (code == -9 || code == 6 || code == 7) Try(() => BeginInvoke((Action)(() => PromptRestart(exe))));
            else Try(() => BeginInvoke((Action)(() => RestartDone(code))));
        });
    }
    // Restart HWiNFO through the task: the ask goes into this account's registry (only "now": what is restarted, and
    // how, is the task's own), the task is started, and its answer comes back the same way. -9: no task of this copy's
    // for this account, or Windows wouldn't start it; -1: no answer in time
    int TaskRestart()
    {
        if (KeepTaskVersion() < Elevated.TaskVersion || !Elevated.NetConfigClean()) return -9;
        long t = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Elevated.Key)) k.SetValue("RestartAsked", t.ToString(System.Globalization.CultureInfo.InvariantCulture)); }
        catch { return -9; }
        if (!Elevated.StartTask()) return -9;
        for (int i = 0; i < 450; i++)
        {
            System.Threading.Thread.Sleep(200);
            int c; if (Elevated.Answered(t, out c)) return c;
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
            if (Elevated.Declined(ex)) { t["text"] = "HWiNFO restart cancelled"; Post(t); Restarted(-2); return; }   // No in the Windows prompt
            Log("hwinfo restart failed: " + ex.Message); t["text"] = "Couldn't restart HWiNFO"; Post(t); Restarted(-1);
        }
    }
    void RestartDone(int code)
    {
        restarting = false;
        Log("hwinfo restart: " + code);
        var t = Msg("toast");
        t["text"] = code == 0 ? "HWiNFO restarted with its shared memory on" : code == 2 ? "HWiNFO restarted, but its settings file couldn't be changed: turn on Shared Memory Support in its settings"
                  : code == 3 ? "HWiNFO wasn't found: start it once yourself, " + Brand.Name + " remembers where it is"
                  : code == 4 ? "That HWiNFO isn't signed by its maker (REALiX), so " + Brand.Name + " didn't start it as admin" : "The HWiNFO restart didn't finish";
        Post(t); Restarted(code);
    }
    // the page's restart button spins until this comes (code 0: restarted with shared memory on)
    void Restarted(int code) { var m = Msg("restarted"); m["code"] = code; Post(m); }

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
        string why = keepLast == 4 ? "that HWiNFO isn't signed by its maker (REALiX)" : keepLast == 6 ? "HWiNFO now runs from outside its default install folder"
                   : keepLast == 7 ? "this account isn't an admin anymore" : keepLast == 2 ? "it restarted HWiNFO, but couldn't change HWiNFO's settings file"
                   : keepLast == 11 ? "this account has settings for .NET programs in its registry (Software\\Microsoft\\.NETFramework), and it won't run as admin with those" : null;
        return why == null ? null : "Last time it couldn't keep HWiNFO sharing: " + why + ".";
    }
    void SetKeepSharing(bool on)
    {
        var r = Msg("toast");
        if (fake) { r["text"] = "Demo data: there is no HWiNFO to keep sharing"; Post(r); SendSettings(true); return; }
        if (Brand.NoActions) { r["text"] = "Test copy: no task is made or deleted"; Post(r); SendSettings(true); return; }
        if (keepBusy) { SendSettings(true); return; }
        string hw = settings.ContainsKey("hwinfo") ? settings["hwinfo"] as string : null;
        if (on && hw != null && !Elevated.Standard(hw)) { r["text"] = "Keep HWiNFO sharing only restarts HWiNFO in its default install folder, and yours runs from " + Path.GetDirectoryName(hw); Post(r); SendSettings(true); return; }
        int v = KeepTaskVersion();
        if (v >= Elevated.TaskVersion)   // (this account's own setting: no Windows prompt)
        {
            try { Elevated.SetKeepOff(!on); }
            catch (Exception ex) { Log("keep sharing failed: " + ex.Message); r["text"] = "Couldn't change Keep HWiNFO sharing: " + ex.Message; Post(r); SendSettings(true); return; }
            Log("keep sharing " + (on ? "on" : "off"));
            r["text"] = on ? "Keep HWiNFO sharing is on: HWiNFO restarts after about 11 hours" : "Keep HWiNFO sharing is off";
            Post(r); SendSettings(true); return;
        }
        if (on && Elevated.InstalledFolder() == null) { r["text"] = "Keep HWiNFO sharing needs " + Brand.Name + " installed with its installer"; Post(r); SendSettings(true); return; }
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
                    if (on && code == 0) Try(() => Elevated.SetKeepOff(false));
                    var t = Msg("toast");
                    t["text"] = code == 8 ? "Keep HWiNFO sharing needs your own account to be an admin (Windows asked for another one)"
                              : code == 9 ? "Another account on this PC has Keep HWiNFO sharing on: there is one for the whole PC"
                              : code == 10 ? "Keep HWiNFO sharing needs " + Brand.Name + " installed with its installer"
                              : code == -1 ? "Couldn't turn Keep HWiNFO sharing " + (on ? "on" : "off") + ": Windows didn't finish the change in time"
                              : code != 0 ? "Couldn't turn Keep HWiNFO sharing " + (on ? "on" : "off")
                              : on ? "Keep HWiNFO sharing is on: HWiNFO restarts after about 11 hours" : "Keep HWiNFO sharing is off, and its task is deleted";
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
