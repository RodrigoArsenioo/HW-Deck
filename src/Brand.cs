using System;

// what this build calls itself and where it keeps its things. A build with extras (see Extra) may change these in
// its own Brand.Custom; HW Deck itself has none, so the call compiles away
static partial class Brand
{
    public static string Name = "HW Deck";      // the window, the tray, messages, the Start with Windows entry
    public static string DataDir = null;        // the data folder when no --data is given (null: %APPDATA%\<Name>)
    public static bool Updates = true;          // asks GitHub once a day for a new HW Deck
    public static bool NoActions = false;       // a copy that shows everything but changes nothing on the PC (a build's test copy)
    public static string Relay = "";            // where the PC and its phones meet (empty: no phones, and Settings doesn't show them. The phone app comes later)
    static partial void Custom();
    static Brand() { Custom(); }
}
