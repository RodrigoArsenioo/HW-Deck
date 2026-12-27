// ---------- game sessions ----------
const gmodal = $('gmodal');
// a closed popup lets go of its list (else thousands of rows stay in the page all day) and of Customize (else its
// readings stay subscribed)
// (after the fade: emptied as it starts to close, the card would shrink and jump while it faded)
const afterFade = (el, fn) => setTimeout(() => { if (!el.classList.contains('open')) fn(); }, spdMs(PHONE ? 380 : 250));   // (a phone's sheet goes down with all that is on it)
const wxBarTint = k => { const w = wxCell(k), c = w ? cellTint(w.cid) : null; return c ? ';--cc:' + c : ''; };   // (a cell's share bar in its colour under Spectrum)
// a day's band stuck at the top of Sessions or Warning history: marked, so a fade under it lets the sessions slide
// away under it instead of being cut by a straight line
function dayStuck(card) { if (!card.isConnected) return; const ct = card.getBoundingClientRect().top + card.clientTop + (PHONE ? card.querySelector('.mhead').offsetHeight : 0), up = card.scrollTop > 0, days = [...card.querySelectorAll('#glist > .gx-day, #wlist > .gx-day')]; let top = null; if (up) for (const el of days) if (Math.abs(el.getBoundingClientRect().top - ct) < 1.5) top = el; for (const el of days) el.classList.toggle('stuck', el === top); if (top) { const n = top.nextElementSibling; top.classList.toggle('flush', !!n && n.getBoundingClientRect().top > top.getBoundingClientRect().bottom - 2); } }   // (the days passed all sit stuck under the last one: only that one, on top, gets the fade)
for (const id of ['gmodal', 'wmodal']) {
  const card = $(id).querySelector('.mcard'), list = card.querySelector('#glist, #wlist') || card; let q = 0;
  const go = () => { if (!q) q = requestAnimationFrame(() => { q = 0; dayStuck(card); }); };
  card.addEventListener('scroll', go, { passive: true }); new MutationObserver(go).observe(list, { childList: true, subtree: true }); { const o = new ResizeObserver(go); for (const el of [list, card.querySelector('#gsum, #wsum')]) if (el) o.observe(el); }   // (scrolled, or the list drawn again)
}
new MutationObserver(() => {
  if (gmodal.classList.contains('open')) return;
  if (gxLive.on !== false && host) { gxLive.on = false; send({ t: 'gamesLive', on: false }); }   // (no more Now playing until it opens again)
  gxNow = null;   // (what was playing then: a game under a minute that ends meanwhile writes no line, and would come back as a ghost)
  afterFade(gmodal, () => {
    gxCmp = null; gmodal.classList.remove('cmp');
    if ($('glist').firstChild) { $('glist').innerHTML = ''; gxSs = []; gxTl.length = 0; }
    gxText = '';
    if (GZ.on) { GZ.on = false; renderGz(); }
  });
}).observe(gmodal, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(() => { if (!$('wmodal').classList.contains('open')) afterFade($('wmodal'), () => { if ($('wlist').firstChild) { $('wlist').innerHTML = ''; wGroups = []; for (const k in WXC) delete WXC[k]; } }); }).observe($('wmodal'), { attributes: true, attributeFilter: ['class'] });
let lastGameCount = 0;
$('gamesBtn').onclick = () => { gxTlW.clear(); GX.W.reset(); GX.wkey = null; gxCmp = null; gmodal.classList.remove('cmp'); pkMode('g', null, true); gmodal.classList.add('open'); $('glist').innerHTML = skelRows(); recKey = null; gxLoaded = false; renderRec(); if (host) { send({ t: 'games' }); gxLive.on = true; send({ t: 'gamesLive', on: true }); } else renderGames(''); };
let gxLoaded = false;   // the log is in since the popup opened (Start names the next "Session n" from it)
// ---- sessions of your own: Start records one (the host follows it like a game's, beside any game), each running one
// shows on top with its name (change it there), its time so far and Stop ----
let recKey = null, recHold = 0;
const recClock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + x).slice(-2); };
function renderRec() {
  const box = $('grun'), rs = feed.rec || [], k = rs.map(x => x[0]).join();
  if (k !== recKey) {   // (drawn again only when one starts or stops: a name being typed stays)
    const an = recKey !== null && motionMode() !== 'off' && $('gmodal').classList.contains('open'), h0 = !an ? -1 : box.hidden ? 0 : box.offsetHeight;
    recKey = k;
    // (a REC badge, its name with a pencil (click to rename), since when, a large clock, Stop)
    if (rs.length || h0 < 0) box.innerHTML = rs.map(x => '<div class="gx-rec" data-start="' + x[0] + '"><span class="gx-recb"><span class="rdot"></span>REC</span>' +
      '<label class="gx-rnw"><input class="gx-rn" value="' + esc(x[1]) + '" maxlength="60" spellcheck="false" title="Rename">' + ICONS.pen + '</label>' +
      '<span class="gx-rs">since ' + hhmm(x[0]) + '</span><span class="gx-rt"></span><button class="btn gx-stop" data-rec="stop"><i></i>Stop</button></div>').join('');
    recFold(box, h0, rs.length, k);
  }
  for (const el of box.children) setText(el.querySelector('.gx-rt'), recClock(Math.max(0, nowTs - +el.dataset.start)));
  $('grec').disabled = rs.length >= 8 || Date.now() < recHold || !gxLoaded;
}
// (the REC strip unfolds as a recording starts and folds away as the last one stops, the details' way; h0 -1:
// at once)
function recFold(box, h0, n, k) {
  if (PHONE && n && h0 <= 0) phoneTop(box);   // (it stands above the rows)
  if (h0 < 0) { box.hidden = !n; return; }
  for (const a of box.getAnimations()) a.cancel();
  box.hidden = false;
  const cs = getComputedStyle(box), vis = h => ({ height: h + 'px', marginTop: cs.marginTop, marginBottom: cs.marginBottom, opacity: 1 }), zero = { height: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0 };
  const h1 = n ? box.offsetHeight : 0;
  if (Math.abs(h1 - h0) < 1) { if (!n) { box.hidden = true; box.innerHTML = ''; } return; }
  box.style.overflow = 'hidden';
  box.animate([h0 ? vis(h0) : zero, n ? vis(h1) : zero], { duration: 300, easing: SUM_E }).onfinish = () => { box.style.overflow = ''; if (!n && recKey === k) { box.hidden = true; box.innerHTML = ''; } };
}
// the next free 'Session n'
function recName() {
  let n = 0;
  for (const nm of gxAll.filter(x => x.custom).map(x => x.game).concat((feed.rec || []).map(x => x[1]))) { const m = /^Session (\d+)$/.exec(nm || ''); if (m) n = Math.max(n, +m[1]); }
  return 'Session ' + (n + 1);
}
// (asked first: a click by mistake would record until Stop)
$('grec').onclick = () => {
  const nm = recName();
  askConfirm('Start a session?', 'It records how this PC runs until you press Stop, the way a game\'s session does: fps when a game is in front, temperatures, power, what limits it. It starts as "' + nm + '": rename it any time.', 'Start recording', () => {
    if (PK.g.mode === 'bin') pkMode('g', null);   // (its strip shows in the list, not over the bin)
    send({ t: 'rec', act: 'start', name: recName() }); recHold = Date.now() + 2000; $('grec').disabled = true; setTimeout(renderRec, 2050);   // (back on when the hold ends, not at the next tick)
  }, true);
};
$('grun').addEventListener('click', e => { const b = e.target.closest('[data-rec="stop"]'); if (!b) return; b.disabled = true; send({ t: 'rec', act: 'stop', start: +b.closest('.gx-rec').dataset.start }); });
$('grun').addEventListener('change', e => {
  if (!e.target.matches('.gx-rn')) return;
  const v = e.target.value.trim(), start = +e.target.closest('.gx-rec').dataset.start;
  if (v) send({ t: 'rec', act: 'name', start, name: v.slice(0, 60) });
  else { const r = (feed.rec || []).find(x => x[0] === start); if (r) e.target.value = r[1]; }   // (left empty: its name back)
});
$('grun').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.gx-rn')) e.target.blur(); });
// layout A of the popup: a week strip, columns that line up down the list, a session opens into
// avg / max bars against its lines and a minute by minute timeline
const GX_CHEV = '<svg class="gx-chev" viewBox="0 0 10 10"><path d="M3.5 2l3 3-3 3"/></svg>';
const GX_WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const GX_MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const gxN = v => typeof v === 'number' && isFinite(v) ? v : null;
const gxF = (v, d) => gxN(v) === null ? '--' : fmt(v, d);
// a warning in a report: its reading, worst value and unit (a Yes/No one says Yes)
const gxT = (v, d) => gxN(v) === null ? '--' : noNeg0((NFL[d] || NFL[1]).format(+v));   // (decimals as kept, no trailing zeros)
// a report item that is Intel's Distance to TjMAX (lower is worse), by its name or, renamed, its HWiNFO label
const gxTj = it => { const tj = /distance to tj ?max/i, r = it.key ? BYKEY.get(it.key) : null; return !!it.tj || tj.test(it.n) || (!!r && tj.test(r.label || '')); };   // (it.tj: marked by the host)
const gxWarn = w => { const u = typeof w[2] === 'string' ? w[2] : ''; return String(w[0]) + ' ' + (u === 'Yes/No' ? (gxN(w[1]) === null ? '--' : gxN(w[1]) >= 0.5 ? 'Yes' : 'No') : (gxT(w[1], u === 'MB' ? 0 : decFor({ unit: u })) + (u ? ' ' + u : ''))); };
// gpu-bound / cpu-bound / capped seconds while the game was in front
function gxSplit(x) {
  const g = Math.max(0, +x.g || 0), c = Math.max(0, +x.c || 0), f = Math.max(0, +x.f || 0), n = g + c + f;
  const pc = v => n ? Math.round(v / n * 100) : 0;
  const top = !n ? null : c >= g && c >= f ? ['cpu-bound', pc(c)] : g >= f ? ['gpu-bound', pc(g)] : ['capped', pc(f)];
  return { g, c, f, n, pc, top };
}
function gxNbar(sp) {
  let h = '<span class="gx-nbar">', x = 0;
  for (const [k, v] of [['gpu', sp.g], ['cpu', sp.c], ['cap', sp.f]]) { if (v && sp.n) h += '<span class="b-' + k + '" style="left:' + (x / sp.n * 100).toFixed(2) + '%;width:' + (v / sp.n * 100).toFixed(2) + '%"></span>'; x += v; }
  return h + '</span>';
}
// a reading's row: its average and its max, the max coloured by the lines it passed (no bar)
function gxRow(label, lo, hi, avg, max, y, r, unit, dec, peakOnly, below, sc, yn) {
  const A = gxN(avg), M = gxN(max);
  const lvl = below || M === null ? 0 : gxN(r) !== null && M >= r ? 2 : gxN(y) !== null && M >= y ? 1 : 0, lc = lvl === 2 ? ' r' : lvl === 1 ? ' y' : '';
  // (yn: a Yes/No reading, its average a share of Yes and its peak Yes or No)
  const av = peakOnly ? (sc ? 'of ' + sc : 'peak') : yn ? (A === null ? '--' : Math.round(A * 100) + '% yes') : gxF(A, dec);
  return '<div class="gx-rw"><span class="n" title="' + label + '">' + label + '</span><span class="a">' + av + '</span><span class="m' + lc + '">' + (yn ? (M === null ? '--' : M >= 0.5 ? 'Yes' : 'No') : gxF(M, dec) + '<u>' + unit + '</u>') + '</span></div>';
}
// the main readings a report finds by their HWiNFO names: their name in the details, where a bar starts, where it ends
// with no red line (0: from the session's own values), decimals, peak only (memory: its peak against what there is)
const GX_MAIN = {
  'GPU temp': ['GPU', 30, 90, 1], 'GPU hotspot': ['GPU hotspot', 30, 110, 1], 'GPU memory': ['GPU memory', 30, 110, 1],
  'GPU power': ['GPU power', 0, 0, 0], 'GPU usage': ['GPU usage', 0, 100, 0],
  'CPU temp': ['CPU', 30, 100, 1], 'CPU power': ['CPU power', 0, 0, 1], 'CPU usage': ['CPU usage', 0, 100, 0],
  'VRAM': ['VRAM', 0, 0, 1, true], 'RAM': ['RAM', 0, 0, 1, true] };
