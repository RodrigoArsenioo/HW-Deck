using System;
using System.Collections.Generic;
using System.Linq;

// the main window, continued: the once a second tick
partial class DeckForm
{
    readonly Dictionary<string, long> logged = new Dictionary<string, long>();
    bool lastPm;
    bool gameFront;   // the session's game is the window in front this second
    DateTime trimDay = DateTime.Now.Date;
    void OnTick(object s, EventArgs e)
    {
        UiTrace.TimerFired(); long ta = UiTrace.Now();
        // whatever goes wrong in one tick goes to app.log (once a minute per kind), never to a dialog every 250 ms
        try { Tick(); UiTrace.Took("tick", ta); }
        catch (Exception ex)
        {
            string k = ex.GetType().Name + ex.TargetSite; long at, now = Source.Unix();
            if (!logged.TryGetValue(k, out at) || now - at >= 60) { logged[k] = now; Log("tick failed: " + ex); }
        }
    }
    int? awayFrom;       // the TickCount from which on nobody sees the window
    IntPtr otherFront;   // NoFocus: the last window in front that wasn't this one
    void Tick()
    {
        if (NoFocus) { var f = GetForegroundWindow(); if (f != IntPtr.Zero && f != Handle) otherFront = f; }
        long now = Source.Unix();
        if (now != lastSecond || force || indexVersion < 0) src.Poll();   // (the other ticks only watch the window)
        if (indexVersion != src.Version)
        {
            indexVersion = src.Version; index.Clear();
            for (int i = 0; i < src.Readings.Count; i++) index[src.Readings[i].Key] = i;
            if (layout != null) RefreshRules();
        }
        bool second = now != lastSecond;
        if (second) MaybeCheckUpdate(now);
        bool pmOk = false;
        if (second)
        {
            if (lastSecond > 0 && now - lastSecond > 10) wokeAt = now;   // (the PC slept: HWiNFO's next numbers take a few seconds)
            lastSecond = now;
            // a game seen running by the last poll, not one in its 30 s grace after closing (plain reads of fields the game poll sets)
            // (the poll looks every 3 s; an alt-tab counts at once, so a game's background fps cap is never its numbers)
            gameFront = games.InFront && (games.GamePid == 0 || Procs.Foreground() == games.GamePid);
            if (src.Frames != null) src.Frames.Pid = gameFront ? games.GamePid : 0;   // (out of front: no numbers, no 0 fps warnings)
            if (MaybeGpuRestart()) return;   // (this copy is closing)
            Try(WinBack);
            string gx = games.GameExe;   // (HWiNFO's PresentMon on the game in front: its fps are the game's)
            pmOk = games.Game != null && gameFront && (src.PmProc == null || gx == null || string.Equals(src.PmProc, gx, StringComparison.OrdinalIgnoreCase));
            src.Second(games.Game != null && now - games.Seen <= 6, pmOk, gameFront);
            PaceLog();
            if (paceFs != null && Source.Unix() - paceAt > 10) ClosePace();   // (no line for 10 s: the game is gone)
            hist.Sample(src, Bottleneck.ShareKeys, src.Bneck.Shares);
            ExtFeed(now);
            ExtSecond(now);
            if (pageReady && now % 10 == 0 && src.Inner.Readings.Count > 0)
            {
                var z = ZeroKeys(); string zk = string.Join("|", z);
                if (zk != zeroSent) { zeroSent = zk; var zm = Msg("zero"); zm["keys"] = z; Post(zm); }
            }
            // HWiNFO's PresentMon follows whatever presents frames (the desktop, a browser, this app): its fps only
            // mean something while the game is in front and PresentMon follows the game's own process
            if (pmVersion != src.Version)
            {
                pmVersion = src.Version; pmKeys = new HashSet<string>();
                foreach (var r in src.Readings) if (r.Sensor >= 0 && r.Sensor < src.Sensors.Count && src.Sensors[r.Sensor].Name.StartsWith("PresentMon")) pmKeys.Add(r.Key);
            }
            alerts.Skip = pmOk ? new HashSet<string>() : pmKeys; alerts.SkipHold = games.Game != null;
            // HWiNFO not sharing for 10 s (the free version stops every 12 h): say so in the log and the tray, end open episodes
            if (src.Status != "ok")
            {
                if (notOkSince == 0) notOkSince = now;
                if (!paused && now - notOkSince >= 10)
                {
                    paused = true; alerts.Mark("HWiNFO stopped sharing, warnings paused");
                    tray.Text = Brand.Name + ": HWiNFO isn't sharing, warnings paused";
                }
            }
            else
            {
                notOkSince = 0;
                if (paused) { paused = false; alerts.Lines.Add(AppInfo.Stamp() + "  INFO    HWiNFO back, warnings on"); tray.Text = Brand.Name; }   // not a MARK: it ends nothing
            }
            // no verdicts from the sleep mark to the wake (or a minute on, if Windows never said it woke)
            if (asleep && Environment.TickCount - sleptAt > 60000) asleep = false;
            if (!asleep) alerts.Tick(src, index);
            WriteAlerts();
            games.Sample(src, index, gated, alerts, gameFront, pmOk, pmKeys, src.Bneck.Call, src.Bneck.Live);
            // (the sessions popup open: the session in progress every 5 s, Now playing; the log again once a line came or went)
            // (only while shown: the window away, a change waits for the show, which sends both)
            if (gamesLive && pageReady && wasShowing) { if (games.LogChanged) { games.LogChanged = false; PostLive(); SendLog("games.log", "games"); } else if (now % 5 == 0) PostLive(); }   // (the live one first: the log that comes after has it)
            else if (!gamesLive) games.LogChanged = false;
            if (DateTime.Now.Date != trimDay) { trimDay = DateTime.Now.Date; TrimLogs(); }   // the days you keep, also on a PC that never restarts
            if (!fake && (now - lastHwPath >= (src.Status == "ok" ? 60 : 4) || now < lastHwPath)) { lastHwPath = now; RememberHwinfo(); StartAfterSignIn(now); }   // (nothing comes: often, the page says what it finds)
            // (a view save another program's handle refused: the page sends its view again, with its gen; a settings save the
            // same: written again)
            if (stateRetryAt > 0 && pageReady && (Source.Unix() >= stateRetryAt || stateRetryAt - Source.Unix() > 5)) { stateRetryAt = 0; Post(Msg("saveView")); }   // (or the clock set back)
            if (settingsRetry && now % 5 == 0) SaveSettings();
            string xfail = null; ExtRetry(now, ref xfail);
            if ((settingsRetry || xfail != null) && !saveToastSaid && pageReady) { saveToastSaid = true; Toast(settingsRetry ? "Couldn't save your settings: trying again" : xfail); }   // (one for the run, as the layout's)
            if (settingsHeld && now % 5 == 2) RetrySettings();
            // (free now: the page gets it; the view first, whole; slots alone, so the view and its undo stay as they are)
            if (heldFiles.Count > 0 && pageReady && now % 5 == 0)
            {
                long un = Source.Unix();
                var stale = heldFiles.Where(n => { long t; return heldAt.TryGetValue(n, out t) && un - t >= 120; }).ToList().Where(GiveUp).ToList();
                // (a damaged view: the page keeps what it shows, built meanwhile or the empty first run, and writes it now)
                if (stale.Contains("state")) Post(Msg("saveView"));
                if (stale.Any(n => n != "state")) SendSlots();   // (the damaged slots, empty, even while the view stays held)
                if (heldFiles.Contains("state")) { if (CanOpen(P("state.json"))) SendState(true); else if (heldFiles.Any(n => n != "state" && CanOpen(P(n + ".json")))) SendSlots(); }   // (slots freed while the view stays held go alone)
                else if (heldFiles.Any(n => CanOpen(P(n + ".json")))) SendSlots();
                // (the notes of what was given up: one toast, after anything above that could post its own)
                if (goneNotes.Count > 0 && wasShowing) { var tb = Msg("toast"); tb["text"] = string.Join(" ", goneNotes); tb["ms"] = goneNotes.Count > 1 ? 20000 : 15000; Post(tb); goneNotes.Clear(); }
            }
        }
        // (every 15 min what closed since goes on the end of hist.jrn; hist.bin is written whole once a day, after a
        // start that found a journal, and at exit. The clock set back: saved now, counted from there)
        if (now - lastSave >= 900 || now < lastSave)
        {
            lastSave = now;
            if (hist.HadJournal || now - lastFull >= 86400 || now < lastFull) { lastFull = now; hist.Save(false); } else hist.Journal();
        }
        bool showing = pageReady && Visible && !IsIconic(Handle);   // (Windows' own word: a restore that skips the focus doesn't always update WindowState)
        if (showing && !wasShowing)
        {
            force = true; SendSparks(subCells, hiddenAt > 0 ? (int)Math.Min(History.SecLen, now - hiddenAt + 3) : History.SecLen);   // back from the tray or the taskbar: the page missed those seconds (only those)
            Post(Msg("shown"));                  // and measures its tiles again on screen (hidden, some came out short)
            if (gamesLive) { PostLive(); if (games.LogChanged) { games.LogChanged = false; SendLog("games.log", "games"); } }   // (the sessions popup open: what it missed)
            // (one toast: the page has one, so each would replace the one before)
            var notes = new List<string>();
            if (stateBad != null) { notes.Add("Your view couldn't be read, so it starts empty. The old file is kept as " + stateBad + " in your files (Settings)."); stateBad = null; }
            if (UpdateNote() != null) { notes.Add(UpdateNote()); Log("update result: " + UpdateResult); UpdateResult = int.MinValue; }
            if (heldFiles.Contains("state")) notes.Add(HeldNote);
            notes.AddRange(goneNotes); goneNotes.Clear();
            if (notes.Count > 0) { var tn = Msg("toast"); tn["text"] = string.Join(" ", notes.Select(n => n.TrimEnd().EndsWith(".") ? n.TrimEnd() : n.TrimEnd() + ".")); tn["ms"] = notes.Count > 1 ? 20000 : 15000; Post(tn); }
        }
        if (wasShowing && !showing) hiddenAt = now;
        wasShowing = showing; TasksTick(showing);
        bool feedHidden = false;
        if (pageReady && !showing) ExtFeedHidden(ref feedHidden);   // (a build whose page draws something else from the seconds, the dashboard's small screen)
        // minimized, or started into the tray, for a minute: as slim as after the X (a try that failed: again in a minute)
        if (showing || !pageReady) { awayFrom = null; if (showing && slim) SlimPage(false); }
        else if (awayFrom == null) awayFrom = Environment.TickCount;
        else if (slim ? feedHidden : !feedHidden && unchecked(Environment.TickCount - awayFrom.Value) >= 60000) { SlimPage(!slim); awayFrom = Environment.TickCount; }
        bool toPage = showing || feedHidden, toPhones = AnyPhone;   // (a phone gets each second, the window here open or not)
        if (!(toPage || toPhones) || !(second || force)) return;
        force = false;
        if (toPage && src.Version != sentVersion)
        {
            sentVersion = src.Version;
            var r = Catalog(); zeroSent = string.Join("|", (List<object>)r["zero"]);
            Post(r);
        }
        var tk = Msg("tick");
        tk["ver"] = src.Version; tk["status"] = src.Status; tk["age"] = src.Age; tk["ts"] = now;
        if (src.Status != "ok") { if (hwState >= 0) tk["hw"] = hwState; if (restarting) tk["hwGo"] = true; if (now - wokeAt < 20) tk["woke"] = true; }
        tk["gameGap"] = games.GapSecs;   // (the session's breaks: not play)
        tk["game"] = games.Game; tk["front"] = gameFront; tk["gameSince"] = games.Since;   // plain reads of fields the game poll sets
        tk["pm"] = pmOk || !second && lastPm; lastPm = (bool)tk["pm"];
        char bl = src.Bneck.Live; tk["bnl"] = bl == 'g' ? (object)1 : bl == 'c' ? (object)2 : bl == 'f' ? (object)3 : null;   // the call with no game too
        tk["net"] = Net.State();
        ExtTick(tk);
        tk["bnb"] = src.BlindNote;   // (a game in front whose frames aren't counted: 1 only vsync caps can be seen, 2 none)
        if (src.Conn.Has) tk["c12"] = new object[] { src.Conn.Lopsided, src.Conn.Hot, Math.Round(src.Conn.Share, 1) };
        var gs = games.SessionPm(); if (gs != null) tk["gs"] = gs;
        var sf = games.SessionFps(); if (sf != null) tk["sf"] = sf;   // (this session's average fps and 1% low)
        tk["rec"] = games.Running();   // your own sessions running: [start, name]
        if (toPhones) { lastTk = tk; FeedPhones(now); } else lastTk = null;
        if (toPage) { Values(tk, subCells, subRows); Post(tk); }
        CheckLastGame();   // (after the tick: the page has it by the next)
    }
}
