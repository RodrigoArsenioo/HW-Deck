// ---------- Tasks: Performance, Startup, Services, Users ----------
// ---- Performance: five tiles, the one picked drawn big, and who is using it. Usage is Tasks' own; temperatures, power
// and the hours before the tab was opened are HWiNFO's, found by their labels as Starter finds them ----
let tkRd = null, tkRdN = null;
function tkReads() {
  if (tkRd && tkRdN === READ) return tkRd; tkRdN = READ;
  const sn = r => SENS[r.s] ? SENS[r.s].name : '', find = (res, ok) => { for (const re of res) { const r = READ.find(x => re.test(x.label) && (!ok || ok(sn(x)))); if (r) return r.key; } return null; };
  const names = [...new Set(READ.map(sn))], gpus = names.filter(n => ST_GPU.test(n)), gn = gpus.find(n => !stIntegrated(n)) || gpus[0], tag = gn && gn.match(ST_GPU)[0], G = n => !!tag && n.startsWith(tag), C = n => /^CPU \[#0\]/.test(n), cn = names.find(C);
  const dr = new Map(); for (const n of names) { const l = (/^(?:S\.M\.A\.R\.T\.|Drive): .*\[([A-Z]):\]/.exec(n) || [])[1]; if (!l || dr.has(l)) continue; const r = READ.find(x => sn(x) === n && /^Drive Temperature$/.test(x.label)) || READ.find(x => sn(x) === n && x.t === 'temp'); if (r) dr.set(l, r.key); }
  const sticks = names.filter(n => /DIMM/i.test(n)).map(n => { const r = READ.find(x => sn(x) === n && x.t === 'temp'); return r && r.key; }).filter(Boolean);
  return tkRd = { cn: cn ? (cn.split(': ')[1] || '').replace(/\((R|TM)\)/gi, '').trim() : '', gn: gn ? (gn.split(': ')[1] || '').replace(/\((R|TM)\)/gi, '').trim() : '', cpuu: find([/^Total CPU Usage$/], C), cput: find([/^CPU \(Tctl\/Tdie\)$/, /^CPU Package$/, /^CPU \(Tctl\)$/, /^CPU Die \(average\)$/, /^Core Max$/], C), cpuw: find([/^CPU Package Power$/, /^CPU PPT$/], C), cpuc: find([/^Core Clocks \(avg\)$/, /^Average Effective Clock$/, /^Core 0 .*Clock/, /^P-core 0 Clock$/], C),
    gpuu: find([/^GPU Core Load$/, /^GPU Utilization$/, /^GPU D3D Usage$/], G), gput: find([/^GPU Temperature$/], G), gpuh: find([/^GPU Hot ?Spot Temperature$/i, /^GPU Junction Temperature$/], G), gpum: find([/^GPU Memory Junction Temperature$/], G), gpuw: find([/^GPU Power$/, /^Total Board Power( \(TBP\))?$/, /^GPU ASIC Power$/], G), gpuv: find([/^GPU Memory Allocated$/, /^GPU D3D Memory Dedicated$/, /^GPU Memory Used$/], G), gpuc: find([/^GPU Clock$/, /^GPU Core Clock$/, /^GPU Effective Clock$/], G), gpuf: find([/^GPU Fan1?$/, /^GPU Fan 1$/, /^GPU Fan/], G),
    ramu: find([/^Physical Memory Used$/]), dr: [...dr], sticks, netd: BYKEY.has(NETD) ? NETD : null, netu: BYKEY.has(NETU) ? NETU : null };
}
// (what it streams beside the view's own cells, only while it is open: cellKeys)
const tkKeys = () => { if (!TK.on || TK.tab !== 'performance') return []; const R = tkReads(); return ['cpuu', 'cput', 'cpuw', 'cpuc', 'gpuu', 'gput', 'gpuh', 'gpum', 'gpuw', 'gpuv', 'gpuc', 'gpuf', 'ramu', 'netd', 'netu'].map(k => R[k]).concat(R.dr.map(d => d[1]), R.sticks).filter(Boolean); };
const tkRv = k => { const r = k && BYKEY.get(k); return r && r.v != null && isFinite(r.v) ? r : null; };
const tkRt = (k, d) => { const r = tkRv(k); return r ? [r.v.toLocaleString('en-US', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }), r.unit] : k && BYKEY.has(k) && performance.now() - TK.pageAt < 4000 ? ['\u00a0', ''] : null; };   // (just opened: its place is kept, so nothing moves when it comes)
const tkTemps = R => { const l = R.dr.map(d => tkRt(d[1])).filter(Boolean).sort((a, b) => b[0] - a[0]); return l.length ? l[0].join(' ') : ''; };   // (the warmest drive; each one's own below its free space)
const TK_PERF = { cpu: { n: 'CPU', long: 'cpuu', use: 'Using the CPU', max: 100 }, gpu: { n: 'GPU', long: 'gpuu', use: 'Using the GPU', max: 100 }, ram: { n: 'Memory', long: 'ramu', use: 'Using memory' }, disk: { n: 'Disk', use: 'Using the disks' }, net: { n: 'Network', use: 'Using the network' } };
const TK_RNG = [['15m', 0], ['1h', 60], ['6h', 60], ['24h', 60], ['7d', 600]];
// its 15 min by 6 s: HWiNFO's own seconds where there are any (it was there before the tab was), else what was seen here
// (Network: down and up, added. Disk: the host's own count of the drives, by the same 6 s)
function tkPerfSeries(k) {
  const own = tkRunSeries(k), R = tkReads(), a = Array(NB).fill(null), b0 = Math.floor((TK.ts || nowTs) / BUCKET) - NB + 1;
  if (k === 'disk') { const p = TK.pc && TK.pc.past; if (!p) return own; for (let i = 0; i < NB; i++) { const v = p[b0 + i - p[0] + 1]; if (b0 + i >= p[0] && v != null) a[i] = v; } }
  else {
    const l = (k === 'net' ? [R.netd, R.netu] : [R[TK_PERF[k].long]]).filter(q => q && BYKEY.has(q) && rings.has(q)); if (!l.length) return own;
    for (const q of l) { const f = k === 'ram' ? /^GB$/i.test(BYKEY.get(q).unit) ? GBK : 1024 : k === 'net' ? 1.25e5 : 1; buckets({ key: q }).forEach(x => { const i = x.b - b0; if (x.v != null && i >= 0 && i < NB) a[i] = (a[i] || 0) + x.v * f; }); }
  }
  while (own.length < NB) own.unshift(null); return a.map((v, i) => own[own.length - NB + i] != null ? own[own.length - NB + i] : v);
}
function tkPerformance() {
  const pill = '<span class="ri still"></span>';
  $('tkBody').innerHTML = '<div class="tkperf"><div class="tg tm5">' + Object.keys(TK_PERF).map(k => '<button class="tile' + (k === TK.perf ? ' pick' : '') + '" data-p="' + k + '"><div class="tn">' + tkSvg(k) + '<span>' + TK_PERF[k].n + '</span></div><div class="tv"></div><div class="tc"></div><div class="sp2"></div></button>').join('') + '</div><div class="tmside with"><section class="card pg"><div class="ch"><span class="pi"></span><span class="cn"></span><span class="rng" id="tkRng">' + pill + TK_RNG.map(r => '<button data-g="' + r[0] + '" class="' + (r[0] === TK.range ? 'on' : '') + '">' + r[0] + '</button>').join('') + '</span></div><div class="gq"><i class="hi"></i><div class="sp2" id="tkBig"></div><u class="no"></u><span class="tipx no"></span></div><div class="ax"><span></span><span>now</span></div><div class="pfs"></div></section><section class="card us"><div class="ch"><span class="cn"></span></div><div class="vert"></div></section></div></div>';
  const b = $('tkBody'); b.querySelector('.tm5').onclick = e => { const t = e.target.closest('[data-p]'); if (!t || t.dataset.p === TK.perf) return; const l = Object.keys(TK_PERF), d = Math.sign(l.indexOf(t.dataset.p) - l.indexOf(TK.perf)); const pg = b.querySelector('.pg:not(.was)'), h0 = pg.offsetHeight; for (const x of b.querySelectorAll('.pg:not(.was), .us:not(.was)')) tkCardOut(x, -d * 8); if (pg._ha) pg._ha.cancel(); TK.perf = t.dataset.p; TK.long = null; saveState(); for (const x of b.querySelectorAll('.tm5 .tile')) x.classList.toggle('pick', x === t); tkPerfAsk(); tkPerfTick(true); const h1 = pg.offsetHeight;
    if (NAR() && motionMode() !== 'off' && Math.abs(h1 - h0) >= 1) { const a = pg._ha = pg.animate([{ boxSizing: 'border-box', height: h0 + 'px', overflow: 'clip' }, { boxSizing: 'border-box', height: h1 + 'px', overflow: 'clip' }], { duration: 300, easing: EASE }); a.onfinish = a.oncancel = () => { if (pg._ha === a) pg._ha = null; }; }   // (upright the card is as tall as its numbers: the one under it goes along)
    if (motionMode() !== 'off') for (const x of b.querySelectorAll('.pg:not(.was) :is(.pi svg, .cn, .gq, .ax, .pfs), .us:not(.was) :is(.cn, .vert)')) x.animate([{ transform: 'translateX(' + d * 1.4 * tkFs() + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 50, fill: 'backwards', easing: EASE }); };   // (what is in the two cards comes in from its tile's side, what was in them goes to the other; the cards stay)
  $('tkRng').onclick = e => { const t = e.target.closest('[data-g]'); if (!t) return; if (t.dataset.g === '15m' && TK.range !== '15m') tkBigOut(); TK.range = t.dataset.g; TK.long = null; for (const x of $('tkRng').querySelectorAll('button')) x.classList.toggle('on', x === t); tkPills(); tkPerfAsk(); tkPerfTick(true); if (TK.range === '15m') tkFadeIn($('tkBig'), 260); };
  b.querySelector('.us .vert').onclick = e => { const r = e.target.closest('[data-id]'); if (!r) return; const id = +r.dataset.id, x = TK.apps.get(id), one = TK.flat && x ? x.pid : 0; if (TK.q || TK.pre) { clearTimeout(TK.qT); $('tkq').value = TK.q = TK.pre = ''; $('tkqx').hidden = true; } if (x) TK.shut.delete(x.kind); TK.still = true; tkTab('programs'); tkSelect(id, one); TK.still = false; TK.ys = null; TK.moved = 0; tkList(true); tkShow(one ? 'p' + one : 'a' + id); TK.ys = null; tkList(); };
  const g = b.querySelector('.gq'); g.onpointermove = e => { TK.at = (e.clientX - g.getBoundingClientRect().left) / g.clientWidth; tkPerfTip(); }; g.onpointerleave = () => { TK.at = null; tkPerfTip(); };
  tkPills(true); tkPerfAsk(); tkPerfTick(true);
}
// (a copy of what a card shows, without the card, on its way out)
function tkCardOut(c, x) {
  const s = motionMode() !== 'off' && !document.hidden && tkSpot(c); if (!s) return; for (const o of c.parentNode.querySelectorAll(':scope > .was[data-of="' + (c.matches('.pg') ? 'pg' : 'us') + '"]')) o.remove();
  const g = c.cloneNode(true), A = c.querySelectorAll('canvas'); g.querySelectorAll('canvas').forEach((v, i) => { if (A[i].width) v.getContext('2d').drawImage(A[i], 0, 0); }); for (const e of g.querySelectorAll('[id]')) e.removeAttribute('id'); g.classList.add('was'); g.dataset.of = c.matches('.pg') ? 'pg' : 'us'; g.setAttribute('aria-hidden', 'true');
  g.style.cssText = s.css + ';opacity:' + getComputedStyle(c.querySelector('.gq, .vert')).opacity + ';background:none;border-color:transparent;box-shadow:none'; for (const e of g.querySelectorAll('.rng, .gq > u, .tipx')) e.style.visibility = 'hidden'; s.p.append(g); tkOut(g, 0, x);
}
// (the line of the range before, over the new one until it is gone)
function tkBigOut() { const b = $('tkBig'), c = b && b.querySelector('canvas'); if (!c || !c.width || motionMode() === 'off') return; const g = document.createElement('div'), d = c.cloneNode(false); d.getContext('2d').drawImage(c, 0, 0); g.className = 'sp2'; g.setAttribute('aria-hidden', 'true'); g.append(d); b.after(g); tkOut(g); for (const e of $('tkBody').querySelectorAll('.gq .hi, .ax span:first-child')) tkFadeIn(e, 260); }
const tkRange = () => TK_PERF[TK.perf].long && tkReads()[TK_PERF[TK.perf].long] ? TK.range : '15m';
function tkPerfAsk() { const r = tkRange(); if (r !== '15m') { TK.longAt = Date.now(); send({ t: 'hist', key: tkReads()[TK_PERF[TK.perf].long], range: r }); } }
// (the long history's answer, when it is this graph's)
function tkHistTake(m) { if (!TK.on || TK.tab !== 'performance' || m.range !== tkRange() || m.key !== tkReads()[TK_PERF[TK.perf].long]) return false; const r = BYKEY.get(m.key), u = TK.perf === 'ram' ? r && /^GB$/i.test(r.unit) ? GBK : 1024 : 1; const had = !!TK.long; if (!had) tkBigOut(); TK.long = m.avg.map(v => v == null ? null : v * u); TK.longEnd = Number.isFinite(m.end) ? m.end : null; tkPerfTick(true); if (!had) tkFadeIn($('tkBig'), 260); return true; }
function tkPerfTick(all) {
  const b = $('tkBody'), P = b.querySelector('.tkperf'); if (!P) return; const T = tkTotals(), R = tkReads(), C = P._c || (P._c = {}), set = (k, v, f) => { if (C[k] !== v) { C[k] = v; f(v); } }, S15 = {}, full = TK.tot ? TK.tot[8] : 0, fit = TK.pc && TK.pc.ram || full, W = TK.perf, X = TK_PERF[W], fresh = C.w !== W, first = C.w == null, go = tkRolls() && !fresh;
  for (const t of P.querySelectorAll('.tm5 .tile')) {
    const k = t.dataset.p, v = S15[k] = tkPerfSeries(k); if (TK.got && k !== W) v[v.length - 1] = T[k]; tkVal(t.querySelector('.tv'), TK.got ? TKF[k](T[k]) : ['\u00a0', ''], tkRolls());
    const c = k === 'cpu' ? (tkRt(R.cput) || []).join(' ') : k === 'gpu' ? (tkRt(R.gput) || []).join(' ') : k === 'ram' ? full ? 'of ' + Math.round(fit / GBK) + ' GB' : '' : k === 'disk' && tkTemps(R) ? tkTemps(R) : TK.got ? tkCap(k, v, 6) : ''; set('c' + k, !PHONE && innerWidth < 800 ? c.replace(/^\d+ (s|min) max /, 'max ') : c, h => { const c = t.querySelector('.tc'), late = !first && !c.textContent.trim() && h.trim(); c.textContent = h; if (late) tkFadeIn(c, 200); });
    tkCc(t, k); tkGraph(t.lastChild, v, { col: t._cc, st: BUCKET, sweep: 1, n: NB, lo: 0, hi: TK_PERF[k].max || (k === 'ram' ? fit || undefined : undefined), min: k === 'disk' ? 1048576 : k === 'net' ? 1.25e5 : 1 });
  }
  // the big one
  tkCc(P.querySelector('.tmside'), W); set('w', W, () => { P.querySelector('.pg .pi').innerHTML = tkSvg(W); P.querySelector('.us .cn').textContent = X.use; }); set('t', W === 'cpu' && R.cn || W === 'gpu' && R.gn || X.n, h => { P.querySelector('.pg .cn').textContent = h; });
  const can = !!(X.long && R[X.long]), rg = tkRange(); if ($('tkRng').hidden === can) { if (!can && !first) tkLeave($('tkRng')); $('tkRng').hidden = !can; tkPills(true); if (can && !first) tkFadeIn($('tkRng'), 200, 130); }
  const wait = rg !== '15m' && !TK.long, v = rg === '15m' ? S15[W] : TK.long || []; if (rg !== '15m' && Date.now() - (TK.longAt || 0) > 60000) tkPerfAsk(); const st = rg === '15m' ? BUCKET : TK_RNG.find(r => r[0] === rg)[1], top = X.max || (W === 'ram' && fit) || tkNice(W, Math.max(0, ...v.filter(x => x != null)));
  const tl = TKF[W](top); if (!wait || fresh) set('hi', tl[0].replace(/\.0$/, '') + ' ' + tl[1], h => { P.querySelector('.gq .hi').textContent = h; });
  const span = Math.max(1, (rg === '15m' ? NB : v.length || 1) * st), s0 = (TK.ts || nowTs) - span; if (!wait || fresh) set('ax', TK.ts || nowTs ? rg === '7d' ? tkWhen(s0) : hhmm(s0) : '', h => { P.querySelector('.ax span').textContent = h; });
  const last = Math.floor((rg !== '15m' && !wait && TK.longEnd || TK.ts || nowTs) / st); if (!wait || fresh) { tkGraph($('tkBig'), v, { last, col: P.querySelector('.tmside')._cc, key: W + rg, st, sweep: 1, n: rg === '15m' ? NB : v.length, lo: 0, hi: top }); TK.big = { v, st, last, end: Math.max(TK.ts || nowTs, last * st), n: rg === '15m' ? NB : v.length, top }; } tkPerfTip();   // (another range: the old line stays until the new one is here)
  // its numbers
  const pc = TK.pc || {}, now = TKF[W](T[W]), s = [], add = (n, x, more) => { if (x && s.length < 8) s.push([n, x, more || '']); }, N = n => n == null ? null : [Math.round(n).toLocaleString('en-US'), ''];
  if (TK.got) {
    if (W === 'cpu') { add('Usage', now); add('Temperature', tkRt(R.cput)); add('Power', tkRt(R.cpuw)); add('Up for', [tkDur(TK.tot[9]), '']); add('Processes', N(TK.tot[7])); add('Threads', N(TK.tot[5])); add('Handles', N(TK.tot[6])); add('Speed', tkRt(R.cpuc)); add('Cores', pc.cores ? [pc.cores + '', ''] : null); }
    else if (W === 'gpu') { add('Usage', now); add('Temperature', tkRt(R.gput)); add('Power', tkRt(R.gpuw)); { const r = tkRv(R.gpuv); add('VRAM used', r && tkMem(r.v * (/^GB$/i.test(r.unit) ? GBK : 1024))); } add('Speed', tkRt(R.gpuc)); add('Hot spot', tkRt(R.gpuh)); add('Memory temperature', tkRt(R.gpum)); add('Fan', tkRt(R.gpuf)); }
    else if (W === 'ram') { add('Used', now); add('Free', full && tkMem(full - T.ram)); add('Committed', pc.commit && tkMem(pc.commit)); add('Commit limit', pc.commitMax && tkMem(pc.commitMax)); add('Cached', pc.cache && tkMem(pc.cache)); R.sticks.slice(0, 3).forEach((k, i) => add('Stick ' + (i + 1), tkRt(k))); }
    else if (W === 'disk') { add('Read and write', now); add('Read', pc.read != null && TKF.disk(pc.read)); add('Write', pc.write != null && TKF.disk(pc.write)); for (const d of pc.drives || []) { const t = R.dr.find(x => x[0] === d[0]), q = t && tkRt(t[1]); add('Free on ' + d[0] + ' of ' + Math.round(d[2]).toLocaleString('en-US') + ' GB', [Math.round(d[1]).toLocaleString('en-US'), 'GB'], q ? ', ' + q.join(' ') : ''); } }
    else { add('Down and up', now); add('Down', tkRt(R.netd, 1)); add('Up', tkRt(R.netu, 1)); }
  }
  const pf = P.querySelector('.pfs'); set('st', s.map(x => x[0]).join('|'), () => { pf.innerHTML = s.map(x => '<div><b></b>' + esc(x[0]) + '<span></span></div>').join(''); }); s.forEach((x, i) => { const d = pf.children[i]; tkVal(d.firstChild, x[1], go); if (d.lastChild.textContent !== x[2]) d.lastChild.textContent = x[2]; });
  // who is using it: as many as there is room for, in a steady order (tkSteady)
  const box = P.querySelector('.us .vert'), rh = box._h || 2.8 * tkFs(), most = Math.max(3, Math.floor(box.clientHeight / rh)), t1 = performance.now(), U = TK.use && TK.use.w === W && !fresh ? TK.use : (box._ys = null, tkStill(box), TK.use = { w: W, at: 0, R: new Map() }), due = t1 - U.at >= TK_SORT;
  const l0 = tkSteady(TK.live.filter(x => !TKF[W](x[W] || 0)[2]), U.R, x => x.id, (x, y) => tkShown(W, y[W]) - tkShown(W, x[W]), (x, y) => y[W] - x[W] || x.id - y.id, due ? 0 : -1), l = l0.slice(0, most); if (due) U.at = t1; U.R = new Map(l0.map((x, i) => [x.id, i])); if (l.length) tkHistWant(l.map(x => x.id));
  tkKeyed(box, box, l, x => x.id, x => { const r = document.createElement('button'); r.className = 'row'; r.dataset.id = x.id; r.innerHTML = '<span class="lbl"><span class="nm"><b class="ic"></b><span></span></span></span><span class="sp2"></span><span class="val"></span>'; r._c = {}; return r; }, (r, x) => {
    const ic = x.ic && TK.icons[x.ic] ? x.ic : ''; if (r._c.ic !== ic) { r._c.ic = ic; r.querySelector('.ic').innerHTML = tkIco(x.ic); } if (r._c.n !== x.name) { r._c.n = x.name; r.querySelector('.nm > span').textContent = x.name; } tkVal(r.lastChild, TKF[W](x[W]), go);
  });
  for (const x of l) tkGraph(box._m.get(x.id).children[1], tkSeries(x.id, W, x[W]), { col: P.querySelector('.tmside')._cc, key: W, st: 5, n: 181, lo: 0, min: W === 'ram' ? 200 * MBK : W === 'disk' ? 1048576 : W === 'net' ? 1.25e5 : 1 });
  if (l.length && Math.abs(box._h - rh) > 0.5 && all !== 2) tkPerfTick(2);
}
// a round number above the highest: 1, 2, 5, 10, 20 ... of the unit shown
function tkNice(k, m) { const u = k === 'net' ? 1.25e5 : 1048576, x = Math.max(1, m / u), p = Math.pow(10, Math.floor(Math.log10(x))); return u * p * [1, 2, 5, 10].find(q => q * p >= x * 0.999); }
function tkPerfTip() {
  const g = $('tkBody').querySelector('.gq'); if (!g) return; const u = g.querySelector('u'), t = g.querySelector('.tipx'), B = TK.big, off = v => { u.classList.toggle('no', v); t.classList.toggle('no', v); }; if (TK.at == null || !B || !B.v.length) { off(true); return; }
  const w = g.clientWidth, n = B.v.length, E = (B.end + 1) / B.st, b = B.last - n + 1, x0 = E - B.n, i = Math.floor(x0 + (TK.at * w - 1) / (w - 6) * B.n) - b, j = Math.max(0, Math.min(n - 1, i)), v = B.v[j]; if (i < 0 || v == null) { off(true); return; }
  const x = 1 + ((j === n - 1 ? E : b + j + 0.5) - x0) / B.n * (w - 6), f = TKF[TK.perf](v), at = B.st >= 60 ? (b + j) * B.st : B.end - (n - 1 - j) * B.st; off(false); u.style.left = x + 'px'; t.innerHTML = (B.st >= 600 ? tkWhen(at) : B.st >= 60 ? hhmm(at) : hhmmss(at)) + '<em>' + f[0] + ' ' + f[1] + '</em>'; const tw = t.offsetWidth; t.style.left = (x + 12 + tw > w ? x - 12 - tw : x + 12) + 'px';
}

// ---- Startup: what starts with Windows, on or off. An entry for everyone on the PC needs an administrator (shield) ----
XP.msg.tkStartup = m => { const none = !TK.su; Object.assign(TK.icons, m.icons || {}); TK.su = m.rows.map(r => ({ kind: r[0], key: r[1], name: r[2], file: r[3], path: r[4], ic: r[5], all: !!r[6], on: !!r[7], gone: !!r[8] })); tkWasIn('startup'); if (TK.on && TK.tab === 'startup') { tkStartupDraw(none); if (none) tkFadeIn($('tkSu').querySelector('tbody'), 260); } };
// (their headings sort like Programs' do: what each one goes by, and the way round its first click gives; 1 is a to z)
const TK_BY = {
  startup: { name: [x => x.name, 1], file: [x => x.file || '', 1], who: [x => x.all ? 0 : 1, 1], starts: [x => TK.was.get(x.kind + x.key + x.all) ? 1 : 0, -1] },
  services: { name: [x => x.name, 1], key: [x => x.key, 1], state: [x => TK.was.get(x.key) || 0, -1] },
  users: Object.assign({ name: [u => u[1], 1], count: [u => u[9], -1] }, Object.fromEntries(TK_RES.map((k, i) => [k, [u => tkShown(k, k === 'cpu' || k === 'gpu' ? u[4 + i] / 100 : u[4 + i]), -1]])))
};
const tkOrd = () => TK.ord[TK.tab] || ['name', 1], tkWords = (a, b) => typeof a === 'string' ? a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }) : a - b;
function tkSorted(l) { const B = TK_BY[TK.tab], [c, d] = tkOrd(), by = B[c][0], nm = B.name[0]; return l.slice().sort((a, b) => tkWords(by(a), by(b)) * d || tkWords(nm(a), nm(b))); }
// (a switch or a state that changes stays in its place: sorted by what it was at the click, or as the page opened)
function tkWas(l, key, v, all) { if (all) TK.was.clear(); for (const x of l || []) { const k = key(x); if (!TK.was.has(k)) TK.was.set(k, v(x)); } }
const tkWasNow = all => { if (TK.tab === 'startup') tkWas(TK.su, x => x.kind + x.key + x.all, x => x.on, all); else if (TK.tab === 'services') tkWas(TK.sv, x => x.key, x => x.st, all); };
const tkOrdHead = () => tkMark($('tkBody').querySelector('.tkh thead'), ...tkOrd());
function tkOrdOn(draw) {
  $('tkBody').querySelector('.tkh').onclick = e => { const t = e.target.closest('th[data-o]'); if (!t) return; const c = t.dataset.o, o = tkOrd(); TK.ord[TK.tab] = [c, o[0] === c ? -o[1] : TK_BY[TK.tab][c][1]]; tkWasNow(true); tkOrdHead(); const l = $('tkBody').querySelector('.tkl'); l._zero = true; draw(); l._zero = false; l.scrollTop = 0; saveState(); };
  tkColsOn($('tkBody').querySelector('.tmt'), o => { TK.co[TK.tab] = o; }); TK.wasNew = true; tkWasNow(true); tkOrdHead();   // (what is here is from the last look: gone by the first answer instead)
}
const tkWasIn = tab => { if (TK.wasNew && TK.tab === tab) { TK.wasNew = false; tkWasNow(true); } };
// (cols: heading, width, class, what it sorts by. The cells are made in this order, then put in his: tkCells)
const TK_NO = { startup: ['file'], services: ['key', 'act'], users: ['count', 'disk', 'net'] }, tkNo = k => NAR() && (TK_NO[TK.tab] || []).includes(k);   // (what a phone's width has no room for: a service's buttons are its menu there)
const tkTable = (cols, id) => { const ids = cols.slice(1).map(c => c[3] || 'act'), o = tkOrder(TK.co[TK.tab], ids); TK.perm = o.map(k => ids.indexOf(k) + 1); cols = [cols[0]].concat(TK.perm.map(i => cols[i])); const no = c => tkNo(c[3] || 'act') ? ' hidden' : ''; const g = '<table class="gt"><colgroup>' + cols.map(c => '<col data-col="' + (c[3] || 'act') + '"' + no(c) + (c[1] ? ' style="width:' + c[1].replace(/([\d.]+)rem/, 'calc($1 * var(--tr))') + '"' : '') + '>').join('') + '</colgroup>'; return '<div class="gtable tmt"><div class="tkh">' + g + '<thead><tr>' + cols.map(c => c[3] ? tkTh(c[2] || 'l', 'data-o="' + c[3] + '"' + no(c), c[0]) : '<th class="' + (c[2] || 'l') + '" data-x="act"' + no(c) + '></th>').join('') + '</tr></thead></table></div><div class="tkl" id="' + id + '" tabindex="-1">' + g + '<tbody></tbody></table></div></div>'; };
const tkCells = r => { const d = r._d = [...r.children], ths = PHONE ? [...TK.el.querySelectorAll('.tkh th')] : null; for (const i of TK.perm) r.append(d[i]); if (ths) [...r.children].forEach((c, i) => { c.hidden = ths[i].hidden; }); return r; };
function tkStartup() {
  $('tkBody').innerHTML = tkTable([['name', '', 'l', 'name'], ['file', '26%', 'l', 'file'], ['who', NAR() ? '24%' : '16%', 'l', 'who'], ['starts', '7rem', 'r', 'starts']], 'tkSu'); const l = $('tkSu'), of = e => { const r = e.target.closest('tr[data-i]'); return r && TK.su[+r.dataset.i]; }, flip = x => { x.on = !x.on; tkStartupDraw(); send({ t: 'tkStartupSet', kind: x.kind, key: x.key, name: x.name, all: x.all, on: x.on }); };
  l.onclick = e => { const x = of(e); if (x && e.target.closest('.tog2')) flip(x); else if (PHONE && x && !TK.shutTap) l.oncontextmenu(e); };
  l.oncontextmenu = e => { e.preventDefault(); const x = of(e); if (x) tkMenu([{ i: x.on ? 'end' : 'play', t: x.on ? 'Don\'t start with Windows' : 'Start with Windows', act: () => flip(x) }, null, { i: 'folder', t: 'Open folder', off: () => !x.path || x.gone, act: () => send({ t: 'tkFolder', path: x.path }) }, { i: 'web', t: 'Search online', act: () => send({ t: 'tkSearch', q: x.name + ' ' + (x.file || '') }) }, { i: 'copy', t: 'Copy file path', off: () => !x.path, act: () => tkCopy(x.path) }], e.clientX, e.clientY); };
  tkOrdOn(() => tkStartupDraw()); tkStartupDraw();
}
function tkStartupDraw(first) {
  const l = $('tkSu'); if (!l || !TK.su) return; const H = l.offsetHeight; tkWasNow(); const q = TK.q, at = new Map(TK.su.map((x, i) => [x, i])), rows = tkSorted(TK.su.filter(x => !q || (x.name + ' ' + (x.file || '')).toLowerCase().includes(q)));
  tkKeyed(l, l.querySelector('tbody'), rows, x => x.kind + x.key + x.all, x => { const r = document.createElement('tr'); r.className = 'r'; r.innerHTML = '<td class="nm"><div class="in"><b class="ic"></b><span class="n">' + esc(x.name) + '</span></div></td><td class="tx"' + (x.path ? ' title="' + esc(x.path) + '"' : '') + '>' + esc(x.file || '') + (x.gone ? ', missing' : '') + '</td><td class="tx">' + (x.all ? 'everyone' : 'you') + '</td><td class="tsw"><div>' + (x.all ? tkSvg('shield', 'sh') : '') + '<button class="tog2" role="switch" aria-label="' + esc(x.name) + '"></button></div></td>'; return tkCells(r); },
    (r, x) => { r.dataset.i = at.get(x); const ic = x.ic && TK.icons[x.ic] ? x.ic : '-', t = r.querySelector('.tog2'); if (r._ic !== ic) { r._ic = ic; r.querySelector('.ic').innerHTML = tkIco(x.ic); } t.classList.toggle('on', x.on); t.setAttribute('aria-checked', x.on); });
  tkNone(l, !rows.length); tkTall(l, H, rows.length, first);
}

