// ---------- the three views ----------
let E = new Map();       // cell id -> its elements in the current view
let CARDS = [];          // the Overview's cards (their tags)
let enterNext = true, slideDir = 0, entrance = null, animI = 0;
const anim = () => ' anim" style="--i:' + (animI++);
// a reading's name in a cell: its own, but Upload now reads Upload (its twin reads Internet)
function ownLabel(r) { return r.key === NETU ? 'Upload' : r.label; }
function cellName(c) { const r = c.key ? BYKEY.get(c.key) : null; return c.name || (r ? ownLabel(r) : c.pred ? 'Predicted fan' : (c.match ? c.match.split('|')[1] : 'Missing reading')); }
const isMissing = c => !c.pred && READ.length > 0 && !BYKEY.has(c.key);
// a missing reading whose sensor is here was dropped by HWiNFO for now (hidden, device idle); else it's from another PC
const sensorHere = c => (!READ.length && !feed.fake) || (!!c.key && SENS.some(sn => c.key.startsWith(sn.key + '/')));   // (no readings at all yet, HWiNFO off: not sharing, not "not on this PC")
// a missing reading whose sensor is still here comes and goes (the battery's time left while plugged in): "not
// available now" outside edit mode, no Re-link. One the history has had no value for in 7 days (HWiNFO renamed it)
// is gone: Re-link back. LASTV: key, when it last had a value (unix s, 0: never), from the host; lastvSince: when the
// history starts. HW Deck's own readings and an extras build's are never renamed: always a pause
const LASTV = new Map(), WEEK_S = 7 * 86400;
let lastvSince = 0, lastvAsked = '', lastvAt = 0;
const quietGone = c => { const at = c.key && !/^(hwdeck|x)\./.test(c.key) ? LASTV.get(c.key) : undefined, now = Date.now() / 1000; return at === undefined ? false : at > 0 ? now - at >= WEEK_S : lastvSince > 0 && now - lastvSince >= WEEK_S; };   // (never a value in a history of a week or more: gone at once; in a younger one, a fresh install, a pause yet; never a value here: gone at once, a reading of another PC's sensor with the same key)
const neverHere = c => LASTV.get(c.key) === 0;
const isPause = c => sensorHere(c) && !quietGone(c);
const missingTxt = c => !sensorHere(c) ? 'not on this PC: ' + (c.match ? c.match.split('|')[0] : c.key) : !S.edit ? 'not available now' : isPause(c) ? 'HWiNFO isn\'t sharing this right now' : neverHere(c) ? 'never shared on this PC' : 'not shared by HWiNFO for 7 days';
const missingShort = c => !sensorHere(c) ? 'not on this PC' : !S.edit ? 'not available now' : isPause(c) ? 'not shared by HWiNFO' : neverHere(c) ? 'never shared here' : 'not shared for 7 days';   // (where those are cut)
// (the missing readings whose sensor is here: when each last had a value, asked when that set changes, or after an hour)
function lastvAsk(cells) {
  const ks = READ.length ? cells.filter(k => !BYKEY.has(k) && !/^(hwdeck|x)\./.test(k) && SENS.some(sn => k.startsWith(sn.key + '/'))).sort() : [], s = ks.join('\n');
  if (!ks.length || (s === lastvAsked && Date.now() - lastvAt < 3600000)) return;
  lastvAsked = s; lastvAt = Date.now(); send({ t: 'lastval', keys: ks });
}
const isFanCell = c => c.pred || isFanR(BYKEY.get(c.key));
function catHead(cat, inner) {
  return '<span class="grip" title="Drag to move the category: onto another one\'s edge to put them side by side or stack them">' + ICONS.grip + '</span>' + (inner || '') +   // (no collapse button: categories always show)
    '<span class="cn"' + (S.edit ? ' title="Click to select, double-click to rename"' : '') + '>' + esc(cat.name) + '</span><span class="cnt">' + cat.cells.length + '</span>' +
    '<span class="acts"><button class="ib ren" title="Rename">' + ICONS.pen + '</button><button class="ib del" title="Remove the category and its cells">' + ICONS.x + '</button></span>' +
    (EXT.head ? xHead(cat) : '');
}
const xHead = cat => { const h = EXT.head(cat); return h ? '<span class="xh" data-x="1">' + h + '</span>' : ''; };
const catCls = cat => 'dcat' + (cat.collapsed ? ' collapsed' : '') + (cat.cells.length ? '' : ' isempty') + (cat.id === selCat ? ' csel' : '');
const cellsOf = cat => cat.cells.filter(id => S.L.cells[id]);
const catById = id => S.L.cats.find(c => c.id === id);
// the view being drawn: a "Start from" template shows itself while the pointer rests on it, without being kept
let preview = null;   // { vn, view }
const stored = vn => S.L.views && S.L.views[vn] || null;
const viewOf = vn => preview && preview.vn === vn ? preview.view : stored(vn);
const isCustom = vn => { const v = viewOf(vn); return !!(v && v.rows); };
const catLook = (id, vn) => { const v = viewOf(vn || S.screen); return v && v.cat && v.cat[id] || {}; };
const cellLook = (id, vn) => { const v = viewOf(vn || S.screen); return v && v.cell && v.cell[id] || {}; };
const cellSize = id => { const l = cellLook(id, 'tiles'), f = fNum(l.f); return isSz(l.size) ? { w: SZ[l.size][0], h: SZ[l.size][1], f: null } : { w: f ? 1 : l.w || 1, h: l.h || 1, f, fx: !!(f && l.fx) }; };
// a category's cells in this view: its lead (the reading it shows first) moves to the front
function idsIn(cat) {
  const ids = cellsOf(cat), lead = catLook(cat.id).lead, i = lead ? ids.indexOf(lead) : -1;
  return i > 0 ? [lead].concat(ids.slice(0, i), ids.slice(i + 1)) : ids;
}
// a popup for a reading with no cell in the layout (an extras build opens one from its own menu): its cell is
// kept aside here, never in the layout or saved
const TCELL = {};
const cellAt = cid => S.L.cells[cid] || TCELL[cid];
function openReading(key, name, rng) { const cid = 't:' + key; if (!TCELL[cid]) TCELL[cid] = { key, name: name || '' }; openDetail(cid, rng); subscribe(); }   // (its last 15 min come with the subscription)
const nameIn = cid => cellLook(cid).name || cellName(cellAt(cid));
const headTab = () => S.edit ? ' tabindex="0"' : '';
function tileHtml(cid, lk, pre) {
  const c = S.L.cells[cid], r = c.key ? BYKEY.get(c.key) : null, miss = isMissing(c), short = !!lk && lk.size === 'short', z = cellSize(cid), nm = nameIn(cid);
  const xb = miss ? null : xBody(cid, r, short ? 'short' : 'tile');
  // (a short tile has no graph, but the bottleneck and an extras reading that asks for one keep a small one)
  const xk = xkOf(r), sg = isBneck(c) || !!(xk && xk.shortGraph);
  const graph = xb != null ? xb : c.graph === false ? '' : short ? (sg ? '<canvas class="sg"></canvas>' : '') : '<canvas></canvas>';
  const nog = xb == null && (miss || c.graph === false || (short && !sg));
  return '<div class="tile dc' + (c.pred ? ' pred' : '') + (short ? ' short' : '') + (miss ? ' missing' : '') + (nog ? ' nog' : '') + (isBneck(c) ? ' bn' : '') + (cid === sel ? ' sel' : '') + (pre ? pre[1] : '') + anim() + (pre ? ';' + pre[0] : '') + '" data-cid="' + esc(cid) + '" data-k="tile" tabindex="0"' +
    (z.f ? ' data-f="' + z.f + '"' + (z.fx ? ' data-fx="1"' : '') : z.w !== 1 ? ' data-w="' + z.w + '"' : '') + (z.h !== 1 ? ' data-h="' + z.h + '"' : '') + (cellLook(cid, 'tiles').nl ? ' data-nl="1"' : '') + '>' +
    '<div class="tn">' + iconOf(c, r) + '<span data-full="1">' + esc(nm) + '</span><span class="tq"></span></div>' +   // (a name cut short shows whole on hover: see the tips)
    '<div class="tv"><span class="v"></span><small class="u">' + esc(c.pred ? 'RPM' : unitOf(r)) + '</small></div><div class="tc"></div>' +
    (miss ? (S.edit && !isPause(c) ? '<button class="btn rl">Re-link</button>' : '') : graph) + (S.edit ? '<span class="corner" title="Drag to size it, double-click for a normal tile">' + ICONS.corner + '</span>' : '') + '</div>';
}
// Tiles: a block per category, a tile per cell (auto: blocks past 6 cells take the whole width)
function blkHtml(cat, inRows) {
  const ids = idsIn(cat), lk = catLook(cat.id), pm = packMemo.get(cat.id), pre = pm && pm.cids === ids.join('|') && pm.edit === S.edit && pm.sig === packSig(cat) ? pm : null;
  const tgStyle = (lk.per ? '--per:' + lk.per + ';' : '') + (pre ? pre.tgStyle : '');
  return '<section class="blk ' + catCls(cat) + (!inRows && ids.length > 6 ? ' wide' : '') + (lk.title === 'hide' ? ' notitle' : '') + '" data-cat="' + esc(cat.id) + '"><h2 class="dch"' + headTab() + '>' + catHead(cat) + '</h2>' +
    '<div class="tg dgrid' + (lk.size === 'short' ? ' shorts' : '') + (lk.per ? ' per' : '') + (pre ? ' pk' + pre.tgCls : '') + '"' + (tgStyle ? ' style="' + tgStyle + '"' : '') + '>' +
    ids.map((id, j) => tileHtml(id, lk, pre ? pre.tiles[j] : null)).join('') + '</div></section>';
}
// Overview: a card per category (its first cell large, the rest rows with a 15 min graph), a small card, a list
// (rows only) or a band (the name on the left, every cell side by side)
function cardHtml(cat) {
  const ids = idsIn(cat), lk = catLook(cat.id), first = ids.length ? S.L.cells[ids[0]] : null;
  const icon = first ? iconOf(first, first.key ? BYKEY.get(first.key) : null) : ICONS.mem;
  const cls = catCls(cat) + (lk.title === 'hide' ? ' notitle' : '');
  const bits = cid => {
    const c = S.L.cells[cid], r = c.key ? BYKEY.get(c.key) : null, miss = isMissing(c);
    return { c, r, miss, u: esc(c.pred ? 'RPM' : unitOf(r)), cls: (miss ? ' missing' : '') + (cid === sel ? ' sel' : ''), on: c.graph !== false && !miss, bn: isBneck(c), xb: miss ? null : xBody(cid, r, lk.style === 'band' ? 'band' : 'row'), nm: '<span class="nm">' + iconOf(c, r) + '<span>' + esc(nameIn(cid)) + '</span></span>' };
  };
  const val = u => '<span class="val"><span class="v"></span><small class="u">' + u + '</small></span>';
  const rl = '<button class="btn rl">Re-link</button>';
  if (lk.style === 'band')
    return '<section class="card band ' + cls + anim() + ';--n:' + Math.max(1, ids.length) + '" data-cat="' + esc(cat.id) + '"><div class="bh"><div class="ch dch"' + headTab() + '>' + catHead(cat, icon) + '</div><span class="tag"></span></div>' +
      '<div class="dgrid bcells">' + ids.map(cid => {
        const b = bits(cid);
        return '<div class="bcell dc' + b.cls + '" data-cid="' + esc(cid) + '" data-k="row" tabindex="0"><div class="bl"><span class="lbl">' + b.nm + '<i></i></span>' + val(b.u) + '</div>' +
          (b.xb != null ? b.xb : b.on ? '<canvas class="rsp"></canvas>' : b.miss && S.edit && !isPause(b.c) ? rl : '<span class="gph"></span>') + '</div>';
      }).join('') + '</div></section>';
  const hero = lk.style !== 'list';
  return '<section class="card ' + cls + (lk.style === 'small' ? ' small' : '') + (lk.style === 'list' ? ' list' : '') + anim() + '" data-cat="' + esc(cat.id) + '"><div class="ch dch"' + headTab() + '>' + catHead(cat, icon) + '<span class="tag"></span></div>' +
    '<div class="dgrid vert">' + ids.map((cid, i) => {
      const b = bits(cid);
      if (i === 0 && hero) return '<div class="hero dc' + b.cls + '" data-cid="' + esc(cid) + '" data-k="hero" tabindex="0"><div><div class="nm">' + iconOf(b.c, b.r) + '<span>' + esc(nameIn(cid)) + '</span></div>' +
        '<div class="hv"><span class="v"></span><small class="u">' + b.u + '</small></div><div class="hc"></div>' + (b.miss && S.edit && !isPause(b.c) ? rl : '') + '</div>' +
        (b.xb != null ? xBody(cid, b.r, 'hero') : b.on ? '<canvas></canvas>' : '<span></span>') + '</div>';
      const mid = b.xb != null ? b.xb : b.on ? '<canvas class="rsp"></canvas>' : b.miss && S.edit && !isPause(b.c) ? rl : '';
      return '<div class="row dc' + b.cls + (mid ? '' : ' nog') + '" data-cid="' + esc(cid) + '" data-k="row" tabindex="0"><span class="lbl">' + b.nm + '<i></i></span>' + mid + val(b.u) + '</div>';
    }).join('') + '</div></section>';
}
// what a view's rows hold right now: outside edit mode an empty category isn't shown, so it takes no room
function visRows(rows) {
  const out = [];
  rows.forEach((r, i) => {
    const cols = [];
    r.cols.forEach((c, j) => {
      const stack = [];
      for (const ln of stackLines(c.stack)) ln.filter(s => { const cat = catById(sid(s)); return cat && (S.edit || cellsOf(cat).length); }).forEach((s, k) => stack.push(k ? { id: sid(s), b: 1 } : sid(s)));   // (a line's first hidden: the next one leads it)
      if (stack.length) cols.push({ w: c.w, stack, i: j });
    });
    if (cols.length) out.push({ h: r.h, cols, i });
  });
  return out;
}
// the narrowest a column can be before its row folds (in rem): one tile (Auto), its tiles per row, or a card
const gapSp = () => { const v = viewOf(S.screen); return v && v.gap === 'tight' ? 0.6 : v && v.gap === 'roomy' ? 1.5 : 1; };
// one category's narrowest (rem): one tile (Auto), its tiles per row, or a card. Beside others in a line: collapsed, its
// title; empty, nothing (it isn't drawn outside edit mode, nor while edit mode fits)
function catMin(cat, inLine, withOthers, sp) {   // (withOthers: a mate with cells beside it, as drawn outside edit mode)
  const lk = catLook(cat.id), n = cellsOf(cat).length;
  if (inLine && !n) return 0;
  if (withOthers && cat.collapsed) return 10;
  if (S.screen === 'tiles') { if (lk.per) { const k = Math.max(1, Math.min(lk.per, n || 1)); return k * 8.5 + (k - 1) * 0.62 * sp; } return lk.size === 'short' ? 15 : TILE_MIN; }
  return 22;   // a card, a list, a band (it wraps its cells when narrow)
}
function colMin(c) {
  const sp = gapSp();
  let m = 0;
  for (const ln of stackLines(c.stack)) { const nr = ln.filter(s => cellsOf(catById(sid(s))).length).length, ms = ln.map(s => catMin(catById(sid(s)), ln.length > 1, nr > 1, sp)), k = ms.filter(x => x > 0).length; m = Math.max(m, ms.reduce((a, b) => a + b, 0) + Math.max(0, k - 1) * (S.screen === 'tiles' ? 1.7 : 0.92) * sp); }   // (a line: its members side by side with the gaps between)
  return Math.round(m * 10) / 10;
}
const colTracks = cols => cols.map(c => 'minmax(0, ' + (c.w || 1) + 'fr)').join(' ');
const manualRow = r => r.cols.length > 1 && r.cols.every(c => c.w);
// your own arrangement: rows of columns, a column a stack of categories, each as tall as what it holds. A row without
// widths of yours gets widths that follow its content (layoutPass); in edit mode the lines between columns and the
// strip under a Tiles row are handles
function arrHtml(cls, v, block, auto) {
  const rows = visRows(v.rows), tiles = S.screen === 'tiles';
  let h = '';
  for (const r of rows) {
    const manual = manualRow(r);
    h += '<div class="lrow" data-r="' + r.i + '"' + (manual ? ' data-w="' + r.cols.map(c => c.w).join(',') + '"' : ' data-auto="1"') + (tiles && (r.h || fillAll('tiles')) ? ' data-fill="1"' : '') + ' style="--cols:' + colTracks(manual ? r.cols : r.cols.map(() => ({}))) + '">';
    for (const c of r.cols) h += '<div class="lcol" data-c="' + c.i + '" data-min="' + colMin(c) + '">' + stackLines(c.stack).map(ln => ln.length < 2 ? block(catById(sid(ln[0])), true) : '<div class="lsub" data-min="' + colMin({ stack: ln }) + '" data-mine="' + (S.edit ? ln.filter(x => !cellsOf(catById(sid(x))).length).length * (TILE_MIN + (S.screen === 'tiles' ? 1.7 : 0.92) * gapSp()) : 0) + '" style="' + ln.map((s, j) => '--s' + (j + 1) + ':' + lineShare(catById(sid(s))) + ';--m' + (j + 1) + ':' + catMin(catById(sid(s)), true, ln.filter(x => cellsOf(catById(sid(x))).length).length > 1, gapSp()) + 'rem').join(';') + '">' + ln.map(s => block(catById(sid(s)), true)).join('') + '</div>').join('') + '</div>';
    if (S.edit && !auto) {   // (Automatic has no handles: a drop makes it your own first)
      for (let k = 0; k < r.cols.length - 1; k++) h += '<span class="ldiv" data-k="' + k + '" title="Drag to change the widths, double-click to let them follow what each column holds"></span>';
      if (tiles) h += '<span class="lrs" title="Fill: drag down to let its tiles grow into spare room. Fit: drag up to keep them as they are"></span>';
    }
    h += '</div>';
  }
  return '<div class="' + cls + ' arr' + (auto ? ' auto' : '') + (v.gap ? ' gap-' + v.gap : '') + '" id="view">' + h + '</div>';
}
// Automatic: the categories in balanced columns (see below), in as many columns as the
// window has room for (30rem each in Tiles, 27rem in Overview); the widths then follow what each column holds, as in a
// row of your own, so the columns end about level. Making it your own starts from exactly this (lastAuto)
const lastAuto = {};
// (Automatic Overview at a window too small for it even at the smallest text: its columns worked out as for smaller text,
// so more of them, per window size: no scroll)
const ovColK = {}, ovColKey = () => sectionsEl.clientWidth + 'x' + sectionsEl.clientHeight + ':' + S.L.cats.length;
function autoRows(vn) {
  // (empty categories, shown only in edit mode, go at the end: the others sit where they do outside edit mode)
  const cats = S.L.cats.filter(c => cellsOf(c).length);
  // (no stack past what a column holds, MAXS, nor a row past MAXC: what Automatic shows comes through cleanViews as it
  // is, so making it your own moves nothing)
  const rows = [];
  const put = id => { let r = rows[rows.length - 1], c = r && r.cols[r.cols.length - 1]; if (!c || c.stack.length >= MAXS[vn]) { if (r && r.cols.length < MAXC[vn]) r.cols.push(c = { stack: [] }); else rows.push(r = { cols: [c = { stack: [] }] }); } c.stack.push(id); };
  if (!cats.length) { for (const c of S.L.cats) put(c.id); return rows; }
  const v = viewOf(vn), sp = v && v.gap === 'tight' ? 0.6 : v && v.gap === 'roomy' ? 1.5 : 1, fs = cssScale() * (vn === 'overview' ? ovColK[ovColKey()] || 1 : 1);
  const W = Math.max(1, sectionsEl.clientWidth - 36) / fs, gap = (vn === 'tiles' ? 1.7 : 0.92) * sp, min = vn === 'tiles' ? 30 : 27;
  const n = Math.max(1, Math.min(MAXC[vn], cats.length, Math.floor((W + gap) / (min + gap) + 1e-6))), colW = (W - (n - 1) * gap) / n, g = 0.62 * sp;
  // how tall a category comes out in a column that wide (rem, roughly: it only decides where categories go)
  const tall = cat => {
    if (cat.collapsed) return 2.4;
    const ids = cellsOf(cat), lk = catLook(cat.id, vn);
    if (vn === 'tiles') {
      const short = lk.size === 'short', k = Math.max(1, lk.per ? Math.min(lk.per, Math.floor((colW + g) / (8.5 + g))) : Math.floor((colW + g) / ((short ? 15 : TILE_MIN) + g)));
      const area = ids.reduce((a, id) => { const z = cellSize(id); return a + Math.min(z.f ? z.f * k : z.w, k) * z.h; }, 0);
      return 2.2 + Math.max(1, Math.ceil(area / k - 1e-6)) * ((short ? 3.4 : 8.6) + g);
    }
    if (lk.style === 'band') return 5;
    return 4.2 + (lk.style === 'list' ? 0 : lk.style === 'small' ? 4.6 : 7.3) + Math.max(0, ids.length - (lk.style === 'list' ? 0 : 1)) * 2.9;
  };
  // the biggest first, each into the column that is shortest so far (the columns come out about level); then each
  // column in your order, and the columns in the order of their first category
  // (more categories than n full columns hold: the next ones in a row under, in your order)
  const at = new Map(cats.map((c, i) => [c.id, i])), per = n * MAXS[vn];
  for (let s = 0; s < cats.length; s += per) {
    const cols = Array.from({ length: n }, () => ({ stack: [], h: 0 }));
    for (const c of cats.slice(s, s + per).map(c => [c, tall(c)]).sort((a, b) => b[1] - a[1] || at.get(a[0].id) - at.get(b[0].id))) {
      const col = cols.filter(x => x.stack.length < MAXS[vn]).reduce((a, b) => b.h < a.h - 0.01 ? b : a); col.stack.push(c[0].id); col.h += c[1] + gap;
    }
    for (const c of cols) c.stack.sort((a, b) => at.get(a) - at.get(b));
    rows.push({ cols: cols.filter(c => c.stack.length).sort((a, b) => at.get(a.stack[0]) - at.get(b.stack[0])).map(c => ({ stack: c.stack })) });
  }
  for (const c of S.L.cats) if (!cats.includes(c)) put(c.id);   // (empty ones, hidden outside edit mode)
  return rows;
}
function buildTiles() {
  const v = viewOf('tiles');
  if (v && v.rows) return arrHtml('tl', v, blkHtml);
  lastAuto.tiles = autoRows('tiles');
  return arrHtml('tl', { gap: v && v.gap, rows: lastAuto.tiles }, blkHtml, true);
}
function buildOverview() {
  const v = viewOf('overview');
  if (v && v.rows) return arrHtml('ov', v, cardHtml);
  lastAuto.overview = autoRows('overview');
  return arrHtml('ov', { gap: v && v.gap, rows: lastAuto.overview }, cardHtml, true);
}
// Automatic Grid: one table, or two side by side when one table would have to go under the size two can have (set by the
// width: #sections' padding and the gap, 1 px to spare). autofit works it out and keeps it per window and content
// (gridN), so it never hangs on the size the view before it left
const gridN = {}; let gridForce = 0;
const gridLim = () => (sectionsEl.clientWidth - 37) / (2 * 44 + 0.92);
function buildGrid() {
  const table = list => '<div class="gtable' + anim() + '"><table class="gt"><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"><col class="c7"></colgroup>' +
    '<thead><tr><th class="l">sensor</th><th>current</th><th title="HWiNFO\'s own, since it started or was reset">min</th><th title="HWiNFO\'s own, since it started or was reset">max</th><th title="HWiNFO\'s own, since it started or was reset">average</th><th>lines</th><th class="l">info</th></tr></thead>' +
    list.map(({ cat, ids, cont }) => '<tbody class="' + catCls(cat) + (cont ? ' cont' : '') + '" data-cat="' + esc(cat.id) + '"><tr class="ghdr"><td colspan="7">' +
      (cont ? '<span class="dchw"><span class="cn">' + esc(cat.name) + '</span><span class="contd">continued</span></span>' : '<span class="dchw dch"' + headTab() + '>' + catHead(cat) + '</span>') + '</td></tr>' +
      (ids || idsIn(cat)).map(cid => {
        const c = S.L.cells[cid], r = c.key ? BYKEY.get(c.key) : null, miss = isMissing(c), xb = miss ? null : xBody(cid, r, 'grid');
        return '<tr class="dc' + (miss ? ' missing' : '') + (isBneck(c) ? ' bn' : '') + (cid === sel ? ' sel' : '') + '" data-cid="' + esc(cid) + '" data-k="grow" tabindex="0"><td class="gname">' + iconOf(c, r) + '<span>' + esc(nameIn(cid)) + '</span>' + (miss && S.edit && !isPause(c) ? '<button class="btn rl">Re-link</button>' : '') + '</td>' +
          '<td class="gval"><span class="v"></span><span class="u gu">' + esc(c.pred ? 'RPM' : unitOf(r)) + '</span></td>' +
          (xb != null ? '<td class="gstrip" colspan="3">' + xb + '</td>' : isBneck(c) && !miss ? '<td class="gstrip" colspan="3">' + (c.graph !== false ? '<canvas></canvas>' : '') + '</td>' : '<td class="gn"></td><td class="gn"></td><td class="gn"></td>') + '<td class="glines"></td><td class="ginfo"></td></tr>';
      }).join('') + '</tbody>').join('') + '</table></div>';
  const v = viewOf('grid');
  if (v && v.rows) {   // your tables: each column of the one row is a table
    const r = visRows(v.rows)[0], cols = r ? r.cols : [];
    return '<div class="gsplit arr" id="view" style="--gt:repeat(' + Math.max(1, cols.length) + ', minmax(0, 1fr))">' +
      cols.map(c => table(c.stack.map(s => ({ cat: catById(sid(s)) })))).join('') + '</div>';
  }
  // two tables side by side when there is room, cut at the middle line (gridCut)
  const [t1, t2] = gridCut(gridItems(), gridTwo());
  return '<div class="gsplit" id="view">' + (t1.length ? table(t1) : '') + (t2.length ? table(t2) : '') + '</div>';
}
function setupHtml() {
  return '<div class="setup" id="view"><h2>HWiNFO isn\'t sharing its sensors yet</h2><span>' + esc(feed.brand || 'HW Deck') + ' shows what HWiNFO measures. Set HWiNFO up once:</span><ol>' +
    '<li>Install HWiNFO from hwinfo.com and start it with <b>Sensors-only</b> ticked.</li><li>In its sensors window, click <b>Config</b>, then <b>Main Settings</b>.</li>' +
    '<li>On the <b>General / User Interface</b> tab, tick <b>Shared Memory Support</b>, then OK.</li>' +
    '<li>Keep HWiNFO running. The free version stops sharing after 12 hours. ' + (feed.keep ? esc(feed.brand || 'HW Deck') + ' restarts it before that (<b>Keep HWiNFO sharing</b> in Settings).' : 'Optional: turn on <b>Keep HWiNFO sharing</b> in Settings and ' + esc(feed.brand || 'HW Deck') + ' restarts it for you, so it never runs out.') + '</li></ol>' +
    '<span>This screen goes away by itself once the readings arrive. Already set up, and still nothing?</span>' +
    '<span><button class="btn" id="setupRestart"' + (feed.fake ? ' disabled' : '') + '>Restart HWiNFO</button></span></div>';
}
function emptyHtml() {
  return '<div class="empty" id="view">' + ICONS.pad + '<b>No cells yet</b><span>' + (S.edit ? 'Drag readings from Storage here, or press + on a row.<br>Drop one on the box below to make a category.'
    : 'Turn on Edit layout, in the ... menu or with E, to add readings.') + '</span>' +
    (!feed.ext && READ.some(r => !r.key.startsWith('hwdeck.')) ? '<span>Or start from a layout built from this PC\'s sensors: <button class="btn" id="starterBtn">Starter layout</button></span>' : '') + '</div>';
}
function buildView() {
  // a category rename in progress keeps what was typed (without a second render in the middle of this one)
  const ren = document.querySelector('#view .cn-in');
  if (ren && ren._commit) ren._commit(true, true);
  ro.disconnect();
  animI = 0;
  if (sectionsEl._slide) { sectionsEl._slide.cancel(); sectionsEl._slide = null; }
  sectionsEl.classList.remove('sliding');
  const angs = new Map(); for (const [cid, r] of E) if (r.fan && r.fan._ang) angs.set(cid, r.fan._ang);   // (a fan keeps its angle across a rebuild, as when it stops)
  const old = $('view');
  // (the cell or category header that had the focus gets it back in the new view)
  const fa = document.activeElement, fq = fa && fa.matches && fa.matches('#view .dc[data-cid]') ? '.dc[data-cid="' + CSS.escape(fa.dataset.cid) + '"]' : fa && fa.matches && fa.matches('#view .dch') && fa.closest('.dcat') ? '.dcat[data-cat="' + CSS.escape(fa.closest('.dcat').dataset.cat) + '"] .dch' : null;
  for (const cv of old.querySelectorAll('canvas')) { cv.width = 0; cv.height = 0; }   // their memory goes now, not at some later collection
  const none = !S.L.cats.length || (!S.edit && !S.L.cats.some(c => cellsOf(c).length));   // (categories with no cells, out of edit mode: the empty state, not a blank view)
  const html = none ? (feed.got && !READ.length && feed.status === 'missing' && !feed.fake ? setupHtml() : emptyHtml())
    : S.screen === 'grid' ? buildGrid() : S.screen === 'overview' ? buildOverview() : buildTiles();
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  old.replaceWith(tmp.firstChild);
  if (fq) { const n = document.querySelector('#view ' + fq); if (n) n.focus({ preventScroll: true }); }
  sweepSpins();   // (after: the old view's fans are out of the page now; before, it kept them and the view alive)
  app.classList.toggle('nocats', !S.L.cats.length && READ.length > 0);
  for (const t of document.querySelectorAll('#view .tg.pk')) {
    const pm = packMemo.get(t.parentElement.dataset.cat); if (!pm) continue;
    t._pk = pm.key; t._H = pm.H; t._L = pm.L; t._tw = pm.tw; unitH.set(t, { narrow: t.classList.contains('narrow'), fs: pm.fs });   // the same tiles: their heights as read last time
    tileKids(t).forEach((x, j) => { x._fit = pm.tiles[j][2]; x._nat = pm.tiles[j][3]; });
  }
  E = new Map();
  for (const el of document.querySelectorAll('#view .dc')) {
    // (never inside a build's own body, .xb: that is extras.js's to fill)
    const q = s => { for (const x of el.querySelectorAll(s)) if (!x.closest('.xb')) return x; return null; }, cid = el.dataset.cid, c = S.L.cells[cid];
    const r = { root: el, cid, kind: el.dataset.k, v: q('.v'), u: q('.u'), vbox: q('.tv, .hv, .val, .gval'), cap: q('.tc, .hc, .lbl i, .ginfo'), tq: q('.tq'), canvas: q('canvas') || el.querySelector('.xb canvas.xg'), strip: q('.strip'), lines: q('.glines'), xb: el.querySelector('.xb') };
    if (r.kind === 'grow') r.td = el.children;
    if (c && isFanCell(c)) r.fan = q('.tn svg, .nm svg, .gname svg');
    if (r.fan && angs.has(cid)) { r.fan._ang = angs.get(cid); const w = document.createElement('i'); w.className = 'spw'; r.fan.replaceWith(w); w.appendChild(r.fan); w.style.transform = 'rotate(' + r.fan._ang.toFixed(1) + 'deg)'; }   // (wrapped and turned at once; spinIcon observes it when it turns)
    if (r.canvas) { r.canvas._enter = enterNext ? performance.now() : 0; ro.observe(r.canvas); }   // (when the view arrived)
    E.set(cid, r);
  }
  CARDS = [...document.querySelectorAll('#view .card')].map(el => ({ el, cat: el.dataset.cat, tag: el.querySelector('.tag') }));
  const view = $('view');
  const mm = motionMode();
  if (mm === 'off' || (mm === 'minimal' && !(enterNext && slideDir))) entrance = null;   // Minimal keeps the view slide, not the wave
  else if (enterNext && slideDir) entrance = slideDir;
  else if (enterNext) {
    const vr = view.getBoundingClientRect();
    for (const el of view.querySelectorAll('.anim')) {
      const b = el.getBoundingClientRect();
      el.style.animationDelay = Math.round(((b.left - vr.left) / Math.max(1, vr.width) * 0.35 + (b.top - vr.top) / Math.max(1, vr.height) * 0.65) * spdMs(240)) + 'ms';
    }
    entrance = 0;
  } else entrance = null;
  enterNext = false; slideDir = 0;
}
function playEntrance() {
  const view = $('view'), dir = entrance;
  entrance = null;
  if (dir === null || !view) return;
  entEnd = performance.now() + spdMs(dir ? 400 : 650);
  if (dir) {
    sectionsEl.classList.add('sliding');
    const a = sectionsEl._slide = view.animate([{ transform: 'translateX(' + (dir * 3) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE });
    a.onfinish = a.oncancel = () => { if (sectionsEl._slide === a) { sectionsEl._slide = null; sectionsEl.classList.remove('sliding'); } };
  } else { view.classList.add('enter'); setTimeout(() => view.classList.remove('enter'), spdMs(1000)); }
}
let drawnHidden = false;   // (a view drawn in the tray: measured again when the window shows)
function renderView(enter) {
  if (enter) enterNext = true;
  if (document.hidden) drawnHidden = true;
  const was = flipNext && !enter && !enterNext && (flipNext !== 'live' || (motionOn() && !modalUp && !document.hidden)) ? catRects() : null;   // an edit: the categories and cells glide from where they were; a reading that comes or goes too ('live': Full only, not under a popup, it is no click)
  flipNext = false;
  TINT.clear();   // (cells may have moved between categories)
  buildView();
  updateView(true, true);
  autofit(); nqWords();
  playEntrance();
  if (was) playFlip(was);
  pxFresh();
}
// (a tile drawn anew is known to be narrow only now, once fitted: its short words at once, not a second later)
function nqWords() {
  for (const r of E.values()) {
    const e = r._e; if (!e || e.tsub == null || !r.root.classList.contains('nq')) continue;
    if (r.cap && e.tsubS) capSet(r.cap, e.tsubS);
    if (r.tq) setText(r.tq, '');
  }
}
// the selected tile's px size fields follow its drawn size (a resize, the banner, a remeasure): in place, not the
// field being typed in (a whole renderInsp would drop a paste box, the scroll, half-typed curve cells)
function pxFresh() {
  const b = S.edit && sel ? document.querySelector('#insp input[data-sz="f"]') : null; if (!b) return;
  const pct = cellPct(sel); if (pct == null) return;   // (the panel's own readout: field and chips agree)
  if (b !== document.activeElement) b.value = Math.round(pct * 10) / 10;
  const z = cellSize(sel), au = !z.f && z.w === 1;
  const off = cfOff(sel);
  for (const x of document.querySelectorAll('#insp [data-lay="cf"] button')) { const on = x.dataset.v === 'auto' ? au : !au && Math.abs(+x.dataset.v - pct) < 0.5; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); if (x.dataset.v !== 'auto') x.disabled = off(+x.dataset.v); }   // (greyed as the width now allows)
}
// a tile's width as the panel shows it, in % of its row: the share it is drawn at (a row of tiles you haven't sized spreads
// out to fill its width, three of 25% drawn at a third each, so 33% is shown; one you sized
// is drawn as set), else its own; null when it isn't drawn
function cellPct(cid) {
  const z = cellSize(cid), G = tileGeo(tileEl(cid)), own = z.f ? z.f * 100 : G ? Math.min(G.s.w, G.k) / G.k * 100 : null;
  const drawn = G && G.tw > 0 ? Math.min(100, (G.r.width + G.g) / (G.tw + G.g) * 100) : null;
  return drawn == null ? own : own != null && Math.abs(drawn - own) < 1 ? own : (PCTS.find(q => Math.abs(q - drawn) < 1) || drawn);
}
// the widths a tile can't be drawn at in its category as it is now (under the minimum, or a row that can't hold it as
// set): their chips greyed, so a chip never does nothing or something else)
function cfOff(cid) {
  const G = tileGeo(tileEl(cid)); if (!G) return () => false;
  return x => { const w = x / 100 * G.k; return w < G.k - PE && Math.abs(G.at(w, G.s.h).w - w) > 0.012 * G.k; };
}
let flipNext = false;
// (a drop: the cell or category glides from where it was let go, not from its old slot, still there under the ghost)
let flipFrom = null;
// (a category's key here: Grid cuts one over its two tables, and the part that goes on is its own)
const flipKey = el => el.dataset.cat + (el.classList.contains('cont') ? '|cont' : '');
function catRects() {
  const m = new Map(); m.cells = new Map();   // (Grid too: its rows glide)
  m.fs = rootFs(0);   // (the size it was fitted at: see playFlip)
  // (a hidden one, an empty category outside edit mode, has no box to glide from: it just comes)
  for (const el of document.querySelectorAll('#view .dcat')) { const r = el.getBoundingClientRect(); if (r.width || r.height) { r.el = el; m.set(flipKey(el), r); } }   // (el: one that goes fades where it was, flipGhost)
  for (const el of document.querySelectorAll('#view .dc[data-cid]')) { const r = el.getBoundingClientRect(); if (r.width || r.height) { r.el = el; m.cells.set(el.dataset.cid, r); } }   // (and the cells: an edit's neighbours glide aside)
  if (flipFrom && performance.now() - flipFrom.t < 500) { const r = flipFrom.r; r.drop = true; (flipFrom.kind === 'cat' ? m : m.cells).set(flipFrom.id, r); }   // (the ghost's box: a glide from it, see playFlip)
  flipFrom = null;
  return m;
}
function playFlip(was) {
  // (Minimal: a short glide, where it goes only, no fades: an edit is a reply to a click, as drawers and toggles are;
  // Off: none)
  const mode = motionMode(), full = mode === 'full', dur = full ? 280 : mode === 'minimal' ? 180 : 0;
  if (!dur) return;
  const grid = S.screen === 'grid';   // (Grid's rows glide through their cells)
  const half = full ? 0.5 : 1;   // (a new size, from its old middle: half seen in Full, whole in Minimal)
  const moved = new Set();   // (the categories that glide: their cells go with them)
  // (the old sizes at the new fitted size: a refit alone, a few % smaller, is a glide, not a fade)
  const fs1 = rootFs(0), k = was.fs && fs1 ? fs1 / was.fs : 1;
  for (const el of document.querySelectorAll('#view .dcat')) {
    const a = was.get(flipKey(el));
    if (!a) { if (full && was.size && el.getClientRects().length) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); continue; }   // (one that comes: an empty one as E shows it)
    const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    // (let go: from where it was let go to its place, whole, by its top left (by its middle, a tall category dropped near
    // the top started above the window); a category with a new size likewise grows from its old top left)
    if (a.drop) { moved.add(el); el.animate([{ transform: 'translate(' + (a.left - b.left) + 'px, ' + (a.top - b.top) + 'px)' }, { transform: 'none' }], { duration: dur, easing: EASE }); continue; }
    // (a new width or height: from its old middle, half seen, so its tiles packed anew never show mid-jump)
    if (Math.abs(a.width * k - b.width) > 8 || Math.abs(a.height * k - b.height) > 8) { moved.add(el); el.animate([{ transform: 'translate(' + (a.left - b.left) + 'px, ' + (a.top - b.top) + 'px)', opacity: half }, { transform: 'none', opacity: 1 }], { duration: dur, easing: EASE }); }
    else if (Math.abs(dx) + Math.abs(dy) > 1) { moved.add(el); el.animate([{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'none' }], { duration: dur, easing: EASE }); }
  }
  // (one an edit took away: a copy fades where it was as its neighbours close the gap, as a new one comes in; Full)
  if (full) {
    const here = s => document.querySelector('#view ' + s) !== null, shown = s => { const e = document.querySelector('#view ' + s); return !!e && e.getClientRects().length > 0; }, gone = [];
    for (const [, a] of was) if (a.el && a.el.dataset.cat && !shown('.dcat' + (a.el.classList.contains('cont') ? '.cont' : '') + '[data-cat="' + CSS.escape(a.el.dataset.cat) + '"]')) gone.push(a);
    if (was.cells) for (const [id, a] of was.cells) if (a.el && a.el.tagName !== 'TR' && !here('.dc[data-cid="' + CSS.escape(id) + '"]') && !gone.some(g => g.el.contains(a.el))) gone.push(a);
    for (const a of gone) flipGhost(a);
  }
  // (the selection gliding: the settings look again where it ends, not mid-glide)
  const se = sel ? document.querySelector('#view .dc[data-cid="' + sel + '"]') : selCat ? document.querySelector('#view .dcat[data-cat="' + selCat + '"]') : null;
  if (se && S.edit) setTimeout(() => { const an = se.getAnimations().concat(se.closest('.dcat') ? se.closest('.dcat').getAnimations() : []); if (an.length) Promise.allSettled(an.map(a => a.finished)).then(() => syncDrawers()); }, 0);
  // the cells an edit moved glide from where they were, a new one comes in; not those whose category glides with them
  if (!was.cells) return;
  for (const el of document.querySelectorAll('#view .dc[data-cid]')) {
    const c = el.closest('.dcat'); if (c && moved.has(c)) continue;
    if (grid && el.tagName === 'TR') {   // (a row: its cells move, translate only; a new one fades in in Full)
      const a = was.cells.get(el.dataset.cid), tds = [...el.children];
      if (!a) { if (full) for (const td of tds) td.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); continue; }
      const b = el.getBoundingClientRect(), dx = a.drop ? a.left + a.width / 2 - b.left - b.width / 2 : a.left - b.left, dy = a.drop ? a.top + a.height / 2 - b.top - b.height / 2 : a.top - b.top;
      if (Math.abs(dx) + Math.abs(dy) > 1) for (const td of tds) td.animate([{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'none' }], { duration: full ? 240 : dur, easing: EASE });
      continue;
    }
    const a = was.cells.get(el.dataset.cid);
    if (!a) { if (full) el.animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' }); continue; }
    const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (a.drop) { el.animate([{ transform: 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) + 'px, ' + (a.top + a.height / 2 - b.top - b.height / 2) + 'px)' }, { transform: 'none' }], { duration: full ? 240 : dur, easing: EASE }); continue; }   // (let go: from the ghost, whole)
    // (a new size, a size button or a wider row: from its old middle, half seen, as a category)
    if (Math.abs(a.width * k - b.width) > 8 || Math.abs(a.height * k - b.height) > 8) { el.animate([{ transform: 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) + 'px, ' + (a.top + a.height / 2 - b.top - b.height / 2) + 'px)', opacity: half }, { transform: 'none', opacity: 1 }], { duration: full ? 240 : dur, easing: EASE }); continue; }
    if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'none' }], { duration: full ? 240 : dur, easing: EASE });
  }
}

