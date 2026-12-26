using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

// the main window, continued: Task Manager, a popup. The readings and the actions on processes run on TaskFeed's
// own thread; while nobody looks at the tab the programs are still recorded, a look every 5 s, as the other cells are. Messages "tk..." both ways (page\js\tasks.js)
partial class DeckForm
{
    TaskFeed tasks; bool tkOn, tkCalm, tkHidden, tkKey, tkKeyHas; int tkKeyTry; Dictionary<string, object> tkView;
    [DllImport("user32.dll", SetLastError = true)] static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint vk);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
    const int TasksKey = 0x5441;
    void PostRaw(string j) { try { BeginInvoke((Action)(() => { try { if (pageReady) wv.CoreWebView2.PostWebMessageAsJson(j); } catch { } })); } catch { } }
    static string S(Dictionary<string, object> m, string k) { object o; return m.TryGetValue(k, out o) ? o as string : null; }
    static int I(Dictionary<string, object> m, string k) { object o; return m.TryGetValue(k, out o) && o != null ? Convert.ToInt32(o, System.Globalization.CultureInfo.InvariantCulture) : 0; }
    static bool B(Dictionary<string, object> m, string k) { object o; return m.TryGetValue(k, out o) && true.Equals(o); }
    static List<int> Ints(Dictionary<string, object> m, string k) { object o; var l = m.TryGetValue(k, out o) ? o as System.Collections.IEnumerable : null; return l == null || o is string ? new List<int>() : l.Cast<object>().Select(x => Convert.ToInt32(x)).ToList(); }

    // the window's own second: no looks while it is hidden, fewer while nobody is in front of it
    void TasksTick(bool showing)
    {
        if (tkKey && !tkKeyHas && ++tkKeyTry % 5 == 0) TasksKeyOn(false);   // (another program had it: again until it is free)
        if (tasks == null || tkView == null) return;
        if (showing == tkHidden) { tkHidden = !showing; TasksView(true); if (showing && tkOn && S(tkView, "tab") == "services") tasks.Ask(TaskServiceList); }
        bool c = gameFront || GetForegroundWindow() != Handle; if (c != tkCalm) { tkCalm = c; tasks.Calm(c); }
    }
    void TasksView(bool fresh)
    {
        var m = tkView; tasks.View(tkOn && !tkHidden, S(m, "tab") ?? "programs", B(m, "flat"), B(m, "vram"), m.ContainsKey("speed") ? I(m, "speed") : 1000, Ints(m, "open"), I(m, "sel"), I(m, "selPid"), fresh);
    }
    void TasksStop() { if (tasks != null) tasks.Stop(); if (IsHandleCreated) Try(() => UnregisterHotKey(Handle, TasksKey)); }
    void TasksHotkey(bool on)
    {
        if (tkKeyHas) UnregisterHotKey(Handle, TasksKey); tkKeyHas = false; tkKey = on && !fake; if (tkKey) TasksKeyOn(true);
    }
    // (Ctrl+Shift+Esc is Windows' own: it lets no program have it. A test copy takes Ctrl+Alt+F22, so his own keeps Esc)
    void TasksKeyOn(bool say)
    {
        tkKeyHas = RegisterHotKey(Handle, TasksKey, 1 | 2 | 0x4000, Brand.NoActions ? 0x85u : 0x1Bu);
        if (tkKeyHas) { if (!say) Log("task manager: Ctrl+Alt+Esc is free again, taken"); } else if (say) { Log("task manager: Ctrl+Alt+Esc not taken, error " + Marshal.GetLastWin32Error()); Toast("Another program uses Ctrl+Alt+Esc"); }
    }
    // (pressed while it is in front already: the page goes back to the view under it)
    void TasksOpen() { bool front = Visible && !IsIconic(Handle) && GetForegroundWindow() == Handle; Log("task manager: opened by the shortcut" + (front ? ", in front already" : "")); ShowWin(); var m = Msg("tkOpen"); m["front"] = front; Post(m); }

    void TasksMsg(string t, Dictionary<string, object> m)
    {
        if (tasks == null) { TaskActs.Only = fake || Brand.NoActions; tasks = new TaskFeed(PostRaw, Log); }
        switch (t)
        {
            case "tkView": tkView = m; tkOn = B(m, "on"); tkCalm = false; tkHidden = !(Visible && !IsIconic(Handle)); tasks.Calm(false); TasksView(B(m, "fresh")); break;
            case "tkSet": if (TopMost != B(m, "top")) KeepFocus(() => TopMost = B(m, "top")); if (B(m, "key") != tkKey) TasksHotkey(B(m, "key")); break;
            case "tkHist": tasks.History(Ints(m, "ids")); break;
            case "tkInfo": tasks.Ask(() => TaskInfo(m)); break;
            case "tkEnd": case "tkRestart": case "tkDo": TaskTry(() => TaskDo(t, m)); break;
            case "tkFolder": TaskTry(() => { var p = TaskMain(m); string f = S(m, "path") ?? (p == null || p.Id == null ? null : p.Id.Path); if (!TaskActs.Folder(f)) Said("Windows keeps its folder to itself"); }); break;
            case "tkProps": { IntPtr h = Handle; TaskTry(() => { var p = TaskMain(m); int e; if (p == null || p.Id == null || p.Id.Path == null || !TaskActs.Shell(p.Id.Path, "properties", null, null, h, false, out e)) Said("Windows shows no properties for it"); }); break; }
            case "tkSearch": { string q = S(m, "q") ?? ""; ThreadPool.QueueUserWorkItem(delegate { try { Process.Start(new ProcessStartInfo("https://www.google.com/search?q=" + Uri.EscapeDataString(q)) { UseShellExecute = true }); } catch (Exception ex) { Log("task manager search: " + ex.Message); Said("Windows didn't open the browser"); } }); break; }
            case "tkRun": { IntPtr h = Handle; string line = S(m, "line"); bool adm = B(m, "admin"); ThreadPool.QueueUserWorkItem(delegate { string e = TaskActs.Run(line, adm, h); var r = Msg("tkRan"); r["bad"] = e; r["line"] = line; BeginInvoke((Action)(() => Post(r))); }); break; }
            case "tkStartup": tasks.Ask(TaskStartupList); break;
            case "tkStartupSet": tasks.Ask(() => TaskStartupSet(m)); break;
            case "tkServices": if (!tkHidden) tasks.Ask(TaskServiceList); break;   // (asked every 5 s; back in sight it is asked at once)
            case "tkService": TaskAdmin("svc " + S(m, "do") + " " + Elevated.Arg(S(m, "name")), ok => { if (ok != 0) Said(ok < 0 ? null : "Windows didn't " + S(m, "do") + " " + S(m, "title")); tasks.Ask(TaskServiceList); }); break;
            case "tkServiceAsk": { var o = Msg("tkServiceAsk"); o["do"] = S(m, "do"); o["name"] = S(m, "name"); o["title"] = S(m, "title"); tasks.Ask(() => { o["with"] = TaskServices.Needing(S(m, "name")).ToArray(); BeginInvoke((Action)(() => Post(o))); }); break; }
            case "tkUser": TaskTry(() => { if (!TaskUsers.Leave(I(m, "id"), B(m, "off"))) Said(TaskActs.Only ? "Test copy: nobody is signed out" : "Windows didn't allow it"); }); break;
        }
    }
    // (what he asked for and Windows threw out: said, not only logged)
    void TaskTry(Action a) { tasks.Ask(() => { try { a(); } catch (Exception ex) { Log("task manager: " + ex.Message); Said("Windows didn't allow it"); } }); }
    void Said(string text) { if (text != null) BeginInvoke((Action)(() => Toast(text))); }

    // ---- on the reader's thread from here ----
    // (a pid Windows gave to another one since is not it: "made" says which)
    Proc TaskOne(Dictionary<string, object> m) { var p = tasks.Process(I(m, "pid")); return p == null || (I(m, "made") != 0 && I(m, "made") != TaskFeed.Unix(p.Created)) ? null : p; }
    Proc TaskMain(Dictionary<string, object> m) { if (I(m, "pid") != 0) return TaskOne(m); var a = tasks.Program(I(m, "id")); return a == null || a.Count == 0 ? null : a.Main; }
    // what a menu or an action is about: one process with all it started, or a program
    List<Proc> TaskProcs(Dictionary<string, object> m)
    {
        int pid = I(m, "pid"); if (pid == 0) return tasks.ProcsOf(I(m, "id")); var top = TaskOne(m); var r = new List<Proc>(); if (top == null) return r;
        r.Add(top); if (B(m, "one")) return r;
        for (int i = 0; i < r.Count; i++) foreach (var x in tasks.Reader.All.Values) if (x.Parent == r[i].Pid && x.Pid != 0 && x != r[i] && x.Created >= r[i].Created && x.App == top.App && !r.Contains(x)) r.Add(x);   // (inside its program: what a service host started are programs of their own)
        return r;
    }
    void TaskInfo(Dictionary<string, object> m)
    {
        var p = TaskMain(m); if (p == null) return; var b = new StringBuilder("{\"t\":\"tkInfo\",\"id\":").Append(I(m, "id")).Append(",\"pid\":").Append(I(m, "pid")).Append(",\"why\":"); TaskFeed.Str(b, S(m, "why")).Append(',');
        bool whole = I(m, "pid") == 0; int again = TaskActs.CanAgain(TaskProcs(m), p); if (!whole && again == 0 && p.App != null && p.App.Procs.Any(x => x.Pid == p.Parent && x.Created <= p.Created)) again = 2;   // (a part of a program)
        TaskActs.Info(b, p, whole, again); b.Append(",\"path\":"); TaskFeed.Str(b, p.Id == null ? null : p.Id.Path).Append('}'); PostRaw(b.ToString());
    }
    void TaskDo(string t, Dictionary<string, object> m)
    {
        if (tasks.Reader.All.Count == 0 && !B(m, "late")) { m["late"] = true; ThreadPool.QueueUserWorkItem(delegate { Thread.Sleep(2000); TaskTry(() => TaskDo(t, m)); }); return; }   // (a yes right after the window came back: it has to look first)
        var l = TaskProcs(m); string name = S(m, "name") ?? "It", what = S(m, "do"); bool adm = B(m, "admin"); if (l.Count == 0) { Said(name + " has already ended"); return; }
        int me; using (var q = Process.GetCurrentProcess()) me = q.Id;
        if (TaskActs.Core(l, I(m, "pid") == 0)) { Said("Windows can't run without it"); return; }
        if (t == "tkDo")
        {
            int v = I(m, "v"); ulong mask = 0; ulong.TryParse(S(m, "mask") ?? "", out mask); var need = new List<Proc>(); int bad = 0;
            if (what == "eco" && v != 0) foreach (var p in l) TaskActs.EcoWas(p);
            Func<Proc, int> f = p => what == "prio" ? TaskActs.Priority(p, v) : what == "eco" ? TaskActs.Eco(p, v != 0, TaskActs.EcoBack(p)) : TaskActs.Affinity(p, mask);
            foreach (var p in l) { int r = f(p); if (r == 2) need.Add(p); else if (r > 2) bad++; }
            if (need.Count == 0) { if (bad == l.Count) Said("Windows didn't change " + name); else TaskInfo(m); return; }
            if (!adm) { TaskAsk(m, true, false, 1, null); return; }
            TaskAdmin(what + " " + Pids(need) + " " + (what == "prio" ? v.ToString() : what == "eco" ? (v != 0 ? "on" : "off," + string.Join(",", need.Select(p => TaskActs.EcoBack(p).ToString()))) : mask.ToString()), ok => { if (ok > 0) Said("Windows didn't change " + name); tasks.Ask(() => TaskInfo(m)); }); return;
        }
        // End and Restart. Ending HW Deck itself is quitting it
        if (l.Any(p => p.Pid == me)) { if (t != "tkEnd") Said(name + " can't restart itself from here"); else if (!B(m, "sure")) TaskAsk(m, false, true, 1, null); else BeginInvoke((Action)FlushThenQuit); return; }
        string file = null, args = null, dir = null, app = null; bool run = false, back = t == "tkRestart"; var mp = TaskMain(m);
        if (back)
        {
            int can = TaskActs.CanAgain(l, mp); if (can == 0) TaskActs.Again(mp, out file, out args, out dir, out app, out run);
            if (file == null && app == null) { Said(can == 1 ? name + " runs in several copies, restart one of them" : name + " can't be started again from here"); return; }
        }
        // asked before anything ends, not halfway: a part of Windows, one that needs an administrator, several separate copies,
        // programs with a name of their own. A yes is for those very processes and what they have started since
        object of; if (B(m, "sure") && m.TryGetValue("of", out of) && of is System.Collections.IEnumerable)
        {
            var ok = new HashSet<string>(((System.Collections.IEnumerable)of).Cast<object>().Select(x => x + "")); var by = new Dictionary<int, Proc>(); foreach (var p in l) by[p.Pid] = p;
            Func<Proc, bool> his = p => { for (int d = 0; d < 64; d++) { if (ok.Contains(p.Pid + ":" + p.Created)) return true; Proc q; if (!by.TryGetValue(p.Parent, out q) || q == p || q.Created > p.Created) return false; p = q; } return false; };
            l = l.Where(his).ToList(); if (l.Count == 0) { Said(name + " has already ended"); return; }
        }
        int copies; List<string> also; var prog = I(m, "pid") == 0 ? tasks.Program(I(m, "id")) : null; TaskActs.With(l, mp, prog != null ? prog.Name : mp == null || mp.Id == null ? name : mp.Id.Name, out copies, out also);
        bool need1 = !adm && l.Any(p => !TaskActs.CanEnd(p.Pid, p.Created)); if (need1 || B(m, "ask") || (!B(m, "sure") && (copies > 1 || also.Count > 0))) { m["of"] = l.Select(p => p.Pid + ":" + p.Created).ToArray(); TaskAsk(m, need1, false, copies, also); return; }
        // the ones that need an administrator first: after a No in Windows' question nothing has ended
        var hard = l.Where(p => !TaskActs.CanEnd(p.Pid, p.Created)).ToList();
        Action<int> rest = r =>
        {
            int gone = r == 0 ? hard.Count : 0, no = r > 0 ? 1 : 0; foreach (var p in l) { if (hard.Contains(p)) continue; int e = TaskActs.End(p.Pid, p.Created, p.Name); if (e > 1) no++; else gone++; }
            if (gone == 0) { Said(TaskActs.Only ? "Test copy: nothing is ended" : "Windows didn't end " + name); tasks.Now(); return; }
            bool again = back; if (back) { for (int i = 0; i < 40 && !TaskActs.Gone(mp); i++) Thread.Sleep(100); again = TaskActs.Gone(mp); }   // (still there: a second copy helps nobody)
            if (back && !again) { Said(name + " is still closing, so it wasn't started again"); tasks.Now(); return; }
            if (again) try { TaskActs.StartAgain(file, args, dir, app, run); } catch (Exception ex) { Log("task manager restart: " + ex.Message); Said(name + " ended, but didn't start again"); tasks.Now(); return; }
            if (no > 0) Said("Windows kept a part of " + name); else { var o = Msg("tkEnded"); o["id"] = I(m, "id"); o["pid"] = I(m, "pid"); o["name"] = name; o["again"] = back; BeginInvoke((Action)(() => Post(o))); }
            tasks.Now();
        };
        if (hard.Count == 0) rest(-1); else TaskAdmin("end " + Pids(hard), r => { if (r >= 0) tasks.Ask(() => rest(r)); });
    }
    static string Pids(List<Proc> l) { return string.Join(",", l.Select(p => p.Pid + ":" + p.Created)); }
    void TaskAsk(Dictionary<string, object> m, bool adm, bool self, int copies, List<string> also) { var o = Msg("tkAsk"); o["m"] = m; o["admin"] = adm; o["self"] = self; o["copies"] = copies; o["also"] = also == null ? new string[0] : also.ToArray(); BeginInvoke((Action)(() => Post(o))); }
    // the one Windows prompt, for that one job: 0 done, -1 a No, else not done
    void TaskAdmin(string job, Action<int> then)
    {
        if (TaskActs.Only) { Said("Test copy: nothing is changed"); then(-1); return; }
        ThreadPool.QueueUserWorkItem(delegate
        {
            int r; try { using (var p = Elevated.Prompt("--admin-tasks " + job)) { p.WaitForExit(); r = p.ExitCode; } } catch (Exception ex) { r = Elevated.Declined(ex) ? -1 : 4; if (r > 0) Log("task manager as admin: " + ex.Message); }
            try { then(r); } catch { }
        });
    }
    void TaskIcons(StringBuilder b, IEnumerable<string> keys) { b.Append(",\"icons\":{"); bool c = false; foreach (string k in keys.Where(x => x != null).Distinct()) { if (c) b.Append(','); c = true; TaskFeed.Str(b, k).Append(':'); TaskFeed.Str(b, TaskNames.Icons[k]); } b.Append('}'); }
    void TaskStartupList()
    {
        var l = TaskStartup.All(); var b = new StringBuilder("{\"t\":\"tkStartup\",\"rows\":["); bool c = false;
        foreach (var e in l) { if (c) b.Append(','); c = true; b.Append('['); TaskFeed.Str(b, e.Kind).Append(','); TaskFeed.Str(b, e.Key).Append(','); TaskFeed.Str(b, e.Name).Append(','); TaskFeed.Str(b, e.File).Append(','); TaskFeed.Str(b, e.Path).Append(','); TaskFeed.Str(b, e.Icon).Append(',').Append(e.All ? 1 : 0).Append(',').Append(e.On ? 1 : 0).Append(',').Append(e.Gone ? 1 : 0).Append(']'); }
        b.Append(']'); TaskIcons(b, l.Select(e => e.Icon)); PostRaw(b.Append('}').ToString());
    }
    void TaskStartupSet(Dictionary<string, object> m)
    {
        string kind = S(m, "kind"), key = S(m, "key"), name = S(m, "name"); bool on = B(m, "on");
        if (!B(m, "all")) { bool ok = false; if (TaskActs.Only) Said("Test copy: nothing is changed"); else { try { ok = TaskStartup.Mine(kind, key, on); } catch (Exception ex) { Log("task manager startup: " + ex.Message); } if (!ok) Said("Windows didn't change " + name); } TaskStartupList(); return; }   // (the list as it is puts the switch back)
        TaskAdmin("startup " + (on ? "on" : "off") + " " + kind + " " + Elevated.Arg(key), ok => { if (ok > 0) Said("Windows didn't change " + name); tasks.Ask(TaskStartupList); });
    }
    void TaskServiceList()
    {
        var b = new StringBuilder("{\"t\":\"tkServices\",\"rows\":["); bool c = false;
        foreach (var s in TaskServices.All().OrderBy(x => x.Title, StringComparer.CurrentCultureIgnoreCase)) { if (c) b.Append(','); c = true; b.Append('['); TaskFeed.Str(b, s.Name).Append(','); TaskFeed.Str(b, s.Title).Append(',').Append(s.State).Append(',').Append(s.Accepts & 1).Append(',').Append(s.Pid).Append(']'); }
        PostRaw(b.Append("]}").ToString());
    }
}
