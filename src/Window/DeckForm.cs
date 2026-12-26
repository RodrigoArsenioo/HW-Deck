using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

partial class DeckForm : Form
{
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern int GetSystemMetricsForDpi(int nIndex, uint dpi);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern uint GetDpiForSystem();
    const int WM_NCLBUTTONDOWN = 0xA1;
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";

    readonly string appDir = AppDomain.CurrentDomain.BaseDirectory, dataDir;
    readonly DeckSource src;
    readonly History hist;
    readonly Alerts alerts = new Alerts();
    readonly Games games;
    readonly NotifyIcon tray;
    readonly WebView2 wv;
    readonly Timer timer;
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
    readonly bool fake, customData;
    bool flushAsked, flushDone;   // (a quit waits for the page's waiting saves)
    bool exiting, startHidden, pageReady, force, wasShowing, paused, nonClient = true, wvFailed, restoreMax;
    long notOkSince;
    bool restarting;   // a HWiNFO restart under way
    // settings.json was damaged: no trims by days nobody chose, in this run and the next ones, each log until its days
    // are set again
    bool settingsBad { get { return settings.ContainsKey("daysUnknown"); } }
    bool DaysSet(string k) { return !settingsHeld && (!settingsBad || settings.ContainsKey(k)); }   // (held: the real days unknown this run)
    bool settingsHeld;   // settings.json held by another program at start: defaults (never saved over it) until it can be read
    // the run started on an empty set, so every key in it now was set in this run: those stay on top of the file's
    void RetrySettings()
    {
        settingsHeld = false;
        var d = ReadSettings(1);
        if (settingsHeld) return;
        bool changed = settings.Count > 0;
        foreach (var kv in settings) d[kv.Key] = kv.Value;
        settings = d; games.MergeWithin = MergeMins() * 60;
        Log("settings.json read after all" + (changed ? ", with the changes made meanwhile" : ""));
        if (changed) SaveSettings();
        SettingsPasses();   // (the start's passes, held then)
        TrimLogs();   // (the start's trims ran on unknown days: nothing cut then)
        if (src.Frames != null && FpsWanted && !Brand.NoActions) Try(() => src.Frames.Start());
        if (pageReady) SendSettings();
    }
    void SettingsPasses()
    {
        // (a note for each update, stacked. notesSeen: the version whose notes were seen. The first
        // start with them: the oldest version this install ran (its app.log), so an update to this one still gets the
        // notes of every update it went through before there were notes, and no others; none, a new install: this one,
        // nothing to catch up on. A test copy starts with nothing to show)
        if (!(settings.ContainsKey("notesSeen") && settings["notesSeen"] is string)) { settings["notesSeen"] = (fake && Ver(Environment.GetEnvironmentVariable("HWDECK_RUNVER")) == null ? null : OldestStartIn(P("app.log"))) ?? AppInfo.Run; SaveSettings(); }   // (a test copy told to run as a version, even this one, reads its app.log like an install)
        // (the sessions from before 2.0.1, once per data folder. estBefore: the first start of 2.0.1 or 2.0.2 in
        // its app.log, else this one, kept from the first try; estDone once a pass read and wrote both files; estNote:
        // how many changed, for the page's note until its X)
        if (!true.Equals(settings.ContainsKey("estDone") ? settings["estDone"] : null))
        {
            long before = 0; try { if (settings.ContainsKey("estBefore")) before = Convert.ToInt64(settings["estBefore"]); } catch { }
            if (before <= 0) before = Games.PaceStartIn(P("app.log"));
            settings["estBefore"] = before;
            int changed;
            if (Games.ReestimateFiles(new[] { P("games.log"), P("games.log.bak") }, games.LogLock, Log, before, out changed)) { settings["estDone"] = true; if (changed > 0) settings["estNote"] = changed; }
            SaveSettings();
        }
    }
    Dictionary<string, object> ReadSettings(int tries = 5)
    {
        string p = P("settings.json"), text = null;
        if (!File.Exists(p)) return new Dictionary<string, object>();
        bool missing; text = Disk.ReadHeld(p, tries, out missing);   // (a sync or backup tool can hold it for a moment at logon: that isn't damage)
        if (missing) return new Dictionary<string, object>();
        if (text == null) { if (tries > 1) Log("settings.json is held by another program: running on defaults, read again every 5 s, not saving over it"); settingsHeld = true; return new Dictionary<string, object>(); }
        try { var d = json.DeserializeObject(text) as Dictionary<string, object>; if (d != null) return d; } catch { }
        // damaged: kept aside (the next save would write over it), and the days count as unknown
        Log("settings.json can't be read: kept aside, nothing trimmed by days until they are set again");
        string bad = P("settings.json.bad-" + Disk.FileStamp());
        var fresh = new Dictionary<string, object> { { "daysUnknown", true } };
        if (Try(() => File.Move(p, bad))) Try(() => SaveFile("settings", fresh));   // (saved at once: a run that ends before any other save still leaves the flag)
        return fresh;
    }
    string stateBad;                        // a state.json that couldn't be read, kept under this name
    HashSet<string> pmKeys = new HashSet<string>(); int pmVersion = -1;
    int sentVersion = -1;
    long lastSecond, lastSave = Source.Unix(), lastFull = Source.Unix(), lastHwPath, wokeAt;
    HashSet<string> subCells = new HashSet<string>(), subRows = new HashSet<string>();
    Dictionary<string, Games.Lines> gated = new Dictionary<string, Games.Lines>();
    Dictionary<string, int> index = new Dictionary<string, int>();
    int indexVersion = -1;
    object layout;                          // the working layout, for the warning log
    Dictionary<string, object> settings;
    MenuItem autoItem;
    readonly string runName;                // the Start with Windows entry: one per data folder

