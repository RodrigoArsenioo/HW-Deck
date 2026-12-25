using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows.Forms;

// the main window, continued: the phones linked to it (src\Phone). A phone runs this same page: it gets the page's files
// and every second from here, and its messages come in as the window's own do. The layout, the look and the slots are
// one, on the PC and on its phones (a change on one shows on the others); which view is open, the folds and the
// animations are each one's own (the phone keeps its own)
partial class DeckForm
{
    PhoneLink phones;
    PhoneLink.Conn cur;   // the phone whose message is being answered; null: the page here, or nobody asked
    readonly string runId = PhoneCrypt.B64(PhoneCrypt.Rnd(6));   // (this run: a phone that comes back knows if its list of readings is still the one)
    long phoneGen; string pageSig; bool pageStale; Timer shareTimer; Dictionary<string, object> lastGameMsg;
    // what an answer to a phone's question is: it goes to that phone alone. The rest goes to everyone
    static readonly HashSet<string> Answers = new HashSet<string> { "hist", "lastval", "alerts", "alertsBin", "games", "gamesBin", "gameNow", "toast", "spark", "state", "catalog", "slots", "x.first" };
    // the page's here alone: its window, its saves, what its popups asked for
    static readonly HashSet<string> PageOnly = new HashSet<string> { "winMax", "dragEnd", "shown", "saveView", "flush", "state", "slots", "catalog", "tick", "spark", "hist", "lastval", "alerts", "alertsBin", "games", "gamesBin", "gameNow", "imported", "phones", "updDone" };
    // what a phone may ask, and nothing else: not this PC's window and files, an update, a code for another phone, or the
    // switches Windows asks about on this screen (nobody may be there to answer)
    static readonly HashSet<string> FromPhones = new HashSet<string> { "sub", "gamesLive", "save", "hist", "lastval", "alerts", "alerts:clear", "alerts:bin", "games", "games:clear", "games:bin", "log:move", "log:purge", "rec", "gedit", "gameMerge", "keep", "restartHwinfo", "getSettings", "net", "netTest" };
    static readonly string[] Shared = { "L", "active", "look", "lookSaved", "title", "clock", "hide", "recent", "savedCols" };
    partial void ExtPhone(string t, ref bool no);   // a phone's message, for a build's own parts ("#back": it is there again, and wants what they show): no = refused (a build's own names, "x." and others, are refused until it says otherwise)
    static string Str(Dictionary<string, object> m, string k) { object o; return m.TryGetValue(k, out o) ? o as string : null; }
    List<PhoneLink.Conn> PhonesOn() { return phones == null ? new List<PhoneLink.Conn>() : phones.Conns().Where(c => c.Ready).ToList(); }
    bool AnyPhone { get { return phones != null && phones.Conns().Any(c => c.Ready); } }
    void As(PhoneLink.Conn c, Action a) { var was = cur; cur = c; try { a(); } finally { cur = was; } }

    void StartPhones()
    {
        string at = Environment.GetEnvironmentVariable("HWDECK_RELAY"); if (string.IsNullOrEmpty(at)) at = fake || Brand.NoActions ? null : Str(settings, "relay") ?? Brand.Relay;   // (a test copy never goes out by itself)
        if (string.IsNullOrEmpty(at) || !at.StartsWith("http")) return;
        phones = new PhoneLink(P("phones.json"), at) { Log = s => Log(s) };
        phones.Message = (c, m) => Try(() => BeginInvoke((Action)(() => { if (c.On) OnPhone(c, m); })));
        phones.Changed = () => Try(() => BeginInvoke((Action)(() => SendPhones())));
        phones.Gone = c => Try(() => BeginInvoke((Action)(() => c.Ready = false)));
        shareTimer = new Timer { Interval = 400 }; shareTimer.Tick += delegate { shareTimer.Stop(); Share(); };
        phones.Start();
    }
    // Settings' phones, for the page here
    void SendPhones(string url = null)
    {
        if (!pageReady || phones == null) return;
        var on = phones.Conns(); var r = Msg("phones"); r["has"] = true; r["online"] = phones.Online; r["why"] = phones.Why; r["until"] = phones.PairUntil; if (url != null) r["url"] = url;
        r["list"] = phones.Phones().Select(p => (object)new Dictionary<string, object> { { "id", p.Id }, { "name", p.Name }, { "added", p.Added }, { "seen", p.Seen }, { "on", on.Any(c => c.P == p) }, { "ring", p.Push != null } }).ToList(); r["ring"] = phones.RingId == null ? null : new[] { phones.RingId, phones.RingHow };
        As(null, () => Post(r));
    }
    void PhoneAsk(Dictionary<string, object> m)   // (from the page here)
    {
        if (phones == null) { var r = Msg("phones"); r["has"] = false; Post(r); return; }
        switch (Str(m, "do"))
        {
            case "pair": SendPhones(phones.Pair()); break;
            case "unpair": phones.Unpair(); SendPhones(); break;
            case "ring": phones.Ring(Str(m, "id")); break;   // (no id: it stops)
            case "remove": phones.Remove(Str(m, "id")); break;
            case "name": phones.Rename(Str(m, "id"), Str(m, "name")); break;
            default: SendPhones(); break;
        }
    }

