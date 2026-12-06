// ---- recent colours:
// the colours picked last, newest first, kept with the view's state (state.json, `recent`). One list for every colour
// picker: the Look's colour editor shows it under its tones, and a build's own pickers read and add to it (HW
// Dashboard: the case lights). Not part of an undo step: a colour taken back was still used ----
const RECENT_N = 8;
const cleanRecent = a => Array.isArray(a) ? [...new Set(a.filter(isHex).map(c => c.toLowerCase()))].slice(0, RECENT_N) : [];
// (keep: picked from the list itself, which then stays in its order under the pointer)
function recentAdd(c, keep) {
  if (!isHex(c)) return; c = c.toLowerCase();
  if (S.recent[0] === c || (keep && S.recent.includes(c))) return;
  S.recent = [c].concat(S.recent.filter(x => x !== c)).slice(0, RECENT_N); saveState();
}
// ---- saved colours: the colours he
// keeps, in the order saved, at most two rows of the colour editor (16). With the view's state (state.json,
// `savedCols`), one list for every colour picker like the colours picked last, and no part of an undo step either ----
const SAVED_N = 16;
const cleanSavedCols = a => Array.isArray(a) ? [...new Set(a.filter(isHex).map(c => c.toLowerCase()))].slice(0, SAVED_N) : [];
const savedCols = () => S.savedCols.slice();
function savedColAdd(c) { if (!isHex(c)) return; c = c.toLowerCase(); if (S.savedCols.includes(c) || S.savedCols.length >= SAVED_N) return; S.savedCols = S.savedCols.concat(c); saveState(); }
function savedColDel(c) { c = String(c).toLowerCase(); if (!S.savedCols.includes(c)) return; S.savedCols = S.savedCols.filter(x => x !== c); saveState(); }
// (the editor's Recent row: a saved colour is in its own row already)
const recentShown = () => S.recent.filter(c => !S.savedCols.includes(c));
