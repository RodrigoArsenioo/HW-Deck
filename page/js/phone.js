// ---------- phones: on the PC, Settings' Phones (the code to scan, the phones linked); on a phone, this same page
// (PHONE), with what is its own: the view open and how it moves. The layout, the look and the slots are the PC's ----------
const PH = { list: [], until: 0, url: null, t: 0, base: '' };
XP.msg.phones = m => {
  const had = PH.list; feed.phones = !!m.has; PH.online = !!m.online; PH.why = m.why || ''; PH.list = Array.isArray(m.list) ? m.list : []; PH.until = +m.until || 0; if (m.url) PH.url = m.url; PH.ring = m.ring || null; ringShow();
  if ($('phmodal').classList.contains('open')) {
    const fresh = PH.asked && PH.list.find(p => !PH.had.has(p.id));
    if (fresh) { PH.asked = false; $('phmodal').classList.remove('open'); toast(fresh.name === 'Phone' ? 'Phone linked' : fresh.name + ' is linked', false); } else phoneCode();
  }
  if (setmodal.classList.contains('open') && !czOn && JSON.stringify(had) !== JSON.stringify(PH.list)) renderSettings();
};
// a press the PC can't get now (the line is being made again, or died without a word): said, never sent later (the
// phone's own page asks press). A build's own parts add theirs to press
if (LINKED) {
  HWPHONE.press = m => /^(log:move|log:purge|rec|gedit|gameMerge|keep|restartHwinfo|net|netTest)$/.test(m.t);
  // how: nothing it never left the phone, 'maybe' it left and no answer came, 'late' the PC got it too late and left it
  HWPHONE.lost = (m, how) => {
    const say = how === 'late' ? 'That press came too late, so it wasn\'t done. Tap again' : how === 'maybe' ? 'No answer from your PC. Look if it worked before you tap again' : 'Not sent: no line to your PC yet. Tap again in a moment'; toast(say, false);
    if (m) setTimeout(() => {   // (after the button's own code has run)
      if (m.t === 'restartHwinfo') restartDone();
      else if (m.t === 'net') NT.pend = 0;
      else if (m.t === 'rec') { recKey = null; renderRec(); }
      else if (m.t === 'keep' || m.t === 'gameMerge') { feed.setSig = null; send({ t: 'getSettings' }); }   // (the PC's own number again, not the one typed)
      else if (m.t === 'gedit') rerenderGames();
      else if (m.t !== 'log:move' || how === 'maybe') return;   // (it may have been moved: its Undo stays)
      else if (!m.quiet) {   // (this move's own step, a newer one may be on top)
        const j = JSON.stringify([m.log, m.to, m.lines]), of = s => { const e = s && hostStep(s); return !!(e && e.redo && JSON.stringify([e.redo.log, e.redo.to, e.redo.lines]) === j); };
        for (let i = undoStack.length - 1; i >= 0; i--) if (of(undoStack[i])) { undoStack.splice(i, 1); syncUndo(); break; }
        if (of(pkStep)) pkStep = null;
      }
      else {   // (an undo or a redo of a move: its step goes back where it was, and the message, which Undo itself just took away, comes again)
        const j = JSON.stringify(m), back = (a, b) => { const e = a.length ? hostStep(a[a.length - 1]) : null; if (!e || JSON.stringify(e.redo) !== j) return false; a.pop(); b.push(JSON.stringify({ host: e.redo, redo: e.host, cz: e.cz })); undoSeq++; syncUndo(); return true; };
        const un = back(redoStack, undoStack); if (!un) back(undoStack, redoStack); toast(say, un);
      }
    }, 0);
  };
}
const phoneSec = () => LINKED ? setSec('This phone', '<div class="setrow"><div>Linked to ' + esc(feed.pc || 'your PC') + '<small>Unlink it here, or on the PC in Settings.</small></div><button class="btn" id="sUnlink">Unlink</button></div>' + ringRow()) : !feed.phones ? '' :
  setSec('Phones', '<div class="setrow"><div>Link a phone<small>' + esc(feed.brand || 'HW Deck') + ' on your phone, wherever you are. Scan a code once and it stays linked.</small></div><button class="btn" id="sPhone">Show code</button></div>' +
    PH.list.map(p => '<div class="setrow" data-mo="ph:' + esc(p.id) + '"><div>' + esc(p.name) + '<small>' + (p.on ? 'Connected now' : 'Last seen ' + agoTxt(Math.max(0, Date.now() / 1000 - p.seen))) + '</small></div><div class="ph2">' + (p.ring ? '<button class="btn" data-phr="' + esc(p.id) + '">Ring</button>' : '') + '<button class="btn" data-phx="' + esc(p.id) + '">Remove</button></div></div>').join(''));
