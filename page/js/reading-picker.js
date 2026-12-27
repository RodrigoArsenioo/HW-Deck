// ---------- a reading to pick: the layout or all of Storage, the same picker in both places: a build's own place that
// picks one ('one', in .hs-sel) and Sessions > Customize's readings: one menu with Layout | Storage on top. The one
// place picks one (the menu closes); Sessions adds several to
// its category (the menu stays, a tick on the ones in). It opens as dselOpen ({ s, b, m, sp }), so everything that waits
// for an open list waits for it too. Motion: the dropdown's own in and out, Customize's grow / fold (czDur, CZ_E), the
// seg's slide ----------
const SP = { tab: { one: 'layout', gz: 'layout' }, q: { one: '', gz: '' }, ty: { one: 'all', gz: 'all' }, shut: { one: new Set(), gz: new Set() }, keep: {} };
const SP_TYS = ['all', 'own', 'fps', 'temp', 'volt', 'fan', 'power', 'current', 'clock', 'usage', 'other'];
const spTy = r => isOwn(r) ? 'own' : isPM(r) ? 'fps' : r.t;
const spWrap = sel => '<div class="hs-sel">' + sel + '</div>';
const spGzPick = () => '<div class="sp-pick"><button type="button" class="dsel" data-sp="gz" aria-haspopup="listbox" aria-expanded="false"><span>Add a reading</span><svg class="gx-chev" viewBox="0 0 10 10"><path d="M3.5 2l3 3-3 3"/></svg></button></div>';
// (a default category's rows follow readings by their HWiNFO names, the host's Heads list (src/Games/Games.cs): matched here so the
// menus tick them)
const SP_HEADS = { 'CPU temp': [/^(CPU \(Tctl\/Tdie\)|CPU Package|Core Max|CPU \(Tctl\)|CPU Die \(average\))$/], 'GPU temp': [/^GPU Temperature$/, 1], 'GPU hotspot': [/^GPU Hot ?Spot Temperature$/, 1],
  'GPU memory': [/^GPU Memory Junction Temperature$/, 1], 'CPU power': [/^CPU Package Power$/], 'GPU power': [/^(GPU Power|Total Board Power( \(TBP\))?|GPU ASIC Power)$/, 1],
  'GPU usage': [/^(GPU Core Load|GPU Utilization|GPU D3D Usage)$/, 1], 'CPU usage': [/^Total CPU Usage$/], 'VRAM': [/^(GPU Memory Allocated|GPU D3D Memory Dedicated|GPU Memory Used|GPU Memory Usage)$/, 1], 'RAM': [/^Physical Memory Used$/] };
