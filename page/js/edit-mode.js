// ---------- edit mode: Storage (left) and the settings (right) are drawers over the view, so the view keeps the size it
// has outside edit mode. A drawer opens while the pointer rests on it, and stays while pinned or while
// you type in it; Storage also while you pick a reading for a cell or the view is empty. The settings open when you
// select something and go once the pointer has been in them and left (the selection stays).
// (held: open for as long as a step of the guide shows it.) While you drag, a drawer stays only as long as the pointer is on it (so the view under it takes the drop) ----------
const DR = { L: { el: document.querySelector('.storage') }, R: { el: document.querySelector('.insp') } };
for (const k of ['L', 'R']) Object.assign(DR[k], { pinned: false, hover: false, t: 0, side: k === 'L' ? 'l' : 'r', placed: false, sliding: null, ghost: false });
// (side: where you put it with its swap button, kept. The two never sit on the same side: the settings take the
// side Storage leaves. The settings, pinned or not, open away from what you selected, so they never cover it; only
// moved by hand (placed) they stay where you put them, until unpinned)
function drawerOpen(k) {
  const d = DR[k]; if (!S.edit || (k === 'L' && !gd && suOn())) return false;   // (the setup screen: nothing to place yet, a pinned Storage waits too)
  if (drag && drag.started) return d.hover;
  // (a handle held and moved, a tile's corner, a column's line or a row's: both drawers are away as in a drag, so what
  // is being sized is never under one, and back when it is let go)
  if (rs && rs.moved) return d.hover;
  if (k === 'R' && dragPt) return true;   // (a fan curve point held: the drawer stays under it)
  const a = document.activeElement, typing = !!a && d.el.contains(a) && a.matches('input:not([type=checkbox]), select, textarea');
  if (d.hover || d.pinned || d.held || typing || (dselOpen && d.el.contains(dselOpen.b))) return true;   // (a list of its open)
  return k === 'L' ? !!relinkFor || (!S.L.cats.length && READ.length > 0) : d.byPick && (!!sel || !!selCat);
}
// the settings open on the side away from what you selected (pinned: the right). The window cut in half down the
// middle; half or more of the cell (or the category) on the left, they open on the right,
// and the other way round.
function selOnRight() {
  let el = sel ? document.querySelector('#view .dc[data-cid="' + sel + '"]') : selCat ? document.querySelector('#view .dcat[data-cat="' + selCat + '"]') : null;
  // (a cell with no box, dropped on a folded category: by its category, so the settings don't open over it)
  if (sel && (!el || !el.getClientRects().length)) { const c = catOf(sel); el = (c && document.querySelector('#view .dcat[data-cat="' + c.id + '"]')) || el; }
  if (!el) return false;
  const r = el.getBoundingClientRect(), mid = innerWidth / 2;
  const onLeft = r.width > 0 ? Math.max(0, Math.min(r.right, mid) - r.left) / r.width : r.left < mid ? 1 : 0;
  return onLeft < 0.5;
}
// a drawer that changes sides while open slides across to its new one;
// one that opens or shuts comes from its edge
const drawerSide = k => DR[k].el.classList.contains(k === 'L' ? 'right' : 'left');
function slideDrawers(before) {
  if (motionMode() === 'off') return;
  ['L', 'R'].forEach((k, i) => {
    const b = before[i], el = DR[k].el;
    if (!b.open || !el.classList.contains('open') || b.side === drawerSide(k)) return;
    if (DR[k].sliding) DR[k].sliding.cancel();   // (mid-slide: from where it is, not back from the edge it was leaving)
    const dx = b.r.left - el.getBoundingClientRect().left;
    if (Math.abs(dx) > 2) {
      const a = el.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: motionOn() ? 340 : 200, easing: EASE });
      // (while it slides, a pointer it passes under doesn't count; one still in it as it stops does, as a pointer come in:
      // it stopped under the pointer, or the pointer went in on the way)
      const d = DR[k], end = () => { if (d.sliding !== a) return; d.sliding = null; if (d.ghost && d.el.matches(':hover')) { d.ghost = false; clearTimeout(d.t); d.hover = true; syncDrawers(); } };
      d.sliding = a; a.finished.then(end, end);
    }
  });
}
function syncDrawers() {
  const before = ['L', 'R'].map(k => { const el = DR[k].el, open = el.classList.contains('open'); return { open, side: drawerSide(k), r: open ? el.getBoundingClientRect() : null }; });
  for (const k of ['L', 'R']) {
    const d = DR[k], key = sel || selCat || '';
    if (k === 'R' && key !== d.key) { d.byPick = !!key; d.pickT = Date.now(); }   // a new selection opens them
    const o = drawerOpen(k), was = d.el.classList.contains('open');
    const lOpen = DR.L.el.classList.contains('open') ? DR.L.side : null;   // (Storage open: its side is taken)
    const want = k === 'R' && (lOpen ? lOpen === 'r' : d.placed ? d.side === 'l' : !!key && selOnRight());
    if (k === 'R' && o && (!d.hover || !was || d.placed || (lOpen && (lOpen === 'l') === !!d.left))) d.left = want;   // (and Storage opening on their side, hovered or not; re-checked whenever it isn't in use, as it opens, and when moved by hand)
    if (k === 'R') { d.key = key; if (!o) d.left = d.left && was; }
    // (its side changes only while it is out, or as it comes out: moved there first, unseen, it then slides in from that
    // edge; one going or gone keeps its side, so it leaves the way it came)
    const cls = k === 'L' ? 'right' : 'left', side = k === 'L' ? d.side === 'r' : !!d.left;
    if (o && d.el.classList.contains(cls) !== side) {
      if (was) d.el.classList.toggle(cls, side);   // (out already: it slides across, slideDrawers)
      else { d.el.style.transition = 'none'; d.el.classList.toggle(cls, side); void d.el.offsetWidth; d.el.style.transition = ''; }
    }
    if (was && !o && d.sliding) { const a = d.sliding; d.sliding = null; a.commitStyles(); a.cancel(); void d.el.offsetWidth; d.el.style.transform = ''; }   // (shut mid-slide: out from where it is)
    if (k === 'L' && o && !was) drawRows();   // (closed, it isn't drawn each second: its values now)
    d.el.classList.toggle('open', o); $(k === 'L' ? 'ebStore' : 'ebSel').classList.toggle('on', o || (k === 'R' && S.edit && !!(sel || selCat))); $(k === 'L' ? 'ebStore' : 'ebSel').setAttribute('aria-expanded', o);   // (Selected: lit while something is, the settings out or not)
  }
  slideDrawers(before);
}
for (const k of ['L', 'R']) {
  const d = DR[k];
  const inside = e => !!e.relatedTarget && (d.el.contains(e.relatedTarget) || !!(e.relatedTarget.closest && e.relatedTarget.closest('.dsel-m')));   // (its list's menu hangs from the page)
  // (a drawer sliding across under a pointer at rest is not the pointer going into it, else the settings would go
  // away once past, as if the pointer had been in them and left. Its leave goes too)
  const enter = e => { if (d.sliding && e.currentTarget === d.el) { d.ghost = true; return; } d.ghost = false; clearTimeout(d.t); if (!d.hover) d.t = setTimeout(() => { d.hover = true; syncDrawers(); }, d.el.classList.contains('open') ? 0 : 90); };
  const leave = e => { if (inside(e)) return; if (d.ghost) { d.ghost = false; return; } clearTimeout(d.t); d.t = setTimeout(() => { d.hover = false; syncDrawers(); }, drag && drag.started ? 0 : 380); };   // (the settings stay out while something is selected, left or not)
  d.el.addEventListener('mouseenter', enter); d.el.addEventListener('mouseleave', leave);
  // (to the other side: Storage there already, or the settings pinned there, trade places with it, both sliding across)
  $('swap' + k).addEventListener('click', () => {
    const o = DR[k === 'L' ? 'R' : 'L'], cur = k === 'R' ? (d.el.classList.contains('left') ? 'l' : 'r') : d.side, to = cur === 'l' ? 'r' : 'l';   // (the settings: the side they show on)
    d.side = to; if (o.side === to) o.side = to === 'l' ? 'r' : 'l';
    d.placed = true; d.pinned = true;   // (moved by hand: it stays where it was put, and out; Storage too)
    syncDrawers(); saveState();   // (it slides across: syncDrawers)
  });
  d.el.addEventListener('focusin', syncDrawers);
  d.el.addEventListener('focusout', () => setTimeout(syncDrawers, 0));
}
$('undo').onclick = $('undoE').onclick = undo; $('redo').onclick = $('redoE').onclick = redo;
// (a click on a title bar or editing strip button leaves no focus on it, so a later Space or Enter doesn't press it
// again, the popup it opened included; Tab never walks the buttons anyway)
$('titlebar').addEventListener('mousedown', e => { if (!e.target.closest('button')) return;
  // (a value still being typed lets go first, so it goes in before the button's own work: Done, Save, a view tab)
  const a = document.activeElement; if (a && ((a._typed && a.closest && a.closest('#insp')) || (a.matches && a.matches('#view .cn-in')))) {
    // (Undo / Redo: the typing is dropped, not made a step first, or Undo would take back what was just typed and Redo
    // find its list wiped)
    if (e.target.closest('#undo, #redo, #undoE, #redoE')) { if (a.matches('#view .cn-in')) { if (a._commit) a._commit(false); } else { a.value = a.defaultValue; a._typed = false; } }
    a.blur(); }
  e.preventDefault(); });
