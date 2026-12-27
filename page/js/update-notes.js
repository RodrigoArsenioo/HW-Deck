// ---- the update notes: a little card for each update since the version this install ran last,
// all of them, stacked: the oldest on top, the rest peeking out behind it. Its X shows the next one, Dismiss all puts
// them all away; the host keeps the version seen (notesSeen; a new install starts at its own, so none). After Starter's
// note and the sessions note, never over them
const NOTES = [
  ['2.0.0', '2.0', ['Look, in Settings: card styles, Mono, Accent or Spectrum colour, and palettes to start from.',
    'Warning history, redone: the last 7 days at a glance, a period and a cell to look at, and a chart around each crossing.',
    'Bins for game sessions and warnings: move rows there and bring them back. Keep can be Forever.',
    'Starter: a first layout built from this PC\'s sensors, waiting in Saves.',
    'Game sessions of your own, started with the play button.',
    'The bottleneck tells an fps cap from the CPU by the pace of the game\'s frames.']],
  ['2.1.0', '2.1', ['The bottleneck spots fps caps far more often, vsync included, and is drawn as a graph like the other cells.',
    'With no game running, the game cells show your last session in grey.',
    'Game sessions from before 2.0.1 had their bottleneck worked out again.',
    'Smoother motion, and lighter on the PC: fewer process checks and much smaller history writes.',
    'The window keeps its size when you un-maximize it.']],
  ['2.2.0', '2.2', ['A tile\'s size is a share of its row and a height in rows, the same at any window size.',
    'In a narrow window, tiles split over fewer per row instead of cutting their text.',
    'Captions that don\'t fit use shorter words, and long names get slightly smaller text.']],
  ['2.3.0', '2.3', ['With Animations on Full, a popup grows out of the tile or button you clicked.',
    'A popup opened over another: the one underneath steps back.',
    'Moving from one tile to the next switches the hover preview at once.']],
  ['2.4.0', '2.4', ['Themes: eight to pick from in Settings > Look.',
    'Background: a base colour and soft fades from any edge or corner.',
    'Cells: their fill, transparency, outline and corners.',
    'Spectrum\'s new Match palette takes its colours from the background.']],
  ['2.4.1', '2.4.1', ['The settings panel is redrawn: shorter, with a back button and chips for sizes.',
    'The settings stay out while a cell or category is selected.',
    'Undo and redo go back to the view where the change was made.',
    'Yes/No graphs read No where nothing was recorded.']],
  ['2.4.2', '2.4.2', ['Play time now counts only while the game is the window in front. Time alt-tabbed no longer counts, past sessions included.',
    'Graphs go back 30 days, 90 days and a year. Zoom into any part with the wheel, or with the bar under the graph.',
    'Apply one category\'s look to all of them at once.',
    'Warning history\'s button shows a dot when there are new warnings.',
    'Game sessions: sort the games by any column, and compare two sessions side by side.',
    'Many fixes to warnings, saves, history and editing, and lighter on the PC.']],
  ['2.4.3', '2.4.3', ['Two categories side by side in one column: select the lower one and press Beside above.',
    'Update notes sit in one pile, so the X stays in place.',
    'Settings > Updates: Check now looks for an update right away.',
    'Fixes to game sessions, charts, warnings and history.']],
  ['2.4.4', '2.4.4', ['107 themes in ten colours, each with its own palette, and a new Look page: a live preview of your window, and your own saved looks.',
    'Themes reach every window; Settings > Look > Popups draws them like the cells or like the view.',
    'Game sessions: Compare has its own button beside Pick: click A, then B, swap them, compare. Back keeps them.',
    'The chart in Game sessions and Warning history filters the list only with Filter list on.',
    'Edit mode: in your accent colour, arrows on Width and Height, nothing moves as it turns on, and undo brings back exactly what was there.',
    'A reading HWiNFO isn\'t sharing right now just says so; Re-link shows only when it is really gone.']],
  ['2.4.5', '2.4.5', ['Keep HWiNFO sharing and Accurate game fps are on from the start, and Settings asks Windows for permission less often.',
    'Update now needs no hidden PowerShell script, and its Windows prompt shows Windows Installer on an administrator account.',
    'A cell\'s popup grows out of the cell you clicked.',
    'Look: the accent box folds away on Mono, and the palette list shows each palette\'s colours.',
    'Undo no longer brings the view back smaller with an empty band under it.']],
  ['2.4.6', '2.4.6', ['A cell\'s popup opens as a plain box that grows out of the cell, and its content fades in after.',
    'Edit mode: a cell\'s settings open again after you drag it.',
    'Edit mode: Storage and the settings move out of the way while you size a cell, a column or a row.',
    'Edit mode: the view keeps fitting the window while you size a cell, so nothing moves when you let go.']],
  ['2.4.7', '2.4.7', ['The window can be moved by its title bar while a popup is open.',
    'A cell can be up to 3 rows tall.',
    'The 12V-2x6 connector\'s popup shows each pin\'s voltage, on cards that report it.',
    'Readings no longer show "not available now" for a moment when HWiNFO rebuilds its list.',
    'Edit mode: the line of a dragged cell shows where it will land, and a cell sized by its corner keeps to whole rows.']],
  ['2.4.8', '2.4.8', ['Internet: what this PC downloads and uploads right now, two readings under HW Deck, and the Internet cell.',
    'A speed test, off until you turn it on in Settings: download, upload and ping, on Test now in the Internet cell and every few hours.',
    'The Starter adds the Internet cell, in its own category.']],
  ['2.5.0', '2.5', ['Customize: a new window beside the gear for how HW Deck looks. Look moved there from Settings.',
    'Overview fits the window at any size, without scrolling.',
    'One slider style everywhere, and lists fade out as they close.']],
  ['2.5.1', '2.5.1', ['Sessions and Warning history: with Popups on View, a day\'s heading no longer draws a line over the edge of its first session.']],
  ['2.6.0', '2.6', ['Look > Number switch picks how numbers change: Roll, Slide, Fade, Flip, Count or Snap.',
    'Customize has more compact rows, rows that fold away and grow in, and fits windows down to 720 px wide.']],
  ['2.6.2', '2.6.2', ['Look > Animation speed: Slow, Normal, Fast or Super fast.',
    'A tile no longer flickers when the mouse rests on its bottom edge.']],
  ['2.6.3', '2.6.3', ['Upload now is the Internet tile\'s twin: the same icon, the download speed under it and the speed test.',
    'A number part way through a roll stays inside its line.',
    'Renaming a category in its header: a roomier box, and the side panel follows as you type.',
    'A change made just before closing is saved, and a save that fails is tried again.']],
  ['2.6.4', '2.6.4', ['The Bottleneck popup has the same time slider as the other graphs: zoom, drag, double click for the whole range.',
    'Small grey text is a little lighter and follows the theme.',
    'Customize > Look in a small window: the sliders show their names in full.']],
  ['2.6.5', '2.6.5', ['A graph\'s unit keeps its gap from the numbers: "RPM" no longer touches them.',
    'A fan\'s warning says what its curve wanted and at what temperature.',
    'Warning history: a fan\'s chart shows a dashed line of what its curve wanted each minute.']],
  ['2.6.6', '2.6.6', ['Small fixes: Warning history\'s empty state, the hover graph\'s line, safer saving.']],
  ['2.6.7', '2.6.7', ['HW Deck can no longer stay stuck "Not Responding" while it closes or starts itself again: after about 20 seconds it ends and comes back.',
    'Your history and settings are saved first when it closes.']],
  ['3.1.0', '3.1', ['Tiles, Overview and Grid moved to the top of the "..." menu. The keys 1, 2 and 3 still switch them.',
    'Task Manager: the pulse line in the title bar, or the 4 key.',
    'A guide shows what HW Deck can do. Open it from the "..." menu or with F1.']],
  ['3.2.0', '3.2', ['HW Deck can start HWiNFO after you sign in: Keep HWiNFO sharing, in Settings.',
    'Task Manager\'s pages, Search and buttons moved into its title line.',
    'Sessions is now called Game Sessions.']],
];
const verN = v => String(v || '').split('.').map(n => parseInt(n, 10) || 0).concat([0, 0, 0]).slice(0, 3);
const verNewer = (a, b) => { const x = verN(a), y = verN(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const notesDue = () => feed.notesSeen && feed.version ? NOTES.filter(n => verNewer(n[0], feed.notesSeen) && !verNewer(n[0], feed.version)) : [];
function notesDraw(due) {
  const n = due[0];
  $('upnT').textContent = 'New in ' + n[1];
  $('upnC').textContent = due.length > 1 ? (due.length - 1) + ' more' : '';
  $('upnL').innerHTML = n[2].map(t => '<li>' + esc(t) + '</li>').join('');
  $('upnA').hidden = due.length < 2;
}
function notesCheck() {
  const el = $('upn'), due = notesDue();
  if (PHONE || !due.length || $('notice').classList.contains('show') || $('estNotice').classList.contains('show')) el.classList.remove('show');
  else { if (!el.classList.contains('swap')) notesDraw(due); el.classList.add('show'); }
  upLock();
}
// Starter's note, the sessions note and the update cards are one pile, the next ones peeking out under it. Each card is
// its own size and the pile sits in the top left, so each X, at its card's top right, stays where the last one was
// whatever the card's height. The pile's box is as tall as the card on top, for the ones peeking out
function upLock() {
  const w = $('upw'), cs = [$('notice'), $('estNotice'), $('upn')], st = cs[0].classList.contains('show'), es = (feed.estNote || 0) > 0 && !estGone, due = notesDue();
  const total = (st ? 1 : 0) + (es ? 1 : 0) + due.length, more = total > 1 ? (total - 1) + ' more' : '';
  w.dataset.n = Math.min(3, total); setText($('noticeC'), more); setText($('estC'), more);
  for (const c of cs) c.style.minHeight = '';
  if (!total) return;   // (the box keeps its height while the last card fades: nothing moves)
  if (es) estFill();
  const top = cs.find(c => c.classList.contains('show'));
  if (top) w.style.height = top.offsetHeight + 'px';
}
addEventListener('resize', () => upLock());
// seen up to v; next: the card after it comes up in its place
function notesSeen(v, next) {
  feed.notesSeen = v; send({ t: 'notesSeen', v });
  const el = $('upn');
  if (!next || !notesDue().length) { el.classList.remove('show'); upLock(); return; }
  if (motionMode() === 'off') { notesDraw(notesDue()); upLock(); return; }   // (Off: the next card at once, not an empty one for 140 ms)
  el.classList.add('swap'); upLock();
  setTimeout(() => { const due = notesDue(); if (due.length) notesDraw(due); else el.classList.remove('show'); el.classList.remove('swap'); upLock(); }, spdMs(140));
}
$('upnClose').onclick = () => { if ($('upn').classList.contains('swap')) return; const due = notesDue(); if (due.length) notesSeen(due[0][0], true); };   // (a quick second X waits for the card it would put away)
$('upnAll').onclick = () => { const due = notesDue(); if (due.length) notesSeen(due[due.length - 1][0], false); };
$('estClose').onclick = estSeen;
$('estShow').onclick = () => { estSeen(); $('gamesBtn').click(); };
$('noticeClose').onclick = starterSeen;
$('noticeShow').onclick = () => {
  starterSeen(); renderSaves(); smodal.classList.add('open');
  const row = document.querySelector('#sstart .srow2'); if (row) { row.classList.add('hl'); setTimeout(() => row.classList.remove('hl'), 2600); }
};
$('sstart').addEventListener('click', e => { if (e.target.closest('[data-a="starter"]')) askStarter(); });
document.addEventListener('click', e => { if (e.target.closest('#starterBtn')) loadStarter(); });

