using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

// a GPU's 12V-2x6 (12VHPWR) power connector, when HWiNFO reports its pins ("GPU 12VHPWR Pin1 Current" ... and their
// Power): its most loaded pin as a reading of HW Deck's own (a pin is rated 9.5 A; a healthy connector at a 600 W limit
// peaks near 9.1 A a pin), and whether one pin carries 1.5x its share of the load, the early sign of a bad contact
// (judged from 15 A up: at idle a spread means nothing). Its cell draws the pins (kind "12v" in deck.js)
class Connector
{
    public const string Key = "hwdeck.0/12v";
    static readonly Regex PinA = new Regex(@"^GPU 12VHPWR Pin(\d+) Current$"), PinW = new Regex(@"^GPU 12VHPWR Pin(\d+) Power$"), PinV = new Regex(@"^GPU 12VHPWR Pin(\d+) Voltage$");
    int[] a = new int[0], w = new int[0];
    // for the page: the pins' current keys, then their power keys; and, where HWiNFO shares each pin's voltage, a third
    // list, the voltage key of each pin of the first list, null for a pin without one
    public object[] Keys = new object[0];
    public double Worst = double.NaN, Share;    // the most loaded pin (A); its load against the average
    public int Hot = -1;                        // which pin that is (from 0)
    public bool Lopsided;                       // a pin over 1.5x its share, at 15 A or more in all
    public double[] A = new double[0], W = new double[0];
    public bool Has { get { return a.Length >= 2; } }
    public void Find(Source src)
    {
        var ma = new SortedDictionary<int, int>(); var mw = new SortedDictionary<int, int>(); var mv = new Dictionary<int, int>();
        for (int i = 0; i < src.Readings.Count; i++)
        {
            var r = src.Readings[i]; Match m;
            if ((m = PinA.Match(r.Label)).Success || (!string.IsNullOrEmpty(r.Orig) && (m = PinA.Match(r.Orig)).Success)) { int k = int.Parse(m.Groups[1].Value); if (!ma.ContainsKey(k)) ma[k] = i; }
            else if ((m = PinW.Match(r.Label)).Success || (!string.IsNullOrEmpty(r.Orig) && (m = PinW.Match(r.Orig)).Success)) { int k = int.Parse(m.Groups[1].Value); if (!mw.ContainsKey(k)) mw[k] = i; }
            else if ((m = PinV.Match(r.Label)).Success || (!string.IsNullOrEmpty(r.Orig) && (m = PinV.Match(r.Orig)).Success)) { int k = int.Parse(m.Groups[1].Value); if (!mv.ContainsKey(k)) mv[k] = i; }
        }
        a = ma.Values.ToArray(); w = mw.Values.ToArray();
        var ka = a.Select(i => (object)src.Readings[i].Key).ToList(); var kw = w.Select(i => (object)src.Readings[i].Key).ToList();
        Keys = mv.Count == 0 ? new object[] { ka, kw } : new object[] { ka, kw, ma.Keys.Select(k => mv.ContainsKey(k) ? (object)src.Readings[mv[k]].Key : null).ToList() };
    }
    public void Poll(Source src)
    {
        Func<int, double> at = i => i < src.Values.Length ? src.Values[i] : double.NaN;
        A = a.Select(at).ToArray(); W = w.Select(at).ToArray();
        double max = double.NaN, tot = 0; int n = 0; Hot = -1;
        for (int i = 0; i < A.Length; i++) if (!double.IsNaN(A[i])) { tot += A[i]; n++; if (double.IsNaN(max) || A[i] > max) { max = A[i]; Hot = i; } }
        Worst = n > 0 ? max : double.NaN;
        Share = n > 0 && tot > 0 ? max / (tot / n) : 0;
        Lopsided = n >= 2 && tot >= 15 && Share >= 1.5;
    }
}
