using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

// the main window, continued: a build's extras, the page in WebView2 and its messages
partial class DeckForm
{
    // ---- extras: a build may add readings (Extra), cell kinds (web\extras.js) and messages of its own ("x.*" both
    // ways); HW Deck itself has none, so these calls compile away ----
    partial void ExtStart();                                            // the end of the constructor: add to src.Extras
    partial void ExtMessage(string t, Dictionary<string, object> m);    // a message from the page whose type starts "x."
    partial void ExtSecond(long now);                                   // once a second, after the history sample
    partial void ExtStop();                                             // quitting or the session ending: save what it keeps
    partial void ExtFeedHidden(ref bool on);                            // the window hidden: on = the page still gets each second (a build that draws elsewhere from them)
    partial void ExtSetup();                                            // the start, once the data folder is known: its own files and logs
    partial void ExtStartLate();                                        // the end of the start, after ExtStart: its own devices
    partial void ExtStopLate();                                         // quitting, after ExtStop: its own devices let go, last saves
    partial void ExtOther(string t, Dictionary<string, object> m);      // any other message from the page HW Deck doesn't know
    partial void ExtFeed(long now);                                     // once a second, before ExtSecond: what it feeds from the readings
    partial void ExtRetry(long now, ref string failed);                 // once a second: its own file that couldn't be saved, tried again (failed: the toast's words)
    partial void ExtTick(Dictionary<string, object> tk);                // the second's tick to the page: its own fields
    partial void ExtPowerSetting(IntPtr setting);                       // a power setting Windows says changed (one it registered for)
    void SaveData()
    {
        long ago = Source.Unix() - savedAt;
        if (ago >= 0 && ago < 5) return;   // the window closing and the app exiting both ask (the clock set back since: saved)
        savedAt = Source.Unix();
        hist.CloseOpen(); hist.Save(true); hist.DropOpen(); games.Flush(); ClosePace();
    }
    void EndMark()
    {
        if (ended) return;
        ended = true; timer.Stop();   // no tick logs anything after the mark
        alerts.Mark("app exit"); WriteAlerts();   // open episodes end now, not at the next start
    }

    // to the tray: WebView2 is told it is hidden too, or it keeps drawing (and animating) for nobody
    void HideToTray()
    {
        SaveWin();
        Try(() => wv.Visible = false);
        SlimPage(true);
        Hide();
        if (!true.Equals(settings.ContainsKey("trayHint") ? settings["trayHint"] : null))
        {
            settings["trayHint"] = true; SaveSettings();
            Try(() => tray.ShowBalloonTip(6000, Brand.Name + " is still running", "It keeps checking your lines from here. Click the icon to open it, right-click it to exit.", ToolTipIcon.None));
        }
    }

    // in the tray the page's processes give back what memory they can (caches, unused pages); on the show, normal again. Not
    // while the hidden page is still fed (ExtFeedHidden): it works on
    bool slim;   // (so it is now)
    void SlimPage(bool on)
    {
        if (on) { bool fed = false; ExtFeedHidden(ref fed); if (fed) return; }
        bool did = Try(() => { var l = on ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal; if (wv.CoreWebView2 != null && wv.CoreWebView2.MemoryUsageTargetLevel != l) wv.CoreWebView2.MemoryUsageTargetLevel = l; });
        if (did && wv.CoreWebView2 != null) slim = on;   // (not done: tried again)
    }

