using System;

class Sensor { public string Key, Name, Orig; }   // Orig: HWiNFO's own English name (null: only the one shown)
class Reading { public string Key, Label, Unit, Orig, Kind; public int Sensor, Type; }   // Type: HWiNFO's, 1 temp .. 8 other; Kind: see Extra
