using System;
using System.Collections.Generic;
using System.IO.MemoryMappedFiles;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;

// HWiNFO's shared memory (Settings > Shared Memory Support). Opened fresh on every poll: holding the mapping
// would keep a dead HWiNFO's last values alive
class HwSource : Source
{
    const uint SIG = 0x53695748;            // "HWiS"
    public static string MapName = "Global\\HWiNFO_SENS_SM2";   // (a --hwtest copy reads fakehw's block instead, see Main)
    byte[] sbuf = new byte[0], rbuf = new byte[0];
    ulong idHash; long namesAt;
    bool shortHeld;   // (the last poll found fewer readings than the catalog has and kept what it had: see Poll)
    static readonly Encoding Ansi = Encoding.GetEncoding(1252);
    static double Fin(double v) { return double.IsInfinity(v) ? double.NaN : v; }

    public override void Poll()
    {
        try
        {
            using (var mmf = MemoryMappedFile.OpenExisting(MapName, MemoryMappedFileRights.Read))
            using (var acc = mmf.CreateViewAccessor(0, 0, MemoryMappedFileAccess.Read))
            {
                if (acc.ReadUInt32(0) != SIG) { Missing(); return; }   // "DEAD" once HWiNFO shuts it
                long poll = acc.ReadInt64(12);
                uint sOfs = acc.ReadUInt32(20), sSize = acc.ReadUInt32(24), sCount = acc.ReadUInt32(28);
                uint rOfs = acc.ReadUInt32(32), rSize = acc.ReadUInt32(36), rCount = acc.ReadUInt32(40);
                if (sSize < 264 || rSize < 316 || sSize > 8192 || rSize > 8192 || sCount > 100000 || rCount > 200000) { Missing(); return; }
                long sLen = (long)sSize * sCount, rLen = (long)rSize * rCount;
                // a header that promises more than the mapping holds is a half-written or foreign block, not readings
                if (sOfs + sLen > acc.Capacity || rOfs + rLen > acc.Capacity) { Missing(); return; }
                // (HWiNFO fills its reading list again in place now and then, and for a few ms its header counts fewer
                // readings than there are. A count that went down is not taken by the poll that first finds it: that poll keeps
                // what the last one read, and the next takes whatever is there. A list that grew is taken at once)
                if (Readings.Count > 0 && rCount < Readings.Count && !shortHeld)
                {
                    shortHeld = true;
                    Note("catalog: HWiNFO counted " + rCount + " readings for a moment (" + Readings.Count + " before): kept as it was, the next poll decides");
                    return;
                }
                shortHeld = false;
                if (sbuf.Length != sLen) sbuf = new byte[sLen];
                if (rbuf.Length != rLen) rbuf = new byte[rLen];
                // (both inside the mapping, checked above. In one piece: ReadArray goes byte by byte, half a ms a second)
                long at = acc.SafeMemoryMappedViewHandle.DangerousGetHandle().ToInt64();
                Marshal.Copy(new IntPtr(at + sOfs), sbuf, 0, (int)sLen);
                Marshal.Copy(new IntPtr(at + rOfs), rbuf, 0, (int)rLen);
                // HWiNFO's own polling period (newer versions write it after the header): a long one isn't a stall
                long period = sOfs >= 48 && rOfs >= 48 ? acc.ReadUInt32(44) : 0;

                // which sensors and readings exist, by id: a change means a new catalog; names are re-read every
                // 30 s too (a rename in HWiNFO changes no id)
                ulong h = 14695981039346656037UL;
                for (int i = 0; i < sCount; i++) { h = Fnv(h, BitConverter.ToUInt32(sbuf, i * (int)sSize)); h = Fnv(h, BitConverter.ToUInt32(sbuf, i * (int)sSize + 4)); }
                for (int i = 0; i < rCount; i++) { int o = i * (int)rSize; h = Fnv(h, BitConverter.ToUInt32(rbuf, o)); h = Fnv(h, BitConverter.ToUInt32(rbuf, o + 4)); h = Fnv(h, BitConverter.ToUInt32(rbuf, o + 8)); }
                long now = Unix();
                if (h != idHash || Readings.Count != rCount || now - namesAt >= 30)
                {
                    idHash = h; namesAt = now;
                    BuildCatalog((int)sSize, (int)sCount, (int)rSize, (int)rCount);
                }
                Size((int)rCount);
                for (int i = 0; i < rCount; i++)
                {
                    int o = i * (int)rSize;
                    // (an infinite value, a division by zero in a custom sensor or a PresentMon reading with no frames, is
                    // no reading: kept, it would turn the page's messages and a game's report line into text that
                    // isn't JSON)
                    Values[i] = Fin(BitConverter.ToDouble(rbuf, o + 284)); Min[i] = Fin(BitConverter.ToDouble(rbuf, o + 292));
                    Max[i] = Fin(BitConverter.ToDouble(rbuf, o + 300)); Avg[i] = Fin(BitConverter.ToDouble(rbuf, o + 308));
                }
                PmProc = null;
                if (pmSensor >= 0 && pmSensor < sCount)
                {
                    var m = Regex.Match(SensorName(pmSensor, (int)sSize), @"\[(.+)\]\s*$");
                    if (m.Success) PmProc = m.Groups[1].Value;
                }
                Age = Math.Max(0, now - poll);
                Status = Age > Math.Max(15, 3 * Math.Min(period, 600000) / 1000) ? "stale" : "ok";
            }
        }
        catch (Exception) { Missing(); }
    }
    void Missing() { Status = "missing"; shortHeld = false; }   // (no readings this poll)

