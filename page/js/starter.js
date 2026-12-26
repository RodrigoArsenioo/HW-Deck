// ---------- Starter: a first layout built from this PC's own sensors ----------
// Each cell a role, found by HWiNFO's own labels (the likeliest first: they differ by vendor); a role this PC hasn't
// got makes no cell, a category with none makes no category. What Storage hides (the CPU's own graphics beside a real
// GPU, readings only ever at 0, what you hid) is never picked. No lines: what is too hot differs from part to part
// (the 12V-2x6 connector keeps its own, as a cell of it always does). null: no readings yet
const ST_GPU = /^(dGPU|GPU|iGPU) \[#\d+\]/;
const stIntegrated = n => /^iGPU\b/.test(n) || /Intel.*(UHD|Iris|HD Graphics|Arc\(TM\) Graphics|Arc Graphics)|Radeon\(TM\) Graphics|Radeon Graphics\b|Radeon \d{3}M\b/i.test(n);
// a sensor's part name: "CPU [#0]: AMD Ryzen 7 9800X3D: Enhanced" is "Ryzen 7 9800X3D", "GPU [#0]: NVIDIA GeForce RTX 5090" is "GeForce RTX 5090"
const stPart = n => ((n.split(': ')[1] || '').replace(/\((R|TM)\)/gi, '').replace(/^(NVIDIA|AMD|ATI|Intel)\s+/i, '').replace(/\s+/g, ' ').trim());
function starterLayout() {
  if (!READ.some(r => r.key && !r.key.startsWith('hwdeck.'))) return null;
  const L = emptyLayout(), used = new Set(), sn = r => SENS[r.s] ? SENS[r.s].orig || SENS[r.s].name : '';
  const is = (re, x) => re.test(x.label) || (!!x.orig && re.test(x.orig));   // (HWiNFO in another language, or a reading you renamed: its own English name fits too)
  // (the game's readings and a GPU's fans sit at 0 until a game runs, a 0 dB fan too: hidden by default as "only ever
  // 0", they still count; only what you hid yourself doesn't)
  const ok = r => !!r && !used.has(r.key) && !hidOf(r), live = r => !!r && !used.has(r.key) && hidOf(r) !== 1;
  const find = (res, inS, okf) => { for (const re of res) { const r = READ.find(x => is(re, x) && (!inS || inS(sn(x))) && (okf || ok)(x)); if (r) return r; } return null; };
  const own = k => { const r = BYKEY.get(k); return live(r) ? r : null; };
  const add = (cells, r, name) => { if (!r) return; used.add(r.key); const c = newCell(r.key); if (name) c.name = name; const id = nid('a'); L.cells[id] = c; cells.push(id); };
  const rk = new Map(), cat = (name, cells, r) => { if (!cells.length) return; const o = { id: nid('c'), name, collapsed: false, cells }; rk.set(o, r); L.cats.push(o); };
  // the graphics card: a real one before the CPU's own graphics (a laptop may only have those)
  const gpus = [...new Set(READ.map(sn))].filter(n => ST_GPU.test(n)), gn = gpus.find(n => !stIntegrated(n)) || gpus[0];
  const gtag = gn ? gn.match(ST_GPU)[0] : null, inGpu = n => !!gtag && n.startsWith(gtag);
  let c = [];
  if (gtag) {
    add(c, find([/^GPU Temperature$/], inGpu), 'GPU temperature');
    add(c, find([/^GPU Hot ?Spot Temperature$/i, /^GPU Junction Temperature$/], inGpu), 'GPU hot spot');
    add(c, find([/^GPU Memory Junction Temperature$/], inGpu), 'GPU memory');   // (its temperature, as in a session's details)
    add(c, find([/^GPU Core Load$/, /^GPU Utilization$/, /^GPU D3D Usage$/], inGpu, live), 'GPU usage');   // (a sleeping card reads 0 from the start: still a reading)
    add(c, find([/^GPU Power$/, /^Total Board Power( \(TBP\))?$/, /^GPU ASIC Power$/], inGpu, live), 'GPU power');
    add(c, find([/^GPU Memory Allocated$/, /^GPU D3D Memory Dedicated$/, /^GPU Memory Used$/, /^GPU Memory Usage$/], inGpu, live), 'VRAM used');
  }
  add(c, own(CONN), '12V-2x6');   // (the connector's pins, when HWiNFO reports them; a name that fits a tile. Its pins' warnings read "12V-2x6 pins")
  cat(gn ? stPart(gn) || 'GPU' : 'GPU', c, 1);
  // the processor
  const inCpu = n => /^CPU \[#0\]/.test(n), cn = READ.map(sn).find(inCpu);
  c = [];
  add(c, find([/^CPU \(Tctl\/Tdie\)$/, /^CPU Package$/, /^CPU \(Tctl\)$/, /^CPU Die \(average\)$/, /^Core Max$/], inCpu), 'CPU temperature');
  add(c, find([/^Total CPU Usage$/], inCpu), 'CPU usage');
  add(c, find([/^CPU Package Power$/, /^CPU PPT$/], inCpu), 'CPU power');
  add(c, find([/^Max CPU\/Thread Usage$/], inCpu), 'Busiest core');
  cat(cn ? stPart(cn) || 'CPU' : 'CPU', c, 2);
  // memory: RAM used and its load, each stick's temperature
  c = [];
  add(c, find([/^Physical Memory Used$/]), 'RAM used');
  add(c, find([/^Physical Memory Load$/]), 'RAM usage');
  const firstTemp = (n, pref) => (pref && READ.find(x => sn(x) === n && is(pref, x) && ok(x))) || READ.find(x => sn(x) === n && x.t === 'temp' && ok(x));
  let k = 0;
  for (const n of [...new Set(READ.map(sn))].filter(n => /DIMM/i.test(n))) { if (k >= 4) break; const r = firstTemp(n, /Temperature/); if (r) add(c, r, 'RAM stick ' + (++k)); }
  cat('Memory', c, 3);
  // the drives' temperatures, the system drive first
  c = [];
  const drives = [...new Set(READ.map(sn))].filter(n => /^(S\.M\.A\.R\.T\.|Drive): /.test(n)), letter = n => (/\[([A-Z]):\]/.exec(n) || [])[1];
  drives.sort((p, q) => (letter(p) === 'C' ? 0 : 1) - (letter(q) === 'C' ? 0 : 1));
  // (one drive by its letter once, however many sensors show it; two of the same model without letters both, numbered)
  const dk = new Set(), dn = new Set();
  for (const n of drives) {
    if (dk.size >= 3) break;
    const key = letter(n) ? 'L' + letter(n) : n; if (dk.has(key)) continue;
    const r = firstTemp(n, /^Drive Temperature$/); if (!r) continue;
    const base = 'Drive ' + (letter(n) ? letter(n) + ':' : (n.split(': ')[1] || '').replace(/\s*\([^)]*\)\s*$/, '').trim());
    let name = base; for (let j = 2; dn.has(name); j++) name = base + ' #' + j;
    dk.add(key); dn.add(name); add(c, r, name);
  }
  cat('Drives', c, 4);
  // the internet: download now, beside the drives
  c = [];
  add(c, own(NETD), 'Internet');
  cat('Network', c, 4.5);
  // the game: its fps (HW Deck's own count when it is on), its 1% low, what limits it, how long it has run
  c = [];
  add(c, own('hwdeck.0/fps') || find([/^Framerate( Presented)?( \(avg\))?$/], null, live), 'FPS');
  add(c, own('hwdeck.0/fps1') || find([/^Framerate( Presented)? \(1% low\)$/], null, live), '1% low FPS');
  add(c, own(BNECK)); add(c, own(GTIME));
  cat('Game', c, 0);
  // the fans: the graphics card's, then the board's (a pump and the CPU fan first); one that never spins is hidden
  c = [];
  const gf = READ.filter(x => x.t === 'fan' && inGpu(sn(x)) && live(x)).slice(0, 2);
  gf.forEach((r, i) => add(c, r, gf.length > 1 ? 'GPU fan ' + (i + 1) : 'GPU fan'));
  const board = n => !inGpu(n) && !ST_GPU.test(n) && !/^CPU \[#/.test(n) && !/DIMM|S\.M\.A\.R\.T\.|^Drive: |PresentMon|^HW Deck$/i.test(n);
  const rank = r => is(/pump|aio|water|liquid/i, r) ? 0 : is(/cpu/i, r) ? 1 : 2;
  READ.filter(x => x.t === 'fan' && board(sn(x)) && ok(x)).map((r, i) => ({ r, i })).sort((p, q) => rank(p.r) - rank(q.r) || p.i - q.i).slice(0, 4)
    .forEach(({ r }) => add(c, r, is(/fan|pump/i, r) ? null : r.label + ' fan'));
  cat('Fans', c, 5);
  L.cats.sort((p, q) => rk.get(p) - rk.get(q));   // (the order: the game, the GPU, the CPU, memory, drives, fans)
  return L.cats.length ? L : null;
}
// Starter in the view: from Saves or the empty view's button, like a slot (it asks first when the view isn't in a
// slot, and Undo brings the view back)
function loadStarter() {
  const L = starterLayout(); if (!L) return;
  snap(); slotWanted = null;
  S.L = L; S.active = null; sel = null; endRelink(true);
  ynFixAll();
  smodal.classList.remove('open');
  enterNext = true; afterChange();
  if (!S.starterSeen) starterSeen();   // (loaded: its note has done its job)
  toast('Loaded Starter, built from this PC\'s sensors', true);
}
function askStarter() {
  if (isDirty() || (S.active == null && S.L.cats.length)) askConfirm('Load Starter?', 'The view you have now has changes that are not in a slot. Loading replaces it, and Undo can bring it back.', 'Load', loadStarter, true);
  else loadStarter();
}
// a new user (an empty view, Starter not seen): Starter as soon as the readings come, to look at, not to edit. Someone
// with a layout of their own: a note that stays until it is dismissed (a restart doesn't drop it). Once either
// happened (S.starterSeen, kept with the view), neither again. Tests start with --no-starter
let starterT = 0;
function starterCheck() {
  const waited = feed.starterWait; clearTimeout(starterT); feed.starterWait = false;
  if (!feed.stateIn || feed.noStarter || feed.ext || S.starterSeen) return;   // (the fork: its extras build the first layout)
  // (a view of their own, or one that isn't a new user's (emptied, set aside): the note, never Starter over it; once the
  // note showed, that stays so even after the view is emptied)
  if (S.L.cats.some(c => cellsOf(c).length) || !feed.starterFresh || S.starterNoted) {
    $('notice').classList.add('show'); $('estNotice').classList.remove('show'); notesCheck();   // (the sessions' note and the update cards after this one, in its pile)
    if (!S.starterNoted) { S.starterNoted = true; saveState(); }
    return;
  }
  // (HWiNFO that just started fills its list over a few seconds: built once it has been quiet for 3 s, after 12 s anyway)
  const now = performance.now();
  if (!feed.fake && READ.some(r => !r.key.startsWith('hwdeck.')) && now - feed.catAt < 3000 && now - feed.catFirst < 12000) {
    feed.starterWait = true; starterT = setTimeout(starterCheck, Math.max(50, 3050 - (now - feed.catAt)));
    if (!waited && !app.classList.contains('boot')) renderView(false);
    return;
  }
  const L = starterLayout(); if (!L) { if (waited) renderView(false); return; }   // (HWiNFO not sharing yet: when it does)
  S.L = L; S.active = null; S.starterSeen = true; sel = null;
  S.guideDue = true;   // (and the guide, once: guide.js says what they are looking at)
  enterNext = true; setEdit(false); subscribe(); syncSaves(); guideSoon();
}
function starterSeen() { if ($('notice').classList.contains('swap')) return; S.starterSeen = true; saveState(); pileNext($('notice'), ((feed.estNote || 0) > 0 && !estGone) || notesDue().length > 0, estCheck); }
// a card of the pile put away with another after it: its words fade and the next card's come up
// in the same place, as the update cards swap theirs, no drop and rise of two cards crossing. The last one drops away
// as before; Off: at once
function pileNext(el, has, then) {
  if (!has || motionMode() === 'off') { el.classList.remove('show'); then(); return; }
  el.classList.add('swap');
  setTimeout(() => {
    const cs = [$('notice'), $('estNotice'), $('upn')];
    for (const c of cs) c.style.transition = 'none';
    el.classList.remove('show', 'swap'); then();
    void el.offsetWidth; for (const c of cs) c.style.transition = '';
    const nc = cs.find(c => c !== el && c.classList.contains('show'));
    if (nc) for (const k of nc.children) k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 });
  }, spdMs(140));
}
// sessions from before 2.0.1 this update worked out again (the host's Games.ReestimateFiles; feed.estNote: how
// many): a note like Starter's, once, after Starter's if that one is up. Its X or Show sessions and it's gone for good
// (the host forgets the count). A new install has nothing to change, so it never shows there
let estGone = false;
function estCheck() {
  const el = $('estNotice'), n = feed.estNote || 0;
  if (PHONE || !(n > 0) || estGone) { el.classList.remove('show'); notesCheck(); return; }
  estFill();
  if ($('notice').classList.contains('show')) { el.classList.remove('show'); notesCheck(); return; }   // (Starter's note first)
  el.classList.add('show'); notesCheck();
}
function estFill() { const n = feed.estNote || 0; setText($('estTxt'), 'HW Deck worked out the bottleneck of ' + n + (n === 1 ? ' game session' : ' game sessions') + ' from before 2.0.1 again. Back then a GPU that wasn\'t busy read as "FPS capped". Now only minutes whose fps held steady stay capped, and the rest count as CPU bound.'); }
function estSeen() { if ($('estNotice').classList.contains('swap')) return; estGone = true; send({ t: 'estSeen' }); pileNext($('estNotice'), notesDue().length > 0, notesCheck); }
