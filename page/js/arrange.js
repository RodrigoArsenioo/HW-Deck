// ---------- arranging (edit mode): dropping a category on another, the handles, the arrangement as data ----------
function vset(vn) { if (!S.L.views) S.L.views = {}; return S.L.views[vn] || (S.L.views[vn] = {}); }
// a look in the view on screen (kind cat or cell); an empty value takes it away
function setLook(kind, id, key, val, vn) {
  const [v, m, e] = lookAt(vn || S.screen, kind, id);
  if (val === undefined || val === '' || val === null) delete e[key]; else e[key] = val;
  lookTidy(v, m, kind, id);
}
// a cell's or category's own entry in a view's looks, made when missing; lookTidy drops it (and its kind) once empty
function lookAt(vn, kind, id) { const v = vset(vn), m = v[kind] || (v[kind] = {}); return [v, m, m[id] || (m[id] = {})]; }
function lookTidy(v, m, kind, id) { if (!Object.keys(m[id]).length) delete m[id]; if (!Object.keys(m).length) delete v[kind]; }
// a tile's size: a share of its row and its rows (see TILE_MIN)
function setShare(id, f, h, tol, fx) {   // (fx: false for a height alone on a width not set by hand)
  const e = lookAt('tiles', 'cell', id)[2];
  delete e.size; delete e.w; delete e.h;
  e.f = fNum(f); if (fx === false) delete e.fx; else e.fx = true; const hh = szNum(h, tol === undefined ? SNAPQ : tol, H_MAX); if (hh !== 1) e.h = hh;   // (fx: set by hand, drawn as set: a 25% tile shows at 25%)
}
// k given: w in places of k (a drag, Ctrl+arrows), kept as its share of the row; else in tiles (1 x 1: a normal tile
// again, its category places it)
function setSize(id, w, h, tol, k) {
  if (k) { setShare(id, w / k, h, tol); return; }
  const z = cellSize(id), keep = x => Math.abs(x) < 1e-9 ? 1.5e-4 : tol;   // (a side not changed keeps its size as stored)
  const [v, m, e] = lookAt('tiles', 'cell', id);
  delete e.size; delete e.w; delete e.h; delete e.f; delete e.fx; Object.assign(e, sizeLook(w, h, keep(w - z.w), keep(h - z.h)));
  lookTidy(v, m, 'cell', id);
}
// an Automatic view as rows, read off the screen, so making it your own moves nothing: the categories that share a top
// are one row, left to right; Grid: each table a column
function screenRows() {
  if (S.screen === 'grid') {
    const tabs = [...document.querySelectorAll('#view .gtable')];
    let cols = tabs.map(t => ({ stack: [...t.querySelectorAll('tbody.dcat:not(.cont)')].map(b => b.dataset.cat) }));
    if (tabs.length === 2 && document.querySelector('#view .gtable tbody.dcat.cont')) {   // (a category continued in the second table)
      const order = cols[0].stack.concat(cols[1].stack), len = id => { const c = catById(id); return c ? (c.collapsed ? 0 : cellsOf(c).length) + 1 : 1; }, tot = order.reduce((a, id) => a + len(id), 0);
      let best = 1, bestM = Infinity, acc = 0;
      for (let i = 1; i < order.length; i++) { acc += len(order[i - 1]); const m = Math.max(acc, tot - acc); if (m < bestM - 1e-9) { bestM = m; best = i; } }
      cols = [{ stack: order.slice(0, best) }, { stack: order.slice(best) }];
    }
    return cols.some(c => c.stack.length) ? [{ cols }] : [];   // (an empty table goes when the view is tidied)
  }
  if (lastAuto[S.screen] && !isCustom(S.screen)) return clone(lastAuto[S.screen]);
  const rows = [];
  for (const el of document.querySelectorAll('#view > .dcat')) {
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    let row = rows.find(q => Math.abs(q.top - r.top) < 4);
    if (!row) rows.push(row = { top: r.top, items: [] });
    row.items.push({ id: el.dataset.cat, left: r.left });
  }
  rows.sort((a, b) => a.top - b.top);
  const out = rows.map(q => ({ cols: q.items.sort((a, b) => a.left - b.left).map(it => ({ stack: [it.id] })) }));
  const seen = new Set(out.flatMap(r => r.cols.map(c => c.stack[0])));
  for (const c of S.L.cats) if (!seen.has(c.id)) out.push({ cols: [{ stack: [c.id] }] });
  return out;
}
const rowsNow = vn => { const v = stored(vn || S.screen); return v && v.rows ? clone(v.rows) : screenRows(); };
let froze = false;   // set when a change made a view your own: the toast says so (with Undo)
// makes the view on screen your own if it isn't yet (inside a mutate, before anything else changes the screen)
function ownRows(vn) { vn = vn || S.screen; const v = vset(vn); if (!v.rows) { v.rows = screenRows(); froze = true; } return v.rows; }
function layoutChange(fn) {
  if (nudge) flushNudge();   // (a Ctrl+arrow just before is its own, earlier step)
  froze = false; flipNext = true;
  const before = snapOf(); fn(); tidyViews(S.L);
  if (snapOf() === before) { flipNext = false; syncUndo(); renderInsp(); return false; }
  pushUndo(before); afterChange(); flipNext = false;
  if (froze) toast(VNAME[S.screen] + ' now uses your own arrangement', true);
  return true;
}
function posIn(rows, id) {
  for (let ri = 0; ri < rows.length; ri++) for (let ci = 0; ci < rows[ri].cols.length; ci++) {
    const k = rows[ri].cols[ci].stack.findIndex(s => sid(s) === id);
    if (k >= 0) return { ri, ci, k, row: rows[ri], col: rows[ri].cols[ci] };
  }
  return null;
}
// a column added to a row of hand-set widths (twelfths): it takes an even share, the others keep their proportions in
// what is left; none past 12 columns
function widthsWith(ws, at) {
  const n = ws.length + 1; if (n > 12) return null;
  const mine = Math.max(1, Math.round(12 / n)), rest = 12 - mine, T = ws.reduce((a, b) => a + b, 0) || 1, w = ws.map(b => Math.max(1, Math.round(b / T * rest)));
  for (let diff = rest - w.reduce((a, b) => a + b, 0), g = 0, j = w.length - 1; diff && g < 200; g++, j = (j + w.length - 1) % w.length) { if (diff > 0) { w[j]++; diff--; } else if (w[j] > 1) { w[j]--; diff++; } }
  w.splice(at, 0, mine); return w;
}
const noBeside = e => e.h ? { id: e.id, h: e.h } : e.id;   // (an entry without its beside flag, its height kept)
// moves a category: t.zone left / right (a column of its own beside t.cat; Grid: a table beside table t.table), above /
// below (stacked over or under t.cat), swap (the two trade places, each keeps the slot's height), row (a row of its own
// at index t.at), into (Grid: the end of table t.table), beside (at the end of t.cat's line, side by side with it),
// unbeside (out of its own line, under it)
function placeCat(rows, src, t) {
  const PH = '\u0000', s0 = posIn(rows, src);
  if (t.zone === 'swap') {
    const p = posIn(rows, t.cat); if (!s0 || !p) return rows;
    const e0 = s0.col.stack[s0.k], e1 = p.col.stack[p.k], ent = (id, h, b) => h || b ? Object.assign({ id }, h ? { h } : {}, b ? { b: 1 } : {}) : id;
    s0.col.stack[s0.k] = ent(t.cat, e1.h, isBeside(e0)); p.col.stack[p.k] = ent(src, e0.h, isBeside(e1));   // (side by side stays with the place)
    return rows;
  }
  const ph = { id: PH }, wasB = !!s0 && isBeside(s0.col.stack[s0.k]); if (wasB) ph.b = 1;
  if (s0) s0.col.stack[s0.k] = ph;   // marked first and removed last, so every index below stays right (as beside as it was: lines stay whole)
  if (t.zone === 'row') rows.splice(Math.max(0, Math.min(rows.length, t.at)), 0, { cols: [{ stack: [src] }] });
  else if (t.table != null) {
    const cols = rows[0].cols;
    if (t.zone === 'into') cols[t.table].stack.push(src);
    else cols.splice(t.table + (t.zone === 'right' ? 1 : 0), 0, { stack: [src] });
  } else {
    const p = posIn(rows, t.cat);
    if (!p && t.zone !== 'unbeside') { if (s0) s0.col.stack[s0.k] = wasB ? { id: src, b: 1 } : src; return rows; }
    if (t.zone === 'unbeside') { const st = s0.col.stack, i = st.indexOf(ph), e = lineAt(st, i)[1]; st.splice(e + 1, 0, src); }   // (out of its line: under it)
    else if (t.zone === 'beside') { const e = lineAt(p.col.stack, p.k)[1]; p.col.stack.splice(e + 1, 0, { id: src, b: 1 }); }   // (the end of that one's line)
    else if (t.zone === 'above' || t.zone === 'below') { const [a, e] = lineAt(p.col.stack, p.k); p.col.stack.splice(t.zone === 'below' ? e + 1 : a, 0, src); }   // (over or under its whole line)
    else {
      const at = p.ci + (t.zone === 'right' ? 1 : 0), cs = p.row.cols, own = cs.length > 1 && cs.every(c => c.w), solo = own && !!s0 && s0.row === p.row && s0.col.stack.length === 1;
      const nw = own && !solo ? widthsWith(cs.map(c => c.w), at) : null;
      cs.splice(at, 0, solo ? { stack: [src], w: s0.col.w } : { stack: [src] });
      if (nw) cs.forEach((c, i) => { c.w = nw[i]; }); else if (!solo) for (const c of cs) delete c.w;   // (hand-set widths stay: a new column takes an even share of them, one moved within its row keeps its own)
    }
  }
  // (the first of a line it left leads the rest of it)
  if (s0 && !wasB) { const st = s0.col.stack, i = st.indexOf(ph); if (i >= 0 && isBeside(st[i + 1])) st[i + 1] = noBeside(st[i + 1]); }
  for (const r of rows) for (const c of r.cols) { c.stack = c.stack.filter(s => s !== ph); if (isBeside(c.stack[0])) c.stack[0] = noBeside(c.stack[0]); }
  for (const r of rows) r.cols = r.cols.filter(c => c.stack.length);
  const out = rows.filter(r => r.cols.length);
  for (const r of out) if (r.cols.length < 2) for (const c of r.cols) delete c.w;
  return out;
}
// the rows of the arrangement being dragged over, as boxes on screen (from the categories they hold)
function rowBoxes(rows) {
  return rows.map(r => {
    let b = null;
    for (const c of r.cols) for (const s of c.stack) {
      const el = document.querySelector('#view .dcat[data-cat="' + sid(s) + '"]'); if (!el) continue;
      const q = el.getBoundingClientRect(); if (!q.width) continue;
      b = b ? { left: Math.min(b.left, q.left), top: Math.min(b.top, q.top), right: Math.max(b.right, q.right), bottom: Math.max(b.bottom, q.bottom) } : { left: q.left, top: q.top, right: q.right, bottom: q.bottom };
    }
    return b;
  });
}
// where a dragged category would land, with the mark and the sentence that say it
function catTarget(x, y, prev) {
  const src = drag.data, vn = S.screen, rows = drag.rows, nm = id => (catById(id) || {}).name || '';
  const fs = rootFs(), sv = sectionsEl.getBoundingClientRect();
  const mk = (cls, l, t, w, h) => { dropmark.className = 'dropmark' + (cls ? ' ' + cls : ''); Object.assign(dropmark.style, { display: 'block', left: (l - sv.left + sectionsEl.scrollLeft) + 'px', top: (t - sv.top + sectionsEl.scrollTop) + 'px', width: w + 'px', height: h + 'px' }); };
  const others = c => !(c.stack.length === 1 && sid(c.stack[0]) === src);
  let t = null;
  const edgeZone = (r, id, side) => {
    const keep = prev && prev.cat === id ? prev.zone : null;
    const ew = Math.min(120, Math.max(24, r.width * 0.25)) + (keep === 'left' || keep === 'right' ? 6 : keep === 'swap' ? -6 : 0);
    const eh = Math.max(20, r.height * 0.3) + (keep === 'above' || keep === 'below' ? 6 : keep === 'swap' ? -6 : 0);
    return side || (x < r.left + ew ? 'left' : x > r.right - ew ? 'right' : y < r.top + eh ? 'above' : y > r.bottom - eh ? 'below' : 'swap');
  };
  if (vn === 'grid') {
    const tables = [...document.querySelectorAll('#view .gtable')];
    if (!tables.length) return null;
    let ti = -1, bd = Infinity;
    tables.forEach((tb, i) => { const r = tb.getBoundingClientRect(), dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0, dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0, d = dx * dx + dy * dy; if (d < bd) { bd = d; ti = i; } });
    const r = tables[ti].getBoundingClientRect(), keepSide = prev && prev.table === ti && (prev.zone === 'left' || prev.zone === 'right');
    const ew = Math.min(70, Math.max(24, r.width * 0.08)) + (keepSide ? 6 : 0);
    if (x < r.left + ew || x > r.right - ew) {
      const side = x < r.left + ew ? 'left' : 'right';
      if (rows[0].cols.filter(others).length >= MAXC.grid) { t = { zone: 'full', txt: 'Three tables at most' }; mk('full', side === 'left' ? r.left - 6 : r.right + 3, r.top, 3, r.height); }
      else { t = { zone: side, table: ti, txt: 'A new table on the ' + side }; mk('', side === 'left' ? r.left - 6 : r.right + 3, r.top, 3, r.height); }
      return t;
    }
    const groups = [...tables[ti].querySelectorAll('tbody.dcat:not(.cont)')].filter(b => b.dataset.cat !== src);   // (not a category's continued part: its head is in the other table)
    if (!groups.length) { mk('box', r.left, r.top, r.width, r.height); return { zone: 'into', table: ti, txt: 'Into this table' }; }
    let g = groups.find(b => { const q = b.getBoundingClientRect(); return y >= q.top && y <= q.bottom; });
    if (!g) g = y < groups[0].getBoundingClientRect().top ? groups[0] : groups[groups.length - 1];
    const q = g.getBoundingClientRect(), id = g.dataset.cat, keep = prev && prev.cat === id ? prev.zone : null;
    const eh = Math.max(12, q.height * 0.3) + (keep === 'above' || keep === 'below' ? 6 : keep === 'swap' ? -6 : 0);
    const z = y < q.top + eh ? 'above' : y > q.bottom - eh ? 'below' : 'swap';
    if (z === 'swap') mk('box', q.left, q.top, q.width, q.height); else mk('', r.left + 8, z === 'above' ? q.top - 2 : q.bottom - 1, r.width - 16, 3);
    return { zone: z, cat: id, txt: z === 'swap' ? 'Swap with ' + nm(id) : (z === 'above' ? 'Over ' : 'Under ') + nm(id) };
  }
  const els = [...document.querySelectorAll('#view .dcat')].filter(el => el.dataset.cat !== src && el.getClientRects().length);
  const boxes = rowBoxes(rows), rg = 0.92 * fs, cg = (vn === 'tiles' ? 1.7 : 0.92) * fs;
  let el = els.find(e => { const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }), side = null;
  if (!el) {
    // not on a category: beside the nearest one in this row, else between two rows (a row of its own)
    const ri = boxes.findIndex(b => b && y >= b.top && y <= b.bottom);
    const inRow = ri < 0 ? [] : els.filter(e => { const p = posIn(rows, e.dataset.cat); return p && p.ri === ri; });
    if (inRow.length) {
      let bd = Infinity;
      for (const e of inRow) { const r = e.getBoundingClientRect(), d = x < r.left ? r.left - x : x > r.right ? x - r.right : Math.abs(y - (r.top + r.bottom) / 2) / 4; if (d < bd) { bd = d; el = e; } }
      const r = el.getBoundingClientRect();
      side = x < r.left ? 'left' : x > r.right ? 'right' : y > r.bottom ? 'below' : 'above';
    } else {
      const at = ri >= 0 ? ri : boxes.filter(b => b && b.bottom < y).length;
      const above = boxes[at - 1], below = boxes[at], my = above && below ? (above.bottom + below.top) / 2 : below ? below.top - rg / 2 : above ? above.bottom + rg / 2 : y;
      const vr = $('view').getBoundingClientRect();
      mk('', vr.left, my - 1.5, vr.width, 3);
      return { zone: 'row', at, txt: 'A row of its own, full width' };
    }
  }
  const r = el.getBoundingClientRect(), id = el.dataset.cat, p = posIn(rows, id), zone = edgeZone(r, id, side);
  if (zone === 'left' || zone === 'right') {
    const box = boxes[p.ri] || r, col = (el.closest('.lcol') || el).getBoundingClientRect();
    const bx = zone === 'left' ? col.left - cg / 2 - 1.5 : col.right + cg / 2 - 1.5;
    if (p.row.cols.filter(others).length >= MAXC[vn]) { mk('full', bx, box.top, 3, box.bottom - box.top); return { zone: 'full', txt: 'This row is full: ' + MAXC[vn] + ' side by side' }; }
    mk('', bx, box.top, 3, box.bottom - box.top);
    const lnL = el.closest('.lsub'), mates = lnL ? [...lnL.children].filter(e => e.dataset.cat && e.dataset.cat !== src).map(e => nm(e.dataset.cat)) : [];   // (a line: the new column goes beside all of it)
    return { zone, cat: id, txt: mates.length > 1 ? 'A column of its own, ' + zone + ' of ' + mates.join(' and ') : 'Beside ' + nm(id) + ', on the ' + zone };
  }
  if (zone === 'above' || zone === 'below') {
    const ln = el.closest('.lsub'), lr = ln ? ln.getBoundingClientRect() : r, who = ln ? [...ln.children].filter(e => e.dataset.cat && e.dataset.cat !== src).map(e => nm(e.dataset.cat)).join(' and ') : nm(id);   // (a line: over or under all of it, as the drop goes)
    const by = zone === 'above' ? lr.top - rg / 2 - 1.5 : lr.bottom + rg / 2 - 1.5;
    if (p.col.stack.filter(s => sid(s) !== src).length >= MAXS[vn]) { mk('full', lr.left, by, lr.width, 3); return { zone: 'full', txt: 'This column is full: ' + MAXS[vn] + ' stacked' }; }
    mk('', lr.left, by, lr.width, 3);
    return { zone, cat: id, txt: 'Stacked ' + (zone === 'above' ? 'over ' : 'under ') + who };
  }
  mk('box', r.left, r.top, r.width, r.height);
  return { zone: 'swap', cat: id, txt: 'Swap with ' + nm(id) };
}
function dropCat(d) {
  const t = d.target, vn = S.screen, src = d.data;
  if (!t || t.zone === 'full') return;
  // an Automatic view stays automatic when only the order changes (a swap, Grid up and down) and Automatic then draws
  // what the mark said; when it would not (it puts the biggest first in the shortest column, Grid cuts at the middle
  // line), the drop makes the view your own, as a drop on one of yours
  if (d.auto && (t.zone === 'swap' || (vn === 'grid' && (t.zone === 'above' || t.zone === 'below')))) {
    const order = S.L.cats.map(c => c.id);   // (your order: Automatic columns read top to bottom, not in it)
    if (t.zone === 'swap') { const i = order.indexOf(src), j = order.indexOf(t.cat); order[i] = t.cat; order[j] = src; }
    else {
      const ref = t.zone === 'row' ? (t.at < d.rows.length ? sid(d.rows[t.at].cols[0].stack[0]) : null) : t.cat;
      if (ref === src) return;
      order.splice(order.indexOf(src), 1);
      const j = ref ? order.indexOf(ref) + (t.zone === 'below' ? 1 : 0) : order.length;
      order.splice(j, 0, src);
    }
    const cats = order.map(catById).filter(Boolean).concat(S.L.cats.filter(c => !order.includes(c.id)));
    if (sameStacks(autoFor(vn, cats), placeCat(clone(d.rows), src, t))) { layoutChange(() => { S.L.cats = cats; }); return; }
  }
  layoutChange(() => { const v = vset(vn); if (!v.rows) froze = true; v.rows = placeCat(clone(d.rows), src, t); });
}
// what Automatic draws for this order of the categories (Grid: its two tables, the categories that start in each)
function autoFor(vn, cats) {
  const was = S.L.cats; S.L.cats = cats;
  try { return vn === 'grid' ? gridAutoRows() : autoRows(vn); } finally { S.L.cats = was; }
}
function sameStacks(a, b) { const f = x => JSON.stringify(x.map(r => r.cols.map(c => c.stack.map(sid)).filter(c => c.length)).filter(r => r.length)); return f(a) === f(b); }
// Grid on Automatic: two tables side by side when there is room, cut at the middle line: a long category there goes on
// in the second table ("continued"), so the two come out about as long; only what is drawn (an empty one is hidden
// outside edit mode)
function gridItems() { return S.L.cats.filter(cat => S.edit || cellsOf(cat).length).map(cat => ({ cat, ids: cat.collapsed ? null : idsIn(cat) })); }
function gridTwo() { return gridForce ? gridForce === 2 : gridN[fitKey(cssScale())] === 2; }   // else one under the other: one table
function gridCut(items, two) {
  const len = it => (it.ids ? it.ids.length : 0) + 1, half = Math.ceil(items.reduce((a, it) => a + len(it), 0) / 2), t1 = [], t2 = [];
  let acc = two ? 0 : Infinity;
  if (!two) t1.push(...items);
  else for (const it of items) {
    if (t2.length || acc >= half) { t2.push(it); continue; }
    if (acc + len(it) <= half) { t1.push(it); acc += len(it); continue; }
    const k = half - acc - 1;   // its cells that still fit in the first table
    if (it.ids && k >= 3 && it.ids.length - k >= 3) { t1.push({ cat: it.cat, ids: it.ids.slice(0, k) }); t2.push({ cat: it.cat, ids: it.ids.slice(k), cont: true }); acc = half; }
    else if (!t1.length || acc + len(it) / 2 <= half) { t1.push(it); acc += len(it); }
    else t2.push(it);
  }
  return [t1, t2];
}
function gridAutoRows() { const [t1, t2] = gridCut(gridItems(), gridTwo()), st = t => t.filter(it => !it.cont).map(it => it.cat.id); return [{ cols: [{ stack: st(t1) }, { stack: st(t2) }] }]; }

