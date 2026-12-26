// ---------- odometer numbers: the digits roll to their new places, forward when it goes up, back when it goes down ----------
const REEL = '0123456789'.repeat(3).split('').join('\n');   // three turns of digits: rest in the middle one, roll into a neighbour
const reelFill = rl => { if (!rl.firstChild) rl.textContent = REEL; };   // (the digits of a reel: from its first roll on)
const reelAt = (rl, p) => { rl._p = p; rl.style.transform = 'translateY(' + (-p * 100 / 30).toFixed(4) + '%)'; };
const ODO_HOLD = 1500;
// numbers held back by ODO_HOLD wait in one set and roll together, not each on its own timer
const odoWait = new Set();
let odoT = 0;
function odoFlush() {
  clearTimeout(odoT); odoT = 0;
  const now = performance.now();
  let next = Infinity, caps = false;
  for (const el of [...odoWait]) {
    if (!el.isConnected) { odoWait.delete(el); continue; }
    const left = ODO_HOLD - (now - el._at);
    if (left <= 150) { odoWait.delete(el); const p = el._pend; el._pend = null; if (p != null) odo(el, p, true); if (el._cap) { el._cap(); el._cap = null; caps = true; } }   // due: shown now, its caption with it
    else next = Math.min(next, left);
  }
  if (caps) capMeasure();
  if (next < Infinity && !odoT) odoT = setTimeout(odoFlush, next);
}
let catchUp = false;   // (this draw brings minutes the page missed, back from the tray: shown at once)
// (a number gaining or losing a digit (GPU usage 7 to 16, GPU power 97.6 to 121.7) moves in Full as every other
// change: the digits that stay (lined up from the right) roll to their new value and slide to their new place, a new
// digit rolls in from below (from above going down), a dropped one rolls out, a new or dropped point or comma fades,
// the unit after the number slides along. Taken before the number is drawn anew; its answer runs after)
const ODO_EASE = 'cubic-bezier(0.33, 1, 0.68, 1)';   // (easeOut's curve: the slides keep time with the rolls)
// (a digit that comes or goes travels with the kept ones and rolls exactly while the digit beside it wraps, never
// standing still under the others or rolling on its own clock ("19" between 8 and 13). Distances in the number's own
// px, so a number drawn smaller (zoom, the picker's cells) slides right)
function odoFlip(el, old, up) {
  for (const g of el.querySelectorAll(':scope > .odg')) g.remove();   // (one still going out from the last change)
  const { z, u, u0, was } = nsMeasure(el, old);
  if (was.length !== old.length) return null;
  return s => {
    const R2 = el.getBoundingClientRect(), kids = [...el.children], off = s.length - old.length, kept = new Set(), o2 = { duration: ROLL_MS, easing: ODO_EASE };
    const X = kids.map(k => (k.getBoundingClientRect().left - R2.left) / z), uL = u ? u.getBoundingClientRect().left : 0;   // (every place read first, then the moves: a read between two of them works the page out again)
    const isNew = (o, ch) => !o || (nsIsD(o.ch) ? !nsIsD(ch) : o.ch !== ch);
    let K = 0;   // (the kept ones' shift, all the same: a coming / going digit travels with it)
    for (let j = kids.length - 1; j >= 0; j--) { const i = j - off, o = i >= 0 && i < was.length ? was[i] : null; if (!isNew(o, s[j])) { K = o.x - X[j]; break; } }
    const comes = []; let lead = null;
    kids.forEach((sp, j) => {
      const i = j - off, o = i >= 0 && i < was.length ? was[i] : null, ch = s[j];
      if (isNew(o, ch)) { comes.push([sp, ch]); if (Math.abs(K) > 0.5) clkAnim(sp, [{ transform: 'translateX(' + K.toFixed(1) + 'px)' }, { transform: 'none' }], o2); return; }
      kept.add(i);
      if (nsIsD(ch)) { const c = el._ocells[j]; if (c && c.rl) { reelAt(c.rl, +o.ch + 10); rollTo(c, +ch, up); if (!lead) lead = c; } }
      const dx = o.x - X[j];
      if (Math.abs(dx) > 0.5) clkAnim(sp, [{ transform: 'translateX(' + dx.toFixed(1) + 'px)' }, { transform: 'none' }], o2);
    });
    // (a counter gains or drops a digit when the digit beside it wraps, 9 to 0 going up, 0 to 9 going down: the coming /
    // going digit follows that digit's reel step for step (nsFollow). No wrap in its roll: over the whole roll)
    const lr = lead && rolling.has(lead.rl) ? lead.rl : null, wraps = !!lr && (up ? lr._to >= 20 : lr._to <= 9);
    const fol = (x, in_, isDig) => {   // x: the digit's own face (.odh) or the whole span (a point, a comma)
      const set = k => { if (isDig) x.style.transform = 'translateY(' + ((in_ ? (1 - k) : k) * (up === in_ ? 100 : -100)).toFixed(2) + '%)'; else x.style.opacity = (in_ ? k : 1 - k).toFixed(3); };
      if (wraps) { set(0); (lr._fol = lr._fol || []).push({ at: set, end() { set(1); x.style.transform = ''; x.style.opacity = in_ ? '' : '0'; if (isDig && in_ && x.parentNode) x.parentNode.classList.remove('odin'); } }); lr._up = up; return; }
      const a = clkAnim(x, isDig ? [{ transform: 'translateY(' + (in_ ? (up ? 100 : -100) : 0) + '%)' }, { transform: 'translateY(' + (in_ ? 0 : (up ? -100 : 100)) + '%)' }] : [{ opacity: in_ ? 0 : 1 }, { opacity: in_ ? 1 : 0 }], Object.assign({ fill: 'both' }, o2));
      const done = () => { if (isDig && in_) { if (x.parentNode) x.parentNode.classList.remove('odin'); try { a.cancel(); } catch (e) { } } }; a.finished.then(done, done);
    };
    for (const [sp, ch] of comes) { if (nsIsD(ch) && sp.firstChild) { sp.classList.add('odin'); fol(sp.firstChild, true, true); } else fol(sp, true, false); }
    was.forEach((o, i) => {   // (gone: the old one, where it was, rolling or fading out, travelling with the rest)
      if (kept.has(i)) return;
      const g = ghostOut(el, o, 'odg');
      if (Math.abs(K) > 0.5) clkAnim(g, [{ transform: 'none' }, { transform: 'translateX(' + (-K).toFixed(1) + 'px)' }], Object.assign({ fill: 'forwards' }, o2));
      if (nsIsD(o.ch) && g.firstChild) { g.classList.add('odin'); fol(g.firstChild, false, true); } else fol(g, false, false);
      setTimeout(() => g.remove(), spdMs(ROLL_MS) + 40);
    });
    if (u) { const dx = (u0 - uL) / z; if (Math.abs(dx) > 0.5) clkAnim(u, [{ transform: 'translateX(' + dx.toFixed(1) + 'px)' }, { transform: 'none' }], o2); }
  };
}
// (a roll's window is the digits' own height (.odf: their top to their line, --odT / --odB), not the whole text line,
// and the reel's digits sit 0.86em apart (CSS .odf > .od > .odr line-height; --odY puts its digits on the number's line), as a counter's strip, so a digit
// mid-roll never shows over or under the others; a digit rolling in or out on its own moves by the same step.
// Measured once a font and line height, in em (a number drawn bigger or smaller keeps it); a font not loaded yet: at a
// later roll)
const odFit = new Map(); let odCv = null;
function odFitTo(el) {
  el._odr = document.documentElement.style.fontSize;   // (refitted when the page's base size changes: odo)
  const c = el._ocells && el._ocells.find(x => x.rl && x.h && x.h.firstChild); if (!c) return;
  const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), lp = parseFloat(cs.lineHeight);
  if (!(fs > 0) || !(lp > 0)) { el._odk = 1; return; }   // (a line height of 'normal': the plain roll)
  const lh = lp / fs, k = cs.fontWeight + ' ' + cs.fontFamily + '|' + lh.toFixed(3) + '|' + fs.toFixed(2);
  let m = odFit.get(k);
  if (!m) {
    const f = cs.fontWeight + ' 100px ' + cs.fontFamily;
    if (document.fonts && !document.fonts.check(f)) return;
    odCv = odCv || document.createElement('canvas').getContext('2d'); odCv.font = f;
    const t = odCv.measureText('0123456789'), A = t.fontBoundingBoxAscent / 100, D = t.fontBoundingBoxDescent / 100, base = (lh - A - D) / 2 + A, pad = 0.03;
    if (!(A > 0) || !(t.actualBoundingBoxAscent > 0)) { el._odk = 1; return; }
    const Y = odMeasure(el, c, fs); if (Y === null) return;
    m = { T: Math.max(0, base - t.actualBoundingBoxAscent / 100 - pad), B: Math.max(0, lh - base - Math.max(0, t.actualBoundingBoxDescent) / 100 - pad), Y };
    odFit.set(k, m);
  }
  el._odk = k;
  el.style.setProperty('--odT', m.T.toFixed(4) + 'em'); el.style.setProperty('--odB', m.B.toFixed(4) + 'em'); el.style.setProperty('--odY', m.Y.toFixed(5) + 'em');
  el.classList.add('odf');
}
// the strip's place on the number's line, from the page's own layout: the digit's top in its reel line against the still
// digit's (the browser rounds the font's ascent and descent: worked out from the metrics it sat up to 0.27 px high, a
// 1 to 2 px jump at the end of every roll). null: not laid out (hidden), measured at a later roll
function odMeasure(el, c, fs) {
  reelFill(c.rl); const od = c.rl.parentNode, had = el.classList.contains('odf'), y0 = el.style.getPropertyValue('--odY');
  el.style.setProperty('--odY', '0px'); el.classList.add('odf');
  const oh = od.offsetHeight, rr = (n, a) => { const r = document.createRange(); r.setStart(n, a); r.setEnd(n, a + 1); return r.getBoundingClientRect(); };
  let Y = null;
  if (oh > 0) { const sc = od.getBoundingClientRect().height / oh || 1, h0 = rr(c.h.firstChild, 0).top - od.getBoundingClientRect().top, g = rr(c.rl.firstChild, 0).top - c.rl.getBoundingClientRect().top; Y = (h0 - g) / sc / fs; if (!isFinite(Y)) Y = null; }
  if (!had) el.classList.remove('odf'); if (y0) el.style.setProperty('--odY', y0); else el.style.removeProperty('--odY');
  return Y;
}
function odo(el, s, due, cut) {   // (cut: a different number, not a change of this one: shown at once, never rolled)
  if (!el) return;
  if (cut) due = true;
  s = s === null || s === undefined ? '' : String(s);
  const built = !!el._ocells && el._t === el._ot;
  if (built && el._ot === s) { if (el._pend != null) { el._pend = null; odoWait.delete(el); } return; }
  const now = performance.now();
  // a number replacing "--" (start, HWiNFO back) shows at once; a number replacing a number waits its turn ("--" for a
  // number: at once too)
  if (!due && built && /[0-9]/.test(el._ot) && /[0-9]/.test(s) && now - (el._at || 0) < ODO_HOLD) {
    el._pend = s; odoWait.add(el);
    if (!odoT) odoT = setTimeout(odoFlush, ODO_HOLD - (now - el._at));
    return;
  }
  odoWait.delete(el); el._pend = null; el._at = now;
  nsDone(el);   // (the number switch: a change still going on this number, done first)
  const old = built ? el._ot : null, num = x => { const n = parseFloat(String(x).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? null : n; };
  const a = num(old), b = num(s), up = a === null || b === null || Math.abs(b) >= Math.abs(a), roll = motionOn() && !cut && !stillUnder(el);   // the digits show the size: -5 to -7 rolls up
  const shape = x => x.replace(/[0-9]/g, '0');
  el._t = el._ot = s;
  { const st = nswOf(el); if (st !== 'roll') { nsDraw(el, old, s, built, up, st, roll); return; } }
  if (roll && built && el.isConnected && (!el._odk || el._odr !== document.documentElement.style.fontSize)) odFitTo(el);   // (the roll's window and strip: see odFitTo; the number switch: Slide, Fade, Flip, Count, Snap)
  if (!built || shape(old) !== shape(s)) {
    // a new shape (987 to 1,012, -1 to 0) has no digit-for-digit roll: drawn anew; in Full it moves (odoFlip)
    let fl = null; if (built && roll && el.isConnected && /^-?[0-9.,]+$/.test(old) && /^-?[0-9.,]+$/.test(s)) try { fl = odoFlip(el, old, up); } catch (e) { fl = null; }
    nsBuild(el, s);
    if (fl) try { fl(s); } catch (e) { }
    return;
  }
  const cells = el._ocells;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]; if (!c.rl) continue;
    const d = +s[i]; if (d === c.d) continue;
    c.d = d; c.h.textContent = s[i];
    if (roll) rollTo(c, d, up); else { rolling.delete(c.rl); c.rl.parentNode.classList.remove('roll'); reelAt(c.rl, d + 10); }
  }
}
// a digit rolls to its place on the motion clock (no CSS transition: that one ran at the screen's refresh rate)
// (the browser animating these itself redraws at the screen's rate: 240 times a second on a 240 Hz screen, 48% of a
// core against 27%)
const rolling = new Set();
// a slide or a fade that goes with a roll: an animation held still and set by the motion clock, step for step with the
// digits. Left to run by itself it had the whole page drawn at the screen's rate for as long as it went
const clkAnims = new Set(), CLK_DRIVER = { clk: true };
function clkAnim(x, k, o) { const a = x.animate(k, o); a.pause(); a._c0 = performance.now(); a._cx = x; clkAnims.add(a); rolling.add(CLK_DRIVER); motionRun(); return a; }
function clkStep(now) {   // (now Infinity: all of them to their end)
  for (const a of clkAnims) {
    if (a.playState === 'idle' || !a._cx.isConnected) { clkAnims.delete(a); a.cancel(); continue; }
    const t = Math.max(0, now - a._c0); if (t >= a.effect.getComputedTiming().endTime) { clkAnims.delete(a); a.finish(); } else a.currentTime = t;
  }
  return clkAnims.size > 0;
}
const ROLL_MS = 600;
function rollTo(c, d, up) {
  const rl = c.rl;
  // where it is now (mid-roll: its place this step), back on the middle turn of the reel
  let p = rl._p; if (rolling.has(rl)) { rolling.delete(rl); p = rl._to; }
  if (p < 10 || p > 19) p = p % 10 + 10;
  let t = null;
  for (let k = 0; k < 3; k++) { const q = d + 10 * k; if (up ? q >= p && (t === null || q < t) : q <= p && (t === null || q > t)) t = q; }
  if (t === null) t = d + 10;
  if (t === p) { reelAt(rl, p); return; }
  reelFill(rl);
  rl.parentNode.classList.add('roll');
  rl._from = p; rl._to = t; rl._r0 = performance.now(); rl._dur = spdMs(ROLL_MS);
  reelAt(rl, p); rolling.add(rl); motionRun();
}
function rollStep(now) {
  for (const rl of rolling) {
    if (rl === CLK_DRIVER) { if (!clkStep(now)) rolling.delete(rl); continue; }
    if (rl === NS_DRIVER) { if (!nsStep(now)) rolling.delete(rl); continue; }   // (the number switch's changes)
    if (!rl.isConnected) { rolling.delete(rl); nsUnfollow(rl); continue; }
    const q = Math.min(1, (now - rl._r0) / rl._dur);
    reelAt(rl, rl._from + (rl._to - rl._from) * easeOut(q));
    if (rl._fol) nsFollow(rl, q >= 1);   // (a digit coming or going with this one's wrap)
    if (q >= 1) { rolling.delete(rl); rl._p = rl._to; settleReel(rl); }
  }
}
function settleReel(rl) {
  const home = Math.round(rl._p) % 10 + 10;
  if (rl._p !== home) reelAt(rl, home);
  rl.parentNode.classList.remove('roll');
}
