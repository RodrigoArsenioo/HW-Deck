// ---------- the host ----------
const agoTxt = s => {
  const m = Math.round(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return s < 60 ? 'less than a minute ago' : m < 60 ? m + ' min ago' : d ? plural(d, 'day') + (h % 24 ? ' ' + (h % 24) + ' h' : '') + ' ago' : h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') + ' ago';
};
// Accurate game fps: how it stands, under its text (nothing while it is off)
// (on and working says nothing more: the row stays two lines; only what needs you shows)
const fpsNote = () => !feed.fps || feed.fpsWait || feed.fpsState === 'on' ? '' : '<small class="' + (feed.fpsState === 'on' ? '' : 'y') + '">' + ({ on: 'On: ' + esc(feed.brand || 'HW Deck') + ' counts the game\'s own frames.', signin: 'Almost: sign out of Windows and back in to finish.',
  denied: 'Windows doesn\'t let this account count frames: turn this off and on to ask again.', failed: 'Couldn\'t start counting frames.' }[feed.fpsState] || '') + '</small>';
// HWiNFO as the host finds it while nothing comes (feed.hw: 0 not on this PC, 1 closed, 2 open), and what the button
// for it says then (the banner's, Settings', the setup screen's); while it works, all of them say so
const hwIs = () => feed.status === 'ok' || (feed.hw !== 0 && feed.hw !== 1) ? 2 : feed.hw;
const hwBusy = () => $('rstBtn').classList.contains('spin');
const hwDo = setup => hwBusy() ? 'Starting HWiNFO...' : hwIs() === 0 ? 'Get HWiNFO' : setup ? 'Set it up for me' : hwIs() === 1 ? 'Start HWiNFO' : 'Restart HWiNFO';
function hwBtns() {
  for (const id of ['bannerBtn', 'sRestart']) { const b = $(id); if (!b) continue; setText(b, hwDo()); b.disabled = hwBusy() || !!feed.fake; b.hidden = PHONE && hwIs() === 0; }   // (a phone opens no page on the PC)
  setupLive();
}
const keepTip = () => feed.keep && feed.keepNote ? ' Keep HWiNFO sharing couldn\'t do it: Settings says why.' : feed.keep || feed.keepCant ? '' : ' Keep HWiNFO sharing in Settings restarts it before that happens.';
// (the banner comes or goes: the view glides to its new place from y0, where its top was)
let banGl = null;
function banGlide(y0) {
  const v = $('view'), sc = $('sections'); sc.style.overflowY = ''; const d = v ? y0 - v.getBoundingClientRect().top : 0; if (Math.abs(d) <= 1) return;
  const cut = d > 0 && !PHONE && sc.scrollHeight <= sc.clientHeight; if (cut) sc.style.overflowY = 'hidden';   // (lower than its place for a moment: no scrollbar for that)
  const at = parseFloat(v.style.translate.split(' ')[1]) || 0;   // (the guide may hold the view a bit higher, guideShift)
  const a = banGl = v.animate([{ translate: '0 ' + (at + d) + 'px' }, { translate: '0 ' + at + 'px' }], { duration: 300, easing: EASE });
  a.onfinish = a.oncancel = () => { if (banGl !== a) return; banGl = null; sc.style.overflowY = ''; };
}
function showFeed() {
  const dot = $('dot'), ban = $('banner'), was = ban.hidden;
  app.classList.toggle('noreadings', !READ.length && !feed.fake);
  if (feed.fake) { dot.className = 'dot fake'; dot.title = 'Demo data: ' + hwCount().toLocaleString('en-US') + ' made-up readings'; ban.hidden = true; }
  else if (feed.status === 'ok') { dot.className = 'dot ok'; dot.title = 'HWiNFO: ' + hwCount().toLocaleString('en-US') + ' readings, last one ' + (feed.age < 2 ? 'just now' : feed.age + ' s ago'); ban.hidden = true; }
  else {
    dot.className = 'dot bad';
    const hw = hwIs(), old = feed.status === 'stale';
    dot.title = hw === 0 ? 'HWiNFO isn\'t on this PC' : hw === 1 ? 'HWiNFO is closed' : old ? 'HWiNFO stopped sending numbers' : 'HWiNFO is open, but isn\'t sharing';
    ban.hidden = !feed.got || (!READ.length && !S.L.cats.length) || (old && feed.woke);   // (woken a moment ago: its next numbers are on their way. And the setup screen says it all when there is nothing yet)
    setText($('bannerTxt'), hw === 0 ? 'HWiNFO isn\'t on this PC, and the numbers come from it.'
      : hwBusy() && hw === 1 ? 'HWiNFO is starting. The numbers come back in a moment.'
      : hw === 1 ? 'HWiNFO is closed, so there are no new numbers.'
      : old ? 'The last numbers from HWiNFO came ' + agoTxt(feed.age) + '.' + (feed.age >= 60 ? ' The free version stops after 12 hours: Restart HWiNFO brings them back.' + keepTip() : '')
      : READ.length ? 'HWiNFO stopped sharing. Restart HWiNFO turns sharing back on, and the numbers come back by themselves.' + keepTip()
      : 'HWiNFO is open, but it isn\'t sharing its readings. Restart HWiNFO turns sharing on.');
  }
  hwBtns();
  // (shown, and taller or shorter than when the view was fitted (its text grew a line, a stall past a minute): fitted
  // again, or the view scrolls until the next resize)
  if (!ban.hidden && ban.hidden === was && ban._fitH && ban.offsetHeight !== ban._fitH) { clearTimeout(fitTimer); fitTimer = setTimeout(() => { if (banGl) banGl.cancel(); refit(); }, 30); }   // (its glide ended first: the fit reads the scroll area's height, which counts it)
  ban._fitH = ban.hidden ? 0 : ban.offsetHeight;
  if (ban.hidden !== was) {   // the banner takes room: fit again at once, eased in (not pushing the view down with the fit a frame later)
    clearTimeout(fitTimer);
    const sees = motionMode() !== 'off' && !document.hidden && !app.classList.contains('boot'), now = S.L.cats.length && $('view'), glide = sees && now && !(drag && drag.started) && !rs; let y0 = 0;
    if (sees) {   // (how it was, for a moment: where the view stood, and a copy of a banner that goes fades there)
      ban.hidden = was; if (glide) { y0 = now.getBoundingClientRect().top; if (banGl) banGl.cancel(); }
      if (!was) { const g = tkLeave(ban); if (g) for (const e of g.querySelectorAll('[id]')) e.removeAttribute('id'); }
      ban.hidden = !was;
    }
    if (now) refit(); else fitTimer = setTimeout(refit, 30);
    if (glide) banGlide(y0);
    if (motionMode() !== 'off' && !ban.hidden) ban.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
  }
}
function onHost(m) {
  if (m.t === 'flush') { flushAll(); return; }
  if (m.t === 'state') {
    feed.fake = !!m.fake; feed.dataDir = m.dataDir || ''; feed.version = m.version || ''; feed.nonClient = m.nonClient !== false; feed.pc = typeof m.pc === 'string' ? m.pc : '';
    feed.brand = typeof m.brand === 'string' && m.brand ? m.brand : 'HW Deck'; feed.updatable = m.updatable !== false; document.title = feed.brand;
    // a build with extras: its cell kinds come with extras.js, the view is drawn again once they are in
    // (a build's extras.js comes after the first drawing: its cells' bodies, a bar or a switch, change their tiles'
    // heights, so those are measured again and a size that fit without them is not the one to start from)
    feed.ext = !!m.ext;
    if (m.ext && !EXT.loaded) { EXT.loaded = true; const sc = document.createElement('script'); sc.src = 'extras.js'; sc.onload = () => { EXT.ready = true; packMemo.clear(); if (!app.classList.contains('boot')) renderView(false); renderStorage(); renderInsp(); bootCheck(); }; document.head.appendChild(sc); }
    S.slots = (m.slots || []).slice(0, 5).map(cleanSlot);
    stateGen = Number.isFinite(m.gen) ? m.gen : 0;
    heldSlots = new Set(Array.isArray(m.held) ? m.held : []);
    while (S.slots.length < 5) S.slots.push(null);
    const st = m.state;
    // (a slot another program held at the start comes in later: the view is linked to it again then, see 'slots'; a
    // missing or damaged one never comes, so only a held one waits)
    slotWanted = st && Number.isInteger(st.active) && st.active >= 0 && st.active < 5 && !S.slots[st.active] && Array.isArray(m.held) && m.held.includes(st.active) ? st.active : null;
    if (st && st.L && Array.isArray(st.L.cats)) { S.L = cleanLayout(st.L); S.active = Number.isInteger(st.active) && st.active >= 0 && st.active < 5 && S.slots[st.active] ? st.active : null; S.edit = st.edit !== false; S.screen = ['tiles', 'overview', 'grid'].includes(st.screen) ? st.screen : 'tiles'; S.motion = st.motion === false ? 'off' : st.motion === 'reduced' ? 'full' : MOTIONS.includes(st.motion) ? st.motion : undefined; S.look = cleanLook(lookUp(st.look)); applyLook(); }
    else { S.L = emptyLayout(); S.active = null; S.edit = true; S.screen = 'tiles'; }   // first run: nothing, edit mode on
    S.gameCalm = !st || st.gameCalm !== false;
    S.calmBg = !!(st && st.calmBg === true);
    S.numSw = st && NSW.some(x => x[0] === st.numSw) ? st.numSw : 'roll';
    S.aSpd = st && SPD.some(x => x[0] === st.aSpd) ? st.aSpd : 'normal';   // (animation speed and the number switch, Customize > Look; Minimal also with the game in the background: off unless switched on)
    S.lookSaved = cleanSaved(st && st.lookSaved); lkFromCheck();   // (your own looks, the Look page's Saved)
    if (st && typeof st.czTab === 'string' && /^[a-z]{1,12}$/.test(st.czTab)) czTab = st.czTab;   // (Customize opens on the tab used last, after a restart too; one not there falls back to Look)
    S.recent = cleanRecent(st && st.recent);   // (the colours picked last, for every colour picker)
    S.savedCols = cleanSavedCols(st && st.savedCols);   // (saved colours, for every colour picker)
    { const f = st && st.listFilt && typeof st.listFilt === 'object' ? st.listFilt : {}; S.listFilt = { g: f.g === true, w: f.w === true }; }
    { const f = st && st.setFold && typeof st.setFold === 'object' ? st.setFold : {}; S.setFold = { look: f.look === true }; }
    // (a view that came in late, state.json held at the start: the readings are known already, so its cells are linked
    // by sensor name here, as a Load does)
    if (READ.length) { const n = relinkByName(); if (ynFixAll()) saveState(); if (n) toast('Re-linked ' + plural(n, 'cell') + ' by sensor name', false, 0, true); }
    applyMotion();
    if (st && Array.isArray(st.pins)) { DR.L.pinned = st.pins[0] === true; DR.R.pinned = st.pins[1] === true; }
    // (placed only when its swap button put it there, a flag of its own, so a side saved every time doesn't read as
    // placed and keep it on the right over what is selected)
    if (st && Array.isArray(st.sides)) { DR.L.side = st.sides[0] === 'r' ? 'r' : 'l'; DR.R.placed = st.rPlaced === true; DR.R.side = st.sides[1] === 'l' ? 'l' : 'r'; if (DR.R.placed && DR.L.side === DR.R.side) DR.R.side = DR.L.side === 'l' ? 'r' : 'l'; }
    S.title = st && typeof st.title === 'string' && st.title.trim() ? st.title.slice(0, 60) : undefined; S.clock = !st || st.clock !== false;
    S.hide = cleanHide(st && st.hide); hideSets();
    feed.noStarter = !!m.noStarter; S.starterSeen = !!(st && st.starter === true); S.starterNoted = !!(st && st.starterNoted === true); S.guideDue = !!(st && st.guide === true) && !m.noStarter && !m.ext; S.guideRead = st && Array.isArray(st.guideRead) ? st.guideRead.filter(x => typeof x === 'string') : []; feed.stateIn = !m.stateHeld;
    for (const f of XP.load) f(st, m);   // (a build's own parts: what they keep in the view)
    // (a new user: the view came with nothing in it. A view set aside as unreadable, or one emptied later, is not)
    feed.starterFresh = !m.stateBad && !(st && st.L && Array.isArray(st.L.cats) && st.L.cats.length);
    if (S.clock && app.classList.contains('pre')) setText($('clock'), hhmmss(Date.now() / 1000));   // (its room from the first drawing on; the first second sets it)
    renderTitle(); $('rstBtn').disabled = feed.fake; if (feed.fake) $('rstBtn').title = 'Demo data: there is no HWiNFO to restart';
    undoStack = []; redoStack = []; keyStep.t = 0; sel = null; selCat = null; preview = null; if (dragPt) dragPt.before = null;   // (a point held takes no step from the view it was in)
    app.classList.toggle('editing', S.edit); $('editBtn').classList.toggle('on', S.edit); $('editBtn').setAttribute('aria-pressed', S.edit);
    for (const b of document.querySelectorAll('#screens button[data-s]')) b.classList.toggle('active', b.dataset.s === S.screen);
    placeTabInd(true); app.classList.remove('pre');
    lastSub = ''; subscribe(); enterNext = true; if (!app.classList.contains('boot')) renderView(false); renderStorage(); renderInsp(); syncUndo(); syncSaves();   // (at a start, bootCheck builds the view once)
    starterCheck(); guideSoon();   // (a guide a quit cut short)
    if (!PHONE) send({ t: 'phones' });   // (Settings' Phones)
  } else if (m.t === 'updDone') {   // (Settings' check now: how it went)
    feed.updBusy = false; clearTimeout(feed.updT);
    toast(m.ok ? (m.latest && verNewer(m.latest, feed.version) ? 'HW Deck ' + m.latest + ' is out' : 'HW Deck is up to date') : m.why === 'test' ? 'Test copy: no update check' : m.why === 'off' ? 'Update checks are Off' : m.why === 'answer' ? 'GitHub gave no version: try again in a while' : 'Couldn\'t reach GitHub', false);
    if (setmodal.classList.contains('open')) renderSettings();
  } else if (m.t === 'settings') {
    feed.autostart = !!m.autostart; feed.hwinfo = m.hwinfo || null; feed.keepBusy = !!m.keepBusy; if (m.keepDone) feed.keepWait = false; if (!feed.keepBusy && !feed.keepWait) feed.keep = !!m.keep; const kp0 = feed.keepSig; feed.keepNote = typeof m.keepNote === 'string' ? m.keepNote : ''; feed.keepCant = !!m.keepCant; feed.keepSig = [feed.keep, feed.keepNote, feed.keepCant].join('|'); if (kp0 !== feed.keepSig && document.querySelector('#view.setup')) renderView(false);   // (the setup screen speaks of the switch)
   
    feed.fpsBusy = !!m.fpsBusy; if (m.fpsDone) feed.fpsWait = false; if (!feed.fpsBusy && !feed.fpsWait) feed.fps = !!m.fps; feed.fpsState = typeof m.fpsState === 'string' ? m.fpsState : 'off'; feed.updates = m.updates !== false; feed.latest = m.latest || null; feed.canUpdate = !!m.canUpdate; syncUpd();
    feed.estNote = Math.max(0, +m.estNote || 0); feed.notesSeen = typeof m.notesSeen === 'string' ? m.notesSeen : null; estCheck();
    const wd0 = feed.warnDays;
    feed.gameDays = Number.isFinite(m.gameDays) ? m.gameDays : null; feed.warnDays = Number.isFinite(m.warnDays) ? m.warnDays : null;   // (0: kept forever; null: not set since a damaged settings file. Neither cuts anything)
    feed.gameMerge = Number.isFinite(m.gameMerge) ? m.gameMerge : 30;
    if ($('wmodal').classList.contains('open') && feed.warnDays !== wd0) send({ t: 'alerts' });   // (its days changed: what it keeps)
    // (only when something it shows changed: the host's echo of a switch just clicked would cut its slide)
    if (setmodal.classList.contains('open') && setSigOf() !== feed.setSig) renderSettings();
  } else if (m.t === 'catalog') {
    const sameKeys = READ.length === m.readings.length && m.readings.every((x, i) => READ[i].key === x[2]);
    setCatalog(m);
    if (ynFixAll()) saveState();   // (old Yes/No lines that could never warn, now that the readings are known)
    feed.bnIn = Array.isArray(m.bneck) ? m.bneck : [null, null, 0];
    feed.c12keys = Array.isArray(m.c12) && m.c12.length >= 2 ? m.c12 : null;
    feed.zero = new Set(Array.isArray(m.zero) ? m.zero : []);   // (HWiNFO readings only ever at 0: hidden from Storage by default)
    lastSub = ''; subscribe();
    // the same readings with new names (a rename in HWiNFO): no rebuild under someone typing in a field
    const typing = dselOpen || (document.activeElement && document.activeElement.closest && document.activeElement.closest('#insp input, #insp select, #insp textarea, .cn-in'));   // (and a list open: its menu)
    if (sameKeys && typing) { for (const [cid, r] of E) { const c = S.L.cells[cid], n = r.root.querySelector('.tn > span, .nm > span, .gname > span'); if (c && n) { setText(n, nameIn(cid)); if (n.title) n.title = nameIn(cid); } } renderStorage(); }
    else if (typing) { if (!app.classList.contains('boot')) { flipNext = flipNext || 'live'; renderView(false); } renderStorage(); if (document.activeElement.closest('#insp') || dselOpen) inspCatLater = true; else renderInsp(); }   // (the rename box in the view: the settings now, nothing of theirs is being typed; new readings: the settings wait for the field or list to be left)
    else { if (!app.classList.contains('boot')) { flipNext = flipNext || 'live'; renderView(false); } renderStorage(); renderInsp(); }   // (a reading gone or back: its neighbours glide; at a start, bootCheck builds the view once)
    if (GZ.on && !(document.activeElement && document.activeElement.matches('#gcz .gz-name'))) renderGz();
    if (dselOpen && dselOpen.sp) spLists(dselOpen, false);   // (an open picker: its readings again; a name being typed stays: only the readings list is new)
    showFeed();
    feed.catAt = performance.now(); if (READ.length && !feed.catFirst) feed.catFirst = feed.catAt;
    starterCheck();   // (a new user's readings came: Starter now)
    boot.cat = true; bootCheck();
  } else if (m.t === 'lastval') {
    const goneNow = () => Object.values(S.L.cells).filter(c => isMissing(c)).map(c => c.key + (isPause(c) ? '' : ':' + missingTxt(c))).join('\n'), g0 = goneNow();   // (what each says too: never shared, or not for 7 days)
    LASTV.clear(); for (const k in (m.at || {})) LASTV.set(k, +m.at[k] || 0); lastvSince = +m.since || 0;
    if (goneNow() !== g0 && !app.classList.contains('boot')) { if (S.edit) { flipNext = flipNext || 'live'; redrawView(); } if (sel && S.L.cells[sel] && isMissing(S.L.cells[sel])) renderInsp(); }   // (Re-link comes or goes: the tiles and its panel again)
  } else if (m.t === 'spark') {
    for (const k in m.keys) ringFill(k, m.ts, m.keys[k]);
    if (m.ts - nowTs > 2) { if (lastTick && m.ts - lastTick > 2) resetSeen(); nowTs = m.ts; catchUp = true; }   // (only after a gap, a show from the tray: else the second moves at its tick, with its values)
    if (curveWait && m.keys[curveWait.src]) {
      const c = S.L.cells[curveWait.cid], s2 = series(curveWait.src, 30).filter(x => isFinite(x)), src = BYKEY.get(curveWait.src);
      if (c && c.curve && c.curve.src === curveWait.src && s2.length) { c.curve.pts = startCurve(BYKEY.get(c.key), { v: s2[s2.length - 1], unit: src ? src.unit : '' }); saveState(); if (sel === curveWait.cid) renderInsp(); }
      curveWait = null;
    }
    if (TK.on) tkPerfSoon(); updateView(true, true, true);   // (the second is judged at its tick, as the host does)
    catchUp = false;
  } else if (m.t === 'tick') {
    const was = feed.status, first = !feed.got, hw0 = feed.hw; feed.hw = Number.isFinite(m.hw) ? m.hw : 2; feed.woke = !!m.woke;
    sightPre = readSight();   // (before this second writes anything: its layout read once)
    const vlPre = S.edit && drawerOpen('L') ? { top: $('vlist').scrollTop, h: $('vlist').clientHeight } : null;   // (Storage's too)
    const calmWas = motionMode();
    if (feed.game && !m.game) feed.lgWait = performance.now();   // (a game ended: its summary is a moment away)
    feed.status = m.status; feed.age = m.age; feed.got = true; feed.game = m.game; feed.front = m.front; feed.gameSince = m.gameSince; feed.pm = !!m.pm;
    feed.rec = Array.isArray(m.rec) ? m.rec.filter(x => Array.isArray(x) && x.length >= 2) : [];   // your own sessions running: [start, name]
    if (motionMode() !== calmWas) { applyMotion(); calmSettle(); if (setmodal.classList.contains('open')) renderSettings(); }   // a game came to the front or left it (in place, no rebuild)
    feed.c12 = Array.isArray(m.c12) ? m.c12 : null;
    feed.gameGap = Number.isFinite(m.gameGap) ? m.gameGap : 0;   // (the session's breaks: not play)
    feed.gs = m.gs && typeof m.gs === 'object' ? m.gs : null;   // this game session's min, average, max of the game's own readings
    feed.sf = Array.isArray(m.sf) ? m.sf : null;   // this game session's average fps and 1% low so far
    feed.bnl = m.bnl;   // the bottleneck's call this second, game or not
    for (const f of XP.tick) f(m);   // (a build's own parts: their part of the second)
    if (m.net) { const was = feed.net; feed.net = m.net; if (was && (was.on !== m.net.on || was.every !== m.net.every) && setmodal.classList.contains('open')) renderSettings(); }   // (the internet: a change in the popup shows in Settings)
    feed.bnb = +m.bnb || 0;   // (a game in front whose frames aren't counted: 1 only vsync caps show, 2 none)
    if (lastTick && m.ts - lastTick > 2) resetSeen();   // seconds we didn't see (hidden): holds and episodes start again
    // as the log: HWiNFO not sharing for 10 s ends every hold and episode (its Mark); a shorter stall's seconds don't
    // count as calm ones (the log counts calm seconds, the page their times: moved on by the stall)
    if (m.status !== 'ok') { if (!notOkAt) notOkAt = m.ts; if (!notOkMarked && m.ts - notOkAt >= 10) { notOkMarked = true; for (const k in holdSince) delete holdSince[k]; for (const k in cellEp) delete cellEp[k]; c12Since = 0; c12Ep.on = false; c12Ep.calm = 0; } }
    else if (notOkAt) { const gap = m.ts - notOkAt; for (const k in cellEp) if (cellEp[k].calmTs) cellEp[k].calmTs += gap; if (c12Ep.calm) c12Ep.calm += gap; notOkAt = 0; notOkMarked = false; }
    if (lastTick && m.ts < lastTick - 1) {   // the clock set back (a time sync): a hold or a calm spell keeps the time it has run
      const d = m.ts - lastTick;
      for (const k in holdSince) holdSince[k] += d;
      for (const k in cellEp) if (cellEp[k].calmTs) cellEp[k].calmTs += d;
      if (c12Since) c12Since += d; if (c12Ep.calm) c12Ep.calm += d; if (notOkAt) notOkAt += d; if (feed.liveAt) feed.liveAt += d;
    }
    const sameSec = m.ts === lastTick;   // (a forced tick repeats the second: drawn, not judged again, as on the host)
    nowTs = lastTick = m.ts;
    if (!sameSec) stepPins();
    if (S.clock) setText($('clock'), hhmmss(m.ts));
    for (let j = 0; j < m.i.length; j++) { const r = READ[m.i[j]]; if (!r) continue; r.v = m.v[j]; r.at = m.ts; if (m.mn[j] != null) { r.mn = m.mn[j]; r.mx = m.mx[j]; r.av = m.av[j]; } }
    const live = m.status === 'ok';
    for (const k of cellKeys()) { const r = BYKEY.get(k); ringPut(k, m.ts, live && r ? r.v : null); }
    if (restartOk && m.status === 'ok') restartDone();
    if (m.hwGo && !hwBusy()) hwGoing();   // (the host started it by itself after a sign in, or another page asked)
    showFeed(); showGame();
    if ((hw0 === 0) !== (feed.hw === 0) && setmodal.classList.contains('open') && !czOn) renderSettings();   // (HWiNFO came onto this PC, or went: its line there says so)
    if ((first || was !== m.status || (m.status !== 'ok' && hw0 !== feed.hw)) && (!READ.length || !S.L.cats.length) && !(suOn() && suWant())) renderView(false);   // (the setup screen changes in place)
    if (!drag || !drag.started) { updateView(false, sameSec, true); tickInsp(); if (!dragPt && drawerOpen('L')) drawRows(vlPre); }
    if (!sameSec) judgeRest(!drag || !drag.started);   // (the cells not drawn, or all of them under a drag: judged each second as the host does)
    if (dselOpen && dselOpen.sp) spVals();
    if (app.classList.contains('boot')) { if (!boot.tick && m.status !== 'ok') boot.cat = boot.x = true; boot.tick = true; bootCheck(m.status !== 'ok' && !READ.length); }   // (no HWiNFO: nothing more to wait for)
    if (modalCid) { refreshModal(); if (bigRange !== '15m' && !modalOwn && Date.now() - histAsked > 60000) askHist(); }
    if (HP.shown) { if ((HP.ext ? prevBlocked(HP.el) : anyModalOpen()) || !cellAt(HP.cid)) hidePrev(); else { fillPrev(); if (!HP.rev0) drawPrev(); } }
  } else if (XP.msg[m.t]) XP.msg[m.t](m);   // (a build's own parts' messages)
  else if (m.t === 'hist' && !wxTake(m) && !tkHistTake(m)) {   // (a warning row's chart asked for it: only it, unless the cell popup asked for the same)
    { const c0 = modalCid != null && cellAt(modalCid); if (!c0 || m.range !== bigRange || m.key !== histKey(c0)) return; }   // (for a range or cell no longer shown: dropped)
    const again = bigHist && bigHist.key === m.key && bigHist.range === m.range;   // (the same graph a minute on: no new draw-in, one under way goes on)
    bigHist = m;
    if (modalCid && histReady()) { if (!again && !modalOwn) { bigRevMs = 450; bigRev0 = motionOn() ? performance.now() : 0; } refreshModal(); if (bigRev0 && !again) bigLoop(); }
  } else if (m.t === 'alerts') { if (wmodal.classList.contains('open')) { wSeenNow(); renderWarnings(m.log); } else if (wPeek) wPeekRead(m.log); }   // (one that comes in after a close isn't drawn)
  else if (m.t === 'gamesBin') gbRender(m.log);
  else if (m.t === 'alertsBin') wbRender(m.log);
  else if (m.t === 'lastGame') { feed.lg = m.s || null; if (feed.lgWait) { feed.lgWait = 0; if (feed.got) updateView(true, true); } }   // (the last game session, for the Game cells while no game runs; one that just ended is drawn at once)
  else if (m.t === 'games') { if (gmodal.classList.contains('open')) renderGames(m.log, $('glist').querySelector('.gx-sess') ? gxOpen() : undefined); }   // (an edit: what was open stays open; one after a close isn't kept)
  else if (m.t === 'dragEnd') dimDragEnd(!!m.moved);
  else if (m.t === 'toast') {
    // (a move that moved nothing, or failed: its undo step goes, if nothing came after it)
    if (m.moved === 0 && pkStep && undoStack[undoStack.length - 1] === pkStep) { undoStack.pop(); syncUndo(); }
    if (m.moved !== undefined) pkStep = null;
    if (Array.isArray(m.gone) && m.gone.length) pkForget(m.gone);   // (rows deleted permanently)
    if (!(m.hw && suOn() && !topModal())) toast(m.text, !!m.undo, m.ms);   // (why HWiNFO didn't come: the setup screen says it by its button, once is enough)
  }   // (undo: a step on the undo stack, a Restore's)
  else if (m.t === 'saveView') saveState();
  else if (m.t === 'gameNow') gxLive(m.s);
  else if (m.t === 'winMax') feed.winMax = !!m.max;   // (the view's file was set aside: the one shown is written)
  else if (m.t === 'zero') { feed.zero = new Set(Array.isArray(m.keys) ? m.keys : []); renderStorage(); if (dselOpen && dselOpen.sp) spLists(dselOpen, false); }
  // the window just came up (from the tray, a cold start, or minimized): what was measured while it was hidden came
  // out short (a Smart Life tile without its bar), so every tile is measured again on screen
  else if (m.t === 'shown') { if (drawnHidden) { drawnHidden = false; requestAnimationFrame(() => remeasureSoon(0, false)); } }
  else if (m.t === 'restarted') restartDone(m);
  else if (typeof m.t === 'string' && m.t.startsWith('x.')) {
    if (EXT.msg) EXT.msg(m);
    // the first of each of a build's own messages fills its cells' bodies (a bar, a switch): their tiles are measured
    // again, or a cold start keeps the heights they had empty
    // (a build names the message that fills its bodies, EXT.bootMsg, and the ones that fill none, EXT.quiet: the view
    // comes in on the first, measured once)
    if (!xSeen.has(m.t) && !(EXT.quiet && EXT.quiet.includes(m.t))) { xSeen.add(m.t); remeasureSoon(null, true); }
    if (!boot.x && (!EXT.bootMsg || m.t === EXT.bootMsg)) { boot.x = true; bootCheck(); }
  }
  else if (m.t === 'slots') {   // (slots that another program held at the start, free now: the view stays as it is)
    const sent = Object.keys(m.slots || {}).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < 5);
    const sl = S.slots.slice(); for (const i of sent) sl[i] = cleanSlot(m.slots[i]);   // (only the ones sent)
    // (the loaded slot back other than the page had it, a save the host refused: the view is no longer that slot, so
    // Ctrl+S can't go over a layout never seen)
    // (and every undo step linked to a slot that came back different: an undo can't link the view back to it either)
    const same = (a, b) => !!a && !!b && a.name === b.name && layoutSig(cleanLayout(a.layout)) === layoutSig(b.layout);   // (b was cleaned as it came in)
    const changed = new Set(); for (const i of sent) if (S.slots[i] && !same(S.slots[i], sl[i])) changed.add(i);
    if (changed.size) {
      undoUnslot(a => changed.has(a));
      if (changed.has(S.active)) { S.active = null; saveState(); }
    }
    for (const k of sent) heldSlots.delete(k);
    S.slots = sl;
    if (slotWanted != null && sent.includes(slotWanted) && sl[slotWanted] && S.active == null) {   // (the slot the view was linked to, held at the start)
      // (its undo steps since the start are that view's too: no Load, Clear, Save or Import came between, or slotWanted would be gone)
      const w = slotWanted;
      undoMap(js => { const o = JSON.parse(js); if (o.active != null || o.host) return js; o.active = w; return JSON.stringify(o); });
      S.active = w; saveState();
    }
    if (slotWanted != null && sent.includes(slotWanted)) slotWanted = null;
    syncSaves(); renderSaves();
  }
  else if (m.t === 'imported') {
    const d = cleanSlot(m.data && typeof m.data === 'object' && m.data.hwdeck && m.data.slot ? m.data.slot : m.data), i = m.slot;   // (the app's file, or a bare slot)
    if (!d || !(i >= 0 && i < 5)) { toast('That file is not an HW Deck layout'); return; }
    if (!d.name) d.name = 'Imported';
    S.slots[i] = d; saveSlot(i); if (slotWanted === i) slotWanted = null;
    if (S.active === i) { S.active = null; saveState(); }   // (the view is no longer what that slot holds: Ctrl+S won't put it over the import)
    // (nor can an undo step make the view that slot again)
    undoUnslot(a => a === i);
    syncSaves(); renderSaves();
    toast('Imported into ' + slotName(i) + ': load it to use it');
  }
}
if (host) { app.classList.add('boot'); bootArm(); host.addEventListener('message', e => onHost(e.data)); send({ t: 'ready' }); }
else { app.classList.remove('pre'); feed.got = true; renderView(true); renderInsp(); syncUndo(); showFeed(); }   // opened outside the app: the empty first-run view
document.fonts && document.fonts.ready.then(() => placeTabInd(true));
