// ---------- what the host streams: every cell reading and curve source, plus the Storage rows in sight ----------
let rowKeys = [], subT = 0, lastSub = '', lastTick = 0;
function cellKeys() {
  const set = new Set();
  for (const c of Object.values(S.L.cells)) {
    if (c.key) set.add(c.key); if (c.curve && c.curve.src) set.add(c.curve.src);
    const mp = c.key && memPair(BYKEY.get(c.key)); if (mp) set.add(mp.key);   // (its "% of" caption)
    const lr = c.key && BYKEY.get(c.key), fp = gfKind(lr) === 'low' && fpsOf(lr); if (fp) set.add(fp.key);   // (a 1% low's "% of the fps": the live fps)
    if (c.key === CONN && feed.c12keys) for (const k of [].concat(...feed.c12keys)) if (k) set.add(k);   // its pins (their voltages too, where shared)
    if (c.key === NETD) set.add(NETU);   // (the internet: its upload line)
    if (c.key === NETU) set.add(NETD);   // (Upload: its download line)
    if (XP.under[c.key]) set.add(XP.under[c.key]);   // (a build's reading drawn under another: it too)
  }
  if (EXT.keys) for (const k of EXT.keys()) set.add(k);
  for (const k of tkKeys()) set.add(k);   // (Tasks' Performance, while it is open)
  if (modalCid && TCELL[modalCid]) { set.add(TCELL[modalCid].key); if (XP.under[TCELL[modalCid].key]) set.add(XP.under[TCELL[modalCid].key]); }   // (a popup with no cell: its reading too, while it is open)
  return [...set];
}
function subscribe() {
  clearTimeout(subT);
  subT = setTimeout(() => {
    const cells = cellKeys(), rows = gzKeys.length ? [...new Set(rowKeys.concat(gzKeys))] : rowKeys, m = JSON.stringify([cells, rows]);   // (Storage's rows in sight, and Customize's)
    dropRings(new Set(cells));
    lastvAsk(cells);
    if (m === lastSub) return; lastSub = m;
    send({ t: 'sub', cells, rows });
  }, app.classList.contains('boot') && READ.length ? 0 : 60);   // (a start waits for the answer: asked at once)
}

