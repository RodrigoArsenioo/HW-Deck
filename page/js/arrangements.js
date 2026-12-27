// ---------- arrangements: per view, rows of columns, each column a stack of categories; plus looks ----------
//   views    { tiles?, overview?, grid? }: a view that isn't there is Automatic (placed as HW Deck always did)
//   view     { rows?: [{ h?, cols: [{ w?, stack: [catId | { id, h }] }] }], gap?: tight|roomy, cat?: { catId: look },
//              cell?: { cellId: look } }   (no rows: Automatic placement, the looks still apply)
//   h        a row's share of the window height, 0.5 to 6 (none: the row fits its content); in a stack, the
//            category's share of its column
//   w        a column's share of its row, 1 to 12 (none on every column: equal widths)
//   looks    category: tiles { size: short, title: hide, lead }, overview { style: small|list|band, title: hide, lead },
//            grid { lead } (lead: the cell shown first); cell: tiles { size: wide|tall|big, name }, overview and grid
//            { name } (name: its name in that view only). Old files may hold a category's per in tiles (tiles per
//            row), read as shares of the row (cleanViews, see TILE_MIN)
//   Grid has exactly one row: its columns are the tables
const VIEWS = ['tiles', 'overview', 'grid'], VNAME = { tiles: 'Tiles', overview: 'Overview', grid: 'Grid' };
const MAXC = { tiles: 6, overview: 6, grid: 3 }, MAXS = { tiles: 6, overview: 6, grid: 99 };
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const share = x => typeof x === 'number' && isFinite(x) && x > 0 ? Math.min(6, Math.max(0.5, Math.round(x * 2) / 2)) : undefined;
const sid = s => typeof s === 'string' ? s : s.id;
// a column's categories can sit side by side in a line: an entry { id, b: 1 } sits beside the one before it, and a
// column's first entry never does (MAXB: at most 4 in a line). Older versions read b as stacked
const isBeside = s => !!s && typeof s === 'object' && s.b === 1, MAXB = 4;
const lineShare = cat => cat && !cat.collapsed ? cellsOf(cat).length || 2 : 1;   // (a member's share of its line: its cells; collapsed, a title only; empty (edit mode), two tiles' room to drop into)
function stackLines(stack) { const out = []; for (const s of stack) { if (isBeside(s) && out.length) out[out.length - 1].push(s); else out.push([s]); } return out; }
const lineAt = (st, k) => { let a = k, b = k; while (a > 0 && isBeside(st[a])) a--; while (b + 1 < st.length && isBeside(st[b + 1])) b++; return [a, b]; };
// where an entry is: its line in the column (li of n) and its place in the line (j of m)
function linePos(st, k) { const L = stackLines(st); let i = 0; for (let li = 0; li < L.length; li++) { if (k < i + L[li].length) return { li, n: L.length, j: k - i, m: L[li].length }; i += L[li].length; } return { li: 0, n: 1, j: 0, m: 1 }; }
const stackTxt = (st, k) => { const q = linePos(st, k); return (q.n > 1 ? ', stacked ' + (q.li + 1) + ' of ' + q.n : '') + (q.m > 1 ? ', beside ' + (q.j + 1) + ' of ' + q.m : ''); };
// a tile's size in Tiles: w and h in tiles (a normal tile is 1 x 1), w 0.25 to 2, h 0.25 to H_MAX (quarter steps and thirds). The sizes that have a name keep it
// (wide 2 x 1, tall 1 x 2, big 2 x 2), so an older HW Deck still draws those; it draws any other size as a normal tile
const SZ = { wide: [2, 1], tall: [1, 2], big: [2, 2] };
// a tile you size in Tiles is a share of its row (f, 0.05 to 1, shown as a %) and h rows tall
// (1 = a normal tile), the same at any window size and text size; one you haven't sized is a normal tile its category
// places (Auto). No tile is drawn narrower than TILE_MIN (rem): where a row is too narrow for that, its tiles take fewer
// a line, in even lines (200 px at the default text size). An old file's tiles per row become shares of its row, as it
// drew them (cleanViews). PCTS: the widths a drag snaps to, RQ: the heights to pick from (H_MAX: a tile is up to 3
// rows tall; an older HW Deck draws a taller one 2 rows tall)
const TILE_MIN = PHONE ? 10.3 : 11.6, PCTS = [25, 100 / 3, 50, 200 / 3, 75, 100], H_MAX = 3, RQ = [0.5, 0.75, 1, 1.5, 2, 3];
const SPIN_UD = '<span class="ud" aria-hidden="true"><b data-step="1"><svg viewBox="0 0 10 6"><path d="M1.5 5L5 1.5 8.5 5"/></svg></b><b data-step="-1"><svg viewBox="0 0 10 6"><path d="M1.5 1L5 4.5 8.5 1"/></svg></b></span>';   // (Settings' up and down arrows, its number boxes' and the edit panel's: built early, the panel can draw before Settings' code runs)
const fNum = x => { if (typeof x !== 'number' || !isFinite(x) || x <= 0) return null; const f = Math.min(1, Math.max(0.05, x)), q = PCTS.find(p => Math.abs(p / 100 - f) < 0.0015); return Math.round((q ? q / 100 : f) * 1e4) / 1e4; };
const pctTxt = f => Math.round(f * 100) + '%';
// (a size a hair off a quarter step or a third, a third of a pixel or less, from a snap or a px step, is that step: 0.9999
// is 1, so four tiles of 0.75 and one of 1 still fill a row of 4; 1.3333 is 4/3, so three of them fill it too)
const SNAPQ = 0.002;
// (where a tile's pitch is known, a third of a pixel at that pitch: a 1 px step on a big tile is kept; a size read from a
// file only loses float noise, it was snapped when it was made)
const szNum = (x, tol = SNAPQ, max = 2) => { if (typeof x !== 'number' || !isFinite(x)) return 1; const v = Math.round(x * 1e4) / 1e4, q = Math.round(v * 4) / 4, t = Math.round(v * 3) / 3; return Math.min(max, Math.max(0.25, Math.abs(v - q) < tol ? q : Math.abs(v - t) < tol ? t : v)); };
const snapAt = G => G && G.p > 0 ? Math.min(SNAPQ, 0.33 / G.p) : SNAPQ;
const isSz = k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(SZ, k);
function sizeLook(w, h, tol, tolH) {
  w = szNum(w, tol); h = szNum(h, tolH === undefined ? tol : tolH, H_MAX);
  for (const k of Object.keys(SZ)) if (SZ[k][0] === w && SZ[k][1] === h) return { size: k };
  return w === 1 && h === 1 ? {} : { w, h };
}
const cleanSize = x => {
  const f = fNum(x.f);
  if (f) { const e = { f }, h = typeof x.h === 'number' ? szNum(x.h, 1.5e-4, H_MAX) : 1; if (h !== 1) e.h = h; if (x.fx === true) e.fx = true; return e; }   // (a share of its row; fx: set by hand)
  return typeof x.w === 'number' || typeof x.h === 'number' ? sizeLook(x.w, x.h, 1.5e-4) : isSz(x.size) ? { size: x.size } : {};
};
// ids and catIds map what the file calls a cell or a category to what it is called here; anything that points at
// nothing, or is out of range, goes; a category no row places gets a row of its own at the bottom (Grid: the last table)
function cleanViews(V, L, ids, catIds) {
  if (!isObj(V)) return null;
  const inCat = new Map();
  for (const c of L.cats) for (const x of c.cells) inCat.set(x, c.id);
  const out = {};
  for (const vn of VIEWS) {
    const v = V[vn]; if (!isObj(v)) continue;
    const o = {};
    if (Array.isArray(v.rows)) {
      const placed = new Set(), rows = [];
      for (const r of v.rows.slice(0, 500)) {
        if (!isObj(r) || !Array.isArray(r.cols)) continue;
        const cols = [];
        for (const c of r.cols) {
          if (cols.length >= MAXC[vn]) break;
          if (!isObj(c) || !Array.isArray(c.stack)) continue;
          const stack = [];
          let lost = false, inLine = 0;   // (lost: the line's first was dropped, so the next one leads it)
          for (const it of c.stack) {
            if (stack.length >= MAXS[vn]) break;
            const raw = typeof it === 'string' ? it : isObj(it) && typeof it.id === 'string' ? it.id : null, id = raw === null ? undefined : catIds.get(raw), bb = isObj(it) && it.b === 1;
            if (!id || placed.has(id)) { if (!bb) lost = true; continue; }
            placed.add(id);
            const side = bb && stack.length && !lost && inLine < MAXB; lost = false; inLine = side ? inLine + 1 : 1;
            stack.push(side ? { id, b: 1 } : id);   // (b: beside the one before it; every category keeps its own height)
          }
          if (!stack.length) continue;
          const col = { stack };
          if (Number.isInteger(c.w) && c.w >= 1 && c.w <= 12) col.w = c.w;
          cols.push(col);
        }
        if (!cols.length) continue;
        if (cols.length < 2 || cols.some(c => c.w === undefined)) for (const c of cols) delete c.w;
        const row = {};
        if (vn === 'tiles' && share(r.h) !== undefined) row.h = 1;   // Fill: its tiles may grow into spare room
        row.cols = cols;
        rows.push(row);
        if (vn === 'grid') break;
      }
      if (rows.length) {
        for (const c of L.cats) if (!placed.has(c.id)) {
          if (vn === 'grid') { const cs = rows[0].cols; cs[cs.length - 1].stack.push(c.id); }
          else rows.push({ cols: [{ stack: [c.id] }] });
        }
        o.rows = rows;
      }
    }
    if (vn !== 'grid' && (v.gap === 'tight' || v.gap === 'roomy')) o.gap = v.gap;
    // (Fill the window: the view's, so Automatic keeps it, set only by the view's Height. A row of yours fills on its own
    // and keeps its Fill, even when every row left fills: rows added later fit; a move made the view fill)
    if (vn === 'tiles' && v.fill === true) { o.fill = true; if (o.rows) for (const r of o.rows) delete r.h; }
    if (isObj(v.cat)) {
      const cat = {};
      for (const k of Object.keys(v.cat)) {
        const id = catIds.get(k), x = v.cat[k];
        if (!id || !isObj(x)) continue;
        const e = {};
        if (vn === 'tiles' && Number.isInteger(x.per) && x.per >= 1 && x.per <= 8) e.per = x.per;
        if (vn === 'tiles' && x.size === 'short') e.size = 'short';
        if (vn === 'overview' && ['small', 'list', 'band'].includes(x.style)) e.style = x.style;
        if (vn !== 'grid' && x.title === 'hide') e.title = 'hide';
        if (typeof x.lead === 'string') { const m = ids.get(x.lead); if (m && inCat.get(m) === id) e.lead = m; }
        if (Object.keys(e).length) cat[id] = e;
      }
      if (Object.keys(cat).length) o.cat = cat;
    }
    if (isObj(v.cell)) {
      const cell = {};
      for (const k of Object.keys(v.cell)) {
        const id = ids.get(k), x = v.cell[k];
        if (!id || !inCat.has(id) || !isObj(x)) continue;
        const e = vn === 'tiles' ? cleanSize(x) : {};
        if (vn === 'tiles' && x.nl === true) e.nl = true;   // it starts a new row of tiles
        if (typeof x.name === 'string' && x.name.trim()) e.name = x.name.slice(0, 200);
        if (Object.keys(e).length) cell[id] = e;
      }
      if (Object.keys(cell).length) o.cell = cell;
    }
    if (vn === 'tiles' && o.cat) {   // (an old file's tiles per row: its tiles keep the widths they had, as shares of the row)
      for (const cid of Object.keys(o.cat)) {
        const per = o.cat[cid].per; if (!per) continue;
        const cat = L.cats.find(c => c.id === cid);
        for (const x of cat ? cat.cells : []) {
          const e = (o.cell || (o.cell = {}))[x] || {}, z = isSz(e.size) ? { w: SZ[e.size][0], h: SZ[e.size][1] } : { w: e.f ? null : e.w || 1, h: e.h || 1 };
          if (z.w === null) continue;
          delete e.size; delete e.w; delete e.h; e.f = fNum(Math.min(z.w, per) / per); if (z.h !== 1) e.h = z.h;
          o.cell[x] = e;
        }
        delete o.cat[cid].per; if (!Object.keys(o.cat[cid]).length) delete o.cat[cid];
      }
      if (!Object.keys(o.cat).length) delete o.cat;
    }
    if (Object.keys(o).length) out[vn] = o;
  }
  return Object.keys(out).length ? out : null;
}
// after every change: what points at a removed category or cell goes, a new category gets its own row
function tidyViews(L) {
  if (!L.views) return;
  const ids = new Map(Object.keys(L.cells).map(k => [k, k])), catIds = new Map(L.cats.map(c => [c.id, c.id]));
  const v = cleanViews(L.views, L, ids, catIds);
  if (v) L.views = v; else delete L.views;
}
const cleanSlot = s => s && typeof s === 'object' && s.layout && Array.isArray(s.layout.cats)
  ? { v: 1, name: typeof s.name === 'string' ? s.name.trim().slice(0, 80) : '', layout: cleanLayout(s.layout) } : null;
