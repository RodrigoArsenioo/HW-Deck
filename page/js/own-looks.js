// ---- your own looks: Save keeps the look (and its categories' own colours) as a new one, or the one it came from again;
// the + slot always a new one; up to 12. A tile picks it; its x asks first; a double-click on its name renames it ----
function lookSave(asNew) {
  lkFlush();
  const sv0 = lkSaved(), look = Object.assign(clone(S.look), { changed: false }); delete look.from; delete look.pops;
  let sv = asNew ? null : sv0;
  if (sv) { sv.look = look; sv.cols = lkCols(); }
  else {
    if (S.lookSaved.length >= 12) return;
    const base = sv0 ? sv0.name : THEME_PRESETS[S.look.theme].name, names = new Set(S.lookSaved.map(x => x.name)); let name = base, n = 2; while (names.has(name)) name = base + ' ' + n++;
    let id; do id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); while (S.lookSaved.some(x => x.id === id));
    sv = { id, name: name.slice(0, 40), look, cols: lkCols() }; S.lookSaved.push(sv); lkThGo = 'Saved';
  }
  S.look = Object.assign({}, S.look, { changed: false, from: sv.id }); saveState(); renderSettings();
}
function lookApplySaved(id) {
  lkFlush(); const sv = S.lookSaved.find(x => x.id === id); if (!sv || (S.look.from === id && !lookDirty())) return;   // (the one on, as saved: nothing)
  const before = snapOf();
  S.look = cleanLook(Object.assign(clone(sv.look), { from: id, changed: false, pops: S.look.pops }));
  for (const c of S.L.cats) { if (sv.cols && sv.cols[c.id]) c.col = sv.cols[c.id]; else delete c.col; }
  pushUndo(before); bgSel = null; lkPick = null; applyLook(); afterChange(); renderSettings(); if (feed.got) updateView(true, true);
}
function lookAskDelete(id) {
  const sv = S.lookSaved.find(x => x.id === id); if (!sv) return;
  askConfirm('Delete ' + sv.name + '?', '', 'Delete', () => {
    S.lookSaved = S.lookSaved.filter(x => x !== sv);
    if (S.look.from === id) { S.look = Object.assign({}, S.look, { changed: true }); delete S.look.from; }   // (its look stays on, now "changed")
    saveState(); if (document.getElementById('setmodal').classList.contains('open')) renderSettings();
  });
}
$('setbody').addEventListener('dblclick', e => lkRename(e, e.target.closest && e.target.closest('.lk-sv .lk-tn')));
$('setbody').addEventListener('click', e => { const p = e.target.closest && e.target.closest('.lk-pen'); if (p) lkRename(e, p.parentNode.querySelector('.lk-tn')); });   // (a phone has no double click)
function lkRename(e, n) {
  if (!n) return; clearTimeout(lkNmT);
  const sv = S.lookSaved.find(x => x.id === n.dataset.k); if (!sv) return;
  e.preventDefault();
  const i = document.createElement('input'); i.className = 'lk-rn'; i.maxLength = 40; i.value = sv.name; i.spellcheck = false; i.setAttribute('aria-label', 'Name');
  n.replaceWith(i); i.focus(); i.select();
  let done = false; const end = keep => { if (done) return; done = true; const v = i.value.trim(); if (keep && v && v !== sv.name) { sv.name = v.slice(0, 40); saveState(); } renderSettings(); };
  i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); end(true); } else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false); } });   // (Enter keeps it, Escape leaves it as it was)
  i.addEventListener('blur', () => end(true));
}
let lkNmT = 0, lkRadPtr = false;
$('setbody').addEventListener('pointerdown', e => { if (e.target.id === 'lkr-rad') lkRadPtr = true; }); document.addEventListener('pointerup', () => { lkRadPtr = false; }, true);   // (the corners slider held by the pointer: its detents)
$('setbody').addEventListener('click', e => { const n = e.target.closest && e.target.closest('.lk-sv .lk-tn'); if (!n || e.detail !== 1) return; const k = n.dataset.k; clearTimeout(lkNmT); lkNmT = setTimeout(() => lookApplySaved(k), 260); });   // (its name picks it too, after a double-click's time: a double-click renames it and picks nothing)
// the background: a small screen of it with a point on each edge and corner (a + where there is no fade, the fade's
// colour where there is), its base, and the fade picked: its colour, size and strength
function lookBg() {
  const L = S.look; if (!L.fades.some(f => f.at === bgSel)) bgSel = L.fades.length ? L.fades[0].at : null;
  const f = L.fades.find(x => x.at === bgSel), PLUS = '<svg viewBox="0 0 8 8"><path d="M4 1v6M1 4h6"/></svg>';
  return lkFold('bg', lkBg, 'Background', L.base + (L.fades.length ? ', ' + L.fades.length + (L.fades.length > 1 ? ' fades' : ' fade') : ''), [L.base].concat(L.fades.map(x => x.c))) +
    '<div class="lk-body' + (lkBg ? ' open' : '') + '"><div><div class="lk-in"><div class="bg-ed"><div class="bg-fr"><div class="bg-mini" style="background:' + bgiOf(L) + '"><span class="bg-tb"></span><span class="bg-gh" style="--t:' + tileOf(L) + ';--l:' + (L.line ? lineOf(L) : 'transparent') + '">' + '<i></i>'.repeat(12) + '</span>' +
    Object.keys(FADE_AT).map(k => { const g = L.fades.find(x => x.at === k); return '<button class="bg-h' + (g ? ' f' : '') + (k === bgSel ? ' on' : '') + '" data-lk="fade" data-at="' + k + '" title="' + FADE_AT[k][2] + '" style="left:' + FADE_AT[k][0] + '%;top:' + FADE_AT[k][1] + '%' + (g ? ';--c:' + g.c : '') + '">' + (g ? '' : PLUS) + '</button>'; }).join('') +
    '</div></div><div class="bg-side">' + lkChip('base', L.base, 'Base', '') +
    (f ? '<div class="bg-fh"><i style="--c:' + f.c + '"></i><span class="lk-name">' + FADE_AT[f.at][2] + '</span><button class="bg-x" data-lk="fadex" title="Remove"><svg viewBox="0 0 12 12"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg></button></div>' +
      lkChip('fade', f.c, 'Colour', '') + lkRange('size', 'Size', f.size, 20, 100) + lkRange('a', 'Strength', f.a, 5, 80) : '') + '</div></div></div></div></div>';
}
function lookCells() {
  const L = S.look;
  const rd = L.rad != null ? L.rad : LK_RAD[L.corners];
  return lkFold('cells', lkCells, 'Cells', L.cell + ', ' + L.op + '% opacity' + (L.line ? ', outline' + (L.lineA ? ' ' + L.lineA + '%' : '') : '') + ', ' + (L.rad != null ? L.rad + ' px' : L.corners) + ' corners', [L.cell]) +
    '<div class="lk-body' + (lkCells ? ' open' : '') + '"><div><div class="lk-in ce-in">' + lkChip('cell', L.cell, 'Fill', '') + lkRange('op', 'Opacity', L.op, 0, 100) +
    '<div class="lk-row"><span class="lk-name">Outline</span><span class="sp"></span><button class="tog2' + (L.line ? ' on' : '') + '" data-lk="line" aria-pressed="' + L.line + '"></button></div>' +
    (L.line ? lkRange('lineA', 'Strength', L.lineA || 100, 10, 200) : '') +
    '<div class="lk-row"><span class="lk-name">Corners</span><span class="sp"></span><input type="range" class="lk-rng" id="lkr-rad" data-k="rad" data-u="px" aria-label="Corners" aria-valuetext="' + rd + ' px" min="0" max="24" step="1" value="' + rd + '" style="--v:' + (rd / 24 * 100) + '%"><span class="lk-v">' + rd + ' px</span></div></div></div></div>';   // (a slider in px: its detents the old Sharp, Normal and Round)
}
// a theme picked: all of it, undone like any change
function pickTheme(id) {
  if (!THEME_PRESETS[id]) return;
  lkFlush();
  const before = snapOf();
  S.look = cleanLook(Object.assign(clone(THEME_PRESETS[id]), { theme: id, changed: false, pops: S.look.pops }));
  if (snapOf() === before) { renderSettings(); return; }
  pushUndo(before); bgSel = null; lkPick = null; applyLook(); saveState(); syncUndo(); renderSettings(); if (feed.got) updateView(true, true);
}
// a change to the background or the cells: undone like any change, the theme now "changed". A Match palette follows
// the background, and so does its accent while it is Match's
function lookEdit(fn) {
  lkFlush();
  const before = snapOf(), m0 = PALETTES.match[2], L = clone(S.look);
  fn(L);
  const nl = cleanLook(Object.assign(L, { changed: S.look.changed }));
  if (JSON.stringify(nl) === JSON.stringify(S.look)) return;   // (nothing changed, the tone already on picked: no step, the theme not "changed")
  nl.changed = true; S.look = nl;
  if (S.look.pal === 'match' && S.look.acc === m0) { applyLook(); S.look.acc = PALETTES.match[2]; }
  pushUndo(before); applyLook(); saveState(); syncUndo(); renderSettings(); if (feed.got) updateView(true, true);
}
// a new fade's colour: the accent when the look has colour, else a violet
const newFade = () => S.look.tint !== 'none' && hueOf(S.look.acc)[1] >= 15 ? S.look.acc : '#6c5ce0';   // (a white or grey accent: the violet, not a white haze)
// a colour picked: the accent's ('acc'), the look's own (the base, the fill, the fade picked), or a category's ('' its
// part's again: undo takes it back like any change)
function pickColour(key, c, fromRecent) {
  lkFlush();
  recentAdd(c, fromRecent);   // (a colour picked goes to the front of the colours picked last; '' = Auto is none)
  if (LK_OWN.has(key)) { if (!isHex(c)) return; c = c.toLowerCase(); lookEdit(L => { if (key === 'fade') { const f = L.fades.find(x => x.at === bgSel); if (f) f.c = c; } else L[key] = c; }); return; }
  if (key === 'acc') { if (!isHex(c) || S.look.acc === c.toLowerCase()) return; snap(); S.look = Object.assign({}, S.look, { acc: c.toLowerCase(), changed: true }); applyLook(); saveState(); syncUndo(); }
  else {
    const cat = S.L.cats.find(x => x.id === key), v = isHex(c) ? c.toLowerCase() : undefined; if (!cat || cat.col === v) return;
    snap(); if (v) cat.col = v; else delete cat.col; afterChange();
  }
  renderSettings(); if (feed.got) updateView(true, true);
}
// a palette: every category back to its part's colour from it, and its accent (undo brings the categories' own back)
function pickPalette(k) {
  if (!PALETTES[k]) return;
  lkFlush();
  const before = snapOf();
  for (const c of S.L.cats) delete c.col;
  S.look = Object.assign({}, S.look, { pal: k, acc: PALETTES[k][2] }, S.look.pal !== k || S.look.acc !== PALETTES[k][2] ? { changed: true } : {});
  if (snapOf() === before) { renderSettings(); return; }   // (the one in use, nothing of yours on it: no step)
  pushUndo(before); applyLook();
  afterChange();
  renderSettings(); if (feed.got) updateView(true, true);
}
// (Settings stays as it is while the look is changed)
$('setbody').addEventListener('mousedown', e => { if (e.target.closest('.lk-pop button')) e.preventDefault(); });
$('setbody').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.lk-hex')) e.target.blur(); });   // (Enter uses the hex, as its tip says: the blur's change applies it)   // (a typed hex keeps its focus: the tone's click isn't lost to a redraw)
const setSec = (name, rows) => '<section class="setsec"><h3>' + name + '</h3><div class="setbox">' + rows + '</div></section>';
// (Customize's section heads by the keys: Enter / Space open and shut them, as the PC screen tab's
// own, which keeps its handler)
$('setbody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.defaultPrevented && !e.repeat && e.target.matches && e.target.matches('.lk-head[role="button"][tabindex]:not(.tz-fold)')) { e.preventDefault(); e.target.click(); } });
// Look's rows under its theme (Customize)
function lookRows() {
  return lookBg() + lookCells() +
    '<div class="setrow lk-colr"><div>Colour</div><span class="lk-cw">' + lkAccBox() + '<span class="seg seg3" id="sTint">' +
      [['none', 'Mono'], ['accent', 'Accent'], ['spectrum', 'Spectrum']].map(([v, t]) => '<button data-v="' + v + '" class="' + (S.look.tint === v ? 'on' : '') + '">' + t + '</button>').join('') + '</span></span>' + (lkPick === 'acc' && S.look.tint !== 'none' ? '<div class="lk-fl" data-for="acc">' + lkPop('acc', S.look.acc) + '</div>' : '') + '</div>' +
    (S.look.tint === 'spectrum' ? lookPalette() : '') +
    '<div class="setrow"><div>Popups</div><span class="seg seg3" id="sPops">' +
      [['view', 'View'], ['cells', 'Cells']].map(([v, t]) => '<button data-v="' + v + '" class="' + (S.look.pops === v ? 'on' : '') + '">' + t + '</button>').join('') + '</span></div>' + spdRow() + nsgRow();   // (the number switch; animation speed)
}
function renderSettings0() {
  if (czOn) { $('setbody').innerHTML = czBody(); return; }   // (Customize: one thing on show)
  $('setbody').innerHTML =
    setSec('Window',
    '<div class="setrow"><div>Title<small>Shown in the title bar. Empty: the name of this PC' + (feed.pc ? ', ' + esc(feed.pc) : '') + '.</small></div><input class="setin" id="sTitle" maxlength="60" spellcheck="false" placeholder="' + esc(feed.pc || 'HW Deck') + '" value="' + esc(S.title || '') + '"></div>' +
    '<div class="setrow"><div>Clock<small>The time of the last reading, next to the title.</small></div><button class="tog2' + (S.clock ? ' on' : '') + '" id="sClock" aria-pressed="' + S.clock + '" title="Show the clock"></button></div>' +
    '<div class="setrow" data-mo="motion"><div>Animations<small>' + ({ full: NSW_WORD[nswPick()] + ', smoothly spinning fans, gliding graphs.', minimal: 'Nothing keeps moving: numbers just change, fans stand still, graphs step. Popups and views still slide.', off: 'Nothing moves at all.' })[motionPicked()] +
      (!MOTIONS.includes(S.motion) && reducedMotion.matches ? ' Windows asks apps for less motion.' : '') + (motionMode() !== motionPicked() ? (feed.game && feed.front ? ' Minimal for now: a game is in front.' : feed.game && S.calmBg ? ' Minimal for now: a game is running.' : ' Minimal for now: your session is recording.') : '') + '</small></div><span class="seg seg3" id="sMotion">' +
      [['full', 'Full'], ['minimal', 'Minimal'], ['off', 'Off']].map(([v, t]) => '<button data-m="' + v + '" class="' + (motionPicked() === v ? 'on' : '') + '">' + t + '</button>').join('') + '</span></div>' +
    '<div class="setrow"><div>Calmer during games<small>Full animations switch to Minimal while a game is in front or a session you started records, and back after. Saves CPU for the game.</small></div><button class="tog2' + (S.gameCalm !== false ? ' on' : '') + '" id="sCalm" aria-pressed="' + (S.gameCalm !== false) + '" title="Minimal animations while a game is in front"></button></div>' +
    '<div class="setrow"><div>Even with the game in the background<small>Stays on Minimal the whole time a game runs, also while you use other windows.</small></div><button class="tog2' + (S.calmBg ? ' on' : '') + '" id="sCalmBg" aria-pressed="' + !!S.calmBg + '"' + (S.gameCalm === false ? ' disabled' : '') + ' title="' + (S.gameCalm === false ? 'Switch on Calmer during games first' : 'Minimal also while the game is in the background') + '"></button></div>' +
    '<div class="setrow"><div>Guide<small>Short parts, on your own readings. Also in "..."' + (PHONE ? '' : ', or press F1') + '.</small></div><button class="btn" id="sGuide">Open</button></div>') +
    setSec('Startup',
    '<div class="setrow"><div>Start with Windows<small>Opens in the tray when you sign in.</small></div><button class="tog2' + (feed.autostart ? ' on' : '') + '" id="sAuto" aria-pressed="' + feed.autostart + '" title="Start with Windows"></button></div>' +
    (feed.updatable === false ? '' : '<div class="setrow" data-mo="upd"><div>Updates<small>' + (feed.latest ? 'HW Deck ' + esc(feed.latest) + ' is out.' : 'Asks GitHub if there is a new version when HW Deck starts, then once a day. Nothing else is sent.') + '</small></div>' +
      '<span style="display:flex;gap:10px;align-items:center">' + (feed.latest ? '<button class="btn" id="sGet">' + (feed.canUpdate ? 'Update now' : 'Get it') + '</button>' : '') + (feed.updates ? '<button class="ib' + (feed.updBusy ? ' spin' : '') + '" id="sUpdNow" title="Check now"' + (feed.updBusy ? ' aria-busy="true"' : '') + '><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/></svg></button>' : '') + '<button class="tog2' + (feed.updates ? ' on' : '') + '" id="sUpd" aria-pressed="' + feed.updates + '" title="Check for new versions"></button></span></div>')) +
    setSec('HWiNFO',
    '<div class="setrow" data-mo="hw"><div>HWiNFO<small' + (feed.hwinfo ? ' class="k">' + esc(feed.hwinfo) : '>Not seen running yet') + '</small><small>' + (hwIs() === 0 ? esc(feed.brand || 'HW Deck') + ' gets its numbers from this free program, and it isn\'t on this PC yet.' : 'A restart turns its sharing back on. HWiNFO then opens straight to its sensors, next to the clock.') + '</small></div><button class="btn" id="sRestart"' + (feed.fake || hwBusy() ? ' disabled' : '') + (PHONE && hwIs() === 0 ? ' hidden' : '') + '>' + hwDo() + '</button></div>' +
    '<div class="setrow" data-mo="keep"><div>Keep HWiNFO sharing<small>The free HWiNFO stops sharing after 12 hours. With this on, a Windows task restarts it with sharing on after about 11 hours of running, with a few seconds without readings. And when the PC was restarted and HWiNFO isn\'t open, ' + esc(feed.brand || 'HW Deck') + ' starts it once. Both turn HWiNFO\'s welcome screen off and start it in Sensors-only mode, so it comes back by itself. A restart also starts HWiNFO\'s own min, max and average again, and ends a log it is writing.</small>' +
      (feed.keep && feed.keepNote && !feed.keepWait ? '<small class="y">' + esc(feed.keepNote) + '</small>' : '') + '</div>' +
      '<button class="tog2' + (feed.keep ? ' on' : '') + '" id="sKeep" aria-pressed="' + feed.keep + '" title="Keep HWiNFO sharing"' + (feed.fake || feed.keepBusy || feed.keepWait ? ' disabled' : '') + '></button></div>') +
    setSec('Games',
    '<div class="setrow" data-mo="fps"><div>Accurate game fps<small>HWiNFO\'s fps can be another app\'s: a browser, Discord, a game\'s launcher. With this on, ' + esc(feed.brand || 'HW Deck') + ' counts the game\'s own frames in DirectX games.</small>' + fpsNote() + '</div>' +
      '<button class="tog2' + (feed.fps ? ' on' : '') + '" id="sFps" aria-pressed="' + feed.fps + '" title="Accurate game fps"' + (feed.fake || feed.fpsBusy || feed.fpsWait ? ' disabled' : '') + '></button></div>' +
    '<div class="setrow"><div>Same game again<small>A game started again within this many minutes of closing goes on with its session. The break shows in its chart but doesn\'t count as play. 0: always a new session.</small></div><span class="setdays">' + spinBox('id="sGameMerge" data-min="0" data-max="240" data-idle="600" maxlength="3"', Number.isFinite(feed.gameMerge) ? feed.gameMerge : 30, '30') + '<i>min</i></span></div>') +
    setSec('Internet',
    '<div class="setrow"><div>Speed test<small>Measures download, upload and ping with Cloudflare\'s speed test, or the nearest LibreSpeed server when Cloudflare refuses. A test takes about 10 seconds and uses up to 0.4 GB.</small></div>' +
      '<button class="tog2' + (feed.net && feed.net.on ? ' on' : '') + '" id="sNet" aria-pressed="' + !!(feed.net && feed.net.on) + '" title="Speed test"' + (feed.net ? '' : ' disabled') + '></button></div>' +
    (feed.net && feed.net.on ? '<div class="setrow" data-mo="net"><div>Test every<small>' + (!+feed.net.every ? 'Only when you press Test now in the Internet or Upload cell.' : 'Skipped while a game runs, and tried again 30 minutes later.') + '</small></div>' + netSeg(feed.net.every, 'data-net-every') + '</div>' : '')) +
    setSec('Data',
    keepRow('sGameDays', 'gameDays', 'Keep sessions', 'Older sessions, games and your own, go to the bin. Its icon in Game Sessions brings them back.') +
    keepRow('sWarnDays', 'warnDays', 'Keep warnings', 'Older warnings go to the bin. Its icon in Warning history brings them back.') +
    '<div class="setrow"><div>Your files<small class="k">' + esc(feed.dataDir) + '</small><small>Layouts, slots, the logs and 7 days of history.</small></div><button class="btn" id="sData">Open</button></div>') +
    phoneSec() +
    setSec('Keys',
    '<div class="setrow" style="display:block"><div class="keys2">' +
      [['E', 'edit layout On or Off'], ['1 2 3 4', 'Tiles, Overview, Grid, Task Manager'], ['Enter', 'open or select the cell in focus'], ['Ctrl+S', 'save to the loaded slot'], ['Ctrl+Z, Ctrl+Shift+Z', 'undo, redo'],
       ['Alt + arrows', 'move the selected cell, or swap the selected category with its neighbour'], ['Shift + Alt + arrows', 'the selected category: wider, narrower, its row taller, shorter'],
       ['R  B  S  U', 'the selected category: own row, beside the row above, stack under the left one, unstack'], ['Del', 'remove the selected cell or category'], ['Esc', 'close a popup, then select nothing']].map(k => '<span class="kbd">' + k[0] + '</span><span>' + k[1] + '</span>').join('') + '</div></div>') +
    setSec('About',
    '<div class="setrow"><div>' + (feed.brand && feed.brand !== 'HW Deck' ? esc(feed.brand) + ', built on HW Deck ' : 'HW Deck ') + esc(feed.version) + '<small>Gets its numbers from HWiNFO on this PC.</small></div></div>');
  if (PHONE) phoneTrim();
}
$('setBtn').onclick = () => { czOn = false; czHead(); lkPick = null; keepPend.gameDays = keepPend.warnDays = false; feed.setSig = null; renderSettings(); setmodal.classList.add('open'); send({ t: 'getSettings' });
  // (an update waiting: its row in sight, what the dot on the gear was about; else from the top)
  if (feed.latest && $('sGet')) $('sGet').scrollIntoView({ block: 'nearest' }); else setmodal.querySelector('.mcard').scrollTop = 0; };   // (the host's answer: Start with Windows and the task as they are now)
document.addEventListener('click', e => {   // (the internet's Test now and Test every, in its popup and in Settings)
  const b = e.target.closest && e.target.closest('[data-net], [data-net-every]'); if (!b || b.disabled || !feed.net) return;
  if (b.dataset.net === 'test') { send({ t: 'net', do: 'test' }); NT.pend = performance.now(); if (modalCid != null) refreshModal(false); return; }   // ("Testing" and the boxes cleared at once)
  const v = b.dataset.netEvery; if (v == null || String(feed.net.every) === v) return;
  feed.net.every = +v; send({ t: 'net', every: v });
  for (const x of b.parentElement.children) x.classList.toggle('on', x === b);
  if (setmodal.classList.contains('open')) renderSettings();
});
function syncUpd() { const d = $('setDot'); d.classList.toggle('on', !!feed.latest); $('setBtn').title = feed.latest ? 'Settings: HW Deck ' + feed.latest + ' is out' : 'Settings'; }
$('setbody').addEventListener('click', e => {
  if (e.target.closest('#sAuto')) { feed.autostart = !feed.autostart; send({ t: 'autostart', on: feed.autostart }); renderSettings(); }
  const mb = e.target.closest('#sMotion button');
  if (mb && mb.dataset.m !== S.motion) { S.motion = mb.dataset.m; applyMotion(); calmSettle(); saveState(); renderSettings(); }   // (settled in place, no rebuild; the one already on too: picked by hand, it stops following Windows)
  if (e.target.closest('#sRestart')) hwPress();
  // (it shows what was asked while Windows asks for permission; the host's answer to it (keepDone) says how it really is)
  if (e.target.closest('#sKeep') && !feed.fake && !feed.keepBusy && !feed.keepWait) { feed.keep = !feed.keep; feed.keepWait = true; send({ t: 'keepSharing', on: feed.keep }); renderSettings(); }
  if (e.target.closest('#sFps') && !feed.fake && !feed.fpsBusy && !feed.fpsWait) { feed.fps = !feed.fps; feed.fpsWait = true; send({ t: 'gameFps', on: feed.fps }); renderSettings(); }
  if (e.target.closest('#sData')) send({ t: 'openData' });
  if (e.target.closest('#sNet') && feed.net) { feed.net.on = !feed.net.on; send({ t: 'netTest', on: feed.net.on }); renderSettings(); }
  if (e.target.closest('#sUpdNow') && !feed.updBusy) { feed.updBusy = true; send({ t: 'updCheck' }); renderSettings(); clearTimeout(feed.updT); feed.updT = setTimeout(() => { if (feed.updBusy) { feed.updBusy = false; if (setmodal.classList.contains('open')) renderSettings(); } }, 40000); }   // (a check on demand; no answer in 40 s, it lets go)
  if (e.target.closest('#sUpd')) { feed.updates = !feed.updates; if (!feed.updates) feed.latest = null; send({ t: 'updates', on: feed.updates }); syncUpd(); renderSettings(); }
  if (e.target.closest('#sGet')) send({ t: feed.canUpdate ? 'updateNow' : 'openRelease' });
  if (e.target.closest('#sClock')) { S.clock = !S.clock; renderTitle(); saveState(); renderSettings(); }
  if (e.target.closest('#sCalm')) { S.gameCalm = S.gameCalm === false; applyMotion(); calmSettle(); saveState(); renderSettings(); }
  if (e.target.closest('#sCalmBg') && S.gameCalm !== false) { S.calmBg = !S.calmBg; applyMotion(); calmSettle(); saveState(); renderSettings(); }
  const nk = e.target.closest('#lkNumG [data-nsk]'); if (nk && !nk.disabled && nswPick() !== nk.dataset.nsk) { S.numSw = nk.dataset.nsk; saveState(); renderSettings(); }   // (the number switch)
  const pb = e.target.closest('#sPops button');   // (how the popups look: not the theme's, so the theme stays as picked)
  if (pb && S.look.pops !== pb.dataset.v) { lkFlush(); snap(); S.look = Object.assign({}, S.look, { pops: pb.dataset.v }); applyLook(); saveState(); syncUndo(); renderSettings(); }
  const lb = e.target.closest('#sTint button'), lk = lb && 'tint';
  if (lb && S.look[lk] !== lb.dataset.v) { lkFlush(); snap(); S.look = Object.assign({}, S.look, { [lk]: lb.dataset.v, changed: true }); lkPick = null; applyLook(); saveState(); syncUndo(); renderSettings(); if (feed.got) updateView(true, true); }   // (seen at once behind Settings: the graphs take their colour as they are fed)
  const lq = e.target.closest('[data-lk]'), lw = lq && lq.dataset.lk;
  if (lw === 'fold') { const f = lq.dataset.f, open = f === 'bg' ? (lkBg = !lkBg) : (lkCells = !lkCells);
    if (lkPick && !LK_OWN.has(lkPick)) { lkPickSet(null); return; }   // (a floating editor open: it fades as it shuts, the fold drawn at its new state)
    // (an open chip shuts, in place: drawn again, the fold wouldn't glide)
    if (lkPick) { lkPick = null; document.querySelectorAll('#setbody .lk-pop:not([aria-hidden])').forEach(x => lkPopIO(x, false)); document.querySelectorAll('#setbody .lk-chip.on').forEach(x => x.classList.remove('on')); }
    lq.classList.toggle('open', open); lq.setAttribute('aria-expanded', open); lq.nextElementSibling.classList.toggle('open', open); if (open) czReveal(lq, lq.nextElementSibling); return; }   // (folds in place: it glides)
  if (lw === 'theme') { pickTheme(lq.dataset.k); return; }
  if (lw === 'saved') { lookApplySaved(lq.dataset.k); return; }   // (the Saved group)
  if (lw === 'save') { lookSave(false); return; }
  if (lw === 'saveadd') { lookSave(true); return; }
  if (lw === 'savex') { lookAskDelete(lq.dataset.k); return; }
  if (lw === 'fade') { const at = lq.dataset.at; lkPick = null; if (S.look.fades.some(f => f.at === at)) { bgSel = at; renderSettings(); } else { bgSel = at; lookEdit(L => { L.fades.push({ at, c: newFade(), size: 70, a: 30 }); }); } return; }
  if (lw === 'fadex') { if (e.detail > 1) return; const at = bgSel;   // (a double click: one fade)
    lkPick = null; bgSel = null; const lw0 = JSON.stringify(S.look); lookEdit(L => { L.fades = L.fades.filter(f => f.at !== at); }); if (JSON.stringify(S.look) === lw0) renderSettings(); return; }   // (drawn once: a second drawing 21 ms on would catch its rows folding)
  if (lw === 'line') { lookEdit(L => { L.line = !L.line; }); return; }
  if (lw === 'chip') { lkPickSet(lkPick === lq.dataset.k ? null : lq.dataset.k); return; }
  if (lw === 'c') { pickColour(lq.dataset.k, lq.dataset.c, lq.dataset.rec === '1'); return; }
  if (lw === 'svadd' || lw === 'svdel') { if (lw === 'svdel' && PHONE) { const c = lq.dataset.c; askConfirm('Remove this saved colour?', 'What wears it keeps it.', 'Remove', () => { savedColDel(c); renderSettings(); }); return; } if (lw === 'svadd') savedColAdd(lq.dataset.c); else savedColDel(lq.dataset.c); renderSettings(); return; }   // (saved colours: the + keeps the editor's colour, the x takes one out)
  if (lw === 'pal') { pickPalette(lq.dataset.k); return; }
  if (lkPick && !e.target.closest('.lk-pop') && !e.target.closest('.dsel')) lkPickSet(null);   // (a click anywhere else closes the open chip; a dropdown's opens its menu)
});
let lkUpAt = 0, lkIdle = 0, setPress = false;   // (a pointer let go in Settings, when; a press in it under way)
document.addEventListener('pointerup', () => { lkUpAt = performance.now(); }, true);
setmodal.addEventListener('mousedown', () => { setPress = true; setTimeout(() => { setPress = false; }); }, true);
// (a slider of the look: seen at once while dragged, one undo step and a save when let go)
$('setbody').addEventListener('input', e => {
  const r = e.target.closest('.lk-rng'); if (!r || !r.dataset.k) return;   // (Look's own sliders only: a build's tab's have their own handlers)
  if (lkDrag == null) lkDrag = snapOf();
  const v = +r.value, k = r.dataset.k;
  if (k === 'op') S.look.op = v; else if (k === 'rad') { const d = lkRadPtr && Object.values(LK_RAD).find(x => Math.abs(x - v) <= 1); if (d != null && d !== false && d !== v) { r.value = d; return r.dispatchEvent(new Event('input', { bubbles: true })); } S.look.rad = v; } else if (k === 'lineA') { if (v === 100) delete S.look.lineA; else S.look.lineA = v; } else { const f = S.look.fades.find(x => x.at === bgSel); if (!f) return; f[k] = v; }   // (corners: held at the old presets within 1 px)
  r.style.setProperty('--v', ((v - +r.min) / (+r.max - +r.min) * 100) + '%'); if (r.nextElementSibling) r.nextElementSibling.textContent = v + (r.dataset.u === 'px' ? ' px' : '%'); r.setAttribute('aria-valuetext', v + (r.dataset.u === 'px' ? ' px' : '%'));
  applyLook();
  // (the small screen in Settings too, the one look seen while it is dragged)
  const mi = $('setbody').querySelector('.bg-mini'); if (mi) { mi.style.background = bgiOf(S.look); const gh = mi.querySelector('.bg-gh'); if (gh) { gh.style.setProperty('--t', tileOf(S.look)); gh.style.setProperty('--l', S.look.line ? lineOf(S.look) : 'transparent'); } }
});
$('setbody').addEventListener('change', e => {
  if (e.target.matches('.lk-rng[data-k]')) {   // (Look's own: a build's slider let go must not redraw the window under it)
    // (by the keys, a change each press: one step once they stop; let go of by the pointer: now)
    if (performance.now() - lkUpAt > 150) { clearTimeout(lkIdle); lkIdle = setTimeout(() => { if (lkDrag == null) return; if (setmodal.classList.contains('open')) renderSettings(); else { const b = lkDrag; lkDrag = null; if (snapOf() !== b) { S.look.changed = true; pushUndo(b); saveState(); syncUndo(); } } }, 600); return; }
    const b = lkDrag; lkDrag = null; if (b != null && snapOf() !== b) { S.look.changed = true; pushUndo(b); saveState(); syncUndo(); } renderSettings(); return;
  }
  // (a colour left by a press on another button: that click lands first, then the colour)
  if (e.target.matches('.lk-any input, .lk-hex')) { const v = e.target.value.trim(), c = /^#?[0-9a-f]{6}$/i.test(v) ? (v[0] === '#' ? v : '#' + v) : null; if (c) { const k = e.target.dataset.k, go = () => pickColour(k, c); if (setPress) addEventListener('click', () => setTimeout(go), { once: true, capture: true }); else go(); } else if (e.target.matches('.lk-hex')) renderSettings(); return; }   // (any colour: the picker closed on one, or a hex typed; not a colour: as it was)
  const id = e.target.id;
  if (id === 'sGameMerge') {   // (0 to 240 minutes; empty or not a number: as it was)
    delete e.target.dataset.dirty;
    const old = Number.isFinite(feed.gameMerge) ? feed.gameMerge : 30, n = Math.round(Number(e.target.value));
    const v = e.target.value.trim() === '' || !Number.isFinite(n) ? old : Math.max(0, Math.min(240, n));
    e.target.value = v; if (v !== old) { feed.gameMerge = v; send({ t: 'gameMerge', min: v }); }
    return;
  }
  if (id !== 'sGameDays' && id !== 'sWarnDays') return;
  delete e.target.dataset.dirty;
  // (0 to 3650, 0 forever; empty or not a number ("forever" as it shows): as it was. Old null: not set since a damaged
  // settings file, so any number cuts something and asks first)
  const k = id === 'sGameDays' ? 'gameDays' : 'warnDays', old = feed[k], raw = e.target.value.trim(), pend = keepPend[k];
  const v = /^\d+$/.test(raw) ? Math.min(3650, +raw) : pend ? 0 : old;   // (a whole number of days, 0 forever; anything else: as it was, unset too)
  if (v == null) { e.target.value = ''; return; }
  // (switched to days from forever, then nothing or 0 typed: still forever, its field goes)
  if (pend && v === 0) { keepPend[k] = false; setTimeout(() => { if (setmodal.classList.contains('open')) renderSettings(); }, 0); return; }
  e.target.value = pend ? String(v) : keepTxt(old); if (v === old) return;
  // (the field set in place: Settings drawn again here would lose the focus a Tab or click was taking; 0 typed: forever,
  // the field goes, drawn again once this event is done)
  const go = () => { keepPend[k] = false; feed[k] = v; const i = $(id); if (i) i.value = keepTxt(v); if (v === 0) setTimeout(() => { if (setmodal.classList.contains('open')) renderSettings(); }, 0); send(k === 'gameDays' ? { t: 'keep', games: v } : { t: 'keep', warns: v }); };   // (only the one changed)
  if (v === 0 || (old && v > old)) go();   // (forever, or more days: nothing goes)
  else askConfirm('Keep ' + (k === 'gameDays' ? 'sessions' : 'warnings') + ' ' + v + (v === 1 ? ' day?' : ' days?'), (k === 'gameDays' ? 'Sessions' : 'Warnings') + ' older than that go to the bin now, where they can be brought back.', 'Move to the bin', go, false,
    pend ? () => { keepPend[k] = false; if (setmodal.classList.contains('open')) renderSettings(); } : null);   // (no from forever: still forever)
});
// a days field's text: the days, empty while not set (its placeholder says 30)
const keepTxt = d => d ? String(d) : '';
// Keep sessions / warnings: days or forever; the number only for days (0 typed in it: forever too). keepPend: a row just
// switched from forever to days, its number not typed yet (nothing changes, nothing is asked, until it is)
const keepPend = {};
function keepRow(id, k, name, txt) {
  const fv = feed[k] === 0 && !keepPend[k];
  return '<div class="setrow"><div>' + name + '<small>' + txt + '</small></div><span class="setkeep">' +
    (fv ? '' : spinBox('id="' + id + '" data-min="1" data-max="3650" data-idle="800" title="Days"', keepTxt(feed[k]), '30')) +
    '<span class="seg seg3" data-keep="' + k + '"><button data-v="days"' + (fv ? '' : ' class="on"') + '>Days</button><button data-v="forever"' + (fv ? ' class="on"' : '') + '>Forever</button></span></span></div>';
}
// days or forever picked: forever goes at once (nothing is deleted); days from forever shows the empty field, and the
// question about what goes comes once a number is typed (the change above)
$('setbody').addEventListener('click', e => {
  const b = e.target.closest('.setkeep .seg button'); if (!b) return;
  const k = b.parentNode.dataset.keep, fv = b.dataset.v === 'forever', isF = feed[k] === 0 && !keepPend[k];
  if (fv === isF) return;
  if (fv) { if (!keepPend[k]) send(k === 'gameDays' ? { t: 'keep', games: 0 } : { t: 'keep', warns: 0 }); keepPend[k] = false; feed[k] = 0; renderSettings(); return; }
  keepPend[k] = true; renderSettings();
  const i = $(k === 'gameDays' ? 'sGameDays' : 'sWarnDays'); if (i) i.focus();
});
// (a days value put back after Settings redrew under it: left without another key, it still counts; a field switched
// to days and left empty goes back to forever)
$('setbody').addEventListener('focusout', e => {
  const t = e.target; if (t.dataset && t.dataset.dirty) setTimeout(() => { if (t.dataset.dirty) { delete t.dataset.dirty; t.dispatchEvent(new Event('change', { bubbles: true })); } }, 0);
  const k = t.id === 'sGameDays' ? 'gameDays' : t.id === 'sWarnDays' ? 'warnDays' : null;
  if (k && keepPend[k] && !t.value.trim()) setTimeout(() => { const a = document.activeElement, row = t.closest('.setkeep') || $('setbody').querySelector('.setkeep .seg[data-keep="' + k + '"]').parentNode; if (keepPend[k] && a !== t && !cmodal.classList.contains('open') && !(a && a.closest && a.closest('.setkeep') === row)) { keepPend[k] = false; if (setmodal.classList.contains('open')) renderSettings(); } }, 120);
});
$('setbody').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'sGameDays' || e.target.id === 'sWarnDays' || e.target.id === 'sGameMerge')) { e.preventDefault(); const t = e.target; setTimeout(() => t.blur(), 0); } });   // (later: else the same Enter presses Cancel on the question it opened)
$('setbody').addEventListener('input', e => {
  if (e.target.id !== 'sTitle') return;
  S.title = e.target.value.trim() ? e.target.value.slice(0, 60) : undefined; renderTitle(); saveState();
});
$('bannerBtn').onclick = () => hwPress();
// Restart HWiNFO (the button by the views, the banner, the setup screen, Settings): the host restarts it as admin after
// checking it is signed by its maker; the button turns until the host says how it went (the result is a toast)
let restartT = 0, restartOk = false;   // (restartOk: HWiNFO is back, its first numbers are on their way: the button waits for them)
// the banner's, Settings' and the setup screen's button: with no HWiNFO on this PC, its download page (the host knows the address)
function hwPress() {
  if (feed.fake || PHONE || hwIs() !== 0) { restartHwinfo(); return; }
  send({ t: 'getHwinfo' }); toast('HWiNFO\'s download page opens in your browser. Install it, then come back here', false, 8000);
}
function restartHwinfo() {
  const b = $('rstBtn');
  if (feed.fake || b.classList.contains('spin')) { toast(feed.fake ? 'Demo data: there is no HWiNFO to restart' : 'HWiNFO is restarting already'); return; }
  send({ t: 'restartHwinfo' }); hwGoing();
}
// (also when the host started it by itself)
function hwGoing() {
  restartOk = false; const b = $('rstBtn'); b.classList.add('spin'); b.disabled = true; b.title = 'Restarting HWiNFO...'; hwBtns();
  clearTimeout(restartT); restartT = setTimeout(restartDone, 95000);   // the host gives up after 90 s
}
function restartDone(m) {
  if (m && m.code === 0 && !hwBusy()) return;   // (a phone back from its break: nothing was going on, what the last one said stays)
  clearTimeout(restartT);
  if (m && m.code === 0 && !restartOk && !READ.length && hwBusy()) { restartOk = true; restartT = setTimeout(restartDone, 8000); return; }
  restartOk = false;
  SU.said = !m ? '' : m.code === -2 ? 'Windows asked, and the answer was no, so nothing changed. Press again whenever you like.' : typeof m.text === 'string' ? m.text.replace(/[^.?!]$/, '$&.') : '';   // (the setup screen keeps it, the toast goes)
  SU.open = !!m && (m.code === 2 || m.code === 5);   // (its words say HWiNFO is open)
  const b = $('rstBtn'); b.classList.remove('spin'); b.disabled = feed.fake; b.title = 'Restart HWiNFO to get the numbers back'; hwBtns();
}
$('rstBtn').onclick = restartHwinfo;

