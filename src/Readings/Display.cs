using System;
using System.Runtime.InteropServices;

// the refresh rate of the screen the window in front is on (Hz; NaN: unknown), looked up at most every 5 s
static class Display
{
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct MONITORINFOEX { public int cbSize; public int l, t, r, b, wl, wt, wr, wb; public uint flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dev; }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFOEX mi);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct DEVMODE
    {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string name; public short specVer, drvVer, size, drvExtra; public int fields;
        public int posX, posY, orient, fixedOut; public short color, duplex, yRes, ttOpt, collate;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string form; public short logPixels; public int bits, w, h, flags, hz;
        public int icm, icmIntent, media, dither, res1, res2, panW, panH;
    }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplaySettings(string dev, int mode, ref DEVMODE dm);
    static double hz = double.NaN; static int at = int.MinValue;
    public static double FrontHz()
    {
        int n = Environment.TickCount;
        if (at != int.MinValue && unchecked(n - at) < 5000) return hz;
        at = n;
        try
        {
            var mi = new MONITORINFOEX { cbSize = Marshal.SizeOf(typeof(MONITORINFOEX)) };
            var dm = new DEVMODE { size = (short)Marshal.SizeOf(typeof(DEVMODE)) };
            IntPtr m = MonitorFromWindow(GetForegroundWindow(), 2 /*MONITOR_DEFAULTTONEAREST*/);
            hz = m != IntPtr.Zero && GetMonitorInfo(m, ref mi) && EnumDisplaySettings(mi.dev, -1 /*ENUM_CURRENT_SETTINGS*/, ref dm) && dm.hz > 1 ? dm.hz : double.NaN;
        }
        catch { hz = double.NaN; }
        return hz;
    }
}
