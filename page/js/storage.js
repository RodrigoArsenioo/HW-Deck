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
function setHide(fn) { fn(S.hide); S.hide = cleanHide(S.hide); hideSets(); saveState(); renderStorage(); if (dselOpen && dselOpen.sp) spLists(dselOpen, false); }
const without = (a, x) => a.filter(y => y !== x);
let storGlide = null;   // (a fold or a type chip: drawRows glides the rows)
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
  if (!S.edit) return;
  computeRows();
  $('vspace').style.height = rows.length * ROWH + 'px';
  drawRows(); renderChips();
}
function drawRows(pre) {   // (pre: its scroll read already, before the tick wrote anything)
  if (!S.edit) return;
  const vl = $('vlist'), sp = $('vspace');
  const top = pre ? pre.top : vl.scrollTop, hgt = (pre ? pre.h : vl.clientHeight) || 400;
  if (!rows.length && READ.length) {
    const h = '<div class="vempty">No readings match' + (query ? ' "' + esc(query) + '"' : typeFilter !== 'all' ? ' this type' : '') + '. ' +
      (typeFilter !== 'hidden' && chipCounts.hidden ? plural(chipCounts.hidden, 'hidden one does', 'hidden ones do') + ': <button class="linkbtn" id="qHidden">Show hidden</button>' : '<button class="linkbtn" id="qClear">Show all</button>') + '</div>';
    if (sp._h !== h) { sp.innerHTML = h; sp._h = h; }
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
  // (a fold or a type chip: the rows glide from their old tops, new ones fade in in Full, the group's chevron turns;
  // far ones just come. Every other redraw stays as it is)
  const gl = storGlide; storGlide = null;
  const old = gl && sp._h !== html && motionMode() !== 'off' ? new Map([...sp.children].map(el => [el.dataset.key || 'g' + el.dataset.gs, parseFloat(el.style.top)])) : null;
  if (sp._h !== html) { sp.innerHTML = html; sp._h = html; }
  if (old) {
    const full = motionOn(), far = vl.clientHeight || 400;
    for (const el of sp.children) {
      const t0 = old.get(el.dataset.key || 'g' + el.dataset.gs), t1 = parseFloat(el.style.top);
      if (t0 === undefined || Math.abs(t0 - t1) > far) { if (full) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' }); }
      else if (Math.abs(t0 - t1) > 0.5) el.animate([{ transform: 'translateY(' + (t0 - t1) + 'px)' }, { transform: 'none' }], { duration: full ? 240 : 180, easing: EASE });
    }
    const g = gl.gs != null ? sp.querySelector('.vrow.g[data-gs="' + gl.gs + '"]') : null; if (g) { g.classList.toggle('collapsed'); void g.offsetWidth; g.classList.toggle('collapsed'); }
  }
  for (const el of sp.children) if (el.dataset.key) setText(el.children[2], valTxt(BYKEY.get(el.dataset.key)));
  if (keys.join('\n') !== rowKeys.join('\n')) { rowKeys = keys; subscribe(); }
  const st = $('vsticky'), first = rows[Math.floor(top / ROWH)];
  if (first && !first.g && top > 0) { const sn = SENS[first.r.s], h = '<span class="gn">' + esc(sn.name) + '</span><span class="gc">' + rows[first.gi].n + '</span>'; st.hidden = false; if (st._h !== h) { st.innerHTML = h; st._h = h; } }   // (written only when it changes)
  else st.hidden = true;
}
function renderChips() {
  const counts = chipCounts;
  // (while a search is typed the chips it had before stay, a kind with nothing found at 0 and dimmed, so the list under
  // them doesn't jump mid-typing)
  const q = (($('q') || {}).value || '').trim();
  if (!q) { renderChips.keep = new Set(Object.keys(counts).filter(t => counts[t])); renderChips.w = {}; for (const t in counts) renderChips.w[t] = (counts[t] || 0).toLocaleString('en-US').length; }
  // (a chip's count keeps the room its number had before the search: 45 turning 3 doesn't narrow it, so the chips never
  // reflow to fewer rows mid-typing)
  const lab = t => esc(t === 'all' ? 'All' : t === 'hidden' ? 'Hidden' : TYPE_NAME[t]) + ' <span class="chn"' + (q && renderChips.w && renderChips.w[t] ? ' style="min-width:' + renderChips.w[t] + 'ch"' : '') + '>' + (counts[t] || 0).toLocaleString('en-US') + '</span>';
  const keep = q && renderChips.keep ? renderChips.keep : null;
  const ts = ['all', 'own', 'fps', 'temp', 'volt', 'fan', 'power', 'clock', 'usage', 'other', 'hidden'].filter(t => counts[t] || t === typeFilter || t === 'hidden' || (keep && keep.has(t))), ch = $('chips');   // (Hidden always there, dimmed at 0: a reading hidden or shown again never adds or takes a row of chips)
  const dim = () => { for (const b of ch.children) b.classList.toggle('zero', !counts[b.dataset.t] && b.dataset.t !== typeFilter); };   // (nothing found for it: dimmed)
  // (the same chips: in place, so the lit one's fade plays; one that comes or goes draws them anew)
  if (ch._t === ts.join() && ch.children.length === ts.length) {
    ts.forEach((t, i) => { const b = ch.children[i], on = typeFilter === t, tx = lab(t); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (b.innerHTML !== tx) b.innerHTML = tx; });
    dim(); return;
  }
  ch._t = ts.join();
  ch.innerHTML = ts
    .map(t => '<button class="chip' + (t === 'hidden' ? ' hidchip' : '') + (typeFilter === t ? ' on' : '') + '" data-t="' + t + '" aria-pressed="' + (typeFilter === t) + '"' + (t === 'hidden' ? ' title="Hidden readings"' : '') + '>' + lab(t) + '</button>').join('');
  dim();
}

