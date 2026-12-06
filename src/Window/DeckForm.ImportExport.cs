using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;

// the main window, continued: a slot to or from a file
partial class DeckForm
{
    // ---- a slot to or from a file, to move a layout to another PC ----
    void Export(object data, string name)
    {
        using (var d = new SaveFileDialog { Filter = "HW Deck layout (*.json)|*.json", FileName = (string.IsNullOrEmpty(name) ? "layout" : Regex.Replace(name, @"[\\/:*?""<>|]", "")) + ".hwdeck.json" })
        {
            if (d.ShowDialog(this) != DialogResult.OK) return;
            var r = Msg("toast");
            try { File.WriteAllText(d.FileName, json.Serialize(new Dictionary<string, object> { { "hwdeck", 1 }, { "slot", data } }), new UTF8Encoding(false)); r["text"] = "Exported to " + Path.GetFileName(d.FileName); }
            catch (Exception ex) { Log("export failed: " + ex.Message); r["text"] = "Couldn't export: " + ex.Message; }
            Post(r);
        }
    }
    void Import(int slot)
    {
        using (var d = new OpenFileDialog { Filter = "HW Deck layout (*.json)|*.json|All files|*.*" })
        {
            if (d.ShowDialog(this) != DialogResult.OK) return;
            var r = Msg("imported"); r["slot"] = slot;
            try
            {
                var o = json.DeserializeObject(File.ReadAllText(d.FileName)) as Dictionary<string, object>;
                r["data"] = o == null ? null : o.ContainsKey("slot") ? o["slot"] : o.ContainsKey("layout") ? o : null;   // (a bare slot too: older demo files)
            }
            catch { r["data"] = null; }
            Post(r);
        }
    }
}
