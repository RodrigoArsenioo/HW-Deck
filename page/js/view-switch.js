// ---------- views: Tiles, Overview, Grid ----------
let slotWanted = null;
let gzDragCancel = null;   // (a Customize row being dragged: how to drop it nowhere)
let stateGen = 0;   // (which view the host sent last: a save says it, so one made before a newer view is dropped)
let heldSlots = new Set();   // (the slots another program held when the page asked: shown empty, not free)
let wantScreen = null, screenRaf = 0;   // a view asked for by a click, drawn on the next frame (requestScreen)
// where a sliding pill goes to sit exactly on its button, as translateX and width for the pill: to the fraction of a
// pixel (offsetLeft and offsetWidth round to whole ones, a screen pixel or more off at 2x), as laid out (a box growing
// open, a button's press scale aside), the pill's own CSS left taken off
function pillTo(ind, b) {
  const c = b.offsetParent, w = parseFloat(getComputedStyle(b).width) || b.offsetWidth;
  if (!c) return { x: b.offsetLeft, w };
  const cs = getComputedStyle(c), cr = c.getBoundingClientRect(), r = b.getBoundingClientRect(), k = cr.width / (parseFloat(cs.width) || c.offsetWidth) || 1;
  return { x: ((r.left + r.right) / 2 - cr.left) / k - (parseFloat(cs.borderLeftWidth) || 0) - w / 2 - (parseFloat(getComputedStyle(ind).left) || 0), w };
}
function pillPut(ind, b) { const P = pillTo(ind, b); ind.style.width = P.w + 'px'; ind.style.transform = 'translateX(' + P.x + 'px)'; return P; }
function placeTabInd(still, to) {
  for (const x of document.querySelectorAll('#screens button[data-s]')) x.setAttribute('aria-current', x.classList.contains('active') ? 'page' : 'false');
  const b = document.querySelector('#screens button[data-s="' + (to || wantScreen || S.screen) + '"]'), ind = $('tabind');
  if (!b) return;
  ind.classList.toggle('still', !!still); pillPut(ind, b);
}
const markScreen = s => { for (const b of document.querySelectorAll('#screens button[data-s]')) b.classList.toggle('active', b.dataset.s === s); };   // (the tab of view s lit)
function showScreen(s, first) {
  const order = ['tiles', 'overview', 'grid'];
  slideDir = first ? 0 : Math.sign(order.indexOf(s) - order.indexOf(S.screen));
  S.screen = s; preview = null;
  markScreen(s);
  placeTabInd(!!first);
  if (!first) saveState();
  hidePrev();
  renderView(true);
  if (S.edit) renderInsp();   // the settings of the view (or of a category) in this view
}
// a click (or 1 2 3) moves the tab at once and draws that view on the next frame: clicks faster than a view draws
// don't queue a drawing each, only the view they end on is drawn
function requestScreen(s) {
  wantScreen = s;
  markScreen(s);
  placeTabInd(false, s);
  if (!screenRaf) screenRaf = requestAnimationFrame(() => setTimeout(() => { screenRaf = 0; const t = wantScreen; wantScreen = null; if (t && t !== S.screen) showScreen(t); }, 0));   // (built once the click's frame is painted: the pill glides at once, not after the build)
}
$('screens').addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (b) requestScreen(b.dataset.s); });

