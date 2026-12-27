// ---------- the cell popup: 15 min live, 1 h to all the host keeps (a year), HWiNFO's own min / max / average ----------
const modal = $('modal'), mrng = $('mrng'), mgraph = $('mgraph'), mgsec = $('mgraphsec'), mbar = $('mbar');
let openedAt = 0, modalCid = null, bigRange = '15m', bigHist = null, histAsked = 0, bigMap = null, bigRev0 = 0, lastBig = null, modalGateInView = false;
const RANGE_S = { '15m': 900, '1h': 3600, '6h': 21600, '12h': 43200, '24h': 86400, '7d': 604800, '30d': 2592000, '90d': 7776000 };   // (All: as long as the host has it)
let bigRevMs = 700;   // (the big graph's draw-in: 700 ms as the popup opens, 450 for a range picked in it)
function bigRev() { if (!bigRev0) return 1; const p = (performance.now() - bigRev0) / spdMs(bigRevMs); return p >= 1 ? 1 : easeOut(Math.max(0, p)); }
let bigRaf = 0;   // (one draw-in loop at a time, not one more each pick)
function bigLoop() { if (bigRaf) return; bigRaf = requestAnimationFrame(() => { bigRaf = 0; if (!modalCid) return;
  if (lastBig) drawBigGraph.apply(null, lastBig);
  else { const c = cellAt(modalCid), e = c && $('mextra').querySelector('.bnc') ? evalCell(modalCid, c, true, true) : null; if (!e || !e.strip) return; bnPanel($('mextra'), e, false); }   // (the bottleneck's columns draw in too)
  if (bigRev() < 1) bigLoop(); else bigRev0 = 0; }); }
// (two groups, hours and days: the one with the range picked shows its pill there, gliding within the group; the
// other's fades; coming from the other group it appears in place)
function placeRng(still) {
  for (const g of mrng.querySelectorAll('.rng')) {
    const b = g.querySelector('button[data-r="' + bigRange + '"]'), ri = g.querySelector('.ri'), was = ri.classList.contains('off');
    ri.classList.toggle('off', !b);
    if (!b) continue;
    ri.classList.toggle('still', !!still || was); pillPut(ri, b);
    if (!still && was) requestAnimationFrame(() => ri.classList.remove('still'));
  }
}
const histKey = c => c.pred ? c.curve.src : c.key;
function askHist() { const c = cellAt(modalCid); if (!c) return; histAsked = Date.now(); send({ t: 'hist', key: histKey(c), range: bigRange }); }
function setRange(r, still) {
  bigRange = r;
  for (const b of mrng.querySelectorAll('button[data-r]')) { b.classList.toggle('on', b.dataset.r === r); b.setAttribute('aria-pressed', b.dataset.r === r); }
  bwReset(); placeRng(still);
  if (r !== '15m' && !ownDayNow()) askHist();   // (a reading's own day: the host keeps none of it)
}
// (the range picked again: the whole of it, when zoomed or moved)
mrng.addEventListener('click', e => {
  const b = e.target.closest('button[data-r]'); if (!b) return;
  if (b.dataset.r === bigRange) { if (!BW.whole()) BW.set(0, 1, true); return; }
  pickRange(b.dataset.r);
});
// ---- the popup's window (see mkWin): the stats under the chart are the window's; a new range or a new popup starts whole ----
// (the narrowest: 10 of its points, and a minute)
function bwMin() { const L = lastBig, n = L && L[1] ? L[1].length : BNP.on && BNP.B ? BNP.B.n : 0, sp = L && L[7] ? L[7] : (RANGE_S[bigRange] || 0) * 1000; return Math.min(1, Math.max(n > 1 ? 10 / (n - 1) : 0.02, sp ? 60000 / sp : 0)); }
function bwDraw() { if (glT) barGl(); if (modalCid && (lastBig || BNP.on)) refreshModal(false, true); }   // (light: the chart, its bar and the stats, not the extras)
const BW = mkWin({ min: bwMin, draw: bwDraw });
const bwSet = (a, b, glide) => BW.set(a, b, glide), bwReset = () => BW.reset();
// (another range picked on a zoomed graph: its bar glides to the whole by css, .gl. The window moved meanwhile ends that, so a drag never lags)
let glT = 0;
function barGl(on) { clearTimeout(glT); glT = on ? setTimeout(() => barGl(), spdMs(320)) : 0; mbar.classList.toggle('gl', !!on); }
// the bar: where the window is, its start and end beside its ends (a date from 2 days on, else the time; now when it ends now)
function bwBar() {
  const wait = BNP.on && !BNP.B && !histReady() && !!$('mextra').querySelector('.sticks > span');   // (its next range on its way: the bar stays with the times above it, the whole width, and takes no drag)
  mbar.hidden = BNP.on ? !BNP.B && !wait : mgraph.hidden || !lastBig;   // (the Bottleneck's chart has it too)
  if (mbar.hidden) return;
  if (wait) { winBarDraw(mbar, winBarParts(BW, 0, 0, winTime, 'now')); return; }
  const span = BNP.on ? BNP.B.n * BNP.B.step * 1000 : lastBig[7] || (RANGE_S[bigRange] || 0) * 1000, now = Date.now();
  winBarDraw(mbar, winBarParts(BW, now - span, now, winTime, 'now'));
}
const plotW = () => Math.max(1, mgraph.getBoundingClientRect().width - BIG_PADL - BIG_PADR);
winWire(mgraph, e => !lastBig || (e.type === 'wheel' && mgraph.hidden) ? null : { W: BW, geo: () => [mgraph.getBoundingClientRect().left, BIG_PADL, plotW()] },   // (a popup taller than the window, scrolling past its graph: it scrolls on)
  on => { mgraph.classList.toggle('grab', on); if (on) { HV.on = false; kickHover(); } });
for (const ev of ['mousedown', 'pointerdown']) mbar.addEventListener(ev, e => { if ((ev === 'mousedown' || e.pointerType === 'touch') && (lastBig || (BNP.on && BNP.B))) winBarDown(BW, mbar, e, on => mbar.classList.toggle('act', on)); });
mbar.addEventListener('mousemove', e => winBarCursor(BW, mbar, e));
function pickRange(r) {
  barGl((glT || !BW.whole()) && motionOn()); setRange(r, false);   // (glT: a second pick while it glides, it glides on)
  // (one draw-in for one pick: now when its data is here, else when the host's answer comes, the line
  // before dimmed meanwhile)
  const ready = bigRange === '15m' || histReady() || !!ownDayNow();
  bigRevMs = 450; bigRev0 = ready && motionOn() ? performance.now() : 0;
  if (modalCid) { refreshModal(); bigLoop(); }
}
// an extras reading that keeps its own day (a device's minutes on, as its hover draws it): 1 h to 24 h come from
// that day, the host keeps no history of it
const OWN_SPAN = { '1h': 3600, '6h': 21600, '12h': 43200, '24h': 86400 };
let modalOwn = false;
const ownDay = (xk, e) => xk && e && e.pspan === 86400 && Array.isArray(e.past) && OWN_SPAN[bigRange] ? e.past.slice(-OWN_SPAN[bigRange] / 60) : null;
function ownDayNow() { const c = cellAt(modalCid), r = c && c.key ? BYKEY.get(c.key) : null, xk = xkOf(r); return xk ? ownDay(xk, evalCell(modalCid, c, true, true)) : null; }
const histReady = () => { const c = cellAt(modalCid); return c && bigHist && bigHist.key === histKey(c) && bigHist.range === bigRange; };
function histOf(c) {   // the host's long history for this cell; a predicted fan's goes through its curve
  if (!c.pred) return bigHist;
  const M = histOf.m; if (M && M.h === bigHist && M.p === c.curve.pts) return M.v;   // (kept: a glide asks every frame)
  const f = a => a.map(x => x == null ? null : interp(c.curve.pts, x)), v = Object.assign({}, bigHist, { avg: f(bigHist.avg), max: f(bigHist.max) });
  histOf.m = { h: bigHist, p: c.curve.pts, v }; return v;
}
function openDetail(cid, rng) {   // (rng: the range it opens on, 15 min unless said)
  const c = cellAt(cid); if (!c) return;
  hidePrev(true);
  modalCid = cid; paintMc(); modal.classList.add('open'); lastBig = null; openedAt = performance.now();
  // (the pointer's layer over the graph keeps the last popup's size and place, and under a popup without that graph
  // it would reach past the end: made again at the next point at a graph)
  { const mh = document.getElementById('mhover'); if (mh) { mh._box = null; mh.style.width = mh.style.height = '0px'; } }
  const fa = document.activeElement; mOpener = fa && fa !== document.body && !modal.contains(fa) ? fa : null; modal.querySelector('.mcard').focus({ preventScroll: true });   // (into it, and back on close)
  const mv = $('mval'); if (mv._n) mv._n._ot = undefined; mv._gm = undefined;
  barGl(); setRange(rng || '15m', true);
  refreshModal(true);
  bigRevMs = 700; bigRev0 = motionOn() ? performance.now() : 0; bigLoop();
}
let mOpener = null;
function closeDetail() {
  const back = mOpener && mOpener.isConnected ? mOpener : modalCid != null ? document.querySelector('#view .dc[data-cid="' + CSS.escape(String(modalCid)) + '"]') : null; mOpener = null;
  if (back && modal.contains(document.activeElement)) back.focus({ preventScroll: true });
  const t = modalCid != null && !!TCELL[modalCid]; modalCid = null; bigHist = null; modal.classList.remove('open'); pauseSpin(document.querySelector('#micon svg')); if (t) subscribe(); }
