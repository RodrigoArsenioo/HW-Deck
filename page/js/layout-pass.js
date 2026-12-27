// the view laid out at the size the fit picked: one pass over its rows, the handles between columns, the room left over shared out
function layoutPass() {
  const fs = rootFs(), view = $('view');
  if (!view) return;
  for (const r of view.querySelectorAll('.lrow.grow')) r.classList.remove('grow');
  for (const t of view.querySelectorAll('.tg[data-ktrack]')) delete t.dataset.ktrack;
  const g = 0.62 * fs * spOf(view), nat = naturalsNow(view, fs), tgs = [...view.querySelectorAll('.tg')];
  measureUnits(tgs, fs); setTileUnit(tgs);
  // rows of your own: their widths first (rows don't change each other's width), then the widths and folds they get
  const rows = [...view.querySelectorAll(':scope > .lrow')].map(row => ({ row, cols: [...row.children].filter(e => e.classList.contains('lcol')) }));
  for (const r of rows) { const m = rowW.get(r.row); r.W = m && m[0] === layGen ? m[1] : r.row.clientWidth; rowW.set(r.row, [layGen, r.W]); r.cg = parseFloat(getComputedStyle(r.row).columnGap) || 0; }
  for (const { row, cols, W, cg } of rows) {
    if (cols.length < 2) { row.classList.remove('fold'); continue; }
    const ws = row.dataset.w ? row.dataset.w.split(',').map(Number) : null, T = ws ? ws.reduce((a, b) => a + b, 0) : 0, av = W - cg * (cols.length - 1);
    const fold = UPR() ? true : row.dataset.auto ?   /* (a phone upright: always one under the other, three tiles across. Side by side each had room for one, a view twice as long) */ !balanceRow(row, cols, W, cg, fs, g, nat) : av + 1 < cols.reduce((a, c) => a + (+c.dataset.min || 0) * fs, 0) || (!!ws && ws.length === cols.length && cols.some((c, i) => ws[i] / T * av + 1 < (+c.dataset.min || 0) * fs));   // (a row of yours: one under the other when any column would be drawn under its narrowest)
    row.classList.toggle('fold', fold);
    if (fold) for (const t of row.querySelectorAll('.tg[data-ktrack]')) delete t.dataset.ktrack;
  }
  // (a line side by side too narrow for its members: one under the other)
  const fitting = app.classList.contains('fitting');   // (while edit mode fits, an empty member isn't drawn: it adds nothing; otherwise it needs a tile's room)
  for (const s of view.querySelectorAll('.lsub')) s.classList.toggle('fold', UPR() || s.clientWidth + 1 < ((+s.dataset.min || 0) + (fitting ? 0 : +s.dataset.mine || 0)) * fs);
  // (each member of a line the room for its tiles in as few rows as the line holds: two equal members always get the
  // same tiles a row)
  for (const s of view.querySelectorAll('.lsub:not(.fold)')) {
    const kids = [...s.children], on = kids.filter(e => e.classList.contains('dcat') && e.getClientRects().length), cgL = parseFloat(getComputedStyle(s).columnGap) || 0, full = on.filter(e => !e.classList.contains('isempty')).length;
    const it = on.map(e => { const cat = catById(e.dataset.cat), tg = e.querySelector('.tg'); if (e.classList.contains('isempty')) return { fix: TILE_MIN * fs }; if (!cat || !tg || S.screen !== 'tiles' || e.classList.contains('collapsed') || tg.classList.contains('per')) return { fix: (cat ? catMin(cat, true, full > 1, gapSp()) : 0) * fs }; return { n: Math.max(1, tileKids(tg).length), u: (tg.classList.contains('shorts') ? 15 : TILE_MIN) * fs }; });
    const r = lineMins(it, s.clientWidth - (on.length - 1) * cgL, g);
    on.forEach((e, i) => s.style.setProperty('--m' + (kids.indexOf(e) + 1), (Math.ceil(r[i] * 10 + 1) / 10) + 'px'));
  }
  // then every width the rest depends on, read in one go
  const gs = document.querySelector('#view.gsplit.arr'), gw = gs ? gs.clientWidth : 0;
  const tw = tgs.map(t => t.clientWidth);
  const vs = [...view.querySelectorAll('.card:not(.band) > .dgrid.vert')], vw = vs.map(d => d.clientWidth);
  const bands = [...view.querySelectorAll('.card.band')], bw = bands.map(b => b.clientWidth);
  if (gs) { const n = gs.children.length; gs.classList.toggle('fold', n > 1 && gw + 1 < (n * 30 + (n - 1) * 0.92) * fs); }
  const flipped = [];   // short categories that turned narrow (or back): read again together after the others
  // tiles per row: Auto evened out (unless the row's tracks set it); short tiles too narrow for the name and the
  // value side by side stack them; then the tiles are placed by their sizes
  tgs.forEach((t, i) => {
    if (!tw[i]) return;   // not drawn (a folded category)
    let k;
    if (t.classList.contains('per')) k = Math.max(1, Math.min(+t.style.getPropertyValue('--per') || 1, Math.floor((tw[i] + g) / (8.5 * fs + g) + 1e-6)));
    else if (t.dataset.ktrack) k = +t.style.getPropertyValue('--k') || 1;
    else if (rs && rs.kind === 'corner' && rs.kHold && rs.tg === t) { const mn = (t.classList.contains('shorts') ? 15 : TILE_MIN) * fs; k = Math.max(1, Math.min(rs.kHold, Math.floor((tw[i] + g) / (mn + g) + 1e-6))); t.classList.add('kset'); }   // (a tile's corner held: its category keeps the tiles a row it had)
    else { k = balancedK(t, tw[i], fs, g); t.classList.add('kset'); }
    if (t.classList.contains('shorts')) {
      const nw = (tw[i] - (k - 1) * g) / k < 12 * fs;
      if (nw !== t.classList.contains('narrow')) { t.classList.toggle('narrow', nw); flipped.push([t, k, tw[i]]); return; }
    }
    t._tw = tw[i];   // (the minimum goes by its width)
    packTg(t, k);
    tileFit(t, tw[i], k, g, fs);
  });
  if (flipped.length) {
    measureUnits(flipped.map(f => f[0]), fs);
    // (their own heights changed with it, and so may one tile high: the pass again from there, once, so the same layout
    // draws the same after an undo)
    const u0 = tileUnit; setTileUnit(tgs);
    if (Math.abs(tileUnit - u0) > 1e-3 && !layoutPass.again) { layoutPass.again = true; try { layoutPass(); } finally { layoutPass.again = false; } return; }
    for (const [t, k, w] of flipped) { t._tw = w; packTg(t, k); tileFit(t, w, k, g, fs); }
  }
  vs.forEach((d, i) => {
    const n = d.querySelectorAll(':scope > .row').length, sc = subCols(vw[i], n, fs);
    d.classList.toggle('sub', sc > 1);
    if (sc > 1) { d.classList.toggle('nohero', !d.querySelector(':scope > .hero')); d.style.setProperty('--sc', sc); d.style.setProperty('--sr', Math.ceil(n / sc)); }
  });
  bands.forEach((b, i) => { const n = b.querySelectorAll('.bcell').length; b.classList.toggle('bfold', bw[i] + 1 < (8.5 + Math.max(1, n) * 10.5) * fs); });   // a band cell needs about 10.5rem
  placeDividers(view);
  nameFitSoon();
}
// the handles between columns sit in the middle of the gap, wherever the widths came from
function placeDividers(view) {
  const rows = [...view.querySelectorAll(':scope > .lrow')].filter(r => r.querySelector(':scope > .ldiv'));
  const pos = rows.map(r => { const x0 = r.getBoundingClientRect().left, cs = [...r.children].filter(e => e.classList.contains('lcol')).map(c => c.getBoundingClientRect()); return cs.slice(1).map((c, k) => (cs[k].right + c.left) / 2 - x0); });
  rows.forEach((r, i) => r.querySelectorAll(':scope > .ldiv').forEach(d => { const x = pos[i][+d.dataset.k]; if (x !== undefined) d.style.left = x.toFixed(1) + 'px'; }));
}
// Fill rows (Tiles): the room left under the view goes to their tiles, all of a row one height, at most twice their own
// Overview's spare room: what
// is left under the view after the fit goes into its rows and graphs (--ovx: each row a little taller, its graph more
// so, a card's big graph most), as much as still fits, so the cards reach the window's bottom instead of a band under them
function ovGrow(quick, sc) {   // (quick: a window's edge being dragged; sc: the scale the view is drawn at there, see winFit)
  const view = $('view');
  if (!view || !view.classList.contains('ov')) return;
  view.style.removeProperty('--ovx');
  const pb = parseFloat(getComputedStyle(sectionsEl).paddingBottom) || 0;
  const lim = view.offsetTop + (sectionsEl.clientHeight - pb - 2 - view.offsetTop) / (sc > 0 ? sc : 1);   // (the bottom the view may reach, in its own px)
  const spare = lim - (view.offsetTop + view.offsetHeight);
  // (quick: by the view's own height only, the scroll area's counts what is gliding: see winFit)
  if (spare < 6 || (!quick && sectionsEl.scrollHeight > sectionsEl.clientHeight)) return;
  const fs = rootFs(), ok = x => { view.style.setProperty('--ovx', (x / fs).toFixed(4) + 'rem'); return view.offsetTop + view.offsetHeight <= lim && (quick || sectionsEl.scrollHeight <= sectionsEl.clientHeight); };
  let lo = 0, hi = Math.min(spare, 3 * fs);
  // (a window being dragged: two straight-line steps, a frame's worth of layouts, not twelve. --ovx makes rows taller
  // only, so each column's height is a straight line of it and the view's the tallest of them: a step along the line
  // through two heights stops at or under where the view meets the bottom)
  const bot = x => { view.style.setProperty('--ovx', (x / fs).toFixed(4) + 'rem'); return view.offsetTop + view.offsetHeight; }, room = lim;
  if (quick && !ok(hi)) { const b0 = room - spare, bh = bot(hi); let x = bh > b0 ? hi * spare / (bh - b0) : 0; const bx = bot(x); if (bh > bx && hi > x) x += (hi - x) * Math.max(0, room - bx) / (bh - bx); for (let i = 0; i < 3 && x > 0 && !ok(x); i++) x = Math.max(0, x - 0.5); lo = x; }
  else if (!ok(hi)) for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; } else lo = hi;
  if (lo < 0.5) view.style.removeProperty('--ovx'); else ok(lo);
}
function growPass() {
  const view = $('view');
  if (!view || !view.classList.contains('tl') || !view.classList.contains('arr')) return;
  const rows = [...view.querySelectorAll(':scope > .lrow[data-fill]')];
  if (!rows.length) return;
  const fs = rootFs();
  const spare = sectionsEl.clientHeight - (view.offsetTop + view.offsetHeight) - (parseFloat(getComputedStyle(sectionsEl).paddingBottom) || 0) - 2;
  if (spare < 6) return;
  // each column: how tall its content is now, and how many tiles high its growing tiles are (T: a normal tile's height,
  // the largest category's shortest; tiles grow by T at most)
  let T = 0;
  const info = rows.map(r => [...r.children].filter(e => e.classList.contains('lcol')).map(c => {
    const kids = [...c.children].filter(x => x.classList.contains('dcat') || x.classList.contains('lsub')), gap = parseFloat(getComputedStyle(c).rowGap) || 0;
    let n = 0;
    for (const k of kids) { let nk = 0; const sum = k.classList.contains('fold'); for (const b of k.classList.contains('lsub') ? [...k.children] : [k]) { if (b.classList.contains('collapsed')) continue; const tg = b.querySelector('.tg.pk:not(.shorts)'); if (tg) { nk = sum ? nk + (tg._H || 0) : Math.max(nk, tg._H || 0); T = Math.max(T, Math.min(...tileKids(tg).map(x => natOf(x))) * fs); } } n += nk; }   // (side by side: they grow together, by the tallest one's rows)
    return { h: kids.reduce((a, b) => a + b.offsetHeight, 0) + Math.max(0, kids.length - 1) * gap, n };
  })).map((cs, i) => {   // a folded row: its columns one under the other, so they grow together
    if (!rows[i].classList.contains('fold') || cs.length < 2) return cs;
    const gap = parseFloat(getComputedStyle(rows[i]).rowGap) || 0;
    return [{ h: cs.reduce((a, c) => a + c.h, 0) + (cs.length - 1) * gap, n: cs.reduce((a, c) => a + c.n, 0) }];
  });
  if (!T) return;
  const extra = d => info.reduce((a, cs) => a + Math.max(...cs.map(c => c.h + c.n * d)) - Math.max(...cs.map(c => c.h)), 0);
  let lo = 0, hi = T;
  if (extra(hi) > spare) for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (extra(mid) <= spare) lo = mid; else hi = mid; }
  else lo = hi;
  if (lo < 2) return;
  for (const r of rows) { r.classList.add('grow'); r.style.setProperty('--gr', lo.toFixed(1) + 'px'); r.style.setProperty('--gv', (1 + 0.3 * lo / T).toFixed(3)); }
  const g = 0.62 * fs * spOf(view);
  for (const r of rows) for (const t of r.querySelectorAll('.tg.pk:not(.shorts)')) tileFit(t, t._tw, +t.style.getPropertyValue('--k') || 1, g, fs, +lo.toFixed(1));
}
// how each category's tiles were placed (their numbers and looks): the next drawing of the same tiles starts there, so
// it needs one layout instead of two (placing checks it all again and changes only what differs)
const packMemo = new Map();
// (what else changes a category's tile heights: Short tiles, a reading missing or back)
const packSig = cat => (catLook(cat.id).size || '') + '|' + idsIn(cat).map(id => isMissing(S.L.cells[id]) ? 1 : 0).join('');
function rememberPacks() {
  for (const t of document.querySelectorAll('#view .tg.pk')) {
    const cat = t.parentElement.dataset.cat, kids = tileKids(t); if (!t._L || !cat) continue;
    const co = catById(cat); if (!co) continue;
    const st = t.style, v = k => st.getPropertyValue(k);
    const u = unitH.get(t); if (!u) continue;
    packMemo.set(cat, { cids: kids.map(x => x.dataset.cid).join('|'), edit: S.edit, sig: packSig(co), key: t._pk, H: t._H, L: t._L, tw: t._tw, fs: u.fs,
      tgStyle: '--k:' + v('--k') + ';--H:' + v('--H') + ';--TH:' + v('--TH'), tgCls: t.classList.contains('narrow') ? ' narrow' : '',
      tiles: kids.map(x => { const s = x.style, f = k => s.getPropertyValue(k); return ['--x:' + f('--x') + ';--w:' + f('--w') + ';--y:' + f('--y') + ';--h:' + f('--h') + ';--ty:' + f('--ty') + ';--th:' + f('--th'),
        (x.classList.contains('hx') ? ' hx' : '') + (x._fit ? ' ' + x._fit : ''), x._fit, x._nat]; }) });
  }
  if (packMemo.size > 400) packMemo.clear();
}
// edit mode: the room under a column's categories shows as a soft slot, only where there is real room (3 lines or
// more: a thin one looked like a stray bar)
function markSlots() {
  if (!S.edit) return;
  const fs = rootFs(), cols = [...document.querySelectorAll('#view .lrow:not(.fold) > .lcol')];
  const room = cols.map(c => { const ks = [...c.children].filter(e => e.classList.contains('dcat') || e.classList.contains('lsub')); return ks.length ? c.getBoundingClientRect().bottom - ks[ks.length - 1].getBoundingClientRect().bottom : 0; });
  cols.forEach((c, i) => c.classList.toggle('slot', room[i] >= 3 * fs));
}
// the size that fit, per view as it looks now (window, categories, its arrangement and looks; edit mode fits as outside it, so both share it): switching
// back to a view tries that one size instead of searching again
// kept in this window's own storage too (a convenience: lost storage just means one search), so the first switch after
// a restart is quick as well
const lastFit = {}, fitMemo = (() => { try { return JSON.parse(localStorage.getItem('hwdeck.fit') || '{}') || {}; } catch (e) { return {}; } })();
const hashKey = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(36); };   // (a letter first: keys that look like numbers would lose their order)
let fitSaveT = 0;
const noFit = new Set();   // (fit keys at which nothing fit, even the smallest size: see autofit)
function rememberFit(key, f) {
  delete fitMemo[key]; fitMemo[key] = f;
  const ks = Object.keys(fitMemo); for (let i = 0; i < ks.length - 60; i++) delete fitMemo[ks[i]];
  clearTimeout(fitSaveT); fitSaveT = setTimeout(() => { try { localStorage.setItem('hwdeck.fit', JSON.stringify(fitMemo)); } catch (e) { /* no storage: fine */ } }, 2000);
}
// Fill's rows, all as tall as the tallest: the text is fitted without them (with them it came out a step smaller), so
// Fill and All fit get the same size; they are kept only if they still fit
let fitNoEven = false;
const fillEven = el => !fitNoEven && !!el && !!el.closest('.lrow[data-fill]');
const fitView = v => { if (!v) return v; const o = Object.assign({}, v); delete o.fill; if (Array.isArray(v.rows)) o.rows = v.rows.map(r => { const x = Object.assign({}, r); delete x.h; return x; }); return o; };   // (Fill or not: one size)
// (the cells too: a name, a graph turned on or off, a missing reading change what fits)
// (and their order in a category: tiles pack into rows by it, so each order of the same cells keeps its own size.
// Grid keeps the count: its rows sit one under the other in any order, and Automatic Grid decides its tables per key)
const fitKey = target => hashKey(JSON.stringify([S.screen, target, !!EXT.ready, sectionsEl.clientWidth, sectionsEl.clientHeight, S.L.cats.map(c => [c.id, S.screen === 'grid' ? cellsOf(c).length : cellsOf(c), c.collapsed]),
  fitView(viewOf(S.screen)), S.L.cells, Object.keys(S.L.cells).filter(id => isMissing(S.L.cells[id]))]));