    static bool Try(Action a) { try { a(); return true; } catch { return false; } }   // runs a; false when it threw (for calls whose failure doesn't matter, such as a setting an older WebView2 runtime may not have)
    void WebViewFailed(Exception ex)
    {
        if (wvFailed) return;
        wvFailed = true;
        Log("webview failed: " + ex);
        bool missing = ex is WebView2RuntimeNotFoundException;
        if (MessageBox.Show(Brand.Name + " draws its window with the Microsoft Edge WebView2 Runtime, and it could not start" +
                            (missing ? ": it isn't installed on this PC." : ":\n\n" + (ex != null ? ex.Message : "unknown error")) +
                            "\n\nWindows 11 has it built in; on Windows 10 it may be missing. Open Microsoft's download page?",
                            Brand.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes)
            Try(() => Process.Start("https://go.microsoft.com/fwlink/p/?LinkId=2124703"));
        exiting = true; tray.Visible = false; Application.Exit();
    }
    void OnWvReady(object s, CoreWebView2InitializationCompletedEventArgs e)
    {
        if (!e.IsSuccess) { WebViewFailed(e.InitializationException); return; }
        var core = wv.CoreWebView2;
        Try(() => browserPid = core.BrowserProcessId);
        // an app, not a browser: no dev tools (unless a test asked for the debug port), no browser keys (print, find,
        // reload), no autofill, no zoom, nothing dropped or clicked can take the page somewhere else
        bool debug = (Environment.GetEnvironmentVariable("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS") ?? "").Contains("remote-debugging");
        // the title bar is NOT a css app-region: WebView2 applies those regions to its windows on this thread after every
        // layout change, and while views were switched that took this thread for seconds (no ticks: the clock froze and
        // skipped seconds). The page asks for the drag instead (Win "drag"). HWDECK_NONCLIENT=1 turns regions back on
        // (diagnostics)
        nonClient = Environment.GetEnvironmentVariable("HWDECK_NONCLIENT") == "1" && Try(() => core.Settings.IsNonClientRegionSupportEnabled = true);   // css app-region: drag = the window caption (else the page asks for a drag)
        Try(() => core.Settings.IsStatusBarEnabled = false);
        Try(() => core.Settings.IsZoomControlEnabled = false);
        Try(() => core.Settings.AreDefaultContextMenusEnabled = false);
        Try(() => core.Settings.AreDevToolsEnabled = debug);
        Try(() => core.Settings.AreBrowserAcceleratorKeysEnabled = false);
        Try(() => core.Settings.IsGeneralAutofillEnabled = false);
        Try(() => core.Settings.IsPasswordAutosaveEnabled = false);
        Try(() => core.Settings.IsPinchZoomEnabled = false);
        Try(() => core.Settings.IsSwipeNavigationEnabled = false);
        Try(() => wv.AllowExternalDrop = false);
        core.NavigationStarting += delegate(object s2, CoreWebView2NavigationStartingEventArgs ev)
        {
            if (!ev.Uri.StartsWith("https://hwdeck.example/", StringComparison.OrdinalIgnoreCase)) ev.Cancel = true;
        };
        core.NewWindowRequested += delegate(object s2, CoreWebView2NewWindowRequestedEventArgs ev) { ev.Handled = true; };
        Try(() => core.DownloadStarting += delegate(object s2, CoreWebView2DownloadStartingEventArgs ev) { ev.Cancel = true; });
        // not a .local name: those wait for a network name lookup before the page can load
        core.SetVirtualHostNameToFolderMapping("hwdeck.example", Path.Combine(appDir, "web"), CoreWebView2HostResourceAccessKind.DenyCors);
        core.WebMessageReceived += OnMsg;
        core.ProcessFailed += delegate(object s2, CoreWebView2ProcessFailedEventArgs ev)
        {
            Log("webview process failed: " + ev.ProcessFailedKind);
            // the page's process died: load it again; the browser itself died: only a new start helps; the GPU process
            // comes back by itself, but one that came back while the graphics driver was being swapped (a driver update
            // or reset) can leave the page drawn on the CPU, at a few fps, until the browser starts again: a new start
            // once that settles (MaybeGpuRestart); the rest (utility processes) come back by themselves
            if (ev.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited || ev.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive)
                Try(() => { pageReady = false; wv.CoreWebView2.Reload(); });
            else if (ev.ProcessFailedKind == CoreWebView2ProcessFailedKind.GpuProcessExited && !exiting && !ending)
            { gpuLost = true; gpuLostAt = Environment.TickCount; }   // (each new loss pushes the start back)
            else if (ev.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited && !exiting && !ending)   // at a sign-out Windows may end the browser first
                Try(() =>
                {
                    // (a browser that keeps dying: after the third time within minutes, no more starts, it says so)
                    int next = NextRelaunch(false);
                    if (next > 2) { Log("the page's browser keeps closing: not started again"); exiting = true; tray.Visible = false; MessageBox.Show(Brand.Name + "'s page keeps closing (its WebView2 browser stopped " + next + " times in a few minutes), so " + Brand.Name + " stopped. Start it again later, or repair the Microsoft Edge WebView2 Runtime in Settings, Apps.", Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning); Application.Exit(); return; }
                    Relaunch(next, false);
                });
        };
        // the page's files changed (an update): WebView2 may keep serving the old ones from its cache for a while (the
        // folder mapping sends no cache headers), so its disk cache is cleared once before the page loads
        string stamp = PageStamp(), seen = settings.ContainsKey("pageStamp") ? settings["pageStamp"] as string : null;
        Action go = () => core.Navigate("https://hwdeck.example/index.html");
        if (stamp == seen) { go(); return; }
        Action keep = () => { settings["pageStamp"] = stamp; SaveSettings(); };
        try { core.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache).ContinueWith(t => Try(() => BeginInvoke((Action)(() => { if (t.Status == System.Threading.Tasks.TaskStatus.RanToCompletion) keep(); go(); })))); }
        catch { keep(); go(); }   // a WebView2 runtime without it: load as before (and don't try again every start)
    }
    // the page's files as they are now: names, sizes and times
    string PageStamp()
    {
        try { return string.Join("|", Directory.GetFiles(Path.Combine(appDir, "web")).OrderBy(f => f).Select(f => { var i = new FileInfo(f); return i.Name + ":" + i.Length + ":" + i.LastWriteTimeUtc.Ticks; })); }
        catch { return ""; }
    }

