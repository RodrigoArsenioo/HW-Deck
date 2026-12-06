using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

// the warning log: every cell with gates (or a fan curve) in the working layout is checked once a second, even
// while the window is hidden. A line when it turns yellow or red, when it escalates, and when it has been back
// to normal for 3 s (with its peak), in alerts.log
class Alerts
{
    class Rule { public string Id, Key, Name, Unit, Mode, Dir, Src, SrcLabel, SrcUnit; public double Y, R, Tol, Hold, CurveHold, OY = double.NaN, OR = double.NaN; public bool CurveWarn = true; public int Dec; public double[][] Pts; public Func<int> Level; public Func<string> Why; }
    class St
    {
        public long Since; public int Logged, Calm, Dec; public double Peak, PeakDev; public string Name, Unit; public bool Below, Off;
        public string PeakTxt { get { return Txt(Peak, Dec, Unit); } }
    }
    List<Rule> rules = new List<Rule>();
    readonly Dictionary<string, St> state = new Dictionary<string, St>();
    public readonly List<string> Lines = new List<string>();
    public int NewAlerts;                     // counted by the game report
    // every episode past its line this second with its worst value so far (New: it just turned or escalated), for
    // the game report's list of what crossed a line
    public class Warm { public string Name, Unit; public double Peak; public bool New, Below; }
    public readonly List<Warm> Hot = new List<Warm>();
    public HashSet<string> Skip = new HashSet<string>();   // readings with no verdict right now (PresentMon away from the game)
    public bool SkipHold;   // (the game still runs, in the background: an open warning of a skipped reading waits; no game: it ends)
    // lines a build keeps whatever the layout holds (see Extra): its own checks in the warning log, as cell-like entries
    // { key, name, gates }, judged like a cell's; their ids start "x:"
    public readonly Dictionary<string, IDictionary<string, object>> Always = new Dictionary<string, IDictionary<string, object>>();
    // rules judged by code instead of by lines: the level now (0, 1 yellow, 2 red) and why (added to the log line), the
    // reading whose value the log shows. HW Deck's own: a 12V-2x6 connector cell's uneven pins; a build adds its own
    public class Judged { public string Key = null, Name = null, Unit = null; public double Hold = 0; public Func<int> Level = null; public Func<string> Why = null; }
    public readonly Dictionary<string, Judged> Own = new Dictionary<string, Judged>();
    public Connector Conn;

    public static double Num(object o, double d) { try { double v = o == null ? d : Convert.ToDouble(o, System.Globalization.CultureInfo.InvariantCulture); return double.IsInfinity(v) ? d : v; } catch { return d; } }
    static object F(IDictionary<string, object> d, string k) { object o; return d != null && d.TryGetValue(k, out o) ? o : null; }
    // the page's default decimals per unit (decFor in deck.js), so the log says what the cell showed
    public static int DecFor(string u)
    {
        u = u ?? "";
        if (u == "V") return 3; if (u == "A" || u == "x") return 2;
        if (u.IndexOf('°') >= 0 || u == "W" || u == "ms" || u == "GT/s" || u == "GB" || u == "MB" || u == "MB/s" || u == "KB/s" || u == "GB/s") return 1;   // (MB is shown in GB)
        return 0;
    }
    // the short name the page gives a sensor (shortName in deck.js), to tell apart cells with the same name
    static string ShortName(string n)
    {
        string s = Regex.Replace(Regex.Replace(n ?? "", @"\s*\[#\d+\]", ""), @"\s*\[[A-Z]:\]\s*$", "");
        s = Regex.Replace(s, @"\s*\([^)]*\)\s*$", "");
        var parts = s.Split(new[] { ": " }, StringSplitOptions.RemoveEmptyEntries).Select(x => x.Trim()).Where(x => x.Length > 0).ToArray();
        if (parts.Length > 1 && Regex.IsMatch(parts[0], @"^(S\.M\.A\.R\.T\.|Drive)$", RegexOptions.IgnoreCase)) return Regex.Replace(parts[1], @"\s*\([^)]*\)", "").Trim();
        return parts.Length > 0 ? parts[0] : n;
    }
    static string Clean(string s) { return Regex.Replace(s ?? "", @"[\x00-\x1f\x7f]+", " ").Trim(); }

