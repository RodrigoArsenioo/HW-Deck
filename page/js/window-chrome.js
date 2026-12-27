// ---------- window chrome: the title bar is the caption, the edges resize ----------
$('wmin').onclick = () => send({ t: 'win', a: 'min' });
$('wmax').onclick = () => send({ t: 'win', a: 'max' });
$('wclose').onclick = () => send({ t: 'win', a: 'close' });
const EDGE = 6;
function edgeZone(x, y) {
  if (PHONE) return null;   // (no window to size there)
  if (feed.winMax) return null;   // (maximized: nothing to resize, the top edge drags the title bar)
  const w = innerWidth, h = innerHeight, l = x < EDGE, r = x > w - EDGE, t = y < EDGE, b = y > h - EDGE;
  if (t && l) return 'tl'; if (t && r) return 'tr'; if (b && l) return 'bl'; if (b && r) return 'br';
  return l ? 'l' : r ? 'r' : t ? 't' : b ? 'b' : null;
}
const CURSORS = { l: 'ew-resize', r: 'ew-resize', t: 'ns-resize', b: 'ns-resize', tl: 'nwse-resize', br: 'nwse-resize', tr: 'nesw-resize', bl: 'nesw-resize' };
function onScrollbar(e) {
  for (let n = e.target; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 1 && n.clientWidth) { const r = n.getBoundingClientRect(); if (e.clientX >= r.left + n.clientLeft + n.clientWidth && e.clientX <= r.right) return true; }
  }
  return false;
}
const zoneAt = e => { const z = edgeZone(e.clientX, e.clientY); return z && (z === 'r' || z === 'tr' || z === 'br') && onScrollbar(e) ? null : z; };
document.addEventListener('mousemove', e => { if (host && !drag) document.body.style.cursor = CURSORS[zoneAt(e)] || ''; });
document.addEventListener('mousedown', e => { if (!host || e.button !== 0) return; const z = zoneAt(e); if (z) { e.preventDefault(); e.stopPropagation(); send({ t: 'win', a: 'resize:' + z }); } }, true);
// an older WebView2 can't make the title bar a caption: then the page asks the host to drag the window
$('titlebar').addEventListener('mousedown', e => { if (host && !feed.nonClient && e.button === 0 && !e.target.closest('button, nav')) send({ t: 'drag' }); });
// (a popup open: its dim lies over the title bar too. A press on the dim over the title bar, its buttons and the
// view's tabs aside, takes the window as the title bar does. The host says how it ended (dragEnd): the window moved,
// the popup stays; let go where it was, a click, the popup closes as a press anywhere else on the dim closes it (the
// release never reaches the page, the window's move takes it). Before the popups' own mousedown: this one is on the
// way down)
let dimDrag = null;   // (the popup whose dim over the title bar is held)
document.addEventListener('mousedown', e => {
  if (PHONE || !host || e.button !== 0 || !e.isTrusted || !(e.target.matches && e.target.matches('.modal.open'))) return;
  if (zoneAt(e)) return;   // (the window's edge: a resize, the listener above has it; taken here too, or the popup would close when the resize ends)
  const r = $('titlebar').getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
  if (document.elementsFromPoint(e.clientX, e.clientY).some(x => x.closest && x.closest('#titlebar button, #titlebar nav'))) return;
  e.preventDefault(); e.stopPropagation();
  dimDrag = e.target;
  send({ t: 'drag', end: 1 });
}, true);
// (the press that closes a popup, sent to it as its own dim would get it)
function dimDragEnd(moved) {
  const m = dimDrag; dimDrag = null;
  if (moved || !m || !m.isConnected || !m.classList.contains('open')) return;
  m.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: Math.round(innerWidth / 2), clientY: Math.round(innerHeight / 2) }));   // (in the middle: a press at the window's edge is a resize)
}