    // ---- a phone's messages: "#..." the link's own, the rest as from the page here ----
    void OnPhone(PhoneLink.Conn c, Dictionary<string, object> m)
    {
        string t = Str(m, "t"); if (t == null) return;
        try
        {
            if (t == "#files") { SendFiles(c); return; }
            if (t == "#file") { SendFile(c, Str(m, "n")); return; }
            if (t == "#unlink") { phones.Remove(c.P.Id); return; }
            if (t == "#back") { PhoneBack(c, m); return; }
            if (t == "ready") { c.Ready = true; c.SentVersion = -1; c.Cells.Clear(); c.Rows.Clear(); c.GamesLive = false; if (pageSig == null) pageSig = Sig(); PhoneState(c); if (lastGameMsg != null) As(c, () => PostTo(c, lastGameMsg)); else lgLen = -2; FeedPhones(Source.Unix(), c); return; }
            if (!c.Ready) return;
            bool no = !FromPhones.Contains(t); ExtPhone(t, ref no);
            // (a press has a number, pn, and the phone hears at once that it is here. pt: this PC's own time on the phone as it was pressed. One that hung on a
            // dead line for a while isn't done now, and the phone says so)
            if (m.ContainsKey("pn"))
            {
                bool late = m.ContainsKey("pt") && Source.Unix() - Games.Long(m["pt"]) > 8;
                var got = Msg("#got"); got["n"] = Games.Long(m["pn"]); if (late) got["late"] = true; PostTo(c, got);
                if (late) { Log("a phone's " + t + " came too late"); return; }
            }
            if (no) return;
            As(c, () =>
            {
                if (t == "sub") { var was = c.Cells; Subs(m, out c.Cells, out c.Rows); var fresh = c.Cells.Where(k => !was.Contains(k)).ToList(); if (fresh.Count > 0) SendSparks(fresh); FeedPhones(Source.Unix(), c); }
                else if (t == "gamesLive") { c.GamesLive = true.Equals(m["on"]); if (c.GamesLive) PostLive(); }
                else if (t == "save") PhoneSave(c, m);
                else if (t == "restartHwinfo" && !fake && !Brand.NoActions && KeepTaskVersion() < Elevated.TaskVersion) { string why = "Windows would ask on the PC's screen. " + (KeepCant() == null && (HwPath() == null || Elevated.Standard(HwPath())) ? "Keep HWiNFO sharing, in Settings on the PC, lets the phone restart it" : "Restart HWiNFO on the PC itself"); Toast(why); var rd = Msg("restarted"); rd["code"] = -4; rd["text"] = why; PostTo(c, rd); }
                else OnAsk(t, m);
            });
        }
        catch (Exception ex) { Log("a phone's " + t + " failed: " + ex.Message); }
    }
    void PostTo(PhoneLink.Conn c, Dictionary<string, object> m, bool canSkip = false) { c.Send(new System.Web.Script.Serialization.JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Serialize(m), canSkip); }   // (from other threads too: a serializer of its own)
    // back after a break (the phone locked, another app in front) with its page still there: only what changed meanwhile
    void PhoneBack(PhoneLink.Conn c, Dictionary<string, object> m)
    {
        c.Ready = true; if (pageSig == null) pageSig = Sig();
        Subs(m, out c.Cells, out c.Rows); c.GamesLive = true.Equals(m.ContainsKey("games") ? m["games"] : null);
        c.SentVersion = Str(m, "cat") == runId + ":" + src.Version ? src.Version : -1;
        if (Str(m, "sig") == Sig()) { c.Gen = Games.Long(m.ContainsKey("gen") ? m["gen"] : 0); c.Sig = Str(m, "sig"); phoneGen = Math.Max(phoneGen, c.Gen); PostTo(c, new Dictionary<string, object> { { "t", "#sig" }, { "sig", c.Sig }, { "back", true } }); As(c, () => SendSettings()); } else PhoneState(c);
        As(c, () => { long gap = Source.Unix() - Games.Long(m.ContainsKey("at") ? m["at"] : 0); SendSparks(c.Cells, (int)Math.Max(3, Math.Min(History.SecLen, gap < 0 ? History.SecLen : gap + 3))); if (c.GamesLive) { PostLive(); SendLog("games.log", "games"); } });
        if (lastGameMsg != null) PostTo(c, lastGameMsg); else lgLen = -2;   // (a game that ended meanwhile, and readings no longer always 0)
        { var z = Msg("zero"); z["keys"] = ZeroKeys(); PostTo(c, z); }
        if (!restarting) { var rd = Msg("restarted"); rd["code"] = 0; PostTo(c, rd); }   // (one asked for on the phone may have ended while it was locked: its button turns no longer)
        bool no = false; ExtPhone("#back", ref no); FeedPhones(Source.Unix(), c);
    }
    static void Subs(Dictionary<string, object> m, out HashSet<string> cells, out HashSet<string> rows)
    {
        Func<string, HashSet<string>> set = k => new HashSet<string>((m.ContainsKey(k) && m[k] is ArrayList ? (ArrayList)m[k] : new ArrayList()).Cast<object>().Select(x => x as string).Where(x => x != null).Take(4000));
        cells = set("cells"); rows = set("rows");
    }

