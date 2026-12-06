using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

// processes, read without opening them (works for anti-cheat protected games too)
static class Procs
{
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern uint QueryDosDevice(string dev, StringBuilder target, int max);
    [DllImport("ntdll.dll")] static extern int NtQuerySystemInformation(int cls, IntPtr info, int len, out int ret);

    public static Dictionary<string, string> Devices()   // \Device\HarddiskVolume3 -> C:
    {
        var d = new Dictionary<string, string>(); var sb = new StringBuilder(260);
        for (char c = 'A'; c <= 'Z'; c++) if (QueryDosDevice(c + ":", sb, sb.Capacity) > 0) d[sb.ToString()] = c + ":";
        return d;
    }
    public static int Foreground() { int fg = 0; try { GetWindowThreadProcessId(GetForegroundWindow(), out fg); } catch { } return fg; }
    // the running processes' ids only (Process.GetProcesses builds an object per process and per thread, thousands
    // every 3 s, only for the ids)
    [DllImport("kernel32.dll")] static extern bool K32EnumProcesses([Out] int[] ids, int size, out int needed);
    static int[] pidBuf = new int[2048];
    public static int[] Pids()
    {
        for (int tries = 0; tries < 6; tries++)
        {
            int need;
            if (!K32EnumProcesses(pidBuf, pidBuf.Length * 4, out need)) break;
            if (need < pidBuf.Length * 4) { var r = new int[need / 4]; Array.Copy(pidBuf, r, r.Length); return r; }
            pidBuf = new int[pidBuf.Length * 2];   // (full: maybe more of them)
        }
        try { return Process.GetProcesses().Select(p => { int id = p.Id; p.Dispose(); return id; }).ToArray(); } catch { return new int[0]; }
    }
    public static string ImagePath(int pid, Dictionary<string, string> devices)
    {
        IntPtr buf = Marshal.AllocHGlobal(1024), info = Marshal.AllocHGlobal(24);
        try
        {
            Marshal.WriteIntPtr(info, 0, new IntPtr(pid)); Marshal.WriteInt16(info, 8, 0); Marshal.WriteInt16(info, 10, 1024); Marshal.WriteIntPtr(info, 16, buf);
            int ret;
            if (NtQuerySystemInformation(88 /*SystemProcessIdInformation*/, info, 24, out ret) != 0) return null;
            string nt = Marshal.PtrToStringUni(buf, Marshal.ReadInt16(info, 8) / 2);
            foreach (var d in devices) if (nt.StartsWith(d.Key + "\\", StringComparison.OrdinalIgnoreCase)) return d.Value + nt.Substring(d.Key.Length);
            return null;
        }
        catch { return null; }
        finally { Marshal.FreeHGlobal(buf); Marshal.FreeHGlobal(info); }
    }
}