    static ulong Fnv(ulong h, uint v) { for (int k = 0; k < 4; k++) { h ^= (v >> (k * 8)) & 0xff; h *= 1099511628211UL; } return h; }

    // a NUL-terminated string field; newer HWiNFO also writes UTF-8 copies (sensor element 392+ bytes, reading 460+)
    static string Str(byte[] b, int at, int len, Encoding enc)
    {
        int end = at; while (end < at + len && b[end] != 0) end++;
        return enc.GetString(b, at, end - at).Trim();
    }

    int pmSensor = -1;
    string SensorName(int i, int sSize)
    {
        int o = i * sSize;
        string name = sSize >= 392 ? Str(sbuf, o + 264, 128, Encoding.UTF8) : "";
        if (name.Length == 0) name = Str(sbuf, o + 136, 128, Ansi);
        if (name.Length == 0) name = Str(sbuf, o + 8, 128, Ansi);
        return name;
    }

    void BuildCatalog(int sSize, int sCount, int rSize, int rCount)
    {
        var sens = new List<Sensor>(sCount);
        pmSensor = -1;
        for (int i = 0; i < sCount; i++)
        {
            int o = i * sSize;
            string name = SensorName(i, sSize);
            // PresentMon is named after the process it follows ("PresentMon [game.exe]") and that changes every few
            // seconds; the catalog keeps the plain name, the process goes to PmProc on every poll
            if (name.StartsWith("PresentMon")) { if (pmSensor < 0) pmSensor = i; name = Regex.Replace(name, @"\s*\[[^\]]*\]\s*$", ""); }
            string own = Regex.Replace(Str(sbuf, o + 8, 128, Ansi), @"^(PresentMon.*?)\s*\[[^\]]*\]\s*$", "$1");
            sens.Add(new Sensor { Key = BitConverter.ToUInt32(sbuf, o).ToString("x8") + "." + BitConverter.ToUInt32(sbuf, o + 4), Name = name, Orig = own });
        }
        var reads = new List<Reading>(rCount);
        var seen = new HashSet<string>();
        for (int i = 0; i < rCount; i++)
        {
            int o = i * rSize;
            int si = (int)BitConverter.ToUInt32(rbuf, o + 4);
            string label = rSize >= 444 ? Str(rbuf, o + 316, 128, Encoding.UTF8) : "";
            if (label.Length == 0) label = Str(rbuf, o + 140, 128, Ansi);
            string orig = Str(rbuf, o + 12, 128, Ansi);   // HWiNFO's own name; the label above may be the user's
            if (label.Length == 0) label = orig;
            string unit = rSize >= 460 ? Str(rbuf, o + 444, 16, Encoding.UTF8) : Str(rbuf, o + 268, 16, Ansi);
            bool known = si >= 0 && si < sens.Count;
            string key = (known ? sens[si].Key : "unknown.0") + "/" + BitConverter.ToUInt32(rbuf, o + 8).ToString("x8");
            if (!seen.Add(key)) key += "~" + i;   // two readings with one id would share a history; keep them apart
            reads.Add(new Reading { Key = key, Label = label, Orig = orig, Unit = unit, Sensor = known ? si : -1, Type = (int)BitConverter.ToUInt32(rbuf, o) });
        }
        if (!Same(sens, reads))
        {
            // (one line in the log per catalog that changed, the first one at the start too: how often HWiNFO's list changes)
            int was = Readings.Count, wasS = Sensors.Count;
            Sensors = sens; Readings = reads; Version++;
            Note("catalog: " + reads.Count + " readings in " + sens.Count + " sensors" + (was > 0 ? " (" + was + " in " + wasS + " before)" : ""));
        }
    }

    bool Same(List<Sensor> s, List<Reading> r)
    {
        if (s.Count != Sensors.Count || r.Count != Readings.Count) return false;
        for (int i = 0; i < s.Count; i++) if (s[i].Key != Sensors[i].Key || s[i].Name != Sensors[i].Name) return false;
        for (int i = 0; i < r.Count; i++)
            if (r[i].Key != Readings[i].Key || r[i].Label != Readings[i].Label || r[i].Unit != Readings[i].Unit || r[i].Sensor != Readings[i].Sensor) return false;
        return true;
    }
}