    // ---- the page's files, for a phone: a list with what each holds (its hash), and each one it doesn't have yet ----
    static string[] WebFiles(string dir) { try { return Directory.GetFiles(dir).Where(f => { if (Path.GetFileName(f) == "intro.js") return false; string x = Path.GetExtension(f).ToLowerInvariant(); return x == ".html" || x == ".js" || x == ".css" || x == ".png" || x == ".svg" || x == ".woff2"; }).OrderBy(f => f, StringComparer.Ordinal).ToArray(); } catch { return new string[0]; } }
    string webStamp; List<object> webList;
    void SendFiles(PhoneLink.Conn c)
    {
        string dir = Path.Combine(appDir, "web");
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                string st = PageStamp(); List<object> l; lock (runId) l = webStamp == st ? webList : null;
                if (l == null) { l = WebFiles(dir).Select(f => (object)new object[] { Path.GetFileName(f), PhoneCrypt.B64(PhoneCrypt.Sha(File.ReadAllBytes(f))).Substring(0, 16), new FileInfo(f).Length }).ToList(); lock (runId) { webStamp = st; webList = l; } }
                var r = Msg("#files"); r["list"] = l; r["pc"] = Environment.MachineName; r["brand"] = Brand.Name; r["ring"] = phones.RingPub; PostTo(c, r);
            }
            catch (Exception ex) { Log("the page's files for a phone: " + ex.Message); }
        });
    }
    void SendFile(PhoneLink.Conn c, string name)
    {
        string f = WebFiles(Path.Combine(appDir, "web")).FirstOrDefault(x => Path.GetFileName(x) == name); if (f == null) return;   // (only a file of that folder, by its name)
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                var b = File.ReadAllBytes(f); var r = Msg("#file"); r["n"] = name; r["h"] = PhoneCrypt.B64(PhoneCrypt.Sha(b)).Substring(0, 16); string x = Path.GetExtension(f).ToLowerInvariant();
                if (x == ".png" || x == ".woff2") r["b"] = Convert.ToBase64String(b); else r["s"] = new UTF8Encoding(false).GetString(b).TrimStart('\uFEFF');
                PostTo(c, r);
            }
            catch (Exception ex) { Log("a page file for a phone: " + ex.Message); }
        });
    }

    // ---- the view, shared ----
    // (read for a phone: a file that can't be read now is left alone. held: another program has it open)
    object Quiet(string name, int tries, ref bool held) { bool missing = false; try { string s = Disk.ReadHeld(P(name + ".json"), tries, out missing); if (s == null && !missing) held = true; return s == null ? null : json.DeserializeObject(s); } catch { return null; } }
    Dictionary<string, object> SharedNow(out List<object> slots, out bool held, int tries = 1)
    {
        held = false; var st = Quiet("state", tries, ref held) as Dictionary<string, object>; slots = new List<object>(); for (int i = 1; i <= 5; i++) slots.Add(Quiet("slots\\slot" + i, tries, ref held));
        return st;
    }
    string SigOf(Dictionary<string, object> st, List<object> slots) { return PhoneCrypt.B64(PhoneCrypt.Sha(Encoding.UTF8.GetBytes(json.Serialize(new object[] { Shared.Select(k => st != null && st.ContainsKey(k) ? st[k] : null).ToArray(), slots })))).Substring(0, 16); }
    string Sig(int tries = 1) { List<object> sl; bool held; var st = SharedNow(out sl, out held, tries); return held ? null : SigOf(st, sl); }   // (null: a file of it is open in another program)
    void ShareSoon(int ms = 400) { shareTimer.Stop(); shareTimer.Interval = ms; shareTimer.Start(); }
    void PhoneState(PhoneLink.Conn c)
    {
        List<object> slots; bool held; var st = SharedNow(out slots, out held);
        if (held || heldFiles.Contains("state")) { c.Sig = null; ShareSoon(1000); return; }   // (another program has it open: once it is free, never an empty view the phone could save over it)
        var r = Msg("state"); r["gen"] = c.Gen = ++phoneGen; r["sig"] = c.Sig = SigOf(st, slots); r["held"] = new object[0]; r["state"] = st; r["slots"] = slots; r["fake"] = fake; r["dataDir"] = ""; r["version"] = AppInfo.Run; r["pc"] = Environment.MachineName;
        r["nonClient"] = false; r["noStarter"] = true; r["stateHeld"] = false; r["stateBad"] = false; r["ext"] = File.Exists(Path.Combine(appDir, "web", "extras.js")); r["brand"] = Brand.Name; r["updatable"] = false; r["phone"] = true;
        As(c, () => { Post(r); SendSettings(); });
    }
    void NotSaved(PhoneLink.Conn c, string why) { Toast(why); c.Sig = null; ShareSoon(1000); }   // (it gets the view as it is, so it doesn't go on showing what isn't kept)
    // a save from a phone: the shared parts go into the PC's own file, the rest of it stays as the page here left it
    void PhoneSave(PhoneLink.Conn c, Dictionary<string, object> m)
    {
        string f = Str(m, "file"); if (f == null || !PageFile.IsMatch(f)) return;
        string was = Sig(2); if (was == null) { NotSaved(c, "The layout is open in another program: try again in a moment"); return; }
        if (Games.Long(m.ContainsKey("gen") ? m["gen"] : 0) != c.Gen || c.Sig != was) { Toast("The layout was changed somewhere else at the same moment. This is how it is now"); PhoneState(c); return; }   // (made on a view changed meanwhile somewhere else: it gets that one)
        try
        {
            if (f == "state")
            {
                var d = m["data"] as Dictionary<string, object>; if (d == null || !(d.ContainsKey("L") && d["L"] is Dictionary<string, object>)) return;
                bool held = false; var st = Quiet("state", 2, ref held) as Dictionary<string, object>; if (st == null) { if (File.Exists(P("state.json"))) { NotSaved(c, "The layout's file can't be read now: try again in a moment"); return; } st = new Dictionary<string, object> { { "v", 1 } }; }
                foreach (var k in Shared) if (d.ContainsKey(k) && d[k] != null) st[k] = d[k]; else st.Remove(k);
                if (!SaveFile("state", st)) { NotSaved(c, "The layout is open in another program: try again in a moment"); return; }
                layout = d["L"]; RefreshRules();
            }
            else if (!SaveFile(f, m["data"])) { NotSaved(c, "That slot is open in another program, like a sync or a backup tool. Save again in a moment"); return; }
        }
        catch (Exception ex) { Log("saving " + f + " from a phone failed: " + ex.Message); NotSaved(c, "Couldn't save it: " + ex.Message); return; }
        c.Sig = Sig(2); if (c.Sig != was) { stateGen++; pageStale = true; }   // (a save the window here has on its way was made on the view before this one; it gets the new one, whatever it is by then)
        PostTo(c, new Dictionary<string, object> { { "t", "#sig" }, { "sig", c.Sig }, { "file", f }, { "n", m.ContainsKey("n") ? m["n"] : 0 } }); SaidShared();
    }
    void SaidShared() { if (phones == null || (!AnyPhone && !pageStale)) { pageSig = null; return; } ShareSoon(); }
    // a moment after a save: everyone who shows something else gets the view as it is now
    void Share()
    {
        string s = Sig(); if (s == null) { ShareSoon(1000); return; }
        foreach (var c in PhonesOn()) if (c.Sig != s) PhoneState(c);
        if (pageReady && (pageStale || (pageSig != null && pageSig != s))) { pageSig = s; pageStale = false; SendState(); }
    }

    // ---- the seconds ----
    Dictionary<string, object> Catalog()
    {
        var r = Msg("catalog");
        r["ver"] = src.Version; r["run"] = runId + ":" + src.Version;
        // (HWiNFO's own English name after them, where the one shown is another: another language, or renamed. The first layout goes by it)
        r["sensors"] = src.Sensors.Select(x => (object)(string.IsNullOrEmpty(x.Orig) || x.Orig == x.Name ? new object[] { x.Key, x.Name } : new object[] { x.Key, x.Name, x.Orig })).ToList();
        r["readings"] = src.Readings.Select(x => (object)(string.IsNullOrEmpty(x.Orig) || x.Orig == x.Label ? new object[] { x.Sensor, x.Type, x.Key, x.Label, x.Unit, x.Kind } : new object[] { x.Sensor, x.Type, x.Key, x.Label, x.Unit, x.Kind, x.Orig })).ToList();
        r["bneck"] = src.Bneck.Inputs;
        r["c12"] = src.Conn.Has ? src.Conn.Keys : null;
        r["zero"] = ZeroKeys();
        return r;
    }
    // the values asked for (cells: with their min, max and average), into a tick
    void Values(Dictionary<string, object> tk, HashSet<string> cells, HashSet<string> rows)
    {
        var want = new HashSet<string>(cells); want.UnionWith(rows);
        var ix = new List<object>(); var vs = new List<object>(); var mn = new List<object>(); var mx = new List<object>(); var av = new List<object>();
        foreach (var k in want)
        {
            int i;
            if (!index.TryGetValue(k, out i) || i >= src.Values.Length) continue;
            ix.Add(i); vs.Add(Num(src.Values[i]));
            bool cell = cells.Contains(k);
            mn.Add(cell ? Num(src.Min[i]) : null); mx.Add(cell ? Num(src.Max[i]) : null); av.Add(cell ? Num(src.Avg[i]) : null);
        }
        tk["i"] = ix; tk["v"] = vs; tk["mn"] = mn; tk["mx"] = mx; tk["av"] = av;
    }
    Dictionary<string, object> lastTk;
    void FeedPhones(long now, PhoneLink.Conn only = null)   // (only: one that just came, at once, with the last second's)
    {
        if (phones == null || (only != null && lastTk == null)) return;
        foreach (var c in only != null ? new List<PhoneLink.Conn> { only } : PhonesOn())
        {
            if (c.SentVersion != src.Version) { c.SentVersion = src.Version; var cat = Catalog(); PostTo(c, cat); }
            var tk = new Dictionary<string, object>(lastTk); tk["ts"] = now; Values(tk, c.Cells, c.Rows); PostTo(c, tk, only == null);
            if (only == null && c.GamesLive && now % 5 == 0) As(c, PostLive);
        }
    }
    // the sessions' log changed: a phone with its list open gets it
    void PhonesGames() { foreach (var c in PhonesOn()) if (c.GamesLive) As(c, () => { PostLive(); SendLog("games.log", "games"); }); }
}
