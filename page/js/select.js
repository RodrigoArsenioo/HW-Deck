// ---------- selecting: a cell, a category, or nothing (the view) ----------
function selectCat(id) {
  if (relinkFor) endRelink();
  nmOnly = null;
  sel = null; selCat = id; DR.R.byPick = true; DR.R.pickT = Date.now();   // clicking it again brings its settings back
  for (const el of document.querySelectorAll('#view .dc.sel')) el.classList.remove('sel');
  for (const el of document.querySelectorAll('#view .dcat')) el.classList.toggle('csel', el.dataset.cat === id);
  { const c = catById(id); if (c) live.textContent = c.name + ' selected'; }
  renderInsp();
}
function clearSel() {
  if (relinkFor) endRelink();
  nmOnly = null;
  if (sel || selCat) live.textContent = 'Nothing selected';
  sel = null; selCat = null;
  for (const el of document.querySelectorAll('#view .dc.sel, #view .dcat.csel')) el.classList.remove('sel', 'csel');
  renderInsp();
}
// repeated layout keys close together are one undo step
let keyStep = { t: 0, n: -1 };
function keyLayout(fn) {
  // (counted in steps taken: the stack's length stops changing at its cap; the same item in the same view, so a key
  // on another category, or in another view, within 800 ms is a step of its own)
  const who = sel || selCat, vn = S.screen;
  const merge = Date.now() - keyStep.t < 800 && undoSeq === keyStep.n && keyStep.n > 0 && keyStep.who === who && keyStep.vn === vn, n0 = undoSeq;
  fn();
  if (merge && undoSeq === n0 + 1) undoStack.pop();   // (the press's own step: the burst stays one)
  if (undoSeq === n0 && !merge) keyStep.t = 0;   // (a key that changed nothing starts no burst: the next one isn't merged into an earlier change)
  else keyStep = { t: Date.now(), n: undoSeq, who, vn };
  if (merge && undoStack.length && bareStep(undoStack[undoStack.length - 1]) === snapOf()) { undoStack.pop(); keyStep.t = 0; }   // (the burst came back where it started: no step that changes nothing)
  syncUndo();
}
function focusCat(id) { const h = document.querySelector('#view .dcat[data-cat="' + id + '"] .dch'); if (h) h.focus({ preventScroll: false }); }
function swapCats(a, b) { dropCat({ target: { zone: 'swap', cat: b }, data: a, auto: !isCustom(S.screen), rows: rowsNow() }); }

