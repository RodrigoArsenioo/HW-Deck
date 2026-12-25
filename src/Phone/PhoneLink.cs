using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

// the phones linked to this PC. The PC and its phones meet at a small relay (not part of this program): both connect out to it, it
// passes sealed bytes between them and knows only whether the PC is there. Nothing connects while no phone is linked and
// no code is on show. A phone is linked by the code on the PC's screen (once, within 10 minutes), which gives it a key of
// its own; removed here, that key is gone. phones.json holds them, sealed for this Windows user
class PhoneLink
{
    public class Phone { public string Id, Name, Push; public byte[] Key; public long Added, Seen; }   // (Push: where a ring for it goes (PhonePush); null: it wasn't allowed there)
    // one phone's connection; what the page on it asked for (Cells to GamesLive) is the UI thread's
    public class Conn
    {
        public uint C; public Phone P; public bool On, New;
        internal byte[] key, n1, n2, pub; internal PhoneSession s; internal PhoneLink link; internal long at = Unix(); internal int queued;
        public HashSet<string> Cells = new HashSet<string>(), Rows = new HashSet<string>(); public int SentVersion = -1; public bool Ready, GamesLive; public string Sig; public long Gen;
        public void Send(string text, bool canSkip = false)
        {
            if (!On || (canSkip && queued > 600000)) return;   // (a slow line: this second's numbers left out, the next ones follow)
            Interlocked.Add(ref queued, text.Length); link.outQ.Enqueue(Tuple.Create(this, (object)text)); link.outS.Release();   // (sealed as it goes out, not on the window's thread)
        }
    }
    public Action<string> Log = s => { }; public Action<Conn, Dictionary<string, object>> Message = (c, m) => { }; public Action Changed = () => { }; public Action<Conn> Gone = c => { };
    readonly string file, relay; readonly object gate = new object(), disk = new object();
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
    readonly List<Phone> phones = new List<Phone>(); readonly Dictionary<uint, Conn> conns = new Dictionary<uint, Conn>();
    byte[] hostKey, ringKey; ClientWebSocket ws; CancellationTokenSource stop = new CancellationTokenSource(); readonly SemaphoreSlim wake = new SemaphoreSlim(0);
    ConcurrentQueue<Tuple<Conn, object>> outQ = new ConcurrentQueue<Tuple<Conn, object>>(); SemaphoreSlim outS = new SemaphoreSlim(0);
    byte[] pairId, pairKey; long pairUntil; bool online, running, asleep; string why;
    public static long Unix() { return DateTimeOffset.UtcNow.ToUnixTimeSeconds(); }

    public PhoneLink(string file, string relay) { this.file = file; this.relay = (relay ?? "").TrimEnd('/'); }
    public bool Has { get { return relay.Length > 0; } }
    public bool Online { get { return online; } }
    public string Why { get { return why; } }
    public List<Phone> Phones() { lock (gate) return phones.ToList(); }
    public List<Conn> Conns() { lock (gate) return conns.Values.Where(c => c.On).ToList(); }
    string Room { get { return PhoneCrypt.B64(PhoneCrypt.Cut(PhoneCrypt.Sha(hostKey), 0, 16)); } }   // (the meeting place's name, made from a key only this PC has: the relay lets in as the PC only who shows that key)

    public void Start()
    {
        if (!Has || running) return; running = true;
        Load(); Task.Run(() => Loop());
    }
    public void Stop() { stop.Cancel(); Close(); }
    // the PC going to sleep: gone at once for the phones, not after a while; back when it wakes
    public void Sleep(bool on) { if (!running) return; asleep = on; if (on) Close(); else Wake(); }
    void Wake() { if (wake.CurrentCount == 0) wake.Release(); }
    bool Wanted { get { lock (gate) return !asleep && (phones.Count > 0 || (pairKey != null && Unix() < pairUntil)); } }