// (preview: while a handle is held, liveFit. The view on screen is not the layout kept, so nothing is read from or
// written to what is remembered by layout: the size that fit, the pin of an undo, "fits nowhere", the tiles' places)
function autofit(preview) {
  if (PHONE && S.L.cats.length && !$('view').classList.contains('empty')) { phoneFit(); return; }
  if (document.hidden) drawnHidden = true;   // (measured in the tray: again when the window shows)
  const root = document.documentElement, v = $('view');
  unscale(v);   // (a window drag's scale: a fit measures the view as it is laid out, see winFit)
  if (!S.L.cats.length || v.classList.contains('empty') || v.classList.contains('setup')) { root.style.fontSize = '13px'; fitRatio = 1; layoutPass(); return; }
  fitNoEven = true;   // (fitted as All fit: see fillEven)
  v.style.removeProperty('--ovx');   // (Overview's grown rows: their own size while sizes are tried, ovGrow after)
  // (Overview down to 6 px, graphs and all, before it gives up: at 9 a 1405 x 600 window, which fits at 8, scrolled.
  // Its graphs never go)
  const ovw = S.screen === 'overview', target = cssScale(), key = fitKey(target), floor = Math.max(ovw ? 6 : 9, target * (ovw ? 0.5 : 0.6));
  // (Automatic Grid: a size per table count)
  const ag = S.screen === 'grid' && !isCustom('grid'), nOn = ag && v.querySelectorAll('.gtable').length > 1 ? 2 : 1, mkey = ag ? key + '/' + nOn : key, memo = preview ? undefined : fitMemo[mkey];
  app.classList.toggle('fitting', S.edit);   // edit mode fits like the normal view: empty categories (hidden there) don't count
  const at = f => { root.style.fontSize = f + 'px'; return fits(); };
  // the largest size that fits between lo (fits) and hi (doesn't), to 0.2 px
  const search = (lo, hi) => { while (hi - lo > 0.2) { const mid = (lo + hi) / 2; if (at(mid)) lo = mid; else hi = mid; } return lo; };
  // then a few more tries, so the margin left at the bottom is about the one at the sides, not a size step more
  const refine = (lo, hi) => { for (let i = 0; i < 3 && hi - lo > 0.06; i++) { const mid = (lo + hi) / 2; if (at(mid)) lo = mid; else hi = mid; } return lo; };
  let lo, ok = true;
  // (the remembered size is still tried: live values can change what fits. With the tiles' heights read at that size:
  // read at the size the view had before (the step an undo goes back from, say) they could turn down the very size it
  // fit at, and undo or redo would fit another size than the one it goes back to)
  // (an undo or redo: the size this step had, when the window and the view are as they were then)
  const pin = preview ? null : fitPin; if (!preview) fitPin = null;
  const pinned = !!pin && pin.fs > 0 && pin.screen === S.screen && Math.abs(pin.target - target) < 0.001 && pin.w === sectionsEl.clientWidth && pin.h === sectionsEl.clientHeight;
  let memoOk = false, fb = 'walk'; if (memo && !pinned) { exactUnits = true; memoOk = at(memo); exactUnits = false; }
  // (a handle held: a few tries only. Each one lays the whole page out again at another text size, about 13 ms, and
  // the search below takes seven or eight: a tenth of a second at every step of a corner. From the size on
  // screen, steered as the search below is, by how much of the window the view fills, a hair under it (0.08 px of text:
  // the size it points at just misses about as often as it fits, and a miss is another try), so it lands within a
  // tenth of a pixel of text of where that search would. The tiles' heights are read at each size tried, so the one
  // kept needs no pass after it. It is kept only when it settled: a size that fits with the next one up a miss or no
  // step away. The smallest size a miss: nothing fits, as the search below says in edit mode. Four tries without
  // either, tiles that flow into other rows between two sizes: the search below, so the size a handle is let go at
  // is never one a fresh fit would not give)
  let fast = 0, fastNone = false;
  if (preview) {
    const avail = sectionsEl.clientHeight - 20, H = () => Math.max(1, v.offsetHeight), aim = f => f * avail / H() - 0.08;
    let f = Math.min(target, Math.max(floor, parseFloat(root.style.fontSize) || target)), good = 0, bad = Infinity;
    exactUnits = true;
    for (let i = 0; i < 4; i++) {
      if (at(f)) {
        good = f;
        const up = Math.min(target, bad - 0.05, aim(f));
        if (up - f < 0.08) { fast = f; break; }
        f = up;
      } else {
        bad = f;
        if (f <= floor + 1e-6) { fastNone = !good; break; }
        if (good && bad - good < 0.1) { fast = good; break; }
        const down = Math.max(floor, Math.min(f - 0.08, aim(f)));
        f = good && down <= good + 0.02 ? (good + bad) / 2 : down;   // (under what fits already: half way to this miss)
      }
    }
    exactUnits = false;
  }
  if (pinned) { lo = pin.fs; ok = pin.ok; fb = 'pin'; root.style.fontSize = lo + 'px'; }
  else if (fast) { lo = fast; fb = 'fast'; }
  else if (fastNone) { lo = target; ok = false; fb = 'fastnone'; }
  else if (memoOk) { lo = memo; fb = 'memo'; }
  else if (memo !== target && at(target)) { lo = target; fb = 'target'; }
  // (fit nowhere last time, at this key: the smallest size once, then scrolling at the full size, not a walk through
  // about 20 sizes on every view switch and resize)
  else if (!preview && noFit.has(mkey) && !at(floor)) { lo = target; ok = false; fb = 'nofit'; }
  // edit mode, redrawn on every change: far too much to ever fit (3 windows tall) scrolls at once, no more tries
  else if (S.edit && sectionsEl.scrollHeight > sectionsEl.clientHeight * 3) { lo = target; ok = false; fb = 'edit3x:' + sectionsEl.scrollHeight + '/' + sectionsEl.clientHeight; }
  else {
    // from where this view fit last (an edit, a resize: usually close), else from how much of it fits at the full size,
    // each try steers by how much of the window the content fills (text and tiles scale together); halves the gap
    // once it has a size that fits and one that doesn't
    const avail = sectionsEl.clientHeight - 20, H = () => Math.max(1, $('view').offsetHeight);
    let good = 0, bad = target, est = target, f = lastFit[S.screen] ? target * lastFit[S.screen] : target * avail / H();
    for (let i = 0; i < 6 && bad - good > 0.3; i++) {
      f = Math.min(bad - 0.1, Math.max(floor, f));
      if (f <= good) break;
      if (at(f)) { good = f; const g2 = est = f * avail / H(); f = g2 - good < 0.25 ? bad : Math.min(g2, (good + bad) / 2 + 0.6); if (g2 - good < 0.25) break; }
      else { bad = f; f = good ? (good + bad) / 2 : f * avail / H(); if (f <= floor && !good) break; }
    }
    if (good) lo = refine(good, Math.min(bad, Math.max(good + 0.07, est + 0.05)));   // (no further than the content says fits)
    else if (at(floor)) { lo = search(floor, bad); lo = refine(lo, Math.min(bad, lo + 0.2)); }
    else {
      // the smallest size didn't fit (tiles reflow, so a size between may): the largest that does, else scrolling at
      // the full size. Edit mode, redrawn on every change, skips the walk: so much that it scrolls anyway
      let found = 0;
      if (!S.edit) for (let fs = target - 0.5; fs > floor; fs -= 0.5) if (at(fs)) { found = fs; break; }
      lo = found || target; ok = !!found;
      if (!found && !S.edit) { noFit.add(mkey); if (noFit.size > 200) noFit.delete(noFit.values().next().value); }
    }
  }
  // the tiles' heights read again at the size kept; a size that fit and no longer does goes down a little
  root.style.fontSize = lo + 'px';
  const stale = [...v.querySelectorAll('.tg')].some(t => { const u = unitH.get(t); return u && Math.abs(u.fs - lo) > (S.edit ? 1e-4 : 0.01); });   // (edit mode: read at the very size kept, 0.003 off moved a tile a px; outside it 0.01: a redraw of 200 cells takes 370 ms)
  exactUnits = stale; const still = stale ? fits() : true; exactUnits = false;
  // (each step down with the heights read at that size, so the size kept is drawn as an undo back to it draws it; and
  // nothing fitting down to the smallest size scrolls at the full size, as the walk does, so an undo or redo of the
  // same layout comes back at the same size)
  if (ok && !still && !pinned) {
    let got = false; exactUnits = true;
    for (let i = 0; i < 40 && lo > floor; i++) { lo = Math.max(floor, lo - 0.25); if (at(lo)) { got = true; break; } }
    if (!got) { lo = target; ok = false; at(lo); }
    exactUnits = false;
  }
  if (!ok && ovw && !preview && !S.edit && !isCustom('overview')) {   // (Automatic Overview too tall even at the smallest size: more columns, drawn again and fitted)
    const k = ovColKey(), f = ovColK[k] || 1, n = (lastAuto.overview || []).reduce((a, r) => Math.max(a, r.cols.length), 0);
    if (f > 0.45 && n < MAXC.overview) { ovColK[k] = f * 0.8; const ks = Object.keys(ovColK); if (ks.length > 100) delete ovColK[ks[0]]; app.classList.remove('fitting'); fitNoEven = false; buildView(); updateView(true, true); autofit(); return; }
  }   // (compact cards before scrolling)
  fitOkNow = ok;
  if (window.__fitLog && !preview) __fitLog.push({ k: mkey, memo: memo || 0, memoOk, fb, lo: +lo.toFixed(3), ok, still });   // (the stress test reads how each fit went)
  lastFit[S.screen] = lo / target;
  if (ok && !preview) noFit.delete(mkey);
  // (a step's size put back is remembered like any fit: a second draw of the same view, which comes
  // without the pin, has to land on it again)
  if (!preview) rememberFit(mkey, lo);
  app.classList.remove('fitting'); fitNoEven = false; layoutPass();
  if (v.querySelector('.lrow[data-fill]') && sectionsEl.scrollHeight > sectionsEl.clientHeight) { fitNoEven = true; layoutPass(); }   // (even rows don't fit: as All fit)
  growPass(); if (!preview) ovGrow(); markSlots(); if (!preview) rememberPacks();
  const sbw = sectionsEl.offsetWidth - sectionsEl.clientWidth;   // (read before the captions are measured: it lays the page out with the Fill rows' growth, see capRefit)
  capRefit();
  document.querySelector('.panes').style.setProperty('--sbw', sbw + 'px');   // the right tab sits left of the scrollbar
  fitRatio = lo / target;
  // Automatic Grid, decided from one table: one that had to go under the size two can have (or that doesn't fit at all)
  // gives two, fitted again. Two on screen with nothing decided for this window: left undecided, the next draw starts
  // from one (refit after a resize or the banner)
  if (!preview && ag && !gridForce && !gridN[key] && nOn === 1) {
    const ks = Object.keys(gridN); if (ks.length > 200) delete gridN[ks[0]];
    gridN[key] = (!ok && gridLim() >= floor) || lo < gridLim() - 0.05 ? 2 : 1;   // (one that fits nowhere: two only if they sit side by side at the smallest size)
    if (gridN[key] === 2) { const en = entrance; enterNext = en !== null; slideDir = en || 0; gridForce = 2; try { buildView(); updateView(true, true); autofit(); } finally { gridForce = 0; } }   // (an entrance still to play plays on the two)
  }
}
// a window that changed size (or the banner coming or going): an automatic view with room for more or fewer columns, or
// Automatic Grid with a table count for the new size other than the one on screen, is drawn again; else fitted again
let refitLater = false;   // (a refit asked for during a drag: done at the drop)
// after the arrangement changed: a category's or the view's settings drawn again, or once a field there being typed in is left
let inspFitLater = false;
function inspAfterFit() {
  if (!S.edit || sel) return;
  const a = document.activeElement;
  if (a && insp.contains(a) && a.matches('input:not([type=checkbox]):not([type=radio]), textarea')) { inspFitLater = true; return; }
  renderInsp();
}
// new readings came while a field in the settings was typed in or a list there was open: the settings are drawn again
// once it is left (a reading coming or going mid-name would wipe the name)
function inspCatFlush() {
  if (!inspCatLater) return;
  setTimeout(() => { if (!inspCatLater) return; const a = document.activeElement; if (dselOpen || (a && a.closest && a.closest('#insp input, #insp select, #insp textarea'))) return; inspCatLater = false; renderInsp(); }, 0);
}
function refit() {
  app.classList.remove('wdrag'); wd = null; unscale($('view'));   // (a window drag over: see winFit)
  if ((drag && drag.started) || rs) { refitLater = true; return; }   // (a rebuild would move the view under the drag)
  if (S.screen !== 'grid' && !isCustom(S.screen) && lastAuto[S.screen] && JSON.stringify(autoRows(S.screen)) !== JSON.stringify(lastAuto[S.screen])) { renderView(false); inspAfterFit(); return; }   // (a category's or the view's settings follow the new arrangement)
  if (!PHONE && S.screen === 'grid' && !isCustom('grid') && $('view') && gridN[fitKey(cssScale())] !== ($('view').querySelectorAll('.gtable').length > 1 ? 2 : 1)) { renderView(false); inspAfterFit(); return; }
  autofit(); updateView(true, true); pxFresh(); inspAfterFit();   // (a category's Column width and Level, or the view's outline, follow the new split)
}
// while the window's edge is dragged:
// each frame shows the view fitted, in one layout most frames (a full fit is 3 to 6 at about 15 ms each: 14 frames a
// second), drawn again the moment the new size takes other columns:
// - the text scaled by as much as the view, as it was, can be bigger or has to be smaller in the room now (its width
//   against the room's width, its height against the room's height, the smaller of the two): the same tiles in the
//   same rows, a little smaller or bigger, so it fits and nothing flows elsewhere. Scaled from the
//   last size that was measured (the anchor), a 0.3% margin taken once (taken at every frame it adds up, 11% in a
//   second);
// - room left under the view (over 1%): the next frame tries the size that fills it (in a window getting smaller only a
//   gain of 2% or more: tiles flowing into more rows to use the height, a jump that glides; a hair more each frame
//   would wobble); one that runs over (tiles flow into another row there, Overview's cards into one sub-column, about
//   40% taller) goes back in the same frame, and the next tries go half way between the size that fits and the one
//   that ran over, four misses at most; then no more until the room has changed enough for the nearest miss to fit
//   (by how far over it was) or 4% in a side;
// - a jump that has to be (over 2% in a frame: other rows, other sub-columns, to or from scrolling) glides from where
//   things were the frame before, as an edit's refit does;
// - too big all the same: down by its height, 3% a layout at most;
// - nothing fitting even at the smallest size: it scrolls at the full size, as the fit has it, the smallest size tried
//   again once the window is 2% bigger in a side;
// - Overview's grown rows (ovGrow) set aside while the size is worked out, then grown again the quick way (they change
//   heights only, a few ms a layout), so the view reaches the window's bottom at every frame;
// - edit mode and Fill rows fitted as autofit fits them ('fitting', fitNoEven, the last pass, growPass).
// No layout is read before the frame's size is set (the room's change comes from the window's own size): a read
// before it lays the whole page out once more. The view's bottom is clipped, no scrollbar, while it moves.
let wd = null;   // (this drag: shown, the size on screen; vw, H, A, iw, ih: the view's width and height, its room's height and the window's size then; f0, vw0, H0: the anchor, the last size measured and the view's size at it; up: the size the next frame tries; hi: the smallest size that ran over at about this room, as a share of the window's text size; fails: tries up that ran over since; rmin: how far over the nearest was; gq, w, h: the room when the tries began; none: scrolling at the full size; was: where things were)
function winFit() {
  let v = $('view');
  const root = document.documentElement;
  // (not fitted here: the text follows the window as it did before winFit, the fit comes after the drag)
  if ((drag && drag.started) || rs || !S.L.cats.length || document.hidden || !v || v.classList.contains('empty') || v.classList.contains('setup')) { if (S.L.cats.length) { unscale(v); root.style.fontSize = (cssScale() * fitRatio) + 'px'; } return; }
  let rebuilt = false;
  if (S.screen !== 'grid' && !isCustom(S.screen) && lastAuto[S.screen] && JSON.stringify(autoRows(S.screen)) !== JSON.stringify(lastAuto[S.screen])) { TINT.clear(); buildView(); updateView(true, true); v = $('view'); rebuilt = true; }   // (a new #view: measured, not the old one)
  if (PHONE) { phoneFit(); return; }
  const target = cssScale(), ovw = S.screen === 'overview', floor = Math.max(ovw ? 6 : 9, target * (ovw ? 0.5 : 0.6)), iw = innerWidth, ih = innerHeight;
  // (a drag that starts on a view scrolling at the full size starts there: it went down size by size, clipped, then back)
  // (the text's size no longer the one the drag is scaled from: something else fitted the view meanwhile, a new start)
  if (!wd || wd.scr !== S.screen || (wd.F && Math.abs((parseFloat(root.style.fontSize) || 0) - wd.F) > 1e-3)) wd = { F: 0, padX: (parseFloat(getComputedStyle(sectionsEl).paddingLeft) || 0) + (parseFloat(getComputedStyle(sectionsEl).paddingRight) || 0), scr: S.screen, none: !fitOkNow, hi: Infinity, fails: 0, rmin: Infinity, gq: 0, w: 0, h: 0, ciw: 0, cih: 0, shown: 0, up: 0, vw: 0, A: 0, H: 0, f0: 0, vw0: 0, H0: 0, iw, ih, was: null, pb: parseFloat(getComputedStyle(sectionsEl).paddingBottom) || 0 };
  const pb = wd.pb, was = wd.was, noneWas = wd.none;
  app.classList.toggle('wdrag', !wd.none);   // (no scrollbar coming and going while it is worked out; scrolling at the full size: its scrollbar there all along, the tiles laid out beside it)
  const fillRows = !!v.querySelector('.lrow[data-fill]');
  const clamp = f => Math.min(target, Math.max(floor, f));
  // (over: by the view's own height. The scroll area's counts what is gliding from where it was, far down after
  // scrolling, which would read as over)
  // Scaled (out of edit mode, no Fill rows): the text keeps the size it had (wd.F) for the whole drag and the view is
  // drawn bigger or smaller (a transform), laid out that much narrower or wider so it spans the room: the same picture
  // as the text at F x scale, to a pixel's rounding. A layout with the text as it is takes about 1 ms where one at a new
  // text size takes 16 (every line of text measured again): the one cost that held a drag near 30 frames a second.
  // The real size is set once the drag stops (refit), or when the scale is 25% off (graphs are
  // drawn at the layout's size and would blur). Sizes below are the ones on screen: f is F x scale, H the height drawn
  const sc = !S.edit && !fillRows;
  if (!sc || wd.none) { unscale(v); wd.F = 0; }
  if (sc && !wd.none && !wd.F) wd.F = parseFloat(root.style.fontSize) || target;
  // (Overview's grown rows: kept through a scaled drag and stepped once a frame, ovStep; else set aside while the size
  // is worked out and grown again after, ovGrow)
  const ovs = sc && ovw && !!wd.F && !wd.none;
  if (rebuilt || !ovs) wd.ov = null;
  if (ovs) ovLine(v); else v.style.removeProperty('--ovx');
  const atFont = f => { root.style.fontSize = f + 'px'; layoutPass(); const A = sectionsEl.clientHeight - v.offsetTop - pb, H = Math.max(1, v.offsetHeight); return { f, A, H, over: H > A + 0.5 }; };
  const Wc = sc ? sectionsEl.clientWidth - wd.padX : 0;
  // (layGen: layoutPass keeps each row's width for a window size, and here it changes with every size tried)
  const atScale = f => { const s = f / wd.F; viewScale = s; v.style.transformOrigin = '0 0'; v.style.transform = 'scale(' + s.toFixed(5) + ')'; v.style.width = (Wc / s).toFixed(2) + 'px'; layGen++; layoutPass(); const A = sectionsEl.clientHeight - v.offsetTop - pb, H = Math.max(1, (v.offsetHeight - (wd.ov ? wd.ov.S * wd.ov.x : 0)) * s); return { f, A, H, over: H > A + 0.5 }; };   // (H: without the rows' growth)
  const at = f => sc && wd.F ? atScale(f) : atFont(f);
  const prop = m => m.f * m.A / m.H - 0.05, ran = f => { wd.hi = Math.min(wd.hi, f / target); };
  // (how much bigger the view as it was can be drawn in the room now: its width against the new width, its height
  // against the new room's height, the smaller of the two. Its own height, not the room's: a view with room under it
  // grows with the width till that room is used, and keeps its size while only the height shrinks into that room.
  // Against the frame before, k (0: none before), and against the anchor, r0)
  const k = wd.shown && wd.vw > 0 && wd.H > 0 ? Math.min((wd.vw + iw - wd.iw) / wd.vw, (wd.A + ih - wd.ih) / wd.H) : 0;
  const r0 = k > 0 && wd.f0 ? Math.min((wd.vw + iw - wd.iw) / wd.vw0, (wd.A + ih - wd.ih) / wd.H0) : 0;
  let shown, m = null, base = 0;
  app.classList.toggle('fitting', S.edit); fitNoEven = true;
  try {
    if (wd.none) {
      const mf = iw > wd.ciw * 1.02 || ih > wd.cih * 1.02 ? at(floor) : null;
      if (mf && !mf.over) {   // (it fits again: at the size that fills the room, not the smallest first)
        wd.none = false; app.classList.add('wdrag'); m = mf;
        const u = Math.min(target, prop(mf));
        if (u > floor * 1.004) { const m2 = at(u); if (m2.over) { ran(u); m = at(floor); } else m = m2; }
        shown = m.f;
      } else { if (mf) { wd.ciw = iw; wd.cih = ih; } at(target); shown = target; }   // (still nothing fits: scrolling at the full size)
    } else {
      base = r0 > 0 ? clamp(wd.f0 * r0 * 0.997) : clamp(sc && wd.F ? wd.F : cssScale() * fitRatio);
      const cand = k > 0 && wd.up ? Math.min(target, wd.up * Math.min(k, 1)) : 0, up0 = cand > base * (k < 1 ? 1.02 : 1.004) ? cand : 0;
      // (a small gain, under 2%, comes 1% a frame; a bigger one is other rows, and glides)
      const up = up0 && up0 < base * 1.02 ? Math.min(up0, base * 1.01) : up0;
      // (a try up, or a size that runs over, may be other rows or other sub-columns, and Overview's growth there another
      // line: measured with the growth off, the line taken again after (judged by the old line, a try could read 200 px
      // too tall and be turned down)
      const ovOff = () => { const o = wd.ov; if (o) { wd.ov = null; if (o.x) v.style.removeProperty('--ovx'); } return o; };
      const ovBack = o => { if (o) { wd.ov = o; if (o.x) v.style.setProperty('--ovx', (o.x / wd.F).toFixed(4) + 'rem'); } };
      if (up) {
        const o = ovOff(); m = at(up);
        if (m.over) { ran(up); wd.fails++; wd.rmin = Math.min(wd.rmin, m.H / m.A); ovBack(o); m = at(base); }   // (a try up that ran over: back in this frame)
        else wd.fails = 0;
      } else m = at(base);
      if (m.over && wd.ov) { ovOff(); m = at(m.f); }
      for (let i = 0; i < 2 && m.over && m.f > floor + 1e-3; i++) { ran(m.f); m = at(Math.max(floor, Math.min(m.f - 0.05, Math.max(prop(m), m.f * 0.97)))); }
      if (ovs && !wd.ov && !(m.over && m.f <= floor + 1e-3)) ovLine(v);
      if (m.over && m.f <= floor + 1e-3) { wd.none = true; wd.ciw = iw; wd.cih = ih; app.classList.remove('wdrag'); unscale(v); wd.F = 0; wd.ov = null; v.style.removeProperty('--ovx'); atFont(target); shown = target; m = null; }
      else shown = m.f;
    }
  } finally { app.classList.remove('fitting'); fitNoEven = false; }
  if (S.edit || fillRows) { layoutPass(); if (fillRows && sectionsEl.scrollHeight > sectionsEl.clientHeight) { fitNoEven = true; layoutPass(); } }   // (as autofit: even rows that don't fit stay as All fit)
  growPass();
  app.classList.toggle('wdrag', !wd.none);
  if (sc && !wd.none && !wd.F) wd.F = parseFloat(root.style.fontSize) || shown;   // (out of scrolling: scaled from here on)
  // (25% off the text's own size: the real size once, one slow frame, and scaled from there)
  if (sc && wd.F && !wd.none && Math.abs(shown / wd.F - 1) > 0.25) { unscale(v); wd.F = shown; root.style.fontSize = shown + 'px'; if (wd.ov) { wd.ov = null; ovLine(v); } m = at(shown); }   // (--ovx is in rem: its px are other at the new size)
  const sNow = sc && wd.F && !wd.none ? shown / wd.F : 1;
  if (!wd.none) { if (wd.ov) ovStep(v, sNow, pb); else ovGrow(true, sNow); }
  // (the anchor: a size that came from a measure, not from scaling the anchor)
  if (wd.none) wd.f0 = 0; else if (m && (!wd.f0 || Math.abs(shown - base) > 1e-3)) { wd.f0 = shown; wd.vw0 = v.offsetWidth * sNow; wd.H0 = m.H; }
  // (tries up again: the room 4% other in a side, or narrower for its height by as much as the nearest miss was over)
  const W = sectionsEl.clientWidth, Hc = sectionsEl.clientHeight, q = m ? v.offsetWidth * sNow / m.A : 0;
  if (Math.abs(wd.w - W) > 0.04 * W || Math.abs(wd.h - Hc) > 0.04 * Hc || (q > 0 && wd.rmin < Infinity && q <= wd.gq / (1 + (wd.rmin - 1) * 0.8))) { wd.w = W; wd.h = Hc; wd.gq = q; wd.hi = Infinity; wd.fails = 0; wd.rmin = Infinity; }
  // the next frame's try up: the size that fills the room left, or half way to the one that ran over
  wd.up = 0;
  if (m && !m.over && m.A - m.H > 0.01 * m.A && wd.fails < 4 && shown < target - 0.02) { const u = wd.hi < Infinity ? (shown + wd.hi * target) / 2 : Math.min(target, prop(m)); if (u > shown * 1.004) wd.up = u; }
  // a jump that has to be: not what the scaling says and 2% other than the size on screen (a quick drag of a side edge
  // with the text at the full size is the first without the second: it would glide at every frame).
  // It glides from where things were drawn the frame before; a glide still running ends first, its offset left would
  // count against the new one, which then started from the far side
  if (was && (rebuilt || noneWas !== wd.none || (k > 0 && !wd.none && Math.abs(shown / (wd.shown * k) - 1) > 0.02 && Math.abs(shown / wd.shown - 1) > 0.02))) { endGlides(v); winFlip(was, sNow); }
  wd.was = catRects();   // (as drawn in this frame: read after its glide has started, its first step is where things were)
  wd.shown = wd.none ? 0 : shown; wd.vw = v.offsetWidth * sNow; wd.A = m ? m.A : 0; wd.H = m ? m.H : 0; wd.iw = iw; wd.ih = ih;
  fitRatio = shown / target; lastFit[S.screen] = fitRatio;
  armSettle();   // (every frame of a drag is followed by its stop: one that ran with no resize behind it, a window shown again, left the scrollbar off)
}
// (the glides playFlip started and not over yet: ended where they are; the fans' spin and the like, the page's own
// CSS, stay)
const endGlides = v => { for (const a of v.getAnimations({ subtree: true })) if (!(a instanceof CSSAnimation) && !(a instanceof CSSTransition)) a.cancel(); };
// Overview's grown rows in a scaled drag. ovGrow's quick way sets --ovx three times a frame, and each time every style
// under the view is worked out again (the property is inherited) and the view laid out: 10 ms a frame. The view's
// bottom is a straight line of --ovx (rows grow in height only): ovLine measures it once (S, px of bottom a px of
// --ovx: 4 px more, and back), ovStep goes one step along it to the room's bottom; a miss over 2 px (other rows since)
// gives the line again and one more step. The fit goes by the height without the growth: the height less S x --ovx
function ovLine(v) {
  if (wd.ov && wd.ov.S > 0) return;
  const fs = rootFs(), x0 = (parseFloat(v.style.getPropertyValue('--ovx')) || 0) * fs, b0 = v.offsetHeight;
  v.style.setProperty('--ovx', ((x0 + 4) / fs).toFixed(4) + 'rem');
  const S = (v.offsetHeight - b0) / 4;
  if (x0 < 0.5) v.style.removeProperty('--ovx'); else v.style.setProperty('--ovx', (x0 / fs).toFixed(4) + 'rem');
  wd.ov = S > 0 ? { x: x0 < 0.5 ? 0 : x0, S } : null;
  if (!wd.ov) v.style.removeProperty('--ovx');
}
function ovStep(v, s, pb) {
  const o = wd.ov, fs = rootFs(), cap = 3 * fs;
  const lim = v.offsetTop + (sectionsEl.clientHeight - pb - 2 - v.offsetTop) / s, bot = () => v.offsetTop + v.offsetHeight;
  const put = x => { if (x < 0.5) { o.x = 0; v.style.removeProperty('--ovx'); } else { o.x = x; v.style.setProperty('--ovx', (x / fs).toFixed(4) + 'rem'); } };
  let b = bot();
  if (!o.x && lim - b < 6) return;   // (under 6 px to give: as ovGrow)
  for (let i = 0; i < 2; i++) {
    const x1 = o.x, want = Math.max(0, Math.min(cap, x1 + (lim - b) / o.S - 0.3));
    if (Math.abs(want - x1) < 0.4) break;
    put(want);
    const b2 = bot();
    if (Math.abs(o.x - x1) > 0.5 && b2 !== b && (b2 - b) / (o.x - x1) > 0) o.S = (b2 - b) / (o.x - x1);
    b = b2;
    if (b <= lim && lim - b < 2.5) break;
  }
  if (b > lim + 0.5 && o.x > 0) put(Math.max(0, o.x - (b - lim) / o.S - 0.5));   // (never past the room's bottom)
}
// (the view as it is laid out again: a drag's scale off it, see winFit)
// (layGen: layoutPass keeps each row's width for a window size, and the scaled frames laid the rows out at other widths,
// so the fit after the drag would balance its rows for the last of those)
function unscale(v) { viewScale = 1; if (v && (v.style.transform || v.style.width)) { v.style.transform = ''; v.style.width = ''; v.style.transformOrigin = ''; layGen++; } }
// a drag's glides: each category from where it was drawn to where it is, its size too when it is near (a stretch; far
// off, from its old middle), no fades. s: the scale the view is drawn at, the moves are measured on screen and made
// inside it. (playFlip, an edit's, takes the text's size for the view's and fades what changed size)
function winFlip(was, s) {
  const mode = motionMode(), dur = mode === 'full' ? 240 : mode === 'minimal' ? 160 : 0;
  if (!dur || !was) return;
  for (const el of document.querySelectorAll('#view .dcat')) {
    const a = was.get(flipKey(el)), b = el.getBoundingClientRect();
    if (!a || !b.width || !b.height || !a.width || !a.height) continue;
    if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) < 1.5 && Math.abs(a.width - b.width) + Math.abs(a.height - b.height) < 1.5) continue;
    const sx = a.width / b.width, sy = a.height / b.height, near = sx > 0.75 && sx < 1.34 && sy > 0.75 && sy < 1.34;
    const from = near ? 'translate(' + ((a.left - b.left) / s) + 'px, ' + ((a.top - b.top) / s) + 'px) scale(' + sx + ', ' + sy + ')' : 'translate(' + ((a.left + a.width / 2 - b.left - b.width / 2) / s) + 'px, ' + ((a.top + a.height / 2 - b.top - b.height / 2) / s) + 'px)';
    el.animate([{ transformOrigin: near ? '0 0' : '50% 50%', transform: from }, { transformOrigin: near ? '0 0' : '50% 50%', transform: 'none' }], { duration: dur, easing: EASE });
  }
}
// the drag is over 100 ms after its last move, as seen from a frame: moves still waiting behind a slow frame are
// delivered before a frame's callbacks, so they count (a plain timer fired between two slow frames, mid-drag, and the
// full fit froze the drag for up to a second under load). Then the full fit, what it changes gliding there (tiles that
// flow into other rows at the size it finds); a hidden window has no frames: fitted at once
let winLast = 0, winPrev = 0;
function armSettle() {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(() => {
    if (document.hidden) { cancelAnimationFrame(resizeRaf); resizeRaf = 0; refit(); return; }   // (its frame would run on show, after this fit)
    requestAnimationFrame(() => { if (performance.now() - winLast < 100) armSettle(); else winSettle(); });
  }, 100);
}
function winSettle() {
  const was = catRects(), v = $('view');
  // (the drag's glides still running end here, from where they are: the full fit reads the scroll area's height, which
  // counts them)
  if (v && wd) endGlides(v);
  clearTimeout(fitTimer); refit(); winFlip(was, 1);
  titleRest();
  if (nameFitQ) { cancelAnimationFrame(nameFitQ); nameFitQ = 0; }
  nameFit(); placeTabInd(true); drawRows();
}
window.addEventListener('resize', () => {
  layGen++; winPrev = winLast; winLast = performance.now();   // (the text's size: winFit's, in this frame; a drag keeps it and scales the view)
  armSettle();
  // (the names, the PC's in the title bar too, at the size drawn, in this frame: none cut for one)
  if (!resizeRaf) resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; winFit(); if (nameFitQ) { cancelAnimationFrame(nameFitQ); nameFitQ = 0; } nameFit(); placeTabInd(true); drawRows(); });   // (once a frame, after the size, not two layouts an event)
});
let resizeRaf = 0;

