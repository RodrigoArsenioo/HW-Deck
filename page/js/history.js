// ---------- history: the last 15 min at 1 s for every cell reading, kept by absolute second ----------
const HLEN = 900;
const rings = new Map();   // key -> { v: Float32Array, at: Float64Array }
let nowTs = 0;
function ring(key) { let g = rings.get(key); if (!g) { g = { v: new Float32Array(HLEN).fill(NaN), at: new Float64Array(HLEN) }; rings.set(key, g); } return g; }
function dropRings(keep) { for (const k of rings.keys()) if (!keep.has(k)) rings.delete(k); }
function ringPut(key, ts, v) { const g = ring(key), k = ts % HLEN; g.v[k] = v == null ? NaN : v; g.at[k] = ts; }
function ringFill(key, ts, arr) { const g = ring(key), n = Math.min(HLEN, arr.length); for (let i = 0; i < n; i++) { const s = ts - n + 1 + i, k = s % HLEN; g.v[k] = arr[i] == null ? NaN : arr[i]; g.at[k] = s; } }   // (fewer than 15 min: the newest seconds, ending at ts)
// the last n seconds of a reading, oldest first, NaN where nothing was measured
function series(key, n, end) {
  end = end || nowTs; const g = rings.get(key), out = new Array(n);
  for (let i = 0; i < n; i++) { const s = end - n + 1 + i, k = ((s % HLEN) + HLEN) % HLEN; out[i] = g && g.at[k] === s ? g.v[k] : NaN; }
  return out;
}
// a reading's highest of the last 15 min, or (lowPos) its lowest above 0, read in place (a caption's, every second)
function ringExt(key, lowPos) {
  const g = rings.get(key), lo = nowTs - HLEN; let m = lowPos ? Infinity : -Infinity;
  if (g) for (let k = 0; k < HLEN; k++) { const t = g.at[k]; if (t > lo && t <= nowTs) { const x = g.v[k]; if (lowPos ? x > 0 && x < m : x > m) m = x; } }
  return m;
}
// a cell's own series: a predicted fan's is its temperature's through the curve
function cellSeries(c, n) {
  if (c.pred) return series(c.curve && c.curve.src, n).map(x => isFinite(x) ? interp(c.curve.pts, x) : NaN);
  return series(c.key, n);
}
// 15 min as 6 s buckets on fixed boundaries, so a graph scrolls with time instead of being re-stretched
const BUCKET = 6, NB = HLEN / BUCKET;
function buckets(c, peak) {
  const s = c.pred ? cellSeries(c, HLEN) : null, g = s ? null : rings.get(c.key), start = nowTs - HLEN + 1, out = [];   // (read in place: a copy of 900 seconds a graph, every second, was only added up)
  const b0 = Math.floor(start / BUCKET), b1 = Math.floor(nowTs / BUCKET);
  for (let b = b0; b <= b1; b++) {
    let sum = 0, n = 0;
    let mx = -Infinity;
    for (let t = Math.max(start, b * BUCKET); t <= Math.min(nowTs, b * BUCKET + BUCKET - 1); t++) { const x = s ? s[t - start] : g && g.at[t % HLEN] === t ? g.v[t % HLEN] : NaN; if (isFinite(x)) { sum += x; n++; if (x > mx) mx = x; } }
    out.push({ b, v: n ? (peak ? mx : sum / n) : null });
  }
  return out;
}
const bucketArr = (c, peak) => buckets(c, peak).slice(-NB).map(q => q.v);

