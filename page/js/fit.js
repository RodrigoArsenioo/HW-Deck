// ---------- fit: in the clean view, the largest scale at which nothing scrolls (it scrolls past 60%) ----------
let fitRatio = 1, fitTimer = 0;
let viewScale = 1;   // (a window drag draws the view scaled, the text at the size the drag began with: see winFit. The size on screen is the layout's x this)
const cssScale = () => Math.min(22, Math.max(12, 0.0048 * Math.min(innerWidth, innerHeight * 1.9) + 7));
// the view has the same room in edit mode (Storage and the settings are drawers over it), so it fits the same way
const fits = () => { layoutPass(); return sectionsEl.scrollHeight <= sectionsEl.clientHeight; };
// what depends on the room at this size (worked out on every fit try): widths that follow content, tiles per row,
// rows too narrow for their columns fold (one under the other, never saved), long Overview cards flow into
// sub-columns, a band too narrow for its cells wraps them, a wide tile in a single column stays one wide
const spOf = v => v.classList.contains('gap-tight') ? 0.6 : v.classList.contains('gap-roomy') ? 1.5 : 1;
// a tile's size as drawn (see SZ), and how many tile places some tiles take at k per row
// (a share of its row, f, is f x k places; auto: a normal tile you haven't sized, which the category places)
const szOf = (t, k) => { const f = +t.dataset.f || 0; k = k || 1; return { w: f ? Math.min(k, f * k) : +t.dataset.w || 1, h: +t.dataset.h || 1, nl: t.dataset.nl === '1', f, fx: !!f && t.dataset.fx === '1', auto: !f && !t.dataset.w }; };
const tileKids = tg => [...tg.children].filter(x => x.classList.contains('tile'));
// the minimum (TILE_MIN): a tile that would be drawn narrower, and the tiles sharing its rows with it (beside it, or
// beside a taller one there), split those rows evenly over fewer a line: four of 25% where three fit go two and two,
// 58% two rows high beside two of 42% go half and half where only two fit, so no hole is left. W, g in px
function floorSz(sz, k, W, g, fs, short) {
  if (!(W > 0)) return sz;
  const min = (short ? 15 : TILE_MIN) * fs, p = (W + g) / k, kmax = Math.max(1, Math.floor((W + g) / (min + g) + 1e-6));   // (short tiles: their name and value side by side, 15rem as in Auto)
  const low = sz.map(s => !s.auto && Math.min(s.w, k) * p - g < min - 0.5);
  if (!low.some(Boolean)) return sz;
  const up = PCTS.map(q => q / 100 * k).find(u => u * p - g >= min - 0.5) || k;   // (the smallest share drawn whole)
  const { pos } = packTiles(sz, k), out = sz.map(s => Object.assign({}, s)), done = new Set();
  sz.forEach((s, i) => {
    if (!low[i] || done.has(i)) return;
    const grp = new Set([i]); let y0 = pos[i].y, y1 = pos[i].y + pos[i].h, grew = true;
    while (grew) { grew = false; pos.forEach((q, j) => { if (!grp.has(j) && q.y < y1 - PE && q.y + q.h > y0 + PE) { grp.add(j); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y + q.h); grew = true; } }); }   // (normal tiles there too: the order stays)
    // (sizes that differ: only the ones too narrow go up, to the smallest share drawn whole, and a share beside them is
    // drawn as set, not held at the even split; only while they still fit in the rows they had: past that they would
    // wrap and leave a hole beside a taller share, so the group splits evenly: 58% beside two of 42%)
    if (![...grp].every(j => Math.abs(sz[j].w - s.w) < 1e-6 && Math.abs(sz[j].h - s.h) < 1e-6)) {
      const t = out.map(o => Object.assign({}, o)); for (const j of grp) if (low[j]) t[j].w = Math.max(sz[j].w, up);
      if (packTiles(t, k).H <= packTiles(sz, k).H + PE) { for (const j of grp) { out[j].w = t[j].w; done.add(j); } return; }
    }
    const cols = new Set([...grp].map(j => Math.round(pos[j].x * 1000))).size, per = Math.min(kmax, Math.ceil(cols / Math.ceil(cols / kmax)));
    for (const j of grp) { out[j].w = k / per; done.add(j); }
  });
  return out;
}
// a category's tiles, k places to a row: each goes to the highest, then leftmost, spot where it fits, so a hole left
// (a tile that starts a new row (nl) goes under all the tiles before it, and the ones after it stay there too)
// beside a bigger tile takes a later one that fits it (all normal tiles: a plain grid in reading order). Sizes and
// spots in tiles, a tile's gap included; a tile wider than the row is as wide as the row. Gives the spots and the height
const PE = 1e-6, inRect = (a, b) => a.x >= b.x - PE && a.y >= b.y - PE && a.x + a.w <= b.x + b.w + PE && a.y + a.h <= b.y + b.h + PE;
function packTiles(sz, k) {
  let free = [{ x: 0, y: 0, w: k, h: Infinity }], H = 0;
  const pos = [], mw = Math.min(0.25, ...sz.map(s => Math.min(s.w, k))), tq = SNAPQ * Math.max(1, k / 2);   // (a share can be under a quarter place; shares kept to 4 decimals add up a hair over the row: six of 16.67%, 2.2)
  for (const s of sz) {
    const w = Math.min(s.w, k), h = s.h;
    if (s.nl && H > PE) free = free.map(f => f.y >= H - PE ? f : f.y + f.h > H + PE ? { x: f.x, y: H, w: f.w, h: f.y + f.h - H } : null).filter(Boolean);
    let b = null;
    for (const f of free) if (w <= f.w + tq && h <= f.h + SNAPQ && (!b || f.y < b.y - PE || (f.y <= b.y + PE && f.x < b.x))) b = f;
    const p = { x: b.x, y: b.y, w, h };
    pos.push(p); H = Math.max(H, p.y + h);
    // the free room it takes splits into what is left around it; room inside other room goes
    const nf = [];
    for (const f of free) {
      if (p.x >= f.x + f.w - PE || p.x + w <= f.x + PE || p.y >= f.y + f.h - PE || p.y + h <= f.y + PE) { nf.push(f); continue; }
      if (p.x > f.x + PE) nf.push({ x: f.x, y: f.y, w: p.x - f.x, h: f.h });
      if (p.x + w < f.x + f.w - PE) nf.push({ x: p.x + w, y: f.y, w: f.x + f.w - p.x - w, h: f.h });
      if (p.y > f.y + PE) nf.push({ x: f.x, y: f.y, w: f.w, h: p.y - f.y });
      if (p.y + h < f.y + f.h - PE) nf.push({ x: f.x, y: p.y + h, w: f.w, h: f.y + f.h - p.y - h });
    }
    const big = nf.filter(f => f.w >= mw - PE && f.h >= 0.25 - PE);   // (no tile is narrower than the narrowest here, or under 0.25 high)
    free = big.filter((a, i) => !big.some((c, j) => j !== i && inRect(a, c) && (!inRect(c, a) || j < i)));
  }
  return { pos, H: Math.round(H * 1e6) / 1e6 };
}
// each tile's own height (rem) as it is on its own, at least the 8.6rem of a normal tile; read once per drawn view,
// before the tiles are placed (a short category again when it turns narrow: its tiles stack and get taller). (Text
// heights don't scale quite evenly with the text size: the fit tries sizes with what it read first, and the size it
// keeps is read again, exactUnits)
const unitH = new WeakMap();
let exactUnits = false;
// one tile high is the same everywhere in the view: at least the height most normal tiles have (the median of their
// own heights), so a category whose tiles hold less (no caption, no graph) isn't a little shorter than the rest; a tile
// that holds more still makes its row taller
let tileUnit = 8.6;
const natOf = (x, short) => short ? x._nat || 3.4 : Math.max(x._nat || 8.6, tileUnit);
function setTileUnit(tgs) {
  const n = [];
  for (const t of tgs) if (!t.classList.contains('shorts') && !t.closest('.dcat.collapsed')) for (const x of tileKids(t)) n.push(x._nat || 8.6);
  n.sort((a, b) => a - b);
  tileUnit = n.length ? Math.max(8.6, Math.round(n[(n.length - 1) >> 1] * 1000) / 1000) : 8.6;
}
function measureUnits(tgs, fs) {
  const need = tgs.filter(t => { if (t.closest('.dcat.collapsed')) return false; const u = unitH.get(t); return !u || u.narrow !== t.classList.contains('narrow') || (exactUnits && Math.abs(u.fs - fs) > (S.edit ? 1e-4 : 0.01)); });
  if (!need.length) return;
  for (const t of need) { t.classList.remove('pk'); t.classList.add('meas'); }
  const hs = need.map(t => tileKids(t).map(x => x.offsetHeight));
  if (window.__natDbg) need.forEach(t => tileKids(t).forEach(x => { if (x.dataset.cid) window.__natDbg[x.dataset.cid] = [fs, x.offsetHeight, x.offsetWidth, [...x.children].map(c => (String(c.className).split(' ')[0] || c.tagName) + ':' + c.offsetHeight).join(' '), app.className.split(' ').filter(k => !/^(boot)$/.test(k)).join('.'), t.className]; }));   // (the stress test's debug: what a tile's own height was read from)
  need.forEach((t, i) => {
    if (!hs[i].some(Boolean)) return;
    const short = t.classList.contains('shorts');
    // a tile at the 8.6rem floor (most) is 8.6 whatever the rounding of its px: its placing stays as it was
    tileKids(t).forEach((x, j) => { if (hs[i][j]) x._nat = short ? hs[i][j] / fs : hs[i][j] <= 8.6 * fs + 1 ? 8.6 : hs[i][j] / fs; });
    unitH.set(t, { narrow: t.classList.contains('narrow'), fs });
  });
}
// a row of normal tiles (1 x 1, none sized by you) that leaves room at its end shares it out, once another row of the
// category fills the width. Drawn wider (dx, dw); placed as they are (x, w: what a drag, a size and the heights go by)
function fillRows(sz, pos, k) {
  const tq = SNAPQ * Math.max(1, k / 2), um = Math.min(1, ...sz.map(s => Math.min(s.w, k)));
  if (!pos.some(p => p.x + p.w > k - um + tq)) return;   // (a row with no room left for one more tile counts as full: 33% and two Autos of four, the fourth fills its row)
  const grid = sz.length > 0 && sz.every(s => s.auto === false && Math.abs(s.w - sz[0].w) < 1e-6);   // (every tile one share)
  // (each row by its own tiles: they all start on it and no other tile reaches into it, whatever their heights, so a
  // height alone never changes the widths)
  const ys = [...new Set(pos.map(p => Math.round(p.y * 1e6) / 1e6))];
  for (const y0 of ys) {
    const ids = []; let ok = true;
    pos.forEach((p, i) => { if (Math.abs(p.y - y0) < PE) { if (sz[i].fx || !(grid || (sz[i].auto !== false && sz[i].w === 1))) ok = false; ids.push(i); } });   // (a tile sized by hand: its row as set)
    if (!ok || !ids.length) continue;
    const y1 = Math.max(...ids.map(i => pos[i].y + pos[i].h));
    if (pos.some((p, i) => !ids.includes(i) && p.y < y1 - PE && p.y + p.h > y0 + PE)) continue;   // (a tile of another row reaches into it)
    ids.sort((a, b) => pos[a].x - pos[b].x);
    // (all one width u: normal tiles, or a category whose tiles are all one share, so 4 x 25% over 3 x 25% draws the 3
    // from the left with no hole, room at the end)
    const u = sz[ids[0]].w;
    if (!ids.every((i, j) => Math.abs(sz[i].w - u) < 1e-6 && Math.abs(pos[i].x - j * u) < PE) || ids.length * u >= k - tq) continue;
    const f = k / ids.length;
    ids.forEach((i, j) => { pos[i].dx = j * f; pos[i].dw = f; });
  }
}
// (a phone upright, three across: one tile left over shares the last two rows with the three above it, two and two)
const UPR = () => PHONE && NAR() && innerWidth <= innerHeight;   // (held upright; small phones on their side are narrow too)
function twoTwo(sz, pos, k) {
  if (k !== 3 || pos.length < 4 || sz.some(s => s.nl)) return;
  const y1 = Math.max(...pos.map(p => p.y)), at = y => pos.filter(p => Math.abs(p.y - y) < PE), last = at(y1), up = at(y1 - 1).sort((a, b) => a.x - b.x), all = [...up, ...last];
  if (last.length !== 1 || up.length !== 3 || all.some(p => Math.abs(p.h - 1) > PE || Math.abs(p.w - 1) > 0.02) ||   /* (a width set by hand stays: only four of a third each) */ pos.some(p => !all.includes(p) && p.y + p.h > y1 - 1 + PE)) return;
  up[2].y = y1; all.forEach((p, i) => { p.x = p.dx = i % 2 * 1.5; p.w = p.dw = 1.5; });
}
const drawnX = p => p.dx != null ? p.dx : p.x, drawnW = p => p.dw != null ? p.dw : p.w;
// the packed tiles in rem: one tile high is a row, as tall as the tallest normal-height tile that starts in it (like a
// grid row; at least the shortest tile of the category); any other height takes its share of the rows it spans. G: the
// gap in rem; even (a Fill row): every row as tall as the tallest. Gives each tile's top and height (ty, th) and the
// height of them all (TH)
function placeTiles(sz, nat, k, G, even) {
  const { pos, H } = packTiles(sz, k), nb = Math.max(1, Math.ceil(H - PE)), bh = Array(nb).fill(Math.min(...nat));
  fillRows(sz, pos, k); if (UPR()) twoTwo(sz, pos, k);
  // (a tile 1 high or more starting on a row needs its own height over the rows it covers: smoothly less per row as it
  // gets taller, so 1.001 high is no jump from 1)
  pos.forEach((p, i) => { const r = Math.round(p.y); if (p.h >= 1 - PE && Math.abs(p.y - r) < PE) { const need = (nat[i] + G) / p.h - G; for (let b = r; b < Math.min(nb, r + Math.floor(p.h + PE)); b++) bh[b] = Math.max(bh[b], need); } });
  if (even) bh.fill(Math.max(...bh));
  const acc = [0]; for (let r = 0; r < nb; r++) acc.push(acc[r] + bh[r] + G);
  const Y = u => { const r = Math.max(0, Math.min(nb - 1, Math.floor(u + PE))); return acc[r] + Math.max(0, u - r) * (bh[r] + G); };
  for (const p of pos) { p.ty = Y(p.y); p.th = Y(p.y + p.h) - p.ty - G; }
  return { pos, H, TH: Y(H) - G };
}
// the tiles of a category placed (CSS draws them from these numbers: a spot is (width + gap) / k wide; tops and heights
// in rem, so they follow the text size and the width without being placed again; Fill adds --gr per tile high)
function packTg(t, k) {
  const tiles = tileKids(t);
  if (!tiles.length) { t.classList.remove('pk'); t._H = 0; t._L = null; return 0; }
  const short = t.classList.contains('shorts'), G = 0.62 * spOf($('view')), nat = tiles.map(x => natOf(x, short)), even = !short && fillEven(t);
  const fs = rootFs(), sz = floorSz(tiles.map(x => szOf(x, k)), k, t._tw || t.clientWidth, G * fs, fs, short);
  const key = (UPR() ? 'n' : '') + k + ':' + G + ':' + even + ':' + sz.map((z, j) => Math.round(z.w * 1e4) / 1e4 + 'x' + z.h + (z.nl ? '/' : '') + (z.fx ? '!' : '') + '@' + nat[j].toFixed(3)).join(',');
  if (t._pk !== key) {
    const L = placeTiles(sz, nat, k, G, even);
    tiles.forEach((x, j) => {
      const s = x.style, p = L.pos[j];
      s.setProperty('--x', drawnX(p)); s.setProperty('--w', drawnW(p)); s.setProperty('--y', p.y); s.setProperty('--h', p.h);
      s.setProperty('--ty', p.ty.toFixed(3)); s.setProperty('--th', p.th.toFixed(3));
      x.classList.toggle('hx', p.h > 1 + PE);
    });
    t.style.setProperty('--H', L.H); t.style.setProperty('--TH', L.TH.toFixed(3)); t._pk = key; t._H = L.H; t._L = L;
  }
  if (t.style.getPropertyValue('--k') !== String(k)) t.style.setProperty('--k', k);
  t.classList.add('pk'); t.classList.remove('meas');
  return t._H;
}
// what each tile shows at the size it has now (W wide, the gap g, in px; see .tg.pk in deck.css): everything; no graph;
// no caption; the name beside the value on one line; the value alone. Small tiles get tight padding
const FITS = ['l0', 'l1', 'ns', 'ng', 'nc', 'ph', 'pw', 'nu', 'cq', 'nq'];   // (nq: narrow for the long corner note and caption, see tsubS)
function tileFit(t, W, k, g, fs, gr) {
  if (!t._L) return;
  t._tw = W;
  const short = t.classList.contains('shorts'), pw = (W + g) / k;
  tileKids(t).forEach((x, j) => {
    const p = t._L.pos[j]; if (!p) return;
    const w = (drawnW(p) * pw - g) / fs, h = p.th + (gr ? p.h * gr / fs : 0);   // (a row that fills: as wide as it is drawn)
    const c = (short ? (h < 1.9 || w < 4 ? 'l0 ng nc ph' : h < 2.9 ? 'ng nc ph' : '')
      : w < 4.5 ? (h >= 5.3 ? 'ns ng nc' : 'l0 ng nc ph') : h < 2.6 ? (w >= 9 ? 'l1 ng nc ph' : 'l0 ng nc ph') : h < 5.3 ? (w >= 7 ? 'l1 ng nc ph' : 'l0 ng nc ph') : h < 6.9 ? 'ng nc' : h < 7.9 ? 'ng' : '') + (w < 8 ? ' pw' : '') + (w < 4.5 ? ' nu' : '');
    // (cq: sized by its own box, for a tile that isn't 1 x 1, shows less, or grows in a Fill row; a plain tile needn't)
    const cq = (c || Math.abs(p.w - 1) > PE || Math.abs(p.h - 1) > PE || gr ? c + ' cq' : c) + (w < 18.5 ? ' nq' : '');   // (18.5rem: 'Game time' and '6h 33m in 24 h' are cut at 16)
    if (x._fit === cq) return;
    x._fit = cq; const on = cq.split(' ');
    for (const f of FITS) x.classList.toggle(f, on.includes(f));
  });
}
// Overview: rows flow into this many sub-columns (each about 26rem, and 3 rows or more)
const subCols = (w, rows, fs) => Math.max(1, Math.min(Math.floor((w + 2.2 * fs) / (28.2 * fs)), Math.floor(rows / 3)));
// natural sizes, read off the view (nothing in it stretches)
function naturals(view, fs) {
  const q = s => view.querySelector(s), hgt = e => e ? e.offsetHeight : 0, mb = e => e ? parseFloat(getComputedStyle(e).marginBottom) || 0 : 0;   // layout sizes: an animation's transform doesn't count
  const h2 = q('.blk:not(.notitle) > .dch'), ch = q('.card:not(.band):not(.notitle) > .ch'), card = q('.card:not(.band)');
  let pad = 0; if (card) { const cs = getComputedStyle(card); pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 2; }
  const withMb = e => hgt(e) ? hgt(e) + mb(e) : 0;
  return { H: withMb(h2) || 2.2 * fs,
    rowH: hgt(q('.card .dgrid > .row')) || 2.9 * fs, heroH: hgt(q('.card .hero')) || 7.3 * fs, chH: withMb(ch) || 2.4 * fs, pad: pad || 1.8 * fs, bandH: hgt(q('.card.band:not(.bfold)')) || 5 * fs };
}
// a row of your own whose widths follow content. Tiles: the row is a run of equal tile tracks; each column gets whole
// tracks, one at a time to the tallest column that gets shorter by it (others then spread into what is left), and its
// Auto categories use exactly those tracks, so tiles line up across columns. Overview: the twelfths split with the
// lowest tallest column. Returns false when the row has to fold
// the members of a line side by side, each at least the room for its tiles in as few rows as the line holds (R rows: n
// tiles get ceil(n / R) a row; the shares share out the rest): two equal members always get the same tiles a row and
// a small member never takes a big one's room.
// it: { n tiles, u one tile in px } or { fix px } (collapsed, tiles per row set, a card, an empty one); av: the line less
// its gaps; gives each member's px
function lineMins(it, av, g) {
  const room = (m, k) => m.fix != null ? m.fix : Math.min(k, m.n) * m.u + (Math.min(k, m.n) - 1) * g, N = Math.max(1, ...it.map(m => m.fix != null ? 1 : m.n));
  for (let R = 1; R < N; R++) { const r = it.map(m => room(m, m.fix != null ? 1 : Math.ceil(m.n / R))); if (r.reduce((a, b) => a + b, 0) + 0.2 * it.length <= av) return r; }
  return it.map(m => room(m, 1));
}
function balanceRow(row, cols, W, cg, fs, g, nat) {
  if (rs && rs.kind === 'corner' && rs.tg && row.contains(rs.tg) && row.dataset.ks) return true;   // (a tile's corner held in this row: its split kept until it is let go)
  const C = cols.length, rg = parseFloat(getComputedStyle(cols[0]).rowGap) || 0;
  // (an empty category, shown only in edit mode, takes no part: edit mode shows the view as it is)
  const one = b => {
    const tg = b.querySelector('.tg'), dg = b.querySelector('.dgrid');
    const tiles = tg ? tileKids(tg) : [];
    const short = !!tg && tg.classList.contains('shorts');
    return { tg, tiles, nat: tiles.map(x => natOf(x, short)), packs: new Map(), collapsed: b.classList.contains('collapsed'), short: !!tg && tg.classList.contains('shorts'),
      per: tg && tg.classList.contains('per') ? +tg.style.getPropertyValue('--per') || 0 : 0, band: b.classList.contains('band'), hero: !!b.querySelector('.hero'),
      rows: b.querySelectorAll('.dgrid > .row').length, n: dg ? dg.children.length : 0 };
  };
  // (a line side by side: one entry, its members at their shares of the column)
  const real = e => e.classList.contains('dcat') && !e.classList.contains('isempty');
  const desc = cols.map(c => [...c.children].map(e => {
    if (real(e)) return one(e);
    if (!e.classList.contains('lsub')) return null;
    const ms = [...e.children].filter(real);
    if (!ms.length) return null;
    const line = ms.map(one), tl = S.screen === 'tiles';
    return { line, fr: ms.map(x => lineShare(catById(x.dataset.cat))), it: ms.map((x, j) => !tl || line[j].collapsed || line[j].per || !line[j].tiles.length ? { fix: catMin(catById(x.dataset.cat), true, ms.length > 1, gapSp()) * fs } : { n: line[j].tiles.length, u: (line[j].short ? 15 : TILE_MIN) * fs }) };   // (its members' narrowest as layoutPass draws them: their tiles in as few rows as it holds)
  }).filter(Boolean));
  const lineW = (d, w) => {
    const av = w - (d.line.length - 1) * cg, mn = lineMins(d.it, av, g), out = d.fr.map(() => 0), fix = d.fr.map(() => false);
    for (let it = 0; it < 5; it++) {
      const fr = d.fr.reduce((a, f, j) => fix[j] ? a : a + f, 0), left = av - out.reduce((a, x, j) => fix[j] ? a + x : a, 0);
      d.fr.forEach((f, j) => { if (!fix[j]) out[j] = fr ? left * f / fr : 0; });
      let again = false; d.fr.forEach((f, j) => { if (!fix[j] && out[j] < mn[j]) { out[j] = mn[j]; fix[j] = again = true; } });
      if (!again) break;
    }
    return out;
  };
  const stackH = (i, f) => desc[i].reduce((a, d) => a + f(d), 0) + (desc[i].length - 1) * rg;
  if (S.screen === 'tiles') {
    // (the tracks counted at the full text size, so a fit only scales the split and an edit elsewhere can't move an
    // untouched row's line. Wm: the row at that size, in px of now)
    const m0 = TILE_MIN * fs, q = Math.max(1, cssScale() / (fs * viewScale)), Kq = Math.floor((W / q - (C - 1) * cg + C * g) / (m0 + g) + 1e-6);
    const Wm = Kq >= C ? W / q : W, K0 = Kq >= C ? Kq : Math.floor((W - (C - 1) * cg + C * g) / (m0 + g) + 1e-6);
    if (K0 < C) return false;
    // tracks of at least m wide: each column starts at what its categories need (short tiles want two tracks), then
    // the tallest that gets shorter within the next 3 tracks takes them; gives the tracks and the tallest column
    const lined = desc.some(ds => ds.some(d => d.line));   // (a row with a line side by side: judged at real track widths)
    const alloc = (K, m) => {
      const tU = U => Math.max(m, (Wm - (C - 1) * cg - (U - C) * g) / U);   // (the track width when U tracks are used: a line's members are judged at it)
      const catH = (d, n, w0, U) => {
        if (d.line) return Math.max(...lineW(d, n * tU(U || K) + (n - 1) * g).map((wj, j) => catH(d.line[j], Math.max(1, Math.floor((wj + g) / (m0 + g) + 1e-6)), wj)));
        if (d.collapsed) return nat.H;
        if (!d.tiles.length) return nat.H + 5 * fs;   // an empty category (edit mode)
        const w = w0 != null ? w0 : n * (U && lined ? tU(U) : m) + (n - 1) * g, kk = d.per ? Math.max(1, Math.min(d.per, Math.floor((w + g) / (8.5 * fs + g)))) : d.short ? Math.max(1, Math.floor((w + g) / (15 * fs + g))) : n;
        const pk = kk + '@' + Math.round(w);
        if (!d.packs.has(pk)) d.packs.set(pk, placeTiles(floorSz(d.tiles.map(t => szOf(t, kk)), kk, w, g, fs, d.short), d.nat, kk, g / fs, !d.short && fillEven(row)).TH);
        return nat.H + d.packs.get(pk) * fs;
      };
      const colH = (i, n, U) => stackH(i, d => catH(d, n, undefined, U));   // (U: the tracks used; none, all K: a line judged at its narrowest)
      const k = cols.map(c => Math.max(1, Math.ceil(((+c.dataset.min || 0) * fs + g) / (m + g) - 1e-6)));
      // (a share set on a tile keeps the tracks it needs to be drawn as set, a third three, a quarter four, smallest
      // first while the row has them)
      const sn = desc.map((ds, i) => Math.max(k[i], ...ds.filter(d => !d.line && d.tg && !d.per && !d.short).flatMap(d => d.tiles.map(t => +t.dataset.f > 0 ? Math.ceil(1 / +t.dataset.f - 0.02) : 1))));
      let ks = k.reduce((a, b) => a + b, 0);
      for (const [dn, i] of sn.map((n, i) => [n - k[i], i]).filter(x => x[0] > 0).sort((a, b) => a[0] - b[0])) if (ks + dn <= K) { k[i] += dn; ks += dn; }
      const need = k.slice();
      let rem = K - k.reduce((a, b) => a + b, 0);
      if (rem < 0) return null;
      // (a row with a line side by side, three columns at most: every split of the tracks is tried, its lines judged at
      // the track width that split really ends with; the lowest tallest column wins, then fewer tracks (wider tiles, no
      // empty slots); a greedy split would judge a line at one guessed width and waste tracks or squeeze a column)
      if (C <= 3 && desc.some(ds => ds.some(d => d.line))) {
        const memo = new Map(), H = (i, n, U) => { const key = i + ',' + n + ',' + U; let v = memo.get(key); if (v === undefined) { v = colH(i, n, U); memo.set(key, v); } return v; };
        const rest = i => need.slice(i).reduce((a, b) => a + b, 0), cur = [];
        let best = null;
        const walk = (i, s) => {
          if (i === C) { let tp = 0; for (let j = 0; j < C; j++) tp = Math.max(tp, H(j, cur[j], s)); if (!best || tp < best.top - 0.5 || (tp <= best.top + 0.5 && s < best.U)) best = { k: cur.slice(), top: tp, U: s }; return; }
          for (let n = need[i]; s + n + rest(i + 1) <= K; n++) { cur[i] = n; walk(i + 1, s + n); }
        };
        walk(0, 0);
        return best && { k: best.k, top: best.top };
      }
      while (rem > 0) {
        let best = -1, bh = -1, bj = 0;
        for (let i = 0; i < C; i++) { const a = colH(i, k[i]); for (let j = 1; j <= Math.min(3, rem); j++) if (colH(i, k[i] + j) < a - 0.5) { if (a > bh) { bh = a; best = i; bj = j; } break; } }
        if (best < 0) break;
        k[best] += bj; rem -= bj;
      }
      // (a line judged at all K tracks can take one it doesn't need: one less, the others wider, kept when no column
      // ends lower)
      const used = () => k.reduce((a, b) => a + b, 0), top = U => Math.max(...k.map((n, i) => colH(i, n, U)));
      for (let i = 0; i < C; i++) if (k[i] > need[i] && desc[i].some(d => d.line)) { const t0 = top(used()); k[i]--; if (top(used()) > t0 + 0.5) k[i]++; }
      return { k, top: top(used()) };
    };
    // the tracks rarely split evenly (8 for three equal columns = 3 3 2): one more, a little narrower (never under
    // 9.5rem), is taken when it leaves the tallest column shorter
    let a = alloc(K0, m0);
    if (!a) return false;
    const m1 = (Wm - (C - 1) * cg - (K0 + 1 - C) * g) / (K0 + 1);
    if (m1 >= TILE_MIN * fs) { const b = alloc(K0 + 1, m1); if (b && b.top < a.top - 0.5) a = b; }   // (never tracks under the minimum)
    const k = a.k;
    const used = k.reduce((a, b) => a + b, 0), t = (W - (C - 1) * cg - (used - C) * g) / used;
    row.style.setProperty('--cols', k.map(n => 'minmax(0, ' + (n * t + (n - 1) * g).toFixed(1) + 'fr)').join(' '));
    desc.forEach((ds, i) => { for (const d of ds) if (!d.line && d.tg && !d.per && !d.short) { d.tg.dataset.ktrack = '1'; d.tg.classList.add('kset'); d.tg.style.setProperty('--k', k[i]); } });
    row.dataset.ks = k.join(',');
    return true;
  }
  const unit = (W - (C - 1) * cg) / 12;
  if (unit <= 0) return false;
  const mins = cols.map(c => Math.max(1, Math.ceil(((+c.dataset.min || 0) * fs - 1) / unit)));
  if (mins.reduce((a, b) => a + b, 0) > 12) return false;
  const cardH = (d, w) => {
    if (d.line) return Math.max(...lineW(d, w).map((wj, j) => cardH(d.line[j], wj)));
    if (d.collapsed) return nat.pad + nat.chH;
    if (d.band) { const per = Math.max(1, Math.floor((w - 2.5 * fs) / (10.5 * fs))); return w >= (8.5 + Math.max(1, d.n) * 10.5) * fs ? nat.bandH : nat.bandH + (Math.ceil(d.n / per) - 1) * 3.6 * fs; }
    const n = subCols(w - 2.6 * fs, d.rows, fs);
    return nat.pad + nat.chH + (d.hero ? nat.heroH : 0) + Math.ceil(d.rows / n) * nat.rowH;
  };
  let best = null, bs = Infinity;
  const ws = Array(C).fill(0), eq = 12 / C;
  (function walk(i, left) {
    if (i === C - 1) {
      if (left < mins[i]) return;
      ws[i] = left;
      const top = Math.max(...ws.map((w, j) => stackH(j, d => cardH(d, w * unit)))), score = top * 1000 + ws.reduce((a, w) => a + (w - eq) * (w - eq), 0);
      if (score < bs) { bs = score; best = ws.slice(); }
      return;
    }
    for (let w = mins[i]; w <= left - mins.slice(i + 1).reduce((a, b) => a + b, 0); w++) { ws[i] = w; walk(i + 1, left - w); }
  })(0, 12);
  if (!best) return false;
  row.style.setProperty('--cols', colTracks(best.map(w => ({ w }))));
  row.dataset.ks = best.join(',');
  return true;
}
// Tiles per row, Auto: as many as fit, evened out over the rows (3 tiles where 5 fit = 3 wider ones, no empty places)
function balancedK(tg, W, fs, g) {
  const tiles = tileKids(tg), min = (tg.classList.contains('shorts') ? 15 : TILE_MIN) * fs;
  // (a tile with a share counts as one place: its width is a share of the row whatever k is, so sizing one tile never
  // changes how many Auto tiles go to a row)
  const kmax = Math.max(1, Math.floor((W + g) / (min + g) + 1e-6)), sz = tiles.map(t => szOf(t, kmax)), one = s => s.f ? 1 : Math.min(s.w, kmax);
  const a = sz.reduce((x, s) => x + (s.f ? 1 : one(s) * s.h), 0), rows = Math.max(1, Math.ceil(a / kmax - PE));   // (a share: one place, one row high, its height doesn't change k either)
  let k = Math.min(kmax, Math.max(1, Math.ceil(a / rows - PE)));
  const mw = sz.reduce((m, s) => s.f ? m : Math.max(m, s.w), 1);   // a wide tile gets its width where there is room
  if (kmax > 1 && mw > 1) k = Math.max(k, Math.min(kmax, Math.ceil(mw - PE)));
  if (sz.some((s, i) => i && s.nl)) { let run = 0, most = 0; sz.forEach((s, i) => { if (i && s.nl) run = 0; run += one(s); most = Math.max(most, run); }); k = Math.max(1, Math.min(k, Math.ceil(most - PE))); }   // (New row: no more a row than its longest run, so its rows are shared out, not half empty)
  return k;
}
// a fit tries several text sizes: the natural sizes scale with it and a row's width doesn't change, so both are read
// once per drawn view (a resize or a redraw starts again)
let layGen = 0, natMemo = null;
const rowW = new WeakMap();
function naturalsNow(view, fs) {
  const fit = app.classList.contains('fitting');
  if (natMemo && natMemo.view === view && natMemo.gen === layGen && natMemo.fit === fit) { const k = fs / natMemo.fs, o = {}; for (const x in natMemo.n) o[x] = natMemo.n[x] * k; return o; }
  const n = naturals(view, fs); natMemo = { view, gen: layGen, fit, fs, n }; return n;
}
// a name (a tile's, a row's, a category's) cut in its place gets a little smaller text, down to 85%, so it fits whole;
// all put back, then all read, then all set, after every layout
const NAMESEL = '#view .tn > span[data-full], #view .row .nm > span, #view td.gname > span, #view .dch .cn, #view .ch .cn';
const NAME_MAX = 24;   // (a name you type: 24 characters at most)
let nameFitQ = 0;
const nameFitSoon = () => { if (!nameFitQ) nameFitQ = requestAnimationFrame(() => { nameFitQ = 0; nameFit(); }); };   // (once a frame: a fit tries several layouts)
function nameFit() {
  const els = [...document.querySelectorAll(NAMESEL)];
  for (const e of els) { if (e.style.fontSize) e.style.fontSize = ''; if (PHONE && e.parentNode.classList.contains('noic')) e.parentNode.classList.remove('noic'); }
  const rg = document.createRange();
  // (a phone: a tile's name that would still be cut at 85% takes its icon's place too: three tiles across, 'GPU memory junction')
  if (PHONE) { const long = els.filter(e => { if (!e.firstChild || !e.isConnected || !e.closest('.tn')) return false; const w = e.getBoundingClientRect().width; rg.selectNodeContents(e); return w > 0 && w / rg.getBoundingClientRect().width < 0.85; }); for (const e of long) e.parentNode.classList.add('noic'); }
  const ks = els.map(e => {
    if (!e.firstChild || !e.isConnected) return 1;
    const w = e.getBoundingClientRect().width; if (!(w > 0)) return 1;
    rg.selectNodeContents(e); const need = rg.getBoundingClientRect().width;
    return need > w + 0.05 ? Math.max(PHONE && e.parentNode.classList.contains('noic') ? 0.76 : 0.85, Math.floor(w / need * 100) / 100) : 1;
  });
  const f0 = els.map((e, i) => ks[i] < 1 ? parseFloat(getComputedStyle(e).fontSize) : 0);
  els.forEach((e, i) => { if (ks[i] < 1) e.style.fontSize = (f0[i] * ks[i]).toFixed(2) + 'px'; });
  titleFit();
}
// the PC's name in the title bar keeps its whole text at any window size: as the bar fills, its parts give way in
// turn, px for px with the window's edge (nothing eased by the clock during a drag, so nothing lags or pops). Out of