const spHeadKey = h => { const x = SP_HEADS[h]; if (!x) return null; const r = READ.find(r => x[0].test(r.label) && SENS[r.s] && (!x[1] || !/^iGPU/.test(SENS[r.s].name))); return r ? r.key : null; };
// (a build's own CPU / GPU temperature options are HWiNFO's CPU (Tctl/Tdie) and GPU Temperature: picked, they tick
// as that reading)
const spOwnKey = { cpu: () => (READ.find(r => r.label === 'CPU (Tctl/Tdie)') || {}).key, gpu: () => (READ.find(r => r.label === 'GPU Temperature' && SENS[r.s] && !/^iGPU/.test(SENS[r.s].name)) || {}).key };
// the layout: its categories in order, each cell by the name given to it (a predicted fan has no reading: left out)
function spCats(kind) {
  const out = [];
  for (const c of S.L.cats || []) {
    const xs = (c.cells || []).map(id => [id, S.L.cells[id]]).filter(([, x]) => x && x.key && BYKEY.has(x.key) && (kind === 'one' || x.key !== BNECK)).map(([id, x]) => ({ key: x.key, name: nameIn(id), r: BYKEY.get(x.key) }));
    if (xs.length) out.push({ name: c.name || 'Category', items: xs });
  }
  return out;
}
// the Layout list. A one place: None, then its own options first, then the categories; its CPU and GPU
// temperature go to the category that has that reading, else the one with that sensor's readings, else their own group
// at the end
function spGroups(d) {
  const gs = spCats(d.sp.kind); if (d.sp.kind !== 'one') return gs;
  const s = d.s, own = [];
  if (s.querySelector('option[value=""]')) own.push({ name: '', items: [{ key: '', name: 'None', r: null }] });
  for (const c of s.children) { if (c.tagName !== 'OPTGROUP' || !c.dataset.own) continue; const xs = [...c.children].filter(o => !spOwnKey[o.value]).map(o => ({ key: o.value, name: o.textContent, r: null })); if (xs.length) own.push({ name: c.label, items: xs }); }   // (its CPU / GPU temperature go in the categories, below)
  const extra = [];
  for (const [k, nm] of [['cpu', 'CPU temperature'], ['gpu', 'GPU temperature']]) {
    const rk = spOwnKey[k](); if (!rk || gs.some(g => g.items.some(x => x.key === rk))) continue;
    const r = BYKEY.get(rk), g = gs.find(g => g.items.some(x => x.r && x.r.s === r.s));
    if (g) g.items.unshift({ key: rk, name: nm, r }); else extra.push({ name: SENS[r.s].short, items: [{ key: rk, name: nm, r }] });
  }
  return own.concat(gs, extra);
}
// what a place has picked: a one place's source, a category's readings
function spPicked(d) {
  if (d.sp.kind === 'one') { const v = d.s.value; return new Set([spOwnKey[v] ? spOwnKey[v]() || v : v]); }
  const sec = gxLayout().secs.find(x => x.id === GZ.sel); return new Set(sec ? sec.cells.map(c => c.key || spHeadKey(c.head)).filter(Boolean) : []);
}
const spFull = d => { if (d.sp.kind !== 'gz') return false; const sec = gxLayout().secs.find(x => x.id === GZ.sel); return !sec || sec.cells.length >= GX_MAX; };
// Storage: every reading as Storage has it (hidden ones out), by sensor, its own search and type
function spStoRows(kind, ty) {
  const tk = SP.q[kind].toLowerCase().split(/\s+/).filter(Boolean), counts = { all: 0 }, groups = []; let g = null;
  for (const r of READ) {
    if (r.key === BNECK || !SENS[r.s] || hidOf(r) || tk.some(t => !r.hay.includes(t))) continue;
    const t = spTy(r); counts.all++; counts[t] = (counts[t] || 0) + 1;
    if (ty !== 'all' && t !== ty) continue;
    if (!g || g.s !== r.s) { g = { s: r.s, name: SENS[r.s].name, rows: [] }; groups.push(g); }
    g.rows.push(r);
  }
  return { groups, counts };
}
const spHead = (k, name, n, shut) => '<div class="vrow g' + (shut ? ' collapsed' : '') + '" data-spt="' + esc(k) + '"><button class="tw" tabindex="-1">' + ICONS.chev + '</button><span class="gn" title="' + esc(name) + '">' + esc(name) + '</span><span class="gc">' + n + '</span></div>';
function spStoHtml(d) {
  const kind = d.sp.kind, { groups } = spStoRows(kind, SP.ty[kind]), have = spPicked(d), full = spFull(d);
  if (!groups.length) return '<div class="vempty">No readings match</div>';
  return groups.map(g => { const k = 's' + g.s, sh = SP.shut[kind].has(k) && !SP.q[kind]; return spHead(k, g.name, g.rows.length, sh) + (sh ? '' : g.rows.map(r => { const on = have.has(r.key);
    return '<div class="vrow r' + (on ? ' on' : full ? ' dim' : '') + '" role="option" aria-selected="' + on + '" tabindex="-1" data-spk="' + esc(r.key) + '" data-spn="' + esc(r.label) + '"><span class="ti t-' + r.t + '"></span><span class="lbl" title="' + esc(r.label) + '">' + esc(r.label) + '</span><span class="val">' + esc(valTxt(r)) + '</span>' + (on ? '<span class="inv">' + ICONS.check + '</span>' : '') + '</div>'; }).join('')); }).join('');
}
function spLayHtml(d) {
  const have = spPicked(d), full = spFull(d), gs = spGroups(d);
  if (!gs.length) return '<div class="vempty">No readings in your layout yet</div>';
  return gs.map(g => (g.name ? '<div class="dsel-g" role="presentation">' + esc(g.name) + '</div>' : '') + g.items.map(x => { const on = have.has(x.key);
    return '<button type="button" role="option" aria-selected="' + on + '" data-spk="' + esc(x.key) + '" data-spn="' + esc(x.name) + '"' + (on ? ' class="on"' : '') + (!on && full ? ' disabled' : '') + '><span>' + esc(x.name) + '</span>' + (on ? '<span class="sp-tk">' + ICONS.check + '</span>' : '') + '</button>'; }).join('')).join('');
}
// (while a search is typed the kinds it had stay, one with nothing found at 0 and dimmed, as Storage's list has them: its lines stay as many)
const spChips = kind => { const c = spStoRows(kind, 'all').counts, on = SP.ty[kind]; if (!SP.q[kind].trim()) SP.keep[kind] = new Set(SP_TYS.filter(t => c[t])); const kp = SP.keep[kind]; return SP_TYS.filter(t => c[t] || t === on || (kp && kp.has(t))).map(t => '<button class="chip' + (on === t ? ' on' : '') + (!c[t] ? ' zero' : '') + '" data-spc="' + t + '">' + (t === 'all' ? 'All' : TYPE_NAME[t]) + ' <span class="chn">' + (c[t] || 0).toLocaleString('en-US') + '</span></button>').join(''); };
const spSeg = on => '<span class="seg sp-seg" role="group"><i class="ind still"></i><button type="button" data-spv="layout"' + (on === 'layout' ? ' class="on"' : '') + '>Layout</button><button type="button" data-spv="sto"' + (on === 'sto' ? ' class="on"' : '') + '>Storage</button></span>';
const spSearch = q => '<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input class="sp-q" type="search" placeholder="Search sensors, labels, units" autocomplete="off" spellcheck="false" value="' + esc(q || '') + '"></div>';
function spSegInd(seg, glide) {
  const ind = seg.querySelector('.ind'), b = seg.querySelector('button.on'); if (!ind || !b) return;
  if (!glide || motionMode() === 'off') ind.classList.add('still');
  ind.style.transform = 'translateX(' + (b.offsetLeft - 2) + 'px)'; ind.style.width = b.offsetWidth + 'px';
  if (ind.classList.contains('still')) { void ind.offsetWidth; ind.classList.remove('still'); }
}
// (Storage's search and chips under the tabs open and shut as Customize's rows do)
function spFold(f, show) {
  if (motionMode() === 'off') { f.hidden = !show; return; }
  const was = f.hidden ? 0 : f.getBoundingClientRect().height, op = f.hidden ? 0 : +getComputedStyle(f).opacity;
  for (const a of f.getAnimations()) { a.onfinish = a.oncancel = null; a.cancel(); }
  f.hidden = false; const H = f.scrollHeight, from = { height: was + 'px', opacity: op };
  const a = show ? f.animate([from, { opacity: 1, offset: 0.4 }, { height: H + 'px', opacity: 1 }], { duration: czDur(), easing: CZ_E }) : f.animate([from, { opacity: op, offset: 0.45 }, { height: '0px', opacity: 0 }], { duration: czDur(), easing: CZ_E });
  a.onfinish = () => { if (!show) f.hidden = true; };
}
// (one list out by a third of the way, the other in after it: never two lists' words at once)
function spSwap(out, inn) {
  if (out === inn) return;
  if (motionMode() === 'off') { if (out) out.hidden = true; inn.hidden = false; return; }
  const D = czDur(); for (const el of [out, inn]) if (el) for (const a of el.getAnimations()) { a.onfinish = a.oncancel = null; a.cancel(); }
  inn.hidden = false;
  if (out && !out.hidden) { const a = out.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.round(D * 0.35), easing: 'ease-out' }); a.onfinish = () => { out.hidden = true; }; }
  inn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.round(D * 0.65), delay: Math.round(D * 0.35), easing: 'ease-out', fill: 'backwards' });   // (a wait, not a keyframe: the easing would start it before the other is gone)
}
const spCenter = L => { const on = L && L.querySelector('.on'); if (on) L.scrollTop = Math.max(0, on.offsetTop - L.clientHeight / 2 + on.offsetHeight / 2); };
// b: the dropdown
function spShow(b) {
  const same = dselOpen && dselOpen.b === b; dselClose(false); if (same || b.disabled) return;
  const kind = b.closest('#gcz') ? 'gz' : 'one', pair = b.closest('.hs-sel, .sp-pick'), s = kind === 'one' ? pair.querySelector('select[data-sp]') : null;
  if (kind === 'one' && (!s || !s.isConnected)) return;
  if (kind === 'gz' && !spCats('gz').length) SP.tab.gz = 'sto';   // (a layout with no readings yet, a new HW Deck: Storage, not an empty list)
  const m = document.createElement('div'); m.className = 'sp-m'; m.setAttribute('role', 'listbox');
  const d = { s, b, m, sp: { kind, anchor: b } };
  const lay = on => '<div class="smenu dsel-m sp-lst sp-dd"' + (on ? '' : ' hidden') + '>' + spLayHtml(d) + '</div>', sto = on => '<div class="sp-lst sp-rows"' + (on ? '' : ' hidden') + '>' + spStoHtml(d) + '</div>';
  const top = '<div class="sp-fold"' + (SP.tab[kind] !== 'sto' ? ' hidden' : '') + '>' + spSearch(SP.q[kind]) + '<div class="chips">' + spChips(kind) + '</div></div>';
  m.innerHTML = spSeg(SP.tab[kind]) + top + '<div class="sp-box">' + lay(SP.tab[kind] === 'layout') + sto(SP.tab[kind] === 'sto') + '</div>';
  document.body.appendChild(m);
  // (on the side with room for its tallest look, A's Storage tab; room on neither: its list as tall as the larger side
  // allows, as a dropdown's is, never past the window)
  const r = d.sp.anchor.getBoundingClientRect(), W = Math.min(innerWidth - 16, Math.max(r.width, 400)), chrome = 214, below = innerHeight - r.bottom - 12, above = r.top - 12;
  const up = 300 + chrome > below && above > below; d.sp.room = up ? above : below; m.querySelector('.sp-box').style.height = spBoxH(d) + 'px';   // (the room on its side less what the shown tab puts above the list)
  m.style.width = W + 'px'; m.style.left = Math.max(8, Math.min(r.left, innerWidth - W - 8)) + 'px';
  if (up) m.style.bottom = (innerHeight - r.top + 4) + 'px'; else m.style.top = (r.bottom + 4) + 'px';
  b.classList.add('on'); b.setAttribute('aria-expanded', 'true'); dselOpen = d;
  const seg = m.querySelector('.sp-seg'); if (seg) spSegInd(seg, false);
  if (motionMode() !== 'off') { m.style.transformOrigin = (up ? 'bottom ' : 'top ') + 'left'; m.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' }); }
  const L = m.querySelector('.sp-lst:not([hidden])'); spCenter(L);
  const R = m.querySelector('.sp-rows'); if (R) R.addEventListener('scroll', () => { if (R._raf) return; R._raf = requestAnimationFrame(() => { R._raf = 0; spSub(d); }); }, { passive: true });
  spSub(d);
  const f = L && (L.querySelector('.on') || L.querySelector('[data-spk]:not(:disabled):not(.dim)')); if (f) f.focus({ preventScroll: true });
}
// (Storage's rows in sight get their values: the same stream Customize's Storage list had)
function spSub(d) {
  const R = d.m.querySelector('.sp-rows'), keys = [];
  if (R && SP.tab[d.sp.kind] === 'sto') { const a = R.scrollTop - 90, z = R.scrollTop + R.clientHeight + 90; for (const x of R.querySelectorAll('[data-spk]')) if (x.offsetTop >= a && x.offsetTop <= z) keys.push(x.dataset.spk); }
  if (keys.join('\n') !== gzKeys.join('\n')) { gzKeys = keys; subscribe(); }
}
function spClosed(d) { if (gzKeys.length) { gzKeys = []; subscribe(); } }
// (its chips: the same ones stay the same buttons, so the lit one fades over; made again only when the kinds change)
function spChipsUp(c, kind) {
  const t = document.createElement('div'); t.innerHTML = spChips(kind); const a = [...c.children], b = [...t.children];
  if (a.length !== b.length || a.some((x, i) => x.dataset.spc !== b[i].dataset.spc)) { c.innerHTML = t.innerHTML; return; }
  a.forEach((x, i) => { if (x.className !== b[i].className) x.className = b[i].className; setText(x.lastElementChild, b[i].lastElementChild.textContent); });
}
// a list drawn again in place (its scroll kept); a row just ticked or unticked fades as a hover does. go: a type, a fold or
// the search asked for it, its rows glide as Storage's (go.top: from the list's top)
function spLists(d, changed, go) {
  const fk = d.m.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.spk : undefined;   // (the row the keys were on: on again after a toggle)
  for (const L of d.m.querySelectorAll('.sp-lst')) {
    if (L.hidden) { L._stale = true; continue; }   // (drawn when its tab is shown)
    L._stale = false;
    const was = changed ? new Set([...L.querySelectorAll('[data-spk].on')].map(x => x.dataset.spk)) : null, st = go && go.top ? 0 : L.scrollTop, tops = go ? rdTops(L, L) : null;
    L.innerHTML = L.classList.contains('sp-dd') ? spLayHtml(d) : spStoHtml(d); L.scrollTop = st; if (tops) rdMove(L, L, tops);
    if (fk !== undefined) { const nx = [...L.querySelectorAll('[data-spk]')].find(x => x.dataset.spk === fk); if (nx) nx.focus({ preventScroll: true }); }
    if (!changed || motionMode() === 'off') continue;
    for (const x of L.querySelectorAll('[data-spk]')) {
      const now = x.classList.contains('on'), then = was.has(x.dataset.spk); if (now === then) continue;
      const bg = getComputedStyle(x).backgroundColor;
      x.animate(now ? [{ backgroundColor: 'rgba(0, 0, 0, 0)' }, { backgroundColor: bg }] : [{ backgroundColor: 'rgb(38, 38, 38)' }, { backgroundColor: bg }], { duration: 140, easing: 'ease-out' });
      const tk = x.querySelector('.sp-tk, .inv'); if (tk) tk.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
    }
  }
  const c = d.m.querySelector('.chips'); if (c) spChipsUp(c, d.sp.kind);
  spSub(d);
}
function spPick(d, x) {
  if (x.disabled || x.classList.contains('dim')) return;
  const key = x.dataset.spk;
  if (d.sp.kind === 'one') {   // one source: picked, the menu closes
    const s = d.s, b = s.parentElement.querySelector('.dsel'), had = spPicked(d).has(key); dselClose(true);
    if (had) return;
    let o = [...s.options].find(y => y.value === key); if (!o) { o = new Option(x.dataset.spn, key); s.appendChild(o); }
    s.value = key; if (b) b.firstChild.innerHTML = dselLab(o);
    s._ptr = true; s.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  // a category's readings: in or out, the menu stays (renderGz hangs it from the new button, spAfter)
  const sec = gxLayout().secs.find(y => y.id === GZ.sel); if (!sec) return;
  const j = sec.cells.findIndex(c => (c.key || spHeadKey(c.head)) === key);
  d.sp.changed = true;
  if (j >= 0) gzEdit(G => { G.secs.find(y => y.id === GZ.sel).cells.splice(j, 1); });
  else if (sec.cells.length < GX_MAX) gzEdit(G => { G.secs.find(y => y.id === GZ.sel).cells.push({ key }); });
  d.sp.changed = false;
}
function spAfter() {
  const d = dselOpen; if (!d || !d.sp || d.sp.kind !== 'gz' || d.b.isConnected) return;
  const w = $('gcz').querySelector('.sp-pick'); if (!w) { dselClose(false); return; }
  d.b = w.querySelector('.dsel'); d.sp.anchor = d.b;
  if (!d.b) { dselOpen = null; dselGo(d.m); return; }
  d.b.classList.add('on'); d.b.setAttribute('aria-expanded', 'true');
  spLists(d, !!d.sp.changed);
}
function spClick(t, e) {
  const d = dselOpen, kind = d.sp.kind;
  const x = t.closest('[data-spk]'); if (x) { if (e && e.detail > 1 && kind === 'gz') return; spPick(d, x); return; }   // (a double click: one toggle, as the old list's + was)
  const tw = t.closest('[data-spt]'); if (tw) { const k = tw.dataset.spt; if (SP.shut[kind].has(k)) SP.shut[kind].delete(k); else SP.shut[kind].add(k); spLists(d, false, {}); return; }
  const c = t.closest('[data-spc]'); if (c) { if (c.classList.contains('zero')) return; SP.ty[kind] = c.dataset.spc; spLists(d, false, { top: true }); return; }
  const v = t.closest('[data-spv]');
  if (v && SP.tab[kind] !== v.dataset.spv) {   // A: Layout | Storage
    SP.tab[kind] = v.dataset.spv; const seg = v.parentElement; for (const y of seg.querySelectorAll('button')) y.classList.toggle('on', y === v); spSegInd(seg, true);
    const L = d.m.querySelector('.sp-dd'), R = d.m.querySelector('.sp-rows'), In = v.dataset.spv === 'sto' ? R : L;
    if (In._stale) { In._stale = false; In.innerHTML = In === R ? spStoHtml(d) : spLayHtml(d); }
    spFold(d.m.querySelector('.sp-fold'), v.dataset.spv === 'sto');
    { const bx = d.m.querySelector('.sp-box'), h0 = bx.getBoundingClientRect().height, h1 = spBoxH(d); if (Math.abs(h1 - h0) > 1) { bx.style.height = h1 + 'px'; if (motionMode() !== 'off') bx.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: czDur(), easing: CZ_E }); } }   // (its list to the new tab's height, with the fold)
    if (In === R) spSwap(L, R); else spSwap(R, L);
    spCenter(In); spSub(d);   // (the one picked in sight, set while it is still see-through)
  }
}
// (the list's height: the room on the menu's side less what is above the list in the tab shown: Storage its search and
// chips, Layout only the tab row; 60 to 300 px)
function spBoxH(d) { const sto = SP.tab[d.sp.kind] === 'sto'; let chrome = sto ? 214 : 52;
  const m = d.m, bx = m && m.querySelector('.sp-box');   // (measured once it is in the page: the chips wrap to more lines in a narrow menu)
  if (m && bx && m.isConnected) { const f = m.querySelector('.sp-fold'), fNow = f && !f.hidden ? f.getBoundingClientRect().height : 0, fFull = sto && f ? f.scrollHeight : 0; chrome = m.getBoundingClientRect().height - bx.getBoundingClientRect().height - fNow + fFull; }
  return Math.max(40, Math.min(300, Math.round((d.sp.room || 300) - chrome))); }
