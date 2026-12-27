// ---- picking rows, and the bins: Select puts a box on every row (not the session in progress) and a bar at
// the bottom: pick all, Cancel, Move to the bin. The bin icon shows what Delete, Keep or a move set aside, the same
// rows each with its box: pick all, Back, Restore. A move is the rows' exact lines between the log and its bin; undo
// takes it back ----
const PK = { g: { mode: null, pick: new Set(), bin: [] }, w: { mode: null, pick: new Set(), bin: [] } };
const pkEls = k => k === 'g' ? { modal: $('gmodal'), list: $('glist'), bar: PK.g.mode === 'cmp' ? $('gcbar') : $('gbar'), sel: $('gselBtn'), bin: $('gbinBtn') } : { modal: wmodal, list: $('wlist'), bar: $('wbar'), sel: $('wselBtn'), bin: $('wbinBtn') };   // (Compare: a bar of its own)
// Compare: a mode of its own beside Pick, Pick's squares on the rows; the first one clicked is A, the next B (a click
// on A or B again lets it go, another one with both set takes B's place); its own bar: A, the swap, B, Cancel, Compare.
// Back from the comparison comes back to it with A and B kept
const CQ = { a: null, b: null };   // (gxKey of A and of B)
let wbText = '', wbShow = 300;   // (the warnings' bin: its text, how many rows drawn)
// (a row that can be picked: a session in the log, not the one in progress; a warning that ended; in the bin, one within
// the days you keep: an older one, back in the log, would be set aside again at once and not shown)
const pkOld = (k, x) => { const N = k === 'g' ? feed.gameDays : feed.warnDays; if (!N) return false; const cut = Date.now() - N * 86400000; return k === 'g' ? x.end * 1000 < cut : x.first.when.getTime() < cut; };
const pkCan = (k, x) => !!x && (PK[k].mode === 'bin' ? !pkOld(k, x) : k === 'g' ? !!x._raw && !x.live : !x.ongoing);
const pkAll = k => k === 'g' ? (PK.g.mode === 'bin' ? PK.g.bin : gxSs) : (PK.w.mode === 'bin' ? PK.w.bin : wGroups);   // (the rows on show)
const pkItems = k => pkAll(k).filter(x => pkCan(k, x));   // (the ones that can be picked)
const pkKey = (k, x) => k === 'g' ? x._raw : x.name + '|' + x.first.when.getTime();
const pkLines = (k, x) => k === 'g' ? (x._raw ? [x._raw] : []) : x.eps.flatMap(ep => (ep._raw || []).concat(ep.closer ? [ep.closer] : []));   // (closer: the bin's mark that ended it)
const pkItemOf = (k, el) => pkAll(k)[+el.dataset.g];
const pkWhat = (k, n) => k === 'g' ? plural(n, 'session') : plural(n, 'row');
// (to the bin and back: the list stays until the bin's rows come, grey stand-in rows only
// if they take a while, then they slide in from the right; Back slides the log in from the left, as a period picked
// does. Only on the switch: never on Show older rows or a list drawn again)
const pkGoneUp = k => (k === 'g' ? ['gsum', 'grun'] : ['wsum']).map($).filter(s => s && !s.offsetParent);   // (what is out of sight above the list: the bar, REC)
const pkSlide = (k, dir, sum) => {   // (sum: what was gone above it comes back with it, in the same move)
  if (motionMode() === 'off') return;
  const kf = [{ transform: 'translateX(' + (dir * 3) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], o = { duration: 380, easing: EASE, delay: LIST_IN, fill: 'backwards' };
  pkEls(k).list.animate(kf, o);
  if (sum) for (const s of sum) if (s.offsetParent) s.animate(kf, o);
};
// (a popup's card on the PC is as tall as what is in it: called before its list is drawn anew, and what it gives back
// after it: the lower edge eases to its new place. A bar on its way out counts as gone; what fits shows no scroll bar on
// the way. Not while the popup itself is still opening: its flight measures the card)
const popFlying = m => !!m._grow && m._grow.playState === 'running';
function cardTurn(c) {
  const m = c && c.closest('.modal'); if (!m || PHONE || motionMode() === 'off' || !m.classList.contains('open') || popFlying(m)) return () => {};
  const h0 = c.offsetHeight;
  return () => {
    for (const a of c.getAnimations()) if (a.id === 'cardh') a.cancel();
    const y = c.scrollTop, out = [...c.querySelectorAll('.gb-bar')].filter(b => b._out && !b.hidden);
    for (const b of out) b.style.position = 'absolute';
    const h1 = c.offsetHeight, fit = h1 < parseFloat(getComputedStyle(c).maxHeight) - 1 ? { overflowY: 'hidden' } : null;
    if (out.length) { for (const b of out) b.style.position = ''; c.scrollTop = y; }
    if (Math.abs(h1 - h0) <= 1) return;
    const a = c.animate([Object.assign({ height: h0 + 'px' }, fit), Object.assign({ height: h1 + 'px' }, fit)], { duration: 300, easing: EASE, id: 'cardh' });
    // (something in it opens on the way, Customize from the bin, a row, the REC strip: the card follows what is in it from
    // there, else it would cut it off and jump at the end. The first look is only what is there now)
    let n = 0; const ro = new ResizeObserver(es => { if (n++ && es.some(e => e.contentRect.height)) a.cancel(); });
    for (const e of c.querySelectorAll(':scope > :is(#grun, #gcz, #gsum, #wsum, #glist, #wlist)')) ro.observe(e);
    a.onfinish = a.oncancel = () => ro.disconnect();
  };
}
// (into the bin or a comparison, and back: called before anything changes, what it gives back after the new list is in.
// The bar above the list, when it went, leaves a copy that fades where it stood; the REC strip fades itself, as its looks
// hang on its id; the card eases to its height)
function pkTurn(k) {
  const m = pkEls(k).modal, c = m.querySelector('.mcard'), rec = k === 'g' ? $('grun') : null; if (rec && rec._back) rec._back();
  if (motionMode() === 'off' || !m.classList.contains('open') || popFlying(m)) return () => {};
  const card = cardTurn(c), old = listOld(pkEls(k).list), y0 = c.scrollTop, cr = c.getBoundingClientRect(), top = cr.top + (PHONE ? c.querySelector('.mhead').offsetHeight : 0);
  const was = [m.querySelector('#gsum > .gx-sum, #wsum > .gx-sum'), rec].filter(b => b && b.offsetParent && b.getBoundingClientRect().bottom > top).map(b => {   // (scrolled out of sight: nothing to see leave)
    const r = b.getBoundingClientRect(); return [b, r.left - cr.left - c.clientLeft, r.top - cr.top - c.clientTop + y0, r.width, r.height, getComputedStyle(b).opacity * getComputedStyle(b.parentNode).opacity]; });
  return dir => {   // (dir: the side the new list slides in from; none: only rows of it changed)
    card(); if (dir) old(dir); const dy = c.scrollTop - y0;   // (the card scrolled up meanwhile: where it was seen)
    for (const [b, x, y, w, h, o] of was) {
      if (b.offsetParent) continue;
      const css = 'position:absolute;margin:0;left:' + x + 'px;top:' + (y + dy) + 'px;width:' + w + 'px;height:' + h + 'px;box-sizing:border-box;opacity:' + o;
      if (b !== rec) { const g = tkLeave(b, 0, { p: c, css }); if (g) for (const e of g.querySelectorAll('*')) { for (const d of Object.keys(e.dataset)) delete e.dataset[d]; if (e.matches('.gx-lcd')) e.style.animation = 'none'; } continue; }   // (the chart's dots fade in as they come: not again in the copy)
      b.classList.add('going'); b.inert = true; b.style.cssText = css;
      const a = b.animate([{ opacity: o }, { opacity: 0 }], { duration: 110, easing: 'ease-out' });
      const back = () => { if (b._back !== back) return; b._back = null; a.cancel(); b.classList.remove('going'); b.inert = false; b.style.cssText = ''; };
      b._back = back; a.onfinish = a.oncancel = back;   // (cancelled too: a recording that starts or stops meanwhile cancels what runs on the strip, recFold)
    }
  };
}
// (the bin's rows came: whether the list was waiting for them, the switch's one slide)
const pkArrived = k => { const P = PK[k], w = !!P.wait; clearTimeout(P.waitT); P.wait = false; pkEls(k).list.classList.remove('pkwait'); return w; };
function pkMode(k, mode, quiet) {
  const P = PK[k], was = P.mode, cmp = k === 'g' && gxCmp && mode && mode !== 'bin', back = !quiet && was === 'bin' && mode !== 'bin', turn = (back || cmp) && pkTurn(k), gone = (back || cmp) && pkGoneUp(k), edge = !turn && !quiet && mode !== 'bin' && cardTurn(pkEls(k).list.closest('.mcard'));   // (in this order: a REC strip still fading is put away first, so it comes back with the bar)
  if (k === 'g' && gxCmp && mode) { gxCmp = null; if (cmp) { gmodal.classList.remove('cmp'); flipHold++; try { renderGames(gxText); } finally { flipHold--; } pkSlide(k, -1, gone); } }   // (picking or the bin: the comparison ends; the bin: its bar stays away, gbRender)
  else if (k === 'g' && back) gmodal.classList.remove('cmp');
  const E = pkEls(k);
  if (k === 'g' && mode === 'bin' && GZ.on) { GZ.on = false; renderGz(); }   // (one of the two)
  P.mode = mode; P.pick.clear(); pkArrived(k);
  if (k === 'g' && (was === 'cmp') !== (mode === 'cmp')) pkRetireBar(E, k);   // (Pick's bar and Compare's: the one it leaves sinks)
  E.modal.classList.toggle('binning', mode === 'bin' && (quiet || was === 'bin'));   // (into the bin: the bar goes when its rows come, gbRender / wbRender)
  E.modal.classList.toggle('pking', !!mode); E.sel.classList.toggle('on', mode === 'sel'); E.bin.classList.toggle('on', mode === 'bin'); E.sel.setAttribute('aria-pressed', mode === 'sel'); E.bin.setAttribute('aria-pressed', mode === 'bin');
  if (k === 'g') { const c = $('gcmpBtn'); c.classList.toggle('on', mode === 'cmp'); c.setAttribute('aria-pressed', mode === 'cmp'); }
  if (!quiet) {
    if (mode === 'bin') {
      if (k === 'w') wbShow = 300;
      // (the old rows stay, out of reach, until the bin's come)
      P.wait = true; E.list.classList.add('pkwait'); for (const el of E.list.querySelectorAll('.gx-sess.pk, .gx-sess.cqa, .gx-sess.cqb')) el.classList.remove('pk', 'cqa', 'cqb'); E.list.classList.remove('cqmode');   // (from Compare too: its A and B go with it)
      pkRetireBar(E, k);   // (judged by the mode as it is when it has sunk, so a quick second switch can't leave it up; its buttons too: they would act on the bin's rows before they are here; it rises in with them)
      P.waitT = setTimeout(() => { if (!P.wait) return; const t = cardTurn(E.list.closest('.mcard')); E.list.innerHTML = skelRows(); t(); }, 150);
      send({ t: k === 'g' ? 'games:bin' : 'alerts:bin' });
    }
    else if (was === 'bin') { flipHold++; try { if (k === 'g') renderGames(gxText); else renderWarnings(wxText); } finally { flipHold--; } pkSlide(k, -1, gone); }   // (back: the list as it is now)
  }
  if (!P.wait) { pkMark(k, quiet || cmp); pkBar(k); }   // (waiting: the bin's rows mark them)
  if (turn) turn(-1); else if (edge) edge();   // (edge: the picks' bar takes its room, or gives it back)
}
function pkMark(k, still) {   // (still: no fades, the list comes or goes as a whole, or the swap moves the slots)
  const P = PK[k], E = pkEls(k), cq = P.mode === 'cmp', L = E.list;
  // (picking begins or ends on the rows on show: for that moment the squares and the chevrons fade over; never on a list
  // drawn again while picking, its squares would blink)
  if (L.classList.contains('picking') !== !!P.mode) {
    clearTimeout(L._pkT); L.classList.remove('pkin', 'pkout');
    if (!still && !flipHold && motionMode() !== 'off') { L.classList.add(P.mode ? 'pkin' : 'pkout'); L._pkT = setTimeout(() => L.classList.remove('pkin', 'pkout'), spdMs(180)); }
  }
  L.classList.toggle('picking', !!P.mode); L.classList.toggle('cqmode', cq);
  if (!P.mode) { for (const el of E.list.querySelectorAll('.gx-sess.pk, .gx-sess.nopk, .gx-sess.cqa, .gx-sess.cqb, .gx-sess[aria-checked]')) { el.classList.remove('pk', 'nopk', 'cqa', 'cqb'); delete el.dataset.tip; el.removeAttribute('role'); el.removeAttribute('aria-checked'); el.removeAttribute('aria-disabled'); } return; }
  // (picks the list no longer shows go: a period or a game picked meanwhile, a session renamed; the bar follows)
  const ok = new Set(pkItems(k).map(x => pkKey(k, x))); for (const key of [...P.pick]) if (!ok.has(key)) P.pick.delete(key);
  if (cq) { const okG = new Set(pkItems(k).map(gxKey)); for (const s of ['a', 'b']) if (CQ[s] && !okG.has(CQ[s])) CQ[s] = null; }   // (A or B gone from the list: its slot empties)
  const old = P.mode === 'bin' ? 'Older than the ' + (k === 'g' ? feed.gameDays : feed.warnDays) + ' days you keep: keep more days to bring it back' : null;
  for (const el of E.list.querySelectorAll('.gx-sess')) {
    const x = pkItemOf(k, el), can = pkCan(k, x), ab = cq && can ? (gxKey(x) === CQ.a ? 'a' : gxKey(x) === CQ.b ? 'b' : '') : '', on = cq ? !!ab : can && P.pick.has(pkKey(k, x));
    el.classList.toggle('nopk', !can); el.classList.toggle('pk', !cq && on); el.classList.toggle('cqa', ab === 'a'); el.classList.toggle('cqb', ab === 'b');
    el.setAttribute('role', 'checkbox'); el.setAttribute('aria-checked', on); if (can) el.removeAttribute('aria-disabled'); else el.setAttribute('aria-disabled', 'true');
    if (old && x && !can) el.dataset.tip = old; else if (el.dataset.tip) delete el.dataset.tip;
  }
  pkBar(k, still);
}
function pkToggle(k, el) {
  const x = pkItemOf(k, el); if (!pkCan(k, x)) return;   // (the session in progress, a warning going on, a bin row too old: they stay)
  const P = PK[k], key = pkKey(k, x);
  if (P.mode === 'cmp') { const g = gxKey(x); if (CQ.a === g) CQ.a = null; else if (CQ.b === g) CQ.b = null; else if (!CQ.a) CQ.a = g; else CQ.b = g; pkMark(k); return; }   // (A first, then B; with both, B's place)
  if (P.pick.has(key)) P.pick.delete(key); else P.pick.add(key);
  el.classList.toggle('pk', P.pick.has(key)); el.setAttribute('aria-checked', P.pick.has(key)); pkBar(k);
}
// (the selection bar sinks out as it rose in: out of reach at once, then hidden unless it was asked back)
function pkSink(bar, still) {
  if (bar.hidden || bar._out) return;
  if (motionMode() === 'off' || !bar.offsetParent) { bar.hidden = true; return; }
  bar._out = true; bar.style.pointerEvents = 'none';
  bar.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 8px' }], { duration: 150, easing: 'cubic-bezier(0.4, 0, 1, 1)' }).onfinish = () => { if (!bar._out) return; bar._out = false; bar.style.pointerEvents = ''; if (still()) bar.hidden = true; };
}
function pkRetireBar(E, k) { const o = E.bar; o._h = null; pkSink(o, () => pkEls(k).bar !== o || !PK[k].mode || PK[k].wait); }   // (the bar it leaves sinks, judged by the mode once it has sunk: a quick second switch can't leave it up)
function pkBar(k, still) {
  const P = PK[k], E = pkEls(k), n = P.pick.size, all = pkItems(k).length, bin = P.mode === 'bin', tot = bin ? pkAll(k).length : all;
  const shown = !E.bar.hidden && !E.bar._out;
  if (!P.mode) { E.bar._h = null; pkSink(E.bar, () => !PK[k].mode); return; }
  if (E.bar._out) { E.bar._out = false; E.bar.style.pointerEvents = ''; for (const a of E.bar.getAnimations()) a.cancel(); }
  E.bar.hidden = false;
  // (it rises in as it shows, only then: a CSS animation keyed on the motion setting would replay it)
  if (!shown && motionMode() !== 'off') E.bar.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: EASE });
  // (written only when it changed: a list drawn again under the pointer doesn't take a button from under a click; on show
  // already: in place, so its slots, squares and buttons change colour softly and keep the focus)
  const put = html => { if (E.bar._h === html) return; E.bar._h = html; if (!shown) { E.bar.innerHTML = html; return; } const t = document.createElement('template'); t.innerHTML = html; sumKids(E.bar, t.content); };
  if (P.mode === 'cmp') {
    const A = CQ.a && gxSs.find(x => gxKey(x) === CQ.a), B = CQ.b && gxSs.find(x => gxKey(x) === CQ.b);
    const slot = (x, s) => '<span class="cq-s ' + s + (x ? ' full' : '') + '"><i>' + s.toUpperCase() + '</i>' + (x ? '<b>' + esc(x.game) + '</b> ' + '<small>' + gxLab(x) + '</small>' : '<span>' + (s === 'a' ? 'pick a session' : 'then another') + '</span>') + '</span>';
    const hc = '<span class="gb-n">Compare</span>' + slot(A, 'a') + '<button class="cq-sw" data-pk="swap" title="Swap"' + (A || B ? '' : ' disabled') + '>' + GX_SWAPI + '</button>' + slot(B, 'b') + '<span class="sp"></span>' +
      '<button class="btn pk-q" data-pk="back">Cancel</button><button class="btn pk-go" data-pk="cmpgo"' + (A && B ? '' : ' disabled') + '>Compare</button>';
    const said = shown && !still ? [...E.bar.querySelectorAll('.cq-s')].map(s => s.textContent) : []; put(hc);
    if (said.length) [...E.bar.querySelectorAll('.cq-s')].forEach((s, i) => { if (s.textContent !== said[i]) for (const w of s.querySelectorAll('b, small, span')) tkFadeIn(w, 180); });   // (a slot's new words fade in)
    return;
  }
  const h = '<span class="gb-n">' + (bin ? 'The bin: <b>' + pkWhat(k, tot) + '</b>' + (tot > all ? ', ' + (tot - all) + ' older than the days you keep' : '') + (n ? ', ' + n + ' picked' : '') : n ? '<b>' + n + '</b> picked' : 'Pick the ' + (k === 'g' ? 'sessions' : 'rows') + ' to move to the bin') + '</span><span class="sp"></span>' +
    (all ? '<button class="btn pk-q" data-pk="all"><span class="hs-two"><span' + (n && n === all ? ' class="off" aria-hidden="true"' : '') + '>Pick all</span><span' + (n && n === all ? '' : ' class="off" aria-hidden="true"') + '>Pick none</span></span></button>' : '') +   // (one size for both words)
    '<button class="btn pk-q" data-pk="back">' + (bin ? 'Back' : 'Cancel') + '</button>' +
    '<button class="btn' + (bin ? ' pk-go' : ' warn') + '" data-pk="' + (bin ? 'restore' : 'del') + '"' + (n ? '' : ' disabled') + '>' + (bin ? 'Restore' : 'Move to the bin') + ' <span class="pk-n">' + (n || '') + '</span></button>';   // (the count in room kept for 3 digits: the buttons beside it never slide as it grows)
  const some = () => !!E.bar.querySelector('.gb-n b'), was = some(); put(h);
  if (shown && was !== some()) tkFadeIn(E.bar.querySelector('.gb-n'), 180);   // (from "Pick the ..." to a count and back; not on every count)
}
function cmpSwap(k) {   // (A and B trade places: each slot glides from the other's; the swap button keeps a key's focus and spins)
  const a = document.activeElement, had = !!a && !!a.closest && !!a.closest('#gcbar .cq-sw');
  const sl = () => [...$('gcbar').querySelectorAll('.cq-s')], r0 = sl().map(s => s.getBoundingClientRect().left);
  [CQ.a, CQ.b] = [CQ.b, CQ.a]; pkMark(k, true);
  if (r0.length === 2 && motionMode() !== 'off') {
    const ss = sl(); for (const s of ss) for (const a of s.getAnimations({ subtree: true })) a.finish();   // (a glide or a fade still on its way, and the colours: a slot travels as it is)
    ss.map(s => s.getBoundingClientRect().left).forEach((x, i) => ss[i].animate([{ transform: 'translateX(' + (r0[1 - i] - x).toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 300, easing: SUM_E, id: 'cqs' }));
  }
  if (had) { const w = $('gcbar').querySelector('.cq-sw'); if (w) w.focus({ preventScroll: true }); }
  const s = $('gcbar').querySelector('.cq-sw svg');
  if (s && motionMode() !== 'off') s.animate([{ transform: 'rotate(180deg)' }, { transform: 'none' }], { duration: 300, easing: SUM_E });
}
let pkStep = null;   // (the last move's undo step: the host's answer says whether anything moved)
function pkAct(k, a) {
  const P = PK[k], items = pkItems(k);
  if (a === 'all') { if (P.pick.size && P.pick.size === items.length) P.pick.clear(); else for (const x of items) P.pick.add(pkKey(k, x)); pkMark(k); pkBar(k); return; }
  if (a === 'back') { pkMode(k, null); return; }
  if (a === 'swap') { cmpSwap(k); return; }
  if (a === 'cmpgo') { const had = $('gcbar').contains(document.activeElement), A = gxSs.find(x => gxKey(x) === CQ.a), B = gxSs.find(x => gxKey(x) === CQ.b); if (A && B) { gxCmpStart([A, B], true); const f = had && document.querySelector('#glist .gx-cmpb'); if (f) f.focus({ preventScroll: true }); } return; }   // (the focus a key gave the bar goes to the comparison's Back)
  const lines = [...new Set(items.filter(x => P.pick.has(pkKey(k, x))).flatMap(x => pkLines(k, x)))]; if (!lines.length) return;   // (once each: a mark can end crossings of several rows)
  const log = k === 'g' ? 'games' : 'alerts', to = a === 'restore' ? 'log' : 'bak';
  pkStep = JSON.stringify({ host: { t: 'log:move', log, to: to === 'log' ? 'bak' : 'log', lines, quiet: true }, redo: { t: 'log:move', log, to, lines, quiet: true } });
  pushUndo(pkStep); syncUndo();
  send({ t: 'log:move', log, to, lines, n: k === 'g' ? lines.length : items.filter(x => P.pick.has(pkKey(k, x))).reduce((s, g) => s + g.eps.length, 0) });   // (n: how many, as the rows count them)
  if (a === 'del') pkMode(k, null, true); else { P.pick.clear(); pkBar(k); }   // (the host's new log and bin draw the rows again)
}
// a row deleted permanently from its bin (its own button): its exact lines leave the bin's file, after a confirm, no
// undo. A mark the bin set aside with the crossings it ended stays while another row there ends at it. Any row, an old
// one too (it can't come back, it can still go)
const PK_PURGE = '<button class="gx-purge" data-tip="Delete permanently" aria-label="Delete permanently"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></button>';
function pkPurge(k, el) {
  const x = el && PK[k].mode === 'bin' ? pkItemOf(k, el) : null; if (!x) return;
  const others = k === 'w' ? new Set(PK.w.bin.filter(g => g !== x).flatMap(g => g.eps.map(ep => ep.closer).filter(Boolean))) : null;
  const lines = [...new Set(pkLines(k, x))].filter(l => !others || !others.has(l)); if (!lines.length) return;
  const what = k === 'g' ? x.game + ', ' + localDay(new Date(x.start * 1000)) + ' ' + hhmm(x.start) + ' to ' + hhmm(x.end)
    : x.name + ', ' + x.day + ' ' + x.first.time + (x.eps.length > 1 ? ', ' + x.eps.length + ' times' : '');
  askConfirm(k === 'g' ? 'Delete this session permanently?' : 'Delete this row permanently?', what + '. It leaves the bin and can\'t be brought back.', 'Delete permanently',
    () => send({ t: 'log:purge', log: k === 'g' ? 'games' : 'alerts', lines, n: k === 'g' ? 1 : x.eps.length }));
}
// (what the host deleted, added up since the page opened: a step that brings back from the bin only lines deleted for
// good has nothing left to move, so it goes; a step out of the log stays, the log keeps its lines)
const pkGone = new Set();
function pkForget(gone) {
  for (const l of gone) pkGone.add(l);
  const dead = s => { if (!s.startsWith('{"host":')) return false; try { const o = JSON.parse(s); return !!(o.host && o.host.t === 'log:move' && o.host.to === 'log' && Array.isArray(o.host.lines) && o.host.lines.every(l => pkGone.has(l))); } catch (e) { return false; } };
  const n = undoStack.length + redoStack.length; undoStack = undoStack.filter(s => !dead(s)); redoStack = redoStack.filter(s => !dead(s));
  if (undoStack.length + redoStack.length !== n) { if (pkStep && !undoStack.includes(pkStep)) pkStep = null; syncUndo(); }
}
// the bins on show: sessions', warnings' (the same rows; a crossing the bin has without its end shows no "now")
function gbRender(text) {
  if (PK.g.mode !== 'bin' || !$('gmodal').classList.contains('open')) return;   // (shut: it let go of its list)
  const slide = pkArrived('g'), turn = pkTurn('g'); $('gmodal').classList.add('binning'); $('gmodal').classList.remove('cmp');   // (the bar goes now, as the bin's rows slide in)
  const ss = [];
  for (const line of (text || '').split(/\r?\n/)) { try { const x = line.trim() ? JSON.parse(line) : null; if (x && typeof x === 'object' && Number.isFinite(x.start) && Number.isFinite(x.end) && x.end >= x.start) { x._raw = line; ss.push(x); } } catch (e) { } }
  ss.sort((a, b) => b.start - a.start); PK.g.bin = ss;
  const [today, yest] = dayKeys(), dk = u => localDay(new Date(u * 1000)), per = {};
  for (const x of ss) per[dk(x.start)] = (per[dk(x.start)] || 0) + 1;
  let h = '', last = null;
  ss.forEach((x, i) => { const d = dk(x.start); if (d !== last) { last = d; h += wxDayHd(d, per[d], today, yest, 'session'); } h += gxSessHtml(x, i, false, true); });
  const fl = slide ? null : listTops($('glist'));
  $('glist').innerHTML = h ? '<div class="gx-cols"><span></span><span>session</span><span class="gx-r">length</span><span class="gx-r">fps</span><span class="gx-r">1% low</span><span>limited by</span><span class="gx-r">warnings</span></div>' + h
    : '<div class="wempty ico bin">The bin is empty: what Delete, Keep or a move sets aside waits here.</div>';
  listGlide($('glist'), fl); pkMark('g', slide); pkBar('g'); if (slide) pkSlide('g', 1); if (slide || fl) turn(slide ? 1 : 0);
}
function wbRender(text) {
  if (PK.w.mode !== 'bin' || !wmodal.classList.contains('open')) return;   // (shut: it let go of its list)
  const slide = pkArrived('w'), turn = pkTurn('w'); wmodal.classList.add('binning');
  wbText = text || '';
  // (in time order: the bin gets its lines as they were set aside; with the log's marks, an app's exit or start, HWiNFO
  // stopping, which stay in the log: a crossing one ended ends there as in the log, and doesn't take in the next one of
  // its cell. A mark is no crossing's line, so nothing moves with it)
  const at = l => { const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)([+-]\d\d:\d\d)?/.exec(l); return m ? new Date(m[1] + 'T' + m[2] + (m[3] || '')).getTime() || 0 : 0; };
  const marks = wxText.split(/\r?\n/).filter(l => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:[+-]\d\d:\d\d)?\s+(MARK|OK)\s/.test(l));   // (and its ends: a crossing Keep cut at midnight has its end in the log)
  const lines = wbText.split(/\r?\n/).concat(marks).filter(l => l.trim()).map((l, i) => [at(l), i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  const groups = wxGroups(wxParse(lines.join('\n'), new Set(marks))).reverse(); for (const g of groups) g.ongoing = false;
  PK.w.bin = groups;
  const [today, yest] = dayKeys(), per = {};
  for (const g of groups) per[g.day] = (per[g.day] || 0) + g.eps.length;
  wxCellAt = null;
  let h = '', last = null;
  groups.slice(0, wbShow).forEach((g, gi) => { if (g.day !== last) { last = g.day; h += wxDayHd(g.day, per[g.day], today, yest); } h += wxRow(g, gi, true); });
  if (groups.length > wbShow) h += '<button class="linkbtn wmore" id="wbMore">Show ' + plural(groups.length - wbShow, 'older row') + '</button>';
  const fl = slide ? null : listTops($('wlist'));
  $('wlist').innerHTML = h ? '<div class="gx-cols"><span></span><span>warning</span><span class="gx-r">peak</span><span class="gx-r">lasted</span><span class="gx-r">times</span><span>its lines</span><span class="gx-r">level</span></div>' + h
    : '<div class="wempty ico bin">The bin is empty: what Keep or a move sets aside waits here.</div>';
  listGlide($('wlist'), fl); pkMark('w', slide); pkBar('w'); if (slide) pkSlide('w', 1); if (slide || fl) turn(slide ? 1 : 0);
}
const onBar = k => e => { const b = e.target.closest('[data-pk]'); if (b && !b.disabled) pkAct(k, b.dataset.pk); };
for (const k of ['g', 'w']) {
  const E = pkEls(k);
  E.sel.onclick = () => pkMode(k, PK[k].mode === 'sel' ? null : 'sel');
  E.bin.onclick = () => pkMode(k, PK[k].mode === 'bin' ? null : 'bin');
  E.bar.addEventListener('click', onBar(k));
}
$('gcbar').addEventListener('click', onBar('g'));
$('gcmpBtn').onclick = () => {   // (on in the comparison too: a click there ends both)
  if (PK.g.mode === 'cmp') { pkMode('g', null); return; }
  if (gxCmp && gxCmp.cq) { gxCmp.cq = false; gxCmpEnd(); return; }
  CQ.a = CQ.b = null; pkMode('g', 'cmp');
};
