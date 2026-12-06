// ---- tile sizes: its corner, the numbers in its settings, Ctrl+arrows ----
// a drawn tile: its category (k tiles to a row), a spot's width p (a gap included), and at(w, h): how tall in px the
// tile and all the category's tiles would be with this tile at w x h (the others as they are)
function tileGeo(tile) {
  const tg = tile && tile.parentElement; if (!tg || !tg.classList.contains('pk') || !tg._L) return null;
  const kids = tileKids(tg), j = kids.indexOf(tile); if (j < 0) return null;
  const k = +tg.style.getPropertyValue('--k') || 1, fs = rootFs(), g = 0.62 * fs * spOf($('view')), short = tg.classList.contains('shorts');
  const row = tg.closest('.lrow'), grNow = () => row && row.classList.contains('grow') && !short ? parseFloat(row.style.getPropertyValue('--gr')) || 0 : 0;
  const sz = kids.map(x => szOf(x, k)), nat = kids.map(x => natOf(x, short)), tr = tg.getBoundingClientRect(), p = (tr.width + g) / k;
  const at = (w, h) => { const s = sz.slice(); s[j] = { w, h, nl: sz[j].nl, f: w / k, auto: false, fx: true }; const L = placeTiles(floorSz(s, k, tr.width, g, fs, short), nat, k, g / fs, !short && fillEven(row)), q = L.pos[j], gr = grNow(); return { th: q.th * fs + q.h * gr, TH: L.TH * fs + L.H * gr, x: q.x, y: q.y, w: drawnW(q) }; };
  // (wmin: the minimum, in places)
  const min = (short ? 15 : TILE_MIN) * fs;   // (short tiles: 15rem, as floorSz and balancedK)
  return { tg, j, k, g, fs, tw: tr.width, p, at, r: tile.getBoundingClientRect(), s: sz[j], min, wmin: Math.min(k, (min + g) / p) };
}
const tileEl = cid => document.querySelector('#view .tile[data-cid="' + CSS.escape(cid) + '"]');
const pxW = (G, w) => Math.min(w, G.k) * G.p - G.g;
// the height (0.25 to H_MAX) at which f (rising with it) comes closest to the target (cur: the size it has, kept when it is
// already within half a pixel; lo, hi: looked for between these only, for an f that is not rising all the way)
function solveSize(f, target, cur, lo = 0.25, hi = H_MAX) {
  if (cur !== undefined && Math.abs(f(cur) - target) <= 0.5) return cur;
  if (f(lo) >= target) return lo;
  if (f(hi) <= target) return hi;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; }   // (to 0.0001 of a tile)
  return Math.abs(f(lo) - target) < Math.abs(f(hi) - target) ? lo : hi;
}
// where a category's column ends, and where the columns beside it end (Automatic: the categories that start level with
// it); a folded row has nothing beside it
const lastBottom = c => { const ks = [...c.children].filter(e => e.classList.contains('dcat') || e.classList.contains('lsub')); return ks.length ? ks[ks.length - 1].getBoundingClientRect().bottom : 0; };
function colEnds(blk) {
  const ln = blk.parentElement && blk.parentElement.classList.contains('lsub') && !blk.parentElement.classList.contains('fold') ? blk.parentElement : null;
  if (ln) {   // (side by side: its column's end as if it were the tallest of its line, level with the columns beside it and its mates)
    const E = colEnds(ln), under = E.own != null ? Math.max(0, E.own - ln.getBoundingClientRect().bottom) : 0;
    const own = blk.getBoundingClientRect().bottom + under, mates = [...ln.children].filter(e => e !== blk && e.classList.contains('dcat') && e.getClientRects().length).map(e => e.getBoundingClientRect().bottom + under), mm = mates.length ? Math.max(...mates) : -Infinity;
    return { own, cols: mates.concat(mates.length ? E.cols.filter(c => c >= mm - 0.5) : E.cols), row: E.row };   // (only ends past its tallest mate move its column: under it, that mate holds the end)
  }
  const col = blk.closest('.lcol'), cols = [];
  let own = null, row = null;
  if (col) {
    row = col.parentElement;
    if (!row.classList.contains('fold')) for (const c of row.children) if (c.classList.contains('lcol')) { const b = lastBottom(c); if (c === col) own = b; else if (b) cols.push(b); }
  } else {
    const r = blk.getBoundingClientRect(); own = r.bottom;
    for (const b of document.querySelectorAll('#view > .dcat')) if (b !== blk) { const q = b.getBoundingClientRect(); if (q.width && Math.abs(q.top - r.top) < 4) cols.push(q.bottom); }
  }
  return { own, cols, row };
}
const nearest = (xs, v, thr) => { let b = null; for (const x of xs) if (Math.abs(x - v) <= thr && (b === null || Math.abs(x - v) < Math.abs(b - v))) b = x; return b; };
const setTileSz = (t, w, h, k, hOnly) => { if (!hOnly) { delete t.dataset.w; t.dataset.f = String(Math.round(Math.min(1, w / k) * 1e4) / 1e4); t.dataset.fx = '1'; } else { delete t.dataset.f; delete t.dataset.fx; } if (h !== 1) t.dataset.h = h; else delete t.dataset.h; };   // (hOnly: an Auto tile whose height alone moves stays Auto, its row drawn as it is)
const fmtSz = n => String(Math.round(n * 100) / 100);
const r4 = n => Math.round(n * 1e4) / 1e4;
// the lines a size snapped to
const gdiv = [0, 1].map(() => { const d = document.createElement('div'); d.className = 'sguide'; document.body.appendChild(d); return d; });
let guideBox = null;   // the view's box, read when a drag starts (no layout read on every move)
function guides(lines) {
  if (!lines || !lines.length) { for (const d of gdiv) d.classList.remove('on'); return; }
  const vr = guideBox || sectionsEl.getBoundingClientRect();
  gdiv.forEach((d, i) => {
    const l = lines && lines[i]; d.classList.toggle('on', !!l); if (!l) return;
    if (l.x != null) Object.assign(d.style, { left: Math.round(l.x) + 'px', top: vr.top + 'px', width: '1px', height: vr.height + 'px' });
    else { const a = l.from != null ? l.from : vr.left, b = l.to != null ? l.to : vr.right; Object.assign(d.style, { left: a + 'px', top: Math.round(l.y) + 'px', width: (b - a) + 'px', height: '1px' }); }
  });
}
// while a handle is held: the view fitted again after each step of what it shows, as it will be when it is let go, so
// nothing moves at the release (fitted only then, a taller tile would push the rows under it off the window). The
// graphs are drawn again at the new size. rs.fit: the size found, which endHandle hands to the fit that follows the
// release
function liveFit() {
  autofit(true); updateView(true, true);
  rs.fit = fitNow();
}
// the corner's geometry read again after such a fit: the tile's box, its category's places, the other tiles' edges and
// the columns' ends are where the new text size put them. What it started from stays (its own size, in places of the
// row as it is now)
function cornerGeo(R) {
  const G = tileGeo(R.tile); if (!G) return;
  const c = G.k / R.k;
  Object.assign(R, { tg: G.tg, j: G.j, k: G.k, g: G.g, fs: G.fs, tw: G.tw, p: G.p, at: G.at, min: G.min, wmin: G.wmin, r: G.r });
  // (more or fewer tiles to a row now, an Auto tile's height counts in how many: its widths in the new places. Only a
  // share is so many places more or fewer; an Auto tile and one sized in places are what they were. All of them scaled,
  // an Auto tile pulled taller would be let go a third wide and set by hand. The width on screen: as the
  // tile is drawn now)
  if (Math.abs(c - 1) > 1e-9) { if (R.s.f) { R.s = Object.assign({}, R.s, { w: r4(R.s.f * G.k) }); R.w0 = r4(R.w0 * c); } R.w = R.aw = r4(G.s.w); }
  cornerEdges(R);
  const a0 = R.at(R.w0, R.h0); R.sx = a0.x; R.sy = a0.y;
  R.TH0 = R.at(R.w, R.h).TH;   // (the column's end was read with the size on screen)
}
// the edges a corner snaps to (the other tiles', not the ones after it in its category: they move with it), the box the
// guide lines are drawn in, the left edge of a tile drawn wider than placed, where its column and the ones beside end
function cornerEdges(R) {
  const xs = [], ys = [], kids = tileKids(R.tg), pos = R.tg._L ? R.tg._L.pos : [], tgL = R.tg.getBoundingClientRect().left;
  const after = new Set(kids.slice(R.j + 1));
  // (a row drawn wider, see fillRows, goes back to its placing once a size in it changes: its tiles' edges as placed)
  const placed = q => [tgL + q.x * R.p, tgL + q.x * R.p + pxW(R, q.w)];
  for (const t of document.querySelectorAll('#view .tile')) if (t !== R.tile && !after.has(t)) {
    const r = t.getBoundingClientRect(); if (!r.width) continue;
    const q = t.parentElement === R.tg ? pos[kids.indexOf(t)] : null;
    // (its right edge to the others' right edges, its bottom to their bottoms: an edge of the other kind is one gap
    // off, and snapping to one leaves two half rows a gap apart that read as one)
    xs.push((q && q.dw != null ? placed(q) : [r.left, r.right])[1]); ys.push(r.bottom);
  }
  xs.push(R.tg.getBoundingClientRect().right);
  guideBox = sectionsEl.getBoundingClientRect();
  // (this one drawn wider: it goes from where it is placed to its right edge as drawn, so the corner stays under the
  // pointer)
  const pd = pos[R.j];
  if (pd && pd.dw != null) { const r = R.r, left = placed(pd)[0]; R.r = { left, top: r.top, right: r.right, bottom: r.bottom, width: r.right - left, height: r.height }; }
  R.xs = xs; R.ys = ys; R.ends = colEnds(R.tile.closest('.dcat'));
  return pd;
}
// dragging the corner: its top-left stays, and the view is fitted again at each size it takes (liveFit). Its width snaps
// to 25, 33, 50, 67, 75 and 100% of its row and to the right edges of the other tiles, never under the minimum; its
// height to quarter rows, to the other tiles' bottoms and to the bottom of the columns beside it; Alt: any size
function startCorner(tile) {
  const G = tileGeo(tile); if (!G) return false;
  G.tile = tile;
  const pd = cornerEdges(G);
  const w0 = pd && pd.dw != null ? Math.min(G.k, Math.max(G.wmin, r4((G.r.width + G.g) / G.p))) : Math.min(pd ? pd.w : G.s.w, G.k), a0 = G.at(w0, G.s.h);   // (held to the minimum: from what it is drawn at)
  // (gx, gy: where the pointer took it, from its right and bottom edges; aw, ah: the size last drawn)
  Object.assign(rs, G, { kind: 'corner', kHold: G.k, tile, cid: tile.dataset.cid, w0, h0: G.s.h, w: G.s.w, h: G.s.h, aw: r4(G.s.w), ah: r4(G.s.h), th0: a0.th, TH0: a0.TH, sx: a0.x, sy: a0.y,
    gx: rs.x0 - (G.r.left + pxW(G, w0)), gy: rs.y0 - (G.r.top + a0.th) });
  return true;
}
function moveCorner(ev) {
  // (a size that changed: the view is fitted again, and where the pointer is in it now may be another size, a taller
  // tile makes everything smaller; a few rounds settle it, the last one draws the lines where things are)
  // (the view drawn again under it, new readings from the host: the tile held is no longer the one on screen, and a
  // geometry read from it now is all zeros; let go of, as Escape)
  if (!rs.tile.isConnected) { endHandle(true); return; }
  for (let i = 0; ; i++) {
    const R = rs, maxW = R.k, thr = 7, lines = [], seen = new Map(), at0 = R.at;
    R.at = (w, h) => { const key = w + '|' + h; if (!seen.has(key)) seen.set(key, at0(w, h)); return seen.get(key); };   // each size placed once per move
    try { moveCorner0(ev, R, maxW, thr, lines); } finally { R.at = at0; }
    if (!R.fitNext) break;
    R.fitNext = false;
    // (the side whose size did not change in this step keeps its place under the pointer through the fit: its grab
    // point follows where the fit put its edge, how far the pointer is past that edge stays. Left alone, the fit would
    // read as the pointer having gone along that side too: a tile pulled wider would get taller with it)
    const ex = ev.clientX - R.gx - R.r.right, ey = ev.clientY - R.gy - R.r.bottom, cw = R.cw, ch = R.ch;
    const fs0 = document.documentElement.style.fontSize, keep = Object.assign({}, R);
    liveFit(); cornerGeo(R);
    // (a fit that changes how many tiles go in its row: taken back while it is held, the text as it was; the fit comes once
    // it is let go; else the next step would read the pointer from a tile drawn far to the side)
    if (R.k !== keep.k) { document.documentElement.style.fontSize = fs0; layoutPass(); updateView(true, true); Object.assign(R, keep); cornerGeo(R); R.fit = keep.fit; R.fitHeld = true; refitLater = true; }   // (fitted once it is let go)
    if (!cw) R.gx = ev.clientX - R.r.right - ex;
    if (!ch) R.gy = ev.clientY - R.r.bottom - ey;
    if (i >= 3) break;
  }
}
function moveCorner0(ev, R, maxW, thr, lines) {
  R.last = { clientX: ev.clientX, clientY: ev.clientY };
  // a side the pointer hasn't moved along keeps its size as it is (a wide tile in a one-per-row category stays wide)
  const dx = ev.clientX - R.x0, dy = ev.clientY - R.y0, mx = Math.abs(dx) >= 3, my = Math.abs(dy) >= 3;
  // (by where the pointer is from the tile's left and top as they are now: the view may have been fitted since it was
  // taken, see moveCorner; with no fit since, the same as its first size plus how far the pointer went)
  let w = mx ? Math.min(maxW, Math.max(R.wmin, (ev.clientX - R.gx - R.r.left + R.g) / R.p)) : R.s.w, level = false;
  // the snap nearest to where the pointer is wins: one of the shares, another tile's edge, (height) a quarter row, a
  // column beside it ending level, which wins a near tie
  const best = cs => cs.reduce((a, c) => c && (!a || c[0] < a[0]) ? c : a, null);
  if (!ev.altKey && mx) {
    const us = PCTS.map(q => q / 100 * R.k).filter(u => u >= R.wmin - PE), wq = us.length ? us.reduce((a, u) => Math.abs(u - w) < Math.abs(a - w) ? u : a) : maxW;
    const at = R.r.left + pxW(R, w), nx = nearest(R.xs, at, thr), wx = nx === null ? null : (nx - R.r.left + R.g) / R.p;
    const c = best([[Math.abs(R.r.left + pxW(R, wq) - at), wq], wx !== null && wx >= R.wmin - PE && wx <= maxW + PE ? [Math.abs(nx - at), wx, { x: nx }] : null]);
    w = c[1]; if (c[2]) lines.push(c[2]);
  }
  if (w >= maxW - PE && R.s.w > maxW) w = R.s.w;   // (a wide tile held to the row's width keeps its own)
  const th = hh => R.at(w, hh).th, col = hh => R.ends.own + R.at(w, hh).TH - R.TH0;
  let h = my ? solveSize(th, ev.clientY - R.gy - R.r.top, R.h0) : R.h0;
  if (!ev.altKey && my) {
    const bottom = R.r.top + th(h), hq = Math.min(H_MAX, Math.max(0.25, Math.round(h * 4) / 4)), cs = [[Math.abs(R.r.top + th(hq) - bottom), hq]];
    const ny = nearest(R.ys, bottom, thr), hy = ny === null ? null : solveSize(th, ny - R.r.top);
    if (hy !== null && Math.abs(R.r.top + th(hy) - ny) < 0.6) cs.push([Math.abs(ny - bottom), hy, { y: ny }]);
    // level with a column beside it, when this tile sets where its column ends
    const E = R.ends;
    if (E.own !== null && E.cols.length && col(Math.min(H_MAX, h + 0.05)) - col(Math.max(0.25, h - 0.05)) > 0.5) {
      // (looked for a quarter row around where the pointer is: where a column ends does not rise all the way with this
      // tile's height, tiles move into the room it leaves, so the columns can be level at two heights)
      const c = nearest(E.cols, col(h), thr), hc = c === null ? null : solveSize(col, c, undefined, Math.max(0.25, h - 0.25), Math.min(H_MAX, h + 0.25));
      if (hc !== null && Math.abs(col(hc) - c) < 0.6 && Math.abs(th(hc) - th(h)) <= thr) {   // (its own bottom within reach of the pointer: else 2.5 px down could take it 27 px shorter)
        const rr = E.row ? E.row.getBoundingClientRect() : null; cs.push([Math.abs(c - col(h)) - 3, hc, { y: c, from: rr ? rr.left : null, to: rr ? rr.right : null }, true]); }
    }
    const c = best(cs);
    h = c[1]; if (c[2]) lines.push(c[2]); level = !!c[3];
  }
  // it keeps its place under the pointer: growing into the room the next tiles take, or shrinking into a hole further
  // up, would move it away; it goes as far as it can where it is (a size typed in its settings can move it)
  const stays = (ww, hh) => { const a = R.at(ww, hh); return Math.abs(a.x - R.sx) < PE && Math.abs(a.y - R.sy) < PE; };
  const edge = (a, b, ok) => { let lo = a, hi = b; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return a < b ? Math.floor(lo * 1e4) / 1e4 : Math.ceil(lo * 1e4) / 1e4; };
  let full = false;
  if (!stays(w, h)) {
    full = true;
    if (stays(w, R.h0)) h = edge(R.h0, h, hh => stays(w, hh));
    else if (stays(R.s.w, h)) w = edge(R.s.w, w, ww => stays(ww, h));
    else { w = R.s.w; h = R.h0; }
  }
  R.w = r4(w); R.h = r4(h);
  setTileSz(R.tile, R.w, R.h, R.k, R.s.auto && Math.abs(R.w - R.s.w) <= 1e-4);
  if (R.w !== R.aw || R.h !== R.ah) { R.cw = R.w !== R.aw; R.ch = R.h !== R.ah; R.aw = R.w; R.ah = R.h; R.fitNext = true; }   // (drawn by the fit that follows: moveCorner; cw, ch: which side changed)
  guides(lines);
  if (sel === R.cid) for (const [k, v] of [['f', Math.round(R.w / R.k * 1000) / 10], ['h', R.h]]) { const b = document.querySelector('#insp input[data-sz="' + k + '"]'); if (b) b.value = v; }
  pill(pctTxt(R.w / R.k) + ' x ' + fmtSz(R.h) + ' rows' + (level ? ', level with the column beside it' : '') + (full ? ', as far as it goes in its place' : ''), ev.clientX + 14, ev.clientY + 10);
}
// the numbers in a tile's settings: its width as a % of its row, its height in rows
function sizeInput(cid, which, v) {
  if (nudge) flushNudge();   // (a Ctrl+arrow just before: its side counts)
  const z = cellSize(cid), fq = 'input[data-sz="' + which + '"]', fc = which === 'f' ? 'cf' : 'ch';
  if (!isFinite(v) || v <= 0) { renderInsp(); szFlash(fq, NaN, fc); return; }
  szFlash(fq, v, fc);
  if (which === 'f') {
    const q = PCTS.find(x => Math.abs(x - v) < 0.5), G = tileGeo(tileEl(cid)), drawn = u => !G || u >= 1 - PE || Math.abs(G.at(u * G.k, z.h).w - u * G.k) <= 0.012 * G.k;
    let f = Math.min(1, (q || v) / 100); if (!drawn(f)) f = PCTS.map(x => x / 100).find(u => u > f && drawn(u)) || 1;   // (under the minimum: the smallest share it is drawn at, so the field says what is drawn)
    mutate(() => setShare(cid, f, z.h));   // (a typed 33 or 67: the third its chip gives)
  }
  else if (which === 'h') mutate(() => z.f ? setShare(cid, z.f, v, undefined, z.fx) : setSize(cid, z.w, v));
}
// a typed size the rules changed (junk, over 100, a width that can't be drawn, near a chip): the field and the chip it
// became light up in the edit colour and fade, about 0.6 s (Minimal and Off: held, no fade). Kept as
// typed: nothing. Read once the panel is drawn again with what was set
function szFlash(q, typed, chips) {
  setTimeout(() => {
    const i = document.querySelector('#insp ' + q); if (!i) return;
    const now = parseFloat(i.value);
    if (isFinite(typed) && isFinite(now) && Math.abs(now - typed) < 0.05) return;
    const go = el => { el.classList.remove('szfl'); void el.offsetWidth; el.classList.add('szfl'); clearTimeout(el._szfl); el._szfl = setTimeout(() => el.classList.remove('szfl'), spdMs(650)); };
    go(i);
    if (chips && isFinite(now)) { const c = [...document.querySelectorAll('#insp [data-lay="' + chips + '"] button[data-v]')].find(b => Math.abs(parseFloat(b.dataset.v) - now) < 0.06); if (c) go(c); }
  }, 90);
}
// Ctrl+arrows: 1% of its row wider or narrower, a pixel taller or shorter; with Shift the next share (25, 33, 50, 67,
// 75, 100%) or quarter row. Shown at once on its
// category only; kept (one undo step, the view fitted again) once the keys rest, so a held key never queues redraws
let nudge = null, nudgeT = 0;
function flushNudge() {
  clearTimeout(nudgeT);
  const n = nudge; nudge = null; lpill.classList.remove('on');
  if (!n || !S.L.cells[n.cid]) return;
  keyLayout(() => mutate(() => nudgeSet(n)));
  const inSz = !!(document.activeElement && document.activeElement.matches && document.activeElement.matches('#insp input[data-sz]'));   // (pressed in a size field: the redraw gave it back its focus, it keeps it)
  const e = tileEl(n.cid); if (e && n.cid === sel && !inSz) e.focus({ preventScroll: true });
}
// the pending nudge in as its own, earlier undo step, with no redraw (the tile already shows it): a setting changed,
// the first key typed in a field or a curve point pressed right after Ctrl+arrows takes the step after it (a redraw
// there would rebuild the field being typed in, or the point under the press)
function nudgeQuiet() {
  if (!nudge) return;
  clearTimeout(nudgeT); const n = nudge; nudge = null; lpill.classList.remove('on');
  if (!S.L.cells[n.cid]) return;
  const before = snapOf(); nudgeSet(n); tidyViews(S.L);
  if (snapOf() !== before) { pushUndo(before); saveState(); syncUndo(); syncSaves(); }
}
// (a height step alone: a share keeps its share and whether it was set by hand, so a row drawn wider stays so)
function nudgeSet(n) { const z = cellSize(n.cid); if (!n.wd && z.f) setShare(n.cid, z.f, n.h, n.tol, z.fx); else setSize(n.cid, n.w, n.h, n.tol, n.wk ? n.k : undefined); }
function nudgeSize(cid, dx, dy, quarter) {
  if (nudge && nudge.cid !== cid) flushNudge();
  const t = tileEl(cid), G = tileGeo(t); if (!G) return;
  const z = nudge && nudge.cid === cid ? { w: nudge.w, h: nudge.h } : { w: G.s.w, h: G.s.h };   // (its own width, not the row's, so a height step keeps a wide tile wide; drawn within k below)
  const pd = (!nudge || nudge.cid !== cid) && G.tg._L ? G.tg._L.pos[G.j] : null;   // (drawn wider, or held to the minimum: a width step goes from what you see)
  const q = (v, d) => (d > 0 ? Math.floor(v * 4 + PE) + 1 : Math.ceil(v * 4 - PE) - 1) / 4, w0 = Math.min(dx && pd ? r4(drawnW(pd)) : z.w, G.k), lim = (v, mx) => r4(Math.min(mx, Math.max(0.25, v)));
  const us = PCTS.map(p => p / 100 * G.k), next = (v, d) => d > 0 ? (us.find(u => u > v + 1e-3) || G.k) : ([...us].reverse().find(u => u < v - 1e-3) || G.wmin);
  // (only the side the arrow moves changes)
  const w = !dx ? z.w : r4(Math.min(G.k, Math.max(G.wmin, quarter ? next(w0, dx) : w0 + dx * G.k / 100)));
  const h = !dy ? z.h : lim(quarter ? q(z.h, dy) : solveSize(hh => G.at(w0, hh).th, G.at(w0, z.h).th + dy, z.h), H_MAX);
  const wd = !!dx || !!(nudge && nudge.cid === cid && nudge.wd);   // (the width stepped at all: else its share and 'set by hand' stay as they were)
  nudge = { cid, w, h, k: G.k, tol: quarter ? SNAPQ : snapAt(G), wk: !!G.s.f || !!dx || !!(nudge && nudge.cid === cid && nudge.wk), wd };   // (wk: its width set: kept as a share)
  // (its neighbours glide to where the new size puts them, from where they are seen, as with the size buttons; a held
  // key carries on mid-glide)
  const nb = motionMode() !== 'off' ? tileKids(G.tg).filter(x => x !== t).map(x => [x, x.getBoundingClientRect()]) : null;
  if (nb) for (const [x] of nb) for (const an of x.getAnimations()) if (an.id === 'nudge') an.cancel();
  setTileSz(t, Math.min(w, G.k), h, G.k, G.s.auto && !wd); packTg(G.tg, G.k); tileFit(G.tg, G.tw, G.k, G.g, G.fs);
  if (nb) for (const [x, a] of nb) { const b = x.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > 1) x.animate([{ transform: 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: motionOn() ? 240 : 180, easing: EASE, id: 'nudge' }); }
  const r = t.getBoundingClientRect(), say = pctTxt(Math.min(w, G.k) / G.k) + ' x ' + fmtSz(h) + ' rows';
  pill(say, r.right + 6, r.bottom + 6); live.textContent = say;
  clearTimeout(nudgeT);
  nudgeT = setTimeout(function later() { if (rs || dragPt || (drag && drag.started)) { nudgeT = setTimeout(later, 350); return; } flushNudge(); }, 350);   // (not under a drag: the redraw would leave it on the old tiles)
}
// a category: every tile one width or height; Line up the bottom: its tiles taller or shorter, all by the same factor, just
// enough that its column ends level with the tallest one beside it
function catSizeInput(id, which, v) {
  const cat = catById(id); if (!cat || !isFinite(v) || v <= 0) { renderInsp(); return; }
  const q = which === 'f' ? PCTS.find(x => Math.abs(x - v) < 0.5) : null;
  mutate(() => { for (const c of cellsOf(cat)) { const z = cellSize(c); if (which === 'f') setShare(c, (q || v) / 100, z.h); else if (z.f) setShare(c, z.f, v, undefined, z.fx); else setSize(c, z.w, v); } });
}
function fitRow(id) {
  const blk = document.querySelector('#view .blk[data-cat="' + CSS.escape(id) + '"]'), tg = blk && blk.querySelector('.tg.pk'), tiles = tg ? tileKids(tg) : [];
  const E = blk ? colEnds(blk) : null, G = tiles.length ? tileGeo(tiles[0]) : null;
  if (!G || !E.cols.length) { toast('Nothing beside it to line up with'); return; }
  const short = tg.classList.contains('shorts'), target = Math.max(...E.cols), base = tiles.map(x => szOf(x, G.k)), nat = tiles.map(x => natOf(x, short));
  const row = tg.closest('.lrow'), gr = row && row.classList.contains('grow') && !short ? parseFloat(row.style.getPropertyValue('--gr')) || 0 : 0;
  const hs = f => base.map(s => r4(Math.min(H_MAX, Math.max(0.25, s.h * f))));
  const TH = f => { const h = hs(f), L = placeTiles(floorSz(base.map((s, i) => Object.assign({}, s, { h: h[i] })), G.k, G.tw, G.g, G.fs, short), nat, G.k, G.g / G.fs, !short && fillEven(row)); return L.TH * G.fs + L.H * gr; };
  const TH1 = TH(1), end = f => E.own + TH(f) - TH1;
  let lo = 0.125, hi = 8;
  for (let i = 0; i < 24; i++) { const m = Math.sqrt(lo * hi); if (end(m) < target) lo = m; else hi = m; }
  const f = Math.abs(end(lo) - target) < Math.abs(end(hi) - target) ? lo : hi, miss = Math.round(Math.abs(end(f) - target)), h = hs(f);
  mutate(() => tiles.forEach((t, i) => base[i].f ? setShare(t.dataset.cid, base[i].f, h[i], undefined, base[i].fx) : setSize(t.dataset.cid, base[i].w, h[i])), miss > 1 ? 'As close as it gets: ' + miss + ' px off. A tile stays 0.25 to ' + H_MAX + ' rows tall' : 'Its column now ends level with the tallest beside it');
}
function startHandle(ev, el) {
  const v = stored(S.screen);
  rs = { el, x0: ev.clientX, y0: ev.clientY, moved: false, pid: ev.pointerId, fit0: fitNow() };   // (fit0: the size the view has now, for the step back and for a way out that changes nothing)
  if (el.classList.contains('corner')) { if (!startCorner(el.closest('.tile'))) { rs = null; return; } }
  else {
    const rowEl = el.closest('.lrow'), ri = +rowEl.dataset.r, row = v && v.rows && v.rows[ri];
    if (!row) { rs = null; return; }
    if (el.classList.contains('ldiv')) {
      const base = widthsNow(ri, row.cols), cols = [...rowEl.children].filter(c => c.classList.contains('lcol'));
      const W = cols.reduce((a, c) => a + c.getBoundingClientRect().width, 0), T = base.reduce((a, b) => a + b, 0), fixed = row.cols.every(c => c.w);
      const fbase = fixed || rowEl.classList.contains('fold') || !W || cols.length !== base.length ? base : cols.map(c => c.getBoundingClientRect().width / W * T);   // (a row that follows its content: from where its line is drawn, the first step lands on the twelfth under the pointer)
      const mt = minTwelfths(ri);
      Object.assign(rs, { kind: 'split', rowEl, ri, k: +el.dataset.k, base, fbase, mins: mt && mt.length === base.length ? mt.map(x => Math.ceil(x * T / 12 - 1e-6)) : base.map(() => 1), w: base.slice(), T, unit: W / T, fixed, auto0: rowEl.dataset.auto, cols0: rowEl.style.getPropertyValue('--cols') });
    } else { const h0 = row.h || fillAll(S.screen) ? 1 : 0; Object.assign(rs, { kind: 'rowh', ri, h0, h: h0 }); }
  }
  el.classList.add('on');
}
function moveHandle(ev) {
  if (!rs) return;
  if (!rs.moved && Math.hypot(ev.clientX - rs.x0, ev.clientY - rs.y0) < 3) return;
  if (!rs.moved) { rs.moved = true; syncDrawers(); }   // (the settings go while it is held: drawerOpen; every way out of endHandle draws them again)
  if (rs.kind === 'split') {
    const k = rs.k, pair = rs.base[k] + rs.base[k + 1], lo = rs.mins[k], hi = pair - rs.mins[k + 1];
    const a = hi < lo || (!rs.fixed && Math.abs(ev.clientX - rs.x0) < rs.unit / 2) ? rs.base[k] : Math.max(lo, Math.min(hi, Math.round(rs.fbase[k] + (ev.clientX - rs.x0) / rs.unit))), b = pair - a;   // (a row that follows its content: under half a twelfth is a wiggle, it stays so; each side at its narrowest at least)
    rs.w = rs.base.slice(); rs.w[k] = a; rs.w[k + 1] = b;
    // (laid out again only when the split changed, not every move; back where it was, a row that follows its
    // content stays so)
    if (rs.lastA !== a) {
      rs.lastA = a;
      if (a === rs.base[k] && !rs.fixed) { if (rs.auto0 !== undefined) rs.rowEl.dataset.auto = rs.auto0; if (rs.cols0) rs.rowEl.style.setProperty('--cols', rs.cols0); else rs.rowEl.style.removeProperty('--cols'); }
      else { delete rs.rowEl.dataset.auto; rs.rowEl.dataset.w = rs.w.join(','); rs.rowEl.style.setProperty('--cols', colTracks(rs.w.map(w => ({ w })))); }
      liveFit();
    }
    pill(pctTxt(a / rs.T) + ' | ' + pctTxt(b / rs.T), ev.clientX, ev.clientY - 36);   // (in %, as the settings)
  } else if (rs.kind === 'rowh') {
    const dy = ev.clientY - rs.y0;
    rs.h = dy > 18 ? 1 : dy < -18 ? 0 : rs.h0;
    const rowEl = document.querySelector('#view .lrow[data-r="' + rs.ri + '"]');
    if (rowEl && rs.lastH !== rs.h) { rs.lastH = rs.h; if (rs.h) rowEl.dataset.fill = '1'; else delete rowEl.dataset.fill; liveFit(); }
    pill(heightTxt(rs.h), ev.clientX, ev.clientY - 36);
  } else moveCorner(ev);
}
function endHandle(cancel) {
  if (!rs) return;
  const h = rs; rs = null;
  if (refitLater) { refitLater = false; setTimeout(refit, 0); }
  if (viewLater) { viewLater = false; setTimeout(() => renderView(false), 0); }
  lpill.classList.remove('on'); h.el.classList.remove('on'); guides();
  justDragged = true; setTimeout(() => { justDragged = false; }, 0);
  if (!h.moved) return;
  // (the view was fitted while it was held, liveFit: a way out that changes nothing puts back the very size it had
  // before; a change keeps that size in its step back, and the fit that follows takes the size found while it was
  // held, so nothing moves as it is let go)
  const asWas = () => { fitPin = h.fit ? h.fit0 : null; flipNext = true; renderView(false); renderInsp(); fitPin = null; };
  if (cancel) { asWas(); return; }   // (Escape: it glides back from the preview)
  const before = snapOf();
  if (h.kind === 'split' && !h.fixed && h.w.every((w, i) => w === h.base[i])) { asWas(); return; }   // (a content row left where it was: no step; it glides back)
  if (h.fit) { fitWas = h.fit0; fitPin = h.fit; }
  try {
    if (h.kind === 'split') mutate(() => { const row = stored(S.screen).rows[h.ri]; row.cols.forEach((c, i) => { c.w = h.w[i]; }); });
    else if (h.kind === 'rowh') mutate(() => { const row = stored(S.screen).rows[h.ri]; rowFill(S.screen, row, !!h.h); });
    else if (h.s.f && Math.abs(h.w - h.s.w) <= 1e-4) mutate(() => setShare(h.cid, h.s.f, h.h, snapAt(h), h.s.fx));   // (a height alone: its share and 'set by hand' as they were)
    else mutate(() => setSize(h.cid, h.w, h.h, snapAt(h), h.s.f || Math.abs(h.w - h.s.w) > 1e-4 ? h.k : undefined));   // (its width as it was: a normal tile stays one)
  } finally { fitWas = null; fitPin = null; }
  if (snapOf() === before) asWas();   // back where it started: draw it as it was (gliding)
  else if (h.fit && fitOkNow && sectionsEl.scrollHeight > sectionsEl.clientHeight) refit();   // (the size found while it was held is a hair too large for the view as kept: fitted again)
}
const rsOwn = ev => !rs || rs.pid == null || ev.pointerId === rs.pid;   // (only the pointer that started it)
document.addEventListener('pointermove', ev => { if (rsOwn(ev)) moveHandle(ev); });
document.addEventListener('pointerup', ev => { if (swallowUp(ev)) return; if (rsOwn(ev)) endHandle(false); });
document.addEventListener('pointercancel', ev => { if (rsOwn(ev)) endHandle(true); });
function handleDblclick(el) {
  if (el.classList.contains('corner')) { mutate(() => setSize(el.closest('.tile').dataset.cid, 1, 1)); return; }
  const v = stored(S.screen), ri = +el.closest('.lrow').dataset.r, row = v && v.rows && v.rows[ri]; if (!row) return;
  if (el.classList.contains('ldiv')) mutate(() => { for (const c of row.cols) delete c.w; });
  else mutate(() => rowFill(S.screen, row, false));
}

