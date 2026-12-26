// ---------- settings ----------
const setmodal = $('setmodal');
// ---- Customize: Look and a build's own things (HW Dashboard's) in a window of their own, opened by its button beside
// the gear. It is Settings' window in another dress (.cz: wider, tabs in its head, one thing on show, undo and redo), so
// everything those editors lean on stays where it was. One thing only (no build): no tabs, the window is "Look". A
// build's tab (CZ.add): its name, has() it shows, nw() a dot after its name, box / at its box's class and the id its
// part goes in, opened() each time it is the tab on show; phone: it is there on a phone too ----
const czTabs = () => [{ key: 'look', name: 'Look' }].concat(CZ_EXT.filter(t => (!PHONE || t.phone) && (!t.has || t.has())).map(t => ({ key: t.key, name: t.name, nw: t.nw ? t.nw() : undefined })));
const czExt = () => CZ_EXT.find(t => t.key === czTab) || null;
function czHead() {
  { const x = czExt(); if (czOn && x && x.opened) x.opened(); }   // (a build's tab on show: what it does each time)
  const tabs = czTabs(); if (!tabs.some(t => t.key === czTab)) czTab = 'look';
  setmodal.classList.toggle('cz', czOn);
  $('settitle').textContent = !czOn ? 'Settings' : tabs.length > 1 ? 'Customize' : 'Look';
  // (its tabs: a pill that slides to the picked one, as Settings' own segments)
  const hd = $('czTabs').parentNode; let sw = null; try { sw = czOn && setmodal.classList.contains('open') ? segSnap(hd) : null; } catch (e) { }
  // (the same tabs: changed in place; built again two frames after a click, a second click
  // pressed on the old button and let go on the new one would be lost)
  const ct = $('czTabs'), want = czOn && tabs.length > 1 ? tabs : [], have = [...ct.querySelectorAll(':scope > button')];
  if (want.length && have.length === want.length && have.every((b, i) => b.dataset.cz === want[i].key && b.textContent === want[i].name)) have.forEach((b, i) => { const on = want[i].key === czTab; b.classList.toggle('on', on); b.classList.toggle('nw', !!want[i].nw); b.setAttribute('aria-pressed', String(on)); });
  else { ct.className = 'seg seg3 cz-tabs'; ct.innerHTML = want.map(t => '<button data-cz="' + esc(t.key) + '"' + (t.key === czTab || t.nw ? ' class="' + (t.key === czTab ? 'on' : '') + (t.nw ? (t.key === czTab ? ' ' : '') + 'nw' : '') + '"' : '') + ' aria-pressed="' + (t.key === czTab) + '">' + esc(t.name) + '</button>').join(''); }
  if (czOn && tabs.length > 1) try { segPills(hd, sw); czPillGpu(sw); } catch (e) { }
  czSync();
}
// (its pill glides on the GPU: the first PC screen of an opening holds the page ~50 ms twice in the glide (the
// tab's small picture of the screen loading, the host's first pictures), and the pill's width, a page-side motion,
// would stop with it and jump. Here the glide is a transform only, its place and a stretch from its
// left edge for its width, which the GPU carries on while the page is busy; same length and curve as the other pills)
function czPillGpu(sw) {
  const s = $('czTabs'), ind = s.querySelector(':scope > .ind'), w = sw && sw[segKey(s)]; if (!ind || !w || motionMode() === 'off') return;
  const m = /translateX\(([-\d.]+)px\)/.exec(ind.style.transform), x = m ? +m[1] : 0, wd = parseFloat(ind.style.width) || 0;
  if (!wd || (Math.abs(w.x - x) <= 0.1 && Math.abs(w.w - wd) <= 0.1)) return;
  for (const a of ind.getAnimations()) if (a.transitionProperty) a.cancel();   // (segPills' own glide: the width part runs on the page)
  ind.classList.add('still'); ind.style.transformOrigin = '0 0';
  ind.animate([{ transform: 'translateX(' + w.x + 'px) scaleX(' + (w.w / wd) + ')' }, { transform: 'translateX(' + x + 'px) scaleX(1)' }], { duration: 300, easing: EASE, id: 'czpill' });
}
// its undo and redo: the app's own history, held to the steps taken since the window opened (not the layout's behind it)
function czSync() { const u = $('undoC'), r = $('redoC'); if (!u || !r) return; u.disabled = !(czOn && undoStack.length > czBase); r.disabled = !(czOn && czRedoN > 0 && redoStack.length > 0); }
// (a step is undone and redone where it shows: the window goes to the step's tab first)
// (another tab: the first PC screen of an opening is painted the first time, which holds the GPU ~40 ms; the pill's
// glide sent with it would come out late with a jump. The new tab is drawn first and held painted but unseen (1%: a layer at 0
// is not painted, and would be at the fade's start); the pill and the page's fade start two frames later, together. A
// switch that comes before then takes over. Off, or the window shut: at once)
let czSwN = 0, czSwF = null;
// (a copy of the Customize body as it is seen: laid over it at its place, its canvases' pixels and its columns' scroll as
// they were; not clickable, out of the reading order; it keeps the ids so it keeps its look, after the body so lookups find the real ones first)
function czSwOld(sb) {
  const P = sb.offsetParent; if (!P || !sb.offsetWidth) return null;
  const g = sb.cloneNode(true), a = [sb, ...sb.querySelectorAll('*')], b = [g, ...g.querySelectorAll('*')]; if (a.length !== b.length) return null;
  Object.assign(g.style, { position: 'absolute', left: sb.offsetLeft + 'px', top: sb.offsetTop + 'px', width: sb.offsetWidth + 'px', height: sb.offsetHeight + 'px', margin: '0', zIndex: '5', pointerEvents: 'none', opacity: '1' });
  g.inert = true; g.setAttribute('aria-hidden', 'true'); g.classList.add('cz-swold');
  sb.after(g);
  a.forEach((e, i) => { if (e.scrollTop || e.scrollLeft) { b[i].scrollTop = e.scrollTop; b[i].scrollLeft = e.scrollLeft; } if (e.tagName === 'CANVAS' && e.width && e.height) { try { b[i].getContext('2d').drawImage(e, 0, 0); } catch (x) { } } });
  return g;
}
function czSwitch(want, fade) {
  const x = czExt(); if (x && x.shut) x.shut(); lkPick = null; czTab = want; saveState();
  const sb = $('setbody'), k = ++czSwN, held = sb.style.opacity === '0.01'; sb.style.opacity = ''; if (czSwF) { czSwF.cancel(); czSwF = null; }
  let keep = null; for (const o of document.querySelectorAll('.cz-swold')) { if (held && fade && !keep) keep = o; else o.remove(); }   // (the copy still on show while the last tab waited: kept, not a copy of the empty new tab)
  if (keep && (motionMode() === 'off' || !setmodal.classList.contains('open'))) { keep.remove(); keep = null; }   // (a fade still on its way would cover the hold)
  if (motionMode() === 'off' || !setmodal.classList.contains('open')) { czHead(); renderSettings(); return; }
  const old = fade ? (keep || czSwOld(sb)) : null, t0 = performance.now(); if (old) old._czK = k;   // (the tab as it was, laid over the body until the new one has drawn)
  renderSettings(); if (fade) sb.style.opacity = '0.01';
  const show = () => {
    if (k !== czSwN) { if (old && old._czK === k) old.remove(); return; }   // (a newer change may have taken it on)
    if (old && !sb.querySelector('.cz-box .cz-l') && performance.now() - t0 < 600) { requestAnimationFrame(show); return; }   // (a build's tab waits for the host's drawing: the old tab stays on show meanwhile)
    sb.style.opacity = '';
    if (old) { const a = czSwF = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => { old.remove(); if (czSwF === a) czSwF = null; }; }   // (the new tab whole under it as the old fades: no frame with both half see-through)
    else if (fade) { const a = czSwF = sb.animate([{ opacity: 0.01 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); a.onfinish = () => { if (czSwF === a) czSwF = null; }; }
  };
  requestAnimationFrame(() => requestAnimationFrame(() => { if (k !== czSwN) { if (old && old._czK === k) old.remove(); return; } czHead(); if (fade) show(); else if (old) old.remove(); }));
}
function czGo(e) { const h = hostStep(e), want = h && h.cz ? h.cz : 'look'; if (want === czTab || !czTabs().some(t => t.key === want)) return; czSwitch(want, false); }
function czUndo() { if (!czOn) return; lkFlush(); for (const t of CZ_EXT) if (t.flush) t.flush(); if (undoStack.length <= czBase) return; czGo(undoStack[undoStack.length - 1]); undo(); czRedoN++; czSync(); }
function czRedo() { if (!czOn) return; for (const t of CZ_EXT) if (t.flush) t.flush(); if (czRedoN <= 0 || !redoStack.length) return; czGo(redoStack[redoStack.length - 1]); redo(); czRedoN--; czSync(); }
// a step the host keeps (a build's own things): undone and redone by sending the host the state as
// it was; its editor is told (czStepped) so it draws that state. These leave the history when the window shuts: out of
// sight, an undo of one would look like it did nothing
function czStep(what, undoMsg, redoMsg) { undoStack.push(JSON.stringify({ host: undoMsg, redo: redoMsg, cz: what })); undoSeq++; if (undoStack.length > 80) { undoStack.shift(); czBase = Math.max(0, czBase - 1); } redoStack = []; czRedoN = 0; toastStale(); syncUndo(); }
function czStepped(what, msg) { const t = CZ_EXT.find(x => x.key === what); if (t && t.stepped) t.stepped(msg); }
function czDrop() { const mine = e => { const h = hostStep(e); return !!(h && h.cz); }; undoStack = undoStack.filter(e => !mine(e)); redoStack = redoStack.filter(e => !mine(e)); czRedoN = 0; czBase = Math.min(czBase, undoStack.length); syncUndo(); }
function czOpen(tab) {
  if (modalCid != null) closeDetail();
  const was = czOn && setmodal.classList.contains('open');
  lkPick = null; czOn = true; if (tab && czTabs().some(t => t.key === tab)) czTab = tab;
  if (!was) { czBase = undoStack.length; czRedoN = 0; czScrollKey = null; lkBg = lkCells = false; window.czSession = (window.czSession || 0) + 1; }   // (everything in every tab collapsed each time it opens; kept while moving between its tabs: a build's tabs fold theirs at their first drawing of this opening)
  for (const k in S.setFold) S.setFold[k] = false;   // (their fold was Settings': here each has the window to itself)
  czHead(); feed.setSig = null; renderSettings(); if (PHONE && !was) setmodal.querySelector('.mcard').scrollTop = 0;   // (there the whole sheet scrolls, and Settings shares it)
  // (the fade and the card's rise would start before the window's first painting and come out late with a jump:
  // drawn first, held painted at 1% for two frames, then they start)
  if (!was && !setmodal.classList.contains('open') && motionMode() !== 'off') {
    const k = ++czOpN; Object.assign(setmodal.style, { transition: 'none', visibility: 'visible', opacity: '0.01' });
    requestAnimationFrame(() => requestAnimationFrame(() => { if (k !== czOpN) return; setmodal.style.transition = setmodal.style.visibility = setmodal.style.opacity = ''; setmodal.classList.add('open'); }));
  } else { czOpN++; setmodal.style.transition = setmodal.style.visibility = setmodal.style.opacity = ''; setmodal.classList.add('open'); }
}
let czOpN = 0;
function czBody() {
  if (czTab === 'look') { const T = lookTheme(); return '<div class="setbox cz-box cz-look"><div class="cz-l"><div class="cz-rows">' + lookRows() + '</div></div><div class="cz-r">' + T.l + T.r + '</div></div>'; }   // (the picture above the tiles, the controls the whole left column)
  { const x = czExt(); return '<div class="setbox cz-box ' + (x && x.box || 'cz-x') + '"><div id="' + (x && x.at || 'czExt') + '"></div></div>'; }
}
// (a row brought into view, by a key or a focus, stops under the pinned part of its column, not behind it)
// ---- the colour editor floats, not shifting everything down: any .lk-pop in Customize (Look's, the PC screen
// tab's) is lifted out of the flow, under its open chip
// (above it when there is no room below), inside the column that scrolls; a click outside or Esc closes it (its chip
// clicked again, so each editor closes its own way) ----
// (a gallery under its pinned group title: a row whose picture has gone under the title hides
// its name too, so no name shows without its picture)
function lkUnder(l) {
  const L = l.getBoundingClientRect(); let hb = L.top;
  for (const h of l.querySelectorAll('.lk-fh')) { const r = h.getBoundingClientRect(); if (Math.abs(r.top - L.top) < 1.5) hb = Math.max(hb, r.bottom); }
  for (const t of l.querySelectorAll('.lk-t')) { const r = t.getBoundingClientRect(); if (r.bottom < L.top - 40 || r.top > hb + 40) { if (t.classList.contains('lk-uh')) t.classList.remove('lk-uh'); continue; }
    const sw = t.querySelector('.lk-sw'); t.classList.toggle('lk-uh', !!sw && sw.getBoundingClientRect().bottom <= hb + 1); }
}
document.addEventListener('scroll', e => { const l = e.target; if (l && l.classList && l.classList.contains('lk-th-l')) lkUnder(l); }, true);
// (turned with an editor open: under its chip again, in the column that scrolls now)
function lkAgain() { const b = $('setbody'), p = b.querySelector('.lk-pop.lk-float:not(.lk-gh)'), c = b.querySelector('.lk-chip.on, .lk-chip[aria-expanded="true"]'), l = c && c.closest('.cz-l'); if (p && l) { p.classList.remove('lk-float'); l.append(p); lkFloat(); } }
function lkFloat() {
  const pop = [...$('setbody').querySelectorAll('.lk-pop')].find(p => !p.hasAttribute('aria-hidden') && !p.closest('.lk-fl') && !p.closest('.lk-gh')); if (!pop) return;   // (not a closing copy; the category / accent editors float already: .lk-fl)
  const chip = $('setbody').querySelector('.lk-chip.on, .lk-chip[aria-expanded="true"]') || pop.previousElementSibling; if (!chip) return;
  let cont = pop.parentElement; while (cont && cont !== document.body && !/(auto|scroll)/.test(getComputedStyle(cont).overflowY)) cont = cont.parentElement;
  if (!cont || cont === document.body) return;
  const sc = cont; if (!$('setbody').contains(cont)) cont = $('setbody');   // (on a phone the whole sheet scrolls: the editor still belongs to the page in it, whose handlers and looks it needs)
  if (getComputedStyle(cont).position === 'static') cont.style.position = 'relative';
  if (pop.parentElement !== cont) cont.appendChild(pop);
  pop.classList.add('lk-float');
  const cr = cont.getBoundingClientRect(), br = chip.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  const top = br.bottom - cr.top + cont.scrollTop + 6;   // (always under its own row: never over half of the row above)
  const left = Math.max(8, Math.min(cont.clientWidth - pw - 8, br.right - cr.left - pw));
  pop.style.top = top + 'px'; pop.style.left = left + 'px';
  // (opened by a chip it fades in as the Look tab's editors do; drawn again for the same chip, it stays)
  const key = lkChipKey(chip);
  if (lkFlWas && lkFlWas.key !== key && lkFlWas.el !== pop && !lkFlWas.el.isConnected) lkGhostOut(lkFlWas);   // (another chip's: the old one fades out where it was)
  if (motionMode() !== 'off' && (!lkFlWas || lkFlWas.key !== key)) pop.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 140, easing: 'ease-out' });
  lkFlWas = { key, el: pop, cont, top, left };
  const over = br.bottom + 6 + ph - (sc.getBoundingClientRect().bottom - 8);   // (no room in sight: the column glides down to show it)
  if (over > 0) { const to = sc.scrollTop + over; if (motionMode() === 'off') sc.scrollTop = to; else if (sc.classList.contains('cz-l') && typeof czScrollTo === 'function') czScrollTo(sc, to); else sc.scrollTo({ top: to, behavior: 'smooth' }); }
}
// (the floated editor last seen: its chip, its element, where it sat; one gone with no new one: it fades out there)
let lkFlWas = null;
const lkChipKey = c => c ? ['tzx', 'tzv', 'lk', 'k', 'f', 'at'].map(a => c.dataset[a] || '').join('|') : '';
function lkGhostOut(w) {
  if (!w || !w.el || w.el.isConnected || motionMode() === 'off' || !w.cont || !w.cont.isConnected) return;
  const g = w.el; g.classList.add('lk-gh'); g.inert = true; g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none';
  for (const x of g.querySelectorAll('[id]')) x.removeAttribute('id');
  g.style.top = w.top + 'px'; g.style.left = w.left + 'px'; w.cont.appendChild(g);
  const a = g.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.97)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' }); a.onfinish = a.oncancel = () => g.remove();
}
new MutationObserver(() => {
  if (czOn && setmodal.classList.contains('open') && [...$('setbody').querySelectorAll('.lk-pop:not(.lk-float)')].some(p => !p.hasAttribute('aria-hidden') && !p.closest('.lk-fl') && !p.closest('.lk-gh'))) lkFloat();
  if (lkFlWas && !lkFlWas.el.isConnected && !$('setbody').querySelector('.lk-pop.lk-float:not(.lk-gh)')) { const w = lkFlWas; lkFlWas = null; if (czOn && setmodal.classList.contains('open')) lkGhostOut(w); }   // (closed: it fades out where it was)
}).observe($('setbody'), { childList: true, subtree: true });
const lkFloatClose = () => { const c = $('setbody').querySelector('.lk-chip.on, .lk-chip[aria-expanded="true"]'); if (c) c.click(); };
let lkOut = false;   // (decided at the press: a click's own work may draw the window anew before it ends)
addEventListener('pointerdown', e => { const pop = $('setbody').querySelector('.lk-pop.lk-float:not(.lk-gh)'), t = e.target; lkOut = !!(pop && t && t.closest && !pop.contains(t) && !t.closest('.lk-chip') && t.closest('#setmodal')); }, true);
addEventListener('click', () => { if (!lkOut) return; lkOut = false; if ($('setbody').querySelector('.lk-pop.lk-float:not(.lk-gh)')) lkFloatClose(); });   // (after the click did its own work: the editor closes)
addEventListener('keydown', e => { if (e.key !== 'Escape') return; const pop = $('setbody').querySelector('.lk-pop.lk-float:not(.lk-gh)'); if (!pop || !setmodal.classList.contains('open')) return; e.preventDefault(); e.stopImmediatePropagation(); lkFloatClose(); }, true);
// (a piece picked in an editor's picture: the settings scrolled to its panel, under what is pinned at the top)
function czToPiece(rowSel) {   // (by layout, not by what is seen: the panel may still be growing open; rowSel: a row of the panel to keep in sight too)
  const docY = el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
  requestAnimationFrame(() => {
    // (looked up in the frame: a drawing in between may replace the panel, and one measured before reads all zeros)
    const pc = $('setbody').querySelector('.cz-l .cz-pc:not(.cz-ghost)'), l = pc && pc.closest('.cz-l'); if (!pc || !l || !pc.isConnected) return;
    // (never past what the column holds once the panel is done: the panel's height and margins when its motion ends)
    const cs = getComputedStyle(pc), now = pc.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
    const more = pc._czEnd != null ? pc._czEnd - now : 0;
    // (rows folding away above the panel (ghosts) are gone by the end and rows growing above it
    // grown: aimed at its place then)
    let shift = 0; for (const g of l.querySelectorAll('.cz-ghost')) { if (g.parentElement.closest('.cz-ghost') || !(g.compareDocumentPosition(pc) & 4) || g.contains(pc)) continue; const cs = getComputedStyle(g); if (cs.position === 'absolute') continue; shift -= g.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0); }
    for (const r of l.querySelectorAll('.setrow, .hs-iin, .bg-ed, .lk-tg')) if (r._czEnd != null && !r.closest('.cz-ghost') && (r.compareDocumentPosition(pc) & 4) && !r.contains(pc) && !pc.contains(r)) shift += r._czEnd - r.getBoundingClientRect().height;
    let to = Math.max(0, Math.min(docY(pc) - docY(l) + shift - (parseFloat(getComputedStyle(l).scrollPaddingTop) || 0), czEndH(l) + more - l.clientHeight));
    // (a switch to a clock: its first clock row in sight too, its bottom 12 px inside the box once grown)
    const rq = rowSel ? pc.querySelector(rowSel) : null, rr = rq && (rq.closest('.setrow') || rq);
    if (rr && pc.contains(rr)) { const rb = docY(rr) - docY(l) + shift + (rr._czEnd != null ? rr._czEnd : rr.offsetHeight); to = Math.max(to, Math.min(rb + 12 - l.clientHeight, czEndH(l) + more - l.clientHeight)); }
    if (Number.isFinite(to)) czScrollTo(l, to);   // (where the column ends once every row growing in with it is done (Arrange as the first piece comes), not only the panel)
  });
}
// (what the column's content takes, by layout (scrollHeight never reads less than the window): the bottom of its last
// part from the top of what it scrolls, the room kept on the way left out, its padding under it)
function czHeld(l) {
  const top = l.getBoundingClientRect().top - l.scrollTop; let b = 0;
  for (const c of l.children) if (!c.classList.contains('cz-sp')) b = Math.max(b, c.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(c).marginBottom) || 0) - top);
  return b + (parseFloat(getComputedStyle(l).paddingBottom) || 0);
}
// (a pick's motion, gentle at both ends (the app's quick ease-out does two thirds of the
// way in its first frames, close to a snap at this size), as a CSS easing and as a function of time for what a frame
// sets itself)
const CZ_E = 'cubic-bezier(0.3, 0, 0.15, 1)', CZ_D = 380, czDur = () => motionMode() === 'minimal' ? 240 : CZ_D;
const czDurFor = dh => Math.round(czDur() * Math.min(1.6, Math.max(1, Math.sqrt(Math.abs(dh || 0) / 400))));   // (a motion that goes far takes longer, or a long one flies by; Minimal, a game on: shorter, as the app's other motion)
const czEase = (() => { const B = (t, a, b) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return x => { let t = x; for (let i = 0; i < 10; i++) { const d = B(t, 0.3, 0.15) - x, dt = (B(t + 1e-4, 0.3, 0.15) - B(t, 0.3, 0.15)) / 1e-4; if (Math.abs(d) < 1e-5 || !dt) break; t = Math.min(1, Math.max(0, t - d / dt)); } return B(t, 0, 1); }; })();
// (the column eased to a place in step with the panel's own motion: each frame from where the layout is then, so a panel
// still growing doesn't cut the way short as a browser's smooth scroll would; a wheel or a drag on the way lets it go)
// (room is kept under the last section on the way, so a column still growing or folding never stops it short; the
// place asked for is one the column holds when its motion is done, so the room goes at the end without a jump)
// (a section opened low in the Customize column scrolls
// it up as it opens, just enough to show its rows, never past its own head; nothing when they're in sight already)
function czReveal(head, body) {
  const l = head && head.closest('.cz-l'), inner = body && body.firstElementChild; if (!l || !inner) return;
  requestAnimationFrame(() => {
    if (!head.isConnected) return;
    const L = l.getBoundingClientRect(), H = head.getBoundingClientRect(), pad = parseFloat(getComputedStyle(l).scrollPaddingTop) || 0;
    const top = H.top - L.top + l.scrollTop, end = H.bottom - L.top + l.scrollTop + inner.scrollHeight + 12;
    if (end <= l.scrollTop + l.clientHeight + 1) return;
    const to = Math.round(Math.min(end - l.clientHeight, top - pad - 6));
    if (to > l.scrollTop + 1) czScrollTo(l, to);
  });
}
function czScrollTo(l, top, from, sync) {   // (sync: an animation it goes with, the folds': it starts on that one's first frame)
  const y0 = from != null ? from : l.scrollTop;   // (where it is, read before the room of one on its way goes: the browser cuts it then; or where it was before a drawing cut it)
  if (l._czs) { cancelAnimationFrame(l._czs.raf); if (l._czs.end) l._czs.end(); }   // (one already on its way: ended, its listeners too)
  l._czs = null; l.querySelectorAll(':scope > .cz-sp').forEach(e => e.remove());
  if (motionMode() === 'off') { l.scrollTop = top; return; }
  let t0 = null; const S = { raf: 0, user: false }, far = Math.max(y0, top), sd = sync && sync.effect ? +sync.effect.getComputedTiming().duration : 0, D = sd > 0 ? sd : spdMs(czDur());   // (with a motion: its time; t0: its first frame, the frame the folds and glides started with it start on: the two never a frame apart)
  if (Math.abs(top - y0) < 1) { if (Math.abs(l.scrollTop - y0) > 1) l.scrollTop = y0; return; }
  const sp = document.createElement('div'); sp.className = 'cz-sp'; sp.setAttribute('aria-hidden', 'true'); sp.style.cssText = 'height: 0; flex: none; pointer-events: none'; l.append(sp);
  sp.style.height = Math.max(0, Math.ceil(far + l.clientHeight - czHeld(l) + czGhostH(l))) + 'px'; l.scrollTop = y0;   // (its room at once, and the column back where it was, before anything is drawn)
  // (the user's own scrolling lets it go: a wheel, a touch, a press on the column's bar; not a changed number, which the
  // browser's own cut between two frames also makes)
  const mine = e => { if (e.type === 'pointerdown' ? e.target === l : e.type === 'keydown' ? ['PageUp', 'PageDown', 'Home', 'End'].includes(e.key) : true) S.user = true; };
  const EV = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  for (const t of EV) l.addEventListener(t, mine, { passive: true });
  const end = () => { for (const t of EV) l.removeEventListener(t, mine, { passive: true }); if (l._czs === S) l._czs = null; sp.remove(); };
  const step = now => {
    if (l._czs !== S || !sp.isConnected || S.user) { end(); return; }
    if (t0 == null) { if (sync && sync.startTime == null && (sync.playState === 'running' || sync.playState === 'paused')) { l.scrollTop = y0; S.raf = requestAnimationFrame(step); return; } t0 = sync && sync.startTime != null ? sync.startTime : Math.max(now, performance.now() - 16); }   // (held motions it goes with: waited for; a frame's clock from before a long piece of work: not its start; with the folds' own first frame, or the rows under a fold dip before rising)
    if (S.last != null && now - S.last > 40) t0 += now - S.last - 16; S.last = now;   // (a frame that comes late: on from where it was, with the rows)
    const k = Math.max(0, Math.min(1, (now - t0) / D)), y = y0 + (top - y0) * czEase(k);
    sp.style.height = Math.max(0, Math.ceil(far + l.clientHeight - czHeld(l) + czGhostH(l))) + 'px'; l.scrollTop = y;   // (room as if every folding row were gone already: a fold shrinking after this step can't cut the scroll; room for the farthest place of the way: nothing for the browser to cut)
    if (k < 1) S.raf = requestAnimationFrame(step); else end();
  };
  S.end = end; S.to = top; l._czs = S; S.raf = requestAnimationFrame(step);   // (its target: a drawing on the way takes it on)
}
window.czToPiece = czToPiece;
function czPin() { const l = $('setbody').querySelector('.cz-l'), pin = l && l.querySelector('.cz-pin, .hs-stick, .tz-stick'); if (l) l.style.scrollPaddingTop = pin ? (pin.offsetHeight + 6) + 'px' : ''; }
addEventListener('resize', () => { if (czOn && setmodal.classList.contains('open')) { czPin(); clearTimeout(czRzT); czRzT = setTimeout(() => { if (!czOn || !setmodal.classList.contains('open')) return; segPills($('setbody'), null); if (PHONE) lkAgain(); }, 60); } });   // (the pills' highlight put back on its button once the window's size settles: a narrower column moves the buttons)
let czRzT = 0;
