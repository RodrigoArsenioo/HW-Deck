// ---- a session's details: a summary, the chart, then its readings in categories (Customize: your own categories, any
// reading, 8 to a category). The setup lives in the layout (L.games), the default is below ----
const gxDefault = () => ({ secs: [
  { id: 'summary', kind: 'summary' }, { id: 'time', kind: 'time' },
  { id: 'temps', kind: 'list', name: 'Temperatures', cells: ['GPU temp', 'GPU hotspot', 'GPU memory', 'CPU temp'].map(head => ({ head })) },
  { id: 'power', kind: 'list', name: 'Power and load', cells: ['GPU power', 'GPU usage', 'CPU power', 'CPU usage'].map(head => ({ head })) },
  { id: 'memory', kind: 'list', name: 'Memory', cells: [{ head: 'VRAM' }, { head: 'RAM' }] }] });
const gxLayout = () => S.L.games && Array.isArray(S.L.games.secs) ? S.L.games : gxDefault();
const gxSecName = s => s.kind === 'summary' ? 'Summary' : s.kind === 'time' ? 'Over time' : s.name || 'Category';
// (a reading added by its key goes by the name its cell has in your layout, else by HWiNFO's)
const gxCellName = c => { if (c.name) return c.name; if (c.head) return GX_MAIN[c.head][0]; const cid = Object.keys(S.L.cells).find(id => S.L.cells[id].key === c.key); return cid ? nameIn(cid) : BYKEY.get(c.key) ? BYKEY.get(c.key).label : c.key; };
const gxCellFrom = c => c.head ? 'found by its HWiNFO name' : BYKEY.get(c.key) ? SENS[BYKEY.get(c.key).s].short : 'not on this PC';
const gxFind = (items, c) => c.head ? items.find(it => it.main && it.n === c.head) || null : items.find(it => it.key === c.key) || null;
function gxSummary(x, sp, items) {
  const away = typeof x.front === 'number' && typeof x.secs === 'number' ? x.secs - x.front : 0;
  const hot = items.filter(it => /°/.test(it.u) && it.m !== null && !gxTj(it)).reduce((a, b) => !a || b.m > a.m ? b : a, null);
  const hl = hot && !hot.below ? (hot.r !== null && hot.m >= hot.r ? 'r' : hot.y !== null && hot.m >= hot.y ? 'y' : '') : '';
  const wn = Math.max(0, +x.warns || 0), wl = Array.isArray(x.wl) ? x.wl.filter(w => Array.isArray(w) && w.length >= 3) : [];
  const split = sp.n ? GX_BN.map(([k], j) => '<span><i class="b-' + k + '"></i>' + ['gpu', 'cpu', 'capped'][j] + ' <b>' + sp.pc(sp[['g', 'c', 'f'][j]]) + '%</b></span>').join('') : '';
  return '<div class="gx-s5">' +
    '<div><em>average fps</em><b>' + gxF(x.fps) + '</b><span>1% low <i>' + gxF(x.low) + '</i></span></div>' +
    (x.custom ? '<div><em>length</em><b>' + durS(x.end - x.start) + '</b><span>' + hhmm(x.start) + ' to ' + hhmm(x.end) + '</span></div>'
      : '<div><em>played</em><b>' + durTxt(gxPlay(x)) + '</b><span>' + (away >= 60 ? durTxt(away) + ' not in front' : 'all of it in front') + '</span></div>') +
    '<div><em>hottest</em><b class="' + hl + '">' + (hot ? gxF(hot.m, 1) + '<small>' + esc(hot.u) + '</small>' : '--') + '</b><span>' + (hot ? esc(hot.main && GX_MAIN[hot.n] ? GX_MAIN[hot.n][0] : hot.n) : '') + '</span></div>' +
    '<div class="w2"><em>limited by</em>' + (sp.n ? gxNbar(sp) + '<span class="gx-split">' + split + '</span>' : '<b>--</b>') + '</div>' +
    '<div><em>warnings</em><b>' + wn + '</b><span>' + (wl.length ? wl.slice(0, PHONE ? 8 : 1).map(w => esc(gxWarn(w))).join('<br>') + (PHONE && wl.length > 8 ? '<br>and ' + (wl.length - 8) + ' more' : '') : wn ? '' : 'none') + '</span></div></div>';
}
// (lazy: the chart gets a place, drawn when the session first opens)
function gxDetail(x, sp, gi, lazy, foot) {
  const items = gxItems(x), G = gxLayout(), D = gxMinutes(x);
  if (!items.length && !gxHasTl(D)) return '<div class="gx-in"><div class="gx-nil">No readings were recorded for this session.</div>' + (foot || '') + '</div>';
  let h = '', grp = '';
  const flush = () => { if (grp) { h += '<div class="gx-groups">' + grp + '</div>'; grp = ''; } };
  const group = (name, rows) => '<div class="gx-grp"><div class="gx-ch">' + esc(name) + '<span class="a">' + (/class="a">(?!of |peak|--|<)/.test(rows) ? 'avg' : '') + '</span><span class="m">max</span></div>' + rows + '</div>';   // (each word over its own column; 'of 64 GB' is no average)
  for (const s of G.secs) {
    if (s.hide) continue;
    if (s.kind === 'summary') { flush(); h += gxSummary(x, sp, items); }
    else if (s.kind === 'time') {
      flush(); h += !lazy ? gxTimeline(x, sp, gi) : gxHasTl(D) ? '<div class="gx-tlz" data-g="' + gi + '"></div>' : '';
      // (a session of a minute or two has a point or so: it says why there is no chart yet)
      if (!gxHasTl(D) && D.N < 2 && (D.sh.some(Boolean) || D.fv.some(v => v !== null))) h += '<div class="gx-tl"><div class="gx-ch">over time<span>per minute</span></div><div class="gx-tln">The chart starts once a session has run for 2 minutes.</div></div>';
    }
    else if (s.kind === 'list') {
      const found = s.cells.map(c => gxFind(items, c));
      if (!found.some(Boolean)) continue;   // (none of it recorded in this session: the category stays out)
      grp += group(s.name, s.cells.map((c, j) => gxItemRow(found[j], esc(gxCellName(c)), c.head ? GX_MAIN[c.head] : null)).join(''));
    }
  }
  flush();
  return '<div class="gx-in">' + h + (foot || '') + '</div>';
}
// the list drawn again (a Customize change), the sessions that were open still open
let gxText = '';
function rerenderGames() {
  if (!gmodal.classList.contains('open')) return;
  const open = [...document.querySelectorAll('#glist .gx-sess.open')].map(s => gxSs[+s.dataset.g] && gxSs[+s.dataset.g].start);
  renderGames(gxText, open);
}