// a session's readings: name, unit, avg, max (all an older line has), then its lines, 1 for a main reading, the scale
// of VRAM / RAM, 1 for lines that warn below and (from 1.4.0) its key
function gxItems(x) {
  return (Array.isArray(x.items) ? x.items : []).filter(it => Array.isArray(it) && it.length >= 4).map(it => ({ n: String(it[0]), u: typeof it[1] === 'string' ? it[1] : '',
    a: gxN(it[2]), m: gxN(it[3]), y: gxN(it[4]), r: gxN(it[5]), main: it.length > 6 ? it[6] === 1 : !!GX_MAIN[it[0]], hi: gxN(it[7]), below: it[8] === 1, key: typeof it[9] === 'string' ? it[9] : null, tj: it[10] === 1, p: Number.isFinite(x.p) ? x.p : 1 }));   // (p: the decimals the line kept)
}
const gxTop = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(s => s * p >= v) * p; };
function gxItemRow(it, label, spec) {
  if (!it) return '<div class="gx-rw nil" title="Not recorded in this session: a reading you add is recorded from your next session on"><span class="n">' + label + '</span><span class="a"></span><span class="m">--</span></div>';
  let { a, m, y, r, hi, u } = it;
  if (u === 'MB') { [a, m, y, r, hi] = [a, m, y, r, hi].map(v => v === null ? null : v / 1024); u = 'GB'; }   // (memory in GB, like the cells)
  const F = /°F/.test(u), deg = c => F ? Math.round(c * 9 / 5 + 32) : c;
  const base = a !== null ? a : m, lo = /°/.test(u) ? Math.max(0, Math.min(deg(30), Math.floor((base === null ? deg(40) : base) / 10) * 10 - 10)) : 0;
  // the bar ends a little past the red line (both lines show as ticks), else at a typical limit, the scale, or the values
  let top = !it.below && r !== null && r > lo ? r + (r - lo) * 0.12 : spec && spec[2] ? (spec[1] === 30 ? deg(spec[2]) : spec[2]) : hi !== null ? hi : u === '%' ? 100 : gxTop(Math.max(m || 0, y || 0, a || 0) * 1.15);
  if (y !== null && !it.below && y >= top) top = y + (y - lo) * 0.12;
  if (!(top > lo)) top = lo + 1;
  const peak = !!(spec && spec[4]) || (hi !== null && a === null);
  const h = gxRow(label, lo, top, a, m, y, r, esc(u), Math.min(spec ? spec[3] : decFor({ unit: u }), it.p != null ? it.p : 1), peak, it.below, hi !== null ? fmt(hi, u === 'GB' ? 0 : decFor({ unit: u })) : '', u === 'Yes/No');
  const tc = keyTint(it.key);   // (Spectrum: a dot in its category's colour)
  return tc ? h.replace('<div class="gx-rw">', '<div class="gx-rw" style="--cc:' + tc + '">') : h;
}
// minute by minute: fps and its 1% low, and what limited it as each minute's share of the time in front (gpu, cpu,
// capped); gaps are minutes the game wasn't in front. Sessions before 1.3.0 only kept the call that held most of each
// minute: those minutes show that call alone
const GX_BN = [['gpu', 'gpu-bound'], ['cpu', 'cpu-bound'], ['cap', 'capped']];
const gxTl = [];   // per session in the list: its minutes, for the hover read-out
// (each session's chart window (B), by its start and game, so a redraw keeps it; the narrowest: 10 minutes)
const gxTlW = new Map();
function gxTlWin(key, N) {
  let W = gxTlW.get(key);
  if (!W) { W = mkWin({ min: () => Math.min(1, 10 / Math.max(1, W.N || 1)), draw: () => gxTlDraw(key) }); gxTlW.set(key, W); }
  if (W.N && W.N !== N && !W.whole()) {   // (a live session grew: the same minutes; a window at its end stays at the end)
    const r = W.N / N, end = W.tb >= 0.999, w = (W.tb - W.ta) * r;
    W.ta = end ? 1 - w : W.ta * r; W.tb = end ? 1 : W.tb * r; W.a = W.ta; W.b = W.tb;
  }
  W.N = N; return W;
}
// clock ticks under a session's chart for its window: start and end, and the round half hours (quarters, fives) between
// them; none that would read the same as the end (a long one gets hours apart; most of a day long: which day each end is)
function gxTicks(t0, t1, t2) {
  const N = (t1 - t0) / 60, every = NAR() ? (N > 960 ? 240 : N > 480 ? 120 : N > 240 ? 60 : N > 90 ? 30 : N > 40 ? 15 : N > 15 ? 5 : N > 6 ? 2 : 1) : N > 960 ? 180 : N > 480 ? 60 : N > 90 ? 30 : N > 40 ? 15 : N > 15 ? 5 : 1;
  const day = u => GX_WD[new Date(u * 1000).getDay()].slice(0, 3) + ' ', long = t2 - t0 >= 16 * 3600;
  const ed = !NAR() ? 9 : long ? 28 : innerWidth < 350 ? 20 : 16;   // (how near the edges one may stand, in % of the width)
  let tk = '<span class="e0">' + (long ? day(t0) : '') + hhmm(t0) + '</span>';
  const tz = new Date(t0 * 1000).getTimezoneOffset() * 60;   // (rounded on the local clock: UTC minus local, in seconds)
  for (let u = Math.ceil((t0 - tz) / 60 / every) * every * 60 + tz; u < t2; u += every * 60) {
    const pc = (u - t0) / (t1 - t0) * 100;
    if (pc > ed && pc < 100 - ed && hhmm(u) !== hhmm(t2)) tk += '<span style="left:' + pc.toFixed(2) + '%">' + hhmm(u) + '</span>';
  }
  return tk + '<span class="e1">' + (long ? day(t2) : '') + hhmm(t2) + '</span>';
}
// the window drawn on every chart of that session (the list, the compare view): the charts' view boxes, the ticks, the bar
function gxTlDraw(key) {
  for (const tl of document.querySelectorAll('#glist .gx-tl')) {
    const T = gxTl[+tl.dataset.g]; if (!T || T.key !== key) continue;
    const W = T.W, N = T.N;
    for (const [sel, h] of [['svg.gx-fpsc', 140], ['svg.gx-bnc', 40]]) { const sv = tl.querySelector(sel); if (sv) sv.setAttribute('viewBox', (W.a * N * 10).toFixed(2) + ' 0 ' + ((W.b - W.a) * N * 10).toFixed(2) + ' ' + h); }
    const t0 = T.start + W.a * N * 60, t1 = T.start + W.b * N * 60, tk = tl.querySelector('.gx-ticks');
    if (tk) { const h = gxTicks(t0, t1, Math.min(t1, T.end)); if (tk._h !== h) { tk.innerHTML = h; tk._h = h; } }
    const bar = tl.querySelector('.mbar'); if (bar) winBarDraw(bar, winBarParts(W, T.start * 1000, (T.start + N * 60) * 1000, d => hhmm(d.getTime() / 1000), '', f => Math.min(T.start + f * N * 60, T.end) * 1000 + 1));   // (+1 ms: winBarParts takes 1 ms off the end, for the day charts' midnight; a session's end second is its own)
    if (gxHz && tl.contains(gxHz)) gxHz.classList.remove('hv');
  }
}
function gxMinutes(x) {
  const tb = typeof x.tb === 'string' ? x.tb : '', tf = Array.isArray(x.tf) ? x.tf : [], tl = Array.isArray(x.tl) ? x.tl : [], tc = Array.isArray(x.tc) ? x.tc : [];
  const N = Math.max(tb.length, tf.length, tc.length), sh = [], one = [];
  for (let m = 0; m < N; m++) {
    const c = tc[m], k = tb[m] ? 'gcf'.indexOf(tb[m]) : -1;
    let s = null;
    if (Array.isArray(c) && c.length === 3) { const a = c.map(v => Math.max(0, +v || 0)), n = a[0] + a[1] + a[2]; if (n) s = a.map(v => v / n); }
    else if (k >= 0) { s = [0, 0, 0]; s[k] = 1; one[m] = true; }
    sh.push(s);
  }
  const fv = [], lv = [];
  for (let m = 0; m < N; m++) { fv.push(gxN(tf[m])); lv.push(gxN(tl[m])); }
  return { N, fv, lv, sh, one };
}
const gxHasTl = D => D.N >= 2 && (D.sh.some(Boolean) || D.fv.some(v => v !== null));
// an fps chart's scale for these values over N minutes: round steps, about 4 of them, from a little under the lowest 1%
// low to a little over the highest fps; its grid lines and y labels, and its lines and the band between fps and 1% low
// (runs of minutes with a value; a minute on its own between gaps is a short dash)
function fpsChart(all, N) {
  const mn = Math.min(...all), mx = Math.max(...all), sp0 = Math.max(1, mx - mn);
  const raw = Math.max(5, sp0 * 1.25 / 4), pw = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(s => s * pw).find(s => s >= raw);
  let lo = Math.max(0, Math.floor((mn - sp0 * 0.08) / step) * step), top = Math.ceil((mx + sp0 * 0.08) / step) * step;
  if (top - lo < 2 * step) { top += step; lo = Math.max(0, lo - step); }
  const H = 140, X = m => ((m + 0.5) * 10).toFixed(1), Y = v => (H - (Math.max(lo, Math.min(top, v)) - lo) / (top - lo) * H).toFixed(1);
  const runs = arr => { const out = []; let cur = null; arr.forEach((v, m) => { if (v === null) { cur = null; return; } if (!cur) out.push(cur = []); cur.push(m); }); return out; };
  const line = (arr, cls) => runs(arr).map(r => '<polyline class="' + cls + '" points="' + (r.length > 1 ? r.map(m => X(m) + ',' + Y(arr[m])).join(' ') : (+X(r[0]) - 3) + ',' + Y(arr[r[0]]) + ' ' + (+X(r[0]) + 3) + ',' + Y(arr[r[0]])) + '"/>').join('');
  let grid = '', yl = '';
  for (let v = lo; v <= top + 1e-9; v += step) { grid += '<line x1="0" x2="' + N * 10 + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>'; yl += '<span style="top:' + (+Y(v) / H * 100).toFixed(2) + '%">' + +v.toFixed(1) + '</span>'; }
  const band = (fv, lv) => { let b = ''; for (const r of runs(fv)) if (r.length > 1 && r.every(m => lv[m] !== null)) b += '<polygon points="' + r.map(m => X(m) + ',' + Y(fv[m])).join(' ') + ' ' + r.slice().reverse().map(m => X(m) + ',' + Y(lv[m])).join(' ') + '"/>'; return b; };
  return { lo, top, H, grid, yl, band, line };
}
function gxTimeline(x, sp, gi) {
  const D = gxMinutes(x), N = D.N;
  if (!gxHasTl(D)) return '';
  const key = x.start + '|' + (x.game || ''), Wn = gxTlWin(key, N);
  const T = gxTl[gi] = Object.assign({ start: x.start, end: x.end, key, W: Wn, custom: !!x.custom, gaps: Array.isArray(x.gaps) ? x.gaps.filter(g => Array.isArray(g) && g.length >= 2) : [] }, D);
  const vb = h => (Wn.a * N * 10).toFixed(2) + ' 0 ' + ((Wn.b - Wn.a) * N * 10).toFixed(2) + ' ' + h;   // (its window: B)
  const cut = x.end - x.start > N * 60 + 90;   // (the host keeps 24 hours of minutes)
  const fc = gameTint();   // (Spectrum: the fps line in the game's colour)
  let h = '<div class="gx-tl" data-g="' + gi + '"' + (fc ? ' style="--fc:' + fc + '"' : '') + '><div class="gx-ch">over time<span>' + (cut ? 'the first 24 hours, ' : '') + (x.custom ? 'per minute' : 'per minute, a gap is time the game was closed or not in front, or HW Deck was closed') + '</span></div><div class="gx-hz">';
  const have = D.fv.filter(v => v !== null);
  if (have.length) {
    const { lo, top, H, grid, yl, band, line } = fpsChart(have.concat(D.lv.filter(v => v !== null)), N);
    T.lo = lo; T.top = top;
    h += '<div class="gx-tr f"><span class="l">fps</span><span class="gx-plot"><svg class="gx-fpsc" viewBox="' + vb(H) + '" preserveAspectRatio="none">' + grid + band(D.fv, D.lv) + line(D.lv, 'lo') + line(D.fv, 'fp') + '</svg>' +
         '<i class="gx-gd"></i><i class="gx-dot lo"></i><i class="gx-dot fp"></i></span><span class="gx-yax">' + yl + '</span></div>';
  }
  if (D.sh.some(Boolean)) {
    // each minute's main call as a level, a step where it changes: GPU at the top, CPU in the middle, capped at the
    // bottom, their names on the right (its split per minute stays in the tip)
    const H2 = 40, Yl = v => 6 + (3 - v) * 14, lv = D.sh.map(s => s ? 3 - s.indexOf(Math.max(s[0], s[1], s[2])) : null), M = lv.length;
    let d = '', fl = '';
    for (let m = 0; m < M; m++) {
      if (lv[m] == null) continue;
      if (!m || lv[m - 1] == null) { d += 'M' + m * 10 + ' ' + Yl(lv[m]); fl += 'M' + m * 10 + ' ' + H2 + 'V' + Yl(lv[m]); }
      else if (lv[m] !== lv[m - 1]) { d += 'V' + Yl(lv[m]); fl += 'V' + Yl(lv[m]); }
      d += 'H' + (m + 1) * 10; fl += 'H' + (m + 1) * 10;
      if (m === M - 1 || lv[m + 1] == null) fl += 'V' + H2 + 'Z';
    }
    const gl = [3, 2, 1].map(v => '<line class="g" x1="0" x2="' + N * 10 + '" y1="' + Yl(v) + '" y2="' + Yl(v) + '"/>').join('');
    h += '<div class="gx-tr s"><span class="l">limited by</span><span class="gx-plot"><svg class="gx-bnc" viewBox="' + vb(H2) + '" preserveAspectRatio="none">' + gl + '<path class="bf" d="' + fl + '"/><path class="bl" d="' + d + '"/></svg><i class="gx-gd"></i></span>' +
         '<span class="gx-bny">' + [3, 2, 1].map(v => '<span style="top:' + (Yl(v) / H2 * 100).toFixed(1) + '%">' + BN_LV[v - 1] + '</span>').join('') + '</span></div>';
  }
  h += '<div class="gx-tip"></div></div>';
  // clock ticks for its window (none past the end, which a last minute cut short leaves before the right edge), then the
  // bar of its window (B)
  const t0 = x.start + Wn.a * N * 60, t1 = x.start + Wn.b * N * 60;
  h += '<div class="gx-tr"><span></span><span class="gx-ticks">' + gxTicks(t0, t1, Math.min(t1, x.end)) + '</span><span></span></div>';
  h += '<div class="gx-tr"><span></span>' + winBarHtml(winBarParts(Wn, x.start * 1000, (x.start + N * 60) * 1000, d => hhmm(d.getTime() / 1000), '', f => Math.min(x.start + f * N * 60, x.end) * 1000 + 1), false) + '<span></span></div>';
  const away = !x.custom && typeof x.front === 'number' && typeof x.secs === 'number' ? x.secs - x.front : 0, of = { gpu: 'g', cpu: 'c', cap: 'f' };   // (yours count every second: no time away)
  h += '<div class="gx-tr"><span></span><span class="gx-leg">' + (have.length ? '<span><b class="ln fp"></b>fps</span><span><b class="ln lo"></b>1% low</span>' : '') +
       (sp.n ? GX_BN.map(([k, t]) => '<span><b class="b-' + k + '"></b>' + t + ' <i>' + sp.pc(sp[of[k]]) + '%</i></span>').join('') : '') +
       (away >= 60 ? '<span><b class="aw"></b>not in front ' + durTxt(away) + '</span>' : '') + '</span><span></span></div>';
  return h + '</div>';
}
// the hover read-out: the minute under the pointer, a guide through both charts, its fps, 1% low and split
let gxHz = null;
function gxHover(hz, e) {
  if (gxHz && gxHz !== hz) gxHz.classList.remove('hv');
  gxHz = hz;
  if (!hz) return;
  const tl = hz.closest('.gx-tl'), T = gxTl[+tl.dataset.g], plot = hz.querySelector('.gx-plot');
  if (!T || !plot) return;
  const pr = plot.getBoundingClientRect(), hr = hz.getBoundingClientRect(), f = (e.clientX - pr.left) / Math.max(1, pr.width);   // (read before any write)
  if (f < 0 || f > 1) { hz.classList.remove('hv'); return; }
  const wa = T.W ? T.W.a : 0, wb = T.W ? T.W.b : 1, m = Math.max(0, Math.min(T.N - 1, Math.floor((wa + f * (wb - wa)) * T.N))), at = (((m + 0.5) / T.N - wa) / (wb - wa) * 100).toFixed(3) + '%';
  for (const g of hz.querySelectorAll('.gx-gd')) g.style.left = at;
  for (const [cls, arr] of [['fp', T.fv], ['lo', T.lv]]) {
    const d = hz.querySelector('.gx-dot.' + cls); if (!d) continue;
    const v = arr[m];
    d.style.display = v === null ? 'none' : '';
    if (v !== null) { d.style.left = at; d.style.top = ((1 - (Math.max(T.lo, Math.min(T.top, v)) - T.lo) / (T.top - T.lo)) * 100).toFixed(2) + '%'; }
  }
  const s = T.sh[m], fpsAt = T.fv[m] !== null || T.lv[m] !== null;
  let h = '<b>' + hhmm(T.start + m * 60) + '</b>';
  if (fpsAt) h += '<span>fps <em>' + gxF(T.fv[m]) + '</em></span><span>1% low <em>' + gxF(T.lv[m]) + '</em></span>';
  if (s && T.one[m]) { const k = s.indexOf(1); h += '<span><i class="b-' + GX_BN[k][0] + '"></i>mostly ' + GX_BN[k][1] + '</span>'; }
  else if (s) h += GX_BN.map(([k, t], j) => s[j] > 0.005 ? '<span><i class="b-' + k + '"></i>' + t + ' <em>' + Math.round(s[j] * 100) + '%</em></span>' : '').join('');
  const brk = T.gaps.some(g => T.start + m * 60 + 59 >= g[0] && T.start + m * 60 <= g[1]);
  if (!s && !fpsAt) h += '<span>' + (T.custom ? 'nothing recorded' : brk ? 'a break: the game was closed' : 'not in front, or HW Deck was closed') + '</span>';
  const tip = hz.querySelector('.gx-tip');
  if (tip._h !== h) { tip.innerHTML = h; tip._h = h; tip._w = tip.offsetWidth; }
  const gx = pr.left - hr.left + parseFloat(at) / 100 * pr.width, tw = tip._w || tip.offsetWidth;
  tip.style.left = Math.max(0, gx + 14 + tw > hr.width ? gx - 14 - tw : gx + 14).toFixed(1) + 'px';
  hz.classList.add('hv');
}
$('glist').addEventListener('pointermove', e => { gxPtAt(e); gxHover(!winDrag && e.target.closest && e.target.closest('.gx-hz'), e); });
// a session's chart window (B): the wheel, a drag and a double click on its plots, its bar
{
  const gl = $('glist'), tOf = el => { const tl = el.closest('.gx-tl'); return tl ? gxTl[+tl.dataset.g] : null; }, on = v => { gl.classList.toggle('wdrag', v); if (v) gxHover(null); };
  winWire(gl, e => { const pl = e.target.closest && e.target.closest('.gx-tl .gx-plot'), T = pl && tOf(pl); return T && T.W ? { W: T.W, geo: () => { const r = pl.getBoundingClientRect(); return [r.left, 0, r.width]; } } : null; },
    v => on(v),
    e => { const b = e.target.closest && e.target.closest('.gx-tl .mbar'), T = b && tOf(b); return T && T.W ? { W: T.W, el: b, on: v => b.classList.toggle('act', v) } : null; });
}
$('glist').addEventListener('pointerleave', () => { gxPt = null; gxHover(null); });
// the pointer on the list, for the live row to wait for: a mouse or a pen over it, a finger only while it presses (a
// touch screen keeps :hover on what was tapped last)
let gxPt = null;
const gxPtAt = e => { gxPt = { x: e.clientX, y: e.clientY, down: e.buttons > 0 || e.type === 'pointerdown', touch: e.pointerType === 'touch' }; };
$('glist').addEventListener('pointerdown', gxPtAt);
for (const ty of ['pointerup', 'pointercancel']) document.addEventListener(ty, e => { if (gxPt) { gxPt.down = false; if (e.pointerType === 'touch') gxPt = null; } }, true);
