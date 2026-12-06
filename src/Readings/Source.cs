using System;
using System.Collections.Generic;

// the readings and their latest values; Min, Max and Avg are HWiNFO's own (since it started or was reset)
abstract class Source
{
    public string Status = "missing";      // ok | stale | missing
    public long Age;                        // seconds since HWiNFO last polled
    public List<Sensor> Sensors = new List<Sensor>();
    public List<Reading> Readings = new List<Reading>();
    public double[] Values = new double[0], Min = new double[0], Max = new double[0], Avg = new double[0];
    public int Version;                     // bumps whenever the catalog (which readings, their names) changes
    public string PmProc;                   // the process HWiNFO's PresentMon sensor follows right now (null: none)
    public Action<string> Note = delegate { };   // (for the app's log: a catalog that changed, see HwSource)
    public abstract void Poll();
    public static long Unix() { return DateTimeOffset.UtcNow.ToUnixTimeSeconds(); }
    protected void Size(int n)
    {
        if (Values.Length == n) return;
        Values = new double[n]; Min = new double[n]; Max = new double[n]; Avg = new double[n];
    }
}
