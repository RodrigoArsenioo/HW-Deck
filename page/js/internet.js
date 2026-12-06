// ---------- the internet: its cell (download now big, upload now under it, the graph of download) and its
// popup: the adapter and its link, and the speed test when it is on in Settings: Test now, the last test's download,
// upload and ping, when the next one runs, Test every (the same setting as in Settings), the list of tests. Off:
// nothing of it. The host measures (Net, src/Net.cs); the tick's "net" carries it ----------
const NETD = 'hwdeck.0/netdown', NETU = 'hwdeck.0/netup';
const NET_I = '<svg viewBox="0 0 24 24"><path d="M8 5v14M4.5 15.5L8 19l3.5-3.5M16 19V5M12.5 8.5L16 5l3.5 3.5"/></svg>';
const GAUGE_I = '<svg viewBox="0 0 24 24"><path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/></svg>';
const NET_EVERY = [['4', '4h'], ['8', '8h'], ['12', '12h'], ['24', '24h'], ['0', 'Off']];
const NET_DN = '<svg viewBox="0 0 24 24" aria-label="download"><path d="M12 5v14M6.5 13.5L12 19l5.5-5.5"/></svg>', NET_UP = '<svg viewBox="0 0 24 24" aria-label="upload"><path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/></svg>';
const nf1 = v => v == null || !isFinite(v) ? '--' : v < 100 ? (+v).toFixed(1) : String(Math.round(v));   // (one decimal under 100, whole above)
const nDay = at => { const d = new Date(at * 1000), t = new Date(), y = new Date(t.getTime() - 86400000);
  return (d.toDateString() === t.toDateString() ? 'today ' : d.toDateString() === y.toDateString() ? 'yesterday ' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ') + hhmm(at); };
const netSeg = (cur, attr) => '<span class="seg seg3">' + NET_EVERY.map(([v, t]) => '<button ' + attr + '="' + v + '" class="' + (String(cur) === v ? 'on' : '') + '">' + t + '</button>').join('') + '</span>';
// a test's row in the list: the time, where, the ping, download and upload ("810 down, 403 up, 3 ms, Lisbon"; the
// ping and the place may be missing), or the words across
const netRow = x => { const m = /^(\d+) down, (\d+) up(?:, ([\d.]+) ms)?(?:, (.+))?$/.exec(x[1] || '');
  return '<span class="wname">' + nDay(x[0]) + '</span>' + (m ? '<span class="xn-at">' + (m[4] ? esc(m[4]) : '--') + '</span><span class="xn-p">' + (m[3] ? m[3] + '<small>ms</small>' : '--') + '</span><span class="xn-n">' + NET_DN + m[1] + '<small>Mbit/s</small></span><span class="xn-n">' + NET_UP + m[2] + '<small>Mbit/s</small></span>' : '<span class="xn-w">' + esc(x[1]) + '</span>'); };
// the speed test's moving parts: the boxes' numbers and graphs, on a clock of 30 steps a second that runs
// only while something moves. Full: download and upload count to each reading over the second to the next one, then ease
// into their end (600 ms); their graph gets a point each step. Minimal and Off: the numbers just change, a point a reading
const NT = { p: {}, d: {}, u: {}, was: null, endT: 0, pend: 0, top: 1000 };
const nbJobs = new Set(); let nbClk = 0;
const nbRun = f => { nbJobs.add(f); if (!nbClk) nbClk = setInterval(() => { const now = performance.now(); for (const j of [...nbJobs]) if (j(now) === false) nbJobs.delete(j); if (!nbJobs.size) { clearInterval(nbClk); nbClk = 0; } }, 1000 / 30); };
function nbShow(k) { const s = NT[k]; if (!s.el) return; setText(s.el, s.shown == null ? '--' : String(Math.round(s.shown))); if (s.unit) s.unit.style.display = s.shown == null ? 'none' : ''; }
function nbJob(k) {
  return now => {
    const s = NT[k]; if (!s.el || !s.el.isConnected) { s.run = false; return false; }
    if (s.to == null) s.shown = null; else { const q = Math.min(1, (now - s.t0) / s.dur); s.shown = q >= 1 ? s.to : s.from + (s.to - s.from) * (s.lin ? q : easeOut(q)); }
    nbShow(k); nbGraph(k, now);
    const more = s.to != null && (now - s.t0 < s.dur || s.live); if (!more) s.run = false;
    return more;
  };
}
// a reading for box k: live (counts to it in a straight line over 1 s), its end (eases into it in 600 ms), or one that
// just shows; null: "--" and its unit hidden
function nbTo(k, v, mode) {
  const s = NT[k];
  if (v == null) { s.to = null; s.shown = null; s.live = false; nbShow(k); nbGraph(k, performance.now()); return; }
  if (mode === 'show' || !motionOn()) { s.to = s.from = s.shown = v; s.t0 = 0; s.dur = 1; nbShow(k); nbGraph(k, performance.now()); return; }
  if (s.to === v && mode !== 'live') return;
  s.from = s.shown == null ? 0 : s.shown; s.to = v; s.t0 = performance.now(); s.dur = mode === 'live' ? 1000 : spdMs(600); s.lin = mode === 'live';
  if (!s.run) { s.run = true; nbRun(nbJob(k)); }   // (one job a box: the running one takes the new target)
}
// the rate in its box, drawn as the tiles' graphs are: a 1.4 px line, the fill under it fading down, a dot at its tip
// while its step runs (grey once it is over); across: the step's length, up: the link's speed (or the top it reached)
function nbGraph(k, now) {
  const s = NT[k]; if (k === 'p' || !s.cv) return;
  if (s.live && s.shown != null) { if (!s.gt0) s.gt0 = now; if (s.pts.length < 600) s.pts.push([Math.min(1, (now - s.gt0) / ((s.len || 4) * 1000)), s.shown]); }
  const cv = s.cv, dpr = window.devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (!w || !h) return; if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
  const x = cv.getContext('2d'); x.clearRect(0, 0, w, h);
  const P = s.pts; if (P.length < 2) return;
  let top = NT.top || 1000; for (const q of P) if (q[1] > top) top = q[1];
  const col = s.live ? '#7c7c7c' : '#5a5a5a', pad = 4 * dpr, X = v => 1 + v * (w - 2 - pad), Y = v => h - 1.5 * dpr - Math.min(1, v / top) * (h - 1.5 * dpr - pad);
  x.beginPath(); P.forEach((q, i) => i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1])));
  x.strokeStyle = col; x.globalAlpha = 0.9; x.lineWidth = 1.4 * dpr; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke();
  x.lineTo(X(P[P.length - 1][0]), h); x.lineTo(X(P[0][0]), h); x.closePath();
  const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, col + '2e'); gr.addColorStop(1, col + '00'); x.globalAlpha = 1; x.fillStyle = gr; x.fill();
  if (s.live) { const t = P[P.length - 1]; x.fillStyle = col + '38'; x.beginPath(); x.arc(X(t[0]), Y(t[1]), 4.2 * dpr, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(X(t[0]), Y(t[1]), 1.9 * dpr, 0, 7); x.fill(); }
}
// the bar under the boxes (its fill scaled, not resized): aimed 1.25 s ahead at the test's speed, up to the end of the
// step, again at every reading so it never stops between them (Minimal: the 600 ms glide to where it is; Off: steps)
function nbAim(el, frac, perS, cap) {
  if (!el) return;
  if (!motionOn()) { nbBar(el, Math.min(cap, frac), motionMode() === 'off' ? 0 : 600); return; }
  const to = Math.min(cap, frac + perS * 1.25), ms = perS > 0 ? (to - frac) / perS * 1000 : 0;
  el._spdKeep = ms > 30;   // (aimed at the test's pace, not the animation speed's)
  el.style.transition = ms > 30 ? 'transform ' + Math.round(ms) + 'ms linear' : 'transform 300ms var(--e-move)';
  el.style.transform = 'scaleX(' + (ms > 30 ? to : Math.min(cap, frac)).toFixed(4) + ')';
}
const nbBar = (el, frac, ms) => { if (!el) return; el._spdKeep = false; el.style.transition = ms ? 'transform ' + ms + 'ms var(--e-move)' : 'none'; el.style.transform = 'scaleX(' + Math.max(0, Math.min(1, frac)).toFixed(4) + ')'; };
EXT.kinds.net = {
  icon: () => NET_I,
  eval(out, r) {
    const R = feed.net && feed.net.run, d = r.v, ur = BYKEY.get(NETU), u = ur ? ur.v : null;
    out.v = d; out.col = 'white';
    if (d == null || !isFinite(d)) return false;
    out.txt = nf1(d); out.utxt = 'Mbit/s';
    const sub = R ? 'speed test, ' + R.left + ' s left' : 'upload ' + nf1(u) + ' Mbit/s', short = R ? sub : 'upload ' + nf1(u);
    out.sub = sub; out.tsub = sub; out.tsubS = short; out.subS = { of: sub, s: short };
    return true;
  },
  desc: () => '<span class="xn-d"></span>',
  detail(box) {
    const N = feed.net || {}, L = N.last, R = N.run;
    const dsc = document.querySelector('#mdesc .xn-d'); if (dsc) setText(dsc, N.link || '');
    if (!N.on) { if (box._h !== '') { box.innerHTML = ''; box._h = ''; } NT.was = null; return; }
    // the frame, made once per opening: its parts change in place, so they can move
    if (!box.querySelector('.xn-st')) {
      box._h = 'xn';
      const bx = (k, lbl, unit) => '<div data-k="' + k + '"><em>' + lbl + '</em><b><span class="xn-v">--</span><small>' + unit + '</small></b>' + (k !== 'p' ? '<canvas class="xn-cv"></canvas>' : '') + '</div>';
      box.innerHTML = '<div class="xn-st"><div class="msec">speed test<button class="btn" data-net="test">' + GAUGE_I + '<span class="xn-bt">Test now</span></button></div>' +
        '<div class="xn-box3">' + bx('p', 'ping', 'ms') + bx('d', 'download', 'Mbit/s') + bx('u', 'upload', 'Mbit/s') + '</div>' +   // (ping first, as the test runs)
        '<div class="xn-fold shut xn-pw"><div><div class="xn-bar"><i></i></div></div></div>' +
        '<div class="xn-bl"><span class="xn-l"></span><span class="xn-r"></span></div>' +
        '<div class="setrow"><div>Test every</div><span class="xn-seg"></span></div></div>' +
        '<div class="xn-tw"><div class="msec">tests</div><div class="xn-tests"></div></div>';
      for (const k of ['p', 'd', 'u']) { const el = box.querySelector('[data-k="' + k + '"]'); Object.assign(NT[k], { el: el.querySelector('.xn-v'), unit: el.querySelector('b small'), cv: el.querySelector('canvas'), pts: [], live: false, gt0: 0, to: null, shown: null, len: 4 }); }
      NT.was = undefined;
    }
    const m = /(\d+(?:\.\d+)?) (G|M)bit\/s/.exec(N.link || ''); NT.top = m ? +m[1] * (m[2] === 'G' ? 1000 : 1) : 1000;
    // Test now: its tip "Testing" and the boxes cleared at the click, not at the next second (NT.pend, 4 s at most)
    const pend = !R && NT.pend && performance.now() - NT.pend < 4000; if (R) NT.pend = 0;
    const live = R || (pend ? { p: 'ping' } : null), first = NT.was === undefined, started = !!live && !NT.was && !first, ended = !live && !!NT.was;
    NT.was = live ? Object.assign({}, live) : null;
    const btn = box.querySelector('[data-net="test"]'); btn.disabled = !!live; const btt = live ? 'Testing' : ''; if (btn.title !== btt) btn.title = btt;   // (its word stays "Test now" while one runs; the reason is its tip)
    const seg = box.querySelector('.xn-seg'), sh = netSeg(N.every, 'data-net-every'); if (seg._h !== sh) { seg.innerHTML = sh; seg._h = sh; }
    // the boxes: ping shows once known; download and upload count to each reading while their step runs, and ease into
    // their end when it is over
    if (started) for (const k of ['p', 'd', 'u']) { NT[k].pts = []; NT[k].gt0 = 0; NT[k].live = false; nbTo(k, null); }
    if (R) {
      if (R.ping != null && NT.p.to == null) nbTo('p', R.ping, 'show');
      if (R.p === 'down' && R.d != null) { NT.d.live = true; NT.d.len = R.pl || 4; nbTo('d', R.d, first ? 'show' : 'live'); }
      else if (R.p === 'up') {
        if (NT.d.live) { NT.d.live = false; nbTo('d', R.d, 'end'); } else if (NT.d.to == null && R.d != null) nbTo('d', R.d, 'show');
        if (R.u != null) { NT.u.live = true; NT.u.len = R.pl || 4; nbTo('u', R.u, first ? 'show' : 'live'); }
      }
    } else if (!pend) {
      NT.d.live = NT.u.live = false;
      nbTo('d', L ? L.d : null, ended ? 'end' : 'show'); nbTo('u', L ? L.u : null, ended ? 'end' : 'show'); nbTo('p', L ? L.ping : null, 'show');
    }
    // the bar: aimed ahead at the test's own speed at every reading, so it moves steadily; full and folded away at the end
    const pw = box.querySelector('.xn-pw'), bar = box.querySelector('.xn-bar i');
    if (R) {
      pw.classList.remove('shut'); clearTimeout(NT.endT); NT.endT = 0;
      if (started || first) { nbBar(bar, R.pct / 100, 0); void bar.offsetWidth; }
      nbAim(bar, R.pct / 100, R.all ? 1 / R.all : 0, R.pe != null ? R.pe / 100 : 1);
    } else if (pend) { pw.classList.remove('shut'); if (started) nbBar(bar, 0, 0); }
    else if (ended) { nbBar(bar, 1, 300); clearTimeout(NT.endT); NT.endT = setTimeout(() => { pw.classList.add('shut'); NT.endT = 0; }, spdMs(450)); }
    else if (!NT.endT) pw.classList.add('shut');
    // the line under: what it tests and the seconds left, or the last test and the next
    const l = box.querySelector('.xn-l'), r = box.querySelector('.xn-r');
    const lh = live ? '<em>testing</em> ' + ({ ping: 'ping', down: 'download', up: 'upload' })[live.p] : L ? '<em>last</em> ' + nDay(L.at) : 'no test yet';
    const rh = R ? R.left + ' s left' : pend ? '' : !+N.every ? 'only by the button' : N.next ? '<em>next</em> ' + hhmm(N.next) : '';
    if (l._h !== lh) { l.innerHTML = lh; l._h = lh; } if (r._h !== rh) { r.innerHTML = rh; r._h = rh; }
    box.querySelector('.xn-st > .xn-bl').classList.toggle('xn-run', !!live);
    // the tests: rows kept by their time; a new one folds open on top, the running one turns into its result (a fade)
    // (the list in columns, in the test's order: the time, where, the ping, download and upload with their arrows;
    // a skipped or failed test reads across)
    const list = box.querySelector('.xn-tests'), rows = (R ? [[R.at, 'running', 1]] : []).concat((N.tests || []).filter(x => !R || x[0] !== R.at));
    box.querySelector('.xn-tw').style.display = rows.length ? '' : 'none';
    const fill = !list.children.length, slide = motionMode() !== 'off', keyOf = x => String(x[0]) + (String(x[1]).startsWith('skipped') ? 's' : '');
    let prev = null;
    for (const x of rows) {
      const key = keyOf(x); let f = list.querySelector(':scope > [data-at="' + key + '"]');
      if (!f) {
        f = document.createElement('div'); f.className = 'xn-fold' + (fill || !slide ? '' : ' shut'); f.dataset.at = key; f.innerHTML = '<div><div class="wrow xn-row"></div></div>';
        if (!fill && slide) requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('shut')));
      }
      if (prev ? prev.nextSibling !== f : list.firstChild !== f) { if (prev) prev.after(f); else list.prepend(f); }
      const w = f.querySelector('.wrow'), h = netRow(x); w.classList.toggle('now', !!x[2]);
      if (w._h !== h) { const had = w._h != null; w.innerHTML = h; w._h = h; if (had && motionOn()) { w.classList.remove('xn-swap'); void w.offsetWidth; w.classList.add('xn-swap'); } }
      prev = f;
    }
    const keys = new Set(rows.map(keyOf)); for (const f of [...list.children]) if (!keys.has(f.dataset.at)) f.remove();
  }
};
// Upload now: the Internet cell's exact mirror (same style, subtitle, icon). Its arrows, its value with one decimal
// under 100, download now under it (the speed test's seconds while one runs), no lines, the same popup (the adapter,
// the speed test)
EXT.kinds.netup = Object.assign({}, EXT.kinds.net, {
  eval(out, r) {
    const R = feed.net && feed.net.run, u = r.v, dr = BYKEY.get(NETD), d = dr ? dr.v : null;
    out.v = u; out.col = 'white';
    if (u == null || !isFinite(u)) return false;
    out.txt = nf1(u); out.utxt = 'Mbit/s';
    const sub = R ? 'speed test, ' + R.left + ' s left' : 'download ' + nf1(d) + ' Mbit/s', short = R ? sub : 'download ' + nf1(d);
    out.sub = sub; out.tsub = sub; out.tsubS = short; out.subS = { of: sub, s: short };
    return true;
  }
});
