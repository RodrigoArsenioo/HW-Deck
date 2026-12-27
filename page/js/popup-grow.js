// ---- the grow: a popup's card grows out of what was
// clicked, as a plain box. Its box goes from that thing's exact box and corners to the card's own, and back: the card
// is scaled to cover the box and clipped to it, a shell behind it carries the ground, the border and the shadow. The
// box is empty on the way: the content comes in once it is most of the way out, and on the way home the content goes
// first, then the box lands on what was clicked and fades off it. The dim comes and goes with the card. Every flight
// starts from where the box and the content are that frame (a close while it opens, a reopen on its way home). A card
// with a panel beside it (.mwrap) and a popup with nothing to come from keep the plain motion (growPlain, shrinkPlain,
// popBack without a flight) ----
const PM_IN = 380, PM_OUT = 280, PM_N = 24, PM_SRC = '.dc, .tile, .row, .bcell, .gx-row, .card, button, .ib', PM_HOME = 'cubic-bezier(0.4, 0, 0.2, 1)';
// where a flight is when it is turned around (0: the source's box, 1: the card's): the eased progress of the card's own
// flight, which is what is drawn (a clock kept here would run a frame or two ahead of the screen)
const pmAt = pm => { const p = pm.a.effect ? pm.a.effect.getComputedTiming().progress : null; return pm.ta + (pm.tb - pm.ta) * (p == null ? 1 : p); };
const pmRad = el => { const v = parseFloat(getComputedStyle(el).borderTopLeftRadius); return isFinite(v) ? v : 0; };
const pmOp = el => el ? +getComputedStyle(el).opacity : 0;
// the frame at t (0: the source's box, 1: the card's): the box, the card scaled to cover it (centred across, from its top
// down) and clipped to it, 1 px inside where it cuts the card (the shell's border is the edge there)
function pmFrame(g, R, rs, t) {
  const l = R.left + (g.L - R.left) * t, tp = R.top + (g.T - R.top) * t, w = R.width + (g.W - R.width) * t, h = R.height + (g.H - R.height) * t, r = rs + (g.r - rs) * t;
  const s = Math.max(w / g.W, h / g.H), cw = g.W * s, ch = g.H * s, x = l + (w - cw) / 2;
  let side = (cw - w) / 2 / s, bot = (ch - h) / s; side = side > 0.01 ? side + 1 / s : 0; bot = bot > 0.01 ? bot + 1 / s : 0;
  return { l, t: tp, w, h, r, tf: 'translate(' + (x - g.L).toFixed(2) + 'px, ' + (tp - g.T).toFixed(2) + 'px) scale(' + s.toFixed(4) + ')',
    clip: 'inset(0px ' + side.toFixed(2) + 'px ' + bot.toFixed(2) + 'px ' + side.toFixed(2) + 'px round ' + (r / s).toFixed(2) + 'px)' };
}
// ends a flight's own pieces (popStop has the card's flight and the dim)
function pmStop(m) {
  const pm = m._pm; if (!pm) return; m._pm = null;
  for (const a of pm.anims) a.cancel(); pm.shell.remove();
}
// one flight from ta to tb (open: up to 1, close: down to 0). from: the content's and the box's opacity now
function pmRun(m, card, R, rs, ta, tb, dur, from) {
  const c = getComputedStyle(card), g = { L: card.offsetLeft, T: card.offsetTop, W: card.offsetWidth, H: card.offsetHeight, r: parseFloat(c.borderTopLeftRadius) || 14 };
  const ks = [], ss = [];
  for (let i = 0; i <= PM_N; i++) {
    const f = pmFrame(g, R, rs, ta + (tb - ta) * i / PM_N);
    ks.push({ offset: i / PM_N, transform: f.tf, clipPath: f.clip, transformOrigin: '0 0', boxShadow: 'none' });
    ss.push({ offset: i / PM_N, left: f.l + 'px', top: f.t + 'px', width: f.w + 'px', height: f.h + 'px', borderRadius: f.r + 'px' });
  }
  const shell = document.createElement('i'); shell.className = 'pm-shell'; shell.setAttribute('aria-hidden', 'true');
  shell.style.cssText = 'position:absolute;box-sizing:border-box;pointer-events:none;display:block;background:' + c.backgroundColor + ';border:1px solid ' + c.borderTopColor + ';box-shadow:' + c.boxShadow;
  m.insertBefore(shell, m.firstChild);
  // (on the way home the box starts slowly: the content is gone before it has shrunk far)
  const open = tb > ta, o = { duration: dur, easing: open ? POP_EASE_IN : PM_HOME, fill: 'forwards' }, lin = { duration: dur, easing: 'linear', fill: 'forwards' };
  const a = card.animate(ks, o), anims = [shell.animate(ss, o)];
  // the box (the card's ground, its border and shadow): in over the first tenth, and off over the last quarter of the
  // way home, when it is on what was clicked again. The content: nothing until the box is most of the way out (30 % of
  // the time), all there at 85 %; on the way home it is gone within the first 30 %
  const bo = open ? [{ opacity: from.box }, { opacity: 1, offset: 0.1 }, { opacity: 1 }] : [{ opacity: from.box }, { opacity: from.box, offset: 0.75 }, { opacity: 0 }];
  const ko = open ? [{ opacity: from.kid }, { opacity: from.kid, offset: 0.3 }, { opacity: 1, offset: 0.85 }, { opacity: 1 }] : [{ opacity: from.kid }, { opacity: 0, offset: 0.3 }, { opacity: 0 }];
  anims.push(card.animate(bo, lin), shell.animate(bo, lin));
  for (const k of card.children) anims.push(k.animate(ko, lin));
  m._pm = { anims, shell, a, ta, tb, R, rs };
  return a;
}
// where a flight under way is: for the next one to start from
function pmTake(m, card) {
  const pm = m._pm; if (!pm) return null;
  const st = { t: pmAt(pm), R: pm.R, rs: pm.rs, from: { kid: pmOp(card.firstElementChild) || 0, box: pmOp(card) } };
  pmStop(m);
  return st;
}
// open all the way: the flight's pieces go (the card as the page draws it, its own shadow where the shell's was)
const pmLanded = (m, a) => { a.onfinish = () => { if (m._grow !== a) return; a.cancel(); m._grow = null; pmStop(m); }; };
function growPlain(m, card) {
  const src = lastPress.el.closest('.tile, .row, .bcell, .gx-row, .card, button, .ib') || lastPress.el, br = src.getBoundingClientRect();
  const has = br.width > 0 && br.height > 0, r = has ? br : { left: lastPress.x - 16, top: lastPress.y - 16, width: 32, height: 32 };
  const from = popAt(card, r); if (!from) return;
  if (has) { m._src = src; m._srcKey = src.dataset.cid ? '[data-cid="' + CSS.escape(src.dataset.cid) + '"]' : src.id ? '#' + CSS.escape(src.id) : null; }
  m._grow = card.animate([{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1 }], { duration: POP_IN, easing: POP_EASE_IN });
  popDimIn(m, 'rgba(0, 0, 0, 0)', 'blur(0px)');
}
// on a phone a popup is a sheet: it comes up from the screen's lower edge and goes back down there, whatever opened it (the
// grow squeezed a sheet as tall as the screen out of a row of the menu). The small questions keep the grow
const isSheet = m => PHONE && m.id !== 'cmodal', SHEET_IN = 460, SHEET_OUT = 300, SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const sheetLow = card => 'translateY(' + Math.max(0, innerHeight - card.offsetTop) + 'px)';
function sheetUp(m, card) {
  if (!motionOn()) return;
  m._grow = card.animate([{ transform: sheetLow(card), opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: SHEET_IN, easing: SHEET_EASE });
  popDimIn(m, 'rgba(0, 0, 0, 0)', 'blur(0px)');
}
function sheetDown(m, card) {
  // (pulled down by a finger, sheet-pull.js: on from there at the finger's speed)
  const now = popNow(m), p = m._pl, ms = p ? plMs(p.H - p.now, p.v || 0) : SHEET_OUT; if (p) { m.classList.add('zout'); pullOff(m); } popStop(m); m.classList.add('zout'); m.inert = true;   // (zout while its transitions are still off: else it would go out and fade in again)
  m._dimOut = m.animate([{ backgroundColor: now.bg, backdropFilter: now.bf }, { backgroundColor: 'rgba(0, 0, 0, 0)', backdropFilter: 'blur(0px)' }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
  const a = m._zout = card.animate([{ transform: now.tf, opacity: 1 }, { transform: sheetLow(card), opacity: 1 }], { duration: ms, easing: p ? SHEET_EASE : PM_HOME, fill: 'forwards' });
  a.onfinish = () => { if (m._zout !== a) return; m.style.transition = 'none'; m.classList.remove('zout'); m.inert = false; void m.offsetWidth; m.style.transition = ''; popStop(m); };
}
function growFrom(m) {
  const card = popCard(m); m._src = m._srcKey = null; pmStop(m);
  if (card && isSheet(m)) return sheetUp(m, card);
  if (!card || !motionOn() || !lastPress || performance.now() - lastPress.t > 700 || m.contains(lastPress.el) || !lastPress.el.isConnected) return;
  if (card.classList.contains('mwrap')) return growPlain(m, card);
  const src = lastPress.el.closest(PM_SRC) || lastPress.el, br = src.getBoundingClientRect();
  if (!(br.width > 0 && br.height > 0) || !card.offsetWidth) return growPlain(m, card);
  m._src = src; m._srcKey = src.dataset.cid ? '[data-cid="' + CSS.escape(src.dataset.cid) + '"]' : src.id ? '#' + CSS.escape(src.id) : null; m._srcR = pmRad(src);
  pmLanded(m, m._grow = pmRun(m, card, br, m._srcR, 0, 1, PM_IN, { kid: 0, box: 0 }));
  popDimIn(m, 'rgba(0, 0, 0, 0)', 'blur(0px)');
}
// opened again on its way home: back out from where it got to, dim and all (st: where its flight was, null: a plain one)
function popBack(m, now, st) {
  if (st) pmLanded(m, m._grow = pmRun(m, now.card, st.R, st.rs, st.t, 1, Math.max(160, PM_IN * (1 - st.t)), st.from));
  else m._grow = now.card.animate([{ transform: now.tf, opacity: now.op }, { transform: 'none', opacity: 1 }], { duration: POP_IN, easing: isSheet(m) ? SHEET_EASE : POP_EASE_IN });
  popDimIn(m, now.bg, now.bf);
}
// closing: back into what opened it, from wherever the card is now
function shrinkHome(m, busy) {
  if (isSheet(m) && !busy && motionOn() && popCard(m)) return sheetDown(m, popCard(m));
  const card = popCard(m), el = card && !card.classList.contains('mwrap') && !busy && motionOn() ? popSrc(m) : null;
  if (!el) {
    // nothing to go home to (what opened it is gone, or another popup is taking over): the plain way out. From a flight
    // still on its way up, the box holds where it is and the whole popup fades (the plain flight would take the
    // flight's transform for one around the card's centre, and jump)
    if (m._pm && m._grow) {
      m._grow.pause(); for (const x of m._pm.anims) x.pause();
      const d = m._dimOut = m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
      d.onfinish = () => { if (m._dimOut === d) { popStop(m); pmStop(m); } };
      return;
    }
    pmStop(m); return shrinkPlain(m, busy);
  }
  for (const a of card.getAnimations()) if (a.id === 'cardh') a.cancel();   // (cardTurn on its way: the flight is built on the height it ends at)
  const now = popNow(m), r = el.getBoundingClientRect();
  // (from a flight still on its way up: where it is; from the open card: all of it)
  const st = pmTake(m, card) || { t: 1, from: { kid: 1, box: 1 } };
  popStop(m);
  m.classList.add('zout'); m.inert = true;   // (drawn while it goes home; nothing on it takes a click or a key meanwhile)
  const dur = Math.max(140, PM_OUT * st.t);
  m._dimOut = m.animate([{ backgroundColor: now.bg, backdropFilter: now.bf }, { backgroundColor: 'rgba(0, 0, 0, 0)', backdropFilter: 'blur(0px)' }], { duration: dur, easing: POP_EASE_IN, fill: 'forwards' });
  const a = m._zout = pmRun(m, card, r, pmRad(el), st.t, 0, dur, st.from);
  a.onfinish = () => { if (m._zout !== a) return; m.style.transition = 'none'; m.classList.remove('zout'); m.inert = false; void m.offsetWidth; m.style.transition = ''; popStop(m); pmStop(m); };
}
function shrinkPlain(m, busy) {
  const now = popNow(m), r = !busy && now && motionOn() ? popHome(m) : null, to = r ? popAt(now.card, r) : null;
  const coming = !!(m._dimIn || m._grow);   // (closed before it had come all the way in)
  popStop(m);
  if (!to) {   // the fade; from where it had got to when it was still coming in (no snap to full dim first)
    if (now && coming) {
      const d = m._dimOut = m.animate([{ opacity: 1, backgroundColor: now.bg, backdropFilter: now.bf }, { opacity: 0, backgroundColor: now.bg, backdropFilter: now.bf }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
      m._fade = now.card.animate([{ transform: now.tf, opacity: now.op }, { transform: 'translateY(26px) scale(0.94)', opacity: now.op }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
      d.onfinish = () => { if (m._dimOut === d) popStop(m); };
    }
    return;
  }
  m.classList.add('zout'); m.inert = true;   // (drawn while it goes home; nothing on it takes a click or a key meanwhile)
  m._dimOut = m.animate([{ backgroundColor: now.bg, backdropFilter: now.bf }, { backgroundColor: 'rgba(0, 0, 0, 0)', backdropFilter: 'blur(0px)' }], { duration: 200, easing: 'ease-out', fill: 'forwards' });
  const a = m._zout = now.card.animate([{ transform: now.tf, opacity: now.op }, { opacity: now.op, offset: 0.62 }, { transform: to, opacity: 0 }], { duration: POP_OUT, easing: POP_EASE_OUT, fill: 'forwards' });
  a.onfinish = () => { if (m._zout !== a) return; m.style.transition = 'none'; m.classList.remove('zout'); m.inert = false; void m.offsetWidth; m.style.transition = ''; popStop(m); };
}
// popups over popups (Controls, then a device's own): the one on top has a light dim and no second blur, the ones
// under it step back (deck.css .modal.over / .under). On top: the highest, then the one opened last
const modalZ = m => parseInt(getComputedStyle(m).zIndex, 10) || 0;
function topModal(open) { let top = null; for (const m of open || document.querySelectorAll('.modal.open')) if (!top || modalZ(m) > modalZ(top) || (modalZ(m) === modalZ(top) && (m._openAt || 0) > (top._openAt || 0))) top = m; return top; }
function stackModals() {
  const open = [...document.querySelectorAll('.modal.open')], top = topModal(open);
  // (the lowest keeps the full dim; every one above it the light one, so a middle one never changes its backdrop when a
  // third opens or goes)
  let low = null; for (const m of open) if (!low || modalZ(m) < modalZ(low) || (modalZ(m) === modalZ(low) && (m._openAt || 0) < (low._openAt || 0))) low = m;
  for (const m of document.querySelectorAll('.modal')) {
    const on = open.length > 1 && m.classList.contains('open');
    // (one closing from on top keeps its light dim while it fades, 150 ms, so the one under doesn't flash darker)
    if (!m.classList.contains('open') && m.classList.contains('over')) { clearTimeout(m._overT); m._overT = setTimeout(() => { if (!m.classList.contains('open')) m.classList.remove('over'); }, spdMs(200)); }
    else m.classList.toggle('over', on && m !== low);
    m.classList.toggle('under', on && m !== top);
  }
}
// (Saves, Settings, Sessions and Warning history: the focus into the card on open, back to what had it on close, as the
// cell popup and the question do, so a screen reader and Enter stay in the popup)
const FOCUS_M = ['wmodal', 'gmodal', 'smodal', 'setmodal', 'tkmodal', 'phmodal', 'rgmodal'];
function modalFocus(m, open) {
  const ae = document.activeElement;
  if (open) { if (!m.contains(ae)) m._opener = ae && ae !== document.body ? ae : null; const c = m.querySelector('.mcard'); if (c && !c.contains(ae)) c.focus({ preventScroll: true }); return; }
  const o = m._opener; m._opener = null;
  if (ae && ae !== document.body && !m.contains(ae)) return;   // (it went on to another popup already)
  const t = topModal(), c = o && o.isConnected && !o.closest('.modal:not(.open)') ? o : t ? t.querySelector('.mcard') : null;
  if (c) c.focus({ preventScroll: true }); else if (ae && m.contains(ae)) ae.blur();
}
const modalObs = new MutationObserver(rs => {
  const was = modalUp; modalUp = !!document.querySelector('.modal.open');
  const firstOf = new Map(); for (const r of rs) if (!firstOf.has(r.target)) firstOf.set(r.target, r);   // (one look per popup: a class changed just before its open made two "opened" records, a double grow and its opener lost)
  const opening = [...firstOf.values()].some(r => r.target.classList.contains('open') && !/(^|\s)open(\s|$)/.test(r.oldValue || ''));
  for (const r of firstOf.values()) {
    const m = r.target, wasOpen = /(^|\s)open(\s|$)/.test(r.oldValue || '');
    if (m.classList.contains('open') && !wasOpen) {
      // (opened again on its way home: back out from where it is. Not when something else was clicked meanwhile,
      // another cell while this one's popup closes: that is a new popup, from the new cell)
      const press = lastPress && performance.now() - lastPress.t <= 700 && lastPress.el.isConnected && !m.contains(lastPress.el) ? lastPress.el.closest(PM_SRC) || lastPress.el : null;
      const back = m._zout && motionOn() && !(press && press !== m._src && !isSheet(m)) ? popNow(m) : null;
      const st = back ? pmTake(m, back.card) : null;   // (where its flight was)
      pullOff(m); popStop(m); m.classList.remove('zout'); m.inert = false; m._openAt = performance.now();
      if (back) popBack(m, back, st); else growFrom(m);
    }
    else if (!m.classList.contains('open') && wasOpen) { shrinkHome(m, opening); if (m._pl) setTimeout(() => { if (!m.classList.contains('open')) pullOff(m); }, 320); }   // (one closing as another opens, a swap: it fades, two flights at once were busy)
    if (FOCUS_M.includes(m.id) && m.classList.contains('open') !== wasOpen) modalFocus(m, !wasOpen);
  }
  stackModals();
  if (was && !modalUp && motionOn()) { if (feed.got) updateView(false, true); motionRun(); }   // (closed: the fans turn again at once, in Full only; their rates set again first)
});
const watchModal = m => { modalObs.observe(m, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }); if (PHONE) pullWatch(m); };
for (const m of document.querySelectorAll('.modal')) watchModal(m);
// (a build's own popup, made after the page: Controls in the fork's extras.js; without this the view kept moving
// under it, and Full stuck still after a popup over it closed first)
new MutationObserver(rs => { for (const r of rs) for (const n of r.addedNodes) if (n.nodeType === 1 && n.classList.contains('modal')) { watchModal(n); modalObs.takeRecords(); modalUp = !!document.querySelector('.modal.open'); } })
  .observe(document.body, { childList: true });
const stillUnder = el => modalUp && !!el && !el.closest('.modal, #hprev');