    // the page's working layout (state.json's L)
    public void SetLayout(object layout, Source src)
    {
        var list = new List<Rule>();
        string connId = null; IDictionary<string, object> connC = null;   // (the first 12V-2x6 connector cell: its pins are watched, lines or not)
        var cells = F(layout as IDictionary<string, object>, "cells") as IDictionary<string, object>;
        var all = cells != null ? cells.ToList() : new List<KeyValuePair<string, object>>();
        foreach (var kv in Always) all.Add(new KeyValuePair<string, object>("x:" + kv.Key, kv.Value));
        foreach (var kv in all)
        {
            var c = kv.Value as IDictionary<string, object>;
            string key = F(c, "key") as string;
            if (c == null || key == null || true.Equals(F(c, "pred")) || key == Bottleneck.Key) continue;   // a call, not a level: no lines
            var g = F(c, "gates") as IDictionary<string, object>;
            var cv = F(c, "curve") as IDictionary<string, object>;
            string mode = g != null ? F(g, "mode") as string : null;
            bool gated = mode == "y" || mode == "yr";
            if (key == Connector.Key && connId == null && !kv.Key.StartsWith("x:")) { connId = kv.Key; connC = c; }
            if (!gated && cv == null) continue;
            var rd = src.Readings.FirstOrDefault(x => x.Key == key);
            string name = Clean(F(c, "name") as string);
            var rule = new Rule { Id = kv.Key, Key = key, Name = name.Length > 0 ? name : (rd != null ? Clean(rd.Label) : key), Unit = rd != null ? rd.Unit : "",
                                  Mode = gated ? mode : "none", Dir = g != null && "below".Equals(F(g, "dir")) ? "below" : "above",
                                  Y = gated ? Num(F(g, "y"), double.NaN) : double.NaN, R = mode == "yr" ? Num(F(g, "r"), double.NaN) : double.NaN,
                                  Hold = gated ? Math.Max(0, Math.Min(1e9, Num(F(g, "hold"), 0))) : 0 };
            rule.Dec = (int)Math.Max(0, Math.Min(3, Num(F(c, "dec"), DecFor(rule.Unit))));
            // lines on the other side too (gates.other: y and/or r, past its own yellow the other way, red further than yellow)
            var og = gated ? F(g, "other") as IDictionary<string, object> : null;
            if (og != null && !double.IsNaN(rule.Y))
            {
                bool down = rule.Dir != "below";
                double oy = Num(F(og, "y"), double.NaN), orr = Num(F(og, "r"), double.NaN);
                Func<double, bool> beyond = x => double.IsNaN(x) || (down ? x < rule.Y : x > rule.Y);
                bool ok = !(double.IsNaN(oy) && double.IsNaN(orr)) && beyond(oy) && beyond(orr) && (double.IsNaN(oy) || double.IsNaN(orr) || (down ? orr <= oy : orr >= oy));
                if (ok) { rule.OY = oy; rule.OR = orr; }
            }
            if (cv != null)
            {
                rule.Src = F(cv, "src") as string; rule.Tol = Math.Max(1, Num(F(cv, "tol"), 15)); rule.CurveHold = Math.Max(0, Math.Min(1e9, Num(F(cv, "hold"), 10)));
                rule.CurveWarn = !false.Equals(F(cv, "warn"));   // off: the page only says how far off it is, nothing is logged
                // (the temperature it follows, by its name, for the log: never ": ", the log's names end at the last one)
                var sr = rule.Src != null ? src.Readings.FirstOrDefault(x => x.Key == rule.Src) : null;
                if (sr != null) { rule.SrcLabel = Clean(sr.Label).Replace(": ", " "); rule.SrcUnit = sr.Unit ?? ""; }
                var pts = F(cv, "pts") as System.Collections.IList;   // object[] from state.json, ArrayList from a page message
                if (pts != null)
                    rule.Pts = pts.Cast<object>().Select(p => p as System.Collections.IList).Where(p => p != null && p.Count >= 2)
                                  .Select(p => new[] { Num(p[0], double.NaN), Num(p[1], double.NaN) }).Where(p => !double.IsNaN(p[0]) && !double.IsNaN(p[1]))
                                  .OrderBy(p => p[0]).ThenBy(p => p[1]).ToArray();   // by temperature, a tie by rpm (a step)
                if (rule.Pts == null || rule.Pts.Length < 2) rule.Pts = null;
            }
            list.Add(rule);
        }
        // a build's always-on lines (x:) step aside while a cell's lines watch the same reading the same way: the cell
        // says it once (its lines are the ones you set); without such a cell, or with lines that can't judge (no
        // yellow, red on the wrong side), they come back. A build's judged rules (Own, below) always stay: they
        // say something no line can. (Before the names below, so a cell doesn't keep a suffix from a rule
        // that is gone, and the log still finds its cell)
        Func<Rule, bool> judges = x => (x.Mode == "y" || x.Mode == "yr") && !double.IsNaN(x.Y) && !(x.Mode == "yr" && !double.IsNaN(x.R) && (x.Dir == "below" ? x.R >= x.Y : x.R <= x.Y));
        var watched = new HashSet<string>(list.Where(x => !x.Id.StartsWith("x:") && judges(x)).Select(x => x.Key + "|" + x.Dir));
        list.RemoveAll(x => x.Id.StartsWith("x:") && watched.Contains(x.Key + "|" + x.Dir));
        // the history pairs lines by name: cells with the same name get their sensor's name, then a number
        foreach (var grp in list.GroupBy(r => r.Name).Where(x => x.Count() > 1).ToList())
        {
            foreach (var r in grp)
            {
                var rd = src.Readings.FirstOrDefault(x => x.Key == r.Key);
                if (rd != null && rd.Sensor >= 0 && rd.Sensor < src.Sensors.Count) r.Name += " (" + Clean(ShortName(src.Sensors[rd.Sensor].Name)) + ")";
            }
        }
        foreach (var grp in list.GroupBy(r => r.Name).Where(x => x.Count() > 1).ToList()) { int n = 1; foreach (var r in grp.Skip(1)) r.Name += " #" + (++n); }
        // a 12V-2x6 connector cell also watches its pins' balance: once, whatever else watches the connector (a build's
        // own rule, a second cell), under its own name so its episodes don't mix with the cell's
        foreach (var r in list.Where(x => x.Key == Connector.Key && x.Level == null).OrderBy(x => x.Id.StartsWith("x:") ? 1 : 0).Take(1).ToList())
            list.Add(UnevenPins(r.Id, r.Name, r.Unit));
        // (a connector cell with no lines still watches its pins, as on the page: the rule comes from the cell itself)
        if (connId != null && !list.Any(x => x.Key == Connector.Key && x.Level != null))
        {
            var rd = src.Readings.FirstOrDefault(x => x.Key == Connector.Key);
            string nm = Clean(F(connC, "name") as string); if (nm.Length == 0) nm = rd != null ? Clean(rd.Label) : Connector.Key;
            list.Add(UnevenPins(connId, nm, rd != null ? rd.Unit : ""));
        }
        foreach (var kv in Own)
        {
            var j = kv.Value;
            list.Add(new Rule { Id = "o:" + kv.Key, Key = j.Key, Name = j.Name, Unit = j.Unit ?? "", Dec = DecFor(j.Unit), Mode = "none", Hold = j.Hold, Level = j.Level, Why = j.Why });
        }
        rules = list;
        // an episode whose line is gone (cell removed, gates off, another layout loaded) ends here, not at the next start
        foreach (var id in state.Keys.Where(k => !rules.Any(r => r.Id == k)).ToList())
        {
            var s = state[id];
            if (s.Logged > 0 && s.Name != null) Lines.Add(string.Format("{0}  OK      {1}: back to normal (line removed, peak {2})", AppInfo.Stamp(), s.Name, s.PeakTxt));
            state.Remove(id);
        }
    }

