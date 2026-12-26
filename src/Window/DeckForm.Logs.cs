using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

// the main window, continued: the warning and game logs for the page, kept to their days, and the warning rules
partial class DeckForm
{
    // the logs: the page shows the last 12 MB (they keep the days set in Settings, see TrimAlerts); a clear keeps the old
    // log in a .bak next to it
    // a log for the page, read off the UI thread (it can be megabytes) and posted when it is in
    // (numbered per log: a read that comes in after a newer one, or after a Clear, is dropped)
    readonly Dictionary<string, int> logSeq = new Dictionary<string, int>();
    int NextLog(string type) { int n; logSeq.TryGetValue(type, out n); logSeq[type] = ++n; return n; }
    void SendLog(string file, string type)
    {
        var to = cur; string lk = to == null ? type : type + " " + to.C; int seq = NextLog(lk);   // (a phone's own ask: its own count, its own answer)
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            string text; try { text = Tail(file); } catch { text = ""; }
            Try(() => BeginInvoke((Action)(() => { if (logSeq[lk] != seq) return; var r = Msg(type); r["log"] = text; As(to, () => Post(r)); })));
        });
    }
    void SendCleared(string type) { NextLog(cur == null ? type : type + " " + cur.C); var r = Msg(type); r["log"] = ""; Post(r); }
    // the last game session for the page's Game cells while no game runs ("lastGame"): read again off the UI thread
    // when games.log changes (its length or time, looked at every second) and for a page that just loaded; a read that
    // failed (the file held) is tried again the next second
    long lgLen = -2; DateTime lgAt; int lgBusy;
    void CheckLastGame()
    {
        long len; DateTime at;
        try { var fi = new FileInfo(P("games.log")); len = fi.Exists ? fi.Length : -1; at = fi.Exists ? fi.LastWriteTimeUtc : DateTime.MinValue; } catch { return; }
        if (len == lgLen && at == lgAt) return;
        if (System.Threading.Interlocked.Exchange(ref lgBusy, 1) == 1) return;
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            Dictionary<string, object> d = null; bool ok = true;
            try { d = len < 0 ? null : Games.LastOf(Tail("games.log"), Source.Unix()); } catch { ok = false; }
            if (!ok || !Try(() => BeginInvoke((Action)(() => { lgLen = len; lgAt = at; lgBusy = 0; var r = Msg("lastGame"); r["s"] = d; lastGameMsg = r; Post(r); if (phones != null) PhonesGames(); })))) lgBusy = 0;
        });
    }
    // HWiNFO's readings it has only ever seen at 0 since it started (an empty fan header, a voltage input with nothing
    // on it): Storage hides them unless asked. Left out: Yes/No readings (No all along is news too), error counts (0 is
    // the good news) and a GPU's fans (stopped at idle on purpose)
    string zeroSent = "";
    static readonly Regex ZeroKeep = new Regex(@"\berrors?\b", RegexOptions.IgnoreCase), GpuSensor = new Regex(@"^[di]?GPU\b");   // (dGPU [#0]: ..., GPU [#0]: ...)
    List<object> ZeroKeys()
    {
        var z = new List<object>();
        var hw = src.Inner;
        int n = Math.Min(hw.Readings.Count, Math.Min(src.Min.Length, src.Max.Length));
        for (int i = 0; i < n; i++)
        {
            var r = hw.Readings[i];
            if (src.Min[i] != 0 || src.Max[i] != 0 || r.Unit == "Yes/No" || ZeroKeep.IsMatch(r.Label ?? "")) continue;
            if ((r.Unit == "RPM" || (r.Label ?? "").IndexOf("Fan", StringComparison.OrdinalIgnoreCase) >= 0) && r.Sensor >= 0 && r.Sensor < hw.Sensors.Count && GpuSensor.IsMatch(hw.Sensors[r.Sensor].Name ?? "")) continue;   // (its speed or its duty %)
            z.Add(r.Key);
        }
        return z;
    }
    string Tail(string name)
    {
        string p = P(name);
        if (!File.Exists(p)) return "";
        using (var fs = new FileStream(p, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))   // (a trim or an edit can replace it meanwhile)
        {
            long take = Math.Min(fs.Length, 12 << 20);
            fs.Seek(-take, SeekOrigin.End);
            using (var sr = new StreamReader(fs, Encoding.UTF8))
            {
                string s = sr.ReadToEnd();
                if (take < fs.Length) { int nl = s.IndexOf('\n'); if (nl >= 0) s = s.Substring(nl + 1); }
                return s;
            }
        }
    }
    void Wipe(string name)
    {
        string p = P(name);
        if (!File.Exists(p)) return;
        long had = new FileInfo(p).Length;
        File.AppendAllText(p + ".bak", File.ReadAllText(p));
        File.WriteAllText(p, "");
        ShortenBin(p + ".bak", had);
    }
    // how many some lines hold: sessions, or warnings as crossings, read as the page's list reads them (one opens at a
    // yellow or red of a cell with none open; its end, or a mark, closes it), not lines: a crossing that went red is one
    static readonly Regex LvlRe = new Regex(@"^\S+ \S+\s+(YELLOW|RED|OK|MARK|PEAK)\s+(.+)$");
    static int Count(string name, IEnumerable<string> ls)
    {
        if (name == "games.log") return ls.Count(l => l.StartsWith("{"));
        int n = 0; var open = new HashSet<string>();
        foreach (var l in ls)
        {
            var m = LvlRe.Match(l); if (!m.Success) continue;
            string lv = m.Groups[1].Value, rest = m.Groups[2].Value;
            if (lv == "MARK") { open.Clear(); continue; }
            if (lv == "OK") { int b = rest.IndexOf(": back to normal", StringComparison.Ordinal); open.Remove(b > 0 ? rest.Substring(0, b) : rest); continue; }
            if (lv == "PEAK") continue;   // (a peak so far: no crossing of its own)
            int c = rest.LastIndexOf(": ", StringComparison.Ordinal); string nm = c > 0 ? rest.Substring(0, c) : rest;
            if (open.Add(nm)) n++;   // (a yellow or red of one already open is part of it: an old log can hold a step down from red as a yellow)
        }
        return n;
    }
    // a bin keeps what it was just given, and up to 32 MB of what came before (cut back to that once it is past 48 MB:
    // at its cap it would be read and written whole at every trim)
    internal static long Bytes(IEnumerable<string> ls) { return ls.Sum(l => (long)Encoding.UTF8.GetByteCount(l) + 2); }
    internal static void ShortenBin(string p, long added) { try { var fi = new FileInfo(p); if (fi.Exists && fi.Length > added + (48L << 20)) Shorten(p, added + (32L << 20)); } catch { } }
    static readonly Regex LineAt = new Regex(@"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)([+-]\d\d:\d\d)?"), StartAt = new Regex("\"start\":(\\d+)");
    static long LineTime(string l)
    {
        var m = StartAt.Match(l); if (m.Success) { long v; if (long.TryParse(m.Groups[1].Value, out v)) return v; }   // (a session: its start)
        var t = LineAt.Match(l);
        if (t.Success) { DateTimeOffset d; if (DateTimeOffset.TryParse(t.Groups[1].Value + (t.Groups[2].Success ? t.Groups[2].Value : ""), System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeLocal, out d)) return d.ToUnixTimeSeconds(); }
        return 0;
    }
    // a line the days you keep would set aside again at once: a session that ended before the cut, a warning on a day
    // before it (null: kept forever, or no days set)
    Func<string, bool> OlderThanKept(string which)
    {
        string k = which == "games" ? "gameDays" : "warnDays";
        if (!DaysSet(k) || KeepDays(k) == 0) return null;
        if (which == "games") { long cut = Source.Unix() - KeepDays(k) * 86400L; return l => { var m = EndRe.Match(l); long e; return m.Success && long.TryParse(m.Groups[1].Value, out e) && e < cut; }; }
        string c = DateTime.Now.AddDays(-(KeepDays(k) + 1)).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
        return l => l.Length >= 10 && char.IsDigit(l[0]) && string.CompareOrdinal(l.Substring(0, 10), c) < 0;
    }
    // lines moved, exactly as they are, from a log to its bin (bin first, once: a failed swap leaves a copy twice, never
    // none, and a move tried again doesn't add it twice) or from its bin back into it, put in among the log's lines by
    // time, once each; written flushed (a power cut leaves the old file or the new one). How many: sessions, or crossings
    int MoveLines(string name, List<string> lines, bool toLog, out List<string> moved)
    {
        lock (name == "games.log" ? games.LogLock : alertsLock)
        {
            string p = P(name), b = p + ".bak", src = toLog ? b : p;
            var want = new HashSet<string>(lines);
            var from = File.Exists(src) ? File.ReadAllLines(src, Encoding.UTF8) : new string[0];
            moved = from.Where(l => want.Contains(l)).ToList();
            if (moved.Count == 0) return 0;
            var keep = from.Where(l => !want.Contains(l) && l.Trim().Length > 0).ToList();
            if (toLog)
            {
                var cur = File.Exists(p) ? File.ReadAllLines(p, Encoding.UTF8).Where(l => l.Trim().Length > 0).ToList() : new List<string>();
                Disk.SwapLines(p, Merge(cur, moved));
                if (keep.Count > 0) Disk.SwapLines(b, keep); else File.Delete(b);
            }
            else
            {
                var had = File.Exists(b) ? new HashSet<string>(File.ReadAllLines(b, Encoding.UTF8)) : new HashSet<string>();
                var add = moved.Where(l => !had.Contains(l)).ToList();
                if (add.Count > 0) { Disk.AppendLines(b, add); ShortenBin(b, Bytes(add)); }
                Disk.SwapLines(p, keep);
            }
            return Count(name, moved);
        }
    }
    // lines deleted permanently from a log's bin, exactly as they are, every copy (written flushed, like a move); how many:
    // sessions, or crossings
    int PurgeLines(string name, List<string> lines, out List<string> gone)
    {
        lock (name == "games.log" ? games.LogLock : alertsLock)
        {
            string b = P(name) + ".bak";
            var want = new HashSet<string>(lines);
            var from = File.Exists(b) ? File.ReadAllLines(b, Encoding.UTF8) : new string[0];
            gone = from.Where(l => want.Contains(l)).Distinct().ToList();
            if (gone.Count == 0) return 0;
            var keep = from.Where(l => !want.Contains(l) && l.Trim().Length > 0).ToList();
            if (keep.Count > 0) Disk.SwapLines(b, keep); else File.Delete(b);
            return Count(name, gone);
        }
    }
    // (MoveLines and PurgeLines lock one object per log: games.log is written by the game poll's thread too, so it uses
    // games.LogLock; alerts.log is only written on the window's thread, where moves and purges run as well, so this lock
    // only stands in for it)
    readonly object alertsLock = new object();
    // settings "paceLog" (no switch in the page, off unless set in settings.json): while a game's frames are counted,
    // a line a second of the bottleneck's inputs, its call and the game's pace in numbers (Frames.PaceText), in pace.log
    // (its newest 20 MB), to tune Frames.Pace from real games
    void PaceLog()
    {
        var fr = src.Frames; if (fr == null) return;
        fr.LogPace = settings.ContainsKey("paceLog") && true.Equals(settings["paceLog"]);
        if (!fr.LogPace || fr.PaceLine == null) return;
        var b = src.Bneck; var inv = System.Globalization.CultureInfo.InvariantCulture;
        PaceAppend(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss", inv) + "  gpu " + b.Gpu.ToString("0", inv) + " cpu " + b.Cpu.ToString("0", inv) +
            " call " + b.Live + " pace " + (fr.Steady == null ? "-" : fr.Steady.Value ? "held" : "not") + "  " + fr.PaceLine);
    }
    // (one stream kept open while lines come, closed 10 s after the last; past 20 MB it becomes
    // pace.log.old and a new one starts)
    FileStream paceFs; long paceAt;
    void PaceAppend(string line)
    {
        try
        {
            if (paceFs == null)
            {
                string p = P("pace.log");
                if (File.Exists(p) && new FileInfo(p).Length > (20L << 20)) { string o = p + ".old"; try { File.Delete(o); } catch { } File.Move(p, o); }
                paceFs = new FileStream(p, FileMode.Append, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete);
            }
            var b = Encoding.UTF8.GetBytes(line + "\r\n"); paceFs.Write(b, 0, b.Length); paceFs.Flush();
            paceAt = Source.Unix();
            if (paceFs.Length > (20L << 20)) ClosePace();   // (the next line moves it aside)
        }
        catch { ClosePace(); }
    }
    void ClosePace() { var f = paceFs; paceFs = null; if (f != null) try { f.Dispose(); } catch { } }
    // lines put in among a log's own by time, the log's order kept as it is (one written across a clock change stays as it
    // was); at the same second, a mark that ends something (an exit, a sleep, HWiNFO stopping) goes after them, so a
    // crossing's peak comes back before the mark that ended it; an app's start stays before them
    static List<string> Merge(List<string> cur, List<string> moved)
    {
        Func<string, bool> ends = l => l.Contains("  MARK  ") && !l.Contains("MARK    app start");
        var add = moved.Where(l => l.Trim().Length > 0).Select((l, i) => new { l, i, t = LineTime(l) }).OrderBy(x => x.t).ThenBy(x => x.i).ToList();
        var have = new HashSet<string>(cur); var outp = new List<string>(cur.Count + add.Count); int k = 0;
        foreach (var c in cur)
        {
            long tc = LineTime(c); bool e = ends(c);
            while (k < add.Count && (add[k].t < tc || (add[k].t == tc && e))) { if (have.Add(add[k].l)) outp.Add(add[k].l); k++; }
            outp.Add(c);
        }
        for (; k < add.Count; k++) if (have.Add(add[k].l)) outp.Add(add[k].l);
        return outp;
    }
    // keep the end of a file that only grows
    internal static void Shorten(string p, long max)
    {
        try
        {
            var fi = new FileInfo(p);
            if (!fi.Exists || fi.Length <= max) return;
            string s; using (var fs = new FileStream(p, FileMode.Open, FileAccess.Read)) { fs.Seek(-max, SeekOrigin.End); s = new StreamReader(fs, Encoding.UTF8).ReadToEnd(); }
            int nl = s.IndexOf('\n'); Disk.Swap(p, nl >= 0 ? s.Substring(nl + 1) : s);
        }
        catch { }
    }
    // how long the logs keep what they have: forever unless Settings says otherwise (1 to 3650 days; 0: forever)
    static int Days(object o) { long d = Games.Long(o); return d == long.MinValue ? 30 : (int)Math.Max(0, Math.Min(3650, d)); }
    // the same game started again within this many minutes goes on with its session (Settings: Same game again; 0: never)
    int MergeMins() { object o; long v = settings.TryGetValue("gameMerge", out o) && o != null ? Games.Long(o) : long.MinValue; return v == long.MinValue ? 30 : (int)Math.Max(0, Math.Min(240, v)); }
    // forever (0 from the page) is kept as a flag next to 3650 days: a version from before it reads 3650, where 0 would
    // be 1 day and cut nearly everything
    int KeepDays(string k) { object f; if (settings.TryGetValue(k.Replace("Days", "Forever"), out f) && f is bool && (bool)f) return 0; return settings.ContainsKey(k) ? Days(settings[k]) : 0; }
    void SetKeep(string log, object v)
    {
        int d = Days(v);
        settings[log + "Days"] = d == 0 ? 3650 : d;
        if (d == 0) settings[log + "Forever"] = true; else settings.Remove(log + "Forever");
    }
    static int Rename(Dictionary<string, object> o, string name) { o["game"] = name; return 2; }
    void TrimLogs() { TrimAlerts(); TrimGames(); }   // both logs down to the days you keep
    // the game log: sessions that ended more than the days you keep ago go (into games.log.bak)
    static readonly Regex EndRe = new Regex("\"end\":(\\d+)");
    void TrimGames()
    {
        if (!DaysSet("gameDays") || KeepDays("gameDays") == 0) return;   // (0: kept forever)
        long cut = Source.Unix() - KeepDays("gameDays") * 86400L;
        // (a look first: no session that ended before the cut, nothing more to do; the lines aren't in order, so
        // each is looked at)
        try
        {
            bool any = false;
            lock (games.LogLock)
                if (File.Exists(games.LogPath))
                    foreach (var l in File.ReadLines(games.LogPath)) { var m = EndRe.Match(l); long e; if (m.Success && long.TryParse(m.Groups[1].Value, out e) && e < cut) { any = true; break; } }
            if (!any) return;
        }
        catch { }   // (it can't be read now: the trim below says why)
        // (only lines that end before the cut get parsed: the rest stay as they are, and nothing is written when none goes)
        try { games.EditLog(o => { object e; return o.TryGetValue("end", out e) && Games.Long(e) < cut ? 1 : 0; }, line => { var m = EndRe.Match(line); long e; return !m.Success || !long.TryParse(m.Groups[1].Value, out e) || e < cut; }); }
        catch (Exception ex) { Log("trimming games.log failed: " + ex.Message); }
    }
    // the warning log keeps the days you keep (and one more, for time zones): a cell that flaps on its line can
    // write thousands of lines a day
    void TrimAlerts()
    {
        try
        {
            if (!DaysSet("warnDays") || KeepDays("warnDays") == 0) return;   // (0: kept forever)
            string p = P("alerts.log");
            if (!File.Exists(p)) return;
            string cut = DateTime.Now.AddDays(-(KeepDays("warnDays") + 1)).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
            Func<string, bool> old = l => l.Length < 10 || string.CompareOrdinal(l.Substring(0, 10), cut) < 0;
            // (read up to the first line kept: most days nothing goes, and the log isn't read whole for that)
            using (var e = File.ReadLines(p).GetEnumerator()) if (!e.MoveNext() || !old(e.Current)) return;
            var lines = File.ReadAllLines(p);
            int i = 0; while (i < lines.Length && old(lines[i])) i++;
            if (i > 0)   // (what goes is kept in alerts.log.bak first, like a Clear; then the rest is written whole through a temp file)
            {
                Disk.AppendLines(p + ".bak", lines.Take(i)); ShortenBin(p + ".bak", Bytes(lines.Take(i)));
                Disk.SwapLines(p, lines.Skip(i));
            }
        }
        catch (Exception ex) { Log("trimming alerts.log failed: " + ex.Message); }
    }
    void AppendLog(string name, string line) { try { Disk.Append(P(name), line + "\r\n"); } catch { } }
    void WriteAlerts()
    {
        if (alerts.Lines.Count == 0) return;
        try { Disk.AppendLines(P("alerts.log"), alerts.Lines); alerts.Lines.Clear(); }   // cleared only once written (a half write is cut back off)
        catch { if (alerts.Lines.Count > 1000) alerts.Lines.RemoveRange(0, alerts.Lines.Count - 1000); }
    }
    void RefreshRules()
    {
        alerts.SetLayout(layout, src);
        // the readings of gated cells: the game report follows them too, with their lines
        var set = new Dictionary<string, Games.Lines>();
        var L = layout as Dictionary<string, object>;
        object cellsObj = null;
        var cells = L != null && L.TryGetValue("cells", out cellsObj) ? cellsObj as Dictionary<string, object> : null;
        if (cells != null)
            foreach (var c in cells.Values.OfType<Dictionary<string, object>>())
            {
                object g, key, mode = null, y, r, dir, name;
                var gd = c.TryGetValue("gates", out g) ? g as Dictionary<string, object> : null;
                if (gd != null) gd.TryGetValue("mode", out mode);
                if (!c.TryGetValue("key", out key) || !(key is string) || (string)key == Bottleneck.Key || !("y".Equals(mode) || "yr".Equals(mode)) || set.ContainsKey((string)key)) continue;
                set[(string)key] = new Games.Lines { Y = gd.TryGetValue("y", out y) ? Alerts.Num(y, double.NaN) : double.NaN, R = "yr".Equals(mode) && gd.TryGetValue("r", out r) ? Alerts.Num(r, double.NaN) : double.NaN,
                                                     Below = gd.TryGetValue("dir", out dir) && "below".Equals(dir), Name = c.TryGetValue("name", out name) ? name as string : null };
            }
        gated = set;
        // the readings the report setup (L.games) asks for, by key
        var tracked = new HashSet<string>();
        object gm;
        var gdict = L != null && L.TryGetValue("games", out gm) ? gm as Dictionary<string, object> : null;
        object secsObj = null;
        var secs = gdict != null && gdict.TryGetValue("secs", out secsObj) ? secsObj as System.Collections.IEnumerable : null;
        if (secs != null)
            foreach (var sec in secs.OfType<Dictionary<string, object>>())
            {
                object cellsList;
                if (!sec.TryGetValue("cells", out cellsList) || !(cellsList is System.Collections.IEnumerable)) continue;
                foreach (var c in ((System.Collections.IEnumerable)cellsList).OfType<Dictionary<string, object>>())
                {
                    object k;
                    if (c.TryGetValue("key", out k) && k is string && ((string)k).Length > 0 && ((string)k).Length <= 200 && (string)k != Bottleneck.Key && tracked.Count < 200) tracked.Add((string)k);
                }
            }
        games.Tracked = tracked;
    }

    void Subscribe(Dictionary<string, object> m)
    {
        var cells = new HashSet<string>(((System.Collections.ArrayList)m["cells"]).Cast<object>().Select(x => x as string).Where(x => x != null));
        var rows = new HashSet<string>(((System.Collections.ArrayList)m["rows"]).Cast<object>().Select(x => x as string).Where(x => x != null));
        var fresh = cells.Where(k => !subCells.Contains(k)).ToList();
        bool ask = fresh.Count > 0 || rows.Any(k => !subRows.Contains(k) && !subCells.Contains(k));
        subCells = cells; subRows = rows;
        if (fresh.Count > 0) SendSparks(fresh);
        if (ask) { force = true; OnTick(null, null); }   // (their values at once, as at "ready": a start waits for its cells', Storage showed dashes until the next second)
    }
    long hiddenAt;   // the second the window last stopped showing
    void SendSparks(IEnumerable<string> keys, int last = History.SecLen)
    {
        long now = Source.Unix();
        var d = new Dictionary<string, object>();
        foreach (var k in keys) { var s = hist.Seconds(k, now); d[k] = last >= s.Length ? s : s.Skip(s.Length - last).ToArray(); }   // (the newest `last`, ending now)
        var r = Msg("spark"); r["ts"] = now; r["keys"] = d;
        Post(r);
    }

    static object Num(double v) { return double.IsNaN(v) || double.IsInfinity(v) || v == double.MaxValue || v == double.MinValue ? null : (object)Math.Round(v, 3); }
}
