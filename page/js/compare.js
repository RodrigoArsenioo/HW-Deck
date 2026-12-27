// ---- two sessions side by side: two picked, Compare shows the newer one's summary with the older
// one's under each number, one chart with the older one's fps dashed (both from their start), and both maxima of each
// reading with the change; worse past a step in yellow (fps 8% lower, 4 °C hotter). Back, Esc or the popup closing
// end it ----
let gxCmp = null;   // { a, b, cq }: the two by start and game (a the older, or as picked in Compare: cq)
const gxCmpOf = q => gxAll.find(x => x.start === q.start && x.game === q.game) || null;
function gxCmpStart(xs, cq) {   // (cq: from Compare, A and B as picked; Back goes back to it)
  const [a, b] = cq ? xs : xs.slice().sort((p, q) => p.start - q.start);
  gxCmp = { a: { start: a.start, game: a.game }, b: { start: b.start, game: b.game }, cq: !!cq };
  const turn = pkTurn('g');   // (the bar above fades where it stood, the card eases to its height)
  pkMode('g', null, true); GX.menu = false; gmodal.classList.add('cmp'); $('gcmpBtn').classList.toggle('on', !!cq); $('gcmpBtn').setAttribute('aria-pressed', !!cq);
  gxCmpDraw(); const c = $('glist').closest('.mcard'); if (c) c.scrollTop = 0;
  if (gxCmp) pkSlide('g', 1);   // (in as the bin's switch comes in)
  turn(gxCmp ? 1 : 0);
}
// ---- the comparison's header: Back, A and B, the arrows between that swap them ----
const GX_SWAPI = '<svg viewBox="0 0 24 24"><path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/></svg>';
const gxKey = x => x.start + '|' + x.game;
const gxLab = x => { const d = new Date(x.start * 1000), cap = w => w.charAt(0).toUpperCase() + w.slice(1); return cap(GX_WD[d.getDay()].slice(0, 3)) + ' ' + d.getDate() + ' ' + cap(GX_MON[d.getMonth()]) + ' ' + hhmm(x.start); };
const gxChip = (x, k) => '<span class="gx-chip" data-side="' + k + '"><span class="gx-ab' + (k === 'b' ? ' b' : '') + '">' + k.toUpperCase() + '</span><b>' + esc(x.game) + '</b>' + gxLab(x) + '</span>';
// (A and B trade places: each session's button glides to the other's place, beside it or, on an upright phone, under it,
// their two rows too; the arrows turn over)
function gxCmpSwap() {
  if (!gxCmp) return;
  const r0 = [...document.querySelectorAll('#glist .gx-chip')].map(c => c.getBoundingClientRect()), rows = () => [...document.querySelectorAll('#glist .gx-cmp > .gx-sess')], y0 = rows().map(r => r.getBoundingClientRect().top);
  gxCmp = { a: gxCmp.b, b: gxCmp.a, cq: gxCmp.cq }; gxCmpDraw();
  const sw = document.querySelector('#glist .gx-swap'); if (sw) sw.focus({ preventScroll: true });
  if (motionMode() === 'off' || r0.length !== 2) return;
  const cs = [...document.querySelectorAll('#glist .gx-chip')]; if (cs.length !== 2) return;
  cs.forEach((c, i) => { const b = c.getBoundingClientRect(); c.animate([{ transform: 'translate(' + (r0[1 - i].left - b.left).toFixed(1) + 'px, ' + (r0[1 - i].top - b.top).toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 300, easing: SUM_E }); });
  const rs = rows(); if (rs.length === 2 && y0.length === 2) rs.map(r => r.getBoundingClientRect().top).forEach((y, i) => rowGlide(rs[i], y0[1 - i] - y));
  const a = sw && sw.querySelector('svg'); if (a) a.animate([{ transform: 'rotate(180deg)' }, { transform: 'none' }], { duration: 300, easing: SUM_E });
  const inn = document.querySelector('#glist .gx-cmp .gx-in'); if (inn) inn.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
}
function gxCmpEnd() {   // (from Compare: back to it, A and B as they are now)
  const back = gxCmp && gxCmp.cq ? gxCmp : null, had = $('glist').contains(document.activeElement), gone = pkGoneUp('g'), turn = pkTurn('g'); gxCmp = null; gmodal.classList.remove('cmp'); if (back) { CQ.a = gxKey(back.a); CQ.b = gxKey(back.b); }
  flipHold++; try { renderGames(gxText); } finally { flipHold--; }
  if (back) pkMode('g', 'cmp', true); else { $('gcmpBtn').classList.remove('on'); $('gcmpBtn').setAttribute('aria-pressed', false); }
  if (had) { const f = back ? $('gcbar').querySelector('[data-pk="cmpgo"]') : $('gcmpBtn'); if (f && !f.disabled) f.focus({ preventScroll: true }); }   // (Back from the keyboard: the focus to Compare again)
  pkSlide('g', -1, gone); turn(-1);
}
function gxCmpDraw() {
  const A = gxCmpOf(gxCmp.a), B = gxCmpOf(gxCmp.b);
  if (!A || !B) { gxCmpEnd(); return; }   // (one of them went to the bin meanwhile)
  const cap = w => w.charAt(0).toUpperCase() + w.slice(1), lab = x => { const d = new Date(x.start * 1000); return cap(GX_WD[d.getDay()].slice(0, 3)) + ' ' + d.getDate() + ' ' + cap(GX_MON[d.getMonth()]) + ' ' + hhmm(x.start); };
  const sg = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '\u00b1') + Math.abs(n);
  // the two rows as the list draws them, A and B where the chevron was, nothing to open
  const row = (x, t) => { const n = document.createElement('div'); n.innerHTML = gxSessHtml(x, -1, false); const r = n.firstChild, ch = r.querySelector('.gx-row > svg'), det = r.querySelector('.gx-det'), rw = r.querySelector('.gx-row');
    if (ch) ch.outerHTML = '<span class="gx-ab' + (t === 'B' ? ' b' : '') + '">' + t + '</span>'; if (det) det.remove(); rw.removeAttribute('tabindex'); rw.removeAttribute('role'); return r.outerHTML; };
  // the summary: B's, with A's under each number and the change
  const sA = gxSplit(A), sB = gxSplit(B), itA = gxItems(A), itB = gxItems(B);
  const tmp = document.createElement('div'); tmp.innerHTML = gxSummary(B, sB, itB); const s5 = tmp.firstChild, d = [...s5.children];
  const hot = its => its.filter(t => /°/.test(t.u) && t.m !== null && !gxTj(t)).reduce((p, q) => !p || q.m > p.m ? q : p, null), hA = hot(itA), hB = hot(itB);
  const sub = (el, txt, y) => { if (el) el.insertAdjacentHTML('beforeend', '<span class="gx-d' + (y ? ' y' : '') + '">' + txt + '</span>'); };   // (under B's own lines)
  if (A.fps > 0 && B.fps > 0) sub(d[0], 'A ' + gxF(A.fps) + ', ' + sg(Math.round((B.fps - A.fps) / A.fps * 100)) + '%', B.fps < A.fps * 0.92); else sub(d[0], 'A ' + gxF(A.fps));
  sub(d[1], 'A ' + (A.custom ? durS(A.end - A.start) : durTxt(gxPlay(A))));
  if (hA && hB) sub(d[2], 'A ' + gxF(hA.m, 1) + ' ' + esc(hA.u) + ', ' + sg(Math.round((hB.m - hA.m) * 10) / 10) + ' ' + esc(hB.u), hB.m - hA.m >= 4);
  if (sA.n) sub(d[3], 'A ' + sA.top[0] + ' ' + sA.top[1] + '%');
  sub(d[4], 'A ' + Math.max(0, +A.warns || 0));
  // the chart: B's, A's fps dashed over it on one scale (cut at B's length)
  const gi = gxTl.length, w = document.createElement('div'); w.innerHTML = gxTimeline(B, sB, gi); const tl = w.firstChild;
  const DB = gxMinutes(B), DA = gxMinutes(A), N = DB.N, af = DA.fv.slice(0, N), svg = tl && tl.querySelector('svg.gx-fpsc');
  if (svg) {
    const { lo, top, grid, yl, band, line } = fpsChart(DB.fv.concat(DB.lv, af).filter(v => v !== null), N);
    gxTl[gi].lo = lo; gxTl[gi].top = top;   // (its read-out's dots on the same scale)
    svg.innerHTML = grid + band(DB.fv, DB.lv) + line(DB.lv, 'lo') + line(af, 'ca') + line(DB.fv, 'fp');
    const ya = tl.querySelector('.gx-tr.f .gx-yax'); if (ya) ya.innerHTML = yl;
    const leg = tl.querySelector('.gx-leg'), f = leg && leg.querySelector('b.ln.fp');
    if (f) { f.parentElement.lastChild.textContent = 'fps B'; f.parentElement.insertAdjacentHTML('beforebegin', '<span><b class="ln ca"></b>fps A</span>'); }
  }
  if (tl) { const ch = tl.querySelector(':scope > .gx-ch span'); if (ch) ch.textContent = ''; }
  // the readings: A's max, B's max, the change
  let grp = '';
  for (const s of gxLayout().secs) {
    if (s.hide || s.kind !== 'list') continue;
    const rows = s.cells.map(c => {
      const a = gxFind(itA, c), b = gxFind(itB, c); if (!a || !b || a.m === null || b.m === null) return '';
      const gb = b.u === 'MB', cv = v => gb ? v / 1024 : v, u = gb ? 'GB' : b.u, k = /°/.test(u) || gb ? 1 : 0, dv = Math.round((cv(b.m) - cv(a.m)) * (k ? 10 : 1)) / (k ? 10 : 1);
      return '<div class="gx-rw"><span class="n">' + esc(gxCellName(c)) + '</span><span class="a">' + gxF(cv(a.m), k) + '</span><span class="m">' + gxF(cv(b.m), k) + '<u>' + esc(u) + '</u></span><span class="d' + (/°/.test(u) && dv >= 4 ? ' y' : '') + '">' + sg(dv) + '</span></div>';
    }).join('');
    if (rows) grp += '<div class="gx-grp"><div class="gx-ch gx-ch4"><i>' + esc(s.name) + '</i><span>A max</span><span>B max</span><span>change</span></div>' + rows + '</div>';
  }
  $('glist').innerHTML = '<div class="gx-cmp"><div class="gx-cmph"><button class="gxh-b gx-cmpb" title="Back"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>' + gxChip(A, 'a') + '<button class="gxh-b gx-swap" title="Swap A and B">' + GX_SWAPI + '</button>' + gxChip(B, 'b') + '</div>' +
    row(A, 'A') + row(B, 'B') + '<div class="gx-in">' + s5.outerHTML + (tl ? tl.outerHTML : '') + (grp ? '<div class="gx-groups">' + grp + '</div>' : '') + '</div></div>';
}
// a custom session's new name: saved when the field changes, or when it is left with a name a redraw put back
function gxName(el) {
  el._nmKeep = 0;
  const x = gxSs[+el.dataset.g], v = el.value.trim().slice(0, 60);
  if (x && v && v !== x.game) send({ t: 'gedit', act: 'name', start: x.start, end: x.end, game: x.game, name: v }); else if (x) el.value = x.game;
}
$('glist').addEventListener('change', e => { if (e.target.matches('.gx-nm')) gxName(e.target); });
$('glist').addEventListener('focusout', e => { if (e.target.matches('.gx-nm') && e.target._nmKeep) gxName(e.target); });
$('glist').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('.gx-nm')) e.target.blur();
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.gx-row')) { e.preventDefault(); e.target.click(); }   // (a session opened from the keyboard)
});
$('glist').addEventListener('click', e => {
  if (e.target.closest('.gx-cmpb')) { gxCmpEnd(); return; }
  if (e.target.closest('.gx-swap')) { gxCmpSwap(); return; }
  const pg = e.target.closest('.gx-purge'); if (pg) { pkPurge('g', pg.closest('.gx-sess')); return; }   // (a bin row's own button: not a pick)
  if (PK.g.mode) { const s = e.target.closest('.gx-sess'); if (s) pkToggle('g', s); return; }   // (picking: a click picks)
  const d = e.target.closest('.gx-del');
  if (d) { const x = gxSs[+d.dataset.g]; if (x) askConfirm('Delete this session?', x.game + ', ' + localDay(new Date(x.start * 1000)) + ' ' + hhmm(x.start) + ' to ' + hhmm(x.end) + '. It goes to the bin, where it can be brought back.', 'Delete session', () => { const y = gxSs.find(s => s.start === x.start && s.end === x.end) || x; send({ t: 'gedit', act: 'del', start: y.start, end: y.end, game: y.game }); }); return; }
  const r = e.target.closest('.gx-row'); if (!r) return;
  gxFill(r.parentNode);
  const z = r.parentNode.querySelector('.gx-tlz'), x = z && gxSs[+z.dataset.g];
  if (x) z.outerHTML = gxTimeline(x, gxSplit(x), +z.dataset.g);
  r.parentNode.classList.toggle('open'); r.setAttribute('aria-expanded', r.parentNode.classList.contains('open'));
  if (r.parentNode.classList.contains('open')) centreOpen(r.parentNode);
});
// a session or a warning just opened: its popup glides so it sits in the middle, by its height once open (its details
// grow over 300 ms: their content's height is known now); taller than the popup, its top just under the day's header
function centreOpen(el, again) {
  const card = el.closest('.mcard'); if (!card || !el.isConnected || !el.classList.contains('open')) return;
  const det = el.querySelector('.gx-det > div'), cr = card.getBoundingClientRect(), r = el.getBoundingClientRect();
  const grow = det ? det.scrollHeight - det.clientHeight : 0, h = r.height + grow, mh = PHONE ? card.querySelector('.mhead').offsetHeight : 0, pv = el.previousElementSibling, mg = pv && pv.classList.contains('gx-sess') ? 10 - parseFloat(getComputedStyle(el).marginTop) : 0, top = r.top - cr.top + mg + card.scrollTop - mh, view = card.clientHeight - mh;   // (mh: a phone's head stays on top, over the rows; mg: its room above still has to grow to 10)
  // (taller than the popup: right under its own day's header, which then sits on top, over the day before's)
  let hd = el.previousElementSibling; while (hd && !hd.classList.contains('gx-day')) hd = hd.previousElementSibling;
  const hh = hd ? hd.offsetHeight : 0;
  // (centred, its own header would sit just under the one on top, two headers stacked: its own goes on top instead)
  // (the session with its own day header centred as one block; pinned under its header only when the two don't fit)
  let want = h + hh + 8 > view ? top - hh - 1 : top - hh - (view - h - hh) / 2;
  want = Math.max(0, want);
  // (one glide: near the bottom the list is padded for what is still to grow, so the scroll goes all
  // the way at once instead of stopping short and going on later; the padding goes once the details fill it)
  // (the correction below is for this row only: another opened, or the list scrolled by hand, and it lets go)
  if (!again) { card._centre = el; if (!card._wheel) { card._wheel = 1; for (const t of ['wheel', 'touchstart']) card.addEventListener(t, () => { card._centre = null; }, { passive: true }); } }
  else if (card._centre !== el) return;
  // (on the list, not on the card: a card with more padding than its largest height grows past it)
  if (!again && grow > 0) {
    const pad = el.closest('#glist, #wlist') || card; clearTimeout(card._padT); pad.style.paddingBottom = '';
    pad.style.paddingBottom = (parseFloat(getComputedStyle(pad).paddingBottom) + grow) + 'px';
    card._padT = setTimeout(() => { pad.style.paddingBottom = ''; }, spdMs(340));
  }
  if (Math.abs(card.scrollTop - want) > (again ? 24 : 4)) card.scrollTo({ top: want, behavior: motionMode() === 'off' ? 'auto' : 'smooth' });
  // (once it is open: a correction, only when it ended up well off)
  if (!again) setTimeout(() => centreOpen(el, true), spdMs(360));
}
function showGame() {
  const rs = feed.rec || [];
  $('gameDot').classList.toggle('on', !!feed.game || rs.length > 0);
  $('gamesBtn').title = 'Game Sessions' + (feed.game ? ': ' + feed.game + ' running, ' + durTxt(Math.max(60, nowTs - feed.gameSince - (feed.gameGap || 0))) + (feed.front ? '' : ', in the background') : '') + (rs.length ? (feed.game ? ', ' : ': ') + 'recording ' + rs.map(x => x[1]).join(', ') : '');
  if (gmodal.classList.contains('open')) renderRec();
}

