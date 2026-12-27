// ---------- the guide's parts: what each step says, and the scene it says it in (guide.js plays them) ----------
// GSC: a scene puts something on screen (on), says when it is there (up) and puts it away again (off); one can stand in
// another (in). It opens and shuts, it never changes the layout. GUIDE: a step has its scene (sc), what it lights (at),
// a title and words, up to a handful of rows [label, text], a line to try it (use), a key that goes on (key), a drawing (draw; always, or only
// where the thing isn't there), and what to say then (alt)

const GS = { cid: null, scr: null, sec: [], cz: null, pin: null, tk: null };   // (what the scenes that are up have to put back)
const $q = s => document.querySelector(s), $qq = s => [...document.querySelectorAll(s)];
const G_NOHW = PHONE ? 'No numbers from HWiNFO yet. Set it up on the PC first, then they come here.' : 'No numbers from HWiNFO yet. Close this card: the button behind it sets HWiNFO up, then they come here.';   // (nothing to show, nothing to add)
// the first of some wants that a cell of the view fits, else any cell
const gNew = t => !!t && performance.now() - t < 60000;   // (a log that came in just now: an older one may miss what happened since)
const gPick = (...wants) => { for (const w of wants) { w.must = true; const f = guideCell(w); if (f) return f; } return guideCell(); };
const gName = (c, x) => (c.name || (x && x.label) || '');
const gTemp = () => gPick((c, x) => !!x && x.t === 'temp' && /^GPU Temperature$/i.test(x.label), (c, x) => !!x && x.t === 'temp' && /^CPU (Package|\(Tctl|Die)|^[CG]PU temp/i.test(x.label + ' ' + gName(c, x)), (c, x) => !!x && x.t === 'temp');
const gTempE = () => (gTemp() || [])[1];
// the game's cells, wherever its frames are counted: here or by HWiNFO
const gFps = () => { const o = []; for (const [cid, r] of E) { const c = S.L.cells[cid], x = c && BYKEY.get(c.key); if (c && r.root && guideSeen(r.root) && ((x ? x.unit : c.u) === 'FPS' || /frame ?time/i.test(x ? x.label : c.match || ''))) o.push(r.root); } return o.slice(0, 3); };   // (no game: such a reading may be gone, its cell is not)
const gFanWant = [(c, x) => isFanCell(c) && !!c.curve && !c.pred && !!x, (c, x) => isFanCell(c) && !c.pred && !!x && x.v > 0, (c, x) => isFanCell(c) && !c.pred];
const gFan = () => { for (const w of gFanWant) { w.must = true; const f = guideCell(w); if (f) return f; } return null; };
const gKey = k => { const w = c => c.key === k; w.must = true; return guideCell(w); };
const gCat = () => { const cs = $qq('#view .dcat').filter(e => guideSeen(e)); return cs.find(e => e.getBoundingClientRect().top >= 40) || cs[0] || null; };
const gSec = k => $q('#insp .fsec[data-sec="' + k + '"]');
// some of what is in a section, each with its label; the whole section where they aren't there yet
const gBits = (k, ...w) => { const s = gSec(k); if (!s) return null; const o = w.map(q => $q('#insp ' + (q[0] === '.' ? q : '#' + q))).filter(Boolean).map(e => e.closest('label') || e); return o.length ? o : s; };
const gRow = id => { const e = $(id); return e && (e.closest('.setrow') || e); };
// a section of the settings, open for as long as it is looked at
const gSecScene = (from, k) => ({ in: from, on() { const s = gSec(k); if (s) { GS.sec.push([k, s.classList.contains('open')]); secSet(s, true, true); } }, off() { const w = GS.sec.pop(), s = w && gSec(w[0]); if (s && !w[1]) secSet(s, false, true); }, ms: 80 });
const gTkPick = (id, pid) => { TK.still = true; try { tkSelect(id, pid); } finally { TK.still = false; } };
const gPopScene = (id, open, more) => Object.assign({ modal: id, on: open, off() { $(id).classList.remove('open'); }, up: () => $(id).classList.contains('open'), ms: 420, offMs: 260 }, more || {});
const GSC = {
  menu: { on: () => tmenuOpen(), off: () => tmenuClose(), up: () => !tmenu.hidden, ms: 180 },
  // edit mode, in Tiles (sizes are only there) and in Overview; the view that was open comes back after
  // (Tiles slides in as with its tab, and only once it stands edit mode comes. It stays till the guide is closed: one change there, one back)
  tiles: { async first(on) {
    if (S.screen === 'tiles' || !on()) return;
    if (!GS.scr) GS.scr = S.screen; await guideMelt('tiles', on);
  } },
  // (a drawer they keep pinned would cover what is lit: away for as long as the guide edits)
  edit: { in: 'tiles', edit: true, on() { clearSel(); GS.pin = [DR.L.pinned, DR.R.pinned]; DR.L.pinned = DR.R.pinned = false; setEdit(true); }, off() { clearSel(); setEdit(false); if (GS.pin) { DR.L.pinned = DR.L.pinned || GS.pin[0]; DR.R.pinned = DR.R.pinned || GS.pin[1]; GS.pin = null; } }, up: () => S.edit, ms: 460, offMs: 160 },
  store: { in: 'edit', on() { DR.L.held = true; syncDrawers(); }, off() { DR.L.held = DR.L.hover = false; syncDrawers(); }, up: () => DR.L.el.classList.contains('open'), ms: 380, offMs: 200 },
  cell: { in: 'edit', can: () => !!gTemp(), on() { const f = gTemp(); if (f) selectCell(GS.cid = f[0]); }, off() { clearSel(); }, up: () => DR.R.el.classList.contains('open'), ms: 380, offMs: 160 },
  lines: gSecScene('cell', 'lines'),
  fan: { in: 'edit', can: () => S.L.cats.some(k => k.cells.some(id => { const c = S.L.cells[id]; return !!c && isFanCell(c) && !c.pred; })), on() { const f = gFan(); if (f) selectCell(GS.cid = f[0]); }, off() { clearSel(); }, up: () => DR.R.el.classList.contains('open'), ms: 380, offMs: 160 },
  curve: gSecScene('fan', 'curve'),
  // popups
  chart: { from: () => gTempE(), modal: 'modal', can: () => !!gTemp(), on() { const f = gTemp(); if (f) openDetail(f[0], '24h'); }, off: () => closeDetail(), up: () => modal.classList.contains('open'), ms: 520, offMs: 260 },
  netchart: { from: () => (gKey('hwdeck.0/netdown') || [])[1], modal: 'modal', can: () => BYKEY.has('hwdeck.0/netdown'), on: () => openReading('hwdeck.0/netdown'), off: () => closeDetail(), up: () => modal.classList.contains('open'), ms: 520, offMs: 260 },
  // (looking at the history marks its warnings as seen: here nobody looked, so the bell's dot stays, see wSeenNow)
  warns: gPopScene('wmodal', () => $('logBtn').click(), { from: () => $('logBtn') }),
  games: gPopScene('gmodal', () => $('gamesBtn').click(), { from: () => $('gamesBtn'), ms: 620 }),
  session: { in: 'games', loose: true, can: () => !!$q('#glist .gx-sess:not(.live) .gx-row'), on() { const r = $q('#glist .gx-sess:not(.live) .gx-row'); if (r) r.click(); gmodal.querySelector('.mcard')._centre = null; }, off() { const r = $q('#glist .gx-sess.open .gx-row'); if (r) r.click(); }, up: () => !!$q('#glist .gx-sess.open'), ms: 460 },
  cmp: { in: 'games', off() { if (gxCmp) { gxCmp.cq = false; gxCmpEnd(); } if (PK.g.mode) pkMode('g', null); } },   // (Compare used in it: the list again after)
  saves: gPopScene('smodal', () => $('savesBtn').click(), { from: () => $('moreBtn') }),
  // (Customize opens two frames late: shut before that, it must not come up after; its tab and the folds are theirs)
  looks: gPopScene('setmodal', () => { GS.cz = [czTab, Object.assign({}, S.setFold)]; czOpen('look'); }, { from: () => $('moreBtn'), off() { czOpN++; setmodal.style.transition = setmodal.style.visibility = setmodal.style.opacity = ''; setmodal.classList.remove('open'); if (GS.cz) { czTab = GS.cz[0]; Object.assign(S.setFold, GS.cz[1]); GS.cz = null; } } }),
  settings: gPopScene('setmodal', () => $('setBtn').click(), { from: () => $('setBtn') }),
  // (Task Manager on its list, all of it; the page it was on and the program that was picked are there again after)
  tasks: gPopScene('tkmodal', () => { GS.tk = [TK.tab, TK.sel, TK.selPid]; TK.tab = 'programs'; tasksOn(); gTkPick(0); if (TK.q) { $('tkq').value = ''; tkFind(''); } }, { from: () => $('tasksBtn'), off() { const w = GS.tk; GS.tk = null; if (w && w[1]) gTkPick(w[1], w[2]); tkShut(); if (w) TK.tab = w[0]; }, ms: 620 }),
  task: { in: 'tasks', loose: true, on() { if (TK.sel) return; const x = (TK.items || []).map(q => q[1]).find(x => !x.cat) || (TK.live || [])[0]; if (x) tkSelect(x.kid ? x.app : x.id, x.kid ? x.pid : 0); }, off() { if (TK.sel) tkSelect(0); }, up: () => !!TK.sel, ms: 420 },
};
// ---- drawings, in the app's own colours ----
const gSvg = (w, h, s) => '<svg viewBox="0 0 ' + w + ' ' + h + '" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + s + '</svg>';
const gT = (x, y, s, o) => '<text x="' + x + '" y="' + y + '"' + (o || '') + '>' + s + '</text>';
// a temperature over a yellow line: once for a moment, once for long
const gdLine = () => gSvg(330, 104,
  '<rect x="196" y="14" width="86" height="74" fill="#e6c84a" opacity="0.09"/>' +
  '<path d="M0 44H286" stroke="#e6c84a" stroke-dasharray="4 5"/><path d="M0 18H286" stroke="#e5484d" stroke-dasharray="4 5"/>' + gT(292, 48, 'yellow', ' style="fill:#e6c84a"') + gT(292, 22, 'red', ' style="fill:#e5484d"') +
  '<path d="M0 80C20 76 34 82 50 74S66 66 72 62L78 34L85 64C100 74 116 66 134 70S164 58 178 52L192 40C206 28 220 34 236 30S262 30 272 42L286 58" stroke="#cfcfcf" stroke-width="1.8"/>' +
  gT(50, 100, 'one spike: nothing') + gT(188, 100, 'it stays: a warning'));
// frames as bars: what the average hides
const gdLow = () => {
  const h = [22, 24, 21, 23, 25, 22, 23, 24, 58, 23, 22, 24, 21, 23, 25, 23, 22, 24, 23, 22, 25, 66, 26, 23, 22, 24, 23, 21, 24, 23, 25, 22];
  return gSvg(330, 98, h.map((v, i) => '<rect x="' + i * 10.3 + '" y="' + (80 - v) + '" width="6" height="' + v + '" rx="1.5" fill="' + (v > 50 ? '#e6c84a' : '#8f8f8f') + '"/>').join('') + '<path d="M0 54H330" stroke="#cfcfcf" stroke-dasharray="4 5"/>' + gT(0, 48, 'the average') + gT(0, 95, 'each bar is one frame; the long ones are what you feel'));
};
// where a category can be dropped on another
const gdDrop = () => {
  const box = (x, y, w, h, on, t) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="' + (on ? '#cfcfcf' : '#242424') + '" opacity="' + (on ? 0.9 : 1) + '"/>' + (t ? gT(x + w / 2, y + h / 2 + 4, t, ' text-anchor="middle" style="fill:' + (on ? '#111' : '#8a8a8a') + '"') : '');
  const one = (x, a, b, t) => a + b + gT(x + 48, 82, t, ' text-anchor="middle"');
  return gSvg(330, 88,
    one(0, box(0, 4, 12, 58, true), box(17, 4, 79, 58, false, 'CPU'), 'edge: beside') +
    one(117, box(117, 4, 96, 12, true), box(117, 21, 96, 41, false, 'CPU'), 'top: stacked') +
    one(234, box(234, 4, 96, 58, false), box(258, 17, 48, 32, true, 'CPU'), 'middle: swap'));
};
// what holds the fps back: press one, and the two loads and the frames go there; the one the deck says now comes first
const gdHold = () => '<div class="seg gd-seg">' + ['Graphics card', 'Processor', 'A limit'].map((t, k) => '<button data-h="' + k + '">' + t + '</button>').join('') + '</div>' +
  gSvg(330, 88, gT(0, 14, 'card') + '<rect x="72" y="5" width="258" height="10" rx="3" fill="#262626"/><rect class="b0" x="72" y="5" width="0" height="10" rx="3" fill="#cfcfcf"/>' +
    gT(0, 34, 'processor') + '<rect x="72" y="25" width="258" height="10" rx="3" fill="#262626"/><rect class="b1" x="72" y="25" width="0" height="10" rx="3" fill="#cfcfcf"/>' +
    gT(0, 66, 'fps') + '<path class="ln" stroke="#cfcfcf" stroke-width="1.8"/>') + '<p class="gd-out"></p>';
gdHold.wire = el => {
  const N = 44, noise = k => Math.sin(k * 1.7) * 0.5 + Math.sin(k * 3.1 + 1) * 0.3 + Math.sin(k * 0.6) * 0.4;
  const M = [[0.98, 0.45, k => 62 + noise(k) * 6, '<b>GPU bound.</b> The card gives all it has, that\'s normal. More fps: a lower resolution, or upscaling.'],
    [0.6, 0.97, k => 62 + noise(k) * 7 + (k % 11 === 6 ? 17 : 0), '<b>CPU bound.</b> The card waits for the processor. A lower resolution won\'t help, a shorter view distance does.'],
    [0.52, 0.4, () => 62, '<b>FPS capped.</b> A limit in the game, the driver or vsync holds it. Nothing is slow.']];
  const b = [el.querySelector('.b0'), el.querySelector('.b1')], ln = el.querySelector('.ln'), out = el.querySelector('.gd-out'), bs = [...el.querySelectorAll('[data-h]')];
  let cur = null, raf = 0;
  const show = v => { b[0].setAttribute('width', 258 * v[0]); b[1].setAttribute('width', 258 * v[1]); ln.setAttribute('d', v[2].map((y, k) => (k ? 'L' : 'M') + (72 + k * 258 / (N - 1)).toFixed(1) + ' ' + y.toFixed(1)).join('')); };
  const go = (h, now) => {
    const to = [M[h][0], M[h][1], Array.from({ length: N }, (_, k) => M[h][2](k))], was = cur || to, t0 = performance.now(), ms = now || motionMode() === 'off' ? 0 : spdMs(420);
    bs.forEach((x, k) => x.classList.toggle('on', k === h)); out.innerHTML = M[h][3]; cancelAnimationFrame(raf);
    const f = () => { const t = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, e = guideEase(t), mix = (p, q) => p + (q - p) * e; cur = [mix(was[0], to[0]), mix(was[1], to[1]), to[2].map((y, k) => mix(was[2][k], y))]; show(cur); if (t < 1 && el.isConnected) raf = requestAnimationFrame(f); }; f();
  };
  bs.forEach((x, k) => x.onclick = () => go(k)); const x = BYKEY.get(BNECK), v = x && BN[x.v] ? x.v - 1 : 0; go(v, true);
};
// a fan and its curve: the temperature is dragged, the fan follows; held still, it falls off the curve
const GD_CV = [[30, 520], [45, 520], [60, 980], [72, 1560], [85, 1900], [90, 1900]];
const gdFan = () => {
  const X = c => 30 + (c - 30) * 4.9, Y = r => 112 - (r - 300) / 1700 * 100, up = GD_CV.map(p => X(p[0]) + ' ' + (Y(p[1]) - 11)), lo = GD_CV.map(p => X(p[0]) + ' ' + (Y(p[1]) + 11)).reverse();
  return gSvg(330, 122, '<path d="M30 4V116H326" stroke="#3a3a3a"/>' + gT(0, 12, 'rpm') + '<path d="M' + [...up, ...lo].join('L') + 'Z" fill="#cfcfcf" opacity="0.08"/><path d="M' + GD_CV.map(p => X(p[0]) + ' ' + Y(p[1])).join('L') + '" stroke="#cfcfcf" stroke-width="1.8"/>' +
    '<path class="up" stroke="#5a5a5a" stroke-dasharray="3 4"/><circle class="want" r="5" stroke="#8a8a8a" stroke-width="1.4"/><circle class="fan" r="5" fill="#ececec"/>') +
    '<div class="gd-sl"><span class="gd-c"></span><input type="range" class="lk-rng" min="30" max="90" step="1" value="58" aria-label="Temperature"><button class="btn">Block the fan</button></div><p class="gd-out"></p>';
};
gdFan.wire = el => {
  const at = c => { for (let k = 1; k < GD_CV.length; k++) if (c <= GD_CV[k][0]) { const [a, b] = [GD_CV[k - 1], GD_CV[k]]; return a[1] + (b[1] - a[1]) * (c - a[0]) / (b[0] - a[0]); } return GD_CV[GD_CV.length - 1][1]; };
  const X = c => 30 + (c - 30) * 4.9, Y = r => 112 - (r - 300) / 1700 * 100, sl = el.querySelector('input'), bt = el.querySelector('.btn'), out = el.querySelector('.gd-out'), fan = el.querySelector('.fan'), want = el.querySelector('.want'), up = el.querySelector('.up'), c0 = el.querySelector('.gd-c');
  let v = at(+sl.value), held = false, raf = 0, last = 0;
  const f = now => {
    raf = 0; const c = +sl.value, w = at(c), dt = Math.min(50, now - last || 16); const goal = held ? w * 0.6 : w; last = now; v += (goal - v) * (motionMode() === 'off' ? 1 : 1 - Math.exp(-dt / 170)); if (Math.abs(goal - v) < 1) v = goal;
    const d = Math.round((v - w) / w * 100), off = Math.abs(d) > 10; sl.style.setProperty('--v', (c - 30) / 60 * 100 + '%'); c0.textContent = c + ' °C';
    want.setAttribute('cx', X(c)); want.setAttribute('cy', Y(w)); fan.setAttribute('cx', X(c)); fan.setAttribute('cy', Y(v)); fan.setAttribute('fill', off && held ? '#e6c84a' : '#ececec'); up.setAttribute('d', 'M' + X(c) + ' 116V' + Y(Math.min(v, w)));
    out.innerHTML = '<b>' + fmt(v, 0) + ' rpm</b> ' + (off && held ? '<span style="color:#e6c84a">' + Math.abs(d) + '% ' + (d < 0 ? 'under' : 'over') + ' the curve</span>, so it warns you' : 'on curve, expects ' + fmt(w, 0));
    if (v !== goal && el.isConnected) raf = requestAnimationFrame(f);
  };
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(f); } };
  sl.oninput = go; bt.onclick = () => { held = !held; bt.textContent = held ? 'Let it spin' : 'Block the fan'; go(); }; f(0);
};
// ---- the parts ----
const K = k => '<kbd>' + k + '</kbd>';
// (a step: its scene (sc), what it lights (at), a title and ONE line (t, d); live: what it lights depends on what is done there; do: what the person does to go on, `click` the
// lit part, press `key`, or change the layout for real (`move`, put back after); draw: a drawing; room: its popup makes room for the open card too, in a low window; more: rows for who wants
// to know it all, behind the card's More)
const G_VIEWS = [['Tiles', 'one box per reading, with its last 15 minutes. Good for a glance'], ['Overview', 'one card per category, the first reading large. Good for the whole PC'], ['Grid', 'now, lowest, highest and average side by side. Good for exact numbers']];
const GUIDE_ALL = [
  { id: 'start', t: 'Start here', d: 'Your first minute, with your own hands', steps: [
    { at: () => gTempE(), do: 'click', t: PHONE ? 'Tap a cell' : 'Click a cell', d: 'Every reading has a chart behind it.', more: PHONE ? [['The small line', 'its last 15 minutes'], ['Grey or --', 'that sensor sends nothing right now, like battery time while plugged in']] : [['Rest on it', 'its last 15 minutes with the lowest, average and highest, without a click'], ['Grey or --', 'that sensor sends nothing right now, like battery time while plugged in']] },
    { sc: 'chart', at: () => $('mgraph'), t: 'Its last 24 hours', d: PHONE ? 'Touch the line to read any moment of it.' : 'Point at the line to read any moment. The wheel zooms in.', more: PHONE ? [['Dashed', 'the average of what you see, and your yellow and red lines when they fit'], ['peak', 'a lone spike, cut off so the rest stays readable'], ['Longer ranges', 'keep averages and peaks, so a short dip only shows in the last 15 minutes']] : [['Dashed', 'the average of what you see, and your yellow and red lines when they fit'], ['peak', 'a lone spike, cut off so the rest stays readable'], ['Longer ranges', 'keep averages and peaks, so a short dip only shows in the last 15 minutes']] },
    { on: 'phone', sc: 'menu', at: () => tmenu.querySelector('.tmv'), t: 'Three views', d: 'Your readings as tiles, as cards or as a table. Try them.', more: G_VIEWS },
    { on: 'phone', sc: 'menu', at: () => tmenu, t: 'The rest is in here', d: 'Saved layouts, looks and this guide. Cells are moved on the PC.', more: [['Save', 'keeps the layout you have now in one of five slots'], ['Customize', 'themes, colours and how much moves'], ['Guide', 'any part again, whenever you want']] },
    { on: 'pc', sc: 'menu', at: () => tmenu.querySelector('.tmv'), pass: '123', t: 'Three views', d: 'Your readings as tiles, as cards or as a table. Try them.', more: G_VIEWS.concat([['Keys', K('1') + ' ' + K('2') + ' ' + K('3') + ' switch without the menu']]) },
    { on: 'pc', sc: 'menu', at: () => tmenu.querySelector('[data-for="editBtn"]'), do: 'click', key: 'e', t: 'Now change the layout', d: 'Click Edit layout, or press ' + K('E') + '. Only practice: your layout comes back after.', more: [['It saves itself', 'every change is kept at once. There is no Save to forget, and no Cancel'], ['Undo', K('Ctrl+Z') + ' takes back up to 80 steps, until HW Deck is closed'], ['Your screen', 'the view keeps its real size while you edit; the panels slide over it']] },
    { sc: 'edit', at: () => gTempE(), do: 'move', t: 'Drag it somewhere else', d: 'Hold it, pull it over another cell, let go.', more: [['New category', 'while you drag, a box shows at the bottom. Drop it there'], ['Changed mind', K('Esc') + ' before you let go'], ['Keyboard', K('Alt') + ' and the arrows move the selected cell one place'], ['Remove', K('Del') + ', or Remove cell in its settings. The message at the bottom has Undo']] },
    { sc: 'cell', at: () => $q('#view .dc.sel') || gTempE(), do: 'move', size: true, t: 'Pull its corner', d: 'Bigger or smaller, the text grows with it.', more: [['Any size', 'hold ' + K('Alt') + ' while you drag'], ['Normal again', 'double click the corner'], ['Keyboard', K('Ctrl') + ' and the arrows, with ' + K('Shift') + ' in bigger steps'], ['Only in Tiles', 'Overview and Grid size their cells by themselves']] },
  ] },
  { id: 'edit', t: 'Edit layout', d: 'Add, arrange, undo', steps: [
    { sc: 'store', at: () => DR.L.el, no: () => !READ.length, miss: () => !READ.length, alt: () => G_NOHW, t: 'Add a reading', d: 'Press + on a sensor, or drag it into the view.', more: [['The +', 'makes the reading a cell, right after the one you selected, or at the end'], ['A check', 'the view has it already. Drag it in again if you want it twice'], ['Missing one?', 'it may be switched off in HWiNFO\'s own sensor window']] },
    { sc: 'cell', at: () => DR.R.el, t: 'What a cell can do', d: 'A click on a cell in Edit opens this: name, size, graph, lines.', more: [['Name', 'anything you like. Empty it and the reading\'s own name is back'], ['Only Tiles', 'a shorter name for this view alone'], ['The panel', 'stays while the cell is selected. ' + K('Esc') + ', its x or a click on an empty spot puts it away'], ['Double click', 'the cell\'s chart, without leaving Edit layout'], ['Back arrow', 'from a cell to its category, then to the whole view']] },
    { sc: 'edit', at: () => { const c = (gd && gd.cat && $q('#view .dcat[data-cat="' + CSS.escape(gd.cat) + '"]')) || gCat(), h = c && c.querySelector('.dch'); if (c && gd) gd.cat = c.dataset.cat; return h ? [h, h.querySelector('.grip')].filter(Boolean) : c; }, on: 'pc', draw: gdDrop, t: 'Move a whole category', d: 'Drag its dots. Where you drop it decides what happens.', more: [['Between rows', 'it gets a row of its own, full width'], ['Limits', 'six side by side, six stacked'], ['Rename', 'double click its name, or the pen'], ['Remove', 'the x takes its cells with it. Undo brings all of it back']] },
    { sc: 'edit', at: () => $('editbar'), t: 'Nothing can go wrong', d: K('Ctrl+Z') + ' takes back up to 80 steps. Done when you like it.', more: [['Category', 'makes a new, empty one. Type its name right away'], ['Storage', 'the list of every reading, to add cells from'], ['Selected', 'the settings of the cell or category you clicked, or of the whole view']] },
  ] },
  { id: 'warnings', t: 'Warnings', d: 'Yellow and red lines, the bell', steps: [
    { sc: 'lines', at: () => gSec('lines'), t: 'Give a reading a line', d: 'Pick Yellow and type a value. Past it, the cell turns yellow.', more: [['Suggestion', 'typical values for this reading, filled in with one click'], ['For example', 'GPU 80 and 90 degrees, processor 85 and 95'], ['Or below', 'Bad when below is for what must not drop: fps, a pump, a fan'], ['Anything goes', 'watts, memory, load, not only heat']] },
    { sc: 'lines', live: true, at: () => gBits('lines', 'gScale', '.scale .now', 'iMore', 'iMoreBox'), draw: gdLine, t: 'A short spike is fine', d: 'A warning needs it to stay past the line.', more: [['Hold', '3 seconds at first. The suggestions use 10 for a load, which jumps, and 2 for fps'], ['Fade', 'how early the frame starts to tint before the line'], ['Both sides', 'also bad when below: a pump can be too slow and too fast']] },
    { sc: 'warns', at: () => $q('#wmodal .mcard'), see: () => $q('#wlist .gx-row'), no: () => gNew(WX.got) && !wxParse(wxText).length, miss: () => $q('#wlist .wempty'), alt: 'Nothing crossed a line yet. Once something does, its row is here.', t: 'The bell remembers', d: (PHONE ? 'Tap' : 'Click') + ' a row to see what happened around that moment.', more: PHONE ? [['Its chart', 'goes back 7 days. The time past the line is shaded'], ['times', 'crossings of one cell within 10 minutes share a row'], ['The bin', 'pick rows and move them there. They can come back']] : [['Its chart', 'goes back 7 days. The time past the line is shaded'], ['times', 'crossings of one cell within 10 minutes share a row'], ['The bin', 'pick rows and move them there. They can come back']] },
  ] },
  { id: 'games', t: 'Games and fps', d: 'What holds you back, every session', steps: [
    { at: () => (gKey('hwdeck.0/bneck') || [])[1], draw: gdHold, t: 'What holds your fps back?', d: 'Press one to see how it looks and what helps.', more: [['Bottleneck', 'the cell that says it live'], ['Its chart', 'when each one held you back, and for how long'], ['Vulkan', 'and OpenGL games: of the limits, only vsync can be seen']] },
    { at: () => gFps(), draw: gdLow, t: '1% low is the stutter', d: 'The average can look fine while single frames hang.', more: [['Fps', 'frames in the last second'], ['1% low', 'the fps of the slowest 1% of the last 10 seconds. Far under the fps means stutter'], ['Frame time', 'how long one frame takes. 16.7 ms is 60 fps, 6.9 ms is 144'], ['In grey', 'no game is running: the last session\'s numbers']] },
    { sc: 'session', live: true, at: () => $q('#glist .gx-sess.open') || (gd && !gd.busy && $q('#glist .gx-sess:not(.live)')), no: () => gxLoaded && gNew(GX.got) && !gxAll.some(x => !x.live), alt: 'Play something for a minute and it shows up here.', t: 'Every game is recorded', d: 'Fps, heat and what held it back, minute by minute.', more: PHONE ? [['The chart', 'fps minute by minute, with what limited each minute right under it. Find the dip, then look below it'], ['Touch it', 'that minute\'s numbers'], ['Yellow, red', 'a highest value that went past your line']] : [['The chart', 'fps minute by minute, with what limited each minute right under it. Find the dip, then look below it'], ['Point at it', 'that minute\'s numbers. The wheel zooms'], ['Yellow, red', 'a highest value that went past your line'], ['Your own mix', 'Customize, on top of the list, chooses which readings show here']] },
    { sc: 'cmp', live: true, at: () => PK.g.mode === 'cmp' || gxCmp ? $q('#gmodal .mcard') : $('gcmpBtn'), no: () => gxLoaded && gNew(GX.got) && gxAll.length < 2, miss: () => $q('#glist .wempty, #glist .gx-sess') && gxAll.length < 2, alt: 'It needs two recorded sessions.', t: 'Before and after', d: 'Compare two sessions: a new driver, a setting, a cooler.', more: [['The numbers', 'the second one large, the first one under it with the change'], ['Yellow', 'clearly worse: over 8% less fps, or 4 degrees hotter'], ['The chart', 'both from their start, the first one dashed']] },
  ] },
  { id: 'fans', t: 'Fan curves', d: 'Is a fan doing what you told it?', steps: [
    { at: () => (gFan() || [])[1], draw: gdFan, alt: () => !READ.length ? G_NOHW : !READ.some(isFanR) ? 'This PC sends no fan speeds, so this one is made up.' : PHONE ? 'Your view has no fan yet: add one on the PC.' : 'Your view has no fan yet: add one from Storage in Edit layout.', t: 'On the curve or not?', d: 'Drag the temperature and watch where the fan should be.', more: [['Why', 'dust, a loose plug or a lost setting shows up before it gets hot'], ['How sure', 'only a fan that stays off its curve counts, not one still speeding up']] },
    { sc: 'curve', at: () => gBits('curve', 'iCurveOn', 'iSrc'), t: 'Switch it on per fan', d: 'In Edit, click the fan and open Fan curve.', more: [['Driven by', 'the temperature the fan follows. It guesses the card\'s for the card\'s fans and the processor\'s for the rest, so check it'], ['Not read', 'HW Deck can\'t see the curve in your BIOS or fan program. It starts with a guess, and that guess is not worth much until you put in your own points']] },
    { sc: 'curve', at: () => gBits('curve', 'cChart', '.fsec[data-sec="pts"]'), t: 'Copy your own points', d: 'From your BIOS or fan program. HW Deck can\'t read them itself.', more: [['Drag', 'the points on the little chart'], ['Type', 'Points as numbers, then + Add point for more'], ['Paste', 'Paste points takes them in one go: 40:500, 55:800, 65:1200, then ' + K('Enter')], ['Only in %?', 'set the fan to that %, wait a moment and read its rpm here']] },
  ] },
  { id: 'net', t: 'Internet', d: 'Live traffic, cable, speed test', steps: [
    { sc: 'netchart', at: () => [$q('#modal .mhead'), $('mdesc')], t: 'What your PC sends and gets', d: 'Live, all programs together. The line under it says how fast the cable is.', more: [['1 Gbit/s', 'normal for a cable. 2.5 with a newer board and router'], ['100 Mbit/s', 'on a cable usually means a damaged or old one, or a loose plug. Try another cable or port'], ['Wi-Fi', 'goes up and down with the distance'], ['Switching', 'from cable to Wi-Fi is noticed within 30 seconds']] },
    { sc: 'settings', live: true, at: () => [gRow('sNet'), $q('#setmodal .setrow[data-mo="net"]')].filter(Boolean), t: 'A real speed test', d: 'By itself every few hours, or now with Test now in the chart.', more: [['By itself', 'every 4, 8, 12 or 24 hours, never while a game runs or the line is busy'], ['The catch', 'up to 0.4 GB a test, and the first one runs about 2 minutes after you switch it on. On a limited or mobile line set Test every to Off right away'], ['The list', 'your last 40 tests, to see if the line got worse']] },
  ] },
  { id: 'charts', t: 'Charts', d: 'Up to a year back', steps: [
    { sc: 'chart', at: () => $('mrng'), t: 'Go back in time', d: 'From the last 15 minutes to the last year.', more: PHONE ? [['15m', 'every second of it'], ['24h', 'one point a minute'], ['7d', 'one every 10 minutes'], ['A year', 'one an hour, with its lowest and highest']] : [['Wheel', 'zooms in where you point'], ['Drag', 'goes back and forth in time'], ['Double click', 'the whole range again']] },
    { sc: 'chart', at: () => $('mgraph'), t: 'Everything is kept', d: 'Also the readings that aren\'t in your view.', more: PHONE ? [['A new cell', 'already has its past: every reading is recorded, shown or not'], ['The catch', 'only while HW Deck runs on the PC. In the tray counts'], ['Where', 'in a folder on the PC']] : [['15 minutes', 'every second'], ['24 hours', 'every minute'], ['7 days', 'every 10 minutes'], ['A year', 'every hour'], ['The catch', 'only while HW Deck runs. In the tray counts']] },
  ] },
  { id: 'tasks', t: 'Task Manager', d: 'What is using your PC right now', steps: [
    { on: 'pc', sc: 'tasks', live: true, at: () => $('tkT') && guideSeen($('tkT')) ? $('tkT') : $('tkP'), t: 'What is using your PC?', d: 'Click a heading to sort by it, or drag it to move the column.', more: [['Performance', 'a graph for the processor, graphics card, memory, drives and internet'], ['Startup', 'what starts with Windows, each with a switch'], ['Quick open', K('4') + ' opens it here. ' + K('Ctrl+Alt+Esc') + ' opens it from any program, once you switch that on in the three dots']] },
    { on: 'pc', sc: 'task', live: true, at: () => $('tkP') || $('tkT'), alt: 'The list is still coming.', t: 'One program, up close', d: 'Its last 15 minutes, the parts it runs, and End for when it hangs.', more: [['End', 'closes the whole program. What wasn\'t saved in it is lost, so the guide keeps that button off'], ['Right click', 'a program in the list for Restart, its priority, its folder and more'], ['The graphs', 'are kept while HW Deck runs, so they are there before you look']] },
  ] },
  { id: 'yours', t: 'Make it yours', d: 'Themes, saved layouts, what to leave on', steps: [
    { sc: 'looks', room: true, at: () => $('lkThL') ? [$('lkJump') && $('lkJump').nextElementSibling, $('lkThL')] : $q('#setmodal .mcard'), t: 'Pick a look', d: PHONE ? 'Tap a theme, and everything wears it.' : 'Point at a theme to try it, click to keep it.', more: PHONE ? [['Colours', 'greys, browns, reds and so on, further down'], ['Warnings', 'stay yellow and red in every theme'], ['Your own', 'the + keeps the look you have now']] : [['The list', 'on top jumps to a colour: greys, blues, greens and so on'], ['Warnings', 'stay yellow and red in every theme'], ['Undo', K('Ctrl+Z') + ' goes back, one look at a time']] },
    { sc: 'saves', at: () => $q('#smodal .mcard'), t: 'Five saved layouts', d: () => 'One for gaming, one for work.' + (feed.ext ? '' : ' Starter is always there.'), more: PHONE ? [['Load', 'puts that copy on screen'], ['In it', 'cells, names, sizes, lines, curves and category colours'], ['Not in it', 'the theme and the rest of your settings']] : [['Quick save', K('Ctrl+S') + ' saves into the slot you loaded last, or the first free one'], ['Load', 'puts that copy on screen. Undo brings back what was there'], ['In it', 'cells, names, sizes, lines, curves and category colours'], ['Not in it', 'the theme and the rest of your settings']] },
    { on: 'pc', sc: 'settings', at: () => gRow('sKeep'), t: () => feed.keep ? 'Leave this one on' : 'Numbers gone after 12 hours?', d: () => feed.keep ? feed.keepNote ? 'It needs a look: the yellow line under it says why.' : 'The free HWiNFO stops after 12 hours. This restarts it before that.' : feed.keepCant ? 'The free HWiNFO stops sharing then. Restart HWiNFO, in the three dots, brings them back.' : 'The free HWiNFO stops sharing then. This switch restarts it before that.', more: () => [['Pro', 'has no 12 hour limit, so it is never restarted'], ...(feed.keepCant ? [] : [['After a PC restart', 'it opens HWiNFO again, Pro too']]), feed.keep ? ['Already on', 'the installer sets it up'] : ['Administrator', 'it needs an administrator account. Windows may ask once when you switch it on']] },
    { on: 'pc', at: () => $('moreBtn'), t: 'Something looks wrong?', d: 'Grey numbers mean HWiNFO stopped. Restart it from the three dots.', more: () => [['Never worked', 'the same button turns on HWiNFO\'s sharing, which HW Deck reads'], ['One missing', 'look under Hidden in Storage\'s list first, then in HWiNFO\'s sensor window'], ['Wrong fps', 'check that Accurate game fps is on in Settings, with no yellow line under it'], ['Broke the view', K('Ctrl+Z') + ', or load ' + (feed.ext ? 'a saved layout' : 'Starter') + ' from Saves']] },
  ] },
];
// (a phone has no Edit layout: its steps go, those with a drawing keep it; a part left empty goes too)
const gEdits = sc => { for (let k = sc; k; k = GSC[k].in) if (GSC[k].edit) return true; return false; };
const GUIDE = GUIDE_ALL.map(p => Object.assign({}, p, { steps: p.steps.filter(s => !s.on || s.on === (PHONE ? 'phone' : 'pc')).map(s => PHONE && s.sc && gEdits(s.sc) ? (s.draw ? Object.assign({}, s, { sc: null, at: null }) : null) : s).filter(Boolean) })).filter(p => p.steps.length);
