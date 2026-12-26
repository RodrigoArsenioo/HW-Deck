using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

// the Disk graph's past: what the PC's drives read and write while Tasks isn't open, from Windows' own count of each
// drive. Asked once every 6 s (a step of that graph), the last 15 minutes kept in memory only. Processes aren't looked at
static class TaskDisks
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern SafeFileHandle CreateFile(string name, uint access, uint share, IntPtr sec, uint how, uint flags, IntPtr t);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool DeviceIoControl(SafeFileHandle h, uint code, IntPtr a, int an, byte[] b, int bn, out int got, IntPtr o);
    const int Step = 6, Slots = 151, Most = 32;
    static readonly object gate = new object(); static readonly double[] v = new double[Slots]; static readonly long[] at = new long[Slots];
    static readonly Stopwatch clock = Stopwatch.StartNew(); static double wasAt; static long was = -1, asked = -1; static int look, busy;
    static readonly byte[] buf = new byte[88]; static readonly long[] had = new long[Most]; static readonly bool[] there = new bool[Most];

    // called once a second, looks in one of six, on another thread: a drive that hangs never holds the window
    public static void Tick(long now)
    {
        long s = now / Step; if (s == asked || Interlocked.Exchange(ref busy, 1) == 1) return; asked = s;
        ThreadPool.QueueUserWorkItem(delegate { try { Look(s); } catch { } finally { Interlocked.Exchange(ref busy, 0); } });
    }
    // (a step nobody was there for, a sleep, stays empty)
    static void Look(long s)
    {
        double t = clock.Elapsed.TotalSeconds, dt = t - wasAt, sum = 0; bool all = look++ % 10 == 0;   // (a drive plugged in is found within a minute)
        for (int i = 0; i < Most; i++)
        {
            if (!there[i] && !all) continue;
            long b = Bytes(i); if (b < 0) { there[i] = false; continue; }
            if (there[i] && b >= had[i]) sum += b - had[i]; there[i] = true; had[i] = b;
        }
        if (was >= 0 && s > was && s - was <= 5 && dt > 1 && dt < Step * 6) lock (gate) for (long k = was; k < s; k++) { v[k % Slots] = sum / dt; at[k % Slots] = k; }
        was = s; wasAt = t;
    }
    // what a drive has read and written since Windows started, -1 without that drive. No access to it is asked for, so
    // this needs no administrator and wakes no sleeping drive
    static long Bytes(int i)
    {
        using (var h = CreateFile("\\\\.\\PhysicalDrive" + i, 0, 3, IntPtr.Zero, 3, 0, IntPtr.Zero))
        {
            int got; if (h.IsInvalid || !DeviceIoControl(h, 0x70020, IntPtr.Zero, 0, buf, buf.Length, out got, IntPtr.Zero) || got < 16) return -1;   // IOCTL_DISK_PERFORMANCE
            return BitConverter.ToInt64(buf, 0) + BitConverter.ToInt64(buf, 8);
        }
    }
    // [the first step's number, then bytes a second per step, null where nothing was seen]
    public static void Json(StringBuilder b, long now)
    {
        long s = now / Step, from = s - Slots + 1; b.Append('[').Append(from);
        lock (gate) for (long k = from; k < s; k++) { b.Append(','); if (at[k % Slots] == k) b.Append((long)v[k % Slots]); else b.Append("null"); }
        b.Append(']');
    }
}
