using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Windows.Forms;

// diagnostics (HWDECK_TRACE=1 only): what the UI thread handles each second, how late the 250 ms timer and a probe
// posted every 50 ms from another thread run; written to trace.log in the data folder
static class UiTrace
{
    public static bool on; static Control ui; static string file;
    static readonly Stopwatch sw = Stopwatch.StartNew();
    static long lastTimer, maxTimerGap, maxProbe; static readonly Dictionary<int, int> counts = new Dictionary<int, int>();
    class Filter : IMessageFilter { public bool PreFilterMessage(ref Message m) { lock (counts) { int c; counts.TryGetValue(m.Msg, out c); counts[m.Msg] = c + 1; } return false; } }
    static System.Threading.Thread uiThread; static long probeSent = -1;
    public static void Start(Control c, string path)
    {
        on = true; ui = c; file = path; lastTimer = sw.ElapsedMilliseconds; uiThread = System.Threading.Thread.CurrentThread;
        Application.AddMessageFilter(new Filter());
        new System.Threading.Thread(() => {
            long lastLog = sw.ElapsedMilliseconds;
            while (true) {
                System.Threading.Thread.Sleep(50);
                long sent = sw.ElapsedMilliseconds;
                // a probe still waiting after 300 ms: the UI thread is stuck; write down where (once per stall)
                if (probeSent >= 0 && sent - probeSent > 300) {
                    probeSent = -2;
                    try {
#pragma warning disable 618
                        uiThread.Suspend(); string st;
                        try { st = new StackTrace(uiThread, false).ToString(); } finally { uiThread.Resume(); }
#pragma warning restore 618
                        File.AppendAllText(file, DateTime.Now.ToString("HH:mm:ss.fff") + " STUCK, UI thread stack:" + Environment.NewLine + st + Environment.NewLine);
                    } catch (Exception ex) { try { File.AppendAllText(file, "stack failed: " + ex.Message + Environment.NewLine); } catch { } }
                }
                if (probeSent == -1) { probeSent = sent; long ps = sent; try { ui.BeginInvoke((Action)(() => { long d = sw.ElapsedMilliseconds - ps; if (d > maxProbe) maxProbe = d; probeSent = -1; })); } catch { probeSent = -1; } }
                if (sent - lastLog >= 1000) {
                    lastLog = sent; string line;
                    lock (counts) { line = DateTime.Now.ToString("HH:mm:ss.fff") + " probe max " + maxProbe + " ms, timer gap max " + maxTimerGap + " ms, msgs " + string.Join(" ", counts.OrderByDescending(x => x.Value).Take(8).Select(x => "0x" + x.Key.ToString("X") + "=" + x.Value)); counts.Clear(); }
                    maxProbe = 0; maxTimerGap = 0;
                    try { File.AppendAllText(file, line + Environment.NewLine); } catch { }
                }
            }
        }) { IsBackground = true }.Start();
    }
    public static long Now() { return sw.ElapsedMilliseconds; }
    public static void Took(string what, long since) { if (!on) return; long d = sw.ElapsedMilliseconds - since; if (d >= 40) try { File.AppendAllText(file, DateTime.Now.ToString("HH:mm:ss.fff") + " SLOW " + what + " " + d + " ms" + Environment.NewLine); } catch { } }
    public static void TimerFired() { if (!on) return; long t = sw.ElapsedMilliseconds, d = t - lastTimer; lastTimer = t; if (d > maxTimerGap) maxTimerGap = d; }
}
