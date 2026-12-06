using System;
using System.Collections.Generic;

// readings from somewhere else than HWiNFO, which a build with extras adds (HW Deck itself has none): one group, shown
// as a sensor in Storage, with its readings after HWiNFO's. Values follows Readings (NaN: no value); bump Version
// whenever the readings themselves change. A reading with a Kind is drawn by the build's web\extras.js
abstract class Extra
{
    public string Key = "", Name = "";                              // the group: "x.screens", "Screens"
    public readonly List<Reading> Readings = new List<Reading>();    // their Key: the group's Key + "/" + an id of its own
    public double[] Values = new double[0];
    public int Version = 0;
    public virtual void Poll() { }                                  // every tick, four times a second: keep it cheap
    public virtual void Second() { }                                // once a second, before the history takes its sample
}
