// ---------- confirmations, in their own small popup ----------
const cmodal = $('cmodal');
let confirmYes = null, confirmNo = null;
// (onNo: run when it is shut any other way than its yes; icon: 'power' or 'clean' for a question that isn't a delete,
// else the bin, or calm's)
function askConfirm(title, desc, yes, onYes, calm, onNo, icon) {
  if (icon) cmodal.dataset.ci = icon; else delete cmodal.dataset.ci;
  setText($('ctitle'), title); setText($('cdesc'), desc); setText($('cyes'), yes); confirmYes = onYes; confirmNo = onNo || null;
  cmodal.classList.toggle('calm', !!calm);
  const fa = document.activeElement; cOpener = fa && fa !== document.body && !cmodal.contains(fa) ? fa : null;
  cmodal.classList.add('open'); (calm ? $('cyes') : $('cno')).focus();
}
let cOpener = null;   // (what had the focus before the question gets it back; it would fall to the page)
function closeConfirm() {
  const n = confirmNo; confirmYes = confirmNo = null; cmodal.classList.remove('open');
  const o = cOpener; cOpener = null;
  if (cmodal.contains(document.activeElement)) { const c = o && o.isConnected ? o : document.querySelector('.modal.open:not(#cmodal) .mcard'); if (c) c.focus({ preventScroll: true }); else document.activeElement.blur(); }
  if (n) n();
}
$('cno').onclick = closeConfirm;
$('cyes').onclick = () => { const f = confirmYes; confirmNo = null; closeConfirm(); if (f) f(); };
cmodal.addEventListener('mousedown', e => { if (e.target === cmodal) closeConfirm(); });
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => $(b.dataset.close).classList.remove('open');
for (const id of ['wmodal', 'gmodal', 'smodal', 'setmodal', 'tkmodal', 'phmodal', 'rgmodal']) $(id).addEventListener('mousedown', e => { if (e.target === $(id)) $(id).classList.remove('open'); });

