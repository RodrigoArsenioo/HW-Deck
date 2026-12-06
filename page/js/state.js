// ---------- state: the working layout, 5 slots, saved through the host ----------
let uid = 1;
const nid = p => p + Date.now().toString(36) + (uid++).toString(36);
const emptyLayout = () => ({ v: 1, cats: [], cells: {} });
// a layout from a file (state, a slot, an import from another PC) as the page expects it: ids that are safe in
// markup and selectors, every field of the right type, every listed cell present and listed once
const ID_OK = /^[A-Za-z0-9_-]{1,64}$/, idOk = id => typeof id === 'string' && ID_OK.test(id) && !(id in Object.prototype);
function cleanLayout(L) {
  const out = emptyLayout(), cells = L && typeof L.cells === 'object' && L.cells ? L.cells : {}, ids = new Map(), used = new Set(), listed = new Set();
  const str = (x, n) => typeof x === 'string' ? x.slice(0, n || 300) : undefined;
  const fin = x => typeof x === 'number' && isFinite(x) ? x : NaN;
  for (const id of Object.keys(cells)) {
    const c = cells[id];
    if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
    const cell = { graph: c.graph !== false };
    if (c.pred === true) cell.pred = true; else { cell.key = str(c.key, 200) || ''; if (str(c.match)) cell.match = str(c.match); if (str(c.u, 20) !== undefined) cell.u = str(c.u, 20); }
    if (str(c.name) && c.name.trim()) cell.name = str(c.name, 200);
    if (Number.isInteger(c.dec) && c.dec >= 0 && c.dec <= 3) cell.dec = c.dec;
    const g = c.gates;
    if (g && typeof g === 'object') {
      cell.gates = { mode: ['y', 'yr'].includes(g.mode) ? g.mode : 'none', dir: g.dir === 'below' ? 'below' : 'above', y: fin(g.y), r: fin(g.r), hold: Math.min(1e9, Math.max(0, fin(g.hold) || 0)) };
      if (g.other && typeof g.other === 'object') { const o = {}; if (isFinite(fin(g.other.y))) o.y = fin(g.other.y); if (isFinite(fin(g.other.r))) o.r = fin(g.other.r); cell.gates.other = o; }
      if (isFinite(fin(g.fade)) && g.fade >= 0) cell.gates.fade = Math.min(1e9, g.fade);   // (none: the automatic fade)
    }
    const curveOf = cv => {
      const pts = cv && typeof cv === 'object' && Array.isArray(cv.pts) ? cv.pts.filter(p => Array.isArray(p) && p.length >= 2 && isFinite(fin(p[0])) && isFinite(fin(p[1]))).map(p => [p[0], p[1]]).sort(ptOrd) : [];
      return pts.length >= 2 ? Object.assign({ src: str(cv.src, 200) || '', pts, tol: Math.max(1, isFinite(fin(cv.tol)) ? cv.tol : 15), hold: Math.min(1e9, Math.max(0, isFinite(fin(cv.hold)) ? cv.hold : 10)) }, cv.warn === false ? { warn: false } : {}) : null;
    };
    const cv = curveOf(c.curve), off = curveOf(c.curveOff);
    if (cv) cell.curve = cv; else if (cell.pred) continue;   // a predicted fan is nothing without its curve
    if (off && !cv) cell.curveOff = off;
    const nid2 = idOk(id) && !used.has(id) ? id : nid('a');
    used.add(nid2); ids.set(id, nid2); out.cells[nid2] = cell;
  }
  const catIds = new Map();   // a category's id in the file -> its id here (views refer to categories by id)
  for (const cat of L && Array.isArray(L.cats) ? L.cats : []) {
    if (!cat || typeof cat !== 'object') continue;
    const id = idOk(cat.id) && !used.has(cat.id) ? cat.id : nid('c');
    if (typeof cat.id === 'string' && !catIds.has(cat.id)) catIds.set(cat.id, id);
    used.add(id);
    const list = [];
    for (const x of Array.isArray(cat.cells) ? cat.cells : []) { const m = typeof x === 'string' ? ids.get(x) : null; if (m && !listed.has(m)) { listed.add(m); list.push(m); } }
    out.cats.push(Object.assign({ id, name: str(cat.name, 200) && cat.name.trim() ? str(cat.name, 200) : 'Category', collapsed: false, cells: list }, isHex(cat.col) ? { col: cat.col.toLowerCase() } : {}));   // (col: its colour under Spectrum, when you picked one)
  }
  for (const id of Object.keys(out.cells)) if (!listed.has(id)) delete out.cells[id];
  const views = cleanViews(L && L.views, out, ids, catIds);
  if (views) out.views = views;
  const gm = cleanGames(L && L.games);
  if (gm) out.games = gm;
  return out;
}
// a game report's setup (see gxLayout): its categories in order, the built-in ones (summary, time, lines) at most once,
// up to 16, each list with up to GX_MAX readings: a main one by its name (head) or any by its key
const GX_HEADS = ['GPU temp', 'GPU hotspot', 'GPU memory', 'GPU power', 'GPU usage', 'CPU temp', 'CPU power', 'CPU usage', 'VRAM', 'RAM'], GX_MAX = 8;
function cleanGames(g) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.secs)) return undefined;
  const secs = [], seen = new Set();
  for (const s of g.secs.slice(0, 16)) {
    if (!s || typeof s !== 'object' || !['summary', 'time', 'list'].includes(s.kind)) continue;   // (the old 'lines' kind is gone)
    const id = s.kind !== 'list' ? s.kind : idOk(s.id) && !['summary', 'time', 'lines'].includes(s.id) ? s.id : nid('g');
    if (seen.has(id)) continue; seen.add(id);
    const o = { id, kind: s.kind }, name = typeof s.name === 'string' ? s.name.trim().slice(0, 40) : '';
    if (name && s.kind === 'list') o.name = name;
    if (s.kind === 'list') {
      if (!o.name) o.name = 'Category';
      o.cells = (Array.isArray(s.cells) ? s.cells : []).filter(c => c && typeof c === 'object' && (GX_HEADS.includes(c.head) || (typeof c.key === 'string' && c.key && c.key.length <= 200))).slice(0, GX_MAX)
        .map(c => { const x = GX_HEADS.includes(c.head) ? { head: c.head } : { key: c.key }; if (typeof c.name === 'string' && c.name.trim()) x.name = c.name.trim().slice(0, 40); return x; });
    }
    if (s.hide === true) o.hide = true;
    secs.push(o);
  }
  return secs.length ? { secs } : undefined;
}