// ---- Services: Windows asks for an administrator to start or stop one ----
const TK_SV = { 1: 'stopped', 2: 'starting', 3: 'stopping', 4: 'running', 5: 'resuming', 6: 'pausing', 7: 'paused' };
XP.msg.tkServices = m => { const none = !TK.sv; TK.sv = m.rows.map(r => ({ key: r[0], name: r[1], st: r[2], can: !!r[3], pid: r[4] })); tkWasIn('services'); if (TK.on && TK.tab === 'services') { tkServicesDraw(none); if (none) tkFadeIn($('tkSv').querySelector('tbody'), 260); } };
XP.msg.tkServiceAsk = m => { const st = m.do === 'stop', w = st ? 'Stop' : 'Restart', l = m.with || []; askConfirm(w + ' ' + m.title + '?', l.length ? tkAnd(l) + (l.length > 1 ? ' need it and ' : ' needs it and ') + (l.length > 1 ? w.toLowerCase() : w.toLowerCase() + 's') + ' too.' : '', w, () => send({ t: 'tkService', do: m.do, name: m.name, title: m.title }), !st, null, 'shield'); };
function tkServices() {
  $('tkBody').innerHTML = tkTable([['name', '', 'l', 'name'], ['short name', '28%', 'l', 'key'], ['', '16rem'], ['state', '7rem', 'r', 'state']], 'tkSv'); const l = $('tkSv'), of = e => { const r = e.target.closest('tr[data-n]'); return r && TK.sv.find(x => x.key === r.dataset.n); };
  const act = (x, d) => { send({ t: d === 'start' ? 'tkService' : 'tkServiceAsk', do: d, name: x.key, title: x.name }); };
  l.onclick = e => { const x = of(e), b = e.target.closest('[data-d]'); if (!x) return; if (b) { act(x, b.dataset.d); return; } if (PHONE) { if (!TK.shutTap) menu(x, e); return; } TK.svSel = TK.svSel === x.key ? '' : x.key; tkServicesDraw(); };
  const menu = (x, e) => { TK.svSel = x.key; tkServicesDraw(); tkMenu([{ i: 'play', t: 'Start', off: () => x.st !== 1, act: () => act(x, 'start') }, { i: 'stop', t: 'Stop', off: () => x.st !== 4 || !x.can, act: () => act(x, 'stop') }, { i: 'again', t: 'Restart', off: () => x.st !== 4 || !x.can, act: () => act(x, 'restart') }, null, { i: 'web', t: 'Search online', act: () => send({ t: 'tkSearch', q: x.name + ' ' + x.key }) }, { i: 'copy', t: 'Copy', sub: () => [{ t: 'Name', act: () => tkCopy(x.name) }, { t: 'Short name', act: () => tkCopy(x.key) }, { t: 'PID', off: () => !x.pid, act: () => tkCopy(x.pid) }] }], e.clientX, e.clientY); }; l.oncontextmenu = e => { e.preventDefault(); const x = of(e); if (x) menu(x, e); };
  tkOrdOn(() => tkServicesDraw()); tkServicesDraw();
}
function tkServicesDraw(first) {
  const l = $('tkSv'); if (!l || !TK.sv) return; const H = l.offsetHeight; tkWasNow(); const q = TK.q, rows = tkSorted(TK.sv.filter(x => !q || (x.name + ' ' + x.key + ' ' + x.pid).toLowerCase().includes(q)));
  tkKeyed(l, l.querySelector('tbody'), rows, x => x.key, x => { const r = document.createElement('tr'); r.className = 'r'; r.dataset.n = x.key; r.innerHTML = '<td class="nm"><div class="in"><span class="n">' + esc(x.name) + '</span></div></td><td class="tx">' + esc(x.key) + '</td><td class="tx sv"></td><td class="tx st"><span></span></td>'; return tkCells(r); }, (r, x) => {
    const sel = TK.svSel === x.key, s = x.st + '|' + sel + x.can; if (r._s === s) return; const first = r._s == null; r._s = s; r.classList.toggle('sel', sel); const st = r._d[3], w = TK_SV[x.st] || '', sw = st.firstChild; if (sw.textContent !== w) { sw.textContent = w; if (!first) tkFadeIn(sw, 300); }   // (the word alone: the line's ground stays)
    st.classList.toggle('run', x.st === 4);
    const b = r._d[2], h = !sel ? '' : x.st === 1 ? tkSvg('shield', 'sh') + '<button class="btn run" data-d="start">Start</button>' : x.st === 4 && x.can ? tkSvg('shield', 'sh') + '<button class="btn run" data-d="stop">Stop</button><button class="btn run" data-d="restart">Restart</button>' : '', busy = b._t; clearTimeout(b._t); b._t = 0; if (!busy && b._h === h) return; b._h = h; const put = () => { b._t = 0; b.innerHTML = h; b.inert = false; if (!first) for (const e of b.children) tkFadeIn(e, 180); };
    if (first || !b.firstChild || motionMode() === 'off') { put(); return; } b.inert = true; if (!busy) for (const e of b.children) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' }); b._t = setTimeout(put, 110);   // (what stood there fades first)
  });
  tkNone(l, !rows.length); tkTall(l, H, rows.length, first);
}

