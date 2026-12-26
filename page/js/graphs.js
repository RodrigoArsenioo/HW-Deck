// ---------- graphs: 15 min that scroll with time; each new second the line morphs into the new one ----------
const GDUR = 500;
const graphs = new Map();
let graphRaf = 0;
const easeInOut = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
function graphState(c) {
  if (isBneck(c)) return bnState();
  const bs = buckets(c), pts = [];
  for (let i = 0; i < bs.length; i++) { if (bs[i].v === null) continue; pts.push({ s: bs[i].b, v: bs[i].v, x: i === bs.length - 1 ? (nowTs + 1) / BUCKET : bs[i].b + 0.5 }); }
  if (pts.length < 2) return null;
  let lo = Infinity;
  for (const q of pts) if (q.v < lo) lo = q.v;
  const r = BYKEY.get(c.key), sc = scaleTop(pts.map(q => q.v), c.pred ? 'RPM' : r && r.unit), floor0 = lo >= 0;   // (see scaleTop: the span for its unit, a spike cut at the top)
  let hi = sc.top;
  const dec = c.pred ? 0 : decOfCell(c, r);
  const minSpan = Math.max(minSpanOf(c.pred ? 'RPM' : r && r.unit), dec > 1 ? Math.pow(10, 1 - dec) : 1, Math.abs(hi) * 0.04);
  if (hi - lo < minSpan) { const mid = (hi + lo) / 2; lo = mid - minSpan / 2; hi = mid + minSpan / 2; if (floor0 && lo < 0) { hi -= lo; lo = 0; } }
  const end = (nowTs + 1) / BUCKET;
  // a young history spans what there is (at least a minute) and widens as it builds up
  const span = Math.min(NB, Math.max(10, end - pts[0].s));
  return { pts, end, span, lo, hi, map: new Map(pts.map(q => [q.s, q])) };
}
// a past session's minutes as a graph (a Game cell while no game runs): its whole length, a missing minute a gap
function pastState(a, c) {
  const pts = [];
  a.forEach((v, i) => { if (typeof v === 'number' && isFinite(v)) pts.push({ s: 2 * i, v, x: 2 * i + 1 }); });   // (2 apart: a missing minute leaves 4, a gap)
  if (pts.length < 2) return null;
  let lo = Infinity;
  for (const q of pts) if (q.v < lo) lo = q.v;
  const r = BYKEY.get(c.key), u = r && r.unit;
  let hi = scaleTop(pts.map(q => q.v), u).top;
  const minSpan = Math.max(minSpanOf(u), 1, Math.abs(hi) * 0.04);
  if (hi - lo < minSpan) { const mid = (hi + lo) / 2; lo = mid - minSpan / 2; hi = mid + minSpan / 2; if (lo < 0) { hi -= lo; lo = 0; } }
  if (isBneck(c)) { lo = 1; hi = 3; }   // (its calls' levels)
  const yn = c.key === GTIME;   // (Game time's past is its day of play, Yes / No)
  if (yn) { lo = 0; hi = 1; }
  return { pts, end: 2 * a.length, span: 2 * a.length, lo, hi, past: true, step: isBneck(c) || yn, map: new Map(pts.map(q => [q.s, q])) };
}
const mapOf = st => st.map || (st.map = new Map(st.pts.map(q => [q.s, q])));   // (a step on the way makes its own only when it is asked)
function lerpState(a, b, p) {
  if (!a || !b) return b;
  const e = easeInOut(p), am = mapOf(a);
  const pts = b.pts.map(q => { const o = am.get(q.s); return o ? { s: q.s, v: o.v + (q.v - o.v) * e, x: o.x + (q.x - o.x) * p } : q; });
  return { pts, end: a.end + (b.end - a.end) * p, span: a.span + (b.span - a.span) * p, lo: a.lo + (b.lo - a.lo) * e, hi: a.hi + (b.hi - a.hi) * e };
}
function graphFeed(cv, c, col, past) {
  const now = performance.now();
  let G = graphs.get(cv);
  if (!G) { G = { cur: null, from: null, to: null, t0: 0, rev0: cv._enter && now - cv._enter < 1000 && motionOn() ? now : 0, last: 0 }; graphs.set(cv, G); cv._enter = 0; }   // (scrolled to later: no sweep then)
  const same = G.col === col;
  if (G.col && !same && motionOn() && isHex(G.col) && isHex(col)) { G.colFrom = G.drawCol || G.col; G.colT0 = now; }   // (300 ms, as the text)
  G.col = col;
  // (a past session's minutes don't change: drawn once, not every second)
  if (Array.isArray(past) && same && G.pastRef === past && G.to && G.to.past && !G.t0 && !G.colT0) return;
  G.pastRef = Array.isArray(past) ? past : null;
  const st = Array.isArray(past) ? pastState(past, c) : graphState(c);   // (past: a session's minutes, see pastState)
  if (!st) { G.cur = G.from = G.to = null; G.dirty = true; kickGraphs(); return; }
  // (a slide too small to see isn't played: nothing a pixel would show, the last drawing stays and the change adds up
  // until it shows. Most seconds a steady reading's line moves under a pixel, and those slides were most of Full's cost:
  // 27% of a core with 40 cells against 19% without them)
  G.trav = Infinity;
  const shows = !G.to || !!G.to.past !== !!st.past || !same || seenMove(G.cur || G.to, st, G);
  if (!shows && !G.t0 && !G.colT0 && !G.rev0) return;
  if (st.step || !G.to || !motionOn() || catchUp || stillUnder(cv) || !!G.to.past !== !!st.past || !shows) { G.cur = G.from = G.to = st; G.t0 = 0; }   // (a step graph, the bottleneck's calls: never slid)
  else { G.from = G.cur || G.to; G.to = st; G.t0 = now; G.pd = 0; }
  G.dirty = true; kickGraphs();
}
// would a slide from a to b show? The line's scroll, its span and each point's height, in pixels on this canvas
// (trav: how far the point that goes furthest goes, for graphLoop; Infinity where that isn't known)
function seenMove(a, b, G) {
  if (!a || !b) return true;
  const w = G.cw || 300, h = G.ch || 60, px = 0.75;
  let m = Math.max(Math.abs(b.end - a.end), Math.abs(b.span - a.span)) / b.span * w, t = m;
  const ya = v => (v - a.lo) / (a.hi - a.lo) * h, yb = v => (v - b.lo) / (b.hi - b.lo) * h;
  const am = mapOf(a); let more = false;   // (more: a point that wasn't there: it stands in its place from the first step on, only the rest moves)
  for (const q of b.pts) {
    const o = am.get(q.s); if (!o) { more = true; continue; }
    if (!b.past && q.x < b.end - b.span + 1) continue;   // (the oldest, half out at the left edge: its average wobbles as its seconds leave, and had nearly every graph slide every second)
    m = Math.max(m, Math.abs(yb(q.v) - ya(o.v))); t = Math.max(t, Math.abs(q.x - o.x) / b.span * w);
  }
  if (Math.abs((b.hi - b.lo) - (a.hi - a.lo)) < (b.hi - b.lo) * 0.2) G.trav = Math.max(m, t);
  return more || m >= px;
}
function kickGraphs() { if (!graphRaf) graphRaf = requestAnimationFrame(graphLoop); }
function graphLoop(now) {
  graphRaf = 0;
  let more = false;
  const todo = [], dpr = window.devicePixelRatio || 1;
  for (const [cv, G] of graphs) {
    if (!cv.isConnected) { graphs.delete(cv); continue; }
    const colEnd = !!G.colT0, p = G.t0 ? Math.max(0, Math.min(1, (now - G.t0) / spdMs(GDUR))) : 1, rv = G.rev0 ? Math.max(0, Math.min(1, (now - G.rev0) / spdMs(800))) : 1, cp = G.colT0 ? Math.max(0, Math.min(1, (now - G.colT0) / spdMs(300))) : 1;   // (a frame stamped before its start: 0, not below)
    G.drawCol = cp < 1 ? mixHex(G.colFrom, G.col, cp) : G.col; if (cp >= 1) G.colT0 = 0;
    const moving = p < 1 || rv < 1 || cp < 1;
    if (!moving && !G.dirty && !G.rev0 && !colEnd && !(G.t0 && G.pd < 1)) continue;   // (rev0: the sweep's last picture, the one with the dot at the end; pd: the slide's own end)
    // (a step that would move the line less than a seventh of a pixel isn't drawn: a steady reading's slide is a pixel in 15 steps)
    if (p > 0 && p < 1 && !G.dirty && !G.rev0 && !colEnd && G.trav * dpr * Math.max(p - G.pd, easeInOut(p) - easeInOut(G.pd)) < 0.15) { more = true; continue; }
    todo.push({ cv, G, p, rv, moving });
  }
  // every size first, then the drawing: a size read after a canvas was resized would lay out the page each time
  for (const t of todo) if (t.G.cw == null) { t.G.cw = t.cv.clientWidth; t.G.ch = t.cv.clientHeight; }
  for (const { cv, G, p, rv, moving } of todo) {
    G.last = now;
    G.cur = p < 1 ? lerpState(G.from, G.to, p) : G.to;
    if (rv >= 1) G.rev0 = 0;
    drawGraph(cv, G, rv < 1 ? easeOut(rv) : 1);
    G.dirty = false; G.pd = p; if (p >= 1) G.t0 = 0;
    if (moving) more = true;
  }
  if (more) { graphMore = true; motionRun(); }   // (the next step on the motion clock, 30 a second)
}
function drawGraph(cv, G, rev) {
  if (G.cw == null) { G.cw = cv.clientWidth; G.ch = cv.clientHeight; }
  const dpr = window.devicePixelRatio || 1, w = Math.round(G.cw * dpr), h = Math.round(G.ch * dpr);
  if (!w || !h) return;
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const st = G.cur, col = G.drawCol || G.col;   // (mid-blend: the colour on its way)
  if (!st || st.pts.length < 2) return;
  const pad = 5 * dpr, x0 = st.end - st.span, X = x => 1 + (x - x0) / st.span * (w - 1 - pad), Y = v => h - 3 * dpr - (Math.min(st.hi, Math.max(st.lo, v)) - st.lo) / (st.hi - st.lo) * (h - 3 * dpr - pad);   // (a cut spike at the top edge)
  ctx.save();
  if (rev < 1) { ctx.beginPath(); ctx.rect(0, 0, w * rev, h); ctx.clip(); }
  // a stretch with no readings (HWiNFO away) is a gap, not a straight line across it
  const segs = [];
  st.pts.forEach((q, i) => { if (!i || q.s - st.pts[i - 1].s > 2) segs.push([]); segs[segs.length - 1].push(q); });
  // (a step graph, the bottleneck's calls: level, then the step)
  const trace = sg => sg.forEach((q, i) => { if (!i) { ctx.moveTo(X(q.x), Y(q.v)); return; } if (st.step) ctx.lineTo(X(q.x), Y(sg[i - 1].v)); ctx.lineTo(X(q.x), Y(q.v)); });
  ctx.beginPath();
  for (const sg of segs) trace(sg);
  ctx.strokeStyle = col; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.4 * dpr; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.stroke();
  ctx.fillStyle = col;   // a reading on its own between gaps (a line needs two) still shows, as a dot
  for (const sg of segs) if (sg.length === 1) { ctx.beginPath(); ctx.arc(X(sg[0].x), Y(sg[0].v), 1.1 * dpr, 0, 7); ctx.fill(); }
  const tip = st.pts[st.pts.length - 1];
  ctx.beginPath();
  for (const sg of segs) { trace(sg); ctx.lineTo(X(sg[sg.length - 1].x), h); ctx.lineTo(X(sg[0].x), h); ctx.closePath(); }
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, col + '2e'); grad.addColorStop(1, col + '00');
  ctx.globalAlpha = 1; ctx.fillStyle = grad; ctx.fill();
  if (rev >= 1) {
    if (!G.plain) { ctx.fillStyle = col + '38'; ctx.beginPath(); ctx.arc(X(tip.x), Y(tip.v), 4.2 * dpr, 0, 7); ctx.fill(); }   // (Tasks' small ones: only the dot)
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(tip.x), Y(tip.v), G.plain ? 2.2 * dpr : 1.9 * dpr, 0, 7); ctx.fill();
  }
  ctx.restore();
}
// a graph that changes size redraws on the next frame, with the size the observer already measured
const ro = new ResizeObserver(entries => {
  for (const en of entries) { const G = graphs.get(en.target); if (G) { G.cw = en.contentRect.width; G.ch = en.contentRect.height; G.dirty = true; } }
  kickGraphs();
});

