// ---------- the warning log: merged episodes from alerts.log, last 7 days ----------
const wmodal = $('wmodal');
let lastLogCount = 0;
// a dot on the history button for crossings that started since it was last opened, red
// when one of them went red. The page reads the log for it at its start, when the window shows again and a few seconds
// after a reading crosses a line (the host writes the log every second); when it was last opened stays in the page's
// own storage
const WSEEN = 'hwdeck.warnSeen', wStore = () => host && host.demo ? sessionStorage : localStorage;   // (the browser demo keeps nothing past its tab)
let wSeen = (() => { try { return +wStore().getItem(WSEEN) || 0; } catch (e) { return 0; } })(), wPeekT = 0, wRiseT = 0, wRiseT2 = 0, wPeek = false;
function wDot(lv) { const d = $('logDot'); if (!d) return; d.classList.toggle('on', !!lv); d.classList.toggle('r', lv === 'RED'); }
function wSeenNow() { wSeen = Date.now(); try { wStore().setItem(WSEEN, String(wSeen)); } catch (e) { } wDot(null); }
function wPeekSoon(ms) { if (!host) return; clearTimeout(wPeekT); wPeekT = setTimeout(() => { if (wmodal.classList.contains('open')) return; wPeek = true; send({ t: 'alerts' }); }, ms); }
// (5 s after a rise and again at 35 s, a line with a hold logs its crossing only once it held; a reading that keeps
// crossing doesn't push them back)
function wPeekRise() { if (!wRiseT) wRiseT = setTimeout(() => { wRiseT = 0; wPeekSoon(0); }, 5000); if (!wRiseT2) wRiseT2 = setTimeout(() => { wRiseT2 = 0; wPeekSoon(0); }, 35000); }
function wPeekRead(log) {
  wPeek = false;
  if (!wSeen) { wSeenNow(); return; }   // (the first start: what the log already holds isn't new)
  const eps = wxParse(log).filter(ep => ep.when.getTime() > wSeen || (ep.redAt && ep.redAt.getTime() > wSeen));   // (a yellow already seen that went red since counts again)
  wDot(eps.some(ep => ep.level === 'RED') ? 'RED' : eps.length ? 'YELLOW' : null);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wPeekSoon(1500); });
