using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

// what each reading did, for every reading (so a cell added now already has its past): the last 15 min at 1 s,
// 24 h of 1-minute averages and peaks, 7 days of 10-minute averages and peaks, a year of hourly averages and peaks
// (the popup's 30d, 90d and All). The minutes and blocks are saved to hist.bin, the hours to hist-h.bin.
// All readings are sampled together, so which second / minute / block a ring slot holds is one array for all.
class History
{
    public const int SecLen = 900, MinLen = 1440, TenLen = 1008, HourLen = 8784;   // (hours: 366 days)
    class Track
    {
        public float[] Sec = NaNs(SecLen), MAvg = NaNs(MinLen), MMax = NaNs(MinLen), TAvg = NaNs(TenLen), TMax = NaNs(TenLen);
        public Year HAvg, HMax;   // (made when its first hour is)
        public double MSum, MPeak = double.MinValue, TSum, TPeak = double.MinValue, HSum, HPeak = double.MinValue; public int MCnt, TCnt, HCnt;
        public bool Share;   // 1 or 0 a second (the bottleneck's calls): a minute holds its part of the whole minute, not of the seconds sampled
        public double MVal(int len) { return Share ? MSum / len : MSum / MCnt; }
        public double TVal(int len) { return Share ? TSum / len : TSum / TCnt; }
        public double HVal(int len) { return Share ? HSum / Math.Max(len, HCnt) : HSum / HCnt; }   // (a clock set back inside the hour counts its seconds twice: a share never over the whole)
        public void Hours() { if (HAvg == null) { HAvg = new Year(); HMax = new Year(); } }
    }
    // a year of hours, NaN where there is none, in 24 pieces made when their first hour is (every reading held 70 KB from
    // its first hour on, nearly all of it empty)
    class Year
    {
        const int Piece = HourLen / 24;
        readonly float[][] p = new float[24][];
        public float this[int k]
        {
            get { var a = p[k / Piece]; return a == null ? float.NaN : a[k % Piece]; }
            set { var a = p[k / Piece]; if (a == null) { if (float.IsNaN(value)) return; p[k / Piece] = a = NaNs(Piece); } a[k % Piece] = value; }
        }
        public Year Copy() { var y = new Year(); for (int i = 0; i < p.Length; i++) if (p[i] != null) y.p[i] = (float[])p[i].Clone(); return y; }
    }
    readonly Dictionary<string, Track> tracks = new Dictionary<string, Track>();
    readonly long[] secAt = new long[SecLen];
    readonly int[] minAt = new int[MinLen], tenAt = new int[TenLen], hourAt = new int[HourLen];
    Track[] byIndex = new Track[0];
    bool[] own = new bool[0];   // (by index: HW Deck's own fps, frame time and game time, which need no HWiNFO)
    static readonly HashSet<string> OwnKeys = new HashSet<string> { Frames.FpsKey, Frames.LowKey, Frames.FtKey, DeckSource.GameTimeKey, Net.DownKey, Net.UpKey };
    int version = -1, curMin = -1, curTen = -1, curHour = -1;
    readonly string path;
    public History(string dir)
    {
        path = Path.Combine(dir, "hist.bin"); jpath = Path.Combine(dir, "hist.jrn"); hpath = Path.Combine(dir, "hist-h.bin"); hjpath = Path.Combine(dir, "hist-h.jrn");
        for (int i = 0; i < MinLen; i++) minAt[i] = -1;
        for (int i = 0; i < TenLen; i++) tenAt[i] = -1;
        for (int i = 0; i < HourLen; i++) hourAt[i] = -1;
        Load();
        LoadHours();
        long now = Source.Unix(); jMin = (int)(now / 60) - 1; jTen = (int)(now / 600) - 1; jHour = (int)(now / 3600) - 1;   // (what is closed from here on is new)
    }

