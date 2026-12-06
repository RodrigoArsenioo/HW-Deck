using System;
using System.IO;

// a data file that can't be read is copied aside as <file>.bad-<time> before the app starts over with its defaults,
// so the next save never loses the user's data; never over an older copy
static class DataKeep
{
    public static void Bad(string path, Action<string> log)
    {
        try
        {
            if (path == null || !File.Exists(path)) return;
            string b = path + ".bad-" + Disk.FileStamp();
            if (File.Exists(b)) return;
            File.Copy(path, b, false);
            if (log != null) log("kept the unreadable " + Path.GetFileName(path) + " as " + Path.GetFileName(b));
        }
        catch { }
    }
}
