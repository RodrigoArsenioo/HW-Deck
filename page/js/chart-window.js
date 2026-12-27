// ---------- a chart's window: the part of its range a chart shows, as fractions a
// to b of it. The chart is the control (the wheel zooms around the pointer, a drag moves it, a double click shows the
// whole range) and so is the bar under it (drag it to move, its ends to resize, a click on the track brings the window
// there). The bar is always shown, the whole width while the window is the whole range.
// The cell popup's chart, Sessions' and Warning history's period charts and a session's own chart ----
const p2 = x => ('0' + x).slice(-2), dMon = d => d.getDate() + ' ' + GX_MON[d.getMonth()];
const winTime = (d, ws) => ws >= 2 * 86400000 ? dMon(d) : p2(d.getHours()) + ':' + p2(d.getMinutes());
function mkWin(o) {   // o.min(): the narrowest window (a fraction); o.draw(): what it shows, drawn again
  const W = { a: 0, b: 1, ta: 0, tb: 1, raf: 0, t: 0, o };
  const step = t => {
    W.raf = 0;
    const dt = W.t ? Math.min(64, t - W.t) : 1000 / 60; W.t = t;
    const k = 1 - Math.pow(0.7, dt / 16.7);
    W.a += (W.ta - W.a) * k; W.b += (W.tb - W.b) * k;
    if (Math.abs(W.ta - W.a) + Math.abs(W.tb - W.b) < 2e-4) { W.a = W.ta; W.b = W.tb; } else W.raf = requestAnimationFrame(step);
    o.draw();
  };
  // (kept within the range and at least the narrowest; glide: eased there, as the wheel and a double click do)
  W.set = (a, b, glide) => {
    const w = Math.max(o.min(), Math.min(1, b - a)); a = Math.max(0, Math.min(1 - w, a));
    W.ta = a; W.tb = a + w;
    if (!glide || !motionOn()) { cancelAnimationFrame(W.raf); W.raf = 0; W.a = W.ta; W.b = W.tb; o.draw(); }
    else if (!W.raf) { W.t = 0; W.raf = requestAnimationFrame(step); }
  };
  W.reset = () => { cancelAnimationFrame(W.raf); W.raf = 0; W.a = W.ta = 0; W.b = W.tb = 1; };
  W.whole = () => W.ta <= 1e-6 && W.tb >= 1 - 1e-6;
  // the wheel at fx (0 to 1 across the plot): the moment under the pointer stays under it
  W.wheel = (fx, dy) => { const a = W.ta, w = W.tb - a, at = a + fx * w, w2 = Math.max(o.min(), Math.min(1, w * Math.pow(1.0018, dy))); W.set(at - fx * w2, at - fx * w2 + w2, true); };
  return W;
}
// a drag of a window: the chart (pan: right goes back in time), the bar (bar), one of its ends (l, r). on(true / false):
// as it starts and ends (a pan starts once the pointer has moved 3 px: a click stays a click)
let winDrag = null;
function winGrab(W, kind, x, pw, on, touch) { winDrag = { W, kind, x, a: W.ta, b: W.tb, pw: Math.max(1, pw), moved: kind !== 'pan', on, touch }; if (winDrag.moved && on) on(true); }
function winDrop() { const D = winDrag; if (!D) return; winDrag = null; if (D.on && D.moved) D.on(false); }
document.addEventListener('mousemove', e => { const D = winDrag; if (!D || D.touch) return; if (!(e.buttons & 1)) winDrop(); else winMove(e.clientX); });   // (no button: its mouseup went elsewhere)
function winMove(x) {
  const D = winDrag, dx = x - D.x;
  if (!D.moved) { if (Math.abs(dx) < 3) return; D.moved = true; if (D.on) D.on(true); }
  const f = dx / D.pw, w = D.b - D.a, m = D.W.o.min();
  if (D.kind === 'pan') D.W.set(D.a - f * w, D.b - f * w);
  else if (D.kind === 'bar') D.W.set(D.a + f, D.b + f);
  else if (D.kind === 'l') D.W.set(Math.max(0, Math.min(D.a + f, D.b - m)), D.b);
  else D.W.set(D.a, Math.min(1, Math.max(D.b + f, D.a + m)));
}
document.addEventListener('mouseup', () => { if (winDrag && !winDrag.touch) winDrop(); });
// the bar: near an end, that end; on the window, the window; on the track, the window comes there and then drags
function winBarAt(W, bar, e) {
  const r = bar.getBoundingClientRect(), x = e.clientX - r.left, L = W.ta * r.width, R = W.tb * r.width, near = e.pointerType === 'touch' ? 22 : 7;   // (near: how far from an end still is that end, for a finger or a mouse)
  if (near > 7 && R - L < 66) return { r, x, kind: x < L - near || x > R + near ? null : x < L ? 'l' : x > R ? 'r' : 'bar' };
  if (R - L < 18) { const m = (L + R) / 2, hw = Math.max((R - L) / 2, 4); return { r, x, kind: Math.abs(x - m) <= hw ? 'bar' : x < m && x >= m - hw - 7 ? 'l' : x > m && x <= m + hw + 7 ? 'r' : null }; }   // (so a window at the narrowest zoom can still be moved, not only resized)
  return { r, x, kind: Math.abs(x - L) <= near && x <= (L + R) / 2 ? 'l' : Math.abs(x - R) <= near ? 'r' : x > L && x < R ? 'bar' : null };
}
function winBarDown(W, bar, e, on) {
  if (e.button !== 0) return; e.preventDefault();
  const h = winBarAt(W, bar, e);
  if (!h.kind) { const w = W.tb - W.ta, c = h.x / h.r.width; W.set(c - w / 2, c + w / 2, true); h.kind = 'bar'; }
  const touch = e.pointerType === 'touch' ? e.pointerId : undefined; winGrab(W, h.kind, e.clientX, h.r.width, on, touch);
  if (touch !== undefined) try { document.documentElement.setPointerCapture(touch); } catch (x) { }   // (the bar may be drawn anew under the finger)
}
function winBarCursor(W, bar, e) { if (winDrag) return; const k = winBarAt(W, bar, e).kind; bar.style.cursor = k === 'l' || k === 'r' ? 'ew-resize' : k ? 'grab' : 'pointer'; }
// a bar's parts: its window, the start and end beside its ends. t0, t1: the range's (ms); fm(date, window ms); endTxt:
// what its end says while the window ends with the range (now, today)
// (map(f): the moment, in ms, of a fraction of the range, when it isn't even, as a chart in weeks)
function winBarParts(W, t0, t1, fm, endTxt, map) {
  const o = { L: (W.a * 100).toFixed(3), R: ((1 - W.b) * 100).toFixed(3), ls: '', le: '' }, M = map || (f => t0 + (t1 - t0) * f);
  if (t1 > t0) { const ws = M(W.b) - M(W.a); o.ls = fm(new Date(M(W.a)), ws); o.le = endTxt && W.b > 0.999 ? endTxt : fm(new Date(M(W.b) - 1), ws); }
  return o;
}
const winWhole = P => P.L < 0.05 && P.R < 0.05;   // (all of it on show: on a phone the bar then says no dates, the chart's own do)
function winBarDraw(bar, P) {
  const i = bar.firstElementChild, ls = bar.children[1], le = bar.children[2];
  i.style.left = P.L + '%'; i.style.right = P.R + '%'; setText(ls, P.ls); setText(le, P.le); bar.classList.toggle('whole', winWhole(P));
  ls.style.right = 'calc(' + (100 - P.L) + '% + 10px)'; le.style.left = 'calc(' + (100 - P.R) + '% + 10px)';
}
const winBarHtml = (P, act) => '<span class="mbar in' + (act ? ' act' : '') + (winWhole(P) ? ' whole' : '') + '"><i style="left:' + P.L + '%;right:' + P.R + '%"></i><span class="ls" style="right:calc(' + (100 - P.L) + '% + 10px)">' + esc(P.ls) + '</span><span class="le" style="left:calc(' + (100 - P.R) + '% + 10px)">' + esc(P.le) + '</span></span>';
// (a chart in a list that scrolls: the wheel zooms only once the list has stopped, so scrolling past a chart scrolls on)
let winScrolled = 0;
document.addEventListener('scroll', e => { if (e.target !== document && e.target.closest && e.target.closest('#gmodal, #wmodal, #modal')) winScrolled = performance.now(); }, true);
const winWheelOk = () => performance.now() - winScrolled > 450;
// a chart window's controls on el (see mkWin): the wheel zooms around the pointer, a drag moves the window, a double
// click shows it all. at(e): the plot under the pointer, { W, geo() } with geo() its [left, padding, width], or null;
// grab(v, h): a drag starts / ends on h; bar(e) (optional): { W, el, on } for a window's bar under the pointer
// (fingers, on a phone or a touch screen: two on a chart zoom it and move it in time, what was under each stays under it;
// two quick taps show the whole range; one on the bar drags it. One finger along a chart reads it: phone.js)
const PZ = { p: new Map(), el: null, on: null, raf: 0, skip: null, tap: 0, tx: 0 };   // (p: the fingers down, id to x; on: two of them at work; skip: the one left over, until it lifts)
function pzDraw() {
  PZ.raf = 0; const o = PZ.on; if (!o) return; const f = i => (PZ.p.get(i) - o.x0) / o.pw, f1 = f(o.i1), d = Math.max(0.04, f(o.i2) - f1), w = Math.max(o.h.W.o.min(), Math.min(1, (o.u2 - o.u1) / d));
  const a = (o.u1 + o.u2) / 2 - (f1 + d / 2) * w; o.h.W.set(a, a + w);
}
function pzDown(el, at, grab, e) {
  const h = at(e); if (!h) return; if (e.isPrimary) PZ.p.clear(); if (PZ.el !== el) { PZ.p.clear(); PZ.el = el; } PZ.p.set(e.pointerId, e.clientX);
  if (PZ.p.size === 1) { const now = performance.now(); if (now - PZ.tap < 320 && Math.abs(e.clientX - PZ.tx) < 26) { PZ.tap = 0; if (!h.W.whole()) tipHide(); h.W.set(0, 1, true); } else { PZ.tap = now; PZ.tx = e.clientX; } return; }
  if (PZ.p.size !== 2 || PZ.on) return;
  const g = h.geo(), [i1, i2] = [...PZ.p.keys()].sort((x, y) => PZ.p.get(x) - PZ.p.get(y)), W = h.W, u = i => W.ta + (PZ.p.get(i) - g[0] - g[1]) / g[2] * (W.tb - W.ta);
  PZ.tap = 0; PZ.skip = null; PZ.on = { h, grab, i1, i2, x0: g[0] + g[1], pw: Math.max(1, g[2]), u1: u(i1), u2: u(i2) }; winDrag = { W, kind: 'pinch', touch: true, moved: true, on: v => grab(v, h) }; for (const i of PZ.p.keys()) try { document.documentElement.setPointerCapture(i); } catch (x) { } grab(true, h);
}
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') return; if (winDrag && winDrag.touch === e.pointerId) { winMove(e.clientX); return; }
  if (!PZ.p.has(e.pointerId)) return; if (Math.abs(e.clientX - PZ.p.get(e.pointerId)) > 10) PZ.tap = 0; if (!PZ.on) return; PZ.p.set(e.pointerId, e.clientX); if (!PZ.raf) PZ.raf = requestAnimationFrame(pzDraw);
});
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, e => {
  if (e.pointerType !== 'touch') return; if (PZ.skip === e.pointerId) PZ.skip = null; if (winDrag && winDrag.touch === e.pointerId) winDrop();
  if (t === 'pointercancel') PZ.tap = 0; if (!PZ.p.delete(e.pointerId) || !PZ.on) return; if (PZ.raf) { cancelAnimationFrame(PZ.raf); PZ.raf = 0; } PZ.on = null; PZ.skip = [...PZ.p.keys()][0]; winDrop();
}, true);
window.addEventListener('pointermove', e => { if (PZ.skip != null && e.pointerId === PZ.skip) { if (PZ.p.has(e.pointerId)) PZ.p.set(e.pointerId, e.clientX); e.stopImmediatePropagation(); } }, true);
const pzHold = e => { if (PZ.on && e.cancelable) e.preventDefault(); };   // (on what the finger landed on too: a chart drawn anew under it is out of the page, and the page would scroll)
function winWire(el, at, grab, bar) {
  el.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; const b = bar && bar(e); if (b) winBarDown(b.W, b.el, e, b.on); else { e.target.addEventListener('touchmove', pzHold, { passive: false }); pzDown(el, at, grab, e); } });
  el.addEventListener('touchmove', e => { if ((PZ.on || (winDrag && winDrag.touch !== undefined)) && e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('wheel', e => {
    const h = at(e); if (!h || !winWheelOk()) return;
    e.preventDefault(); const g = h.geo();
    h.W.wheel(Math.max(0, Math.min(1, (e.clientX - g[0] - g[1]) / g[2])), e.deltaMode ? e.deltaY * 33 : e.deltaY);
  }, { passive: false });
  el.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    const b = bar && bar(e); if (b) { winBarDown(b.W, b.el, e, b.on); return; }
    const h = at(e); if (!h) return;
    e.preventDefault(); winGrab(h.W, 'pan', e.clientX, h.geo()[2], v => grab(v, h));
  });
  el.addEventListener('dblclick', e => { const h = at(e); if (h) { e.preventDefault(); h.W.set(0, 1, true); } });
  if (bar) el.addEventListener('mousemove', e => { const b = bar(e); if (b) winBarCursor(b.W, b.el, e); });
}