    // the page sends every save it still holds (a change of the last 300 ms) and answers 'flushed'
    void FlushPage() { if (pageReady) Post(new Dictionary<string, object> { { "t", "flush" } }); }
    void FlushThenQuit()
    {
        if (flushAsked) return; flushAsked = true;
        var t = new Timer { Interval = 800 }; t.Tick += delegate { t.Stop(); t.Dispose(); QuitFlushed(); }; t.Start();   // (a page that never answers)
        FlushPage();
    }
    void QuitFlushed() { if (flushDone) return; flushDone = true; Application.Exit(); }
    // to the page; a phone's question is answered to that phone, and what concerns everyone goes to the phones too (awayOnly: only there, the window here is hidden)
    void Post(Dictionary<string, object> m, bool awayOnly = false)
    {
        string t = m["t"] as string ?? "", j; try { j = json.Serialize(m); } catch { return; }
        if (cur != null && (Answers.Contains(t) || t.StartsWith("x.tz"))) { cur.Send(j); return; }
        if (!awayOnly) try { long a = UiTrace.Now(); wv.CoreWebView2.PostWebMessageAsJson(j); if (UiTrace.on) UiTrace.Took("post " + t + " " + j.Length + " B", a); } catch { }
        if (phones != null && !PageOnly.Contains(t) && !t.StartsWith("x.tz") && !t.StartsWith("tk")) foreach (var c in PhonesOn()) c.Send(j, t == "x.live");
    }
    static Dictionary<string, object> Msg(string t) { return new Dictionary<string, object> { { "t", t } }; }

