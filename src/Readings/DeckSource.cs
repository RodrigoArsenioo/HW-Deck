using System;
using System.Collections.Generic;

// HWiNFO's readings (or the made-up ones) and after them the ones HW Deck works out itself, under a sensor of its
// own, so a cell, the history and the logs take them like any other. Their keys can't clash: HWiNFO's sensor ids
// are 8 hex digits
partial class DeckSource : Source
{
    public readonly Source Inner;
    public readonly Bottleneck Bneck = new Bottleneck();
    public readonly Connector Conn = new Connector();
    public Frames Frames;                                       // the game's own frames (null: not counted, see Frames)
    public double FakeHz = 240;                                 // (tests: the made-up screen's refresh rate)
    public const string GameTimeKey = "hwdeck.0/gtime";
    public Func<double> GameMin;                                // how long the game session has run, in minutes (NaN: no game)
    public readonly List<Extra> Extras = new List<Extra>();     // a build's own readings (see Extra), after HW Deck's
    int innerVersion = -1, extraVersion = -1, connAt = -1, framesAt = -1, gtAt = -1, netAt = -1; bool framesOn;
    int[] extraAt = new int[0];                                 // where each extra's readings start
    public DeckSource(Source inner) { Inner = inner; }
    // (a build's own readings under HW Deck's sensor, after the internet's; HW Deck has none, so these compile away)
    partial void ExtChanged(ref bool changed);                 // they came or went: the list is made again
    partial void ExtReset();                                   // the list made again: where they were is forgotten
    partial void ExtAdd();                                     // their readings, into the list
    partial void ExtCopy();                                    // their values, each poll
    public override void Poll()
    {
        Inner.Poll();
        foreach (var x in Extras) x.Poll();
        Status = Inner.Status; Age = Inner.Age; PmProc = Inner.PmProc;
        int ev = ExtrasVersion();
        bool fo = Frames != null && Frames.On, xc = false; ExtChanged(ref xc);
        if (Inner.Version != innerVersion || ev != extraVersion || fo != framesOn || xc)
        {
            innerVersion = Inner.Version; extraVersion = ev; framesOn = fo; ExtReset();
            Sensors = new List<Sensor>(Inner.Sensors); Readings = new List<Reading>(Inner.Readings);
            extraAt = new int[Extras.Count]; connAt = -1; framesAt = -1; gtAt = -1; netAt = -1;
            Conn.Find(Inner);
            // nothing from HWiNFO yet, nothing of its own either: the page's setup steps go by an empty catalog
            if (Readings.Count > 0)
            {
                Sensors.Add(new Sensor { Key = "hwdeck.0", Name = "HW Deck" });
                Readings.Add(new Reading { Key = Bottleneck.Key, Label = "Bottleneck", Unit = "", Sensor = Sensors.Count - 1, Type = 8 });
                if (Conn.Has) { connAt = Readings.Count; Readings.Add(new Reading { Key = Connector.Key, Label = "12V-2x6 connector", Unit = "A", Kind = "12v", Sensor = Sensors.Count - 1, Type = 4 }); }
                gtAt = Readings.Count;
                Readings.Add(new Reading { Key = GameTimeKey, Label = "Game time", Unit = "min", Sensor = Sensors.Count - 1, Type = 8 });
                if (fo)
                {
                    framesAt = Readings.Count;
                    Readings.Add(new Reading { Key = Frames.FpsKey, Label = "Game framerate", Unit = "FPS", Sensor = Sensors.Count - 1, Type = 8 });
                    Readings.Add(new Reading { Key = Frames.LowKey, Label = "Game framerate (1% low)", Unit = "FPS", Sensor = Sensors.Count - 1, Type = 8 });
                    Readings.Add(new Reading { Key = Frames.FtKey, Label = "Game frame time", Unit = "ms", Sensor = Sensors.Count - 1, Type = 8 });
                }
                // (the internet: download and upload now, Net)
                netAt = Readings.Count;
                Readings.Add(new Reading { Key = Net.DownKey, Label = "Download now", Unit = "Mbit/s", Kind = "net", Sensor = Sensors.Count - 1, Type = 8 });
                Readings.Add(new Reading { Key = Net.UpKey, Label = "Upload now", Unit = "Mbit/s", Sensor = Sensors.Count - 1, Type = 8 });
                ExtAdd();
                for (int j = 0; j < Extras.Count; j++)
                {
                    var x = Extras[j];
                    Sensors.Add(new Sensor { Key = x.Key, Name = x.Name });
                    extraAt[j] = Readings.Count;
                    foreach (var r in x.Readings) Readings.Add(new Reading { Key = r.Key, Label = r.Label, Unit = r.Unit ?? "", Kind = r.Kind, Sensor = Sensors.Count - 1, Type = r.Type });
                }
            }
            Bneck.Find(Inner);
            Version++;
        }
        int n = Inner.Readings.Count, m = Math.Min(n, Inner.Values.Length);
        Size(Readings.Count);
        Array.Copy(Inner.Values, Values, m); Array.Copy(Inner.Min, Min, m); Array.Copy(Inner.Max, Max, m); Array.Copy(Inner.Avg, Avg, m);
        for (int i = m; i < Values.Length; i++) { Values[i] = Min[i] = Max[i] = Avg[i] = double.NaN; }
        if (Values.Length > n) Values[n] = Bneck.Value;
        Conn.Poll(Inner);
        if (connAt >= 0 && connAt < Values.Length) Values[connAt] = Conn.Worst;
        CopyOwnValues();
        CopyExtras();
    }
    void CopyOwnValues()
    {
        if (gtAt >= 0 && gtAt < Values.Length) Values[gtAt] = GameMin != null ? GameMin() : double.NaN;
        if (netAt >= 0 && netAt + 1 < Values.Length) { Values[netAt] = Net.Down; Values[netAt + 1] = Net.Up; }
        ExtCopy();
        if (framesAt < 0 || framesAt + 2 >= Values.Length) return;
        Values[framesAt] = Frames.Fps; Values[framesAt + 1] = Frames.Low; Values[framesAt + 2] = Frames.Ft;
    }
    int ExtrasVersion() { int ev = Extras.Count; foreach (var x in Extras) ev = ev * 31 + x.Version; return ev; }   // (changes when an extra's readings do)
    void CopyExtras()
    {
        if (Values.Length <= Inner.Readings.Count) return;      // no HWiNFO yet: no extras either
        // an extra whose readings changed since the catalog was made (in its Second): nothing until the next Poll makes the
        // catalog again, rather than its new values on the old readings
        int ev = ExtrasVersion();
        if (ev != extraVersion) { if (extraAt.Length > 0) for (int i = extraAt[0]; i < Values.Length; i++) Values[i] = double.NaN; return; }
        for (int j = 0; j < Extras.Count && j < extraAt.Length; j++)
        {
            var x = Extras[j]; var v = x.Values;
            for (int i = 0; i < x.Readings.Count && extraAt[j] + i < Values.Length; i++) Values[extraAt[j] + i] = i < v.Length ? v[i] : double.NaN;
        }
    }
    // once a second, before the history takes its sample
    // pmGame: HWiNFO's PresentMon follows the game in front (its fps are the game's); front: the game is in front
    public int BlindNote;
    public void Second(bool game, bool pmGame = false, bool front = false)
    {
        try { Net.Tick(); } catch (Exception ex) { Net.Failed(ex); }   // (the internet's rate this second, and its speed test when one is due; a failure there never skips the rest of the second)
        if (!Net.Fake) TaskDisks.Tick(Source.Unix());   // (the drives' use, for Tasks' Disk graph)
        foreach (var x in Extras) x.Second();   // first: the bottleneck may go by a build's own measurements
        if (Frames != null) Frames.Second();   // (and by this second's pace of the game's frames)
        var fs = Inner as FakeSource;
        if (fs != null) Bneck.Second(Inner, game, fs.Steady(), fs.Counted, fs.Stable, FakeHz, pmGame ? Bneck.PmFps(Inner) : double.NaN);
        else
        {
            // (counted: its frames come in; a Vulkan or OpenGL game in front has none)
            bool counted = Frames != null && Frames.On && Frames.Seen;
            // (a game whose frames HW Deck doesn't count: HWiNFO's fps against the screen's refresh rate, for vsync)
            bool blind = game && !counted && pmGame;
            Bneck.Second(Inner, game, Frames != null ? Frames.Steady : null, counted, Frames != null && Frames.Stable, blind ? Display.FrontHz() : double.NaN, blind ? Bneck.PmFps(Inner) : double.NaN);
        }
        // (the page: in front and not counted, vsync can show when HWiNFO's fps are the game's (1), nothing can (2))
        BlindNote = !Bneck.Blind || !front ? 0 : pmGame && !double.IsNaN(Bneck.PmFps(Inner)) ? 1 : 2;
        if (Values.Length > Inner.Readings.Count) Values[Inner.Readings.Count] = Bneck.Value;
        CopyOwnValues();
        CopyExtras();
    }
}