    string P(string name) { return Path.Combine(dataDir, name); }
    // called from the UI thread and from background ones (the speed test, games, updates, prompts): one write at a time
    readonly object logGate = new object();
    void Toast(string text) { var r = Msg("toast"); r["text"] = text; Post(r); }
    void Log(string s)
    {
        lock (logGate)
            try
            {
                string p = P("app.log");
                var fi = new FileInfo(p);
                if (fi.Exists && fi.Length > 1000000) { try { File.Delete(p + ".old"); File.Move(p, p + ".old"); } catch { } }
                Disk.Append(p, AppInfo.Stamp() + "  " + s + "\r\n");
            }
            catch { }
    }

    public DeckForm(bool min, string data, bool custom, int fakeN)
    {
        startHidden = min;
        dataDir = data; customData = custom;
        Directory.CreateDirectory(dataDir);
        Directory.CreateDirectory(P("slots"));
        fake = fakeN > 0;
        if (fake && Ver(Environment.GetEnvironmentVariable("HWDECK_RUNVER")) != null) AppInfo.Run = Environment.GetEnvironmentVariable("HWDECK_RUNVER");
        if (NoFocus) focusAtStart = GetForegroundWindow();
        src = new DeckSource(fake ? (Source)new FakeSource(fakeN) : new HwSource());
        src.Inner.Note = s => Log(s);
        Net.Log = s => Log(s); Net.Fake = fake; Net.NetFile = P("net.json"); Net.Load();
        ExtSetup();

        Net.Toast = why => { try { BeginInvoke((Action)(() => { Toast(why); })); } catch { } };
        alerts.Conn = src.Conn;
        hist = new History(dataDir);
        games = new Games(dataDir, Log);
        // (tests: a copy blind to the games running on this PC, so a run during a game gets only its made-up ones)
        if (fake && Environment.GetEnvironmentVariable("HWDECK_NOGAMES") == "1") games.Pretend(null, false);
        runName = custom ? Brand.Name + " (" + Path.GetFileName(data) + " " + ((uint)data.ToLowerInvariant().Aggregate(2166136261u, (h, ch) => (h ^ ch) * 16777619u)).ToString("x8") + ")" : Brand.Name;
        settings = ReadSettings();
        Net.On = settings.ContainsKey("netTest") && true.Equals(settings["netTest"]);   // (the speed test's switch, off unless turned on)
        Net.Gaming = () => games != null && games.Game != null && Source.Unix() - games.Seen <= 6;
        games.MergeWithin = MergeMins() * 60;
        // (the start's passes over settings.json, the update notes seen and the sessions' re-estimate, run on the file as it
        // is: held by another program, they wait for RetrySettings, or the oldest version's notesSeen would go over the
        // file's, and every note put away would come back)
        if (!settingsHeld) SettingsPasses();
        // the game's own frames (Settings: Accurate game fps): on when it was turned on and Windows lets this account trace
        // (trace names are for the whole PC: the account's own id in it, so two accounts signed in at once don't stop each other's)
        if (!fake) { src.Frames = new Frames(runName + " frames " + System.Security.Principal.WindowsIdentity.GetCurrent().User.Value); if (FpsWanted && !Brand.NoActions) src.Frames.Start(); }   // (a test copy never takes over the trace)
        // (a session over 10 minutes quiet, the PC asleep, is about to end: not its length with the sleep in it)
        // (the game gone, in its grace: held at its last counted second, as the session is)
        // (play is the time the game is the window in front, so alt-tabbed and its breaks don't count)
        src.GameMin = () => { string g = games.Game; long since = games.Since, last = games.LastFed, now = Source.Unix(); return g != null && since > 0 && !(last > 0 && now - last > 600) ? Math.Max(0, games.FrontSecs) / 60.0 : double.NaN; };
        var st = ReadFile("state", true) as Dictionary<string, object>;
        if (st != null && st.ContainsKey("L")) layout = st["L"];
        TrimLogs();

        Text = Brand.Name;
        // sizes in logical pixels, scaled to the screen (225% on a 4K screen would otherwise make a postage stamp)
        float k = 1f;
        try { k = GetDpiForSystem() / 96f; } catch { }   // DeviceDpi still says 96 before the window exists
        // it opens on the screen under the mouse; a copy that never takes the focus (a test's) on another screen than the
        // main one when there is one, away from a game or work there
        var wa = (NoFocus ? Screen.AllScreens.FirstOrDefault(sc => !sc.Primary) ?? Screen.PrimaryScreen : Screen.FromPoint(Cursor.Position)).WorkingArea;
        Width = Math.Min((int)(1320 * k), (int)(wa.Width * 0.9)); Height = Math.Min((int)(840 * k), (int)(wa.Height * 0.9));
        if (NoFocus) { StartPosition = FormStartPosition.Manual; Location = new Point(wa.X + 40, wa.Y + 40); }
        else StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(13, 13, 13);
        FormBorderStyle = FormBorderStyle.Sizable;   // native snap and maximize; the caption is drawn by the page
        minTrack = new Size(Math.Min((int)(MinWidth * k), wa.Width / 2), Math.Min((int)(MinHeight * k), wa.Height / 2));
        string icoPath = Path.Combine(appDir, "app.ico");
        try { Icon = File.Exists(icoPath) ? new Icon(icoPath) : Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        // (tests, with their own --data: HWDECK_SCREEN_GONE=a-b, seconds after the start when only the main screen counts as there)
        string[] gone = customData ? (Environment.GetEnvironmentVariable("HWDECK_SCREEN_GONE") ?? "").Split('-') : new string[0];
        if (gone.Length != 2 || !int.TryParse(gone[0], out goneFrom) || !int.TryParse(gone[1], out goneTo)) goneFrom = -1; else goneAt = DateTime.UtcNow;
        RestoreWin();
        ResizeBegin += delegate { moving = true; movedFrom = Bounds; };
        ResizeEnd += delegate { moving = false; if (fitAfterMove) { fitAfterMove = false; FitToScreen(); } SaveWin(Bounds != movedFrom); };   // (a click on the title bar moves nothing)
        Resize += delegate { NoteNormal(); if (WindowState != FormWindowState.Minimized) { restoreMax = WindowState == FormWindowState.Maximized; PostMax(); } };
        Move += delegate { NoteNormal(); };
        Shown += delegate { FitToScreen(); };

        wv = new WebView2();
        wv.Dock = DockStyle.Fill;
        wv.DefaultBackgroundColor = Color.FromArgb(13, 13, 13);
        // the browser cache goes to LocalAppData, never next to the exe (Program Files is read-only); a run with its
        // own --data folder gets its own cache too, so a test instance can't clash with the real one
        wv.CreationProperties = new CoreWebView2CreationProperties { UserDataFolder = customData ? P("WebView2")
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Brand.Name, "WebView2") };
        Controls.Add(wv);
        wv.CoreWebView2InitializationCompleted += OnWvReady;
        HandleCreated += delegate
        {
            // (a copy that never takes the focus never covers anything either: under every window before its first show)
            if (NoFocus) SetWindowPos(Handle, (IntPtr)1 /*HWND_BOTTOM*/, 0, 0, 0, 0, 0x0001 /*NOSIZE*/ | 0x0002 /*NOMOVE*/ | 0x0010 /*NOACTIVATE*/);
            // the size limits for the monitor the window opened on (window.json may put it on another one)
            try
            {
                uint dpi = GetDpiForWindow(Handle);
                var wa2 = Screen.FromHandle(Handle).WorkingArea;
                if (dpi > 0) minTrack = MinTrackFor((int)dpi, wa2);
                if (!winAsked.IsEmpty && WindowState == FormWindowState.Normal && Bounds != winAsked) Log("window opened " + WinTxt(Bounds, false) + " at " + dpi + " dpi, not where window.json put it");
            }
            catch { }
            BeginInvoke((Action)FitToScreen);
            if (showAsked) BeginInvoke((Action)ShowWin);
            try
            {
                wv.EnsureCoreWebView2Async(null).ContinueWith(t => { if (t.IsFaulted) Try(() => BeginInvoke((Action)(() => WebViewFailed(t.Exception.GetBaseException())))); });
            }
            catch (Exception ex) { WebViewFailed(ex); }
        };

        // the notification area draws small icons: take the frame made for that size, not a scaled large one
        Icon trayIcon = null;
        try { if (File.Exists(icoPath)) trayIcon = new Icon(icoPath, SystemInformation.SmallIconSize); } catch { }
        tray = new NotifyIcon { Icon = trayIcon ?? Icon ?? SystemIcons.Application, Text = Brand.Name, Visible = true };
        var menu = new ContextMenu();
        menu.MenuItems.Add("Open " + Brand.Name, delegate { ShowWin(); });
        menu.MenuItems.Add(new MenuItem("Restart HWiNFO", delegate { RestartHwinfo('t'); }) { Enabled = !fake });
        autoItem = new MenuItem("Start with Windows", delegate { SetAutostart(!Autostart()); if (pageReady) SendSettings(); });   // (an open Settings shows it too)
        menu.MenuItems.Add(autoItem);
        menu.Popup += delegate { autoItem.Checked = Autostart(); };
        menu.MenuItems.Add("-");
        menu.MenuItems.Add("Exit", delegate { exiting = true; tray.Visible = false; Application.Exit(); });
        tray.ContextMenu = menu;
        tray.DoubleClick += delegate { ShowWin(); };
        tray.MouseClick += delegate(object s, MouseEventArgs e) { if (e.Button == MouseButtons.Left) ShowWin(); };
        tray.BalloonTipClicked += delegate { ShowWin(); };

        FormClosing += delegate(object s, FormClosingEventArgs e)
        {
            // a quit: the page's saves still waiting (a change made just now) go first, then the quit
            if (exiting) ArmExitWatch();
            if (exiting && !flushDone && !ending && pageReady && e.CloseReason != CloseReason.WindowsShutDown) { e.Cancel = true; FlushThenQuit(); return; }
            SaveWin();
            if (!exiting && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; HideToTray(); }   // X = to the tray; never veto shutdown
            // Windows asks to end the session: save now, but another app can still cancel it, so the exit mark and
            // the tray wait for WM_ENDSESSION
            else if (!exiting && e.CloseReason == CloseReason.WindowsShutDown) SaveData();
            else { tray.Visible = false; SaveAll(); }
        };
        Application.ApplicationExit += delegate { SaveAll(); };
        AppendLog("alerts.log", AppInfo.Stamp() + "  MARK    app start");

        timer = new Timer { Interval = 250 };
        timer.Tick += OnTick;
        timer.Start();   // history, warnings and games run from the start, page or not
        if (Environment.GetEnvironmentVariable("HWDECK_TRACE") == "1") UiTrace.Start(this, Path.Combine(dataDir, "trace.log"));
        ExtStart();
        ExtStartLate();
        Try(StartPhones);
        Log("start " + AppInfo.Run + " (pid " + Process.GetCurrentProcess().Id + (fake ? ", fake " + fakeN : "") + ", data " + dataDir + ")");
    }

