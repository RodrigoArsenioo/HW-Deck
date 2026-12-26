using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.MemoryMappedFiles;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;

// ---- the admin work, done by this exe itself, never by a script (Windows Defender takes a hidden PowerShell,
// and the exe that carries it, for malware). One job per switch; none opens a window or takes the
// single-instance lock, so each runs beside a running HW Deck:
//   --install-setup <sid>   the installer, as SYSTEM once its files are in: that account goes into Performance Log Users
//                           (Accurate game fps) and gets the HWiNFO task (Keep HWiNFO sharing, and Restart HWiNFO with no
//                           Windows prompt), so both are on with no prompt but the install's own. An update does it
//                           again; a switch turned off in Settings stays off (that is Settings' own)
//   --uninstall-cleanup     the uninstall, as SYSTEM: the task, its notes, and the accounts HW Deck put in the group
//   --drop-run              the installer, as the user: a Start with Windows entry that starts this install goes
//   --hwinfo-task           the task, as its account with its admin rights: HWiNFO restarted once it has run about 11
//                           hours, or at once when Restart HWiNFO asks
//   --admin-task on|off <sid>, --admin-fps <sid>, --admin-restart <exe>: Settings and Restart HWiNFO through one Windows
//                           prompt, where the installer's setup isn't there (another account, an older task, an HWiNFO
//                           outside its installer's folder)
//   --admin-tasks <job> ... the Tasks tab, through one Windows prompt: end or change a program that runs as administrator,
//                           start or stop a service, a program that starts with Windows for everyone (see TaskActs.Admin)
//   --check-hwinfo <exe>    0 when that file is signed by HWiNFO's maker (tests)
// Each job's exit codes are with it ----
static class Elevated
{
    public const System.Reflection.BindingFlags Call = System.Reflection.BindingFlags.InvokeMethod, Get = System.Reflection.BindingFlags.GetProperty;
    public static object Com(object o, string name, System.Reflection.BindingFlags how, params object[] a) { return o.GetType().InvokeMember(name, how, null, o, a); }
    static readonly string[] verbs = { "--install-setup", "--uninstall-cleanup", "--drop-run", "--hwinfo-task", "--admin-task", "--admin-fps", "--admin-restart", "--admin-tasks", "--check-hwinfo" };
    public static bool IsVerb(string a) { return Array.IndexOf(verbs, (a ?? "").ToLowerInvariant()) >= 0; }
    // a test build's trace (its name ends in " Test"): every switch, in %TEMP%\hwdeck-test-run.txt
    public static void T(string m)
    {
        if (Brand.Name.EndsWith(" Test", StringComparison.Ordinal))
            try { File.AppendAllText(Path.Combine(Path.GetTempPath(), "hwdeck-test-run.txt"), AppInfo.Stamp() + " " + m + Environment.NewLine); } catch { }
    }
    public static int Run(string[] a)
    {
        string x = a.Length > 1 ? a[1] : null, y = a.Length > 2 ? a[2] : null;
        T(string.Join(" ", a) + " | " + Environment.CurrentDirectory);
        try
        {
            switch (a[0].ToLowerInvariant())
            {
                case "--install-setup": return InstallSetup(x);
                case "--uninstall-cleanup": return UninstallCleanup();
                case "--drop-run": return DropRun();
                case "--hwinfo-task": return HwinfoTask();
                case "--admin-task": return AdminTask(x, y);
                case "--admin-fps": return AdminFps(x);
                case "--admin-restart": return Restart(string.IsNullOrEmpty(x) ? null : x, false);
                case "--admin-tasks": return TaskActs.Admin(a);
                case "--check-hwinfo": return x != null && ByRealix(x) ? 0 : 4;
            }
        }
        catch (Exception ex) { T("failed: " + ex); }
        return 1;
    }

