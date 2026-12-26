// The first time something is drawn after a start: the title bar's buttons stand where they stay, the view comes in with
// its values and at the size it keeps; the views are picked on top of the "..." menu.
//   (Starter layout)  HWDeck.exe --fake 300 --data test\data-ovfit
// then: node test/e2e-first.mjs [port]
import { connect, checks } from './cdp.mjs';

const p = await connect(Number(process.argv[2] || 9245));
const errs = await p.errors();
const { ok, done } = checks();
const ev = x => p.evaluate(x), J = async x => JSON.parse(await ev(`JSON.stringify(${x})`));

await p.until('typeof feed !== "undefined" && feed.got && READ.length > 100 && S.L.cats.length > 3', 20000);
await p.cmd('Emulation.setDeviceMetricsOverride', { width: 1500, height: 900, deviceScaleFactor: 1, mobile: false });
await ev('if (typeof guideEnd === "function" && typeof gd !== "undefined" && gd) guideEnd(true); if (S.edit) setEdit(false); 1');
// every picture of a start: where the tabs stand once they show, and the view once it shows
await p.cmd('Page.enable');
await p.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `window.__f = { tabs: [], view: [] };
  addEventListener('DOMContentLoaded', () => requestAnimationFrame(function look() {
    if (typeof feed !== 'undefined' && !feed.lg) feed.lg = { game: 'A Game With A Long Name', start: 1e9, end: 1e9 + 3600, secs: 3600 };   // (a last session: its note in the corner of the Game tiles)
    const n = document.getElementById('moreBtn'), a = document.getElementById('app'), se = document.getElementById('sections'), put = (l, x) => { const s = JSON.stringify(x); if (JSON.stringify(l[l.length - 1]) !== s) l.push(x); };
    if (getComputedStyle(n).visibility === 'visible') put(__f.tabs, Math.round(n.getBoundingClientRect().left));
    if (!a.classList.contains('boot') && document.querySelector('#view .dc')) put(__f.view, { vals: [...document.querySelectorAll('#view .dc[data-cid]')].some(e => { const c = S.L.cells[e.dataset.cid]; return !!c && BYKEY.has(c.key) && !isGameCell(c) && /[0-9]/.test((e.querySelector('.v') || e).textContent); }), over: Math.max(0, se.scrollHeight - se.clientHeight), cut: [...document.querySelectorAll('#view .tile.nq .tq')].filter(e => e.offsetWidth && e.textContent === 'last session').length });
    requestAnimationFrame(look); }));` });