function spKey(e) {
  const d = dselOpen;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); dselClose(true); return; }
  if (e.key === 'Tab') { dselClose(true); return; }
  if (e.target.matches && e.target.matches('.sp-q') && !/^Arrow(Down|Up)$/.test(e.key)) return;   // (the search keeps its own keys)
  const L = d.m.querySelector('.sp-lst:not([hidden])'); if (!L) return;
  const items = [...L.querySelectorAll('[data-spk]')].filter(x => !x.disabled && !x.classList.contains('dim')), i = items.indexOf(document.activeElement);
  if (/^Arrow(Down|Up)$|^Home$|^End$/.test(e.key)) {
    e.preventDefault(); e.stopImmediatePropagation();
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    if (items[j]) { items[j].focus({ preventScroll: true }); items[j].scrollIntoView({ block: 'nearest' }); }
  } else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { e.preventDefault(); e.stopImmediatePropagation(); spPick(d, items[i]); }
}
function spVals() { if (!gzKeys.length) return; const ks = new Set(gzKeys); for (const v of dselOpen.m.querySelectorAll('.sp-rows [data-spk] .val')) { const k = v.parentElement.dataset.spk; if (!ks.has(k)) continue; const r = BYKEY.get(k); if (r) setText(v, valTxt(r)); } }
document.addEventListener('input', e => {
  const d = dselOpen; if (!d || !d.sp || !e.target.matches('.sp-q')) return;
  SP.q[d.sp.kind] = e.target.value; spLists(d, false, { top: true });
});
addEventListener('resize', () => { dselClose(false); closeSmenu(); });
document.addEventListener('scroll', e => { if (dselOpen && !dselOpen.m.contains(e.target)) dselClose(false); }, true);
// Tab and Shift+Tab: the next or last field in the settings (not their buttons); the one left applies first
function tabField(ev) {
  const f = ev.target; if (!f || !f.matches || !f.matches('#insp input:not([type=checkbox]):not([type=radio]), #insp textarea, #setbody input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color])')) return;
  const box = f.closest('#setbody') || insp;   // (Settings' fields too)
  const all = [...box.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]), textarea')].filter(x => !x.disabled && x.offsetParent && !x.closest('[inert]'));   // (not in a shut section)
  const n = all[all.indexOf(f) + (ev.shiftKey ? -1 : 1)]; if (!n) return;
  // (within the curve table: straight there, so the table doesn't sort its points under the next value)
  if (f.closest('#cTab') && n.closest('#cTab')) { n.focus({ preventScroll: false }); if (n.select) n.select(); return; }
  const q = ctlSel(n, box); f.blur();
  setTimeout(() => { const m = (q && box.querySelector(q)) || (n.isConnected ? n : null); if (m) { m.focus({ preventScroll: false }); if (m.select) m.select(); } }, 0);
}
function ctlSel(a, box) {
  const grp = a.parentElement && a.parentElement.closest('[id], [data-lay]'), gq = grp && box.contains(grp) ? (grp.id ? '#' + CSS.escape(grp.id) : '[data-lay="' + CSS.escape(grp.dataset.lay) + '"]') : null;
  const q = a.id ? '#' + CSS.escape(a.id) : a.dataset.sz ? '[data-sz="' + a.dataset.sz + '"]' : a.dataset.cw ? 'input[data-cw]' : a.dataset.csz ? '[data-csz="' + a.dataset.csz + '"]' :
    a.dataset.lay ? a.tagName.toLowerCase() + '[data-lay="' + CSS.escape(a.dataset.lay) + '"]' + (a.dataset.v != null ? '[data-v="' + CSS.escape(a.dataset.v) + '"]' : '') :
    a.tagName === 'BUTTON' && a.dataset.v != null && gq ? gq + ' button[data-v="' + CSS.escape(a.dataset.v) + '"]' :
    a.dataset.i != null && a.dataset.j != null ? '#cTab input[data-i="' + CSS.escape(a.dataset.i) + '"][data-j="' + CSS.escape(a.dataset.j) + '"]' :   // (a fan curve point's field)
    a.dataset.del != null ? '[data-del="' + CSS.escape(a.dataset.del) + '"]' : null;   // (a list or a button with no id: by its group)
  return q;
}
function inspFocus(box) {
  const a = document.activeElement;
  if (!a || !box.contains(a)) return () => {};
  const q = ctlSel(a, box);
  return () => {
    let e = q && box.querySelector(q);
    if (e && e.disabled) e = [...(e.closest('.btnrow, .seg, .fld') || box).querySelectorAll('button:not(:disabled), input:not(:disabled)')][0] || $('inspClose');   // (Own row, Reset, Level: off once done)
    if (!e && q) e = (q.startsWith('[data-del') ? [...box.querySelectorAll('[data-del]')].pop() : null) || $('inspClose');   // (gone: a curve point removed, Remove cell)
    if (e && e !== document.activeElement) e.focus({ preventScroll: true });
  };
}
// the panel's title: the item's own name (RAM STICK 2, not Cell), what it is said first to a screen
// reader; a name cut short whole in its tip
function inspTitle(kind, name) {
  const t = $('inspTitle'), k = kind + '|' + name;
  if (t._k !== k) { t._k = k; t.innerHTML = (kind ? '<span class="sr">' + kind + ', </span>' : '') + esc(name); }
  t.title = t.scrollWidth > t.clientWidth + 1 ? name : '';
}
function renderInsp() {
  inspCatLater = false;
  const box = $('insp'), refocus = inspFocus(box);
  const c = sel && S.L.cells[sel], cat = !c && selCat ? catById(selCat) : null, wasOpen = DR.R.el.classList.contains('open');
  syncDrawers();
  inspTitle(c ? 'Cell' : cat ? 'Category' : '', c ? nameIn(sel) : cat ? cat.name : S.screen === 'overview' ? 'Overview' : VNAME[S.screen]);
  $('inspBack').classList.toggle('none', !c && !cat);
  if (!S.edit) return;
  // (another cell, category or the view: the new content fades in over the old, as a Game cell's flip; its own redraws
  // stay instant. Its segments' picks are pills that slide, as Settings')
  // (the same cell drawn again: its rows grow and fold; a category's or the view's too, in the same view and on a click or a
  // key, not as the window's size changes them)
  const sk = sel || selCat || '', same = box._sk === sk && (!!c || box._skV === S.screen), sw = segSnap(box), mo = same && wasOpen && (c || performance.now() - userAt < 2500) ? moSnap(box, INSP_MO) : null;
  const lk0 = mo && !c ? box.querySelector('.look.on') : null, end = () => { if (lk0) lookSlide(box, lk0.dataset.v); dselUp(box); segPills(box, sw); refocus(); szlAfter(); if (mo) moReveal(box.closest('.insp'), moIn(box, mo)); };
  if (box._sk !== undefined && !same && wasOpen && motionMode() !== 'off') box.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: motionOn() ? 200 : 150, easing: EASE });
  box._sk = sk; box._skV = S.screen; secReset(sk);
  if (cat) { box.innerHTML = catPanel(cat); end(); return; }
  if (!c) { box.innerHTML = viewPanel(); end(); return; }
  const r = c.key ? BYKEY.get(c.key) : null, sen = r ? SENS[r.s] : null;
  const g = c.gates || { mode: 'none', dir: 'above', y: NaN, r: NaN, hold: 3 };
  const unit = c.pred ? 'RPM' : unitOf(r), lk = c.pred ? 1 : gbK(r);
  const num = x => (x == null || !isFinite(x)) ? '' : x, numL = x => (x == null || !isFinite(x)) ? '' : Math.round(x * lk * 1e4) / 1e4;   // (lines in GB for memory)
  let h = '<div class="src">' + (c.pred ? '<span>Predicted fan: no sensor, its rpm comes from the curve below.</span>'
    : r ? '<span>' + esc(sen.name) + '</span><span style="color:var(--fg)" title="' + esc(r.key) + '">' + esc(r.label) + '</span>'
    : '<span style="color:' + (isPause(c) ? 'var(--dim)' : '#e08a8d') + '">' + (isPause(c) ? 'HWiNFO isn\'t sharing this reading right now' : sensorHere(c) ? (neverHere(c) ? 'HWiNFO has never shared this reading on this PC' : 'HWiNFO hasn\'t shared this reading for 7 days') : 'Not on this PC' + (c.match ? ': ' + esc(c.match.replace('|', ', ')) : '')) + '</span><span class="k">' + esc(c.key) + '</span>') + '</div>';
  // its name: one field, for every view or for this one only
  const cl = cellLook(sel), V = VNAME[S.screen], vnm = cl.name != null || (!!nmOnly && nmOnly.cid === sel && nmOnly.vn === S.screen);
  const own = VIEWS.filter(v => v !== S.screen && cellLook(sel, v).name != null);   // (other views with a name of their own: said under the field)
  h += '<div class="fld"><span>Name</span>' + (vnm ? '<input id="lvName" aria-label="Name in ' + V + '" maxlength="' + NAME_MAX + '" value="' + esc(cl.name || '') + '" placeholder="' + esc(cellName(c)) + '">'
    : '<input id="iName" aria-label="Name" maxlength="' + NAME_MAX + '" value="' + esc(c.name || '') + '" placeholder="' + esc(r ? ownLabel(r) : c.pred ? 'Predicted fan' : '') + '">') +
    chipsH('nscope', [['all', 'All views'], ['one', 'Only ' + V]], x => x === 'one' ? vnm : !vnm && !own.length, '', 'Name for') + '</div>' +
    (own.length ? '<span class="hint">' + own.map(v => esc(VNAME[v] + ': ' + cellLook(sel, v).name)).join(', ') + '</span>' : '');
  h += cellLayHtml(sel, c);
  // decimals and the graph as chips; the bottleneck is a call, not a number: no decimals, no lines
  const bn = isBneck(c);
  const gOn = c.graph !== false;
  h += secH('display', 'Display', (bn ? (gOn ? '15 min bar shown' : '15 min bar hidden') : (gOn ? 'Graph shown' : 'Graph hidden') + ', decimals ' + (c.dec == null ? 'auto' : c.dec)),
    '<div class="two">' + segL(bn ? '15 min bar' : 'Graph', 'graph', [[1, 'Show'], [0, 'Hide']], gOn ? 1 : 0) +
    (bn ? '<span></span>' : '<label class="fld"><span>Decimals</span><select data-lay="dec">' + [['', 'Auto'], [0, '0'], [1, '1'], [2, '2'], [3, '3']].map(([v, t]) => '<option value="' + v + '"' + (String(v) === String(c.dec == null ? '' : c.dec) ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>') + '</div>', false);
  if (!c.pred && !bn) {
    let lb = '<div class="seg pills" id="iMode" role="group" aria-label="Lines">' + [['none', 'None'], ['y', 'Yellow'], ['yr', 'Yellow + Red']].map(([v, t]) => '<button data-v="' + v + '" class="' + (g.mode === v ? 'on' : '') + '" aria-pressed="' + (g.mode === v) + '">' + t + '</button>').join('') + '</div>';
    if (g.mode !== 'none') {
      lb += '<div class="seg pills" id="iDir" role="group" aria-label="Bad when">' + [['above', 'Bad when above'], ['below', 'Bad when below']].map(([v, t]) => '<button data-v="' + v + '" class="' + (g.dir === v ? 'on' : '') + '" aria-pressed="' + (g.dir === v) + '">' + t + '</button>').join('') + '</div>';
      const o = g.other && typeof g.other === 'object' ? g.other : null, osd = g.dir === 'below' ? 'above' : 'below', side = (d, t) => o ? (d === 'below' ? 'Low: ' + t.toLowerCase() : 'High: ' + t.toLowerCase()) : t;
      lb += '<div class="two"><label class="fld gate-y"><span>' + side(g.dir, 'Yellow') + ' ' + esc(unit) + '</span><input id="iY" aria-describedby="gErr" type="number" step="any" value="' + numL(g.y) + '"></label>' +
           (g.mode === 'yr' ? '<label class="fld gate-r"><span>' + side(g.dir, 'Red') + ' ' + esc(unit) + '</span><input id="iR" aria-describedby="gErr" type="number" step="any" value="' + numL(g.r) + '"></label>' : '<span></span>') + '</div>';
      lb += '<div class="err" id="gErr"></div><div class="scale" id="gScale"></div>';
      // hold, fade and the other side folded under one line; open while the other side or a fade is set
      const more = moreOpen.has(sel) ? moreOpen.get(sel) : !!o || Number.isFinite(g.fade);
      lb += '<button class="more' + (more ? ' open' : '') + '" id="iMore" aria-expanded="' + more + '"' + (more ? ' aria-controls="iMoreBox"' : '') + '><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3.5 2l3 3-3 3"/></svg>Hold, fade, also bad when ' + osd + '</button>';
      if (more) {
        lb += '<div class="morebox" id="iMoreBox"><label class="chk"><input type="checkbox" id="iOther"' + (o ? ' checked' : '') + '> Also bad when ' + osd + '</label>';
        if (o) lb += '<div class="two"><label class="fld gate-y"><span>' + side(osd, 'Yellow') + ' ' + esc(unit) + '</span><input id="iOY" aria-describedby="gErr" type="number" step="any" placeholder="none" value="' + numL(o.y) + '"></label>' +
          '<label class="fld gate-r"><span>' + side(osd, 'Red') + ' ' + esc(unit) + '</span><input id="iOR" aria-describedby="gErr" type="number" step="any" placeholder="none" value="' + numL(o.r) + '"></label></div>';
        lb += '<label class="fld"><span>Hold before it changes colour, in seconds</span><input id="iHold" type="number" min="0" step="1" value="' + num(g.hold) + '"></label>';
        lb += '<label class="fld"><span>Fade in before a line ' + esc(unit) + '</span><input id="iFade" type="number" min="0" step="any" placeholder="auto" value="' + (Number.isFinite(g.fade) ? numL(g.fade) : '') + '"></label></div>';
      }
    } else if (r) {
      const pre = presetFor(r), pins = c.key === 'hwdeck.0/12v';
      if (pre || pins) lb += '<span class="hint">' + (pins ? 'Only its pins\' balance turns it yellow.' + (pre ? ' ' : '') : '') + (pre ? 'Suggestion: <button class="linkbtn" id="iPreset">' + esc(pre.txt) + '</button>' : '') + '</span>';
    }
    const lu = unit ? ' ' + unit : '', lsum = g.mode === 'none' ? 'None' : (isFinite(g.y) ? 'Yellow ' + numL(g.y) + lu : 'Yellow not set') + (g.mode === 'yr' ? (isFinite(g.r) ? ', red ' + numL(g.r) + lu : ', red not set') : '') + (g.dir === 'below' ? ', bad when below' : '');
    h += secH('lines', 'Lines', lsum, lb, g.mode !== 'none');
  }
  if (isFanCell(c)) {
    const cv = c.curve;
    let cb = '', pts = '';
    if (!c.pred) cb += '<label class="chk"><input type="checkbox" id="iCurveOn"' + (cv ? ' checked' : '') + '> Track this fan against a curve</label>';
    if (cv) {
      const temps = READ.filter(x => x.t === 'temp'), tu = tempUnit(BYKEY.get(cv.src));
      if (cv.src && !BYKEY.has(cv.src)) temps.unshift({ key: cv.src, label: 'missing reading', s: -1 });
      if (!cv.src) temps.unshift({ key: '', label: 'Pick a temperature', s: -1 });   // (none yet: every real one is a change)
      const optTxt = x => x.label + (SENS[x.s] ? ' on ' + SENS[x.s].short : ''), cur = temps.find(x => x.key === cv.src);
      cb += '<label class="fld"><span>Driven by</span><select id="iSrc" title="' + esc(cur ? optTxt(cur) : '') + '">' + temps.map(x => '<option value="' + esc(x.key) + '"' + (x.key === cv.src ? ' selected' : '') + '>' + esc(optTxt(x)) + '</option>').join('') + '</select></label>';
      cb += '<div id="cChart"></div>';
      pts += '<div class="ptab" id="cTab"><span class="h">Temp ' + tu + '</span><span class="h">RPM</span><span></span>' +
        cv.pts.map((p, i) => '<input type="number" step="any" data-i="' + i + '" data-j="0" value="' + p[0] + '" aria-label="Point ' + (i + 1) + ', temp ' + tu + '"><input type="number" step="any" data-i="' + i + '" data-j="1" value="' + p[1] + '" aria-label="Point ' + (i + 1) + ', RPM"><button class="ib" data-del="' + i + '" title="Remove point" aria-label="Remove point ' + (i + 1) + '">' + ICONS.x + '</button>').join('') + '</div>';
      pts += '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="linkbtn" id="cAdd">+ Add point</button><button class="linkbtn" id="cPaste">Paste points</button></div>';
      pts += '<div id="cPasteBox" hidden><label class="fld"><span>Points as temp:rpm, Enter to apply</span><input id="cPasteIn" placeholder="40:500, 55:800, 65:1200"></label></div>';
      if (!c.pred) {
        const warn = cv.warn !== false;
        cb += '<label class="chk"><input type="checkbox" id="cWarn"' + (warn ? ' checked' : '') + '> Warn when it is off the curve</label>';
        cb += '<div class="two"><label class="fld"><span>Tolerance &plusmn;%</span><input id="cTol" type="number" min="1" step="1" value="' + cv.tol + '"></label>' +
          (warn ? '<label class="fld"><span>Hold, in seconds</span><input id="cHold" type="number" min="0" step="1" value="' + cv.hold + '"></label>' : '') + '</div>';
        pts += '<span class="hint" id="cHint">' + (warn ? 'Tolerance: how far from the curve still counts as on it. Hold: how long it has to stay off before it warns, since a fan takes a few seconds to catch up with the temperature.'
          : 'Off the curve, it only shows how far off it is: it never turns yellow, goes in the warning history or counts as a session warning. Tolerance: how far from the curve still counts as on it.') + '</span>';
      }
      cb += '<div class="cstat" id="cStat"></div>';
      cb = cb.replace('<div id="cChart"></div>', '<div id="cChart"></div>' + secH('pts', 'Points as numbers', plural(cv.pts.length, 'point'), pts, false, true));
    }
    const srcR = cv && BYKEY.get(cv.src);
    h += secH('curve', 'Fan curve', cv ? 'On' + (srcR ? ', ' + srcR.label : '') : 'Off', cb, true, false, 'curve');
  }
  h += '<div class="fgrp"><div class="btnrow">' + (isMissing(c) && !isPause(c) ? '<button class="btn" id="iRelink">Re-link</button>' : '') +
    '<button class="btn" id="iOpen">Open graphs</button><button class="btn warn" id="iRemove" aria-keyshortcuts="Delete">Remove cell<span class="kb" aria-hidden="true">Del</span></button></div></div>';
  const e0 = same && wasOpen ? $('gErr') : null, say0 = e0 ? e0._say : undefined;
  box.innerHTML = h;
  dselUp(box); segPills(box, sw); refocus(); szlAfter();
  if (say0 !== undefined && $('gErr')) $('gErr').textContent = $('gErr')._say = say0;   // (the lines' red words as they were: a click that ends or brings them folds them too, errSay)
  tickInsp();
  if (mo) moReveal(box.closest('.insp'), moIn(box, mo));   // (after its numbers and chart are in: measured at their size)
}
// a category's look picked, drawn again: the last one lit for a frame, then the new one, so the light fades over (as pickSlide;
// before anything reads the new page's layout, or it would turn around at its start)
function lookSlide(box, v) {
  const b = box.querySelector('.look.on'), a = [...box.querySelectorAll('.look')].find(x => x.dataset.v === v); if (!a || !b || a === b) return;
  for (const x of [a, b]) x.classList.toggle('on'); void box.offsetWidth; for (const x of [a, b]) x.classList.toggle('on');
}
// a switch drawn again in its new state: back in its old one for a frame, then let go, so its knob slides (as togSlide)
function chkSlide(id) {
  const x = $(id); if (!x || motionMode() === 'off') return; const on = x.checked;
  x.classList.add('still'); x.checked = !on; void x.offsetWidth; x.classList.remove('still'); x.checked = on;
}
// the words under the lines' fields: growing in or folding away as they come or go while you type (the old ones stay till it
// is shut); just there in a drawer drawn anew, moIn eases that
function errSay(el, msg) {
  const was = el._say; if (was === msg) return; el._say = msg;
  if (msg || was === undefined) el.textContent = msg;
  if (was !== undefined && !was !== !msg) boxFold(el, !!msg, 260, () => { if (!el._say) el.textContent = ''; });
}
const INSP_MO = '#insp > *, #insp .fgrp > *, #insp .fsbc > *, #insp .morebox > *, #insp .two > *';   // (the fields side by side too)
// new lines start a little past where the value is now, on its bad side, at the cell's decimals (nothing without a value)
// Yes/No lines saved by older builds sat where a Yes/No reading never gets (2, 3; -1 below): moved onto its values
function ynFixLines(g) {
  if (!g || g.mode === 'none') return false;
  const up = g.dir !== 'below', off = x => Number.isFinite(x) && (up ? x > 1 : x < 0), oy = off(g.y), or = off(g.r);
  if (!oy && !or) return false;
  if (g.mode === 'yr') { g.y = 0.5; g.r = up ? 1 : 0; } else { if (oy) g.y = up ? 1 : 0; if (or) delete g.r; }   // (a Yellow cell's kept red: gone, seeded again with Yellow + Red)
  return true;
}
function ynFixAll() { let n = 0; for (const id in S.L.cells) { const c = S.L.cells[id], r = c.key ? BYKEY.get(c.key) : null; if (r && isYN(r) && ynFixLines(c.gates)) n++; } return n > 0; }
function seedLines(c, r, again) {
  const g = c.gates, gk = gbK(r), v = r && r.v != null ? r.v * gk : null;   // (in what the cell shows: GB for memory)
  if (v == null || g.mode === 'none' || (isFanR(r) && v <= 0)) return;   // nothing to go on (a fan standing still): the fields stay empty
  if (isYN(r)) {   // (a Yes/No reading is 0 or 1: a line past where it is now could never be reached)
    const up = g.dir !== 'below';
    if (g.mode === 'yr') {   // (two lines on two values: yellow halfway, red on the bad value; it goes red, never yellow)
      if (again || !Number.isFinite(g.y) || (up ? g.y >= 1 : g.y <= 0)) g.y = 0.5;
      if (again || !Number.isFinite(g.r) || gatesBad(g) || (up ? g.r > 1 : g.r < 0)) g.r = up ? 1 : 0;
    } else if (again || !Number.isFinite(g.y)) g.y = up ? 1 : 0;
    return;
  }
  const sy = again || !Number.isFinite(g.y), sr = g.mode === 'yr' && (again || !Number.isFinite(g.r));   // (what this seeds; typed lines stay)
  const dec = decOfCell(c, r), step = Math.pow(10, -dec);
  const past = (x, k) => (+(x + (g.dir === 'below' ? -1 : 1) * Math.max(Math.abs(x) * k, step)).toFixed(dec)) || 0;   // (|| 0: never -0)
  if (again || !Number.isFinite(g.y)) g.y = past(v, g.dir === 'below' ? 0.2 : 0.15) / gk;
  if (g.mode === 'yr' && (again || !Number.isFinite(g.r))) g.r = past(g.y * gk, g.dir === 'below' ? 0.3 : 0.12) / gk;
  if (r.unit === '%' && g.dir !== 'below' && v <= 100) {   // (a share that doesn't pass 100: seeded lines past it would never warn)
    if (sy && g.y > 99) g.y = g.mode === 'yr' ? 95 : 99;
    if (sr && g.r > 100 && g.y < 100) g.r = 100;
  }
  if (g.dir === 'below' && v >= 0) {   // (a reading at or over zero: a line under zero would never warn: left to be typed)
    if (sy && g.y < 0) g.y = NaN;
    if (sr && !(g.r >= 0)) g.r = NaN;
  }
}
function presetFor(r) {
  const sn = SENS[r.s] ? SENS[r.s].name : '';
  if (r.key === CONN) return { txt: 'yellow 9.2, red 9.5 A, bad when above', g: Object.assign({}, CONN_LINES) };
  if (r.t === 'temp' && /distance to tj ?max/i.test(r.label)) {   // (how far under the throttle point: lower is worse)
    const f = r && isF(r.unit) ? 9 / 5 : 1, y = Math.round(10 * f), red = Math.round(5 * f);
    return { txt: 'yellow ' + y + ', red ' + red + ', bad when below', g: { mode: 'yr', dir: 'below', y, r: red, hold: 3 } };
  }
  if (r.t === 'temp') {
    const gpu = /GPU/i.test(sn + r.label), y = cToU(gpu ? 80 : 85, r), red = cToU(gpu ? 90 : 95, r);
    return { txt: 'yellow ' + y + ', red ' + red + ', bad when above', g: { mode: 'yr', dir: 'above', y, r: red, hold: 3 } };
  }
  if (r.unit === 'FPS') return { txt: 'yellow 60, red 30, bad when below while a game is in front', g: { mode: 'yr', dir: 'below', y: 60, r: 30, hold: 2 } };
  if (r.unit === '%') return { txt: 'yellow 95, bad when above', g: { mode: 'y', dir: 'above', y: 95, r: NaN, hold: 10 } };
  return null;
}
function tickInsp() {
  const c = sel && S.L.cells[sel]; if (!c || !S.edit) return;
  const e = evalCell(sel, c, true, true);
  const sc = $('gScale');
  if (sc && c.gates && c.gates.mode !== 'none') {
    const g = c.gates;
    const og = g.other && typeof g.other === 'object' ? g.other : null, oset = og && (Number.isFinite(og.y) || Number.isFinite(og.r)), osd = g.dir === 'below' ? 'above' : 'below';
    const bad = !Number.isFinite(g.y) ? 'Set the yellow value.' : gatesBad(g) ? 'Red has to be ' + (g.dir === 'below' ? 'below' : 'above') + ' yellow.' : (g.mode === 'yr' && !Number.isFinite(g.r)) ? 'Set the red value.' :
      og && !oset ? 'Set a yellow or red value for when it is too ' + (osd === 'below' ? 'low' : 'high') + '.' : oset && !otherOf(g) ? 'When it is ' + (osd === 'below' ? 'low' : 'high') + ', its lines have to be ' + (osd === 'below' ? 'under ' : 'over ') + lnTxt(g.y * gbK(c.key ? BYKEY.get(c.key) : null), decOfCell(c, c.key ? BYKEY.get(c.key) : null), c.key ? BYKEY.get(c.key) : null, g.dir === 'below') + (Number.isFinite(og.y) && Number.isFinite(og.r) ? ', with red ' + (osd === 'below' ? 'under' : 'over') + ' yellow' : '') + '.' : '';
    errSay($('gErr'), bad);
    { const oth = /when it is|too (low|high)/.test(bad); for (const id of ['iY', 'iR', 'iOY', 'iOR']) { const f = $(id); if (f) f.setAttribute('aria-invalid', !!bad && (id.startsWith('iO') ? oth : !oth)); } }
    const s = c.key ? series(c.key, HLEN).filter(isFinite) : [];
    if (e.v != null) s.push(e.v);
    let mn = s.length ? Math.min(...s) : 0, mx = s.length ? Math.max(...s) : 1;
    const og2 = otherOf(g), marks = [g.y, g.mode === 'yr' ? g.r : NaN, og2 && og2.y !== undefined ? og2.y : NaN, og2 && og2.r !== undefined ? og2.r : NaN].filter(Number.isFinite);
    for (const x of marks) { mn = Math.min(mn, x); mx = Math.max(mx, x); }
    const pad = (mx - mn || 1) * 0.15; mn -= pad; mx += pad;
    // (the range held while the series and the lines still fit in it, and it isn't over twice too wide: the bar and the
    // ticks stay put while the marker glides)
    { const hk = sel + '|' + marks.join(); if (sc._hk === hk && sc._mn <= mn + pad && sc._mx >= mx - pad && sc._mx - sc._mn <= (mx - mn) * 2) { mn = sc._mn; mx = sc._mx; } else { sc._hk = hk; sc._mn = mn; sc._mx = mx; } }
    const P = x => Math.max(0, Math.min(100, (x - mn) / (mx - mn) * 100));
    // the scale in zones: normal, yellow, red, by where each stretch of it is by the lines (both sides)
    const cuts = [mn, ...marks.filter(x => x > mn && x < mx).sort((x, y) => x - y), mx], zc = ['#1f2a22', '#4d4317', '#4a1e21'];
    const bar = cuts.slice(1).map((z, i) => '<i style="width:' + Math.max(0, P(z) - P(cuts[i])) + '%;background:' + zc[gateLevel(g, (cuts[i] + z) / 2).raw] + '"></i>').join('');
    const r = c.key ? BYKEY.get(c.key) : null, dec = decOfCell(c, r);
    // (the bar and the marks drawn again only when they move by a whole percent; the now marker glides on its own layer)
    const R1 = x => Math.round(P(x));
    const stat = '<div class="bar">' + bar.replace(/width:([\d.]+)%/g, (m, w) => 'width:' + Math.round(+w) + '%') + '</div>' + (e.v != null ? '<div class="mkw"><span class="mk"></span><span class="tk now" style="left:0;top:-12px;color:var(--fg)"></span></div>' : '') +
      marks.map(x => '<span class="tk" style="left:' + R1(x) + '%">' + (isYN(r) ? lnTxt(x, dec, r, (x === g.y || (g.mode === 'yr' && x === g.r)) === (g.dir === 'below')) : fmtV(x, dec, r)) + '</span>').join('');
    const k = sel + '|' + stat;
    if (sc._k !== k) { const ow = sc.querySelector('.mkw'), ot = ow && ow.style.transform; sc._k = k; sc.innerHTML = stat; const nw = sc.querySelector('.mkw'); if (nw && ot) { nw.style.transform = ot; void nw.offsetWidth; } }   // (from where it was, not a jump on a rebuild)
    const mw = sc.querySelector('.mkw');
    if (mw && e.v != null) { mw.style.transform = 'translateX(' + P(e.v).toFixed(2) + '%)'; setText(mw.querySelector('.tk.now'), 'now ' + fmtV(e.v, dec, r)); }
  }
  if ($('cChart') && c.curve) drawCurveSvg(c, e);
  const st = $('cStat');
  if (st && c.curve) {
    const src = BYKEY.get(c.curve.src);
    if (c.pred) { st.className = 'cstat'; st.textContent = !src ? 'Its temperature reading is not on this PC: pick another one above' : src.v != null ? 'At ' + fmt(src.v, 0) + ' ' + tempUnit(src) + ' the curve gives ' + fmt(e.v, 0) + ' rpm' : 'Its temperature reading has no value yet'; }
    else if (e.curve) {
      const off = Math.abs(e.curve.dev) > c.curve.tol;
      st.className = 'cstat' + (off && c.curve.warn !== false ? ' y' : '');
      st.textContent = 'Now ' + fmt(e.v, 0) + ' rpm, the curve expects ' + fmt(e.curve.exp, 0) + ' at ' + fmt(e.curve.src.v, 0) + ' ' + tempUnit(e.curve.src) + ': ' + (off ? Math.abs(Math.round(e.curve.dev)) + '% ' + (e.curve.dev < 0 ? 'under' : 'over') : 'on curve');
    } else { st.className = 'cstat'; st.textContent = 'Waiting for values'; }
  }
}
let dragPt = null, curveWait = null;
// gridlines on round numbers: a step of 1, 2, 2.5 or 5 times a power of ten, about n of them
function niceAxis(max, n) {
  const raw = Math.max(max, 1) / n, pw = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * pw).find(x => x >= raw);
  return { step, max: Math.ceil(max / step) * step };
}
const kLabel = v => v >= 1000 ? (v / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 }) + 'k' : String(v);
function curveRange(src) { return isF(src && src.unit) ? { min: 32, max: 212, step: 36 } : { min: 0, max: 100, step: 20 }; }
function drawCurveSvg(c, e) {
  const box = $('cChart'); const W = 270, H = 160, l = 34, rr = 8, t = 8, b = 22;
  const pts = c.curve.pts.slice().sort(ptOrd);
  const src0 = BYKEY.get(c.curve.src), fh = isF(src0 && src0.unit), xmin = fh ? 68 : 20, xmax = fh ? 212 : 100, xstep = fh ? 36 : 20;
  // (while a point is dragged, the scale it started with: one drawn from the point just set ran away under the pointer)
  const top = dragPt && dragPt.top != null ? dragPt.top : Math.max(500, Math.max(...pts.map(p => p[1]), e.v || 0) * 1.15);
  const ax = niceAxis(top, 4), ymax = ax.max;
  const X = v => l + (Math.max(xmin, Math.min(xmax, v)) - xmin) / (xmax - xmin) * (W - l - rr), Y = v => t + (1 - v / ymax) * (H - t - b);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" id="cSvg" role="img" aria-label="Fan curve">';
  for (let x = xmin; x <= xmax; x += xstep) s += '<line x1="' + X(x) + '" x2="' + X(x) + '" y1="' + t + '" y2="' + (H - b) + '" stroke="' + gv('#202020') + '"/><text x="' + X(x) + '" y="' + (H - 7) + '" fill="#6a6a6a" font-size="9" text-anchor="middle">' + x + '\u00b0</text>';
  for (let v = 0; v <= ymax + 1e-9; v += ax.step) s += '<line x1="' + l + '" x2="' + (W - rr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="' + gv('#202020') + '"/><text x="' + (l - 4) + '" y="' + (Y(v) + 3) + '" fill="#6a6a6a" font-size="9" text-anchor="end">' + kLabel(v) + '</text>';
  // past its first and last points a fan keeps their speed: dashed to the edges
  const p0 = pts[0], pn = pts[pts.length - 1];
  if (pts.length) s += '<path d="M' + l + ' ' + Y(p0[1]) + ' L' + X(p0[0]) + ' ' + Y(p0[1]) + ' M' + X(pn[0]) + ' ' + Y(pn[1]) + ' L' + (W - rr) + ' ' + Y(pn[1]) + '" fill="none" style="stroke: var(--edit)" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.6"/>';
  s += '<polyline points="' + pts.map(p => X(p[0]) + ',' + Y(p[1])).join(' ') + '" fill="none" style="stroke: var(--edit)" stroke-width="1.6"/>';
  const src = BYKEY.get(c.curve.src);
  // where the fan is now goes under the points, so a point on top of it can still be dragged
  if (src && src.v != null && e.v != null) {
    const off = e.curve && Math.abs(e.curve.dev) > c.curve.tol && c.curve.warn !== false;
    s += '<g pointer-events="none"><line x1="' + X(src.v) + '" x2="' + X(src.v) + '" y1="' + t + '" y2="' + (H - b) + '" stroke="' + gv('#3a3a3a') + '" stroke-dasharray="2 3"/><circle cx="' + X(src.v) + '" cy="' + Y(e.v) + '" r="4.5" fill="' + (off ? '#e6c84a' : '#e0e0e0') + '" stroke="' + gv('#0f0f0f') + '" stroke-width="1.5"/></g>';   // (a dark ring: it shows on a white curve too)
  }
  c.curve.pts.forEach((p, i) => { s += '<circle class="pt" data-i="' + i + '" cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="5" fill="' + gv('#0f0f0f') + '" style="stroke: var(--edit)" stroke-width="1.6"/>'; });
  const sv = s + '</svg>'; if (box._h !== sv) { box._h = sv; box.innerHTML = sv; }   // (only when it changed)
  box._scale = { l, t, W, H, b, rr, xmin, xmax, ymax, top };
}
const insp = $('insp');
// back: a cell's settings to its category's, a category's to the view's
$('inspBack').onclick = () => { const c = sel && catOf(sel); if (c) { selectCat(c.id); unhover($('inspBack')); } else if (selCat) { DR.R.pinned = true; clearSel(); saveState(); } };   // (the view's settings it led to stay out)
$('inspClose').onclick = () => { const d = DR.R; clearTimeout(d.t); d.hover = false; d.pinned = false; d.byPick = false; clearSel(); saveState(); };
function setCell(fn, withUndo) {
  const c = S.L.cells[sel]; if (!c) return;
  if (withUndo) nudgeQuiet();
  const before = withUndo ? snapOf() : null;
  fn(c);
  if (withUndo) { if (snapOf() === before) return; pushUndo(before); syncUndo(); }   // clicking what is already on changes nothing
  saveState(); syncSaves();
}
let editSnap = false;   // typing in a field takes one undo step, not one per key
insp.addEventListener('focusin', e => { if (e.target.matches('input')) editSnap = false; });
insp.addEventListener('input', e => {
  const c = S.L.cells[sel]; if (!c) return; const t = e.target;
  // (only for what is typed: a box, a list or a size takes its own step when it changes)
  if (!editSnap && t.id !== 'cPasteIn' && t.type !== 'checkbox' && t.tagName !== 'SELECT' && !(t.dataset && (t.dataset.sz || t.dataset.lay))) { nudgeQuiet(); snap(); syncUndo(); editSnap = true; }
  else if (t.dataset && t.dataset.sz) nudgeQuiet();   // (a size takes its own step on change, from the nudged size: no redraw under the typing)
  if (t.id === 'iName') {
    setCell(c => { c.name = t.value.trim() || undefined; }); inspTitle('Cell', nameIn(sel));
    const el = document.querySelector('#view .dc[data-cid="' + sel + '"] .tn > span, #view .dc[data-cid="' + sel + '"] .nm > span, #view .dc[data-cid="' + sel + '"] .gname > span');
    if (el) { el.textContent = nameIn(sel); nameFitSoon(); }   // (fitted again, as the Only <view> field's)
  }
  const lk = c.pred ? 1 : gbK(BYKEY.get(c.key));   // (memory lines are typed in GB, kept in MB)
  if (t.id === 'iOY' || t.id === 'iOR') { setCell(c => { const o = c.gates.other || (c.gates.other = {}), k = t.id === 'iOY' ? 'y' : 'r'; if (t.value === '' || !isFinite(Number(t.value))) delete o[k]; else o[k] = Number(t.value) / lk; }); tickInsp(); updateView(false, true); }
  if (t.id === 'iFade') { setCell(c => { if (t.value === '' || !isFinite(Number(t.value))) delete c.gates.fade; else c.gates.fade = Math.max(0, Number(t.value) / lk); }); tickInsp(); updateView(false, true); }
  if (t.id === 'iY' || t.id === 'iR' || t.id === 'iHold') { setCell(c => { const k = t.id === 'iY' ? 'y' : t.id === 'iR' ? 'r' : 'hold'; c.gates[k] = t.value === '' && k !== 'hold' ? NaN : k === 'hold' ? Math.min(1e9, Math.max(0, Number(t.value) || 0)) : Number(t.value) / lk; }); tickInsp(); updateView(false, true); }
  if (t.id === 'cTol' || t.id === 'cHold') { if (t.value === '') return; setCell(c => { c.curve[t.id === 'cTol' ? 'tol' : 'hold'] = Math.max(t.id === 'cTol' ? 1 : 0, Number(t.value) || 0); }); tickInsp(); updateView(false, true); }
  if (t.dataset && t.dataset.i != null && t.closest('#cTab') && t.value !== '') { setCell(c => { c.curve.pts[Number(t.dataset.i)][Number(t.dataset.j)] = Number(t.value); }); tickInsp(); updateView(false, true); }
});
insp.addEventListener('change', e => {
  const t = e.target, c = S.L.cells[sel]; if (!c) return;
  if (t.id === 'cTol' || t.id === 'cHold') t.value = c.curve[t.id === 'cTol' ? 'tol' : 'hold'];   // what it keeps, not what was typed
  if (t.id === 'iHold' && c.gates && isFinite(c.gates.hold)) t.value = c.gates.hold;
  if (t.id === 'iSrc' && t.value) { setCell(c => { c.curve.src = t.value; }, true); subscribe(); renderInsp(); updateView(false, true); }
  if (t.id === 'cWarn') { setCell(c => { if (t.checked) delete c.curve.warn; else c.curve.warn = false; }, true); renderInsp(); chkSlide(t.id); updateView(false, true); }
  if (t.id === 'iOther') { setCell(c => { if (t.checked) c.gates.other = c.gates.other || {}; else delete c.gates.other; }, true); renderInsp(); chkSlide(t.id); updateView(false, true); }
  if (t.id === 'iCurveOn') {
    setCell(c => {
      // off keeps the curve aside, so on brings it back
      if (t.checked) {
        if (c.curveOff) { c.curve = c.curveOff; delete c.curveOff; }
        else {
          const src = guessTemp(c.key), streamed = new Set(cellKeys());
          c.curve = { src: src ? src.key : '', pts: startCurve(BYKEY.get(c.key), src), tol: 15, hold: 10 };
          // a temperature that isn't a cell has no fresh value here: centred again once the host sends its seconds
          if (src && (src.v == null || !streamed.has(src.key))) curveWait = { cid: sel, src: src.key };
        }
      } else { c.curveOff = c.curve; delete c.curve; }
    }, true);
    subscribe(); renderInsp(); chkSlide(t.id); renderView(false);
  }
});
insp.addEventListener('keydown', e => {
  if (e.target.id !== 'cPasteIn' || e.key !== 'Enter') return;
  const items = e.target.value.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  const pts = items.map(s => s.split(/\s*[:=]\s*|\s+/)).filter(p => p.length === 2 && p[0] !== '' && p[1] !== '' && p.every(x => isFinite(Number(x)))).map(p => p.map(Number));
  if (pts.length >= 2) { setCell(c => { c.curve.pts = pts.sort(ptOrd); }, true); renderInsp(); updateView(false, true); toast(plural(pts.length, 'point') + ' set' + (items.length > pts.length ? ', ' + (items.length - pts.length) + ' skipped, write them as temp:rpm' : '')); }
  else toast('Write the points as temp:rpm, separated by commas');
});
insp.addEventListener('click', e => {
  const c = S.L.cells[sel]; if (!c) return;
  const m = e.target.closest('#iMode button'), d = e.target.closest('#iDir button');
  if (m && m.dataset.v !== (c.gates ? c.gates.mode : 'none')) {
    setCell(c => {
      const g = c.gates || (c.gates = { mode: 'none', dir: 'above', y: NaN, r: NaN, hold: 3 });
      g.mode = m.dataset.v;
      const r = BYKEY.get(c.key), pre = r && presetFor(r);
      if (!Number.isFinite(g.y) && pre) { g.dir = pre.g.dir; g.y = pre.g.y; g.hold = pre.g.hold; if (g.mode === 'yr') g.r = pre.g.r; }   // the suggestion shown under them
      else if (!Number.isFinite(g.y) && isFanR(r)) g.dir = 'below';   // a fan is in trouble when it slows down or stops
      if (g.mode === 'yr' && !Number.isFinite(g.r) && pre && pre.g.mode === 'yr' && g.y === pre.g.y) g.r = pre.g.r;
      seedLines(c, r, false);
    }, true);
    renderInsp(); updateView(false, true);
  }
  if (d && !(c.gates && c.gates.dir === d.dataset.v)) {   // (the one already on: nothing changes)
    setCell(c => {
      const g = c.gates, o = g.other && typeof g.other === 'object' ? g.other : null; g.dir = d.dataset.v;
      // (lines on the other side too: the two sides trade places, or the other side's would be read the wrong way and
      // stop warning)
      if (o) { const w = { y: g.y, r: g.r }; g.y = Number.isFinite(o.y) ? o.y : NaN; g.r = Number.isFinite(o.r) ? o.r : NaN; g.other = {}; if (Number.isFinite(w.y)) g.other.y = w.y; if (Number.isFinite(w.r)) g.other.r = w.r; if (!otherOf(g)) delete g.other; }
      // lines that are now on the wrong side (picked for "above" before the direction) move to the new side
      const r = BYKEY.get(c.key), v = r ? r.v : null;
      if (v != null && (gatesBad(g) || (Number.isFinite(g.y) && (g.dir === 'below' ? v <= g.y : v >= g.y)))) seedLines(c, r, true);
    }, true);
    renderInsp(); updateView(false, true);
  }
  if (e.target.closest('#iMore')) {   // (in place: its chevron turns, the box grows in or folds away)
    const b = $('iMore'), open = b.getAttribute('aria-expanded') !== 'true', mb = $('iMoreBox'); moreOpen.set(sel, open);
    if (motionMode() === 'off') { renderInsp(); return; }
    if (!open) { b.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); b.removeAttribute('aria-controls'); if (mb) { mb.inert = true; for (const x of [mb, ...mb.querySelectorAll('[id]')]) x.removeAttribute('id'); sumFold(mb, false); } return; }
    renderInsp(); const nb = $('iMore'), nbox = $('iMoreBox');
    if (nb) { nb.classList.remove('open'); void nb.offsetWidth; nb.classList.add('open'); }
    if (nbox && !nbox.getAnimations().length) sumFold(nbox, true);   // (moIn grows it with the rest: one motion)
    return;
  }
  if (e.target.closest('#iPreset')) { const p = presetFor(BYKEY.get(c.key)); setCell(c => { c.gates = Object.assign({}, p.g); }, true); renderInsp(); updateView(false, true); }
  if (e.target.closest('#iRemove') && e.detail < 2) { inspGoneAt = performance.now(); const c = catOf(sel); removeCell(sel); if (c && !sel && S.L.cats.includes(c)) selectCat(c.id); }
  if (e.target.closest('#iRelink')) startRelink(sel);
  if (e.target.closest('#iOpen')) openDetail(sel);
  if (e.target.closest('#cAdd')) {
    // a new point goes into the widest gap, or past the last one while there is room on the chart
    const pts = c.curve.pts.slice().sort(ptOrd), top = curveRange(BYKEY.get(c.curve.src)).max;
    let at = -1, gap = 0;
    for (let i = 1; i < pts.length; i++) if (pts[i][0] - pts[i - 1][0] > gap) { gap = pts[i][0] - pts[i - 1][0]; at = i; }
    const last = pts[pts.length - 1] || [60, 1000];
    if (last[0] + 5 <= top) setCell(c => { c.curve.pts = [...pts, [Math.min(top, last[0] + 10), Math.round(last[1] * 1.2)]]; }, true);
    else if (gap >= 2) setCell(c => { const a = pts[at - 1], b = pts[at]; c.curve.pts = [...pts.slice(0, at), [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)], ...pts.slice(at)]; }, true);
    else toast('No room for another point');
    renderInsp();
  }
  if (e.target.closest('#cPaste')) { const b = $('cPasteBox'), show = b.hidden || b.inert, m = boxFold(b, show, 260); if (show) { $('cPasteIn').focus({ preventScroll: !!m }); moReveal(insp.closest('.insp'), m); }
    else if (m) { const sc = insp.closest('.insp'), cs = getComputedStyle(b); if (sc._czs) czScrollTo(sc, Math.max(0, Math.min(sc.scrollTop, Math.round(czHeld(sc) - parseFloat(cs.height) - moGap(b) - parseFloat(cs.marginTop) - sc.clientHeight))), null, m.first); } }   // (shut while its scroll into view still runs: back with the fold, not cut at its end)
  const del = e.target.closest('[data-del]');
  if (del && c.curve.pts.length > 2 && e.detail < 2) { inspGoneAt = performance.now(); setCell(c => { c.curve.pts.splice(Number(del.dataset.del), 1); }, true); renderInsp(); updateView(false, true); }
});
insp.addEventListener('pointerdown', e => { const pt = e.target.closest('.pt'); if (!pt || !e.isPrimary || dragPt) return; blurInsp(); nudgeQuiet(); dragPt = { i: Number(pt.dataset.i), moved: false, pid: e.pointerId, x0: e.clientX }; e.preventDefault(); });
document.addEventListener('pointermove', e => {
  if (!dragPt || e.pointerId !== dragPt.pid) return;
  const c = S.L.cells[sel], box = $('cChart'), svg = $('cSvg'); if (!c || !svg) return;
  if (!c.curve || !c.curve.pts[dragPt.i]) return;   // (its points changed under the drag)
  if (!dragPt.moved) { dragPt.moved = true; dragPt.pts0 = clone(c.curve.pts); dragPt.before = snapOf(); dragPt.top = box._scale.top; dragPt.ymax = box._scale.ymax; }   // (its undo step at the release; a click on a point is no undo step)
  const sc = box._scale, r = svg.getBoundingClientRect(), k = sc.W / r.width;
  const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
  const tv = Math.round(sc.xmin + (x - sc.l) / (sc.W - sc.l - sc.rr) * (sc.xmax - sc.xmin));
  const rv = Math.round((1 - (y - sc.t) / (sc.H - sc.t - sc.b)) * sc.ymax / 10) * 10;
  // (its temperature stays until the pointer moves sideways: one outside the chart's range jumped to its edge)
  if (!dragPt.side && Math.abs(e.clientX - dragPt.x0) >= 3) dragPt.side = true;
  c.curve.pts[dragPt.i] = [dragPt.side ? Math.max(sc.xmin, Math.min(sc.xmax, tv)) : dragPt.pts0[dragPt.i][0], Math.max(0, Math.min(dragPt.ymax, rv))];
  tickInsp();
  if (!dragPt.vt) dragPt.vt = setTimeout(() => { if (dragPt) { dragPt.vt = 0; updateView(false, true); } }, 120);   // (the view at most every 120 ms under the drag; the release draws it)
  const ins = $('cTab').querySelectorAll('input[data-i="' + dragPt.i + '"]'); if (ins.length === 2) { ins[0].value = c.curve.pts[dragPt.i][0]; ins[1].value = c.curve.pts[dragPt.i][1]; }
});
// a curve point let go with Escape: the points as they were, and the step its first move took goes too
function ptCancel() {
  const c = S.L.cells[sel], d = dragPt; dragPt = null;
  if (d && d.moved && d.pts0 && c && c.curve) { c.curve.pts = d.pts0; saveState(); syncSaves(); }   // (back as it was, on disk too: a save may have gone out mid-drag; no step was taken)
  syncDrawers(); renderInsp(); updateView(false, true);
}
const ptUp = e => {   // (a cancelled pointer ends it too: no point left following the next move)
  if (!dragPt || e.pointerId !== dragPt.pid) return;
  const moved = dragPt.moved, before = dragPt.before, c = S.L.cells[sel], was = c && c.curve ? JSON.stringify(c.curve.pts) : '';
  dragPt = null; syncDrawers(); if (c && c.curve) c.curve.pts.sort(ptOrd);
  if (moved && before && before !== snapOf()) { pushUndo(before); syncUndo(); }   // (the drag's one step; also a point only clicked: the table may have been left unsorted under it)
  if (moved || (c && c.curve && JSON.stringify(c.curve.pts) !== was)) { saveState(); syncSaves(); renderInsp(); }
};
document.addEventListener('pointerup', ptUp); document.addEventListener('pointercancel', ptUp);
// the points table goes back in order once you leave it (not while you type in it: rows would jump under you)
insp.addEventListener('focusout', e => {
  if (!e.target.closest('#cTab') || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#cTab'))) return;
  setTimeout(() => {
    const c = S.L.cells[sel]; if (!c || !c.curve || dragPt || document.activeElement && document.activeElement.closest && document.activeElement.closest('#cTab')) return;
    const was = JSON.stringify(c.curve.pts), now = c.curve.pts.slice().sort(ptOrd);
    if (JSON.stringify(now) === was) return;
    c.curve.pts = now; saveState(); syncSaves();
    for (const el of document.querySelectorAll('#cTab input[data-i]')) { const q = now[+el.dataset.i]; if (q) el.value = q[+el.dataset.j]; }
    tickInsp(); updateView(false, true);
  }, 0);
});
insp.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest && e.target.closest('#cTab')) e.target.blur(); });
// a line left wrong: the field shakes once as you leave it, and its edge takes its own colour (yellow or red, see
// cell-settings.css), so the eye finds which one. Not while you type in it.
insp.addEventListener('focusout', e => {
  const t = e.target; if (!['iY', 'iR', 'iOY', 'iOR'].includes(t.id)) return;
  setTimeout(() => {
    if (!t.isConnected) return;
    for (const id of ['iY', 'iR', 'iOY', 'iOR']) { const o = $(id); if (o && o !== t) o.classList.remove('left'); }
    const bad = t.getAttribute('aria-invalid') === 'true'; t.classList.toggle('left', bad);
    const f = t.closest('.fld'); if (!bad || !f || motionMode() === 'off') return;
    f.animate([{ translate: '0' }, { translate: '-6px', offset: 0.2 }, { translate: '6px', offset: 0.4 }, { translate: '-4px', offset: 0.6 }, { translate: '3px', offset: 0.8 }, { translate: '0' }], { duration: spdMs(300), easing: 'ease-out' });
  }, 0);
});

