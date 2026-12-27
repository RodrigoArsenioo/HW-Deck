// ---- a number box with arrows: Settings' box, its style and size, with an up and a down
// arrow in it. The arrows step it by one within data-min / data-max; a box with data-idle commits once they stop
// (Settings: a few presses are one change, one question), the others at once. Up and Down do the same from the keys
const spinBox = (attrs, v, ph) => '<span class="setin spin"><input ' + attrs + ' inputmode="numeric" maxlength="4" spellcheck="false" autocomplete="off" placeholder="' + ph + '" value="' + v + '">' + SPIN_UD + '</span>';
function spinStep(i, d) {
  const lo = Number.isFinite(+i.dataset.min) ? +i.dataset.min : 0, hi = +i.dataset.max || 9999, t = i.value.trim();
  const v = /^-?\d+$/.test(t) ? +t : (+i.placeholder || lo), n = Math.max(lo, Math.min(hi, v + d));
  if (String(n) === t) return;
  i.value = n; i.dataset.dirty = 1;
  clearTimeout(i._st); i._st = setTimeout(() => { if (i.isConnected && i.dataset.dirty) { delete i.dataset.dirty; i.dispatchEvent(new Event('change', { bubbles: true })); } }, +i.dataset.idle || 0);
}
// (pressed, not clicked: the box keeps the focus it has, and a press doesn't take it from the field being typed in)
document.addEventListener('mousedown', e => { const b = e.target.closest('.spin .ud b'); if (!b || e.button !== 0) return; e.preventDefault(); const i = b.closest('.spin').querySelector('input'); if (i) (i.closest('.szin') ? szStep : spinStep)(i, +b.dataset.step); });
document.addEventListener('keydown', e => {
  const i = e.target; if (!i.closest || !i.closest('.spin') || i.tagName !== 'INPUT') return;
  if (i.closest('.szin') && (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey)) return;   // (Ctrl+arrows in a size box nudge the tile)
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); (i.closest('.szin') ? szStep : spinStep)(i, e.key === 'ArrowUp' ? 1 : -1); }
}, true);
// the edit panel's size boxes (Settings' arrows on them): to the next or the last size its list has, the greyed ones
// skipped; each step goes in as a typed number
function szStep(i, d) {
  if (i.disabled) return;
  const t = parseFloat(i.value), nx = (list, cur) => d > 0 ? list.find(x => x > cur + 0.05) : [...list].reverse().find(x => x < cur - 0.05);
  let n = null;
  if (i.dataset.sz === 'f') { if (!isFinite(t)) return; const off = sel ? cfOff(sel) : () => false, x = nx(PCTS.filter(x => !off(x)), t); if (x != null) n = Math.round(x * 10) / 10; }
  else if (i.dataset.sz === 'h') { const x = nx(RQ, isFinite(t) ? t : 1); if (x != null) n = x; }
  else if (i.dataset.cw) { const lo = +i.dataset.lo || 1, hi = +i.dataset.hi || 12, cur = isFinite(t) ? t : parseFloat(i.dataset.now), x = nx([3, 4, 6, 8, 9].filter(w => w >= lo && w <= hi).map(w => w * 100 / 12), isFinite(cur) ? cur : 50); if (x != null) n = Math.round(x * 100) / 100; }   // (from Auto: from the width it is drawn at)
  else if (i.dataset.csz === 'f') { const x = nx(PCTS, isFinite(t) ? t : 100); if (x != null) n = Math.round(x * 10) / 10; }
  else if (i.dataset.csz === 'h') { const x = nx([1, 1.5, 2], isFinite(t) ? t : 1); if (x != null) n = x; }
  if (n == null) return;
  i.value = n; i.dispatchEvent(new Event('change', { bubbles: true }));
}
// the period slider of Sessions and Warning history: its periods on the left of the bar, the game or cell list on the
// right (a window of any length within one: the chart's, range selector B)
function perSlider(ps, on) {
  if (ps.length < 2) return '';   // (one period, kept fewer than 7 days: no switch, the list alone)
  return '<span class="gx-pl"><span class="seg seg3 gx-per" role="group" aria-label="Period"><i class="ind"></i>' + ps.map(q => '<button data-p="' + q + '"' + (q === on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + (q === 'all' ? 'All' : q + ' days') + '</button>').join('') + '</span></span>';
}
const perPick = p => p === 'all' ? p : +p;
// the dates under a period's chart, [place in %, words]; on a narrow phone only the ones that stand clear of each other, today last
let lcxT = 0; if (!PHONE) addEventListener('resize', () => { clearTimeout(lcxT); lcxT = setTimeout(() => { if (GX.open && gmodal.classList.contains('open')) gxSum(gxAll); if (WX.open && wmodal.classList.contains('open')) wxSum(); }, 120); });   // (a window made narrower: they are chosen again)
function lcxTicks(l, end) { const gap = NAR() && l.length > 7 ? 17 : 0; let h = '', at = -99; for (const [x, t] of l) if (t && x >= -0.01 && x <= 100.01 && x - at >= (gap || (t.length > 3 ? 3300 / (Math.min(innerWidth, 1064) - 270) : 0)) && !(end && x > (gap ? 80 : l.length > 45 ? innerWidth < 1000 ? 100 - 5000 / (innerWidth - 270) : 94.5 : 100))) { h += (NAR() && x < 6 ? '<span class="s">' : '<span style="left:' + x + '%">') + t + '</span>'; at = x; } return h + (end ? '<span class="e">today</span>' : ''); }
function gxPeriods() { const K = feed.gameDays || Infinity, o = [7, 30, 90].filter(q => q < K); o.push(K === Infinity ? 'all' : K); return o; }
function gxSumOpen(all) {
  const ps = gxPeriods(); if (!ps.includes(GX.period)) GX.period = ps.includes(7) ? 7 : ps[0];
  const games = all.filter(x => !x.custom), mine = GX.game ? games.filter(x => x.game === GX.game) : games;   // (games', like the week's)
  const P = GX.period, td = new Date(), f0 = mine.length ? new Date(Math.min(...mine.map(x => x.start)) * 1000) : td;   // (All with a game picked: from its first session)
  const a = P === 'all' ? gxMid(f0.getFullYear(), f0.getMonth(), f0.getDate()) : gxMid(td.getFullYear(), td.getMonth(), td.getDate() - (P - 1));
  const a0 = new Date(a * 1000), nd = Math.max(1, Math.round((gxMid(td.getFullYear(), td.getMonth(), td.getDate() + 1) - a) / 86400));
  const rec = mine.filter(x => x.end > a);
  const days = [];
  for (let i = 0; i < nd; i++) { const s = gxMid(a0.getFullYear(), a0.getMonth(), a0.getDate() + i), e = gxMid(a0.getFullYear(), a0.getMonth(), a0.getDate() + i + 1); days.push([rec.reduce((p, x) => p + gxPlayIn(x, s, e), 0), new Date(s * 1000)]); }
  // the window (B): its points (days, weeks past 120 days) and its time; the table is the window's
  const n0 = nd > 120 ? Math.ceil(nd / 7) : nd, per7 = nd > 120 ? 7 : 1;
  { const k = GX.period + '|' + a + '|' + n0; if (GX.wkey !== k) { GX.W.reset(); GX.wkey = k; } }
  GX.wn = n0;
  const tAt = f => { const k = f * n0, i = Math.min(n0 - 1, Math.floor(k)), d0 = i * per7, len = Math.min(per7, nd - d0), s0 = gxMid(a0.getFullYear(), a0.getMonth(), a0.getDate() + d0), s1 = gxMid(a0.getFullYear(), a0.getMonth(), a0.getDate() + d0 + len); return s0 + (k - i) * (s1 - s0); };   // (between midnights: a 23 or 25 hour day keeps its end)
  const wa = GX.W.a, wb = GX.W.b, ws = tAt(wa), we = tAt(wb); GX.ws = ws; GX.we = we;
  const per = Object.create(null);
  for (const x of games) { if (x.end <= ws || x.start >= we) continue; const o = per[x.game] || (per[x.game] = { t: 0, n: 0, fs: 0, fn: 0, last: 0 }); o.t += gxPlayIn(x, ws, we); o.n++; if (x.fps > 0) { o.fs += x.fps; o.fn++; } o.last = Math.max(o.last, Math.min(x.end, we)); }
  // the games in the order of the column picked: most played first until then; a game with no fps
  // last, whichever way
  const sv = { game: k => k.toLowerCase(), t: k => per[k].t, share: k => per[k].t, n: k => per[k].n, avg: k => per[k].t / per[k].n, fps: k => per[k].fn ? per[k].fs / per[k].fn : null, last: k => per[k].last }[GX.sort.k] || (k => per[k].t);
  const names = sumHold(GX, Object.keys(per).sort((p, q) => { const a = sv(p), b = sv(q); if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1; return (a < b ? -1 : a > b ? 1 : 0) * GX.sort.d || per[q].t - per[p].t; }));
  // the games to pick from: every game in the log, most played first
  let menu = '';
  if (GX.menu) {
    const allG = Object.create(null); for (const x of games) allG[x.game] = (allG[x.game] || 0) + gxPlay(x);
    const gl = Object.keys(allG).sort((p, q) => allG[q] - allG[p]);
    menu = '<div class="smenu gx-menu"><button data-game=""' + (GX.game ? '' : ' class="on"') + '>All Games<small>' + gl.length + (gl.length === 1 ? ' game' : ' games') + '</small></button><div class="gx-msep"></div>' +
      gl.map(k => '<button data-game="' + esc(k) + '"' + (k === GX.game ? ' class="on"' : '') + '>' + esc(k) + '<small>' + durTxt(allG[k]) + '</small></button>').join('') + '</div>';
  }
  // (the game list and the periods, a pill that glides to the one picked, like the view tabs; nothing the row above
  // already says: no title, no totals)
  const head = perSlider(ps, GX.period) + fltSw('g') +
    '<span class="gx-ddw"><button class="gx-dd' + (GX.menu ? ' on' : '') + '" title="Show one game" aria-haspopup="true" aria-expanded="' + !!GX.menu + '">' + (GX.game ? esc(GX.game) : 'All Games') + GX_CHEV + '</button>' + menu + '</span>';   // (the periods on the left, the game list on the right)
  let h = '';
  // the chart: hours played a day (a week past 120 days) as a line, like a session's fps; the average dashed, hours on
  // the left; the pointer on it reads a day out (gxLcHover). Labels: the days of a week, Mondays, or the months
  let pts = days.map(([t, d]) => ({ t, d, w: 0 }));
  if (nd > 120) { pts = []; for (let i = 0; i < nd; i += 7) pts.push({ t: days.slice(i, i + 7).reduce((p, d) => p + d[0], 0), d: days[i][1], w: Math.min(7, nd - i) }); }
  for (const o of pts) { const s = o.d.getTime() / 1000, e = gxMid(o.d.getFullYear(), o.d.getMonth(), o.d.getDate() + (o.w || 1)); o.n = rec.filter(x => gxPlayIn(x, s, e) > 0).length; }
  const n = pts.length, j0 = Math.max(0, Math.floor(wa * n + 1e-9)), j1 = Math.min(n - 1, Math.ceil(wb * n - 1e-9) - 1), vis = pts.slice(j0, j1 + 1), nv = vis.length;
  const H = 120, ymT = Math.max(2, Math.ceil(Math.max(...vis.map(o => o.t)) / 3600 / 2) * 2) * 3600, ymax = sumYm(GX, GX.wkey, ymT, () => { if (GX.open) gxSum(gxAll, true); }), Y = v => +(H - v / ymax * H).toFixed(1), X = i => +(((i + 0.5) / n - wa) / (wb - wa) * 100).toFixed(3);
  const avg = vis.reduce((p, o) => p + o.t, 0) / Math.max(1, nv), line = pts.map((o, i) => X(i) + ',' + Y(o.t)).join(' ');
  gxLc = { pts, n, Y, wa, wb };
  h += '<div class="gx-lc"><div class="gx-lcg"><div class="gx-lcy" style="height:' + H + 'px">' + [0, ymT / 2, ymT].map((v, i) => '<span style="top:' + (H - i * H / 2) + 'px">' + (v / 3600) + 'h</span>').join('') + '</div>' +
    '<div class="gx-lcp gx-hz" style="height:' + H + 'px"><div class="gx-lcclip"><svg viewBox="0 0 100 ' + H + '" preserveAspectRatio="none" style="height:' + H + 'px">' +
    [0, ymax / 2, ymax].map(v => '<line class="g" x1="0" x2="100" y1="' + Y(v) + '" y2="' + Y(v) + '"/>').join('') +
    (avg ? '<line class="av" x1="0" x2="100" y1="' + Y(avg) + '" y2="' + Y(avg) + '"/>' : '') +
    '<polygon points="' + X(0) + ',' + H + ' ' + line + ' ' + X(n - 1) + ',' + H + '"/><polyline points="' + line + '"/></svg></div>' +
    (nv <= 7 ? vis.map((o, k) => { const x = X(j0 + k); return x < -0.01 || x > 100.01 ? '' : '<i class="gx-lcd" style="left:' + x + '%;top:' + Y(o.t) + 'px"></i>'; }).join('') : '') +
    (avg ? '<span class="gx-lca" style="top:' + Y(avg) + 'px">avg ' + durTxt(avg) + (nd > 120 ? '/wk' : '') + '</span>' : '') +
    '<div class="gx-gd"></div><div class="gx-dot fp"></div><div class="gx-tip"></div></div><span></span></div>';
  const end = wb > 0.999 && nv > 7 && !pts[n - 1].w, xl = (o, i) => nv <= 7 ? GX_WD[o.d.getDay()].slice(0, 3) : o.w ? (o.d.getDate() <= 7 && (!end || i < j1 - 1) ? GX_MON[o.d.getMonth()] : '') : (o.d.getDay() === 1 && (!end || i < j1 - 3) ? o.d.getDate() + ' ' + GX_MON[o.d.getMonth()] : '');
  h += '<div class="gx-lcg"><span></span><div class="gx-lcx">' + lcxTicks(vis.map((o, k) => [X(j0 + k), xl(o, j0 + k)]), end) + '</div><span></span></div>' +
    '<div class="gx-lcg"><span></span>' + winBarHtml(winBarParts(GX.W, a * 1000, tAt(1) * 1000, d => dMon(d), 'today', f => tAt(f) * 1000), winDrag && winDrag.W === GX.W && winDrag.kind !== 'pan') + '<span></span></div></div>';
  // each game's part of the window; a row picks that game (again: all games)
  const sum = names.reduce((p, k) => p + per[k].t, 0) || 1, ago = u => { const k = Math.round((gxMid(td.getFullYear(), td.getMonth(), td.getDate()) - gxMid(new Date(u * 1000).getFullYear(), new Date(u * 1000).getMonth(), new Date(u * 1000).getDate())) / 86400); return k <= 0 ? 'today' : k === 1 ? 'yesterday' : k + ' days ago'; };
  const sh = (k, t, r) => '<span class="gx-sk' + (r ? ' gx-r' : '') + (GX.sort.k === k ? ' on' : '') + '" data-sort="' + k + '" tabindex="0" role="columnheader" aria-sort="' + (GX.sort.k === k ? (GX.sort.d > 0 ? 'ascending' : 'descending') : 'none') + '">' + t + (GX.sort.k === k ? '<svg viewBox="0 0 10 10"><path d="' + (GX.sort.d > 0 ? 'M2 6.5l3-3 3 3' : 'M2 3.5l3 3 3-3') + '"/></svg>' : '') + '</span>';
  if (!names.length) h += '<div class="wempty">Nothing played from ' + dMon(new Date(ws * 1000)) + ' to ' + dMon(new Date(we * 1000 - 1)) + (GX.game ? ' in ' + esc(GX.game) : '') + '.</div>';
  if (names.length) h += '<div class="gx-gtab"><div class="gx-gh">' + sh('game', 'game') + sh('share', 'share of the time') + sh('t', 'played', 1) + sh('n', 'sessions', 1) + sh('avg', 'average', 1) + sh('fps', 'fps', 1) + sh('last', 'last played', 1) + '</div>' +
    names.map(k => { const o = per[k]; return '<div class="gx-gr' + (k === GX.game ? ' on' : '') + '" data-game="' + esc(k) + '" tabindex="0" role="button" aria-pressed="' + (k === GX.game) + '"><span class="gx-gnm">' + esc(k) + '</span><span class="gx-gbar"><span style="width:' + (o.t / sum * 100).toFixed(1) + '%"></span></span><span class="gx-r">' + durTxt(o.t) + '</span><span class="gx-r">' + o.n + '</span><span class="gx-r">' + durTxt(o.t / o.n) + '</span><span class="gx-r">' + (o.fn ? Math.round(o.fs / o.fn) : '--') + '</span><span class="gx-r gx-ago">' + ago(o.last) + '</span></div>'; }).join('') + '</div>';
  return { head, body: h };
}
// the week's numbers and strip (gsum), or the bar opened
function gxSum(ss, live) {
  // the week: today and the 6 days before, from the first bar's midnight, as the strip draws them
  const days = [], td = new Date();
  for (let i = 6; i >= 0; i--) days.push(new Date(td.getFullYear(), td.getMonth(), td.getDate() - i));
  const now = Date.now() / 1000, week = days[0].getTime() / 1000, recent = ss.filter(x => x.end > week && !x.custom), per = Object.create(null);   // (the week's numbers are games', the part of each played in it)
  for (const x of recent) per[x.game] = (per[x.game] || 0) + gxPlayIn(x, week, Infinity);
  const top = Object.keys(per).sort((a, b) => per[b] - per[a])[0];
  const total = recent.reduce((p, x) => p + gxPlayIn(x, week, Infinity), 0);
  // the week strip: minutes played on each of the last 7 days, today last
  let wk = '';
  const dayMins = days.map(d => { const a = d.getTime() / 1000, e = gxMid(d.getFullYear(), d.getMonth(), d.getDate() + 1); return recent.reduce((p, x) => p + gxPlayIn(x, a, e) / 60, 0); });
  const peak = Math.max(60, ...dayMins);
  days.forEach((d, i) => { const v = dayMins[i]; wk += '<span class="gx-wd' + (i === 6 ? ' today' : '') + '" title="' + (v ? durTxt(v * 60) : 'nothing') + '"><i' + (v ? '' : ' class="z"') + ' style="height:' + (v ? Math.max(3, Math.round(v / peak * 22)) : 2) + 'px;--v:' + (v / peak).toFixed(3) + '"></i><em>' + GX_WD[d.getDay()][0].toUpperCase() + '</em></span>'; });
  const has = ss.some(x => !x.custom); if (!has) GX.open = false;
  const gs = $('gsum');
  if (!has) { sumGone(gs); return; }
  // the bar: its row (the week, as it always shows) and under it what opens, like a session's details. Both stay in
  // place: opening, shutting and a pick move them instead of drawing them anew
  let box = gs.querySelector(':scope > .gx-sum');
  if (!box) {
    gs.innerHTML = '<div class="gx-sum"><div class="gx-srow" tabindex="0" role="button" aria-expanded="false"></div><div class="gx-sdet"><div><div class="gx-sdin"><div class="gx-xh"></div><div class="gx-xb"></div></div></div></div></div>';
    box = gs.firstChild; if (!flipHold && gmodal.classList.contains('open')) tkFadeIn(box, 240);   // (what is in gsum, not gsum: the popup's grow has that one's opacity)
  }
  const row = GX_CHEV + '<div class="gx-sumtxt">' +
    '<div class="gx-stat"><em>last 7 days</em><b>' + recent.length + '<small>' + (recent.length === 1 ? 'session' : 'sessions') + '</small></b></div>' +
    '<div class="gx-stat"><em>played</em><b>' + (total ? durTxt(total) : '0m') + '</b></div>' +
    (top ? '<div class="gx-stat"><em>most played</em><b>' + esc(top) + '<small>' + durTxt(per[top]) + '</small></b></div>' : '') +
    '</div><div class="gx-week">' + wk + '</div>';
  // (written only when they changed, and the live row's updates wait while text in them is picked)
  const sl = live && getSelection(), held = sl && sl.rangeCount && !sl.isCollapsed && sl.getRangeAt(0).intersectsNode(gs);
  const rw = box.firstChild;   // (no hover text)
  if (rw._h !== row && !held) { rw.innerHTML = row; rw._h = row; }
  // (a live update waits while the pointer is on what opened, the focus is in the bar or its game list is open: a
  // read-out, a row in focus or the list's scroll would go with the redraw; the next update after)
  const busy = live && (GX.menu || gs.contains(document.activeElement) || !!gs.querySelector(PHONE ? '.gx-lcp.hv' : '.gx-sdet:hover'));   // (a phone keeps :hover on what was tapped last)
  sumOpenDraw(box, GX, () => gxSumOpen(ss), live, held || busy);
}
// (a bar with nothing left to sum up: a copy of it fades out where it stood, also when the popup, shorter now, scrolls
// up: that is known once the list under it is drawn, before the next frame. Not there until then: its height would
// hold the scroll, and the list jump as it goes)
function sumGone(gs) {
  if (!gs.firstChild) return;
  const c = gs.closest('.mcard'), y0 = c.scrollTop, g = !flipHold && gs.closest('.modal').classList.contains('open') ? tkLeave(gs.firstChild) : null; gs.innerHTML = ''; if (!g) return;
  for (const e of g.querySelectorAll('*')) { for (const d of Object.keys(e.dataset)) delete e.dataset[d]; if (e.matches('.gx-lcd')) e.style.animation = 'none'; }
  g.style.display = 'none'; requestAnimationFrame(() => { g.style.top = parseFloat(g.style.top) + c.scrollTop - y0 + 'px'; g.style.display = ''; });
}
// a summary bar's open part (Sessions' and Warnings'), drawn unless skip (text picked in it, or busy), then the bar
// opened or shut to match st.open. st: GX or WX; mkO: its open part, { head, body }
function sumOpenDraw(box, st, mkO, live, skip) {
  if (st.open && !skip) {
    const o = mkO(), hd = box.querySelector('.gx-xh'), bd = box.querySelector('.gx-xb'), det = box.querySelector('.gx-sdet');
    const mv = box.classList.contains('open') && motionMode() !== 'off', slide = st.slide && mv ? st.slide : 0;   // (a pick in the open bar)
    if (hd._h !== o.head) {
      // (in place, so the periods' words and the button's arrow cross over by themselves. The period's pill glides from
      // where it is seen to the one picked, on its way too)
      const i0 = hd.querySelector('.gx-per .ind'), is = i0 && getComputedStyle(i0), was = i0 && mv && (slide || i0.getAnimations().length) ? { x: is.transform, w: is.width } : null;
      let op = 0; for (const g of hd.querySelectorAll('.gx-menu[aria-hidden]')) { op = +getComputedStyle(g).opacity; g.remove(); }   // (a list still fading out: opened again, it comes back from there)
      const om = hd.querySelector('.gx-menu'), st0 = om ? om.scrollTop : 0, d0 = hd.querySelector('.gx-dd'), w0 = mv && d0 ? d0.offsetWidth : 0, t0 = d0 ? d0.textContent : '';
      const tp = document.createElement('template'); tp.innerHTML = o.head; sumKids(hd, tp.content); hd._h = o.head;
      gxPill(hd, was);   // (first: the patch took the pill's place off it)
      if (mv) sumHead(hd, om, st0, op, w0, t0);
    }
    if (bd._h !== o.body) {
      const h0 = slide ? det.offsetHeight : 0;
      const sp = slide && tkSpot(bd), og = sp && document.createElement('div'); if (og) { og.className = 'gx-xb'; og.setAttribute('aria-hidden', 'true'); og.style.cssText = sp.css; og.append(...bd.childNodes); }   // (what was there goes to the other side, listOld)
      if (slide) bd.innerHTML = o.body; else sumPatch(bd, o.body, box.classList.contains('open') && motionMode() !== 'off' && (!live || motionOn()));   // (the window dragged, a sort, a live update: in place; a live one moves in Full only)
      bd._h = o.body;
      if (slide) {
        // (like Tiles to Overview: the new numbers come in from the side of the pick; the bar eases to their height)
        const e = EASE, h1 = det.offsetHeight;
        bd.animate([{ transform: 'translateX(' + (slide * 3) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: e, delay: LIST_IN, fill: 'backwards' }); if (og) { sp.p.append(og); tkOut(og, 0, -slide * 14); }
        if (Math.abs(h1 - h0) > 1) det.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 300, easing: e });
      }
    }
  }
  // (shutting keeps what it showed, so it folds away instead of vanishing; the open state goes on once the details
  // are in, so they unfold from nothing)
  if (box.classList.contains('open') !== st.open) { if (st.open) void box.offsetHeight; box.classList.toggle('open', st.open); }
  { const s = box.querySelector('.gx-srow'); if (s) s.setAttribute('aria-expanded', st.open); }
}
// the open bar's header drawn again: its game or cell list comes in from its button and fades out as every list does
// (om: the one that was open, at st0), and a button with another name eases to that name's width, Filter list beside it
// riding along, its words fading in
function sumHead(hd, om, st0, op, w0, t0) {
  const dd = hd.querySelector('.gx-dd'), m = hd.querySelector('.gx-menu'); if (!dd) return;
  if (m && !om) { m.style.transformOrigin = 'top right'; m.animate([{ opacity: op, transform: op ? 'none' : 'scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' }); }
  else if (om && !m) { om.setAttribute('aria-hidden', 'true'); dd.parentNode.append(om); om.scrollTop = st0; tkOut(om, -4); }
  if (!w0 || dd.textContent === t0) return;
  const cv = dd.querySelector('.gx-chev'); for (const e of [dd, cv]) for (const a of e.getAnimations()) if (a.id === 'ddw') a.cancel();
  const w1 = dd.offsetWidth, o = { duration: 300, easing: EASE, id: 'ddw' };
  if (Math.abs(w1 - w0) >= 1) { dd.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], o); cv.animate([{ translate: (w0 - w1) + 'px' }, { translate: '0px' }], o); }   // (its arrow stays at its right edge: it stands after the words, which are the new ones already)
  dd.animate([{ color: getComputedStyle(dd).color.replace(/^rgb\((.*)\)$/, 'rgba($1, 0.35)') }, {}], { duration: 180, easing: EASE });   // (the words only: its box stays)
}
// the period pill under the picked period: moved at once (a new bar), or from where it was (a pick)
function gxPill(hd, was) {
  const ind = hd.querySelector('.gx-per .ind'), b = hd.querySelector('.gx-per button.on'); if (!ind || !b) return;
  const to = () => pillPut(ind, b);
  ind.classList.add('still');
  if (was && was.w) { ind.style.transform = was.x; ind.style.width = was.w; void ind.offsetWidth; ind.classList.remove('still'); to(); }
  else { to(); void ind.offsetWidth; ind.classList.remove('still'); }
}
// the bar opened or shut, a period, a game: the summary drawn again; a game picked (or dropped) draws the list too,
// and a pick slides in from its side (a later period or game from the right, an earlier one from the left)
function gxSet(o) {
  const g = GX.game, p0 = GX.period, was = GX.open, s0 = GX.sort; Object.assign(GX, o); if (!GX.open) { GX.game = null; GX.menu = false; }
  if (was && GX.open) {
    const ps = gxPeriods(), order = gxGameOrder();
    GX.slide = GX.period !== p0 ? Math.sign(ps.indexOf(GX.period) - ps.indexOf(p0)) || 1 : GX.game !== g ? Math.sign(order.indexOf(GX.game) - order.indexOf(g)) || 1 : null;
  }
  // (the focus stays on what was picked: the redraw makes new buttons, the keyboard carries on from the same one)
  const ae = document.activeElement, gs = $('gsum'), q = !ae || !gs.contains(ae) ? null : ae.matches('.gx-per button') ? '.gx-per button[data-p="' + ae.dataset.p + '"]'
    : ae.matches('.gx-gr') ? '.gx-gr[data-game="' + CSS.escape(ae.dataset.game) + '"]' : ae.matches('.gx-dd, .gx-menu button') ? '.gx-dd' : ae.matches('.gx-srow') ? '.gx-srow' : ae.matches('.gx-sk') ? '.gx-sk[data-sort="' + ae.dataset.sort + '"]' : null;
  const old = listOld($('glist')), edge = cardTurn($('glist').closest('.mcard'));
  try {
    flipHold++;
    if (GX.game !== g || (S.listFilt.g && (GX.open !== was || GX.period !== p0))) {   // (Filter list on: a period or the bar shut changes the list too)
      renderGames(gxText, $('glist').querySelector('.gx-sess') ? gxOpen() : undefined);
      if (GX.slide && motionMode() !== 'off') $('glist').animate([{ transform: 'translateX(' + (GX.slide * 3) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE, delay: LIST_IN, fill: 'backwards' });
      else if (GX.open !== was && motionMode() !== 'off') $('glist').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: SUM_E, delay: LIST_IN, fill: 'backwards' });   // (the bar shut with a game picked: all games again, faded in)
      edge(); old(GX.slide);
    } else {
      const at = o.sort && motionMode() !== 'off' ? gxRowTops() : null;   // (a column picked: the rows glide to their new places)
      gxSum(gxAll);
      if (at) gxRowGlide(at, o.sort.k === s0.k && o.sort.d !== s0.d, s0.k);
    }
  } finally { flipHold--; GX.slide = null; }
  const n = q && gs.querySelector(q); if (n && n !== document.activeElement) n.focus({ preventScroll: true });
}
// the game table sorted again: each game's row glides from where it
// was to its new place, and the arrow of a column picked again turns over; another column's fades in, and a word on the
// right, which the arrow (8 px and its 5 px margin) moves over, slides there. Motion off: it just changes. (k0: the
// column until now)
function gxRowTops() { const m = new Map(); for (const r of $('gsum').querySelectorAll('.gx-gr:not(.gx-out)')) m.set(r.dataset.game, r.getBoundingClientRect().top); return m; }
function gxRowGlide(at, flip, k0) {
  for (const r of $('gsum').querySelectorAll('.gx-gr:not(.gx-out)')) {
    const t0 = at.get(r.dataset.game); if (t0 === undefined) continue;
    const dy = t0 - r.getBoundingClientRect().top; if (Math.abs(dy) >= 1) rowGlide(r, dy);   // (sumPatch already glides them: then nothing is left to move)
  }
  const sk = k => $('gsum').querySelector('.gx-sk[data-sort="' + k + '"]'), on = sk(GX.sort.k), a = on && on.querySelector('svg'); if (!a) return;
  if (flip) { a.animate([{ transform: 'rotate(180deg)' }, { transform: 'none' }], { duration: 240, easing: SUM_E }); return; }
  if (k0 === GX.sort.k) return;
  tkFadeIn(a, 200);
  for (const [h, d] of [[on, 13], [sk(k0), -13]]) {
    if (!h || !h.classList.contains('gx-r')) continue;
    const x = new DOMMatrix(getComputedStyle(h).transform).m41 + d; for (const g of h.getAnimations()) if (g.id === 'skx') g.cancel();   // (from where it is seen, on its way too)
    h.animate([{ transform: 'translateX(' + x.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 200, easing: EASE, id: 'skx' });
  }
}
function rowGlide(r, dy) {
  const k = [{ transform: 'translateY(' + dy.toFixed(1) + 'px)' }, { transform: 'none' }]; if (dy < 0) k.splice(1, 0, { opacity: 0.25, offset: 0.4 });   // (one going down fades as it passes: the one going up reads over it)
  r.animate(k, { duration: 340, easing: SUM_E, id: 'glide' });
}
// the open bar's body drawn again in place, not anew, so its parts move instead of snapping in:
// the chart and the other parts as before, the table kept. Its rows go by their game (a cell in Warning history): one
// that comes grows in, one that goes folds away (and opens again from where it is if it comes back first), one that
// changes place glides there as a sort does, its numbers change in place and its share bar eases to its width. The
// table itself, or the "nothing played" line, grows in and folds away the same. anim false (motion off, the bar shut):
// drawn anew at once
const SUM_E = EASE, SUM_FOLD = ['height', 'minHeight', 'marginTop', 'paddingTop', 'paddingBottom', 'opacity'];
// the table's order while its window is dragged or gliding: as it was (a new row after them), so a row whose share keeps
// crossing another's doesn't flip places on every move (each move would start a new glide to a place already gone);
// let go, the sorted order
function sumHold(X, names) {
  const moving = (winDrag && winDrag.W === X.W) || !!X.W.raf;
  if (moving && X.ord) { const pos = new Map(X.ord.map((k, i) => [k, i])); names = names.slice().sort((p, q) => (pos.has(p) ? pos.get(p) : 1e9) - (pos.has(q) ? pos.get(q) : 1e9)); }
  X.ord = names; return names;
}
function sumPatch(bd, html, anim) {
  if (!anim || !bd.firstElementChild) { bd.innerHTML = html; return; }
  const tp = document.createElement('template'); tp.innerHTML = html;
  const kind = e => e.className.split(' ')[0], olds = [...bd.children], used = new Set();
  let at = null;
  for (const n of [...tp.content.children]) {
    const o = olds.find(e => !used.has(e) && kind(e) === kind(n)); let el = n;
    if (o) {
      used.add(o); el = o;
      const out = o.classList.contains('gx-out');
      if (o.classList.contains('gx-gtab')) sumRows(o, n); else if (o.innerHTML !== n.innerHTML) sumKids(o, n);
      if (out) { o.classList.remove('gx-out'); sumFold(o, true); }
    }
    if (at ? at.nextElementSibling !== el : bd.firstElementChild !== el) { if (at) at.after(el); else bd.prepend(el); }
    if (!o) sumFold(el, true);
    at = el;
  }
  for (const o of olds) if (!used.has(o) && !o.classList.contains('gx-out')) { o.classList.add('gx-out'); sumFold(o, false); }
}
// a part or a row growing in from nothing (inn) or folding away into nothing (then gone); from where it is when it was
// already on its way
function sumFold(el, inn) {
  const st = () => { const cs = getComputedStyle(el), o = {}; for (const k of SUM_FOLD) o[k] = cs[k]; return o; };
  const run = el.getAnimations().filter(a => a.id === 'fold'), now = run.length ? st() : null;
  run.forEach(a => a.cancel());
  const full = st(), zero = { height: '0px', minHeight: '0px', marginTop: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 };
  el.style.overflow = 'hidden';
  const a = el.animate([now || (inn ? zero : full), inn ? full : zero], { duration: 260, easing: SUM_E, id: 'fold' });
  a.onfinish = () => { if (inn) el.style.overflow = ''; else el.remove(); };
}
function sumRows(ot, nt) {
  const key = r => r.dataset.game !== undefined ? r.dataset.game : r.dataset.cell;
  const oh = ot.querySelector(':scope > .gx-gh'), nh = nt.querySelector(':scope > .gx-gh');
  if (oh && nh && oh.innerHTML !== nh.innerHTML) sumKids(oh, nh);   // (the same headings: their words' colours cross over)
  const was = [...ot.querySelectorAll(':scope > .gx-gr')], by = new Map(), tops = new Map();
  for (const r of was) { by.set(key(r), r); if (!r.classList.contains('gx-out')) tops.set(r, r.getBoundingClientRect().top); }   // (where they are seen, mid-glide too)
  for (const r of was) for (const a of r.getAnimations()) if (a.id === 'glide') a.cancel();
  const order = [], fresh = [];
  for (const n of [...nt.querySelectorAll(':scope > .gx-gr')]) {
    let r = by.get(key(n));
    if (r) { const out = r.classList.contains('gx-out'); sumRow(r, n); if (out) sumFold(r, true); } else { r = n; fresh.push(r); }
    order.push(r);
  }
  // in the new order; one that goes stays after the row it was after, as it folds
  const keep = new Set(order), going = was.filter(r => !keep.has(r)), prev = new Map(was.map((r, i) => [r, was[i - 1] || null]));
  let at = oh;
  for (const r of order) { if (at ? at.nextElementSibling !== r : ot.firstElementChild !== r) { if (at) at.after(r); else ot.prepend(r); } at = r; }
  for (const r of going) { const p = prev.get(r); if (p && p.parentNode === ot) p.after(r); else if (oh) oh.after(r); else ot.prepend(r); }
  for (const r of fresh) sumFold(r, true);
  for (const r of going) if (!r.classList.contains('gx-out')) { r.classList.add('gx-out'); sumFold(r, false); }
  for (const r of order) { const t0 = tops.get(r); if (t0 === undefined) continue; const dy = t0 - r.getBoundingClientRect().top; if (Math.abs(dy) >= 1) rowGlide(r, dy); }
}
// (a part drawn again node by node: what is still there stays the same element, so its own transitions run, as the
// range bar's grab highlight, and the chart's dots fade in only as they come)
function sumKids(o, n) {
  const oc = [...o.childNodes], nc = [...n.childNodes];
  nc.forEach((c, i) => { if (i < oc.length) sumMorph(oc[i], c); else o.appendChild(c); });
  for (let i = nc.length; i < oc.length; i++) oc[i].remove();
}
function sumMorph(o, n) {
  if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.nodeType !== 1 && o.nodeType !== 3)) { o.replaceWith(n); return; }
  if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
  for (const a of [...n.attributes]) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  if (o.innerHTML !== n.innerHTML) sumKids(o, n);
}
// (a period chart's top eases to its new one as a tall day comes into the window or leaves it, with the window's own
// step; a new period, Minimal and Off: at once. The labels say the new top at once)
function sumYm(X, key, to, redraw) {
  if (!motionOn() || X.ymK !== key || !(X.ym > 0)) { cancelAnimationFrame(X.ymR); X.ymR = 0; X.ymT = 0; X.ymK = key; return X.ym = to; }
  if (X.ym === to) return to;
  const t = performance.now(), dt = X.ymT ? Math.min(64, t - X.ymT) : 1000 / 60; X.ymT = t;
  X.ym += (to - X.ym) * (1 - Math.pow(0.7, dt / 16.7));
  if (Math.abs(to - X.ym) < to * 0.003) { X.ym = to; X.ymT = 0; }
  else if (!X.ymR) X.ymR = requestAnimationFrame(() => { X.ymR = 0; redraw(); });
  return X.ym;
}
// (a list drawn again as the log changed: a move to the bin, a restore, an undo, a game starting. Its rows and
// day headers that stay glide from where they were; a new one fades in, one that went fades out where it stood, and on
// the PC the card eases to its new height (cardTurn). Full; Minimal only right after a click or a key, the change being
// the reply; Off, or a slide or a pick on its way (flipHold): at once)
let flipHold = 0, userAt = 0;
document.addEventListener('pointerdown', () => { userAt = performance.now(); }, true);
document.addEventListener('keydown', () => { userAt = performance.now(); }, true);
const listRowKey = el => el.dataset.k || (el.classList.contains('gx-day') ? 'd|' + (el.dataset.day || (el.firstElementChild ? el.firstElementChild.textContent : '')) : '');
function listTops(list) {
  const m = motionMode(); if (flipHold || m === 'off' || (m === 'minimal' && performance.now() - userAt > 2500) || !list.offsetParent) return null;
  const t0 = list.getBoundingClientRect().top, z = listScale(list), at = new Map();
  for (const el of list.querySelectorAll(':scope > .gx-sess, :scope > .gx-day')) { const k = listRowKey(el), r = el.getBoundingClientRect(); if (k) at.set(k, { y: (r.top - t0) / z, h: r.height, el }); }
  if (!at.size) return null;
  at.top = t0; at.pos = listPos(list); at.turn = cardTurn(list.closest('.mcard')); return at;
}
const listPos = list => list.offsetTop - list.closest('.mcard').scrollTop;   // (its place in the popup, whatever size the popup is drawn at)
const listScale = list => list.getBoundingClientRect().width / parseFloat(getComputedStyle(list).width) || 1;   // (the popup coming back up from under a question is still a little smaller; not offsetWidth: rounded, a row far down a long list would stand pixels off)
function listGlide(list, at) {
  if (!at) return;
  const t0 = list.getBoundingClientRect().top, vh = innerHeight, z = listScale(list), sh = at.pos - listPos(list), now = new Set();   // (sh: the list itself moved, its bar gone or its scroll cut short)
  for (const el of list.querySelectorAll(':scope > .gx-sess, :scope > .gx-day')) {
    const k = listRowKey(el), r = el.getBoundingClientRect(), o = k && at.get(k), dy = o ? o.y + sh - (r.top - t0) / z : 0, far = Math.abs(dy) >= vh;   // (far: from out of sight, or to it: it comes and goes as a new one)
    if (o && !far) now.add(k); if (!k || r.bottom < -200 || r.top > vh + 200) continue;   // (out of sight: nothing to see)
    if (!o || far) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: SUM_E }); continue; }
    if (Math.abs(dy) >= 1) el.animate([{ transform: 'translateY(' + dy.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 300, easing: SUM_E });
  }
  at.turn();   // (first: the card's old height is the room the rows that went fade in)
  listGone(list, [...at].filter(([k, o]) => !now.has(k) && at.top + o.y + o.h > 0 && at.top + o.y < vh).map(x => x[1]), sh);
  tkFadeIn(list.querySelector(':scope > .wempty'), 200);
}
// the rows that went, in sight: where they stood, in a box of their own beside the list (in the list they would count as
// its rows), and out with it
// (how the rows look as the list stands: their squares, A and B, the bin's room for Restore)
const listLook = list => ['picking', 'cqmode'].filter(k => list.classList.contains(k)).join(' ') + (list.closest('.modal').classList.contains('binning') ? ' binned' : '');
function listGone(list, gone, sh, x, pk) {
  if (!gone.length) return;
  const w = document.createElement('div'); w.className = 'gx-gone ' + (pk == null ? listLook(list) : pk); w.setAttribute('aria-hidden', 'true');
  w.style.cssText = 'position:absolute;height:0;left:' + list.offsetLeft + 'px;top:' + (list.offsetTop + sh).toFixed(1) + 'px;width:' + list.offsetWidth + 'px';
  for (const { el, y, c } of gone) {
    if (c != null) el.className = c;
    for (const k of ['data-g', 'data-k', 'data-day']) el.removeAttribute(k);
    el.classList.remove('stuck'); el.style.cssText += ';position:absolute;left:0;right:0;margin:0;top:' + y.toFixed(1) + 'px'; w.append(el);
  }
  // (never lower than the new list's end: it would hold the card's scroll, which jumped when the copy went. 10: what the bar's rise still adds to it)
  const c = list.closest('.mcard'), H = c.scrollHeight; c.append(w); if (c.scrollHeight > H - 10) Object.assign(w.style, { height: Math.max(0, H - 10 - w.offsetTop) + 'px', overflowY: 'clip' });
  for (const { el } of gone) for (const a of el.getAnimations()) a.cancel();   // (a glide on its way: y has it)
  tkOut(w, 0, x);
}
// a whole list about to be replaced (another game, the bin, a comparison): what is in sight of it now. What it gives
// back, called once the new list is in, lets the old one go as the new one comes from its side (dir: 1 the right, -1 the
// left, 0 in place); the new one waits LIST_IN, so the two are never read over each other
const LIST_IN = 60;
function listOld(list) {
  const c = list.closest('.mcard'); if (motionMode() === 'off' || !list.offsetParent || popFlying(c.closest('.modal'))) return () => {};
  const cr = c.getBoundingClientRect(), t0 = list.getBoundingClientRect().top, z = listScale(list), pos = listPos(list), pk = listLook(list), was = [];
  for (const el of list.children) { const r = el.getBoundingClientRect(); if (r.bottom < cr.top) continue; if (r.top > cr.bottom) break; was.push({ el, y: (r.top - t0) / z, c: el.className }); }   // (c: its marks, A and B, which the switch takes off it first)
  return dir => listGone(list, was.filter(o => !o.el.isConnected), pos - listPos(list), -(dir || 0) * 14, pk);
}
// the first rows in for the grey stand-in ones fade in, the ones in sight (skel: the grey ones stood there until now);
// drawn again while they do, they carry on. Each row, not the list: the popup's grow has the list's opacity
function listIn(list, skel) {
  const now = performance.now(); if (skel) list._in = now; else if (!(now - list._in < spdMs(240))) return;
  if (motionMode() === 'off') return;
  const c = list.closest('.mcard'), end = c.scrollTop + c.clientHeight;
  for (const el of list.children) { if (el.offsetTop > end) break; el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: EASE }).currentTime = now - list._in; }
}
// a row kept: what changed in it, in place (the share bar's width eases, deck.css)
function sumRow(r, n) {
  if (r.className !== n.className) r.className = n.className;
  for (const a of ['aria-pressed', 'tabindex', 'role']) if (r.getAttribute(a) !== n.getAttribute(a)) { if (n.hasAttribute(a)) r.setAttribute(a, n.getAttribute(a)); else r.removeAttribute(a); }
  const oc = r.children, nc = [...n.children];
  if (oc.length !== nc.length) { r.replaceChildren(...nc); return; }
  nc.forEach((c, i) => {
    const o = oc[i]; if (o.outerHTML === c.outerHTML) return;
    if (o.className === c.className && o.classList.contains('gx-gbar') && o.children.length === c.children.length) { [...c.children].forEach((s, j) => { if (o.children[j].style.cssText !== s.style.cssText) o.children[j].style.cssText = s.style.cssText; }); return; }
    o.replaceWith(c);
  });
}
// the games in the game list's order: all of them first, then the most played (a pick's side goes by it)
function gxGameOrder() { const t = Object.create(null); for (const x of gxAll) if (!x.custom) t[x.game] = (t[x.game] || 0) + gxPlay(x); return [null].concat(Object.keys(t).sort((p, q) => t[q] - t[p])); }
// (quick clicks, one after another: a word picked by the second one is not text picked, so no click is lost; text
// dragged over in the bar is, and holds it as it is)
const gxPicked = (e, el) => { const sl = getSelection(); return e.detail < 2 && sl && sl.rangeCount > 0 && !sl.isCollapsed && sl.getRangeAt(0).intersectsNode(el); };
$('gsum').addEventListener('mousedown', e => { if (e.detail > 1 && e.target.closest('.gx-srow')) e.preventDefault(); });
// Days' box: a number of days, kept within the days kept (anything else: as it was); Enter takes it too
$('glist').addEventListener('mousedown', e => { if (e.detail > 1 && e.target.closest('.gx-row')) e.preventDefault(); });
$('gsum').addEventListener('click', e => {
  const t = e.target, pk = gxPicked(e, $('gsum'));
  // (its row opens and shuts it, like a session's; what opened under it stays open under clicks)
  if (t.closest('.gx-srow')) { if (!pk) gxSet({ open: !GX.open }); return; }
  const mb = t.closest('.gx-menu button'); if (mb) { gxSet({ game: mb.dataset.game || null, menu: false }); return; }
  if (t.closest('[data-flt]')) { const had = document.activeElement === t.closest('[data-flt]'); S.listFilt.g = !S.listFilt.g; saveState(); gxSum(gxAll); renderGames(gxText, gxOpen()); fltBack(gmodal, had); return; }   // (its rows come, go and move up on their own: listGlide)
  if (t.closest('.gx-dd')) { gxSet({ menu: !GX.menu }); return; }
  const pb = t.closest('.gx-per button'); if (pb) { if (perPick(pb.dataset.p) === GX.period && !GX.W.whole()) GX.W.set(0, 1, true); else gxSet({ period: perPick(pb.dataset.p), menu: false }); return; }   // (the period again: all of it)
  const sk = t.closest('.gx-sk'); if (sk) { const k = sk.dataset.sort; gxSet({ sort: { k, d: GX.sort.k === k ? -GX.sort.d : k === 'game' ? 1 : -1 }, menu: false }); return; }   // (a column again: the other way)
  const gr = t.closest('.gx-gr'); if (gr && !pk) { gxSet({ game: GX.game === gr.dataset.game ? null : gr.dataset.game, menu: false }); return; }
  if (GX.menu) gxSet({ menu: false });
});
// the chart's read-out: the day (or week) under the pointer, its time and sessions, on the side that has room
function gxLcHover(pl, e) {
  const on = $('gsum').querySelector('.gx-lcp.hv');
  if (!pl || !gxLc || !gxLc.n) { if (on) on.classList.remove('hv'); return; }
  const L = gxLc, r = pl.getBoundingClientRect(), wa = L.wa || 0, wb = L.wb || 1, X = k => ((k + 0.5) / L.n - wa) / (wb - wa) * 100;
  let i = Math.max(0, Math.min(L.n - 1, Math.floor((wa + (e.clientX - r.left) / r.width * (wb - wa)) * L.n)));
  while (i < L.n - 1 && X(i) < -0.01) i++; while (i > 0 && X(i) > 100.01) i--;   // (the nearest day drawn, its middle in the window as its dot's)
  if (X(i) < -0.01 || X(i) > 100.01) { if (on) on.classList.remove('hv'); return; }
  const o = L.pts[i], x = X(i);
  pl.querySelector('.gx-gd').style.left = x + '%';
  const d = pl.querySelector('.gx-dot'); d.style.left = x + '%'; d.style.top = L.Y(o.t) + 'px';
  const tip = pl.querySelector('.gx-tip');
  tip.innerHTML = '<b>' + (o.w ? 'week of ' + o.d.getDate() + ' ' + GX_MON[o.d.getMonth()] : GX_WD[o.d.getDay()] + ' ' + o.d.getDate() + ' ' + GX_MON[o.d.getMonth()]) + '</b><span>' + (o.t ? durTxt(o.t) + ' played, ' + o.n + (o.n === 1 ? ' session' : ' sessions') : 'nothing played') + '</span>';
  const px = x / 100 * r.width, w = tip.offsetWidth;
  tip.style.left = (px + 14 + w > r.width ? px - 14 - w : px + 14) + 'px'; tip.style.top = '-6px';
  pl.classList.add('hv');
}
$('gsum').addEventListener('pointermove', e => gxLcHover(!winDrag && e.target.closest && e.target.closest('.gx-lcp'), e));
// the period charts' windows (B): the chart and the bar under it, in Sessions and in Warning history
for (const [id, X, plotSel] of [['gsum', GX, '.gx-lcp'], ['wsum', WX, '.wx-plot']]) {
  const box = $(id), on = v => box.classList.toggle('wdrag', v);
  winWire(box, e => { const pl = e.target.closest && e.target.closest(plotSel); return pl ? { W: X.W, geo: () => { const r = pl.getBoundingClientRect(); return [r.left, 0, r.width]; } } : null; },
    v => { on(v); if (v) { if (id === 'gsum') gxLcHover(null); else tipHide(); } if (!v) X.W.o.draw(); },   // (let go: drawn again, the rows to their sorted places)
    e => { const b = e.target.closest && e.target.closest('.mbar'); return b ? { W: X.W, el: b, on: v => { on(v); X.W.o.draw(); } } : null; });
}
$('gsum').addEventListener('pointerleave', () => gxLcHover(null));
$('gsum').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.gx-srow, .gx-gr, .gx-sk')) { e.preventDefault(); e.target.click(); } });
// (the game list shuts on a click anywhere else)
document.addEventListener('pointerdown', e => { if (GX.menu && !e.target.closest('#gsum')) gxSet({ menu: false }); });   // (inside the bar its own click does it)
const gxDayTot = same => same.n + (same.n === 1 ? ' session, ' : ' sessions, ') + durS(same.t);
function renderGames(text, keep) {
  // a session's name being typed stays through the redraw: its value, caret and focus, on the same session's field
  const nf = document.activeElement, nx = nf && nf.matches && nf.matches('#glist .gx-nm') ? gxSs[+nf.dataset.g] : null;
  const nk = nx ? { start: nx.start, game: nx.game, v: nf.value, a: nf.selectionStart, b: nf.selectionEnd, typed: nf.value !== nx.game || !!nf._nmKeep } : null;
  if (nx) nf._nmKeep = 0;   // (the old field goes: nothing saved from it on its way out)
  gxText = text || ''; gxLoaded = true; GX.got = performance.now(); renderRec();
  if (PK.g.mode === 'bin') return;   // (the bin on show: the list waits for Back)
  let ss = [];
  for (const line of (text || '').split(/\r?\n/)) {
    try { const x = line.trim() ? JSON.parse(line) : null; if (x && typeof x === 'object' && Number.isFinite(x.start) && Number.isFinite(x.end) && x.end >= x.start) { x._raw = line; ss.push(x); } } catch (e) { }   // (_raw: its line, for a move to the bin)
  }
  // (the session in progress: Now playing. A log line with its start is its earlier part while a merge's old line
  // waits to come out, or the line written at its end, which ends as late or later)
  if (gxNow) { const j = ss.findIndex(x => x.start === gxNow.start && x.game === gxNow.game); if (j < 0) ss.push(gxNow); else if (feed.game === gxNow.game && ss[j].end < gxNow.end) ss[j] = gxNow; }
  const keepCut = feed.gameDays ? Date.now() / 1000 - feed.gameDays * 86400 : -Infinity;   // (no days set after a damaged settings file: nothing is cut)
  for (let i = ss.length - 1; i >= 0; i--) if (ss[i].end < keepCut) ss.splice(i, 1);   // (older than the days kept: going at the next trim)
  ss.sort((a, b) => b.start - a.start);
  lastGameCount = ss.filter(x => !x.live).length; gxTl.length = 0; gxAll = ss.slice();   // (Clear's count: the log's, not the one in progress)
  if (GX.game && !ss.some(x => x.game === GX.game)) GX.game = null;   // (its sessions all gone: all games again)
  const list = $('glist'), fl = listTops(list);   // (before the bar over it changes)
  gxSum(ss);
  if (GX.game) ss = ss.filter(x => x.game === GX.game);   // (the picked game's sessions; the headers count its time)
  const gw = S.listFilt.g && GX.open && GX.we > GX.ws; GX.lk = GX.ws + '|' + GX.we;
  if (gw) ss = ss.filter(x => x.end > GX.ws && x.start < GX.we);   // (Filter list on: the sessions in the chart's window)
  gxSs = ss;
  if (gxCmp) { gxCmpDraw(); return; }   // (two compared: they stay on show)
  const byDay = gxByDay(ss), now = Date.now() / 1000, dayKey = u => localDay(new Date(u * 1000));
  const [today, yest] = dayKeys();
  // a day's header: its sessions and their time (the week strip and the chart count a session past midnight on both days)
  const dayHd = dk => '<div class="gx-day" data-day="' + dk + '">' + dayLabel(dk, today, yest, now) + '<div class="gx-tot">' + gxDayTot(byDay[dk]) + '</div></div>';
  // each day: its header, the sessions that started on it (a session past midnight stays whole under its first day)
  let h = '', last = null;
  ss.forEach((x, i) => { const dk = dayKey(x.start); if (dk !== last) { last = dk; h += dayHd(dk); } h += gxSessHtml(x, i, false); });
  const skel = !flipHold && !!list.querySelector(':scope > .skel');
  list.innerHTML = h ? '<div class="gx-cols"><span></span><span>session</span><span class="gx-r">length</span><span class="gx-r">fps</span><span class="gx-r">1% low</span><span>limited by</span><span class="gx-r">warnings</span></div>' + h
                     : gw && gxAll.length ? '<div class="wempty ico pad">Nothing played from ' + dMon(new Date(GX.ws * 1000)) + ' to ' + dMon(new Date(GX.we * 1000 - 1)) + (GX.game ? ' in ' + esc(GX.game) : '') + '.</div>'
                     : '<div class="wempty ico pad">No sessions yet. A game shows up here while you play it, and stays once you have played it for over a minute. Start session records one of your own.</div>';
  if (Array.isArray(keep)) {   // (drawn again: what was open stays open, at once; the popup itself opens with every session shut)
    list.classList.add('still');
    for (const el of list.querySelectorAll('.gx-sess')) { const x = gxSs[+el.dataset.g]; if (!x || !keep.includes(x.start)) continue; gxOpenSess(el, x); }
    requestAnimationFrame(() => requestAnimationFrame(() => list.classList.remove('still')));
  }
  listGlide(list, fl); listIn(list, skel); pkMark('g');
  if (nk) {
    const j = gxSs.findIndex(x => x.start === nk.start && x.game === nk.game), el = j >= 0 && list.querySelector('.gx-nm[data-g="' + j + '"]');
    if (el) {
      if (nk.typed) { el.value = nk.v; el._nmKeep = 1; }   // (a value the page put back: leaving the field saves it, no change event comes for it)
      el.focus({ preventScroll: true }); try { el.setSelectionRange(nk.a, nk.b); } catch (e) { }
    }
  }
}
// a session opened: its details built, its timeline drawn
function gxOpenSess(el, x) { gxFill(el); const z = el.querySelector('.gx-tlz'); if (z && x) z.outerHTML = gxTimeline(x, gxSplit(x), +z.dataset.g); el.classList.add('open'); const rw = el.querySelector('.gx-row'); if (rw) rw.setAttribute('aria-expanded', 'true'); }
// a session: its line in the list and its details (full: built now, else when it opens); the one in progress goes "to now"
function gxSessHtml(x, i, full, bin) {
    const sp = gxSplit(x), away = typeof x.front === 'number' && typeof x.secs === 'number' ? x.secs - x.front : 0, nb = Array.isArray(x.gaps) ? x.gaps.length : 0;
    const wn = Math.max(0, +x.warns || 0), wl = Array.isArray(x.wl) ? x.wl.filter(w => Array.isArray(w) && w.length >= 3) : [];
    const wt = wl.length ? ' title="' + esc(wl.map(gxWarn).join(', ')) + '"' : '', wv = wn ? '<span class="gx-wv"' + wt + '>' + wn + (wn === 1 ? ' warning' : ' warnings') + '</span>' : '<span class="gx-ok">none</span>';
    const when = hhmm(x.start) + ' to ' + (x.live ? 'now' : hhmm(x.end)) + (!x.custom && x.from - x.start > 90 ? ', tracked from ' + hhmm(x.from) : '')   /* (a session of your own says nothing more) */ + (nb ? ', ' + (nb === 1 ? '1 break' : nb + ' breaks') : '');
    const len = durS(gxPlay(x)), lenT = x.live ? ' title="so far"' : !x.custom && away >= 60 ? ' title="' + durTxt(away) + ' not in front"' : '';
    const nm = '<span class="gx-gn' + (x.live ? ' lv"><span class="gx-gt">' + esc(x.game) + '</span><span class="gx-now">now playing</span>' : '">' + esc(x.game)) + '</span>';
    const lim = sp.n ? gxNbar(sp) + '<span class="gx-sub">' + sp.top[0] + ' ' + sp.top[1] + '%</span>' : '<span class="gx-sub">--</span>';
    return '<div class="gx-sess' + (x.custom ? ' cust' : '') + (x.live ? ' live' : '') + '" data-g="' + i + '" data-k="' + esc(x.start + '|' + x.game) + '"><div class="gx-row" tabindex="0" role="button" aria-expanded="false">' + GX_CHEV +
         '<span class="gx-gm">' + nm + '<span class="gx-sub">' + when + '</span></span>' +
         '<span class="gx-c gx-num"' + lenT + '>' + len + '</span><span class="gx-c gx-num gx-fps">' + gxF(x.fps) + '</span><span class="gx-c gx-num gx-lo">' + gxF(x.low) + '</span>' +
         '<span class="gx-c gx-lb">' + lim + '</span><span class="gx-c gx-st">' + wv + '</span>' + (bin ? PK_PURGE : '') + '</div>' +
         '<div class="gx-det"><div>' + (full ? gxDetail(x, sp, i, false, gxActs(x, i)) : '<div class="gx-lz" data-g="' + i + '"></div>') + '</div></div></div>';
}
// the session in progress from the host (every 5 s while the popup is open; null: none): its row drawn again in place,
// open as it was; one that came or went redraws the list
let gxNow = null;
function gxLive(s) {
  gxNow = s && typeof s === 'object' && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end >= s.start ? s : null;
  if (!gmodal.classList.contains('open') || !gxLoaded || PK.g.mode === 'bin' || gxCmp) return;
  const list = $('glist'), i = gxSs.findIndex(x => x.live);
  if (!gxNow) { if (i >= 0 && !gxSs[i].start) return; if (i >= 0) renderGames(gxText, gxOpen()); return; }   // (no game, or it just ended: the log that comes with its end draws the list again; one too short for a line, here)
  // (another game than the one picked: not in the list, only in the numbers)
  if (GX.game && gxNow.game !== GX.game) { const j = gxAll.findIndex(x => x.live); if (j >= 0 && gxAll[j].start === gxNow.start) gxAll[j] = gxNow; else renderGames(gxText, gxOpen()); gxSum(gxAll, true); return; }
  { const j = gxAll.findIndex(x => x.live); if (j >= 0) gxAll[j] = gxNow; }
  if (i < 0 && S.listFilt.g && GX.open && GX.we > GX.ws && !(gxNow.end > GX.ws && gxNow.start < GX.we) && gxAll.some(x => x.live && x.start === gxNow.start && x.game === gxNow.game)) { gxSum(gxAll, true); return; }   // (Filter list on and it is outside the window: only the numbers, not the whole list each update)
  if (i < 0 || gxSs[i].start !== gxNow.start || gxSs[i].game !== gxNow.game) { renderGames(gxText, list.querySelector('.gx-sess') ? gxOpen() : undefined); return; }
  const el = list.querySelector('.gx-sess[data-g="' + i + '"]'); if (!el || el.contains(document.activeElement)) return;   // (focused: kept, Enter and Space go on working)
  // (the pointer on it, or text picked in it: not drawn again under the hover read-out, a click or the selection; the
  // next update after)
  const sl = getSelection(), r = gxPt && (!gxPt.touch || gxPt.down) ? el.getBoundingClientRect() : null;
  if ((r && gxPt.x >= r.left && gxPt.x < r.right && gxPt.y >= r.top && gxPt.y < r.bottom) || (sl && sl.rangeCount && !sl.isCollapsed && sl.getRangeAt(0).intersectsNode(el))) return;
  gxSs[i] = gxNow;
  const open = el.classList.contains('open'), tmp = document.createElement('div');
  tmp.innerHTML = gxSessHtml(gxNow, i, open);
  const ne = tmp.firstChild;
  if (open) { const z = ne.querySelector('.gx-tlz'); if (z) z.outerHTML = gxTimeline(gxNow, gxSplit(gxNow), i); list.classList.add('still'); ne.classList.add('open'); requestAnimationFrame(() => requestAnimationFrame(() => list.classList.remove('still'))); }
  el.replaceWith(ne);
  if (PK.g.mode) pkMark('g');   // (picking: it stays out)
  // (its days' totals and the week's numbers follow it; past midnight its new day gets a header: drawn again)
  gxSum(gxAll, true);
  const byDay = gxByDay(gxSs), hds = [...list.querySelectorAll('.gx-day')], have = new Set(hds.map(hd => hd.dataset.day));
  if (Object.keys(byDay).some(k => !have.has(k))) { renderGames(gxText, gxOpen()); return; }
  for (const hd of hds) { const d = byDay[hd.dataset.day]; if (d) setText(hd.querySelector('.gx-tot'), gxDayTot(d)); }
}
let gxSs = [];   // the sessions as listed, for the timelines drawn when they open
// a session's details, built the first time it opens (all of them up front would make a big log slow and heavy)
function gxFill(sess) { const z = sess && sess.querySelector('.gx-lz'); if (!z) return; const i = +z.dataset.g, x = gxSs[i]; if (x) z.outerHTML = gxDetail(x, gxSplit(x), i, false, gxActs(x, i)); }
// under a session's details: its name (one of your own) and Delete
const gxActs = (x, i) => x.live ? '' : '<div class="gx-acts">' + (x.custom ? '<label class="gx-nmf"><em>name</em><input class="gx-nm" data-g="' + i + '" value="' + esc(x.game) + '" maxlength="60" spellcheck="false" title="Rename"></label>' : '') +
  '<span class="sp"></span><button class="wclear gx-del" data-g="' + i + '" title="Move this session to the bin, where it can be brought back">Delete session</button></div>';
const gxOpen = () => [...document.querySelectorAll('#glist .gx-sess.open')].map(s => gxSs[+s.dataset.g] && gxSs[+s.dataset.g].start);
