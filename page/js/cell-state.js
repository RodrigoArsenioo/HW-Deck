// ---------- a cell's value and state: gates (with their hold), fan curve, warming toward yellow ----------
const moreOpen = new Map();   // (a cell's Hold, fade, also bad fold, opened or shut by hand this session)
let dselAt = -1e9;   // (when something was last picked in a list: the second press of a double-click there isn't for what lies under it)
let dselOpen = null;   // (a settings list's open menu: { s: the select, b: its button, m: the menu }; see dselShow)
let sel = null, selCat = null, relinkFor = null;   // the selected cell, or the selected category (never both)
let nmOnly = null;   // (Only <view> picked for a name, nothing typed yet: { cid, vn })
let inspCatLater = false;   // (new readings came while a settings field was typed in: see inspCatFlush)
const holdSince = {}, cellEp = {};
// a second with no value (or a reading gone): a calm one for the cell's episode, as the log counts it, and the end of a
// hold (never a second the page didn't look, like a drag's)
function calmGone(cid) { if (feed.status !== 'ok') return; const ep = cellEp[cid]; if (ep && ep.lvl) { if (!ep.calmTs) ep.calmTs = nowTs; else if (nowTs - ep.calmTs >= 2) { ep.lvl = ep.peak = 0; ep.calmTs = 0; } } delete holdSince[cid]; }   // (the 3rd ends it)
function cellValue(c) {
  if (c.pred) { const src = BYKEY.get(c.curve && c.curve.src); return src ? interp(c.curve.pts, src.v) : null; }
  const r = BYKEY.get(c.key); return r ? r.v : null;
}
const gatesBad = g => g.mode === 'yr' && Number.isFinite(g.r) && Number.isFinite(g.y) && (g.dir === 'below' ? g.r >= g.y : g.r <= g.y);
const gatesOn = g => !!g && g.mode !== 'none' && Number.isFinite(g.y) && !gatesBad(g);
// the lines on the other side (none when there are none or they don't make sense: past its own yellow, red before yellow)
function otherOf(g) {
  if (!gatesOn(g) || !g.other || typeof g.other !== 'object') return null;
  const below = g.dir !== 'below', y = Number.isFinite(g.other.y) ? g.other.y : undefined, r = Number.isFinite(g.other.r) ? g.other.r : undefined;
  const beyond = x => x === undefined || (below ? x < g.y : x > g.y);
  if ((y === undefined && r === undefined) || !beyond(y) || !beyond(r) || (y !== undefined && r !== undefined && (below ? r > y : r < y))) return null;
  return { y, r, below };
}
// where a value is by a cell's lines: 0, 1 (yellow) or 2 (red), and on which side (0 its own, 1 the other)
function gateLevel(g, v) {
  if (!gatesOn(g) || v == null) return { raw: 0, side: 0 };
  const past = x => g.dir !== 'below' ? v >= x : v <= x;
  if (g.mode === 'yr' && Number.isFinite(g.r) && past(g.r)) return { raw: 2, side: 0 };
  if (past(g.y)) return { raw: 1, side: 0 };
  const o = otherOf(g), po = x => x !== undefined && (o.below ? v <= x : v >= x);
  if (o && po(o.r)) return { raw: 2, side: 1 };
  if (o && po(o.y)) return { raw: 1, side: 1 };
  return { raw: 0, side: 0 };
}
// a cell's lines for the graphs: y and r, and the other side's as y2 and r2
// a graph's values and its lines as the cell shows them (GB for memory)
const gbArr = (a, k) => k === 1 || !a ? a : a.map(x => x == null ? x : x * k);
const gbDet = (d, k) => { if (k === 1) return d; const o = {}; for (const n in d) o[n] = typeof d[n] === 'number' ? d[n] * k : d[n]; return o; };
function gateLines(g) {
  if (!gatesOn(g)) return {};
  const o = otherOf(g);
  return { y: g.y, r: g.mode === 'yr' && Number.isFinite(g.r) ? g.r : undefined, y2: o ? o.y : undefined, r2: o ? o.r : undefined, below: g.dir === 'below' };
}
function evalCell(cid, c, peek, quick) {
  const out = evalCell0(cid, c, peek, quick), r = c.key ? BYKEY.get(c.key) : null, xk = xkOf(r);
  if (xk && xk.after) xk.after(out, r, c, cid);
  if (EXT.after) EXT.after(out, r, c, cid);
  if (!peek && out.lvl && !out.calm && cellEp[cid]) cellEp[cid].sub = out.sub;   // (a warning second's words as shown, a build's own included: its calm seconds say them)
  return out;
}
function evalCell0(cid, c, peek, quick) {
  const r = c.key ? BYKEY.get(c.key) : null, live = feed.status === 'ok';
  if (!peek && r && r.at !== nowTs) peek = true;   // (a value that didn't come with this second's tick, a key just subscribed or one left from before: judged at the tick that brings it)
  const v = cellValue(c);
  const out = { v, lvl: 0, warm: 0, warmR: 0, sub: '', curve: null, col: 'white' };
  const xk = xkOf(r);
  if (xk && xk.eval && xk.eval(out, r, c)) return out;
  if (isBneck(c)) {   // a call in words, no lines; its caption is the split of the last 15 min
    // (no game: the last session's call, its split and its minutes as the strip; none, --)
    const L = lastG();
    if (L && bnInputs()) {
      const b = lgStrip(L);
      out.txt = b.call ? BN[b.call][0] : '--'; out.utxt = b.call ? BN[b.call][1] : ''; out.strip = b; out.past = bnPast(L); out.col = 'past'; out.tag = 'last session';
      out.tsub = b.tot ? bnSplit(b) : 'no calls in ' + L.game; out.sub = b.tot ? 'last session: ' + bnSplit(b) : 'last session: ' + out.tsub;
      out.tsubS = b.tot ? bnSplit(b).split(', ').slice(0, 2).join(', ') : 'no calls';   // (a narrow tile: its two biggest, as a game shows them)
      out.subS = { of: out.sub, s: out.tsubS };   // (anywhere its caption is cut)
      return out;
    }
    const b = bnStrip(), w = BN[v] ? BN[bnNow() || v] : null, lw = !w && feed.game && BN[feed.bnl] ? BN[feed.bnl] : null;
    out.txt = w ? w[0] : lw ? lw[0] : '--'; out.utxt = w ? w[1] : lw ? lw[1] : ''; out.strip = b;
    out.col = (w || lw) && live ? 'white' : 'grey';
    out.sub = w ? (feed.bnb === 1 && v !== 3 ? 'only vsync caps show in this game' : feed.bnb === 2 ? 'can\'t see fps caps in this game' : bnSplit(b)) : !bnInputs() ? 'needs GPU usage and CPU thread usage' : feed.game && !live ? 'waiting for HWiNFO' : 'no game running';
    // (a narrow tile: the two biggest shares, shorter words)
    out.tsub = out.sub;
    out.tsubS = w ? (feed.bnb === 1 && v !== 3 ? 'vsync caps only' : feed.bnb === 2 ? 'fps caps unseen' : bnSplit(b).split(', ').slice(0, 2).join(', ')) : !bnInputs() ? 'needs GPU and CPU usage' : out.sub;
    out.subS = { of: out.sub, s: out.tsubS };
    return out;
  }
  // the game session so far, as a length (its lines in minutes, like the host's); with no game: --
  const gt = c.key === GTIME, gtSub = () => feed.game ? feed.game + (feed.front ? '' : ', in the background') : 'no game running';
  if (gt && v == null) {
    if (!peek) calmGone(cid);
    const L = lastG();
    if (L) {   // (no game: the last session's length, what it was and when it ended; the 24 h's play in the corner)
      const ago = agoShort(Math.max(0, nowTs - L.end)), day = dayPlay(L);
      out.txt = durTxt(L.secs > 0 ? (typeof L.front === 'number' ? Math.min(L.front, L.secs) : L.secs) : L.end - L.start); out.utxt = ''; out.col = 'past'; out.tag = day || 'last session'; out.tagS = 'last session';   // (its play: the time in front)
      out.tsub = L.game + ', ended ' + ago; out.tsubS = 'ended ' + ago; out.sub = out.tsub + (day ? ', ' + day : ''); out.subS = { of: out.sub, s: out.tsubS };   // (a narrow tile: when it ended; "Deadlock, 1h 04m ago" was cut)
      out.past = playDay(L); out.pspan = 86400; out.yn = true;   // (its graph: the 24 h, Yes / No a minute)
      return out;
    }
    out.txt = '--'; out.utxt = ''; out.sub = gtSub(); out.col = 'grey'; return out;
  }
  // (no game: the game's fps and its 1% low, with no value, are the last session's averages, its minutes as the graph;
  // HWiNFO's, which follow what is in front, stay as they are)
  const gk = gfKind(r), L = gk && !c.pred && v == null ? lastG() : null;
  if (L) {
    if (!peek) calmGone(cid);
    const x = gk === 'fps' ? L.fps : L.low, has = typeof x === 'number' && isFinite(x);
    out.txt = has ? fmt(x, 0) : '--'; out.utxt = unitOf(r); out.col = 'past'; out.tag = 'last session'; out.past = gk === 'fps' ? L.tf : L.tl;
    const pc = gk === 'low' && has && L.fps > 0 ? Math.min(100, Math.round(x / L.fps * 100)) + '% of the fps' : '';
    out.tsub = !has ? 'no fps counted in ' + L.game : gk === 'fps' ? 'avg, ' + L.game : 'avg' + (pc ? ', ' + pc : '');
    out.tsubS = !has ? 'no fps counted' : gk === 'fps' ? 'last avg, ' + L.game : 'last avg' + (pc ? ', ' + pc.replace(' of the fps', ' of fps') : '');   // (a narrow tile: "last" here, no corner note)
    out.sub = !has ? 'last session: ' + out.tsub : 'last session avg, ' + (gk === 'fps' ? L.game : pc || L.game);
    out.subS = { of: out.sub, s: out.tsubS };
    return out;
  }
  if (v == null) {
    if (!peek) calmGone(cid);
    out.col = 'grey';
    if (c.pred && !BYKEY.get(c.curve && c.curve.src)) out.sub = 'its temperature is missing';
    return out;
  }
  let raw = 0, hold = 0, side = 0;
  const g = c.gates, dec0 = decOfCell(c, r), pmOff = isPM(r) && !feed.pm, o = otherOf(g);
  if (gatesOn(g) && !pmOff) {
    const above = g.dir !== 'below';
    ({ raw, side } = gateLevel(g, v));
    // closing in on a line: border and graph fade toward its colour, in steps, over the cell's fade (gates.fade, in the
    // reading's own units; 0 none) or by default the last 12% (at least 3 steps of the cell's precision: 3 degrees,
    // 0.003 V); toward yellow before it, toward red past yellow. A yes/no reading is yes or no, nothing in between
    const fadeTo = (x, up) => {
      if (x === undefined || !Number.isFinite(x)) return 0;
      const pd = decFor(r);   // (the reading's own precision, not the decimals shown: a V cell at 1 decimal would fade over 3 V)
      const span = Number.isFinite(g.fade) ? g.fade : Math.max(Math.abs(x) * 0.12, pd > 1 ? 3 * Math.pow(10, -pd) : 3), d = up ? x - v : v - x;
      return span > 0 && d >= 0 && d < span ? Math.round((1 - d / span) * 20) / 20 : 0;
    };
    if (!raw && !isYN(r)) out.warm = Math.max(fadeTo(g.y, above), o ? fadeTo(o.y !== undefined ? o.y : o.r, !o.below) : 0);
    else if (raw === 1 && !isYN(r)) out.warmR = side ? (o && o.y !== undefined ? fadeTo(o.r, !o.below) : 0) : g.mode === 'yr' ? fadeTo(g.r, above) : 0;
    hold = g.hold || 0;
  }
  if (c.curve && !c.pred) {
    const src = BYKEY.get(c.curve.src), exp = src ? interp(c.curve.pts, src.v) : null;
    if (exp != null) {
      const dev = exp > 0 ? (v - exp) / exp * 100 : v > 100 ? 100 : 0;   // (expected at 0 rpm and spinning: off it)
      out.curve = { exp, dev, src };
      // (a curve that doesn't warn only says how far off it is)
      if (Math.abs(dev) > c.curve.tol && raw < 1 && c.curve.warn !== false) { raw = 1; hold = c.curve.hold || 0; out.offCurve = true; }
    }
  }
  // a gate only turns after the value stayed past it for the hold time; while the feed isn't live (HWiNFO stalled or
  // gone) the clock stops at its last live moment, so a frozen value turns nothing
  const now = live ? (feed.liveAt = nowTs) : feed.liveAt || 0;   // (the host's seconds, as the log counts the hold)
  // like the warning log: an episode going on keeps its colour through a calm second or two (it ends on the 3rd calm
  // second, counted in the host's seconds as the log counts them), so a value hovering on its line doesn't turn the cell
  // white for the whole hold after each dip. A calm second shows the last warning second as it was (its level and its
  // words, ep.lvl and ep.sub); back past its line within the episode, it is capped by the episode's worst (ep.peak).
  // Seconds with no value (no game for Game time, a reading gone) are calm ones too (calmGone)
  const ep = cellEp[cid] || (cellEp[cid] = { lvl: 0, peak: 0, calmTs: 0, off: false, sub: '' });
  // (while the feed isn't live the log judges nothing: no hold starts or ends, no calm second counts, see 'tick')
  if (!peek && live) { if (raw) { if (!holdSince[cid]) holdSince[cid] = now; } else delete holdSince[cid]; }
  if (!peek && live) { if (raw) ep.calmTs = 0; else if (ep.lvl && !ep.calmTs) ep.calmTs = nowTs; if (ep.lvl && ep.calmTs && nowTs - ep.calmTs >= 2) { ep.lvl = ep.peak = 0; ep.calmTs = 0; } }
  // (only while what warned is still there: the lines, or the curve)
  const keep = ep.lvl && (ep.off ? !!out.curve : gatesOn(g) && !pmOff);
  out.lvl = raw && holdSince[cid] && now - holdSince[cid] >= hold ? raw : keep ? (raw ? Math.min(raw, ep.peak) : ep.lvl) : 0;
  const calm = out.calm = !!out.lvl && !raw;   // (out.calm: for a build's own words too)
  if (calm && ep.off) out.offCurve = true;
  out.col = !live ? 'grey' : out.lvl === 2 ? 'red' : out.lvl === 1 ? 'yellow' : 'white';
  if (out.lvl) out.warm = 0;
  if (out.lvl !== 1) out.warmR = 0;   // (toward red only once it shows yellow)
  if (raw && !out.lvl && !out.offCurve && !isYN(r)) out.warm = 1;   // (past the line, waiting out the hold: as close as it gets)
  if (raw === 2 && out.lvl === 1 && !isYN(r)) out.warmR = 1;   // (shown yellow, already past red, waiting out its hold: as close to red as it gets)
  const dec = dec0, k = gbK(r), fl = (x, bl) => isYN(r) ? lnTxt(x, dec, r, bl) : fmt(x * k, dec);   // (a Yes/No line in words)
  if (calm) out.sub = ep.sub;
  else if (pmOff && gatesOn(g) && !out.curve) out.sub = 'lines count while a game is in front';
  else if (out.lvl && side) out.sub = (o.below ? 'under ' : 'over ') + (out.lvl === 2 || o.y === undefined ? 'red ' + fl(o.r, o.below) : 'yellow ' + fl(o.y, o.below));   // (a side with a red line only: its words)
  else if (out.lvl === 2) out.sub = (g.dir === 'below' ? 'under red ' : 'over red ') + fl(g.r, g.dir === 'below');
  else if (out.lvl === 1 && !out.offCurve) out.sub = (g.dir === 'below' ? 'under yellow ' : 'over yellow ') + fl(g.y, g.dir === 'below');
  else if (out.curve) {
    const d = Math.round(out.curve.dev);
    out.sub = Math.abs(out.curve.dev) <= c.curve.tol ? 'on curve, expects ' + fmt(out.curve.exp, 0) : Math.abs(d) + '% ' + (d < 0 ? 'under' : 'over') + ' the curve';
    if (/^on curve, /.test(out.sub)) out.subS = { of: out.sub, s: 'on curve' };
  } else if (c.pred) {
    const src = BYKEY.get(c.curve.src);
    out.sub = src ? 'from ' + src.label + ' ' + fmt(src.v, decFor(src)) + (src.unit ? ' ' + src.unit : '') : 'its temperature is missing';
    if (src) out.subS = { of: out.sub, s: 'from ' + fmt(src.v, decFor(src)) + (src.unit ? ' ' + src.unit : '') };   // (where cut)
  } else if (memPair(r) && memPair(r).v != null && v > 0) {   // memory: how much of it is in use
    const size = memSize((v + memPair(r).v) / 1024);
    out.sub = Math.round(v / 1024 / size * 100) + '% of ' + size + ' GB';
  } else if (r && !quick && gfKind(r) === 'fps' && feed.game && feed.sf && gxN(feed.sf[0]) !== null) {
    out.sub = 'avg ' + fmt(gxN(feed.sf[0]), 0) + ' this session';   // (the game's fps: its average this session)
  } else if (r && !quick && gfKind(r) === 'low') {
    // (its 1% low: how far under the fps of the same 10 s it sits, and its lowest of the last 15 min)
    const f = gfPair(r), pc = f > 0 ? Math.min(100, Math.round(v / f * 100)) : null; const lo = ringExt(r.key, true);
    out.sub = [pc !== null ? pc + '% of the fps' : '', isFinite(lo) ? '15 min low ' + fmt(lo, 0) : ''].filter(Boolean).join(', ');
    out.tsub = out.sub; out.tsubS = [pc !== null ? pc + '% of fps' : '', isFinite(lo) ? 'low ' + fmt(lo, 0) : ''].filter(Boolean).join(', '); out.subS = { of: out.sub, s: out.tsubS };   // (a narrow tile: "14% of the fps, 15 min low 10" was cut)
  } else if (r && !quick && !isYN(r)) {
    const mx = ringExt(r.key);
    out.sub = isFinite(mx) ? '15 min max ' + fl(mx) + (unitOf(r) ? ' ' + unitOf(r) : '') : '';
    if (isFinite(mx)) out.subS = { of: out.sub, s: 'max ' + fl(mx) + (unitOf(r) ? ' ' + unitOf(r) : '') };   // (a tile too narrow for it)
  }
  if (gt) {
    out.txt = durTxt(v * 60); out.utxt = '';
    if (calm) out.sub = ep.sub;
    else if (!out.lvl) out.sub = gtSub();
    else { const ln = side ? o : g, below = side ? o.below : g.dir === 'below'; out.sub = (below ? 'under ' : 'over ') + (out.lvl === 2 || ln.y === undefined ? 'red ' + durTxt(ln.r * 60) : 'yellow ' + durTxt(ln.y * 60)); }
  }
  if (!peek && out.lvl && raw) { ep.lvl = out.lvl; ep.peak = Math.max(ep.peak, out.lvl); ep.off = !!out.offCurve; ep.sub = out.sub; }   // (a warning second: what its calm seconds show)
  return out;
}
// (tc: its category's colour under Spectrum, in place of the grey)
const sparkColor = (e, hero, tc) => e.col === 'yellow' ? COLORS.yellow : e.col === 'red' ? COLORS.red : e.col === 'grey' ? '#3a3a3a' : e.col === 'past' ? '#5a5a5a' : tc || (hero ? '#8f8f8f' : '#7c7c7c');
const graphCol = (e, hero, tc) => { const base = sparkColor(e, hero, tc); return e.warm ? mixHex(base, COLORS.yellow, e.warm * 0.75) : e.warmR ? mixHex(base, COLORS.red, e.warmR * 0.75) : base; };

