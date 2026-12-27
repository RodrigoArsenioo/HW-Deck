// the view drawn again and saved after a change, and undo / redo
let viewLater = false;
function redrawView() { if (drag || rs) { viewLater = true; return; } renderView(false); }
let saveT = 0;
// cells gone from the view: their hold and episode end when the view is saved, as the host's do when it gets the save
function dropGone() {
  // (and a cell left with no line or curve, as the host's SetLayout drops its rule: src/Alerts.cs, the cells loop)
  const ruled = c => !!c && !!c.key && !c.pred && !isBneck(c) && (!!(c.gates && (c.gates.mode === 'y' || c.gates.mode === 'yr')) || !!c.curve);
  for (const k in cellEp) if (!ruled(S.L.cells[k])) delete cellEp[k];
  for (const k in holdSince) if (!ruled(S.L.cells[k])) delete holdSince[k];
  if (!Object.values(S.L.cells).some(c => c && c.key === 'hwdeck.0/12v')) { c12Since = 0; c12Ep.on = false; c12Ep.calm = 0; }   // (no connector cell left: its pin episode ends)
}
function saveState() { clearTimeout(saveT); saveT = setTimeout(saveNow, 300); }
function saveNow() { clearTimeout(saveT); saveT = 0; dropGone(); if (LINKED) { phoneSave(); return; } send({ t: 'save', file: 'state', gen: stateGen, data: Object.assign({ v: 1, L: S.L, active: S.active, edit: S.edit, screen: S.screen, motion: S.motion, gameCalm: S.gameCalm !== false, calmBg: !!S.calmBg, aSpd: S.aSpd && S.aSpd !== 'normal' ? S.aSpd : undefined, numSw: S.numSw && S.numSw !== 'roll' ? S.numSw : undefined, pins: [DR.L.pinned, DR.R.pinned], sides: [DR.L.side, DR.R.side], rPlaced: DR.R.placed || undefined, title: S.title, clock: S.clock, look: lookPlain() ? undefined : S.look, lookSaved: S.lookSaved.length ? S.lookSaved : undefined, hide: S.hide, listFilt: S.listFilt.g || S.listFilt.w ? { g: S.listFilt.g, w: S.listFilt.w } : undefined, setFold: S.setFold.look ? { look: S.setFold.look } : undefined, starter: S.starterSeen === true || undefined, starterNoted: S.starterNoted === true || undefined, guide: S.guideDue === true || undefined, guideRead: S.guideRead && S.guideRead.length ? S.guideRead : undefined, czTab: czTab !== 'look' ? czTab : undefined, recent: S.recent.length ? S.recent : undefined, savedCols: S.savedCols.length ? S.savedCols : undefined }, ...XP.save.map(f => f())) }); }
// (a change in the last moments before a quit must not be lost with its save still waiting: the host asks
// for this before it quits, when Windows ends the session and when the PC goes to sleep: every waiting save goes now)
function flushAll() { try { if (nudge) flushNudge(); lkFlush(); for (const t of CZ_EXT) if (t.flush) t.flush(); } catch (e) { } if (saveT) saveNow(); send({ t: 'flushed' }); }
function saveSlot(i) { send({ t: 'save', file: 'slots/slot' + (i + 1), gen: stateGen, data: S.slots[i] }); }
// undo steps hold the layout and which slot it came from, so Clear then Undo is exactly where you were
let undoStack = [], redoStack = [];
// every undo and redo step (and a drag's starting point) through f: a slot's link taken out of them, or put in
function undoMap(f) { undoStack = undoStack.map(f); redoStack = redoStack.map(f); if (dragPt && dragPt.before) dragPt.before = f(dragPt.before); }
// the link to the slots has(n) picks taken out of every step: an undo can't make the view one of them again
function undoUnslot(has) { undoMap(js => { const o = JSON.parse(js); if (!has(o.active)) return js; o.active = null; return JSON.stringify(o); }); }
// (Customize: on show or not, its tab, how deep the history was when it opened, the steps it undid; a build's tabs)
let czOn = false, czTab = 'look', czBase = 0, czRedoN = 0, czPickWas = null, czScrollKey = null;
const CZ_EXT = [];
// (each step also remembers the view it was made in and what was selected: undo and redo go back there and select it
// again, so what they change is seen)
const stepMeta = new Map();
const snapOf = () => {   // (the look too: a colour, a palette, the cards undo like any change)
  const s = JSON.stringify({ L: S.L, active: S.active, look: S.look });
  stepMeta.delete(s); stepMeta.set(s, { screen: S.screen, sel, selCat }); if (stepMeta.size > 24) stepMeta.delete(stepMeta.keys().next().value);
  return s;
};
const atStep = (s, at) => at && typeof s === 'string' && s.startsWith('{"L":') && s.endsWith('}') ? s.slice(0, -1) + ',"__at":' + JSON.stringify(at) + '}' : s;
const stepAt = e => { const i = typeof e === 'string' ? e.lastIndexOf(',"__at":{') : -1; if (i < 0) return null; try { return JSON.parse(e.slice(i + 8, -1)); } catch (x) { return null; } };
const bareStep = e => { const i = typeof e === 'string' ? e.lastIndexOf(',"__at":{') : -1; return i < 0 ? e : e.slice(0, i) + '}'; };
function goAt(at) {
  if (!at) return;
  if (S.edit) { sel = at.sel && S.L.cells[at.sel] ? at.sel : null; selCat = !sel && at.selCat && S.L.cats.some(c => c.id === at.selCat) ? at.selCat : null; }
  if (at.screen && at.screen !== S.screen && VIEWS.includes(at.screen)) showScreen(at.screen);   // (out of edit mode too: the title bar's Undo can change a view out of sight)
}
// folding a category is how you look at it, not a change: undo keeps the folds as they are
function restore(json) {
  const o = JSON.parse(json), was = new Map(S.L.cats.map(c => [c.id, c.collapsed]));
  S.L = o.L; S.active = Number.isInteger(o.active) && S.slots[o.active] ? o.active : null;
  if (o.look) { S.look = cleanLook(o.look); lkFromCheck(); applyLook(); if (setmodal.classList.contains('open')) renderSettings(); }
  for (const c of S.L.cats) if (was.has(c.id)) c.collapsed = was.get(c.id);
}
let undoSeq = 0;   // (counts every step: the stack's length stops changing at its cap)
// (each step keeps the size the view was fitted at then: undo and redo put that very size back, fitPin)
// (the size a step had goes back only when the view, the text size asked for and the room are as they were when the
// step was taken: a stricter pin, fitted size only, came back at other sizes after a resize or a second draw)
const fitOf = new Map(); let fitPin = null, fitOkNow = true;
// (fitWas: a handle let go after the view was fitted while it was held, see liveFit: the step back keeps the size the
// view had before it was held, not the one on screen now)
let fitWas = null;
const fitNow = () => fitWas || ({ fs: rootFs(0), ok: fitOkNow, w: sectionsEl.clientWidth, h: sectionsEl.clientHeight, screen: S.screen, target: cssScale() });
function fitKeep(st, s) { st.push(s); fitOf.set(s, fitNow()); if (fitOf.size > 400) fitOf.delete(fitOf.keys().next().value); }
function pushUndo(before) { fitKeep(undoStack, atStep(before, stepMeta.get(before))); undoSeq++; if (undoStack.length > 80) { undoStack.shift(); czBase = Math.max(0, czBase - 1); } redoStack = []; czRedoN = 0; toastStale(); }
function snap() { pushUndo(snapOf()); }
// a change that changes nothing (Alt+arrow at the end of a list) leaves no undo step
function mutate(fn, msg) { if (nudge) flushNudge(); const before = snapOf(); fn(); tidyViews(S.L); if (snapOf() === before) { syncUndo(); renderInsp(); return; } pushUndo(before); flipNext = true; afterChange(); if (msg) toast(msg, true); }
// every tile measured again (a build's cells got their bodies): once things settle, never under a drag
const xSeen = new Set(); let rmT = 0, rmGlide = false;
let entEnd = 0;   // (when the entrance under way ends: a remeasure waits for it, not cutting the wave mid-way)
function remeasureSoon(ms, glide) { clearTimeout(rmT); if (glide !== undefined) rmGlide = glide; rmT = setTimeout(() => { if ((drag && drag.started) || rs) { remeasureSoon(); return; } const w = entEnd - performance.now(); if (w > 0) { remeasureSoon(w + 20); return; } packMemo.clear(); if (rmGlide) flipNext = flipNext || 'live'; rmGlide = false; renderView(false); }, ms == null ? 400 : ms); }   // (glide: a build's first data moves what is there; back from the tray: one cut)
// a start: the view stays out of sight until what it shows is in (the readings, their values, a build's extras.js and
// its first data), then it is measured and comes in (no placeholders that jump once they fill in). In the tray the
// page gets none of it, so this waits for the window to open; whatever is still missing 2.5 s after the page shows,
// it comes in anyway
const boot = { cat: false, tick: false, x: false, t: 0 };
// (the first second comes before the page has said which readings it shows, so it has none of their values: the view came
// in with dashes and was fitted to them)
const bootVals = () => { if (feed.status !== 'ok') return true; const ks = cellKeys().filter(k => BYKEY.has(k)); return !ks.length || ks.some(k => BYKEY.get(k).at); };
function bootCheck(force) {
  if (!app.classList.contains('boot')) return;
  if (!force && !(boot.cat && boot.tick && bootVals() && (!feed.ext || (EXT.ready && boot.x)))) return;
  clearTimeout(boot.t); clearTimeout(rmT); app.classList.remove('boot', 'pre'); packMemo.clear(); renderView(true);   // (the boot draw measures the filled bodies: no remeasure after it)
}
function bootArm() { if (app.classList.contains('boot') && !document.hidden && !boot.t) boot.t = setTimeout(() => bootCheck(true), 2500); }
document.addEventListener('visibilitychange', bootArm);
let onLayout = null;   // (the sessions popup: Customize and the open sessions drawn again)
function afterChange() { preview = null; tidyViews(S.L); fixSel(); if (relinkFor && !S.L.cells[relinkFor]) endRelink(true); saveState(); subscribe(); renderView(false); renderStorage(); renderInsp(); syncUndo(); syncSaves(); if (onLayout) onLayout(); }
// (a step the host does, a Restore in Settings: undone and redone by the host, its log, not the layout)
const hostStep = e => { if (e[2] !== 'h') return null; try { const o = JSON.parse(e); return o.host ? o : null; } catch (x) { return null; } };
function undo() { if (nudge) flushNudge(); keyStep.t = 0; if (!undoStack.length) return; retireToastUndo(); const e = undoStack.pop(), h = hostStep(e); if (h) { redoStack.push(JSON.stringify({ host: h.redo, redo: h.host, cz: h.cz })); send(typeof h.host === 'string' ? { t: h.host } : h.host); if (h.cz) czStepped(h.cz, h.host); syncUndo(); return; } const at = stepAt(e); fitKeep(redoStack, atStep(snapOf(), at)); fitPin = fitOf.get(e) || null; restore(e); fixSel(); goAt(at); flipNext = true; afterChange(); }   // (it glides back the way it went)
function redo() { if (nudge) flushNudge(); keyStep.t = 0; if (!redoStack.length) return; retireToastUndo(); const e = redoStack.pop(), h = hostStep(e); if (h) { undoStack.push(JSON.stringify({ host: h.redo, redo: h.host, cz: h.cz })); undoSeq++; send(typeof h.host === 'string' ? { t: h.host } : h.host); if (h.cz) czStepped(h.cz, h.host); syncUndo(); return; } const at = stepAt(e); fitKeep(undoStack, atStep(snapOf(), at)); fitPin = fitOf.get(e) || null; restore(e); fixSel(); goAt(at); flipNext = true; afterChange(); }
function syncUndo() { $('undo').disabled = $('undoE').disabled = !undoStack.length; $('redo').disabled = $('redoE').disabled = !redoStack.length; czSync(); }   // (the title bar's and the editing strip's)
function fixSel() { if (sel && !S.L.cells[sel]) sel = null; if (selCat && !S.L.cats.some(c => c.id === selCat)) selCat = null; }
const layoutSig = L => JSON.stringify(L, (k, v) => k === 'collapsed' ? undefined : v);
// (the slot as the view would be after the same Yes/No line fix, so that fix alone isn't a change)
const ynFixed = L => { if (!L || !L.cells || !Object.values(L.cells).some(c => c.key && isYN(BYKEY.get(c.key)))) return L; const C = clone(L); for (const id in C.cells) { const c = C.cells[id]; if (c.key && isYN(BYKEY.get(c.key))) ynFixLines(c.gates); } return C; };
const isDirty = () => S.active != null && layoutSig(ynFixed(S.L)) !== layoutSig(ynFixed(S.slots[S.active] ? S.slots[S.active].layout : emptyLayout()));   // (both sides: a line typed past it too)
function inView() { const set = new Set(); for (const c of Object.values(S.L.cells)) if (c.key) set.add(c.key); return set; }
const catOf = cid => S.L.cats.find(c => c.cells.includes(cid));
const slotName = i => S.slots[i] ? (S.slots[i].name || 'Slot ' + (i + 1)) : 'Slot ' + (i + 1);
function syncSaves() {
  const d = isDirty();
  $('saveDot').classList.toggle('on', d); { const md = $('moreDot'); if (md) md.classList.toggle('on', d); }   // (unsaved changes: the dot on Save)
  $('savesBtn').title = 'Saves' + (S.active != null ? ': ' + slotName(S.active) : '');
  $('qsaveBtn').title = (S.active != null ? 'Save to ' + slotName(S.active) + (d ? ', unsaved changes' : '') : 'Save to a free slot') + ', Ctrl+S';
  if ($('smodal').classList.contains('open')) renderSaves();
}