// the yellow line joins a graph's scale when it sits just past the data: above it, or below it for a "bad when below" cell
function gateInView(vals, det) {
  if (vals.length < 2 || det.y === undefined) return false;
  const hi = Math.max(...vals), lo = Math.min(...vals), spn = Math.max(1.2, hi - lo);
  return det.below ? det.y < lo && det.y > lo - spn * 1.2 : det.y > hi && det.y < hi + spn * 1.2;
}
// the lowest, the average and the highest of some values (none: {})
function statsOf(v) { return v.length ? { mn: Math.min(...v), av: v.reduce((a, b) => a + b, 0) / v.length, mx: Math.max(...v) } : {}; }
function refreshModal(full, light) {   // (light: a window moved)
  const c = cellAt(modalCid); if (!c) { closeDetail(); return; }
  const r = c.key ? BYKEY.get(c.key) : null, e = evalCell(modalCid, c, true, true), dec = decOfCell(c, r), unit = c.pred ? 'RPM' : unitOf(r), xk = xkOf(r);
  const mi = $('micon'), ic = iconOf(c, r);
  if (mi._h !== ic) { mi.innerHTML = ic; mi._h = ic; sweepSpins(); }
  if (isFanCell(c)) spinIcon(mi.querySelector('svg'), e.v);
  setText($('mtitle'), nameIn(modalCid));
  const mv = $('mval');
  if (full) mv.style.transition = 'none';   // (its colour fades as the tile's, but not from the last popup's)
  mv.style.color = e.col === 'past' ? '#a3a3a3' : COLORS[e.col] || COLORS.white;   // (the last game session: grey, as on its tile)
  if (full) { void mv.offsetWidth; mv.style.transition = ''; }
  if (!mv._n) { mv.innerHTML = '<span></span><span class="u"></span>'; mv._n = mv.firstChild; mv._u = mv.lastChild; }
  const gm = e.col === 'past' ? 'past' : 'live', flip = mv._gm !== undefined && mv._gm !== gm; mv._gm = gm;   // (live to past: another number, cut, not rolled)
  odo(mv._n, e.txt != null ? e.txt : fmtV(e.v, dec, r), flip, flip); setText(mv._u, e.txt != null ? (e.utxt ? ' ' + e.utxt : '') : e.v == null ? '' : ' ' + unit);
  if (flip && motionMode() !== 'off') for (const el of [mv, mgraph]) el.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: motionOn() ? 320 : 200, easing: SUM_E });   // (live to past: the view's flip fade)
  const g = c.gates, gk = gbK(r), det = gbDet(gateLines(g), gk);
  if (full) {
    let d = c.pred ? 'Predicted from ' + esc(BYKEY.get(c.curve.src) ? BYKEY.get(c.curve.src).label : 'a missing reading') + ' through the fan curve, as there is no fan sensor.'
      : r ? '<span title="' + esc(r.key) + '">' + esc(SENS[r.s].name) + ', ' + esc(r.label) + '.</span>' : isPause(c) ? 'Not available right now.' : sensorHere(c) ? (neverHere(c) ? 'HWiNFO has never shared this reading on this PC.' : 'HWiNFO hasn\'t shared this reading for 7 days.') : 'This reading is not on this PC.';
    if (gatesOn(g)) d += ' Lines: yellow ' + lnTxt(det.y, dec, r, det.below) + (det.r !== undefined ? ', red ' + lnTxt(det.r, dec, r, det.below) : '') + (unit && !isYN(r) ? ' ' + esc(unit) : '') + (g.dir === 'below' ? ', bad when below' : '') + (det.y2 !== undefined || det.r2 !== undefined ? ', and on the other side ' + [det.y2 !== undefined ? 'yellow ' + lnTxt(det.y2, dec, r, !det.below) : '', det.r2 !== undefined ? 'red ' + lnTxt(det.r2, dec, r, !det.below) : ''].filter(Boolean).join(', ') + (g.dir === 'below' ? ', bad when above' : ', bad when below') : '') + (g.hold ? ', after ' + fmtL(g.hold, 1) + ' s' : '') + '.';
    if (c.curve && !c.pred) d += ' Follows a fan curve driven by ' + esc(BYKEY.get(c.curve.src) ? BYKEY.get(c.curve.src).label : 'a missing reading') + ', within ' + fmtL(c.curve.tol, 1) + '%' + (c.curve.warn === false ? ', but it doesn\'t warn when off it' : '') + '.';
    // (what each answer means and
    // what it reads, nothing more)
    if (e.strip) d = 'What\'s limiting your fps while a game runs. GPU bound: the GPU is almost fully busy. ' +
      'FPS capped: the GPU has time to spare and the frames come at a steady rhythm, from an fps limit, vsync or Reflex. ' +
      'CPU bound: the GPU has time to spare and the rhythm keeps changing. ' + bnFrom();
    if (xk && xk.desc) d = xk.desc(modalCid, r);
    $('mdesc').innerHTML = d;
  }
  mgsec.hidden = !!(xk && xk.noGraph);
  mgraph.hidden = $('mstats').hidden = !!e.strip;   // the bottleneck: only the range tabs up here, its bar below
  BNP.on = !!e.strip; if (!e.strip && mbar.nextSibling !== $('mstats')) $('mstats').before(mbar);   // (the bar back under the line graph)
  if (e.strip) { lastBig = null; bnPanel($('mextra'), e, full); bwBar(); return; }
  if (xk && xk.noGraph) { lastBig = null; bwBar(); xDetail(xk, r, e, full); return; }
  const sp = gbArr(bucketArr(c, isYN(r)), gk);
  if (full) {   // the yellow line joins the scale when it is close above the data; decided once per opening
    modalGateInView = false;
    const vals = sp.filter(x => x !== null);
    modalGateInView = gateInView(vals, det);   // (below: just under the data)
  }
  const gu = isYN(r) ? ynU(r) : unit;
  const day = ownDay(xk, e); modalOwn = !!day;
  if (bigRange === '15m') lastBig = [mgraph, sp, det, dec, gu, modalGateInView, null, HLEN * 1000];
  else if (day) lastBig = [mgraph, day, det, dec, gu, modalGateInView, null, OWN_SPAN[bigRange] * 1000];
  else if (histReady()) { const H = histOf(c); lastBig = isYN(r) ? [mgraph, H.max, det, dec, gu, modalGateInView, null, H.span * 1000] : [mgraph, gbArr(H.avg, gk), det, dec, gu, modalGateInView, gbArr(H.max, gk), H.span * 1000]; }
  else lastBig = lastBig && lastBig[1] && lastBig[1].length > 1 ? [mgraph, lastBig[1], det, dec, gu, modalGateInView, lastBig[6], lastBig[7]] : [mgraph, [], det, dec, gu, modalGateInView, null, 0];   // (a range picked, its answer on its way: the line before stays, dimmed (.loading), until the new one draws in; loading... only with none before)
  mgraph.classList.toggle('loading', bigRange !== '15m' && !day && !histReady());
  const f = x => x == null || !isFinite(x) ? '--' : fmtV(x, dec, r);
  let st, long = false;
  // (the window's part)
  const inW = a => { const n = a.length, k0 = Math.max(0, Math.ceil(BW.a * (n - 1) - 1e-9)), k1 = Math.min(n - 1, Math.floor(BW.b * (n - 1) + 1e-9)); return k0 <= k1 ? a.slice(k0, k1 + 1) : a.slice(Math.max(0, k1), Math.min(n, k0 + 1)); };   // (its own points; none between two: those two)
  // 15 min from the seconds themselves (a 1 s spike counts); the long ranges only have per-minute averages and peaks
  if (day) st = statsOf(inW(day).filter(x => x != null && isFinite(x)));   // (the day drawn)
  else if (bigRange === '15m' || !histReady()) st = statsOf(inW(cellSeries(c, HLEN)).filter(x => isFinite(x)));
  else { long = true; const H = histOf(c), a = inW(H.avg).filter(x => x !== null), m = inW(H.max).filter(x => x !== null); st = a.length ? Object.assign(statsOf(a), { mx: Math.max(...m) }) : {}; }   // (the highest from the peaks)
  if (bigRange === '15m' && !day && lastBig && isFinite(st.av)) lastBig[9] = st.av * gk;
  if (bigRange === '15m' && !day && lastBig && isFinite(st.mx)) lastBig[10] = st.mx * gk;   // (its cut spike's peak: that second too; the line's average = the one under it, from the seconds)
  drawBigGraph.apply(null, lastBig); bwBar();
  const per = !long ? '' : bigHist.step >= 3600 ? 'hourly' : bigHist.step >= 600 ? '10-minute' : '1-minute';
  const msH = (isYN(r) ? '' : '<span' + (long ? ' title="The lowest ' + per + ' average"' : '') + '><em>' + (long ? 'lowest avg' : 'min') + '</em>' + f(st.mn) + '</span><span><em>avg</em>' + f(st.av) + '</span><span><em>max</em>' + f(st.mx) + '</span>') +
    (r && !c.pred && r.mx != null ? '<span title="HWiNFO\'s own, since it started or was reset"><em>HWiNFO min / avg / max</em>' + f(r.mn) + ' / ' + (isYN(r) ? Math.round(r.av * 100) + '% yes' : f(r.av)) + ' / ' + f(r.mx) + '</span>' : '') +
    (e.sub ? '<span class="msub" style="color:' + (e.lvl ? '#8f7c2e' : '#6a6a6a') + '">' + esc(e.sub) + '</span>' : '');
  { const ms = $('mstats'); if (ms._h !== msH) { ms.innerHTML = msH; ms._h = msH; } }   // (only when it changed: its tips stay)
  if (light) return;
  const extra = $('mextra');
  if (c.curve) {
    if (full || !extra.querySelector('#mcurve')) extra.innerHTML = '<div class="msec">fan curve</div><canvas id="mcurve"></canvas>'
    drawCurveChart(extra.querySelector('#mcurve'), c, e);
  } else if (xk && xk.detail) xDetail(xk, r, e, full);
  else if (full) extra.innerHTML = '';
}
// a build's own section in the popup (see EXT): its box is made when the popup opens, filled on every refresh
function xDetail(xk, r, e, full) {
  const extra = $('mextra');
  if (full || !extra.querySelector(':scope > .xd')) extra.innerHTML = '<div class="xd" data-x="1"></div>';
  if (xk.detail) xk.detail(extra.firstChild, modalCid, r, e, full);
}
// the bottleneck has no graph: its popup shows the calls as a bar and each call's share. The last 15 min second by
// second; the longer ranges (the host's history) a column per minute, per 10 minutes over 7 days, as tall as the time
// a game ran in it and split into the calls (gpu at the bottom, then cpu, capped on top)
const BN_SPAN = { '15m': 'the last 15 minutes', '1h': 'the last hour', '6h': 'the last 6 hours', '12h': 'the last 12 hours', '24h': 'the last 24 hours', '7d': 'the last 7 days', '30d': 'the last 30 days', '90d': 'the last 90 days', 'all': 'the year kept' };
const bnSpan = r => BN_SPAN[r] || '';
const BNP = { B: null, V: null, x: null, hist: null, on: false };   // (V: the part in the popup's window, on: the open popup is the Bottleneck's)
// the popup's window (BW) over the Bottleneck's columns: the part shown, as columns of their own (the line graph's
// own cut, inW); the whole range: the columns as they are
function bnWin(B) {
  if (!B) return null;
  const n = B.n, k0 = Math.max(0, Math.ceil(BW.a * (n - 1) - 1e-9)), k1 = Math.min(n - 1, Math.floor(BW.b * (n - 1) + 1e-9));
  if (k0 <= 0 && k1 >= n - 1 || k1 < k0) return B;
  return { n: k1 - k0 + 1, step: B.step, end: B.end - (n - 1 - k1) * B.step, old: B.old, cols: B.cols.slice(k0, k1 + 1), win: true, atEnd: k1 === n - 1 };
}
function bnCols() {   // per column [gpu, cpu, capped] as parts of it (null: no game), and the seconds a column stands for
  if (bigRange === '15m') return { n: HLEN, step: 1, end: nowTs, cols: series(BNECK, HLEN).map(x => BN[x] ? [x === 1 ? 1 : 0, x === 2 ? 1 : 0, x === 3 ? 1 : 0] : null) };
  if (!histReady() || !Array.isArray(bigHist.sg)) return null;
  if (BNP.hist === bigHist && BNP.B && BNP.B.step > 1) return BNP.B;   // (the same answer: nothing to work out again)
  // each is that call's part of the whole minute (block); the one in progress, of it so far
  const H = bigHist, n = H.sg.length, end = Number.isFinite(H.end) ? H.end : Math.floor(Date.now() / 1000 / H.step) * H.step;
  const at = (a, i) => Array.isArray(a) && typeof a[i] === 'number' && a[i] > 0 ? Math.min(1, a[i]) : 0;
  BNP.hist = H;
  return { n, step: H.step, end, old: H.sg.every(x => x == null) && Array.isArray(H.avg) && H.avg.some(x => x != null),
    cols: H.sg.map((x, i) => { const v = [at(H.sg, i), at(H.sc, i), at(H.sf, i)]; return v[0] + v[1] + v[2] > 0 ? v : null; }) };
}
function bnSum(B) {   // each call's share of the game time in the range, like the split of the last 15 min
  const n = [0, 0, 0, 0];
  for (const v of B.cols) if (v) v.forEach((p, k) => { n[k + 1] += p; });
  const tot = n[1] + n[2] + n[3];
  return { tot, secs: tot * B.step, split: tot ? [1, 2, 3].map(k => [BN[k][3], Math.round(n[k] * 100 / tot), BN[k][2]]) : [] };
}
const bnClock = (u, sec, day) => { const d = new Date(u * 1000), p = x => ('0' + x).slice(-2); return (day ? d.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' : '') + p(d.getHours()) + ':' + p(d.getMinutes()) + (sec ? ':' + p(d.getSeconds()) : ''); };
function bnTicks(B) {
  // (clock times, start, middle, now, as the line graphs)
  const t0 = B.end - (B.n - 1) * B.step, wk = B.n * B.step >= 2 * 86400, mo = B.n * B.step >= 8 * 86400;   // (from 30 days: the date)
  const tk = u => mo ? dMon(new Date(u * 1000)) : bnClock(u, false, wk);
  return '<span>' + tk(t0) + '</span><span>' + tk(t0 + B.n * B.step / 2) + '</span><span>' + (B.win && !B.atEnd ? tk(B.end) : 'now') + '</span>';
}
function bnPanel(box, e, full) {
  if (full || !box.querySelector('.bnp')) box.innerHTML = '<div class="bnp"><div class="bnw"><canvas class="bnc"></canvas><i class="bgd"></i><div class="btip"></div></div><div class="sticks"></div><div class="mstats"></div></div>';
  const B0 = BNP.B = bnCols(), B = BNP.V = bnWin(B0), cv = box.querySelector('.bnc'), wait = !B && !histReady();   // (B: the part in the window. wait: a range picked, its answer on its way: what is there stays, dimmed as the line graph's; loading... only with nothing before)
  box.querySelector('.bnp').classList.toggle('loading', !B);
  if (B) {   // (drawn again only when a column or its size changed)
    const lv = B.cols.map(v => v ? 3 - v.indexOf(Math.max(v[0], v[1], v[2])) : null), k = lv.join() + '|' + cvDims(cv).join('x') + '|' + solidOf(S.look) + '|' + (cellTint(modalCid) || '');   // (a new look draws it again)
    // (all at once with a short fade, not drawn in from the left as the other charts: its games sit at the right end of
    // the long ranges, and drawn in the graph would stand empty for a third of a second at each pick)
    if (cv._h !== k) { drawLevels(cv, lv, 1, cellTint(modalCid) || '#c9c9c9'); if (cv._r !== undefined && cv._r !== bigRange && motionOn()) cv.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); cv._r = bigRange; cv._h = k; }
  }
  const sum = B && bnSum(B);
  const lg = !B ? '<span>loading...</span>' : sum.tot ? bnLegend(sum) + (B.step > 1 ? '<span><em>game time</em>' + (sum.secs < 59.5 ? Math.round(sum.secs) + 's' : durTxt(sum.secs)) + '</span>' : '') : B.old ? '<span>The split per minute is kept from HW Deck 1.3.0 on: nothing here yet</span>' : '<span>' + (B.win ? 'no game in this part' : 'no game in ' + bnSpan(bigRange)) + '</span>';   // (zoomed in: not the whole range)
  const el = box.querySelector('.mstats'); if (el._h !== lg && !(wait && el._h)) { el.innerHTML = lg; el._h = lg; }
  const tk = B ? bnTicks(B) : '', st = box.querySelector('.sticks'); if (st._h !== tk && !(wait && st._h)) { st.innerHTML = tk; st._h = tk; }
  if (mbar.previousSibling !== st) st.after(mbar);   // (the popup's slider, under this chart as under the line graph)
  bnHover(box);
}
// the read-out under the pointer: that second's call, or that minute's (block's) split and how long a game ran in it
function bnHover(box) {
  const w = box.querySelector('.bnw'); if (!w) return;
  const B = BNP.V || BNP.B, r = w.getBoundingClientRect(), pw = Math.max(1, r.width - BN_PADL - 4), f = BNP.x === null ? -1 : (BNP.x - r.left - BN_PADL) / pw;   // (the graph right of its names)
  if (!B || f < 0 || f > 1) { w.classList.remove('hv'); return; }
  const i = Math.max(0, Math.min(B.n - 1, Math.floor(f * B.n))), v = B.cols[i], at = B.end - (B.n - 1 - i) * B.step;
  let h = '<b>' + bnClock(at, B.step === 1, B.n * B.step >= 2 * 86400) + '</b>';
  if (!v) h += '<span>no game</span>';
  else if (B.step === 1) { const k = v.indexOf(1) + 1; h += '<span><i class="' + BN[k][2] + '"></i>' + BN[k][0] + ' ' + BN[k][1] + '</span>'; }
  else {
    const tot = v[0] + v[1] + v[2], s = Math.round(tot * B.step);
    h += v.map((p, k) => p > 0 ? '<span><i class="' + BN[k + 1][2] + '"></i>' + BN[k + 1][3] + ' <em>' + Math.round(p / tot * 100) + '%</em></span>' : '').join('') +
         '<span>a game for ' + (s >= 60 ? Math.round(s / 60) + ' min' : s + ' s') + '</span>';
  }
  const tip = w.querySelector('.btip'); if (tip._h !== h) { tip.innerHTML = h; tip._h = h; }
  const gx = BN_PADL + (i + 0.5) / B.n * pw, tw = tip.offsetWidth;
  w.querySelector('.bgd').style.left = gx.toFixed(1) + 'px';
  tip.style.left = (gx + 12 + tw > r.width ? gx - 12 - tw : gx + 12).toFixed(1) + 'px';
  w.classList.add('hv');
}
$('mextra').addEventListener('pointermove', ev => { const w = ev.target.closest && ev.target.closest('.bnw'); BNP.x = w ? ev.clientX : null; bnHover($('mextra')); });
$('mextra').addEventListener('pointerleave', () => { BNP.x = null; bnHover($('mextra')); });
const bnPlot = w => { const r = w.getBoundingClientRect(); return { r, pw: Math.max(1, r.width - BN_PADL - 4) }; };   // (its plot: right of its names)
winWire($('mextra'), e => { const w = e.target.closest && e.target.closest('.bnw'); return !w || !BNP.on || !BNP.B ? null : { W: BW, el: w, geo: () => { const P = bnPlot(w); return [P.r.left, BN_PADL, P.pw]; } }; },
  (on, h) => { h.el.classList.toggle('grab', on); if (on) { BNP.x = null; bnHover($('mextra')); } });
// a press outside the popup closes it, however soon after it opened and wherever (the same spot as the cell too)
modal.addEventListener('mousedown', e => { if (e.target === modal) { e.preventDefault(); closeDetail(); } });
$('mclose').onclick = closeDetail;
const cvSize = new WeakMap();
const cvRO = new ResizeObserver(es => {
  let turned = false; for (const e of es) { const o = cvSize.get(e.target), w = e.contentRect.width; if (o && o[0] && w && Math.abs(o[0] - w) > 0.5) turned = true; cvSize.set(e.target, [w, e.contentRect.height]); }
  if (modalCid && lastBig) drawBigGraph.apply(null, lastBig); else if (modalCid && turned) refreshModal(false, true); if (HP.shown) drawPrev();   // (a new size: drawn again now, not at the next tick)
});
// a big graph's canvas size: kept by the observer once seen, so no draw reads it after the tick's writes
function cvDims(cv) {
  let d = cvSize.get(cv);
  if (!d || !d[0] || !d[1]) { if (!d) cvRO.observe(cv); d = [cv.clientWidth, cv.clientHeight]; cvSize.set(cv, d); }   // (seen hidden: read again)
  return d;
}
function graphCtx(cv) {
  const [cw, ch] = cvDims(cv), dpr = window.devicePixelRatio || 1, w = Math.round(cw * dpr), h = Math.round(ch * dpr);
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, w, h);
  return { ctx, w, h, dpr };
}
function yCaption(ctx, dpr, text, x) { if (!text) return; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#555'; ctx.font = (10 * dpr) + CVF; ctx.fillText(text, x == null ? 4 * dpr : x, 1 * dpr); }
// where a graph's unit goes, left of its scale's numbers (tickW: the widest of them), further left for a long unit
// (Mbit/s beside 1,000), but never nearer the numbers than a short unit sits beside short ones (RPM beside 1,200).
// need: the room on the
// left that takes (a preview's narrow scale grows to it)
const CAP_GAP = 18;
function unitPlace(ctx, dpr, padL, unit, tickW) {
  ctx.font = (10 * dpr) + CVF;
  const uw = ctx.measureText(unit).width, x0 = uw > 24 * dpr ? padL - 40 * dpr - uw : padL - 54 * dpr;
  return { x: Math.max(4 * dpr, Math.min(x0, padL - 6 * dpr - tickW - CAP_GAP * dpr - uw)), need: 4 * dpr + uw + CAP_GAP * dpr + tickW + 6 * dpr };
}
// a graph's scale (the popup's and the tiles'): at least a sensible span for its unit, so a steady reading's one-step
// change stays a small step (52 to 53 C filled the whole graph); its top at its highest value, unless a few spikes stand
// far above the rest (a second at 1,702 fps over a line at 230): then it follows the rest and the spikes are cut at the
// top; and never below zero for a reading that never is
const MIN_SPAN = { '°C': 10, '°F': 18, '%': 10, 'RPM': 200, 'W': 20, 'V': 0.1, 'A': 2, 'MHz': 200, 'FPS': 20, 'GB': 1, 'MB': 1024, 'ms': 5 };
const minSpanOf = u => MIN_SPAN[u] || 0;
function scaleTop(vals, unit) {
  let max = -Infinity; for (const v of vals) if (v > max) max = v;
  if (vals.length < 20 || unit === '%' || isYNu(unit)) return { top: max, cut: false, max };   // (0 to 100 is a scale already)
  // cut only far spikes, more than half again over the usual top: a temperature's short peak or a burst stays whole,
  // and so does every burst of a reading that sits at 0, give or take a little noise (a drive's rate, a fan stopped
  // at idle): its usual top is next to nothing of the range. A steady line (a capped fps) still has its far spike cut
  // (no far spike: more than one in twenty stands nearer to the highest than to the lowest. Known without sorting)
  { let lo0 = Infinity, m = 0; for (const v of vals) if (v < lo0) lo0 = v; for (const v of vals) if (max - v <= v - lo0) m++; if (m >= vals.length - Math.floor(vals.length * 0.95)) return { top: max, cut: false, max }; }
  const s = vals.slice().sort((a, b) => a - b), p = s[Math.floor(s.length * 0.95)], lo = s[0];
  // (at 0 within its own noise: never cut; and a spike is one or two points far up, a glitch, where bursts are more)
  const floor = Math.abs(lo) <= p - lo && Math.abs(p) <= (max - lo) * 0.01, far = vals.filter(v => v > p + (max - p) / 2).length;
  return !floor && far <= 2 && max - p > Math.max(p - lo, Math.abs(p) * 0.5) ? { top: p, cut: true, max } : { top: max, cut: false, max };
}
// the popup's big graph: the part of the range its window shows (BW: all of it unless zoomed
// or moved) as a smooth line over a band from the lowest to the highest of what each point stands for (a point of its
// own on a short range: its average up to its peak), the window's average dashed, its value on the right; the gate
// lines, time along the bottom. A Yes/No graph keeps its steps; the hover preview its line over its area
const BIG_PADL = PHONE ? 42 : 84, BIG_PADR = PHONE ? 10 : 84;   // (the plot in the middle of the popup: the scale on the left, the average's label on the right; on a phone as wide as it gets, its unit and average are said above and below)
function drawBigGraph(cv, data, det, dec, unit, gateInView, maxData, spanMs, preview, avOver, pkOver) {   // (avOver: the window's average when the points drawn aren't what it is of: 15 min, 6 s buckets of the seconds)
  const { ctx, w, h, dpr } = graphCtx(cv);
  const nn = x => x !== null && x !== undefined;
  data = data || [];
  const all = data.filter(nn);
  if (all.length < 2) {
    if (!preview) bigMap = null;
    ctx.fillStyle = '#555'; ctx.font = (12 * dpr) + CVF; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.fillText(!preview && bigRange !== '15m' && !histReady() ? 'loading...' : 'no history here yet', (preview ? 10 : BIG_PADL) * dpr, 20 * dpr);
    return;
  }
  const n = data.length, Wn = preview ? { a: 0, b: 1 } : BW, i0 = Wn.a * (n - 1), i1 = Math.max(i0 + 1e-6, Wn.b * (n - 1));
  const j0 = Math.max(0, Math.floor(i0 + 1e-9)), j1 = Math.min(n - 1, Math.ceil(i1 - 1e-9));
  // (the scale, the average and the peak: the window's own points; drawing reaches the one past each edge)
  const k0 = Math.ceil(i0 - 1e-9) <= Math.floor(i1 + 1e-9) ? Math.max(0, Math.ceil(i0 - 1e-9)) : j0, k1 = Math.ceil(i0 - 1e-9) <= Math.floor(i1 + 1e-9) ? Math.min(n - 1, Math.floor(i1 + 1e-9)) : j1;
  let vals = data.slice(k0, k1 + 1).filter(nn), pvals = (maxData || []).slice(k0, k1 + 1).filter(nn);
  const gap = !vals.length;
  if (gap) { vals = all; pvals = (maxData || []).filter(nn); }   // (a window on a gap: the whole range's scale)
  let padL = (preview ? 58 : BIG_PADL) * dpr;
  const padR = (preview ? 8 : BIG_PADR) * dpr, padT = 10 * dpr, padB = (preview ? 36 : 26) * dpr, yn = isYNu(unit), ynO = unit === 'On/Off';
  if (yn) data = data.map(x => nn(x) ? x : 0);   // (an empty minute of a Yes/No graph is No: the line drops to it)
  let dLo = Math.min(...vals);
  const sc = scaleTop(pvals.length ? vals.concat(pvals) : vals, unit), floor0 = dLo >= 0;
  let dHi = sc.top;
  if (yn) { dLo = 0; dHi = 1; }
  if (gateInView) { for (const x of [det.y, det.r]) if (x !== undefined) { if (det.below) dLo = Math.min(dLo, x); else dHi = Math.max(dHi, x); } }   // (a line bad below lowers the floor)
  const mag = Math.max(Math.abs(dLo), Math.abs(dHi), 1e-6), minSpan = Math.max(minSpanOf(unit), mag * 0.06, dec ? Math.pow(10, -dec) * 4 : 2);   // a flat 0 gets -1..1, not 8 decimals
  if (dHi - dLo < minSpan) { const mid = (dLo + dHi) / 2; dLo = mid - minSpan / 2; dHi = mid + minSpan / 2; if (floor0 && dLo < 0) { dHi -= dLo; dLo = 0; } }
  const pad = (dHi - dLo) * 0.12; dLo -= pad; dHi += pad;
  if (floor0 && dLo < 0) dLo = 0;
  const rawStep = yn ? 1 : (dHi - dLo) / 3, pw = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = yn ? 1 : [1, 2, 5, 10].map(m => m * pw).find(s => s >= rawStep) || 10 * pw;
  const stepDec = step >= 1 ? 0 : Math.ceil(-Math.log10(step) - 1e-9);
  const lo = yn ? -0.25 : Math.max(floor0 ? 0 : -Infinity, Math.floor(dLo / step) * step), hi = yn ? 1.25 : Math.ceil(dHi / step) * step;
  // the scale's numbers: the widest decides where the unit goes, and a preview's narrow scale gets the room wide ones
  // need ("1,200" with "RPM" beside it)
  // (a phone's own graph has less room beside it: no decimals from a thousand on, "40k" from ten thousand on)
  const nTicks = yn ? 1 : Math.round((hi - lo) / step), slim = PHONE && !preview && !yn && step >= 1 && hi >= 1000, tickTxt = v => yn ? ynW(ynO, v) : slim ? (hi >= 10000 ? kLabel(Math.round(v)) : Math.round(v).toLocaleString('en-US')) : dec ? v.toFixed(Math.max(dec, stepDec)) : (step >= 1 ? Math.round(v).toLocaleString('en-US') : v.toFixed(stepDec));
  ctx.font = (11 * dpr) + CVF; let tickW = 0;
  for (let i = 0; i <= nTicks; i++) tickW = Math.max(tickW, ctx.measureText(tickTxt(yn ? i : lo + i * step)).width);
  if (preview && !yn && unit) padL = Math.max(padL, unitPlace(ctx, dpr, padL, unit, tickW).need);
  // (a value past the scale, a cut spike, is drawn at its edge)
  const plotW = w - padL - padR, X = i => padL + (i - i0) / (i1 - i0) * plotW, Y = v => h - padB - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * (h - padT - padB);
  ctx.font = (11 * dpr) + CVF; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= nTicks; i++) {
    const v = yn ? i : lo + i * step, y = Y(v);
    ctx.strokeStyle = gv('#1e1e1e'); ctx.lineWidth = dpr; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
    ctx.fillStyle = '#666'; ctx.fillText(tickTxt(v), padL - 6 * dpr, y);
  }
  const span = spanMs || HLEN * 1000;
  ctx.textBaseline = 'top'; ctx.fillStyle = '#666';
  if (preview) {
    const tAt = f => { const d2 = new Date(Date.now() - span * (1 - f)); const hm = p2(d2.getHours()) + ':' + p2(d2.getMinutes()); return span >= 2 * 86400000 ? d2.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + hm : hm; };
    ctx.textAlign = 'left'; ctx.fillText(tAt(0), padL + 3 * dpr, h - padB + 8 * dpr);
    ctx.textAlign = 'center'; ctx.fillText(tAt(0.5), (padL + w - padR) / 2, h - padB + 8 * dpr);
    ctx.textAlign = 'right'; ctx.fillText('now', w - padR, h - padB + 8 * dpr);
    ctx.textAlign = 'center'; ctx.fillStyle = '#555';
    ctx.fillText(span >= 2 * 86400000 ? 'last ' + Math.round(span / 86400000) + ' days' : span >= 3600000 ? 'last ' + Math.round(span / 3600000) + (span >= 5400000 ? ' hours' : ' hour') : 'last 15 minutes', (padL + w - padR) / 2, h - padB + 22 * dpr);
  } else {   // (the window's start, middle and end: a date from 2 days on, else the time; now when it ends now)
    const ws = span * (Wn.b - Wn.a), at = f => new Date(Date.now() - span * (1 - f)), lab = d => ws >= 2 * 86400000 ? dMon(d) : p2(d.getHours()) + ':' + p2(d.getMinutes());
    ctx.textAlign = 'left'; ctx.fillText(lab(at(Wn.a)), padL + 3 * dpr, h - padB + 8 * dpr);
    ctx.textAlign = 'center'; ctx.fillText(lab(at((Wn.a + Wn.b) / 2)), padL + plotW / 2, h - padB + 8 * dpr);
    ctx.textAlign = 'right'; ctx.fillText(Wn.b > 0.999 ? 'now' : lab(at(Wn.b)), w - padR, h - padB + 8 * dpr);
  }
  if (!yn && unit && (preview || !PHONE)) yCaption(ctx, dpr, unit, unitPlace(ctx, dpr, padL, unit, tickW).x);   // (see unitPlace)
  const yGy = det.y !== undefined ? Y(det.y) : null, rGy = det.r !== undefined ? Y(det.r) : null;
  const gateClose = yGy !== null && rGy !== null && Math.abs(yGy - rGy) < 15 * dpr;
  for (const g of [['y', '#e6c84a'], ['r', '#e5484d'], ['y2', '#e6c84a'], ['r2', '#e5484d']]) {
    const gv = det[g[0]];
    if (gv === undefined || gv < lo || gv > hi) continue;
    const gy = Y(gv);
    ctx.strokeStyle = g[1]; ctx.globalAlpha = 0.55; ctx.setLineDash([5 * dpr, 4 * dpr]); ctx.lineWidth = dpr;
    ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (g[0] === 'y' && gateClose) continue;
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = g[1]; ctx.globalAlpha = 0.85;
    ctx.fillText(yn ? lnTxt(gv, 0, { unit: 'Yes/No', kind: ynO ? 'screen' : '' }, g[0].length > 1 ? !det.below : !!det.below) : dec ? (+gv).toFixed(dec) : String(gv), w - padR - 3 * dpr, gy - 2 * dpr); ctx.globalAlpha = 1;
  }
  // the window's average, dashed across, its value on the right
  if (!preview && !yn && vals.length && !gap) {   // (a window on a gap has no average: its stats say --)
    const av = typeof avOver === 'number' && isFinite(avOver) ? avOver : vals.reduce((p, q) => p + q, 0) / vals.length, ay = Y(av);
    ctx.strokeStyle = gv('#474747'); ctx.setLineDash([5 * dpr, 5 * dpr]); ctx.lineWidth = dpr;
    ctx.beginPath(); ctx.moveTo(padL, ay); ctx.lineTo(w - padR, ay); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = (11.5 * dpr) + CVF; ctx.fillStyle = '#7c7c7c'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const num = noNeg0(dec ? av.toFixed(dec) : Math.round(av).toLocaleString('en-US')), room = padR - 10 * dpr;
    let t = 'avg ' + num + (unit ? ' ' + unit : ''); if (ctx.measureText(t).width > room) t = 'avg ' + num;
    if (!PHONE) ctx.fillText(t, w - padR + 8 * dpr, ay);
  }
  const rv = preview ? preview.rev : bigRev(), tc = cellTint(preview ? HP.cid : modalCid);   // (Spectrum: the cell's colour)
  ctx.save();
  { const x0 = preview ? 0 : padL - dpr, x1 = rv < 1 ? padL + plotW * rv : preview ? w : w - padR + dpr; ctx.beginPath(); ctx.rect(x0, 0, Math.max(0, x1 - x0), h); ctx.clip(); }
  let bk = null;
  if (preview || yn) {
    // runs of values; where nothing was measured the line stops (no straight line across a gap)
    const runs = arr => { const out = []; let cur = null; arr.forEach((v, i) => { if (v === null || v === undefined) { cur = null; return; } if (!cur) out.push(cur = []); cur.push(i); }); return out; };
    const path = (arr, rs) => { ctx.beginPath(); for (const run of rs) run.forEach((i, j) => j ? ctx.lineTo(X(i), Y(arr[i])) : ctx.moveTo(X(i), Y(arr[i]))); };
    if (maxData) { path(maxData, runs(maxData)); ctx.strokeStyle = tc ? hexA(tc, 0.3) : 'rgba(201,201,201,0.30)'; ctx.lineWidth = 1.2 * dpr; ctx.lineJoin = 'round'; ctx.stroke(); }
    const rs = runs(data);
    path(data, rs); ctx.strokeStyle = tc || '#c9c9c9'; ctx.lineWidth = 1.8 * dpr; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = tc || '#c9c9c9';   // a value on its own between gaps still shows, as a dot
    for (const run of rs) if (run.length === 1) { ctx.beginPath(); ctx.arc(X(run[0]), Y(data[run[0]]), 1.5 * dpr, 0, 7); ctx.fill(); }
    if (!maxData) {
      ctx.beginPath();
      for (const run of rs) { run.forEach((i, j) => j ? ctx.lineTo(X(i), Y(data[i])) : ctx.moveTo(X(i), Y(data[i]))); ctx.lineTo(X(run[run.length - 1]), h - padB); ctx.lineTo(X(run[0]), h - padB); ctx.closePath(); }
      const grad = ctx.createLinearGradient(0, padT, 0, h - padB); grad.addColorStop(0, tc ? hexA(tc, 0.16) : 'rgba(201,201,201,0.16)'); grad.addColorStop(1, tc ? hexA(tc, 0) : 'rgba(201,201,201,0)');
      ctx.fillStyle = grad; ctx.fill();
    }
  } else {
    // its points: one per 4 px at most, each the average of what it stands for (the line) and the lowest to the highest
    // of it and of its peaks (the band); a point of its own each on a short range. A gap stops both
    // (they stand on fixed steps of the range, so a drag moves them instead of changing their shape)
    const nb = Math.max(2, Math.floor(plotW / dpr / 4)), cnt = i1 - i0 + 1, st = cnt > nb * 1.25 ? Math.ceil(cnt / nb) : 1;
    const pts = [];
    for (let i = Math.max(0, Math.floor(j0 / st) * st); i <= j1; i += st) {
      const e = Math.min(j1 + 1, i + st); let s = 0, c = 0, l = Infinity, u = -Infinity;
      for (let k = i; k < e; k++) { const v = data[k]; if (!nn(v)) continue; s += v; c++; if (v < l) l = v; if (v > u) u = v; const m = maxData ? maxData[k] : null; if (nn(m) && m > u) u = m; }
      pts.push(c ? [(i + e - 1) / 2, s / c, l, u] : null);
    }
    if (st > 1) bk = pts;
    const runs = []; let cur = null; for (const q of pts) { if (!q) { cur = null; continue; } if (!cur) runs.push(cur = []); cur.push(q); }
    // (through them as a smooth curve, Catmull-Rom as Bezier)
    const curve = (P, start) => {
      if (start) ctx.moveTo(P[0][0], P[0][1]); else ctx.lineTo(P[0][0], P[0][1]);
      for (let k = 0; k < P.length - 1; k++) { const a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)], lo = Math.min(b[1], c[1]), hi = Math.max(b[1], c[1]), y = v => Math.max(lo, Math.min(hi, v));   // (between its two points: no dip under what was read, beside a peak)
        ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, y(b[1] + (c[1] - a[1]) / 6), c[0] - (d[0] - b[0]) / 6, y(c[1] - (d[1] - b[1]) / 6), c[0], c[1]); }
    };
    ctx.beginPath();
    for (const r of runs) if (r.length > 1) { curve(r.map(q => [X(q[0]), Y(q[3])]), true); curve(r.slice().reverse().map(q => [X(q[0]), Y(q[2])]), false); ctx.closePath(); }
    ctx.fillStyle = tc ? hexA(tc, 0.16) : 'rgba(255,255,255,0.13)'; ctx.fill();
    ctx.beginPath(); for (const r of runs) if (r.length > 1) curve(r.map(q => [X(q[0]), Y(q[1])]), true);
    ctx.strokeStyle = tc || '#ececec'; ctx.lineWidth = 2 * dpr; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.fillStyle = tc || '#ececec';
    for (const r of runs) if (r.length === 1) { ctx.beginPath(); ctx.arc(X(r[0][0]), Y(r[0][1]), 1.8 * dpr, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  if (sc.cut && sc.max > hi && !yn && rv >= 1) {   // a spike cut at the top says how high it went, beside it
    const src = maxData || data; let at = -1, mv = -Infinity;
    for (let i = preview ? 0 : k0; i <= (preview ? n - 1 : k1); i++) { const v = src[i]; if (v !== null && v !== undefined && v > mv) { mv = v; at = i; } }
    if (at >= 0 && !preview && typeof pkOver === 'number' && isFinite(pkOver) && pkOver > mv) mv = pkOver;   // (15 min: the window's top second, as the max under it, not its 6 s bucket's average)
    if (at >= 0 && X(at) >= padL - 1 && X(at) <= w - padR + 1) {
      const txt = 'peak ' + (dec ? (+mv).toFixed(dec) : Math.round(mv).toLocaleString('en-US'));
      ctx.font = (11 * dpr) + CVF; ctx.textBaseline = 'top'; ctx.fillStyle = '#8a8a8a';
      const x = X(at), right = x + 6 * dpr + ctx.measureText(txt).width <= w - padR;
      ctx.textAlign = right ? 'left' : 'right'; ctx.fillText(txt, right ? x + 6 * dpr : x - 6 * dpr, padT + 1 * dpr);
    }
  }
  if (preview) return;
  bigMap = { padL, padR, padT, padB, w, h, Y, n, data, maxData, span, dec, unit, rv, i0, i1, bk };
  if (HV.on) kickHover();
}
// a fan's curve in the popup: temperature 0-100 along the bottom, the live point on it
function drawCurveChart(cv, c, e) {
  const { ctx, w, h, dpr } = graphCtx(cv);
  // (its scale and unit as the graph above it has them: the same room on the left)
  const padL = BIG_PADL * dpr, padR = 10 * dpr, padT = 12 * dpr, padB = 38 * dpr;
  const pts = c.curve.pts.slice().sort(ptOrd);
  const src = BYKEY.get(c.curve.src), cr = curveRange(src);
  const ax = niceAxis(Math.max(500, Math.max(...pts.map(p => p[1]), e.v || 0) * 1.12), 5), yMax = ax.max;
  const X = t => padL + (t - cr.min) / (cr.max - cr.min) * (w - padL - padR), Y = v => h - padB - v / yMax * (h - padT - padB);
  ctx.font = (11 * dpr) + CVF; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; let tickW = 0;
  for (let v = 0; v <= yMax + 1e-9; v += ax.step) { const y = Y(v), tx = v.toLocaleString('en-US'); tickW = Math.max(tickW, ctx.measureText(tx).width); ctx.strokeStyle = gv('#1e1e1e'); ctx.lineWidth = dpr; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke(); ctx.fillStyle = '#666'; ctx.fillText(tx, padL - 6 * dpr, y); }
  ctx.textBaseline = 'top'; ctx.fillStyle = '#666';
  for (let t = cr.min; t <= cr.max; t += cr.step) { ctx.textAlign = t === cr.min ? 'left' : t === cr.max ? 'right' : 'center'; ctx.fillText(t, X(t) + (t === cr.min ? 3 * dpr : 0), h - padB + 8 * dpr); }
  ctx.textAlign = 'center'; ctx.fillStyle = '#555'; ctx.fillText((src ? src.label : 'temperature') + ' ' + tempUnit(src), (padL + w - padR) / 2, h - padB + 22 * dpr);
  if (!PHONE) yCaption(ctx, dpr, 'RPM', unitPlace(ctx, dpr, padL, 'RPM', tickW).x);   // (no room beside the numbers there; the live point says it)
  ctx.save(); ctx.beginPath(); ctx.rect(padL, padT - 6 * dpr, w - padL - padR, h - padT - padB + 6 * dpr); ctx.clip();
  // (the tolerance isn't drawn: it only decides whether the fan is on its curve)
  // past its first and last points a fan keeps their speed: dashed to the edges of the graph
  const p0 = pts[0], pn = pts[pts.length - 1], x0 = X(p0[0]), xn = X(pn[0]);
  ctx.beginPath();
  if (x0 > padL) { ctx.moveTo(padL, Y(p0[1])); ctx.lineTo(x0, Y(p0[1])); }
  if (xn < w - padR) { ctx.moveTo(xn, Y(pn[1])); ctx.lineTo(w - padR, Y(pn[1])); }
  ctx.strokeStyle = '#8f8f8f'; ctx.globalAlpha = 0.65; ctx.lineWidth = 1.4 * dpr; ctx.setLineDash([5 * dpr, 4 * dpr]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1])));
  ctx.strokeStyle = '#8f8f8f'; ctx.lineWidth = 1.8 * dpr; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = '#bdbdbd'; for (const p of pts) { ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 3 * dpr, 0, 7); ctx.fill(); }
  ctx.restore();
  if (src && src.v != null && e.v != null) {
    const t = Math.max(cr.min, Math.min(cr.max, src.v));
    ctx.strokeStyle = '#e8e8e8'; ctx.globalAlpha = 0.4; ctx.setLineDash([4 * dpr, 4 * dpr]); ctx.lineWidth = dpr;
    ctx.beginPath(); ctx.moveTo(X(t), padT); ctx.lineTo(X(t), h - padB); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.fillStyle = e.offCurve ? COLORS.yellow : '#e8e8e8'; ctx.beginPath(); ctx.arc(X(t), Y(e.v), 4.5 * dpr, 0, 7); ctx.fill();
    const lbl = 'now: ' + src.v.toFixed(0) + ' ' + tempUnit(src) + ', ' + Math.round(e.v).toLocaleString('en-US') + ' RPM' + (e.curve ? ', curve ' + Math.round(e.curve.exp).toLocaleString('en-US') : '');
    ctx.fillStyle = '#cfcfcf'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(lbl, Math.max(X(t) - 8 * dpr, padL + ctx.measureText(lbl).width + 2 * dpr), padT);
  }
}
// the popup graph's hover: a guide line and a dot glide to the pointer along the line, with value and time beside it
const mhover = document.createElement('canvas'); mhover.id = 'mhover'; mgsec.appendChild(mhover);
const mtip = document.createElement('div'); mtip.id = 'mtip'; mgsec.appendChild(mtip);
const HV = { on: false, tx: 0, cx: null, a: 0, raf: 0 };
mgraph.addEventListener('mousemove', e => { HV.tx = e.clientX - mgraph.getBoundingClientRect().left; HV.on = true; kickHover(); });
mgraph.addEventListener('mouseleave', () => { HV.on = false; kickHover(); });
function kickHover() { if (!HV.raf) HV.raf = requestAnimationFrame(hoverStep); }
// (the drawn points [index, average, lowest, highest] at index f: between the two around it; none across a gap)
function bkAt(bk, f, j = 1) {
  let p = null, gap = false;
  for (const q of bk) {
    if (!q) { gap = true; continue; }
    if (q[0] >= f) return !p ? (gap ? null : q[j]) : gap ? null : p[j] + (q[j] - p[j]) * (f - p[0]) / Math.max(1e-9, q[0] - p[0]);
    p = q; gap = false;
  }
  return p && !gap ? p[j] : null;
}
function valAt(arr, f) { const i = Math.floor(f), j = Math.min(arr.length - 1, i + 1), a = arr[i], b = arr[j]; if (a === null || a === undefined) return b === null || b === undefined ? null : b; if (b === null || b === undefined) return a; return a + (b - a) * (f - i); }
function hoverStep(t) {
  HV.raf = 0;
  // (the glide was tuned on a 240 Hz screen, a frame every 4.17 ms: the same speed on any refresh rate)
  const dt = HV.t && t ? Math.min(64, t - HV.t) : 1000 / 60; HV.t = t || 0;
  const kf = f => 1 - Math.pow(1 - f, dt / 4.17);
  const M = bigMap, dpr = window.devicePixelRatio || 1, W = mgraph.offsetWidth, Hh = mgraph.offsetHeight;
  const box = mgraph.offsetLeft + ',' + mgraph.offsetTop + ',' + W + ',' + Hh;
  if (mhover._box !== box) { mhover._box = box; mhover.style.left = mgraph.offsetLeft + 'px'; mhover.style.top = mgraph.offsetTop + 'px'; mhover.style.width = W + 'px'; mhover.style.height = Hh + 'px'; }
  if (mhover.width !== Math.round(W * dpr)) mhover.width = Math.round(W * dpr);
  if (mhover.height !== Math.round(Hh * dpr)) mhover.height = Math.round(Hh * dpr);
  const ctx = mhover.getContext('2d'); ctx.clearRect(0, 0, mhover.width, mhover.height);
  const snap = !motionOn();   // (animations off or minimal: the guide sits on the pointer, no glide or fade)
  HV.a = snap ? (HV.on && M ? 1 : 0) : HV.a + ((HV.on && M ? 1 : 0) - HV.a) * kf(0.24);
  if (!M || (!HV.on && HV.a < 0.02)) { mtip.style.opacity = 0; HV.cx = HV.on ? HV.cx : null; HV.t = 0; return; }
  const plotL = M.padL / dpr, plotR = (M.w - M.padR) / dpr, tx = Math.max(plotL, Math.min(plotL + (plotR - plotL) * (M.rv == null ? 1 : M.rv), HV.tx));   // (within the part drawn in so far)
  HV.cx = HV.cx === null || snap ? tx : HV.cx + (tx - HV.cx) * kf(0.28);
  const yn = isYNu(M.unit), f = M.i0 + (HV.cx - plotL) / Math.max(1, plotR - plotL) * (M.i1 - M.i0), v0 = M.bk ? bkAt(M.bk, f) : valAt(M.data, f), X = HV.cx * dpr;
  const v = v0 === null && yn ? 0 : v0;   // (a Yes/No graph's empty minute reads No, its dot on the No line)
  ctx.globalAlpha = HV.a; ctx.strokeStyle = 'rgba(232,232,232,0.28)'; ctx.lineWidth = dpr; ctx.setLineDash([3 * dpr, 3 * dpr]);
  ctx.beginPath(); ctx.moveTo(X, M.padT); ctx.lineTo(X, M.h - M.padB); ctx.stroke(); ctx.setLineDash([]);
  let tipY = M.padT / dpr + 8;
  const peak = !M.maxData ? null : M.bk ? bkAt(M.bk, f, 3) : valAt(M.maxData, f);   // (the peak of the same points the line is drawn from: never under it)
  if (M.maxData) { const pv = peak; if (pv !== null) { ctx.fillStyle = '#8a8a8a'; ctx.beginPath(); ctx.arc(X, M.Y(pv), 2.6 * dpr, 0, 7); ctx.fill(); } }
  if (v !== null) { const Y = M.Y(v); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.arc(X, Y, 8 * dpr, 0, 7); ctx.fill(); ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.arc(X, Y, 3.6 * dpr, 0, 7); ctx.fill(); tipY = Y / dpr; }
  ctx.globalAlpha = 1;
  const when = new Date(Date.now() - M.span * (1 - f / Math.max(1, M.n - 1)));
  const hm = hhmmD(when), day = M.span >= 2 * 86400000 ? when.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + dMon(when) + ' ' : '';
  const fm = x => x === null ? (yn ? ynW(M.unit === 'On/Off', 0) : '--') : yn ? ynW(M.unit === 'On/Off', x >= 0.5) : noNeg0(M.dec ? x.toFixed(M.dec) : Math.round(x).toLocaleString('en-US'));
  const html = '<b>' + fm(v) + '</b> ' + esc(yn ? '' : M.unit || '') + (peak !== null && M.maxData ? '<em>peak ' + fm(peak) + '</em>' : '') + '<em>' + day + hm + '</em>';
  if (mtip._h !== html) { mtip.innerHTML = html; mtip._h = html; mtip._w = mtip.offsetWidth; mtip._hh = mtip.offsetHeight; }   // (its size read when it changes, not every frame)
  const tw = mtip._w, th = mtip._hh;
  let lx = mgraph.offsetLeft + HV.cx + 14; if (lx + tw > mgraph.offsetLeft + W) lx = Math.max(mgraph.offsetLeft + Math.min(0, W - tw), mgraph.offsetLeft + HV.cx - tw - 14);
  const ly = mgraph.offsetTop + Math.max(0, Math.min(Hh - th, tipY - th - 10));
  mtip.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px)'; mtip.style.opacity = HV.a > 0.5 ? 1 : 0;
  if (Math.abs(tx - HV.cx) > 0.3 || (HV.on ? HV.a < 0.99 : HV.a > 0.02)) kickHover(); else HV.t = 0;
}

