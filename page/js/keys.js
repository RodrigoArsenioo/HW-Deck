// ---------- keys ----------
// a curve point or a Customize row held: keys wait (Escape lets go), before any field's own handler gets them
document.addEventListener('keydown', ev => {
  if (!dragPt && !gzDragCancel) return;
  if (ev.key === 'Escape') { if (dragPt) ptCancel(); else gzDragCancel(); }
  ev.preventDefault(); ev.stopPropagation();
}, true);
document.addEventListener('keydown', ev => {
  if (ev.key === 'Tab') { ev.preventDefault(); tabField(ev); return; }   // (Tab doesn't walk the buttons; the settings' fields, yes)
  if (drag && drag.started) { if (ev.key === 'Escape') { cancelPid = drag.pid; endDrag(true); editPress = null; } ev.preventDefault(); return; }   // nothing else mid-drag
  if (rs) {
    if (ev.key === 'Escape') { cancelPid = rs.pid; endHandle(true); }
    else if (ev.key === 'Alt' && rs.kind === 'corner' && rs.last) moveCorner(Object.assign({ altKey: true }, rs.last));   // Alt: any size, at once
    ev.preventDefault(); return;
  }
  // a list opened with the mouse and closed without a pick still has the focus: a key that isn't for a list lets go of it
  // and is the page's (1 2 3 switch the view, not its option)
  let tgt = ev.target;
  if (tgt.tagName === 'SELECT' && tgt._ptr && !ev.ctrlKey && !ev.metaKey && !listKey(ev) && !['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(ev.key)) { tgt._ptr = false; tgt.blur(); ev.preventDefault(); tgt = document.body; }
  // fields that take typing (a checkbox doesn't; a select takes letters and digits for its options)
  const typing = tgt.closest && tgt.closest('textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color])');   // (a slider or colour well isn't typed in)
  const ctrl = ev.ctrlKey || ev.metaKey, k = (ev.key || '').toLowerCase();
  // (a name or a size still being typed goes in first: those apply when the field is left)
  if (ctrl && k === 's') { ev.preventDefault(); if (cmodal.classList.contains('open')) return; if (nudge) flushNudge(); const a = document.activeElement; if (a && a.matches && a.matches('#lName, #insp input[data-sz], #insp input[data-csz], #insp input[data-cw], #gcz .gz-name, #cTab input')) { a.blur(); if (a.isConnected && !a.closest('#cTab')) a.focus(); } setTimeout(() => { if (!cmodal.classList.contains('open')) onSave(); }, 0); return; }   // (a layout field still being typed: left and taken back, which applies it if it changed)
  if (ev.key === 'Escape') {
    if (drag) { cancelPid = drag.pid; endDrag(true); editPress = null; return; }   // (a held press let go: its release does nothing)
    if (cmodal.classList.contains('open')) { closeConfirm(); return; }
    if (smenu) { closeSmenu(); return; }
    // (the one on top first: Saves over a cell popup, not the popup under it)
    const tm = topModal();
    if (tm === setmodal && lkPick) { lkPickSet(null); return; }   // (an open colour chip first; it folds away)
    // (the log's cell list, or picking in the log or Sessions: a step back first, not the popup closed)
    if (tm === wmodal && WX.menu) { wxSet({ menu: false }); return; }
    if (tm === gmodal && GX.menu) { gxSet({ menu: false }); return; }   // (Sessions' game list the same way, and a field being typed in: before Compare or Pick)
    if (tm === gmodal && typing && gmodal.contains(ev.target)) { if (ev.target.matches('.gz-name')) ev.target.value = ev.target.defaultValue; ev.target.blur(); gzFit($('gcz')); return; }   // (a name being typed: Escape puts the old one back, as the main view's rename does)
    for (const pk of ['w', 'g']) { const m = pk === 'w' ? wmodal : gmodal; if (tm === m && (PK[pk].mode === 'sel' || PK[pk].mode === 'cmp')) { pkMode(pk, null); return; } }   // (picking or Compare only: with the bin on show, Escape shuts the popup)
    if (tm === gmodal) {
      if (GZ.on) { GZ.on = false; renderGz(); return; }
      if (gxCmp) { gxCmpEnd(); return; }   // (two compared: back to the list)
    }
    if (tm && tm.id === 'modal' && modalCid) { closeDetail(); return; }
    if (tm && ['wmodal', 'gmodal', 'smodal', 'phmodal', 'rgmodal', 'setmodal', 'tkmodal'].includes(tm.id)) { tm.classList.remove('open'); return; }
    if (modalCid) { closeDetail(); return; }
    for (const id of ['wmodal', 'gmodal', 'smodal', 'phmodal', 'rgmodal', 'setmodal', 'tkmodal']) if ($(id).classList.contains('open')) { $(id).classList.remove('open'); return; }
    if (typing && ev.target.closest('#insp') && !ev.target.matches('#lName, select')) { ev.target.blur(); return; }   // (a settings field: left, what was typed goes in; the next Escape clears the selection)
    if (relinkFor) { endRelink(); renderView(false); }
    else if (S.edit && (!typing || ev.target.tagName === 'SELECT' || (ev.target.id === 'q' && !ev.target.value))) {
      if (ev.target.id === 'q') ev.target.blur();   // (its text already cleared: the field is left too; a closed list has no Escape of its own) Esc: nothing selected, and the drawers that aren't pinned tuck away (even under the pointer)
      for (const d of [DR.L, DR.R]) { clearTimeout(d.t); d.hover = false; d.byPick = false; }
      if (sel || selCat) clearSel(); else syncDrawers();
    }
    return;
  }
  // (a list keeps the focus after a pick, for its arrows and letters; it has no undo of its own, so Ctrl+Z / Ctrl+Y go through)
  if (typing && !(ctrl && ev.key.startsWith('Arrow') && ev.target.dataset && ev.target.dataset.sz) && !(ctrl && (k === 'z' || k === 'y') && ev.target.tagName === 'SELECT') && !(ctrl && (k === 'z' || k === 'y') && !ev.target._typed && ev.target.closest('#insp'))) return;   // (a settings field with nothing typed: the layout's undo)
  if (ctrl && (k === 'z' || k === 'y')) {
    ev.preventDefault(); if (cmodal.classList.contains('open') || modalCid != null) return;
    if (czOn && setmodal.classList.contains('open')) { k === 'y' || ev.shiftKey ? czRedo() : czUndo(); return; }   // (Customize: the steps taken in it, no further back; a cell popup has nothing of its own to undo: not the layout behind it)
    // (the warning log or Sessions: only their own steps, a bin move or a restore; a layout step waits for them to close)
    if (wmodal.classList.contains('open') || gmodal.classList.contains('open')) { const st = k === 'y' || ev.shiftKey ? redoStack : undoStack; if (!st.length || !hostStep(st[st.length - 1])) return; }
    k === 'y' || ev.shiftKey ? redo() : undo(); return;
  }
  if (ctrl && S.edit && sel && S.screen === 'tiles' && !preview && !anyModalOpen() && ev.key.startsWith('Arrow')) {
    ev.preventDefault();
    const dx = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0, dy = ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowUp' ? -1 : 0, big = ev.shiftKey;
    // a size typed in the field and not applied yet goes in first (left and taken back, as Ctrl+S does; its change
    // applies it on a 0 ms timer, so the nudge waits one behind it)
    const a = ev.target;
    if (a._typed && a.dataset && a.dataset.sz) { a.blur(); if (a.isConnected) a.focus(); const id = sel; setTimeout(() => { if (sel === id) nudgeSize(id, dx, dy, big); }, 0); return; }
    nudgeSize(sel, dx, dy, big);
    return;
  }
  if (anyModalOpen() || ctrl) return;
  const dc = ev.target.matches && ev.target.matches('#view .dc') ? ev.target : null;
  if (dc && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); if (S.edit) { if (sel === dc.dataset.cid && ev.key === 'Enter') openDetail(sel); else selectCell(dc.dataset.cid); } else openDetail(dc.dataset.cid); return; }   // (Enter again: its popup)
  const dh = S.edit && ev.target.matches && ev.target.matches('#view .dch') ? ev.target : null;
  if (dh && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); selectCat(dh.closest('.dcat').dataset.cat); return; }
  if (ev.key === 'e' || ev.key === 'E') { setEdit(!S.edit); return; }
  if (!ev.altKey && ['1', '2', '3', '4'].includes(ev.key)) { requestScreen(['tiles', 'overview', 'grid', 'tasks'][+ev.key - 1]); return; }
  if (S.edit && selCat && !sel && preview) { preview = null; renderView(false); }   // keys act on yours, not on a template being previewed
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && ev.target.closest && ev.target.closest('#insp, .dsel-m')) return;   // (a key on a settings button never removes what is selected)
  if (S.edit && selCat && !sel) {   // a selected category: arrows with Alt move it, with Shift+Alt size it, R B S U place it
    const id = selCat, k = ev.key, dx = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, dy = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
    if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); removeCat(id); return; }
    if (k === 'F2') { ev.preventDefault(); renameCat(document.querySelector('#view .dcat[data-cat="' + id + '"]')); return; }
    if ((dx || dy) && ev.altKey && ev.shiftKey) {
      ev.preventDefault();
      if (S.screen === 'grid') return;   // (no category sizes in Grid: nothing, rather than moving the category)
      keyLayout(() => {
        if (dx) nudgeWidth(id, dx);
        else if (S.screen === 'tiles') setRowHeight(id, dy > 0 ? 1 : 0);
      });
      focusCat(id); return;
    }
    if ((dx || dy) && ev.altKey) { ev.preventDefault(); const o = nearestCat(id, dx, dy); if (o) { keyLayout(() => swapCats(id, o)); announce(id); } focusCat(id); return; }
    const how = !ev.altKey && S.screen !== 'grid' ? { r: 'row', b: 'beside', s: 'stack', u: 'unstack' }[k.toLowerCase()] : null;
    if (how) { ev.preventDefault(); moveCat(id, how); focusCat(id); return; }
    return;
  }
  if (!S.edit || !sel) return;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); removeCell(sel); return; }
  if (ev.altKey && ev.key.startsWith('Arrow')) {
    ev.preventDefault();
    const cat = catOf(sel), ci = S.L.cats.indexOf(cat), id = sel, lead = catLook(cat.id).lead;
    // (out of its category: into the one drawn that way, as a category's Alt+arrows go; Left or Right with none beside
    // it: the one above or below; Grid's tables read in list order)
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[ev.key] || [0, 0], near = S.screen === 'grid' ? null : nearestCat(cat.id, dir[0], dir[1]) || (dir[0] ? nearestCat(cat.id, 0, dir[0]) : null);
    const upTo = S.screen === 'grid' ? S.L.cats[ci - 1] : near && dir[0] + dir[1] < 0 ? catById(near) : null, downTo = S.screen === 'grid' ? S.L.cats[ci + 1] : near && dir[0] + dir[1] > 0 ? catById(near) : null;
    const back = ev.key === 'ArrowLeft' || (S.screen !== 'tiles' && ev.key === 'ArrowUp'), fwd = ev.key === 'ArrowRight' || (S.screen !== 'tiles' && ev.key === 'ArrowDown');
    // within the category it moves among the others as drawn; the lead (drawn first) keeps its place
    const leadAt = lead && lead !== id ? cat.cells.indexOf(lead) : -1, rest = cat.cells.filter(x => x !== lead || x === id), i = rest.indexOf(id);
    mutate(() => {
      if (id !== lead && back && i > 0) { rest.splice(i, 1); rest.splice(i - 1, 0, id); if (leadAt >= 0) rest.splice(leadAt, 0, lead); cat.cells = rest; }
      else if (id !== lead && fwd && i < rest.length - 1) { rest.splice(i, 1); rest.splice(i + 1, 0, id); if (leadAt >= 0) rest.splice(leadAt, 0, lead); cat.cells = rest; }
      // (the lead, drawn first, keeps its place on a step forward, never leaving its category; one that leaves takes its
      // lead setting with it)
      else if (id === lead && fwd && ev.key !== 'ArrowDown' && cat.cells.length > 1) return;
      else if ((ev.key === 'ArrowUp' || back) && upTo) { if (id === lead) setLook('cat', cat.id, 'lead', ''); cat.cells.splice(cat.cells.indexOf(id), 1); upTo.cells.push(id); upTo.collapsed = false; }
      else if ((ev.key === 'ArrowDown' || fwd) && downTo) { if (id === lead) setLook('cat', cat.id, 'lead', ''); cat.cells.splice(cat.cells.indexOf(id), 1); downTo.cells.unshift(id); downTo.collapsed = false; }
    });
    const el = document.querySelector('#view .dc[data-cid="' + id + '"]'); if (el) el.focus();
    const now = catOf(id); if (now) { const ids = idsIn(now); live.textContent = nameIn(id) + ': ' + now.name + ', ' + (ids.indexOf(id) + 1) + ' of ' + ids.length; }   // (said where it went)
  }
});
document.addEventListener('keyup', ev => { if (ev.key === 'Alt' && rs && rs.kind === 'corner' && rs.last) { ev.preventDefault(); moveCorner(Object.assign({ altKey: false }, rs.last)); } });
window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });   // the fit owns the scale

