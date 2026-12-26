// ---------- events: the view ----------
function setEdit(on) {
  if (PHONE) return;   // (the layout is made on the PC)
  // (a cell, a grip or a Storage row still held, not moved yet: it lets go, and its release does nothing)
  if (drag) { cancelPid = drag.pid; endDrag(true); }
  if (rs) { cancelPid = rs.pid; endHandle(true); }
  editPress = null;
  const entering = on && !app.classList.contains('editing'), leaving = !on && app.classList.contains('editing') && motionMode() !== 'off';
  // (what edit mode adds or takes away, its empty categories and Re-link, glides; leaving, the open drawers slide out
  // instead of vanishing: 'leaving' keeps them shown while they go)
  const was = (entering || leaving) && motionMode() !== 'off' && !document.hidden ? catRects() : null;
  clearTimeout(app._lvT); app.classList.remove('leaving');
  S.edit = on; app.classList.toggle('editing', on);
  if (leaving) { app.classList.add('leaving'); app._lvT = setTimeout(() => app.classList.remove('leaving'), spdMs(320)); }
  if (entering) lastvAsk(cellKeys());   // (Re-link shows in edit mode: the 7 days counted from what the host knows now)
  // (the strip pops in as you go into edit mode, only then: a CSS animation keyed on the motion setting would replay
  // it whenever a game left the front)
  if (entering && motionMode() !== 'off') $('editbar').animate([{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], { duration: 220, easing: EASE });
  $('editBtn').classList.toggle('on', on); $('editBtn').setAttribute('aria-pressed', on);
  preview = null;
  if (!on) { sel = null; selCat = null; endRelink(true); if (rowKeys.length) { rowKeys = []; subscribe(); } }   // (Storage gone: its rows no longer streamed)
  syncDrawers();
  hidePrev(); saveState();
  renderView(false); if (was) playFlip(was); renderStorage(); renderInsp(); placeTabInd(true);
}
$('editBtn').onclick = () => setEdit(!S.edit);
function newCategory() {
  mutate(() => S.L.cats.push({ id: nid('c'), name: catNameNew(), collapsed: false, cells: [] }));
  const all = document.querySelectorAll('#view .dcat'), el = all[all.length - 1];
  if (el) { el.scrollIntoView({ block: 'nearest' }); renameCat(el); }
}
$('newcat').onclick = newCategory; $('addCat').onclick = newCategory;
