// ---------- views: Tiles, Overview, Grid ----------
let slotWanted = null;
let gzDragCancel = null;   // (a Customize row being dragged: how to drop it nowhere)
let stateGen = 0;   // (which view the host sent last: a save says it, so one made before a newer view is dropped)
let heldSlots = new Set();   // (the slots another program held when the page asked: shown empty, not free)
let wantScreen = null, screenRaf = 0;   // a view asked for by a click, drawn on the next frame (requestScreen)
// where a sliding pill goes to sit exactly on its button, as translateX and width for the pill: to the fraction of a
// pixel (offsetLeft and offsetWidth round to whole ones, a screen pixel or more off at 2x), as laid out (a box growing
// open, a button's press scale aside), the pill's own CSS left taken off
const pillRO = new ResizeObserver(es => { for (const e of es) {   // (its row of buttons got another width, a phone turned or a window resized: on its button again, at once)
  const c = e.target, w = e.contentRect.width, was = c._pw; c._pw = w; if (was == null || !w || Math.abs(w - was) < 0.5) continue;
  const ind = c.querySelector(':scope > .ind, :scope > .ri'), b = c.querySelector(':scope > button.on, :scope > button.active'); if (!ind || !b) continue;
  ind.classList.add('still'); for (const a of ind.getAnimations()) a.cancel(); pillPut(ind, b); void ind.offsetWidth; ind.classList.remove('still');
} });
function pillTo(ind, b) {
  const box = ind.parentElement; if (box && !box._pro) { box._pro = true; pillRO.observe(box); }
  const c = b.offsetParent, w = parseFloat(getComputedStyle(b).width) || b.offsetWidth;
  if (!c) return { x: b.offsetLeft, w };
  const cs = getComputedStyle(c), cr = c.getBoundingClientRect(), r = b.getBoundingClientRect(), k = cr.width / (parseFloat(cs.width) || c.offsetWidth) || 1;
  return { x: ((r.left + r.right) / 2 - cr.left) / k - (parseFloat(cs.borderLeftWidth) || 0) - w / 2 - (parseFloat(getComputedStyle(ind).left) || 0), w };
}
function pillPut(ind, b) { const P = pillTo(ind, b); ind.style.width = P.w + 'px'; ind.style.transform = 'translateX(' + P.x + 'px)'; return P; }
// the way over is one motion, on the GPU: the place and a stretch from the left edge for the width, together. As a
// slide and a width of their own the slide went on while the page was held (a view drawn the first time: ~400 ms) and
// the width waited: the pill stood on Grid as wide as Overview, over the bar's edge. was: where it is seen now
function pillGlide(ind, b, still) {
  const c = ind.offsetParent, put = ind.style.transform + ind.style.width; let was = null;
  if (!still && c && motionMode() !== 'off') {
    const cs = getComputedStyle(c), cr = c.getBoundingClientRect(), r = ind.getBoundingClientRect(), k = cr.width / (parseFloat(cs.width) || c.offsetWidth) || 1;
    was = { x: (r.left - cr.left) / k - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(getComputedStyle(ind).left) || 0), w: r.width / k };
  }
  const P = pillPut(ind, b);
  if (ind.style.transform + ind.style.width === put) return;   // (there, or on its way there)
  for (const a of ind.getAnimations()) a.cancel();
  if (was && was.w && P.w) ind.animate([{ transform: 'translateX(' + was.x + 'px) scaleX(' + was.w / P.w + ')' }, { transform: 'translateX(' + P.x + 'px) scaleX(1)' }], { duration: 300, easing: EASE });
}
function placeTabInd(still, to) {
  for (const x of document.querySelectorAll('#screens button[data-s]')) x.setAttribute('aria-current', x.classList.contains('active') ? 'page' : 'false');
  const b = document.querySelector('#screens button[data-s="' + (to || wantScreen || S.screen) + '"]'), ind = $('tabind');
  if (!b) return;
  pillGlide(ind, b, still);
}
const markScreen = s => { for (const b of document.querySelectorAll('#screens button[data-s]')) b.classList.toggle('active', b.dataset.s === s); };   // (the tab of view s lit)
function showScreen(s, first) {
  const order = ['tiles', 'overview', 'grid'];
  slideDir = first ? 0 : Math.sign(order.indexOf(s) - order.indexOf(S.screen));
  S.screen = s; preview = null;
  markScreen(s); tmViewLit(s);
  placeTabInd(!!first);
  if (!first) saveState();
  hidePrev();
  renderView(true);
  if (S.edit) renderInsp();   // the settings of the view (or of a category) in this view
}
// a click (or 1 2 3) moves the tab at once and draws that view on the next frame: clicks faster than a view draws
// don't queue a drawing each, only the view they end on is drawn
function requestScreen(s) {
  if (s !== 'tasks') tmViewLit(s); if (!tmStays()) tmenuClose();   // (the "..." menu open and a key pressed: it goes with the new view lit)
  if (s === 'tasks') { tasksOn(); return; }   // (4: Task Manager, a popup)
  if (GS.scr && tmStays()) { GS.scr = null; saveState(); }   // (picked in the guide: theirs now, not the view it started in)
  wantScreen = s; tmViewLit(s);
  markScreen(s);
  placeTabInd(false, s);
  if (!screenRaf) screenRaf = requestAnimationFrame(() => setTimeout(() => { screenRaf = 0; const t = wantScreen; wantScreen = null; if (t && t !== S.screen) showScreen(t); }, 0));   // (built once the click's frame is painted: the pill glides at once, not after the build)
}
$('screens').addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (b) requestScreen(b.dataset.s); });

