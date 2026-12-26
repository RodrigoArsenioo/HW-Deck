// ---------- Tasks: the fourth view, a task manager ----------
// The host (src\Tasks, DeckForm.Tasks) reads every process and folds them into programs; it does so only while this tab
// is open. "tk" once a second: the programs' numbers as short rows, their names and icons once. This part owns the
// list, the side panel, the menus and the other four pages. TK.on: it is on show (S.screen stays the view under it)
const TKI = { chev: '<path d="M9 6l6 6-6 6"/>', cols: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M10 5v14M15 5v14"/>', more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>', find: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', end: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-12 14"/><path d="M5 19c3-5 6-7 9-8"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3"/>', web: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>', info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>', copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h1"/>', tree: '<path d="M6 4v13a2 2 0 0 0 2 2h4M6 10h6"/><rect x="13" y="7" width="7" height="6" rx="1.5"/><rect x="13" y="16" width="7" height="6" rx="1.5"/>', again: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>', shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>', ram: '<rect x="3" y="8" width="18" height="9" rx="1.5"/><path d="M7 17v2.5M11 17v2.5M15 17v2.5M7 11v3M11 11v3M15 11v3"/>', gpu: '<rect x="2.5" y="7" width="19" height="10" rx="2"/><circle cx="9" cy="12" r="2.6"/><circle cx="16" cy="12" r="2.6"/>', disk: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 14h16M16.5 17h.01"/>', net: '<path d="M8 4v15M4.5 7.5L8 4l3.5 3.5M16 20V5M12.5 16.5L16 20l3.5-3.5"/>', play: '<path d="M8 5l11 7-11 7z"/>', stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>', tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', out: '<path d="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8"/><path d="M10 12h11M17.5 8.5L21 12l-3.5 3.5"/>' };
const tkSvg = (n, c) => '<svg class="' + (c || '') + '" viewBox="0 0 24 24">' + TKI[n] + '</svg>';
const MBK = 1024, GBK = 1048576;   // (memory comes in KB)
const TK_TABS = [['programs', 'Programs'], ['performance', 'Performance'], ['startup', 'Startup'], ['services', 'Services'], ['users', 'Users']], TK_IDS = TK_TABS.map(t => t[0]);
const TK_RES = ['cpu', 'ram', 'gpu', 'disk', 'net'];
// a column: its header, its name in the menu, its width (rem), text (else a number)
const TK_COL = { cpu: { h: 'CPU', n: 'CPU', w: 6.6 }, ram: { h: 'memory', n: 'Memory', w: 6.9 }, gpu: { h: 'GPU', n: 'GPU', w: 6.3 }, disk: { h: 'disk', n: 'Disk', w: 7.1 }, net: { h: 'network', n: 'Network', w: 7.4 }, vram: { h: 'VRAM', n: 'VRAM', w: 6.4 }, th: { h: 'threads', n: 'Threads', w: 5.2 }, hd: { h: 'handles', n: 'Handles', w: 5.6 }, cput: { h: 'CPU time', n: 'CPU time', w: 6 }, prio: { h: 'priority', n: 'Priority', w: 8.2, x: 1 }, pid: { h: 'PID', n: 'PID', w: 4.6 }, made: { h: 'started', n: 'Started', w: 6.4, x: 1 }, maker: { h: 'publisher', n: 'Publisher', w: 10, x: 1 }, exe: { h: 'file', n: 'File', w: 9.5, x: 1 } };
const TK_SPEED = [[500, '0.5 s'], [1000, '1 s'], [2000, '2 s'], [5000, '5 s']], TK_PRIO = ['Low', 'Below normal', 'Normal', 'Above normal', 'High', 'Realtime'];
const TK = { el: null, on: false, tab: 'programs', sort: 'cpu', dir: -1, flat: false, types: true, speed: 1000, paused: false, top: false, key: false, cols: TK_RES.slice(), colo: Object.keys(TK_COL), co: {}, shut: new Set(), perf: 'cpu', range: '15m',
  q: '', open: new Set(), sel: 0, selPid: 0, apps: new Map(), kids: new Map(), live: [], tot: null, has: [1, 1], icons: {}, hist: new Map(), run: new Map(), trs: new Map(), rank: new Map(), moved: 0, got: false, up: null, info: null, su: null, sv: null, us: null, svSel: '', long: null, ord: {}, was: new Map(), sortAt: 0, ys: null };

// ---- numbers: [text, unit, nothing to speak of] ----
const f1 = v => v >= 99.95 ? String(Math.round(v)) : v.toFixed(1);
const tkPc = v => v < 0.05 ? ['0', '%', 1] : [f1(v), '%'], tkMem = v => v >= 1000 * MBK ? [(v / GBK).toFixed(1), 'GB'] : v < MBK / 2 ? ['0', 'MB', 1] : [String(Math.round(v / MBK)), 'MB'];
const tkWhen = s => { if (!s) return ''; const d = new Date(s * 1000), h = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), days = (Date.now() / 1000 - s) / 86400; return d.toDateString() === new Date().toDateString() ? h : days < 6 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + h : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + h; };
const tkDur = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m ? m + 'm ' + String(Math.floor(s % 60)).padStart(2, '0') + 's' : Math.floor(s) + 's'; };
const TKF = { cpu: tkPc, gpu: tkPc, ram: tkMem, vram: tkMem, disk: v => v < 1024 ? ['0', 'MB/s', 1] : [Math.max(0.1, v / 1048576).toFixed(1), 'MB/s'], net: v => v * 8 < 1e4 ? ['0', 'Mbit/s', 1] : [Math.max(0.1, v * 8 / 1e6).toFixed(1), 'Mbit/s'],
  th: v => [v.toLocaleString('en-US'), ''], hd: v => [v.toLocaleString('en-US'), ''], pid: v => [String(v), ''], cput: v => v < 1 ? ['0s', '', 1] : [tkDur(v), ''], prio: v => [TK_PRIO[tkPrio(v)].toLowerCase(), ''], made: v => [tkWhen(v), ''], maker: v => [v || '', ''], exe: v => [v || '', ''] };
const tkPrio = p => p >= 24 ? 5 : p >= 13 ? 4 : p >= 10 ? 3 : p >= 8 ? 2 : p >= 6 ? 1 : 0;   // (a base priority as its class)
const TK_HOT = { cpu: 4, gpu: 4, ram: 1.5 * GBK, disk: 5 * 1048576, net: 2.5e5, vram: GBK };   // (from here a number stands out)
const tkNum = (k, v) => { const f = TKF[k](v); return f[0] + (f[1] ? '<small>' + f[1] + '</small>' : ''); };
const tkIco = k => k && TK.icons[k] ? '<img class="ti" alt="" src="data:image/png;base64,' + TK.icons[k] + '">' : '<svg class="ti no" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 9.2h17"/></svg>';