    void OnMsg(object s, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!(e.Source ?? "").StartsWith("https://hwdeck.example/", StringComparison.OrdinalIgnoreCase)) return;   // only our own page
        Dictionary<string, object> m;
        try { m = json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson); } catch { return; }
        if (m == null) return;
        OnAsk(m.ContainsKey("t") ? m["t"] as string : null, m);
    }
    // a message from the page here, or from a phone's (cur)
    void OnAsk(string t, Dictionary<string, object> m)
    {
        try
        {
            switch (t)
            {
                case "phones": PhoneAsk(m); break;
                case "ready": pageReady = true; sentVersion = -1; subCells.Clear(); subRows.Clear(); lgLen = -2; SendState(); PostMax(); force = true; OnTick(null, null); break;
                case "sub": Subscribe(m); break;
                case "save":
                    {
                        string f = m["file"] as string;
                        if (f == null || !PageFile.IsMatch(f)) break;
                        // (a view save made before the page got the view it shows now: that one would go over it)
                        if (f == "state" && m.ContainsKey("gen") && Convert.ToInt64(m["gen"]) != stateGen) { Log("not saving state: made before the page got its view"); break; }
                        bool saved = false;
                        try { saved = SaveFile(f, m["data"]); }
                        catch (Exception ex)
                        {
                            // (the view: the page is asked for it again in 5 s, until it goes in; one toast and log line for the run)
                            if (f != "state" || !stateFailing) { Log("saving " + f + " failed: " + ex.Message); Toast("Couldn't save the layout: " + (ex is IOException || ex is UnauthorizedAccessException ? "its file can't be written now" : ex.Message) + (f == "state" ? ", trying again" : "")); }
                            if (f == "state") { stateFailing = true; stateRetryAt = Source.Unix() + 5; }
                            // (a slot: the page gets it as it is on disk, so it stops taking the view as saved there)
                            else
                            {
                                string fn = f.Replace('/', '\\');
                                var back = new Dictionary<string, object>(); back[(f[f.Length - 1] - '1').ToString()] = ReadFile(fn, false, 1);
                                if (!heldFiles.Contains(fn)) { var rs = Msg("slots"); rs["slots"] = back; Post(rs); }   // (held: the Tick sends it once free, as at the start)
                            }
                        }
                        // (a slot another program held when the page started isn't saved over: said so; the view's start toast says it for state)
                        if (!saved && f != "state" && heldFiles.Contains(f.Replace('/', '\\'))) { Toast("That slot is open in another program, like a sync or a backup tool. Save again in a moment"); }
                        // (the warnings and game reports follow the view as written: not one that was only refused)
                        if (f == "state" && saved && stateFailing) { stateFailing = false; stateRetryAt = 0; Log("state saved after all"); }
                        if (f == "state" && saved) { var d = m["data"] as Dictionary<string, object>; layout = d != null && d.ContainsKey("L") ? d["L"] : null; RefreshRules(); }
                        if (saved && phones != null) { if (AnyPhone) pageSig = Sig() ?? pageSig; SaidShared(); }   // (its phones show it too)
                    }
                    break;
                case "hist":
                    {
                        string key = m["key"] as string, range = m["range"] as string;
                        var h = hist.Range(key, range);
                        // the bottleneck: the share of each minute (block) each call held (an average of the calls means nothing)
                        if (key == Bottleneck.Key) for (int i = 0; i < 3; i++) h["s" + "gcf"[i]] = hist.Range(Bottleneck.ShareKeys[i], range)["avg"];
                        h["t"] = "hist"; Post(h);
                    }
                    break;
                case "lastval":   // (readings of the layout HWiNFO isn't sharing now: when each last had a value)
                    {
                        long lvNow = Source.Unix(); var lvAt = new Dictionary<string, object>();
                        var lvKs = m.ContainsKey("keys") ? m["keys"] as System.Collections.ArrayList : null;
                        if (lvKs != null) foreach (var lvO in lvKs.Cast<object>().Take(500)) { var lvK = lvO as string; if (lvK != null) lvAt[lvK] = hist.LastAt(lvK, lvNow); }
                        var lvMsg = Msg("lastval"); lvMsg["at"] = lvAt; lvMsg["since"] = hist.Since(lvNow); Post(lvMsg);
                    }
                    break;
                case "alerts": SendLog("alerts.log", "alerts"); break;
                case "alerts:clear": Wipe("alerts.log"); SendCleared("alerts"); SendSettings(); break;
                case "games": SendLog("games.log", "games"); break;
                // the bins: what Delete, Keep or a move set aside, for its popup's Bin view; and lines moved,
                // exactly as they are, from a log into its bin or back (put in among the log's lines by time, once each)
                case "games:bin": SendLog("games.log.bak", "gamesBin"); break;
                case "alerts:bin": SendLog("alerts.log.bak", "alertsBin"); break;
                case "log:move":
                    {
                        string which = m.ContainsKey("log") ? m["log"] as string : null, name = which == "games" ? "games.log" : which == "alerts" ? "alerts.log" : null;
                        var arr = m.ContainsKey("lines") ? m["lines"] as System.Collections.ArrayList : null;
                        bool toLog = m.ContainsKey("to") && "log".Equals(m["to"]);
                        if (name == null || arr == null) break;
                        var lines = arr.Cast<object>().Select(o => o as string).Where(l => !string.IsNullOrEmpty(l)).ToList();
                        var old = toLog ? OlderThanKept(which) : null; int held = 0, n = 0; string fail = null;
                        if (old != null) { held = Count(name, lines.Where(l => old(l))); lines = lines.Where(l => !old(l)).ToList(); }
                        try
                        {
                            List<string> did; n = MoveLines(name, lines, toLog, out did);
                            // (the page's count when all it asked for moved: a crossing an exit ended and the red after it are two
                            // there, the marks between them staying in the log)
                            long asked = m.ContainsKey("n") ? Games.Long(m["n"]) : 0; if (asked > 0 && asked < 100000 && held == 0 && did.Count > 0 && did.Count == lines.Count) n = (int)asked;
                            if (which == "games" && did.Count > 0) games.Moved(did, toLog);   // (only what moved: a line the page had and the log no longer has is someone else's now)
                        }
                        catch (Exception ex) { fail = ex.Message; Log("log:move failed: " + ex.Message); }   // (the page hears it, and gets the logs as they are)
                        SendLog(name, which); SendLog(name + ".bak", which + "Bin"); SendSettings();
                        if (fail == null && m.ContainsKey("quiet") && true.Equals(m["quiet"])) break;
                        var r = Msg("toast"); Func<int, string> what = k => which == "games" ? (k == 1 ? "1 session" : k + " sessions") : (k == 1 ? "1 warning" : k + " warnings");
                        string kept = held > 0 ? what(held) + " older than the days you keep stayed in the bin" : null;
                        r["text"] = fail != null ? "Couldn't move it: " + fail : n == 0 ? (kept ?? "Nothing moved: the list changed meanwhile") : (toLog ? what(n) + " back from the bin" : what(n) + " moved to the bin") + (kept != null ? ", " + kept : "");
                        r["undo"] = n > 0 && fail == null; r["moved"] = fail != null ? 0 : n; Post(r);   // (moved 0: the page drops the step it kept for it)
                    }
                    break;
                // a bin's row deleted permanently: its exact lines leave the bin's file; nothing keeps a copy
                case "log:purge":
                    {
                        string which = m.ContainsKey("log") ? m["log"] as string : null, name = which == "games" ? "games.log" : which == "alerts" ? "alerts.log" : null;
                        var arr = m.ContainsKey("lines") ? m["lines"] as System.Collections.ArrayList : null;
                        if (name == null || arr == null) break;
                        var lines = arr.Cast<object>().Select(o => o as string).Where(l => !string.IsNullOrEmpty(l)).Distinct().ToList();
                        int n = 0; string fail = null; var did = new List<string>();
                        try
                        {
                            n = PurgeLines(name, lines, out did);
                            long asked = m.ContainsKey("n") ? Games.Long(m["n"]) : 0; if (asked > 0 && asked < 100000 && did.Count > 0 && did.Count == lines.Count) n = (int)asked;   // (the page's count, as its rows count them)
                        }
                        catch (Exception ex) { fail = ex.Message; Log("log:purge failed: " + ex.Message); }
                        SendLog(name + ".bak", which + "Bin");
                        var r = Msg("toast"); Func<int, string> what = k => which == "games" ? (k == 1 ? "1 session" : k + " sessions") : (k == 1 ? "1 warning" : k + " warnings");
                        r["text"] = fail != null ? "Couldn't delete it: " + fail : did.Count == 0 ? "Nothing deleted: the list changed meanwhile" : what(Math.Max(1, n)) + " deleted permanently";
                        r["gone"] = fail == null ? did : new List<string>(); Post(r);   // (the page drops undo steps that only held these; a failed write deleted nothing)
                    }
                    break;
                case "gamesLive": gamesLive = true.Equals(m["on"]); if (gamesLive) PostLive(); break;   // the sessions popup opened or closed
                case "games:clear": lock (games.LogLock) Wipe("games.log"); games.Forget(); SendCleared("games"); SendSettings(); break;
                // a session of your own: start, stop, a new name while it runs
                case "rec":
                    {
                        string act = m.ContainsKey("act") ? m["act"] as string : null; long st = m.ContainsKey("start") ? Games.Long(m["start"]) : 0;
                        if (act == "start") { string why = games.StartCustom(m.ContainsKey("name") ? m["name"] : null); if (why != null) { Toast(why); } }
                        else if (act == "stop") { if (!games.StopCustom(st)) { Toast("Under 10 seconds, so it wasn't kept"); } SendLog("games.log", "games"); }
                        else if (act == "name") games.RenameCustom(st, m.ContainsKey("name") ? m["name"] : null);
                        force = true;   // the next tick says what runs
                    }
                    break;
                // one session in the log: deleted (kept in games.log.bak), or one of your own renamed
                case "gedit":
                    {
                        string act = m["act"] as string, game = m["game"] as string, name = Games.CleanName(m.ContainsKey("name") ? m["name"] : null);
                        long st = Games.Long(m["start"]), en = Games.Long(m["end"]);
                        string at = "\"start\":" + st.ToString(System.Globalization.CultureInfo.InvariantCulture);
                        if (act == "del") games.Forget(st, game);   // (deleted: not taken back by a merge)
                        try { games.EditLog(o => !Games.Is(o, st, en, game) ? 0 : act == "del" ? 1 : act == "name" && name != null && o.ContainsKey("custom") ? Rename(o, name) : 0, line => line.Contains(at), true); }
                        finally { SendLog("games.log", "games"); }   // (the page shows the log as it is, whatever happened)
                    }
                    break;
                // how many days the sessions and the warnings are kept
                case "keep":
                    if (m.ContainsKey("games")) SetKeep("game", m["games"]);
                    if (m.ContainsKey("warns")) SetKeep("warn", m["warns"]);
                    if (settings.ContainsKey("gameDays") && settings.ContainsKey("warnDays")) settings.Remove("daysUnknown");   // (both known again; until then the other log is left whole)
                    SaveSettings(); TrimLogs(); SendSettings();
                    SendLog("games.log", "games");
                    break;
                case "gameMerge":
                    {
                        object mo = m.ContainsKey("min") ? m["min"] : null; long v = mo == null ? long.MinValue : Games.Long(mo);
                        if (v != long.MinValue) { settings["gameMerge"] = (int)Math.Max(0, Math.Min(240, v)); games.MergeWithin = MergeMins() * 60; SaveSettings(); }
                        SendSettings();
                    }
                    break;
                case "autostart": SetAutostart(true.Equals(m["on"])); SendSettings(); break;
                case "restartHwinfo": RestartHwinfo(cur != null ? 'f' : 'p'); break;
                case "getHwinfo": if (!Brand.NoActions) Process.Start("https://www.hwinfo.com/download/"); break;   // (this address alone, never one the page names)
                case "keepSharing": SetKeepSharing(true.Equals(m["on"])); break;
                case "getSettings": SendSettings(); break;
                case "gameFps": SetGameFps(true.Equals(m["on"])); break;
                case "netTest": settings["netTest"] = true.Equals(m["on"]); SaveSettings(); Net.SetOn(true.Equals(m["on"])); break;   // (the speed test's switch)
                case "net": Net.Act(m.ContainsKey("do") ? m["do"] as string : null, m.ContainsKey("every") && m["every"] != null ? Convert.ToString(m["every"], System.Globalization.CultureInfo.InvariantCulture) : null); break;   // (Test now, Test every)
                case "openData": Process.Start("explorer.exe", "\"" + dataDir + "\""); break;
                case "updates": settings["updates"] = true.Equals(m["on"]); updNext = 0; SaveSettings(); SendSettings(); break;
                case "updCheck": updAsked = true; if (!updBusy) { updNext = 0; MaybeCheckUpdate(Source.Unix()); } break;   // (one under way: its answer is this one)
                case "openRelease": OpenRelease(); break;
                case "updateNow": UpdateNow(); break;
                case "drag": Win("drag", m.ContainsKey("end")); break;
                case "export": Export(m["data"], m["name"] as string); break;
                case "import": Import(Convert.ToInt32(m["slot"])); break;
                case "win": Win(m["a"] as string); break;
                case "flushed": if (flushAsked) BeginInvoke((Action)QuitFlushed); break;
                case "exit": exiting = true; tray.Visible = false; Application.Exit(); break;   // a clean quit (tests): history and logs get saved
                case "estSeen": if (settings.Remove("estNote")) SaveSettings(); break;   // (the note's X, or Show sessions)
                case "notesSeen": { string v = m.ContainsKey("v") ? m["v"] as string : null, was = settings.ContainsKey("notesSeen") ? settings["notesSeen"] as string : null;
                    if (v != null && Ver(v) != null && (was == null || Newer(v, was)) && !Newer(v, AppInfo.Run)) { settings["notesSeen"] = v; SaveSettings(); } break; }
                // tests, made-up data only: a game in place of the processes, a reading held at a value
                case "fakeGame": if (fake) games.Pretend(m.ContainsKey("game") ? m["game"] as string : null, m.ContainsKey("front") && true.Equals(m["front"])); break;
                case "fakePin": if (fake) ((FakeSource)src.Inner).Pin(m["key"] as string, m["v"] == null ? double.NaN : Convert.ToDouble(m["v"], System.Globalization.CultureInfo.InvariantCulture)); break;
                case "fakeFrames": if (fake) { Func<string, double> d = k => m.ContainsKey(k) && m[k] != null ? Convert.ToDouble(m[k], System.Globalization.CultureInfo.InvariantCulture) : 0; ((FakeSource)src.Inner).SetFrames(d("fps"), d("jitter"), d("swing"), m.ContainsKey("stable") && true.Equals(m["stable"])); } break;
                default: if (t != null && t.StartsWith("tk")) TasksMsg(t, m); else if (t != null && t.StartsWith("x.")) ExtMessage(t, m); else ExtOther(t, m); break;
            }
        }
        catch (Exception ex) { Log("message " + t + " failed: " + ex.Message); }
    }
}
