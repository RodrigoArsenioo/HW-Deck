using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// the main window, continued: the window itself (moves, sizes, where it is kept, focus, Windows' messages)
partial class DeckForm
{
    int lastDrag; Point lastDragAt; bool dragArmed;
    void Win(string a, bool tell = false)
    {
        // (a copy that never takes the focus, a test's, goes down and comes back without being activated even for a moment)
        if (a == "min") { if (NoFocus) ShowWindow(Handle, 7 /*SW_SHOWMINNOACTIVE*/); else KeepFocus(() => WindowState = FormWindowState.Minimized); }
        else if (a == "max" && NoFocus && WindowState == FormWindowState.Minimized) ShowWindow(Handle, 4 /*SW_SHOWNOACTIVATE: back as it was*/);
        else if (a == "max" && NoFocus)
        {
            // (maximized or restored without being activated: restoring is SW_SHOWNOACTIVATE; maximizing has no such
            // command, so: down without activation, told to come back maximized, back without activation)
            if (WindowState == FormWindowState.Maximized) ShowWindow(Handle, 4 /*SW_SHOWNOACTIVATE*/);
            else
            {
                ShowWindow(Handle, 7 /*SW_SHOWMINNOACTIVE*/);
                var wp = new WINDOWPLACEMENT { length = Marshal.SizeOf(typeof(WINDOWPLACEMENT)) };
                if (GetWindowPlacement(Handle, ref wp)) { wp.flags |= 2 /*WPF_RESTORETOMAXIMIZED*/; wp.showCmd = 7; SetWindowPlacement(Handle, ref wp); }
                ShowWindow(Handle, 4 /*SW_SHOWNOACTIVATE*/);
            }
            SaveWin(true);
        }
        else if (a == "max") { KeepFocus(() => WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized); SaveWin(true); }
        else if (a == "close") HideToTray();
        else if ((a == "drag" || a != null && a.StartsWith("resize:")) && NoFocus) { if (a == "drag" && tell) DragEnd(false); }   // (only a real mouse moves a window: in a test's copy they'd activate it; a press there is a click)
        else if (a == "drag")
        {
            // a second press on the title bar within the double-click time: maximize or restore, as a caption does;
            // else Windows moves the window (a maximized one comes out of maximize as it is dragged)
            int now = Environment.TickCount; var at = Cursor.Position;
            bool dbl = dragArmed && now - lastDrag < SystemInformation.DoubleClickTime && Math.Abs(at.X - lastDragAt.X) <= SystemInformation.DoubleClickSize.Width && Math.Abs(at.Y - lastDragAt.Y) <= SystemInformation.DoubleClickSize.Height;
            dragArmed = !dbl; lastDrag = now; lastDragAt = at;
            if (dbl) { Win("max"); if (tell) DragEnd(true); }
            else if (ButtonDown())   // (a tap's mousedown comes after the finger is up: no move loop with nothing held)
            {
                // (tell: the page asked how it ends, a popup's dim over the title bar was pressed: moved, the popup
                // stays; let go where it was, the page closes the popup as a click on its dim does)
                var was = Bounds; var st = WindowState;
                ReleaseCapture(); SendMessage(Handle, WM_NCLBUTTONDOWN, 2, 0);
                if (tell) DragEnd(Bounds != was || WindowState != st);
            }
            else if (tell) DragEnd(false);
        }
        else if (a != null && a.StartsWith("resize:") && WindowState != FormWindowState.Maximized)
        {
            var map = new Dictionary<string, int> { { "l", 10 }, { "r", 11 }, { "t", 12 }, { "tl", 13 }, { "tr", 14 }, { "b", 15 }, { "bl", 16 }, { "br", 17 } };
            int ht;
            if (map.TryGetValue(a.Substring(7), out ht) && ButtonDown()) { ReleaseCapture(); SendMessage(Handle, WM_NCLBUTTONDOWN, ht, 0); }
        }
    }
    void DragEnd(bool moved) { var r = Msg("dragEnd"); r["moved"] = moved; Post(r); }   // (how a drag the page asked about ended: see Win)
    static bool ButtonDown() { return (Control.MouseButtons & (MouseButtons.Left | MouseButtons.Right)) != 0; }   // (either: swapped buttons)

    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct WINDOWPLACEMENT { public int length, flags, showCmd, minX, minY, maxX, maxY; public RECT normal; }
    [DllImport("user32.dll")] static extern bool GetWindowPlacement(IntPtr h, ref WINDOWPLACEMENT wp);
    [DllImport("user32.dll")] static extern bool SetWindowPlacement(IntPtr h, ref WINDOWPLACEMENT wp);
    [StructLayout(LayoutKind.Sequential)] struct APPBARDATA { public uint cbSize; public IntPtr hWnd; public uint uCallbackMessage; public uint uEdge; public RECT rc; public IntPtr lParam; }
    [DllImport("shell32.dll")] static extern IntPtr SHAppBarMessage(uint msg, ref APPBARDATA data);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hgt, uint flags);

    bool asleep, ending;                    // asleep: from PBT_APMSUSPEND to the wake; ending: Windows asked to end the session
    int sleptAt;

    // no native caption, but the resize frame stays: snapping, animations and maximize work like any window
    // the smallest the window goes, in its monitor's pixels: given in WM_GETMINMAXINFO, not by MinimumSize, whose setter
    // calls SetWindowPos without SWP_NOACTIVATE and so brings HW Deck to the front (at its start, or behind a game when
    // a monitor's scale changes)
    Size minTrack;
    const int MinWidth = 720, MinHeight = 480;   // the window's smallest size at 96 dpi (at most half the screen's work area)
    static Size MinTrackFor(int dpi, Rectangle wa) { return new Size(Math.Min(MinWidth * dpi / 96, wa.Width / 2), Math.Min(MinHeight * dpi / 96, wa.Height / 2)); }
    protected override void WndProc(ref Message m)
    {
        // Alt+F4, the taskbar's Close window: to the tray here, before WinForms notes the close as the user's (it keeps
        // that after a cancel, so a later WM_CLOSE from Task Manager or taskkill would hide it instead of quitting)
        // a WM_CLOSE gets here only from outside now (Task Manager, taskkill): a quit, so a launch meanwhile starts after it
        if (m.Msg == 0x0010 /*WM_CLOSE*/ && !exiting) exiting = true;
        if (m.Msg == 0x0112 /*WM_SYSCOMMAND*/ && ((int)m.WParam & 0xFFF0) == 0xF060 /*SC_CLOSE*/ && !exiting) { SaveWin(false, "the X, to the tray"); HideToTray(); return; }
        // a copy that never takes the focus (a test's) that still gets activated hands it straight back to the window that
        // was in front (otherFront, kept by the Tick)
        if (NoFocus && m.Msg == 0x0006 /*WM_ACTIVATE*/ && ((int)m.WParam & 0xFFFF) != 0 && otherFront != IntPtr.Zero && otherFront != Handle)
        { var w = otherFront; BeginInvoke((Action)(() => { if (GetForegroundWindow() == Handle) SetForegroundWindow(w); })); }
        if (m.Msg == 0x0312 /*WM_HOTKEY*/ && (int)m.WParam == TasksKey) { Try(TasksOpen); return; }
        if (m.Msg == 0x0024 /*WM_GETMINMAXINFO*/)
        {
            base.WndProc(ref m);
            if (!minTrack.IsEmpty && m.LParam != IntPtr.Zero) { Marshal.WriteInt32(m.LParam, 24, minTrack.Width); Marshal.WriteInt32(m.LParam, 28, minTrack.Height); }   // ptMinTrackSize
            return;
        }
        if (m.Msg == 0x0218 /*WM_POWERBROADCAST*/)
        {
            long pbt = m.WParam.ToInt64();
            // going to sleep: open episodes end here, not after the wake with the whole sleep in them
            if (pbt == 4 /*PBT_APMSUSPEND*/ && !asleep) { asleep = true; sleptAt = Environment.TickCount; alerts.Mark("PC going to sleep"); WriteAlerts(); Try(SaveData); FlushPage(); if (phones != null) Try(() => phones.Sleep(true)); }   // (a power cut while asleep loses nothing)
            else if (pbt == 0x12 /*PBT_APMRESUMEAUTOMATIC*/ || pbt == 7 /*PBT_APMRESUMESUSPEND*/) { asleep = false; if (phones != null) phones.Sleep(false); }
            else if (pbt == 0x8013 /*PBT_POWERSETTINGCHANGE*/ && m.LParam != IntPtr.Zero) ExtPowerSetting(m.LParam);
        }
        else if (m.Msg == 0x11 /*WM_QUERYENDSESSION*/) { ending = true; FlushPage(); }   // (the page's waiting saves now)
        // minimized: the next tick that finds it on screen says so (shown), even after a minimize too short for any
        // tick to have seen
        // (and when it hid, as the tick does for the tray: the restore sends only the seconds missed)
        else if (m.Msg == 0x05 /*WM_SIZE*/ && m.WParam.ToInt64() == 1 /*SIZE_MINIMIZED*/) { if (wasShowing) hiddenAt = Source.Unix(); wasShowing = false; }
        else if (m.Msg == 0x05 && slim && Visible) SlimPage(false);   // (back from the taskbar: at once, not at the next tick)
        else if (m.Msg == 0x16 /*WM_ENDSESSION*/)
        {
            if (m.WParam != IntPtr.Zero) { tray.Visible = false; EndMark(); exiting = true; BeginInvoke((Action)Application.Exit); }   // the session ends (or an installer asked): quit
            else ending = false;   // another app cancelled it: carry on
        }
        if (m.Msg == 0x02E0 /*WM_DPICHANGED*/)
        {
            // another monitor, another scale: take the size Windows suggests and a minimum in that monitor's pixels
            int dpi = (int)(m.WParam.ToInt64() & 0xFFFF);
            var r = (RECT)Marshal.PtrToStructure(m.LParam, typeof(RECT));
            var wa = Screen.FromRectangle(Rectangle.FromLTRB(r.L, r.T, r.R, r.B)).WorkingArea;
            minTrack = MinTrackFor(dpi, wa);
            SetWindowPos(Handle, IntPtr.Zero, r.L, r.T, r.R - r.L, r.B - r.T, 0x0004 /*NOZORDER*/ | 0x0010 /*NOACTIVATE*/);
            BeginInvoke((Action)FitToScreen);
            m.Result = IntPtr.Zero;
            return;
        }
        // a restore: maximized or minimized at the last of these, neither now, in Windows' word (WinForms' WindowState
        // already says normal by then; see SetBoundsCore)
        if (m.Msg == 0x0047 /*WM_WINDOWPOSCHANGED*/)
        {
            bool minMax = IsZoomed(m.HWnd) || IsIconic(m.HWnd), restore = wasMinMax && !minMax;
            wasMinMax = minMax;
            RECT w;
            if (restore && GetWindowRect(m.HWnd, out w) && w.R > w.L && w.B > w.T)
            {
                restoring = Rectangle.FromLTRB(w.L, w.T, w.R, w.B);
                try { base.WndProc(ref m); } finally { restoring = Rectangle.Empty; }
                return;
            }
        }
        if (m.Msg == 0x83 /*WM_NCCALCSIZE*/ && m.WParam != IntPtr.Zero)
        {
            RECT before = (RECT)Marshal.PtrToStructure(m.LParam, typeof(RECT));
            base.WndProc(ref m);
            RECT after = (RECT)Marshal.PtrToStructure(m.LParam, typeof(RECT));
            int frame = 8;
            try { uint dpi = GetDpiForWindow(Handle); if (dpi > 0) frame = GetSystemMetricsForDpi(33, dpi) + GetSystemMetricsForDpi(92, dpi); } catch { }
            // maximized, the window reaches past the screen by its frame: the page starts at the screen's top. Asked of
            // Windows (IsZoomed), not of WindowState: maximizing from the title bar or the button calls this before
            // WindowState says so, and the top of the page went under the screen's edge (only a start from the tray
            // got it right)
            after.T = IsZoomed(m.HWnd) ? before.T + frame : before.T;
            if (IsZoomed(m.HWnd))
                try
                {
                    // an auto-hide taskbar on an edge of this screen comes up when the pointer reaches that edge: a
                    // window covering all of it would never let it, so that edge keeps 2 px free
                    var mb = Screen.FromRectangle(Rectangle.FromLTRB(before.L, before.T, before.R, before.B)).Bounds;   // (where it goes: moving to another screen, the window is still on the old one)
                    for (uint edge = 0; edge < 4; edge++)
                    {
                        var ab = new APPBARDATA { cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA)), uEdge = edge, rc = new RECT { L = mb.Left, T = mb.Top, R = mb.Right, B = mb.Bottom } };
                        if (SHAppBarMessage(0x0B /*ABM_GETAUTOHIDEBAREX*/, ref ab) == IntPtr.Zero) continue;
                        if (edge == 0) after.L = Math.Max(after.L, mb.Left + 2); else if (edge == 1) after.T = Math.Max(after.T, mb.Top + 2);
                        else if (edge == 2) after.R = Math.Min(after.R, mb.Right - 2); else after.B = Math.Min(after.B, mb.Bottom - 2);
                    }
                }
                catch { }
            Marshal.StructureToPtr(after, m.LParam, false);
            m.Result = IntPtr.Zero;
            return;
        }
        base.WndProc(ref m);
    }
    // back from maximized or minimized, the window keeps the place Windows restores it to. WinForms keeps its own: the
    // client size from when it left normal, made into a window size with a native caption (the caption is the page's,
    // WM_NCCALCSIZE above), so each un-maximize or restore from the taskbar would make the window a caption taller (65
    // px at 225%). It puts that back through SetBoundsCore while it handles
    // the WM_WINDOWPOSCHANGED of the restore (a non-virtual SizeFromClientSize, so that can't be the hook): then,
    // Windows' place
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    Rectangle restoring; bool wasMinMax;
    protected override void SetBoundsCore(int x, int y, int width, int height, BoundsSpecified specified)
    {
        if (!restoring.IsEmpty) { x = restoring.X; y = restoring.Y; width = restoring.Width; height = restoring.Height; }
        base.SetBoundsCore(x, y, width, height, specified);
    }

    // a window bigger than its screen's work area (another screen's scale, a smaller second screen, a size saved on another
    // monitor) comes back inside it, never under the taskbar
    // (a monitor change in the middle of a drag waits for the drag to end: the window still straddles both screens)
    bool moving, fitAfterMove;
    Rectangle movedFrom;
    void FitToScreen()
    {
        try
        {
            if (WindowState != FormWindowState.Normal || !IsHandleCreated) return;
            if (moving) { fitAfterMove = true; return; }
            // what shows: Bounds also holds the invisible resize borders (left, right, bottom), which may sit off the
            // work area (a window snapped to an edge)
            var wa = Screen.FromHandle(Handle).WorkingArea; var b = Bounds; var v = b;
            RECT e; if (DwmGetWindowAttribute(Handle, 9 /*DWMWA_EXTENDED_FRAME_BOUNDS*/, out e, Marshal.SizeOf(typeof(RECT))) == 0 && e.R > e.L && e.B > e.T) v = Rectangle.FromLTRB(e.L, e.T, e.R, e.B);
            int l = v.Left - b.Left, t = v.Top - b.Top, r = b.Right - v.Right, bo = b.Bottom - v.Bottom;
            int w = Math.Min(v.Width, wa.Width), h = Math.Min(v.Height, wa.Height);   // only what sticks out: a window that fits stays as it is
            int x = Math.Max(wa.Left, Math.Min(v.Left, wa.Right - w)), y = Math.Max(wa.Top, Math.Min(v.Top, wa.Bottom - h));
            if (w != v.Width || h != v.Height || x != v.Left || y != v.Top) Bounds = new Rectangle(x - l, y - t, w + l + r, h + t + bo);
        }
        catch { }
    }
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
    string WinPath { get { return P("window.json"); } }
    // the saved place on a screen that isn't there (a TV that is off, a monitor unplugged): the window shows elsewhere
    // meanwhile, window.json keeps the place, and the window goes back once that screen is (WinBack); moving or resizing
    // it yourself (mine) makes where it is the saved place
    Rectangle winSaved, winAway, normalAt;   // normalAt: where it was last neither maximized nor minimized (RestoreBounds misses moves made outside WinForms)
    bool winSavedMax, winAwayMax, winHome = true;   // winHome: at the last look the window was on its saved place
    void NoteNormal() { if (IsHandleCreated && !IsZoomed(Handle) && !IsIconic(Handle)) normalAt = Bounds; }   // (Windows' word: WindowState lags)
    void SaveWin(bool mine = false, string why = null)
    {
        try
        {
            if (mine) winAway = Rectangle.Empty;
            else { WinGone(); if (!winAway.IsEmpty) return; }   // (a save in the second its screen went: not the place Windows moved it to)
            var b = WindowState == FormWindowState.Normal ? Bounds : !normalAt.IsEmpty ? normalAt : RestoreBounds;
            bool max = WindowState == FormWindowState.Maximized || (WindowState == FormWindowState.Minimized && restoreMax);   // minimized from maximized comes back maximized
            var d = new Dictionary<string, object> { { "x", b.X }, { "y", b.Y }, { "w", b.Width }, { "h", b.Height }, { "max", max } };
            uint dpi = IsHandleCreated ? GetDpiForWindow(Handle) : 0;
            if (dpi > 0) d["dpi"] = (int)dpi;   // (the size is in that screen's pixels: shown on another scale, it is converted)
            Disk.Swap(WinPath, json.Serialize(d));   // (a cut write never empties it)
            // (each new size goes to app.log with what saved it, so a step that loses it shows)
            if (b != winSaved || max != winSavedMax) Log("window saved " + WinTxt(b, max) + (dpi > 0 ? " at " + dpi + " dpi" : "") + (mine ? ", moved or resized" : ", " + (why ?? (exiting ? "quitting" : ending ? "Windows ending the session" : Visible ? "closed or a change" : "to the tray"))));
            winSaved = b; winSavedMax = max;
        }
        catch { }
    }
    Rectangle winAsked;   // the place window.json gave it, for the log when Windows puts it elsewhere
    static string WinTxt(Rectangle b, bool max) { return b.Width + "x" + b.Height + " at " + b.X + "," + b.Y + (max ? " maximized" : ""); }
    void RestoreWin()
    {
        try
        {
            if (!File.Exists(WinPath)) return;
            var d = json.Deserialize<Dictionary<string, object>>(File.ReadAllText(WinPath));
            var r = new Rectangle(Convert.ToInt32(d["x"]), Convert.ToInt32(d["y"]), Convert.ToInt32(d["w"]), Convert.ToInt32(d["h"]));
            bool max = true.Equals(d["max"]);
            winSaved = r; winSavedMax = max;
            if (!OnAScreen(r))
            {
                // its screen isn't there: the saved size, in the middle of the screen under the mouse (in its pixels)
                winAway = r; winAwayMax = max;
                var sc = Screen.FromPoint(Cursor.Position);
                if (!OnAScreen(sc.Bounds)) sc = Screen.PrimaryScreen;
                var wa = sc.WorkingArea; var c = new RECT { L = wa.X + wa.Width / 2, T = wa.Y + wa.Height / 2, R = wa.X + wa.Width / 2 + 1, B = wa.Y + wa.Height / 2 + 1 };
                object was; uint dx, dy;
                double k = d.TryGetValue("dpi", out was) && Convert.ToInt32(was) > 0 && GetDpiForMonitor(MonitorFromRect(ref c, 2 /*NEAREST*/), 0, out dx, out dy) == 0 && dx > 0 ? (double)dx / Convert.ToInt32(was) : 1;
                int w = Math.Min((int)(r.Width * k), wa.Width), h = Math.Min((int)(r.Height * k), wa.Height);
                r = new Rectangle(wa.X + (wa.Width - w) / 2, wa.Y + (wa.Height - h) / 2, w, h);
            }
            minTrack = Size.Empty;   // HandleCreated sets the one for the monitor it is on
            StartPosition = FormStartPosition.Manual; Bounds = r; normalAt = r; winAsked = r;
            Log("window opens " + WinTxt(r, max) + (winAway.IsEmpty ? ", as saved" : ", saved " + WinTxt(winAway, max) + " on a screen that isn't there"));
            if (max && !NoFocus && winAway.IsEmpty) WindowState = FormWindowState.Maximized;   // (a maximized first show takes the focus; away, it maximizes once back there)
        }
        catch { }
    }
    [DllImport("user32.dll")] static extern IntPtr MonitorFromRect(ref RECT r, uint flags);
    [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr mon, int type, out uint x, out uint y);
    int goneFrom = -1, goneTo; DateTime goneAt;
    // a screen there now, asked of Windows each time (Screen keeps its list from the last display change it heard of)
    bool OnAScreen(Rectangle r)
    {
        var rc = new RECT { L = r.Left, T = r.Top, R = r.Right, B = r.Bottom };
        IntPtr m = MonitorFromRect(ref rc, 0 /*MONITOR_DEFAULTTONULL*/);
        if (m == IntPtr.Zero) return false;
        if (goneFrom < 0) return true;
        double t = (DateTime.UtcNow - goneAt).TotalSeconds;
        var p = new RECT { L = 0, T = 0, R = 1, B = 1 };
        return t < goneFrom || t >= goneTo || m == MonitorFromRect(ref p, 1 /*MONITOR_DEFAULTTOPRIMARY*/);
    }
    // the saved place's screen gone while the window was on it (Windows moves it elsewhere): that place is kept. A
    // window you moved off it some other way (keys) isn't brought back
    void WinGone()
    {
        if (!winAway.IsEmpty || winSaved.IsEmpty) return;
        if (OnAScreen(winSaved)) { winHome = (WindowState == FormWindowState.Normal ? Bounds : normalAt).IntersectsWith(winSaved); return; }
        if (winHome) { winAway = winSaved; winAwayMax = winSavedMax; }
    }
    // once a second, and as it opens from the tray: the saved place's screen back, the window goes there, never taking
    // the focus (a game may be in front)
    void WinBack()
    {
        if (winAway.IsEmpty) { WinGone(); return; }
        if (moving || !IsHandleCreated || !OnAScreen(winAway)) return;
        var r = winAway; bool max = winAwayMax;
        if (!Visible)
        {
            if (WindowState != FormWindowState.Normal) return;   // (in the tray maximized or minimized: once it shows)
            winAway = Rectangle.Empty; MoveTo(r);
            if (max) WindowState = FormWindowState.Maximized;   // (hidden: it opens that way)
        }
        else if (!max && WindowState == FormWindowState.Normal) { winAway = Rectangle.Empty; MoveTo(r); }
        else if (max && IsZoomed(Handle) && Screen.FromHandle(Handle).Bounds == Screen.FromRectangle(r).Bounds) { winAway = Rectangle.Empty; normalAt = r; }   // (back there already: Windows puts windows back too)
        else if (GetForegroundWindow() == Handle && !IsIconic(Handle))
        {
            winAway = Rectangle.Empty;   // (in front already: no focus to take)
            WindowState = FormWindowState.Normal; MoveTo(r);
            if (max) WindowState = FormWindowState.Maximized;
        }
        else
        {
            // maximized, or to be: the place set while minimized without activation, then back (as a test's copy maximizes)
            winAway = Rectangle.Empty; normalAt = r;
            bool wasMin = WindowState == FormWindowState.Minimized;
            if (!wasMin) ShowWindow(Handle, 7 /*SW_SHOWMINNOACTIVE*/);
            var wp = new WINDOWPLACEMENT { length = Marshal.SizeOf(typeof(WINDOWPLACEMENT)) };
            if (GetWindowPlacement(Handle, ref wp))
            {
                // (the restored place is in workspace coordinates: off by where that screen's work area starts)
                var sc = Screen.FromRectangle(r); int ox = sc.WorkingArea.X - sc.Bounds.X, oy = sc.WorkingArea.Y - sc.Bounds.Y;
                wp.normal = new RECT { L = r.Left - ox, T = r.Top - oy, R = r.Right - ox, B = r.Bottom - oy };
                wp.flags = max ? wp.flags | 2 /*WPF_RESTORETOMAXIMIZED*/ : wp.flags & ~2; wp.showCmd = 7;
                SetWindowPlacement(Handle, ref wp);
            }
            if (!wasMin) ShowWindow(Handle, 4 /*SW_SHOWNOACTIVATE*/);
        }
        SaveWin();
    }
    // (twice: the first move to a screen of another scale comes back at Windows' size for it, see WM_DPICHANGED; then
    // inside that screen, which may have come back at another size)
    void MoveTo(Rectangle r) { for (int i = 0; i < 2; i++) SetWindowPos(Handle, IntPtr.Zero, r.X, r.Y, r.Width, r.Height, 0x0004 /*NOZORDER*/ | 0x0010 /*NOACTIVATE*/); FitToScreen(); }

    // made-up data (tests, demos), or HWDECK_NOFOCUS=1 (a test copy on real data): opens without taking the focus from
    // whatever you are working in
    bool NoFocus { get { return fake || Environment.GetEnvironmentVariable("HWDECK_NOFOCUS") == "1"; } }
    protected override bool ShowWithoutActivation { get { return NoFocus; } }
    IntPtr focusAtStart;   // NoFocus: what had the focus when this copy started, given back if the first show took it
    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        if (focusAtStart != IntPtr.Zero && focusAtStart != Handle && GetForegroundWindow() == Handle) SetForegroundWindow(focusAtStart);
        focusAtStart = IntPtr.Zero;
    }
    protected override void SetVisibleCore(bool value)
    {
        if (startHidden) { startHidden = false; base.SetVisibleCore(false); if (!IsHandleCreated) CreateHandle(); return; }
        base.SetVisibleCore(value);
    }

    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    // a copy that keeps the focus (NoFocus): a window change that took it gives it back to whatever had it (once the
    // focus is ours, handing it back is allowed)
    void KeepFocus(Action a)
    {
        IntPtr was = NoFocus ? GetForegroundWindow() : IntPtr.Zero;
        a();
        if (was != IntPtr.Zero && was != Handle && GetForegroundWindow() == Handle) SetForegroundWindow(was);
    }
    public volatile bool showAsked;         // a second launch before this window existed
    public bool Quitting { get { return exiting; } }   // (a second launch's show signal isn't answered then)
    public void ShowWin()
    {
        if (!IsHandleCreated) { showAsked = true; return; }
        showAsked = false;
        Try(WinBack);   // (its saved place's screen back while it was in the tray: it opens there)
        SlimPage(false);
        Try(() => wv.Visible = true);
        // (a copy that never takes the focus comes back without being activated: a restore through WindowState activates,
        // SW_SHOWNOACTIVATE brings a minimized window back as it was, maximized or not)
        // (not Show(): for a form hidden while minimized or maximized it uses SW_SHOWMINIMIZED / SW_SHOWMAXIMIZED, which activate)
        // (SW_SHOWNOACTIVATE keeps a normal window's place under the others; minimized or maximized, SW_SHOWNA shows it as it was)
        if (NoFocus) { ShowWindow(Handle, WindowState == FormWindowState.Normal ? 4 /*SW_SHOWNOACTIVATE*/ : 8 /*SW_SHOWNA*/); if (IsIconic(Handle)) ShowWindow(Handle, 4); BeginInvoke((Action)FitToScreen); return; }
        Show();
        if (WindowState == FormWindowState.Minimized) WindowState = restoreMax ? FormWindowState.Maximized : FormWindowState.Normal;
        Activate(); SetForegroundWindow(Handle);
        BeginInvoke((Action)FitToScreen);   // (its monitor may be gone since it went to the tray)
    }
}
