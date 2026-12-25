// ---------- a phone's popup is pulled down to close it, the way it came up: by its head at any time, by what is in it
// while that is at its top (else the finger scrolls). It is under the finger all the way, and let go it goes on down at the
// finger's speed, or back up when it was not far. Task Manager's page about one program is pulled by itself, back to the list.
// A finger that scrolls it back to its top and goes on down takes it along from there (PL.hand: the browser scrolls with that finger
// too, so nothing can be held back; no list stretches past its end, phone.css). Then only pulled far closes it, a throw to the top doesn't ----------
let PL = null, plMine = false, plFar = null;   // (the finger's work so far; plMine: an event of our own goes out; plFar: what hears the finger on the spot itself)
// where an element's own transform has it now, down from its place
const plAt = el => { const t = getComputedStyle(el).transform; return t === 'none' ? 0 : new DOMMatrix(t).m42; };
const plLow = el => Math.max(1, innerHeight - (el.getBoundingClientRect().top - plAt(el)));   // (from its place to all of it off the screen)
const plMs = (way, v) => Math.round(Math.max(170, Math.min(340, 2.25 * way / Math.max(v, 0.1))));   // (SHEET_EASE starts at 2.25 times its middle speed: the first frame goes on as fast as the finger was)
function pullWatch(m) {
  m.addEventListener('scroll', e => { m._plScroll = performance.now(); const p = PL; if (p && p.on && p.hand && p.now > 0 && p.sc.includes(e.target) && e.target.scrollTop > 0) e.target.scrollTop = 0; }, { capture: true, passive: true });   // (back up with the finger: first the popup, then what is in it)
  m.addEventListener('pointerdown', e => { m._plId = e.pointerId; }, true);
  m.addEventListener('touchstart', e => pullStart(m, e), { passive: true });
  m.addEventListener('touchmove', pullMove, { passive: false });
  m.addEventListener('touchend', e => pullEnd(e, false), { passive: false }); m.addEventListener('touchcancel', e => pullEnd(e, true));
}
function pullStart(m, e) {
  if (e.touches.length > 1) { pullEnd(e, true); return; }   // (a second finger: back, that is no pull)
  if (PL && PL.on) pullEnd(e, true); PL = null; if (plFar) plFar.abort(); plFar = null; const el = e.target, t = e.touches[0]; if (e.defaultPrevented || !el.closest || !isSheet(m) || !m.classList.contains('open') || (gd && !gd.away)) return;
  const page = el.closest('#tkP'), box = page || popCard(m); if (!box || !box.contains(el) || page && page.inert) return;
  const top = el.closest('.mhead, .pn .hd');
  // (a finger that has its own work there: a slider, a bar, a grip, a box to type in)
  if (el.closest('input[type=range], textarea, select') || el === document.activeElement && el.matches('input')) return;
  const sc = []; for (let x = el; x && x !== m; x = x.parentElement) { const c = getComputedStyle(x); if (c.touchAction === 'none') return; if (/auto|scroll/.test(c.overflowY)) sc.push(x); if (x === box) break; }
  // (not at its top yet, or thrown there a moment ago: it scrolls first)
  const hand = !top && (sc.some(x => x.scrollTop > 0) || performance.now() - (m._plScroll || -1e4) < 250);
  PL = { m, el, box, page: !!page, x: t.clientX, y: t.clientY, on: false, pts: [], sc, hand, top: null };
  // (what is under the finger can be drawn anew meanwhile: a finger is then heard by the piece it landed on alone, out of the page)
  const o = { passive: false, signal: (plFar = new AbortController()).signal }, far = f => x => { if (!m.contains(el)) f(x); };
  el.addEventListener('touchmove', far(pullMove), o); el.addEventListener('touchend', far(x => pullEnd(x, false)), o); el.addEventListener('touchcancel', far(x => pullEnd(x, true)), o);
}
// (closed by something else while the finger is on it: the program ended, its cell went away. That goes on by itself)
const plLost = p => p.page ? p.box.inert || !p.box.isConnected : p.on ? p.m._pl !== p : !p.m.classList.contains('open');
function pullMove(e) {
  const p = PL; if (!p) return; if (plLost(p)) { PL = null; return; } if (e.touches.length > 1) { pullEnd(e, true); return; }
  const t = e.touches[0], dx = t.clientX - p.x, dy = t.clientY - p.y;
  if (!p.on) {
    if (e.defaultPrevented) { PL = null; return; }   // (a chart being zoomed)
    if (!e.cancelable) p.hand = true;   // (it scrolls already)
    if (p.hand) {
      if (p.sc.some(x => x.scrollTop > 0)) { p.top = null; p.x = t.clientX; p.y = t.clientY; return; }   // (sideways is told from where the list is back at its top)
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { PL = null; return; }   // (a row swiped sideways)
      if (p.top === null || t.clientY < p.top) p.top = t.clientY; if (t.clientY - p.top < 6 || Math.abs(dx) > Math.abs(dy)) return; pullOn(p, t);
    } else {
    if (!dx && !dy) return; if (dy <= 0 || Math.abs(dx) > dy) { if (Math.hypot(dx, dy) > 3) { if (-dy > Math.abs(dx) && p.sc.some(x => x.scrollHeight > x.clientHeight)) p.hand = true; else PL = null; } return; }   // (up first: it scrolls, and can come back to its top with the same finger)
    if (dy < 6) return; pullOn(p, t);   // (not held back before: an iPhone takes no tap from a finger whose first step was)
    }
  }
  const y = Math.max(0, p.at + t.clientY - p.y0); if (e.cancelable && !(p.hand && y <= 0)) e.preventDefault();   // (back in its place: the finger scrolls again)
  p.now = y; p.pts.push([e.timeStamp, y]); while (p.pts.length > 2 && e.timeStamp - p.pts[0][0] > 90) p.pts.shift();
  p.box.style.transform = 'translateY(' + y.toFixed(1) + 'px)'; if (p.dim) p.m.style.backgroundColor = p.dim(1 - Math.min(1, y / p.H));
}
// it moves: from where it is (also one still on its way up), and what the finger began on is let go, as when a page scrolls
function pullOn(p, t) {
  const m = p.m, a = document.activeElement; p.on = true; p.t0 = performance.now(); p.y0 = t.clientY; p.at = plAt(p.box); p.H = plLow(p.box);
  plMine = true; try { p.el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: m._plId, pointerType: 'touch', isPrimary: true })); } finally { plMine = false; }
  if (a && p.box.contains(a) && a.matches('input, textarea')) a.blur(); tipHide();
  if (p.page) tkPageLift(p.box);
  else { popStop(m); m.style.transition = 'none'; const c = (getComputedStyle(m).backgroundColor.match(/[\d.]+/g) || []).map(Number), k = c.length === 4 ? c[3] : 1; p.dim = f => 'rgba(' + c.slice(0, 3).join(', ') + ', ' + (k * f).toFixed(3) + ')'; m._pl = p; }
  p.box.style.transition = 'none'; p.now = p.at;
}
function pullEnd(e, stop) {
  const p = PL; PL = null; if (!p || !p.on || plLost(p)) return; if (e.cancelable && e.type === 'touchend') e.preventDefault();   // (no click where the finger was lifted)
  if (p.hand && p.now > 0) for (const x of p.sc) if (x.scrollTop > 0) x.scrollTop = 0;
  const l = p.pts, n = l.length, v = n > 1 && e.timeStamp - l[n - 1][0] < 80 ? (l[n - 1][1] - l[0][1]) / Math.max(1, l[n - 1][0] - l[0][0]) : 0; p.v = v;
  if (!stop && p.now > 12 && v > -0.05 && (p.hand ? p.now > Math.min(0.35 * p.H, 260) && (v < 0.6 || performance.now() - p.t0 > 350) : v > 0.5 || p.now + v * 160 > Math.min(0.3 * p.H, 220))) {   // (thrown, or far enough)
    if (p.page) { p.box._v = v; tkSelect(0); return; }
    if (!motionOn()) p.m.style.transition = '';   // (no flight: it fades where it was let go)
    const b = p.m.querySelector('.mclose'); if (b) b.click(); else { p.m.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); p.m.classList.remove('open'); } if (!p.m.classList.contains('open')) return;   // (shrinkHome takes it from here)
  }
  if (p.page) { tkPageBack(p.box); return; }
  const m = p.m, y = p.now, bg = m.style.backgroundColor; pullOff(m); if (!motionOn() || y < 1) return;
  m._grow = p.box.animate([{ transform: 'translateY(' + y.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 320, easing: SHEET_EASE }); m._dimIn = m.animate([{ backgroundColor: bg }, {}], { duration: 320, easing: SHEET_EASE });
}
// the popup as the page's styles have it again
function pullOff(m) { const p = m._pl; if (!p) return; m._pl = null; m.style.backgroundColor = ''; p.box.style.transform = ''; void p.box.offsetWidth; m.style.transition = p.box.style.transition = ''; }
// (while it is pulled nothing else hears that finger)
if (PHONE) for (const t of ['pointermove', 'pointerup']) window.addEventListener(t, e => { if (PL && PL.on && !plMine && e.pointerType === 'touch') e.stopImmediatePropagation(); }, true);
