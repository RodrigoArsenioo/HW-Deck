// ---------- the edit drawer's sections and size boxes ----------
// a section: a header that opens or shuts it (its name, and what is set in it at the right while shut), its rows under
// it, growing open or folding shut over 280 ms. Which start open is the drawer's call (renderInsp, catPanel); one you
// open or shut stays so while the same cell or category is drawn again, and the next one you pick starts afresh
const SEC_CHEV = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>';
let secOpen = {}, secFor = null;
function secReset(sk) { if (secFor !== sk) { secFor = sk; secOpen = {}; } }
// (sub: a fold inside a section, the fan curve's points: the .more line's look)
function secH(key, name, sum, body, open0, sub, cls) {
  const open = key in secOpen ? secOpen[key] : !!open0, id = 'sec-' + key;
  return '<div class="fgrp fsec' + (sub ? ' fsub' : '') + (cls ? ' ' + cls : '') + (open ? ' open' : '') + '" data-mo="sec:' + key + '" data-sec="' + key + '">' +
    '<button class="fsh" aria-expanded="' + open + '" aria-controls="' + id + '">' + SEC_CHEV + '<span class="fnm">' + name + '</span><span class="fsum">' + esc(sum) + '</span></button>' +
    '<div class="fsb" id="' + id + '"' + (open ? '' : ' inert') + '><div class="fsbi"><div class="fsbc">' + body + '</div></div></div></div>';
}
function secSet(g, open, still) {
  if (!g || g.classList.contains('open') === open) return;
  secOpen[g.dataset.sec] = open;
  const h = g.querySelector(':scope > .fsh'), b = g.querySelector(':scope > .fsb');
  clearTimeout(g._mv);
  if (still || motionMode() === 'off') g.classList.remove('mv');
  else { g.classList.add('mv'); g._mv = setTimeout(() => g.classList.remove('mv'), spdMs(300)); }   // (its rows clipped while it grows or folds, then free: a size list may hang out of it)
  if (still) b.style.transition = 'none';   // (shown at once: no grow to wait for)
  g.classList.toggle('open', open); h.setAttribute('aria-expanded', open); b.inert = !open;
  if (still) { void b.offsetHeight; b.style.transition = ''; }
}
insp.addEventListener('click', e => {
  const h = e.target.closest && e.target.closest('#insp .fsh'); if (!h) return;
  e.stopImmediatePropagation(); const g = h.parentElement; secSet(g, !g.classList.contains('open'));
}, true);
// a box that stays in the page grows open or folds away in its place, the column's gap with it (Paste points, the lines' red
// words, Storage's Re-link bar). Asked again on its way it turns around from where it has got to; folding it is inert, at its
// end hidden (then: called there). ms 0, or animations Off: at once. Gives what moReveal wants
const BF_P = ['height', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'opacity'];
function boxFold(el, show, ms, then) {
  const at = () => { const cs = getComputedStyle(el), o = {}; for (const k of BF_P) o[k] = cs[k]; return o; };
  const a0 = el._bf, was = a0 ? at() : null; if (a0) { el._bf = null; a0.cancel(); }
  const end = () => { el._bf = null; el.style.overflow = ''; el.hidden = !show; if (then) then(); };
  el.inert = !show;
  if (!ms || motionMode() === 'off' || document.hidden) { end(); return null; }
  el.hidden = false; el.style.overflow = 'hidden';
  const full = at(), gap = moGap(el), zero = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: (parseFloat(full.marginTop) || 0) - gap + 'px', marginBottom: '0px', opacity: 0 };
  const a = el._bf = el.animate([was || (show ? zero : full), show ? full : zero], { duration: ms, easing: EASE, fill: 'forwards' });
  a.onfinish = a.oncancel = () => { if (el._bf !== a) return; end(); a.cancel(); };
  return { grew: [[el, parseFloat(full.height) + gap]], first: a };
}
// a control in a shut section, or in a size box's list: shown first (a search, a test reaching for it)
function ctlReveal(el) {
  for (let g = el && el.closest('.fsec'); g; g = g.parentElement && g.parentElement.closest('.fsec')) secSet(g, true, true);
  const lg = el && el.closest('.lk-sec:not(.open)'); if (lg) lkSecTo(lg, true, true);
  const l = el && el.closest('.szl'); if (l && (l.hidden || l._out)) { const i = l.parentElement.querySelector('input'); if (i) szlShow(i, true); }
}