    // HKLM\SOFTWARE\<name>: InstallFolder (the msi's), PerfLogUsers, Keep\<task> result; HKCU\SOFTWARE\<name>: KeepOff,
    // RestartAsked, RestartDone (this account's own)
    public static string Key { get { return @"SOFTWARE\" + Brand.Name; } }
    public static string TaskName { get { return Brand.Name + " - Keep HWiNFO sharing"; } }
    public static string TaskMark { get { return Brand.Name + ": " + Application.ExecutablePath; } }   // the end of its description: whose it is
    // in its description. 6: the task starts this exe (5 and before: a PowerShell script kept in HKLM, which still works
    // as it is). Bump it when TaskXml changes (test/e2e-hardening.mjs pins TaskXml to it)
    public const int TaskVersion = 6;
    const string PerfLogUsers = "S-1-5-32-559", Admins = "S-1-5-32-544";
    static Microsoft.Win32.RegistryKey Lm() { return Microsoft.Win32.RegistryKey.OpenBaseKey(Microsoft.Win32.RegistryHive.LocalMachine, Microsoft.Win32.RegistryView.Registry64); }
    public static Microsoft.Win32.RegistryKey LmForTasks() { return Lm(); }
    static string LmGet(string sub, string name)
    {
        using (var b = Lm()) using (var k = b.OpenSubKey(sub)) return k != null ? k.GetValue(name) as string : null;
    }

    public static bool InProgramFiles(string exe)
    {
        try
        {
            string full = Path.GetFullPath(exe);
            return new[] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86 }.Select(Environment.GetFolderPath)
                .Any(d => d != "" && full.StartsWith(d.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase));
        }
        catch { return false; }
    }
    // this exe's folder when it is the msi's install (HKLM InstallFolder) under Program Files, named by cmd.exe without
    // quotes (see TaskXml): the only copy an admin task may start, since only an admin can change what is there (null: not)
    public static string InstalledFolder()
    {
        try
        {
            string f = LmGet(Key, "InstallFolder"), exe = Path.GetFullPath(Application.ExecutablePath);
            if (string.IsNullOrEmpty(f) || !string.Equals(Path.GetFullPath(Path.Combine(f, Path.GetFileName(exe))), exe, StringComparison.OrdinalIgnoreCase)) return null;
            string dir = Path.GetDirectoryName(exe);
            return InProgramFiles(exe) && dir.IndexOfAny("&|<>^%!\"()".ToCharArray()) < 0 ? dir : null;
        }
        catch { return null; }
    }

    // ---- Performance Log Users (Accurate game fps): who HW Deck put there is noted in HKLM (PerfLogUsers), so the
    // uninstall takes back only that ----
    [DllImport("netapi32.dll", CharSet = CharSet.Unicode)] static extern int NetLocalGroupAddMembers(string server, string group, int level, IntPtr buf, int n);
    [DllImport("netapi32.dll", CharSet = CharSet.Unicode)] static extern int NetLocalGroupDelMembers(string server, string group, int level, IntPtr buf, int n);
    [DllImport("netapi32.dll", CharSet = CharSet.Unicode)] static extern int NetLocalGroupGetMembers(string server, string group, int level, out IntPtr buf, int max, out int read, out int total, IntPtr resume);
    [DllImport("netapi32.dll", CharSet = CharSet.Unicode)] static extern int NetUserGetLocalGroups(string server, string user, int level, int flags, out IntPtr buf, int max, out int read, out int total);
    [DllImport("netapi32.dll")] static extern int NetApiBufferFree(IntPtr buf);
    // (the group's name in this Windows' language)
    static string GroupName(string sid) { string g = new System.Security.Principal.SecurityIdentifier(sid).Translate(typeof(System.Security.Principal.NTAccount)).Value; return g.Substring(g.IndexOf('\\') + 1); }
    public static bool InGroup(string group, System.Security.Principal.SecurityIdentifier who)
    {
        try
        {
            IntPtr buf; int read, total;
            if (NetLocalGroupGetMembers(null, GroupName(group), 0, out buf, -1, out read, out total, IntPtr.Zero) != 0) return false;
            try
            {
                for (int i = 0; i < read; i++)
                    if (new System.Security.Principal.SecurityIdentifier(Marshal.ReadIntPtr(buf, i * IntPtr.Size)).Equals(who)) return true;
            }
            finally { NetApiBufferFree(buf); }
        }
        catch { }
        return false;
    }
    // Windows' code: 0 done, 1378 in already, 1377 not in
    static int Member(string group, System.Security.Principal.SecurityIdentifier who, bool add)
    {
        var b = new byte[who.BinaryLength]; who.GetBinaryForm(b, 0);
        IntPtr p = Marshal.AllocHGlobal(b.Length), info = Marshal.AllocHGlobal(IntPtr.Size);
        try
        {
            Marshal.Copy(b, 0, p, b.Length); Marshal.WriteIntPtr(info, p);
            return add ? NetLocalGroupAddMembers(null, GroupName(group), 0, info, 1) : NetLocalGroupDelMembers(null, GroupName(group), 0, info, 1);
        }
        finally { Marshal.FreeHGlobal(info); Marshal.FreeHGlobal(p); }
    }
    static List<string> Noted() { return (LmGet(Key, "PerfLogUsers") ?? "").Split(';').Where(s => s.Length > 0).ToList(); }
    // 0 put in (and noted), 3 in already, 1 Windows refused
    static int AddToGroup(System.Security.Principal.SecurityIdentifier who)
    {
        if (InGroup(PerfLogUsers, who)) return 3;
        int e = Member(PerfLogUsers, who, true);
        if (e == 1378) return 3;
        if (e != 0) return 1;
        var l = Noted();
        if (!l.Contains(who.Value)) l.Add(who.Value);
        using (var b = Lm()) using (var k = b.CreateSubKey(Key)) k.SetValue("PerfLogUsers", string.Join(";", l));
        return 0;
    }
    // an admin's account (straight in Administrators, or through a group of the domain's): only its task can restart an
    // HWiNFO that runs as admin
    static bool IsAdmin(System.Security.Principal.SecurityIdentifier who)
    {
        if (InGroup(Admins, who)) return true;
        try
        {
            string name = who.Translate(typeof(System.Security.Principal.NTAccount)).Value, adm = GroupName(Admins);
            IntPtr buf; int read, total;
            if (NetUserGetLocalGroups(null, name, 0, 1 /*LG_INCLUDE_INDIRECT*/, out buf, -1, out read, out total) != 0) return false;
            try
            {
                for (int i = 0; i < read; i++)
                    if (string.Equals(Marshal.PtrToStringUni(Marshal.ReadIntPtr(buf, i * IntPtr.Size)), adm, StringComparison.OrdinalIgnoreCase)) return true;
            }
            finally { NetApiBufferFree(buf); }
        }
        catch { }
        return false;
    }
    // a person's account that Windows knows (local, Microsoft, domain or Entra): never SYSTEM or a service
    static System.Security.Principal.SecurityIdentifier Account(string sid)
    {
        try
        {
            var s = new System.Security.Principal.SecurityIdentifier(sid);
            if (!s.Value.StartsWith("S-1-5-21-", StringComparison.Ordinal) && !s.Value.StartsWith("S-1-12-1-", StringComparison.Ordinal)) return null;
            s.Translate(typeof(System.Security.Principal.NTAccount));
            return s;
        }
        catch { return null; }
    }

    // ---- the installer's and Settings' jobs ----
    // 0 done (what couldn't be done shows off in Settings), 2 not a person's account, 10 not the installed copy
    static int InstallSetup(string sid)
    {
        var who = Account(sid);
        if (who == null) return 2;
        string dir = InstalledFolder();
        if (dir == null) return 10;
        try { AddToGroup(who); } catch { }
        try { if (IsAdmin(who)) MakeTask(who, dir); } catch { }
        return 0;
    }
    // Keep HWiNFO sharing through a Windows prompt: 0 done, 8 Windows asked for another account (the task runs as this
    // one, with its admin rights), 9 another account's task is there, 10 (on) not the installed copy
    static int AdminTask(string onoff, string sid)
    {
        var me = System.Security.Principal.WindowsIdentity.GetCurrent().User;
        if (sid == null || me == null || me.Value != sid) return 8;
        if (onoff == "on") { string dir = InstalledFolder(); return dir == null ? 10 : MakeTask(me, dir, true); }
        return DeleteTask(me);
    }
    // Accurate game fps through a Windows prompt: that account into the group (an admin may let another one in): 0, 3 in
    // already, 2 not a person's account
    static int AdminFps(string sid) { var who = Account(sid); return who == null ? 2 : AddToGroup(who); }
    // the uninstall: the task (it starts this exe, which is going; the installer's schtasks line deletes it too), its
    // notes, and the accounts HW Deck put in Performance Log Users (only those: one that was in it before stays)
    static int UninstallCleanup()
    {
        try { DeleteTask(null); } catch { }
        foreach (var s in Noted()) try { Member(PerfLogUsers, new System.Security.Principal.SecurityIdentifier(s), false); } catch { }
        try { using (var b = Lm()) using (var k = b.OpenSubKey(Key, true)) if (k != null) k.DeleteValue("PerfLogUsers", false); } catch { }
        try
        {
            using (var b = Lm())
            {
                bool empty;
                using (var k = b.OpenSubKey(Key)) empty = k != null && k.ValueCount + k.SubKeyCount == 0;   // (the installer's own values went before this)
                if (empty) b.DeleteSubKey(Key, false);
            }
        }
        catch { }
        return 0;
    }
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", ApprovedKey = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
    // a Start with Windows entry that starts this install: one made in Settings belongs to no product, so the installer
    // can't take it away alone
    static int DropRun()
    {
        string f = LmGet(Key, "InstallFolder");
        if (string.IsNullOrEmpty(f)) return 0;
        using (var r = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(RunKey, true))
        {
            string v = r != null ? r.GetValue(Brand.Name) as string : null;
            if (v == null || v.IndexOf(f, StringComparison.OrdinalIgnoreCase) < 0) return 0;
            r.DeleteValue(Brand.Name, false);
        }
        using (var a = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(ApprovedKey, true)) if (a != null) a.DeleteValue(Brand.Name, false);
        return 0;
    }
    // this exe as admin through one Windows prompt (a No: Win32Exception 1223)
    public static Process Prompt(string args)
    {
        return Process.Start(new ProcessStartInfo(Application.ExecutablePath, args) { Verb = "runas", UseShellExecute = true, WindowStyle = ProcessWindowStyle.Hidden });
    }
    public static bool Declined(Exception ex) { var w = ex as System.ComponentModel.Win32Exception; return w != null && w.NativeErrorCode == 1223; }   // No in the Windows prompt
    public static string Arg(string a) { a = (a ?? "").Replace("\"", ""); return "\"" + a + (a.EndsWith("\\") ? "\\" : "") + "\""; }

    // ---- the HWiNFO task ----
    // every 5 minutes from a minute after it is made (each look is over in a moment), and on demand (Restart HWiNFO), as
    // that account with its admin rights. It starts this exe through cmd.exe (its own extensions on, no AutoRun, no
    // delayed expansion, whatever the account set), which first refuses when the account's registry holds settings for
    // .NET programs (the profiler among them, which .NET reads from there too: code loaded into this exe as admin; the
    // page says so under the switch, see NetConfigClean), then clears what its environment could slip in the same way
    // (the profiler and the COMPLUS_ settings that load code, named one by one: FOR /F would start a cmd.exe that runs
    // the user's AutoRun; the switch that would make cmd look for it on the PATH; compatibility shims), and starts it
    // from its own folder (no quotes in cmd's line: conhost passes it on re-quoted, which drops every inner pair).
    // conhost --headless: no window, where cmd.exe alone shows one. The account may start it and read it, never change
    // it (MakeTask). Still the account's own: code of its that wins a race (the setting put back between cmd's look
    // and .NET's) gets in, as it could into any program it starts as admin
    public static string TaskXml(string sid, string dir)
    {
        string sys = Environment.GetFolderPath(Environment.SpecialFolder.System), x = System.Security.SecurityElement.Escape(Brand.Name);
        string args = "--headless " + Path.Combine(sys, "cmd.exe") + " /d /e:on /v:off /s /c \"" + Path.Combine(sys, "reg.exe") + " query HKCU\\Software\\Microsoft\\.NETFramework /s 2>nul | " +
            Path.Combine(sys, "findstr.exe") + " REG_ >nul && exit /b 11 & set COR_ENABLE_PROFILING=&set COR_PROFILER=&set COR_PROFILER_PATH=&set COR_PROFILER_PATH_32=&set COR_PROFILER_PATH_64=" +
            "&set COMPLUS_Version=&set COMPLUS_InstallRoot=&set COMPLUS_DefaultVersion=&set COMPLUS_ProfAPI_ProfilerCompatibilitySetting=&set COMPLUS_AltJit=&set COMPLUS_AltJitName=" +
            "&set COMPLUS_AltJitNgen=&set COMPLUS_JitName=&set COMPLUS_GCName=&set APPDOMAIN_MANAGER_ASM=&set APPDOMAIN_MANAGER_TYPE=&set NoDefaultCurrentDirectoryInExePath=&set __COMPAT_LAYER=" +
            "&cd /d " + dir + "&&.\\" + Path.GetFileName(Application.ExecutablePath) + " --hwinfo-task\"";
        return "<Task version=\"1.2\" xmlns=\"http://schemas.microsoft.com/windows/2004/02/mit/task\">" +
            "<RegistrationInfo><Author>" + x + "</Author><Description>" + System.Security.SecurityElement.Escape("Restarts HWiNFO once it has run about 11 hours, with its shared memory on, so the free version never stops sharing, " +
                "and at once when " + Brand.Name + "'s Restart HWiNFO asks. Turn the restarts off in " + Brand.Name + "'s Settings (Keep HWiNFO sharing). Task version " + TaskVersion + ". " + TaskMark) + "</Description></RegistrationInfo>" +
            "<Triggers><TimeTrigger><StartBoundary>" + DateTime.Now.AddMinutes(1).ToString("yyyy-MM-dd'T'HH:mm:ss", System.Globalization.CultureInfo.InvariantCulture) + "</StartBoundary><Repetition><Interval>PT5M</Interval></Repetition></TimeTrigger></Triggers>" +
            "<Principals><Principal id=\"Author\"><UserId>" + sid + "</UserId><LogonType>InteractiveToken</LogonType><RunLevel>HighestAvailable</RunLevel></Principal></Principals>" +
            "<Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>" +
            "<StartWhenAvailable>true</StartWhenAvailable><IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings><ExecutionTimeLimit>PT10M</ExecutionTimeLimit>" +
            "<Priority>4</Priority></Settings>" +   // (the default, 7, would start HWiNFO below normal priority)
            "<Actions Context=\"Author\"><Exec><Command>" + Path.Combine(sys, "conhost.exe") + "</Command><Arguments>" + System.Security.SecurityElement.Escape(args) + "</Arguments></Exec></Actions></Task>";
    }
    static object Tasks() { var s = Activator.CreateInstance(Type.GetTypeFromProgID("Schedule.Service")); Com(s, "Connect", Call); return s; }
    // the task's account as a SID (null: no task, "": none named)
    static string Owner(object folder)
    {
        string u;
        try { u = Com(Com(Com(Com(folder, "GetTask", Call, TaskName), "Definition", Get), "Principal", Get), "UserId", Get) as string; }
        catch { return null; }
        if (string.IsNullOrEmpty(u)) return "";
        try { return new System.Security.Principal.NTAccount(u).Translate(typeof(System.Security.Principal.SecurityIdentifier)).Value; } catch { }
        try { return new System.Security.Principal.SecurityIdentifier(u).Value; } catch { return u; }
    }
    static bool Alive(string sid)
    {
        try { new System.Security.Principal.SecurityIdentifier(sid).Translate(typeof(System.Security.Principal.NTAccount)); return true; }
        catch { return false; }
    }
    // made (or made again: a newer TaskXml, this copy's folder): 0; 9 another account's is there (one task for the whole
    // PC, left alone while that account exists; the switch in Settings takes it over, take: 14); 12 no Task Scheduler,
    // 13 Windows refused it. One already there is deleted first, so nothing of it stays (its owner,
    // its rights). Owned by the admins; the account may start it and read it, not change it
    static int MakeTask(System.Security.Principal.SecurityIdentifier who, string dir, bool take = false)
    {
        object s;
        try { s = Tasks(); } catch (Exception ex) { T("no Task Scheduler: " + ex); return 12; }
        try
        {
            object f = Com(s, "GetFolder", Call, "\\");
            string o = Owner(f);
            bool other = !string.IsNullOrEmpty(o) && o != who.Value && Alive(o);
            if (other && !take) return 9;
            if (o != null) Com(f, "DeleteTask", Call, TaskName, 0);
            try { Com(f, "RegisterTask", Call, TaskName, TaskXml(who.Value, dir), 6 /*create or update*/, null, null, 3 /*interactive token*/, "O:BAG:SYD:P(A;;FA;;;SY)(A;;FA;;;BA)(A;;GRGX;;;" + who.Value + ")"); }
            catch (Exception ex) { T("the task was refused: " + ex); return 13; }
            Forget();
            return other ? 14 : 0;
        }
        finally { Marshal.ReleaseComObject(s); }
    }
    // 0 deleted (or none), 9 another account's (left alone; who null: the uninstall, any), 1 still there
    static int DeleteTask(System.Security.Principal.SecurityIdentifier who)
    {
        object s = Tasks();
        try
        {
            object f = Com(s, "GetFolder", Call, "\\");
            string o = Owner(f);
            if (o != null && who != null && o.Length > 0 && o != who.Value && Alive(o)) return 9;
            if (o != null) try { Com(Com(f, "GetTask", Call, TaskName), "Stop", Call, 0); } catch { }   // (a run under way first: it holds this exe)
            if (o != null) try { Com(f, "DeleteTask", Call, TaskName, 0); } catch { }
            Forget();
            return Owner(f) == null ? 0 : 1;
        }
        finally { Marshal.ReleaseComObject(s); }
    }
    // an older task's script (version 5 and before) and the last result, next to it in HKLM
    static void Forget()
    {
        try
        {
            using (var b = Lm())
            {
                using (var k = b.OpenSubKey(Key + @"\Keep", true))
                {
                    if (k == null) return;
                    k.DeleteValue(TaskName, false); k.DeleteValue(TaskName + " result", false);
                    if (k.ValueCount + k.SubKeyCount > 0) return;
                }
                b.DeleteSubKey(Key + @"\Keep", false);
            }
        }
        catch { }
    }
    // Restart HWiNFO's start of the task, from the page's account (it may, see MakeTask): one already running takes the ask
    public static bool StartTask()
    {
        object s = null;
        try
        {
            s = Tasks();
            object t = Com(Com(s, "GetFolder", Call, "\\"), "GetTask", Call, TaskName);
            try { Com(t, "Run", Call, (object)null); return true; }
            catch { return 4.Equals(Com(t, "State", Get)); }   // (4: running)
        }
        catch { return false; }
        finally { if (s != null) try { Marshal.ReleaseComObject(s); } catch { } }
    }

    // the task's run under way now (can't tell: yes)
    public static bool TaskRuns()
    {
        object s = null;
        try { s = Tasks(); return !3.Equals(Com(Com(Com(s, "GetFolder", Call, "\\"), "GetTask", Call, TaskName), "State", Get)); }   // (3: ready, nothing runs)
        catch { return true; }
        finally { if (s != null) try { Marshal.ReleaseComObject(s); } catch { } }
    }

    // no settings for .NET programs in this account's registry (HKCU\Software\Microsoft\.NETFramework, any value at any
    // depth): with one, the task's cmd.exe doesn't start this exe as admin (see TaskXml)
    public static bool NetConfigClean()
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\.NETFramework")) return k == null || !AnyValue(k, 0); }
        catch { return false; }
    }
    static bool AnyValue(Microsoft.Win32.RegistryKey k, int depth)
    {
        if (k.ValueCount > 0) return true;
        if (depth > 8) return false;
        foreach (var n in k.GetSubKeyNames())
            using (var sub = k.OpenSubKey(n)) if (sub != null && AnyValue(sub, depth + 1)) return true;
        return false;
    }