// ---------- the handles: the line between two columns (widths), the strip under a row (height), a tile's corner ----------
let rs = null;
const lpill = document.createElement('div'); lpill.className = 'lpill'; document.body.appendChild(lpill);
function pill(txt, x, y) { lpill.textContent = txt; lpill.style.left = x + 'px'; lpill.style.top = y + 'px'; lpill.classList.add('on'); }
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const frac = (a, t) => { const g = gcd(a, t) || 1; return a / g + '/' + t / g; };
const baseWidths = cols => { const n = cols.length; return cols.every(c => c.w) ? cols.map(c => c.w) : Array(n).fill(12 % n ? 2 : 12 / n); };
// a row's widths in twelfths: yours, or (following content) what the screen shows now
function widthsNow(ri, cols) {
  if (cols.every(c => c.w)) return cols.map(c => c.w);
  const el = document.querySelector('#view .lrow[data-r="' + ri + '"]'), cs = el ? [...el.children].filter(e => e.classList.contains('lcol')) : [];
  if (cs.length !== cols.length || el.classList.contains('fold')) return baseWidths(cols);
  const px = cs.map(c => c.getBoundingClientRect().width), tot = px.reduce((a, b) => a + b, 0) || 1, w = px.map(x => Math.max(1, Math.round(x / tot * 12)));
  for (let diff = 12 - w.reduce((a, b) => a + b, 0), i = 0; diff && i < 50; i++) { const j = w.indexOf(diff > 0 ? Math.min(...w) : Math.max(...w)); if (diff < 0 && w[j] <= 1) break; w[j] += Math.sign(diff); diff -= Math.sign(diff); }
  return w;
}
// a row's columns at their narrowest (data-min: a tile, a card, a line) in twelfths of the row as drawn, so a width set by
// hand never leaves one under it; null when it isn't drawn
function minTwelfths(ri) {
  const el = document.querySelector('#view .lrow[data-r="' + ri + '"]'); if (!el) return null;
  const cs = [...el.children].filter(e => e.classList.contains('lcol')), fs = rootFs();
  const W = el.classList.contains('fold') ? el.clientWidth - (cs.length - 1) * (parseFloat(getComputedStyle(el).columnGap) || 0) : cs.reduce((a, c) => a + c.getBoundingClientRect().width, 0);   // (folded: the room its columns would share side by side)
  return W > 0 ? cs.map(c => Math.max(1, Math.ceil(((+c.dataset.min || 0) * fs - 1) / (W / 12) - 1e-6))) : null;   // (as layoutPass folds: a pixel's grace)
}
const sumOf = a => a.reduce((x, y) => x + y, 0);
const foldStuck = ri => { const el = document.querySelector('#view .lrow[data-r="' + ri + '"]'); if (!el || !el.classList.contains('fold')) return false; const mt = minTwelfths(ri); return !mt || sumOf(mt) > 12; };   // (folded and no widths could put it side by side again: the window is too narrow for its columns)
const heightTxt = h => h ? 'Fill' : 'Fit';
