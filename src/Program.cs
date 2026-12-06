// HW Deck: a dashboard for whatever HWiNFO measures. The host reads HWiNFO's shared memory, keeps history, logs
// warnings and game sessions, and stores files; the page (web\index.html in WebView2) owns the layout. Every
// reading has a key that survives restarts and renames: sensor id.instance/reading id, e.g. f0000501.0/01000000.
//   HWDeck.exe            normal start
//   HWDeck.exe -min       start in the tray
//   --fake [N]            a made-up machine with N readings instead of HWiNFO (tests, demos)
//   --data <dir>          keep layouts, slots, logs and history in <dir> instead of %APPDATA%\HW Deck
//   --install-setup, --hwinfo-task, --admin-task ...   the admin work: the installer's, the HWiNFO task's, Settings' (see Elevated)

using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("HW Deck")]
[assembly: System.Reflection.AssemblyProduct("HW Deck")]
[assembly: System.Reflection.AssemblyDescription("A dashboard for whatever HWiNFO measures")]
[assembly: System.Reflection.AssemblyCopyright("MIT License")]
[assembly: System.Reflection.AssemblyVersion(AppInfo.Version + ".0")]       // (from the one version below)
[assembly: System.Reflection.AssemblyFileVersion(AppInfo.Version + ".0")]
[assembly: System.Reflection.AssemblyInformationalVersion(AppInfo.Version)]