// ---- Customize: the categories (order, shown or not, names) and each one's readings, like the main layout's ----
const GZ = { on: false, sel: null };
// a change to the sessions' setup: an undo step, saved with the layout (the host follows what it tracks), Customize
// and the open sessions drawn again; the dashboard behind is left as it is (nothing it shows changed)
function gzApply(fn) {
  const before = snapOf();
  fn();
  if (snapOf() === before) return;
  pushUndo(before); saveState(); syncUndo(); syncSaves();
  if (GZ.on) renderGz(); rerenderGames();
}
function gzEdit(fn) { gzApply(() => { const was = JSON.stringify(gxLayout()), G = JSON.parse(was); fn(G); if (JSON.stringify(G) !== was) S.L.games = G; }); }   // (nothing changed: the defaults stay the defaults)
onLayout = () => { if (GZ.on) renderGz(); rerenderGames(); };
let gzKeys = [];
// (Customize: its categories and readings glide to their new places and a new one fades in, as the game table's
// rows do; the panel unfolds and folds as the details do. Off: at once)
// (a reading's row is known by its reading (data-k), never by its small grey line: "found by its HWiNFO name" is
// every default row's, so all of them would glide in from the last one's place. The notes and "+ New category"
// glide with the rows)
const gzKey = el => el.classList.contains('gz-s') ? 's|' + el.dataset.id : el.classList.contains('gz-c') ? 'c|' + (el.dataset.k || '') : 'n|' + (el.dataset.gz || el.textContent.slice(0, 40));
const GZ_GL = '.gz-s:not(.gz-ghost), .gz-c:not(.gz-ghost), .gz-note, [data-gz="addsec"]';   // (a row folding away is not a row: a second change during its fold)
function gzTops(box) { if (box.hidden || box._out || motionMode() === 'off') return null; const m = new Map(); for (const el of box.querySelectorAll(GZ_GL)) m.set(gzKey(el), el.getBoundingClientRect().top); return m; }
let gzSel0 = null;   // (the category drawn last: another one is a new list, not readings in or out)
function gzSnap(box) {
  if (motionMode() === 'off') return null;
  return [...box.querySelectorAll('.gz-c:not(.gz-ghost)')].map(el => { const cs = getComputedStyle(el), f = {}; for (const p of CZ_RWF) f[p] = cs[p]; f.height = el.getBoundingClientRect().height + 'px'; const nx = el.nextElementSibling;
    return { k: gzKey(el), el: el.cloneNode(true), f, next: nx && nx.classList.contains('gz-c') ? gzKey(nx) : null }; });
}
// a reading in or out of the same category opens or shuts its room as Customize's rows do (czRows' grow and fold, its
// words in once it has most of its room): the rows under it ride that edge, no words over the note still gliding
// out of its place. The rest glide from where they were
function gzGlide(box, at, old) {
  if (!at) return null;
  const D = czDur(), born = new Set(), fresh = [];
  if (old) {
    const now = new Map([...box.querySelectorAll('.gz-c:not(.gz-ghost)')].map(el => [gzKey(el), el])), list = box.querySelector('[data-list="cells"]'), was = new Set(old.map(w => w.k));
    for (const w of old) {   // going: put back where it was, folding away
      if (now.has(w.k) || !list) continue;
      const g = w.el; g.classList.add('gz-ghost'); g.inert = true; g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none'; g.removeAttribute('data-i');
      const nx = w.next && now.get(w.next); if (nx) nx.before(g); else list.appendChild(g);
      g.style.boxSizing = 'border-box'; g.style.overflow = 'hidden'; czRoll(g, true);
      const a = g.animate([czRollAt(g, czNoBd(w.f)), { opacity: 1, offset: 0.45 }, CZ_RW0], { duration: D, easing: CZ_E }); a.onfinish = a.oncancel = () => g.remove();
    }
    for (const [k, r] of now) {   // coming: grows in from nothing
      if (was.has(k)) continue; born.add(r);
      const cs = getComputedStyle(r), f = {}; for (const p of CZ_RWF) f[p] = cs[p]; f.height = r.getBoundingClientRect().height + 'px'; fresh.push([r, r.getBoundingClientRect().height]);
      r.style.boxSizing = 'border-box'; r.style.overflow = 'hidden'; czRoll(r, true);
      const a = r.animate([CZ_RW0, { opacity: 1, offset: 0.4 }, czRollAt(r, f)], { duration: D, easing: CZ_E }); a.onfinish = a.oncancel = () => { r.style.boxSizing = ''; r.style.overflow = ''; czRoll(r, false); };
    }
  }
  for (const el of box.querySelectorAll(GZ_GL)) {
    if (born.has(el) || el.classList.contains('gz-ghost')) continue;
    const t0 = at.get(gzKey(el)), t = el.getBoundingClientRect().top;
    if (t0 === undefined) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: SUM_E }); fresh.push([el, el.getBoundingClientRect().height]); }
    else if (Math.abs(t0 - t) >= 1) el.animate([{ transform: 'translateY(' + (t0 - t).toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 240, easing: SUM_E });
  }
  return fresh;
}
// (what a click brought into Sessions' Customize (a reading growing in, a new category) out of sight in its card:
// the card eases to it, its end in sight, never past its start; up to it when it landed above)
function gzReveal(box, fresh) {
  const card = box.closest('.mcard'); if (!card || !fresh || !fresh.length || card._czs || motionMode() === 'off' || !lastPress || performance.now() - lastPress.t > 2500) return;
  const C = card.getBoundingClientRect(), st = card.scrollTop, ch = card.clientHeight; let top = Infinity, end = -Infinity;
  for (const [el, h] of fresh) { if (!el.isConnected || el.closest('.gz-ghost')) continue; const y = el.getBoundingClientRect().top - C.top + st; top = Math.min(top, y); end = Math.max(end, y + h); }
  if (!Number.isFinite(top)) return;
  let to = null; if (top < st + 8) to = top - 24; else if (end > st + ch - 4) to = Math.min(end + 12 - ch, top - 24);
  if (to == null) return; to = Math.max(0, Math.round(to)); if (Math.abs(to - st) > 1) czScrollTo(card, to);
}
// (the panel's own height glides to the new one, as its rows do: another category or a row that came at once would move
// everything under it in one frame)
function gzHeight(box, h0) {
  if (!h0 || motionMode() === 'off') return;
  const h1 = box.getBoundingClientRect().height; if (Math.abs(h1 - h0) < 1) return;
  box.style.boxSizing = 'border-box'; box.style.overflow = 'hidden';
  const a = box.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 240, easing: SUM_E }); a.onfinish = a.oncancel = () => { box.style.boxSizing = ''; box.style.overflow = ''; };
}
function gzFold(box, inn) {
  if (!inn && (box.hidden || box._out)) return;
  if (motionMode() === 'off' || !box.offsetParent || !gmodal.classList.contains('open')) { if (!inn) { box.hidden = true; box.innerHTML = ''; } return; }   // (Sessions closing: it goes with them, at once, not after its fold)
  const cs = getComputedStyle(box), full = { height: cs.height, marginTop: cs.marginTop, marginBottom: cs.marginBottom, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: 1 },
    zero = { height: '0px', marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 };
  box._out = !inn; box.style.overflow = 'hidden';
  box.animate(inn ? [zero, full] : [full, zero], { duration: 300, easing: SUM_E }).onfinish = () => { box.style.overflow = ''; if (box._out && !GZ.on) { box._out = false; box.hidden = true; box.innerHTML = ''; } };
}
// (a category taken out, or the readings of the one that was picked: the old piece itself back in its column where it
// stood, fading out; the next drawing wipes it. cz-ghost: its switch is not counted, togSnap)
function gzLeave(el, top, to) {
  for (const r of [el, ...el.querySelectorAll('.gz-c')]) { r.classList.add('gz-ghost', 'cz-ghost'); for (const a of ['data-i', 'data-id', 'data-k', 'data-list']) r.removeAttribute(a); }
  el.setAttribute('aria-hidden', 'true'); el.style.cssText = 'position:absolute;left:0;right:0;margin:0;top:' + top + 'px'; to.append(el); tkOut(el);
}
function renderGz() {
  const box = $('gcz');
  if (!GZ.on) { gzFold(box, false); $('gcustom').classList.remove('on'); if (gzKeys.length) { gzKeys = []; subscribe(); } return; }
  $('gcustom').classList.add('on');
  const secs = gxLayout().secs, lists = secs.filter(s => s.kind === 'list');
  if (!lists.some(s => s.id === GZ.sel)) GZ.sel = lists.length ? lists[0].id : null;
  const info = s => s.kind === 'summary' ? 'fps, played, hottest, limited by, warnings' : s.kind === 'time' ? 'the chart, minute by minute' : plural(s.cells.length, 'reading');
  let h = '<div class="gz-head"><span>Every session\'s details, top to bottom</span><span class="sp"></span><button class="btn" data-gz="reset">Reset to the default</button><button class="btn gz-done" data-gz="done">Done</button></div><div class="gz">';
  h += '<div class="gz-secs" data-list="secs"><div class="gx-ch">categories<span>drag to move</span></div>' + secs.map((s, i) => '<div class="gz-s' + (s.id === GZ.sel ? ' on' : '') + (s.hide ? ' off' : '') + '" data-i="' + i + '" data-id="' + esc(s.id) + '"><span class="grip" title="Drag to move it"></span>' +
    (s.kind === 'list' ? '<input class="gz-name" data-gz="name" value="' + esc(s.name) + '" maxlength="40" spellcheck="false" title="Rename">' : '<span class="nm">' + esc(gxSecName(s)) + '</span>') +
    '<span class="x">' + esc(info(s)) + '</span><button class="tog2' + (s.hide ? '' : ' on') + '" data-gz="hide" title="Show or hide it in the details"></button>' +
    (s.kind === 'list' ? '<button class="ib" data-gz="del" title="Remove the category">' + ICONS.x + '</button>' : '<span class="gz-ph"></span>') + '</div>').join('') +
    '<button class="linkbtn" data-gz="addsec">+ New category</button></div>';
  const s = secs.find(x => x.id === GZ.sel);
  h += '<div class="gz-cells">';
  if (s) {
    h += '<div class="gx-ch">' + esc(s.name) + ': its readings<span>' + s.cells.length + ' of ' + GX_MAX + '</span></div><div data-list="cells">' +
      s.cells.map((c, j) => '<div class="gz-c" data-i="' + j + '" data-k="' + esc(c.key || 'h:' + c.head) + '"><span class="grip" title="Drag to move it"></span><input class="gz-name" data-gz="cname" value="' + esc(gxCellName(c)) + '" maxlength="40" spellcheck="false" title="Its name in the details">' +
        '<span class="x">' + esc(gxCellFrom(c)) + '</span><button class="ib" data-gz="cdel" title="Take it out">' + ICONS.x + '</button></div>').join('') + '</div>';
    if (s.cells.length >= GX_MAX) h += '<div class="gz-note">A category takes ' + GX_MAX + ' readings at most: take one out, or start a new category.</div>';
  } else h += '<div class="gz-note">Add a category on the left to put readings in.</div>';
  h += '<div class="gz-note">A reading you add is recorded from your next session on: the sessions before it have no value for it.</div></div>';
  h += '<div class="gz-add"><div class="gx-ch">readings<span>' + (s ? '+ adds to ' + esc(s.name) : '') + '</span></div>' + spGzPick() + '</div></div>';   // (the layout or Storage, the reading picker's; Storage is in its menu)
  const tw = togSnap(box), gt = gzTops(box), was = box.hidden || box._out;
  const h0 = was ? 0 : box.getBoundingClientRect().height, gold = !was && gzSel0 === GZ.sel ? gzSnap(box) : null;   // (the same category's rows as they were: a reading in or out grows or folds)
  const an = !was && motionMode() !== 'off', pick = an && gzSel0 !== GZ.sel, oc = pick ? box.querySelector('.gz-cells > [data-list="cells"]') : null, ocT = oc ? oc.offsetTop : 0;
  const gone = an ? [...box.querySelectorAll('.gz-s:not(.gz-ghost)')].filter(el => !secs.some(s => s.id === el.dataset.id)).map(el => [el, el.offsetTop]) : [];
  for (const a of box.getAnimations()) a.cancel(); box._out = false; box.style.overflow = '';
  box.innerHTML = h; box.hidden = false;
  togSlide(box, tw);
  if (pick) {   // (another category: its mark lights as the old one's goes out, put back for a frame as togSlide does)
    const rs = [...box.querySelectorAll('.gz-s')].filter(r => r.dataset.id === GZ.sel || r.dataset.id === gzSel0);
    for (const r of rs) r.classList.toggle('on'); void box.offsetWidth; for (const r of rs) r.classList.toggle('on');
    tkFadeIn(box.querySelector('.gz-cells > .gx-ch'), 180);
  }
  if (was) gzFold(box, true); else { const fr = gzGlide(box, gt, gold); gzHeight(box, h0); gzReveal(box, fr); }   // (what a click brought, in sight; measured with its chips and readings in, or it opens short and jumps at the end)
  for (const [el, t] of gone) gzLeave(el, t, box.querySelector('.gz-secs'));
  if (oc) gzLeave(oc, ocT, box.querySelector('.gz-cells'));
  gzSel0 = GZ.sel; spAfter();
  gzFit(box);
}
// (a category's small line ("4 readings") squeezed by a long name to a few letters ("4.") steps out of sight instead)
function gzFit(box) { for (const x of box.querySelectorAll('.gz-s .x, .gz-c .x')) { x.classList.remove('cut'); x.classList.toggle('cut', x.scrollWidth > x.clientWidth + 1 && x.clientWidth < Math.max(48, 0.6 * x.scrollWidth)); } }
addEventListener('resize', () => { if (GZ.on) gzFit($('gcz')); });
$('gcustom').onclick = () => { if (PK.g.mode === 'bin') pkMode('g', null); GZ.on = !GZ.on; renderGz(); };
$('gcz').addEventListener('click', e => {
  const b = e.target.closest('[data-gz]'), row = e.target.closest('.gz-s');
  if (!b) { if (row && !e.target.closest('input') && row.querySelector('.gz-name')) { GZ.sel = row.dataset.id; renderGz(); } return; }
  const k = b.dataset.gz, i = row ? +row.dataset.i : -1, ci = e.target.closest('.gz-c') ? +e.target.closest('.gz-c').dataset.i : -1;
  if (e.detail > 1 && (k === 'del' || k === 'cdel')) return;   // (a double-click's second press: the next row moved up under it)
  if (k === 'done') { GZ.on = false; renderGz(); }
  else if (k === 'reset') { GZ.sel = null; gzApply(() => { delete S.L.games; }); }
  else if (k === 'hide') gzEdit(G => { G.secs[i].hide = !G.secs[i].hide; if (!G.secs[i].hide) delete G.secs[i].hide; });
  else if (k === 'del') gzEdit(G => { G.secs.splice(i, 1); });
  else if (k === 'addsec' && gxLayout().secs.length >= 16) toast('A session\'s details take 16 categories at most');   // (what a file keeps)
  else if (k === 'addsec') { const id = nid('g'); GZ.sel = id; gzEdit(G => { G.secs.push({ id, kind: 'list', name: 'New category', cells: [] }); }); const n = document.querySelector('#gcz .gz-s.on .gz-name'); if (n) { n.focus({ preventScroll: true }); n.select(); }   // (no jump of the browser's own: gzReveal eases to it)
    setTimeout(() => { const r = document.querySelector('#gcz .gz-s.on'), card = r && r.closest('.mcard'); if (!card || card._czs) return; const C = card.getBoundingClientRect(), b = r.getBoundingClientRect(); if (b.top >= C.top + 8 && b.bottom <= C.bottom - 8) return; czScrollTo(card, Math.max(0, Math.round(b.top - C.top + card.scrollTop - 24))); }, spdMs(300)); }   // (once the box under it has eased to its height, the new category in sight)
  else if (k === 'cdel') gzEdit(G => { G.secs.find(x => x.id === GZ.sel).cells.splice(ci, 1); });
});
// the keyboard reaching a category's name field picks that category (as a click on its row does), the field kept
$('gcz').addEventListener('focusin', e => {
  const f = e.target, row = f.closest && f.closest('.gz-s');
  if (!row || !f.matches('.gz-name') || !row.dataset.id || GZ.sel === row.dataset.id) return;
  const id = row.dataset.id, a = f.selectionStart, b = f.selectionEnd;
  GZ.sel = id; renderGz();
  const n = document.querySelector('#gcz .gz-s[data-id="' + CSS.escape(id) + '"] .gz-name'); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(a, b); } catch (x) { } }
});
$('gcz').addEventListener('change', e => {
  const t = e.target, k = t.dataset && t.dataset.gz; if (!k) return;
  const v = t.value.trim().slice(0, 40);
  if (k === 'name') { const i = +t.closest('.gz-s').dataset.i; gzEdit(G => { if (v) G.secs[i].name = v; }); const s = gxLayout().secs[i]; if (s && t.isConnected && t.value !== gxSecName(s)) t.value = gxSecName(s); gzFit($('gcz')); }   // (left empty: its name back)
  if (k === 'cname') { const j = +t.closest('.gz-c').dataset.i; gzEdit(G => { const c = G.secs.find(x => x.id === GZ.sel).cells[j]; delete c.name; if (v && v !== gxCellName(c)) c.name = v; }); const s = gxLayout().secs.find(x => x.id === GZ.sel), c = s && s.cells[j]; if (c && t.isConnected && t.value !== gxCellName(c)) t.value = gxCellName(c); }
});
$('gcz').addEventListener('input', e => { if (e.target.matches('.gz-name')) gzFit($('gcz')); });
$('gcz').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.gz-name')) e.target.blur(); });
// a category or a reading dragged by its grip to another place in its list
$('gcz').addEventListener('pointerdown', e => {
  let g = e.target.closest('.grip'); if (!g || e.button !== 0 || !e.isPrimary) return;
  const pid = e.pointerId;   // (only this pointer moves or drops it)
  const a = document.activeElement;
  if (a && a.matches('#gcz .gz-name')) {   // (a name still being typed: applied first, its change re-renders the rows)
    const ln = g.parentNode.parentNode.dataset.list, ri = g.parentNode.dataset.i;
    a.blur();
    if (!g.isConnected) { const l2 = document.querySelector('#gcz [data-list="' + ln + '"]'), r2 = l2 && [...l2.children].find(x => x.dataset.i === ri); g = r2 && [...r2.children].find(x => x.classList.contains('grip')); if (!g) return; }
  }
  const row = g.parentNode, list = row.parentNode, rows = [...list.children].filter(x => x.dataset.i != null), from = +row.dataset.i;
  e.preventDefault(); row.classList.add('drag');
  let to = from;
  const move = ev => {
    if (ev.pointerId !== pid) return;
    if (!list.isConnected) { cancel(); return; }   // (its list was drawn again under it: no drop)
    to = rows.findIndex(r => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; }); if (to < 0) to = rows.length;
    for (const r of rows) r.classList.toggle('drop', +r.dataset.i === to && to !== from && to !== from + 1);
    list.classList.toggle('dropend', to === rows.length && from !== rows.length - 1);
  };
  const up = ev => {
    if (ev.pointerId !== pid) return;
    if (!list.isConnected) { cancel(); return; }
    cancel();   // (the drag ends: its listeners and marks go)
    const at = to > from ? to - 1 : to; if (at === from) return;
    gzEdit(G => { const arr = list.dataset.list === 'secs' ? G.secs : G.secs.find(x => x.id === GZ.sel).cells; arr.splice(at, 0, arr.splice(from, 1)[0]); });
  };
  const cancel = ev => {   // (a touch the browser took as a scroll, or Escape: no drop)
    if (ev && ev.pointerId !== pid) return;
    gzDragCancel = null;
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel);
    row.classList.remove('drag'); for (const r of rows) r.classList.remove('drop'); list.classList.remove('dropend');
  };
  gzDragCancel = () => cancel();
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', cancel);
});
// a session's breaks (the game closed and started again within Settings' Same game again: one session) aren't play
const gxGap = x => Array.isArray(x.gaps) ? x.gaps.reduce((p, g) => p + (Array.isArray(g) && g.length >= 2 ? Math.max(0, g[1] - g[0]) : 0), 0) : 0;
// (play is the time its game was the window in front: alt-tabbed isn't play. A game's session keeps its
// seconds in front; that share of the time it ran is its play, spread evenly over it. Yours, and a line from before
// front was kept: the whole time)
const gxFr = x => { if (x.custom || typeof x.front !== 'number') return 1; const w = x.end - x.start - gxGap(x), f = typeof x.secs === 'number' ? Math.min(x.front, x.secs) : x.front; return w > 0 ? Math.max(0, Math.min(1, f / w)) : 1; };   // (front over its length, so a sleep inside it isn't play, as Game time counts it)
const gxPlay = x => Math.max(0, x.end - x.start - gxGap(x)) * gxFr(x);
// its play between two moments (b: Infinity for to now), breaks left out: a session over midnight counts on each day
const gxPlayIn = (x, a, b) => { const o = (s, e) => Math.max(0, Math.min(e, b) - Math.max(s, a)); return Math.max(0, o(x.start, x.end) - (Array.isArray(x.gaps) ? x.gaps.reduce((p, g) => p + (Array.isArray(g) && g.length >= 2 ? o(g[0], g[1]) : 0), 0) : 0)) * gxFr(x); };
// a day's start (midnight, or the first hour where a clock change skips it), from its date: the next one is the date + 1,
// not +24 h (a clock change day is 23 or 25 h)
const gxMid = (y, m, d) => new Date(y, m, d).getTime() / 1000;
// each day's count and length, for the day headers: the sessions that started on it, whole
function gxByDay(ss) {
  const byDay = {};
  for (const x of ss) { const k = localDay(new Date(x.start * 1000)), d = byDay[k] || (byDay[k] = { n: 0, t: 0 }); d.n++; d.t += gxPlay(x); }
  return byDay;
}
// the summary bar opened (a click on it): a period, one game or all, their numbers, a bar a day (a week over long
// spans) and each game's share. The periods go as far back as Keep sessions keeps: 7, 30 and 90 days under it, then the
// days kept, or "all" when they are kept forever; one alone (5 days kept, or 7): no switch. The list under it shows the
// picked game's sessions; closing the bar shows them all again
const GX = { open: false, period: 7, game: null, menu: false, slide: null, sort: { k: 't', d: -1 }, ws: 0, we: 0 };   // (days: Days' own; slide: a pick's direction, -1 / 1, while it is drawn)
GX.W = mkWin({ min: () => Math.min(1, 3 / Math.max(1, GX.wn || 1)), draw: () => { if (!GX.open) return; gxSum(gxAll); if (!S.listFilt.g) return; clearTimeout(GX.lt); GX.lt = setTimeout(() => { if (GX.ws + '|' + GX.we === GX.lk) return; renderGames(gxText, gxOpen()); }, 250); } });   // (its window, B)
let gxLc = null;   // the opened bar's chart: its points and scale, for the read-out
let gxAll = [];   // every session (the list: gxSs, the picked game's)