    // the rule that watches a 12V-2x6 connector's pins: one pin carrying far more than its share
    Rule UnevenPins(string id, string name, string unit)
    {
        return new Rule { Id = id + ":uneven", Key = Connector.Key, Name = name + " pins", Unit = unit, Dec = 2, Mode = "none", Hold = 3,
                          Level = () => Conn != null && Conn.Lopsided ? 1 : 0,
                          Why = () => Conn == null ? "" : " (pin " + (Conn.Hot + 1) + " carrying " + Math.Round(Conn.Share, 1).ToString(System.Globalization.CultureInfo.InvariantCulture) + "x its share)" };
    }
    // HWiNFO stopped sharing (or the app quits): no more verdicts, open episodes end at this line. Each gets a PEAK
    // line first: with no OK line the page would only know the value it crossed at
    public void Mark(string why)
    {
        foreach (var s in state.Values) if (s.Logged > 0 && s.Name != null) Lines.Add(string.Format("{0}  PEAK    {1}: {2}", AppInfo.Stamp(), s.Name, s.PeakTxt));
        Lines.Add(AppInfo.Stamp() + "  MARK    " + why);
        state.Clear();
    }

    static double Interp(double[][] p, double x)
    {
        if (p == null || p.Length == 0) return double.NaN;
        if (x <= p[0][0]) return p[0][1];
        for (int i = 1; i < p.Length; i++) if (x <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (x - p[i - 1][0]) / Math.Max(1e-9, p[i][0] - p[i - 1][0]);
        return p[p.Length - 1][1];
    }

    long lastNow;
    public void Tick(Source src, Dictionary<string, int> index)
    {
        if (src.Status != "ok") return;   // no readings, no verdicts (the host marks a longer outage)
        long now = Source.Unix();
        // the clock set back (a time sync): a hold keeps the time it has run
        if (lastNow - now > 1) foreach (var st in state.Values) if (st.Since > 0) st.Since += now - lastNow;
        lastNow = now;
        foreach (var r in rules)
        {
            int i;
            if (r.Key == null || !index.TryGetValue(r.Key, out i) || i >= src.Values.Length || double.IsNaN(src.Values[i]))
            {
                // its reading went away mid-episode (a drive unplugged, a sensor gone): the episode ends like a calm one
                St g;
                if (state.TryGetValue(r.Id, out g) && g.Logged == 0) g.Since = 0;   // (one still in its hold starts it again)
                else if (g != null && g.Logged > 0)
                {
                    g.Since = 0;   // (like a calm second: its hold starts again, as on the page)
                    if (++g.Calm >= 3)
                    {
                        Lines.Add(string.Format("{0}  OK      {1}: back to normal (reading gone, peak {2})", AppInfo.Stamp(), g.Name, g.PeakTxt));
                        g.Logged = 0; g.Calm = 0; g.Name = null; g.Since = 0;
                    }
                }
                continue;
            }
            double v = src.Values[i];
            int raw = 0; double hold = r.Hold, dev = 0; bool off = false, under = false, other = false; string extra = "";
            bool skip = Skip.Contains(r.Key);
            // (a skipped reading, PresentMon away while the game is in the back, has no verdict: an open episode
            // waits as it is instead of ending "back to normal" and counting again on return; a hold starts again)
            if (skip && SkipHold) { St k; if (state.TryGetValue(r.Id, out k) && k.Logged == 0) k.Since = 0; continue; }   // (with the game closed it ends "back to normal" after 3 s)
            if (r.Level != null && !skip) { raw = Math.Max(0, Math.Min(2, r.Level())); if (raw > 0 && r.Why != null) extra = r.Why(); }
            bool gatesOk = !skip && r.Mode != "none" && !double.IsNaN(r.Y) && !(r.Mode == "yr" && !double.IsNaN(r.R) && (r.Dir == "below" ? r.R >= r.Y : r.R <= r.Y));
            if (gatesOk)
            {
                Func<double, bool> past = x => r.Dir == "below" ? v <= x : v >= x;
                if (r.Mode == "yr" && !double.IsNaN(r.R) && past(r.R)) raw = 2; else if (past(r.Y)) raw = 1;
                else
                {
                    Func<double, bool> po = x => !double.IsNaN(x) && (r.Dir != "below" ? v <= x : v >= x);
                    if (po(r.OR)) { raw = 2; other = true; } else if (po(r.OY)) { raw = 1; other = true; }
                }
            }
            int si;
            if (!skip && raw == 0 && r.CurveWarn && r.Pts != null && r.Pts.Length > 0 && r.Src != null && index.TryGetValue(r.Src, out si) && si < src.Values.Length && !double.IsNaN(src.Values[si]))
            {
                double t = src.Values[si], exp = Interp(r.Pts, t);
                double pct = exp > 0 ? (v - exp) / exp * 100 : v > 100 ? 100 : 0;   // (expected at 0 rpm and spinning: off it, as on the page)
                if (Math.Abs(pct) > r.Tol)
                {
                    raw = 1; hold = r.CurveHold; off = true; under = v < exp; dev = Math.Abs(pct) / 100;
                    // what its curve wanted then, and at what temperature, e.g. "(37% under its curve, 2250 RPM at 85 °C GPU Hot Spot Temperature)"
                    var ic = System.Globalization.CultureInfo.InvariantCulture;
                    extra = " (" + Math.Abs(Math.Round(pct)).ToString(ic) + "% " + (v < exp ? "under" : "over") + " its curve, " + Math.Round(exp).ToString(ic) + (string.IsNullOrEmpty(r.Unit) ? "" : " " + r.Unit) +
                            (r.SrcLabel != null ? " at " + Math.Round(t).ToString(ic) + " " + r.SrcUnit + " " + r.SrcLabel : "") + ")";
                }
            }
            St s;
            if (!state.TryGetValue(r.Id, out s)) { s = new St(); state[r.Id] = s; }
            if (raw > 0) { if (s.Since == 0 || s.Since > now) s.Since = now; } else s.Since = 0;   // (the clock set back: the hold counts from the step)
            // an episode already open goes on at its level while the value is past a line, even when a calm second
            // restarted the hold (only a new episode waits for the hold; a step up to red inside one that has lasted it
            // counts at once): a value hovering on its line is one episode, not OK and YELLOW over and over
            int lvl = raw > 0 ? (now - s.Since >= hold ? raw : s.Logged > 0 ? Math.Min(raw, s.Logged) : 0) : 0;
            if (lvl > 0)
            {
                s.Calm = 0;
                if (s.Logged == 0) s.Off = off;
                // the worst moment: furthest past the line, or furthest off the curve
                if (s.Logged == 0) s.Below = !off && (r.Dir == "below") != other;   // which way this episode is bad
                // (a cell with lines and a curve stays one episode across the two; its peak is of the kind it started as)
                bool worse = off == s.Off && (off ? dev > s.PeakDev : s.Below ? v < s.Peak : v > s.Peak);
                if (s.Logged == 0 || worse) { s.Peak = v; s.PeakDev = dev; s.Unit = r.Unit; s.Dec = r.Dec; }
                if (s.Logged == 0) s.Name = r.Name + (off ? " fan curve" : "");   // one name for the whole episode
                bool fresh = s.Logged != lvl && (s.Logged == 0 || lvl > s.Logged);
                if (fresh)
                {
                    // (a line that warns below says so: the history's peak for it is the lowest value, not the highest)
                    Lines.Add(string.Format("{0}  {1,-7} {2}: {3}{4}{5}", AppInfo.Stamp(), lvl == 2 ? "RED" : "YELLOW", s.Name, Txt(v, r.Dec, r.Unit), s.Below && !off ? " (under its line)" : "", extra));
                    NewAlerts++;
                }
                if (lvl > s.Logged) s.Logged = lvl;
                bool mb = r.Unit == "MB";   // (memory in GB, like everywhere)
                Hot.Add(new Warm { Name = s.Name, Unit = mb ? "GB" : r.Unit, Peak = Math.Round(mb ? s.Peak / 1024 : s.Peak, Math.Max(mb ? 1 : 0, Math.Min(3, s.Dec))), New = fresh, Below = off ? under : s.Below });
            }
            else if (s.Logged > 0 && raw == 0)
            {
                if (++s.Calm >= 3)
                {
                    Lines.Add(string.Format("{0}  OK      {1}: back to normal (peak {2})", AppInfo.Stamp(), s.Name, s.PeakTxt));
                    s.Logged = 0; s.Calm = 0; s.Name = null;
                }
            }
        }
    }
    static string Fmt(double v, int dec) { return Math.Round(v, Math.Max(0, Math.Min(3, dec))).ToString(System.Globalization.CultureInfo.InvariantCulture); }
    // a value with its unit as the page shows it: memory (MB) in GB
    static string Txt(double v, int dec, string unit) { return unit == "MB" ? Fmt(v / 1024, Math.Max(1, dec)) + " GB" : (Fmt(v, dec) + " " + (unit ?? "")).Trim(); }
}