    // ---- phones.json: { host, phones: [{ id, name, key, added, seen }] }, its keys sealed with Windows' own (DPAPI) ----
    static readonly byte[] Salt = Encoding.UTF8.GetBytes("HW Deck phones");
    static string Shut(byte[] b) { return Convert.ToBase64String(ProtectedData.Protect(b, Salt, DataProtectionScope.CurrentUser)); }
    static byte[] Unshut(object s) { return ProtectedData.Unprotect(Convert.FromBase64String((string)s), Salt, DataProtectionScope.CurrentUser); }
    void Load()
    {
        lock (gate)
        {
            try
            {
                if (File.Exists(file))
                {
                    var d = (Dictionary<string, object>)json.DeserializeObject(File.ReadAllText(file)); hostKey = Unshut(d["host"]); if (d.ContainsKey("ring")) ringKey = Unshut(d["ring"]);
                    foreach (var o in ((object[])d["phones"]).Cast<Dictionary<string, object>>()) phones.Add(new Phone { Id = (string)o["id"], Name = o["name"] as string, Key = Unshut(o["key"]), Added = Convert.ToInt64(o["added"]), Seen = Convert.ToInt64(o["seen"]), Push = o.ContainsKey("push") && o["push"] != null ? Encoding.UTF8.GetString(Unshut(o["push"])) : null });
                }
            }
            catch (Exception ex) { Log("phones.json can't be read, the phones have to be linked again: " + ex.Message); phones.Clear(); hostKey = null; try { File.Copy(file, file + ".bad", true); } catch { } }   // (another Windows user, or a copied data folder: these keys are of no use here)
            if (hostKey == null) hostKey = PhoneCrypt.Rnd(32); if (ringKey == null) ringKey = PhonePush.NewKey();
        }
    }
    void Save()
    {
        lock (disk)   // (one at a time, each with the list as it is then: an older one written last would bring a removed phone back)
        {
            try
            {
                string s; lock (gate) s = json.Serialize(new Dictionary<string, object> { { "host", Shut(hostKey) }, { "ring", Shut(ringKey) }, { "phones", phones.Select(p => new Dictionary<string, object> { { "id", p.Id }, { "name", p.Name }, { "key", Shut(p.Key) }, { "added", p.Added }, { "seen", p.Seen }, { "push", p.Push == null ? null : Shut(Encoding.UTF8.GetBytes(p.Push)) } }).ToList() } });
                Disk.Swap(file, s, null);
            }
            catch (Exception ex) { Log("saving phones.json failed: " + ex.Message); }
        }
    }

    // ---- linking ----
    // a new code: its link, for the QR. The part after # never leaves the phone's browser (the relay doesn't get it)
    public string Pair()
    {
        lock (gate) { pairId = PhoneCrypt.Rnd(8); pairKey = PhoneCrypt.Rnd(16); pairUntil = Unix() + 600; }
        Wake();
        return relay + "/#" + PhoneCrypt.B64(PhoneCrypt.Join(PhoneCrypt.UnB64(Room), pairId, pairKey));
    }
    public long PairUntil { get { lock (gate) return pairKey == null ? 0 : pairUntil; } }
    public void Unpair() { lock (gate) { pairKey = null; pairId = null; } if (!Wanted) Close(); }
    public void Remove(string id)
    {
        List<Conn> off; lock (gate) { phones.RemoveAll(p => p.Id == id); off = conns.Values.Where(c => c.P != null && c.P.Id == id).ToList(); }
        foreach (var c in off) { c.Send("{\"t\":\"#removed\"}"); Drop(c); }   // (its word goes before the kick: one line out, in order)
        Save(); if (!Wanted) CloseSoon(); Changed();
    }
    // the last phone removed: its word goes out first, then the line closes
    void CloseSoon() { var w = ws; Task.Run(async () => { for (int i = 0; i < 40 && !outQ.IsEmpty; i++) await Task.Delay(50); await Task.Delay(200); if (!Wanted && ws == w) Close(); }); }

    public void Rename(string id, string name) { lock (gate) { var p = phones.FirstOrDefault(x => x.Id == id); if (p == null || string.IsNullOrWhiteSpace(name)) return; name = name.Trim(); p.Name = name.Length > 40 ? name.Substring(0, 40) : name; } Save(); Changed(); }

