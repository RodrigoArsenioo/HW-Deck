using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;

// the logs and the files written whole. Swap: a temp file on the disk (flushed) before it replaces the old one, so a
// power cut leaves the old file or the new one, never an empty one. Append: lines at the end; a write that fails half
// way (a full disk) is cut back off, so the next try starts on a clean line
static class Disk
{
    static readonly Encoding Utf8 = new UTF8Encoding(false);
    public static void Swap(string path, string text, string backup = null)   // (backup: the old file kept under that name)
    {
        var b = Utf8.GetBytes(text);
        SwapWith(path, fs => fs.Write(b, 0, b.Length), backup);
    }
    // the same for a file written as it goes (the binary history files)
    public static void SwapWith(string path, Action<FileStream> write, string backup = null)
    {
        string tmp = path + ".tmp";
        using (var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 16)) { write(fs); fs.Flush(true); }
        if (File.Exists(path)) File.Replace(tmp, path, backup); else File.Move(tmp, path);
    }
    // a file another program holds for a moment (a sync or backup tool at logon) isn't damage: a few tries, 200 ms
    // apart; null: still held, or (missing) not there
    public static string ReadHeld(string p, int tries, out bool missing)
    {
        missing = false;
        for (int i = 0; i < tries; i++)
            try { return File.ReadAllText(p); }
            catch (FileNotFoundException) { missing = true; return null; }
            catch (DirectoryNotFoundException) { missing = true; return null; }
            catch (IOException) { if (i + 1 < tries) System.Threading.Thread.Sleep(200); }
            catch (UnauthorizedAccessException) { if (i + 1 < tries) System.Threading.Thread.Sleep(200); }
        return null;
    }
    public static string ReadHeld(string p, int tries = 5) { bool missing; return ReadHeld(p, tries, out missing); }
    // the time put on a file moved aside (x.json.bad-20261120-143012)
    public static string FileStamp() { return DateTime.Now.ToString("yyyyMMdd-HHmmss", System.Globalization.CultureInfo.InvariantCulture); }
    public static void SwapLines(string path, IEnumerable<string> lines) { Swap(path, string.Concat(lines.Select(l => l + "\r\n"))); }
    public static void Append(string path, string text)
    {
        using (var fs = new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.ReadWrite | FileShare.Delete, 1))   // (unbuffered: nothing left to write after a cut)
        {
            long at = fs.Seek(0, SeekOrigin.End);
            // a last line cut short (power lost or a blue screen right after a write) ends here first, so the new
            // text isn't glued to it and lost with it
            if (at > 0) { fs.Seek(at - 1, SeekOrigin.Begin); int e = fs.ReadByte(); if (e == '\r') text = "\n" + text; else if (e != '\n') text = "\r\n" + text; fs.Seek(at, SeekOrigin.Begin); }
            var b = Utf8.GetBytes(text);
            try { fs.Write(b, 0, b.Length); }
            catch { try { fs.SetLength(at); } catch { } throw; }
        }
    }
    public static void AppendLines(string path, IEnumerable<string> lines) { Append(path, string.Concat(lines.Select(l => l + "\r\n"))); }
}