static class AppInfo
{
    public const string Version = "3.0.0";
    // the version this copy runs as: a made-up copy (--fake) can run as another with HWDECK_RUNVER (the update
    // notes' test: an install going from one version to the next on one data folder)
    public static string Run = Version;
    // log timestamps in one fixed form whatever the PC's region (its time separator or calendar would break the page's
    // parsing), with the UTC offset so durations stay right across a summer time change
    public static string Stamp() { return DateTime.Now.ToString("yyyy-MM-dd HH:mm:sszzz", System.Globalization.CultureInfo.InvariantCulture); }
}

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        // the admin work and the installer's (see Elevated): before anything else, with no window and no single-instance lock
        if (args.Length > 0 && Elevated.IsVerb(args[0])) { Environment.ExitCode = Elevated.Run(args); return; }
        string data = Brand.DataDir ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), Brand.Name);
        int fake = 0; bool min = false, custom = false, after = false;
        string appDir = AppDomain.CurrentDomain.BaseDirectory;
        if (new[] { @"web\index.html", @"web\deck.js", @"web\deck.css", "Microsoft.Web.WebView2.WinForms.dll", "Microsoft.Web.WebView2.Core.dll", "WebView2Loader.dll" }.Any(f => !File.Exists(Path.Combine(appDir, f))))
        {
            MessageBox.Show(Brand.Name + " is missing some of its files" + (Brand.Updates ? ". Install it again (or Repair it in Settings, Apps), then start it from the Start menu." : " (web\\ and the WebView2 files belong next to " + Path.GetFileName(Application.ExecutablePath) + ")."), Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        for (int i = 0; i < args.Length; i++)
        {
            string a = args[i].ToLowerInvariant();
            if (a == "-min" || a == "--min" || a == "/min") min = true;
            else if (a == "--data")
            {
                string d = i + 1 < args.Length ? args[++i] : null;
                try
                {
                    if (string.IsNullOrWhiteSpace(d) || d.StartsWith("-")) throw new ArgumentException("--data needs a folder after it");
                    data = Path.GetFullPath(d.Trim().Trim('"'));
                    if (data.Length > 3) data = data.TrimEnd('\\');   // "X\" and "X" are one folder (and one running copy)
                    Directory.CreateDirectory(data); custom = true;
                }
                catch (Exception ex) { MessageBox.Show(Brand.Name + " can't use that data folder:\n\n" + (d ?? "") + "\n" + ex.Message, Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
            }
            else if (a == "--after" && i + 1 < args.Length)
            {
                after = true;
                int pid; if (int.TryParse(args[++i], out pid)) try { using (var old = Process.GetProcessById(pid)) old.WaitForExit(20000); } catch { }   // a restart: let the old copy finish saving
            }
            else if (a == "--after-browser" && i + 1 < args.Length)
            {
                // (and its page's browser: a new page would join one still closing; only a WebView2 browser, that pid may be reused)
                int pid; if (int.TryParse(args[++i], out pid)) try { using (var old = Process.GetProcessById(pid)) if (old.ProcessName.Equals("msedgewebview2", StringComparison.OrdinalIgnoreCase)) old.WaitForExit(10000); } catch { }
            }
            else if (a == "--fake") { fake = 300; int n; if (i + 1 < args.Length && int.TryParse(args[i + 1], out n)) { fake = Math.Max(1, Math.Min(20000, n)); i++; } }
            else if (a == "--updated" && i + 1 < args.Length) { int c; if (int.TryParse(args[++i], out c)) DeckForm.UpdateResult = c; }   // (Update now's script, see UpdateNow)
            else if (a == "--relaunch" && i + 1 < args.Length) { int c; if (int.TryParse(args[++i], out c)) DeckForm.Relaunches = c; }   // (how many times in a row the page's browser died)
            else if (a == "--gpu-relaunch" && i + 1 < args.Length) { int c; if (int.TryParse(args[++i], out c)) DeckForm.GpuRelaunches = c; }   // (and its GPU process: a tally of its own)
            // (a TEST copy on a made-up HWiNFO block, fakehw.exe, named by HWDECK_HWMAP; it changes
            // nothing on the PC. No real start passes it)
            else if (a == "--hwtest") { string mn = Environment.GetEnvironmentVariable("HWDECK_HWMAP"); if (!string.IsNullOrEmpty(mn)) HwSource.MapName = mn; Brand.NoActions = true; DeckForm.OtherArgs.Add(args[i]); }
            else DeckForm.OtherArgs.Add(args[i]);   // (a build's own, like HW Dashboard's --test: kept for a restart)
        }
        // made-up values never go into the real history and logs: a demo without --data gets its own folder
        if (fake > 0 && !custom) data = Path.Combine(data, "demo");
        bool created;
        // one instance per data folder (a test run with --data can sit next to the real one); starting it again
        // brings the running one forward instead of doing nothing
        ulong h = 14695981039346656037UL;
        foreach (char c in data.ToLowerInvariant()) { h ^= c; h *= 1099511628211UL; }
        string id = h.ToString("x16");
        System.Threading.Mutex mu;
        try { mu = new System.Threading.Mutex(true, "HWDeck-" + id, out created); }
        catch (UnauthorizedAccessException)
        {
            // the copy running on this data folder runs as admin: this one can't even look at it
            if (!min) MessageBox.Show(Brand.Name + " is already running as administrator. Quit it from its tray icon first, then start it again.", Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        // a restart whose old copy is still letting go: wait for it instead of quitting (and leaving no HW Deck at all)
        if (!created && after) try { created = mu.WaitOne(30000); } catch (System.Threading.AbandonedMutexException) { created = true; }
        if (!created)
        {
            // the running copy shows its window (unless this launch asked for the tray, -min); this launch passes on its right to bring a window to the front
            // a running copy answers (HWDeck-shown-); one that was quitting just then doesn't, and lets go in a moment:
            // this launch then starts after all, instead of leaving none. (An answer left from an earlier launch that gave
            // up is cleared first.)
            bool asked = false;
            System.Threading.EventWaitHandle ack = null;
            try { System.Threading.EventWaitHandle.TryOpenExisting("HWDeck-shown-" + id, out ack); if (ack != null) ack.Reset(); } catch { }
            try { System.Threading.EventWaitHandle ev; if (!min && System.Threading.EventWaitHandle.TryOpenExisting("HWDeck-show-" + id, out ev)) { AllowSetForegroundWindow(-1); ev.Set(); ev.Dispose(); asked = true; } } catch { }
            if (asked)
            {
                bool answered = false;
                try { answered = ack != null && ack.WaitOne(3000); } catch { }
                if (!answered) try { created = mu.WaitOne(10000); } catch (System.Threading.AbandonedMutexException) { created = true; }
            }
            if (!created) return;
        }
        if (fake == 0 && !custom) DeckForm.UpdateMarker();   // (the copy that runs: a launch that only brought the running one forward left the note)
        var show = new System.Threading.EventWaitHandle(false, System.Threading.EventResetMode.AutoReset, "HWDeck-show-" + id);
        var shown = new System.Threading.EventWaitHandle(false, System.Threading.EventResetMode.AutoReset, "HWDeck-shown-" + id);
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += delegate(object s, System.Threading.ThreadExceptionEventArgs e) { Crash(data, e.Exception); };
        AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e) { Crash(data, e.ExceptionObject as Exception); };
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        DeckForm form;
        try { form = new DeckForm(min, data, custom || fake > 0, fake); }
        catch (Exception ex)
        {
            Crash(data, ex);
            MessageBox.Show(Brand.Name + " couldn't start:\n\n" + ex.Message, Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        // the flag first, then the handle: a window made in between still sees the flag (HandleCreated shows it)
        System.Threading.ThreadPool.RegisterWaitForSingleObject(show, delegate { if (form.Quitting) return; shown.Set(); form.showAsked = true; if (form.IsHandleCreated) { try { form.BeginInvoke((Action)form.ShowWin); } catch { } } }, null, -1, false);
        System.Threading.ThreadPool.QueueUserWorkItem(delegate { DeckForm.UpdateLeftovers(); });
        Application.Run(form);
        GC.KeepAlive(mu); GC.KeepAlive(show); GC.KeepAlive(shown);
    }
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
    // an error nothing else caught: into app.log instead of the .NET error dialog
    static void Crash(string dir, Exception ex)
    {
        try { File.AppendAllText(Path.Combine(dir, "app.log"), AppInfo.Stamp() + "  unhandled: " + ex + "\r\n"); } catch { }
    }
}
