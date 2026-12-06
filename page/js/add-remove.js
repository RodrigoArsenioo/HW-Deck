// ---------- adding and removing cells ----------
function newCell(key) {
  const r = BYKEY.get(key), c = { key, match: r ? matchOf(r) : undefined, u: r ? r.unit : undefined, graph: true };
  if (key === CONN) c.gates = Object.assign({}, CONN_LINES);   // a connector is only worth a cell with its lines
  if (key === NETD) c.name = 'Internet';
  if (XP.names[key]) c.name = XP.names[key];
  return c;
}
function addKeys(keys, catId, index, newCatName, nlFrom) {   // (nlFrom: the New row tile it goes in front of, which hands it its New row)
  mutate(() => {
    let cat = catId && S.L.cats.find(c => c.id === catId);
    if (!cat) { cat = { id: nid('c'), name: newCatName || catNameNew(), collapsed: false, cells: [] }; S.L.cats.push(cat); }
    const ids = keys.map(k => { const id = nid('a'); S.L.cells[id] = newCell(k); return id; });
    cat.cells.splice(index == null ? cat.cells.length : index, 0, ...ids);
    if (nlFrom && ids.length && cat.cells.includes(nlFrom)) { setLook('cell', nlFrom, 'nl', '', 'tiles'); setLook('cell', ids[0], 'nl', true, 'tiles'); }
    if (ids.length === 1) { sel = ids[0]; selCat = null; }
  }, keys.length > 1 ? 'Added ' + keys.length + ' cells' : null);
}
function targetForAdd() {
  if (sel) { const c = catOf(sel); if (c) { const d = idsIn(c); if (catLook(c.id).lead === sel && d.length > 1) return { cat: c.id, index: c.cells.indexOf(d[1]) }; return { cat: c.id, index: c.cells.indexOf(sel) + 1 }; } }   // (the lead, drawn first: right after it, as drawn)
  if (selCat && catById(selCat)) return { cat: selCat, index: null };
  const last = S.L.cats[S.L.cats.length - 1];
  return last ? { cat: last.id, index: null } : { cat: null, index: null };
}
function removeCell(cid) { mutate(() => { const c = catOf(cid); if (c) c.cells.splice(c.cells.indexOf(cid), 1); delete S.L.cells[cid]; if (sel === cid) sel = null; }, 'Cell removed'); }
// the temperature a fan most likely follows: one whose label shares a word with the fan's (CPU fan, CPU), the GPU's
// for a GPU fan, the CPU's (pumps and case fans usually follow it), the same sensor's, else any
function guessTemp(fanKey) {
  const f = BYKEY.get(fanKey), temps = READ.filter(x => x.t === 'temp');
  if (!temps.length) return null;
  const fl = f ? (SENS[f.s].name + ' ' + f.label).toLowerCase() : '', gpuFan = /gpu/.test(fl);
  const words = f ? f.label.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1 && !/^(fan|fans|rpm|speed|opt|header|\d+)$/.test(w)) : [];
  if (/pump|aio|water|liquid/.test(fl)) words.push('cpu');
  const cpuMain = x => /^(CPU \(Tctl\/Tdie\)|CPU Package|CPU \(Tctl\)|Core Max|CPU Die \(average\))$/.test(x.label);
  let best = null, bs = -1;
  for (const x of temps) {
    const lw = x.label.toLowerCase().split(/[^a-z0-9]+/);
    let sc = 0;
    for (const w of words) if (lw.includes(w)) sc += 4;
    if (gpuFan && /^GPU Temperature$/i.test(x.label) && !/igpu/i.test(SENS[x.s].name)) sc += 6;
    if (!gpuFan && cpuMain(x)) sc += 2;
    if (f && x.s === f.s) sc += 1;
    if (sc > bs) { bs = sc; best = x; }
  }
  return best;
}
// a starting curve with the fan on it right now (its rpm at the temperature it sees now), so turning it on warns nothing
function startCurve(fanR, src) {
  const v = src && src.v != null ? src.v : cToU(50, src), t = Math.round(v), rpm = fanR && fanR.v > 0 ? fanR.v : 0;
  if (rpm > 0) return [[t - 15, Math.round(rpm * 0.7)], [t, Math.round(rpm)], [t + 20, Math.round(rpm * 1.6)]];
  const t0 = Math.ceil(v) + 10;   // a stopped fan (zero rpm mode): its curve starts 10 degrees above what it sees now
  return [[t0, 0], [t0 + 10, 900], [t0 + 25, 1500]];
}