    // ---- the hours: hist-h.bin, written whole with hist.bin (once a day and at exit), and hist-h.jrn, the hours
    // closed since, a chunk at a time as hist.jrn's. Each: magic, then per reading its key and (hour, average, peak)s.
    // hist-h.bin ends with the sums of the hour in progress at an exit, so a restart within that hour goes on adding ----
    const int HMagic = 0x31525548, HJMagic = 0x314A5548;   // "HUR1", "HUJ1"
    readonly string hpath, hjpath;
    int jHour;
    bool hHeld;   // hist-h.bin couldn't be opened (held by a backup or a scan): nothing saved over it until it is read
    int hTries; long hRetryAt; bool hJrnRead, hSeeded, hSeedLater, hMerge;
    readonly HashSet<int> hSeedAt = new HashSet<int>();   // (the hours the seed filled: a file read later replaces them)
    volatile bool hjFailed;   // a journal write failed: the next save writes hist-h.bin whole
    static void WriteHours(BinaryWriter w, string key, int[] at, Year avg, Year max, Func<int, bool> take)
    {
        int n = 0; for (int k = 0; k < HourLen; k++) if (take(at[k]) && !float.IsNaN(avg[k])) n++;
        w.Write(key); w.Write(n);
        for (int k = 0; k < HourLen; k++) if (take(at[k]) && !float.IsNaN(avg[k])) { w.Write(at[k]); w.Write(avg[k]); w.Write(max[k]); }
    }
    // one reading's hours from a file into the ring (the last year's only); a slot holding another hour is cleared for
    // every reading first (over: the journal's, newer, replace what hist-h.bin had)
    void ReadHours(BinaryReader r, int nowHour, bool over)
    {
        string key = r.ReadString(); int c = r.ReadInt32();
        Track t; if (!tracks.TryGetValue(key, out t)) t = null;
        for (int j = 0; j < c; j++)
        {
            int at = r.ReadInt32(); float a = r.ReadSingle(), m = r.ReadSingle();
            if (at <= nowHour - HourLen || at > nowHour || float.IsNaN(a)) continue;
            if (t == null) tracks[key] = t = new Track();
            PutHour(t, at, a, m, over || hSeedAt.Contains(at));
        }
    }
    void PutHour(Track t, int at, float a, float m, bool over)
    {
        int k = at % HourLen;
        if (hourAt[k] != at) { foreach (var o in tracks.Values) if (o.HAvg != null) { o.HAvg[k] = float.NaN; o.HMax[k] = float.NaN; } hourAt[k] = at; }
        t.Hours();
        if (over || float.IsNaN(t.HAvg[k])) { t.HAvg[k] = a; t.HMax[k] = m; }
    }
    // (retry: a minute later, while it was held; what this run measured since stays, the file fills what it lacks)
    void LoadHours(bool retry = false)
    {
        long now = Source.Unix(); int nowHour = (int)(now / 3600);
        bool binRead = false;
        if (File.Exists(hpath))
        {
            FileStream fs = null;
            try { fs = new FileStream(hpath, FileMode.Open, FileAccess.Read, FileShare.Read); }
            catch
            {
                if (++hTries < 10) { hHeld = true; hRetryAt = now + 60; }
                else { hHeld = false; try { File.Move(hpath, hpath + ".held-" + Disk.FileStamp()); } catch { hHeld = true; hRetryAt = now + 60; } }   // (still held after 10 tries: set aside, as hist.bin)
            }
            if (fs != null)
                try
                {
                    hHeld = false;
                    using (var r = new BinaryReader(fs))
                    {
                        if (r.ReadInt32() != HMagic) throw new InvalidDataException("not an hours file");
                        int n = r.ReadInt32();
                        for (int i = 0; i < n; i++) ReadHours(r, nowHour, false);
                        if (r.BaseStream.Position + 12 <= r.BaseStream.Length && r.ReadInt32() == 0x4E45504F)   // "OPEN": the hour in progress at the exit
                        {
                            int oHour = r.ReadInt32(), c = r.ReadInt32();
                            for (int i = 0; i < c; i++)
                            {
                                string key = r.ReadString(); double cnt = r.ReadDouble(), sum = r.ReadDouble(), peak = r.ReadDouble();
                                Track t;
                                if (!retry && oHour == nowHour && tracks.TryGetValue(key, out t)) { t.HCnt += (int)cnt; t.HSum += sum; t.HPeak = Math.Max(t.HPeak, peak); }
                            }
                            if (!retry && oHour == nowHour) curHour = nowHour;
                        }
                    }
                    binRead = true;
                }
                catch
                {
                    fs.Dispose();
                    try { File.Move(hpath, hpath + ".bad-" + Disk.FileStamp()); } catch { hHeld = true; hRetryAt = now + 60; }
                }
        }
        if (!hJrnRead && File.Exists(hjpath))
            try
            {
                using (var fs = new FileStream(hjpath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                using (var r = new BinaryReader(fs))
                    while (fs.Length - fs.Position >= 8)
                    {
                        if (r.ReadInt32() != HJMagic) break;
                        int len = r.ReadInt32();
                        if (len < 4 || fs.Length - fs.Position < len) break;
                        using (var cr = new BinaryReader(new MemoryStream(r.ReadBytes(len))))
                        { int n = cr.ReadInt32(); for (int i = 0; i < n; i++) ReadHours(cr, nowHour, true); }
                    }
            }
            catch { }   // (a damaged chunk: the ones before it count)
        hJrnRead = true;
        // no hist-h.bin read (the first start with hours, or one lost or held): the week of 10-minute blocks into the hours
        // that have nothing (the journal's and this run's stay), written whole at the next save, so a crash before the
        // day's full save loses none of it. hist.bin still held: once it is read
        if (!binRead && !hSeeded) { if (held) hSeedLater = true; else SeedNow(nowHour); }
    }
    void SeedNow(int nowHour) { hSeeded = true; hSeedLater = false; SeedHours(nowHour); HadJournal = true; }
    // the first start with hours: each closed hour of the 7 days of 10-minute blocks (and the minutes of the hours the
    // blocks don't hold) becomes an hour's average and peak
    void SeedHours(int nowHour)
    {
        foreach (var t in tracks.Values)
        {
            var acc = new Dictionary<int, double[]>();   // hour: sum, count, peak
            bool blocks = true;
            for (int k = 0; k < TenLen; k++)
            {
                int bl = tenAt[k]; if (bl < 0 || float.IsNaN(t.TAvg[k])) continue;
                int h = bl / 6; if (h >= nowHour || h <= nowHour - HourLen) continue;
                double[] a; if (!acc.TryGetValue(h, out a)) acc[h] = a = new double[] { 0, 0, double.MinValue };
                a[0] += t.TAvg[k]; a[1]++; if (!float.IsNaN(t.TMax[k]) && t.TMax[k] > a[2]) a[2] = t.TMax[k];
            }
            if (acc.Count == 0) blocks = false;
            if (acc.Count == 0)   // (no blocks: from the minutes, a day's worth)
                for (int k = 0; k < MinLen; k++)
                {
                    int m = minAt[k]; if (m < 0 || float.IsNaN(t.MAvg[k])) continue;
                    int h = m / 60; if (h >= nowHour || h <= nowHour - HourLen) continue;
                    double[] a; if (!acc.TryGetValue(h, out a)) acc[h] = a = new double[] { 0, 0, double.MinValue };
                    a[0] += t.MAvg[k]; a[1]++; if (!float.IsNaN(t.MMax[k]) && t.MMax[k] > a[2]) a[2] = t.MMax[k];
                }
            // (a share, the bottleneck's calls: its part of the whole hour, the blocks or minutes nothing ran in counted as none)
            foreach (var kv in acc) { double a = t.Share ? kv.Value[0] / (blocks ? 6 : 60) : kv.Value[0] / kv.Value[1]; PutHour(t, kv.Key, (float)a, kv.Value[2] > double.MinValue ? (float)kv.Value[2] : (float)a, false); hSeedAt.Add(kv.Key); }
        }
    }
    bool HasHours(Track t) { if (t.HAvg == null) return false; for (int k = 0; k < HourLen; k++) if (hourAt[k] > curHour - HourLen && !float.IsNaN(t.HAvg[k])) return true; return false; }
    // the hours closed since the last write, on the end of hist-h.jrn (every 15 min with hist.jrn's chunk; an hour closes
    // once an hour, so most of these write nothing)
    void JournalHours()
    {
        if (hjFailed) { hjFailed = false; HadJournal = true; }   // (the last write failed: the next save is whole)
        int toHour = curHour - 1;
        if (hHeld || toHour <= jHour) return;
        var ms = new MemoryStream(); var w = new BinaryWriter(ms); int n = 0; w.Write(0);
        int from = Math.Max(jHour, toHour - HourLen);
        foreach (var kv in tracks)   // (only the hours closed since, slot by slot)
        {
            var t = kv.Value; if (t.HAvg == null) continue;
            int c = 0; for (int h = from + 1; h <= toHour; h++) { int k = h % HourLen; if (hourAt[k] == h && !float.IsNaN(t.HAvg[k])) c++; }
            if (c == 0) continue;
            n++; w.Write(kv.Key); w.Write(c);
            for (int h = from + 1; h <= toHour; h++) { int k = h % HourLen; if (hourAt[k] == h && !float.IsNaN(t.HAvg[k])) { w.Write(h); w.Write(t.HAvg[k]); w.Write(t.HMax[k]); } }
        }
        jHour = toHour;
        if (n == 0) return;
        w.Flush(); var b = ms.ToArray(); BitConverter.GetBytes(n).CopyTo(b, 0);
        System.Threading.ThreadPool.QueueUserWorkItem(delegate   // (off the window's thread, as hist.jrn's chunk)
        {
            try
            {
                using (var fs = new FileStream(hjpath, FileMode.Append, FileAccess.Write, FileShare.Read))
                {
                    var h = new byte[8]; BitConverter.GetBytes(HJMagic).CopyTo(h, 0); BitConverter.GetBytes(b.Length).CopyTo(h, 4);
                    fs.Write(h, 0, 8); fs.Write(b, 0, b.Length); fs.Flush(true);
                }
            }
            catch { hjFailed = true; }
        });
    }

    // ---- the journal: every 15 min only the minutes and 10-minute blocks closed since the
    // last write go on the end of hist.jrn (tens of KB, not the whole hist.bin's MBs every time); hist.bin is written
    // whole once a day and at exit, and then the journal goes. Load reads hist.bin, then the journal's chunks on top;
    // a chunk cut short by a crash is left out (each starts with its length), the ones before it count ----
    const int JMagic = 0x314E524A;   // "JRN1"
    readonly string jpath;
    int jMin, jTen;          // the newest minute and block already written (to hist.bin or the journal)
    volatile bool jFailed;   // a journal write failed: the next one is a whole save instead
    public bool HadJournal;  // the last load found one (the next save writes hist.bin whole, and it goes)
    public bool Journal()
    {
        if (held || saving || curMin < 0) return false;
        JournalHours();
        int toMin = curMin - 1, toTen = curTen - 1;
        if (jFailed || toMin < jMin - 1) { jFailed = false; Save(false); return false; }   // (or the clock set back: whole)
        if (toMin <= jMin && toTen <= jTen) return false;
        var ms = new MemoryStream(); var w = new BinaryWriter(ms); int n = 0; w.Write(0);
        foreach (var kv in tracks)
        {
            var t = kv.Value; int cm = 0, ct = 0;
            for (int k = 0; k < MinLen; k++) if (minAt[k] > jMin && minAt[k] <= toMin && !float.IsNaN(t.MAvg[k])) cm++;
            for (int k = 0; k < TenLen; k++) if (tenAt[k] > jTen && tenAt[k] <= toTen && !float.IsNaN(t.TAvg[k])) ct++;
            if (cm == 0 && ct == 0) continue;
            n++; w.Write(kv.Key);
            w.Write(cm); for (int k = 0; k < MinLen; k++) if (minAt[k] > jMin && minAt[k] <= toMin && !float.IsNaN(t.MAvg[k])) { w.Write(minAt[k]); w.Write(t.MAvg[k]); w.Write(t.MMax[k]); }
            w.Write(ct); for (int k = 0; k < TenLen; k++) if (tenAt[k] > jTen && tenAt[k] <= toTen && !float.IsNaN(t.TAvg[k])) { w.Write(tenAt[k]); w.Write(t.TAvg[k]); w.Write(t.TMax[k]); }
        }
        jMin = Math.Max(jMin, toMin); jTen = Math.Max(jTen, toTen);
        if (n == 0) return false;
        w.Flush(); var b = ms.ToArray(); BitConverter.GetBytes(n).CopyTo(b, 0);
        saving = true;
        System.Threading.ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                using (var fs = new FileStream(jpath, FileMode.Append, FileAccess.Write, FileShare.Read))
                {
                    var h = new byte[8]; BitConverter.GetBytes(JMagic).CopyTo(h, 0); BitConverter.GetBytes(b.Length).CopyTo(h, 4);
                    fs.Write(h, 0, 8); fs.Write(b, 0, b.Length); fs.Flush(true);
                }
            }
            catch { jFailed = true; }
            finally { saving = false; }
        });
        return true;
    }
    // one reading's minutes and blocks as hist.bin and the journal keep them, into this history (the last week's only)
    // (over: from the journal, newer than hist.bin: its minute or block replaces one hist.bin had, a partial one written
    // at an exit)
    void ReadTrack(BinaryReader r, int nowMin, int nowTen, bool over = false)
    {
        string key = r.ReadString();
        Track t; if (!tracks.TryGetValue(key, out t)) t = new Track();   // a later try adds to what this run measured
        bool any = false;
        int c = r.ReadInt32();
        for (int j = 0; j < c; j++)
        {
            int at = r.ReadInt32(); float a = r.ReadSingle(), m = r.ReadSingle();
            if (at > nowMin - MinLen && at <= nowMin) { int k = at % MinLen; if (over || minAt[k] != at || float.IsNaN(t.MAvg[k])) { t.MAvg[k] = a; t.MMax[k] = m; } minAt[k] = at; any = true; }
        }
        c = r.ReadInt32();
        for (int j = 0; j < c; j++)
        {
            int at = r.ReadInt32(); float a = r.ReadSingle(), m = r.ReadSingle();
            if (at > nowTen - TenLen && at <= nowTen) { int k = at % TenLen; if (over || tenAt[k] != at || float.IsNaN(t.TAvg[k])) { t.TAvg[k] = a; t.TMax[k] = m; } tenAt[k] = at; any = true; }
        }
        if (any) tracks[key] = t;
    }
    void LoadJournal()
    {
        if (!File.Exists(jpath)) return;
        HadJournal = true;
        try
        {
            long now = Source.Unix(); int nowMin = (int)(now / 60), nowTen = (int)(now / 600);
            using (var fs = new FileStream(jpath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (var r = new BinaryReader(fs))
                while (fs.Length - fs.Position >= 8)
                {
                    if (r.ReadInt32() != JMagic) break;
                    int len = r.ReadInt32();
                    if (len < 4 || fs.Length - fs.Position < len) break;
                    using (var cr = new BinaryReader(new MemoryStream(r.ReadBytes(len))))
                    { int n = cr.ReadInt32(); for (int i = 0; i < n; i++) ReadTrack(cr, nowMin, nowTen, true); }
                }
        }
        catch { }   // (a damaged chunk: the ones before it count)
    }
    // (tests: a closed minute put in by hand, read back; whether a write is under way)
    public void TestMinute(string key, int at, float avg, float max) { Track t; if (!tracks.TryGetValue(key, out t)) tracks[key] = t = new Track(); int k = at % MinLen; t.MAvg[k] = avg; t.MMax[k] = max; minAt[k] = at; curMin = Math.Max(curMin, at + 1); curTen = Math.Max(curTen, (at + 1) / 10); }
    public float TestRead(string key, int at) { Track t; int k = at % MinLen; return tracks.TryGetValue(key, out t) && minAt[k] == at ? t.MAvg[k] : float.NaN; }
    public bool Busy { get { return saving; } }
    public void TestFrom(int min) { jMin = min; jTen = min / 10; }

    static float[] NaNs(int n) { var a = new float[n]; for (int i = 0; i < n; i++) a[i] = float.NaN; return a; }

    // once a second; moreKeys / more: readings only the history keeps (not in the catalog), NaN for none
    public void Sample(Source src, string[] moreKeys = null, double[] more = null)
    {
        if (held && (Source.Unix() >= retryAt || retryAt - Source.Unix() > 60)) Load();   // (or the clock set back)
        if (hHeld && (Source.Unix() >= hRetryAt || hRetryAt - Source.Unix() > 60)) LoadHours(true);
        if (moreKeys != null) foreach (var k in moreKeys) { Track t; if (!tracks.TryGetValue(k, out t)) tracks[k] = t = new Track(); t.Share = true; }
        if (src.Version != version)
        {
            version = src.Version;
            byIndex = new Track[src.Readings.Count]; own = new bool[src.Readings.Count];
            for (int i = 0; i < own.Length; i++) own[i] = OwnKeys.Contains(src.Readings[i].Key);
            for (int i = 0; i < byIndex.Length; i++)
            {
                Track t;
                if (!tracks.TryGetValue(src.Readings[i].Key, out t)) { t = new Track(); tracks[src.Readings[i].Key] = t; }
                byIndex[i] = t;
            }
        }
        long now = Source.Unix();
        int si = (int)(now % SecLen), minute = (int)(now / 60), ten = (int)(now / 600), hour = (int)(now / 3600);
        // (the clock set back a little: the seconds lived again go into the minute and block in progress, not over an older
        // one; set back further: what was in progress is dropped, the slots go on from the new clock)
        bool bigBack = curMin >= 0 && curMin - minute > 5;
        if (minute != curMin && (minute > curMin || curMin < 0 || bigBack))
        {
            foreach (var t in tracks.Values) { if (bigBack) { t.MSum = 0; t.MCnt = 0; t.MPeak = double.MinValue; } else CloseMin(t); }
            if (curMin >= 0 && !bigBack) minAt[curMin % MinLen] = curMin; curMin = minute;
        }
        if (ten != curTen && (ten > curTen || curTen < 0 || bigBack))
        {
            foreach (var t in tracks.Values) { if (bigBack) { t.TSum = 0; t.TCnt = 0; t.TPeak = double.MinValue; } else CloseTen(t); }
            if (curTen >= 0 && !bigBack) tenAt[curTen % TenLen] = curTen; curTen = ten;
        }
        if (hour != curHour && (hour > curHour || curHour < 0 || bigBack))
        {
            if (curHour >= 0 && !bigBack) { int k = curHour % HourLen; if (hourAt[k] != curHour) { foreach (var o in tracks.Values) if (o.HAvg != null) { o.HAvg[k] = float.NaN; o.HMax[k] = float.NaN; } hourAt[k] = curHour; } }
            foreach (var t in tracks.Values) { if (bigBack) { t.HSum = 0; t.HCnt = 0; t.HPeak = double.MinValue; } else CloseHour(t); }
            curHour = hour; hMerge = bigBack && hourAt[hour % HourLen] == hour;   // (the clock set back into an hour already kept: it only fills what that hour lacks)
        }
        // (set back within the hour: its seconds are kept, counted twice, its peak with them; HVal keeps a share at most the whole)
        foreach (var t in tracks.Values) t.Sec[si] = float.NaN;
        bool hwOk = src.Status == "ok";
        for (int i = 0; i < byIndex.Length && i < src.Values.Length; i++)
        {
            if (!hwOk && (i >= own.Length || !own[i])) continue;   // (HWiNFO away: only HW Deck's own fps, frame time and game time go in)
            double v = src.Values[i];
            if (double.IsNaN(v) || double.IsInfinity(v)) continue;
            var t = byIndex[i];
            t.Sec[si] = (float)v;
            t.MSum += v; t.MCnt++; if (v > t.MPeak) t.MPeak = v;
            t.TSum += v; t.TCnt++; if (v > t.TPeak) t.TPeak = v;
            t.HSum += v; t.HCnt++; if (v > t.HPeak) t.HPeak = v;
        }
        if (src.Status == "ok" && moreKeys != null && more != null)
            for (int i = 0; i < moreKeys.Length && i < more.Length; i++)
            {
                double v = more[i];
                if (double.IsNaN(v) || double.IsInfinity(v)) continue;
                var t = tracks[moreKeys[i]];
                t.Sec[si] = (float)v;
                t.MSum += v; t.MCnt++; if (v > t.MPeak) t.MPeak = v;
                t.TSum += v; t.TCnt++; if (v > t.TPeak) t.TPeak = v;
                t.HSum += v; t.HCnt++; if (v > t.HPeak) t.HPeak = v;
            }
        secAt[si] = now;
    }

    void CloseMin(Track t)
    {
        if (curMin >= 0) { int k = curMin % MinLen; t.MAvg[k] = t.MCnt > 0 ? (float)t.MVal(60) : float.NaN; t.MMax[k] = t.MCnt > 0 ? (float)t.MPeak : float.NaN; }
        t.MSum = 0; t.MCnt = 0; t.MPeak = double.MinValue;
    }
    // (the slot's hour is set before this: every reading gets this hour's value, NaN where nothing was measured)
    void CloseHour(Track t)
    {
        if (curHour >= 0)
        {
            int k = curHour % HourLen;
            if (t.HCnt > 0) { t.Hours(); if (hMerge && !float.IsNaN(t.HAvg[k])) t.HMax[k] = Math.Max(t.HMax[k], (float)t.HPeak); else { t.HAvg[k] = (float)t.HVal(3600); t.HMax[k] = (float)t.HPeak; } }
            else if (t.HAvg != null && !hMerge) { t.HAvg[k] = float.NaN; t.HMax[k] = float.NaN; }
        }
        t.HSum = 0; t.HCnt = 0; t.HPeak = double.MinValue;
    }
    void CloseTen(Track t)
    {
        if (curTen >= 0) { int k = curTen % TenLen; t.TAvg[k] = t.TCnt > 0 ? (float)t.TVal(600) : float.NaN; t.TMax[k] = t.TCnt > 0 ? (float)t.TPeak : float.NaN; }
        t.TSum = 0; t.TCnt = 0; t.TPeak = double.MinValue;
    }

    static object R(double v) { return double.IsNaN(v) || double.IsInfinity(v) ? null : (object)Math.Round(v, 3); }

    // history from elsewhere (a build moving its old history over, see Extra): one reading's closed minutes as unix
    // minute, average, peak. They fill the 24 h of minutes and, ten at a time, the 7 days of blocks, but only where
    // this history has nothing for that reading yet; a slot still holding an older minute (or block) is cleared for
    // every reading first. Returns how many minutes went in
    public int Import(string key, IList<int> minutes, IList<float> avg, IList<float> peak)
    {
        Track t;
        if (!tracks.TryGetValue(key, out t)) { t = new Track(); tracks[key] = t; }
        long now = Source.Unix();
        int cm = curMin >= 0 ? curMin : (int)(now / 60), ct = curTen >= 0 ? curTen : (int)(now / 600), n = 0;
        var blocks = new Dictionary<int, double[]>();   // block: sum of averages, count, peak
        for (int i = 0; i < minutes.Count && i < avg.Count && i < peak.Count; i++)
        {
            int m = minutes[i];
            if (m >= cm || float.IsNaN(avg[i])) continue;
            if (m > cm - MinLen)
            {
                int k = m % MinLen;
                if (minAt[k] != m) { foreach (var o in tracks.Values) { o.MAvg[k] = float.NaN; o.MMax[k] = float.NaN; } minAt[k] = m; }
                if (float.IsNaN(t.MAvg[k])) { t.MAvg[k] = avg[i]; t.MMax[k] = peak[i]; n++; }
            }
            double[] b;
            if (!blocks.TryGetValue(m / 10, out b)) blocks[m / 10] = b = new double[] { 0, 0, double.MinValue };
            b[0] += avg[i]; b[1]++; if (!float.IsNaN(peak[i]) && peak[i] > b[2]) b[2] = peak[i];
        }
        foreach (var kv in blocks)
        {
            int bl = kv.Key;
            if (bl >= ct || bl <= ct - TenLen) continue;
            int k = bl % TenLen;
            if (tenAt[k] != bl) { foreach (var o in tracks.Values) { o.TAvg[k] = float.NaN; o.TMax[k] = float.NaN; } tenAt[k] = bl; }
            if (float.IsNaN(t.TAvg[k])) { t.TAvg[k] = (float)(kv.Value[0] / kv.Value[1]); t.TMax[k] = kv.Value[2] > double.MinValue ? (float)kv.Value[2] : t.TAvg[k]; }
        }
        return n;
    }

    // the last 15 min, oldest first, ending at the second `now`; null where nothing was measured
    public object[] Seconds(string key, long now)
    {
        Track t;
        var a = new object[SecLen];
        if (!tracks.TryGetValue(key, out t)) return a;
        for (int i = 0; i < SecLen; i++)
        {
            long s = now - SecLen + 1 + i; int k = (int)(s % SecLen);
            if (secAt[k] == s) a[i] = R(t.Sec[k]);
        }
        return a;
    }

    // when a reading last had a value (unix s): the newest of its seconds, minutes, blocks and hours kept, or now while
    // the minute, block or hour in progress has one; 0 when the history has none (a reading in the layout that
    // HWiNFO doesn't share and that had no value for 7 days is taken as gone; less is a pause)
    public long LastAt(string key, long now)
    {
        Track t;
        if (!tracks.TryGetValue(key, out t)) return 0;
        if (t.MCnt > 0 || t.TCnt > 0 || t.HCnt > 0) return now;
        long best = 0;
        for (int k = 0; k < SecLen; k++) if (secAt[k] > best && !float.IsNaN(t.Sec[k])) best = secAt[k];
        for (int k = 0; k < MinLen; k++) if (minAt[k] >= 0 && !float.IsNaN(t.MAvg[k])) best = Math.Max(best, (minAt[k] + 1) * 60L);
        for (int k = 0; k < TenLen; k++) if (tenAt[k] >= 0 && !float.IsNaN(t.TAvg[k])) best = Math.Max(best, (tenAt[k] + 1) * 600L);
        if (t.HAvg != null) for (int k = 0; k < HourLen; k++) if (hourAt[k] >= 0 && !float.IsNaN(t.HAvg[k])) best = Math.Max(best, (hourAt[k] + 1) * 3600L);
        return Math.Min(best, now);
    }
    // the oldest time the history holds anything for (unix s; now when it holds nothing yet)
    public long Since(long now)
    {
        long s = now;
        for (int k = 0; k < MinLen; k++) if (minAt[k] >= 0) s = Math.Min(s, minAt[k] * 60L);
        for (int k = 0; k < TenLen; k++) if (tenAt[k] >= 0) s = Math.Min(s, tenAt[k] * 600L);
        for (int k = 0; k < HourLen; k++) if (hourAt[k] >= 0) s = Math.Min(s, hourAt[k] * 3600L);
        return s;
    }

    // 1 h, 6 h, 12 h, 24 h as 1-minute points, 1 to 7 days ("3d") as 10-minute points, 30 days, 90 days and all of the
    // year kept ("all": from its first hour) as hourly points; oldest first, averages and peaks
    public Dictionary<string, object> Range(string key, string range)
    {
        if (range == "30d" || range == "90d" || range == "all") return Hours(key, range);
        int nd = range != null && range.Length == 2 && range[1] == 'd' && range[0] >= '1' && range[0] <= '7' ? range[0] - '0' : 0;
        bool week = nd > 0;
        int span = week ? nd * (TenLen / 7) : range == "1h" ? 60 : range == "6h" ? 360 : range == "12h" ? 720 : 1440;
        var avg = new object[span]; var max = new object[span];
        Track t;
        if (tracks.TryGetValue(key, out t))
        {
            int cur = week ? curTen : curMin;
            for (int i = 0; i < span; i++)
            {
                int b = cur - span + 1 + i;
                if (b == cur)
                {
                    int c = week ? t.TCnt : t.MCnt;
                    if (c > 0) { avg[i] = R(week ? t.TVal(600) : t.MVal(60)); max[i] = R(week ? t.TPeak : t.MPeak); }
                }
                else if (b >= 0)
                {
                    int k = week ? b % TenLen : b % MinLen;
                    if ((week ? tenAt[k] : minAt[k]) == b) { avg[i] = R(week ? t.TAvg[k] : t.MAvg[k]); max[i] = R(week ? t.TMax[k] : t.MMax[k]); }
                }
            }
        }
        return new Dictionary<string, object> { { "key", key }, { "range", week ? nd + "d" : range }, { "step", week ? 600 : 60 }, { "span", span * (week ? 600 : 60) }, { "avg", avg }, { "max", max }, { "end", (long)(week ? curTen : curMin) * (week ? 600 : 60) } };   // end: where the last column starts
    }

    Dictionary<string, object> Hours(string key, string range)
    {
        Track t; tracks.TryGetValue(key, out t);
        int cur = curHour >= 0 ? curHour : (int)(Source.Unix() / 3600), span = range == "30d" ? 720 : range == "90d" ? 2160 : 0;
        if (span == 0)   // all: from its oldest hour (a week at least, so a new install still has room)
        {
            int first = cur;
            if (t != null && t.HAvg != null) for (int k = 0; k < HourLen; k++) if (hourAt[k] > cur - HourLen && hourAt[k] < first && !float.IsNaN(t.HAvg[k])) first = hourAt[k];
            span = Math.Max(168, cur - first + 1);
        }
        var avg = new object[span]; var max = new object[span];
        if (t != null)
            for (int i = 0; i < span; i++)
            {
                int b = cur - span + 1 + i;
                if (b == cur) { if (t.HCnt > 0) { avg[i] = R(t.HVal(3600)); max[i] = R(t.HPeak); } }
                else if (b >= 0 && t.HAvg != null) { int k = b % HourLen; if (hourAt[k] == b) { avg[i] = R(t.HAvg[k]); max[i] = R(t.HMax[k]); } }
            }
        return new Dictionary<string, object> { { "key", key }, { "range", range }, { "step", 3600 }, { "span", span * 3600 }, { "avg", avg }, { "max", max }, { "end", (long)cur * 3600 } };
    }

    // a copy of what is closed (cheap, on the UI thread); the writing happens on a pool thread unless the app is quitting
    class Snap { public string Key; public float[] MAvg, MMax, TAvg, TMax; public Year HAvg, HMax; }
    volatile bool saving;
    public void Save(bool wait)
    {
        if (held) return;   // the old file couldn't be read yet: never saved over
        if (saving && !wait) return;
        for (int i = 0; i < 200 && saving; i++) System.Threading.Thread.Sleep(25);   // quitting: let a running save finish first
        var ma = (int[])minAt.Clone(); var ta = (int[])tenAt.Clone();
        int oldMin = curMin - MinLen, oldTen = curTen - TenLen;
        var list = new List<Snap>(); var dead = new List<string>();
        foreach (var kv in tracks)
        {
            var t = kv.Value;
            bool any = false;
            for (int k = 0; k < MinLen && !any; k++) any = ma[k] > oldMin && !float.IsNaN(t.MAvg[k]);
            for (int k = 0; k < TenLen && !any; k++) any = ta[k] > oldTen && !float.IsNaN(t.TAvg[k]);
            if (!any) { if (!t.Share && Array.IndexOf(byIndex, t) < 0 && !HasHours(t)) dead.Add(kv.Key); continue; }   // nothing in the last week (a drive or adapter that's gone) nor in the year's hours: not kept
            list.Add(new Snap { Key = kv.Key, MAvg = (float[])t.MAvg.Clone(), MMax = (float[])t.MMax.Clone(), TAvg = (float[])t.TAvg.Clone(), TMax = (float[])t.TMax.Clone() });
        }
        // (and not in memory either, when no reading feeds it now. Save runs on the tick Sample runs on, so the
        // tracks never change under it)
        foreach (var k in dead) tracks.Remove(k);
        var open = openAcc; int oMin = openMin, oTen = openTen; var sAt = secSnap; var sTr = secTracks;
        int sMin = curMin - 1, sTen = curTen - 1;   // (closed up to here: the journal starts after it)
        // the hours too (a copy of the slots that hold one, from the readings that have any)
        var ha = (int[])hourAt.Clone(); int oldHour = curHour - HourLen, sHour = curHour - 1;
        var hl = new List<Snap>(); bool hWrite = !hHeld;
        if (hWrite) foreach (var kv in tracks) if (kv.Value.HAvg != null && HasHours(kv.Value)) hl.Add(new Snap { Key = kv.Key, HAvg = kv.Value.HAvg.Copy(), HMax = kv.Value.HMax.Copy() });
        var hOpen = openH; int oHour = openHour;
        System.Threading.ThreadStart write = delegate
        {
            try
            {
                Disk.SwapWith(path, fs =>
                {
                    var w = new BinaryWriter(fs);
                    w.Write(0x4B444857); w.Write(2); w.Write(list.Count);
                    foreach (var t in list)
                    {
                        w.Write(t.Key);
                        int n = 0; for (int k = 0; k < MinLen; k++) if (ma[k] >= 0 && !float.IsNaN(t.MAvg[k])) n++;
                        w.Write(n); for (int k = 0; k < MinLen; k++) if (ma[k] >= 0 && !float.IsNaN(t.MAvg[k])) { w.Write(ma[k]); w.Write(t.MAvg[k]); w.Write(t.MMax[k]); }
                        n = 0; for (int k = 0; k < TenLen; k++) if (ta[k] >= 0 && !float.IsNaN(t.TAvg[k])) n++;
                        w.Write(n); for (int k = 0; k < TenLen; k++) if (ta[k] >= 0 && !float.IsNaN(t.TAvg[k])) { w.Write(ta[k]); w.Write(t.TAvg[k]); w.Write(t.TMax[k]); }
                    }
                    if (open != null)   // after the tracks (older builds stop reading before it): the sums of the blocks in progress
                    {
                        w.Write(0x4E45504F); w.Write(oMin); w.Write(oTen); w.Write(open.Count);
                        foreach (var kv in open) { w.Write(kv.Key); foreach (double d in kv.Value) w.Write(d); }
                        if (sAt != null && sTr != null)   // and the seconds
                        {
                            w.Write(0x53434553); foreach (long t in sAt) w.Write(t); w.Write(sTr.Count);
                            foreach (var kv in sTr) { w.Write(kv.Key); foreach (float x in kv.Value) w.Write(x); }
                        }
                    }
                    w.Flush();
                });
                try { File.Delete(jpath); } catch { }   // (all it held is in hist.bin now)
                HadJournal = false;
                if (hWrite)   // (as at the snapshot: a retry that frees the file meanwhile must not get an empty one written over it)
                {
                    Disk.SwapWith(hpath, fs =>
                    {
                        var w = new BinaryWriter(fs);
                        w.Write(HMagic); w.Write(hl.Count);
                        foreach (var t in hl) WriteHours(w, t.Key, ha, t.HAvg, t.HMax, at => at > oldHour);
                        if (hOpen != null) { w.Write(0x4E45504F); w.Write(oHour); w.Write(hOpen.Count); foreach (var kv in hOpen) { w.Write(kv.Key); foreach (double d in kv.Value) w.Write(d); } }
                        w.Flush();
                    });
                    try { File.Delete(hjpath); } catch { }
                    if (sHour >= 0) jHour = Math.Max(jHour, sHour);
                }
                if (sMin >= 0) { jMin = Math.Max(jMin, sMin); jTen = Math.Max(jTen, sTen); }
            }
            catch { }
            finally { saving = false; }
        };
        saving = true;
        if (wait) write(); else new System.Threading.Thread(write) { IsBackground = false, Priority = System.Threading.ThreadPriority.BelowNormal }.Start();
    }
    // at exit: the minute and 10-minute block in progress count too, and their sums are kept, so a restart inside
    // the same minute or block goes on adding to them
    Dictionary<string, double[]> openAcc, openH; int openMin = -1, openTen = -1, openHour = -1;
    long[] secSnap; Dictionary<string, float[]> secTracks;
    public void DropOpen() { openAcc = null; openH = null; secSnap = null; secTracks = null; }   // the next saves are ordinary ones again
    public void CloseOpen()
    {
        secSnap = (long[])secAt.Clone(); secTracks = new Dictionary<string, float[]>();
        foreach (var kv in tracks) if (kv.Value.Sec.Any(x => !float.IsNaN(x))) secTracks[kv.Key] = (float[])kv.Value.Sec.Clone();
        openAcc = new Dictionary<string, double[]>(); openMin = curMin; openTen = curTen;
        foreach (var kv in tracks) { var t = kv.Value; if (t.MCnt > 0 || t.TCnt > 0) openAcc[kv.Key] = new[] { t.MCnt, t.MSum, t.MPeak, t.TCnt, t.TSum, t.TPeak }; }
        openH = new Dictionary<string, double[]>(); openHour = curHour;
        foreach (var kv in tracks) { var t = kv.Value; if (t.HCnt > 0) openH[kv.Key] = new[] { (double)t.HCnt, t.HSum, t.HPeak }; }
        if (curHour >= 0)   // (the hour so far into its slot, as the minute and block are; the sums go on)
        {
            int k = curHour % HourLen;
            if (hourAt[k] != curHour) { foreach (var o in tracks.Values) if (o.HAvg != null) { o.HAvg[k] = float.NaN; o.HMax[k] = float.NaN; } hourAt[k] = curHour; }
            foreach (var t in tracks.Values) if (t.HCnt > 0 && !(hMerge && t.HAvg != null && !float.IsNaN(t.HAvg[k]))) { t.Hours(); t.HAvg[k] = (float)t.HVal(3600); t.HMax[k] = (float)t.HPeak; }
        }
        foreach (var t in tracks.Values)   // their values so far; the sums go on, so a cancelled shutdown loses nothing
        {
            // (one with nothing in it gets nothing, as at a minute's end: its slot still holds the same minute a day ago)
            if (curMin >= 0) { int k = curMin % MinLen; t.MAvg[k] = t.MCnt > 0 ? (float)t.MVal(60) : float.NaN; t.MMax[k] = t.MCnt > 0 ? (float)t.MPeak : float.NaN; }
            if (curTen >= 0) { int k = curTen % TenLen; t.TAvg[k] = t.TCnt > 0 ? (float)t.TVal(600) : float.NaN; t.TMax[k] = t.TCnt > 0 ? (float)t.TPeak : float.NaN; }
        }
        if (curMin >= 0) minAt[curMin % MinLen] = curMin;
        if (curTen >= 0) tenAt[curTen % TenLen] = curTen;
    }

    // a hist.bin that can't be opened (a backup or a scan holding it) is tried again a minute later and nothing is
    // saved over it meanwhile; one that is damaged, or still can't be opened after 10 tries, is moved aside as
    // hist.bin.bad-<time> first, and only then does saving start again
    bool held; int tries; long retryAt;
    void Load()
    {
        held = false;
        if (!File.Exists(path)) { LoadJournal(); return; }
        FileStream fs;
        try { fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read); }
        catch
        {
            if (++tries < 10) { held = true; retryAt = Source.Unix() + 60; return; }
            SetAside(); if (held) return;   // (it can't even be moved: tried again later)
            LoadJournal(); if (hSeedLater) SeedNow((int)(Source.Unix() / 3600)); return;   // (moved aside: the journal still goes in, as for a damaged or missing file; else the next save would delete it unread)
        }
        try
        {
            long now = Source.Unix(); int nowMin = (int)(now / 60), nowTen = (int)(now / 600);
            using (var r = new BinaryReader(fs))
            {
                if (r.ReadInt32() != 0x4B444857 || r.ReadInt32() != 2) throw new InvalidDataException("not a history file");
                int n = r.ReadInt32();
                for (int i = 0; i < n; i++) ReadTrack(r, nowMin, nowTen);
                if (r.BaseStream.Position + 16 <= r.BaseStream.Length && r.ReadInt32() == 0x4E45504F)
                {
                    int oMin = r.ReadInt32(), oTen = r.ReadInt32(), c = r.ReadInt32();
                    for (int i = 0; i < c; i++)
                    {
                        string key = r.ReadString(); var d = new double[6]; for (int j = 0; j < 6; j++) d[j] = r.ReadDouble();
                        Track t;
                        if (!tracks.TryGetValue(key, out t)) continue;
                        if (oMin == nowMin) { t.MCnt += (int)d[0]; t.MSum += d[1]; t.MPeak = Math.Max(t.MPeak, d[2]); }
                        if (oTen == nowTen) { t.TCnt += (int)d[3]; t.TSum += d[4]; t.TPeak = Math.Max(t.TPeak, d[5]); }
                    }
                    if (oMin == nowMin) curMin = nowMin;
                    if (oTen == nowTen) curTen = nowTen;
                    if (r.BaseStream.Position + 4 <= r.BaseStream.Length && r.ReadInt32() == 0x53434553)
                    {
                        var at = new long[SecLen]; for (int i = 0; i < SecLen; i++) at[i] = r.ReadInt64();
                        int c2 = r.ReadInt32();
                        bool recent = at.Max() > now - SecLen;
                        if (recent) for (int i = 0; i < SecLen; i++) if (at[i] > now - SecLen && at[i] <= now) secAt[i] = at[i];
                        for (int i = 0; i < c2; i++)
                        {
                            string key = r.ReadString(); var sec = new float[SecLen]; for (int j = 0; j < SecLen; j++) sec[j] = r.ReadSingle();
                            Track t;
                            if (recent && tracks.TryGetValue(key, out t)) for (int j = 0; j < SecLen; j++) if (secAt[j] == at[j] && at[j] > now - SecLen) t.Sec[j] = sec[j];
                        }
                    }
                }
            }
        }
        catch { fs.Dispose(); SetAside(); }
        LoadJournal();   // (on top: what was closed after hist.bin was last written whole)
        if (hSeedLater && !held) SeedNow((int)(Source.Unix() / 3600));   // (the hours' seed waited for it)
    }
    void SetAside()
    {
        try { File.Move(path, path + ".bad-" + Disk.FileStamp()); }
        catch { held = true; retryAt = Source.Unix() + 60; }   // can't even move it: kept as it is, tried again later
    }
}
