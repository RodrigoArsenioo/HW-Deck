// ---------- drag and drop (edit mode, any view): pointer events, one path for mouse, pen and touch ----------
let drag = null, justDragged = false;
// a drag or a handle let go with Escape: the release of its button still to come is no click
let cancelPid = null;
const swallowUp = ev => { if (cancelPid == null || ev.pointerId !== cancelPid) return false; cancelPid = null; justDragged = true; setTimeout(() => { justDragged = false; }, 0); return true; };
document.addEventListener('pointerdown', () => { cancelPid = null; }, true);   // (a release that never came: the next press starts clean)
document.addEventListener('pointercancel', ev => { if (ev.pointerId === cancelPid) cancelPid = null; });
// a press that starts a drag lets a settings field go first: what was typed there is applied (its change), not lost
// a field you typed in (not one the page wrote) that applies on its change: a size, a category's name
document.addEventListener('input', e => { if (e.target && e.target.closest && e.target.closest('#insp')) e.target._typed = true; }, true);
document.addEventListener('change', e => { if (e.target) e.target._typed = false; }, true);
document.addEventListener('focusout', e => { if (e.target) e.target._typed = false; }, true);   // (typed back or reverted: no change, nothing pending)
function blurInsp() { const a = document.activeElement; if (a && a.closest && a.closest('#insp')) a.blur(); }
function startDrag(ev, kind, data, label, val) {
  if (drag && drag.ghost) drag.ghost.remove();   // (a drag a new press replaces leaves nothing behind)
  drag = { kind, data, x0: ev.clientX, y0: ev.clientY, started: false, label, val, target: null, pid: ev.pointerId };
}
const dragOwn = ev => !drag || drag.pid == null || ev.pointerId === drag.pid;   // (only the pointer that started it moves or drops it)
function beginDrag() {
  drag.started = true;
  if (drag.kind !== 'cat') app.classList.add('dragging');   // the "+ New category" drop zone shows up
  // a drawer the drag didn't start on goes at once (one still sliding shut would hide where it drops)
  // and a reading dragged out of Storage sends Storage away, so every spot in the view can take it (pinned: back after)
  for (const d of [DR.L, DR.R]) { const r = d.el.getBoundingClientRect(); if ((d === DR.L && drag.kind === 'row') || !d.el.classList.contains('open') || drag.x0 < r.left || drag.x0 > r.right || drag.y0 < r.top || drag.y0 > r.bottom) { clearTimeout(d.t); d.hover = false; } }
  syncDrawers();
  const gh = document.createElement('div'); gh.className = 'ghost';
  gh.innerHTML = '<span>' + esc(drag.label) + '</span>' + (drag.val ? '<span class="val">' + esc(drag.val) + '</span>' : '');
  document.body.appendChild(gh); drag.ghost = gh;
  if (drag.kind === 'cell') { const el = document.querySelector('#view .dc[data-cid="' + drag.data + '"]'); if (el) el.classList.add('dragging'); }
  if (drag.kind === 'cat') {
    for (const el of document.querySelectorAll('#view .dcat[data-cat="' + drag.data + '"]')) el.style.opacity = '0.4';
    // the arrangement it is dropped into: your own, or the Automatic one as it is on screen (made yours by an edge drop)
    drag.auto = !isCustom(S.screen); drag.rows = rowsNow();
    gh.classList.add('g2'); gh.insertAdjacentHTML('beforeend', '<span class="gs"></span>');
  }
  requestAnimationFrame(autoScroll);
}
function moveDrag(ev) {
  if (!drag) return;
  if (!drag.started) { if (Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 5) return; beginDrag(); }
  drag.ghost.style.left = ev.clientX + 'px'; drag.ghost.style.top = ev.clientY + 'px';
  drag.px = ev.clientX; drag.py = ev.clientY;
  hitTest(ev.clientX, ev.clientY);
}
function vrect(el) { const r = el.getBoundingClientRect(), v = sectionsEl.getBoundingClientRect(); return { x: r.left - v.left + sectionsEl.scrollLeft, y: r.top - v.top + sectionsEl.scrollTop, w: r.width, h: r.height }; }
function showMark(x, y, w, h) { Object.assign(dropmark.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); }
function hitTest(x, y) {
  const prev = drag.target;
  drag.target = null; dropmark.style.display = 'none'; dropmark.className = 'dropmark';
  const nc = $('newcat'); nc.classList.remove('over');
  if (drag.kind === 'cat') { const g0 = drag.ghost && drag.ghost.querySelector('.gs'); if (g0) { setText(g0, ''); g0.classList.remove('no'); } }   // (nowhere to drop: no 'Swap with' left from before)
  const vr = sectionsEl.getBoundingClientRect();
  if (x < vr.left || x > vr.right || y < vr.top || y > vr.bottom) return;
  const over = document.elementFromPoint(x, y);
  if (over && over.closest('.storage.open, .insp.open')) return;   // over an open drawer: letting go there drops nothing (one sliding shut doesn't count)
  const cats = [...document.querySelectorAll('#view .dcat')];
  if (drag.kind === 'cat') {
    const t = catTarget(x, y, prev);
    drag.target = t;
    if (!t) dropmark.style.display = 'none';
    const gs = drag.ghost && drag.ghost.querySelector('.gs');
    if (gs) { setText(gs, t ? t.txt : ''); gs.classList.toggle('no', !!t && t.zone === 'full'); }
    return;
  }
  let under = document.elementsFromPoint(x, y).find(e => !e.closest('.toast')) || null;   // (a toast over '+ New category' must not take the drop: what is under it counts)
  if (!under) return;
  if (under.closest('#newcat')) {
    // (a cell under the zone, the bottom row of a fitted view: it wins, every cell stays a place to drop)
    const beneath = document.elementsFromPoint(x, y).find(e => !e.closest('#newcat') && e.closest('#view .dc'));
    if (!beneath) { nc.classList.add('over'); drag.target = { newcat: true }; return; }
    under = beneath;
  }
  let catEl = under.closest('#view .dcat');
  if (!catEl) {   // in a gap: the nearest category above the pointer in the same column
    let best = null, bd = Infinity;
    for (const c of cats) { const r = c.getBoundingClientRect(); if (r.top > y) continue; const d = Math.abs(x - Math.max(r.left, Math.min(x, r.right))) * 3 + (y - r.bottom > 0 ? y - r.bottom : 0); if (d < bd) { bd = d; best = c; } }
    catEl = best; if (!catEl) return;
  }
  const catId = catEl.dataset.cat, cat = S.L.cats.find(c => c.id === catId);
  if (!cat) return;
  // where it lands is "before this cell" (null: at the end); the view draws the lead first, so "before the lead" means
  // the front of the rest
  const lead = catLook(catId).lead, front = cat.cells.find(id => S.L.cells[id] && id !== lead && !(drag.kind === 'cell' && id === drag.data)) || null;
  if (catEl.classList.contains('collapsed') || under.closest('.dch, .ghdr')) {
    // on the header: first, where the mark is; on a folded category: last
    drag.target = { cat: catId, before: catEl.classList.contains('collapsed') ? null : front };
    // (a lead, drawn first: the cell lands after it, so the mark goes there)
    const le = !catEl.classList.contains('collapsed') && lead && !(drag.kind === 'cell' && drag.data === lead) && S.L.cells[lead] && document.querySelector('#view .dcat[data-cat="' + catId + '"] .dc[data-cid="' + lead + '"]');
    if (le) { markAt(le, true); return; }
    // (Grid's "continued" header, in the second table: the mark goes under the category's own header, where it lands)
    const hdr = catEl.classList.contains('cont') ? document.querySelector('#view .dcat[data-cat="' + catId + '"]:not(.cont)') || catEl : catEl;
    const rr = vrect(hdr.querySelector('.dch, .ghdr')); showMark(rr.x, rr.y + rr.h, rr.w, 3); return;
  }
  const drawn = [...document.querySelectorAll('#view .dcat[data-cat="' + catId + '"] .dc')], cells = drawn.filter(el => !(drag.kind === 'cell' && el.dataset.cid === drag.data));
  if (!cells.length) {
    drag.target = { cat: catId, before: null };
    const g = catEl.querySelector('.dgrid') || catEl.querySelector('.ghdr'); const rr = vrect(g);
    showMark(rr.x + 2, rr.y + rr.h - 3, Math.max(rr.w - 4, 40), 3); return;
  }
  // the nearest cell, then before or after it: by side in a grid of tiles, by half in a list (Overview, Grid)
  let best = null, bd = Infinity;
  for (const el of cells) {
    const r = el.getBoundingClientRect();
    const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0, dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    const d = dx * dx + dy * dy * 4; if (d < bd) { bd = d; best = { el, r }; }
  }
  const vertical = !best.el.classList.contains('tile') && !best.el.classList.contains('bcell');   // tiles and band cells sit side by side
  const after = vertical ? y > best.r.top + best.r.height / 2 : x > best.r.left + best.r.width / 2;
  const vis = cells.map(el => el.dataset.cid);
  let before = vis[vis.indexOf(best.el.dataset.cid) + (after ? 1 : 0)] || null, mk = best.el, ma = after;
  // (the mark at the left of a New row tile, the start of its row: the dropped one starts the row, it takes the New row)
  const nl = S.screen === 'tiles' && !ma && !!before && before === mk.dataset.cid && !!cellLook(before, 'tiles').nl;
  // (tiles: packing puts a tile in the first spot it fits, which can be a hole higher up: the place that puts it
  // beside the mark)
  let off = null;
  if (!vertical && !nl && best.el.classList.contains('tile')) { const pb = packedBefore(catEl, cells, mk, ma, before); before = pb.before; if (pb.off) off = pb; }
  // (no place puts it beside the mark: the row there is full. The line goes where it lands instead: before or after
  // the tile it ends beside, under the one above it on a row of its own. Where it lands is the place it has: nothing
  // to drop on, no line)
  // (before the lead, drawn first: it lands after the lead, so the mark goes there)
  let led = false;
  if (before && before === lead) { before = front; led = true; const le = cells.find(el => el.dataset.cid === lead); if (le) { mk = le; ma = true; } }
  if (off) {
    // (the place it has: let go there it is selected, as a cell let go where it was is; only the line is left out)
    const ix = drag.kind === 'cell' ? drawn.findIndex(el => el.dataset.cid === drag.data) : -1;
    drag.target = { cat: catId, before };
    if (ix >= 0 && ((drawn[ix + 1] && drawn[ix + 1].dataset.cid) || null) === before) return;
    if (!led) {
      const be = before ? cells.find(el => el.dataset.cid === before) : null;
      if (off.to && (off.under || off.over)) { const rr = vrect(off.to); showMark(rr.x, off.under ? rr.y + rr.h + 3 : rr.y - 6, rr.w, 3); }
      else if (off.to) markAt(off.to, off.after);
      else if (be) markAt(be, false);
      else { const rr = vrect(catEl.querySelector('.dgrid') || catEl); showMark(rr.x + 2, rr.y + rr.h - 3, Math.max(rr.w - 4, 40), 3); }
      return;
    }
  }
  drag.target = { cat: catId, before, nl: nl || undefined };
  markAt(mk, ma);
}
// the "before" a tile dropped beside mk (after it: ma) needs for packing to put it there: the one asked first, else the
// nearest that does (the tiles as drawn; the dropped one at its own size, a reading 1 x 1). No place puts it there (the
// row beside the mark is full): off, the place asked, and the tile it ends beside when dropped at it (to: before it,
// after: on its right; on a row of its own, under: below it, over: above it; none: nothing touches it)
function packedBefore(catEl, cells, mk, ma, def) {
  const tg = catEl.querySelector('.tg'); if (!tg) return { before: def };
  const k = +tg.style.getPropertyValue('--k') || 1, vis = cells.map(el => el.dataset.cid), m = vis.indexOf(mk.dataset.cid), src = drag && drag.kind === 'cell' ? document.querySelector('#view .tile[data-cid="' + drag.data + '"]') : null;
  if (m < 0) return { before: def };
  const sz = cells.map(el => szOf(el, k)), me = src ? Object.assign(szOf(src, k), { nl: false }) : { w: 1, h: 1, nl: false, f: 0, fx: false, auto: true };
  const lay = i => { const s = sz.slice(); s.splice(i, 0, me); return packTiles(s, k).pos; }, eq = (a, b) => Math.abs(a - b) < 1e-6;
  const okAt = i => { const pos = lay(i), z = pos[i], q = pos[m + (m >= i ? 1 : 0)]; return eq(z.y, q.y) && eq(ma ? z.x : z.x + z.w, ma ? q.x + q.w : q.x); };
  const d0 = def ? vis.indexOf(def) : vis.length; if (d0 < 0 || okAt(d0)) return { before: def };
  let best = null;
  for (let i = 0; i <= vis.length; i++) if (okAt(i) && (best === null || Math.abs(i - d0) < Math.abs(best - d0))) best = i;
  if (best !== null) return { before: vis[best] || null };
  const pos = lay(d0), z = pos[d0], find = f => { for (let j = 0; j < pos.length; j++) if (j !== d0 && f(pos[j])) return cells[j - (j > d0 ? 1 : 0)]; return null; };
  const right = find(q => eq(q.y, z.y) && eq(q.x, z.x + z.w)), left = right ? null : find(q => eq(q.y, z.y) && eq(q.x + q.w, z.x));
  const side = right || left, span = q => q.x < z.x + z.w - PE && q.x + q.w > z.x + PE;
  const above = side ? null : find(q => eq(q.y + q.h, z.y) && span(q)), below = side || above ? null : find(q => eq(q.y, z.y + z.h) && span(q));
  return { before: def, off: true, to: side || above || below, after: !!left, under: !!above, over: !!below };
}
// the drop mark before or after a cell, as the cells sit: side by side (tiles, band cells) or one under another
function markAt(el, after) {
  const vertical = !el.classList.contains('tile') && !el.classList.contains('bcell'), rr = vrect(el.tagName === 'TR' ? el.children[0] : el);
  if (vertical) { const w = el.tagName === 'TR' ? vrect(el.closest('table')).w : rr.w; showMark(rr.x, after ? rr.y + rr.h - 1 : rr.y - 2, w, 3); }
  else showMark(after ? rr.x + rr.w + 3 : rr.x - 6, rr.y, 3, rr.h);
}
function endDrag(cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  if (refitLater) { refitLater = false; setTimeout(refit, 0); }
  if (viewLater) { viewLater = false; setTimeout(() => renderView(false), 0); }
  dropmark.style.display = 'none'; app.classList.remove('dragging');
  if (d.ghost) { if (d.kind === 'cell' || d.kind === 'cat') flipFrom = { kind: d.kind, id: d.data, r: d.ghost.getBoundingClientRect(), t: performance.now() }; d.ghost.remove(); }
  // (a cell let go on a place: its settings come out once, in the mutate below, after the selection has moved to it.
  // Synced here first they would come out for the cell selected before and sweep across the view)
  if (!(d.started && !cancel && d.kind === 'cell' && d.target && catOf(d.data))) syncDrawers();
  $('newcat').classList.remove('over');
  for (const el of document.querySelectorAll('#view .dragging')) el.classList.remove('dragging');
  for (const el of document.querySelectorAll('#view .dcat')) el.style.opacity = '';
  if (cancel && d.started && flipFrom && S.edit) { flipNext = true; renderView(false); }   // (let go of with Escape: back from the ghost to its place, as a drop glides)
  if (!d.started || cancel) return;
  justDragged = true; setTimeout(() => { justDragged = false; }, 0);
  const t = d.target; if (!t) return;
  if (d.kind === 'cell' && !catOf(d.data)) return;   // removed while it was dragged
  if (d.kind === 'cat' && !S.L.cats.some(c => c.id === d.data)) return;
  if (d.kind === 'cat') dropCat(d);
  else if (d.kind === 'row') {
    const r = BYKEY.get(d.data);
    const to = !t.newcat && catById(t.cat), at = to && t.before ? to.cells.indexOf(t.before) : -1;
    if (t.newcat) addKeys([d.data], null, null, r ? SENS[r.s].short : null); else addKeys([d.data], t.cat, at >= 0 ? at : null, null, t.nl ? t.before : null);
  } else if (d.kind === 'cell') {
    if (nudge) flushNudge();   // (its own step first, so n0 tells whether the drop changed anything)
    const n0 = undoSeq;
    mutate(() => {
      const from = catOf(d.data); from.cells.splice(from.cells.indexOf(d.data), 1);
      // the lead (drawn first) let go in its own category anywhere but the front: drawn where the mark was, so not first
      if (!t.newcat && from.id === t.cat && catLook(t.cat).lead === d.data && t.before !== (from.cells.find(id => S.L.cells[id]) || null)) setLook('cat', t.cat, 'lead', '');
      let to = t.newcat ? null : S.L.cats.find(c => c.id === t.cat);
      if (!to) { to = { id: nid('c'), name: catNameNew(), collapsed: false, cells: [] }; S.L.cats.push(to); }
      const at = t.before ? to.cells.indexOf(t.before) : -1;
      to.cells.splice(at >= 0 ? at : to.cells.length, 0, d.data);
      if (t.nl && t.before && to.cells.includes(t.before)) { setLook('cell', t.before, 'nl', '', 'tiles'); setLook('cell', d.data, 'nl', true, 'tiles'); }   // (at the start of a New row: the row starts with it)
      // the selection follows the cell and its settings come out again
      sel = d.data; selCat = null; DR.R.byPick = true; DR.R.pickT = Date.now();
    });
    if (undoSeq === n0) renderView(false);   // (let go where it was: nothing changed, but the selection moved to it)
  }
}
function autoScroll() {
  if (!drag || !drag.started) return;
  const vr = sectionsEl.getBoundingClientRect(), y = drag.py;
  if (y != null && drag.px >= vr.left && drag.px <= vr.right && (y < vr.top + 40 || y > vr.bottom - 40)) { sectionsEl.scrollTop += y < vr.top + 40 ? -12 : 12; hitTest(drag.px, drag.py); }
  requestAnimationFrame(autoScroll);
}

