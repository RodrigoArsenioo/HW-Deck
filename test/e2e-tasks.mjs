// Task Manager (port 9247, test/data-tasks): the popup, its lists and pages, and what it can do to a program. The numbers
// are this PC's own, but a made-up copy (--fake) ends, starts and changes nothing except the one program HWDECK_TASKTEST
// names: hwdecktest.exe, a small one this test builds, starts and closes itself. A second one under another name must
// survive an End.
import { connect, checks } from './cdp.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const PORT = +(process.argv[2] || 9247), DATA = process.argv[3] || 'test/data-tasks', p = await connect(PORT), { ok, done } = checks(), errs = await p.errors();
const E = x => p.evaluate(x), J = async x => JSON.parse(await E('JSON.stringify(' + x + ')')), until = (x, ms) => p.until(x, ms), esc = () => p.key('Escape', 'Escape', 27);
const mid = s => J(`(() => { const e = document.querySelector(${JSON.stringify(s)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const hit = async s => { const c = await mid(s); if (!c) return false; await p.click(c[0], c[1]); return true; };
const view = (w, h) => p.cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });

// ---- the two small programs ----
const dir = join(process.cwd(), 'test', 'out', 'tasktest'), runs = join(dir, 'runs here'); mkdirSync(runs, { recursive: true });   // (they run in a folder that isn't their own)
const NAMES = ['hwdecktest', 'hwdeckother'], csc = join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const kids = [], alive = id => { try { process.kill(id, 0); return true; } catch { return false; } };
for (const n of NAMES) {
  writeFileSync(join(dir, n + '.cs'), `[assembly: System.Reflection.AssemblyTitle("${n}")] static class P { static void Main() { System.IO.File.WriteAllText(System.Reflection.Assembly.GetEntryAssembly().Location + ".in", System.Environment.CurrentDirectory); System.Threading.Thread.Sleep(240000); } }`);
  try { execFileSync(csc, ['/nologo', '/target:winexe', '/out:' + join(dir, n + '.exe'), join(dir, n + '.cs')], { stdio: 'pipe' }); } catch (e) { ok(n + '.exe built', false, String(e.stdout || e).slice(0, 200)); }
}
// (each through its own cmd that ends at once: a program of its own in the list, not a part of this test)
const start = n => { spawn('cmd.exe', ['/c', 'start', '""', '/b', join(dir, n + '.exe')], { cwd: runs, detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref(); };
const pids = n => { try { return execFileSync('tasklist', ['/fi', 'imagename eq ' + n + '.exe', '/fo', 'csv', '/nh'], { encoding: 'utf8' }).split(/\r?\n/).map(l => +(l.split('","')[1] || 0)).filter(Boolean); } catch { return []; } };
const OF = n => `TK.live.find(x => x.name === '${n}')`;

try {
  await view(1460, 790); await p.sleep(600);
  ok('closed at the start', await E('!TK.on && !$("tkmodal").classList.contains("open")'));
  for (const n of NAMES) start(n); await p.sleep(1500);

  // ---- in and out ----
  await hit('#tasksBtn'); ok('its button opens it, over the view', await until('TK.on && topModal() === $("tkmodal")', 2000)); await p.sleep(900);
  ok('the list fills: programs, not single processes', await until('TK.live.length > 10 && TK.items.length > 10', 8000) && await E('TK.live.some(x => x.c > 3)'), await E('TK.live.length'));
  await esc(); ok('Escape closes it', await until('!TK.on && !topModal()', 2000)); await p.sleep(400);
  await E('document.activeElement.blur(); 1'); await p.key('4', 'Digit4', 52); ok('4 opens it', await until('TK.on', 2000)); await p.sleep(700);
  await E('tkRun(); 1'); await until('topModal() === tkRunBox', 2000); await p.sleep(400); await E('document.activeElement.blur(); 1'); await esc(); ok('Escape beside the Run box shuts Run, not what is behind it', await until('!tkRunBox.classList.contains("open") && TK.on', 1500)); await p.sleep(900);
  await p.click(12, 400); ok('a click beside it closes it', await until('!TK.on', 2000)); await p.sleep(400);
  await hit('#gamesBtn'); await p.sleep(700); await E('XP.msg.tkOpen({ front: true })'); ok('its shortcut over Sessions: Sessions goes, it comes', await until('TK.on && topModal() === $("tkmodal") && !$("gmodal").classList.contains("open")', 2000)); await p.sleep(900);

  await E('tkShut(); 1'); await p.sleep(500); await E('openDetail(Object.keys(S.L.cells)[0]); 1'); await until('modal.classList.contains("open")', 2000); await E('XP.msg.tkOpen({ front: true }); 1'); await p.sleep(600);
  ok('over a cell\'s popup: that one is really shut (Ctrl+Z works after)', await E('TK.on && modalCid === null && !modal.classList.contains("open")'));

  { const had = await E('JSON.stringify(TK.cols)'); await E('TK.cols = [...new Set([...TK.cols, "vram"])]; tkSend(true); 1'); const has = await until('Math.max(0, ...TK.items.map(i => i[1].vram || 0)) > 40 * MBK', 5000);
    ok('graphics memory: what a program has on the card, never more than the card', has && await E('TK.items.every(i => (i[1].vram || 0) < 48 * GBK)'), await E('TK.items.map(i => [Math.round((i[1].vram || 0) / MBK), i[1].name]).sort((a, b) => b[0] - a[0]).slice(0, 4).join(" | ")')); await E(`TK.cols = ${had}; tkSend(true); 1`); }

  // ---- the order, the columns ----
  const th = c => `#tkT th[data-c="${c}"] .lb`, vals = () => J('window.ORD'), down = (l, d) => l.every((v, i) => !i || (l[i - 1] - v) * d >= 0);
  await E('TK.types && (TK.types = false, tkList(true)); 1');
  // (read in the same click that sorted: the numbers go on every second, the order holds for three)
  await E(`document.addEventListener('click', () => { window.ORD = TK.items.map(i => i[1]).filter(x => !x.cat && !x.kid).map(x => tkShown('ram', x.ram)); }); 1`);
  await hit(th('ram')); await p.sleep(700); const a = [await E('TK.sort + TK.dir'), await vals()]; await hit(th('ram')); await p.sleep(700); const b = [await E('TK.sort + TK.dir'), await vals()];
  ok('a heading sorts by it, again turns it around', /^ram/.test(a[0]) && /^ram/.test(b[0]) && a[0] !== b[0] && down(a[1], a[0] === 'ram-1' ? 1 : -1) && down(b[1], b[0] === 'ram-1' ? 1 : -1), a[0] + ' ' + b[0] + ' ' + a[1].slice(0, 4) + ' ' + b[1].slice(0, 4));
  if (b[0] !== 'ram-1') { await hit(th('ram')); await p.sleep(500); }
  const cols = await E('TK.vis.join()'), from = await mid(th('cpu')), to = await mid(th('gpu'));
  await p.drag({ x: from[0], y: from[1] }, { x: to[0] + 30, y: to[1] }, 14); await p.sleep(800); const cols2 = await E('TK.vis.join()');
  ok('a heading dragged: the column stands in its new place, the order of the lines is as it was', cols2 !== cols && cols2.split(',').sort().join() === cols.split(',').sort().join() && await E('TK.sort') === 'ram', cols + ' > ' + cols2);

  // ---- one program ----
  // (one looked at in the very moment its cmd still ran counts as a part of that: another go)
  const both = `!!${OF('hwdecktest')} && !!${OF('hwdeckother')}`; for (let i = 0; i < 4 && !await until(both, 3000); i++) for (const n of NAMES) if (!await E('!!' + OF(n))) { for (const id of pids(n)) try { process.kill(id); } catch { } start(n); }
  ok('the small test programs are in the list', await until(both, 3000));
  await hit('#tkq'); await p.type('hwdecktest'); ok('search leaves only it', await until('TK.items.filter(i => !i[1].cat).length === 1 && /hwdecktest/.test(TK.items.map(i => i[1].exe).join())', 3000), await E('TK.items.map(i => [i[0], i[1].name, i[1].exe, i[1].c].join(":")).join()'));
  await p.sleep(700); await hit('#tkL tr.r'); ok('a click on its line: the panel, with its file', await until('!!$("tkP") && !!TK.info && /hwdecktest/.test(TK.info.path || "")', 4000), await E('JSON.stringify([TK.sel, !!$("tkP"), TK.info && TK.info.path, document.querySelectorAll("#tkL tr.r").length])')); await p.sleep(900);
  await hit('#tkmodal .mhead'); ok('a click elsewhere shuts the panel, not the popup', await until('!TK.sel && TK.on', 2000)); await p.sleep(600);
  const one = pids('hwdecktest')[0], two = pids('hwdeckother')[0]; kids.push(one, two);
  await E(`send({ t: 'tkDo', id: ${OF('hwdecktest')}.id, pid: 0, name: 'hwdecktest', do: 'prio', v: 1 })`);
  let pr = ''; for (let i = 0; i < 20 && pr !== 'BelowNormal'; i++) { await p.sleep(250); pr = execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${one}).PriorityClass`], { encoding: 'utf8' }).trim(); }
  ok('its priority set: Windows says so too', pr === 'BelowNormal', pr);
  const its = () => { try { return readFileSync(join(dir, 'hwdecktest.exe.in'), 'utf8'); } catch { return ''; } }, was = its(); rmSync(join(dir, 'hwdecktest.exe.in'), { force: true });
  await E(`send({ t: 'tkRestart', id: ${OF('hwdecktest')}.id, pid: 0, name: 'hwdecktest' })`);
  let again = 0; for (let i = 0; i < 40 && !(again && again !== one); i++) { await p.sleep(250); again = pids('hwdecktest')[0] || 0; } kids.push(again);
  ok('Restart: the old one is gone, a new one runs', !!again && again !== one && !alive(one), [one, again]);
  for (let i = 0; i < 12 && !its(); i++) await p.sleep(250); ok('(in the folder it ran in, not its own)', was === runs && its() === runs, was + ' > ' + its());
  await E('$("tkq").value = ""; tkFind(""); 1'); await until('!!' + OF('hwdecktest'), 5000); await p.sleep(1200);
  await E(`tkEnd(${OF('hwdecktest')})`); let gone = false; for (let i = 0; i < 40 && !gone; i++) { await p.sleep(250); gone = !pids('hwdecktest').length; }
  ok('End: it is gone, from Windows and from the list', gone && await until('!' + OF('hwdecktest'), 5000));
  await E(`tkEnd(${OF('hwdeckother')})`); await p.sleep(1500);
  ok('a test copy ends nothing else', alive(two) && await E(`!!${OF('hwdeckother')}`) && /nothing is ended/.test(await E('$("toast").textContent')), await E('$("toast").textContent'));

  // ---- pause, the pages ----
  const page = async t => { await hit('#tkPg'); await until('TK.menu && TK.menu.by === $("tkPg")', 2000); await p.sleep(250); await hit(`.tmm button:nth-of-type(${['programs', 'performance', 'startup', 'services', 'users'].indexOf(t) + 1})`); };
  await E('tkPause(true)'); await p.sleep(700); const held = await E('TK.live.map(x => x.cpu + ":" + x.ram).join()'); await p.sleep(2600);
  ok('on pause the numbers stand still', held === await E('TK.live.map(x => x.cpu + ":" + x.ram).join()')); await E('tkPause(false)'); ok('and go on after', await p.sleep(2600) === undefined && held !== await E('TK.live.map(x => x.cpu + ":" + x.ram).join()'));
  for (const [t, what, n] of [['performance', 'canvas', 1], ['startup', 'tbody tr', 1], ['services', 'tbody tr', 20], ['users', 'tbody tr', 1]]) {
    await page(t); ok('page ' + t, await until(`TK.tab === '${t}' && document.querySelectorAll('#tkBody ${what}').length >= ${n}`, 6000), await E(`document.querySelectorAll('#tkBody ${what}').length`)); await p.sleep(500);
    ok('(inside the popup, whole)', await E(`(() => { const c = $('tkmodal').firstElementChild.getBoundingClientRect(); return [...$('tkmodal').querySelectorAll('.tmbar *, .mhead *')].every(x => { const r = x.getBoundingClientRect(); return !r.width || r.right <= c.right + 1 && r.left >= c.left - 1; }); })()`));
  }
  for (const [w, h] of [[720, 480], [2560, 1400], [1460, 790]]) { await view(w, h); await p.sleep(800); ok('its card fits a window of ' + w + ' x ' + h, await E(`(() => { const r = $('tkmodal').firstElementChild.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })()`)); }

  await view(720, 480); await page('performance'); await p.sleep(900);
  ok('a low window: the numbers under the graph are a scroll away', await E(`(() => { const v = document.querySelector('.tkperf'), c = $('tkmodal').firstElementChild.getBoundingClientRect(); v.scrollTop = 9999; const r = document.querySelector('.pfs').lastElementChild.getBoundingClientRect(); return r.height > 0 && r.bottom <= c.bottom && r.top > c.top; })()`));
  for (const [w, h] of [[640, 480], [640, 688]]) { await view(w, h); await p.sleep(500); ok(`at ${w} x ${h} they stay inside their card`, await E(`(() => { const v = document.querySelector('.tkperf'), R = e => e.getBoundingClientRect().bottom; v.scrollTop = 9999; return R(document.querySelector('.pfs').lastElementChild) <= R(document.querySelector('.tkperf .pg')) - 8; })()`), await E(`(() => { const R = e => Math.round(e.getBoundingClientRect().bottom); return [R(document.querySelector('.pfs').lastElementChild), R(document.querySelector('.tkperf .pg'))].join(); })()`)); } await view(720, 480);
  await page('users'); await p.sleep(900); ok('a narrow one: whose line it is can be read, the headings above their numbers', await E(`(() => { const n = document.querySelector('#tkUs tbody .n'); const R = e => e.getBoundingClientRect().right, h = [...document.querySelectorAll('.gtable:has(#tkUs) thead th')], d = [...n.closest('tr').children]; return n.scrollWidth <= n.clientWidth + 1 && n.clientWidth > 8 && h.length === d.length && h.every((e, i) => Math.abs(R(e) - R(d[i])) < 2); })()`), await E(`document.querySelector('#tkUs tbody .n').clientWidth`)); await view(1460, 790); await p.sleep(500);

  // ---- what is kept ----
  await page('programs'); await p.sleep(900); await esc(); await p.sleep(900); let st = {}; for (let i = 0; i < 20; i++) { try { st = JSON.parse(readFileSync(join(DATA, 'state.json'), 'utf8')); } catch { } if (st.tasks) break; await p.sleep(300); }
  ok('kept: the order and the columns, not that it was open', !!st.tasks && st.tasks.sort === 'ram' && !('on' in st.tasks), JSON.stringify(st.tasks || null).slice(0, 200));
  await p.cmd('Page.reload'); await p.sleep(3000); await until('typeof TK === "object" && feed.got', 8000); ok('after a restart of the page: shut, his own order of columns', await E('!TK.on') && await E('tasksOn(); 1') === 1 && await until(`TK.vis && TK.vis.join() === '${cols2}'`, 5000), await E('TK.vis && TK.vis.join()'));
  ok('no page errors', !errs.length, errs.join(' | ').slice(0, 600));
} catch (e) { ok('the run gets to its end', false, e.message); }
finally { for (const n of NAMES) for (const id of pids(n)) { try { process.kill(id); } catch { } } }
console.log(done() ? 'ALL PASS' : 'SOME FAILED'); process.exit(0);