// ringing a phone he can't find: on the PC a button beside each phone that allows it, and in "..."; on the phone, a switch
const ringRow = () => { const r = window.HWPHONE && HWPHONE.ring, on = r && r.on(); return '<div class="setrow"><div>Ring it from the PC<small>' + (!r || !r.can ? (/iPhone|iPad/.test(navigator.userAgent) ? 'Works once this is on your Home Screen.' : 'This browser can\'t.') : on ? 'Its sound has to be on. The PC\'s Settings and "..." have the button.' : 'For when you can\'t find it. It needs to send you notifications.') + '</small></div>' + (r && r.can ? '<button class="btn" id="sRing">' + (on ? 'Turn off' : 'Allow') + '</button>' : '') + '</div>'; };
function phoneRing(id) { PH.rung = id; send({ t: 'phones', do: 'ring', id }); if (id) $('rgmodal').classList.add('open'); }
function ringShow() {
  const r = PH.ring, p = PH.list.find(x => x.id === PH.rung), m = $('rgmodal'); if (!PH.rung || !m.classList.contains('open') || !r || r[0] !== PH.rung) return;
  const n = p ? p.name : 'your phone', how = r[1]; m.classList.toggle('ringing', how === 'on');
  if (how === 'found') { PH.rung = null; m.classList.remove('open'); toast((p ? p.name : 'Phone') + ' found', false); return; }
  $('rgtitle').textContent = 'Ring ' + n; $('rgtxt').innerHTML = (how === 'on' ? '<b>Ringing</b>It stops when you tap it there. You hear it only if its sound is on.' : how === 'none' ? '<b>No answer</b>Its sound may be off, or it has no internet.' : how === 'lost' ? '<b>It can\'t ring any more</b>Open ' + esc(feed.brand || 'HW Deck') + ' on it and allow it again in its Settings.' : '<b>Couldn\'t ring it</b>This PC may have no internet.');
  $('rgbtn').textContent = how === 'on' ? 'Stop' : how === 'lost' ? 'Close' : 'Ring again';
}
$('rgbtn').onclick = () => { const how = PH.ring && PH.ring[1]; if (how === 'none' || how === 'failed') phoneRing(PH.rung); else $('rgmodal').classList.remove('open'); };
new MutationObserver(() => { if (!$('rgmodal').classList.contains('open') && PH.rung) phoneRing(PH.rung = null); }).observe($('rgmodal'), { attributes: true, attributeFilter: ['class'] });   // (closed: it stops)
$('setbody').addEventListener('click', e => {
  if (e.target.closest('#sPhone')) { PH.url = null; PH.asked = true; PH.had = new Set(PH.list.map(p => p.id)); send({ t: 'phones', do: 'pair' }); phoneCode(); $('phmodal').classList.add('open'); }
  const x = e.target.closest('[data-phx]'), p = x && PH.list.find(q => q.id === x.dataset.phx);
  if (p) askConfirm('Remove ' + p.name + '?', 'It stops working at once. To use it again, scan a new code.', 'Remove', () => send({ t: 'phones', do: 'remove', id: p.id }));
  const rg = e.target.closest('[data-phr]'); if (rg) phoneRing(rg.dataset.phr);
  if (e.target.closest('#sRing')) { const on = !HWPHONE.ring.on(); HWPHONE.ring.set(on).then(why => { toast(why || (on ? 'The PC can ring this phone now' : 'The PC can\'t ring it any more'), false); renderSettings(); }); }
  if (e.target.closest('#sUnlink')) askConfirm('Unlink this phone?', 'To use it again, scan a new code on the PC.', 'Unlink', () => window.HWPHONE.unlink());
});
// the code's popup: the QR, how long it still works, a new one once it doesn't
function phoneCode() {
  const left = PH.url ? PH.until - Date.now() / 1000 : 0, c = $('phqr'), q = PH.url && PH.until > 0 && left > 0 ? QR(PH.url) : null;
  if (q && c._for !== PH.url) { c._for = PH.url; const n = q.length; c.innerHTML = '<svg viewBox="0 0 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges" role="img" aria-label="The code to scan"><path d="' + q.map((r, y) => r.map((d, x) => d ? 'M' + (x + 2) + ' ' + (y + 2) + 'h1v1h-1z' : '').join('')).join('') + '"/></svg>'; }
  c.classList.toggle('off', !q);
  $('phtxt').textContent = q ? (PH.online ? 'Works once, for ' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0') : PH.why ? 'No way out to the internet: trying again' : 'Connecting') : PH.url ? 'This code ran out' : 'Making a code';
  $('phcopy').disabled = !q; $('phnew').hidden = !!q || !PH.url; clearTimeout(PH.t); if ($('phmodal').classList.contains('open') || !PH.url) PH.t = setTimeout(phoneCode, 1000);
}
$('phnew').onclick = () => { PH.url = null; send({ t: 'phones', do: 'pair' }); phoneCode(); };
$('phcopy').onclick = () => { if (PH.url) navigator.clipboard.writeText(PH.url).then(() => toast('Link copied: it works once', false), () => toast('Couldn\'t copy it', false)); };
new MutationObserver(() => { if (!$('phmodal').classList.contains('open') && PH.url) { clearTimeout(PH.t); PH.url = null; send({ t: 'phones', do: 'unpair' }); } }).observe($('phmodal'), { attributes: true, attributeFilter: ['class'] });   // (closed: the code is worth nothing)

// (a tap leaves :hover on what it touched until the next one: a tile stayed lit. Here those looks belong to the finger, for as long as it is down)
function phoneHover(list) { for (const r of list) { if (r.cssRules && r.cssRules.length) phoneHover(r.cssRules); if (r.selectorText && r.selectorText.includes(':hover')) r.selectorText = r.selectorText.replace(/:hover/g, ':active'); } }
// a phone upright (or on its side beside the guide) is too narrow for the PC's own rows and columns: .nar, phone.css. On its side it has them
let narWas = null;
function phoneNar() {
  if (!PHONE) return; const n = innerWidth - (document.body.classList.contains('gd-side') ? 336 : 0) < 700, was = narWas; narWas = n;
  document.documentElement.classList.toggle('nar', n); if (was !== null && was !== n) phoneTurned();
}
// (turned: what was drawn for the other width is drawn again)
function phoneTurned() {
  if (gmodal.classList.contains('open') && gxLoaded && PK.g.mode !== 'bin') rerenderGames(); if (wmodal.classList.contains('open') && WX.got && PK.w.mode !== 'bin') renderWarnings(wxText);
  if (TK.on) { TK.wsig = ''; tkTab(TK.tab); }
  for (const f of XP.turned) f();
}
const phonePb = () => Math.max(0, parseFloat(getComputedStyle($('sections')).paddingBottom) - 16) || 0;   // (the room a phone keeps at its bottom edge)
if (PHONE) {
  document.documentElement.classList.add('phone'); phoneNar(); addEventListener('resize', phoneNar);
  for (const s of document.styleSheets) try { phoneHover(s.cssRules); } catch (e) { }   // (another site's sheet can't be read)
  for (const id of ['gcustom', 'gbinBtn', 'wbinBtn']) $(id).addEventListener('click', () => phoneTop($(id)));
  if (LINKED) $('tasksBtn').hidden = true;   // (the PC doesn't answer a phone's Task Manager yet)
  // a finger on a chart reads it: where it lands and as it slides sideways (up and down still scrolls); what it read stays
  // until the next touch somewhere else
  const CH = '#mgraph, .gx-hz, .gx-lcp, .wx-hz, .wx-plot, .bnw, .gq', LEAVE = () => [$('glist'), $('gsum'), $('wlist'), $('mextra'), ...document.querySelectorAll('.gq')], fire = (el, t, e, k) => el.dispatchEvent(new PointerEvent(t, { bubbles: k, clientX: e.clientX, clientY: e.clientY, pointerType: 'mouse' }));
  const big = e => { if (winDrag) return; if (e.target.closest('.wx-plot')) wxDay(e); if (e.target.closest('#mgraph')) mgraph.dispatchEvent(new MouseEvent('mousemove', { clientX: e.clientX, clientY: e.clientY })); };
  document.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') e.stopImmediatePropagation(); }, true);
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.target.closest) return; const c = e.target.closest(CH);
    for (const el of LEAVE()) if (!c || !el.contains(c)) fire(el, 'pointerleave', e, false);
    if (!c || c !== mgraph) mgraph.dispatchEvent(new MouseEvent('mouseleave')); if (c) { fire(e.target, 'pointermove', e, true); big(e); }
  }, true);
  document.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && e.target.closest) big(e); }, true);
  // (Warning history's chart: the bar nearest the finger says its day and its warnings)
  const wxDay = e => { const bars = [...e.target.closest('.wx-plot').querySelectorAll('.wx-b')]; let b = null, d = 1e9; for (const x of bars) { const r = x.getBoundingClientRect(), k = Math.abs((r.left + r.right) / 2 - e.clientX); if (k < d) { d = k; b = x; } } if (b) phTip(b, e.target.closest('.wx-plot')); };
  // what a pointer resting on it would say: a finger held on it shows it, and lifting does nothing else
  let hT = 0, hAt = null, held = false;
  document.addEventListener('pointerdown', e => {
    held = false; clearTimeout(hT); if (e.pointerType !== 'touch' || !e.target.closest) return; const el = e.target.closest('[data-tip], [data-full], [title]'); if (!el || el.closest('.wx-plot') || (gd && gd.card.contains(el))) return;
    hAt = [e.clientX, e.clientY]; hT = setTimeout(() => { held = phTip(el); }, 480);
  }, true);
  document.addEventListener('pointermove', e => { if (hT && hAt && Math.hypot(e.clientX - hAt[0], e.clientY - hAt[1]) > 9) { clearTimeout(hT); hT = 0; } }, true);
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { clearTimeout(hT); hT = 0; if (held) setTimeout(() => { held = false; }, 60); }, true);
  document.addEventListener('click', e => { if (held) { held = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('contextmenu', e => { if (!e.target.matches('input, textarea')) e.preventDefault(); });
  // turned: what a finger read goes, and the row that was on top is on top again (what is above it has another height now)
  const ROWS = '.dc[data-cid], .dcat[data-cat], .gx-sess[data-k], .setrow, .gx-day, .gx-srow, .gx-sum.open .gx-lc, .gx-sum.open .gx-gr, .gx-sess.open .gx-s5, .gx-sess.open .gx-tl, .gx-sess.open .gx-grp, .gx-sess.open .wx-eps'; const ancs = new Map(); let ancT = 0, rw = innerWidth;
  const inOf = el => { const p = el.closest('.gx-sess[data-k], .gx-sum'); if (!p || p === el) return null; const c = '.' + el.classList[0]; return [p.matches('.gx-sum') ? '.gx-sum' : '.gx-sess[data-k="' + CSS.escape(p.dataset.k) + '"]', c, [...p.querySelectorAll(c)].indexOf(el)]; };   // (a part of an open row: its row, its kind, which one)
  const keyOf = el => inOf(el) || (el.dataset.cid ? '.dc[data-cid="' + CSS.escape(el.dataset.cid) + '"]' : el.dataset.cat ? '.dcat[data-cat="' + CSS.escape(el.dataset.cat) + '"]' : el.dataset.k ? '[data-k="' + CSS.escape(el.dataset.k) + '"]' : el.dataset.day ? '.gx-day[data-day="' + el.dataset.day + '"]' : null);
  const byKey = (box, k) => !k ? null : Array.isArray(k) ? ((box.querySelector(k[0]) || box).querySelectorAll(k[1])[k[2]] || null) : box.querySelector(k);
  const ancTake = box => { const r = box.getBoundingClientRect(), hd = box.querySelector(':scope > .mhead'), y0 = r.top + (hd ? hd.offsetHeight : 0); const cz = b => b.closest('#setmodal.cz'); for (const b of [...ancs.keys()]) if (b === box || cz(b) && cz(box)) ancs.delete(b); if (box.scrollTop < 8) return;
    let el = null, t = 0;   // (the innermost part on top: a session's chart, not the session that began far above it)
    for (const x of box.querySelectorAll(ROWS)) { const q = x.getBoundingClientRect(); if (!q.height || x.matches('.gx-day') && q.top < y0 + 6) continue;   // (a day's name held under the head says nothing about what is on show)
      if (!el) { if (q.bottom > y0 + 12) { el = x; t = q.top; } } else if (t < y0 - 1 && el.contains(x)) { if ((q.top + q.bottom) / 2 > y0) { el = x; t = q.top; } } else break; } if (el) ancs.set(box, { box, el, key: keyOf(el), y: el.getBoundingClientRect().top - y0 }); };
  const ancSoon = (b, ms) => { clearTimeout(ancT); ancT = setTimeout(() => ancTake(b), ms); };
  document.addEventListener('scroll', e => { const b = e.target; if (b !== sectionsEl && !(b.matches && b.matches('.mcard, .cz-l'))) return; ancSoon(b, 90); }, true);
  document.addEventListener('click', e => { const t = e.target, b = t.closest && (t.closest('.cz-l') && !NAR() ? t.closest('.cz-l') : t.closest('.mcard') || (sectionsEl.contains(t) ? sectionsEl : null)); if (b) ancSoon(b, 450); }, true);   // (something opened or folded: the rows stand elsewhere without a scroll)
  addEventListener('resize', () => {
    if (innerWidth === rw) return; rw = innerWidth; clearTimeout(ancT); for (const el of LEAVE()) fire(el, 'pointerleave', { clientX: 0, clientY: 0 }, false); mgraph.dispatchEvent(new MouseEvent('mouseleave')); tipHide(); if (!ancs.size || gd && gd.pt >= 0 && !gd.away) return;   // (the guide looks after its own place)
    const list = [...ancs.values()], one = a => { const el = a.el.isConnected ? a.el : byKey(a.box, a.key); if (!el || !el.offsetParent) return; const cz = a.box.closest('#setmodal.cz'), box = !cz ? a.box : NAR() ? cz.querySelector('.mcard') : cz.querySelector('.cz-l') || a.box;   // (Customize upright scrolls whole, on its side only its rows do)
      const hd = box.querySelector(':scope > .mhead'), y0 = box.getBoundingClientRect().top + (hd ? hd.offsetHeight : 0), d = el.getBoundingClientRect().top - y0 - a.y; if (Math.abs(d) > 1) box.scrollTop += d; };
    const back = () => list.forEach(one);
    requestAnimationFrame(() => { back(); requestAnimationFrame(back); }); setTimeout(back, 180);
  });
  for (const m of [gmodal, wmodal]) { const c = m.querySelector('.mcard'), h = c.querySelector('.mhead'); new ResizeObserver(() => c.style.setProperty('--mhh', h.offsetHeight + 'px')).observe(h, { box: 'border-box' }); }   // (where a day's name stops under the head)
  document.addEventListener('touchstart', () => { }, { passive: true });   // (Safari shows a press only on a page that listens for touches)
  // a number's arrows: the touch itself steps, so the box beside them doesn't open the keyboard
  $('setbody').addEventListener('touchstart', e => { const b = e.target.closest('.spin .ud b'); if (!b) return; e.preventDefault(); spinStep(b.closest('.spin').querySelector('input'), +b.dataset.step); }, { passive: false });
  const OWN = 'hwdeck.own', own = () => { try { return JSON.parse(localStorage.getItem(OWN)) || {}; } catch (e) { return {}; } };
  XP.load.push(() => {
    if (!LINKED) { S.edit = S.gameCalm = false; DR.L.pinned = DR.R.pinned = false; return; }   // (the demo in a phone's browser)
    const o = own();
    S.edit = false; S.screen = VIEWS.includes(o.screen) ? o.screen : 'tiles'; S.motion = MOTIONS.includes(o.motion) ? o.motion : 'full'; S.gameCalm = false; S.calmBg = false;   // (a game runs on the PC, not here)
    S.aSpd = SPD.some(x => x[0] === o.aSpd) ? o.aSpd : 'normal'; S.numSw = NSW.some(x => x[0] === o.numSw) ? o.numSw : 'roll'; S.listFilt = { g: !!(o.listFilt && o.listFilt.g), w: !!(o.listFilt && o.listFilt.w) };
    S.guideRead = Array.isArray(o.guideRead) ? o.guideRead : []; S.starterSeen = true; S.guideDue = false; DR.L.pinned = DR.R.pinned = false; applyMotion(); PH.base = JSON.stringify(phoneShared());
  });
}
// (a sheet's head stays on top as it scrolls: what one of its buttons opens stands above the rows, so the sheet goes up to it)
function phoneTop(el) {   // (what comes in over the rows would push the sheet down by its height: held for as long as it opens)
  const c = el.closest('.mcard'); if (!c) return; c.style.overflowAnchor = 'none'; clearTimeout(c._top); c._top = setTimeout(() => { c.style.overflowAnchor = ''; }, 900);
  if (c.scrollTop > 0) c.scrollTo({ top: 0, behavior: motionMode() === 'off' ? 'auto' : 'smooth' });
}
const phoneShared = () => ({ v: 1, L: S.L, active: S.active, title: S.title, clock: S.clock, look: lookPlain() ? undefined : S.look, lookSaved: S.lookSaved.length ? S.lookSaved : undefined, hide: S.hide, recent: S.recent.length ? S.recent : undefined, savedCols: S.savedCols.length ? S.savedCols : undefined });
// a save on a phone: what is its own stays on it; the rest goes to the PC when it changed
function phoneSave() {
  try { localStorage.setItem('hwdeck.own', JSON.stringify({ screen: S.screen, motion: S.motion, aSpd: S.aSpd, numSw: S.numSw, listFilt: S.listFilt, guideRead: S.guideRead })); } catch (e) { }
  const d = phoneShared(), j = JSON.stringify(d); if (j === PH.base) return;
  PH.base = j; send({ t: 'save', file: 'state', gen: stateGen, data: d });
}
// a tip at el (or over box, at el's middle), until the next touch or a scroll; true when there was something to say
function phTip(el, box) {
  const t = el.getAttribute('data-tip') || el.getAttribute('title') || (el.matches('[data-full]') && el.scrollWidth > el.clientWidth + 1 ? el.textContent : ''); if (!t || !t.trim()) return false;
  tipEl.textContent = t; tipPlace(el); if (box) { const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), w = tipEl.offsetWidth; tipEl.style.transform = 'translate(' + Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))) + 'px,' + Math.round(b.top - tipEl.offsetHeight - 4) + 'px)'; }
  tipEl.classList.add('warm', 'show'); tipFor = el; return true;
}
// the view on a phone: one text size for its width, a bit smaller on its side, as tall as it gets (it scrolls). Tiles
// upright: the size at which three stand side by side, as on the PC (two on a phone too narrow for three that can be read)
function phoneFit() {
  const root = document.documentElement, on = innerWidth > innerHeight, w = Math.min(innerWidth, on ? 1e9 : innerHeight, screen.width || 1e9, screen.height || 1e9) * (on ? 0.88 : 1), v = $('view'), n = document.querySelector('.tbar .name');
  if (n) { n.style.fontSize = ''; const k = n.clientWidth / n.scrollWidth; if (k < 1) n.style.fontSize = Math.max(12, Math.floor(16 * k * 2) / 2 - 0.5) + 'px'; }   // (the PC's name whole beside the buttons)
  const three = S.screen === 'tiles' && !on, W = innerWidth - 24;
  root.style.fontSize = Math.floor((three ? Math.min(14, W / (W < 346 ? 28 : 30.96 + 1.24 * spOf(v))) : Math.min(15.5, Math.max(12.5, w / 30))) * 10) / 10 + 'px'; unscale(v); fitRatio = 1; fitOkNow = true; exactUnits = true; layoutPass(); exactUnits = false; capRefit();
}
// Settings on a phone: without what is the PC's own (Windows, updates, files, keys)
function phoneTrim() {
  for (const id of ['sClock', 'sIntro', 'sCalm', 'sCalmBg', 'sAuto', 'sUpd', 'sGet', 'sKeep', 'sFps', 'sData']) { const r = $(id) && $(id).closest('.setrow'); if (r) r.remove(); }
  for (const s of document.querySelectorAll('#setbody .setsec')) if (!s.querySelector('.setrow') || s.querySelector('.keys2')) s.remove();
}