const start = async s => { await ev(`S.screen = '${s}'; saveState(); 1`); await p.sleep(700); await p.cmd('Page.reload'); await p.sleep(400); await p.until('typeof feed !== "undefined" && feed.got && !app.classList.contains("boot") && !!document.querySelector("#view .dc")', 8000); await p.sleep(1500); return J('__f'); };
for (const s of ['overview', 'grid', 'tiles']) {
  const f = await start(s);
  ok(`a start on ${s}: the title bar's buttons stand in one place from their first picture on`, f.tabs.length === 1, f.tabs);
  ok(`a start on ${s}: its first picture has its values (no dashes first) and nothing past the window's bottom, then or later`, f.view.length > 0 && f.view[0].vals && f.view.every(x => x.over === 0), f.view);
  if (s === 'tiles') ok('a start on tiles: a narrow tile leaves out its corner note from its first picture on, its name whole', await ev(`!!lastG() && bnInputs() && !!document.querySelector('#view .tile.nq')`) && f.view.every(x => x.cut === 0), f.view.map(x => x.cut));
}
// the views, picked in the "..." menu: no tabs in the title bar; three on top of the menu, the one on show lit
await ev(`showScreen('overview'); 1`); await p.sleep(900);
ok('no tabs in the title bar', await ev(`!$('screens').getClientRects().length`));
const press = async q => { const c = await p.center(q); await p.click(c.x, c.y); await p.sleep(260); }, row = () => J(`[...tmenu.querySelectorAll('.tmv button')].map(b => b.textContent + (b.classList.contains('on') && b.getAttribute('aria-checked') === 'true' ? '*' : ''))`), shut = `tmenu.hidden && !$('moreBtn').classList.contains('open')`;
await press('#moreBtn'); ok('the menu: Tiles, Overview, Grid side by side on top, Overview lit', (await row()).join() === 'Tiles,Overview*,Grid' && await ev(`(() => { const r = [...tmenu.querySelectorAll('.tmv button')].map(b => b.getBoundingClientRect()); return tmenu.firstElementChild.className === 'tmv' && r.every(q => q.top === r[0].top && Math.abs(q.width - r[0].width) < 1); })()`), await row());
await press('#moreMenu [data-v="grid"]'); ok('Grid pressed: the menu shuts, the view is Grid', await p.until(`S.screen === 'grid' && !!document.querySelector('#view .gtable') && ${shut}`, 3000)); await p.sleep(900);
await press('#moreBtn'); ok('and Grid is lit in it', (await row()).join() === 'Tiles,Overview,Grid*', await row());
await p.key('1', 'Digit1', 49); ok('1 with the menu open: Tiles, and it shuts', await p.until(`S.screen === 'tiles' && ${shut}`, 3000)); await p.sleep(700);
await ev(`$('moreBtn').focus(); $('moreBtn').click(); 1`); await p.sleep(250); const foc = () => ev('document.activeElement.textContent');
const walk = [await foc()]; for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowDown']) { await p.key(k, k, { ArrowRight: 39, ArrowLeft: 37, ArrowDown: 40 }[k]); walk.push(await foc()); }
ok('opened from the keyboard: on the lit one, left and right go round the three, down goes on', walk.map(t => t.replace(/E$/, '')).join() === 'Tiles,Overview,Grid,Tiles,Grid,Edit layout', walk);
await p.key('Escape', 'Escape', 27); ok('Escape shuts it', await p.until(shut, 1500)); await p.key('3', 'Digit3', 51); ok('3: Grid, without the menu', await p.until(`S.screen === 'grid'`, 2000)); await p.sleep(900);
// a click takes no focus, a double click stops at the menu, undo lights its view, a field lets go of 1 2 3
await ev('document.activeElement.blur(); 1'); await press('#moreBtn'); await press('#moreMenu [data-v="overview"]'); await p.until(`S.screen === 'overview'`, 2000); await p.sleep(700); await p.key('Enter', 'Enter', 13); await p.key(' ', 'Space', 32); await p.sleep(200); ok('picked with the mouse: Enter and Space open nothing', await ev(shut) && await ev(`document.activeElement !== $('moreBtn')`));
{ const twice = async (x, y) => { for (const n of [1, 2]) for (const t of ['mousePressed', 'mouseReleased']) await p.cmd('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', buttons: t === 'mousePressed' ? 1 : 0, clickCount: n }); }; let hit = 0;
  for (const v of ['tiles', 'overview', 'tiles']) { await press('#moreBtn'); const c = await J(`(() => { const r = tmenu.querySelector('[data-v="${v}"]').getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 4]; })()`); await twice(c[0], c[1]); await p.sleep(700); hit += await ev(`!!document.elementFromPoint(${c[0]}, ${c[1]}).closest('#view') || !!topModal()`) ? 1 : 0; ok('double click on ' + v + ': that view, nothing behind it opens', await ev(`S.screen === '${v}' && !topModal() && ${shut}`)); } ok('(with the view under the menu)', hit > 0, hit); }
await ev(`setEdit(true); 1`); await p.sleep(700); await ev(`(() => { const id = document.querySelector('#view .dc').dataset.cid; selectCell(id); return 1; })()`); await p.sleep(500);
{ const f = await ev(`(() => { const i = $('lName') || document.querySelector('#insp input'); if (!i) return null; i.focus(); return i.value; })()`); await press('#moreBtn'); await p.key('2', 'Digit2', 50); await p.sleep(700); ok('a name field open, then the menu and 2: Overview, nothing typed', f !== null && await ev(`S.screen === 'overview' && ${shut}`) && !(await ev(`Object.values(S.L.cells).some(c => /2$/.test(c.name || '') && c.name === ${JSON.stringify(f)} + '2')`))); }
await ev(`(() => { showScreen('tiles'); const id = document.querySelector('#view .dc').dataset.cid; selectCell(id); nudgeSize(id, 1, 0); flushNudge(); return 1; })()`); await p.sleep(500); await ev(`showScreen('overview'); 1`); await p.sleep(600);
await press('#moreBtn'); await ev('undo(); 1'); await p.sleep(500); ok('undo with the menu open: the view it goes back to is lit', await ev(`S.screen === tmenu.querySelector('.tmv .on').dataset.v`), await ev('S.screen')); await ev('tmenuClose(); setEdit(false); showScreen("tiles"); 1'); await p.sleep(600);
await ev('setEdit(true); 1'); await p.sleep(700); await press('#moreBtn'); await press('#moreMenu [data-v="tiles"]'); ok('from Edit layout: the other view, still editing', await p.until(`S.screen === 'tiles' && S.edit && ${shut}`, 3000)); await ev('setEdit(false); 1'); await p.sleep(700);
// a row drawn before its reading's first value is as tall as with it (it grew then, past a view fitted without it)
await ev(`showScreen('overview'); 1`); await p.sleep(900);
const c = await J(`(() => { const used = new Set(cellKeys()), el = [...document.querySelectorAll('#view .row')].find(e => { const r = BYKEY.get(S.L.cells[e.dataset.cid].key); return r && r.at && r.unit && !isYN(r) && e.querySelector('.lbl > i').textContent; }); if (!el) return null;
  const id = el.dataset.cid, c = S.L.cells[id], k = c.key, u = BYKEY.get(k).unit, n = READ.find(r => r.unit === u && !r.at && !used.has(r.key)); if (!n) return null;
  const cap = () => document.querySelector('#view .row[data-cid="' + id + '"] .lbl > i').offsetHeight, a = cap(); c.key = n.key; renderView(false); const b = cap(); c.key = k; renderView(false); return { with: a, before: b, after: cap(), soon: document.querySelectorAll('#view .soon').length }; })()`);
