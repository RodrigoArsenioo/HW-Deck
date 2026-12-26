// ---------- the catalog: every reading HWiNFO shares ----------
const TYPES = ['none', 'temp', 'volt', 'fan', 'current', 'power', 'clock', 'usage', 'other'];
const TYPE_NAME = { own: 'HW Deck', fps: 'FPS', temp: 'Temp', volt: 'Volt & amps', fan: 'Fan', power: 'Power', current: 'Current', clock: 'Clock', usage: 'Usage', other: 'Other' };
const chipT = r => r.unit === 'FPS' || /^hwdeck\.0\/fps/.test(r.key) ? 'fps' : r.t === 'current' ? 'volt' : r.t;   // (Storage's kind for a reading: frame rates their own, amps with volts)
const ownR = r => /^(hwdeck|x)\./.test(r.key);   // (made by the app, not HWiNFO: Storage's "HW Deck" kind)
let SENS = [], READ = [], BYKEY = new Map(), BYMATCH = new Map();
const feed = { bnIn: [null, null, 0], status: 'missing', age: 0, fake: false, dataDir: '', version: '', pc: '', got: false, game: null, front: false, gameSince: 0, hwinfo: null, autostart: false, keep: false, keepBusy: false, keepWait: false, fps: false, fpsState: 'off', fpsBusy: false, fpsWait: false, updates: true, latest: null, pm: false, nonClient: true };