    // ---- ringing one: a push every 4 s until somebody has it in hand (tapped there, or its app opened), it is stopped
    // here, or 40 s went by. RingHow: "on", "found", "none" (nobody took it up), "lost" (allowed on that phone no more), "failed" ----
    public string RingId, RingHow; int ringNo;
    public string RingPub { get { lock (gate) return PhonePush.Pub(ringKey); } }
    public void Ring(string id)   // (null: stop)
    {
        string at; int no; lock (gate) { var p = phones.FirstOrDefault(x => x.Id == id && x.Push != null); at = p == null ? null : p.Push; no = ++ringNo; RingId = at == null ? null : id; RingHow = at == null ? null : "on"; }
        Changed(); if (at == null) return;
        Task.Run(async () =>
        {
            for (int i = 0, bad = 0; i < 10; i++)
            {
                int r = 0; try { r = PhonePush.Send(at, ringKey, relay); } catch (Exception ex) { Log("ringing a phone: " + ex.Message); }
                if (r == 404 || r == 410) { lock (gate) { var p = phones.FirstOrDefault(x => x.Id == id); if (p != null && p.Push == at) p.Push = null; } Save(); Rang(no, "lost"); return; }
                if (r >= 200 && r < 300) bad = 0; else if (++bad == 2) { Log("ringing a phone: its push service said " + r); Rang(no, "failed"); return; }
                await Task.Delay(4000); if (no != ringNo) return;
            }
            Rang(no, "none");
        });
    }
    void Rang(int no, string how) { lock (gate) { if (no != ringNo) return; ringNo++; RingHow = how; } Changed(); }
    void InHand(Phone p) { int no; lock (gate) { if (p == null || RingHow != "on" || RingId != p.Id) return; no = ringNo; } Rang(no, "found"); }

