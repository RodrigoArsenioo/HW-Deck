// ---------- hover preview: rest the pointer on a cell (clean view) and its 15 min graph shows beside it ----------
const hprev = document.createElement('div');
hprev.id = 'hprev';
hprev.innerHTML = '<div class="ph"><span class="pi"></span><span class="pt"></span><span class="pv"></span></div><canvas></canvas>' +
  '<div class="pstrip" hidden><canvas></canvas><div class="sticks"></div></div><div class="ps"></div><div class="pc"></div>';
document.body.appendChild(hprev);
const HP = { cid: null, el: null, timer: 0, shown: false, rev0: 0, raf: 0, ext: false };
const anyModalOpen = () => [...document.querySelectorAll('.modal')].some(m => m.classList.contains('open'));
// the gap between two cells: the preview stays a moment before it goes, so the next cell's shows at once, gliding there,
// however slowly the pointer crosses (a slow move otherwise hid it in the gap, then waited the next one's 330 ms)
let hpGrace = 0;
const hideSoon = () => { clearTimeout(hpGrace); if (!HP.shown) return; hpGrace = setTimeout(() => { if (!HP.cid) hidePrev(); }, 220); };
sectionsEl.addEventListener('pointerover', e => {
  const n = S.edit || drag ? null : e.target.closest('#view .dc');
  const cid = n && !n.classList.contains('missing') ? n.dataset.cid : null;
  if (cid === HP.cid && n === HP.el && (HP.shown || HP.timer)) return;   // (hidden by a scroll, a press or a key: again on the next move)
  HP.cid = cid; HP.el = n; clearTimeout(HP.timer); clearTimeout(hpGrace);
  if (anyModalOpen()) { hidePrev(); return; }
  if (!cid) { hideSoon(); return; }
  if (HP.shown) showPrev(true);
  else HP.timer = setTimeout(() => { HP.timer = 0; if (HP.cid === cid && !anyModalOpen()) showPrev(false); }, 330);
});
sectionsEl.addEventListener('pointerleave', () => { HP.cid = null; clearTimeout(HP.timer); clearTimeout(hpGrace); hidePrev(); });
// an extras build's own boxes (its Controls popup's devices) show the same preview: a box with data-prev-key, over
// the popup it sits in (a popup opened over that one hides it); a reading with no cell in the layout uses one kept
// aside (cellAt)
const prevBlocked = n => [...document.querySelectorAll('.modal.open')].some(m => !m.contains(n));
const prevOff = () => { if (HP.ext) { HP.ext = false; HP.cid = null; clearTimeout(HP.timer); clearTimeout(hpGrace); hidePrev(); } };
document.addEventListener('pointerover', e => {
  const n = S.edit || drag || !e.target.closest ? null : e.target.closest('[data-prev-key]');
  if (!n) { if (HP.ext) { HP.ext = false; HP.cid = null; clearTimeout(HP.timer); hideSoon(); } return; }   // (a gap between two boxes: as between cells)
  const key = n.dataset.prevKey;
  let cid = Object.keys(S.L.cells).find(id => S.L.cells[id].key === key);
  if (!cid) { cid = 't:' + key; if (!TCELL[cid]) TCELL[cid] = { key, name: n.dataset.prevName || '' }; }
  if (cid === HP.cid && HP.el === n) return;
  HP.cid = cid; HP.el = n; HP.ext = true; clearTimeout(HP.timer); clearTimeout(hpGrace);
  if (prevBlocked(n)) { hidePrev(); return; }
  if (HP.shown) showPrev(true);
  else HP.timer = setTimeout(() => { if (HP.cid === cid && HP.el === n && !prevBlocked(n)) showPrev(false); }, 330);
});
document.addEventListener('pointerdown', prevOff, true);   // (a press opens its popup: the preview goes)
document.documentElement.addEventListener('pointerleave', prevOff);
window.addEventListener('blur', () => { HP.cid = null; hidePrev(); });
function hidePrev(now) {   // (a popup opens over it: gone at once, not fading over the card growing from its tile)
  HP.shown = false; const pv = hprev.querySelector('.pv'); if (pv) pv._cid = null;
  if (now && hprev.classList.contains('on')) { hprev.style.transition = 'none'; hprev.classList.remove('on'); void hprev.offsetWidth; hprev.style.transition = ''; } else hprev.classList.remove('on');
  pauseSpin(hprev.querySelector('.pi svg')); }
