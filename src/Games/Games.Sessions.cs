using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// the game sessions' log, continued: sessions from before 2.0.1 re-estimated, sessions of your own, the log edited in place
partial class Games
{
    // ---- sessions from before 2.0.1, re-estimated once. Their capped seconds were a GPU under 85% with no CPU
    // thread at 80%; since 2.0.1 capped needs the frames at a held pace, and those sessions didn't keep their frames.
    // They kept their minutes: a capped game holds its fps at one value minute after minute, an uncapped one goes up
    // and down. So a capped minute stays capped when its average fps sits on a plateau (within 2% of at least 5 of the
    // session's capped minutes, and of 15% of them) or at a cap the same game showed in another session (a plateau of
    // its own, or a minute 2.0.1 called capped most of the time), for a session too short to tell (under 5 capped
    // minutes with an fps: a short one at the game's usual cap). A longer one goes by its own plateau alone: an uncapped
    // one passes through any fps, the game's caps among them. The rest of its capped seconds is CPU bound, also in a
    // minute without an fps (2.0.1 can't see a cap there either). A session made by 2.0.1 or later is left alone: one
    // that says its rule (bv, 2.1 on), or one that started after this data folder first ran 2.0.1 or 2.0.2
    // (PaceStartIn; never before 2.0.1 came out) ----
    public const long PaceRuleSince = 1793739000;   // 2026-11-03 20:50 UTC, 2.0.1 out
    static readonly JavaScriptSerializer estJson = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
    // when this data folder first ran 2.0.1 or 2.0.2, from its app.log's start lines (not before 2.0.1 came out); else
    // now: whatever it logged so far, an older version made
    public static long PaceStartIn(string appLog)
    {
        try
        {
            if (File.Exists(appLog))
                foreach (var l in File.ReadLines(appLog))
                {
                    int i = l.IndexOf("  start 2.0.", StringComparison.Ordinal);
                    if (i <= 0 || l.Length < i + 14 || (l[i + 12] != '1' && l[i + 12] != '2') || l[i + 13] != ' ') continue;
                    DateTimeOffset t;
                    if (DateTimeOffset.TryParse(l.Substring(0, i), System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out t)) return Math.Max(PaceRuleSince, t.ToUnixTimeSeconds());
                }
        }
        catch { }
        return Math.Max(PaceRuleSince, Source.Unix());
    }
    // a session line with its minutes (null: not one); old: made by the old call (started before `before`, no bv), not
    // re-estimated yet
    static Dictionary<string, object> EstRead(string line, out bool old, long before = PaceRuleSince)
    {
        old = false;
        if (line == null || !line.StartsWith("{") || line.IndexOf("\"tc\":", StringComparison.Ordinal) < 0) return null;
        Dictionary<string, object> d; long st;
        try { d = estJson.DeserializeObject(line) as Dictionary<string, object>; } catch { return null; }
        if (d == null || !d.ContainsKey("start") || !d.ContainsKey("f") || !d.ContainsKey("c") || !(d.ContainsKey("tc") && d["tc"] is object[])) return null;
        try { st = Convert.ToInt64(d["start"]); } catch { return null; }
        old = st < before && !d.ContainsKey("bv") && !d.ContainsKey("est");
        return d;
    }
    // a minute's [gpu, cpu, capped] seconds (null: none) and its average fps (0: none)
    static int[] EstCell(object[] tc, int i) { var a = tc[i] as object[]; if (a == null || a.Length != 3) return null; try { return new[] { Convert.ToInt32(a[0]), Convert.ToInt32(a[1]), Convert.ToInt32(a[2]) }; } catch { return null; } }
    static double EstFps(object[] tf, int i) { if (tf == null || i >= tf.Length || tf[i] == null) return 0; try { return Convert.ToDouble(tf[i], System.Globalization.CultureInfo.InvariantCulture); } catch { return 0; } }
    static bool Near(double a, double v) { return Math.Abs(a - v) <= 0.02 * v; }
    // the capped minutes on a plateau of the session's own
    static HashSet<int> EstPlateau(object[] tc, object[] tf)
    {
        var withFps = Enumerable.Range(0, tc.Length).Where(i => { var c = EstCell(tc, i); return c != null && c[2] > 0 && EstFps(tf, i) > 0; }).ToList();
        double need = Math.Max(5, 0.15 * withFps.Count);
        return new HashSet<int>(withFps.Where(i => withFps.Count(j => Near(EstFps(tf, j), EstFps(tf, i))) >= need));
    }
    // the fps a session shows its game capped at: its plateau before 2.0.1; since, the minutes capped most of the time
    static IEnumerable<double> EstCaps(Dictionary<string, object> d, bool old)
    {
        var tc = (object[])d["tc"]; var tf = d.ContainsKey("tf") ? d["tf"] as object[] : null;
        if (old) return EstPlateau(tc, tf).Select(i => EstFps(tf, i)).ToList();
        return Enumerable.Range(0, tc.Length).Where(i => { var c = EstCell(tc, i); return c != null && c[2] >= 30 && EstFps(tf, i) > 0; }).Select(i => EstFps(tf, i)).ToList();
    }
    // one line, re-estimated (moved: the capped seconds now CPU bound, 0: the line as it was); caps: per game, the fps
    // its sessions show it capped at (EstCaps). The line gets "est", those seconds
    public static string Reestimate(string line, out int moved, IDictionary<string, List<double>> caps = null, long before = PaceRuleSince)
    {
        moved = 0; bool old;
        if (line == null || line.IndexOf("\"est\":", StringComparison.Ordinal) >= 0 || line.IndexOf("\"bv\":", StringComparison.Ordinal) >= 0) return line;
        var d = EstRead(line, out old, before);
        if (d == null || !old) return line;
        var tc = (object[])d["tc"]; var tf = d.ContainsKey("tf") ? d["tf"] as object[] : null;
        List<double> known = null; string game = d.ContainsKey("game") ? d["game"] as string : null;
        int judged = Enumerable.Range(0, tc.Length).Count(i => { var c = EstCell(tc, i); return c != null && c[2] > 0 && EstFps(tf, i) > 0; });
        if (caps != null && game != null && judged < 5) caps.TryGetValue(game, out known);   // (too short to tell on its own)
        var plateau = EstPlateau(tc, tf); var tbc = (d.ContainsKey("tb") ? d["tb"] as string ?? "" : "").ToCharArray();
        int sum = 0;
        for (int i = 0; i < tc.Length; i++)
        {
            var c = EstCell(tc, i); if (c == null || c[2] <= 0) continue;
            double v = EstFps(tf, i);
            if (plateau.Contains(i) || (v > 0 && known != null && known.Any(k => Near(k, v)))) continue;   // (at a cap)
            sum += c[2]; c[1] += c[2]; c[2] = 0;
            tc[i] = new object[] { c[0], c[1], c[2] };
            if (i < tbc.Length && tbc[i] != '-') tbc[i] = c[1] >= c[0] && c[1] >= c[2] ? 'c' : c[0] >= c[2] ? 'g' : 'f';   // (as Minute picks it)
        }
        int f0, c0; try { f0 = Convert.ToInt32(d["f"]); c0 = Convert.ToInt32(d["c"]); } catch { return line; }
        int mv = Math.Min(sum, Math.Max(0, f0));
        if (mv <= 0) return line;
        d["f"] = f0 - mv; d["c"] = c0 + mv; d["tc"] = tc; if (d.ContainsKey("tb")) d["tb"] = new string(tbc); d["est"] = mv;
        moved = mv;
        return estJson.Serialize(d);
    }
    // files of session lines (games.log, its bin), read together for the games' caps: a copy of each as it was kept
    // beside it first (no copy, nothing changed). True: all read, and written where something changed; changed: the
    // sessions it changed
    public static bool ReestimateFiles(string[] paths, object lk, Action<string> log, long before = PaceRuleSince) { int n; return ReestimateFiles(paths, lk, log, before, out n); }
    public static bool ReestimateFiles(string[] paths, object lk, Action<string> log, long before, out int changed)
    {
        changed = 0;
        try
        {
            lock (lk)
            {
                var files = paths.Where(File.Exists).Select(p => new KeyValuePair<string, string[]>(p, File.ReadAllLines(p))).ToList();
                var caps = new Dictionary<string, List<double>>();
                foreach (var l in files.SelectMany(f => f.Value))
                {
                    bool old; var d = EstRead(l, out old, before); string g = d != null && d.ContainsKey("game") ? d["game"] as string : null;
                    if (g == null) continue;
                    List<double> have; if (!caps.TryGetValue(g, out have)) caps[g] = have = new List<double>();
                    have.AddRange(EstCaps(d, old));
                }
                bool all = true;
                foreach (var f in files)
                {
                    int n = 0, secs = 0; var outL = new List<string>(f.Value.Length);
                    foreach (var l in f.Value) { int mv; outL.Add(Reestimate(l, out mv, caps, before)); if (mv > 0) { n++; secs += mv; } }
                    if (n == 0) continue;
                    string keep = f.Key + ".before-2.1";
                    try
                    {
                        if (!File.Exists(keep)) File.Copy(f.Key, keep);
                        Disk.SwapLines(f.Key, outL); changed += n;
                        log(Path.GetFileName(f.Key) + ": " + n + (n == 1 ? " session" : " sessions") + " from before 2.0.1 re-estimated (" + secs + " s that read capped are CPU bound now); as it was: " + Path.GetFileName(keep));
                    }
                    catch (Exception ex) { log(Path.GetFileName(f.Key) + ": sessions not re-estimated (tried again at the next start): " + ex.Message); all = false; }
                }
                return all;
            }
        }
        catch (Exception ex) { log("games: sessions not re-estimated (tried again at the next start): " + ex.Message); return false; }
    }
    // session lines not in games.log yet (a write that failed is tried again every second and at exit, not dropped)
    readonly List<string> pending = new List<string>();
    void WritePending() { lock (LogLock) WritePending0(); }
    void WritePending0()
    {
        // (one line per session, judged by games.log as it is now: a line it already has as long or longer isn't added,
        // an earlier, shorter one of the same session comes out; Write judged it too, maybe while the log couldn't be read)
        var have = LogLines(); var blocked = new List<string>();
        if (have != null)
        {
            // (only the lines with a pending session's start are parsed, as SameStart reads them: parsing the whole log at
            // every session's end, on the UI thread, freezes longer each month)
            var starts = pending.Select(l => Key(l)).Where(k => k != null).Select(k => "\"start\":" + k.Item2.ToString(System.Globalization.CultureInfo.InvariantCulture) + ",").Distinct().ToList();
            var keys = have.Where(l => starts.Any(st => l.IndexOf(st, StringComparison.Ordinal) >= 0)).Select(l => new { l, k = Key(l) }).Where(x => x.k != null).ToList();
            foreach (var line in pending.ToList())
            {
                var k = Key(line); if (k == null) continue;
                var same = keys.Where(x => x.k.Item1 == k.Item1 && x.k.Item2 == k.Item2).ToList();
                if (same.Any(x => x.k.Item3 >= k.Item3)) { pending.Remove(line); continue; }
                // (an earlier line of it the log won't give up yet: not added beside it, it waits, on disk too)
                foreach (var x in same) { try { DropLine(x.l); dropLater.Remove(x.l); LogChanged = true; } catch { blocked.Add(line); break; } }
            }
        }
        var go = pending.Where(l => !blocked.Contains(l)).ToList();
        if (pending.Count == 0) { pendWait = 0; PendDone(); return; }
        if (go.Count == 0) { SavePend(); PendLater(); return; }
        try { Disk.AppendLines(logPath, go); LogChanged = true; foreach (var l in go) pending.Remove(l); if (pending.Count == 0) { pendWait = 0; PendDone(); } else { SavePend(); PendLater(); } }
        catch (Exception ex)
        {
            if (pending.Count == 1) log("game report write failed (tried again): " + ex.Message);
            SavePend(); PendLater();   // (on disk meanwhile: a quit or a crash before it goes in loses nothing)
        }
    }
    // (a line games.log refused is tried again after 5 s, doubling to 30 s, not every second: each try reads and parses
    // the whole log; games.pending is written only when what it holds changed)
    long pendNext; int pendWait; string pendSaved;
    void PendLater() { pendWait = pendWait == 0 ? 5 : Math.Min(30, pendWait * 2); pendNext = Source.Unix() + pendWait; }
    void SavePend()
    {
        string f = PendFile(), sig = f + "\n" + string.Join("\n", pending);
        if (sig == pendSaved && File.Exists(f)) return;
        try { Disk.SwapLines(f, pending); pendSaved = sig; } catch { }
    }
    // games.log.pending, or .pending.2 while the first is held unread (never written over before it is read)
    readonly List<string> pendHeld = new List<string>(), pendDrop = new List<string>();   // pendDrop: held ones cleared meanwhile
    string PendFile() { return pendHeld.Contains(pendPath) ? pendPath + ".2" : pendPath; }
    void PendDone() { pendSaved = null; foreach (var f in new[] { pendPath, pendPath + ".2" }) if (!pendHeld.Contains(f) && File.Exists(f)) { try { File.Delete(f); } catch { } } }
    // lines games.log refused at the last quit or crash: in now, once (one line per session, as Write)
    void TakePending()
    {
        foreach (var f in new[] { pendPath, pendPath + ".2" })
        {
            if (!File.Exists(f)) { pendHeld.Remove(f); continue; }
            string t = ReadHeld(f, pendHeld.Contains(f) ? 1 : 5);
            if (t == null) { if (File.Exists(f) && !pendHeld.Contains(f)) { pendHeld.Add(f); log(Path.GetFileName(f) + " is held by another program: read once it is free"); } continue; }
            pendHeld.Remove(f);
            if (pendDrop.Remove(f)) { try { File.Delete(f); } catch { } continue; }   // (the sessions were cleared while it was held)
            TakePendingLines(t.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries));
        }
        if (pending.Count > 0) { WritePending(); LogChanged = true; } else PendDone();
    }
    void TakePendingLines(string[] ls)
    {
        foreach (var l in ls.Where(x => !string.IsNullOrWhiteSpace(x)))
        {
            try
            {
                var d = json.DeserializeObject(l) as Dictionary<string, object>;
                if (d == null || !d.ContainsKey("game") || !d.ContainsKey("start") || !d.ContainsKey("end")) continue;
                string g = d["game"] as string; long st = Convert.ToInt64(d["start"]), en = Convert.ToInt64(d["end"]);
                var same = SameStart(g, st);
                if (same.Any(x => x.Value >= en)) continue;
                foreach (var x in same) if (!pending.Remove(x.Key)) { try { DropLine(x.Key); } catch { if (!dropLater.Contains(x.Key)) dropLater.Add(x.Key); } }
                pending.Add(l);
            }
            catch { }
        }
    }
    public void Flush()
    {
        SaveCur(); SaveCustom(); DropLater();
        if (pending.Count > 0) WritePending();
    }

    // ---- sessions of your own: started and stopped by hand, named by you, any number at once beside a game's (all
    // on the form's thread). games.custom.json holds them while they run: a restart within 10 minutes goes on with
    // them, a longer gap ends them at their last second ----
    public const int MaxCustom = 8;
    long lastStart;
    readonly List<Report> custom = new List<Report>();
    void LoadCustom()
    {
        var read = new List<string>();
        foreach (var f in new[] { custMain, Spare(custMain, 2), Spare(custMain, 3) })
        {
            if (!File.Exists(f)) continue;
            string t = ReadHeld(f);
            if (t == null && File.Exists(f)) { custUnread.Add(f); continue; }
            read.Add(f); TakeCustom(t, f);
        }
        custPath = new[] { custMain, Spare(custMain, 2), Spare(custMain, 3) }.First(f => !custUnread.Contains(f) || f.EndsWith(".3.json"));
        if (custUnread.Count > 0) log(Path.GetFileName(custUnread[0]) + " is held by another program: saving to " + Path.GetFileName(custPath) + " until it is free");
        if (read.Count == 0) return;
        if (SaveCustom()) foreach (var f in read) if (f != custPath) Gone(f);
    }
    void TakeCustom(string text, string from)
    {
        List<Report> list;
        if (string.IsNullOrWhiteSpace(text)) return;
        try { list = json.Deserialize<List<Report>>(text) ?? new List<Report>(); }
        catch (Exception ex)   // (put aside, not deleted: its sessions can still be read by hand)
        {
            log(Path.GetFileName(from) + " can't be read: " + ex.Message);
            try { File.Move(from, from + ".bad-" + Disk.FileStamp()); } catch { }
            return;
        }
        long now = Source.Unix();
        foreach (var r in list.Where(x => x != null && x.Start > 0).Take(MaxCustom))
        {
            r.Custom = 1; Fill(r);
            if (r.Last <= 0) r.Last = r.Start + r.Secs;
            if (custom.Any(c => c.Start == r.Start && c.Game == r.Game)) continue;   // (the same session in two files)
            if (r.Last - now > 5) { if (r.Secs >= 10) Write(r, r.Last); continue; }   // (ahead of the clock: logged at its own times)
            if (Forgotten(r) || LoggedThrough(r.Game, r.Start) >= r.Last) continue;   // (stopped and logged already: a file whose delete failed; deleted)
            if (now - r.Last <= 600 && custom.Count < MaxCustom) custom.Add(r); else if (r.Secs >= 10) Write(r, r.Last);
        }
    }
    bool SaveCustom()
    {
        if (custom.Count == 0) { Gone(custPath); return true; }
        try { Disk.Swap(custPath, json.Serialize(custom)); stale.Remove(custPath); return true; } catch { return false; }
    }
    public static string CleanName(object o)
    {
        var s = o as string; if (s == null) return null;
        s = Regex.Replace(s, @"[\x00-\x1f\x7f]+", " ").Trim();
        return s.Length == 0 ? null : s.Length > 60 ? s.Substring(0, 60).Trim() : s;
    }
    // for the page: [start, name] of each one running
    public List<object> Running() { return custom.Select(r => (object)new object[] { r.Start, r.Game }).ToList(); }
    public string StartCustom(object name)   // null, or why it didn't start
    {
        if (custom.Count >= MaxCustom) return MaxCustom + " sessions of your own at once at most: stop one first";
        long now = Source.Unix();
        if (now - lastStart < 2) return null;   // (a double click)
        lastStart = now;
        custom.Add(new Report { Start = now, From = now, Last = now, Game = CleanName(name) ?? "Session", Custom = 1 });
        SaveCustom();
        return null;
    }
    public bool StopCustom(long start)   // false: under 10 seconds, not kept
    {
        int i = custom.FindIndex(x => x.Start == start); if (i < 0) return true;
        var r = custom[i]; custom.RemoveAt(i); SaveCustom();
        if (r.Secs < 10) return false;
        Write(r, Math.Max(r.Start, Source.Unix()));
        return true;
    }
    public void RenameCustom(long start, object name)
    {
        var r = custom.Find(x => x.Start == start); string n = CleanName(name);
        if (r != null && n != null) { r.Game = n; SaveCustom(); }
    }

    // ---- the log edited in place: a session deleted or renamed, the ones older than you keep dropped. Written whole
    // through a temp file; a line that goes is kept in games.log.bak first, like a Clear. f: 0 keeps a line, 1 drops
    // it, 2 writes it again changed ----
    public int EditLog(Func<Dictionary<string, object>, int> f, Func<string, bool> maybe = null, bool once = false) { lock (LogLock) return EditLog0(f, maybe, once); }
    int EditLog0(Func<Dictionary<string, object>, int> f, Func<string, bool> maybe, bool once)
    {
        if (!File.Exists(logPath)) return 0;
        var keep = new List<string>(); var gone = new List<string>(); int n = 0;
        foreach (var line in File.ReadAllLines(logPath))
        {
            if (string.IsNullOrWhiteSpace(line)) continue;
            if ((maybe != null && !maybe(line)) || (once && n > 0)) { keep.Add(line); continue; }   // (not this one: kept as it is)
            Dictionary<string, object> o = null;
            try { o = json.Deserialize<Dictionary<string, object>>(line); } catch { }
            int a = o == null ? 0 : f(o);
            if (a == 1) { gone.Add(line); n++; } else if (a == 2) { keep.Add(json.Serialize(o)); n++; } else keep.Add(line);
        }
        if (n == 0) return 0;
        if (gone.Count > 0) { Disk.AppendLines(logPath + ".bak", gone); DeckForm.ShortenBin(logPath + ".bak", DeckForm.Bytes(gone)); }   // (first: a failed swap leaves a copy twice, never none)
        Disk.SwapLines(logPath, keep);
        return n;
    }
    public static long Long(object o) { try { return Convert.ToInt64(o, System.Globalization.CultureInfo.InvariantCulture); } catch { return long.MinValue; } }
    // the line of one session: its start, end and name
    public static bool Is(Dictionary<string, object> o, long start, long end, string game)
    {
        object s, e, g;
        return o.TryGetValue("start", out s) && Long(s) == start && o.TryGetValue("end", out e) && Long(e) == end && o.TryGetValue("game", out g) && g as string == game;
    }
}