// a cell or category an edit removed: a copy of it fades where it was, outside #view so nothing that reads the view
// (fit, catRects, a check) sees it
function flipGhost(a) {
  if (a.el.tagName === 'TBODY' || a.el.tagName === 'TR') return;   // (Grid: outside its table it draws as bare rows: it just goes)
  const v = $('view'), g = a.el.cloneNode(true);
  { const oc = a.el.querySelectorAll('canvas'), gc = g.querySelectorAll('canvas'); gc.forEach((c, i) => { try { if (oc[i] && oc[i].width && oc[i].height) c.getContext('2d').drawImage(oc[i], 0, 0); } catch (e) { /* nothing to copy */ } }); }   // (a copy has no picture: its graph, 11-08 review)
  for (const x of [g, ...g.querySelectorAll('[id], [data-cid], [data-cat], [tabindex]')]) { x.removeAttribute('id'); x.removeAttribute('data-cid'); x.removeAttribute('data-cat'); x.removeAttribute('tabindex'); }
  g.classList.remove('sel', 'csel', 'dragging'); g.classList.add('flipghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
  Object.assign(g.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', margin: '0', pointerEvents: 'none', zIndex: '5', boxSizing: 'border-box' });
  v.parentNode.appendChild(g);
  const r = g.getBoundingClientRect(); if (Math.abs(r.left - a.left) + Math.abs(r.top - a.top) > 0.5) { g.style.left = 2 * a.left - r.left + 'px'; g.style.top = 2 * a.top - r.top + 'px'; }   // (a parent that holds fixed boxes: where it was all the same)
  const an = g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.96)' }], { duration: 200, easing: 'ease-out' });
  an.onfinish = an.oncancel = () => g.remove();
}
// every tick: numbers, colours, captions, graphs; reads first (which cells are in sight), then writes
// a second judged for the cells updateView didn't draw (skipDrawn), or for all of them while a drag holds the redraws
function judgeRest(skipDrawn) {
  for (const cid in S.L.cells) {
    if (skipDrawn && E.has(cid)) continue;
    const c = S.L.cells[cid]; if (!c) continue;
    if (isMissing(c)) calmGone(cid); else evalCell(cid, c, false, true);
  }
}
// which cells are on screen (their graphs are drawn): read at the top of a tick, before it writes anything, so the
// second lays the page out once
let sightPre = null;
// a tile's caption with shorter words (e.subS, for the caption it was made with): its own when they fit, else the
// shorter ones. Measured (is it cut?) only when its text or its size changes, all of a second's at once after its
// writes; a ResizeObserver says when the size changed
const capRO = new ResizeObserver(es => { for (const e of es) e.target._fit = null; });
let capQ = [];
function capSet(el, full, short) {
  if (!short || short === full) { if (el) el._fit = null; setText(el, full); return; }   // (no measure kept of a caption it had before: capRefit would put that one back)
  if (!el._capRO) { el._capRO = true; capRO.observe(el); }
  const f = el._fit;
  if (f && f.full === full && f.short === short) { setText(el, f.cut ? short : full); return; }
  setText(el, full); capQ.push([el, full, short]);
}
// (cut: its text wider than its box, both unrounded: "15 min max 516 RPM" ran 1.1 px over, which the whole-pixel
// scrollWidth and clientWidth didn't show, and still got its "...")
const capRange = document.createRange();
function capCut(el) {
  if (!el.isConnected || !el.firstChild) return false;
  const cs = getComputedStyle(el), w = el.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);   // (its text's room: a Grid cell has padding, 2.2)
  if (!(w > 0)) return false;
  capRange.selectNodeContents(el); return capRange.getBoundingClientRect().width > w + 0.05;
}
function capMeasure() {
  if (!capQ.length) return;
  const q = capQ; capQ = [];
  const cut = q.map(([el]) => capCut(el));
  q.forEach(([el, full, short], i) => { el._fit = { full, short, cut: cut[i] }; if (cut[i]) setText(el, short); });
}
// a cut caption's shorter words: the ones written for where it is cut (subS), else a tile's narrow wording, when that
// one is shorter (a narrow tile's wording can be longer: "last avg, <game>" with no corner note)
const capShort = (e, full, tile) => e.subS && e.subS.of === full ? e.subS.s : tile && e.tsubS && full === e.tsub && e.tsubS.length < full.length ? e.tsubS : null;
// after a fit: a view drawn again (an undo, a drop, a view picked) had its captions measured before it was fitted,
// so they are measured again here, at the size and in the boxes the view is drawn with
// (only on a page that is laid out: measured right after growPass, with its growth still to lay out, the browser
// left a Fill row's categories at their height without the growth for good)
function capRefit() {
  const q = [];
  for (const r of E.values()) { const el = r.cap, f = el && el._fit; if (f && el.isConnected) q.push([el, f.full, f.short]); }
  if (!q.length) return;
  for (const [el, full] of q) setText(el, full);
  const cut = q.map(([el]) => capCut(el));
  q.forEach(([el, full, short], i) => { el._fit = { full, short, cut: cut[i] }; if (cut[i]) setText(el, short); });
}
function readSight() {
  const sr = sectionsEl.getBoundingClientRect(), m = new Map();
  for (const [cid, r] of E) { const b = r.root.getBoundingClientRect(); m.set(cid, b.bottom > sr.top - 60 && b.top < sr.bottom + 60 && b.height > 0); }
  return m;
}
function updateView(all, peek, tick) {   // (peek: a redraw between seconds, a spark's, judges nothing; tick: values that just came in)
  paintTint(); paintGc(); paintMc();   // (write only when a colour changed: readings that just came in, a new view; the popups' graphs)
  // seen: gets its number this time (all of them after a rebuild); sight: its graph is drawn (only what is on screen)
  let pre = sightPre; sightPre = null;
  if (pre) for (const cid of E.keys()) if (!pre.has(cid)) { pre = null; break; }   // (the view drawn again since: read now)
  const vis = pre || readSight(), seen = new Map(), sight = new Map();
  for (const cid of E.keys()) { const on = !!vis.get(cid); sight.set(cid, on); seen.set(cid, all || on); }
  const cardLvl = {};
  let fresh = null;
  let catAt = null;
  for (const [cid, r] of E) {
    const c = S.L.cells[cid]; if (!c) continue;
    if (feed.lgWait && isGameCell(c)) { if (performance.now() - feed.lgWait < 1500) continue; feed.lgWait = 0; }   // (as they were, until the summary of the game that just ended is in)
    const rd = c.key ? BYKEY.get(c.key) : null, vis = seen.get(cid);
    if (isMissing(c)) { if (!peek) calmGone(cid); odo(r.v, '--'); capSet(r.cap, missingTxt(c), missingShort(c)); continue; }
    const e = evalCell(cid, c, !!peek, !vis);
    if (!catAt) { catAt = new Map(); for (const ct of S.L.cats) for (const x of ct.cells) catAt.set(x, ct); }   // (once a pass, not a scan of every category for every cell)
    const cat = catAt.get(cid); if (cat) cardLvl[cat.id] = Math.max(cardLvl[cat.id] || 0, e.lvl);
    const dec = decOfCell(c, rd);
    // (a Game cell between a live game and its last session: a different number, not a change of it: shown at once, the
    // cell fading in once)
    const gm = e.col === 'past' ? 'past' : 'live', flip = r._gm !== undefined && r._gm !== gm && isGameCell(c); r._gm = gm;
    if (vis) odo(r.v, e.txt != null ? e.txt : fmtV(e.v, dec, rd), flip || catchUp || (r._lvl !== undefined && e.lvl !== r._lvl), flip || catchUp);   // (a new level: its digits with its colour)
    if (flip && vis && motionMode() !== 'off' && !catchUp && !stillUnder(r.root)) for (const el of [r.vbox, r.cap, r.tq, r.canvas, r.strip]) if (el) el.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: motionOn() ? 320 : 200, easing: EASE });
    if (e.txt != null) setText(r.u, e.utxt);
    const colCls = e.col === 'white' ? '' : e.col;
    // (a number drawn for the first time, a new view or one drawn again (Height, a resize), takes its colour at once, not
    // through the 300 ms of a change, and so do its caption and tile, warning or warm)
    if ((r._lvl === undefined && (e.lvl || e.warm || e.warmR)) || catchUp) for (const el of [r.cap, r.kind === 'tile' ? r.root : null]) if (el) { el.style.transition = 'none'; (fresh || (fresh = [])).push(el); }
    if (r.vbox) { if (r._col === undefined && colCls) { r.vbox.style.transition = 'none'; (fresh || (fresh = [])).push(r.vbox); } r._col = colCls; for (const k of ['yellow', 'red', 'grey', 'past']) r.vbox.classList.toggle(k, colCls === k); }
    // (a tile's caption can be shorter, what it leaves out in the name's corner: tsub and tag; a narrow tile's shorter
    // still: tsubS and tagS)
    const nq = r.kind === 'tile' && r.root.classList.contains('nq'); r._e = e;
    if (r.cap && (vis || e.sub || e.tsub != null)) {   // (off the screen its 15 min max isn't worked out: its caption stays, or Overview's row got lower, and a view fitted in that second ended too tall)
      const full = r.kind === 'tile' && e.tsub != null ? (nq && e.tsubS ? e.tsubS : e.tsub) : e.sub;
      const words = () => capSet(r.cap, full, capShort(e, full, r.kind === 'tile')), n = r.v || {};   // (cut: its shorter words)
      const wait = n._pend != null && (tick || (!!n._cap && n._capT === full)); n._cap = wait ? words : null; n._capT = full;   // (its number waits its turn: the words with it; words a click or a drag changed show at once)
      if (!wait) words();
      r.cap.classList.toggle('y', e.lvl === 1); r.cap.classList.toggle('r', e.lvl === 2);
    }
    if (r.cap && r.kind === 'row') r.cap.classList.toggle('soon', !!rd && !rd.at && !isYN(rd));   // (Overview: its line is kept for it; a Yes/No row has none)
    if (r.tq) setText(r.tq, e.tsub != null && e.tag && !nq ? e.tag : '');   // (a narrow tile: none, its name keeps the room)
    if (r.kind === 'tile') {
      r.root.classList.toggle('yellow', e.lvl === 1); r.root.classList.toggle('red', e.lvl === 2); r.root.classList.toggle('warm', e.warm > 0 || e.warmR > 0);
      // (a tile that just went yellow, or yellow to red, also pulses a ring out, with the glow below; not
      // as the view is drawn, and only with Full animations. r._lvl moves on below, after the glow)
      if (r._lvl !== undefined && e.lvl > r._lvl && motionMode() === 'full' && !catchUp && !stillUnder(r.root)) { r.root.classList.remove('flare'); const fr = r.root; requestAnimationFrame(() => fr.classList.add('flare')); clearTimeout(r._fl); r._fl = setTimeout(() => r.root.classList.remove('flare'), spdMs(1000)); }
      const wk = e.warm ? 'y' + e.warm : e.warmR ? 'r' + e.warmR : '';   // (the border fades toward yellow before it, toward red past it)
      if (r._w !== wk) { r._w = wk; r.root.style.setProperty('--wb', e.warm ? mixHex(S.look.line ? lineOf(S.look) : solidOf(S.look), '#5c4f1d', e.warm * 0.85) : e.warmR ? mixHex('#5c4f1d', '#6b2020', e.warmR * 0.85) : ''); }
    }
    if (r.kind === 'grow' && e.strip) { if (r.cap.title !== e.sub) r.cap.title = e.sub; if (r.td[1].title !== e.txt + ' ' + e.utxt) r.td[1].title = (e.txt + ' ' + e.utxt).trim(); }
    else if (r.kind === 'grow') {
      const f = x => x == null ? '' : fmtV(x, dec, rd);
      if (!r.xb && isPM(rd)) {   // a game's own readings: HWiNFO's since it started mean nothing (0 and 3,258 fps), so this game session's
        const gs = feed.gs && Array.isArray(feed.gs[c.key]) ? feed.gs[c.key] : null;
        setText(r.td[2], gs ? f(gs[0]) : ''); setText(r.td[3], gs ? f(gs[2]) : ''); setText(r.td[4], gs ? f(gs[1]) : '');
        const tt = gs ? 'This game session, while the game was in front' : 'Shown for a game session, while the game is in front';
        for (const i of [2, 3, 4]) if (r.td[i].title !== tt) r.td[i].title = tt;
      }
      if (!r.xb && !isPM(rd)) {   // (a build's own body sits where min, max and average go)
        setText(r.td[2], c.pred ? '' : f(rd && rd.mn)); setText(r.td[3], c.pred ? '' : f(rd && rd.mx));
        setText(r.td[4], c.pred || !rd || rd.av == null ? '' : isYN(rd) ? Math.round(rd.av * 100) + '% yes' : f(rd.av));
        for (const i of [2, 3, 4]) if (r.td[i].title !== r.td[i]._t) r.td[i].title = r.td[i]._t || '';
      }
      const cur = fmtV(e.v, dec, rd) + (unitOf(rd) && e.v != null ? ' ' + unitOf(rd) : c.pred && e.v != null ? ' RPM' : '');
      if (r.td[1].title !== cur) r.td[1].title = cur;
      if (r.cap && r.cap.title !== (e.sub || '')) r.cap.title = e.sub || '';
      const g = c.gates, gl = gateLines(g), two = gl.y2 !== undefined || gl.r2 !== undefined, gk = gbK(rd), ln = (y, r, bl) => (y !== undefined ? '<span class="y">' + lnTxt(y * gk, dec, rd, bl) + '</span>' : '') + (r !== undefined ? (y !== undefined ? '&nbsp; ' : '') + '<span class="r">' + lnTxt(r * gk, dec, rd, bl) + '</span>' : '');
      const lh = gatesOn(g) ? (two ? (g.dir === 'below' ? 'under ' : 'over ') : '') + ln(gl.y, gl.r, g.dir === 'below') + (two ? ', ' + (g.dir === 'below' ? 'over ' : 'under ') + ln(gl.y2, gl.r2, g.dir !== 'below') : '') : '';
      if (r.lines._h !== lh) { r.lines.innerHTML = lh; r.lines._h = lh; }
    }
    if (r.fan) spinIcon(r.fan, e.v);
    const xk = xkOf(rd); if (xk && xk.update) xk.update(r.root, rd, e, cid);
    if (r._lvl !== undefined && e.lvl > r._lvl && !catchUp) { glow(r, e.lvl); wPeekRise(); live.textContent = nameIn(cid) + (e.sub ? ', ' + e.sub : ''); }   // (said too)
    r._lvl = e.lvl;
    if (r.canvas && sight.get(cid)) graphFeed(r.canvas, c, graphCol(e, r.kind === 'hero', cat && S.look.tint === 'spectrum' ? catTint(cat) : ''), e.past);
  }
  if (fresh) { for (const b of fresh) getComputedStyle(b).color; for (const b of fresh) b.style.transition = ''; }   // (their colour set with no transition, then the transition back)
  let cf = null;   // (cards drawn for the first time: their warning colour at once)
  for (const k of CARDS) {
    const cat = S.L.cats.find(c => c.id === k.cat); if (!cat) continue;
    const ids = cellsOf(cat), lv = cardLvl[cat.id] || 0;
    const miss = feed.got && !READ.length ? ids.length : ids.filter(id => isMissing(S.L.cells[id])).length;   // (every reading missing: no "all normal")
    let n = 0; for (const id of ids) { const r = E.get(id); if (r && r._lvl && !isMissing(S.L.cells[id])) n++; }
    const fans = ids.length && ids.every(id => isFanCell(S.L.cells[id]));
    const own = !n && EXT.tag ? EXT.tag(cat, ids, n) : null;
    const txt = own != null ? own : n ? plural(n, 'warning') : ids.length && miss === ids.length ? '' : fans ? ids.filter(id => (cellValue(S.L.cells[id]) || 0) > 100).length + ' spinning' : 'all normal';
    if (k._lv === undefined && lv) for (const el of [k.el, k.tag]) if (el) { el.style.transition = 'none'; (cf || (cf = [])).push(el); }
    k._lv = lv;
    if (k.tag) { setText(k.tag, txt); k.tag.className = 'tag' + (lv === 2 ? ' r' : lv === 1 ? ' y' : ''); }
    k.el.classList.toggle('warn-y', lv === 1); k.el.classList.toggle('warn-r', lv === 2);
  }
  if (cf) { for (const b of cf) getComputedStyle(b).color; for (const b of cf) b.style.transition = ''; }
  capMeasure();   // (captions whose text or size changed: cut ones take their shorter words, after every write above)
}