setTimeout(() => wPeekSoon(0), 6000);
setInterval(() => { if (!document.hidden) wPeekSoon(0); }, 120000);   // (and every 2 minutes while it shows: a build's own checks have no cell to rise)
$('logBtn').onclick = () => { WX.W.reset(); WX.wkey = null; wSeenNow(); pkMode('w', null, true); wmodal.classList.add('open'); wShow = 300; WX.open = false; WX.cell = null; WX.menu = false; wxWait.clear(); $('wsum').innerHTML = ''; $('wlist').innerHTML = '<div class="wempty">loading...</div>'; if (host) send({ t: 'alerts' }); else renderWarnings(''); };
function fmtDur(ms) { const s = Math.max(0, Math.round(ms / 1000)); if (s < 60) return s + 's'; const m = Math.round(s / 60); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }
// ---- the warning history in the Sessions popup's design: a summary bar (the last 7 days, the red ones, the
// cell that warned most, a week strip split yellow and red) that opens like Sessions' to a period, one cell or all, a
// bar a day and each cell's share; under it a header per day and a block per row (a cell's crossings close together)
// that opens to each crossing and, when the page can get it, the reading around them with its lines. While the bar is
// open the list shows its period and cell; shut, all of the days kept ----
const fltSw = k => '<span class="gx-flt">Filter list<button class="tog2' + (S.listFilt[k] ? ' on' : '') + '" data-flt="' + k + '" aria-pressed="' + S.listFilt[k] + '" aria-label="Filter list"></button></span>';   // (the chart's window filters the list under it: a switch, off by default)
const fltBack = (m, had) => { const n = m.querySelector('[data-flt]'); if (!n) return; if (motionMode() !== 'off') { const on = n.classList.contains('on'); n.classList.toggle('on', !on); void n.offsetWidth; n.classList.toggle('on', on); } if (had) n.focus({ preventScroll: true }); };   // (drawn again with its header: it slides from where it was, and keeps the focus a key gave it)
const WX = { open: false, period: 7, cell: null, menu: false, slide: null, ws: 0, we: 0 };   // (slide: a pick's direction, -1 / 1, while it is drawn; ws, we: the window's time)
// (its window: the summary drawn again at once, the list under it once the window rests)
WX.W = mkWin({ min: () => Math.min(1, 3 / Math.max(1, WX.wn || 1)), draw: () => { if (!WX.open) return; wxSum(); if (!S.listFilt.w) return; clearTimeout(WX.lt); WX.lt = setTimeout(() => { if (WX.ws + '|' + WX.we === WX.lk) return; wShow = 300; wxList(); }, 250); } });   // (the list follows the window only with Filter list on; a press that moved nothing leaves the list)
let wxEps = [];   // the crossings of the days kept, oldest first
const wxWait = new Map();   // a row's chart waiting for the host's history: key|range, the charts
// the log read into crossings, oldest first; each keeps its own lines (its start, red, peaks, back to normal) so a move
// to the bin or back takes exactly them (an app's start and stop marks are everyone's: they stay)
function wxParse(log, bin) {
  const open = Object.create(null), eps = [];   // (by name: a cell may be called "constructor")
  for (const line of (log || '').split(/\r?\n/)) {
    // times carry their UTC offset (so a summer-time change doesn't make durations negative); older lines don't
    const m0 = line.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)([+-]\d\d:\d\d)?\s+(YELLOW|RED|OK|MARK|PEAK)\s+(.+)$/);
    if (!m0) continue;
    const m = [m0[0], m0[1], m0[2], m0[4], m0[5]];
    const when = new Date(m[1] + 'T' + m[2] + (m0[3] || '')), rest = m[4].trim();
    // a MARK ends what was open: at its own time (app exit, HWiNFO stopped), or unknown (the next start after a crash)
    // (the bin: a mark of its own, set aside with the crossings it ended, goes back with them; the log's marks, read in
    // with it, stay where they are)
    if (m[3] === 'MARK') { const known = !/^app start/.test(rest), mine = bin && !(bin instanceof Set && bin.has(line)); for (const k in open) { open[k].end = known ? when : null; open[k].interrupted = true; open[k].cut = rest; if (mine) open[k].closer = line; delete open[k]; } continue; }
    if (m[3] === 'OK') {
      const name = rest.split(': back to normal')[0], ep = open[name];
      if (ep) { ep.end = when; const pk = rest.match(/peak ([^)]+)\)/); if (pk) ep.peak = pk[1]; if (!(bin instanceof Set && bin.has(line))) ep._raw.push(line); delete open[name]; }   // (the bin: the log's end of it ends it there, and stays)
      continue;
    }
    const cut = rest.lastIndexOf(': '), name = cut > 0 ? rest.slice(0, cut) : rest, detail = cut > 0 ? rest.slice(cut + 2) : '';
    // the peak so far of an episode the next MARK ends (logs from 1.0.0 have none)
    if (m[3] === 'PEAK') { if (open[name]) { open[name].peak = detail; open[name]._raw.push(line); } continue; }
    if (open[name]) { if (m[3] === 'RED') { open[name].level = 'RED'; open[name].redDetail = detail; if (!open[name].redAt) open[name].redAt = when; } open[name]._raw.push(line); continue; }
    const ep = { when, day: m[1], time: m[2].slice(0, 5), level: m[3], name, detail, end: null, peak: null, interrupted: false, _raw: [line] };
    open[name] = ep; eps.push(ep);
  }
  return eps;
}
let wxText = '';
function renderWarnings(log) {
  wxText = log || ''; if (PK.w.mode === 'bin') { if (wbText && !PK.w.wait) wbRender(wbText); return; }   // (the bin on show: the list waits for Back; the bin reads the log's marks)
  const eps = wxParse(log);
  const N = feed.warnDays, recent = N ? eps.filter(ep => ep.when.getTime() >= Date.now() - N * 86400000) : eps;   // (kept forever, or no days set: all of it)
  setText($('wdays'), N ? String(N) : 'all'); $('wlast').hidden = !N; $('wall').hidden = !!N;
  // (all of it: since its first day as the page has it, the newest 12 MB of the log)
  const w0 = eps.reduce((m, ep) => !m || ep.when < m ? ep.when : m, null);
  if (!N) setText($('wall'), w0 ? 'since ' + w0.getDate() + ' ' + GX_MON[w0.getMonth()] + (w0.getFullYear() !== new Date().getFullYear() ? ' ' + w0.getFullYear() : '') : 'since the log began');
  lastLogCount = recent.length;
  wxEps = recent; wEmptyN = N;   // (wShow kept: a move to the bin or an undo would draw it back to 300 rows; reset on open)
  if (WX.cell && !recent.some(ep => ep.name === WX.cell)) WX.cell = null;   // (its crossings all gone: all cells again)
  wxSum(true);
  wxList();
}
const wxNum = x => { const m = /^(-?[\d.]+)\s*(.*)$/.exec(x || ''); return m ? { v: parseFloat(m[1]), u: m[2].replace(/\s*\(.*$/, '') } : null; };   // (a -12V rail is negative)
// the worst of some crossings: the lowest for a line that warns below (the host marks those "(under its line)"; an older
// log is read off an episode whose peak went lower than its crossing), the furthest off for a curve, else the highest
function wxWorst(eps) {
  let pk = null;
  const low = eps.some(ep => /\(under its line\)/.test(ep.detail) || /% under its curve[,)]/.test(ep.detail) ||(!/ fan curve$/.test(ep.name) && wxNum(ep.peak) && wxNum(ep.detail) && wxNum(ep.peak).v < wxNum(ep.detail).v));
  for (const ep of eps) { const c = wxNum(ep.peak) || wxNum(ep.redDetail) || wxNum(ep.detail); if (c && (!pk || (low ? c.v < pk.v : c.v > pk.v))) pk = c; }
  return pk;
}
// a row: one cell's crossings on one day, each within 10 minutes of the one before
function wxGroups(eps) {
  const groups = [], lastOf = Object.create(null);
  for (const ep of eps) {
    const g = lastOf[ep.name], prevEnd = g ? (g.end || g.last.when) : null;
    if (g && g.day === ep.day && ep.when - prevEnd <= 600000) { g.eps.push(ep); g.last = ep; if (ep.level === 'RED') g.level = 'RED'; g.end = ep.end; g.ongoing = !ep.end && !ep.interrupted; g.cut = ep.interrupted && !ep.end; }
    else { const ng = { name: ep.name, day: ep.day, first: ep, last: ep, eps: [ep], level: ep.level, end: ep.end, ongoing: !ep.end && !ep.interrupted, cut: ep.interrupted && !ep.end }; groups.push(ng); lastOf[ep.name] = ng; }
  }
  for (const g of groups) { g.peak = wxWorst(g.eps); g.dur = g.eps.reduce((p, ep) => p + (ep.end ? Math.max(0, ep.end - ep.when) : 0), 0); }
  return groups;
}
// a value in the warning log as words where it is a Yes/No reading (the log keeps "1 Yes/No", so peaks compare)
const wYN = x => x == null ? x : String(x).replace(/^(-?[\d.]+)\s*Yes\/No\b/, (m, v) => +v >= 0.5 ? 'Yes' : 'No');
let wGroups = [], wShow = 300, wEmptyN = 30;
// the periods (as far back as Keep warnings keeps: 7, 30 and 90 days under it, then the days kept, or all) and the
// first moment of the one picked
function wxPeriods() { const K = feed.warnDays || Infinity, o = [7, 30, 90].filter(q => q < K); o.push(K === Infinity ? 'all' : K); return o; }
function wxFrom() {
  const P = WX.period, td = new Date(), mine = WX.cell ? wxEps.filter(ep => ep.name === WX.cell) : wxEps, f0 = mine.length ? mine[0].when : td;   // (All with a cell picked: from its first)
  return P === 'all' ? gxMid(f0.getFullYear(), f0.getMonth(), f0.getDate()) : gxMid(td.getFullYear(), td.getMonth(), td.getDate() - (P - 1));
}
// the crossings the list shows: the open bar's period and cell, or all of them
function wxShown() { if (!WX.open) return wxEps; if (!S.listFilt.w) return WX.cell ? wxEps.filter(ep => ep.name === WX.cell) : wxEps; const a = WX.ws ? WX.ws * 1000 : wxFrom() * 1000, b = WX.we ? WX.we * 1000 : Infinity; return wxEps.filter(ep => ep.when.getTime() >= a && ep.when.getTime() < b && (!WX.cell || ep.name === WX.cell)); }
// the cells in the cell list's order: all of them first, then the ones that warned most (a pick's side goes by it)
function wxCellOrder() { const n = Object.create(null); for (const ep of wxEps) n[ep.name] = (n[ep.name] || 0) + 1; return [null].concat(Object.keys(n).sort((p, q) => n[q] - n[p])); }
// the week's numbers and strip (wsum), or the bar opened
function wxSum(live) {
  const gs = $('wsum');
  if (!wxEps.length) { WX.open = false; WX.cell = null; if (gs.firstChild) gs.innerHTML = ''; return; }
  // the week: today and the 6 days before, each day's crossings split yellow and red (one that went red counts red)
  const td = new Date(), days = []; for (let i = 6; i >= 0; i--) days.push(new Date(td.getFullYear(), td.getMonth(), td.getDate() - i));
  const wk7 = wxEps.filter(ep => ep.when >= days[0]), cnt = Object.create(null), red = Object.create(null);   // (by name: a cell may be called "constructor")
  for (const ep of wk7) { cnt[ep.name] = (cnt[ep.name] || 0) + 1; if (ep.level === 'RED') red[ep.name] = (red[ep.name] || 0) + 1; }
  const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0], topR = Object.keys(red).sort((a, b) => red[b] - red[a])[0], nR = wk7.filter(ep => ep.level === 'RED').length;
  const per = days.map(d => { const k = localDay(d), on = wk7.filter(ep => localDay(ep.when) === k), r = on.filter(ep => ep.level === 'RED').length; return [on.length - r, r]; });
  const peak = Math.max(4, ...per.map(p => p[0] + p[1]));
  const wk = days.map((d, i) => { const [y, r] = per[i], n = y + r; return '<span class="gx-wd' + (i === 6 ? ' today' : '') + '" title="' + (n ? [y ? y + ' yellow' : '', r ? r + ' red' : ''].filter(Boolean).join(', ') : 'nothing') + '"><i' + (n ? '' : ' class="z"') + ' style="height:' + (n ? Math.max(4, Math.round(n / peak * 22)) : 2) + 'px">' +
    (y ? '<b style="flex:' + y + '"></b>' : '') + (r ? '<b class="r" style="flex:' + r + '"></b>' : '') + '</i><em>' + GX_WD[d.getDay()][0].toUpperCase() + '</em></span>'; }).join('');
  let box = gs.querySelector(':scope > .gx-sum');
  if (!box) {
    gs.innerHTML = '<div class="gx-sum"><div class="gx-srow" role="button" tabindex="-1" aria-expanded="false"></div><div class="gx-sdet"><div><div class="gx-sdin"><div class="gx-xh"></div><div class="gx-xb"></div></div></div></div></div>';
    box = gs.firstChild;
  }
  const row = GX_CHEV + '<div class="gx-sumtxt">' +
    '<div class="gx-stat"><em>last 7 days</em><b>' + wk7.length + '<small>' + (wk7.length === 1 ? 'warning' : 'warnings') + '</small></b></div>' +
    '<div class="gx-stat"><em>red</em><b>' + nR + (topR ? '<small>' + esc(topR) + '</small>' : '') + '</b></div>' +
    (top ? '<div class="gx-stat"><em>most often</em><b>' + esc(top) + '<small>' + plural(cnt[top], 'time') + '</small></b></div>' : '') +
    '</div><div class="gx-week wx-wk">' + wk + '</div>';
  // (written only when they changed, and a new log's redraw waits while text in them is picked)
  const sl = live && getSelection(), held = sl && sl.rangeCount && !sl.isCollapsed && sl.getRangeAt(0).intersectsNode(gs);
  const rw = box.firstChild;
  if (rw._h !== row && !held) { rw.innerHTML = row; rw._h = row; }
  // (a new log waits while the pointer is on what opened or its cell list is open: a list's scroll would go with it)
  const busy = live && (WX.menu || !!gs.querySelector('.gx-sdet:hover'));
  WX.sumStale = WX.open && (!!held || busy);   // (held back: drawn once the pointer leaves)
  if (WX.open && !held && !busy) {
    const o = wxSumOpen(), hd = box.querySelector('.gx-xh'), bd = box.querySelector('.gx-xb'), det = box.querySelector('.gx-sdet');
    const slide = WX.slide && box.classList.contains('open') && motionMode() !== 'off' ? WX.slide : 0;   // (a pick in the open bar)
    if (hd._h !== o.head) {
      const i0 = hd.querySelector('.gx-per .ind'), was = i0 ? { x: i0.style.transform, w: i0.style.width } : null;
      hd.innerHTML = o.head; hd._h = o.head;
      gxPill(hd, slide ? was : null);
    }
    if (bd._h !== o.body) {
      const h0 = slide ? det.offsetHeight : 0;
      if (slide) bd.innerHTML = o.body; else sumPatch(bd, o.body, box.classList.contains('open') && motionMode() !== 'off' && (!live || motionOn()));   // (as Sessions' bar)
      bd._h = o.body;
      if (slide) {
        const e = EASE, h1 = det.offsetHeight;
        bd.animate([{ transform: 'translateX(' + (slide * 3) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: e });
        if (Math.abs(h1 - h0) > 1) det.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 300, easing: e });
      }
    }
  }
  if (box.classList.contains('open') !== WX.open) { if (WX.open) void box.offsetHeight; box.classList.toggle('open', WX.open); }
  const srw = box.querySelector('.gx-srow'); if (srw) srw.setAttribute('aria-expanded', WX.open);
}
// the bar opened: the cell list and the periods, a bar a day (a week past 120 days) split yellow and red with the
// average dashed, and each cell's part of the period (a row picks that cell; again: all cells)
function wxSumOpen() {
  const ps = wxPeriods(); if (!ps.includes(WX.period)) WX.period = ps.includes(7) ? 7 : ps[0];
  const a = wxFrom(), a0 = new Date(a * 1000), td = new Date();
  const nd = Math.max(1, Math.round((gxMid(td.getFullYear(), td.getMonth(), td.getDate() + 1) - a) / 86400));
  // the window (B): its points (days, weeks past 120 days) and its time
  const n0 = nd > 120 ? Math.ceil(nd / 7) : nd, per7 = nd > 120 ? 7 : 1;
  { const k = WX.period + '|' + a + '|' + n0; if (WX.wkey !== k) { WX.W.reset(); WX.wkey = k; } }
  WX.wn = n0;
  const tAt = f => { const k = f * n0, i = Math.min(n0 - 1, Math.floor(k)), d0 = i * per7, len = Math.min(per7, nd - d0), s0 = gxMid(a0.getFullYear(), a0.getMonth(), a0.getDate() + d0), s1 = gxMid(a0.getFullYear(), a0.getMonth(), a0.getDate() + d0 + len); return s0 + (k - i) * (s1 - s0); };   // (between midnights: a 23 or 25 hour day keeps its end)
  const wa = WX.W.a, wb = WX.W.b; WX.ws = tAt(wa); WX.we = tAt(wb);
  const inA = wxEps.filter(ep => ep.when.getTime() >= a * 1000), mine = WX.cell ? inA.filter(ep => ep.name === WX.cell) : inA;
  const inP = inA.filter(ep => ep.when.getTime() >= WX.ws * 1000 && ep.when.getTime() < WX.we * 1000);   // (the table: the window's)
  let menu = '';
  if (WX.menu) {
    const n = Object.create(null); for (const ep of wxEps) n[ep.name] = (n[ep.name] || 0) + 1;
    const cl = Object.keys(n).sort((p, q) => n[q] - n[p]);
    menu = '<div class="smenu gx-menu"><button data-cell=""' + (WX.cell ? ' aria-pressed="false"' : ' class="on" aria-pressed="true"') + '>All cells<small>' + plural(cl.length, 'cell') + '</small></button><div class="gx-msep"></div>' +
      cl.map(k => '<button data-cell="' + esc(k) + '"' + (k === WX.cell ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(k) + '<small>' + plural(n[k], 'time') + '</small></button>').join('') + '</div>';
  }
  const head = perSlider(ps, WX.period) + fltSw('w') +
    '<span class="gx-ddw"><button class="gx-dd' + (WX.menu ? ' on' : '') + '" title="Show one cell" aria-haspopup="true" aria-expanded="' + !!WX.menu + '">' + (WX.cell ? esc(WX.cell) : 'All cells') + GX_CHEV + '</button>' + menu + '</span>';   // (as Sessions')
  // the chart: crossings a day (a week past 120 days), yellow under red, the count on the left, the average on the right
  const keyAt = {}, days = [];
  for (let i = 0; i < nd; i++) { const d = new Date(a0.getFullYear(), a0.getMonth(), a0.getDate() + i); keyAt[localDay(d)] = i; days.push({ d, y: 0, r: 0 }); }
  for (const ep of mine) { const i = keyAt[localDay(ep.when)]; if (i !== undefined) days[i][ep.level === 'RED' ? 'r' : 'y']++; }
  let pts = days.map(o => Object.assign({ w: 0 }, o));
  if (nd > 120) { pts = []; for (let i = 0; i < nd; i += 7) { const wk = days.slice(i, i + 7); pts.push({ d: wk[0].d, w: wk.length, y: wk.reduce((p, o) => p + o.y, 0), r: wk.reduce((p, o) => p + o.r, 0) }); } }
  const n = pts.length, j0 = Math.max(0, Math.floor(wa * n + 1e-9)), j1 = Math.min(n - 1, Math.ceil(wb * n - 1e-9) - 1), vis = pts.slice(j0, j1 + 1), nv = vis.length;
  const H = 120, mx = Math.max(...vis.map(o => o.y + o.r)), ymT = Math.max(2, Math.ceil(mx / 2) * 2), ymax = sumYm(WX, WX.wkey, ymT, () => { if (WX.open) wxSum(true); }), Y = v => +(H - v / ymax * H).toFixed(1), X = i => +(((i + 0.5) / n - wa) / (wb - wa) * 100).toFixed(3);
  const avg = vis.reduce((p, o) => p + o.y + o.r, 0) / Math.max(1, nv);
  const lab = o => o.w ? 'week of ' + o.d.getDate() + ' ' + GX_MON[o.d.getMonth()] : GX_WD[o.d.getDay()] + ' ' + o.d.getDate() + ' ' + GX_MON[o.d.getMonth()];
  const bars = pts.map(o => { const t = o.y + o.r; return '<div class="wx-b' + (t ? '' : ' z') + '"' + (t ? ' style="height:' + (t / ymax * 100).toFixed(2) + '%"' : '') + ' title="' + lab(o) + ': ' + (t ? [o.y ? o.y + ' yellow' : '', o.r ? o.r + ' red' : ''].filter(Boolean).join(', ') : 'nothing') + '">' +
    (o.y ? '<b style="flex:' + o.y + '"></b>' : '') + (o.r ? '<b class="r" style="flex:' + o.r + '"></b>' : '') + '</div>'; }).join('');
  let h = '<div class="gx-lc"><div class="gx-lcg"><div class="gx-lcy" style="height:' + H + 'px">' + [0, ymT / 2, ymT].map((v, i) => '<span style="top:' + (H - i * H / 2) + 'px">' + v + '</span>').join('') + '</div>' +
    '<div class="wx-plot" style="height:' + H + 'px"><div class="wx-clip"><div class="wx-bars" style="--n:' + n + ';width:' + (100 / (wb - wa)).toFixed(3) + '%;left:' + (-wa / (wb - wa) * 100).toFixed(3) + '%">' + bars + '</div></div>' +
    (avg ? '<i class="wx-av" style="top:' + Y(avg) + 'px"></i><span class="gx-lca" style="top:' + Y(avg) + 'px">avg ' + (Math.round(avg * 10) / 10) + (nd > 120 ? '/wk' : '') + '</span>' : '') + '</div><span></span></div>';
  const end = wb > 0.999 && nv > 7 && !pts[n - 1].w, xl = (o, i) => nv <= 7 ? GX_WD[o.d.getDay()].slice(0, 3) : o.w ? (o.d.getDate() <= 7 && (!end || i < j1 - 1) ? GX_MON[o.d.getMonth()] : '') : (o.d.getDay() === 1 && (!end || i < j1 - 3) ? o.d.getDate() + ' ' + GX_MON[o.d.getMonth()] : '');
  h += '<div class="gx-lcg"><span></span><div class="gx-lcx">' + vis.map((o, k) => { const i = j0 + k, t = xl(o, i), x = X(i); return t && x >= -0.01 && x <= 100.01 ? '<span style="left:' + x + '%">' + t + '</span>' : ''; }).join('') + (end ? '<span class="e">today</span>' : '') + '</div><span></span></div>' +
    '<div class="gx-lcg"><span></span>' + winBarHtml(winBarParts(WX.W, a * 1000, tAt(1) * 1000, d => dMon(d), 'today', f => tAt(f) * 1000), winDrag && winDrag.W === WX.W && winDrag.kind !== 'pan') + '<span></span></div></div>';
  // each cell's part of the window, most first: its crossings, the red ones, its worst, its last
  const per = Object.create(null);
  for (const ep of inP) { const o = per[ep.name] || (per[ep.name] = { eps: [], r: 0, last: ep.when }); o.eps.push(ep); if (ep.level === 'RED') o.r++; if (ep.when > o.last) o.last = ep.when; }
  const names = sumHold(WX, Object.keys(per).sort((p, q) => per[q].eps.length - per[p].eps.length)), sum = inP.length || 1;
  const ago = d => { const k = Math.round((gxMid(td.getFullYear(), td.getMonth(), td.getDate()) - gxMid(d.getFullYear(), d.getMonth(), d.getDate())) / 86400); return k <= 0 ? 'today' : k === 1 ? 'yesterday' : k + ' days ago'; };
  if (names.length) h += '<div class="gx-gtab"><div class="gx-gh"><span>cell</span><span>share of the warnings</span><span class="gx-r">times</span><span class="gx-r">red</span><span class="gx-r">worst</span><span class="gx-r">last</span></div>' +
    names.map(k => { const o = per[k], pk = wxWorst(o.eps); return '<div class="gx-gr' + (k === WX.cell ? ' on' : '') + '" data-cell="' + esc(k) + '" role="button" tabindex="-1" aria-pressed="' + (k === WX.cell) + '"><span class="gx-gnm">' + esc(k) + '</span><span class="gx-gbar"><span style="width:' + (o.eps.length / sum * 100).toFixed(1) + '%' + wxBarTint(k) + '"></span></span>' +
      '<span class="gx-r">' + o.eps.length + '</span><span class="gx-r">' + (o.r || '--') + '</span><span class="gx-r">' + (pk ? esc(wYN(pk.v + ' ' + pk.u)) : '--') + '</span><span class="gx-r gx-ago">' + ago(o.last) + '</span></div>'; }).join('') + '</div>';
  return { head, body: h };
}
// the bar opened or shut, a period, a cell: the summary drawn again and the list with it; a pick slides in from its
// side (a later period or cell from the right, an earlier one from the left)
function wxSet(o) {
  const c0 = WX.cell, p0 = WX.period, w0 = WX.ws + '|' + WX.we, was = WX.open; Object.assign(WX, o); if (!WX.open) { WX.cell = null; WX.menu = false; }
  if (was && WX.open) {
    const ps = wxPeriods(), order = wxCellOrder();
    WX.slide = WX.period !== p0 ? Math.sign(ps.indexOf(WX.period) - ps.indexOf(p0)) || 1 : WX.cell !== c0 ? Math.sign(order.indexOf(WX.cell) - order.indexOf(c0)) || 1 : null;
  }
  try {
    flipHold++; wxSum();
    if (S.listFilt.w ? WX.open !== was || WX.cell !== c0 || (WX.open && WX.period !== p0) : WX.cell !== c0) {   // (Filter list off: only a cell picked changes the list)
      wShow = 300; wxList();
      if (WX.slide && motionMode() !== 'off') $('wlist').animate([{ transform: 'translateX(' + (WX.slide * 3) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE });
      else if (WX.open !== was && motionMode() !== 'off') $('wlist').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: SUM_E });   // (the bar opened or shut: the list fades to what it shows now)
    }
  } finally { flipHold--; WX.slide = null; }
}
// the list drawn again from the crossings shown (rows that were open stay open)
function wxList() {
  WX.lk = WX.ws + '|' + WX.we;
  const keep = new Set([...$('wlist').querySelectorAll('.gx-sess.open')].map(el => el.dataset.k));
  wGroups = wxGroups(wxShown()).reverse();   // (newest first)
  drawWarnList(keep);
}
// the cell a row is about, in the view: by the name the log has (a fan's curve adds " fan curve", the 12V-2x6
// connector's uneven pins " pins"); null when the view has no cell by that name
let wxCellAt = null;
function wxCell(name) {
  // (the cells that warn, with lines or a curve, first; a name two of them share could be either: none. Then any cell,
  // for one whose lines went since)
  if (!wxCellAt) {
    wxCellAt = new Map(); const any = new Map();
    for (const id in S.L.cells) { const c = S.L.cells[id], n = cellName(c); if (gatesOn(c.gates) || c.curve) wxCellAt.set(n, wxCellAt.has(n) ? null : id); else if (!any.has(n)) any.set(n, id); }
    for (const [n, id] of any) if (!wxCellAt.has(n)) wxCellAt.set(n, id);
  }
  const at = n => wxCellAt.get(n);
  if (at(name)) return { cid: at(name) };
  if (/ fan curve$/.test(name) && at(name.slice(0, -10))) return { cid: at(name.slice(0, -10)), curve: true };
  if (/ pins$/.test(name) && at(name.slice(0, -5))) return { cid: at(name.slice(0, -5)), pins: true };
  return null;
}
// the lines a row crossed: its cell's as they are now, on the side it crossed; else what the log says
function wxLines(g, w) {
  if (w && w.curve) { const cc = S.L.cells[w.cid]; return cc && cc.curve && cc.curve.tol ? 'within ' + cc.curve.tol + '% of its curve' : 'its fan curve'; }
  if (w && w.pins) return 'a pin over 1.5x its share';
  const c = w && S.L.cells[w.cid], r = c && c.key ? BYKEY.get(c.key) : null, under = g.eps.some(ep => /\(under its line\)/.test(ep.detail));
  if (c && gatesOn(c.gates)) {
    const gl = gateLines(c.gates), main = gl.below === under, y = main ? gl.y : gl.y2, rr = main ? gl.r : gl.r2;   // (the side it crossed: the main lines, or the other side's)
    const k = gbK(r), dec = decOfCell(c, r), u = unitOf(r), v = x => lnTxt(x * k, dec, r, under) + (u ? ' ' + u : '');
    const t = [y !== undefined ? 'yellow ' + v(y) : '', rr !== undefined ? 'red ' + v(rr) : ''].filter(Boolean).join(', ');
    if (t) return (under ? 'under ' : '') + t;
  }
  const at = String(g.first.detail || '').replace(/\s*\(.*$/, '');
  return at ? 'crossed at ' + wYN(at) : '--';
}
// a day's header: its name and date, and how many crossings it had (shown or further down)
function wxDayHd(dk, n, today, yest, unit) {
  const [yy, mm, dd] = dk.split('-').map(Number), d = new Date(yy, mm - 1, dd);
  const name = dk === today ? 'today' : dk === yest ? 'yesterday' : Date.now() / 1000 - d.getTime() / 1000 < 6 * 86400 ? GX_WD[d.getDay()] : '';
  const date = (name && name !== 'today' && name !== 'yesterday' ? '' : GX_WD[d.getDay()].slice(0, 3) + ' ') + d.getDate() + ' ' + GX_MON[d.getMonth()];   // "thursday 8 oct", "yesterday sat 10 oct"
  return '<div class="gx-day"><div>' + (name ? name + '<span>' + date + '</span>' : date) + '</div><div class="gx-tot">' + plural(n, unit || 'warning') + '</div></div>';
}
// a row: the cell, from when to when, its peak in its level's colour, how long it lasted, how many times, the lines it
// crossed, its level; what opens under it is drawn the first time it opens (a big log had 100,000+ hidden rows)
function wxRow(g, gi, bin) {
  const lv = g.level === 'RED' ? 'r' : 'y', w = wxCell(g.name), many = g.eps.length > 1;
  const hm = hhmmD, endT = g.end ? hm(g.end) : null;
  const when = g.first.time + (g.ongoing ? ' to now' : endT && endT !== g.first.time ? ' to ' + endT : '');
  const lasted = g.ongoing ? 'ongoing' : g.dur ? fmtDur(g.dur) : '--', lt = g.cut ? ' title="Until the app stopped"' : '';
  const tc = w ? cellTint(w.cid) : null;   // (Spectrum: a dot in its cell's colour)
  return '<div class="gx-sess" data-g="' + gi + '" data-k="' + esc(g.name + '|' + g.first.when.getTime()) + '"' + (tc ? ' style="--cc:' + tc + '"' : '') + '><div class="gx-row" role="button" tabindex="-1" aria-expanded="false">' + GX_CHEV +
    '<span class="gx-gm"><span class="gx-gn" data-full>' + esc(g.name) + '</span><span class="gx-sub">' + when + '</span></span>' +
    '<span class="gx-c gx-num"><span class="wx-pk ' + lv + '">' + (g.peak ? esc(wYN(g.peak.v + ' ' + g.peak.u)) : '--') + '</span></span>' +
    '<span class="gx-c gx-num"' + lt + '>' + lasted + '</span><span class="gx-c gx-num wx-x">' + (many ? g.eps.length + 'x' : '1') + '</span>' +
    '<span class="gx-c"><span class="wx-ln">' + esc(wxLines(g, w)) + '</span></span>' +
    '<span class="gx-c gx-st"><span class="wx-lv' + (lv === 'r' ? ' r' : '') + '"><i></i>' + (lv === 'r' ? 'red' : 'yellow') + '</span></span>' + (bin ? PK_PURGE : '') + '</div>' +
    '<div class="gx-det"><div><div class="gx-in"></div></div></div></div>';
}
function drawWarnList(keep) {
  wxCellAt = null;   // (the view's cells as they are now)
  const today = localDay(new Date()), y = new Date(); y.setDate(y.getDate() - 1); const yest = localDay(y);
  const byDay = {}; for (const g of wGroups) byDay[g.day] = (byDay[g.day] || 0) + g.eps.length;
  let hh = '', lastDay = null;
  wGroups.slice(0, wShow).forEach((g, gi) => { if (g.day !== lastDay) { lastDay = g.day; hh += wxDayHd(g.day, byDay[g.day], today, yest); } hh += wxRow(g, gi); });
  if (wGroups.length > wShow) hh += '<button class="linkbtn wmore" id="wMore">Show ' + plural(wGroups.length - wShow, 'older row') + '</button>';
  // (an open row's chart goes with it into the new list: no lost chart, no jump, no second ask)
  const carry = new Map(); for (const el of $('wlist').querySelectorAll('.gx-sess.open')) { const c = el.querySelector('.wx-ch'); if (c && keep && keep.has(el.dataset.k) && c.querySelector('.wx-tl')) carry.set(el.dataset.k, c); }
  const kept = new Set([...carry.values()].map(c => String(c._wx)));
  for (const k in WXC) if (!kept.has(k)) delete WXC[k];   // (the charts of the list it replaces)
  const lf = WX.open && S.listFilt.w, list = $('wlist'), nd = lf ? (WX.period === 'all' ? 0 : WX.period) : wEmptyN, win = lf && !WX.W.whole() && WX.we > WX.ws;   // (a window of the period: its dates, B)
  const fl = listTops(list);
  list.innerHTML = hh ? '<div class="gx-cols"><span></span><span>warning</span><span class="gx-r">peak</span><span class="gx-r">lasted</span><span class="gx-r">times</span><span>its lines</span><span class="gx-r">level</span></div>' + hh
                      : '<div class="wempty ico allok">Nothing crossed a line' + (win ? ' from ' + dMon(new Date(WX.ws * 1000)) + ' to ' + dMon(new Date(WX.we * 1000 - 1)) : nd ? ' in the last ' + nd + ' days' : '') + (WX.open && WX.cell ? ' for ' + esc(WX.cell) : '') + '. Quiet machine.</div>';
  if (keep && keep.size) {   // (drawn again: what was open stays open, at once)
    list.classList.add('still');
    for (const el of list.querySelectorAll('.gx-sess')) if (keep.has(el.dataset.k)) { wxFill(el, wGroups[+el.dataset.g], carry.get(el.dataset.k)); el.classList.add('open'); const rw = el.querySelector('.gx-row'); if (rw) rw.setAttribute('aria-expanded', 'true'); }
    void list.offsetHeight; list.classList.remove('still');
  }
  listGlide(list, fl); pkMark('w');
}
// a fan's crossing in words: "1422 RPM (37% under its curve, 2250 RPM at 85 °C GPU Hot Spot Temperature)" (logged
// since 11-19: what its curve wanted then, at what temperature) reads "1,422 RPM, its curve 2,250 at 85 °C GPU Hot Spot
// Temperature, 37% under"; an older one, "1422 RPM (37% under its curve)", "1,422 RPM, 37% under its curve"
function wxCurveAt(d) {
  const m = /^(-?[\d.]+)\s*([^\s(]*)\s*\((\d+)% (under|over) its curve(?:, (-?[\d.]+)[^\d(),]*?(?: at (-?[\d.]+) (\S+) (.+))?)?\)$/.exec(String(d || ''));
  if (!m) return null;
  const n = x => (+x).toLocaleString('en-US', { maximumFractionDigits: 1 }), u = m[2] ? ' ' + m[2] : '';
  return n(m[1]) + u + (m[5] != null ? ', its curve ' + n(m[5]) + (m[6] != null ? ' at ' + Math.round(+m[6]) + ' ' + m[7] + ' ' + m[8] : '') + ', ' + m[3] + '% ' + m[4] : ', ' + m[3] + '% ' + m[4] + ' its curve');
}
// what opens under a row: the reading around it (when its cell is in the view and the history reaches that far), then
// each crossing: when, its level, what it crossed at, how long, how it ended, its peak
function wxFill(el, g, old) {
  if (!el || !g || el._f) return; el._f = true;
  const w = wxCell(g.name), c = w && !w.pins ? S.L.cells[w.cid] : null;
  const how = ep => ep.interrupted ? (/^HWiNFO/.test(ep.cut || '') ? 'HWiNFO stopped sharing' : /^PC going to sleep/.test(ep.cut || '') ? 'PC went to sleep' : 'ended with the app') : ep.end ? 'back to normal' : 'ongoing';
  const rows = g.eps.map(ep => {
    const red = ep.level === 'RED', at = wxCurveAt(ep.redDetail || ep.detail) || String(ep.redDetail || ep.detail || '').replace(/\s*\((over|under) its line\)/, '');
    const o = [ep.end ? fmtDur(ep.end - ep.when) : '', how(ep), ep.peak ? 'peak ' + wYN(ep.peak) : ''].filter(Boolean).join(', ');
    return '<div class="wx-ep"><span class="t">' + ep.time + '</span><span class="wx-lv' + (red ? ' r' : '') + '"><i></i>' + (red ? 'red' : 'yellow') + '</span><span class="v">' + (at ? 'at ' + esc(wYN(at)) : '') + '</span><span class="o">' + esc(o) + '</span></div>';
  }).join('');
  el.querySelector('.gx-in').innerHTML = (c && c.key && host ? '<div class="wx-ch ld"></div>' : '') + '<div class="wx-eps">' + rows + '</div>';
  const ch = el.querySelector('.wx-ch'); if (ch) { if (old) ch.replaceWith(old); else wxAsk(ch, g, w); }
}
// (the chart in: from the room held for it to its own height, eased; no chart after all: it folds away)
function wxChEase(ch, h0) {
  const h1 = ch.offsetHeight; if (motionMode() === 'off' || !ch.offsetParent || Math.abs(h1 - h0) < 1) return;
  ch.style.overflow = 'hidden'; ch.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 300, easing: SUM_E }).onfinish = () => { ch.style.overflow = ''; };
}
function wxChGone(ch) {
  if (motionMode() === 'off' || !ch.offsetParent) { ch.remove(); return; }
  const cs = getComputedStyle(ch); ch.style.overflow = 'hidden';
  ch.animate([{ height: cs.height, minHeight: cs.minHeight, marginTop: cs.marginTop, marginBottom: cs.marginBottom, opacity: 1 }, { height: '0px', minHeight: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0 }], { duration: 260, easing: SUM_E }).onfinish = () => ch.remove();
}
// its history from the host: the smallest range that reaches back to it (1 h, 6 h, 12 h, 24 h of minutes, 7 days of 10
// minutes); older than that, no chart
function wxAsk(ch, g, w) {
  const c = S.L.cells[w.cid], now = Date.now() / 1000, s = g.first.when.getTime() / 1000;
  const e = g.end ? g.end.getTime() / 1000 : g.ongoing ? now : g.last.when.getTime() / 1000 + 60;
  // (around it: at least 10 minutes and 8 of the range's points each side, more for a long one: fewer points read as
  // a broken graph)
  let range = null, a = 0, b = 0;
  for (const [rg, span, step] of [['1h', 3600, 60], ['6h', 6 * 3600, 60], ['12h', 12 * 3600, 60], ['24h', 86400, 60], ['7d', 7 * 86400, 600]]) {
    const pad = Math.max(600, (e - s) * 0.5, 8 * step);
    if (now - (s - pad) <= span) { range = rg; a = s - pad; b = Math.min(now, e + pad); break; }
  }
  if (!range) { ch.remove(); return; }
  // (a fan off its curve: the temperature it follows too, for a line of what its curve wanted; no answer for it in
  // 5 s: the chart without that line)
  const cs = w.curve && c.curve && c.curve.src && c.curve.src !== c.key && Array.isArray(c.curve.pts) && c.curve.pts.length > 1 ? c.curve.src : null;
  const pair = cs ? { got: {}, done: false } : null;
  for (const key of cs ? [c.key, cs] : [c.key]) {
    const k = key + '|' + range, o = { ch, g, w, a, b, pair, key }, ws = wxWait.get(k);
    if (ws) ws.push(o); else { wxWait.set(k, [o]); send({ t: 'hist', key, range }); }
  }
  if (pair) setTimeout(() => { const fm = pair.got[c.key]; if (!pair.done && fm && ch.isConnected) { pair.done = true; wxChart({ ch, g, w, a, b }, fm); } }, 5000);
}
// the host's history in (onHost's 'hist'): the charts waiting for it drawn; true when only they wanted it (the cell
// popup asking for the same key and range gets it too)
function wxTake(m) {
  const k = m.key + '|' + m.range, ws = wxWait.get(k); if (!ws) return false;
  wxWait.delete(k);
  for (const o of ws) if (o.ch.isConnected) wxChart(o, m);
  const c = modalCid != null ? cellAt(modalCid) : null;
  return !(c && histKey(c) === m.key && bigRange === m.range);
}
// a row's chart, the session chart's look: its reading over the minutes around it
// (1-minute peaks, the averages for a line that warns below; 10-minute ones at 7 days), its lines dashed, the time over
// them shaded, round steps on the right, clock ticks under it, a legend, and the minute under the pointer read out
const WXC = {}; let wxN = 0, wxHz = null;
function wxChart(o, m) {
  if (o.pair) {   // (a fan off its curve: drawn once both its own and its temperature's history are in)
    const p = o.pair; if (p.done) return;
    p.got[o.key] = m; const c0 = S.L.cells[o.w.cid];
    if (!c0 || !c0.curve || !p.got[c0.key] || !p.got[c0.curve.src]) return;
    p.done = true; o = { ch: o.ch, g: o.g, w: o.w, a: o.a, b: o.b, temp: p.got[c0.curve.src] }; m = p.got[c0.key];
  }
  const { ch, g, w, a, b } = o, c = S.L.cells[w.cid];
  if (!c || !Array.isArray(m.avg) || !Array.isArray(m.max)) { wxChGone(ch); return; }
  // (a fan on its curve: the minutes' averages, its own and what its curve wanted from the temperature's)
  const cv = w.curve && c.curve && Array.isArray(c.curve.pts) && c.curve.pts.length > 1 ? c.curve : null, tm = cv && o.temp && Array.isArray(o.temp.avg) && o.temp.step ? o.temp : null;
  const r = BYKEY.get(c.key), under = g.eps.some(ep => /\(under its line\)/.test(ep.detail)), src = under || cv ? m.avg : m.max, n = src.length, t0 = m.end - (n - 1) * m.step;
  const pts = [], exp = [];
  const tAt = t => { const j = Math.round((t - (tm.end - (tm.avg.length - 1) * tm.step)) / tm.step), v = j >= 0 && j < tm.avg.length ? tm.avg[j] : null; return v == null || !isFinite(v) ? null : +v; };
  for (let i = 0; i < n; i++) { const t = t0 + i * m.step; if (t + m.step <= a || t > b) continue; const v = src[i]; pts.push([t, v == null || !isFinite(v) ? null : +v]); if (tm) { const tv = tAt(t); exp.push(tv === null ? null : interp(cv.pts, tv)); } }
  const vs = pts.filter(p => p[1] !== null); if (vs.length < 2) { wxChGone(ch); return; }
  const gl = w.curve || !gatesOn(c.gates) ? {} : gateLines(c.gates), lines = [], side = (y, rr) => { if (y !== undefined) lines.push([y, 'y']); if (rr !== undefined) lines.push([rr, 'r']); };
  if (gl.below === under) side(gl.y, gl.r); else side(gl.y2, gl.r2);
  const k = gbK(r), dec = decOfCell(c, r), u = unitOf(r), val = x => lnTxt(x * k, dec, r, under) + (u ? ' ' + u : ''), name = cellName(c);
  const ex = exp.some(x => x !== null) ? exp : null, srcR = cv ? BYKEY.get(cv.src) : null;
  // (round steps, about 4 of them, like the session chart's, from a little under the lowest to a little over the highest)
  const all = vs.map(p => p[1]).concat(lines.map(l => l[0]), ex ? ex.filter(x => x !== null) : []), mn = Math.min(...all), mx = Math.max(...all), span = mx - mn || Math.abs(mx) * 0.1 || 1;
  const raw = span * 1.25 / 4, pw = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(s => s * pw).find(s => s >= raw);
  let lo = Math.floor((mn - span * 0.08) / step) * step, top = Math.ceil((mx + span * 0.08) / step) * step;
  if (mn >= 0) lo = Math.max(0, lo);
  if (top - lo < 2 * step) { top += step; if (lo - step >= 0 || mn < 0) lo -= step; }
  const N = pts.length, Wd = N * 10, H = 140, A = pts[0][0], B = A + N * m.step, now = Date.now() / 1000;
  const X = i => ((i + 0.5) * 10).toFixed(1), XT = t => ((t - A) / (B - A) * Wd).toFixed(1), Y = v => (H - (Math.max(lo, Math.min(top, v)) - lo) / (top - lo) * H).toFixed(1);
  let grid = '', yl = '';
  for (let v = lo; v <= top + 1e-9; v += step) { grid += '<line x1="0" x2="' + Wd + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>'; yl += '<span style="top:' + (+Y(v) / H * 100).toFixed(2) + '%">' + esc(lnTxt(v * k, dec, r, false)) + '</span>'; }
  let sh = '';
  for (const ep of g.eps) { const s = Math.max(A, ep.when.getTime() / 1000), e = Math.min(B, ep.end ? ep.end.getTime() / 1000 : ep.interrupted ? s : now); if (e > s) sh += '<rect class="w' + (ep.level === 'RED' ? 'r' : 'y') + '" x="' + XT(s) + '" y="0" width="' + Math.max(2, XT(e) - XT(s)).toFixed(1) + '" height="' + H + '"/>'; }
  const lns = lines.map(([v, l]) => '<line class="w' + l + '" x1="0" x2="' + Wd + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>').join('');
  // (runs of minutes with a value; one on its own between gaps a short dash; what its curve wanted dashed, under it)
  let ln = '', run = [];
  if (ex) { let er = []; const ef = () => { if (er.length > 1) ln += '<polyline class="ca" points="' + er.map(i => X(i) + ',' + Y(ex[i])).join(' ') + '"/>'; else if (er.length === 1) ln += '<polyline class="ca" points="' + (+X(er[0]) - 3) + ',' + Y(ex[er[0]]) + ' ' + (+X(er[0]) + 3) + ',' + Y(ex[er[0]]) + '"/>'; er = []; }; ex.forEach((v, i) => { if (v === null) ef(); else er.push(i); }); ef(); }
  const flush = () => { if (run.length > 1) ln += '<polyline class="fp" points="' + run.map(i => X(i) + ',' + Y(pts[i][1])).join(' ') + '"/>'; else if (run.length === 1) ln += '<polyline class="fp" points="' + (+X(run[0]) - 3) + ',' + Y(pts[run[0]][1]) + ' ' + (+X(run[0]) + 3) + ',' + Y(pts[run[0]][1]) + '"/>'; run = []; };
  pts.forEach((p, i) => { if (p[1] === null) flush(); else run.push(i); }); flush();
  // (clock ticks: its ends, and the round minutes between them, as the session chart has them)
  const spanM = (B - A) / 60, every = spanM > 960 ? 180 : spanM > 480 ? 60 : spanM > 90 ? 30 : spanM > 40 ? 15 : spanM > 15 ? 5 : 1, tz = new Date(A * 1000).getTimezoneOffset() * 60;
  let tk = '<span class="e0">' + hhmm(A) + '</span>';
  for (let t = Math.ceil((A - tz) / 60 / every) * every * 60 + tz; t < B; t += every * 60) { const pc = (t - A) / (B - A) * 100; if (pc > 9 && pc < 91 && hhmm(t) !== hhmm(B)) tk += '<span style="left:' + pc.toFixed(2) + '%">' + hhmm(t) + '</span>'; }
  tk += '<span class="e1">' + hhmm(B) + '</span>';
  const h0 = ch.offsetHeight, id = ch._wx || (ch._wx = ++wxN);
  WXC[id] = { pts, step: m.step, lo, top, lines, under, val, name, yn: isYN(r), exp: ex };
  const fc = cellTint(w.cid);
  ch.innerHTML = '<div class="gx-tl wx-tl" data-w="' + id + '"' + (fc ? ' style="--fc:' + fc + '"' : '') + '><div class="gx-ch">' + esc(name) + '<span>' + (m.step === 600 ? '10-minute' : '1-minute') + (under || cv ? ' averages' : ' peaks') + (cv ? ', the time off its curve shaded' : ', the time over its lines shaded') + '</span></div>' +
    '<div class="gx-hz wx-hz"><div class="gx-tr f"><span class="l">' + esc(u || 'value') + '</span><span class="gx-plot"><svg class="gx-fpsc" viewBox="0 0 ' + Wd + ' ' + H + '" preserveAspectRatio="none">' + grid + sh + lns + ln + '</svg><i class="gx-gd"></i><i class="gx-dot fp"></i></span><span class="gx-yax">' + yl + '</span></div><div class="gx-tip"></div></div>' +
    '<div class="gx-tr"><span></span><span class="gx-ticks">' + tk + '</span><span></span></div>' +
    '<div class="gx-tr"><span></span><span class="gx-leg"><span><b class="ln fp"></b>' + esc(name) + '</span>' + lines.map(([v, l]) => '<span><b class="wl ' + l + '"></b>' + (l === 'r' ? 'red' : 'yellow') + ' <i>' + esc(val(v)) + '</i></span>').join('') +
    (ex ? '<span><b class="ln ca"></b>its curve, from ' + esc(srcR ? srcR.label : 'its temperature') + '</span>' : '') +
    (sh ? '<span><b class="wsh"></b>' + (cv ? 'off its curve' : 'over the line') + '</span>' : '') + '</span><span></span></div></div>';
  ch.classList.remove('ld'); wxChEase(ch, h0);
}
// the hover read-out: the minute under the pointer, its guide and dot, its value and whether it was past a line
function wxHover(hz, e) {
  if (wxHz && wxHz !== hz) wxHz.classList.remove('hv');
  wxHz = hz; if (!hz) return;
  const T = WXC[hz.closest('.wx-tl').dataset.w], plot = hz.querySelector('.gx-plot'); if (!T || !plot) return;
  const pr = plot.getBoundingClientRect(), f = (e.clientX - pr.left) / Math.max(1, pr.width);
  if (f < 0 || f > 1) { hz.classList.remove('hv'); return; }
  const N = T.pts.length, i = Math.max(0, Math.min(N - 1, Math.floor(f * N))), at = ((i + 0.5) / N * 100).toFixed(3) + '%', t = T.pts[i][0], raw = T.pts[i][1], v = raw === null && T.yn ? 0 : raw;   // (a Yes/No reading's empty minute: No; past no line)
  hz.querySelector('.gx-gd').style.left = at;
  const d = hz.querySelector('.gx-dot'); d.style.display = v === null ? 'none' : '';
  if (v !== null) { d.style.left = at; d.style.top = ((1 - (Math.max(T.lo, Math.min(T.top, v)) - T.lo) / (T.top - T.lo)) * 100).toFixed(2) + '%'; }
  const past = raw === null ? [] : T.lines.filter(([lv]) => T.under ? v <= lv : v >= lv).map(x => x[1]);
  let h = '<b>' + hhmm(t) + (T.step === 600 ? ' to ' + hhmm(t + 600) : '') + '</b>' + (v === null ? '<span>no reading</span>' : '<span>' + esc(T.name) + ' <em>' + esc(T.val(v)) + '</em></span>');
  if (T.exp && T.exp[i] != null) h += '<span>its curve <em>' + esc(T.val(T.exp[i])) + '</em></span>';   // (a fan: what its curve wanted that minute)
  if (past.length) { const red = past.includes('r'); h += '<span><i class="w' + (red ? 'r' : 'y') + '"></i>' + (T.under ? 'under' : 'over') + ' its ' + (red ? 'red' : 'yellow') + ' line</span>'; }
  const tip = hz.querySelector('.gx-tip');
  if (tip._h !== h) { tip.innerHTML = h; tip._h = h; }
  const hr = hz.getBoundingClientRect(), gx = pr.left - hr.left + (i + 0.5) / N * pr.width, tw = tip.offsetWidth;
  tip.style.left = (gx + 14 + tw > hr.width ? gx - 14 - tw : gx + 14).toFixed(1) + 'px';
  hz.classList.add('hv');
}
$('wlist').addEventListener('pointermove', e => wxHover(e.target.closest && e.target.closest('.wx-hz'), e));
$('wlist').addEventListener('pointerleave', () => wxHover(null));
$('wsum').addEventListener('pointerleave', () => { if (WX.sumStale) { WX.sumStale = false; wxSum(); } });
// (a row or the summary bar: Enter or Space opens it, as in Sessions; clicked, it takes the focus, Tab doesn't walk them)
for (const id of ['wlist', 'wsum']) $(id).addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.gx-row, .gx-srow')) { e.preventDefault(); e.target.click(); } });
// (quick clicks, one after another, aren't a word picked: no click is lost)
$('wsum').addEventListener('mousedown', e => { if (e.detail > 1 && e.target.closest('.gx-srow')) e.preventDefault(); });
$('wlist').addEventListener('mousedown', e => { if (e.detail > 1 && e.target.closest('.gx-row')) e.preventDefault(); });
$('wsum').addEventListener('click', e => {
  const t = e.target, pk = gxPicked(e, $('wsum'));
  // (its row opens and shuts it, like a session's; what opened under it stays open under clicks)
  if (t.closest('.gx-srow')) { if (!pk) wxSet({ open: !WX.open }); return; }
  const mb = t.closest('.gx-menu button'); if (mb) { wxSet({ cell: mb.dataset.cell || null, menu: false }); return; }
  if (t.closest('[data-flt]')) { const had = document.activeElement === t.closest('[data-flt]'); S.listFilt.w = !S.listFilt.w; saveState(); wxSum(); wShow = 300; wxList(); fltBack(wmodal, had); if (motionMode() !== 'off') $('wlist').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: SUM_E }); return; }
  if (t.closest('.gx-dd')) { wxSet({ menu: !WX.menu }); return; }
  const pb = t.closest('.gx-per button'); if (pb) { if (perPick(pb.dataset.p) === WX.period && !WX.W.whole()) WX.W.set(0, 1, true); else wxSet({ period: perPick(pb.dataset.p), menu: false }); return; }   // (the period again: all of it)
  const gr = t.closest('.gx-gr'); if (gr && !pk) { wxSet({ cell: WX.cell === gr.dataset.cell ? null : gr.dataset.cell, menu: false }); return; }
  if (WX.menu) wxSet({ menu: false });
});
// (the cell list shuts on a click anywhere else; inside the bar its own click does it)
document.addEventListener('pointerdown', e => { if (WX.menu && !e.target.closest('#wsum')) wxSet({ menu: false }); });
$('wlist').addEventListener('click', e => {
  if (e.target.closest('#wMore')) {
    const card = $('wlist').closest('.mcard'), st = card.scrollTop, keep = new Set([...$('wlist').querySelectorAll('.gx-sess.open')].map(x => x.dataset.k));   // (the rows open before stay open)
    wShow += 300; drawWarnList(keep);
    card.scrollTop = st; return;
  }
  if (e.target.closest('#wbMore')) { const card = $('wlist').closest('.mcard'), st = card.scrollTop; wbShow += 300; wbRender(wbText); card.scrollTop = st; return; }
  const pg = e.target.closest('.gx-purge'); if (pg) { pkPurge('w', pg.closest('.gx-sess')); return; }   // (a bin row's own button: not a pick)
  if (PK.w.mode) { const s = e.target.closest('.gx-sess'); if (s) pkToggle('w', s); return; }   // (picking: a click picks)
  const r = e.target.closest('.gx-row'); if (!r) return;
  const el = r.parentNode; wxFill(el, wGroups[+el.dataset.g]);
  el.classList.toggle('open'); r.setAttribute('aria-expanded', el.classList.contains('open'));
  if (el.classList.contains('open')) centreOpen(el);   // (to the middle, like a session)
});

