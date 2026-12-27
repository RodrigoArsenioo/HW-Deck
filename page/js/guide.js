// ---------- the guide: the deck learned by using it ----------
// Nine short parts (guide-parts.js), a step each a title and one line. The card stands in one place, along the bottom, with
// Next always under the same finger: from step to step, and from a part into the next one. The window dims but for what a
// step is about; that part is brought into the room over the card, and the light follows it while things move. The first
// part is done by hand: `do: 'click'` and `do: 'move'` go on once it is done (or with Next), and a layout moved about for
// practice is put back. A step says which scene it needs (GSC: edit mode with a cell picked, a chart, the sessions ...); the
// guide brings it on screen by itself and puts it away after. More, on a card, opens the details of that step. The list
// (its button, top right) says which parts were seen. A new user gets the first part once, when Starter has just been
// built (S.guideDue, kept with the view until it is read or skipped). It closes into "...", where it is from then on; F1
// opens it too, at the part about what is on screen. More opens over what is there: nothing behind the card moves or shrinks for it
let gd = null, gdWait = 0, gdMore = false;   // (gd: the guide on show: pt the part, i the step in it; pt -1 the welcome, -2 the list of parts; sc the scenes that are up)
const guideSeen = e => { if (!e || e.hidden || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return false; const m = e.closest('.modal'); return !m || m.classList.contains('open'); };   // (in a popup: once that is open, not while it is still being made ready)
const guideNap = ms => new Promise(r => setTimeout(r, ms));
const guideStepOf = (g = gd) => g && g.pt >= 0 ? GUIDE[g.pt].steps[g.i] : null;
const gval = v => typeof v === 'function' ? v() : v;
// a cell of the view that fits a want, one in sight first: [cell id, its element]
function guideCell(want) {
  const low = gd ? innerHeight - gd.up - gd.h - 8 : innerHeight - 8, fits = e => { const r = e.getBoundingClientRect(); return r.top >= 40 && r.bottom <= low && r.left >= 0 && r.right <= innerWidth; };
  let any = null;
  for (const inSight of [true, false]) for (const [cid, r] of E) {
    if (!r.root || !guideSeen(r.root) || (inSight && !fits(r.root))) continue;
    const c = S.L.cells[cid], x = c && BYKEY.get(c.key); if (!c) continue;
    if (!want || want(c, x, cid)) return [cid, r.root];
    if (!any) any = [cid, r.root];
  }
  return want && want.must ? null : any;
}
// ---- the scenes ----
const guideModal = () => { const m = topModal(); return m ? m.id : null; };
function guidePath(s) { const p = []; for (let k = s; k; k = GSC[k].in) p.unshift(k); return p; }
// from the scenes that are up to the ones a step needs: what it doesn't need is put away, the rest brought on, in order
async function guideScene(g, st, run) {
  const to = guidePath(st && st.sc), on = () => gd === g && g.run === run;   // (a newer step takes over between two of them)
  let same = 0; while (same < to.length && same < g.sc.length && to[same] === g.sc[same]) same++;
  g.busy = (g.busy || 0) + 1;
  try {
    while (g.sc.length > same) { const k = g.sc.pop(), s = GSC[k]; if (s.off) s.off(); await guideNap(g.sc.length > same ? 30 : s.offMs || 60); if (!on()) return false; }
    for (let n = 0; n < 12 && document.querySelector('.modal.zout'); n++) { await guideNap(40); if (!on()) return false; }   // (a popup still on its way home)
    for (const k of to.slice(same)) {
      const s = GSC[k]; if (s.can && !s.can()) return false;
      if (s.first) { await s.first(on); if (!on()) return false; g.sc.push(k); continue; }   // (another view: that first, by itself)
      g.seek = st;   // (from here on the light looks for the step's part, and is with it while it comes in)
      const f = s.from && s.from(), r = f && guideSeen(f) && f.getBoundingClientRect();   // (a popup grows out of what opens it, not out of Next)
      lastPress = r ? { el: f, t: performance.now(), x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      g.sc.push(k); if (s.on) s.on();
      if (s.up) for (let n = 0; n < 40 && !s.up(); n++) { await guideNap(50); if (!on()) return false; }
      await guideNap(motionMode() === 'off' ? 30 : s.ms || 60); if (!on()) return false;
    }
    g.seek = st; return true;
  } finally { g.busy--; }
}
// (over the setup screen the guide shows the edit strip, which is away there without it: the title bar fits again)
const guideBar = () => { if (app.classList.contains('insetup')) { syncDrawers(); titleFit(); } };
function guideLeave(g) { while (g.sc.length) { const s = GSC[g.sc.pop()]; if (s.off) try { s.off(); } catch (e) { } } }
const guideFirst = () => $('starterBtn') || document.querySelector('.setup');
// what a step lights, those of it that are in sight
const guideAt = st => { if (!st || !st.at) return []; try { return [].concat(gval(st.at) || []).filter(guideSeen); } catch (e) { return []; } };
// what the deck should be showing now, if nobody opened or shut anything
const guideWant = g => { let edit = false, modal = null; for (const k of g.sc) { const s = GSC[k]; if (s.edit) edit = true; if (s.modal) modal = s.modal; } return { edit, modal }; };
// (saved while a scene is up, a quit in the middle of it: the edit mode and the view it brought are the guide's, not theirs)
// (and a layout in the middle of the practice: the one from before it is what is kept)
XP.save.push(() => gd && (gd.sc.length || GS.scr) ? Object.assign({ screen: GS.scr || S.screen }, guideWant(gd).edit ? { edit: false } : null, GS.pin ? { pins: [DR.L.pinned || GS.pin[0], DR.R.pinned || GS.pin[1]] } : null, gd.prac ? { L: JSON.parse(gd.prac.L), active: gd.prac.active } : null) : {});
// ---- the practice: cells moved for real, and back as they were ----
function guidePractice(g) { if (!g.prac) g.prac = { L: JSON.stringify(S.L), active: S.active, undo: [...undoStack], redo: [...redoStack] }; g.sig = layoutSig(S.L); g.held = 0; }
function guidePutBack(g) {
  const p = g.prac; if (!p) return; g.prac = null; g.sig = null; if (layoutSig(S.L) === layoutSig(JSON.parse(p.L))) return;
  restore(JSON.stringify({ L: JSON.parse(p.L), active: p.active })); undoStack = p.undo; redoStack = p.redo; clearSel(); fixSel(); flipNext = true; afterChange(); syncUndo();
}
// ---- open, step, close ----
// a new user's: once the view is up and its cells are in (Starter just built, or a guide a quit cut short)
function guideSoon() {
  clearTimeout(gdWait);
  if (!S.guideDue || gd) return;
  gdWait = setTimeout(() => {
    if (!S.guideDue || gd) return;
    if (document.hidden || app.classList.contains('boot') || !E.size || S.edit || topModal()) { guideSoon(); return; }
    const k = guideUnread(), n = guideSeenN(GUIDE[k]); if (k || n) guideOpen(k, Math.max(0, n - 1)); else guideOpen(-1);   // (cut short: on where it was)
  }, 900);
}
// (no fan in the view: that part is its drawing alone, there is nothing to switch on)
const guideFit = () => { const p = GUIDE.find(x => x.id === 'fans'); if (!p) return; p.all = p.all || p.steps; p.steps = GSC.fan.can() ? p.all : p.all.filter(s => !s.sc); };
function guideOpen(pt, i) {
  if (gd) guideEnd(false, true);
  if (TK.on) tkShut();   // (what it shows is in the views)
  const was = S.edit; if (was) setEdit(false);   // (who opened it while editing is back in it after)
  tmenuClose(); hidePrev(); for (const e of document.querySelectorAll('.gd-bye')) e.remove();
  const box = document.createElement('div'); box.className = 'guide'; box.id = 'guide';
  box.innerHTML = '<div class="gd-spot shut"></div><div class="gd-card" role="dialog" aria-labelledby="gdT" aria-describedby="gdD"><div class="gd-h"><svg class="gd-ok" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg><b id="gdT"></b><button class="ib" id="gdAll" title="All parts of the guide"><svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg></button><button class="ib" id="gdX" title="Close the guide"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="gd-b" id="gdD" aria-live="polite"></div><div class="gd-f"><button class="gd-m" id="gdM" aria-expanded="false">More<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button><span id="gdN"></span><button class="btn" id="gdB"></button><button class="btn pri" id="gdGo"></button></div></div>';
  document.body.appendChild(box);
  gd = { pt: -1, i: 0, box, spot: box.firstChild, card: box.lastChild, els: [], seek: null, cur: null, from: null, t0: 0, t1: 0, h: 0, h0: 0, give: false, pad: null, top0: null, up: 0, shift: 0, live: '', still: 0, mine: 0, shut: 0, theirs: false, pins: [false, false], n: 0, at: '', sc: [], was, back: 0, away: false, raf: 0, run: 0, busy: 0, top: [S.screen, sectionsEl.scrollTop] };   // (top: the view and how far it was scrolled; cur: where the light is, from: where it set off, live: where its part is, still: for how many frames; h, h0, up: the card's height, the one with More shut, and how far over the window's bottom it stands; shift: how far the view was pushed up; mine: when what is lit was last used; shut: since when what a scene opened is gone; theirs: something of theirs was opened meanwhile; pins: the drawers pinned as the step began)
  document.body.classList.add('gd-on', 'gd-dock'); guideBar();
  $('gdX').onclick = () => guideEnd(true); $('gdAll').onclick = () => guideTo(-2); $('gdGo').onclick = () => guideStep(1); $('gdM').onclick = () => {
    const g = gd, box = g.els.length ? guideIn(g.els[0]) : null; gdMore = !gdMore; g.mine = 0; g.give = false; if (gdMore) g.top0 = box ? [box, box.scrollTop] : null; guideGrow(g, guideRows); guideRoom(g);
    if (!gdMore) { if (g.top0 && g.top0[0] === box) guideRoll(g, box, Math.min(g.top0[1], box.scrollHeight - box.clientHeight - (g.pad ? g.pad[1] : 0))); else guidePad(g); g.top0 = null; }   // (Less: what More had moved goes back too)
  }; $('gdD').onscroll = guideCut; $('gdB').onclick = () => gd && gd.pt === -1 ? guideEnd(true) : guideStep(-1);
  if (motionMode() !== 'off') box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: spdMs(260), easing: 'ease-out' });
  guideTo(pt, i || 0, true);
  gd.raf = requestAnimationFrame(guideTick);
}
// done, or put away: a new user doesn't get it again. The card goes into "...", so it is seen where it can be found
// another view, from one picture into the next: no black between them
function guideView(s) { showScreen(s); const a = sectionsEl._slide; if (a && a.effect) a.effect.setKeyframes([{ opacity: 0.75 }, { opacity: 1 }]); }
// the same, one picture melting into the other: the old one stays until the new one is drawn (that takes a moment)
async function guideMelt(s, on) {
  if (motionMode() === 'off') { showScreen(s); return; }
  if (!document.startViewTransition || document.hidden) { guideView(s); await guideNap(spdMs(440)); return; }
  document.documentElement.style.setProperty('--gd-melt', spdMs(280) + 'ms');
  const v = document.startViewTransition(() => { if (!on()) return; showScreen(s); if (sectionsEl._slide) sectionsEl._slide.finish(); }); v.ready.catch(() => { }); await v.finished.catch(() => { });
}
function guideEnd(seen, quiet) {
  if (!gd) return;
  const g = gd, b = $('moreBtn'); gd = null; cancelAnimationFrame(g.raf); for (const e of g.els) e.classList.remove('gd-at');
  const bare = !g.sc.length && !g.prac && !g.shift && !GS.scr, up = g.shift, still = motionMode() === 'off' || !g.box.animate; if (!bare || (S.screen === g.top[0] && sectionsEl.scrollTop !== g.top[1])) { g.spot.style.transition = 'none'; g.spot.classList.add('shut'); }   // (what it was on moves or goes: no light left on its place)
  document.body.classList.remove('gd-on', 'gd-use', 'gd-move', 'gd-dock', 'gd-side'); phoneNar(); guideDock(null, true); guidePad(g); guideShift(g, 0); if (g.side) { layGen++; autofit(); }
  if (up && !still) $('view').animate([{ translate: '0 ' + -up + 'px' }, { translate: '0 0' }], { duration: spdMs(260), easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  guidePutBack(g); guideLeave(g); if (GS.scr && S.screen !== GS.scr) guideView(GS.scr); GS.scr = null; if (g.was && !S.edit) setEdit(true); guideBar();
  if (S.screen === g.top[0] && Math.abs(sectionsEl.scrollTop - g.top[1]) > 1) sectionsEl.scrollTo({ top: g.top[1], behavior: bare && !still && !quiet ? 'smooth' : 'auto' });
  if (seen && S.guideDue) { S.guideDue = false; saveState(); }
  for (const e of [g.box, ...g.box.querySelectorAll('[id]')]) e.removeAttribute('id');   // (opened again while this one still fades: the names are the new one's)
  g.box.style.pointerEvents = 'none'; g.card.style.pointerEvents = 'none';
  const home = !quiet && !g.away && guideSeen(b);
  if (home) guideBye(b, still ? 0 : spdMs(260));
  if (still) { g.box.remove(); return; }
  g.spot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: spdMs(220), fill: 'forwards' });
  let to = { opacity: 0 }, ms = 160;
  if (home) { const r = b.getBoundingClientRect(), c = g.card.getBoundingClientRect(); ms = 320; to = { opacity: 0, transform: 'translate(' + (r.left + r.width / 2 - c.left - c.width / 2) + 'px,' + (r.top + r.height / 2 - c.top - c.height / 2) + 'px) scale(0.08)' }; }
  g.card.animate([{ opacity: getComputedStyle(g.card).opacity, transform: 'none' }, to], { duration: spdMs(ms), easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' }).finished.catch(() => { }).then(() => g.box.remove());
}
// a word under "..." about where it went
function guideBye(b, ms) {
  const old = document.querySelector('.gd-bye'); if (old) old.remove();
  const e = document.createElement('div'); e.className = 'gd-bye'; e.setAttribute('role', 'status'); e.innerHTML = 'The guide is in here' + (PHONE ? '' : '. Or press <kbd>F1</kbd>');
  document.body.appendChild(e); const r = b.getBoundingClientRect(); e.style.top = r.bottom + 8 + 'px'; e.style.left = Math.max(8, Math.min(innerWidth - e.offsetWidth - 8, r.right - e.offsetWidth)) + 'px';
  const go = () => { for (const t of ['pointerdown', 'keydown']) document.removeEventListener(t, go, true); b.classList.remove('gd-here'); e.classList.remove('on'); setTimeout(() => e.remove(), 200); };
  setTimeout(() => { if (gd || !e.isConnected) { e.remove(); return; } e.classList.add('on'); b.classList.add('gd-here'); for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, go, true); setTimeout(go, 3600); }, ms);
}
// the step after or before, on into the next part after the last one of a part; after the very last it is done
function guideStep(by) {
  const g = gd; if (!g || performance.now() - g.t1 < 160) return; g.back = 0;   // (a double click is one step)
  if (g.pt === -2) { if (by > 0) { const k = guideUnread(); guideTo(k, guideSeenN(GUIDE[k])); } return; }
  if (g.pt === -1) { if (by > 0) guideTo(0, 0); return; }
  guideFit();
  const i = g.i + by;
  if (GUIDE[g.pt].steps[i]) guideTo(g.pt, i);
  else if (by > 0) { if (GUIDE[g.pt + 1]) guideTo(g.pt + 1, 0); else guideEnd(true); }
  else if (g.pt) guideTo(g.pt - 1, GUIDE[g.pt - 1].steps.length - 1); else guideTo(-2);
}
// what was seen, kept with the view (S.guideRead): 'games' all of a part, 'games:2' its first two steps
const guideDone = () => Array.isArray(S.guideRead) ? S.guideRead : (S.guideRead = []);
const guideN = p => { const e = guideDone().find(x => String(x).startsWith(p.id + ':')); return e ? +e.split(':')[1] || 0 : 0; };   // (how many steps of a part that isn't all seen)
const guideAll = p => guideDone().includes(p.id) || guideN(p) >= p.steps.length;   // (all there is of it here: the fan part has more once there is a fan)
const guideUnread = () => { guideFit(); const k = GUIDE.findIndex(p => !guideAll(p)); return k < 0 ? 0 : k; };
const guideSeenN = p => Math.min(p.steps.length - 1, guideN(p));
function guideRead(pt, i) {
  const p = GUIDE[pt], d = guideDone(), n = guideN(p); if (d.includes(p.id) || i + 1 <= n) return;
  S.guideRead = [...d.filter(x => !String(x).startsWith(p.id + ':')), i + 1 >= (p.all || p.steps).length ? p.id : p.id + ':' + (i + 1)]; saveState();
}
async function guideTo(pt, i = 0, first, bare) {   // (bare: its words alone)
  const g = gd; if (!g) return; guideFit(); if (pt >= 0) i = Math.min(i, GUIDE[pt].steps.length - 1);
  const run = ++g.run, still = motionMode() === 'off', st = pt >= 0 ? GUIDE[pt].steps[i] : null, on = () => gd === g && g.run === run;
  g.turn = true; g.seek = null; g.t1 = performance.now(); g.shut = g.mine = 0; g.theirs = false; document.body.classList.remove('gd-use', 'gd-move'); hidePrev(); dselClose(false); closeSmenu(); guideDock(st && st.sc);
  if (bare || guidePath(st && st.sc).join() !== g.sc.join()) guideLit(g, []);   // (another scene: the light is out before what it was on goes, never left behind on its place)
  if (!(st && st.do === 'move')) guidePutBack(g);
  g.pt = pt; g.i = i; g.none = g.give = g.bare = g.dry = false; if (st) guideRead(pt, i);
  if (st && !bare && (st.no ? st.no() : st.at && !st.sc && !guideAt(st).length)) { g.none = true; g.dry = !READ.length; }   // (known before its popup opens: the card says so from its first picture)
    // (More stays as it was left: open on the next step too)
  // (the words at once, the card stays where it is; what they are about comes on meanwhile)
  const words = (async () => { if (!first && !still) { g.card.classList.add('swap'); await guideNap(spdMs(80)); if (!on()) return; } guideGrow(g, guideFill, first); guideRoom(g); g.card.classList.remove('swap'); $('gdGo').focus({ preventScroll: true }); })();   // (Space and Enter are the card's, not those of what opened it)
  const job = (g.job || Promise.resolve()).then(() => words).then(() => on() && !first && !still && guidePath(!bare && st && st.sc).join() !== g.sc.join() ? g.grow ? g.grow.finished.catch(() => { }) : guideNap(spdMs(60)) : 0)   // (the card has its new size first: what comes and goes behind it may hold a frame up)
   .then(() => on() && guideScene(g, bare ? null : st, run)).catch(() => false); g.job = job;   // (one after the other, never two at once)
  const had = await job && !bare; if (!on()) return;
  let els = []; if (st && st.at && had) for (let n = E.size || guideModal() ? 0 : 15; n < 16; n++) { els = guideAt(st); if (els.length) break; await guideNap(50); if (!on()) return; }
  // (nothing there: it says so; a view without cells: the button that builds one is lit instead, or without HWiNFO how to set it up, and done it goes on from there)
  g.seek = null; if (st && ((st.at && !els.length) || (st.miss && st.miss()))) { if (!g.none) { g.none = true; g.dry = !READ.length; guideGrow(g, guideFill); } } else if (g.none) { g.none = g.dry = false; guideGrow(g, guideFill); }
  if (g.none && !els.length && guideModal() && guideWant(g).modal === guideModal()) els = [$(guideModal()).querySelector('.mcard')].filter(Boolean);   // (its popup is up and has nothing in it yet: all of it)
  if (g.none && !els.length && !E.size && !guideModal()) { g.bare = true; const b = guideFirst(); if (b && guideSeen(b)) els = [b]; }
  if (st && st.do === 'move' && !g.none) guidePractice(g);
  guidePad(g); g.top0 = null; if (els.length) guideSee(g, els); else guideShift(g, 0);
  guideLit(g, els); guideFrame(g);
  g.turn = false; g.away = false; g.pins = [!!DR.L.pinned, !!DR.R.pinned]; g.box.classList.remove('away'); document.body.classList.add('gd-on'); guideDock(st && st.sc);
  document.body.classList.toggle('gd-use', !!(st && (g.none || st.do !== 'move') && els.length)); document.body.classList.toggle('gd-move', !!g.sig);
}
// the card with other words in it: its foot stays where it is, its top goes up or down
function guideGrow(g, fill, now) {
  if (!g) return; const c = g.card, r = c.getBoundingClientRect(), h = r.height; if (PHONE) c.style.maxHeight = ''; if (g.grow) g.grow.cancel(); g.grow = null; fill(); g.h = g.h0 = c.offsetHeight; document.body.style.setProperty('--gd-ch', g.h + 'px'); const more = gdMore && c.querySelector('.gd-more:not(:empty)'); if (more) { more.style.display = 'none'; g.h0 = c.offsetHeight; more.style.display = ''; if (PHONE) guideMost(g); } guideCut(); const n = c.getBoundingClientRect(), w = Math.abs(n.width - r.width) > 1;
  if (now || motionMode() === 'off' || (Math.abs(g.h - h) < 2 && !w)) return;
  c.classList.add('grow'); const a = g.grow = c.animate([Object.assign({ height: h + 'px' }, w ? { left: r.left + 'px', width: r.width + 'px' } : null), Object.assign({ height: g.h + 'px' }, w ? { left: n.left + 'px', width: n.width + 'px' } : null)], { duration: spdMs(190), easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }), end = () => { if (g.grow === a) { g.grow = null; c.classList.remove('grow'); } }; a.finished.then(end, end);
}
// More open on a phone, about a cell of the view: the card stays low enough for that cell to stand over it (More scrolls)
function guideMost(g) {
  const st = guideStepOf(g), els = st && !g.side ? guideAt(st) : [], e = els[0]; if (!e || guideIn(e) !== sectionsEl) return;
  const y = els.map(x => x.getBoundingClientRect()), tall = Math.max(...y.map(b => b.bottom)) - Math.min(...y.map(b => b.top)), room = innerHeight - phonePb() - 10 - sectionsEl.getBoundingClientRect().top - Math.min(tall, 260) - 30;
  if (room < g.h) { g.card.style.maxHeight = Math.round(Math.max(g.h0 + 64, room)) + 'px'; g.h = g.card.offsetHeight; document.body.style.setProperty('--gd-ch', g.h + 'px'); }
}
// the room a popup has over the card, and how high the card stands (on a phone clear of its bottom edge); a phone on
// its side has it at the right
function guideRoom(g) {
  const st = guideStepOf(g), h = g.give || (gdMore && st && st.room && innerHeight < 860 && innerHeight > 600) ? g.h : g.h0;
  const side = PHONE && innerWidth >= 560 && innerHeight < 560, b = document.body; g.side = side; g.up = side ? 12 : PHONE ? phonePb() + 10 : 16;
  if (b.classList.toggle('gd-side', side) !== !!g.sideOn) { g.sideOn = side; layGen++; phoneNar(); autofit(); if (!tmenu.hidden) tmPlace(); }
  b.style.setProperty('--gd-up', g.up + 'px'); b.style.setProperty('--gd-h', (side ? 0 : g.up + Math.max(150, g.card.classList.contains('list') || GUIDE[g.pt] && guideStepOf(g).draw ? 0 : h)) + 'px');   // (g.h0: with More shut, so a popup stays as it is when it opens)
  const p = $('insp').closest('.panes').getBoundingClientRect(), c = g.card.offsetWidth, tight = !PHONE && (innerWidth - c) / 2 < 320;   // (a window too narrow for edit mode's panels beside the card: they end over it)
  b.style.setProperty('--gd-pb', (tight && g.pt >= 0 ? Math.max(0, Math.round(p.bottom - innerHeight + g.up + h + 8)) : 0) + 'px');
}
// what was asked for is done: a tick, then on
function guideDid() { const g = gd; if (!g || g.turn || g.did) return; g.did = true; g.card.classList.add('ok'); setTimeout(() => { if (gd !== g) return; g.did = false; guideStep(1); }, motionMode() === 'off' ? 250 : 620); }
// where a part stands: a popup, a panel, the menu or the view; and what of it can be seen, less the bars and the card over it
const guideIn = e => e.closest('.mcard, .insp, .storage, #moreMenu') || (sectionsEl.contains(e) ? sectionsEl : null);
function guideStage(g, e, at, all) {   // (at: with the card as it will be, not as it is in this frame; all: the card left out)
  const box = guideIn(e), r = e.getBoundingClientRect(), c = g.card.getBoundingClientRect(), top = at ? c.bottom - g.h : c.top; let s = [2, 2, innerWidth - 2, innerHeight - 2];
  if (box) {
    const b = box.getBoundingClientRect(), head = box === sectionsEl ? (S.screen === 'grid' ? box.querySelector('thead') : null) : PHONE ? box.querySelector('.mhead') : null, own = head && (head.contains(e) || e === box);
    s = [Math.max(s[0], b.left), Math.max(s[1], b.top), Math.min(s[2], b.right), Math.min(s[3], b.bottom)];
    if (head && !own) { const q = (head.querySelector('th') || head).getBoundingClientRect(); if (getComputedStyle(head.querySelector('th') || head).position === 'sticky') s[1] = Math.max(s[1], q.bottom); }
    if (!PHONE && box !== sectionsEl) { let d = e.closest('.gx-sess'); while (d && !d.classList.contains('gx-day')) d = d.previousElementSibling; if (d) s[1] = Math.max(s[1], b.top + 1 + d.offsetHeight); }   // (its day's line stays on top while it scrolls)
  }
  if (g.side) s[2] = Math.min(s[2], c.left - 8);
  else if (!all && r.right > c.left - 8 && r.left < c.right + 8 && r.top < c.bottom - 4) {   // (a big part the card stands in front of goes on behind it, seen on its sides; any other ends over it)
    const w = Math.min(r.right, s[2]) - Math.max(r.left, s[0]), h = Math.min(r.bottom, s[3]) - Math.max(r.top, s[1]), ow = Math.min(r.right, c.right) - Math.max(r.left, c.left), oh = Math.min(r.bottom, s[3]) - (c.bottom - g.h);
    if (PHONE || !box || ow > w * 0.62 || ow * oh > w * h * 0.35) s[3] = Math.min(s[3], top - 8);
  }
  return s;
}
// a part that isn't all in that room is brought into it, to the middle; one too tall for it to its top. What a view can't
// scroll it is pushed up by, for as long as the step lasts
function guideSee(g, els) {
  const e = els[0], box = guideIn(e); if (!box || box.id === 'moreMenu') { guideShift(g, 0); return; }
  if (e === box) { const n = Math.round(e.getBoundingClientRect().bottom - (g.card.getBoundingClientRect().bottom - g.h) + 8); if (box.scrollHeight - box.clientHeight > 2 + (g.pad ? g.pad[1] : 0) && n > 8 && !g.side) guidePad(g, box, n);
    const st = guideStepOf(g), w = st && st.see && st.see(); if (w) { const q = w.getBoundingClientRect(), end = guideStage(g, e, true)[3], d = q.bottom + 12 - end; if (d > 0) guideRoll(g, box, box.scrollTop + d); }
    return; }   // (all of a popup: its end can be scrolled out from behind the card; and the row its words are about is in sight)
  const s = guideStage(g, e, true), a = e.getBoundingClientRect(), z = els[els.length - 1].getBoundingClientRect(), y0 = Math.min(a.top, z.top), y1 = Math.max(a.bottom, z.bottom), room = s[3] - s[1];
  if (y0 >= s[1] + 6 && y1 <= s[3] - 6) return;
  const by = y1 - y0 > room - 16 ? y0 - s[1] - 10 : (y0 + y1) / 2 - (s[1] + s[3]) / 2; if (Math.abs(by) < 2) return;
  const was = box.scrollTop, to = was + by + (box === sectionsEl ? g.shift : 0), over = gdMore && g.h > g.h0 + 2 && box !== sectionsEl; let max = box.scrollHeight - box.clientHeight;
  if (over && max > 2 && to > max + 1) { const n = Math.ceil(to - max); guidePad(g, box, n + (g.pad ? g.pad[1] : 0)); max = box.scrollHeight - box.clientHeight; }   // (its end comes up over the open card too; the popup stays as it is)
  const end = gCap(to, 0, Math.max(0, max)); guideRoll(g, box, end);
  if (over && !g.give) { const d = end - was, q = guideStage(g, e, true); if (Math.min(a.bottom - d, q[3]) - Math.max(a.top - d, q[1]) < Math.min(a.height, q[3] - q[1]) * 0.6 - 1) { g.give = innerHeight > 600; guideRoom(g); } }   // (nothing there scrolls: its popup makes room after all)
  if (box === sectionsEl) guideShift(g, Math.max(0, by + g.shift - (end - was)));
}
// a popup with room under its end; and how it gets to a place: at once with a step, rolled there by More and Less
function guidePad(g, box, n) { if (g.pad) g.pad[0].style.paddingBottom = ''; g.pad = null; if (box) { g.pad = [box, n]; box.style.paddingBottom = (parseFloat(getComputedStyle(box).paddingBottom) || 0) + n + 'px'; } }
function guideRoll(g, box, y) {
  if (g.turn || motionMode() === 'off') { box.scrollTop = y; return; }
  box.scrollTo({ top: y, behavior: 'smooth' }); if (!gdMore && g.pad) { const p = g.pad; setTimeout(() => { if (g.pad === p) guidePad(g); }, 420); }   // (the room under it goes once it isn't needed)
}
function guideShift(g, y) { y = Math.round(y); if (y === g.shift) return; g.shift = y; $('view').style.translate = y ? '0 ' + -y + 'px' : ''; }
const guideLines = l => '<ul class="gd-l">' + l.map(x => '<li><b>' + x[0] + '</b><span>' + x[1] + '</span></li>').join('') + '</ul>';
// the details of a step, open or not (on every card, until they are shut)
function guideRows() {
  const g = gd, st = guideStepOf(g), rows = st && st.more, box = $('gdD').querySelector('.gd-more'); if (!g) return;
  $('gdM').hidden = !rows; $('gdM').setAttribute('aria-expanded', String(!!rows && gdMore)); $('gdM').firstChild.textContent = gdMore ? 'Less' : 'More';
  g.card.classList.toggle('deep', !!rows && gdMore); if (box) box.innerHTML = gdMore && rows ? guideLines(gval(rows)) : '';
  const b = $('gdD'), pic = b.querySelector('.gd-pic'), c = g.card.classList; b.scrollTop = 0; c.toggle('pic', !!pic); c.toggle('wide', !!pic && !!pic.querySelector('.gd-out'));   // (no room for a drawing and its details: they scroll under it)
}
const guideCut = () => { const b = $('gdD'); if (b) b.classList.toggle('cut', b.scrollHeight - b.clientHeight - b.scrollTop > 3); };   // (more under its edge: it fades out there)
function guideFill() {
  const g = gd, st = guideStepOf(g), list = g.pt === -2, part = st ? GUIDE[g.pt] : null, body = $('gdD');
  g.card.classList.toggle('list', list); g.card.classList.remove('ok');
  $('gdT').textContent = list ? 'Guide' : st ? gval(st.t) : 'Welcome to ' + (feed.brand || 'HW Deck');
  if (list) {
    body.innerHTML = '<p>Pick any part, or press Next to go on.</p><div class="gd-pts">' +
      GUIDE.map((p, k) => { const all = guideAll(p), n = guideSeenN(p); return '<button data-pt="' + k + '"' + (all ? ' class="seen"' : '') + '><b>' + p.t + '</b><i>' + p.d + '</i><em>' + (all ? 'Seen' : n ? n + ' of ' + p.steps.length : '') + '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/>' + (all ? '<path d="M7.5 12.3l3 3 6-6.4"/>' : '') + '</svg></em></button>'; }).join('') + '</div>';
    for (const b of body.querySelectorAll('[data-pt]')) b.onclick = () => { if (gd) guideTo(+b.dataset.pt, 0); };
  } else if (st) {
    const alt = g.none, own = !!st.no || !!(st.sc && guideModal()), bare = !E.size && !own;   // (bare: no cells at all; in a popup the step has its own words)
    body.innerHTML = '<p>' + gval(st.d) + '</p>' + (st.draw ? '<div class="gd-pic">' + st.draw() + '</div>' : '') + (alt && (st.alt || bare || !READ.length && !own) ? '<p class="gd-alt">' + (!bare && st.alt ? gval(st.alt) : !READ.length ? G_NOHW : $('starterBtn') ? 'Your view has no cells yet. Press Starter layout and it goes on.' : 'Your view has no cells right now. Add some in Edit layout, or load a saved one.') + '</p>' : '') + '<div class="gd-more"></div>';
    if (st.draw && st.draw.wire) st.draw.wire(body.querySelector('.gd-pic'));
  } else body.innerHTML = '<p>Your layout is ready, built from this PC\'s own sensors. Want to try the basics? It takes a minute.</p>';
  body.scrollTop = 0; guideRows();
  $('gdAll').hidden = list || !st;
  $('gdN').innerHTML = !st ? '' : part.steps.length < 2 ? part.t : '<i>' + part.t + ', </i>' + (g.i + 1) + ' of ' + part.steps.length;
  $('gdB').textContent = st ? 'Back' : 'Not now'; $('gdB').hidden = list || (st && !g.i && !g.pt);
  $('gdGo').textContent = st && !GUIDE[g.pt + 1] && !part.steps[g.i + 1] ? 'Done' : 'Next';
}
const guideEase = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// ---- the light: on its part in every frame, also while that slides in, grows or is moved ----
function guideLit(g, els) {
  if (els.length === g.els.length && els.every((e, k) => e === g.els[k])) return;
  for (const e of g.els) e.classList.remove('gd-at'); for (const e of els) e.classList.add('gd-at');
  g.from = els.length && g.lit && g.cur && motionMode() !== 'off' ? g.cur : null; g.t0 = performance.now(); g.els = els; g.still = 0; g.live = '';
  if (!els.length && g.lit) { g.lit = false; g.spot.classList.add('shut'); }
}
const gCap = (v, a, b) => Math.max(a, Math.min(b, v));
// where its part is now: [left, top, right, bottom, corner], or null; only what of it can be seen is lit, never what is under the card or a bar
function guideRect(g) {
  let r = null; const P = 4, Q = g.els.length && g.els[0].matches('.row, tr') ? 0 : P;   // (rows stand right against each other: its light stays off the next one's words)
  for (const e of g.els) { if (!guideSeen(e)) continue; const b = e.getBoundingClientRect(); r = r ? [Math.min(r[0], b.left), Math.min(r[1], b.top), Math.max(r[2], b.right), Math.max(r[3], b.bottom)] : [b.left, b.top, b.right, b.bottom]; }
  const tall = r ? r[3] - r[1] : 0; let whole = false, seen = 0;
  // (all of it, on behind the card, never a line through the middle of a row; cut only by its popup's own edge, and there right on it)
  if (r && g.els[0].isConnected) { const s = guideStage(g, g.els[0], false, true), box = guideIn(g.els[0]); whole = box === g.els[0]; const q = box && box !== sectionsEl && !whole ? 4 : 0, end = guideStage(g, g.els[0])[3]; r = [Math.max(s[0] + q, r[0] - P), r[1] < s[1] ? s[1] : Math.max(s[1] + q, r[1] - Q), Math.min(s[2] - q, r[2] + P), r[3] > s[3] ? s[3] : Math.min(s[3] - q, r[3] + Q)]; seen = Math.min(r[3], end) - r[1]; }
  if (r && PHONE && g.els[0].isConnected) {
    const c = g.card.getBoundingClientRect(), b = !whole && g.els[0].closest('.cz-r') ? g.els[0].closest('.cz-box').getBoundingClientRect() : null; if (b) { r[0] = b.left; r[2] = b.right; }   // (the themes: the edges of the box they stand in)
    if (!whole && !g.side && r[3] > c.top) { if (r[0] > c.left - 9) r[0] = Math.max(r[0], c.left + 1); if (r[2] < c.right + 9) r[2] = Math.min(r[2], c.right - 1); }   // (going on behind the card, as wide as the screen: its sides don't show beside it)
  }
  if (!r || r[2] - r[0] < 9 || seen < 9 || (seen < 34 && seen < tall * 0.6)) return null;   // (none of it in sight, a panel still outside the window; or a strip that says nothing)
  return [...r, gCap((parseFloat(getComputedStyle(g.els[0]).borderTopLeftRadius) || 0) + (whole ? 0 : P), 8, 20)];   // (all of a panel or the menu: right on its own edge)
}
function guideFrame(g) {
  let r = guideRect(g); const live = r ? r.map(v => Math.round(v * 2)).join() : ''; g.still = live === g.live ? g.still + 1 : 0; g.live = live;
  if (!r) { if (g.lit) { g.lit = false; g.spot.classList.add('shut'); } g.from = null; return; }
  g.rect = r;
  if (g.from) { const t = (performance.now() - g.t0) / spdMs(340), e = guideEase(gCap(t, 0, 1)), a = g.from; if (t >= 1) g.from = null; else r = r.map((v, k) => a[k] + (v - a[k]) * e); }
  if (!g.lit) { g.lit = true; g.spot.classList.remove('shut'); }
  const at = r.map(v => v.toFixed(2)).join(); g.cur = r; if (at === g.drawn) return; g.drawn = at;
  const s = g.spot.style; s.left = r[0] + 'px'; s.top = r[1] + 'px'; s.width = r[2] - r[0] + 'px'; s.height = r[3] - r[1] + 'px'; s.borderRadius = r[4] + 'px';
}
// every frame while it is up, after everything else of the frame has moved
const gdPort = new MessageChannel(); gdPort.port1.onmessage = () => { if (!gd) return; cancelAnimationFrame(gd.raf); gd.raf = requestAnimationFrame(guideTick); };   // (asked for again here, so it comes after the frame's others)
function guideTick() {
  if (!gd) return;
  const g = gd; g.raf = 0;
  if (!g.busy && !g.turn) {
    // (away: it steps aside while something they opened is up, a popup, a menu, edit mode, and is back once that is shut. What
    // the step stood in shut: brought back, a moment later when it was shut by what they did, to see that; a third time it stays shut)
    const w = guideWant(g), now = performance.now(), m = guideModal(), going = !!document.querySelector('.modal.zout'), theirs = (m && m !== w.modal) || (S.edit && !w.edit) || guideAside(g);
    if (!g.hold && g.sc.some(k => GSC[k].up && !GSC[k].loose && !GSC[k].up())) g.shut = g.shut || now; else g.shut = 0;
    const away = !!theirs || S.edit !== w.edit || m !== w.modal || going || (g.shut > 0 && now - g.shut > 300);
    if (theirs) g.theirs = true;
    if (away !== g.away) {
      g.away = away; g.box.classList.toggle('away', away); document.body.classList.toggle('gd-on', !away); guideBar();
      if (away) { g.gone = now; g.wait = now - g.mine < 800 ? 1500 : 500; } else { g.theirs = false; if (!guideTyping(document.activeElement)) $('gdGo').focus({ preventScroll: true }); }
    } else if (away && !going && !theirs && now - g.gone > g.wait) {
      if (app.classList.contains('insetup')) { document.body.classList.add('gd-on'); guideBar(); }   // (over the setup screen the edit strip is there only with gd-on: the scene has to find it)
      guidePutBack(g); guideLeave(g); guideTo(g.pt, g.i, false, g.theirs ? false : ++g.back > 2); }
  }
  if (g.seek) { const els = guideAt(g.seek); if (els.length) guideLit(g, els); }
  if ((g.bare && E.size || g.dry && READ.length) && !g.turn && !g.away) { g.bare = g.dry = false; guideTo(g.pt, g.i); }   // (cells came, or HWiNFO's first readings: the same step, now with its part)
  if (!g.away) {
    const st = g.seek || g.turn ? null : guideStepOf(g);
    const lost = st && g.els.length && (g.els.some(e => !e.isConnected) || !g.els.some(guideSeen));
    if (g.bare && (lost || !g.els.length)) { const b = guideFirst(); if (b && guideSeen(b) && !guideModal()) { guideLit(g, [b]); guideGrow(g, guideFill); document.body.classList.add('gd-use'); } }   // (the empty view drawn anew: its new button)
    else if (lost || (st && st.live && g.els.length && !(++g.n % 10))) { const els = guideAt(st); if (els.length) { const f = g.from; guideLit(g, els); if (lost && !st.live) g.from = f; } }   // (drawn anew: the same part again; live: its part depends on what is done there)
    guideFrame(g);
    if (g.sig || S.edit) guideHold(g);
    const nav = PHONE ? 'x' + phonePb() : '', at = [innerWidth, innerHeight + nav, g.h, g.live].join('|');   // (its part went elsewhere, the card grew or the window changed: brought into sight again)
    if (!g.turn && !g.away && !g.hold && !g.grow && g.still >= 4 && g.at !== at) { const size = innerWidth + 'x' + innerHeight + nav; if (g.size !== size) { const first = !g.size; g.size = size; if (PHONE && !first) { g.card.style.maxHeight = ''; guidePad(g); guideShift(g, 0); } guideRoom(g); if (!first) guideRows(); g.h = g.card.offsetHeight; guideRoom(g); if (PHONE && !first && gdMore) guideMost(g); guideCut(); } g.at = at; if (g.els.length && (!g.lit || performance.now() - g.mine > 1500)) guideSee(g, g.els); }   // (not while they scroll it themselves)
  }
  if (g.away) { setTimeout(() => { if (gd === g && !g.raf) g.raf = requestAnimationFrame(guideTick); }, 100); return; }   // (waiting: a look ten times a second is enough)
  g.raf = requestAnimationFrame(guideTick); gdPort.port2.postMessage(0);   // (a busy window may draw before the message comes: no frame is left out)
}
// the practice: while a cell is held the light and the card make way; let go with the layout changed, it is done
function guideHold(g) {
  const hold = !!((drag && drag.started) || rs); if (hold !== !!g.hold) { g.hold = hold; g.box.classList.toggle('hold', hold); if (!g.sig) document.body.classList.toggle('gd-move', hold); else if (hold) g.sized = !!rs; else { g.held = 75; if (guideStepOf(g).size && !g.sized) { g.held = 0; g.sig = layoutSig(S.L); } } }   // (a cell moved where one should be sized: still to do)
  if (g.sig && !hold && g.held > 0 && !g.did) { g.held--; if (layoutSig(S.L) !== g.sig) { g.held = 0; g.sig = null; document.body.classList.remove('gd-move'); guideDid(); } }
}
// ---- what is lit works, the rest waits ----
// (small things of theirs that stand open: a row's menu, a list's filter, "...", a name being typed in the dark, a drawer pinned meanwhile)
const guideAside = g => !!smenu || (!dselOpen && guideTyping(document.activeElement) && !document.activeElement.closest('.gd-at')) || (GX.menu && gmodal.classList.contains('open')) || (WX.menu && wmodal.classList.contains('open')) || (!tmenu.hidden && !g.sc.includes('menu')) || (S.edit && ['L', 'R'].some((k, n) => DR[k].pinned && !DR[k].held && !g.pins[n]));
// (a field of theirs, outside the card)
const guideTyping = e => !!e && !!e.closest && !!e.closest('input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable]') && !e.closest('.gd-card');
// the popup of a step's scene makes room for the card; one of theirs has the whole window
function guideDock(sc, off) {
  const p = guidePath(sc).map(k => GSC[k].modal).filter(Boolean);
  for (const m of document.querySelectorAll('.modal')) if (m.id !== 'cmodal') m.classList.toggle('gd-in', !off && (p.includes(m.id) || (m.classList.contains('gd-in') && (m.classList.contains('open') || m.classList.contains('zout')))));
}
for (const t of ['pointerdown', 'wheel', 'touchmove', 'click']) document.addEventListener(t, e => { if (gd && e.target.closest && e.target.closest('.gd-at')) gd.mine = performance.now(); }, { capture: true, passive: true });
// (what the lit part stands in, shut by its own x or Done: they are through with it, so on)
document.addEventListener('click', e => { const x = gd && !gd.turn && e.target.closest && e.target.closest('.mclose, #editDone, #inspClose, #tkP [data-a="x"]'); if (x && x.closest('.gd-at') && guideStepOf().do !== 'move') { e.preventDefault(); e.stopImmediatePropagation(); guideStep(1); } }, true);
// (its part clicked: that is the step done, what it opens is the next one's scene)
document.addEventListener('click', e => { const st = guideStepOf(); if (gd && !gd.away && !gd.turn && st && st.do === 'click' && !gd.none && e.target.closest && e.target.closest('.gd-at')) { e.preventDefault(); e.stopImmediatePropagation(); guideStep(1); } }, true);
// (the arrows and Enter step, Escape puts it away; in a scene of the guide's nothing else reaches the page, so no key
// changes the layout behind the card. F1 opens it, at the part about what is on screen)
const guideAbout = () => { const m = guideModal(), id = S.edit ? 'edit' : m === 'gmodal' ? 'games' : m === 'tkmodal' ? 'tasks' : m === 'wmodal' ? 'warnings' : m === 'modal' ? 'charts' : m === 'smodal' || (m === 'setmodal' && czOn) ? 'yours' : ''; return GUIDE.findIndex(p => p.id === id); };
const GD_MODALS = ['modal', 'gmodal', 'wmodal', 'smodal', 'setmodal', 'tkmodal'];
function guideHelp() {
  if (drag || rs || $('cmodal').classList.contains('open')) return;
  const pt = guideAbout(); if (modal.classList.contains('open')) closeDetail(); for (const m of document.querySelectorAll('.modal.open')) { const x = GD_MODALS.includes(m.id) ? null : m.querySelector('.mclose'); if (x) x.click(); m.classList.remove('open'); }   // (a build's own popup shuts by its x: it may have something running)
  setTimeout(() => pt < 0 ? guideOpen(-2) : guideOpen(pt, 0), topModal() || motionMode() === 'off' ? 0 : spdMs(120));
}
document.addEventListener('keydown', e => {
  const k = e.key, mod = e.ctrlKey || e.altKey || e.metaKey;
  if (k === 'F1' && !mod) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { if (gd) guideEnd(true); else guideHelp(); } return; }
  if (gd && gd.away && k === 'Escape' && !mod && !topModal() && S.edit === guideWant(gd).edit) { e.preventDefault(); e.stopImmediatePropagation(); guideEnd(true); return; }   // (only a popup on its way out before it)
  if (!gd || gd.away || drag || rs || dselOpen) return;   // (a cell in the hand, a list open: its keys are its own)
  const st = guideStepOf(), on = e.target.closest ? e.target : document.body;
  if (guideTyping(on)) { gd.mine = performance.now(); if (k !== 'Tab') return; }   // (a field of theirs: what is typed goes in)
  if ((S.edit || (czOn && setmodal.classList.contains('open'))) && mod && /^[zy]$/i.test(k)) { gd.mine = performance.now(); return; }   // (Undo and Redo, as the card says)
  if ((k === 'Enter' || k === ' ') && on.closest('.gd-at') && on.matches(':focus-visible')) return;
  if (!mod && st && st.key && k.toLowerCase() === st.key) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) guideStep(1); return; }   // (the key its words name: what it does is the next step)
  if (!mod && st && st.pass && st.pass.includes(k)) return;   // (keys its More names, to try)
  if (e.target.closest && e.target.closest('.gd-pic input') && /^Arrow|^Home$|^End$|^Page/.test(k)) { e.stopImmediatePropagation(); return; }   // (a slider in a drawing)
  if (!mod && ['ArrowRight', 'ArrowLeft', 'Enter', 'Escape'].includes(k)) {
    if (k === 'Enter' && e.target.closest && e.target.closest('.gd-card button:not(#gdGo)')) return;   // (the button that has the focus)
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (k === 'Escape') guideEnd(true); else if (k === 'ArrowLeft') { if (gd.pt !== -1) guideStep(-1); } else guideStep(1);
  } else if (k !== 'Tab' && k !== ' ' && !/^F(5|11|12)$/.test(k) && gd.sc.length) { e.stopImmediatePropagation(); if (mod && /^[szy]$/i.test(k)) e.preventDefault(); }
}, true);
$('setbody').addEventListener('click', e => { if (e.target.closest('#sGuide')) { setmodal.classList.remove('open'); setTimeout(() => guideOpen(-2), motionMode() === 'off' ? 0 : spdMs(200)); } });