    // ---- this account's own (HKCU): Keep HWiNFO sharing turned off, and Restart HWiNFO's ask and its answer ----
    public static bool KeepOff()
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Key)) return k != null && 1.Equals(k.GetValue("KeepOff")); }
        catch { return false; }
    }
    public static void SetKeepOff(bool off)
    {
        using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Key))
        {
            if (off) k.SetValue("KeepOff", 1, Microsoft.Win32.RegistryValueKind.DWord); else k.DeleteValue("KeepOff", false);
        }
    }
    // an admin's account with HW Deck not running as admin, where "as admin" gives this same account its admin rights at
    // one Windows prompt (a Yes or a No, no password): the limited token (TokenElevationType 3) whose linked token is this
    // account's own and is in Administrators. Not a split token of another kind (Backup Operators: its other half is no
    // admin), and not where Windows gives admin rights through an account of its own (Windows 11's Administrator
    // protection: what is started as admin there runs as that other account, with its own registry and folders)
    [DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr token, int cls, out int info, int len, out int ret);
    [DllImport("advapi32.dll", SetLastError = true, EntryPoint = "GetTokenInformation")] static extern bool GetLinkedToken(IntPtr token, int cls, out IntPtr info, int len, out int ret);
    public static bool LimitedAdmin()
    {
        try
        {
            using (var me = System.Security.Principal.WindowsIdentity.GetCurrent())
            {
                int t, n; IntPtr linked;
                if (!GetTokenInformation(me.Token, 18, out t, 4, out n) || t != 3) return false;
                if (!GetLinkedToken(me.Token, 19, out linked, IntPtr.Size, out n) || linked == IntPtr.Zero) return false;
                try
                {
                    using (var full = new System.Security.Principal.WindowsIdentity(linked))
                        return full.User != null && full.User.Equals(me.User) && new System.Security.Principal.WindowsPrincipal(full).IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator);
                }
                finally { CloseHandle(linked); }
            }
        }
        catch { return false; }
    }
    // Update now's note for the copy the installer starts when it is done: the version the update started from (null: none)
    public static void SetUpdateFrom(string v)
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Key)) { if (v != null) k.SetValue("UpdateFrom", v); else k.DeleteValue("UpdateFrom", false); } }
        catch { }
    }
    public static string TakeUpdateFrom()
    {
        try
        {
            using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Key, true))
            {
                string v = k != null ? k.GetValue("UpdateFrom") as string : null;
                if (v != null) k.DeleteValue("UpdateFrom", false);
                return v;
            }
        }
        catch { return null; }
    }
    static long Stamp(string s)
    {
        long t; return long.TryParse(s ?? "", System.Globalization.NumberStyles.None, System.Globalization.CultureInfo.InvariantCulture, out t) ? t : 0;
    }
    // the ask (its time, unix ms) when it is new: not answered yet, from the last 2 minutes; 0: none
    static long Asked()
    {
        try
        {
            using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Key))
            {
                if (k == null) return 0;
                long t = Stamp(k.GetValue("RestartAsked") as string), done = Stamp(((k.GetValue("RestartDone") as string) ?? "").Split(':')[0]);
                long now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                return t > done && now - t < 120000 && t - now < 5000 ? t : 0;
            }
        }
        catch { return 0; }
    }
    // the ask is for a start after a sign in: one that runs by now is left alone
    static bool StartOnly(long t)
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Key)) return k != null && Stamp(k.GetValue("StartOnly") as string) == t; }
        catch { return false; }
    }
    static void Answer(long t, int code)
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Key)) k.SetValue("RestartDone", t.ToString(System.Globalization.CultureInfo.InvariantCulture) + ":" + code.ToString(System.Globalization.CultureInfo.InvariantCulture)); }
        catch { }
    }
    // the task has the ask and works on it (its restart takes up to half a minute)
    static void Take(long t)
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Key)) k.SetValue("RestartTaken", t.ToString(System.Globalization.CultureInfo.InvariantCulture)); }
        catch { }
    }
    public static bool Taken(long t)
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Key)) return k != null && Stamp(k.GetValue("RestartTaken") as string) == t; }
        catch { return false; }
    }
    public static void DropAsk()
    {
        try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Key, true)) if (k != null) k.DeleteValue("RestartAsked", false); }
        catch { }
    }
    public static bool Answered(long t, out int code)
    {
        code = 0;
        try
        {
            using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Key))
            {
                var p = ((k != null ? k.GetValue("RestartDone") as string : null) ?? "").Split(':');
                return p.Length == 2 && Stamp(p[0]) == t && int.TryParse(p[1], System.Globalization.NumberStyles.AllowLeadingSign, System.Globalization.CultureInfo.InvariantCulture, out code);
            }
        }
        catch { return false; }
    }

    // ---- the task's run: a look (Look), then Restart HWiNFO's ask when there is one (each answered by a restart of
    // its own, one that came in meanwhile too). One run at a time: another one (Restart HWiNFO's start while this one
    // works) leaves at once, and this one takes the ask. Exit codes: Restart's, 7 no admin rights ----
    static int HwinfoTask()
    {
        using (var mu = new System.Threading.Mutex(false, @"Local\HWDeck hwinfo task " + Brand.Name))
        {
            bool mine = true;
            try { mine = mu.WaitOne(0); } catch (System.Threading.AbandonedMutexException) { }
            if (!mine) return 0;
            try
            {
                bool admin = new System.Security.Principal.WindowsPrincipal(System.Security.Principal.WindowsIdentity.GetCurrent()).IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator);
                if (Brand.Name.EndsWith(" Test", StringComparison.Ordinal))   // (a test build: that it ran, how, and from where)
                    try { using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Key)) k.SetValue("TestRan", DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() + " admin=" + admin + " dir=" + Environment.CurrentDirectory + " cor=" + (Environment.GetEnvironmentVariable("COR_ENABLE_PROFILING") ?? "(none)")); } catch { }
                long asked = Asked();
                int code = asked != 0 ? 0 : Look(admin);
                if (asked == 0) asked = Asked();
                for (int i = 0; asked != 0 && i < 5; i++)
                {
                    Take(asked);
                    try { code = !admin ? 7 : StartOnly(asked) && Hwinfos().Count > 0 ? 0 : Restart(null, true); } catch { code = 1; }
                    if (admin) Leave(code, true);   // (an old note under the switch goes, or a new one comes)
                    Answer(asked, code);
                    asked = Asked();
                }
                return code;
            }
            finally { try { mu.ReleaseMutex(); } catch { } }
        }
    }
    // every 5 minutes: once HWiNFO (where its installer puts it, in this Windows session) has run 10 h 50 min, so always
    // before the free version's 12 h, it is restarted in a quiet moment: nothing full screen in front (a game, a video)
    // and 2 minutes without a key or the mouse touched (HWiNFO takes the focus for a moment as it starts); from 11 h 40
    // min on, anyway. A closed HWiNFO stays closed; Keep HWiNFO sharing off: nothing. Over in a moment, so nothing holds
    // this exe for long (an update replaces it)
    // a HWiNFO without the 12 hours: Pro (its licence file beside it), the 32-bit one, one from before version 7
    internal static bool NoLimit(string exe)
    {
        try
        {
            if (Path.GetFileName(exe).StartsWith("HWiNFO32", StringComparison.OrdinalIgnoreCase)) return true;
            int v = System.Diagnostics.FileVersionInfo.GetVersionInfo(exe).FileMajorPart;
            return (v > 0 && v < 7) || Directory.GetFiles(Path.GetDirectoryName(exe), "*_KEY.txt").Length > 0;
        }
        catch { return false; }
    }
    static int Look(bool admin)
    {
        if (!admin) return Leave(7);   // (this account isn't an admin anymore: said under the switch)
        if (KeepOff()) return 0;
        int min = 650, idle = 120, m;
        if (Brand.Name.EndsWith(" Test", StringComparison.Ordinal))   // (a test build: another age and idle time, in minutes and seconds)
        {
            if (int.TryParse(Environment.GetEnvironmentVariable("HWDECK_KEEP_MIN"), out m) && m >= 0) min = m;
            if (int.TryParse(Environment.GetEnvironmentVariable("HWDECK_KEEP_IDLE"), out m) && m >= 0) idle = m;
        }
        var hw = Hwinfos();
        if (hw.Count == 0) return 0;
        var p = hw[0];
        double age;
        try { age = (DateTime.UtcNow - p.StartTime.ToUniversalTime()).TotalMinutes; } catch { return 0; }
        if (age < min) return 0;
        string exe = Image(p);
        if (exe != null && NoLimit(exe)) return 0;
        if (exe == null || !Standard(exe)) return Leave(6);
        if (age < Math.Max(700, min + 50) && !Calm(idle)) return 0;   // (the next look, in 5 minutes)
        return Leave(Restart(exe, true), true);
    }
    // a look's result for the note under the switch (KeepNote): one with nothing to do keeps the last one
    static int Leave(int code, bool restarted = false)
    {
        if (code != 0 || restarted)
            try { using (var b = Lm()) using (var k = b.CreateSubKey(Key + @"\Keep")) k.SetValue(TaskName + " result", code.ToString(System.Globalization.CultureInfo.InvariantCulture)); } catch { }
        return code;
    }
    [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(uint[] info);
    // nothing full screen in front (2, 3, 4: a full-screen app, a Direct3D game, presentation mode), nobody at the PC
    static bool Calm(int idle)
    {
        int q = 0;
        try { SHQueryUserNotificationState(out q); } catch { }
        if (q == 2 || q == 3 || q == 4) return false;
        var li = new uint[] { 8, 0 };
        return !GetLastInputInfo(li) || unchecked((uint)Environment.TickCount - li[1]) >= (uint)idle * 1000;
    }
    // (the last two: the build for Windows on ARM, its name as its installer and as HWiNFO's help write it)
    static readonly string[] HwNames = { "HWiNFO64", "HWiNFO32", "HWiNFO_ARM64", "HWiNFOARM64" };
    public static bool HwinfoExe(string path) { return HwNames.Any(n => string.Equals(Path.GetFileName(path ?? ""), n + ".exe", StringComparison.OrdinalIgnoreCase)); }
    // the HWiNFOs running in this Windows session, the oldest first
    static List<Process> Hwinfos()
    {
        int ses = Process.GetCurrentProcess().SessionId;
        var l = new List<Process>();
        foreach (var n in HwNames)
            foreach (var p in Process.GetProcessesByName(n))
                try { if (p.SessionId == ses) { var t = p.StartTime; l.Add(p); } } catch { }
        return l.OrderBy(x => x.StartTime).ToList();
    }
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageNameW(IntPtr h, int flags, StringBuilder name, ref int size);
    static string Image(Process p)
    {
        try { var sb = new StringBuilder(1024); int n = sb.Capacity; return QueryFullProcessImageNameW(p.Handle, 0, sb, ref n) ? sb.ToString(0, n) : null; }
        catch { return null; }
    }
    // where HWiNFO's installer puts it (Program Files from Windows, the known folder: never from the environment). The
    // only HWiNFO started as admin with nobody asked: any other folder, under Program Files too, may be one anyone can
    // write to, and bring someone else's files along
    static IEnumerable<string> StandardPaths()
    {
        string a = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), b = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        if (a.Length > 0) yield return Path.Combine(a, @"HWiNFO64\HWiNFO64.EXE");
        if (b.Length > 0) yield return Path.Combine(b, @"HWiNFO32\HWiNFO32.EXE");
        if (a.Length > 0) yield return Path.Combine(a, @"HWiNFO32\HWiNFO32.EXE");
        if (a.Length > 0) yield return Path.Combine(a, @"HWiNFO_ARM64\HWiNFO_ARM64.EXE");
    }
    public static bool Standard(string exe)
    {
        try { string f = Path.GetFullPath(exe); return StandardPaths().Any(x => string.Equals(x, f, StringComparison.OrdinalIgnoreCase)); }
        catch { return false; }
    }
    public static string FindHwinfo() { return StandardPaths().FirstOrDefault(File.Exists); }

    // ---- a restart: kills HWiNFO, switches its shared memory back on in its INI (the free version writes SensorsSM=0
    // after 12 h) and starts it again. 0 done, 5 it runs but shared nothing in 25 s, 1 it wouldn't start, 2 the INI couldn't be written, 3 no HWiNFO, 4 not
    // signed by its maker (REALiX), 6 (silent: the task's, with no prompt) that HWiNFO isn't where its installer puts it
    // (see StandardPaths). The exe is held from its check until it has started: nothing can swap it in between. Every
    // restart comes back in the tray and never bothers anyone: the INI also gets its welcome screen off, Sensors-only,
    // started minimized, and its close button minimizing (to the tray); then, until it shares (its own poll time: another
    // program can keep the old map open) and 5 s more, 25 s at most, a Sensors window that shows anyway is closed into
    // the tray, and the window in front as it starts gets the focus back (HWiNFO takes it, with all its windows hidden;
    // a hung window is left alone). Windows refuses SetForegroundWindow from the background (and flashes the taskbar
    // button), so this joins HWiNFO's input and that window's and brings it to the top. Never a minimize: on a window in
    // the tray it shows it, minimized on the taskbar. HWiNFO only from this Windows session ----
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool attach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowExW(IntPtr parent, IntPtr after, string cls, string title);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool PostMessageW(IntPtr h, uint msg, IntPtr w, IntPtr l);
    static int Restart(string exe, bool silent)
    {
        if (exe != null && (!HwinfoExe(exe) || !File.Exists(exe))) exe = null;
        if (exe == null && silent) { var hw = Hwinfos(); if (hw.Count > 0) exe = Image(hw[0]); }   // (the one running)
        if (exe == null) exe = FindHwinfo();
        if (exe == null) return 3;
        if (silent && !Standard(exe)) return 6;
        FileStream hold;
        try { hold = new FileStream(exe, FileMode.Open, FileAccess.Read, FileShare.Read); } catch { return 1; }
        using (hold) return Restart(exe, hold);
    }
    static int Restart(string exe, FileStream hold)
    {
        if (!ByRealix(exe)) return 4;
        int ses = Process.GetCurrentProcess().SessionId;
        foreach (var n in HwNames)
            foreach (var p in Process.GetProcessesByName(n))
                try { if (p.SessionId == ses) p.Kill(); } catch { }
        System.Threading.Thread.Sleep(3000);
        int code = 0;
        try { Ini(Path.ChangeExtension(exe, ".INI")); } catch { code = 2; }
        if (!ByRealix(exe)) return 4;   // (again: the file could have changed meanwhile)
        IntPtr front = GetForegroundWindow();
        long st0 = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        int np; bool shares = false;
        try { np = Launch(exe); } catch (Exception ex) { T("restart: HWiNFO wouldn't start: " + ex.Message); return 1; }
        try
        {
            DateTime t0 = DateTime.UtcNow, up = DateTime.MinValue;
            while ((DateTime.UtcNow - t0).TotalSeconds < 25 && !(up != DateTime.MinValue && (DateTime.UtcNow - up).TotalSeconds > 5))
            {
                System.Threading.Thread.Sleep(200);
                if (np == 0) { var hw = Hwinfos(); if (hw.Count > 0) np = hw[hw.Count - 1].Id; }   // (Windows named none: the newest one)
                if (up == DateTime.MinValue)
                    try
                    {
                        using (var mm = MemoryMappedFile.OpenExisting(@"Global\HWiNFO_SENS_SM2", MemoryMappedFileRights.Read))
                        using (var va = mm.CreateViewAccessor(0, 20, MemoryMappedFileAccess.Read))
                            if (va.ReadUInt32(0) == 0x53695748 && va.ReadInt64(12) >= st0) { up = DateTime.UtcNow; shares = true; }
                    }
                    catch { }
                IntPtr h = IntPtr.Zero;
                while (code == 0 && (h = FindWindowExW(IntPtr.Zero, h, "#32770", null)) != IntPtr.Zero)
                {
                    uint q; GetWindowThreadProcessId(h, out q);
                    if (np != 0 && q == (uint)np && IsWindowVisible(h))
                    {
                        var t = new StringBuilder(256); GetWindowTextW(h, t, 256);
                        if (t.ToString().IndexOf("Sensors", StringComparison.OrdinalIgnoreCase) >= 0) PostMessageW(h, 0x112, (IntPtr)0xF060, IntPtr.Zero);   // SC_CLOSE: into the tray
                    }
                }
                uint fq; uint ft = GetWindowThreadProcessId(GetForegroundWindow(), out fq);
                if (np != 0 && fq == (uint)np && front != IntPtr.Zero && IsWindow(front) && !IsHungAppWindow(front))
                {
                    uint tq; uint tt = GetWindowThreadProcessId(front, out tq), me = GetCurrentThreadId();
                    bool a = AttachThreadInput(me, ft, true), b = AttachThreadInput(ft, tt, true);
                    BringWindowToTop(front);
                    if (b) AttachThreadInput(ft, tt, false);
                    if (a) AttachThreadInput(me, ft, false);
                }
            }
        }
        catch { }
        if (Hwinfos().Count == 0) return 1;   // (it started and left again)
        return code == 0 && !shares ? 5 : code;
    }
    // HWiNFO's manifest asks for uiAccess, and CreateProcess refuses such a program (error 740) from an admin process
    // too: only Windows' own launcher starts it, which the shell reaches. So through the shell, but with the machine's
    // own class for programs (HKLM's exefile): never this account's file associations (HKCU\Software\Classes), which
    // its programs can change. No window of the shell's own, and done before this returns (no message loop here).
    // Its process id (0: Windows named none); throws when it wouldn't start
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct ShellExec
    {
        public int Size; public uint Mask; public IntPtr Hwnd;
        public string Verb, File, Parameters, Directory;
        public int Show; public IntPtr InstApp, IdList;
        public string Class; public IntPtr ClassKey; public uint HotKey; public IntPtr Icon, Process;
    }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool ShellExecuteExW(ref ShellExec info);
    [DllImport("kernel32.dll")] static extern int GetProcessId(IntPtr h);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    static int Launch(string exe)
    {
        using (var b = Lm()) using (var k = b.OpenSubKey(@"SOFTWARE\Classes\exefile"))
        {
            if (k == null) throw new InvalidOperationException("no exefile class");
            // (0x40 its process handle back, 0x3 the class key given, 0x400 no error boxes, 0x100 finished before it returns)
            var i = new ShellExec { Mask = 0x40 | 0x3 | 0x400 | 0x100, File = exe, Directory = Path.GetDirectoryName(exe), Show = 1, ClassKey = k.Handle.DangerousGetHandle() };
            i.Size = Marshal.SizeOf(typeof(ShellExec));
            if (!ShellExecuteExW(ref i)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
            if (i.Process == IntPtr.Zero) return 0;
            try { return GetProcessId(i.Process); } finally { CloseHandle(i.Process); }
        }
    }
    // HWiNFO's INI, as HWiNFO keeps it (the system's ANSI code page): each setting replaced where it is, else put under
    // [Settings] (made at the end when there is none)
    static void Ini(string ini)
    {
        var lines = File.Exists(ini) ? File.ReadAllLines(ini, Encoding.Default).ToList() : new List<string>();
        foreach (var kv in new[] { "SensorsSM=1", "ShowWelcomeAndProgress=0", "SensorsOnly=1", "MinimalizeMainWnd=1", "MinimalizeSensors=1", "MinimalizeSensorsClose=1" })
        {
            var re = new Regex("^" + kv.Substring(0, kv.IndexOf('=') + 1), RegexOptions.IgnoreCase);
            if (lines.Any(l => re.IsMatch(l))) lines = lines.Select(l => re.IsMatch(l) ? kv : l).ToList();
            else if (lines.Any(l => l.Trim().Equals("[Settings]", StringComparison.OrdinalIgnoreCase)))
            {
                var o = new List<string>();
                foreach (var l in lines) { o.Add(l); if (l.Trim().Equals("[Settings]", StringComparison.OrdinalIgnoreCase)) o.Add(kv); }
                lines = o;
            }
            else { lines.Add("[Settings]"); lines.Add(kv); }
        }
        File.WriteAllLines(ini, lines, Encoding.Default);
    }
    // signed by HWiNFO's maker, and Windows' own check of the signature passes
    [StructLayout(LayoutKind.Sequential)] struct TrustFile { public int Size; public IntPtr Path, File, Subject; }
    [StructLayout(LayoutKind.Sequential)] struct TrustData { public int Size; public IntPtr Policy, Sip; public int Ui, Revocation, Choice; public IntPtr Info; public int StateAction; public IntPtr State, Url; public int ProvFlags, UiContext; public IntPtr Settings; }
    [DllImport("wintrust.dll")] static extern int WinVerifyTrust(IntPtr hwnd, ref Guid action, IntPtr data);
    public static bool ByRealix(string file)
    {
        IntPtr p = IntPtr.Zero, f = IntPtr.Zero, d = IntPtr.Zero;
        try
        {
            p = Marshal.StringToHGlobalUni(file);
            var tf = new TrustFile { Size = Marshal.SizeOf(typeof(TrustFile)), Path = p };
            f = Marshal.AllocHGlobal(tf.Size); Marshal.StructureToPtr(tf, f, false);
            // no UI, no revocation check, one file, checked and done in one call
            var td = new TrustData { Size = Marshal.SizeOf(typeof(TrustData)), Ui = 2, Revocation = 0, Choice = 1, Info = f, StateAction = 0 };
            d = Marshal.AllocHGlobal(td.Size); Marshal.StructureToPtr(td, d, false);
            var g = new Guid("00AAC56B-CD44-11d0-8CC2-00C04FC295EE");   // WINTRUST_ACTION_GENERIC_VERIFY_V2
            if (WinVerifyTrust(new IntPtr(-1), ref g, d) != 0) return false;
            var c = new System.Security.Cryptography.X509Certificates.X509Certificate2(System.Security.Cryptography.X509Certificates.X509Certificate.CreateFromSignedFile(file));
            if (!Regex.IsMatch(c.Subject, "^CN=\"?(REALiX, s\\.r\\.o\\.|Martin Malik - REALiX)\"?(,|$)")) return false;   // (the second: up to version 8.0)
            // (and its chain ends in a root the whole PC trusts: one put in this account's own store, which its programs
            // can do, doesn't count. An expired certificate is fine: the signature has its time stamp)
            var ch = new System.Security.Cryptography.X509Certificates.X509Chain(true);
            ch.ChainPolicy.RevocationMode = System.Security.Cryptography.X509Certificates.X509RevocationMode.NoCheck;
            ch.ChainPolicy.VerificationFlags = System.Security.Cryptography.X509Certificates.X509VerificationFlags.IgnoreNotTimeValid | System.Security.Cryptography.X509Certificates.X509VerificationFlags.IgnoreCtlNotTimeValid;
            try { return ch.Build(c); } finally { ch.Reset(); }
        }
        catch { return false; }
        finally
        {
            if (d != IntPtr.Zero) Marshal.FreeHGlobal(d);
            if (f != IntPtr.Zero) Marshal.FreeHGlobal(f);
            if (p != IntPtr.Zero) Marshal.FreeHGlobal(p);
        }
    }
}