    long savedAt;
    bool ended;
    // (the saves and the exit mark first: a quit that hangs further on loses nothing; a trace left running stays until
    // Windows restarts)
    void SaveAll()
    {
        ArmExitWatch();
        closeStep = "the history"; SaveData();
        closeStep = "the settings"; if (settingsRetry) SaveSettings();
        closeStep = "game fps"; Try(() => { if (src.Frames != null) src.Frames.Stop(); });
        closeStep = "the exit mark"; EndMark();
        closeStep = "the tasks"; Try(TasksStop);
        closeStep = "the phones"; if (phones != null) Try(phones.Stop);
        closeStep = "the extras"; try { ExtStop(); } catch { }
        ExtStopLate();
        closeStep = "the window and its page closing";
    }
    // a quit that hangs must not leave the app half open: at 20 s one thread logs the step it is stuck on, at 22 s
    // another ends the process (the history is saved by then) so a restart is not kept waiting. Two threads, so a log
    // that is stuck too can't hold up the end; both start up front because a new thread can't start while a stuck
    // quit holds the loader lock
    volatile string closeStep = "the page's last saves";
    int exitWatch;
    void ArmExitWatch()
    {
        if (System.Threading.Interlocked.Exchange(ref exitWatch, 1) != 0) return;
        Try(() => new System.Threading.Thread(() => { System.Threading.Thread.Sleep(20000); Log("quitting hung at " + closeStep + " for 20 s: ended"); }) { IsBackground = true, Name = "exit watch log" }.Start());
        Try(() => new System.Threading.Thread(() => { System.Threading.Thread.Sleep(22000); try { Process.GetCurrentProcess().Kill(); } catch { } }) { IsBackground = true, Name = "exit watch" }.Start());
    }
    bool FpsWanted { get { return !settings.ContainsKey("gameFps") || true.Equals(settings["gameFps"]); } }   // (on unless turned off)
}