function fillPrev() {
  const c = cellAt(HP.cid); if (!c) return false;
  const r = c.key ? BYKEY.get(c.key) : null, e = evalCell(HP.cid, c, true, true), dec = decOfCell(c, r), f = x => x == null || !isFinite(x) ? '--' : fmtV(x, dec, r);
  const pi = hprev.querySelector('.pi'), ic = iconOf(c, r);
  if (pi._h !== ic) { pi.innerHTML = ic; pi._h = ic; sweepSpins(); }
  if (isFanCell(c)) spinIcon(pi.querySelector('svg'), e.v);
  setText(hprev.querySelector('.pt'), nameIn(HP.cid));
  const pv = hprev.querySelector('.pv'), vh = e.txt != null ? esc(e.txt) + '<small>' + esc(e.utxt) + '</small>' : esc(fmtV(e.v, dec, r)) + '<small>' + esc(c.pred ? 'RPM' : unitOf(r)) + '</small>';
  if (pv._h !== vh) { pv.innerHTML = vh; pv._h = vh; }
  const pc = e.col === 'past' ? '#a3a3a3' : COLORS[e.col] || COLORS.white;   // (past: the last game session)
  if (pv._cid !== HP.cid) { pv.style.transition = 'none'; pv.style.color = pc; void pv.offsetWidth; pv.style.transition = ''; pv._cid = HP.cid; } else pv.style.color = pc;   // (fades as the tile's; another cell's comes in its own)
  // the bottleneck shows its calls as a graph (GPU, CPU, capped) and each call's share instead of min / avg / max
  HP.e = e;
  hprev.querySelector('canvas').hidden = !!e.strip; hprev.querySelector('.pstrip').hidden = !e.strip;
  if (e.strip) {
    const L = e.col === 'past' ? lastG() : null, ck = u => bnClock(u, false, false);
    const tk = L ? '<span>' + ck(L.start) + '</span><span>' + ck((L.start + L.end) / 2) + '</span><span>' + ck(L.end) + '</span>' : '<span>-15m</span><span>-10m</span><span>-5m</span><span>now</span>';
    const st = hprev.querySelector('.pstrip .sticks'); if (st._h !== tk) { st.innerHTML = tk; st._h = tk; }
  }
  const v = e.strip ? [] : e.col === 'past' && Array.isArray(e.past) ? e.past.filter(x => x != null && isFinite(x)) : cellSeries(c, HLEN).filter(x => isFinite(x));   // (a past session: its own numbers)
  const mam = statsOf(v), sh = e.strip ? bnLegend(e.strip) : v.length && !isYN(r) && !e.yn ? '<span><em>min</em>' + f(mam.mn) + '</span><span><em>avg</em>' + f(mam.av) + '</span><span><em>max</em>' + f(mam.mx) + '</span>' : '';
  const ps = hprev.querySelector('.ps'); if (ps._h !== sh) { ps.innerHTML = sh; ps._h = sh; }
  setText(hprev.querySelector('.pc'), e.strip && BN[e.v] ? '' : e.sub);   // the bottleneck's split is already above
  return true;
}
function drawPrev() {
  const c = cellAt(HP.cid); if (!c) { HP.rev0 = 0; return; }
  const p0 = HP.rev0 && motionOn() ? Math.min(1, (performance.now() - HP.rev0) / spdMs(450)) : 1, more = () => { if (p0 < 1) { if (!HP.raf) HP.raf = requestAnimationFrame(() => { HP.raf = 0; if (HP.shown) drawPrev(); }); } else HP.rev0 = 0; };
  if (isBneck(c)) {   // its calls: the last session's minutes, or the last 15 min's seconds
    const e = HP.e || {}, lv = e.col === 'past' && Array.isArray(e.past) ? e.past : series(BNECK, HLEN).map(bnLv);
    drawLevels(hprev.querySelector('.pstrip canvas'), lv, easeOut(p0), e.col === 'past' ? '#a3a3a3' : cellTint(HP.cid) || '#c9c9c9');
    more(); return;
  }
  const r = c.key ? BYKEY.get(c.key) : null, g = c.gates, gk = gbK(r), det = gbDet(gateLines(g), gk);
  if (HP.e && HP.e.pspan && Array.isArray(HP.e.past)) {   // (an extras reading with a whole day, as its graph in the view)
    drawBigGraph(hprev.querySelector('canvas'), HP.e.past, HP.e.yn ? {} : det, 0, isYN(r) ? ynU(r) : HP.e.yn ? 'Yes/No' : unitOf(r), false, null, HP.e.pspan * 1000, { rev: easeOut(p0) });   // (Game time's day of play: its lines are in minutes, not on it)
    more(); return;
  }
  if (HP.e && HP.e.col === 'past' && Array.isArray(HP.e.past)) {   // (a Game cell after its game: the session, as on its tile)
    const L = lastG(); drawBigGraph(hprev.querySelector('canvas'), HP.e.past, det, decOfCell(c, r), unitOf(r), false, null, L ? (L.end - L.start) * 1000 : HLEN * 1000, { rev: easeOut(p0) });
    more(); return;
  }
  const sp = gbArr(bucketArr(c, isYN(r)), gk), vals = sp.filter(x => x !== null);   // (a Yes/No reading: each bucket's peak, as its popup)
  const gate = gateInView(vals, det);
  drawBigGraph(hprev.querySelector('canvas'), sp, det, decOfCell(c, r), c.pred ? 'RPM' : isYN(r) ? ynU(r) : unitOf(r), gate, null, HLEN * 1000, { rev: easeOut(p0) });
  more();
}
function showPrev(glide) {
  if (!fillPrev() || !HP.el || !HP.el.isConnected) return;
  const r = HP.el.getBoundingClientRect(), W = 360, H = hprev.offsetHeight || 230, gap = 12;
  let x = r.right + gap; if (x + W > innerWidth - 8) x = r.left - W - gap; if (x < 8) x = Math.min(innerWidth - W - 8, Math.max(8, r.left));
  const y = Math.max(8, Math.min(innerHeight - H - 8, r.top + r.height / 2 - H / 2));
  const at = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  const fresh = !glide || !HP.shown || Math.abs(H - (HP.h || H)) > 4;   // (a glide to the next tile: its graph at once, the glide the only motion; another height, the Bottleneck's: fresh)
  HP.h = H;
  if (fresh) { hprev.style.transition = 'none'; hprev.style.transform = at + ' translateY(6px) scale(0.97)'; void hprev.offsetWidth; hprev.style.transition = ''; }
  hprev.style.transform = at; hprev.classList.add('on'); HP.shown = true; HP.rev0 = fresh ? performance.now() : 0; drawPrev();
}