ok('Overview: a row drawn before its first value keeps the line of its caption, only until then', !!c && c.with > 0 && c.before === c.with && c.after === c.with && c.soon === 0, c);
// Storage, opened for the first time after a start with edit mode on: its rows have their values as it slides in
await ev(`S.edit = true; S.screen = 'tiles'; saveState(); 1`); await p.sleep(700); await p.cmd('Page.reload'); await p.sleep(400); await p.until('typeof feed !== "undefined" && feed.got && S.edit && !app.classList.contains("boot")', 8000); await p.sleep(1300);
const st = await J(`(() => { const was = drawerOpen('L'); $('ebStore').click(); const l = $('vlist').getBoundingClientRect(), v = [...document.querySelectorAll('#vlist .vrow.r')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > l.top && r.top < l.bottom; }).map(e => e.querySelector('.val').textContent); return { was, rows: v.length, empty: v.filter(x => !x || x === '--').length }; })()`);
ok('Storage opened the first time: its rows in sight have their values at once', !st.was && st.rows > 5 && st.empty === 0, st);
await ev(`$('ebStore').click(); setEdit(false); 1`); await p.sleep(600);
// Customize's preview: its style sheet read as the menu opens
await ev(`$('moreBtn').click(); 1`);
ok('the "..." menu opened: the style sheet of Customize\'s preview is on its way', await ev('!!pvSheetP'));
await ev('tmenuClose(); 1');
// a cell's words change with its number, not up to 1.5 s before it (the number waits its turn after a change): every cell
// given a new value each second and words made from it, each frame of 4 s after a view is switched
const cw = JSON.parse(await ev(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), a0 = EXT.after, ks = new Set(Object.values(S.L.cells).map(c => c.key)); let n = 0, bad = 0, nums = new Set();
  for (const r of READ) if (ks.has(r.key) && /[CW]$/.test(r.unit)) Object.defineProperty(r, 'v', { configurable: true, get: () => 40 + Math.floor(Date.now() / 1000) % 7, set() { } });
  EXT.after = (out, r, c, cid) => { if (a0) a0(out, r, c, cid); if (r && Object.getOwnPropertyDescriptor(r, 'v').get) { out.sub = out.tsub = 'made of ' + Math.round(r.v); out.subS = out.tsubS = null; } };
  showScreen('grid'); await w(300); showScreen('tiles'); await w(300);
  for (const t0 = performance.now(); performance.now() - t0 < 4000;) { const vis = readSight(); for (const [id, r] of E) { if (!vis.get(id)) continue; const m = r.cap && /^made of (\\d+)$/.exec(r.cap.textContent), v = r.v && parseFloat(r.v._ot); if (!m || !(v >= 0)) continue; n++; nums.add(v); if (Math.round(v) !== +m[1]) bad++; } await new Promise(requestAnimationFrame); }
  EXT.after = a0; for (const r of READ) if (Object.getOwnPropertyDescriptor(r, 'v').get) Object.defineProperty(r, 'v', { configurable: true, writable: true, enumerable: true, value: 40 });
  return JSON.stringify({ looks: n, apart: bad, numbers: nums.size }); })()`));
ok("a cell's words are always made of the number beside them", cw.looks > 100 && cw.numbers > 1 && cw.apart === 0, cw);
ok('no page errors', errs.length === 0, errs.slice(0, 3));
await p.cmd('Emulation.clearDeviceMetricsOverride');
console.log(done() ? 'ALL PASS' : 'SOME FAILED');
p.close(); process.exit(0);