function shortName(n) {
  // "S.M.A.R.T.: SAMSUNG SSD 990 PRO 2TB (0123456789ABCDEF) [C:]" is "SAMSUNG SSD 990 PRO 2TB", "CPU [#0]: AMD Ryzen 7 9800X3D: Enhanced" is "CPU"
  const s = n.replace(/\s*\[#\d+\]/g, '').replace(/\s*\[[A-Z]:\]\s*$/, '').replace(/\s*\([^)]*\)\s*$/, '');
  const parts = s.split(/:\s/).map(x => x.trim()).filter(Boolean);
  if (parts.length > 1 && /^(S\.M\.A\.R\.T\.|Drive)$/i.test(parts[0])) return parts[1].replace(/\s*\([^)]*\)/g, '').trim();
  return parts[0] || n;
}
const matchOf = r => (SENS[r.s] ? SENS[r.s].name : '') + '|' + r.label;
const isPM = r => !!r && !!SENS[r.s] && /^PresentMon/.test(SENS[r.s].name);   // fps that only count while a game is in front
const seenKeys = new Set();   // every key a catalog had this session: one that drops out for a while is not re-linked
function setCatalog(m) {
  const old = BYKEY;
  SENS = m.sensors.map(([key, name, orig]) => ({ key, name, orig, short: shortName(name) }));
  // sensors that share a short name get what tells them apart
  const byShort = {};
  for (const sn of SENS) (byShort[sn.short] = byShort[sn.short] || []).push(sn);
  // ("CPU [#0]: Ryzen 7" stays "CPU", "CPU [#0]: Ryzen 7: Enhanced" is "CPU Enhanced"; two "DDR5 DIMM" get their [#n])
  const partsOf = sn => sn.name.replace(/\s*\[#\d+\]/g, '').replace(/\s*\[[A-Z]:\]\s*$/, '').split(/:\s/).map(x => x.trim()).filter(Boolean);
  for (const k in byShort) {
    const g = byShort[k]; if (g.length < 2) continue;
    for (const sn of g) { const pp = partsOf(sn); if (pp.length > 2) sn.short = k + ' ' + pp[pp.length - 1]; }
    const again = {};
    for (const sn of g) (again[sn.short] = again[sn.short] || []).push(sn);
    for (const k2 in again) {
      const same = again[k2], tags = same.map(sn => (/\[#(\d+)\]/.exec(sn.name) || [])[1]);
      if (same.length > 1 && tags.every(t => t != null) && new Set(tags).size === tags.length) same.forEach((sn, i) => { sn.short = k2 + ' #' + tags[i]; });
      // (two drives of the same model: their letters; both read "Samsung SSD 990 PRO 2TB")
      else if (same.length > 1) { const ls = same.map(sn => (/\[([A-Z]):\]\s*$/.exec(sn.name) || [])[1]); if (ls.every(l => l != null) && new Set(ls).size === ls.length) same.forEach((sn, i) => { sn.short = k2 + ' ' + ls[i] + ':'; }); }
    }
  }
  let unknown = -1;
  READ = m.readings.map(([s, t, key, label, unit, kind, orig], idx) => {
    if (!SENS[s]) { if (unknown < 0) { unknown = SENS.length; SENS.push({ key: 'unknown.0', name: 'Unknown sensor', short: 'Unknown' }); } s = unknown; }
    const r = { idx, key, s, t: TYPES[t] || 'other', label, orig, unit, kind: kind || (key === NETU ? 'netup' : null), v: null, mn: null, mx: null, av: null };
    const o = old.get(key); if (o) { r.v = o.v; r.mn = o.mn; r.mx = o.mx; r.av = o.av; }
    r.hay = ((SENS[s] ? SENS[s].name : '') + ' ' + label + ' ' + (inGB(r) ? 'GB' : unit) + ' ' + r.t).toLowerCase();   // (the unit it shows)
    return r;
  });
  BYKEY = new Map(READ.map(r => [r.key, r]));
  nOwn = READ.filter(isOwn).length;
  BYMATCH = new Map();
  for (const r of READ) { const k = matchOf(r); BYMATCH.set(k, BYMATCH.has(k) ? null : r); }   // null: more than one
  BYMATCH2 = new Map();
  for (const r of READ) { const k = matchOf(r) + '|' + r.unit; BYMATCH2.set(k, BYMATCH2.has(k) ? null : r); }
  const n = relinkByName();
  for (const r of READ) seenKeys.add(r.key);
  if (n) toast('Re-linked ' + n + (n > 1 ? ' cells' : ' cell') + ' by sensor name', false, 0, true);
}
let BYMATCH2 = new Map();
// a cell whose key this PC never had (another PC, new hardware) finds its reading by sensor name, label and unit,
// when exactly one reading fits; a key that was here and dropped out for a while just waits for it to come back
function relinkByName() {
  let n = 0;
  for (const c of Object.values(S.L.cells)) {
    if (!c.key || BYKEY.has(c.key) || !c.match || seenKeys.has(c.key)) continue;
    const r = c.u != null ? BYMATCH2.get(c.match + '|' + c.u) : BYMATCH.get(c.match);
    if (r) { c.key = r.key; n++; }
  }
  if (n) saveState();
  return n;
}
// HW Deck's own readings come after HWiNFO's, under its own sensor; the dot counts only HWiNFO's
const isOwn = r => !!r && /^hwdeck\./.test(r.key);
let nOwn = 0;
const hwCount = () => READ.length - nOwn;
// the bottleneck, one of them: what limits the fps while a game runs, as 1 gpu, 2 cpu, 3 capped (none: no game)
const BNECK = 'hwdeck.0/bneck', GTIME = 'hwdeck.0/gtime';
const isBneck = c => !!c && !c.pred && c.key === BNECK;
const BN = { 1: ['GPU', 'bound', 'b-gpu', 'gpu'], 2: ['CPU', 'bound', 'b-cpu', 'cpu'], 3: ['FPS', 'capped', 'b-cap', 'capped'] };
// the last 15 min of calls: runs of one call as strip segments [from, to, shade] on 0..900, and each call's share
function bnStrip() {
  const s = series(BNECK, HLEN).map(x => BN[x] ? x : 0), segs = [], n = [0, 0, 0, 0];
  for (let a = 0, i = 1; i <= HLEN; i++) if (i === HLEN || s[i] !== s[a]) { if (s[a]) { segs.push([a, i, BN[s[a]][2]]); n[s[a]] += i - a; } a = i; }
  const tot = n[1] + n[2] + n[3];
  return { segs, tot, split: tot ? [1, 2, 3].map(k => [BN[k][3], Math.round(n[k] * 100 / tot), BN[k][2]]) : [] };
}
// (the most of it first, none left out at 0%: "CPU 87%, GPU 10%, capped 3%")
const bnSplit = b => b.split.filter(q => q[1] > 0).slice().sort((x, y) => y[1] - x[1]).map(q => (q[0] === 'capped' ? q[0] : q[0].toUpperCase()) + ' ' + q[1] + '%').join(', ');
// the game's frame rate readings (HW Deck's own count, or HWiNFO's PresentMon): 'fps', 'low' (its 1% low) or null, and a
// 1% low's fps beside it
const gfKind = r => !r ? null : r.key === 'hwdeck.0/fps' || (isPM(r) && /^Framerate( Presented)?( \(avg\))?$/.test(r.label)) ? 'fps' : r.key === 'hwdeck.0/fps1' || (isPM(r) && /1% low/i.test(r.label)) ? 'low' : null;
const fpsOf = r => r.key === 'hwdeck.0/fps1' ? BYKEY.get('hwdeck.0/fps') : READ.find(x => x.s === r.s && /^Framerate( Presented)?( \(avg\))?$/.test(x.label));   // (a 1% low's fps reading)
function gfPair(r) {
  const f = fpsOf(r);
  if (!f) return 0;
  const xs = series(f.key, 10).filter(x => x != null && x > 0);   // (the last 10 s, as the 1% low)
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : Number.isFinite(f.v) ? f.v : 0;
}
// the last game session while no game runs (the host's "lastGame"): the Game cells show it in a softer grey
const lastG = () => !feed.game && feed.lg && feed.lg.end > 0 && typeof feed.lg.game === 'string' ? feed.lg : null;
// a Game cell: when a game ends they wait for its summary (feed.lgWait, at most 1.5 s), so the session before
// it never flashes in between
const isGameCell = c => { const r = c.key ? BYKEY.get(c.key) : null; return isBneck(c) || c.key === GTIME || !!gfKind(r) || (!!r && r.kind === 'gametime'); };
// how long ago it ended, short: "4h 02m ago", "2 days ago"
const agoShort = s => s < 60 ? 'just now' : s < 86400 ? durTxt(s) + ' ago' : plural(Math.floor(s / 86400), 'day') + ' ago';
// its time played in the last 24 h (a session that began before them counts its share), "6h 37m in 24 h"; none: ''
function dayPlay(L) {
  let s = 0; const from = nowTs - 86400;
  for (const d of Array.isArray(L.day) ? L.day : []) if (Array.isArray(d) && d[1] > from) s += d[0] >= from ? d[2] : d[2] * (d[1] - from) / Math.max(1, d[1] - d[0]);
  return s >= 60 ? durTxt(s) + ' in 24 h' : '';
}
// (no game: Game time's graph is the last 24 h, Yes a minute a session
// ran; one array while the minute and the sessions are the same, so it is drawn once a minute)
const PLAYDAY = { k: '', lv: null };
function playDay(L) {
  const m0 = Math.floor(nowTs / 60) - 1440, day = Array.isArray(L.day) ? L.day.filter(d => Array.isArray(d) && d[1] > d[0]) : [];
  const k = m0 + '|' + day.map(d => d[0] + '-' + d[1]).join();
  if (PLAYDAY.k === k) return PLAYDAY.lv;
  const lv = new Array(1440).fill(0);
  for (const d of day) for (let m = Math.max(0, Math.floor(d[0] / 60) - m0); m < Math.min(1440, Math.ceil(d[1] / 60) - m0); m++) lv[m] = 1;
  PLAYDAY.k = k; PLAYDAY.lv = lv;
  return lv;
}
// its calls as a strip over its own minutes (tb: a letter a minute, g gpu, c cpu, f capped), each call's share from
// its seconds (g, c, f), and the call that held most of them (0 none)
function lgStrip(L) {
  const tb = typeof L.tb === 'string' ? L.tb : '', k = { g: 1, c: 2, f: 3 }, segs = [];
  for (let a = 0, i = 1; i <= tb.length; i++) if (i === tb.length || tb[i] !== tb[a]) { if (k[tb[a]]) segs.push([a, i, BN[k[tb[a]]][2]]); a = i; }
  const n = [0, +L.g || 0, +L.c || 0, +L.f || 0], tot = n[1] + n[2] + n[3];
  return { segs, span: Math.max(1, tb.length), tot, split: tot ? [1, 2, 3].map(q => [BN[q][3], Math.round(n[q] * 100 / tot), BN[q][2]]) : [],
           call: bnTop(n) };
}
// the call counted most in n ([_, gpu, cpu, capped]; a tie goes to the earlier one), 0 for none
function bnTop(n) { return n[1] + n[2] + n[3] === 0 ? 0 : n[1] >= n[2] && n[1] >= n[3] ? 1 : n[2] >= n[3] ? 2 : 3; }
// its calls as a graph: a level per
// call, GPU bound at the top (3), CPU bound in the middle (2), capped at the bottom (1); no game, a gap
const bnLv = k => BN[k] ? 4 - k : null;
const BN_LV = ['capped', 'CPU', 'GPU'];
// the last 15 min in the cells' 6 s buckets, each its most common call (the graph in a tile, a row, a card)
function bnState() {
  const s = series(BNECK, HLEN), start = nowTs - HLEN + 1, pts = [], b0 = Math.floor(start / BUCKET), b1 = Math.floor(nowTs / BUCKET);
  for (let b = b0; b <= b1; b++) {
    const n = [0, 0, 0, 0];
    for (let t = Math.max(start, b * BUCKET); t <= Math.min(nowTs, b * BUCKET + BUCKET - 1); t++) { const x = s[t - start]; if (BN[x]) n[x]++; }
    const k = bnTop(n);
    if (k) pts.push({ s: b, v: bnLv(k), x: b === b1 ? (nowTs + 1) / BUCKET : b + 0.5 });
  }
  if (pts.length < 2) return null;
  return { pts, end: (nowTs + 1) / BUCKET, span: NB, lo: 1, hi: 3, step: true, map: new Map(pts.map(q => [q.s, q])) };
}
// the last session's minutes as levels (one array while it is the same session, so its graph is drawn once)
const BNPC = { tb: null, lv: null };
function bnPast(L) {
  const tb = typeof L.tb === 'string' ? L.tb : '', k = { g: 3, c: 2, f: 1 };
  if (BNPC.tb !== tb) { BNPC.tb = tb; BNPC.lv = [...tb].map(ch => k[ch] || null); }
  return BNPC.lv;
}
// a popup's or the hover's graph of the calls: a level per column, a step where the call changes, its names on the left
const BN_PADL = 50;
function drawLevels(cv, lv, rev, col) {
  const { ctx, w, h, dpr } = graphCtx(cv);
  if (!w || !h) return;
  const padL = BN_PADL * dpr, padR = 4 * dpr, padT = 9 * dpr, padB = 7 * dpr, n = Math.max(1, lv.length);
  const xL = i => padL + i / n * (w - padL - padR), Y = v => padT + (3 - v) / 2 * (h - padT - padB);   // (a column's left edge; its right is the next one's)
  ctx.font = (11 * dpr) + CVF; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let v = 1; v <= 3; v++) {
    const y = Math.round(Y(v)) + 0.5;
    ctx.strokeStyle = gv('#1e1e1e'); ctx.lineWidth = dpr; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
    ctx.fillStyle = '#666'; ctx.fillText(BN_LV[v - 1], padL - 8 * dpr, y);
  }
  const runs = []; let cur = null;
  lv.forEach((v, i) => { if (v == null) { cur = null; return; } if (!cur) runs.push(cur = []); cur.push(i); });
  const trace = run => { for (const i of run) { ctx.lineTo(xL(i), Y(lv[i])); ctx.lineTo(xL(i + 1), Y(lv[i])); } };
  ctx.save();
  if (rev < 1) { ctx.beginPath(); ctx.rect(0, 0, padL + (w - padL - padR) * rev, h); ctx.clip(); }
  ctx.beginPath();
  for (const run of runs) { ctx.moveTo(xL(run[0]), h - padB); trace(run); ctx.lineTo(xL(run[run.length - 1] + 1), h - padB); ctx.closePath(); }
  const grad = ctx.createLinearGradient(0, padT, 0, h - padB); grad.addColorStop(0, hexA(col, 0.16)); grad.addColorStop(1, hexA(col, 0));
  ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath();
  for (const run of runs) { ctx.moveTo(xL(run[0]), Y(lv[run[0]])); trace(run); }
  ctx.strokeStyle = col; ctx.lineWidth = 1.8 * dpr; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.fillStyle = col;   // (a call on its own between gaps, a short game over 7 days, still shows: a dot)
  for (const run of runs) if (xL(run[run.length - 1] + 1) - xL(run[0]) < 3 * dpr) { ctx.beginPath(); ctx.arc((xL(run[0]) + xL(run[run.length - 1] + 1)) / 2, Y(lv[run[0]]), 2 * dpr, 0, 7); ctx.fill(); }
  ctx.restore();
}
// what the cell shows: the most common call of the last 5 s, so one odd second can't flip it
function bnNow() {
  const n = [0, 0, 0, 0];
  for (const x of series(BNECK, 5)) if (BN[x]) n[x]++;
  return bnTop(n);
}
// what the host goes by: [GPU usage key, Max CPU/Thread Usage key, how many per-thread usages]
const bnInputs = () => !!feed.bnIn[0] && (!!feed.bnIn[1] || feed.bnIn[2] > 0);
function bnFrom() {
  const nm = k => { const r = BYKEY.get(k); return r ? esc(r.label) + ' (' + esc(SENS[r.s].short) + ')' : ''; };
  if (!bnInputs()) return 'HWiNFO shares no GPU core load or CPU thread usage on this PC, so there is nothing to go by.';
  return 'It reads ' + nm(feed.bnIn[0]) + ', ' + (feed.bnIn[1] ? nm(feed.bnIn[1]) : 'the busiest of ' + feed.bnIn[2] + ' CPU thread usages') + (feed.fpsState === 'on' ? ' and the pace of the game\'s frames.' : '. It isn\'t counting the game\'s frames now (Accurate game fps), so only a cap at the screen\'s refresh rate shows.');
}
const bnLegend = b => b.split.map(q => '<span><i class="lg ' + q[2] + '"></i><em>' + q[0] + '</em>' + q[1] + '%</span>').join('');
const isFanR = r => !!r && (r.t === 'fan' || r.unit === 'RPM');
const isF = u => /\u00b0F/.test(u || '');   // HWiNFO can show temperatures in Fahrenheit
const tempUnit = r => r && isF(r.unit) ? '\u00b0F' : '\u00b0C';
const cToU = (c, r) => r && isF(r.unit) ? Math.round(c * 9 / 5 + 32) : c;
function iconOf(c, r) {
  if (c && c.pred) return ICONS.fan;
  const xk = xkOf(r), xi = xk && xk.icon ? xk.icon(r, c) : null;
  if (xi) return xi;
  if (isBneck(c) || (r && r.key === BNECK)) return ICONS.neck;
  if (!r) return ICONS.mem;
  if (isFanR(r)) return ICONS.fan;
  if (r.unit === 'FPS' || /^Frame/.test(r.label)) return ICONS.game;
  return { temp: ICONS.temp, volt: ICONS.bolt, power: ICONS.bolt, current: ICONS.bolt, usage: ICONS.load, clock: ICONS.clock }[r.t] || ICONS.mem;
}