$('editDone').onclick = () => setEdit(false);
// (the editing strip opens and shuts the drawers; open: pinned until shut)
for (const [b, k] of [['ebStore', 'L'], ['ebSel', 'R']]) $(b).onclick = () => { const d = DR[k]; d.pinned = !d.el.classList.contains('open'); d.hover = false; if (!d.pinned) { d.byPick = false; d.placed = false; } if (k === 'R' && !d.pinned && (sel || selCat)) clearSel(); syncDrawers(); saveState(); unhover($(b)); };   // (Selected switched off: nothing stays selected)
// (a toggle just switched off under the pointer drops its hover look until the pointer leaves: lit by the hover it looked
// still on)
function unhover(b) { if (!b || b.classList.contains('on')) return; b.classList.add('unhov'); b.addEventListener('mouseleave', () => b.classList.remove('unhov'), { once: true }); }
$('toastUndo').onclick = () => { if (nudge) flushNudge(); if (toastDepth >= 0 && undoSeq === toastDepth) undo(); $('toast').classList.remove('show'); retireToastUndo(); };   // (a nudge still to land is newer: the Undo is stale then)
// the clean view: a cell opens when a press that started on it is let go, by the cell it was, not by the element (a
// redraw between press and release, as when a fresh window settles, made the browser drop the click)
let press = null, openedByUp = 0, draggedUp = 0;
// editing: a cell or a category's header pressed (a typed size or name applies at the press, and its redraw can replace
// it before the release: the browser then drops the click, so the release selects it)
let editPress = null;
// a click in a popup, then a second press right there within a double-click's time with the popup gone: that press
// (and its click, double-click) does nothing to what was under the popup
let popClick = null, popEat = -1e9;
document.addEventListener('click', e => {
  if (e.detail > 1 && performance.now() - popEat < 700) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  const m = e.target.closest && (e.target.closest('.modal') || e.target.closest('#toastUndo') || e.target.closest('#moreMenu'));   // (the toast's Undo goes with its press too, and the "..." menu with a pick)
  if (m) popClick = { at: performance.now(), x: e.clientX, y: e.clientY, m };
  else if (!(popClick && popClick.bd)) popClick = null;   // (a backdrop press's own click lands outside: it keeps the guard)
}, true);
document.addEventListener('pointerdown', e => {
  const p = popClick; popClick = null;
  if (p && e.pointerType === 'mouse' && performance.now() - p.at <= 500 && Math.abs(e.clientX - p.x) <= 6 && Math.abs(e.clientY - p.y) <= 6 &&
      !(e.target.closest && (e.target.closest('.modal.open') === p.m || (p.m === tmenu && tmenu.contains(e.target))))) { popEat = performance.now(); e.preventDefault(); e.stopImmediatePropagation(); return; }
  // (a press on a popup's backdrop closes it: its second press is caught the same way)
  if (e.target.classList && e.target.classList.contains('modal') && e.target.classList.contains('open')) popClick = { at: performance.now(), x: e.clientX, y: e.clientY, m: e.target, bd: true };
}, true);
document.addEventListener('dblclick', e => { if (performance.now() - popEat < 700) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
sectionsEl.addEventListener('pointerdown', ev => {
  if (!ev.isPrimary) return;   // (a second finger while one drags or presses)
  press = null; editPress = null;
  if (ev.button !== 0 || ev.target.closest('button,input') || (host && zoneAt(ev))) return;   // the window edge: a resize
  hidePrev();
  if (!S.edit) { const c = ev.target.closest('#view .dc'); if (c && !inCtl(ev.target)) press = { cid: c.dataset.cid, x: ev.clientX, y: ev.clientY }; return; }
  const hd = ev.target.closest('.ldiv, .lrs, .corner');
  if (hd) {
    // (a field with something typed in it: it applies first, its change redraws, so this press starts nothing and the
    // next one drags; a field that only has the focus lets go and the drag starts at once)
    const a = document.activeElement;
    if (a && a._typed && a.matches && a.matches('#insp input[data-sz], #insp input[data-csz], #insp input[data-cw], #lName')) { blurInsp(); ev.preventDefault(); return; }
    blurInsp();
    // (a Ctrl+arrow still to land, its 350 ms not over: it lands first, as a typed size does, and its change redraws,
    // so this press starts nothing; held back until the handle was let go, it would take the size found while the
    // handle was held)
    if (nudge) { flushNudge(); ev.preventDefault(); return; }
    startHandle(ev, hd); ev.preventDefault(); return;
  }
  const g = ev.target.closest('.dch .grip');
  if (g) { const cat = g.closest('.dcat').dataset.cat; startDrag(ev, 'cat', cat, S.L.cats.find(c => c.id === cat).name); blurInsp(); ev.preventDefault(); return; }
  const cell = ev.target.closest('#view .dc'), hcat = !cell && ev.target.closest('#view .dcat');
  if (hcat && ev.target.closest('.dch, .ghdr, .bh')) editPress = { cat: hcat.dataset.cat, el: hcat, x: ev.clientX, y: ev.clientY };
  if (cell) {
    editPress = { cid: cell.dataset.cid, el: cell, x: ev.clientX, y: ev.clientY };
    const c = S.L.cells[cell.dataset.cid], r = c.key && BYKEY.get(c.key);
    startDrag(ev, 'cell', cell.dataset.cid, nameIn(cell.dataset.cid), r ? valTxt(r) : '');
    if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#insp')) document.activeElement.blur();
    ev.preventDefault(); cell.focus({ preventScroll: true });   // no text selection painted across the view while dragging
  }
});
sectionsEl.addEventListener('pointerup', ev => {
  const ep = editPress; editPress = null;
  if (ep && S.edit && ev.isPrimary && ev.button === 0 && !ep.el.isConnected && !(drag && drag.started) && Math.hypot(ev.clientX - ep.x, ev.clientY - ep.y) <= 8) {
    const at = document.elementFromPoint(ev.clientX, ev.clientY);
    const c = at && at.closest('#view .dc'), ce = at && at.closest('#view .dcat');
    let done = false;
    if (ep.cid && c && c.dataset.cid === ep.cid && S.L.cells[ep.cid]) { selectCell(ep.cid); done = true; }
    else if (ep.cat && !c && ce && ce.dataset.cat === ep.cat && at.closest('.dch, .ghdr, .bh') && !at.closest('button, input') && S.L.cats.some(x => x.id === ep.cat)) { selectCat(ep.cat); done = true; }
    if (done) { justDragged = true; setTimeout(() => { justDragged = false; }, 0); }   // (a click the browser still sends: not a second one)
  }
  const p = press; press = null;
  if (p && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > 8) { draggedUp = performance.now(); return; }   // a drag, not a click: nothing opens
  if (!p || S.edit || ev.button !== 0 || !S.L.cells[p.cid]) return;
  const at = document.elementFromPoint(ev.clientX, ev.clientY), cell = at && at.closest('#view .dc');
  if (cell && cell.dataset.cid !== p.cid) return;   // (let go over another cell)
  openedByUp = performance.now(); openDetail(p.cid);
});
sectionsEl.addEventListener('click', ev => {
  if (justDragged) return;
  if (ev.target.closest('#setupRestart')) { hwPress(); return; }
  if (ev.target.closest('#suHand')) { suHand(); return; }
  const catEl = ev.target.closest('.dcat');
  if (ev.target.closest('.ren') && catEl) { renameCat(catEl); return; }
  if (ev.target.closest('.del') && catEl) {
    if (ev.detail > 1) return;   // (a double-click's second press lands on the next category's x, moved up into its place)
    const c = S.L.cats.find(x => x.id === catEl.dataset.cat);
    mutate(() => { for (const id of c.cells) delete S.L.cells[id]; S.L.cats = S.L.cats.filter(x => x !== c); fixSel(); }, 'Removed "' + c.name + '"');
    return;
  }
  if (ev.target.closest('.rl')) { startRelink(ev.target.closest('.dc').dataset.cid); return; }
  if (ev.target.closest('.ldiv, .lrs, .corner')) return;
  const cell = ev.target.closest('#view .dc');
  if (!S.edit) { if (cell && !inCtl(ev.target) && performance.now() - openedByUp > 500 && performance.now() - draggedUp > 500) openDetail(cell.dataset.cid); return; }   // (already open from the release, or a drag)
  if (cell) { selectCell(cell.dataset.cid); return; }
  // a category's header (its name, its empty space) selects the category; anywhere else: the view
  if (catEl && ev.target.closest('.dch, .ghdr, .bh') && !ev.target.closest('input')) { selectCat(catEl.dataset.cat); return; }
  if (ev.target.closest('.cn-in')) return;   // (a click in a category's rename box: it is being named, nothing else)
  if (sel || selCat) clearSel();
});
function selectCell(cid) {
  if (relinkFor && relinkFor !== cid) endRelink();   // (the pick was for another cell: Link would re-link it and jump back to it)
  nmOnly = null;
  sel = cid; selCat = null; DR.R.byPick = true; DR.R.pickT = Date.now();
  for (const el of document.querySelectorAll('#view .dc.sel, #view .dcat.csel')) el.classList.remove('sel', 'csel');
  const el = document.querySelector('#view .dc[data-cid="' + cid + '"]'); if (el) el.classList.add('sel');
  if (S.L.cells[cid]) live.textContent = nameIn(cid) + ' selected';
  renderInsp();
}
sectionsEl.addEventListener('dblclick', ev => {
  const hd = ev.target.closest('.ldiv, .lrs, .corner');
  if (hd && S.edit) { handleDblclick(hd); return; }
  const cn = ev.target.closest('.cn');
  if (cn && S.edit) { renameCat(cn.closest('.dcat')); return; }
  const cell = ev.target.closest('#view .dc');
  if (cell && S.edit) openDetail(cell.dataset.cid);
});
// a new category's name: the next free 'New category', 'New category 2' ...
function catNameNew() { const names = new Set(S.L.cats.map(c => c.name)); let n = 'New category', k = 2; while (names.has(n)) n = 'New category ' + k++; return n; }
// a category's name as it is being typed:
// in its header (from the panel's Name) and the panel's title and Name (from the header); nothing kept till Enter
function catNameShow(id, v, from) {
  if (from !== 'head') for (const el of document.querySelectorAll('#view [data-cat="' + CSS.escape(id) + '"] .cn')) if (el.textContent !== v) el.textContent = v;
  if (selCat !== id || !S.edit) return;
  inspTitle('Category', v);
  const f = $('lName'); if (from !== 'panel' && f && f.value !== v) f.value = v;
}
function renameCat(catEl) {
  if (!catEl || !S.edit) return;
  const c = S.L.cats.find(x => x.id === catEl.dataset.cat), cn = catEl.querySelector('.cn');
  if (!c || !cn) return;
  const inp = document.createElement('input'); inp.className = 'cn-in'; inp.maxLength = NAME_MAX; inp.value = c.name; inp.setAttribute('aria-label', 'Category name');
  cn.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  // quiet: the view is being rebuilt anyway (a catalog arrived mid-rename), so no render of its own
  const commit = (keep, quiet) => {
    if (done) return; done = true;
    const v = inp.value.trim().slice(0, 200);
    const cur = S.L.cats.find(x => x.id === c.id);   // (the category as the layout has it now: an undo in between replaced the one it began with)
    if (keep && v && cur && v !== cur.name) { if (quiet) { snap(); cur.name = v; saveState(); syncUndo(); syncSaves(); } else mutate(() => { cur.name = v; }); }
    else { if (cur) catNameShow(cur.id, cur.name, 'head'); if (!quiet) renderView(false); }   // (Escape, or nothing typed: the panel back too)
    if (!quiet && inp.matches(':focus-within, :focus') === false && document.activeElement === document.body) focusCat(c.id);   // (Enter or Escape: the focus back on its header)
  };
  inp._commit = commit;
  inp.oninput = () => { const cur = S.L.cats.find(x => x.id === c.id); catNameShow(c.id, inp.value.trim() || (cur ? cur.name : c.name), 'head'); };   // (the panel as it is typed)
  inp.onkeydown = e => {
    e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); commit(true); onSave(); return; }
    if (e.key === 'Enter') commit(true); if (e.key === 'Escape') commit(false);
  };
  inp.onblur = () => commit(true);
}
document.addEventListener('pointermove', ev => { if (dragOwn(ev)) moveDrag(ev); });
document.addEventListener('pointerup', ev => { if (swallowUp(ev)) return; if (dragOwn(ev)) endDrag(false); });
document.addEventListener('pointercancel', ev => { if (dragOwn(ev)) endDrag(true); });
// the spotlight under the pointer
let spotEl = null, spotX = 0, spotY = 0, spotRaf = 0;
const spotAt = e => {
  spotEl = e.target.closest('.tile, .card, .gtable'); spotX = e.clientX; spotY = e.clientY;
  if (!spotRaf) spotRaf = requestAnimationFrame(() => { spotRaf = 0; if (!spotEl) return; const b = spotEl.getBoundingClientRect(); spotEl.style.setProperty('--mx', Math.round(spotX - b.left) + 'px'); spotEl.style.setProperty('--my', Math.round(spotY - b.top) + 'px'); });
};
sectionsEl.addEventListener('pointermove', spotAt);
let scrollT = 0;
sectionsEl.addEventListener('scroll', () => { hidePrev(); if (!scrollT) scrollT = requestAnimationFrame(() => { scrollT = 0; if (drag && drag.started) { if (drag.px != null) hitTest(drag.px, drag.py); } else updateView(false, true); }); });   // (a drag: the target under the pointer again, or a drop would go where the mark was before the scroll)

