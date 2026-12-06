// ---------- moving and sizing a selected category (the buttons in its settings and the keys do the same) ----------
// Move: row = a row of its own under its row now, beside = the last column of the row above, stack = under the
// category on its left, unstack = a column of its own right of its stack
function moveOptions(id) {
  const rows = rowsNow(), p = posIn(rows, id), o = {};
  if (!p || S.screen === 'grid') return o;
  o.row = p.row.cols.length > 1 || p.col.stack.length > 1;
  const me = p.col.stack[p.k];
  if (isBeside(me)) o.beside = o.besideOn = true;
  else if (p.k > 0) { const [a, e] = lineAt(p.col.stack, p.k - 1); o.beside = e - a + 1 < MAXB; }
  else o.beside = p.ri > 0 && rows[p.ri - 1].cols.length < MAXC[S.screen];
  o.stack = p.ci > 0 && p.row.cols[p.ci - 1].stack.length < MAXS[S.screen];
  o.unstack = p.col.stack.length > 1 && p.row.cols.length < MAXC[S.screen];
  return o;
}
function moveCat(id, how) {
  if (!moveOptions(id)[how]) return false;
  layoutChange(() => {
    const rows = ownRows(), p = posIn(rows, id);
    let t;
    if (how === 'row') t = { zone: 'row', at: p.ri + 1 };
    else if (how === 'beside' && isBeside(p.col.stack[p.k])) t = { zone: 'unbeside' };
    else if (how === 'beside' && p.k > 0) t = { zone: 'beside', cat: sid(p.col.stack[p.k - 1]) };
    else if (how === 'beside') { const up = rows[p.ri - 1], last = up.cols[up.cols.length - 1]; t = { zone: 'right', cat: sid(last.stack[0]) }; }
    else if (how === 'stack') { const left = p.row.cols[p.ci - 1]; t = { zone: 'below', cat: sid(left.stack[left.stack.length - 1]) }; }
    else t = { zone: 'right', cat: sid(p.col.stack.find(s => sid(s) !== id)) };
    vset(S.screen).rows = placeCat(rows, id, t);
  });
  announce(id);
  return true;
}
const colPos = id => { const p = posIn(rowsNow(), id); return p && p.row.cols.length > 1 ? p : null; };   // (where it is, when its row has columns to share)
// its column's width as twelfths of the row (the others keep their shares of what is left); 0 = Auto: the widths
// follow what each column holds
function setWidth(id, twelfths) {
  const p = colPos(id); if (!p) return;
  if (!twelfths) { if (p.row.cols.every(c => c.w)) layoutChange(() => { const q = posIn(ownRows(), id); for (const c of q.row.cols) delete c.w; }); announce(id); return; }
  const now = widthsNow(p.ri, p.row.cols), el = document.querySelector('#view .lrow[data-r="' + p.ri + '"]');
  if (el && foldStuck(p.ri)) return;   // (drawn one under the other and no width could change that; one only too narrow can be widened)
  const m0 = minTwelfths(p.ri), mt = m0 && m0.length === now.length ? m0 : now.map(() => 1), lo = mt[p.ci], hi = 12 - mt.reduce((a, x, i) => i === p.ci ? a : a + x, 0);
  if (hi < lo) return;
  layoutChange(() => {
    const rows = ownRows(), q = posIn(rows, id), cols = q.row.cols, base = now, T = base.reduce((a, b) => a + b, 0);
    const mine = Math.max(lo, Math.min(hi, twelfths)), rest = 12 - mine, others = T - base[q.ci];   // (the others kept at their narrowest at least)
    const w = base.map((b, i) => i === q.ci ? mine : Math.max(mt[i], Math.round(b / others * rest)));
    let diff = 12 - w.reduce((a, b) => a + b, 0);
    for (let i = cols.length - 1, g = 0; diff !== 0 && g < 100; g++, i = (i + cols.length - 1) % cols.length) {
      if (i === q.ci) continue;
      if (diff > 0) { w[i]++; diff--; } else if (w[i] > mt[i]) { w[i]--; diff++; }
    }
    cols.forEach((c, i) => { c.w = w[i]; });
  });
  announce(id);
}
function nudgeWidth(id, d) {
  const p = colPos(id); if (!p) return;
  const now = widthsNow(p.ri, p.row.cols), el = document.querySelector('#view .lrow[data-r="' + p.ri + '"]'), m0 = minTwelfths(p.ri), tn = sumOf(now), mt = m0 && m0.length === now.length ? m0.map(x => Math.ceil(x * tn / 12 - 1e-6)) : now.map(() => 1);
  if (el && foldStuck(p.ri)) return;   // (one under the other with nothing to undo it)
  { const w = now, j = p.ci < p.row.cols.length - 1 ? p.ci + 1 : p.ci - 1; if (w[p.ci] + d < mt[p.ci] || w[j] - d < mt[j]) return; }   // at the limit, a column at its narrowest: nothing to do
  layoutChange(() => {
    const rows = ownRows(), q = posIn(rows, id), cols = q.row.cols, w = now.slice(), j = q.ci < cols.length - 1 ? q.ci + 1 : q.ci - 1;
    if (w[q.ci] + d < mt[q.ci] || w[j] - d < mt[j]) return;
    w[q.ci] += d; w[j] -= d;
    cols.forEach((c, i) => { c.w = w[i]; });
  });
  announce(id);
}
// a Tiles row's Fill: the view's Fill the window fills every row (Automatic too); a row of yours can fill on its own while
// the view fits. A row set to fit while the whole view fills: every other row keeps filling, on its own
const fillAll = vn => vn === 'tiles' && !!(viewOf('tiles') && viewOf('tiles').fill);
function rowFill(vn, row, on) {   // (inside a change, on the stored rows)
  const t = vset(vn);
  if (t.fill) { if (on) return; delete t.fill; for (const r of t.rows || []) r.h = 1; }
  if (on) row.h = 1; else delete row.h;
}
function setRowHeight(id, h) {
  if (h ? fillAll(S.screen) : !isCustom(S.screen) && !fillAll(S.screen)) return;   // (filling already; Automatic rows already fit)
  layoutChange(() => { const rows = ownRows(), q = posIn(rows, id); if (!q) return; rowFill(S.screen, q.row, !!h); });
  announce(id);
}
// the category nearest to it on screen in a direction (for Alt+arrow)
function nearestCat(id, dx, dy) {
  for (const el of document.querySelectorAll('#view .dcat')) for (const an of el.getAnimations()) an.finish();   // (mid-glide they measure where they were: a quick second press would swap back)
  const a = document.querySelector('#view .dcat[data-cat="' + id + '"]'); if (!a) return null;
  const ra = a.getBoundingClientRect(), ax = (ra.left + ra.right) / 2, ay = (ra.top + ra.bottom) / 2;
  let best = null, bd = Infinity;
  for (const el of document.querySelectorAll('#view .dcat')) {
    if (el === a || el.dataset.cat === id) continue;
    const r = el.getBoundingClientRect(), x = (r.left + r.right) / 2 - ax, y = (r.top + r.bottom) / 2 - ay, along = x * dx + y * dy;
    if (along <= 4) continue;
    const beside = dx ? r.top < ra.bottom - 1 && r.bottom > ra.top + 1 : r.left < ra.right - 1 && r.right > ra.left + 1;   // in its row (or column)
    const d = along + Math.abs(dx ? y : x) * 2 + (beside ? 0 : 1e5);
    if (d < bd) { bd = d; best = el.dataset.cat; }
  }
  return best;
}
// "Height: Fill the window" (Tiles): every row's tiles may grow into the room left under the view
function autoHeights(vn, rows) { for (const r of rows) { if (vn === 'tiles') r.h = 1; else delete r.h; } }
// "Start from": 2 or 3 categories a row (big ones get a row of their own), one a row, or a copy of the other view's rows
function templateRows(kind) {
  const vn = S.screen;
  if (kind === 'copy') { const o = stored(vn === 'tiles' ? 'overview' : 'tiles'); return o && o.rows ? clone(o.rows) : null; }
  const n = kind === 'two' ? 2 : kind === 'three' ? 3 : 1, rows = [];
  const big = c => vn === 'tiles' ? cellsOf(c).length > (n === 2 ? 6 : 9) || (catLook(c.id, vn).per || 0) >= 5 || cellsOf(c).some(x => { const f = cellSize(x).f; return !!f && f <= 0.2; }) : catLook(c.id, vn).style === 'band';
  let cur = null;
  for (const c of S.L.cats) {
    if (n === 1 || big(c)) { rows.push({ cols: [{ stack: [c.id] }] }); cur = null; continue; }
    if (!cur || cur.cols.length >= n) rows.push(cur = { cols: [] });
    cur.cols.push({ stack: [c.id] });
  }
  return rows;
}
function templateView(kind) {
  const rows = templateRows(kind); if (!rows) return null;
  const v = clone(stored(S.screen) || {});
  if (v.rows && v.rows.length && v.rows.every(r => r.h)) autoHeights(S.screen, rows);   // (Fill the window: every row filled, not a mix)
  v.rows = rows;
  return v;
}
// Grid: the categories in reading order cut into n tables of about the same length
// your Grid's tables to n, each category kept in its table:
// more, the longest table splits at its middle category; fewer, the last table joins the one before it
let tablesWere = null;   // (the tables before the last count change: straight back to that count gives them as they were)
function retable(cols, n) {
  const was = JSON.stringify(cols);
  if (tablesWere && tablesWere.after === was && tablesWere.n === n) return JSON.parse(tablesWere.before);
  const sz = x => { const c = catById(sid(x)); return (c ? cellsOf(c).length : 0) + 1; }, len = c => c.stack.reduce((a, x) => a + sz(x), 0);
  cols = cols.map(c => ({ stack: c.stack.slice() }));
  while (cols.length > Math.max(1, n)) {   // (the smallest table joins its smaller neighbour)
    let i = 0; cols.forEach((c, j) => { if (len(c) < len(cols[i])) i = j; });
    const j = i === 0 ? 1 : i === cols.length - 1 ? i - 1 : len(cols[i - 1]) <= len(cols[i + 1]) ? i - 1 : i + 1;
    if (j < i) cols[j].stack.push(...cols[i].stack); else cols[j].stack.unshift(...cols[i].stack);
    cols.splice(i, 1);
  }
  while (cols.length < n) {
    let i = -1; cols.forEach((c, j) => { if (c.stack.length > 1 && (i < 0 || len(c) > len(cols[i]))) i = j; }); if (i < 0) break;
    const c = cols[i], half = len(c) / 2; let acc = 0, k = 1;
    for (let j = 0; j < c.stack.length - 1; j++) { acc += sz(c.stack[j]); k = j + 1; if (acc >= half) break; }
    cols.splice(i + 1, 0, { stack: c.stack.splice(k) });
  }
  tablesWere = { before: was, after: JSON.stringify(cols), n: JSON.parse(was).length };
  return cols;
}
function gridTables(n) {
  const order = rowsNow('grid').flatMap(r => r.cols.flatMap(c => c.stack.map(sid))), len = id => cellsOf(catById(id)).length + 1;
  const total = order.reduce((a, id) => a + len(id), 0), cols = [];
  // each category by its middle; no table left empty, and a category kept for each table still to come
  let acc = 0;
  order.forEach((id, i) => {
    let k = Math.min(n - 1, Math.floor((acc + len(id) / 2) / total * n + 1e-9));
    k = Math.min(Math.max(k, n - (order.length - i), cols.length ? cols.length - 1 : 0), cols.length);
    while (cols.length <= k) cols.push({ stack: [] });
    cols[k].stack.push(id); acc += len(id);
  });
  return [{ cols: cols.filter(c => c.stack.length) }];
}
const live = $('live');
function announce(id) {
  const rows = rowsNow(), p = posIn(rows, id), cat = catById(id); if (!p || !cat) return;
  live.textContent = cat.name + ': row ' + (p.ri + 1) + ' of ' + rows.length + ', column ' + (p.ci + 1) + ' of ' + p.row.cols.length + stackTxt(p.col.stack, p.k);
}