// ---------- saves ----------
const smodal = $('smodal');
let smenu = null;
function closeSmenu() { const m = smenu; smenu = null; if (!m) return; if (smodal.classList.contains('open')) dselGo(m); else m.remove(); }   // (one left from the last time Saves was open: gone at once, it would fade as Saves comes in)
function renderSaves() {
  closeSmenu();
  const mo = smodal.classList.contains('open') ? moSnap($('slist'), '.srow2') : null;   // (a slot filled or emptied while Saves is open: its row eases to its new height)
  const dirty = isDirty();
  // Starter above the five slots: built from this PC's sensors each time it loads, so it follows new parts
  const st = starterLayout(), sn = st ? Object.keys(st.cells).length : 0;
  $('sstart').hidden = !!feed.ext;   // (the fork: its extras build the first layout)
  $('sstart').innerHTML = '<div class="srow2 starter"><span class="sn"><svg viewBox="0 0 24 24"><path d="M12 3l2.4 5.6L20 9.3l-4.3 4 1.2 5.9L12 16.3 7.1 19.2l1.2-5.9-4.3-4 5.6-.7z"/></svg></span>' +
    '<div style="min-width:0"><div class="st">Starter</div><div class="sm">' + (st ? 'built from this PC\'s sensors: ' + plural(sn, 'cell') + ', ' + plural(st.cats.length, 'category', 'categories') : 'waits for HWiNFO\'s readings') + '</div></div>' +
    '<div class="sa"><button class="btn" data-a="starter"' + (st ? '' : ' disabled') + '>Load</button></div></div>';
  $('slist').innerHTML = S.slots.map((s, i) => {
    const n = s && s.layout ? Object.keys(s.layout.cells || {}).length : 0, act = S.active === i;
    const nc = (s && s.layout.cats || []).length;
    const meta = !s ? 'empty' : plural(n, 'cell') + ', ' + plural(nc, 'category', 'categories') + (act ? (dirty ? ', <b>unsaved changes</b>' : ', loaded') : '');
    return '<div class="srow2' + (s ? '' : ' vacant') + (act ? ' active' : '') + '" data-slot="' + i + '" data-mo="slot' + i + '"><span class="sn">' + (i + 1) + '</span>' +
      '<div style="min-width:0"><div class="st"' + (s ? ' title="Double-click to rename"' : '') + '>' + esc(s ? slotName(i) : 'Empty slot') + '</div>' + (s ? '<div class="sm">' + meta + '</div>' : '') + '</div>' +
      '<div class="sa">' + (s ? '<button class="btn" data-a="load"' + (act && !dirty ? ' disabled' : '') + '>Load</button>' : '') + '<button class="btn pri" data-a="save">Save' + (s ? '' : ' here') + '</button>' +
      (LINKED && !s ? '' : '<button class="ib" data-a="more" title="More">' + ICONS.more + '</button>') + '</div></div>';
  }).join('');
  if (mo) moIn($('slist'), mo);
}
$('savesBtn').onclick = () => { renderSaves(); smodal.classList.add('open'); };
$('qsaveBtn').onclick = () => { if (nudge) flushNudge(); onSave(); };   // (Ctrl+S's button, beside Saves)
$('slist').addEventListener('click', e => {
  const row = e.target.closest('.srow2'); if (!row) return;
  const i = Number(row.dataset.slot), a = e.target.closest('[data-a]');
  if (!a) return;
  if (a.dataset.a === 'load') {
    if (isDirty() || (S.active == null && S.L.cats.length)) askConfirm('Load ' + slotName(i) + '?', 'The view you have now has changes that are not in a slot. Loading replaces it, and Undo can bring it back.', 'Load', () => loadSlot(i), true);
    else loadSlot(i);
  }
  if (a.dataset.a === 'save') {
    if (S.slots[i] && S.active !== i) askConfirm('Overwrite ' + slotName(i) + '?', 'The slot gets the view you have now. What it held is replaced.', 'Overwrite', () => saveTo(i));
    else saveTo(i);
  }
  if (a.dataset.a === 'more') {
    const same = smenu && smenu._slot === i; closeSmenu(); if (same) return;   // (its own button again: it only closes)
    const s = S.slots[i], m = document.createElement('div'); m.className = 'smenu'; m._slot = i;
    m.innerHTML = (s ? '<button data-m="rename">Rename</button>' + (LINKED ? '' : '<button data-m="export">Export to a file</button>') : '') + (LINKED ? '' : '<button data-m="import">Import from a file</button>') + (s ? '<button data-m="empty" class="warn">Empty this slot</button>' : '');
    const card = smodal.querySelector('.mcard'); card.appendChild(m); smenu = m;
    const ar = a.getBoundingClientRect(), cr = card.getBoundingClientRect();
    m.style.top = (ar.bottom - cr.top + card.scrollTop + 4) + 'px'; m.style.left = Math.max(8, ar.right - cr.left - m.offsetWidth) + 'px';
    if (motionMode() !== 'off') { m.style.transformOrigin = 'top right'; m.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' }); }   // (as the app's lists come in)
    m.onclick = ev => {
      const b = ev.target.closest('[data-m]'); if (!b) return; closeSmenu();
      if (b.dataset.m === 'rename') renameSlot(i);
      if (b.dataset.m === 'export') send({ t: 'export', name: slotName(i), data: S.slots[i] });
      if (b.dataset.m === 'import' && heldSlots.has(i)) toast(slotName(i) + ' is open in another program, like a sync or a backup tool. Try again in a moment');
      else if (b.dataset.m === 'import') { if (s) askConfirm('Import into ' + slotName(i) + '?', 'The layout from the file replaces what the slot holds.', 'Import', () => send({ t: 'import', slot: i })); else send({ t: 'import', slot: i }); }
      if (b.dataset.m === 'empty') askConfirm('Empty ' + slotName(i) + '?', 'The slot forgets its layout. The view you have now stays.', 'Empty slot', () => {
        S.slots[i] = null; if (S.active === i) S.active = null;
        undoUnslot(a => a === i);   // (an undo can't link the view to it again)
        saveSlot(i); saveState(); syncSaves(); renderSaves();
      });
    };
  }
});
$('slist').addEventListener('dblclick', e => { const row = e.target.closest('.srow2'); if (row && e.target.closest('.st') && S.slots[Number(row.dataset.slot)]) renameSlot(Number(row.dataset.slot)); });
smodal.addEventListener('mousedown', e => { if (smenu && !smenu.contains(e.target) && !e.target.closest('[data-a="more"]')) closeSmenu(); });
function renameSlot(i) {
  const st = $('slist').querySelector('.srow2[data-slot="' + i + '"] .st'); if (!st) return;
  const inp = document.createElement('input'); inp.value = slotName(i); inp.maxLength = 80; inp.setAttribute('aria-label', 'Slot name');
  st.innerHTML = ''; st.appendChild(inp); inp.focus(); inp.select();
  let done = false;
  const fin = keep => { if (done) return; done = true; if (keep && inp.value.trim()) { S.slots[i].name = inp.value.trim().slice(0, 80); saveSlot(i); } syncSaves(); renderSaves(); };   // (80: what a slot file keeps)
  inp.onkeydown = ev => {
    ev.stopPropagation();
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); fin(true); onSave(); return; }
    if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false);
  };
  // (a press elsewhere in Saves blurs the field on its mousedown: the name is kept at once, the list is drawn
  // again after that click, so the button pressed is still there for it)
  inp.onblur = () => {
    if (!sPress) { fin(true); return; }
    if (done) return; done = true;
    if (inp.value.trim()) { S.slots[i].name = inp.value.trim().slice(0, 80); saveSlot(i); }
    st.textContent = slotName(i);
    addEventListener('click', () => setTimeout(() => { syncSaves(); renderSaves(); }), { once: true, capture: true });
  };
}
let sPress = false;   // (a mousedown in Saves in progress)
smodal.addEventListener('mousedown', () => { sPress = true; setTimeout(() => { sPress = false; }); }, true);
function loadSlot(i) {
  snap(); slotWanted = null;   // (a load, a save, a clear or an import: the view's link is the user's now, not the one held at the start)
  S.L = clone(S.slots[i] ? S.slots[i].layout : emptyLayout());
  S.active = i; sel = null; endRelink(true);
  const n = relinkByName(); ynFixAll();
  smodal.classList.remove('open');   // you load a slot to look at it
  enterNext = true; afterChange();
  toast('Loaded ' + slotName(i) + (n ? ', ' + plural(n, 'cell') + ' re-linked by sensor name' : ''), true);
}
function saveTo(i) {
  if (heldSlots.has(i)) { toast(slotName(i) + ' is open in another program, like a sync or a backup tool. Save again in a moment'); return; }   // (its file is there, the page just hasn't got it)
  slotWanted = null;
  const name = S.slots[i] ? S.slots[i].name : 'Slot ' + (i + 1);
  S.slots[i] = { v: 1, name, layout: clone(S.L) };
  // (the undo steps of the slot it was go with it: an undo can't link the view back to the slot left alone on purpose)
  // (only the newest run of steps linked to it, back to the Load or Clear that started it)
  const was = S.active, move = st => { for (let k = st.length - 1; k >= 0; k--) { const o = JSON.parse(st[k]); if (o.host) continue; if (o.active !== was) break; o.active = i; st[k] = JSON.stringify(o); } };   // (a bin move is no view's: passed over)
  if (was !== i && was != null) { move(undoStack); move(redoStack); }   // (a view linked to no slot: its history isn't that slot's)
  S.active = i; saveSlot(i); saveState(); syncSaves(); toast('Saved to ' + slotName(i), false, 0, true);
}
function onSave() {
  if (S.active != null) { saveTo(S.active); return; }
  if (slotWanted != null) { toast(slotName(slotWanted) + ' is open in another program, like a sync or a backup tool. Save again in a moment'); return; }   // (the view's own slot, held at the start)
  const free = S.slots.findIndex((s, k) => !s && !heldSlots.has(k));
  if (free >= 0) saveTo(free); else { renderSaves(); smodal.classList.add('open'); }
}
$('clearBtn').onclick = () => askConfirm('Clear the view?', 'Your slots stay as they are, and Undo brings the view back.', 'Clear view', () => {
  // (a view already empty and linked to no slot: no undo step that changes nothing, as mutate)
  const before = snapOf(); S.L = emptyLayout(); S.active = null; slotWanted = null; sel = null; endRelink(true);
  if (snapOf() !== before) pushUndo(before); else syncUndo();
  smodal.classList.remove('open'); afterChange(); toast('View cleared', true);
});