    // ---- the connection to the relay ----
    void Close() { var w = ws; if (w == null) return; try { w.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "", new CancellationTokenSource(1500).Token).Wait(1500); } catch { } try { w.Abort(); } catch { } }
    async Task Loop()
    {
        int wait = 1; var rnd = new Random(); Net.UseTls12();
        while (!stop.IsCancellationRequested)
        {
            if (!Wanted) { why = null; try { await wake.WaitAsync(stop.Token); } catch { return; } wait = 1; continue; }
            long from = Unix();
            try
            {
                using (var w = new ClientWebSocket())
                {
                    w.Options.SetRequestHeader("Authorization", "Bearer " + PhoneCrypt.B64(hostKey)); w.Options.KeepAliveInterval = TimeSpan.Zero;   // (our own pings: the relay answers them without waking up)
                    using (var t = CancellationTokenSource.CreateLinkedTokenSource(stop.Token)) { t.CancelAfter(12000); await w.ConnectAsync(new Uri("ws" + relay.Substring(4) + "/r/" + Room + "?host"), t.Token); }
                    outQ = new ConcurrentQueue<Tuple<Conn, object>>(); outS = new SemaphoreSlim(0);
                    ws = w; online = true; why = null; Changed();
                    using (var end = CancellationTokenSource.CreateLinkedTokenSource(stop.Token))
                    {
                        var send = SendLoop(w, outQ, outS, end.Token);
                        try { await Receive(w, end.Token); } finally { end.Cancel(); try { w.Abort(); } catch { } }
                        try { await send; } catch { }
                    }
                }
            }
            catch (Exception ex) { var i = ex; while (i.InnerException != null) i = i.InnerException; why = i.Message; }
            bool was = online; ws = null; online = false; List<Conn> all; lock (gate) { all = conns.Values.ToList(); conns.Clear(); }
            foreach (var c in all) End(c);
            if (was) Changed();
            if (stop.IsCancellationRequested) return;
            if (Unix() - from > 60) wait = 1;   // (it held a while: tried again at once, not after the last long wait)
            if (Wanted) { try { await wake.WaitAsync(wait * 1000 + rnd.Next(700), stop.Token); } catch { return; } wait = Math.Min(60, wait * 2); }
        }
    }
    void Out(Conn c, byte[] frame) { outQ.Enqueue(Tuple.Create(c, (object)frame)); outS.Release(); }
    async Task SendLoop(ClientWebSocket w, ConcurrentQueue<Tuple<Conn, object>> q, SemaphoreSlim s, CancellationToken end)
    {
        var ping = new ArraySegment<byte>(Encoding.ASCII.GetBytes("p"));
        try
        {
            while (true)
            {
                if (!await s.WaitAsync(25000, end)) { await w.SendAsync(ping, WebSocketMessageType.Text, true, end); continue; }
                Tuple<Conn, object> f; if (!q.TryDequeue(out f)) continue;
                if (f.Item1 == null) { await w.SendAsync(new ArraySegment<byte>((byte[])f.Item2), WebSocketMessageType.Text, true, end); continue; }
                var frames = new List<byte[]>(); string text = f.Item2 as string;
                if (text == null) frames.Add((byte[])f.Item2); else if (f.Item1.s != null) f.Item1.s.Seal(text, frames.Add);
                foreach (var fr in frames) await w.SendAsync(new ArraySegment<byte>(PhoneCrypt.Join(BitConverter.GetBytes(f.Item1.C), fr)), WebSocketMessageType.Binary, true, end);
                if (text != null) Interlocked.Add(ref f.Item1.queued, -text.Length);
                if (Unix() - lastPing > 25) { lastPing = Unix(); await w.SendAsync(ping, WebSocketMessageType.Text, true, end); }   // (busy sending: the pings still go)
            }
        }
        catch { try { w.Abort(); } catch { } }
    }
    long lastPing;
    async Task Receive(ClientWebSocket w, CancellationToken end)
    {
        var buf = new byte[65536]; var m = new MemoryStream();
        while (true)
        {
            // (its answers to the pings come every 25 s: a minute of nothing, the line is dead)
            WebSocketReceiveResult r; using (var t = CancellationTokenSource.CreateLinkedTokenSource(end)) { t.CancelAfter(70000); r = await w.ReceiveAsync(new ArraySegment<byte>(buf), t.Token); }
            if (r.MessageType == WebSocketMessageType.Close) { why = w.CloseStatusDescription; return; }
            m.Write(buf, 0, r.Count); if (m.Length > 1 << 20) throw new InvalidDataException("too long a frame from the relay");
            if (!r.EndOfMessage) continue;
            var d = m.ToArray(); m.SetLength(0);
            if (r.MessageType == WebSocketMessageType.Text) Control(Encoding.UTF8.GetString(d)); else if (d.Length > 4) Frame(BitConverter.ToUInt32(d, 0), PhoneCrypt.Cut(d, 4, d.Length - 4));
            Tidy();
        }
    }
    void Control(string s)
    {
        if (s == "q") return;
        var m = json.DeserializeObject(s) as Dictionary<string, object>; if (m == null || !m.ContainsKey("t")) return;
        uint c = m.ContainsKey("c") ? Convert.ToUInt32(m["c"]) : 0; string t = m["t"] as string;
        if (t == "join") { lock (gate) if (conns.Count < 16) conns[c] = new Conn { C = c, link = this }; }
        else if (t == "left") { Conn x; lock (gate) { if (!conns.TryGetValue(c, out x)) return; conns.Remove(c); } End(x); Changed(); }
    }
    void Tell(object o) { outQ.Enqueue(Tuple.Create((Conn)null, (object)Encoding.UTF8.GetBytes(json.Serialize(o)))); outS.Release(); }
    void Drop(Conn c) { lock (gate) conns.Remove(c.C); End(c); Tell(new Dictionary<string, object> { { "t", "kick" }, { "c", c.C } }); }
    void End(Conn c) { if (!c.On) return; c.On = false; if (c.P != null) { c.P.Seen = Unix(); Save(); } Gone(c); }
    // (a phone that connected and never proved itself: gone after 15 s)
    void Tidy() { List<Conn> old; lock (gate) old = conns.Values.Where(c => !c.On && Unix() - c.at > 15).ToList(); foreach (var c in old) Drop(c); }

    // ---- a phone's frames: 1 hello (who it says it is and its random number), 2 the PC's number and its proof, 3 the
    // phone's proof; from then on sealed messages (0x10, PhoneSession). 4: the PC doesn't know that phone (any more).
    // With a code, 3 also brings the phone's half of a key the two make together (PhoneCrypt.Agree): the phone's own key
    // is never sent, so whoever kept all the traffic and gets hold of the link later still can't make it ----
    static readonly byte[] AsHost = Encoding.ASCII.GetBytes("host"), AsPhone = Encoding.ASCII.GetBytes("phone");
    void Frame(uint id, byte[] b)
    {
        Conn c; lock (gate) if (!conns.TryGetValue(id, out c)) return;
        try
        {
            if (c.On) { string t = c.s.Open(b); if (t != null) Take(c, json.Deserialize<Dictionary<string, object>>(t)); return; }
            if (b[0] == 1 && b.Length == 1 + 8 + 16 && c.key == null)
            {
                byte[] who = PhoneCrypt.Cut(b, 1, 8); string wid = PhoneCrypt.B64(who);
                lock (gate)
                {
                    if (pairKey != null && Unix() < pairUntil && PhoneCrypt.Same(who, pairId)) { c.key = pairKey; c.New = true; }
                    else { c.P = phones.FirstOrDefault(p => p.Id == wid); if (c.P != null) c.key = c.P.Key; }
                }
                if (c.key == null) { Out(c, new byte[] { 4 }); return; }
                c.n1 = PhoneCrypt.Cut(b, 9, 16); c.n2 = PhoneCrypt.Rnd(16);
                Out(c, PhoneCrypt.Join(new byte[] { 2 }, c.n2, PhoneCrypt.Hmac(c.key, AsHost, c.n1, c.n2)));
            }
            else if (b[0] == 3 && c.key != null && c.s == null && b.Length == (c.New ? 97 : 33) && PhoneCrypt.Same(PhoneCrypt.Cut(b, 1, 32), PhoneCrypt.Hmac(c.key, AsPhone, c.n1, c.n2, PhoneCrypt.Cut(b, 33, b.Length - 33))))
            {
                c.s = new PhoneSession(c.key, c.n1, c.n2);
                if (c.New)
                {
                    byte[] own = PhoneCrypt.Agree(c.key, PhoneCrypt.Cut(b, 33, 64), out c.pub);
                    lock (gate)
                    {
                        if (pairKey == null || !ReferenceEquals(pairKey, c.key)) throw new InvalidDataException("that code was used already");   // (once: two phones that scanned it at the same time, the first one has it)
                        pairKey = null; pairId = null;
                        c.P = new Phone { Id = PhoneCrypt.B64(PhoneCrypt.Rnd(8)), Key = own, Name = "Phone", Added = Unix(), Seen = Unix() }; phones.Add(c.P);
                    }
                    Save(); Log("a phone was linked");
                }
                c.On = true;
                if (c.New) c.Send(json.Serialize(new Dictionary<string, object> { { "t", "#linked" }, { "id", c.P.Id }, { "pub", PhoneCrypt.B64(c.pub) } }));
                c.P.Seen = Unix(); InHand(c.P); Changed();
            }
            else throw new InvalidDataException("not what a phone says");
        }
        catch (Exception ex) { Log("a phone's connection dropped: " + ex.Message); Drop(c); }
    }
    void Take(Conn c, Dictionary<string, object> m)
    {
        if (m == null || !m.ContainsKey("t")) return;
        if ("#me".Equals(m["t"])) { string n = m.ContainsKey("name") ? m["name"] as string : null; if (!string.IsNullOrWhiteSpace(n)) { n = n.Trim(); if (n.Length > 40) n = n.Substring(0, 40); if (c.P.Name != n) { c.P.Name = n; Save(); Changed(); } } return; }
        if ("#ring".Equals(m["t"]))   // (it may be rung, from its Settings; at null: no more)
        {
            string at = m.ContainsKey("at") ? m["at"] as string : null; if (!PhonePush.Ok(at, relay)) at = null;
            bool ch; lock (gate) { ch = c.P.Push != at; c.P.Push = at; } if (ch) { Save(); Changed(); }
            c.Send("{\"t\":\"#ring\",\"on\":" + (at != null ? "true" : "false") + "}"); return;
        }
        if ("#found".Equals(m["t"])) { InHand(c.P); return; }
        Message(c, m);
    }
}