// ---------- events: Storage ----------
$('vlist').addEventListener('scroll', () => requestAnimationFrame(() => drawRows()));   // (no argument: the frame's time would read as a scroll read)
let qSayT = 0;
$('q').addEventListener('input', e => { query = e.target.value; storSnap(); $('vlist').scrollTop = 0; renderStorage(); clearTimeout(qSayT); qSayT = setTimeout(() => { live.textContent = plural(rows.filter(x => !x.g).length, 'reading'); }, 600); });   // (said once typing stops)
$('typeSel').addEventListener('change', e => { typeFilter = e.target.value; storSnap(); $('vlist').scrollTop = 0; renderStorage(); });
$('hideIn').addEventListener('click', () => { hideIn = !hideIn; $('hideIn').classList.toggle('on', hideIn); $('hideIn').setAttribute('aria-pressed', hideIn); storSnap(); renderStorage(); });
$('vspace').addEventListener('click', e => {
  if (e.detail > 1 && performance.now() - dselAt < 700) return;
  if (e.detail > 1 && e.target.closest('[data-act], .addall')) return;   // (a double-click's second press: the next row moved up under it)
  if (e.target.closest('#qClear')) { query = ''; $('q').value = ''; typeFilter = 'all'; hideIn = false; $('hideIn').classList.remove('on'); $('hideIn').setAttribute('aria-pressed', false); storSnap(); renderStorage(); return; }   // (and what's in the view: it alone can empty the list)
  if (e.target.closest('#qHidden')) { typeFilter = 'hidden'; storSnap(); $('vlist').scrollTop = 0; renderStorage(); return; }
  const g = e.target.closest('.vrow.g');
  if (g) {
    const s = Number(g.dataset.gs), sk = SENS[s].key;
    const ha = e.target.closest('[data-act="hides"], [data-act="unhides"]');
    if (ha) {
      const keys = READ.filter(r => r.s === s).map(r => r.key), hide = ha.dataset.act === 'hides';
      setHide(h => { h.r = h.r.filter(k => !keys.includes(k)); h.show = h.show.filter(k => !keys.includes(k)); h.s = without(h.s, sk); h.showS = without(h.showS, sk);
        if (hide) h.s.push(sk); else if (READ.some(r => r.s === s && autoHid(r))) h.showS.push(sk); });
      toast(hide ? SENS[s].short + ' hidden from Storage: pick Hidden beside the search to bring it back' : SENS[s].short + ' is back in Storage');
      return;
    }
    if (e.target.closest('.addall')) {
      const toks = query.toLowerCase().split(/\s+/).filter(Boolean), iv = inView();
      const keys = READ.filter(r => r.s === s && passes(r, toks, iv) && !iv.has(r.key)).map(r => r.key);
      if (!keys.length) { toast('Everything there is already in the view'); return; }
      if (hideIn) storSnap();   // (what is in the view is kept out: they leave the list)
      addKeys(keys, null, null, SENS[s].short + (typeFilter !== 'all' && typeFilter !== 'own' && TYPE_NAME[typeFilter] ? ' ' + TYPE_NAME[typeFilter].toLowerCase() : '')); storGlide = null;
      return;
    }
    if (collapsedGroups.has(sk)) collapsedGroups.delete(sk); else collapsedGroups.add(sk);
    storSnap(); renderStorage(); return;
  }
  const row = e.target.closest('.vrow.r'); if (!row) return;
  const act = e.target.closest('[data-act]');
  if (act && (act.dataset.act === 'hide' || act.dataset.act === 'unhide')) {
    const k = row.dataset.key, r = BYKEY.get(k), hide = act.dataset.act === 'hide';
    // (shown again: an exception kept only while its sensor, or the default, would still hide it)
    setHide(h => { h.r = without(h.r, k); h.show = without(h.show, k); const sk = r && SENS[r.s] ? SENS[r.s].key : '';
      if (hide) h.r.push(k); else if (r && !h.showS.includes(sk) && (h.s.includes(sk) || autoHid(r))) h.show.push(k); });
    if (hide) toast((r ? r.label : 'It') + ' hidden from Storage: pick Hidden beside the search to bring it back');
    return;
  }
  if (act && act.dataset.act === 'add') { const t = targetForAdd(), r = BYKEY.get(row.dataset.key); if (hideIn) storSnap(); addKeys([row.dataset.key], t.cat, t.index, r ? SENS[r.s].short : null); storGlide = null; }
  if (act && act.dataset.act === 'link' && relinkFor) {
    const cid = relinkFor, r = BYKEY.get(row.dataset.key);
    if (!S.L.cells[cid] || !r) { endRelink(); renderView(false); return; }   // the cell went while picking
    mutate(() => { S.L.cells[cid].key = r.key; S.L.cells[cid].match = matchOf(r); S.L.cells[cid].u = r.unit; if (isYN(r)) ynFixLines(S.L.cells[cid].gates); }, 'Re-linked');
    endRelink(); sel = cid; selCat = null; renderView(false); renderInsp();
  }
});
$('vspace').addEventListener('pointerdown', e => {
  if (!S.edit || !e.isPrimary || e.button !== 0 || e.target.closest('button') || relinkFor || (host && zoneAt(e))) return;
  const row = e.target.closest('.vrow.r'); if (!row) return;
  const r = BYKEY.get(row.dataset.key); if (!r) return;
  startDrag(e, 'row', r.key, r.label, valTxt(r)); blurInsp(); e.preventDefault();
});
$('addPred').onclick = () => {
  const t = targetForAdd(), src = guessTemp(null);
  mutate(() => {
    let cat = t.cat && S.L.cats.find(c => c.id === t.cat);
    if (!cat) { cat = { id: nid('c'), name: 'Fans', collapsed: false, cells: [] }; S.L.cats.push(cat); }
    const id = nid('a');
    S.L.cells[id] = { pred: true, name: 'Predicted fan', graph: true, curve: { src: src ? src.key : '', pts: [[30, 500], [50, 800], [70, 1300], [85, 1800]].map(p => [cToU(p[0], src), p[1]]), tol: 15, hold: 10 } };
    cat.cells.splice(t.index == null ? cat.cells.length : t.index, 0, id); sel = id; selCat = null;
  });
};
function startRelink(cid) {
  const b = $('relinkBar'), out = DR.L.el.classList.contains('open');   // (Storage out already: the bar grows in over its list; else it comes with the drawer)
  if (!S.edit) setEdit(true);
  if (out) storSnap();
  relinkFor = cid; sel = cid; selCat = null; const c = S.L.cells[cid];
  const lbl = c.match ? c.match.split('|')[1] : '';
  const shut = b.hidden || b.inert; b.hidden = false; $('relinkTxt').textContent = 'Pick the reading for "' + (c.name || lbl || 'this cell') + '"';
  if (shut) boxFold(b, true, out ? 280 : 0);
  // the search starts with the label; if this PC calls it something else, the list says so and offers everything
  query = lbl; $('q').value = lbl; typeFilter = 'all'; renderStorage(); renderView(false); renderInsp();
}
function endRelink(quiet) {
  if (!relinkFor && quiet) return; relinkFor = null;
  const b = $('relinkBar'), stay = !quiet && DR.L.el.classList.contains('open') && drawerOpen('L');   // (Storage stays out: the bar folds away and the rows glide; going with the drawer, as it is)
  if (stay) storSnap();
  if (!b.hidden) boxFold(b, false, stay ? 220 : 0);
  query = ''; $('q').value = ''; if (!quiet) renderStorage(); syncDrawers();
}
$('relinkCancel').onclick = () => { endRelink(); renderView(false); };

