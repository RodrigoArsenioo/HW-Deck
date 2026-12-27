// ---------- Storage: a virtual list, only the rows in sight exist ----------
const ROWH = 30;
let rows = [], typeFilter = 'all', query = '', hideIn = false;
// ---- hidden from Storage (and from Customize's list), kept per PC in state.json: readings or whole sensors you hid
// (r, s), and by default the iGPU when there is a discrete GPU and readings HWiNFO has only ever seen at 0 (an empty fan
// header, a dead voltage input; the host's 'zero' list); show / showS bring back what was hidden by default. A
// reading's own choice wins over its sensor's, its sensor's over the default ----
S.hide = { r: [], s: [], show: [], showS: [] };
function cleanHide(h) {
  const arr = a => Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string' && x.length && x.length <= 200))].slice(0, 2000) : [];
  return { r: arr(h && h.r), s: arr(h && h.s), show: arr(h && h.show), showS: arr(h && h.showS) };
}
let HS = { r: new Set(), s: new Set(), show: new Set(), showS: new Set() }, igpuOf = null, igpu = new Set();
function hideSets() { HS = { r: new Set(S.hide.r), s: new Set(S.hide.s), show: new Set(S.hide.show), showS: new Set(S.hide.showS) }; }
const autoHid = r => { if (igpuOf !== SENS) { igpuOf = SENS; igpu = new Set(); const dgpu = SENS.some(x => /^(dGPU|GPU) \[#/.test(x.name)); if (dgpu) SENS.forEach((x, i) => { if (/^iGPU\b/.test(x.name)) igpu.add(i); }); } return igpu.has(r.s) || (!!feed.zero && feed.zero.has(r.key)); };
// 0 shown, 1 hidden by you, 2 hidden by default
function hidOf(r) {
  if (HS.show.has(r.key)) return 0; if (HS.r.has(r.key)) return 1;
  const sk = SENS[r.s] ? SENS[r.s].key : '';
  if (HS.showS.has(sk)) return 0; if (HS.s.has(sk)) return 1;
  return autoHid(r) ? 2 : 0;
}
function setHide(fn) { fn(S.hide); S.hide = cleanHide(S.hide); hideSets(); saveState(); storSnap(); renderStorage(); if (dselOpen && dselOpen.sp) spLists(dselOpen, false); }
const without = (a, x) => a.filter(y => y !== x);
let storGlide = null;   // (where the rows stood before a fold, a type, a search, a hide: drawRows glides them)
// (asked for just before the list is drawn again on a click or a letter, before its scroll, its height or its rows change;
// not while Storage is away)
function storSnap() { const vl = $('vlist'); storGlide = S.edit && DR.L.el.classList.contains('open') ? rdTops(vl, $('vspace')) : null; }
// ---- a list of readings drawn again (Storage's here, the picker's in reading-picker.js): the rows that stay glide from
// where they stood on the screen, one caught on its way from there, what is new fades in (Full), what left fades out where it
// was, a sensor's chevron turns. l: what scrolls, box: what holds the rows (the same one in the picker) ----
const rdKey = el => { const s = el.dataset, k = s.key || s.spk, g = s.gs || s.spt; return k ? 'r' + k : g ? 'g' + g : ''; };
function rdTops(l, box) {
  if (motionMode() === 'off' || document.hidden) return null;
  const H = l.clientHeight, y0 = l.getBoundingClientRect().top + l.clientTop, m = new Map();
  for (const el of box.children) {
    const k = rdKey(el); if (!k) continue; const r = el.getBoundingClientRect(), y = r.top - y0; if (y <= -H || y >= 2 * H) continue;
    m.set(k, { el, y, h: r.height, o: el.getAnimations().length ? +getComputedStyle(el).opacity : null });   // (o: caught fading in)
  }
  return m;
}
function rdMove(l, box, was) {
  for (const g of l.querySelectorAll(':scope > .vout')) g.remove();   // (copies still going from the change before)
  if (!was || motionMode() === 'off') return;
  const full = motionOn(), H = l.clientHeight, st = l.scrollTop, room = l.scrollHeight, y0 = l.getBoundingClientRect().top + l.clientTop, now = new Map(), turn = [];
  for (const el of box.children) { const k = rdKey(el); if (k) now.set(k, [el, el.getBoundingClientRect().top - y0]); }
  for (const [k, [el, y]] of now) {
    if (y <= -H || y >= 2 * H) continue;
    const w = was.get(k), d = w ? w.y - y : NaN;
    if (!(Math.abs(d) <= H)) { if (full) el.animate([{ opacity: 0 }, { opacity: getComputedStyle(el).opacity }], { duration: 150, easing: 'ease-out' }); continue; }
    if (w.el.classList.contains('collapsed') !== el.classList.contains('collapsed')) turn.push(el);
    if (Math.abs(d) <= 0.5 && w.o == null) continue;
    const a = { transform: 'translateY(' + d + 'px)' }, b = { transform: 'none' }; if (w.o != null) { a.opacity = w.o; b.opacity = getComputedStyle(el).opacity; }
    el.animate([a, b], { duration: full ? 240 : 180, easing: EASE });
  }
  if (turn.length) {   // (back as it was without its transition: the page has it styled already, and letting go would turn that one around at its start)
    const sv = turn.map(el => el.querySelector('.tw svg')); turn.forEach((el, i) => { sv[i].style.transition = 'none'; el.classList.toggle('collapsed'); });
    void l.offsetWidth; turn.forEach((el, i) => { sv[i].style.transition = ''; el.classList.toggle('collapsed'); });
  }
  for (const [k, w] of was) {   // (only those in sight, and none past the list's end: it would scroll further for a moment)
    if (now.has(k) || w.y <= -w.h || w.y >= H || w.y + st + w.h > room + 0.5) continue;
    const g = w.el.cloneNode(true); for (const x of ['data-key', 'data-gs', 'data-spk', 'data-spn', 'data-spt', 'role', 'tabindex', 'aria-selected']) g.removeAttribute(x);
    g.classList.add('vout'); g.setAttribute('aria-hidden', 'true'); g.style.cssText = 'position:absolute;left:0;right:0;top:' + (w.y + st) + 'px' + (w.o != null ? ';opacity:' + w.o : '');
    l.insertBefore(g, box === l ? l.firstChild : box); tkOut(g);
  }
  const em = was.size ? box.querySelector(':scope > .vempty') : null; if (em) em.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });   // (rows before it: the sentence comes in; its words changing under the typing don't)
}
const collapsedGroups = new Set();
function passes(r, toks, iv) {
  if (typeFilter === 'hidden' ? !hidOf(r) : hidOf(r)) return false;
  if (typeFilter === 'own' ? !ownR(r) : typeFilter !== 'all' && typeFilter !== 'hidden' && chipT(r) !== typeFilter) return false;
  if (hideIn && iv.has(r.key)) return false;
  for (const t of toks) if (!r.hay.includes(t)) return false;
  return true;
}
let chipCounts = {};
function computeRows() {
  const toks = query.toLowerCase().split(/\s+/).filter(Boolean), iv = inView();
  const counts = new Map(), hits = [];
  chipCounts = { all: 0, hidden: 0 };
  for (const r of READ) {
    if ((hideIn && iv.has(r.key)) || toks.some(t => !r.hay.includes(t))) continue;   // the chips count what the search leaves
    if (hidOf(r)) { chipCounts.hidden++; if (typeFilter === 'hidden') { hits.push(r); counts.set(r.s, (counts.get(r.s) || 0) + 1); } continue; }
    const ct = chipT(r); chipCounts.all++; chipCounts[ct] = (chipCounts[ct] || 0) + 1; if (ownR(r)) chipCounts.own = (chipCounts.own || 0) + 1;
    if (typeFilter === 'all' || ct === typeFilter || (typeFilter === 'own' && ownR(r))) { hits.push(r); counts.set(r.s, (counts.get(r.s) || 0) + 1); }
  }
  rows = [];
  let cur = -1, gi = -1;
  for (const r of hits) {
    if (r.s !== cur) { cur = r.s; gi = rows.length; rows.push({ g: true, s: r.s, n: counts.get(r.s) }); }
    if (!collapsedGroups.has(SENS[r.s].key)) rows.push({ g: false, r, gi });
  }
}
function renderStorage() {
  if (!S.edit) { storGlide = null; return; }
  computeRows();
  $('vspace').style.height = rows.length * ROWH + 'px';
  drawRows(); renderChips();
}
function drawRows(pre) {   // (pre: its scroll read already, before the tick wrote anything)
  if (!S.edit || (pre && $('relinkBar')._bf)) return;   // (the Re-link bar on its way changes the list's height: a tick's drawing then would cut the rows' glide, its values wait for the next)
  const vl = $('vlist'), sp = $('vspace');
  const top = pre ? pre.top : vl.scrollTop, hgt = (pre ? pre.h : vl.clientHeight) || 400;
  const gl = storGlide; storGlide = null;
  if (!rows.length && READ.length) {
    const h = '<div class="vempty">No readings match' + (query ? ' "' + esc(query) + '"' : typeFilter !== 'all' ? ' this type' : '') + '. ' +
      (typeFilter !== 'hidden' && chipCounts.hidden ? plural(chipCounts.hidden, 'hidden one does', 'hidden ones do') + ': <button class="linkbtn" id="qHidden">Show hidden</button>' : '<button class="linkbtn" id="qClear">Show all</button>') + '</div>';
    if (sp._h !== h) { sp.innerHTML = h; sp._h = h; rdMove(vl, sp, gl); }
    if (rowKeys.length) { rowKeys = []; subscribe(); }
    $('vsticky').hidden = true;
    return;
  }
  const a = Math.max(0, Math.floor(top / ROWH) - 4), b = Math.min(rows.length, Math.ceil((top + hgt) / ROWH) + 4);
  const iv = inView(), keys = [];
  let html = '';
  for (let i = a; i < b; i++) {
    const row = rows[i];
    if (!row || (row.g ? !SENS[row.s] : !row.r)) continue;   // (a sensor gone since the list was made: skipped until it is made again, not a page error)
    if (row.g) {
      const sn = SENS[row.s];
      html += '<div class="vrow g' + (collapsedGroups.has(sn.key) ? ' collapsed' : '') + '" style="top:' + i * ROWH + 'px" data-gs="' + row.s + '"><button class="tw" title="' + (collapsedGroups.has(sn.key) ? 'Expand' : 'Collapse') + '" aria-expanded="' + !collapsedGroups.has(sn.key) + '">' + ICONS.chev + '</button><span class="gn" title="' + esc(sn.name) + '">' + esc(sn.name) + '</span><span class="gc">' + row.n + '</span>' + (relinkFor ? '' : typeFilter === 'hidden' ? '<button class="hid on" data-act="unhides" title="Show this sensor in Storage again" aria-label="Show ' + esc(sn.name) + '">' + ICONS.eye + '</button>' : '<button class="hid" data-act="hides" title="Hide this sensor from Storage" aria-label="Hide ' + esc(sn.name) + '">' + ICONS.eyeOff + '</button><button class="addall" title="Add these as a new category" aria-label="Add all of ' + esc(sn.name) + '">+ all</button>') + '</div>';
    } else {
      const r = row.r, has = iv.has(r.key);
      keys.push(r.key);
      html += '<div class="vrow r" style="top:' + i * ROWH + 'px" data-key="' + esc(r.key) + '"><span class="ti t-' + r.t + '"></span><span class="lbl" title="' + esc(r.label) + '">' + esc(r.label) + '</span><span class="val"></span>' +
        (relinkFor ? '<button class="add link" data-act="link" aria-label="Link ' + esc(r.label) + '">Link</button>' : (typeFilter === 'hidden' ? '<button class="hid on" data-act="unhide" title="Show it in Storage again" aria-label="Show ' + esc(r.label) + '">' + ICONS.eye + '</button>' : '<button class="hid" data-act="hide" title="Hide it from Storage" aria-label="Hide ' + esc(r.label) + '">' + ICONS.eyeOff + '</button>') + (has ? '<span class="inv" title="In the view" role="img" aria-label="In the view">' + ICONS.check + '</span>' : '<button class="add" data-act="add" title="Add to the view" aria-label="Add ' + esc(r.label) + '">+</button>')) + '</div>';
    }
  }
  // the same rows as last time stay the same elements (a click that spans a tick still lands); only values change
  // (a click or a letter asked for it, storSnap: the rows glide. Every other redraw stays as it is)
  if (sp._h !== html) { sp.innerHTML = html; sp._h = html; rdMove(vl, sp, gl); }
  for (const el of sp.children) if (el.dataset.key) setText(el.children[2], valTxt(BYKEY.get(el.dataset.key)));
  if (keys.join('\n') !== rowKeys.join('\n')) { rowKeys = keys; subscribe(); }
  const st = $('vsticky'), first = rows[Math.floor(top / ROWH)];
  if (first && !first.g && top > 0) { const sn = SENS[first.r.s], h = '<span class="gn">' + esc(sn.name) + '</span><span class="gc">' + rows[first.gi].n + '</span>'; st.hidden = false; if (st._h !== h) { st.innerHTML = h; st._h = h; } }   // (written only when it changes)
  else st.hidden = true;
}
// the kinds to show, a list beside the search: its button says the one picked and how many it has
function renderChips() {
  const counts = chipCounts, s = $('typeSel'), q = (($('q') || {}).value || '').trim();
  if (!q) renderChips.keep = new Set(Object.keys(counts).filter(t => counts[t]));   // (while a search is typed the kinds it had stay, one with nothing found at 0 and dimmed)
  const ts = ['all', 'own', 'fps', 'temp', 'volt', 'fan', 'power', 'clock', 'usage', 'other', 'hidden'].filter(t => counts[t] || t === typeFilter || t === 'hidden' || (renderChips.keep && renderChips.keep.has(t)));
  if (s._t !== ts.join()) {
    if (dselOpen && dselOpen.s === s) dselClose(false);
    s._t = ts.join(); s.innerHTML = ts.map(t => '<option value="' + t + '">' + esc(t === 'all' ? 'All' : t === 'hidden' ? 'Hidden' : TYPE_NAME[t]) + '</option>').join('');
  }
  for (const o of s.options) { o.dataset.c = (counts[o.value] || 0).toLocaleString('en-US'); o.disabled = !counts[o.value] && o.value !== typeFilter; }
  s.value = typeFilter; dselUp(s.parentElement);
  const b = s.nextElementSibling, o = s.options[s.selectedIndex], h = dselLab(o); b.classList.toggle('long', o.textContent.length + o.dataset.c.length > 10); if (b._h !== h) { b._h = h; b.firstChild.innerHTML = h; b.setAttribute('aria-label', 'Show ' + o.textContent + ', ' + o.dataset.c); }   // (a long name has the button to itself: its count is in the list)
  if (b._ty !== typeFilter) { if (b._ty !== undefined) tkFadeIn(b.firstChild, 180); b._ty = typeFilter; }   // (another kind: its word fades in; a count alone just changes)
}

