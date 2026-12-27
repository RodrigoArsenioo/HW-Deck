// ---------- the right panel: a cell's settings, a category's, or the view's ----------
// the field that had the focus gets it back after the panel is drawn again (a size typed, then Tab or the arrows)
// a control in the settings found again after a redraw: by its id, its size field, its list or button by group
// ---------- a list to pick from, in the All Games menu's look: the <select> stays, hidden, with its handlers; a
// button shows its pick and opens the menu; a pick sets it and sends its change ----------
function dselClose(refocus) {
  const d = dselOpen; if (!d) return; dselOpen = null; if (d.sp) spClosed(d);
  dselGo(d.m); d.b.classList.remove('on'); d.b.setAttribute('aria-expanded', 'false');
  if (refocus && d.b.isConnected) d.b.focus({ preventScroll: true });
  // (the pointer left the drawer through the menu, which hangs from the page: the drawer's leave never comes)
  const dr = ['L', 'R'].map(k => DR[k]).find(x => x.el.contains(d.b));
  if (dr && dr.hover && !dr.el.matches(':hover')) { clearTimeout(dr.t); dr.t = setTimeout(() => { dr.hover = false; syncDrawers(); }, 380); }
  inspCatFlush();   // (new readings came while it was open)
}
// (a list closing fades out and shrinks back toward its button as it came in; not with animations Off. Clicks go
// through it while it fades)
function dselGo(m) {
  if (motionMode() === 'off' || !m.isConnected) { m.remove(); return; }
  m.style.pointerEvents = 'none'; m.removeAttribute('role'); m.setAttribute('aria-hidden', 'true'); m.inert = true;   // (out of the Tab order too while it fades)
  const a = m.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.97)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
  a.onfinish = a.oncancel = () => m.remove();
}
// (an option's text, and its colours as small squares when it has them: data-sq, the palettes'; or how many it has: data-c, Storage's kinds)
const dselLab = o => { if (o && o.dataset.c) return '<span class="dsel-t">' + esc(o.textContent) + '</span><small>' + o.dataset.c + '</small>'; const q = o && o.dataset.sq ? o.dataset.sq.split(',').filter(isHex) : []; return q.length ? '<span class="dsel-t">' + esc(o.textContent) + '</span><span class="lk-sq">' + q.map(c => '<i style="--c:' + c + '"></i>').join('') + '</span>' : esc(o ? o.textContent : ''); };
function dselUp(box) {
  if (dselOpen && !dselOpen.b.isConnected) dselClose(false);
  for (const s of box.querySelectorAll('select:not(.dsel-n)')) {
    s.classList.add('dsel-n'); s.tabIndex = -1;
    const b = document.createElement('button'), o = s.options[s.selectedIndex];
    b.type = 'button'; b.className = 'dsel'; b.id = (s.id || 'ds-' + (s.dataset.lay || 'list')) + 'Dd';   // (an id: a redraw puts the focus back on it)
    const lb = s.closest('label'), ls = lb && lb.querySelector(':scope > span');   // (its field's name, for a screen reader: the hidden list had it)
    b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false'); if (ls) b.setAttribute('aria-label', ls.textContent + ', ' + (o ? o.textContent : '')); else if (s.getAttribute('aria-label')) b.setAttribute('aria-label', s.getAttribute('aria-label') + ', ' + (o ? o.textContent : ''));   // (a list named by its own label)
    b.innerHTML = '<span>' + dselLab(o) + '</span>' + '<svg class="gx-chev" viewBox="0 0 10 10"><path d="M3.5 2l3 3-3 3"/></svg>';
    if (s.title) b.title = s.title;
    b.disabled = s.disabled; b._sel = s; s.after(b);
  }
}
function dselShow(b) {
  if (b.dataset.sp || (b._sel && b._sel.dataset.sp)) { spShow(b); return; }   // (a reading to pick: the layout or Storage)
  const s = b._sel; if (!s || !s.isConnected || b.disabled) return;
  const same = dselOpen && dselOpen.b === b; dselClose(false); if (same) return;
  const m = document.createElement('div'); m.className = 'smenu dsel-m'; m.setAttribute('role', 'listbox');
  const it = o => '<button type="button" role="option" aria-selected="' + (o.index === s.selectedIndex) + '" data-n="' + o.index + '"' + (o.index === s.selectedIndex ? ' class="on"' : '') + (o.disabled ? ' disabled' : '') + '>' + dselLab(o) + '</button>';
  m.innerHTML = [...s.children].map(c => c.tagName === 'OPTGROUP' ? '<div class="dsel-g" role="presentation">' + esc(c.label) + '</div>' + [...c.children].map(it).join('') : it(c)).join('');   // (groups under their name)
  document.body.appendChild(m);
  const r = b.getBoundingClientRect(), below = innerHeight - r.bottom - 10, above = r.top - 10, up = m.offsetHeight > below && above > below;
  m.style.maxHeight = Math.max(120, Math.min(330, up ? above : below)) + 'px';
  m.style.minWidth = r.width + 'px';
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = (up ? r.top - 4 - m.offsetHeight : r.bottom + 4) + 'px';
  b.classList.add('on'); b.setAttribute('aria-expanded', 'true'); dselOpen = { s, b, m };
  // (it comes in as the app's floating editors do, a fade and a small scale from its button; not with animations Off)
  if (motionMode() !== 'off') { m.style.transformOrigin = up ? 'bottom left' : 'top left'; m.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' }); }
  const on = m.querySelector('.on') || m.querySelector('button:not(:disabled)'); if (on) { on.scrollIntoView({ block: 'nearest' }); on.focus({ preventScroll: true }); }
}
function dselPick(n) {
  const d = dselOpen; if (!d) return; dselAt = performance.now();
  const { s, b } = d; dselClose(true);
  if (n === s.selectedIndex || !s.options[n] || s.options[n].disabled) return;
  s.selectedIndex = n; b.firstChild.innerHTML = dselLab(s.options[n]);
  s._ptr = true; s.dispatchEvent(new Event('change', { bubbles: true }));   // (picked with the pointer: as a list's, see ptrPick)
}
document.addEventListener('click', e => {
  const t = e.target.closest ? e.target : e.target.parentElement; if (!t) return;
  if (dselOpen && dselOpen.sp && dselOpen.m.contains(t)) { spClick(t, e); return; }
  const mb = t.closest('.dsel-m button'); if (mb) { dselPick(Number(mb.dataset.n)); return; }
  const b = t.closest('.dsel'); if (b) { e.preventDefault(); dselShow(b); }
});
document.addEventListener('pointerdown', e => { const d = dselOpen; if (d && !d.m.contains(e.target) && !d.b.contains(e.target)) dselClose(false); }, true);
document.addEventListener('keydown', e => {
  const d = dselOpen;
  if (d && d.sp) { spKey(e); return; }
  if (!d) { if (/^Arrow(Down|Up)$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.classList && e.target.classList.contains('dsel')) { e.preventDefault(); dselShow(e.target); } return; }
  const items = [...d.m.querySelectorAll('button:not(:disabled)')], i = items.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); dselClose(true); }
  else if (e.key === 'Tab') dselClose(true);
  else if (/^Arrow(Down|Up)$|^Home$|^End$/.test(e.key)) {
    e.preventDefault(); e.stopImmediatePropagation();
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    if (items[j]) { items[j].focus({ preventScroll: true }); items[j].scrollIntoView({ block: 'nearest' }); }
  }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); if (i >= 0) dselPick(Number(items[i].dataset.n)); }
  else if (!e.ctrlKey && !e.metaKey && !e.altKey) {   // (every other key is the menu's while it is open: a letter goes to the first option it starts)
    e.preventDefault(); e.stopImmediatePropagation();
    const ch = e.key.length === 1 ? e.key.toLowerCase() : ''; if (!ch) return;
    const order = items.slice(i + 1).concat(items.slice(0, i + 1)), hit = order.find(x => x.textContent.trim().toLowerCase().startsWith(ch));
    if (hit) { hit.focus({ preventScroll: true }); hit.scrollIntoView({ block: 'nearest' }); }
  }
}, true);

