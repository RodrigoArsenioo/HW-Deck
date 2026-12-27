// ---------- toast ----------
let toastT = 0, toastDepth = -1;
// ok: a thing done (Save, re-linked): a green check before the words
function toast(msg, withUndo, ms, ok) {
  // (a new message over one still shown: the old one fades out where it is as the new one fades in at its own size, not
  // jumping to the new width in one frame)
  { const t0 = $('toast'); if (t0.classList.contains('show') && motionMode() !== 'off' && $('toastTxt').textContent !== msg) { const g = t0.cloneNode(true); g.removeAttribute('id'); for (const x of g.querySelectorAll('[id]')) x.removeAttribute('id'); g.inert = true; g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none'; t0.after(g); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-out', fill: 'forwards' }).onfinish = () => g.remove(); } }   // (gone fast: never two texts readable together)
  setText($('toastTxt'), msg); $('toast').classList.toggle('ok', !!ok); $('toastUndo').hidden = !withUndo; $('toastUndo').disabled = false; $('toastUndo').getAnimations().forEach(a => a.cancel());
  toastDepth = withUndo ? undoSeq : -1;
  const t = $('toast'), was = t.classList.contains('show'); t.classList.add('show'); clearTimeout(toastT);
  if (was && motionMode() !== 'off') t.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 0, translate: '0 4px', offset: 0.47, easing: EASE }, { opacity: 1, translate: '0 0' }], { duration: 300, easing: 'linear' });   // (its hold in real time, 141 ms: on the whole run's curve it would end at ~45 ms and both texts show; a new message, not the old one changing, comes in as the old one's copy goes)
  toastT = setTimeout(() => { t.classList.remove('show'); toastDepth = -1; setTimeout(() => { if (!t.classList.contains('show')) { setText($('toastTxt'), ''); $('toastUndo').hidden = true; } }, spdMs(300)); }, ms || (withUndo ? 8000 : msg.length > 60 ? 5000 : 2600));   // (its Undo goes with its text, after the fade: no narrower box while it fades)
}
$('toast').insertAdjacentHTML('afterbegin', '<svg class="tok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');
// ---------- tooltips: the page's own instead of Windows' ----------
// A hint (data-tip: every title becomes one, see the top) under the pointer shows as a tip in the app's greys after a
// short wait; a press, a key or a scroll puts it away until the pointer goes somewhere else
const tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl);
let tipFor = null, tipT = 0;
// (a hint the page changes while its tip is up, a live row's every second: the tip says the new one)
const tipObs = new MutationObserver(() => {
  if (!tipFor || !tipEl.classList.contains('show')) return;
  const t = tipFor.getAttribute('data-tip'); if (!t) { tipHide(); return; }
  tipEl.textContent = t; tipPlace(tipFor);
});
let tipLast = 0;   // (when a tip last went away: the next one within 700 ms shows at once)
function tipHide() { clearTimeout(tipT); tipObs.disconnect(); tipFor = null; if (tipEl.classList.contains('show')) tipLast = performance.now(); tipEl.classList.remove('show'); }
function tipPlace(el) {
  const r = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), below = r.bottom + 8 + h <= innerHeight - 8;
  tipEl.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(below ? r.bottom + 8 : Math.max(8, r.top - 8 - h)) + 'px)';
}
document.addEventListener('pointerover', e => {
  if (e.pointerType === 'touch') return;   // (a finger has to be held on it: phone.js)
  // (a name that may be cut short, a tile's: its whole name as its tip, only when it is cut)
  const fu = e.target.closest && e.target.closest('[data-full]');
  if (fu) { if (fu.scrollWidth > fu.clientWidth + 1) fu.setAttribute('data-tip', fu.textContent); else fu.removeAttribute('data-tip'); }
  const el = e.target.closest && e.target.closest('[data-tip]');
  if (tipGone) { if (el === tipGone) return; tipGone = null; }   // (put away by a press: not again on the same button)
  if (el === tipFor) return;
  // (its element drawn again under the pointer, a live row's: the new one's tip at once, no second wait)
  const again = tipEl.classList.contains('show') && !!tipFor && !tipFor.isConnected;
  tipHide(); if (!el) return;
  tipFor = el; tipObs.observe(el, { attributes: true, attributeFilter: ['data-tip'] });
  const warm = performance.now() - tipLast < 700;
  const show = () => { const t = el.getAttribute('data-tip'); if (tipFor !== el || !el.isConnected || !t || !t.trim()) return; tipEl.textContent = t; tipPlace(el); tipEl.classList.toggle('warm', warm || again); tipEl.classList.add('show'); };
  if (again) show(); else tipT = setTimeout(show, warm ? 60 : 450);
});
document.addEventListener('pointerout', e => { if (e.pointerType !== 'touch' && tipFor && !(e.relatedTarget && tipFor.contains(e.relatedTarget))) tipHide(); });
let tipGone = null;   // (the element whose tip a press put away)
for (const ev of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(ev, () => { if (tipFor) tipGone = tipFor; tipHide(); }, true);
document.addEventListener('scroll', tipHide, true);
// another change after the toast: its Undo would undo that one instead, so it goes
function toastStale() { if (toastDepth >= 0 && undoSeq !== toastDepth) retireToastUndo(); }
function retireToastUndo() {   // (no width jump: while the toast fades out the button goes with it; while it stays, the button fades first)
  const b = $('toastUndo'), t = $('toast'); toastDepth = -1; if (b.hidden) return;
  if (motionMode() === 'off') { b.hidden = true; return; }
  b.disabled = true;
  const end = () => { b.disabled = false; if (toastDepth < 0) b.hidden = true; };
  if (!t.classList.contains('show')) { setTimeout(end, spdMs(300)); return; }
  const a = b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }); a.onfinish = () => { a.cancel(); end(); };
}

