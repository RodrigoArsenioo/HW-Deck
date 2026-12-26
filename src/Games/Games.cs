using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// games: which one runs (polled every 3 s on a pool thread), and a report per session in games.log: how long, fps
// and 1% low while it was the window in front (HWiNFO's PresentMon readings), the main temperatures, powers, usages
// and memory, every gated cell of the layout with its lines, what crossed a line, and a minute by minute timeline
partial class Games
{
    class Report { public long Start, From, Last; public string Game; public int Secs, Front, FpsN, LowN, Warns, Custom; public double FpsSum, LowSum;   // Custom: 1 a session you started
                   // per reading: sum, samples, max, and for VRAM / RAM the most used + available seen (their scale); Names:
                   // its name in the report, its unit, "m" for a main reading
                   public Dictionary<string, double[]> Items = new Dictionary<string, double[]>(); public Dictionary<string, string[]> Names = new Dictionary<string, string[]>();
                   // seconds in front each bottleneck call held (G gpu, C cpu, F capped); per minute since Start, Tb holds the
                   // call that held most of it ('-' none), Tc its seconds per call ([g, c, f], null none), Tf and Tl the fps
                   // and 1% low averages in front (null none). MinAt is the minute in progress, MG, MC, MF its seconds per
                   // call, MFs / MFn and MLs / MLn its fps sums
                   public int G, C, F, MinAt = -1, MG, MC, MF, MFn, MLn; public double MFs, MLs; public string Tb = "";
                   public List<int[]> Tc = new List<int[]>();
                   public List<double?> Tf = new List<double?>(), Tl = new List<double?>();
                   // its breaks: the game closed and started again within Same game again (one session), from and to, unix seconds
                   public List<long[]> Gaps = new List<long[]>();
                   // what crossed a line (up to 5): its name, unit, worst value and which way worse is
                   public List<string> WarnNames = new List<string>(), WarnUnits = new List<string>(); public List<double> WarnPeaks = new List<double>(); public List<bool> WarnBelow = new List<bool>();
                   // the game's own readings (PresentMon's: fps, frame times) while it was in front: min, sum, samples, max
                   public Dictionary<string, double[]> Pm = new Dictionary<string, double[]>();
                   // the lines each reading had during the session (not saved: filled again every second)
                   [ScriptIgnore] public Dictionary<string, Lines> Ln = new Dictionary<string, Lines>(); }
    // a gated cell's lines (NaN: none) and name, for the report
    public class Lines { public double Y = double.NaN, R = double.NaN; public bool Below; public string Name; }
    public HashSet<string> Tracked = new HashSet<string>();   // what the layout's report setup asks for besides (L.games: any reading, by key)
    static readonly Regex NotGameExe = new Regex(@"launcher|leagueclient|crash(report|handler|pad|sender)|report|redist|setup|^unins|helper|anticheat|battleye|beservice|prereq|bootstrap|boot(64)?$|updater|overlay|dxsetup|cefprocess|webhelper|qtwebengine|browser|diagnose|installer|config(64)?$|blizzarderror|capturepro|^upc$|^battle\.net|^eadesktop$|^eabackgroundservice$|^galaxyclient|^riotclient|^playnite|^heroic$|^(msedge|chrome|firefox|opera|brave|vivaldi|discord|steam|hyp|spotify|vlc|kodi|xboxpcapp)$|^plex( ?media ?(player|server)| ?htpc)?$|^lghub(_\w+)?$", RegexOptions.IgnoreCase);
    readonly object lk = new object();
    // (games.log has one writer at a time: the game timer's appends and drops, an edit, a trim, a move to the bin or back)
    public readonly object LogLock = new object();
    readonly Dictionary<int, string> paths = new Dictionary<int, string>();
    HashSet<int> hotPids = new HashSet<int>();   // the last look's processes in a game folder
    Dictionary<string, string> devices;           // the drives' device names (Procs.Devices), looked up every 10 minutes
    readonly HashSet<string> fgSeen = new HashSet<string>();   // programs seen in front outside every game folder
    bool rescan;                                  // look for the game folders again at the next poll
    List<KeyValuePair<string, string>> roots; DateTime rootsAt = DateTime.MinValue;
    System.Threading.Timer timer; int busy, pollNo;
    public string Game; public bool InFront; public long Since, Seen;   // the session (it ends 5 s after the game closes)
    public const int EndAfter = 5;   // (seconds: gone this long, the session ends)
    public volatile int MergeWithin = 1800;   // (seconds: started again within this, it goes on; Settings, Same game again: 30 minutes unless set, 0 never)
    // the session that just ended, kept MergeWithin seconds: the same game started again goes on with it (Reopen)
    Report done; string doneLine; string doneGame; long doneStart, doneEnd;
    public volatile bool LogChanged;   // a line came into games.log or went out of it (the page's open popup gets it again)
    public string GameExe;                  // the exe of the game's process (the one in front if several)
    public volatile int GamePid;            // that process (0: none), whose frames HW Deck counts (Frames)
    long otherSince;                        // since when another game is the one in front
    Report rep;
    // curPath / custPath: where this run saves the session in progress and your own: the main files, or a spare beside
    // them (games.current.2.json, .3) while another program holds one; curUnread / custUnread: files held at the start,
    // read once free; stale: files whose sessions are logged or taken but whose delete failed, tried again
    readonly string logPath, pendPath, curMain, custMain;   // pendPath: session lines games.log refused, until they go in
    string curPath, custPath;
    readonly List<string> curUnread = new List<string>(), custUnread = new List<string>(), stale = new List<string>();
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    readonly Action<string> log;
    int headVersion = -1; List<string> head = new List<string>();
    volatile bool polled;                   // no verdicts before the first look at the processes
    string resumeGame; long resumeStart, resumeLast;   // a session the last run left open, picked up if its game still runs
    public Games(string dir, Action<string> log)
    {
        logPath = Path.Combine(dir, "games.log"); curPath = curMain = Path.Combine(dir, "games.current.json"); custPath = custMain = Path.Combine(dir, "games.custom.json"); this.log = log;
        pendPath = logPath + ".pending";
        TakePending();
        var read = new List<string>();
        foreach (var f in new[] { curMain, Spare(curMain, 2), Spare(curMain, 3) })
        {
            if (!File.Exists(f)) continue;
            string t = ReadHeld(f);
            if (t == null && File.Exists(f)) { curUnread.Add(f); continue; }
            read.Add(f); rep = Later(rep, Fresh(ParseCur(t)));
        }
        curPath = new[] { curMain, Spare(curMain, 2), Spare(curMain, 3) }.First(f => !curUnread.Contains(f) || f.EndsWith(".3.json"));
        if (curUnread.Count > 0) log(Path.GetFileName(curUnread[0]) + " is held by another program: saving to " + Path.GetFileName(curPath) + " until it is free");
        // (saved first, then the other files go: a crash in between leaves a copy twice, never none)
        // (a session ahead of the clock: the clock is behind since the last run, or was ahead then; either way it is
        // logged at its own times, not moved, and its game, still running, starts a new one)
        if (rep != null && rep.Last - Source.Unix() > 5) { LogLeft(rep); rep = null; }
        if (rep == null || SaveCur()) foreach (var f in read) if (f != curPath || rep == null) Gone(f);
        if (rep != null) { resumeGame = rep.Game; resumeStart = rep.Start; resumeLast = rep.Last; }
        donePath = Path.Combine(dir, "games.done.json"); LoadDone();
        LoadCustom();
        timer = new System.Threading.Timer(delegate { if (System.Threading.Interlocked.Exchange(ref busy, 1) == 1) return; try { Poll(); } catch (Exception ex) { log("games: " + ex.Message); } finally { busy = 0; } }, null, 2500, 3000);
    }
    static string ReadHeld(string p, int tries = 5) { return Disk.ReadHeld(p, tries); }
    static string Spare(string p, int n) { return p.Substring(0, p.Length - 5) + "." + n + ".json"; }   // games.current.json: games.current.2.json
    Report ParseCur(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        Report r; try { r = json.Deserialize<Report>(text); } catch { return null; }
        if (r == null || r.Start <= 0) return null;
        Fill(r); if (r.Last <= 0) r.Last = r.Start + r.Secs;
        return r;
    }
    // a session file games.log already has to its last second (a file whose delete failed after its line went in): none
    Report Fresh(Report r) { return r == null || Forgotten(r) || LoggedThrough(r.Game, r.Start) >= r.Last ? null : r; }
    // sessions deleted or cleared in this run: a file read later (held, or not deletable) doesn't bring them back
    readonly HashSet<string> forgotten = new HashSet<string>(); long clearedAt;
    bool Forgotten(Report r) { return forgotten.Contains(r.Game + "|" + r.Start) || (clearedAt > 0 && r.Last <= clearedAt); }
    // two sessions left open (in two of the files): the later goes on, the other is logged at its last second (the same
    // session saved in both: its latest save)
    Report Later(Report a, Report b)
    {
        if (a == null) return b; if (b == null) return a;
        if (a.Game == b.Game && a.Start == b.Start) return a.Last >= b.Last ? a : b;
        Report later = a.Last >= b.Last ? a : b, other = later == a ? b : a;
        LogLeft(other);
        return later;
    }
    void LogLeft(Report o) { if (o.Last - o.Start - o.Gaps.Sum(g => Math.Max(0, g[1] - g[0])) >= 60) Write(o, o.Last); }
    // games.log's lines (and those waiting to go in) for one session: its game and start, with their ends
    List<KeyValuePair<string, long>> SameStart(string game, long start)
    {
        var found = new List<KeyValuePair<string, long>>();
        string key = "\"start\":" + start.ToString(System.Globalization.CultureInfo.InvariantCulture) + ",";
        IEnumerable<string> lines = pending.ToList();
        var have = LogLines(); if (have != null) lines = have.Concat(lines);
        foreach (var l in lines)
        {
            if (l.IndexOf(key, StringComparison.Ordinal) < 0) continue;
            try
            {
                var d = json.DeserializeObject(l) as Dictionary<string, object>;
                if (d != null && d.ContainsKey("game") && d.ContainsKey("end") && (d["game"] as string) == game && Convert.ToInt64(d["start"]) == start)
                    found.Add(new KeyValuePair<string, long>(l, Convert.ToInt64(d["end"])));
            }
            catch { }
        }
        return found;
    }
    // games.log's lines, read with the sharing its append uses; none for no file; null: it can't be read now
    List<string> LogLines()
    {
        try
        {
            if (!File.Exists(logPath)) return new List<string>();
            var l = new List<string>();
            using (var fs = new FileStream(logPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (var sr = new StreamReader(fs, new UTF8Encoding(false))) { string x; while ((x = sr.ReadLine()) != null) l.Add(x); }
            return l;
        }
        catch { return null; }
    }
    // a line's game, start and end (null: not a session line)
    Tuple<string, long, long> Key(string line)
    {
        try
        {
            var d = json.DeserializeObject(line) as Dictionary<string, object>;
            if (d == null || !d.ContainsKey("game") || !d.ContainsKey("start") || !d.ContainsKey("end")) return null;
            return Tuple.Create(d["game"] as string, Convert.ToInt64(d["start"]), Convert.ToInt64(d["end"]));
        }
        catch { return null; }
    }
    long LoggedThrough(string game, long start) { var f = SameStart(game, start); return f.Count > 0 ? f.Max(x => x.Value) : -1; }
    // a file whose session is logged or taken: deleted, or (held) emptied, or tried again later
    void Gone(string f)
    {
        try { if (File.Exists(f) && (File.GetAttributes(f) & FileAttributes.ReadOnly) != 0) File.SetAttributes(f, FileAttributes.Normal); } catch { }   // (a restored copy can come back read-only)
        try { File.Delete(f); stale.Remove(f); return; } catch { }
        try { Disk.Swap(f, ""); } catch { }   // (an empty file is no session)
        if (File.Exists(f) && !stale.Contains(f)) stale.Add(f);
    }
    // every 30 s: a file held at the start is read once free (a session the last run left open is logged at its last
    // second: its game, if still running, has a session of its own by now; your own go on, or are logged), this run
    // goes back to the main file, and the files left over go
    void RetryHeld()
    {
        foreach (var f in curUnread.ToList())
        {
            string t = ReadHeld(f, 1);
            if (t == null && File.Exists(f)) continue;
            curUnread.Remove(f);
            var old = ParseCur(t);
            if (old != null && !(rep != null && rep.Game == old.Game && rep.Start == old.Start)) { old = Fresh(old); if (old != null) LogLeft(old); }
            if (f != curPath && f != curMain) Gone(f);   // (the main file is written next, or goes then)
            log(Path.GetFileName(f) + " is free again" + (old != null ? ": the session it held is logged" : ""));
        }
        if (curPath != curMain && !curUnread.Contains(curMain))
        {
            string was = curPath; curPath = curMain;
            if (rep == null) { Gone(curMain); Gone(was); } else if (SaveCur()) Gone(was); else curPath = was;
        }
        foreach (var f in custUnread.ToList())
        {
            string t = ReadHeld(f, 1);
            if (t == null && File.Exists(f)) continue;
            custUnread.Remove(f);
            if (t != null) TakeCustom(t, f);
            if (f != custPath && f != custMain) Gone(f);
            log(Path.GetFileName(f) + " is free again");
        }
        if (custPath != custMain && !custUnread.Contains(custMain))
        {
            string was = custPath; custPath = custMain;
            if (SaveCustom()) Gone(was); else custPath = was;
        }
        else if (custom.Count > 0) SaveCustom();
        foreach (var f in stale.ToList()) Gone(f);
        if (pendHeld.Count > 0) TakePending();
    }
    bool SaveCur() { var r = rep; if (r == null) return false; try { Disk.Swap(curPath, json.Serialize(r)); stale.Remove(curPath); return true; } catch { return false; } }
    public string LogPath { get { return logPath; } }
    public long LastFed { get { var r = rep; return r != null ? r.Last : 0; } }   // the game session's last counted second (0: none)

    // tests (--fake only): a made-up game, in front or not, instead of the processes for the rest of the run; null
    // ends it at once (no 30 s grace)
    bool pretend; string pGame; bool pFront;
    public void Pretend(string game, bool front)
    {
        lock (lk) { pretend = true; pGame = string.IsNullOrEmpty(game) ? null : game; pFront = front; if (pGame == null) Close(); }
        timer.Change(0, 3000);
    }

    void Poll()
    {
        var names = new Dictionary<string, string>();   // game -> one of its exes
        var pids = new Dictionary<string, int>();        // and that exe's process
        string fgName = null, fgExe = null; int fgPid = 0;
        bool pr;
        lock (lk) { pr = pretend; }
        if (!pr)
        {
            // (the game folders: again hourly, and when a program outside all of them comes to the front for the first
            // time, a game installed since, at most once a minute)
            if (roots == null || (DateTime.Now - rootsAt).TotalMinutes > 60 || rescan)
            {
                bool first = roots == null;
                roots = GameRoots.Build(); rootsAt = DateTime.Now; rescan = false;
                if (first) log("game folders: " + roots.Count);
            }
            if (++pollNo % 20 == 0) paths.Clear();   // pids get reused: re-resolve every minute
            if (devices == null || pollNo % 200 == 0) devices = Procs.Devices();   // (the drives' names: every 10 minutes)
            int fg = Procs.Foreground();
            var alive = new HashSet<int>(); var inRoot = new HashSet<int>();
            // (no session open, and none to go on with: only the window in front can start one, so only it is looked at)
            bool all; lock (lk) all = Game != null || resumeGame != null;
            foreach (var pid in all ? Procs.Pids() : fg != 0 ? new[] { fg } : new int[0])
            {
                alive.Add(pid);
                string path;
                // (a pid freed and given to a new process between two looks stays alive in the cache: the window in
                // front and anything in a game folder are looked up again every time)
                if (!paths.TryGetValue(pid, out path) || pid == fg || hotPids.Contains(pid)) { path = Procs.ImagePath(pid, devices); paths[pid] = path; }
                if (path == null) continue;
                string lp = path.ToLowerInvariant(), name = null;
                foreach (var r in roots) if (lp.StartsWith(r.Key, StringComparison.Ordinal)) { name = r.Value; break; }   // (both lower case: ordinal)
                if (name == null)
                {
                    if (pid == fg && !fgSeen.Contains(lp) && (DateTime.Now - rootsAt).TotalSeconds > 60) { fgSeen.Add(lp); rescan = true; }   // (new in front: maybe a game installed since; within a minute of a rebuild it asks again later)
                    continue;
                }
                inRoot.Add(pid);
                if (NotGameExe.IsMatch(Path.GetFileNameWithoutExtension(path))) continue;
                if (pid == fg) { fgName = name; fgExe = Path.GetFileName(path); fgPid = pid; }
                if (!names.ContainsKey(name)) { names[name] = Path.GetFileName(path); pids[name] = pid; }
            }
            foreach (var pid in paths.Keys.Where(k => !alive.Contains(k)).ToList()) paths.Remove(pid);
            hotPids = inRoot;
        }
        long now = Source.Unix();
        lock (lk)
        {
            if (lastNow - now > 5) return;   // (the clock set back and Sample hasn't moved the times back yet: the next look)
            // (tests: the made-up game as it is now, read under the lock a test's change takes too)
            if (pretend) { names.Clear(); pids.Clear(); fgName = fgExe = null; fgPid = 0; if (pGame != null) { names[pGame] = "game.exe"; if (pFront) { fgName = pGame; fgExe = "game.exe"; } } }
            // the session's game stays the game while it runs (a tool beside it doesn't split the session on every
            // alt-tab) unless another game is the one in front for 30 s
            string found;
            if (Game != null && names.ContainsKey(Game))
            {
                found = Game;
                if (fgName != null && fgName != Game) { if (otherSince == 0) otherSince = now; if (now - otherSince >= 30) { found = fgName; otherSince = 0; } }
                else otherSince = 0;
            }
            // a session starts with the game in front (an app that only sits in the background, an overlay or a tool from
            // Steam, never does), or goes on: the one the last run left open, its game still running
            else { found = fgName ?? (resumeGame != null && names.ContainsKey(resumeGame) && now - resumeLast <= 600 ? resumeGame : null); otherSince = 0; }
            InFront = found != null && found == fgName;
            GameExe = found == null ? null : found == fgName ? fgExe : names[found];
            int gp; GamePid = found == null ? 0 : found == fgName ? fgPid : pids.TryGetValue(found, out gp) ? gp : 0;
            if (found != null)
            {
                if (Game != null && (found != Game || now - Seen > 3600)) Close();
                if (Game == null) { Game = found; Since = found == resumeGame && now - resumeLast <= 600 ? resumeStart : found == doneGame && MergeWithin > 0 && now >= doneEnd && now - doneEnd <= MergeWithin ? doneStart : now; }
                Seen = now;
            }
            else if (Game != null && now - Seen > EndAfter) Close();   // gone 5 s: it ends (back within MergeWithin, it goes on: Reopen)
            if (Game != null || now - resumeLast > 600) resumeGame = null;
        }
        polled = true;
    }
    void Close() { Game = null; }   // under lk; the report closes on the next Sample

    static readonly Regex TjRe = new Regex(@"distance to tj ?max", RegexOptions.IgnoreCase);
    // the readings a report follows besides the gated cells: picked by their HWiNFO names
    static readonly string[][] Heads = {
        new[] { "CPU temp", "temp", @"^(CPU \(Tctl/Tdie\)|CPU Package|Core Max|CPU \(Tctl\)|CPU Die \(average\))$", "" },
        new[] { "GPU temp", "temp", @"^GPU Temperature$", "^(?!iGPU)" },
        new[] { "GPU hotspot", "temp", @"^GPU Hot ?Spot Temperature$", "^(?!iGPU)" },
        new[] { "GPU memory", "temp", @"^GPU Memory Junction Temperature$", "^(?!iGPU)" },
        new[] { "CPU power", "power", @"^CPU Package Power$", "" },
        new[] { "GPU power", "power", @"^(GPU Power|Total Board Power( \(TBP\))?|GPU ASIC Power)$", "^(?!iGPU)" },
        new[] { "GPU usage", "usage", @"^(GPU Core Load|GPU Utilization|GPU D3D Usage)$", "^(?!iGPU)" },
        new[] { "CPU usage", "usage", @"^Total CPU Usage$", "" },
        new[] { "VRAM", "mem", @"^(GPU Memory Allocated|GPU D3D Memory Dedicated|GPU Memory Used|GPU Memory Usage)$", "^(?!iGPU)" },
        new[] { "RAM", "mem", @"^Physical Memory Used$", "" } };
    static readonly string[] TypeNames = { "none", "temp", "volt", "fan", "current", "power", "clock", "usage", "other" };
    static readonly Regex FpsRe = new Regex(@"^Framerate( Presented)?( \(avg\))?$"), LowRe = new Regex(@"^Framerate( Presented)? \(1% low\)$");
    static readonly Regex AvailRe = new Regex(@"^(Physical|GPU) Memory Available$");
    int fpsI = -1, lowI = -1, ownFpsI = -1, ownLowI = -1;   // HWiNFO's PresentMon, and HW Deck's own count (Frames) when on
    Dictionary<string, string> headName = new Dictionary<string, string>();   // a main reading's key -> its name in the report
    Dictionary<string, int> availOf = new Dictionary<string, int>();   // VRAM / RAM: what is still free beside it, used + free is its scale

    void Pick(Source src)
    {
        if (headVersion == src.Version) return;
        headVersion = src.Version; head = new List<string>(); headName = new Dictionary<string, string>(); fpsI = lowI = -1; availOf = new Dictionary<string, int>();
        foreach (var h in Heads)
        {
            int i = Find(src, h);
            if (i < 0 || head.Contains(src.Readings[i].Key)) continue;
            head.Add(src.Readings[i].Key); headName[src.Readings[i].Key] = h[0];
            if (h[1] != "mem") continue;
            var r = src.Readings[i];
            for (int k = 0; k < src.Readings.Count; k++)
                if (src.Readings[k].Sensor == r.Sensor && src.Readings[k].Unit == r.Unit && Bottleneck.Named(AvailRe, src.Readings[k])) { availOf[r.Key] = k; break; }
        }
        for (int i = 0; i < src.Readings.Count; i++)
        {
            if (!SensorName(src, src.Readings[i]).StartsWith("PresentMon")) continue;
            if (fpsI < 0 && FpsRe.IsMatch(src.Readings[i].Label)) fpsI = i;
            if (lowI < 0 && LowRe.IsMatch(src.Readings[i].Label)) lowI = i;
        }
        ownFpsI = src.Readings.FindIndex(x => x.Key == Frames.FpsKey); ownLowI = src.Readings.FindIndex(x => x.Key == Frames.LowKey);
    }

    // the minute in progress goes into the timeline (minutes the app missed are '-'); next -1: the session ended
    static void Minute(Report r, int next)
    {
        if (r.MinAt >= 0 && r.MinAt < 1440)
        {
            if (r.Tb.Length < r.MinAt) r.Tb += new string('-', r.MinAt - r.Tb.Length);
            while (r.Tf.Count < r.MinAt) { r.Tf.Add(null); r.Tl.Add(null); }
            if (r.Tb.Length == r.MinAt) r.Tb += r.MG + r.MC + r.MF == 0 ? "-" : r.MC >= r.MG && r.MC >= r.MF ? "c" : r.MG >= r.MF ? "g" : "f";
            while (r.Tc.Count < r.MinAt) r.Tc.Add(null);
            if (r.Tc.Count == r.MinAt) r.Tc.Add(r.MG + r.MC + r.MF == 0 ? null : new[] { r.MG, r.MC, r.MF });
            if (r.Tf.Count == r.MinAt) { r.Tf.Add(r.MFn > 0 ? (double?)Math.Round(r.MFs / r.MFn) : null); r.Tl.Add(r.MLn > 0 ? (double?)Math.Round(r.MLs / r.MLn) : null); }
        }
        r.MinAt = next; r.MG = r.MC = r.MF = r.MFn = r.MLn = 0; r.MFs = r.MLs = 0;
    }
    // a games.current.json from an older version lacks the newer fields
    static void Fill(Report r)
    {
        if (r.Tb == null) r.Tb = "";
        if (r.Tc == null) r.Tc = new List<int[]>();   // (an older one's minutes so far stay without it: the page goes by Tb there)
        if (r.Tf == null || r.Tl == null || r.Tf.Count != r.Tl.Count) { r.Tf = new List<double?>(); r.Tl = new List<double?>(); }
        if (r.WarnNames == null || r.WarnUnits == null || r.WarnPeaks == null || r.WarnBelow == null || r.WarnNames.Count != r.WarnPeaks.Count || r.WarnNames.Count != r.WarnUnits.Count || r.WarnNames.Count != r.WarnBelow.Count)
        { r.WarnNames = new List<string>(); r.WarnUnits = new List<string>(); r.WarnPeaks = new List<double>(); r.WarnBelow = new List<bool>(); }
        if (r.Items == null) r.Items = new Dictionary<string, double[]>();
        if (r.Names == null) r.Names = new Dictionary<string, string[]>();
        if (r.Ln == null) r.Ln = new Dictionary<string, Lines>();
        if (r.Gaps == null) r.Gaps = new List<long[]>();
    }
    // a warning during the session: a new one joins the list, one already on it keeps its worst value
    static void Warn(Report r, Alerts.Warm w)
    {
        int i = r.WarnNames.IndexOf(w.Name);
        if (i < 0)
        {
            if (!w.New || r.WarnNames.Count >= 5) return;
            r.WarnNames.Add(w.Name); r.WarnUnits.Add(w.Unit ?? ""); r.WarnPeaks.Add(w.Peak); r.WarnBelow.Add(w.Below);
        }
        else if (w.Below ? w.Peak < r.WarnPeaks[i] : w.Peak > r.WarnPeaks[i]) r.WarnPeaks[i] = w.Peak;
    }

    // once a second from the form's timer: follow the open session; write its line once it ended. call: this second's
    // bottleneck call ('g', 'c', 'f', '-')
    // this session's average fps and 1% low so far, in front (the session report's), for the page's FPS cells (null: no
    // session)
    public object[] SessionFps()
    {
        var r = rep; if (!polled || r == null) return null;
        return new object[] { r.FpsN > 0 ? Fin(r.FpsSum / r.FpsN, 1) : null, r.LowN > 0 ? Fin(r.LowSum / r.LowN, 1) : null };
    }
    // this session's min, average and max of each of the game's own readings, for the page (null: no session)
    public Dictionary<string, object> SessionPm()
    {
        if (!polled || rep == null || rep.Pm == null) return null;   // (before the first look: still the last run's)
        return rep.Pm.Where(kv => kv.Value != null && kv.Value.Length == 4 && kv.Value[2] > 0)
                     .ToDictionary(kv => kv.Key, kv => (object)new object[] { Fin(kv.Value[0], 2), Fin(kv.Value[1] / kv.Value[2], 2), Fin(kv.Value[3], 2) });
    }
    // the last game session in games.log (the latest end; your own sessions aren't play) and the sessions of the last 24 h
    // as [start, end, secs], for the page's Game cells while no game runs: null when there is none. Each line's
    // start and end are read by pattern (they come first), only the last one is read whole
    static readonly Regex LgStart = new Regex("\"start\":(-?\\d+)"), LgEnd = new Regex("\"end\":(-?\\d+)"), LgSecs = new Regex("\"secs\":(\\d+)"), LgFront = new Regex("\"front\":(\\d+)");
    public static Dictionary<string, object> LastOf(string text, long now)
    {
        var cand = new List<KeyValuePair<long, string>>(); var day = new List<object>();
        foreach (var raw in (text ?? "").Split('\n'))
        {
            string l = raw.TrimEnd('\r');
            if (!l.StartsWith("{") || l.Contains("\"custom\":")) continue;
            Match a = LgStart.Match(l), b = LgEnd.Match(l), c = LgSecs.Match(l), fm = LgFront.Match(l); long st, en; int secs, fr;
            if (!a.Success || !b.Success || !long.TryParse(a.Groups[1].Value, out st) || !long.TryParse(b.Groups[1].Value, out en) || en <= st) continue;
            cand.Add(new KeyValuePair<long, string>(en, l));
            // (its play: the seconds in front; a line from before they were kept: its seconds)
            int all = c.Success && int.TryParse(c.Groups[1].Value, out secs) ? secs : (int)Math.Min(en - st, int.MaxValue);
            if (en > now - 86400) day.Add(new object[] { st, en, fm.Success && int.TryParse(fm.Groups[1].Value, out fr) ? Math.Min(fr, all) : all });
        }
        // (the latest end that reads whole: a line cut by a crash halfway gives way to the one before it)
        Dictionary<string, object> d = null; var js = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        foreach (var kv in cand.Select((c, i) => new { c, i }).OrderByDescending(x => x.c.Key).ThenByDescending(x => x.i).Select(x => x.c))
        {
            try { d = js.Deserialize<Dictionary<string, object>>(kv.Value); } catch { d = null; }
            if (d != null && d.ContainsKey("game") && d["game"] is string) break;
            d = null;
        }
        if (d == null) return null;
        var o = new Dictionary<string, object>();
        foreach (var k in new[] { "game", "start", "end", "secs", "front", "fps", "low", "g", "c", "f", "tf", "tl", "tb" }) if (d.ContainsKey(k)) o[k] = d[k];
        o["day"] = day;
        return o;
    }
    // a number for the page or games.log: rounded, never NaN or infinite (a file from an older version can hold one)
    static object Fin(double v, int dec) { return double.IsNaN(v) || double.IsInfinity(v) ? null : (object)Math.Round(v, dec); }
    static List<double?> Fin(List<double?> l) { return l == null ? null : l.Select(v => v.HasValue && (double.IsNaN(v.Value) || double.IsInfinity(v.Value)) ? null : v).ToList(); }
    public void Sample(Source src, Dictionary<string, int> index, Dictionary<string, Lines> gated, Alerts alerts, bool frontNow, bool pmOk, HashSet<string> pmKeys, char call, char live)
    {
        var hot = alerts.Hot.ToArray(); alerts.Hot.Clear();
        int fresh = alerts.NewAlerts; alerts.NewAlerts = 0;
        // the clock set back (a time sync): every time kept moves back with it, so the sessions go on with the time they
        // ran (Poll stands aside until this is done: lastNow under the lock)
        long now0 = Source.Unix();
        if (lastNow - now0 > 5) Shift(now0 - lastNow);
        lock (lk) lastNow = now0;
        if (!polled) return;
        string game; bool front; long since, seen;
        lock (lk) { game = Game; front = InFront && frontNow; since = Since; seen = Seen; }
        // the PC slept (or the app stalled) for over 10 minutes: a session ends at its last second, not after the night;
        // a game still running starts a new one now
        for (int i = custom.Count - 1; i >= 0; i--)
        {
            var b = custom[i];   // (the clock set back past its last second: a session you started goes on, moved back with it)
            if (b.Last > 0 && b.Last - now0 > 5) { long d = now0 - b.Last; b.Start += d; b.From += d; b.Last = now0; foreach (var g in b.Gaps) { g[0] += d; g[1] += d; } }
        }
        for (int i = custom.Count - 1; i >= 0; i--)
            if (custom[i].Last > 0 && now0 - custom[i].Last > 600) { var c = custom[i]; custom.RemoveAt(i); if (c.Secs >= 10) Write(c, c.Last); SaveCustom(); }
        if (rep != null && rep.Last > 0 && now0 - rep.Last > 600) { Finish(); lock (lk) { if (Game != null) { Since = now0; since = now0; } } }
        if (pending.Count > 0 && (now0 >= pendNext || pendNext - now0 > 30)) WritePending();   // (refused: again after 5 s, doubling to 30 s; or the clock set back)
        if (dropLater.Count > 0 && now0 % 5 == 0) DropLater();
        if ((curUnread.Count > 0 || custUnread.Count > 0 || stale.Count > 0 || pendHeld.Count > 0 || curPath != curMain || custPath != custMain) && now0 % 30 == 0) RetryHeld();
        if (rep != null && (game == null || rep.Start != since)) Finish();
        if (game != null)
        {
            bool started = rep == null;   // (what warned before the session started isn't its warning)
            if (started) rep = Reopen(game, since) ?? new Report { Start = since, From = Source.Unix(), Game = game };
            int secs = rep.Secs;
            // (the game gone a few seconds, before its session ends: no play time and no readings, unless it comes back)
            Feed(rep, src, index, gated, started ? 0 : fresh, started ? new Alerts.Warm[0] : hot, front, front, front && pmOk, pmKeys, call, now0 - seen > 6);
            // (a session taken back: on disk with its first second, then its old line out of the log; a crash in between
            // counts the earlier part twice at worst, never loses it)
            if (reopened)
            {
                reopened = false;
                SaveCur();
                if (reopenLine != null && !pending.Remove(reopenLine)) { try { DropLine(reopenLine); } catch (Exception ex) { log("games: the merged session's line stayed (tried again): " + ex.Message); dropLater.Add(reopenLine); } }
                reopenLine = null; LogChanged = true;
            }
            if (rep.Secs != secs && rep.Secs % 60 == 0) SaveCur();
        }
        // your own sessions, beside the game's, count every second like a game in front: the fps of whatever is in front
        // (PresentMon follows it) and the bottleneck's call of the moment; Front is the time a game was in front
        foreach (var c in custom) Feed(c, src, index, gated, fresh, hot, game != null && front, true, pmKeys.Count > 0, pmKeys, live);
        if (custom.Count > 0 && custom[0].Secs % 60 == 0) SaveCustom();
    }
    // a second of a session: its clock, warnings, what limited the fps (calls), the fps (pm), the readings it follows;
    // front: a game in front
    void Feed(Report rep, Source src, Dictionary<string, int> index, Dictionary<string, Lines> gated, int fresh, Alerts.Warm[] hot, bool front, bool calls, bool pmOk, HashSet<string> pmKeys, char call, bool grace = false)
    {
        Fill(rep);
        rep.Warns += fresh;
        foreach (var w in hot) Warn(rep, w);
        if (grace) return;   // (its warnings count; the PC idling after the game doesn't)
        rep.Last = Source.Unix();
        int minute = (int)Math.Max(0, (rep.Last - rep.Start) / 60);
        if (minute != rep.MinAt) Minute(rep, minute);
        rep.Secs++;   // the session counts with or without HWiNFO; only its readings need it
        if (front) rep.Front++;
        // what limited the fps (a game's: only while it is in front, tabbed out it idles at its background cap)
        if (calls) { if (call == 'g') { rep.G++; rep.MG++; } else if (call == 'c') { rep.C++; rep.MC++; } else if (call == 'f') { rep.F++; rep.MF++; } }
        // (HW Deck's own frame count needs no HWiNFO: with HWiNFO away, its 12 h free-version stop mid-game, it still feeds
        // the session's fps)
        Func<int, double> at = i => i >= 0 && i < src.Values.Length && src.Values[i] > 0 ? src.Values[i] : double.NaN;
        Pick(src);   // (first: the readings can change while HWiNFO is away, Accurate game fps turned off, and the indices with them)
        if (src.Status != "ok")
        {
            if (front && !double.IsNaN(at(ownFpsI))) { double f0 = at(ownFpsI), l0 = at(ownLowI); rep.FpsSum += f0; rep.FpsN++; rep.MFs += f0; rep.MFn++; if (!double.IsNaN(l0)) { rep.LowSum += l0; rep.LowN++; rep.MLs += l0; rep.MLn++; } }
            return;
        }
        foreach (var kv in gated) rep.Ln[kv.Key] = kv.Value;
        // fps only while the game is in front and PresentMon follows it: tabbed out, it drops to its background cap
        // and PresentMon follows whatever window is in front instead
        if (pmOk)
        {
            foreach (var key in pmKeys)
            {
                int pi; double[] a;
                if (!index.TryGetValue(key, out pi) || pi >= src.Values.Length || double.IsNaN(src.Values[pi]) || src.Values[pi] <= 0) continue;   // 0: no frames
                double pv = src.Values[pi];
                if (rep.Pm == null) rep.Pm = new Dictionary<string, double[]>();
                if (!rep.Pm.TryGetValue(key, out a)) rep.Pm[key] = a = new[] { pv, 0, 0, pv };
                a[0] = Math.Min(a[0], pv); a[1] += pv; a[2]++; a[3] = Math.Max(a[3], pv);
            }
        }
        // the game's fps while it is in front: HW Deck's own count of its frames when it has some (DirectX games), else
        // HWiNFO's while PresentMon follows it (Vulkan, OpenGL, or the count off)
        double fps = double.NaN, low = double.NaN;
        if (front && !double.IsNaN(at(ownFpsI))) { fps = at(ownFpsI); low = at(ownLowI); }
        else if (pmOk) { fps = at(fpsI); low = at(lowI); }
        if (!double.IsNaN(fps)) { rep.FpsSum += fps; rep.FpsN++; rep.MFs += fps; rep.MFn++; }
        if (!double.IsNaN(low)) { rep.LowSum += low; rep.LowN++; rep.MLs += low; rep.MLn++; }
        foreach (var key in head.Concat(gated.Keys).Concat(Tracked).Distinct())
        {
            if (!pmOk && pmKeys.Contains(key)) continue;
            int i;
            if (!index.TryGetValue(key, out i) || i >= src.Values.Length || double.IsNaN(src.Values[i])) continue;
            double v = src.Values[i];
            double[] it;
            if (!rep.Items.TryGetValue(key, out it))
            {
                it = new[] { 0.0, 0.0, double.MinValue, 0.0 }; rep.Items[key] = it;
                var r = src.Readings[i];
                string hn; bool main = headName.TryGetValue(key, out hn);
                Lines ln;
                string name = main ? hn : gated.TryGetValue(key, out ln) && !string.IsNullOrWhiteSpace(ln.Name) ? ln.Name.Trim() : r.Label;
                bool tj = TjRe.IsMatch(r.Label ?? "") || TjRe.IsMatch(r.Orig ?? "");   // (how far under the throttle point: not a temperature that got hot)
                rep.Names[key] = tj ? new[] { name, r.Unit, main ? "m" : "", "tj" } : new[] { name, r.Unit, main ? "m" : "" };
            }
            else if (it.Length < 4) { var x = new double[4]; Array.Copy(it, x, it.Length); rep.Items[key] = it = x; }
            it[0] += v; it[1]++; if (v > it[2]) it[2] = v;
            int ai;
            if (availOf.TryGetValue(key, out ai) && ai < src.Values.Length && src.Values[ai] >= 0) it[3] = Math.Max(it[3], v + src.Values[ai]);
        }
    }
    static bool ReadingMatches(Source src, Reading r, string[] h)
    {
        bool kind = h[1] == "mem" ? r.Unit == "MB" || r.Unit == "GB" : TypeNames[Math.Min(8, Math.Max(0, r.Type))] == h[1];
        return kind && (Regex.IsMatch(r.Label, h[2]) || (!string.IsNullOrEmpty(r.Orig) && Regex.IsMatch(r.Orig, h[2]))) && Regex.IsMatch(SensorName(src, r), h[3]);
    }
    static readonly Regex Igpu = new Regex(@"Intel\(R\) (UHD|Iris|HD) Graphics|Intel\(R\) Arc\(TM\) Graphics|Radeon\(TM\) Graphics|Radeon \d{3}M\b|Vega \d+ Graphics", RegexOptions.IgnoreCase);
    static int Find(Source src, string[] h)
    {
        int ig = -1;
        for (int i = 0; i < src.Readings.Count; i++)
            if (ReadingMatches(src, src.Readings[i], h)) { if (!Igpu.IsMatch(SensorName(src, src.Readings[i]))) return i; if (ig < 0) ig = i; }
        return ig;   // only an integrated GPU: that one, then
    }
    public static int GpuUsage(Source src) { return HeadReading(src, "GPU usage"); }
    public static int HeadReading(Source src, string name) { return Find(src, Heads.First(h => h[0] == name)); }   // ("GPU power", "CPU usage" ...: -1 when this PC's HWiNFO has none)
    static string SensorName(Source src, Reading r) { return r.Sensor >= 0 && r.Sensor < src.Sensors.Count ? src.Sensors[r.Sensor].Name : ""; }

    void Finish()
    {
        var r = rep; rep = null;
        lock (lk) { if (r != null && r.Game == resumeGame && r.Start == resumeStart) resumeGame = null; }   // (logged: the game starting again later is a new session)
        Gone(curPath);
        if (r == null) return;
        // it ended when the game was last seen, or (a run that quit mid-game, a PC that slept) at its last sample
        long end = r.Last > r.Start ? r.Last : Source.Unix();
        lock (lk) if (Seen > r.Start && Seen < end) end = Seen;
        // kept (and on disk, games.done.json): the same game started again within MergeWithin goes on with it (a minute of
        // play too short for a line as well)
        done = r; doneLine = null; lock (lk) { doneGame = r.Game; doneStart = r.Start; doneEnd = end; }
        LogChanged = true;   // (the page's list: the session in progress ended, written or not)
        Fill(r);
        if (end - r.Start - r.Gaps.Sum(g => Math.Max(0, g[1] - g[0])) >= 60) doneLine = Write(r, end);   // under a minute of play (its breaks aren't) isn't a session worth a line
        SaveDone();
    }
    // the session that just ended, on disk too: a HW Deck restart, an update or a reboot in its break keeps the merge
    // (Same game again goes up to 4 hours); written at its end, gone once it is taken back or deleted
    class DoneFile { public Report R; public string Line; public long End; }
    string donePath;
    void SaveDone()
    {
        var d = done; if (d == null) return; long end; lock (lk) end = doneEnd;
        try { Disk.Swap(donePath, json.Serialize(new DoneFile { R = d, Line = doneLine, End = end })); } catch (Exception ex) { log("games: the session that ended isn't kept on disk: " + ex.Message); }
    }
    void DropDone() { try { if (donePath != null && File.Exists(donePath)) File.Delete(donePath); } catch { } }
    void LoadDone()
    {
        try
        {
            if (!File.Exists(donePath)) return;
            var f = json.Deserialize<DoneFile>(File.ReadAllText(donePath));
            long now = Source.Unix();
            // (too old for any window, ahead of the clock, or not a session: gone)
            if (f == null || f.R == null || string.IsNullOrEmpty(f.R.Game) || f.End < f.R.Start || f.End > now + 5 || now - f.End > 4 * 3600) { DropDone(); return; }
            done = f.R; doneLine = f.Line; lock (lk) { doneGame = f.R.Game; doneStart = f.R.Start; doneEnd = f.End; }
        }
        catch (Exception ex) { log("games: games.done.json not read: " + ex.Message); DropDone(); }
    }
    // the same game started again within MergeWithin of its session's end: that session goes on (its line comes out of
    // the log; the break is kept apart, not play); null: a new one
    Report Reopen(string game, long since)
    {
        var d = done; string line = doneLine; long end;
        done = null; doneLine = null; DropDone();
        lock (lk) { end = doneEnd; doneGame = null; }
        if (d == null || d.Game != game || d.Start != since) return null;
        Fill(d);
        long nowR = Source.Unix(); d.Gaps.Add(new[] { Math.Min(end, nowR), nowR });
        // (its line comes out only once the session is on disk again, after its first second: Sample, reopenLine)
        reopened = true; reopenLine = line;
        return d;
    }
    long lastNow;
    // the clock set back by -st seconds: the sessions (in progress, just ended, your own), the times the poller keeps
    // and the last start move back with it
    void Shift(long st)
    {
        Action<Report> mv = r => { if (r == null) return; r.Start += st; r.From += st; r.Last += st; if (r.Gaps != null) foreach (var g in r.Gaps) { g[0] += st; g[1] += st; } };
        mv(rep); mv(done); foreach (var c in custom) mv(c);
        lock (lk)
        {
            if (Since > 0) Since += st; if (Seen > 0) Seen += st; if (doneStart > 0) doneStart += st; if (doneEnd > 0) doneEnd += st; if (otherSince > 0) otherSince += st;
            if (resumeStart > 0) resumeStart += st; if (resumeLast > 0) resumeLast += st;
        }
        if (lastStart > 0) lastStart += st;
        log("the clock was set back " + (-st) + " s: the game sessions moved back with it");
    }
    bool reopened; string reopenLine;
    // merged sessions' old lines the log held when they were to come out, tried again every 5 s (one still waiting
    // to be written just leaves the queue)
    readonly List<string> dropLater = new List<string>();
    void DropLater()
    {
        for (int i = dropLater.Count - 1; i >= 0; i--)
        {
            if (pending.Remove(dropLater[i])) { dropLater.RemoveAt(i); continue; }
            try { DropLine(dropLater[i]); dropLater.RemoveAt(i); LogChanged = true; } catch { }
        }
    }
    // sessions moved by hand: into the bin, each forgotten like one deleted; back, a merge may take it again
    public void Moved(IEnumerable<string> lines, bool toLog)
    {
        foreach (var l in lines) { var k = Key(l); if (k == null) continue; if (toLog) forgotten.Remove(k.Item1 + "|" + k.Item2); else Forget(k.Item2, k.Item1); }
    }
    // a session deleted or the log cleared: what just ended is not taken back by a merge
    public void Forget(long start = 0, string game = null)
    {
        // (what waits to go into games.log for those sessions goes too: it would bring them back; so would a file read later)
        if (game == null) clearedAt = Source.Unix(); else forgotten.Add(game + "|" + start);
        foreach (var f in stale.ToList()) Gone(f);
        Func<string, bool> theirs = l => { if (game == null) return true; var k = Key(l); return k != null && k.Item1 == game && k.Item2 == start; };
        pending.RemoveAll(l => theirs(l)); dropLater.RemoveAll(l => theirs(l));
        if (game == null) foreach (var f in pendHeld) if (!pendDrop.Contains(f)) pendDrop.Add(f);   // (a held games.log.pending: dropped once read)
        if (pending.Count == 0) PendDone(); else { try { Disk.SwapLines(PendFile(), pending); } catch { } }
        var d = done;
        // (its line's start too: a clock set back since moved the kept session, not its line)
        var dk = doneLine != null ? Key(doneLine) : null;
        if (d == null || (game != null && (d.Game != game || (d.Start != start && !(dk != null && dk.Item2 == start))))) return;
        done = null; doneLine = null; DropDone();
        lock (lk) { doneGame = null; if (Game != null && rep == null && Since == d.Start) Since = Source.Unix(); }   // (its game back already: a new session, not the deleted one's start)
    }
    void DropLine(string line) { lock (LogLock) DropLine0(line); }
    void DropLine0(string line)
    {
        if (!File.Exists(logPath)) return;
        var lines = File.ReadAllLines(logPath).Where(l => !string.IsNullOrWhiteSpace(l)).ToList();
        int i = lines.LastIndexOf(line); if (i < 0) return;
        lines.RemoveAt(i); Disk.SwapLines(logPath, lines);
    }
    // the breaks of the session in progress (Game time leaves them out)
    public long GapSecs
    {
        get
        {
            var r = rep; if (r != null) return r.Gaps != null ? r.Gaps.Sum(g => Math.Max(0, g[1] - g[0])) : 0;
            // (a merge's first second: the session goes on before its report is taken back, its break already counts out)
            var d = done; long since, end; string g0; lock (lk) { since = Since; end = doneEnd; g0 = Game; }
            return d != null && g0 != null && d.Start == since ? (d.Gaps != null ? d.Gaps.Sum(g => Math.Max(0, g[1] - g[0])) : 0) + Math.Max(0, Source.Unix() - end) : 0;
        }
    }
    public List<long[]> GapsNow { get { var r = rep; return r != null && r.Gaps != null ? r.Gaps.ToList() : new List<long[]>(); } }
    // the session in progress's play: its seconds with the game the window in front (alt-tabbed isn't
    // play); a merge's first second, before its report is taken back: the earlier part's
    public long FrontSecs
    {
        get
        {
            var r = rep; if (r != null) return r.Front;
            var d = done; long since; string g0; lock (lk) { since = Since; g0 = Game; }
            return d != null && g0 != null && d.Start == since ? d.Front : 0;
        }
    }
    // the session in progress as its line will be (live: 1), for the page's Now playing; null: none
    public Dictionary<string, object> LiveLine()
    {
        var r = rep; string game; lock (lk) game = Game;
        if (r == null || game == null || r.Secs < 1) return null;
        Report c;
        try { c = json.Deserialize<Report>(json.Serialize(r)); } catch { return null; }   // (a copy: the minute in progress goes into its timeline, not the real one's)
        Fill(c); c.Ln = r.Ln;
        var d = Line(c, Math.Max(c.Last, c.Start)); d["live"] = 1;
        return d;
    }
    // a session's line in games.log (returned)
    string Write(Report r, long end)
    {
        // one line per session (its game and start): an earlier save of it (a crash in a merge, a file whose delete
        // failed) comes out; one that ends as late or later is the newer: nothing to write
        var same = SameStart(r.Game, r.Start);
        foreach (var x in same) if (x.Value >= end) return x.Key;
        foreach (var x in same) if (!pending.Remove(x.Key)) { try { DropLine(x.Key); } catch { if (!dropLater.Contains(x.Key)) dropLater.Add(x.Key); } }
        // (from a copy, as LiveLine: the session kept for a merge keeps its minute in progress, so a game back within
        // the same minute adds to it)
        Report c;
        try { c = json.Deserialize<Report>(json.Serialize(r)); c.Ln = r.Ln; } catch { c = r; }
        var line = json.Serialize(Line(c, end));
        pending.Add(line);
        WritePending();
        LogChanged = true;
        return line;
    }
    Dictionary<string, object> Line(Report r, long end)
    {
        Fill(r);
        if (r.MinAt >= 0) Minute(r, -1);   // the last minute into the timeline
        Func<double, int, object> avg = (sum, n) => n > 0 ? Fin(sum / n, 0) : null;
        Func<double, object> num = v => double.IsNaN(v) || double.IsInfinity(v) ? null : (object)v;
        // an item: name, unit, avg, max (all an older line has), its yellow and red lines, 1 for a main reading, the
        // scale of VRAM / RAM (used + free) and 1 for lines that warn below
        var items = r.Items.Where(kv => r.Names.ContainsKey(kv.Key)).Select(kv =>
        {
            var nm = r.Names[kv.Key]; Lines ln; r.Ln.TryGetValue(kv.Key, out ln);
            bool main = nm.Length > 2 ? nm[2] == "m" : Heads.Any(h => h[0] == nm[0]);
            double tot = kv.Value.Length > 3 ? kv.Value[3] : 0;
            return (object)new object[] { nm[0], nm[1], Fin(kv.Value[0] / Math.Max(1, kv.Value[1]), 3), Fin(kv.Value[2], 3),
                                          ln != null ? num(ln.Y) : null, ln != null ? num(ln.R) : null, main ? 1 : 0, tot > 0 ? Fin(tot, 1) : null, ln != null && ln.Below ? 1 : 0, kv.Key, nm.Length > 3 && nm[3] == "tj" ? 1 : 0 };
        }).ToList();
        var wl = new List<object>();
        for (int i = 0; i < r.WarnNames.Count; i++) wl.Add(new object[] { r.WarnNames[i], i < r.WarnPeaks.Count ? Fin(r.WarnPeaks[i], 3) : null, i < r.WarnUnits.Count ? r.WarnUnits[i] : "" });
        var d = new Dictionary<string, object> { { "game", r.Game }, { "start", r.Start }, { "end", end }, { "from", r.From }, { "secs", r.Secs }, { "front", r.Front },
                                                 { "fps", avg(r.FpsSum, r.FpsN) }, { "low", avg(r.LowSum, r.LowN) }, { "items", items }, { "warns", r.Warns },
                                                 { "g", r.G }, { "c", r.C }, { "f", r.F }, { "wl", wl }, { "tf", Fin(r.Tf) }, { "tl", Fin(r.Tl) }, { "tb", r.Tb }, { "tc", r.Tc }, { "p", 3 }, { "bv", 2 } };   // p: the decimals its items keep; bv: the bottleneck's rule (2: the pace of the frames, 2.0.1)
        if (r.Custom == 1) d["custom"] = 1;
        if (r.Gaps.Count > 0) d["gaps"] = r.Gaps;
        return d;
    }
}
