using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;

// the main window, continued: the page's files (the working layout, the slots, settings) read and written
partial class DeckForm
{
    // ---- files: state.json (working layout, active slot, view, edit mode) and slots\slotN.json, written whole through
    // a temp file so a crash mid-write can't leave half a layout ----
    static readonly Regex PageFile = new Regex(@"^(?:state|slots/slot[1-5])\z");   // what the page may write; settings.json is the host's alone
    static bool CanOpen(string p) { try { if (!File.Exists(p)) return true; using (var f = new FileStream(p, FileMode.Open, FileAccess.Read, FileShare.Read)) { var b = new byte[4096]; while (f.Read(b, 0, b.Length) > 0) { } return true; } } catch { return false; } }   // (to the end: one that opens but can't be read all through isn't free)
    // a view save that failed (another program's handle on state.json): asked of the page again at this time, unix s
    bool stateFailing; long stateRetryAt;
    // settings.json written; one that failed (another program's handle) is logged once and written again every 5 s and
    // at the exit, so a setting changed then isn't lost
    volatile bool settingsRetry; bool saveToastSaid;
    void SaveSettings()
    {
        try { if (SaveFile("settings", settings) && settingsRetry) { settingsRetry = false; Log("settings saved after all"); } }
        catch (Exception ex) { if (!settingsRetry) Log("saving settings failed (trying again): " + ex.Message); settingsRetry = true; }
    }
    bool SaveFile(string name, object data)   // false: not written (held)
    {
        string p = P(name.Replace('/', '\\') + ".json");
        if (name == "settings" && settingsHeld) return false;   // (defaults this run: the good file stays)
        if (heldFiles.Contains(name.Replace('/', '\\'))) { if (heldSaid.Add(name)) Log("not saving " + name + ": the page never got it (held by another program)"); return false; }
        if (data == null) { if (File.Exists(p)) File.Delete(p); return true; }
        Disk.Swap(p, json.Serialize(data), name == "state" ? p + ".bak" : null);   // (on disk before it replaces the old one; the view keeps its last one)
        return true;
    }
    // a view or slot still held when the page asks for it: the page gets nothing for it, so nothing is saved over it, and
    // it is sent again once it can be read (Tick)
    readonly HashSet<string> heldFiles = new HashSet<string>(), heldSaid = new HashSet<string>();
    readonly Dictionary<string, long> heldAt = new Dictionary<string, long>();   // (held since: unix seconds)
    readonly HashSet<string> gaveUpNow = new HashSet<string>();   // (a slot taken as damaged, not sent to the page yet)
    readonly List<string> goneNotes = new List<string>();   // (the notes of files taken as damaged, not said yet)
    long stateGen;   // (which view the page got last: a state save made before it is dropped)
    // a file still unreadable after 2 minutes is damaged, not held (a bad sector, permissions from another install): it
    // is moved aside, the view starts empty as when it can't be parsed, a slot comes in empty, and saving goes on. Only
    // once the move worked: one a program really holds can't be moved, so it stays held and nothing is saved over it
    bool GiveUp(string n)
    {
        if (CanOpen(P(n + ".json"))) return false;   // (it reads now: nothing damaged, the re-sends after this read it)
        string bad = n + ".json.bad-" + Disk.FileStamp();
        try { File.Move(P(n + ".json"), P(bad)); }
        catch { heldAt[n] = Source.Unix(); return false; }   // (again in 2 minutes)
        heldFiles.Remove(n); heldAt.Remove(n); heldSaid.Remove(n.Replace('\\', '/'));
        Log("reading " + n + " still failed after 2 minutes: taken as damaged, moved aside as " + bad);
        // (its note: one toast with the others now if the window is open, else when it opens)
        if (n == "state") goneNotes.Add("Your view couldn't be read, so its file is set aside as " + bad + " in your files (Settings). The view you see now is kept.");
        else { gaveUpNow.Add(n); goneNotes.Add("Slot " + n.Substring(n.Length - 1) + " couldn't be read, so it is empty now. The old file is kept as " + bad.Replace('\\', '/') + " in your files (Settings)."); }
        return true;
    }
    // a file that can't be read is logged; the working view (keep) is moved aside instead of being overwritten by the first edit
    // keep: a damaged file is moved aside (a held one, another program reading or syncing it, isn't: it is tried again
    // for 2 s, then left for the page's start to read)
    object ReadFile(string name, bool keep = false, int tries = 10)
    {
        string p = P(name + ".json");
        string text = null;
        bool page = name == "state" || name.StartsWith("slots\\");
        for (int i = 0; ; i++)
            try { if (!File.Exists(p)) { heldFiles.Remove(name); heldAt.Remove(name); return null; } text = File.ReadAllText(p); break; }
            catch (Exception ex)
            {
                if (!(ex is IOException || ex is UnauthorizedAccessException)) throw;
                if (i >= tries - 1) { Log("reading " + name + " failed (held): " + ex.Message); if (page) { heldFiles.Add(name); if (!heldAt.ContainsKey(name)) heldAt[name] = Source.Unix(); } return null; }
                System.Threading.Thread.Sleep(200);
            }
        heldFiles.Remove(name); heldSaid.Remove(name.Replace('\\', '/')); heldAt.Remove(name);
        try { return json.DeserializeObject(text); }
        catch (Exception ex)
        {
            Log("reading " + name + " failed: " + ex.Message);
            if (keep)
                try { string bad = name + ".json.bad-" + Disk.FileStamp(); File.Move(p, P(bad)); stateBad = bad; }
                catch { }
            // (a slot too: it came in empty, so the next save into it would have gone over the old file for good)
            else if (name.StartsWith("slots\\"))
                try
                {
                    string bad = name + ".json.bad-" + Disk.FileStamp(); File.Move(p, P(bad));
                    goneNotes.Add("Slot " + name.Substring(name.Length - 1) + " couldn't be read, so it is empty now. The old file is kept as " + bad.Replace('\\', '/') + " in your files (Settings).");
                }
                catch { }
            return null;
        }
    }
    // maximized or not, for the page: maximized, its edges aren't resize borders (the top one drags the title bar)
    void PostMax() { if (!pageReady || !IsHandleCreated) return; var r = Msg("winMax"); r["max"] = IsZoomed(Handle); Post(r); }   // (Windows' word: WindowState lags a maximize from the title bar)
    bool gamesLive;   // the page's sessions popup is open
    void PostLive() { var r = Msg("gameNow"); r["s"] = games.LiveLine(); Post(r); }
    void SendState(bool again = false)   // (again: the Tick's re-send of a held view, which posts nothing while it is still held)
    {
        var slots = new List<object>();
        gaveUpNow.Clear();   // (all five go out here)
        var heldBefore = new HashSet<int>(); for (int i = 0; i < 5; i++) if (heldFiles.Contains("slots\\slot" + (i + 1))) heldBefore.Add(i);
        // (a file still held from before: one try, the 2 s of retries were spent already)
        for (int i = 1; i <= 5; i++) slots.Add(ReadFile("slots\\slot" + i, false, heldFiles.Contains("slots\\slot" + i) ? 1 : 10));
        var r = Msg("state");
        var st = ReadFile("state", true, heldFiles.Contains("state") ? 1 : 10);   // (a damaged one is kept aside, as at the start)
        // (the view the page gets is the one the warnings and game reports follow: one held at the start comes in here)
        if (again && heldFiles.Contains("state"))   // (still unreadable: the page keeps what it has, no reset every 5 s; slots freed meanwhile go alone)
        {
            var freed = new Dictionary<string, object>();
            for (int i = 0; i < 5; i++) if (heldBefore.Contains(i) && !heldFiles.Contains("slots\\slot" + (i + 1))) freed[i.ToString()] = slots[i];
            if (freed.Count > 0) { var rf = Msg("slots"); rf["slots"] = freed; Post(rf); }
            return;
        }
        pageStale = false; r["gen"] = ++stateGen;   // (only for a view that goes out: the page saves with the number it got)
        if (!heldFiles.Contains("state")) { var sd = st as Dictionary<string, object>; layout = sd != null && sd.ContainsKey("L") ? sd["L"] : null; RefreshRules(); }
        var held = new List<object>(); for (int i = 0; i < 5; i++) if (heldFiles.Contains("slots\\slot" + (i + 1))) held.Add(i);
        r["held"] = held;   // (the slots another program holds: a missing or damaged one is empty for good)
        r["state"] = st; r["slots"] = slots; r["fake"] = fake; r["dataDir"] = dataDir; r["version"] = AppInfo.Run; r["pc"] = Environment.MachineName;
        r["nonClient"] = nonClient;
        r["noStarter"] = OtherArgs.Any(a => a.Equals("--no-starter", StringComparison.OrdinalIgnoreCase));   // (tests: no Starter, no note about it; kept on a restart)
        r["stateHeld"] = heldFiles.Contains("state");   // (its view comes later: no Starter built over it meanwhile)
        r["stateBad"] = stateBad != null;   // (a view that couldn't be read and was set aside: not a new user, and its note stays in sight)
        r["ext"] = File.Exists(Path.Combine(appDir, "web", "extras.js")); r["brand"] = Brand.Name; r["updatable"] = Brand.Updates;
        Post(r);
        if (stateBad != null && wasShowing) { var tb = Msg("toast"); tb["text"] = "Your view couldn't be read, so it starts empty. The old file is kept as " + stateBad + " in your files (Settings)."; tb["ms"] = 15000; Post(tb); stateBad = null; }
        PostHeld();
        SendSettings();
    }
    // a view held when the page asked for it: said whenever the window shows while it lasts (a start in the tray too)
    const string HeldNote = "Your view is open in another program (a sync or a backup tool), so it isn't shown yet. It comes in once that program lets go, and nothing is saved over it until then.";
    void PostHeld() { if (!heldFiles.Contains("state")) return; var t = Msg("toast"); t["text"] = HeldNote; t["ms"] = 15000; Post(t); }
    // only the slots that were held and read now (index: layout); the others stay as the page has them
    void SendSlots()
    {
        var slots = new Dictionary<string, object>();
        for (int i = 1; i <= 5; i++)
        {
            string n = "slots\\slot" + i;
            if (gaveUpNow.Remove(n)) { slots[(i - 1).ToString()] = null; continue; }   // (damaged: empty)
            if (!heldFiles.Contains(n) || !CanOpen(P(n + ".json"))) continue;
            var d = ReadFile(n, false, 1);
            if (!heldFiles.Contains(n)) slots[(i - 1).ToString()] = d;
        }
        if (slots.Count == 0) return;
        var r = Msg("slots"); r["slots"] = slots; Post(r);
    }
    void SendSettings(bool keepDone = false, bool fpsDone = false)   // (keepDone, fpsDone: the answer to the page's keepSharing, gameFps)
    {
        var r = Msg("settings");
        r["autostart"] = Autostart(); r["hwinfo"] = settings.ContainsKey("hwinfo") ? settings["hwinfo"] : null;
        keepLast = 0; keepOld = false; r["keep"] = KeepSharing(); r["keepNote"] = KeepNote(); r["keepCant"] = !true.Equals(r["keep"]) && KeepCant() != null; r["keepBusy"] = keepBusy; r["keepDone"] = keepDone;   // (until done, the page shows what was asked)
        r["fps"] = src.Frames != null && FpsWanted; r["fpsState"] = FpsState(); r["fpsBusy"] = fpsBusy; r["fpsDone"] = fpsDone;
        r["updates"] = UpdatesOn();
        r["gameDays"] = DaysSet("gameDays") ? KeepDays("gameDays") : (object)null; r["warnDays"] = DaysSet("warnDays") ? KeepDays("warnDays") : (object)null;   // (null: not set, nothing cut)
        r["gameMerge"] = MergeMins();
        int est = 0; try { if (settings.ContainsKey("estNote")) est = Convert.ToInt32(settings["estNote"]); } catch { }
        r["estNote"] = est;   // (old sessions this update worked out again: the page's note, until its X)
        r["notesSeen"] = settings.ContainsKey("notesSeen") ? settings["notesSeen"] as string : AppInfo.Run;   // (the update notes seen: up to this version)
        
        string latest = settings.ContainsKey("updLatest") ? settings["updLatest"] as string : null;
        r["latest"] = UpdatesOn() && Newer(latest, AppInfo.Version) ? latest : null;
        r["canUpdate"] = Installed() != null;   // (installed with the msi: its Update button installs the new one)
        Post(r);
    }
}