// ---- Users: who is signed in, and what their programs use ----
function tkUsers() {
  $('tkBody').innerHTML = tkTable([['name', '', 'l', 'name'], ['processes', '8rem', 'r', 'count']].concat(TK_RES.map(k => [TK_COL[k].h, '8rem', 'r', k])), 'tkUs'); const l = $('tkUs');
  l.oncontextmenu = e => { e.preventDefault(); const r = e.target.closest('tr[data-u]'), x = r && TK.us.find(u => u[0] === +r.dataset.u); if (!x) return; tkMenu([{ i: 'out', t: 'Disconnect', act: () => askConfirm('Disconnect ' + x[1] + '?', '', 'Disconnect', () => send({ t: 'tkUser', id: x[0] }), false, null, 'power') }, { i: 'end', t: 'Sign out', warn: 1, act: () => askConfirm('Sign out ' + x[1] + '?', 'Their open programs close, unsaved work is lost.', 'Sign out', () => send({ t: 'tkUser', id: x[0], off: true }), false, null, 'power') }], e.clientX, e.clientY); }; if (PHONE) l.onclick = e => { if (!TK.shutTap) l.oncontextmenu(e); };
  tkOrdOn(() => tkUsersDraw()); tkUsersDraw();
}
function tkUsersDraw(first) {
  const l = $('tkUs'); if (!l || !TK.us) return; const H = l.offsetHeight, go = tkRolls();
  tkKeyed(l, l.querySelector('tbody'), tkSorted(TK.us), u => u[0], u => { const r = document.createElement('tr'); r.className = 'r'; r.dataset.u = u[0]; r.innerHTML = '<td class="nm"><div class="in"><span class="n"></span><em class="nr z"></em></div></td><td class="q"><span></span></td>' + TK_RES.map(k => '<td class="q c-' + k + '"><span></span><i></i></td>').join(''); return tkCells(r); }, (r, u) => {
    const T = r._d, set = (e, v) => { if (e.textContent !== v) e.textContent = v; }; set(T[0].querySelector('.n'), u[1]); set(T[0].querySelector('.nr'), u[2] === 0 ? '' : 'disconnected'); tkRoll(T[1].firstChild, u[9].toLocaleString('en-US'), go);
    TK_RES.forEach((k, i) => { const v = k === 'cpu' || k === 'gpu' ? u[4 + i] / 100 : u[4 + i], f = TKF[k](v), d = T[2 + i], c = 'q c-' + k + (f[2] ? ' z' : TK_HOT[k] && v >= TK_HOT[k] ? ' hi' : ''); if (d.className !== c) { d.className = c; d.firstChild._odk = null; } tkRoll(d.firstChild, f[0], go); set(d.lastChild, f[1]); });
  });
  tkTall(l, H, TK.us.length, first);
}
// (HWiNFO's seconds just came in: the graphs again)
function tkPerfSoon() { if (TK.tab === 'performance') tkPerfTick(true); }