// a size box: its number field (type any size, its arrows and the up and down keys step to the next of the sizes in its
// list) and, when you click into it, the sizes it had as chips in a list under it, the one in effect ticked. A size that
// can't be drawn there is greyed, its tip says why. Enter, Esc, a pick or a click elsewhere closes it
const SZ_CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2l2.4 2.4 4.6-5"/></svg>';
function szBoxH(key, field, opts, lit, label) {
  return '<div class="szin szbox">' + field + '<div class="szl" data-lay="' + key + '" role="listbox" aria-label="' + esc(label) + '" hidden>' +
    opts.map(([v, t, off]) => { const on = !!lit(v); return '<button tabindex="-1" role="option" data-v="' + v + '" aria-selected="' + on + '"' + (on ? ' class="on"' : '') +
      (off ? ' aria-disabled="true" data-off="1"' + (typeof off === 'string' ? ' title="' + esc(off) + '"' : '') : '') + '>' + t + (on ? SZ_CHECK : '') + '</button>'; }).join('') + '</div></div>';
}
let szlGone = null;   // (the last one closed, and whose drawer it was in: a redraw takes its fade on)
let szlKey = null;   // (the list open: shown again when the drawer is drawn again under it, a step from its arrows)
function szlShow(inp, still) {
  const l = inp && inp.closest('.szbox') && inp.closest('.szbox').querySelector('.szl'); if (!l || inp.disabled) return;
  if (!l.hidden && !l._out) return;
  szlHide(); let at = null;
  if (l._out) { const cs = getComputedStyle(l), a = l._out; at = { opacity: cs.opacity, translate: cs.translate }; l._out = null; a.cancel(); l.inert = false; }   // (still fading out: back in from there)
  l.hidden = false; szlKey = l.dataset.lay;
  const lab = inp.closest('label') || inp, w = lab.getBoundingClientRect().width;
  l.style.width = Math.max(120, Math.min(w, 208)) + 'px';
  // (under its field; over it when the drawer has no room for it below)
  l.classList.remove('up');
  const sc = insp.closest('.insp') || insp, sr = sc.getBoundingClientRect(), r = l.getBoundingClientRect();
  if (r.bottom > sr.bottom - 4 && lab.getBoundingClientRect().top - sr.top > r.height + 8) l.classList.add('up');
  if (!still && motionMode() !== 'off') l.animate([at || { opacity: 0, translate: '0 ' + (l.classList.contains('up') ? 4 : -4) + 'px' }, { opacity: 1, translate: '0 0' }], { duration: 140, easing: EASE });
}
// (it fades back toward its field, out of reach while it goes; hidden at the end)
function szlHide() {
  szlKey = null;
  for (const l of insp.querySelectorAll('.szl:not([hidden])')) {
    if (l._out) continue; if (motionMode() === 'off' || document.hidden) { l.hidden = true; continue; }
    const cs = getComputedStyle(l), a = l._out = l.animate([{ opacity: cs.opacity, translate: cs.translate }, { opacity: 0, translate: '0 ' + (l.classList.contains('up') ? 4 : -4) + 'px' }], { duration: 110, easing: 'ease-out', fill: 'forwards' });
    l.inert = true; szlGone = { l, sk: secFor };
    a.onfinish = a.oncancel = () => { if (l._out !== a) return; l._out = null; l.hidden = true; l.inert = false; a.cancel(); };
  }
}
// (after the drawer is drawn again: the list that was open, open again under the field that has the focus)
// (one closing as the drawer is drawn again, a size picked from it or typed: the new one goes on fading in its place, its tick
// where it is now)
function szlAfter() {
  const o = szlGone, n = o && o.l._out && !o.l.isConnected && o.sk === secFor ? insp.querySelector('.szl[data-lay="' + o.l.dataset.lay + '"]') : null;
  if (n) { const k = szlKey, t = o.l._out.currentTime; szlShow(n.parentElement.querySelector('input'), true); szlHide(); if (n._out && t) n._out.currentTime = t; szlKey = k; }
  if (!szlKey) return;
  const a = document.activeElement, l = a && insp.contains(a) && a.closest('.szbox') && a.closest('.szbox').querySelector('.szl');
  if (l && l.dataset.lay === szlKey) { const k = szlKey; szlKey = null; szlShow(a, true); szlKey = k; } else szlKey = null;
}
insp.addEventListener('pointerdown', e => {
  const t = e.target;
  if (t.closest && t.closest('.szl')) { e.preventDefault(); return; }   // (a pick: the field keeps the focus)
  const i = t.closest && t.closest('.szbox label') && t.closest('.szbox').querySelector('input');
  if (i && !t.closest('.ud')) { if (e.button === 0) szlShow(i); return; }
  if (i) return;   // (its arrows: the list stays as it is)
  szlHide();
}, true);
document.addEventListener('pointerdown', e => { if (szlKey && !insp.contains(e.target)) szlHide(); }, true);
insp.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.szl button'); if (!b) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (b.dataset.off) return;
  const key = b.parentElement.dataset.lay; szlHide();
  layoutAct(key, b.dataset.v);
}, true);
insp.addEventListener('keydown', e => {
  const i = e.target; if (!i.closest || !i.closest('.szbox')) return;
  if (e.key === 'Escape' && szlKey) { e.preventDefault(); e.stopPropagation(); szlHide(); }
  else if (e.key === 'Enter' || e.key === 'Tab') szlHide();
  else if ((e.key === 'ArrowDown' && e.altKey) || e.key === 'F4') { e.preventDefault(); e.stopPropagation(); szlShow(i); }
}, true);
insp.addEventListener('focusout', e => {
  if (!e.target.closest || !e.target.closest('.szbox')) return;
  setTimeout(() => { const a = document.activeElement; if (szlKey && !(a && a.closest && a.closest('.szbox') && insp.contains(a))) szlHide(); }, 0);
});
// (a cell's Decimals: a list, not chips)
insp.addEventListener('change', e => { const t = e.target; if (t.tagName === 'SELECT' && t.dataset.lay === 'dec' && sel && S.edit) layoutAct('dec', t.value); });