const S = { L: emptyLayout(), slots: [null, null, null, null, null], active: null, edit: true, screen: 'tiles', motion: undefined, title: undefined, clock: true, look: { theme: 'classic', changed: false, base: '#0d0d0d', fades: [], cell: '#151515', op: 100, line: true, corners: 'normal', tint: 'none', acc: '#ffffff', pal: 'muted', pops: 'cells' }, listFilt: { g: false, w: false }, lookSaved: [], recent: [], savedCols: [], setFold: { look: false } };   // (setFold: Settings' Look section folded away; listFilt: the period chart's window filters the list under it, Sessions g, Warning history w; off by default)
// the title bar: your title (this PC's name when there is none), the feed's dot and the time of the last reading
function renderTitle() {
  setText($('title'), (S.title && S.title.trim()) || feed.pc || feed.brand || 'HW Deck');
  const ck = $('clock'), off = !S.clock;
  // (switched in Settings: the view's pill and the restart button glide to their places, the clock fades in)
  if (ck.hidden !== off && motionMode() !== 'off' && setmodal.classList.contains('open')) {
    if (off && !ck._out && !ck._gone) { ck._out = true; ck.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-in', fill: 'forwards' }).onfinish = () => { ck._out = false; ck._gone = true; renderTitle(); for (const x of ck.getAnimations()) x.cancel(); }; return; }   // (off: it fades out first, then the others glide in)
    if (ck._out) return;
    ck._gone = false;
    const els = [$('screens'), $('rstBtn')].filter(Boolean), x0 = els.map(e => e.getBoundingClientRect().left);
    ck.hidden = off; titleFit();
    els.forEach((e, i) => { const dx = x0[i] - e.getBoundingClientRect().left; if (Math.abs(dx) > 0.5) e.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: 280, easing: SUM_E }); });
    if (!off) ck.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    return;
  }
  ck.hidden = off;
  titleFit();
}
// animations, in Settings: Full (all of it), Minimal (nothing keeps moving: numbers just change, fans stand still,
// graphs step; popups and views still slide), Off (nothing moves). Not chosen yet: Full, or Off when Windows asks apps
// for less motion. (A view saved with the old Reduced opens in Full)
const reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const MOTIONS = ['full', 'minimal', 'off'];
try { if (matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.dataset.motion) document.documentElement.dataset.motion = 'off'; } catch (e) { }   // (until the saved choice comes)
const motionPicked = () => MOTIONS.includes(S.motion) ? S.motion : reducedMotion.matches ? 'off' : 'full';
// Full calms down to Minimal while a game is in front, or a session you started records (Settings, on
// unless turned off), and comes back after
const recNow = () => Array.isArray(feed.rec) && feed.rec.length > 0;
const gameCalmNow = () => S.gameCalm !== false && ((!!feed.game && (!!feed.front || !!S.calmBg)) || recNow());   // (calmBg: also with the game in the background; off by default)
const motionMode = () => { const m = motionPicked(); return m === 'full' && gameCalmNow() ? 'minimal' : m; };
const motionOn = () => motionMode() === 'full';   // the moving parts: spins, rolls, glides, draw-ins
function applyMotion() { document.documentElement.dataset.motion = motionMode(); spdVar(); }   // (--spd: the animation speed, for CSS)