// ---- how it moves: the app's own glide, roll and slide, by its animation settings (Minimal: only what a click does; a
// game in front counts as Minimal). Not while the page itself slides in ----
const TK_GL = 340, tkMoves = () => { const m = motionMode(); return !document.hidden && !catchUp && !TK.back && m !== 'off' && performance.now() - (TK.pageAt || 0) > 400 && (m === 'full' && tkTop() || performance.now() - userAt < 2500); };
// how far off its place a line is drawn now (mid-glide), without a layout
const tkOff = r => { const g = r._gl, p = g && g.a.playState === 'running' ? g.a.effect.getComputedTiming().progress : null; return p == null ? 0 : g.p + (g.q - g.p) * p; };
// ... and how bright (one still coming or going, stopped half way, carries on from there)
const tkLight = r => { const g = r._gl, p = g && g.a.playState === 'running' ? g.a.effect.getComputedTiming().progress : null; if (p == null || g.k[0].opacity == null) return 1; const i = Math.max(1, g.k.findIndex(f => f.offset >= p)), a = g.k[i - 1], b = g.k[i]; return a.opacity + (b.opacity - a.opacity) * (p - a.offset) / (b.offset - a.offset || 1); };
// a line glides from p to q px off its place. o.op: in, out; o.at [a, b]: between these two parts of the way
function tkGo(r, p, q, o) {
  o = o || {}; const off = tkOff(r), l0 = o.l0 != null ? o.l0 : tkLight(r), dim = l0 < 0.98; if (r._gl) r._gl.a.cancel(); r._gl = null; p += off; if (Math.abs(p - q) < 1 && !o.op && !dim) return;
  const w = o.at || [0, 1], at = new Set([0, 1, ...w]), u = e => Math.max(0, Math.min(1, (e - w[0]) / (w[1] - w[0])));
  const k = [...at].sort((a, b) => a - b).map(e => { const f = { offset: e, transform: 'translateY(' + (p + (q - p) * e).toFixed(1) + 'px)' }; if (o.op || dim) f.opacity = o.op === 'in' ? (dim ? l0 : 0) + (1 - (dim ? l0 : 0)) * u(e) : o.op === 'out' ? l0 * (1 - u(e)) : e ? 1 : l0; return f; });
  const a = r.animate(k, { duration: o.ms || TK_GL, easing: EASE, id: 'glide', fill: o.end ? 'forwards' : 'none' }); r._gl = { a, p, q, k }; if (o.end) a.onfinish = a.oncancel = o.end;
}
// what closes or goes (a menu, a button) goes out as it came, faster, and takes no click on its way
function tkOut(el, y, x) { if (!el || !el.isConnected) return; if (motionMode() === 'off' || document.hidden) { el.remove(); return; } el.inert = true; el.style.pointerEvents = 'none'; const a = el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0, translate: (x || 0) + 'px ' + (y || 0) + 'px' }], { duration: x ? 130 : 110, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => el.remove(); }
// ... one that stays in the page, hidden: a copy of it, where it stood
const tkSpot = b => b.offsetParent && { p: b.offsetParent, css: 'position:absolute;margin:0;left:' + b.offsetLeft + 'px;top:' + b.offsetTop + 'px;width:' + b.offsetWidth + 'px;height:' + b.offsetHeight + 'px;box-sizing:border-box;opacity:' + getComputedStyle(b).opacity };
function tkLeave(b, x, s) { if (motionMode() === 'off') return; s = s || tkSpot(b); if (!s) return; const g = b.cloneNode(true); g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true'); g.style.cssText = s.css; s.p.append(g); tkOut(g, 0, x); return g; }
// a page goes out to one side while the next comes in from the other, so the popup is never empty in between: the box with
// the old page stays where it stood, without its names (they are the new page's), and a new box takes its place
function tkTurn(d, sp) {   // (sp: where it stood, when the bar over it changes in the same go)
  const o = $('tkBody'), s = d && motionMode() !== 'off' && !document.hidden && o.firstChild && (sp || tkSpot(o)), t0 = s && getComputedStyle(o).transform, n = o.cloneNode(false); if (!s) { o.innerHTML = ''; return; }
  for (const g of o.parentNode.querySelectorAll(':scope > .tmbody.was')) g.remove(); for (const a of o.getAnimations()) a.cancel();
  o.classList.add('was'); for (const e of [o, ...o.querySelectorAll('[id]')]) { e.classList.add('o-' + e.id); e.removeAttribute('id'); } o.setAttribute('aria-hidden', 'true'); o.inert = true; o.before(n); o.style.cssText = s.css + ';pointer-events:none';
  const a = o.animate([{ opacity: +s.css.split('opacity:')[1], transform: t0 }, { opacity: 0, transform: 'translateX(' + -d * 2 + '%)' }], { duration: 110, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => o.remove();
}
// a line that left the page, over the list where it was, until it is out of sight
function tkGhost(l, r, y, q, o) {
  const P = l.parentNode, tb = r.tagName === 'TR' ? l.querySelector('table') : null, A = l._gA || (l._gA = document.createElement('div')); if (!A.parentNode) { A.className = 'tkgs'; A.setAttribute('aria-hidden', 'true'); P.append(A); }
  if (!A.firstChild) { const b = P.getBoundingClientRect(), c = l.getBoundingClientRect(), w = (tb || l).getBoundingClientRect(); A.style.cssText = 'left:' + (w.left - b.left - P.clientLeft) + 'px;top:' + (c.top - b.top - P.clientTop) + 'px;width:' + w.width + 'px;height:' + Math.max(l.clientHeight, l._H || 0) + 'px'; }
  const g = document.createElement('div'), off = tkOff(r), l0 = tkLight(r); if (r._gl) { r._gl.a.oncancel = null; r._gl.a.cancel(); r._gl = null; } g.className = 'tkg'; g.style.top = y + 'px';
  if (tb) { const t = tb.cloneNode(false), b = document.createElement('tbody'); t.append(tb.querySelector('colgroup').cloneNode(true), b); b.append(r); g.append(t); } else g.append(r);
  A.append(g); tkGo(g, off, q, Object.assign({ end: () => g.remove(), l0 }, o)); if (!g._gl) g.remove();
}
// what still moves in a box, over at once (it shows something else now)
function tkStill(box) { if (box._gA) for (const g of [...box._gA.children]) if (g._gl) g._gl.a.cancel(); else g.remove(); for (const r of box._m ? box._m.values() : []) if (r._gl) { r._gl.a.cancel(); r._gl = null; } }
// the lines from where they were to where they are. was, now: ys, a line's name to its [top, height] in what scrolls; now
// also s0, s1, H: scrolled to before and after, the height in sight. row(name): the line in the page; out: the ones just
// taken from it. What comes or goes stands still and is uncovered or covered by the ones that glide (no cut edges: those run a picture behind)
function tkMove(l, was, now, row, out) {
  const { ys, s0, s1, H } = now, old = was.ys, A = [], B = [], sees = (y, h) => y + h > 0.5 && y < H - 0.5; let same = true;
  for (const [k, y] of old) if (sees(y[0] - s0, y[1])) { A.push(k); const n = ys.get(k); if (!n || Math.abs(n[0] - s1 - y[0] + s0) >= 1) same = false; }
  for (const [k, y] of ys) if (sees(y[0] - s1, y[1])) { B.push(k); if (!old.has(k)) same = false; }
  if (same) return; if (l._gA) for (const g of [...l._gA.children]) { const e = g._gl; if (!e) { g.remove(); continue; } e.a.onfinish = e.a.oncancel = null; tkGo(g, 0, e.q, { op: 'out', ms: 60, end: () => g.remove() }); }   // (still going from the change before: gone at once)
  const both = k => old.has(k) && ys.has(k), v0 = k => old.get(k)[0] - s0, v1 = k => ys.get(k)[0] - s1, D = k => Math.max(-H, Math.min(H, v0(k) - v1(k))), inA = new Set(A), inB = new Set(B), hOf = k => (ys.get(k) || old.get(k))[1];
  // the most lines that stand in the same order as before glide, in full light: they never cross. The others leave their
  // place and come in at the new one (F: how far off its place a line still is, on its way from the change before)
  const F = new Map(), com = [...new Set(A.concat(B))].filter(both).sort((p, q) => v1(p) - v1(q)), at = com.map(k => { const r = row(k); F.set(k, r ? tkOff(r) : 0); return v0(k) + F.get(k); }), len = [], from = []; let end = -1;
  for (let i = 0; i < com.length; i++) { len[i] = 1; from[i] = -1; for (let j = 0; j < i; j++) if (len[j] >= len[i] && at[i] - at[j] > 0.5 * hOf(com[j])) { len[i] = len[j] + 1; from[i] = j; } if (end < 0 || len[i] > len[end]) end = i; }
  const keep = new Set(); for (let i = end; i >= 0; i = from[i]) keep.add(com[i]);
  const near = K => { const p = new Map(), n = new Map(); let x = null; for (const k of K) { p.set(k, x); if (keep.has(k)) x = k; } x = null; for (let i = K.length - 1; i >= 0; i--) { n.set(K[i], x); if (keep.has(K[i])) x = K[i]; } return [p, n]; }, N = near([...ys.keys()]), O = near([...old.keys()]);
  // the part of the way in which a line that comes shows, and one that goes is gone: after, or before, the gliding lines
  // over and under it are on it (nearly half a line apart their words no longer touch); some come and some go: first the ones that go
  const far = k => { const d = k == null ? 0 : D(k) + F.get(k); return Math.abs(d) < 2 ? 0 : d; }, both2 = B.some(k => !keep.has(k)) && A.some(k => !keep.has(k)), fit = (a, b) => { a = Math.max(0, Math.min(0.9, a)); return [a, Math.min(1, Math.max(a + 0.1, b))]; };
  const comes = k => { const p = N[0].get(k), n = N[1].get(k), dp = far(p), dn = far(n), y = v1(k), h = hOf(k); let a = -1, b = -1; if (dn < 0) { const e = f => (y + f * h - v1(n) - dn) / -dn; a = e(0.45); b = e(1); } if (dp > 0) { a = Math.max(a, 1 - (y - v1(p) - 0.45 * hOf(p)) / dp); b = 1; } if (both2) { a = Math.max(a, 0.6); b = 1; } return dn < 0 || dp > 0 || both2 ? { op: 'in', at: fit(a, b) } : { op: 'in', ms: 240 }; };
  const goes = k => { const p = O[0].get(k), n = O[1].get(k), dp = far(p), dn = far(n), y = v0(k), h = hOf(k); let a = 2, b = 2; if (dn > 0) { const e = f => 1 - (y + f * h - v1(n)) / dn; a = e(1); b = e(0.45); } if (dp < 0) { const g = y - v1(p) - dp; a = Math.min(a, (g - hOf(p)) / -dp); b = Math.min(b, (g - 0.45 * hOf(p)) / -dp); } if (both2) { a = Math.min(a, 0.2); b = Math.min(b, 0.6); } return dn > 0 || dp < 0 || both2 ? { op: 'out', at: fit(a, b) } : { op: 'out', ms: 180 }; };
  const step = k => Math.sign(v0(k) - v1(k)) * 10;   // (one that changes place: a small step the way it goes, less than the gap between two lines' words)
  let pa = 0;   // (a program's processes never before the program)
  for (const k of A) if (!keep.has(k) && inB.has(k)) { const r = row(k); if (!r) continue; const c = r.cloneNode(true), l0 = tkLight(r); if (r._gl) { r._gl.a.oncancel = null; r._gl.a.cancel(); r._gl = null; } if (l0 > 0.1) tkGhost(l, c, v0(k) + F.get(k), -step(k), Object.assign(goes(k), { l0 })); }
  for (const k of B) {
    const r = row(k); if (!r) continue; if (keep.has(k)) { tkGo(r, D(k), 0, tkLight(r) < 0.6 ? comes(k) : null); continue; }
    const o = comes(k); if (String(k)[0] === 'p') { if (o.at) o.at = fit(Math.max(o.at[0], pa), Math.max(o.at[1], pa)); } else pa = o.at ? o.at[0] : 0; tkGo(r, both(k) ? step(k) : 0, 0, o);
  }
  for (const k of A) if (!inB.has(k)) {
    const r = row(k), g = out.get(k); if (keep.has(k)) { if (r) tkGo(r, v0(k) - v1(k), v0(k) - v1(k) - D(k)); else if (g) tkGhost(l, g, v0(k), -D(k)); continue; }
    if (g) tkGhost(l, g, v0(k), 0, Math.abs(tkOff(g)) > 2 ? { op: 'out', ms: 60 } : goes(k)); else if (r) { const l0 = tkLight(r); if (l0 > 0.1) tkGhost(l, r.cloneNode(true), v0(k) + F.get(k), -step(k), Object.assign(goes(k), { l0 })); }   // (one still on its way itself: at once)
  }
}
// ("Nothing here by that name", from css: on its way out a copy of the words fades, the lines come under it)
function tkNone(l, on) {
  if (l.classList.contains('none') === !!on) return; if (!on && motionMode() !== 'off' && !document.hidden && l.offsetParent) { const s = getComputedStyle(l, '::after'), g = document.createElement('div'); g.textContent = 'Nothing here by that name'; g.setAttribute('aria-hidden', 'true'); g.style.cssText = 'position:absolute;box-sizing:border-box;color:' + s.color + ';opacity:' + s.opacity + ';padding:' + s.paddingTop + ' ' + s.paddingRight + ' 0 ' + s.paddingLeft + ';left:' + (l.offsetLeft + parseFloat(getComputedStyle(l).paddingLeft)) + 'px;top:' + l.offsetTop + 'px'; l.offsetParent.append(g); tkOut(g); }
  l.classList.toggle('none', !!on);
}
// how big the page is drawn against its layout (1, but for a popup still growing: nothing measured then is kept)
const tkScale = () => { const k = TK.el.getBoundingClientRect().width / (TK.el.offsetWidth || 1) || 1; return Math.abs(k - 1) < 0.002 ? 1 : k; };
// (a list as tall as its lines: more or less of them, and it grows or shrinks along. H: how tall it was before, first: its lines just came from the PC)
function tkTall(l, H, n, first) { if (l._n === n) return; const had = l._n != null, a = l._ta; l._n = n; if (first ? motionMode() === 'off' || document.hidden : !had || !tkMoves()) return; if (a) a.cancel(); const h = l.offsetHeight; if (Math.abs(h - H) < 1) return; const k = l._ta = l.animate([{ boxSizing: 'border-box', height: H + 'px' }, { boxSizing: 'border-box', height: h + 'px' }], { duration: TK_GL, easing: EASE }); k.onfinish = k.oncancel = () => { if (l._ta === k) l._ta = null; }; }
// lines kept by name in a box (Startup, Services, Users, who uses it): put in order in place, then moved there
function tkKeyed(l, box, list, key, make, put) {
  const M = box._m || (box._m = new Map()), W = list.map(x => [key(x), x]), keep = new Set(W.map(w => w[0])), was = box._ys, s0 = l.scrollTop, go = was && tkMoves(), out = new Map(); let H = l._H = go ? l.clientHeight : 0;
  for (const [k, r] of M) if (!keep.has(k)) { M.delete(k); r.remove(); out.set(k, r); }
  let cur = box.firstElementChild; for (const [k, x] of W) { let r = M.get(k); if (!r) M.set(k, r = make(x)); put(r, x); if (r === cur) cur = cur.nextElementSibling; else box.insertBefore(r, cur); }
  const f = box.firstElementChild, fs = tkFs(); if (f && box._fs !== fs) { const z = tkScale(), h = f.getBoundingClientRect().height / z; if (h) { if (Math.abs(h - (box._h || 0)) > 0.02) box._ys = null; box._h = h; if (z === 1) box._fs = fs; } } const h = box._h || 0, ys = new Map(); W.forEach((w, i) => ys.set(w[0], [i * h, h]));
  if (go && W.length > was.size) { if (l._ta) l._ta.cancel(); H = l._H = Math.max(H, l.clientHeight); }   // (it may grow with them)
  if (go && box._ys && h) tkMove(l, { ys: was }, { ys, s0, s1: l._zero ? 0 : Math.min(s0, Math.max(0, W.length * h + 6 - H)), H }, k => M.get(k), out); box._ys = ys;
}
// a number in place. Its digits roll as the other cells' do (odo, and the number switch's other styles); motion off, out of
// sight, twice a second or another program's: just set
function tkRoll(el, s, go) {
  const old = el._tx; if (old === s) return; el._tx = s; const plain = /^[\d.,]+$/;
  if (!go || old == null || !plain.test(old) || !plain.test(s)) { if (el._ocells) { nsDone(el); el._ocells = null; el._t = null; } el.textContent = s; return; }
  if (!el._ocells) { nsBuild(el, old); el._t = el._ot = old; }
  if (nsShape(old) === nsShape(s)) { odo(el, s, true); return; }
  // (a digit more or less: the ones over the same place roll on, a new one in front rolls in from nothing with them, and one
  // that goes fades where it stood: never a wrong number to read. Not measured, a hundred may change at once)
  const dot = x => { const i = x.indexOf('.'); return i < 0 ? x.length : i; }, d = dot(old) - dot(s), up = nsNum(s) >= nsNum(old), roll = nswPick() === 'roll'; nsDone(el); nsBuild(el, s); el._t = el._ot = s; if (!el._odk) odFitTo(el);
  el._ocells.forEach((c, i) => { const o = old[i + d]; if (o === s[i]) return; if (roll && c.rl && o >= '0' && o <= '9') { reelAt(c.rl, +o + 10); rollTo(c, c.d, up); } else if (nswPick() !== 'snap') { if (roll && c.rl) { reelAt(c.rl, 10); rollTo(c, c.d, true); } el.children[i].animate([{ opacity: 0 }, { opacity: 0.25, offset: 0.5 }, { opacity: 1 }], { duration: 300, easing: EASE }); } });
  if (d > 0 && nswPick() !== 'snap') { const g = document.createElement('i'); el.style.position = 'relative'; g.className = 'tkod'; g.textContent = old.slice(0, d); g.setAttribute('aria-hidden', 'true'); el.append(g); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' }).onfinish = () => g.remove(); }
}
const tkRolls = () => motionOn() && tkTop() && !catchUp && !TK.back && !document.hidden && TK.speed >= 1000;
// "4.2 %" as a number and its unit
function tkVal(el, f, go) { if (!el._v) { el.innerHTML = '<span></span><small></small>'; el._v = 1; } const u = el._u !== f[1], late = el.firstChild._tx === '\u00a0' && f[0] !== '\u00a0'; tkRoll(el.firstChild, f[0], go && !u); if (late) tkFadeIn(el, 200); if (u) { if (go && el._u) el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: EASE }); el._u = f[1]; el.lastChild.textContent = f[1]; } }   // (999 MB to 1.0 GB: another scale, nothing to roll)
// the heading the lines go by: white, its arrow turns over, and the line under it glides across
const tkTh = (cls, data, label, sum) => '<th class="' + cls + '" ' + data + '>' + (sum ? '<b></b>' : '') + '<span class="lb">' + label + '<svg class="so" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg></span></th>';
// (the line as wide as the word and its arrow: again when the text's size changed)
function tkUl(h) { const u = h && h.querySelector('.ul'); if (!u) return; const lb = u.parentNode.querySelector('.lb'), w = lb.offsetWidth, so = lb.querySelector('.so'); if (w) u.style.width = (w - so.getBoundingClientRect().width - (parseFloat(getComputedStyle(so).marginLeft) || 0) + 16).toFixed(1) + 'px'; }
function tkMark(h, name, dir) {
  const was0 = h._on; h._on = name; const now = [...h.querySelectorAll('th')].find(t => (t.dataset.c || t.dataset.o) === name), was = h.querySelector('th.on'); if (!now) return; now.querySelector('.so').classList.toggle('up', dir > 0); now.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); if (was === now) return;
  let u = h.querySelector('.ul'); const x = u && was && motionMode() !== 'off' ? u.getBoundingClientRect() : null; if (!u) { u = document.createElement('i'); u.className = 'ul'; } if (was) { was.classList.remove('on'); was.removeAttribute('aria-sort'); } now.classList.add('on'); now.append(u); tkUl(h);
  if (x && x.width) { const r = u.getBoundingClientRect(); u.animate([{ transformOrigin: '0 0', transform: 'translateX(' + (x.left - r.left).toFixed(1) + 'px) scaleX(' + (x.width / (r.width || 1)).toFixed(3) + ')' }, { transformOrigin: '0 0', transform: 'none' }], { duration: 300, easing: EASE }); }
  else if (was0 && was0 !== name) { tkFadeIn(u, 200, 130); tkFadeIn(now.querySelector('.so'), 200, 130); }   // (the column it stood on was switched off)
}

// ---- on and off: a popup like Sessions and Warning history ----
const tkM = $('tkmodal'), tkTop = () => TK.on && topModal() === tkM;   // (on show, with nothing over it)
function tasksOn() {
  if (TK.on) return; tmenuClose(); if (modalCid != null) closeDetail(); for (const id of ['modal', 'wmodal', 'gmodal', 'smodal', 'setmodal', 'phmodal', 'rgmodal']) $(id).classList.remove('open');   // (its key works over another popup: that one goes)
  TK.on = true; hidePrev(); if (!TK.el) tkBuild(); tkSize(true); tkTab(TK.tab, true); tkM.classList.add('open'); tkSize(); tkSend(true); subscribe(); if (!TK.su) setTimeout(() => { if (TK.on && !TK.su) send({ t: 'tkStartup' }); }, 1200);   // (Startup's list, so it is there when he goes to it)
}
function tkShut() { tkM.classList.remove('open'); }
// (whatever closed it: its cross, the dim, Escape, another popup)
new MutationObserver(() => { if (!TK.on || tkM.classList.contains('open')) return; TK.on = false; tkColStop(); tkMenuShut(); tkSend(); subscribe(); saveState(); }).observe(tkM, { attributes: true, attributeFilter: ['class'] });
$('tkclose').onclick = tkShut; $('tasksBtn').onclick = tasksOn; addEventListener('resize', () => { if (TK.on) tkSize(); });
function tkSend(fresh) {
  send({ t: 'tkView', on: !!TK.on, tab: TK.tab, flat: TK.flat || !!TK.pre, vram: TK.cols.includes('vram') || TK.tab === 'performance', speed: TK.paused ? 0 : TK.speed, open: [...TK.open], sel: TK.sel, selPid: TK.selPid, fresh: !!fresh });
}
const tkPrefs = () => send({ t: 'tkSet', top: TK.top, key: TK.key });
XP.save.push(() => ({ tasks: { tab: GS.tk ? GS.tk[0] : TK.tab, sort: TK.sort, dir: TK.dir, flat: TK.flat, types: TK.types, speed: TK.speed, top: TK.top, key: TK.key, cols: TK.cols, colo: TK.colo, co: TK.co, perf: TK.perf, ord: TK.ord } }));
XP.load.push(st => {
  const t = st && st.tasks && typeof st.tasks === 'object' ? st.tasks : {};
  if (TK_IDS.includes(t.tab)) TK.tab = t.tab; if (t.sort === 'name' || TK_COL[t.sort]) TK.sort = t.sort; TK.dir = t.dir === 1 ? 1 : -1; TK.flat = t.flat === true; TK.types = t.types !== false;
  if (TK_SPEED.some(x => x[0] === t.speed)) TK.speed = t.speed; TK.top = t.top === true; TK.key = t.key === true; if (TK_RES.includes(t.perf)) TK.perf = t.perf;
  TK.ord = {}; for (const k in TK_BY) { const o = t.ord && t.ord[k]; if (Array.isArray(o) && Object.hasOwn(TK_BY[k], o[0])) TK.ord[k] = [o[0], o[1] === -1 ? -1 : 1]; }
  TK.colo = tkOrder(t.colo, Object.keys(TK_COL)); if (Array.isArray(t.cols)) { const c = TK.colo.filter(k => t.cols.includes(k)); if (c.length) TK.cols = c; }
  TK.co = {}; for (const k in TK_BY) if (t.co && Array.isArray(t.co[k])) TK.co[k] = t.co[k].filter(x => typeof x === 'string').slice(0, 20);
  if (TK.top || TK.key) tkPrefs();
  tkSend(TK.on);   // (on show or not: the programs are recorded while the app runs)
});

// ---- the page's frame: its own bar, one body at a time ----
function tkBuild() {
  const d = TK.el = document.createElement('div'); d.className = 'tmx'; d.id = 'tasks'; d.addEventListener('pointermove', spotAt);
  d.innerHTML = '<div class="tmbody" id="tkBody"></div>'; tkM.firstElementChild.append(d);
  // (its buttons stand in the popup's head: from the right the pages, Search, "...", so those never move and what only one page has grows to the left)
  const bar = TK.bar = document.createElement('div'); bar.className = 'tmbar';
  bar.innerHTML = '<button class="btn run" id="tkPaused" title="Go on, Space" hidden>Paused</button><button class="btn run" id="tkRunB">Run</button><button class="ib" id="tkCols" title="Columns">' + tkSvg('cols') + '</button><button class="ib" id="tkMore" title="More">' + tkSvg('more') + '</button>' +
    '<label class="search">' + tkSvg('find') + '<input id="tkq" placeholder="Search" autocomplete="off" spellcheck="false"><button class="ib" id="tkqx" title="Clear" hidden>' + tkSvg('x') + '</button></label>';
  // (one button for the pages, as wide as the longest of them)
  const pg = document.createElement('button'); pg.className = 'btn'; pg.id = 'tkPg'; pg.title = 'Page'; pg.setAttribute('aria-haspopup', 'menu'); pg.innerHTML = '<span><b></b>' + TK_TABS.map(t => '<i aria-hidden="true">' + t[1] + '</i>').join('') + '</span><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
  for (const el of [bar, pg]) el.addEventListener('mousedown', e => { if (e.target.closest('button')) { e.preventDefault(); $('tkq').blur(); } });   // (as the title bar's buttons: a click leaves no focus on them)
  $('tkclose').before(bar, pg); pg.onclick = () => tkMenuAt(pg, TK_TABS.map(t => ({ t: t[1], on: () => (TK.want || TK.tab) === t[0], act: () => tkWant(t[0]) })));
  $('tkq').oninput = () => { const v = $('tkq').value, q = v.trim(), had = !!TK.pre; clearTimeout(TK.qT); $('tkqx').hidden = !q; if (q) TK.pre = q; if (!had && q) tkSend(); if (q) TK.qT = setTimeout(() => tkFind(v), 170); else tkFind(''); }; $('tkqx').onclick = () => { $('tkq').value = ''; tkFind(''); $('tkq').focus(); };
  $('tkRunB').onclick = tkRun; $('tkPaused').onclick = () => tkPause(false);
  $('tkCols').onclick = e => tkMenuAt(e.currentTarget, tkColMenu()); $('tkMore').onclick = e => tkMenuAt(e.currentTarget, tkMoreMenu());
}
// (a page picked: its button is lit at once and the page drawn on the next frame, as the app's views: requestScreen)
function tkWant(t) { const go = !TK.want; TK.want = t; tkLit(t); if (go) requestAnimationFrame(() => setTimeout(() => { const w = TK.want; TK.want = null; if (TK.on && w && w !== TK.tab) tkTab(w); }, 0)); }
// (its word: the old one goes up as the new one comes from below, or the other way round, as they stand in the menu)
function tkLit(t, still) {
  const p = $('tkPg').firstElementChild, b = p.querySelector('b'), i = TK_IDS.indexOf(t), w = TK_TABS[i][1], from = TK_TABS.findIndex(x => x[1] === b.textContent); if (from === i) return; for (const g of p.querySelectorAll('.was')) g.remove();
  if (still || from < 0 || motionMode() === 'off' || document.hidden) { b.textContent = w; return; } const d = Math.sign(i - from), g = b.cloneNode(true), o = getComputedStyle(b).opacity; g.className = 'was'; g.setAttribute('aria-hidden', 'true'); b.after(g); b.textContent = w; for (const a of b.getAnimations()) a.cancel();
  const a = g.animate([{ opacity: o, transform: 'none' }, { opacity: 0, transform: 'translateY(' + -d * 9 + 'px)' }], { duration: 110, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => g.remove();
  b.animate([{ opacity: 0, transform: 'translateY(' + d * 10 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 60, fill: 'backwards', easing: EASE });
}
// (the bar's buttons come and go with the page: they slide out from the ones at their right, one after the other, and back
// in there; where Search gives them its room it glides to its new size first)
function tkBar(t, still) {
  const q = TK.bar.querySelector('.search'), go = !still && motionMode() !== 'off', at = e => e.getBoundingClientRect(), of = [$('tkRunB'), $('tkCols'), $('tkPaused'), $('tkMore')], had = of.map(b => b.hidden), no = [t !== 'programs', t !== 'programs', !TK.paused || t === 'startup' || t === 'services', t === 'startup'];
  const ti = $('tktitle'), ts = go && tkSpot(ti), r0 = go ? [q].concat(of).map(at) : null, gs = go ? of.map((b, i) => !had[i] && no[i] ? tkLeave(b, 10) : null) : []; of.forEach((b, i) => { b.hidden = no[i]; }); if (!go) return;
  const r1 = [q].concat(of).map(at), a = r0[0], z = r1[0], o = { duration: 300, easing: EASE }, room = Math.abs(z.width - a.width) >= 1; let k = 0;
  gs.forEach((g, i) => { if (!g) return; const p = at(g); g.style.left = parseFloat(g.style.left) + r0[i + 1].left - p.left + 'px'; g.style.top = parseFloat(g.style.top) + r0[i + 1].top - p.top + 'px'; });   // (they fade where they stood, also when the bar itself moved)
  if (ts && !ti.offsetParent) tkLeave(ti, 0, ts); else if (!ts && ti.offsetParent) tkFadeIn(ti, 220, 60);   // (the slimmest phones sideways: Paused takes the title's room)
  if (Math.abs(z.top - a.top) > 4) tkFadeIn(q, 200); else if (Math.abs(z.left - a.left) + Math.abs(z.right - a.right) >= 1) q.animate([{ marginLeft: (a.left - z.left).toFixed(1) + 'px', marginRight: (z.right - a.right).toFixed(1) + 'px', maxWidth: a.width.toFixed(1) + 'px' }, { marginLeft: 0, marginRight: 0, maxWidth: z.width.toFixed(1) + 'px' }], o);
  [3, 1, 0, 2].forEach(i => { const b = of[i], d = r0[i + 1].left - r1[i + 1].left; if (b.hidden) return; if (had[i]) b.animate([{ opacity: 0, transform: 'translateX(16px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: (room ? 90 : 30) + 45 * k++, fill: 'backwards', easing: EASE }); else if (Math.abs(d) >= 1) b.animate([{ transform: 'translateX(' + d.toFixed(1) + 'px)' }, { transform: 'none' }], o); });
}
const tkFadeIn = (el, ms, wait) => { if (el && motionMode() !== 'off') el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms || 200, delay: wait || 0, fill: 'backwards', easing: EASE }); };
function tkTab(t, still) {
  const d = Math.sign(TK_IDS.indexOf(t) - TK_IDS.indexOf(TK.tab)), sp = d && !still && tkSpot($('tkBody')); tkColStop(); const same = still && TK.el.dataset.tab === t; TK.pageAt = performance.now(); TK.tab = t; TK.el.dataset.tab = t; TK.want = null; tkMenuShut(); tkLit(t, still); tkBar(t, still); tkPills(still);
  if (!same) { TK.trs.clear(); TK.ys = null; TK.up = null; tkTurn(still ? 0 : d, sp); ({ programs: tkPrograms, performance: tkPerformance, startup: tkStartup, services: tkServices, users: tkUsers })[t](); }
  if (!still) { tkSend(); subscribe(); saveState(); if (motionMode() !== 'off') $('tkBody').animate([{ transform: 'translateX(' + d * 3 + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, delay: d ? 60 : 0, fill: 'backwards', easing: EASE }); }
  clearInterval(TK.poll); if (t === 'startup') send({ t: 'tkStartup' }); if (t === 'services') { send({ t: 'tkServices' }); TK.poll = setInterval(() => { if (TK.on && TK.tab === 'services' && !document.hidden && !TK.paused) send({ t: 'tkServices' }); }, 5000); }
}
function tkPills(still) { for (const r of TK.el.querySelectorAll('.rng')) { const i = r.querySelector('.ri'), b = r.querySelector('button.on'); if (i && b) { i.classList.toggle('still', !!still); pillPut(i, b); } } }
function tkFind(q) {
  clearTimeout(TK.qT); q = q.trim().toLowerCase(); const had = !!(TK.q || TK.pre); TK.q = TK.pre = q; $('tkqx').hidden = !q;
  if (q && (TK.tab === 'performance' || TK.tab === 'users')) { tkTab('programs'); return; }
  const l = TK.el.querySelector('.tkl'); if (l) l._zero = true;   // (drawn from its top: the lines glide there from where he had scrolled to)
  if (had !== !!q) tkSend(); if (TK.tab === 'programs') { tkList(); if (l) { l._zero = false; l.scrollTop = 0; } const s = q && TK.sel && tkSel(); if (s && !TK.items.some(i => i[1] === s)) tkSelect(0); } else if (TK.tab === 'startup') tkStartupDraw(); else if (TK.tab === 'services') tkServicesDraw();
  if (l) { l._zero = false; l.scrollTop = 0; }
}
function tkPause(on) {
  const b = $('tkBody'), y = b.offsetTop; TK.paused = on; tkBar(TK.tab); tkSend();
  const d = y - b.offsetTop; if (Math.abs(d) >= 1 && motionMode() !== 'off') b.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'translateY(0px)' }], { duration: 300, easing: EASE, composite: 'add' });   // (the slimmest phones: Search gets a line of its own, the page goes down for it)
}
// (the popup's own size, by the window: the root's belongs to the view under it)
const tkFs = () => PHONE ? 13.5 : Math.min(17, Math.max(12, 0.0048 * Math.min(innerWidth, innerHeight * 1.9) + 6.2));
function tkSize(only) { tkM.style.setProperty('--tr', tkFs().toFixed(2) + 'px'); if (only === true || !TK.on) return; tkColStop(); tkMenuShut(); tkPills(true); if (TK.tab === 'programs') { TK.ys = null; tkWidths(); tkList(); tkPanelTick(); } else if (TK.tab === 'performance') tkPerfTick(true); for (const h of TK.el.querySelectorAll('thead')) tkUl(h); }

// ---- the second ----
XP.msg.tk = m => {
  const us0 = !TK.us;
  // hold: paused, and only what was just opened or picked is new. gap: nothing came for a while (another page, a pause, the
  // tray); the programs' past is asked for again, the host kept it
  const hold = TK.paused && TK.got && !m.fresh, gap = !hold && m.ts - (TK.ts || 0) > 10;
  if (m.icons) Object.assign(TK.icons, m.icons);
  for (const a of m.apps) { const x = TK.apps.get(a[0]) || {}; TK.apps.set(a[0], Object.assign(x, { id: a[0], name: a[1], kind: a[2], ic: a[3], maker: a[4], path: a[5], pid: a[6], made: a[7], exe: a[8], n: 0 })); }
  if (m.fresh || gap) { const l = [...TK.hist.keys()].filter(id => id > 0); if (l.length) send({ t: 'tkHist', ids: l }); }   // (what was recorded while this was closed)
  const put = (x, r) => { x.cpu = r[1]; x.ram = r[2]; x.gpu = r[3]; x.disk = r[4]; x.net = r[5]; x.th = r[6]; x.hd = r[7]; x.vram = r[8]; x.c = r[9]; x.prio = r[10]; x.fl = r[11]; x.cput = r[12]; x.at = m.ts; return x; };
  if (!hold) TK.live = []; if (!hold) for (const r of m.rows) { const x = TK.apps.get(r[0]); if (x) TK.live.push(put(x, r)); }
  const old = TK.kids, by = new Map(); TK.kids = new Map(hold ? old : []);
  for (const r of m.kids) { const was = old.get(r[0]), it = was && was.made === r[16]; if (was && !it) TK.hist.delete(-r[0]); const x = hold && it ? was : put(it ? was : { pid: r[0], kid: true }, r);   // (a pid Windows gave to another one is another one)
    x.app = r[13]; x.name = r[14]; x.ic = r[15]; x.made = r[16]; x.exe = r[17]; x.pp = r[18]; const a = TK.apps.get(x.app); x.maker = a ? a.maker : ''; TK.kids.set(x.pid, x); }
  for (const x of TK.kids.values()) if (by.has(x.app)) by.get(x.app).push(x); else by.set(x.app, [x]);
  TK.kidsOf = by; tkSwapReady(); if (hold) { TK.us = TK.us || m.users; TK.pc = TK.pc || m.pc; } else { TK.tot = m.tot; TK.has = m.has; TK.ts = m.ts; TK.us = m.users || TK.us; TK.pc = m.pc || TK.pc; TK.got = true; }
  const v = tkTotals(); if (!hold) for (const k of TK_RES) tkRunPut(k, m.ts, v[k]);
  const s = Math.floor(m.ts / 5); if (!hold) for (const [id, h] of TK.hist) { const x = id < 0 ? TK.kids.get(-id) : TK.apps.get(id); if (x && x.at === m.ts) tkHistAdd(h, s, TK_RES.map(k => x[k])); }
  const sp = TK.selPid && TK.kids.get(TK.selPid); if (sp && !TK.selMade) TK.selMade = sp.made;
  if (!hold && (TK.sel && !TK.live.some(x => x.id === TK.sel) || TK.selPid && (sp ? sp.made !== TK.selMade : by.has(TK.sel)))) tkSelect(0);
  if (!TK.on) return; TK.back = gap && m.fresh; if (TK.back) TK.ys = null;   // (back after a while: as it is now, nothing glides or rolls from what was)
  if (TK.tab === 'programs') { tkHead(); tkList(); tkPanelTick(); } else if (TK.tab === 'performance') tkPerfTick(); else if (TK.tab === 'users') { tkUsersDraw(us0); if (us0 && TK.us) tkFadeIn($('tkUs').querySelector('tbody'), 260); } TK.back = false;
};
XP.msg.tkIcons = m => { Object.assign(TK.icons, m.icons); for (const [id, ic] of m.of) { const x = TK.apps.get(id); if (x) x.ic = ic; } if (TK.on && TK.tab === 'programs') { tkList(); tkPanelTick(); } };
XP.msg.tkOpen = m => { if (!TK.on) tasksOn(); else if (m.front && tkTop()) tkShut(); };
XP.msg.tkEnded = m => { toast(m.name + (m.again ? ' restarted' : ' ended'), false, 0, true); if (!m.again && !m.pid && TK.sel === m.id) tkSelect(0); };
const tkTotals = () => { const t = TK.tot || [0, 0, 0, 0, 0]; return { cpu: t[0], ram: t[1], gpu: t[2], disk: t[3], net: t[4] }; };
// the whole PC's last 15 min as this page saw it, by the second (at 2 s and 5 s a look stands for the seconds since the last)
function tkRunPut(k, ts, v) { let g = TK.run.get(k); if (!g) TK.run.set(k, g = { v: new Float32Array(HLEN), at: new Float64Array(HLEN) }); for (let t = g.ts && ts - g.ts <= 8 ? g.ts + 1 : ts; t <= ts; t++) { g.v[t % HLEN] = v; g.at[t % HLEN] = t; } g.ts = ts; }
function tkRunSeries(k) { const g = TK.run.get(k), out = [], end = TK.ts || nowTs; if (!g) return out; for (let b = Math.floor((end - HLEN) / BUCKET) + 1; b <= Math.floor(end / BUCKET); b++) { let s = 0, n = 0; for (let t = b * BUCKET; t < b * BUCKET + BUCKET; t++) { const i = ((t % HLEN) + HLEN) % HLEN; if (g.at[i] === t) { s += g.v[i]; n++; } } out.push(n ? s / n : null); } return out; }
// a program's last 15 min: the host's, then kept up here, a value every 5 s ([five lists], the slot under way)
const tkHistNew = s => ({ s, v: TK_RES.map(() => Array(180).fill(null)), sum: [0, 0, 0, 0, 0], n: 0 });
function tkHistAdd(h, s, v) {
  if (s !== h.s) { const gap = Math.max(1, Math.min(180, s - h.s)); for (let k = 0; k < 5; k++) { const l = h.v[k]; l.push(h.n ? h.sum[k] / h.n : null); for (let i = 1; i < gap; i++) l.push(gap === 2 && h.n ? v[k] || 0 : null); l.splice(0, l.length - 180); h.sum[k] = 0; } h.n = 0; h.s = s; }
  for (let k = 0; k < 5; k++) h.sum[k] += v[k] || 0; h.n++;
}
function tkHistWant(ids) {
  const ask = []; for (const id of ids) if (!TK.hist.has(id)) { TK.hist.set(id, tkHistNew(Math.floor((TK.ts || 0) / 5))); if (id > 0) ask.push(id); }
  if (TK.hist.size > 80) for (const id of TK.hist.keys()) { if (TK.hist.size <= 60) break; if (!ids.includes(id) && id !== TK.sel) TK.hist.delete(id); }
  if (ask.length) send({ t: 'tkHist', ids: ask });
}
// (the step under way starts with what was seen of it here: the host sends only those that are over)
XP.msg.tkHist = m => { const s = Math.floor(m.ts / 5); for (const o of m.of) { const h = tkHistNew(s), was = TK.hist.get(o[0]), x = TK.apps.get(o[0]); h.v = o.slice(1); if (was && was.s === s && was.n) { h.sum = was.sum; h.n = was.n; } else if (x && x.at) { h.sum = TK_RES.map(k => x[k] || 0); h.n = 1; } TK.hist.set(o[0], h); } if (TK.on) { if (TK.tab === 'programs') tkPanelTick(); else if (TK.tab === 'performance') tkPerfTick(true); } };
const tkSeries = (id, k, now) => { const h = TK.hist.get(id); return h ? h.v[TK_RES.indexOf(k)].concat(now) : [now]; };
// "15 min max 4.2 %": the time it really covers
const tkCap = (k, v, step) => { const i = v.findIndex(x => x != null), s = i < 0 ? 0 : (v.length - i) * step, x = TKF[k](Math.max(0, ...v.filter(q => q != null))); return (s < 60 ? Math.max(step, s) + ' s' : Math.round(s / 60) + ' min') + ' max ' + x[0] + ' ' + x[1]; };

// ---- a graph: the app's own (graphs.js draws it, and slides it from one second to the next), fed from Tasks' lists ----
// (under Spectrum in its part's colour, as a category's: --cc)
const TK_PART = { cpu: 'cpu', gpu: 'gpu', ram: 'mem', disk: 'drive' };
function tkCc(el, k) { const c = S.look.tint === 'spectrum' && TK_PART[k] ? (PALETTES[S.look.pal] || PALETTES.muted)[1][TK_PART[k]] : ''; if ((el._cc || '') === c) return; el._cc = c; if (c) el.style.setProperty('--cc', c); else el.style.removeProperty('--cc'); }
// v: a value every o.st seconds, the last one now; o.n: how many fit; o.key: what it shows (another one is drawn anew,
// not bent into it); o.last: the slot of its last value, when that is not now; o.sweep: drawn in from the left the first time, as a cell's when its view comes
function tkGraph(el, v, o) {
  let cv = el.firstChild; if (!cv) { cv = document.createElement('canvas'); el.append(cv); ro.observe(cv); }
  const now = performance.now(), ts = TK.ts || nowTs, n = Math.max(2, o.n || v.length), end = (Math.max(ts, (o.last || 0) * o.st) + 1) / o.st, b = (o.last != null ? o.last : Math.floor(ts / o.st)) - v.length + 1, pts = [], col = o.col || '#9a9a9a', key = o.key || '';
  v.forEach((x, i) => { if (x != null && isFinite(x)) pts.push({ s: b + i, v: x, x: i === v.length - 1 ? end : b + i + 0.5 }); });
  let G = graphs.get(cv); if (!G) graphs.set(cv, G = { plain: true, cur: null, from: null, to: null, t0: 0, rev0: o.sweep && motionOn() && !catchUp ? now : 0, last: 0 });
  if (!pts.length) { G.cur = G.from = G.to = null; G.dirty = true; kickGraphs(); return; } if (pts.length === 1) pts.unshift({ s: pts[0].s - 1, v: pts[0].v, x: pts[0].x - 0.01 });
  const a = pts.map(q => q.v); let lo = o.lo != null ? o.lo : Math.min(...a), hi = o.hi != null ? o.hi : Math.max(...a); if (hi - lo < (o.min || 1)) { const m = (hi + lo) / 2; lo = Math.max(0, o.lo != null ? o.lo : m - (o.min || 1) / 2); hi = lo + (o.min || 1); }
  const st = { pts, end, span: n, lo, hi, map: new Map(pts.map(q => [q.s, q])) }, same = (G.trav = Infinity, G.col === col && G.key === key), shows = !G.to || !same || seenMove(G.cur || G.to, st, G); G.col = col; G.key = key; if (!shows && !G.t0 && !G.rev0) return;
  // (its past comes a moment after its first values: drawn at once in its own scale, no line cut off by theirs)
  if (!G.to || !same || !shows || G.to.pts.length < 4 && pts.length > 8 || !motionOn() || catchUp || stillUnder(cv)) { G.cur = G.from = G.to = st; G.t0 = 0; } else { G.from = G.cur || G.to; G.to = st; G.t0 = now; G.pd = 0; } G.dirty = true; kickGraphs();
}

// ---- Programs: the list. Only the rows in sight are in the page ----
function tkPrograms() {
  $('tkBody').innerHTML = '<div class="tmside" id="tkSide"><div class="gtable tmt" id="tkT"><div class="tkh"><table class="gt"><colgroup></colgroup><thead></thead></table></div><div class="tkl" id="tkL" tabindex="-1"><table class="gt"><colgroup></colgroup><tbody><tr class="sp"><td></td></tr><tr class="sp"><td></td></tr></tbody></table></div></div></div>';
  const l = $('tkL'), T = $('tkT'); l.onscroll = () => { TK.moved = Math.max(TK.moved, performance.now()); tkList(); }; TK.inL = false; l.onpointermove = () => { TK.inL = true; TK.moved = Math.max(TK.moved, performance.now()); }; l.onpointerleave = () => { TK.inL = false; TK.moved = Math.min(TK.moved, performance.now()); };
  T.onclick = e => {
    const th = e.target.closest('th[data-c]'); if (th) { const c = th.dataset.c; if (TK.sort === c) TK.dir = -TK.dir; else { TK.sort = c; TK.dir = c === 'name' || TK_COL[c].x ? 1 : -1; } TK.moved = 0; tkHead(true); tkList(true); saveState(); return; }
    const tr = e.target.closest('tr[data-k]'); if (!tr) return; const k = tr.dataset.k;
    if (k[0] === 'c') { const g = k.slice(2); if (TK.shut.has(g)) TK.shut.delete(g); else TK.shut.add(g); tkList(); return; }
    const x = tkOf(k); if (!x) return; if (!x.kid && e.target.closest('.chv')) { tkFold(x.id); return; } if (e.detail > 1) return; const id = x.kid ? x.app : x.id, pid = x.kid ? x.pid : 0; if (TK.sel === id && TK.selPid === pid) tkSelect(0); else tkSelect(id, pid);   // (the same line again closes it; a double click opens the line)
  };
  T.ondblclick = e => { const tr = e.target.closest('tr[data-k]'), x = tr && tkOf(tr.dataset.k); if (x && !x.kid && x.c > 1 && !e.target.closest('.chv')) tkFold(x.id); };
  T.oncontextmenu = e => { e.preventDefault(); if (e.target.closest('thead')) { tkMenu(tkColMenu(), e.clientX, e.clientY); return; } const tr = e.target.closest('tr[data-k]'), x = tr && tkOf(tr.dataset.k); if (!x) return; tkSelect(x.kid ? x.app : x.id, x.kid ? x.pid : 0); tkMenu(tkRowMenu(x), e.clientX, e.clientY); };
  tkColsOn(T, o => { TK.cols = o.concat(TK.cols.filter(k => !o.includes(k))); const l = TK.cols.slice(); TK.colo = TK.colo.map(k => TK.cols.includes(k) ? l.shift() : k); });
  if (TK.sel) tkPanel(); tkWidths(); tkHead(true); tkList(true);
}
// ---- a column taken by its heading: all of it goes with the pointer, the ones it passes glide aside, and where it is let
// go it stays (the name is always first). Esc: back to where it was ----
const tkSheet = new CSSStyleSheet(); document.adoptedStyleSheets = document.adoptedStyleSheets.concat(tkSheet);
const tkOrder = (l, all) => { const o = Array.isArray(l) ? [...new Set(l)].filter(k => all.includes(k)) : []; return o.concat(all.filter(k => !o.includes(k))); }, tkThId = t => t.dataset.c || t.dataset.o || t.dataset.x;
function tkColsOn(T, put) {
  T.addEventListener('pointerdown', e => {
    const h = e.target.closest('.tkh th'); if (!h || e.button || TK.cd || !h.previousElementSibling || h.dataset.x) return;
    const D = { T, h, put, id: e.pointerId, x: e.clientX, on: false }, move = v => { if (v.pointerId !== D.id) return; if (!T.isConnected || !(v.buttons & 1)) { D.end(false); return; } if (!D.on && Math.abs(v.clientX - D.x) > 5) tkColGo(D); if (D.on) tkColAt(D, v.clientX - D.x); }, up = v => { if (v.pointerId === D.id) D.end(v.type === 'pointerup', true); }, off = () => D.end(false);
    // (up: the button was let go. Its release can come later, after Escape, or never: taken by another window)
    D.end = (ok, loose) => { if (D.over) return; D.over = true; removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('blur', off); if (D.on) tkColDrop(D, ok, loose); };
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('blur', off);
  });
}
// (the page or the window changes: at its end at once, without the glide)
function tkColStop() { const D = TK.cd; if (!D) return; D.end(false); if (D.fin) D.fin(); }
const tkColX = (D, i) => { let x = 0; for (let j = 1; j < i; j++) x += D.w.get(D.l[j]); return x; };
// (the cells of one column in the lines in sight, its heading with them)
function tkColCells(D, i) { const L = D.T.querySelector('.tkl'), a = L.scrollTop, b = a + L.clientHeight, o = [D.l[i]]; for (const r of L.querySelectorAll('tbody tr.r')) { const y = r.offsetTop; if (y + r.offsetHeight > a && y < b) o.push(r.children[i]); } return o; }
function tkColGo(D) {
  D.on = true; TK.cd = D; tkMenuShut(); try { D.T.setPointerCapture(D.id); } catch { } D.l = [...D.T.querySelectorAll('.tkh th')]; D.w = new Map(D.l.map(t => [t, t.getBoundingClientRect().width])); D.i = D.i0 = D.l.indexOf(D.h); D.x0 = tkColX(D, D.i); D.max = tkColX(D, D.l.length) - D.w.get(D.h); D.T.classList.add('dragcol'); tkColRule(D);
}
function tkColRule(D) { tkSheet.replaceSync('.dragcol .gt tr > :nth-child(' + (D.i + 1) + ') { position: relative; z-index: 3; background: var(--g20, #202020) !important; }'); D.rule = tkSheet.cssRules[0]; }
function tkColAt(D, dx) {
  const w = D.w.get(D.h), x = D.at = Math.max(0, Math.min(D.max, D.x0 + dx)); let j = D.i; while (j + 1 < D.l.length && x + w > tkColX(D, D.i) + w + tkColGap(D, j + 1) - D.w.get(D.l[j + 1]) / 2) j++; if (j === D.i) while (j > 1 && x < tkColX(D, j - 1) + D.w.get(D.l[j - 1]) / 2) j--;
  if (j !== D.i) tkColTo(D, j); D.rule.style.transform = 'translateX(' + (x - tkColX(D, D.i)).toFixed(1) + 'px)';
}
const tkColGap = (D, j) => { let s = 0; for (let k = D.i + 1; k <= j; k++) s += D.w.get(D.l[k]); return s; };
function tkColTo(D, j) {
  const i = D.i, d = j > i ? 1 : -1, w = D.w.get(D.h), by = []; for (let k = i + d; d > 0 ? k <= j : k >= j; k += d) by.push(D.l[k]); const put = r => { const c = r.children[i], t = r.children[j]; r.insertBefore(c, d > 0 ? t.nextSibling : t); };
  for (const g of D.T.querySelectorAll('colgroup, .tkh thead tr, tbody tr.r')) { put(g); const a = g._n && g._n.td; if (a) a.splice(j - 1, 0, a.splice(i - 1, 1)[0]); } D.l.splice(j, 0, D.l.splice(i, 1)[0]); D.i = j; tkColRule(D);
  const ids = D.l.slice(1).map(tkThId); if (TK.tab === 'programs') { TK.vis = ids; TK.wsig = ids.join() + TK.wsig.slice(TK.wsig.indexOf('|')); D.T.querySelector('thead')._c = ids.join(); } else TK.perm.splice(j - 1, 0, TK.perm.splice(i - 1, 1)[0]);
  if (motionMode() !== 'off') for (const t of by) for (const c of tkColCells(D, D.l.indexOf(t))) c.animate([{ transform: 'translateX(' + (d * w).toFixed(1) + 'px)' }, { transform: 'translateX(0)' }], { duration: 240, easing: EASE, composite: 'add' });   // (added up: passed twice at once it still doesn't jump)
}
function tkColDrop(D, ok, loose) {
  if (!ok && D.i !== D.i0) tkColTo(D, D.i0); let l = []; const x = (D.at == null ? D.x0 : D.at) - tkColX(D, D.i);
  // (the widths once more: a window or a side view that changed meanwhile waited for this)
  const done = D.fin = () => { if (D.gone) return; D.gone = true; for (const a of l) a.cancel(); if (TK.cd === D) TK.cd = null; if (!TK.cd) tkSheet.replaceSync(''); D.T.classList.remove('dragcol'); if (D.T.isConnected && TK.tab === 'programs') { tkWidths(); tkList(); } };
  const no = e => { e.stopPropagation(); e.preventDefault(); }; const free = () => removeEventListener('click', no, true), rel = e => { for (const k of ['pointerup', 'pointercancel', 'pointerdown']) removeEventListener(k, rel, true); if (e.type === 'pointerdown') free(); else setTimeout(free, 60); };
  addEventListener('click', no, { capture: true, once: true }); if (loose) setTimeout(free, 60); else for (const k of ['pointerup', 'pointercancel', 'pointerdown']) addEventListener(k, rel, true);   // (the click at its end doesn't sort, however late the button is let go)
  if (ok && D.i !== D.i0) { D.put(D.l.slice(1).map(tkThId)); saveState(); } TK.moved = performance.now(); D.rule.style.transform = ''; D.rule.style.removeProperty('background');
  if (motionMode() === 'off' || !D.T.isConnected || Math.abs(x) < 1) { done(); return; } l = tkColCells(D, D.i).map(c => c.animate([{ transform: 'translateX(' + x.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 220, easing: EASE })); l[0].onfinish = l[0].oncancel = done;
}
const TK_STAY = 5500;   // (after a line was opened or picked the order holds this much longer than after a move of the pointer)
const tkOf = k => k[0] === 'a' ? TK.apps.get(+k.slice(1)) : k[0] === 'p' ? TK.kids.get(+k.slice(1)) : null;
function tkFold(id, on) { if (on == null ? TK.open.has(id) : !on) TK.open.delete(id); else TK.open.add(id); TK.moved = performance.now() + TK_STAY; tkSend(); tkList(); }
// the columns that fit, left to right as picked: the name keeps a third of the room
// (a phone upright: what stands in them and the same clear room before each, three at most as in Tiles; the names get the rest. A unit
// that never changes stands in the heading only: phone.css)
const TK_NW = { cpu: 5.4, ram: 5.8, gpu: 5.4, disk: 5.9, net: 6.2, vram: 5.8, th: 5.2, hd: 5.3, cput: 5.7, prio: 7.8, pid: 5.2, made: 5.8, maker: 9, exe: 9 }, tkW = k => NAR() ? TK_NW[k] : TK_COL[k].w;
function tkWidths() {
  const l = $('tkL'); if (!l || TK.cd) return; const fs = tkFs(); $('tkSide').classList.toggle('over', TK.el.clientWidth < 58 * fs); const W = l.clientWidth || 600;   // (over first: it hides the list)
  let c = TK.cols.slice(); const lo = NAR() ? 0.87 : 0.84, room = W - (NAR() ? 9.8 * fs : Math.max(13 * fs, W * (c.length > 6 ? 0.18 : 0.3)));   // (many columns: the names give them some of theirs)
  const sum = a => a.reduce((s, k) => s + tkW(k), 0) * fs; while (c.length > 1 && (sum(c) * lo > room || NAR() && innerWidth < 500 && c.length > 3)) c.splice(c[c.length - 1] === TK.sort ? -2 : -1, 1);   // (never the one the lines go by)
  const k = Math.min(NAR() ? 1.12 : 1.32, Math.max(lo, room / sum(c))), sig = c.join() + '|' + Math.round(W) + '|' + fs; $('tkT').style.setProperty('--mw', (sum(c) * k + 11 * fs).toFixed(0) + 'px'); if (sig === TK.wsig && l.querySelector('col')) return; TK.wsig = sig;
  for (const g of $('tkT').querySelectorAll('colgroup')) g.innerHTML = '<col>' + c.map(x => '<col style="width:' + (tkW(x) * fs * k).toFixed(1) + 'px">').join(''); if ((TK.vis || []).join() !== c.join()) { for (const t of TK.trs.values()) t.remove(); TK.trs.clear(); } TK.vis = c; const hk = fs + (PHONE && matchMedia('(orientation: landscape) and (max-height: 500px)').matches ? 's' : ''); if (TK.hfs !== hk) TK.rh = 0; TK.hfs = hk; tkHead(true);
}
function tkHead(all) {
  const h = $('tkT') && $('tkT').querySelector('thead'); if (!h) return; const T = tkTotals(), sig = TK.vis.join(), go = tkRolls();
  if (h._c !== sig) { h._c = sig; h.innerHTML = '<tr>' + tkTh('l', 'data-c="name"', 'name') + TK.vis.map(c => tkTh(TK_COL[c].x ? 'l' : '', 'data-c="' + c + '"', TK_COL[c].h, TK_RES.includes(c))).join('') + '</tr>'; all = true; }
  if (all) tkMark(h, TK.sort, TK.dir); for (const b of h.querySelectorAll('th b')) { const k = b.parentNode.dataset.c; tkVal(b, TK.got ? TKF[k](T[k]) : ['\u00a0', ''], go); }
}
const tkHit = (x, q) => (x.name || '').toLowerCase().includes(q) || (x.exe || '').toLowerCase().includes(q) || (!x.kid && (x.maker || '').toLowerCase().includes(q)) || String(x.pid).startsWith(q);
// a value as it reads on screen: two lines that show the same number are equal, so nothing moves without a reason in sight
const tkShown = (k, v) => { v = v || 0; return k === 'cpu' || k === 'gpu' ? Math.round(v * 10) : k === 'ram' || k === 'vram' ? v >= 1000 * MBK ? Math.round(v / GBK * 10) * GBK / 10 : Math.round(v / MBK) * MBK : k === 'disk' ? v < 1024 ? 0 : Math.max(1, Math.round(v / 104857.6)) : k === 'net' ? v * 8 < 1e4 ? 0 : Math.max(1, Math.round(v * 8 / 1e5)) : v; };
// the lines to show, in order. The numbers go on every second, the order at most every 3 (sortNow: a heading was clicked);
// it holds still while the pointer moves over the list and 10 s more while it rests there, while a menu is open, or a line was just opened or picked. Equal ones
// keep their places; a new one comes in where it belongs
const TK_SORT = 3000, TK_AZ = new Intl.Collator('en', { sensitivity: 'base' });
// how: 1 sorted anew, 0 again by the values with equal ones where they were (R: a line's place), -1 as it was
function tkSteady(l, R, key, by, last, how) {
  const cmp = (a, b) => by(a, b) || last(a, b), at = x => R.get(key(x)), old = [], add = []; for (const x of l) (how <= 0 && R.has(key(x)) ? old : add).push(x);
  add.sort(cmp); old.sort((a, b) => (how < 0 ? 0 : by(a, b)) || at(a) - at(b)); if (old.length) { let i = 0; for (const x of add) { while (i < old.length && cmp(x, old[i]) >= 0) i++; old.splice(i++, 0, x); } }
  const o = old.length ? old : add; o.forEach((x, i) => R.set(key(x), i)); return o;
}
const tkFlat = () => TK.flat && TK.kids.size >= TK.live.length;   // (just switched: the programs stay until all processes are there)
function tkItems(sortNow) {
  const now = performance.now(), q = TK.q, k = TK.sort, d = TK.dir, hold = !sortNow && (TK.menu || TK.cd || now - TK.moved < (TK.inL ? 10000 : 2500) || now - TK.sortAt < TK_SORT), R = TK.rank, out = [];
  const val = x => k === 'name' ? x.name : TK_COL[k].x ? x[k] : tkShown(k, x[k]), by = (a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' || typeof y === 'string' ? TK_AZ.compare(x || '', y || '') : (x || 0) - (y || 0)) * d; };
  const key = x => x.kid ? 'p' + x.pid : 'a' + x.id, sort = l => tkSteady(l, R, key, by, (a, b) => b.ram - a.ram || a.pid - b.pid, sortNow ? 1 : hold ? -1 : 0);
  if (tkFlat()) for (const x of sort([...TK.kids.values()].filter(x => !q || tkHit(x, q)))) out.push(['p' + x.pid, x]);
  else {
    const g = TK.types ? [['app', 'Apps'], ['bg', 'Background'], ['win', 'Windows']] : [['', '']];
    for (const [id, name] of g) {
      let l = TK.live.filter(x => !id || x.kind === id), hit = null;
      if (q) { hit = new Map(); l = l.filter(x => { const own = tkHit(x, q), ks = (TK.kidsOf && TK.kidsOf.get(x.id) || []).filter(y => tkHit(y, q)); if (!own && !ks.length) return false; hit.set(x, own ? null : ks); return true; }); }
      if (!l.length) continue; const shut = id && !q && TK.shut.has(id); if (id) out.push(['c:' + id, { cat: name, shut }]); if (shut) continue;
      for (const x of sort(l)) { out.push(['a' + x.id, x]); const ks = q && hit.get(x) ? hit.get(x) : TK.open.has(x.id) ? TK.kidsOf && TK.kidsOf.get(x.id) || [] : null; if (ks && x.c > 1) for (const y of sort(ks.slice())) out.push(['p' + y.pid, y]); }
    }
  }
  if (!hold) { R.clear(); out.forEach((x, i) => R.set(x[0], i)); TK.sortAt = now; }
  return out;
}
function tkRow(k, x) {
  const tr = document.createElement('tr'); tr.dataset.k = k; tr._c = {};
  if (x.cat) { tr.className = 'cat'; tr.innerHTML = '<td colspan="' + (TK.vis.length + 1) + '"><span>' + x.cat + '</span>' + tkSvg('chev', 'chv') + '</td>'; return tr; }
  tr.className = 'r'; tr.innerHTML = '<td class="nm"><div class="in">' + tkSvg('chev', 'chv') + '<b class="ic"></b><span class="n"></span><em class="nr"></em></div></td>' + TK.vis.map(c => TK_COL[c].x ? '<td class="tx"></td>' : '<td class="q c-' + c + '"><span></span>' + (TK_RES.includes(c) || c === 'vram' ? '<i></i>' : '') + '</td>').join('');
  tr._n = { ch: tr.querySelector('.chv'), ic: tr.querySelector('.ic'), n: tr.querySelector('.n'), nr: tr.querySelector('.nr'), td: [...tr.children].slice(1) }; return tr;
}
function tkRowPut(tr, x, go) {
  const C = tr._c, set = (k, v, f) => { if (C[k] !== v) { C[k] = v; f(v); } }, N = tr._n;
  if (x.cat) { set('o', !x.shut, v => tr.classList.toggle('open', v)); return; }
  const sub = !!x.kid && !tkFlat();
  set('cl', 'r' + (sub ? ' sub' : '') + ((x.kid ? TK.selPid === x.pid : TK.sel === x.id && !TK.selPid) ? ' sel' : ''), v => { tr.className = v; });
  set('ch', x.kid ? 'no' : x.c > 1 ? TK.open.has(x.id) ? 'o' : '' : 'no', v => { N.ch.setAttribute('class', 'chv ' + v); });
  const ic0 = C.ic; set('ic', (x.ic && TK.icons[x.ic] ? x.ic : '') + (sub ? '-' : ''), () => { N.ic.innerHTML = tkIco(x.ic); if (ic0 != null && go) tkFadeIn(N.ic, 260); });
  set('n', x.name, v => { N.n.textContent = v; });
  const nr0 = C.nr; set('nr', x.fl & 1 ? 'not responding' : x.fl & 2 ? 'suspended' : '', v => { N.nr.textContent = v; N.nr.classList.toggle('z', !(x.fl & 1)); if (v && go && nr0 != null) tkFadeIn(N.nr, 240); });
  TK.vis.forEach((c, i) => { const td = N.td[i], f = TKF[c](x[c] == null ? (TK_COL[c].x ? '' : 0) : x[c]), hot = TK_HOT[c] && x[c] >= TK_HOT[c] ? ' hi' : f[2] ? ' z' : ''; if (TK_COL[c].x) { set(c, f[0], v => { td.textContent = v; }); return; } set(c + 'h', hot, v => { td.className = 'q c-' + c + v; td.firstChild._odk = null; }); set(c, f[0], v => tkRoll(td.firstChild, v, go)); if (f[1]) set(c + 'u', f[1], v => { td.lastChild.textContent = v; }); });
}
function tkList(sortNow) {
  const l = $('tkL'); if (!l || !TK.on || TK.tab !== 'programs' || !TK.vis || !l.clientHeight || tkCovered()) return; const its = tkItems(sortNow), body = l.querySelector('tbody'), sp0 = body.firstElementChild, sp1 = body.lastElementChild, fs = tkFs();
  const size = () => { const r = body.querySelector('tr.r'), c = body.querySelector('tr.cat'), z = tkScale(); if (r) TK.rh = r.getBoundingClientRect().height / z || 0; if (c) TK.ch = c.getBoundingClientRect().height / z; TK.rz = z; }; if (!TK.rh || TK.rz !== 1) size();
  const rh = TK.rh || 2.36 * fs, ch = TK.ch || 2.5 * fs, H = l.clientHeight, s0 = l.scrollTop, was = TK.ys, ys = new Map(), rolls = tkRolls(); let y = 0, before = 0, after = 0; const want = [], out = new Map();
  for (const it of its) { const h = it[1].cat ? ch : rh; ys.set(it[0], [y, h]); y += h; } const s1 = l._zero ? 0 : Math.min(s0, Math.max(0, y + 0.4 * fs - H)), top = s1 - 6 * rh, bot = s1 + H + 4 * rh;   // (shorter now: scrolled back to its end)
  for (const it of its) { const [y, h] = ys.get(it[0]); if (y + h < top) before += h; else if (y > bot) after += h; else want.push(it); }
  TK.items = its; const keep = new Set(want.map(x => x[0])); for (const [k, t] of TK.trs) if (!keep.has(k)) { t.remove(); TK.trs.delete(k); out.set(k, t); }
  let cur = sp0.nextElementSibling; for (const [k, x] of want) { let t = TK.trs.get(k); if (!t) TK.trs.set(k, t = tkRow(k, x)); const o = ys.get(k)[0] - s1; tkRowPut(t, x, rolls && o > -rh && o < H); if (t === cur) cur = cur.nextElementSibling; else body.insertBefore(t, cur); }
  const px = (s, h) => { const v = h.toFixed(1) + 'px'; if (s._h !== v) { s._h = v; s.firstChild.style.height = v; } }; px(sp0, before); px(sp1, after); TK.ys = { ys, rh }; if (was && was.rh === rh && tkMoves()) tkMove(l, was, { ys, s0, s1, H }, k => TK.trs.get(k), out);
  const none = TK.got && !its.length; tkNone(l, none);
  if (!TK.rh && want.length) { TK.rh = 0; const r = body.querySelector('tr.r'); if (r && r.offsetHeight) { size(); if (Math.abs(TK.rh - rh) > 0.5) tkList(sortNow); } }
}
// a line in sight (keys moved to it)
function tkShow(k) { const l = $('tkL'), i = TK.items.findIndex(x => x[0] === k); if (!l || i < 0) return; let y = 0; for (let j = 0; j < i; j++) y += TK.items[j][1].cat ? TK.ch : TK.rh; const vis = l.clientHeight; if (y < l.scrollTop) l.scrollTop = i <= 1 ? 0 : y - TK.rh; else if (y + TK.rh * 1.5 > l.scrollTop + vis) l.scrollTop = y + TK.rh * 1.5 - vis; }
function tkSelect(id, pid) {
  pid = pid || 0; if (TK.sel === id && TK.selPid === pid) return; const had = !!TK.sel; TK.sel = id; TK.selPid = pid; TK.selMade = pid && TK.kids.has(pid) ? TK.kids.get(pid).made : 0; TK.info = null; TK.moved = Math.max(TK.moved, performance.now() + TK_STAY); tkSend();
  if (id) { tkHistWant([pid ? -pid : id]); send({ t: 'tkInfo', id, pid, why: 'panel' }); }
  if (TK.tab !== 'programs') return; if (had !== !!id) tkSide(!!id); else if (motionMode() === 'off' || !$('tkP')) tkPanel(); else { TK.swap = true; clearTimeout(TK.swapT); TK.swapT = setTimeout(tkSwap, 160); } tkList();
}
// another program picked: the page of the one before stays until all about the new one is here (or a moment is over), then
// one fades into the other
function tkSwap() {
  clearTimeout(TK.swapT); if (!TK.swap) return; TK.swap = false; const p = $('tkP'); if (!p || !TK.sel) return; 
  // (its head and what scrolls under it, each by a copy; the cross stays)
  const L = [...p.children].filter(o => o.matches('.hd:not(.was), .pb:not(.was)')).map(o => { const g = o.cloneNode(true), a = o.querySelectorAll('canvas'); g.querySelectorAll('canvas').forEach((c, i) => { if (a[i] && a[i].width) { c.width = a[i].width; c.height = a[i].height; c.getContext('2d').drawImage(a[i], 0, 0); } });
    g.classList.add('was'); g.setAttribute('aria-hidden', 'true'); g.style.cssText = 'left:' + o.offsetLeft + 'px;top:' + o.offsetTop + 'px;width:' + o.offsetWidth + 'px;height:' + o.offsetHeight + 'px'; return [g, o.scrollTop]; });
  tkPanel(); for (const [g, y] of L) { p.append(g); g.scrollTop = y; g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' }).onfinish = () => g.remove(); }
  for (const e of p.querySelectorAll('.pb:not(.was), .hd:not(.was) > :not(.ib)')) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: EASE });
}
const tkSwapReady = () => { if (TK.swap && TK.info && TK.info.id === TK.sel && TK.info.pid === TK.selPid && (TK.selPid || TK.kidsOf && TK.kidsOf.has(TK.sel))) tkSwap(); };
// a click anywhere else closes it; on another line it shows that one (T.onclick), and a line's arrow leaves it
function tkAway(e) {
  const t = e.target, on = s => t.closest && t.closest(s), off = TK.shutBy; if (e.type === 'click') { TK.shutTap = off; TK.shutBy = false; } if (off || !TK.sel || !TK.on || TK.tab !== 'programs' || e.button || !t.isConnected || on('#tkP, #tkL tr.r, .smenu, .modal:not(#tkmodal), .toast, [class^="gd-"]') || t === tkM) return;
  tkSelect(0);   // (off: that click only closed a menu)
}
document.addEventListener('click', tkAway, true);
// the side view comes in from the right while the list makes room for it at the same pace, and leaves the same way
function tkSide(on) {
  if (PHONE && !$('tkSide')._go && $('tkSide').classList.contains('over')) return tkPage(on);
  const s = $('tkSide'), T = $('tkT'), t0 = T.offsetParent ? getComputedStyle(T).opacity : 0, p0 = $('tkP'), c0 = p0 && getComputedStyle(p0), go0 = c0 && { opacity: c0.opacity, transform: c0.transform }, g = s._go, w0 = g ? parseFloat(getComputedStyle(s).gridTemplateColumns.split(' ')[1]) || 0 : on ? 0 : -1; const was = tkColEnds(); if (g) { s._go = null; g.onfinish = null; g.cancel(); } const old = g || TK.tab !== 'programs' ? null : tkColSnap(), cols = (TK.vis || []).join();
  if (on) { TK.panAt = performance.now(); tkPanel(); } const p = $('tkP'); if (!p) return; if (on) { p._v = null; p.style.transform = p.style.transition = ''; } const W = parseFloat(getComputedStyle(s).gridTemplateColumns.split(' ')[1]) || 0, over = TK.el.clientWidth < 58 * tkFs(), move = motionMode() !== 'off' && !TK.still;
  p.getAnimations().forEach(a => a.cancel()); s.classList.remove('going'); p.style.width = ''; const at = !on && over && move && tkSpot(p); if (!on) s.classList.remove('with'); const gone = () => { p.remove(); };
  if (at) { p.removeAttribute('id'); p.inert = true; p.style.cssText = at.css + ';pointer-events:none;z-index:2'; const a = p.animate([go0, { opacity: 0, transform: 'translateX(' + (1.4 * tkFs()).toFixed(1) + 'px)' }], { duration: 130, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = gone; }   // (it covered the list: back out to the side it came from)
  else if (!on && (!move || over)) gone(); else if (!on) p.style.display = 'none';
  s.classList.toggle('cover', on && over && move); for (const k of ['_co', '_ci']) if (T[k]) { T[k].cancel(); T[k] = null; }   // (cover first: a list that isn't there would be measured as a narrow one)
  tkWidths(); if (!move) return; if (on && over) { const a = T._co = T.animate([{ opacity: t0 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' }); a.onfinish = () => { if (T._co !== a) return; T._co = null; s.classList.remove('cover'); a.cancel(); }; }   // (the list it covers fades under it instead of being gone at once)
  if (over || !W && on) { const a = (on ? p : T).animate([on ? { transform: 'translateX(' + (1.4 * tkFs()).toFixed(1) + 'px)', opacity: 0 } : { opacity: t0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE }); if (!on) T._ci = a; return; }
  const from = w0 < 0 ? W : w0, to = on ? W : 0, tr = w => ({ gridTemplateColumns: 'minmax(0px, 1fr) ' + w.toFixed(1) + 'px', columnGap: (12 * Math.min(1, w / W)).toFixed(1) + 'px' }); p.style.display = ''; p.style.width = W + 'px'; s.classList.add('with', 'going');
  if (!on && p._v != null) p.animate([{ transform: 'translateY(' + plAt(p).toFixed(1) + 'px)' }, { transform: 'translateY(' + plLow(p).toFixed(1) + 'px)' }], { duration: 320, easing: SHEET_EASE, fill: 'forwards' });
  const a = s._go = s.animate([tr(from), tr(to)], { duration: 320, easing: EASE }); p.animate([{ opacity: from / W }, { opacity: to / W }], { duration: 320, easing: EASE, fill: 'forwards' }); if ((TK.vis || []).join() !== cols) { tkList(); tkColGlide(was, true); tkColOut(old); }
  a.onfinish = () => { if (s._go !== a) return; s._go = null; s.classList.remove('going'); p.getAnimations().forEach(x => x.cancel()); p.style.width = ''; if (!on) { s.classList.remove('with'); gone(); } if (TK.on && s.isConnected) { tkWidths(); tkList(); } };   // (the window may have changed meanwhile)
}
// on a phone, where the list has all the width, a program's page is a sheet over it: up from the lower edge and back down
// there, also by a finger (sheet-pull.js). At rest it covers the list, which is then neither seen nor drawn (.lift: it moves)
const tkCovered = () => { const s = $('tkSide'); return PHONE && s.classList.contains('over') && s.classList.contains('with') && !s.classList.contains('lift'); };
function tkPageLift(p) { p.getAnimations().forEach(a => a.cancel()); const s = $('tkSide'); if (!tkCovered()) return; s.classList.add('lift'); TK.ys = null; tkList(); }
function tkPageRest(p) { if ($('tkP') === p && TK.sel) $('tkSide').classList.remove('lift'); }
function tkPageBack(p, y, ms) {
  if (y == null) y = plAt(p); p.style.transform = ''; void p.offsetWidth; p.style.transition = ''; if (motionMode() === 'off' || y < 1) { tkPageRest(p); return; }
  p.animate([{ transform: 'translateY(' + y.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: ms || 320, easing: SHEET_EASE }).onfinish = () => tkPageRest(p);
}
function tkPage(on) {
  const s = $('tkSide'), was = $('tkP'), y = was ? plAt(was) : null; if (on) { TK.panAt = performance.now(); tkPanel(); } const p = $('tkP'); if (!p) return;
  if (on) { p.inert = false; s.classList.add('lift'); p.getAnimations().forEach(a => a.cancel()); tkPageBack(p, y == null ? plLow(p) : y, SHEET_IN); return; }
  const v = p._v; p._v = null; tkPageLift(p); const gone = () => { if (TK.sel) return; p.remove(); s.classList.remove('with', 'lift'); }; if (motionMode() === 'off') { gone(); tkList(); return; }
  const low = plLow(p); p.inert = true; p.animate([{ transform: 'translateY(' + y.toFixed(1) + 'px)' }, { transform: 'translateY(' + low.toFixed(1) + 'px)' }], { duration: v == null ? SHEET_OUT : plMs(low - y, v), easing: v == null ? PM_HOME : SHEET_EASE, fill: 'forwards' }).onfinish = gone; p.style.transform = '';
}
const tkSel = () => TK.selPid ? TK.kids.get(TK.selPid) : TK.apps.get(TK.sel);

// ---- the side panel ----
// (it comes in under the pointer of a click at the list's right: a double click's second press belongs to the line, never to End)
const tkPanNew = () => performance.now() - (TK.panAt || 0) < 600;
function tkPanel() {
  const s = $('tkSide'); if (!s) return; let p = $('tkP'); if (!TK.sel) return; s.classList.add('with');
  if (!p) { p = document.createElement('div'); p.className = 'card pn'; p.id = 'tkP'; s.append(p); }
  p._c = {};
  const hd = '<div class="hd"><b class="ic"></b><div class="w"><b class="n"></b><small></small></div><button class="ib" data-a="x" title="Close">' + tkSvg('x') + '</button></div>';
  p.innerHTML = hd + '<div class="pb">' + TK_RES.map(k => '<div class="pr2" data-r="' + k + '"><div class="t">' + TK_COL[k].n + '<i></i><b></b></div><div class="sp2"></div></div>').join('') +
    '<div class="msec" data-m="n"></div><div class="ks"></div><div class="msec">Details</div><div class="kv"></div></div><div class="ft"><button class="btn end" data-a="end">' + tkSvg('end') + 'End</button><button class="btn" data-a="folder">' + tkSvg('folder') + 'Open folder</button><button class="btn ico" data-a="more" title="More">' + tkSvg('more') + '</button></div>';
  p.onclick = e => { const b = e.target.closest('[data-a]'), x = tkSel(); if (!b || !x || TK.swap || tkPanNew()) return; const a = b.dataset.a; if (a === 'x') tkSelect(0); else if (a === 'end') tkEnd(x); else if (a === 'folder') send({ t: 'tkFolder', id: x.kid ? 0 : x.id, pid: x.kid ? x.pid : 0 }); else tkMenuAt(b, tkRowMenu(x), true); };
  p.ondblclick = () => { const x = TK.apps.get(TK.sel); if (tkPanNew() && x && !TK.selPid && x.c > 1) tkFold(x.id); };
  p.oncontextmenu = e => { const x = tkSel(); if (x && !TK.swap) { e.preventDefault(); tkMenu(tkRowMenu(x), e.clientX, e.clientY); } };
  tkPanelTick();
}
// (its processes, kept by name: their numbers roll, and one that outgrows another glides past it)
function tkKs(box, ks, go) {
  const M = box._m || (box._m = new Map()), sig = ks.map(o => o.n).join('|'), move = box._sig != null && box._sig !== sig && go, was = move && new Map([...M].map(([k, r]) => [k, r.offsetTop])); if (box._sig !== sig) { const now = new Set(ks.map(o => o.n)); for (const [k, r] of M) if (!now.has(k)) { M.delete(k); r.remove(); } }
  for (const o of ks) { let r = M.get(o.n); if (!r) { r = document.createElement('div'); r.className = 'in3'; r.innerHTML = '<b class="ic"></b><span></span><em></em>'; r._c = {}; M.set(o.n, r); } const ic = o.ic && TK.icons[o.ic] ? o.ic : '-', t = o.n + (o.c > 1 ? ' (' + o.c + ')' : ''); if (r._c.ic !== ic) { r._c.ic = ic; r.firstChild.innerHTML = tkIco(o.ic); } if (r._c.t !== t) { r._c.t = t; r.children[1].textContent = t; } tkVal(r.lastChild, tkMem(o.ram), go); if (box._sig !== sig) box.append(r); }
  box._sig = sig; if (move) for (const r of M.values()) { const k = [...M.keys()].find(n => M.get(n) === r), d = was.has(k) ? was.get(k) - r.offsetTop : null; if (d == null) tkFadeIn(r, 200, 120); else if (d) r.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: TK_GL, easing: EASE }); }
}
function tkPanelTick() {
  if (TK.swap) return; const p = $('tkP'), x = tkSel(); if (!p || !x || x.cpu == null) return; const go = tkRolls(), C = p._c, set = (k, v, f) => { if (C[k] !== v) { C[k] = v; f(v); } }, own = TK.apps.get(TK.sel) || {};
  set('ic', x.ic && TK.icons[x.ic] ? x.ic : '', () => { p.querySelector('.hd .ic').innerHTML = tkIco(x.ic); }); set('n', x.name, v => { p.querySelector('.hd .n').textContent = v; }); set('mk', !x.kid ? x.maker || '' : own.name !== x.name ? 'part of ' + own.name : own.c > 1 ? '1 of ' + own.c + ' processes' : own.maker || '', v => { p.querySelector('.hd small').textContent = v; });
  for (const r of p.querySelectorAll('.pb:not(.was) .pr2')) { const k = r.dataset.r, v = tkSeries(x.kid ? -x.pid : x.id, k, x[k]); tkVal(r.querySelector('b'), TKF[k](x[k]), go); set(k + 'c', tkCap(k, v, 5), h => { r.querySelector('i').textContent = h; }); tkCc(r, k); tkGraph(r.lastChild, v, { col: r._cc, st: 5, n: 181, lo: k === 'ram' ? undefined : 0, min: k === 'ram' ? 200 * MBK : k === 'disk' ? 1048576 : k === 'net' ? 1.25e5 : 1 }); }
  // its processes by name, the biggest first
  const g = new Map(); for (const y of TK.kidsOf && TK.kidsOf.get(TK.sel) || []) { if (x.kid && y.pp !== x.pid) continue; const o = g.get(y.name) || { n: y.name, ic: y.ic, c: 0, ram: 0 }; o.c++; o.ram += y.ram; o.ic = o.ic || y.ic; g.set(y.name, o); }
  const ks = [...g.values()].sort((a, b) => b.ram - a.ram), n = x.kid ? ks.reduce((s, o) => s + o.c, 0) : x.c;
  const kb = p.querySelector('.pb:not(.was) .ks'), kl = (x.kid || n > 1 ? ks : []).slice(0, 7), dt = kb.nextElementSibling, y0 = kb._sig != null && kb._sig !== kl.map(o => o.n).join('|') && go && tkMoves() ? dt.offsetTop : null;
  set('m', x.kid ? n ? plural(n, 'process', 'processes') + ' it started' : '' : n > 1 ? plural(n, 'process', 'processes') : '', v => { const m = p.querySelector('[data-m]'); m.textContent = v; m.hidden = !v; });
  tkKs(kb, kl, go); if (y0 != null) { const d = y0 - dt.offsetTop; if (Math.abs(d) >= 1) for (const e of [dt, dt.nextElementSibling]) e.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'translateY(0px)' }], { duration: 300, easing: EASE, composite: 'add' }); }   // (what is under them goes down with them)
  const I = TK.info && TK.info.id === (x.kid ? x.app : x.id) && TK.info.pid === (x.kid ? x.pid : 0) ? TK.info : null, rows = [['Started', tkWhen(x.made)], ['PID', x.pid], ['Priority', I && I.prio >= 0 ? TK_PRIO[I.prio] + (I.eco ? ', efficiency' : '') : TK_PRIO[tkPrio(x.prio)]], ['Threads', x.th.toLocaleString('en-US')], ['CPU time', tkDur(x.cput)], ['User', I ? (I.user || 'Windows') + (I.adm ? ', administrator' : '') : ''], ['File', x.exe || '', I && I.path || x.path || '']];
  set('kv', rows.map(r => r[1] === '' ? '' : '<span>' + r[0] + '</span><div' + (r[2] ? ' title="' + esc(r[2]) + '"' : '') + '>' + (r[0] === 'Threads' ? '<b class="th"></b>' : esc(r[1])) + '</div>').join(''), v => { const kv = p.querySelector('.kv'), was = [...kv.children].filter(e => e.tagName === 'SPAN').map(e => e.textContent); kv.innerHTML = v; if (was.length && tkMoves()) { let n = 0; for (const e of kv.children) { if (e.tagName === 'SPAN') n = was.includes(e.textContent) ? 0 : 1; if (n) tkFadeIn(e, 260); } } }); tkRoll(p.querySelector('.kv .th'), x.th.toLocaleString('en-US'), go);
  set('core', I ? I.core : false, v => { p.querySelector('[data-a="end"]').disabled = v; }); set('nof', !!I && !I.path && !x.path, v => { p.querySelector('[data-a="folder"]').disabled = v; });
}
XP.msg.tkInfo = m => { TK.info = m; tkSwapReady(); if (TK.on && TK.tab === 'programs') tkPanelTick(); if (TK.menu && TK.menu.info) TK.menu.info(m); };

// ---- what is done to a program (x: a program, or one of its processes) ----
const tkId = x => ({ id: x.kid ? x.app : x.id, pid: x.kid ? x.pid : 0, name: x.name, made: x.kid ? x.made : 0 });
function tkEnd(x, T) { send(Object.assign({ t: 'tkEnd', ask: (x.kid ? TK.apps.get(x.app) || x : x).kind === 'win' }, T || tkId(x))); }
// "A", "A and B", "A, B and 3 more"
const tkAnd = l => l.length > 3 ? l.slice(0, 2).join(', ') + ' and ' + (l.length - 2) + ' more' : l.join(', ').replace(/, ([^,]*)$/, ' and $1');
// (the host asks before it does: a part of Windows, one that runs as administrator, several separate copies, one that
// would take other programs with it, HW Deck itself)
XP.msg.tkAsk = m => {
  const o = m.m, w = o.t === 'tkEnd' ? 'End' : o.t === 'tkRestart' ? 'Restart' : 'Change', go = () => send(Object.assign({}, o, { ask: false, sure: true, admin: !!m.admin }));
  if (m.self) askConfirm('Quit ' + (feed.brand || 'HW Deck') + '?', '', 'Quit', go, false, null, 'power'); else askConfirm(w + ' ' + (m.copies > 1 ? m.copies + ' copies of ' : '') + o.name + '?', (m.also || []).length ? tkAnd(m.also) + (m.also.length > 1 ? ' end too.' : ' ends too.') : '', w, go, w === 'Change', null, m.admin ? 'shield' : 'end');
};
function tkCopy(t) { navigator.clipboard.writeText(String(t)).then(() => toast('Copied', false, 0, true), () => toast('Couldn\'t copy')); }
function tkRowMenu(x) {
  const T = tkId(x), I = () => TK.info && TK.info.id === T.id && TK.info.pid === T.pid ? TK.info : null; if (!I()) send(Object.assign({ t: 'tkInfo', why: 'menu' }, T));
  const doIt = o => send(Object.assign({ t: 'tkDo' }, T, o)), a = TK.apps.get(T.id) || x, path = () => I() && I().path || x.path || '';
  const m = [{ i: 'end', t: 'End', k: 'Del', warn: 1, off: () => I() && I().core, act: () => tkEnd(x, T) }, { i: 'again', t: 'Restart', off: () => I() && (I().core || !I().path || I().again > 0), why: () => I().again === 1 ? 'Several copies run' : '', act: () => send(Object.assign({ t: 'tkRestart', ask: a.kind === 'win' }, T)) }, null,
    { i: 'leaf', t: 'Efficiency mode', sw: () => !!(I() && I().eco), off: () => I() && I().core, act: () => doIt({ do: 'eco', v: I() && I().eco ? 0 : 1 }) },
    { i: 'up', t: 'Priority', off: () => I() && I().core, sub: () => TK_PRIO.map((n, i) => ({ t: n, on: () => !!I() && I().prio === i, act: () => doIt({ do: 'prio', v: i }) })).reverse() },
    { i: 'cpu', t: 'Cores it may use', off: () => I() && (I().core || I().cpuAll === '0'), sub: () => ({ cores: 1, I, act: mask => doIt({ do: 'cores', mask: String(mask) }) }) }, null];
  if (!x.kid && x.c > 1) m.push({ i: 'tree', t: TK.open.has(x.id) ? 'Hide its processes' : 'Show its processes', act: () => { if (TK.flat) { TK.flat = false; } tkFold(x.id); } });
  m.push({ i: 'folder', t: 'Open folder', off: () => !path(), act: () => send({ t: 'tkFolder', id: T.id, pid: T.pid }) }, { i: 'web', t: 'Search online', act: () => send({ t: 'tkSearch', q: x.name + ' ' + (x.exe || '') }) },
    { i: 'copy', t: 'Copy', sub: () => [{ t: 'Name', act: () => tkCopy(x.name) }, { t: 'PID', act: () => tkCopy(x.pid) }, { t: 'File path', off: () => !path(), act: () => tkCopy(path()) }, { t: 'Command line', off: () => !(I() && I().cmd), act: () => tkCopy(I().cmd) }] }, { i: 'info', t: 'Properties', off: () => !path(), act: () => send({ t: 'tkProps', id: T.id, pid: T.pid }) });
  return m;
}
const tkSet = (k, v) => { TK[k] = v; saveState(); };
function tkColMenu() { return Object.keys(TK_COL).map(k => ({ t: TK_COL[k].n, sw: () => TK.cols.includes(k), note: () => TK.cols.includes(k) && !TK.vis.includes(k) ? 'no room' : '', stay: 1, off: () => TK.cols.length === 1 && TK.cols[0] === k, act: () => { const on = TK.cols.includes(k), by = on && TK.sort === k, was = tkColEnds(), old = tkColSnap(); tkSet('cols', TK.colo.filter(c => c === k ? !on : TK.cols.includes(c))); if (by) { TK.sort = TK.cols[0]; TK.dir = TK_COL[TK.sort].x ? 1 : -1; } tkSend(); tkWidths(); tkHead(true); tkList(by); tkColGlide(was); tkColOut(old); } })); }
// (where each column ends, their numbers stand there; from there to where it ends now, a new one fades in)
const tkColEnds = () => new Map([...$('tkT').querySelectorAll('.tkh th')].map(t => [tkThId(t), t.getBoundingClientRect().right]));
function tkColSnap() {
  const T = $('tkT'); if (!T || !T.offsetParent || !tkMoves()) return null; const b = T.getBoundingClientRect(), z = tkScale(), g = T.cloneNode(true), at = new Map(); for (const t of T.querySelectorAll('.tkh th')) { const r = t.getBoundingClientRect(); at.set(tkThId(t), [(r.left - b.left) / z, (b.right - r.right) / z]); }
  g.removeAttribute('id'); for (const e of g.querySelectorAll('[id]')) e.removeAttribute('id'); g.setAttribute('aria-hidden', 'true'); g.style.cssText = 'position:absolute;margin:0;box-sizing:border-box;z-index:2;left:' + T.offsetLeft + 'px;top:' + T.offsetTop + 'px;width:' + T.offsetWidth + 'px;height:' + T.offsetHeight + 'px'; return { g, at, y: $('tkL').scrollTop, host: T.offsetParent };
}
function tkColOut(s) {
  if (!s) return; const ids = [...$('tkT').querySelectorAll('.tkh th')].map(tkThId);
  for (const [k, [a, b]] of s.at) if (!ids.includes(k)) { const c = s.g.cloneNode(true); c.style.clipPath = 'inset(1px ' + Math.max(1, b).toFixed(1) + 'px 1px ' + a.toFixed(1) + 'px)'; s.host.append(c); c.querySelector('.tkl').scrollTop = s.y; tkOut(c); }
}
function tkColGlide(was, side) {
  if (!tkMoves()) return; const l = [...$('tkT').querySelectorAll('.tkh th')]; l.forEach((t, i) => { if (!i) return; const id = tkThId(t), d = was.has(id) ? was.get(id) - t.getBoundingClientRect().right : 0; if (was.has(id) && Math.abs(d) < 1) return; for (const c of tkColCells({ T: $('tkT'), l }, i)) c.animate(!was.has(id) ? [{ opacity: 0 }, { opacity: 1 }] : side ? [{ left: d.toFixed(1) + 'px' }, { left: '0px' }] : [{ transform: 'translateX(' + d.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: side ? 320 : 300, easing: EASE }); });
}
function tkMoreMenu() {
  const live = TK.tab === 'programs' || TK.tab === 'performance' || TK.tab === 'users', m = [];
  if (live) m.push({ t: 'Pause', k: 'Space', sw: () => TK.paused, act: () => tkPause(!TK.paused) }, { t: 'Update speed', sub: () => TK_SPEED.map(s => ({ t: s[1], on: () => TK.speed === s[0], act: () => { tkSet('speed', s[0]); tkSend(); } })) }, null);
  if (TK.tab === 'programs') m.push({ t: 'Group by app', sw: () => !TK.flat, stay: 1, act: () => { const id = TK.sel, x = TK.apps.get(id); tkSet('flat', !TK.flat); tkSend(); if (id && x) tkSelect(id, TK.flat ? TK.selPid || x.pid : 0); tkList(true); } }, { t: 'Group by type', sw: () => TK.types, stay: 1, off: () => TK.flat, act: () => { tkSet('types', !TK.types); tkList(true); } }, null);
  if (TK.tab === 'services') m.push({ t: 'Open Windows Services', act: () => send({ t: 'tkRun', line: 'services.msc' }) }, null);
  while (m.length && !m[m.length - 1]) m.pop(); return m;
}
TM_ITEMS.push({ ic: '<path d="M12 21v-6M8 3.5h8l-1 6 3 3v2.5H6v-2.5l3-3z"/>', t: 'Keep on top', sw: () => TK.top, act: () => { tkSet('top', !TK.top); tkPrefs(); } }, { ic: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>', t: 'Ctrl+Alt+Esc opens Task Manager', sw: () => TK.key, act: () => { tkSet('key', !TK.key); tkPrefs(); } });

// ---- menus: the title bar's look; an item: { i icon, t text, k key, sw/on a switch or a tick, sub a second menu, off, act } ----
function tkMenuShut(back) { const M = TK.menu; if (!M) return; TK.menu = null; clearTimeout(M.t); tkOut(M.el, M.up ? 4 : -4); tkOut(M.sub); if (M.by) { M.by.classList.remove('open'); if (back) M.by.focus(); } TK.moved = performance.now(); }   // (the order holds a moment longer: the pointer is on a line)
function tkMenuAt(b, items, up) { if (TK.menu && TK.menu.by === b) { tkMenuShut(); return; } const r = b.getBoundingClientRect(); tkMenu(items, r.right, up ? r.top - 6 : r.bottom + 6, { by: b, right: true, up }); b.classList.add('open'); }
function tkMenuFill(el, items) {
  el.innerHTML = ''; el._it = items; el.className = 'smenu tmenu tmm';
  if (items.cores) {   // (one square a core; the last one on stays)
    const I = items.I(), all = I ? BigInt(I.cpuAll) : 0n; let mask = I ? BigInt(I.cpus) : 0n; el.classList.add('cores'); const n = []; for (let i = 0n; i < 64n; i++) if (all >> i & 1n) n.push(i);
    el.innerHTML = '<button data-all><span>All cores</span><span class="tog2' + (mask === all ? ' on' : '') + '"></span></button><div class="cg">' + n.map(i => '<button data-c="' + i + '" class="' + (mask >> i & 1n ? 'on' : '') + '">' + i + '</button>').join('') + '</div>';
    el.onclick = e => { const b = e.target.closest('button'); if (!b || !n.length) return; const now = b.dataset.c != null ? mask ^ 1n << BigInt(b.dataset.c) : mask === all ? 1n << n[0] : all; if (!now) return; mask = now; for (const c of el.querySelectorAll('[data-c]')) c.classList.toggle('on', !!(mask >> BigInt(c.dataset.c) & 1n)); el.querySelector('.tog2').classList.toggle('on', mask === all); items.act(mask); }; return;
  }
  for (const it of items) {
    if (!it) { const s = document.createElement('i'); s.setAttribute('role', 'separator'); el.append(s); continue; }
    const b = document.createElement('button'); b.setAttribute('role', it.sw ? 'menuitemcheckbox' : 'menuitem'); b._it = it; b.className = it.warn ? 'warn' : '';
    b.innerHTML = (it.i ? tkSvg(it.i) : '') + '<span>' + esc(it.t) + '</span>' + (it.k && !PHONE || it.note ? '<kbd' + (it.note ? ' class="nt"' : '') + '>' + (it.k || '') + '</kbd>' : '') + (it.sw ? '<span class="tog2 still"></span>' : it.sub ? tkSvg('chev', 'ar') : it.on ? tkSvg('tick', 'tk') : ''); el.append(b);
  }
  tkMenuState(el);
}
// (a menu line's word at its right, "no room": it fades in and out)
function tkNote(k, n) {
  const w = k._n; if (w === n) return; k._n = n; if (k._a) { k._a.cancel(); k._a = null; } if (n || w == null || motionMode() === 'off') { k.textContent = n; if (n && w != null) tkFadeIn(k, 200); return; }
  const a = k._a = k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' }); a.onfinish = () => { if (k._a !== a) return; k.textContent = ''; a.cancel(); k._a = null; };
}
function tkMenuState(el) { for (const b of el.children) { const it = b._it; if (!it) continue; const off = !!(it.off && it.off()); b.classList.toggle('off', off); b.setAttribute('aria-disabled', off); const why = off && it.why && it.why(); if (why) b.title = why; else b.removeAttribute('title'); if (it.note) tkNote(b.querySelector('kbd'), it.note()); if (it.sw) { b.querySelector('.tog2').classList.toggle('on', !!it.sw()); b.setAttribute('aria-checked', !!it.sw()); } if (it.on) b.classList.toggle('cur', !!it.on()); } }
function tkMenu(items, x, y, o) {
  tkMenuShut(); if (gd && !gd.away) return;   // (the guide shows, it opens nothing more)
  o = o || {}; const el = document.createElement('div'), M = TK.menu = { el, sub: null, by: o.by || null, t: 0, up: o.up }; el.setAttribute('role', 'menu'); tkMenuFill(el, items); document.body.append(el);
  const w = el.offsetWidth, h = el.offsetHeight; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, o.right ? x - w : x)) + 'px'; el.style.top = Math.max(8, Math.min(innerHeight - h - 8, o.up ? y - h : y)) + 'px';
  if (motionMode() !== 'off') el.animate([{ opacity: 0, translate: '0 ' + (o.up ? 4 : -4) + 'px' }, { opacity: 1, translate: '0 0' }], { duration: 140, easing: EASE });
  M.info = () => { tkMenuState(el); if (M.sub && M.from) { if (M.sub._it.cores) tkMenuFill(M.sub, M.from._it.sub()); else tkMenuState(M.sub); } };
  const subFor = (b, focus) => {
    clearTimeout(M.t); if (M.from === b && M.sub) { if (focus) { const f = M.sub.querySelector('button:not(.off)'); if (f) f.focus(); } return; } if (M.sub) { tkOut(M.sub); M.sub = null; } if (M.from) M.from.classList.remove('at'); M.from = null; if (!b || !b._it || !b._it.sub || b.classList.contains('off')) return;
    const s = document.createElement('div'); s.setAttribute('role', 'menu'); tkMenuFill(s, b._it.sub()); document.body.append(s); M.sub = s; M.from = b; b.classList.add('at');
    const r = b.getBoundingClientRect(), e = el.getBoundingClientRect(), sw = s.offsetWidth, sh = s.offsetHeight; s.style.left = (e.right + 2 + sw <= innerWidth - 8 ? e.right + 2 : Math.max(8, e.left - sw - 2)) + 'px'; s.style.top = Math.max(8, Math.min(innerHeight - sh - 8, r.top - 5)) + 'px';
    if (motionMode() !== 'off') s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, easing: EASE }); wire(s); if (focus) { const f = s.querySelector('button.cur:not(.off)') || s.querySelector('button:not(.off)'); if (f) f.focus(); }
  };
  const wire = d => {
    d.addEventListener('click', e => { const b = e.target.closest('button'), it = b && b._it; if (!it || b.classList.contains('off')) return; if (it.sub) { subFor(b, e.detail === 0); return; } if (it.stay) { for (const t of d.querySelectorAll('.tog2')) t.classList.remove('still'); it.act(); if (TK.menu === M) tkMenuState(d); return; } tkMenuShut(e.detail === 0); if (e.detail) tkM.firstElementChild.focus({ preventScroll: true }); it.act(); });   // (picked with the mouse: the button keeps no focus, or Space would open its menu again instead of pausing)
    d.addEventListener('contextmenu', e => e.preventDefault());
    d.addEventListener('keydown', e => {
      const l = [...d.querySelectorAll('button:not(.off)')], i = l.indexOf(document.activeElement), K = e.key; if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Escape', 'Tab', 'Home', 'End'].includes(K)) { e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation();
      if (K === 'Escape' || K === 'Tab') { if (d === M.sub && K === 'Escape') { const f = M.from; subFor(null); if (f) f.focus(); } else tkMenuShut(true); } else if (K === 'ArrowRight' && d === el) subFor(l[i], true); else if (K === 'ArrowLeft' && d === M.sub && !M.sub._it.cores) { const f = M.from; subFor(null); if (f) f.focus(); }
      else if (l.length) { const st = K === 'ArrowUp' || K === 'ArrowLeft' ? -1 : 1; l[K === 'Home' ? 0 : K === 'End' ? l.length - 1 : (i + st + l.length) % l.length].focus(); }
    });
  };
  wire(el); el.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (!b || b === M.from) { if (b) clearTimeout(M.t); return; } clearTimeout(M.t); M.t = setTimeout(() => { if (TK.menu === M) subFor(b); }, 140); });
  el.tabIndex = -1; el.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', e => { const M = TK.menu; TK.shutBy = false; if (M && !M.el.contains(e.target) && !(M.sub && M.sub.contains(e.target)) && !(M.by && M.by.contains(e.target))) { TK.shutBy = true; tkMenuShut(); } }, true);
addEventListener('blur', () => tkMenuShut());

// ---- Run ----
let tkRunBox = null;
function tkRun() {
  if (!tkRunBox) {
    const d = tkRunBox = document.createElement('div'); d.className = 'modal calm'; d.id = 'tkrun';
    d.innerHTML = '<div class="mcard ccard" role="dialog" aria-modal="true" aria-label="Run"><div class="mhead">' + tkSvg('play') + '<span class="mtitle">Run</span></div><label class="search"><input id="tkrq" placeholder="Program, folder or address" autocomplete="off" spellcheck="false"></label><div class="bad" id="tkrbad" hidden></div><button class="adm" id="tkradm"><span class="tog2"></span>As administrator</button><div class="cbtns"><button id="tkrno">Cancel</button><button class="yes" id="tkryes">Run</button></div></div>'; document.body.append(d);
    const shut = () => tkRunShut(), go = () => { const l = $('tkrq').value.trim(); if (l) send({ t: 'tkRun', line: l, admin: d.querySelector('.tog2').classList.contains('on') }); };
    d.addEventListener('mousedown', e => { if (e.target === d) shut(); }); $('tkrno').onclick = shut; $('tkryes').onclick = go; $('tkradm').onclick = () => d.querySelector('.tog2').classList.toggle('on'); $('tkrq').oninput = () => tkRunBad('');
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); } else if (e.key === 'Enter' && e.target.id === 'tkrq') { e.preventDefault(); go(); } });
  }
  $('tkrq').value = TK.lastRun || ''; { const b = $('tkrbad'); if (b._a) b._a.cancel(); b.hidden = true; } requestAnimationFrame(() => { tkRunBox.classList.add('open'); $('tkrq').focus(); $('tkrq').select(); });
}
function tkRunBad(t) {
  const b = $('tkrbad'); if (t ? !b.hidden && !b._off && b.textContent === t : b.hidden || b._off) return; if (b._a) b._a.cancel(); b._off = !t; if (t) { setText(b, t); b.hidden = false; } if (motionMode() === 'off') { b.hidden = !t; b._off = false; return; }
  const k = [{ height: '0px', margin: '0px', opacity: 0 }, { height: b.offsetHeight + 'px', margin: getComputedStyle(b).margin, opacity: 1 }], a = b._a = b.animate(t ? k : k.reverse(), { duration: t ? 240 : 160, easing: EASE }); a.onfinish = a.oncancel = () => { if (b._a !== a) return; b._a = null; if (b._off) b.hidden = true; b._off = false; };
}
function tkRunShut() { tkRunBox.classList.remove('open'); $('tkRunB').focus(); }
XP.msg.tkRan = m => { if (!tkRunBox || !tkRunBox.classList.contains('open')) { if (m.bad) toast(m.bad); return; } if (m.bad == null) { TK.lastRun = m.line; tkRunShut(); } else if (m.bad) tkRunBad(m.bad); };

// ---- keys, before the page's own: only while Tasks is on show with nothing over it ----
document.addEventListener('keydown', e => {
  if (tkRunBox && topModal() === tkRunBox) {   // (Run stands over it: wherever the focus is, Escape is Run's, and no layout is undone behind both)
    const undo = (e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key) && e.target.id !== 'tkrq'; if (e.key === 'Escape' || undo) { e.preventDefault(); e.stopPropagation(); if (!undo) tkRunShut(); } return;
  }
  if (!tkTop() || TK.menu || drag || !tmenu.hidden || gd && !gd.away) return; const inQ = e.target.id === 'tkq', ctrl = e.ctrlKey || e.metaKey, K = e.key, eat = () => { e.preventDefault(); e.stopPropagation(); };
  if (ctrl && K.toLowerCase() === 'f') { eat(); $('tkq').focus(); $('tkq').select(); return; }
  if (TK.cd) { eat(); if (K === 'Escape') TK.cd.end(false); return; }
  if (K === 'Escape' && !(inQ || TK.q || TK.pre || TK.sel && TK.tab === 'programs' || TK.svSel && TK.tab === 'services')) return;   // (nothing of its own to close: the popup goes, as the others do)
  if (K === 'Escape') { eat(); if (inQ || TK.q) { if (TK.q || TK.pre) { $('tkq').value = ''; tkFind(''); } else $('tkq').blur(); } else if (TK.sel && TK.tab === 'programs') tkSelect(0); else if (TK.svSel && TK.tab === 'services') { TK.svSel = ''; tkServicesDraw(); } return; }
  if (inQ && !(K === 'ArrowDown' || K === 'ArrowUp' || K === 'Enter')) return; if (e.target.closest && e.target.closest('input, textarea, select') && !inQ) return;
  if (ctrl && (K === 'z' || K === 'y' || K === 'Z')) { eat(); return; }
  if (ctrl || e.altKey) return;
  if (K === ' ' && !(e.target.closest && e.target.closest('button'))) { eat(); if (TK.tab !== 'startup' && TK.tab !== 'services') tkPause(!TK.paused); return; }
  if (TK.tab !== 'programs' || !TK.items) return; const l = TK.items.filter(x => !x[1].cat), x = tkSel(), at = x ? l.findIndex(q => q[1] === x) : -1;
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(K)) { eat(); if (!l.length) return; const pg = Math.max(1, Math.floor($('tkL').clientHeight / (TK.rh || 30)) - 3), n = K === 'Home' ? 0 : K === 'End' ? l.length - 1 : at < 0 ? 0 : Math.max(0, Math.min(l.length - 1, at + (K === 'ArrowDown' ? 1 : K === 'ArrowUp' ? -1 : K === 'PageDown' ? pg : -pg))); TK.moved = performance.now(); const y = l[n][1]; tkSelect(y.kid ? y.app : y.id, y.kid ? y.pid : 0); tkShow(l[n][0]); tkList(); return; }
  if (!x) return;
  if (K === 'ArrowRight' && !x.kid && x.c > 1 && !TK.open.has(x.id)) { eat(); tkFold(x.id, true); } else if (K === 'ArrowLeft') { eat(); if (x.kid && !TK.flat) tkSelect(x.app); else if (!x.kid && TK.open.has(x.id)) tkFold(x.id, false); }
  else if (K === 'Delete') { eat(); if (!(TK.info && TK.info.core)) tkEnd(x); } else if (K === 'ContextMenu' || K === 'F10' && e.shiftKey) { eat(); const t = TK.trs.get(x.kid ? 'p' + x.pid : 'a' + x.id), r = t && t.getBoundingClientRect(); if (r) tkMenu(tkRowMenu(x), r.left + 60, r.bottom); }
}, true);
