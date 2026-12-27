// ---- its motion: the app's own, none with animations Off. What a
// drawing of an editor changed: a row or a tile that moved glides to its place (rowGlide, as a sort in Sessions), a new
// one fades in, switches and segments' pills slide, the page
// tabs' pill slides from where it was. czSnap before the drawing, czGlide after it ----
const czTileKey = t => { const b = t.matches('[data-hid], [data-tid]') ? t : t.querySelector('[data-hid], [data-tid]'); if (b) return (b.dataset.hk || b.dataset.tk || '') + ':' + (b.dataset.hid || b.dataset.tid);
  const v = t.matches('[data-hsv]') ? t : t.querySelector('[data-hsv]'); if (v) return (v.dataset.hsx || '') + '=' + v.dataset.hsv;   // (the Icons list's tiles by their icon; by
  return ':' + [...t.classList].filter(c => c !== 'on').join(' '); };   // class alone, the picked one's "on" would change every tile's number and they'd fly across each other)
// (a gallery by the heading over it: two galleries of one look in one section would be one row to the motion)
const czTgHead = r => { for (let e = r.previousElementSibling; e; e = e.previousElementSibling) { if (e.matches('.lk-fh')) return (e.textContent || '').trim().slice(0, 24) + ' '; if (e.matches('.lk-tg')) break; } return ''; };
function* czParts(root, left) {
  const n = {}; let sec = '';
  for (const r of root.querySelectorAll('.cz-l > .hs-fold, .cz-l > .lk-body .setrow, .cz-rows .setrow, .cz-rows .lk-row, .cz-rows .msec, .cz-rows .th-grid, .cz-rows .lk-tg, .cz-rows .lk-fh, .cz-rows .hs-iin, .cz-rows .bg-ed, .cz-r .lk-t, .cz-look .cz-rows > .lk-rows, .cz-look .bg-fh')) {   // (a build's settings fold above the rows too, and Look's palette rows and a fade's head)
    if (r.closest('.cz-ghost')) continue;   // (a panel on its way out: not the editor's)
    if (left && (r.closest('.cz-r') || r.closest('.lk-pop, .lk-fl'))) continue;   // (Look: its column's rows only; its gallery and its colour editors have their own motion)
    if (r.matches('.hs-fold, .tz-fold, .msec')) sec = r.dataset.f || r.textContent.trim().slice(0, 24);   // (the PC screen tab's heads too: rows of one name in two sections would glide from each other's places)
    // (a row goes by its name alone: the small line under it says its values, and a new value is not a new row)
    const c = r.firstElementChild, t0 = c && c.firstChild, lab = r.matches('.lk-fh') ? 'head ' + (r.textContent || '').trim().slice(0, 24) : r.matches('.lk-rows') ? 'palette rows' : r.matches('.bg-fh') ? 'fade head' : r.matches('.hs-iin') ? 'icon editor' : r.matches('.bg-ed') ? 'fade editor' : r.matches('.lk-row') ? 'chip ' + ((r.querySelector('.lk-name') || r).textContent || '').trim().slice(0, 30) : r.matches('.lk-tg') ? 'tiles ' + czTgHead(r) + [...r.classList].filter(c => c !== 'on').join(' ') : r.matches('.hs-fold, .tz-fold') && r.dataset.f ? 'fold ' + r.dataset.f : !c || r.matches('.th-grid') ? r.className : t0 && t0.nodeType === 3 ? t0.nodeValue : c.textContent;   // (the icon editor: one part, whatever its numbers say)
    const box = r.parentElement && r.parentElement.closest('.bg-ed');   // (the fade editor's own rows go by its name too: its Colour row would take the plain Colour row's name, so that
    const k = r.matches('.lk-t') ? 't|' + czTileKey(r) : sec + '|' + (box ? 'fade editor/' : '') + lab.trim().slice(0, 40);   // one would vanish in one frame and the other slide in over Bottom)
    n[k] = (n[k] || 0) + 1; yield [r, k + '#' + n[k]];
  }
}
// (the picked piece's panel as it is seen, mid-motion too: its height, margins, padding, border and opacity, a copy
// with each part at the opacity it shows (the old settings' ghost inside it left out), where it sits, the column's scroll)
function czPcSnap(pc) {
  const cs = getComputedStyle(pc), at = {}; for (const k of CZ_PCF) at[k] = cs[k];
  const h = pc.getBoundingClientRect().height; at.height = h + 'px';
  const el = pc.cloneNode(true), ks = [...pc.children], kc = [...el.children];
  ks.forEach((c, i) => { if (c.classList.contains('cz-ghost')) kc[i].remove(); else { const o = +getComputedStyle(c).opacity; kc[i].style.opacity = o < 0.999 ? String(o) : ''; } });
  el.removeAttribute('style'); el.classList.remove('cz-ghost'); el.removeAttribute('aria-hidden'); el.inert = false;
  const nx = pc.nextElementSibling;
  const moving = pc.classList.contains('cz-ghost') || pc.getAnimations().some(a => a.id === 'pcmove' && a.playState !== 'finished');   // (caught opening, folding or easing: a drawing with the same pick takes the motion on)
  return { el, h, at, moving, next: nx && nx.dataset.f ? nx.dataset.f : null, i: [...pc.parentNode.children].indexOf(pc), st: pc.closest('.cz-l').scrollTop };
}
// (the same pick drawn again while its panel was on its way: a fold goes on folding from where it was, an opening or an
// easing goes on from the height that was seen; else the fold vanishes in one frame and the opening snaps)
function czPcOn(root, w) {
  const pc = root.querySelector('.cz-l .cz-pc:not(.cz-ghost)');
  if (!pc) { if (w.el) czPcMove(root, w); return; }
  const cs = getComputedStyle(pc), f = {}; for (const k of CZ_PCF) f[k] = cs[k];
  const h1 = pc.getBoundingClientRect().height; pc._czEnd = h1 + parseFloat(f.marginTop) + parseFloat(f.marginBottom);
  f.height = CZ_AUTO ? 'auto' : h1 + 'px'; if (CZ_AUTO) pc.style.interpolateSize = 'allow-keywords';
  pc.style.overflow = 'hidden';
  const made = [], a = czA(made, pc, [w.at, f], { duration: czDurFor(h1 - (parseFloat(w.at.height) || 0)), easing: CZ_E, id: 'pcmove' }); a.onfinish = a.oncancel = () => { pc.style.overflow = ''; pc.style.interpolateSize = ''; pc._czEnd = null; }; czFresh(made);
}
// (a row's or a tile's place in its scrolling column's content: its top plus the column's scroll; on the screen, a
// column clipped or scrolled between the two looks would read as every row having moved)
const czTopIn = r => { const q = r.getBoundingClientRect(), s = r.closest('.cz-l, .lk-th-l'); return [q.top + (s ? s.scrollTop : 0), q.left + (s ? s.scrollLeft : 0)]; };
// (the nearest part above a row whose box holds the row too: a row in a wrapper of its own (the plain Colour row) has
// nothing beside it when the wrapper goes with it)
function czOut(list, n, r) { for (let m = n - 1; m >= 0 && m >= n - 40; m--) { if (m !== n - 1 && !list[m][1].contains(list[n - 1][1])) continue; const p = list[m][1].parentElement; if (p && p.contains(r)) return list[m][0]; } return null; }   // (only the part just before it, or one holding that one: never a far one)
// (a row's neighbour for folding away beside: past fold bodies, which are not rows of their own; a section head's
// neighbours are its own body and the section before's)
function czSib(keyOf, r, d) { for (let s = r[d]; s; s = s[d]) { const k = keyOf.get(s); if (k) return k; if (!s.matches('.lk-body')) return undefined; } return undefined; }
function czSnap(root, left) {
  if (!root || !root.isConnected || !czOn || !setmodal.classList.contains('open') || motionMode() === 'off') return null;
  const at = new Map(), rows = new Map(), keyOf = new Map(), list = [];
  for (const [r, k] of czParts(root, left)) { at.set(k, czTopIn(r)); if (!r.matches('.lk-t')) { keyOf.set(r, k); list.push([k, r]); } }
  // (a row as it is seen, and the rows beside it: one that goes is put back there to fold away)
  for (const [n, [k, r]] of list.entries()) { const cs = getComputedStyle(r), o = {}; for (const p of CZ_RWF) o[p] = cs[p]; o.height = r.getBoundingClientRect().height + 'px'; rows.set(k, { el: r, at: o, prev: czSib(keyOf, r, 'previousElementSibling'), next: czSib(keyOf, r, 'nextElementSibling'), pAny: n > 0 && list[n - 1][1].parentElement === r.parentElement ? list[n - 1][0] : null, pOut: czOut(list, n, r), hid: !!r.closest('.lk-body:not(.open)') }); }   // (hid: inside a shut section, out of sight)   // (pAny: the part before it in the column, when they share a parent with things between)
  const gSib = (e, d) => { for (let x = e[d]; x; x = x[d]) { const k = keyOf.get(x) || (x.classList.contains('cz-ghost') ? x._czKey : null); if (k) return k; if (!x.matches('.lk-body, .lk-pop')) return undefined; } return undefined; };
  for (const g of root.querySelectorAll('.cz-l .cz-ghost')) { const k = g._czKey; if (!k || rows.has(k) || (g.parentElement && g.parentElement.closest('.cz-ghost'))) continue;   // (anywhere in the column, a build's settings' rows too)
    const cs = getComputedStyle(g), o = {}; for (const p of CZ_RWF) o[p] = cs[p]; o.height = g.getBoundingClientRect().height + 'px'; rows.set(k, { el: g, at: o, ghost: true, prev: gSib(g, 'previousElementSibling'), next: gSib(g, 'nextElementSibling') }); at.set(k, czTopIn(g)); }   // (beside another one folding: kept beside it; a row caught folding away comes back from the height it had)
  const l0 = root.querySelector('.cz-l');
  const ri = root.querySelector('.rng .ri'), pc = root.querySelector('.cz-l .cz-pc:not(.cz-ghost)') || root.querySelector('.cz-l .cz-rows > .cz-pc.cz-ghost');   // (a panel still folding away counts)
  return { left: !!left, at, rows, st: l0 ? l0.scrollTop : null, sel: root.dataset.czSel || '', tog: togSnap(root), seg: segSnap(root), ri: ri && ri.offsetWidth ? { t: ri.style.transform, w: ri.style.width } : null, pc: pc ? czPcSnap(pc) : null };   // (the picked piece's panel, as it is seen: mid-motion too)
}
// (sel: what the editor's rows are about, its page and its picked piece. Another one's switches and segments are other
// controls: they are drawn as they are, not slid from the last one's values)
// (the picked piece's panel grows open from
// nothing, folds away into nothing (what was there, kept for its way out), or with another piece eases from the last
// one's height to its own while the old settings fade out and the new fade in. The sections under it slide with it)
const CZ_PCF = ['height', 'marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth', 'opacity'];
const CZ_AUTO = typeof CSS !== 'undefined' && !!CSS.supports && CSS.supports('interpolate-size', 'allow-keywords');   // (the motion can end on the panel's natural height, whatever settles in it on the way)
const CZ_PC0 = { height: '0px', marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px', borderBottomWidth: '0px', opacity: 0 };
const CZ_RWF = CZ_PCF.concat(['minHeight']), CZ_RW0 = Object.assign({ minHeight: '0px' }, CZ_PC0);   // (a row folding away or growing in)
// (a look a fold starts from, its borders put in its padding: a line is never drawn under one screen pixel, so a border
// folding with the row would keep its last pixel to the end and give it back in one step, the rows under it rising 1 px
// after the motion. Same height, the line gone at the start of the fold)
const czNoBd = k => { const bt = parseFloat(k.borderTopWidth) || 0, bb = parseFloat(k.borderBottomWidth) || 0; if (!bt && !bb) return k;
  return Object.assign({}, k, { borderTopWidth: '0px', borderBottomWidth: '0px', paddingTop: ((parseFloat(k.paddingTop) || 0) + bt) + 'px', paddingBottom: ((parseFloat(k.paddingBottom) || 0) + bb) + 'px' }); };
function czPcMove(root, w, q) {   // (q: which panel, the picked piece's by default)
  const pc = root.querySelector(q || '.cz-l .cz-pc:not(.cz-ghost)'), D = czDur(), made = [];   // (its motions: let go in the first frame whose clock is fresh)
  if (!pc && !w) return;
  const full = el => { const cs = getComputedStyle(el), o = {}; for (const k of CZ_PCF) o[k] = cs[k]; return o; };
  // (the drawing put the column's scroll back before this, cut short by a column without the panel: put back again now
  // that the panel is there, so the column doesn't jump; as the panel folds the column follows it frame by frame)
  const keepAt = el => { const l = el.closest('.cz-l'); if (l && w.st != null && Math.abs(l.scrollTop - w.st) > 1) l.scrollTop = w.st; };
  const ghost = g => { g.classList.add('cz-ghost'); g.inert = true; g.setAttribute('aria-hidden', 'true'); for (const e of [g, ...g.querySelectorAll('*')]) { e.removeAttribute('id'); e.style.pointerEvents = 'none'; } return g; };
  if (pc && !w) {   // (picked: grows open)
    pc.style.overflow = 'hidden';
    const f = full(pc); pc._czEnd = parseFloat(f.height) + parseFloat(f.marginTop) + parseFloat(f.marginBottom);
    if (CZ_AUTO) { pc.style.interpolateSize = 'allow-keywords'; f.height = 'auto'; }
    const a = czA(made, pc, [CZ_PC0, f], { duration: czDurFor(pc._czEnd), easing: CZ_E, id: 'pcmove' }); a.onfinish = a.oncancel = () => { pc.style.overflow = ''; pc.style.interpolateSize = ''; pc._czEnd = null; };
    czFresh(made); return;
  }
  if (!pc) {   // (unpicked: what was there folds away where it was)
    const rows = root.querySelector('.cz-l .cz-rows'); if (!rows) return;
    const g = ghost(w.el), nx = w.next ? rows.querySelector('.lk-head[data-f="' + w.next + '"]') : null;
    if (nx) nx.before(g); else if (rows.children[w.i]) rows.children[w.i].before(g); else rows.append(g);
    g.style.overflow = 'hidden';
    const a = czA(made, g, [czNoBd(w.at), CZ_PC0], { duration: czDurFor(w.h), easing: CZ_E, id: 'pcmove' }); a.onfinish = a.oncancel = () => g.remove();   // (from all of what was seen: mid-motion too)
    czFresh(made); keepAt(g);
    // (the column scrolled: eased to where it ends, a frame at a time, with room kept under the last section on the way;
    // left to the browser, its top would drop all at once when the column gets shorter than the window)
    const l = g.closest('.cz-l'), st0 = l ? l.scrollTop : 0;
    if (l && st0 > 1) {
      const T = Math.max(0, Math.min(st0, Math.round(czEndH(l) - l.clientHeight)));   // (where it ends once every fold is done, the panel's and the rows' that went with it (Arrange), measured with them in place: taking them out cuts the scroll short for a frame)
      if (T < st0 - 1 || l._czs) czScrollTo(l, Math.min(T, st0), null, a);   // (with the fold's own first frame, or the rows under it rise and sink back a frame apart; a pick's scroll still on its way ends here too, its room with it)
    } else if (l && l._czs) czScrollTo(l, l.scrollTop);
    return;
  }
  // (another piece: from the last one's height to its own; the old settings over it fading out first, the new fading in)
  const h1 = pc.getBoundingClientRect().height, g = ghost(w.el);
  const bcs = getComputedStyle(pc), bl = parseFloat(bcs.borderLeftWidth) || 0, br = parseFloat(bcs.borderRightWidth) || 0, bt = parseFloat(bcs.borderTopWidth) || 0;   // (on the panel's own border, whatever it is: pick A has none, its line is an outline)
  Object.assign(g.style, { position: 'absolute', left: -bl + 'px', right: -br + 'px', top: -bt + 'px', height: w.h + 'px', margin: '0', background: 'transparent', borderColor: 'transparent', outlineColor: 'transparent', boxShadow: 'none' });
  pc.style.position = 'relative'; pc.style.overflow = 'hidden'; pc.append(g);
  for (const c of pc.children) if (c !== g) czA(made, c, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.25, easing: 'ease-out' }, { opacity: 1, offset: 0.75 }, { opacity: 1, offset: 1 }], { duration: D, easing: 'linear' });
  czA(made, g, [{ opacity: 1 }, { opacity: 0 }], { duration: Math.round(D * 0.24), easing: 'ease-in', fill: 'forwards' });   // (the old gone by a quarter of the way, the new from there: never both, never long blank)
  const f = full(pc); pc._czEnd = h1 + parseFloat(f.marginTop) + parseFloat(f.marginBottom);
  f.height = CZ_AUTO ? 'auto' : h1 + 'px'; f.opacity = '1'; if (CZ_AUTO) pc.style.interpolateSize = 'allow-keywords';
  const a = czA(made, pc, [w.at, f], { duration: czDurFor(h1 - w.h), easing: CZ_E, id: 'pcmove' });   // (from all of what was seen: a panel caught growing or folding goes on from there)
  a.onfinish = a.oncancel = () => { g.remove(); pc.style.position = ''; pc.style.overflow = ''; pc.style.interpolateSize = ''; pc._czEnd = null; };
  keepAt(pc); czFresh(made);
  // (much shorter at the column's end: the scroll eases to where the column will end, with the panel; left to the browser
  // the rows under it would rise, then sink back as the scroll is cut)
  { const l = pc.closest('.cz-l'), st0 = l ? l.scrollTop : 0, h0 = parseFloat(w.at.height) || 0;
    if (l && st0 > 1 && h0 > h1 + 1) { const T = Math.max(0, Math.min(st0, czHeld(l) - (h0 - h1) - l.clientHeight)); if (T < st0 - 1 || l._czs) czScrollTo(l, Math.min(T, st0), null, a); } }
}
// (and the picked cell's outline over an editor's picture: glides there from the cell picked before on that page, comes
// in with a fade when none was, fades away when none is; drawn again for anything else, it stays where it is)
const czOvWas = {};
function czOvGlide(ov, slot, key) {
  if (!ov) return;
  const on = ov.querySelector(':scope > .on'), was = czOvWas[slot];
  const now = on ? { key, pg: String(key).split(':')[0], l: on.style.left, t: on.style.top, w: on.style.width, h: on.style.height, html: on.outerHTML } : null;
  czOvWas[slot] = now;
  if (motionMode() === 'off' || (!was && !now) || (was && now && was.key === now.key)) return;
  if (was && now && was.pg === now.pg) { on.animate([{ left: was.l, top: was.t, width: was.w, height: was.h }, { left: now.l, top: now.t, width: now.w, height: now.h }], { duration: czDur() - 40, easing: CZ_E, id: 'ovglide' }); return; }
  if (now) on.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out', id: 'ovglide' });
  if (was) {
    const tp = document.createElement('template'); tp.innerHTML = was.html; const g = tp.content.firstElementChild; if (!g) return;
    g.classList.add('cz-ghost'); for (const e of [g, ...g.querySelectorAll('*')]) { e.removeAttribute('data-tzx'); e.removeAttribute('data-hsx'); e.style.pointerEvents = 'none'; }
    ov.append(g); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).onfinish = () => g.remove();
  }
}
// (a row of Customize or Settings whose height changes outside a drawing's own motion (a grey line going from 2
// lines to 1 a frame after the drawing) eases to it: never one a motion already moves, never across a window resize,
// never with Animations Off)
const czRsSeen = new WeakMap(); let czRsResize = 0;
addEventListener('resize', () => { czRsResize = performance.now(); });
const czRs = typeof ResizeObserver === 'function' ? new ResizeObserver(es => {
  for (const e of es) {
    const r = e.target, h = e.borderBoxSize && e.borderBoxSize[0] ? e.borderBoxSize[0].blockSize : r.getBoundingClientRect().height, h0 = czRsSeen.get(r);
    if (r._czRs) continue; czRsSeen.set(r, h);
    if (h0 == null || Math.abs(h - h0) < 3 || !r.isConnected || motionMode() === 'off' || performance.now() - czRsResize < 400 || r.closest('.cz-ghost')) continue;
    if (r.getAnimations().some(a => a.playState !== 'finished' && a.playState !== 'idle') || (r.parentElement && r.parentElement.closest('.lk-body:not(.open)'))) continue;   // (moved by a drawing's motion, or in a shut section)
    r._czRs = true; const ov = r.style.overflow; r.style.overflow = 'hidden';
    const a = r.animate([{ height: h0 + 'px' }, { height: h + 'px' }], { duration: czDur(), easing: CZ_E });
    a.onfinish = a.oncancel = () => { r._czRs = false; r.style.overflow = ov; czRsSeen.set(r, r.getBoundingClientRect().height); };
  }
}) : null;
if (czRs) new MutationObserver(() => { if (czRs._t) return; czRs._t = requestAnimationFrame(() => { czRs._t = 0; for (const r of $('setbody').querySelectorAll('.setrow')) if (!czRsSeen.has(r) && !r._czRsOn) { r._czRsOn = true; czRs.observe(r, { box: 'border-box' }); } }); }).observe($('setbody'), { childList: true, subtree: true });
function czGlide(root, was, sel) {
  if (!root) return;
  if (czOn && setmodal.classList.contains('open') && [...root.querySelectorAll('.lk-pop:not(.lk-float)')].some(p => !p.hasAttribute('aria-hidden') && !p.closest('.lk-fl') && !p.closest('.lk-gh'))) lkFloat();   // (a colour editor drawn in the rows is floated before the rows are measured; measured under it, they'd fly up over it and back)
  const same = !!was && was.sel === (sel || ''); root.dataset.czSel = sel || '';
  segPills(root, same ? was.seg : null);   // (the pills are drawn by it, slid or not)
  if (!was || motionMode() === 'off') return;
  // (another piece picked, or none: no row glides from
  // the last pick's places (they'd cross the new ones); the piece's panel opens, folds
  // away or changes size instead, the rows under it sliding with it)
  // (the rows outside the panel that come or go with the pick fold away / grow in as any other row, or a removed
  // only piece's Arrange row goes at once and every row under it jumps up a frame)
  if (!same) { if (was.at && was.at.size) czRows(root, was, r => !!(r.closest && r.closest('.cz-pc')), true); czPcMove(root, was.pc); }   // (the rows' folds in place first: the panel puts the scroll back on the column as long as it was)
  else if (was.pc && was.pc.moving) czPcOn(root, was.pc);
  // (a switch is drawn in its new state by now, the editor's drawing has read sizes since: put back with its transition
  // off, then let go, so it slides; togSlide's way would only turn a transition around at its start)
  if (same) { const now = [...root.querySelectorAll('.tog2')], moved = now.length === was.tog.length ? now.filter((t, i) => t.classList.contains('on') !== was.tog[i]) : [];
    if (moved.length) { for (const t of moved) { t.classList.add('still'); t.classList.toggle('on'); } void moved[0].offsetWidth; for (const t of moved) { t.classList.remove('still'); t.classList.toggle('on'); } } }
  if (same && was.at.size) czRows(root, was);
  // (a picked tile's ring is there at once, as in Look: an inner line to an outer ring is not a change a transition can cross)
  // (the page tabs' pill is a new element on each drawing: from where the last one was when the pick changed, else at
  // its place at once, not grown again from the left edge)
  const ri = root.querySelector('.rng .ri');
  if (ri) { const t1 = ri.style.transform, w1 = ri.style.width, moved = !!was.ri && (was.ri.t !== t1 || was.ri.w !== w1); ri.classList.add('still'); if (moved) { ri.style.transform = was.ri.t; ri.style.width = was.ri.w; } void ri.offsetWidth; ri.classList.remove('still'); if (moved) { ri.style.transform = t1; ri.style.width = w1; } }
}
// (a row that goes folds away where it was, one that comes grows in from nothing, the rows under them ride along by
// layout; the column's scroll is put back once the room is there again. Taken out at once, a column near its end is
// cut short and the rows under them fly up)
// (where the column's content ends once its folds and grows are done: a scroll's target is never past it)
function czGhostH(l) { let h = 0; for (const g of l.querySelectorAll('.cz-ghost')) { if (g.parentElement.closest('.cz-ghost')) continue; const cs = getComputedStyle(g); if (cs.position === 'absolute') continue; h += g.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0); } return h; }
function czEndH(l) {
  let h = czHeld(l) - czGhostH(l);
  for (const r of l.querySelectorAll('.setrow, .hs-iin, .bg-ed, .lk-tg')) if (r._czEnd != null) h += r._czEnd - r.getBoundingClientRect().height;
  return h;
}
// (a part folding or growing rolls: its contents keep their own size, held at its top, the box cut at their bottom; a row
// would centre its words as it shrinks and the fade editor's column squash its rows over each other)
function czRoll(el, on) {
  if (!on) { const w = el._czRoll; if (w) { el._czRoll = null; el.style.alignItems = w.a; el.style.paddingTop = w.pt; el.style.paddingBottom = w.pb; for (const [c, m, k] of w.kids) { c.style.marginTop = m; c.style.flexShrink = k; } } return; }
  if (el._czRoll) return;
  const cs = getComputedStyle(el); if (!/flex/.test(cs.display)) return;   // (a block or a grid keeps its rows at the top by itself)
  const kids = [...el.children]; el._czRoll = { a: el.style.alignItems, pt: el.style.paddingTop, pb: el.style.paddingBottom, row: false, kids: kids.map(c => [c, c.style.marginTop, c.style.flexShrink]) };
  if (cs.flexDirection.startsWith('column')) { for (const c of kids) c.style.flexShrink = '0'; return; }   // (a column: its rows keep their heights instead of squashing)
  const top = el.getBoundingClientRect().top + (parseFloat(cs.borderTopWidth) || 0), at = kids.map(c => c.getBoundingClientRect().top - top);
  el._czRoll.row = true; el.style.paddingTop = el.style.paddingBottom = '0px'; el.style.alignItems = 'flex-start';   // (a row: each item held where it sits at full height, its top padding in that hold, so neither the growing padding nor the
  kids.forEach((c, i) => { c.style.marginTop = Math.max(0, at[i]).toFixed(2) + 'px'; });   // shrinking box moves its words; no hop when it lets go)
}
// (a rolled row's motion leaves its padding at 0: the hold above has it)
const czRollAt = (el, o) => el._czRoll && el._czRoll.row ? Object.assign({}, o, { paddingTop: '0px', paddingBottom: '0px' }) : o;
// (rows that come or go together, one under the other, open or shut as one block: a single edge moving over them, each
// row whole above it, not each growing on its own, crammed after an empty gap. One alone keeps its own motion. list:
// [el, its motion, its full look, its look at nothing], in the column's order)
function czCurtain(list, grow) {
  if (!list || list.length < 2) return;
  const adj = (a, b) => { for (let x = a.nextElementSibling; x; x = x.nextElementSibling) { if (x === b) return true; if (x.getBoundingClientRect().height > 0.5) return false; } return false; };   // (one right under the other: an empty colour editor's box between them is nothing)
  const stack = el => { const pa = el.parentElement, cs = pa && getComputedStyle(pa); return !!cs && !/grid/.test(cs.display) && !(/flex/.test(cs.display) && cs.flexDirection.startsWith('row')); };   // (one under the other only: fields side by side are not a block)
  const runs = []; for (const it of list) { if (!stack(it[0])) { runs.push([it]); continue; } const L = runs[runs.length - 1]; if (L && L.length && stack(L[L.length - 1][0]) && adj(L[L.length - 1][0], it[0])) L.push(it); else runs.push([it]); }
  for (const run of runs) {
    if (run.length < 2) continue;
    const hs = run.map(it => (parseFloat(it[2].height) || 0) + (parseFloat(it[2].marginTop) || 0) + (parseFloat(it[2].marginBottom) || 0)), T = hs.reduce((a, b) => a + b, 0); if (T < 1) continue;
    let o = 0;
    run.forEach(([el, a, f, z], i) => {
      const s0 = o / T, s1 = Math.min(1, (o + hs[i]) / T); o += hs[i];
      const op = f.opacity === '' || f.opacity == null ? 1 : +f.opacity, full = Object.assign({}, f, { opacity: op }), zero = Object.assign({}, z, { opacity: op });
      const kf = grow ? [zero, Object.assign({}, zero, { offset: s0 }), Object.assign({}, full, { offset: Math.max(s0, s1) }), full]   // (shut until the edge reaches it, then opened as the edge crosses it)
        : [full, Object.assign({}, full, { offset: 1 - s1 }), Object.assign({}, zero, { offset: Math.max(1 - s1, 1 - s0) }), Object.assign({}, z, { opacity: 0 })];   // (the lowest shuts first)
      try { a.effect.setKeyframes(kf); } catch (e) { }
    });
  }
}
// what the user did last in Customize (so rows a click or a key brings in come into sight): when, and where in the
// column's content a click was (a key: nowhere)
let czTrig = null;
document.addEventListener('pointerdown', e => { if (!czOn || !setmodal.classList.contains('open')) return; const l = $('setbody').querySelector('.cz-l'); let y = null; if (l) { const L = l.getBoundingClientRect(); if (e.clientX >= L.left && e.clientX <= L.right && e.clientY >= L.top && e.clientY <= L.bottom) y = e.clientY - L.top + l.scrollTop; } czTrig = { t: performance.now(), y }; }, true);
document.addEventListener('keydown', e => { if (!czOn || !setmodal.classList.contains('open')) return; const t = e.target; if (t && t.matches && t.matches('input:not([type]), input[type=text], input[type=search], textarea, [contenteditable]')) return; czTrig = { t: performance.now(), y: null }; }, true);
document.addEventListener('change', e => { if (!czOn || !setmodal.classList.contains('open')) return; const l = $('setbody').querySelector('.cz-l'), t = e.target; let y = null; if (l && t && t.getBoundingClientRect && l.contains(t)) { const L = l.getBoundingClientRect(), b = t.getBoundingClientRect(); if (b.height > 0) y = b.top - L.top + l.scrollTop; } czTrig = { t: performance.now(), y: y != null ? y : czTrig && performance.now() - czTrig.t < 1500 ? czTrig.y : null }; }, true);   // (a control's change: the picker's pick, a list's change; a reading's update fires none)
// (rows grown in by a click or key, past the column's bottom once grown: the column eases with them till their end is
// in sight, never past their start (48 px above it kept), never moving what was clicked out of sight; their places once
// grown: where they are now, at nothing, plus the rows growing before them, less the ones folding away before them)
function czRowsReveal(l, grows, gone, first) {
  const T = czTrig;
  if (!l || !grows.length || l._czs || motionMode() === 'off' || !T || performance.now() - T.t > 5000) return;   // (a change made a moment ago, never a reading's update)
  const rs = grows.map(g => g[0]).filter(r => r.isConnected && l.contains(r) && !r.closest('.cz-ghost')); if (!rs.length) return;
  const gh = [...gone.values()].filter(g => g.isConnected && l.contains(g)), bef = (a, b) => !!(a.compareDocumentPosition(b) & 4) && !a.contains(b);
  const L = l.getBoundingClientRect(), st = l.scrollTop, pad = parseFloat(getComputedStyle(l).scrollPaddingTop) || 0;
  let top = Infinity, end = -Infinity;
  for (const r of rs) {
    let y = r.getBoundingClientRect().top - L.top + st;
    for (const q of rs) if (q !== r && bef(q, r)) y += q._czEnd || 0;
    for (const g of gh) if (bef(g, r)) y -= g.getBoundingClientRect().height;
    top = Math.min(top, y); end = Math.max(end, y + (r._czEnd || 0));
  }
  if (end + 12 <= st + l.clientHeight) return;   // (in sight once grown)
  let to = Math.min(end + 12 - l.clientHeight, top - pad - 48);
  if (T.y != null) to = Math.min(to, T.y - pad - 24);   // (what was clicked stays in sight)
  to = Math.round(Math.min(to, czEndH(l) - l.clientHeight));
  if (to > st + 1) czScrollTo(l, to, null, first);
}
function czRows(root, was, skip, comeGo) {   // (skip: parts it leaves to another motion, the picked piece's panel on a change of piece; comeGo: a change of piece, the rows under the panel left to the layout (its motion carries them), the rest as always)
  const made = [];   // (its motions: let go in the first frame whose clock is fresh)
  const l = root.querySelector('.cz-l'), D = czDur(), now = new Map(), gone = new Map(), keyIn = new Map(); let first = null; const folds = [], grows = [];
  for (const [r, k] of czParts(root, was.left)) { if (skip && skip(r)) continue; now.set(k, r); keyIn.set(r, k); }
  const npc = comeGo ? root.querySelector('.cz-l .cz-pc:not(.cz-ghost)') : null; let opc = null;   // (the old panel: the .cz-pc that held the last drawing's rows, not czPcSnap's copy of it)
  let opTop = null; if (comeGo && was.rows) for (const [kk, w] of was.rows) { const c = w.el && !w.ghost && w.el.closest ? w.el.closest('.cz-pc') : null; if (c && !c.classList.contains('cz-ghost')) { opc = c; const a = was.at.get(kk); if (a && (opTop == null || a[0] < opTop)) opTop = a[0]; } }   // (and its top in the last drawing: rows kept from it (moved into the new column) are told by place)
  const under = (k, r) => { if (!comeGo) return false; if (npc && !npc.contains(r) && (npc.compareDocumentPosition(r) & 4) && !(npc.compareDocumentPosition(r) & 1)) return true; const a = was.at.get(k); return !!(opc && opTop != null && a && a[0] > opTop + 1); };   // (after the new panel, or below the old one's top in the last drawing)
  const inNew = r => { const b = r.parentElement && r.parentElement.closest('.bg-ed'); return !!b && keyIn.has(b) && !was.at.has(keyIn.get(b)); };   // (a row of an editor that grows in rides inside it, never on its own)
  const ghost = g => { g.classList.add('cz-ghost'); g.inert = true; g.setAttribute('aria-hidden', 'true'); for (const e of [g, ...g.querySelectorAll('*')]) { e.removeAttribute('id'); e.style.pointerEvents = 'none'; } return g; };
  const later = [];   // (a part whose neighbours all went too, a gallery's heading over its going gallery: put back beside their going copies after them)
  const goOut = (k, w, second) => {   // (going: put back beside the row it was beside, folding away)
    const after = w.next && (now.get(w.next) || (second ? gone.get(w.next) : null)), before = (w.prev && (now.get(w.prev) || gone.get(w.prev))) || (!after && w.pAny && (now.get(w.pAny) || gone.get(w.pAny))) || (!after && w.pOut && (now.get(w.pOut) || gone.get(w.pOut)));   // (its next going too: the fallbacks still)
    if (!before && !after) { if (!second) later.push([k, w]); return; }
    for (const an of w.el.getAnimations({ subtree: true })) { an.onfinish = an.oncancel = null; an.cancel(); }   // (a grow or glide still on it from the last drawing: ended, not finishing mid-fold; its own end doesn't take it away)
    w.el.style.boxSizing = ''; w.el.style.overflow = ''; w.el._czEnd = null; czRoll(w.el, false);
    const g = ghost(w.el); g._czKey = k; if (before) before.after(g); else after.before(g); gone.set(k, g);
    g.style.boxSizing = 'border-box'; g.style.overflow = 'hidden'; czRoll(g, true);
    const a = czA(made, g, w.ghost ? [czRollAt(g, czNoBd(w.at)), CZ_RW0] : [czRollAt(g, czNoBd(w.at)), { opacity: w.at.opacity === '' || w.at.opacity == null ? 1 : +w.at.opacity, offset: 0.45 }, CZ_RW0], { duration: w.ghost ? Math.round(D * 0.6) : D, easing: w.ghost ? EASE : CZ_E, id: 'rowfold' }); a.onfinish = a.oncancel = () => g.remove(); if (!first) first = a; if (!w.ghost) folds.push([g, a, czRollAt(g, czNoBd(w.at)), CZ_RW0]);   // (faded out by a third of the way: two rows folding together never show their words squeezed over each other; a fold caught by a drawing goes on from where it was)
  };
  for (const [k, w] of was.rows || []) { if (now.has(k) || !w.el || w.el.isConnected || w.hid || (skip && skip(w.el))) continue; goOut(k, w, false); }   // (out of sight in a shut section: it goes with it, never folding in sight)
  for (const [k, w] of later.reverse()) goOut(k, w, true);
  folds.sort((x, y) => x[0].compareDocumentPosition(y[0]) & 4 ? -1 : 1);   // (in page order: one curtain over rows going together)
  czCurtain(folds, false);
  for (const [k, r] of now) {   // (coming: grows in from nothing)
    if (r.matches('.lk-t') || was.at.has(k) || inNew(r) || r.closest('.lk-body:not(.open)')) continue;
    const cs = getComputedStyle(r), f = {}; for (const p of CZ_RWF) f[p] = cs[p]; const H = r.getBoundingClientRect().height; f.height = H + 'px'; r._czEnd = H;
    r.style.boxSizing = 'border-box'; r.style.overflow = 'hidden'; czRoll(r, true);
    const a = czA(made, r, [CZ_RW0, { opacity: 1, offset: 0.4 }, czRollAt(r, f)], { duration: D, easing: CZ_E, id: 'rowgrow' }); if (!first) first = a; grows.push([r, a, czRollAt(r, f), CZ_RW0]); a.onfinish = a.oncancel = () => { r.style.boxSizing = ''; r.style.overflow = ''; r._czEnd = null; czRoll(r, false); };   // (it rolls down into sight as it opens)   // (its words come in once it has most of its room)
  }
  czCurtain(grows, true);
  for (const [k, r] of now) {   // (staying, its height changed: caught growing or folding, or taller now: eases from what was seen)
    const w = was.rows && was.rows.get(k); if (under(k, r)) continue; if (!w || r.matches('.lk-t') || gone.has(k) || r.closest('.lk-body:not(.open)')) continue;
    const H = r.getBoundingClientRect().height; if (Math.abs(H - parseFloat(w.at.height)) <= 1) continue;
    const cs = getComputedStyle(r), f = {}; for (const p of CZ_RWF) f[p] = cs[p]; f.height = H + 'px'; r._czEnd = H;
    r.style.boxSizing = 'border-box'; r.style.overflow = 'hidden';
    const a = czA(made, r, [w.at, f], { duration: D, easing: CZ_E, id: 'rowgrow' }); a.onfinish = a.oncancel = () => { r.style.boxSizing = ''; r.style.overflow = ''; r._czEnd = null; };
  }
  if (l && was.st != null && !l._czs && Math.abs(l.scrollTop - was.st) > 1) l.scrollTop = Math.min(was.st, l.scrollHeight - l.clientHeight);   // (the going rows hold their room again: where it was)
  if (!comeGo) { const mx = l && !l._czs && motionMode() !== 'off' ? Math.max(0, Math.round(czEndH(l) - l.clientHeight)) : null; if (mx != null && l.scrollTop > mx + 1) czScrollTo(l, mx, l.scrollTop, first); }   // (a column near its end getting shorter: its scroll eases back with the folds, not cut at their end)
  for (const [k, r] of now) {   // (the rest: from where they were, if the drawing still moved them; tiles as before)
    const a = was.at.get(k); if (inNew(r) || r.closest('.lk-body:not(.open)') || under(k, r)) continue;
    if (!a) { if (r.matches('.lk-t')) czA(made, r, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); continue; }
    const q = czTopIn(r), dy = a[0] - q[0], dx = r.matches('.lk-t') ? a[1] - q[1] : 0;   // (a tile may change column too; places in the column's content, not on the screen)
    if (Math.abs(dy) >= 1500 || (Math.abs(dy) < 1 && Math.abs(dx) < 1)) continue;
    if (Math.abs(dx) >= 1) czA(made, r, [{ transform: 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 340, easing: SUM_E, id: 'glide' });
    else czA(made, r, [{ transform: 'translateY(' + dy.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: D, easing: CZ_E, id: 'glide' });   // (with the folds' ease and time: never against them)
  }
  czFresh(made);
  if (!comeGo) czRowsReveal(l, grows, gone, first);   // (rows brought in by a click or key, in sight)
}
// (a box drawn anew outside Customize, Settings' rows and the tile drawer's, gets the same
// motion as Customize's rows: one that goes folds away where it was, one that comes grows in from nothing, the rest ride
// along by layout. A row is known by its id, else by its first words; only: which rows may move (the rest place them))
const moKey = r => { if (r.id) return '#' + r.id; if (r.dataset && r.dataset.mo) return 'mo:' + r.dataset.mo;
  const cl = typeof r.className === 'string' ? r.className.split(' ')[0] : '';
  if (cl === 'src') return 'src';   // (its words say whether the reading is there: still the same row)
  if (cl === 'fgrp') { const lab = r.querySelector(':scope > .lab'), ids = r.querySelectorAll('[id]'); return 'fgrp:' + (lab ? lab.textContent.trim() : ids.length ? ids[ids.length - 1].id : ''); }   // (the buttons' group gains Re-link at its front: known by its last)
  if (cl === 'fld') { const sp = r.querySelector(':scope > span'); return 'fld:' + (sp ? sp.textContent : '').trim().replace(/^(high|low):\s*/i, '').toLowerCase().slice(0, 24); }   // (Yellow and High: yellow, one field)
  const d = r.querySelector('[id]'); if (d) return cl + '#' + d.id;   // (a box of fields, a switch's line: by its first field)
  const tx = e => { for (const n of e.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return n.nodeValue.trim(); return ''; }, c = r.firstElementChild;
  return cl + ':' + (tx(r) || (c && (tx(c) || c.textContent)) || '').trim().slice(0, 24); };
// (motions made by a click whose work runs on after them, the view drawn again: they start from the first frame drawn,
// not the frame before that work, which would show a fifth of the way gone)
const czA = (list, el, kf, o) => { const a = el.animate(kf, o); list.push(a); return a; };   // (a motion kept in a list, for czFresh)
function czFresh(list) { if (!list || !list.length) return; for (const a of list) a.pause(); let n = 0;   // (held at their start, let go in the first frame whose clock is fresh: a frame's clock from before the work would show a fifth of the way gone)
  const go = ts => { if (performance.now() - ts > 20 && ++n < 4) { requestAnimationFrame(go); return; } for (const a of list) if (a.playState === 'paused') a.play(); requestAnimationFrame(czLate(list)); };
  requestAnimationFrame(go); }
// (while they run: a frame that comes late, the page busy in between, moves their clocks on by what was lost, so they go
// on from where they were instead of jumping ahead)
const czLate = list => { let last = null; const f = ts => { const live = list.filter(a => a.playState === 'running' && a.startTime != null); if (!live.length) return; if (last != null && ts - last > 40) { const add = ts - last - 16; for (const a of live) a.startTime += add; } last = ts; requestAnimationFrame(f); }; return f; };
const moK = b => { const k = b.offsetWidth ? b.getBoundingClientRect().width / b.offsetWidth : 1; return Math.abs(k - 1) < 0.005 ? 1 : k; };   // (a popup a step back under a question is drawn smaller: heights as they are, not as seen)
const moScroller = e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (/(auto|scroll)/.test(getComputedStyle(x).overflowY)) return x; return null; };
function moParts(box, sel) { const n = {}, out = []; for (const r of box.querySelectorAll(sel)) { if (r.closest('.cz-ghost')) continue; const k0 = moKey(r); n[k0] = (n[k0] || 0) + 1; out.push([r, k0 + '#' + n[k0]]); } return out; }
function moSnap(box, sel, only) {
  try {
    if (!box || !box.isConnected || motionMode() === 'off' || !box.getClientRects().length) return null;
    const ps = moParts(box, sel), keyOf = new Map(ps), rows = new Map(), sk = moK(box);
    const sib = (e, d) => { for (let x = e[d]; x; x = x[d]) { const k = keyOf.get(x) || (x.classList.contains('cz-ghost') ? x._moKey : null); if (k) return k; if (!x.classList.contains('cz-ghost')) return undefined; } return undefined; };
    const at = r => { const cs = getComputedStyle(r), o = {}; for (const p of CZ_RWF) o[p] = cs[p]; o.height = r.getBoundingClientRect().height / sk + 'px'; return o; };
    const gridAt = r => { const pa = r.parentElement, cs = pa && getComputedStyle(pa); if (!cs || !/grid/.test(cs.display)) return null; const P = pa.getBoundingClientRect(), R = r.getBoundingClientRect(); return { l: R.left - P.left - pa.clientLeft, t: R.top - P.top - pa.clientTop, w: R.width }; };   // (in a grid: where it sits, to fold over its place)
    const runOf = r => { const a = r.getAnimations().find(x => (x.id === 'rowgrow' || x.id === 'rowmove') && x.playState !== 'finished'); if (!a) return null; const t = a.effect.getTiming(); return { kf: a.effect.getKeyframes(), dur: t.duration, easing: t.easing, ct: a.currentTime || 0, held: a.playState === 'paused', roll: !!r._czRoll }; };   // (a motion still on its way: carried over to the next drawing)
    for (const [r, k] of ps) { const pe = r.parentElement && r.parentElement.closest(sel); rows.set(k, { el: r, at: at(r), run: runOf(r), grid: gridAt(r), prev: sib(r, 'previousElementSibling'), next: sib(r, 'nextElementSibling'), par: pe && box.contains(pe) ? keyOf.get(pe) : null }); }
    for (const g of box.querySelectorAll('.cz-ghost')) { const k = g._moKey; if (!k || rows.has(k) || (g.parentElement && g.parentElement.closest('.cz-ghost'))) continue;   // (one caught folding away: it goes on from where it is)
      rows.set(k, { el: g, at: at(g), ghost: true, prev: sib(g, 'previousElementSibling'), next: sib(g, 'nextElementSibling'), par: null }); }
    const sc = moScroller(box);
    return { sel, only: only || null, rows, sc, st: sc ? sc.scrollTop : 0 };
  } catch (e) { return null; }
}
// (a flex column's gap: a row at nothing still has it, a jump of the gap at its start and its end)
const moGap = r => { const p = r.parentElement, cs = p && getComputedStyle(p); return cs && /flex|grid/.test(cs.display) && cs.flexDirection !== 'row' ? parseFloat(cs.rowGap) || 0 : 0; };
// (a phone's row wraps: in a box shorter than its content the control under the words would stand at its last place at once,
// cut off, and one beside them would hop. While the row eases, the words are what gives and the control stays at its bottom)
function moWrap(r) {
  if (!r.matches('.setrow') || r.children.length !== 2 || getComputedStyle(r).flexWrap !== 'wrap') return () => { };
  const [a, b] = r.children, p = a.style, q = b.style, set = (s, o) => { for (const k in o) s[k] = o[k]; };
  if (b.getBoundingClientRect().top < a.getBoundingClientRect().bottom - 1) { r.style.flexWrap = 'nowrap'; return () => { r.style.flexWrap = ''; }; }
  set(r.style, { flexWrap: 'nowrap', flexDirection: 'column' }); set(p, { flex: '0 1 auto', alignSelf: 'stretch', overflow: 'hidden' }); set(q, { flexShrink: '0', alignSelf: 'flex-start', marginTop: 'auto' });
  return () => { set(r.style, { flexWrap: '', flexDirection: '' }); set(p, { flex: '', alignSelf: '', overflow: '' }); set(q, { flexShrink: '', alignSelf: '', marginTop: '' }); };
}
function moIn(box, was) {
  try {
    if (!was || !box || motionMode() === 'off') return null;
    const D = czDur(), sk = moK(box), now = new Map(), keyOf = new Map(), gone = new Map(), grew = []; let first = null, dh = 0, carried = null; const made = [], folds = [], grows = [];
    for (const [r, k] of moParts(box, was.sel)) { now.set(k, r); keyOf.set(r, k); }
    const may = r => !was.only || r.matches(was.only);
    const full = r => { const cs = getComputedStyle(r), f = {}; for (const p of CZ_RWF) f[p] = cs[p]; return f; };
    for (const [k, w] of was.rows) {   // (going: put back beside the row it was beside, folding away)
      if (now.has(k) || !w.el || w.el.isConnected || (w.par && !now.has(w.par)) || !may(w.el)) continue;   // (its box went too: it goes with it)
      const after = w.next && now.get(w.next), before = w.prev && (now.get(w.prev) || gone.get(w.prev)); if (!before && !after) continue;
      for (const an of w.el.getAnimations({ subtree: true })) { an.onfinish = an.oncancel = null; an.cancel(); }
      w.el.style.boxSizing = ''; w.el.style.overflow = ''; czRoll(w.el, false);
      const g = w.el; g.classList.add('cz-ghost'); g.inert = true; g.setAttribute('aria-hidden', 'true'); g._moKey = k; for (const e of [g, ...g.querySelectorAll('*')]) { e.removeAttribute('id'); e.style.pointerEvents = 'none'; }
      if (before) before.after(g); else after.before(g); gone.set(k, g);
      if (w.grid) { const pa = g.parentElement; if (getComputedStyle(pa).position === 'static') pa.style.position = 'relative'; Object.assign(g.style, { position: 'absolute', left: w.grid.l + 'px', top: w.grid.t + 'px', width: w.grid.w + 'px', margin: '0' }); }   // (in a grid: over its place, out of the flow; in it, the field after it would go to a second line)
      g.style.boxSizing = 'border-box'; g.style.overflow = 'hidden'; czRoll(g, true);
      const z = Object.assign({}, CZ_RW0, { marginTop: w.grid ? '0px' : -moGap(g) + 'px' });
      const a = g.animate(w.ghost ? [czRollAt(g, czNoBd(w.at)), z] : [czRollAt(g, czNoBd(w.at)), { opacity: w.at.opacity === '' || w.at.opacity == null ? 1 : +w.at.opacity, offset: 0.45 }, z], { duration: w.ghost ? Math.round(D * 0.6) : D, easing: w.ghost ? EASE : CZ_E, id: 'rowfold' }); a.onfinish = a.oncancel = () => g.remove(); if (!first) first = a; made.push(a); if (!w.ghost && !w.grid) folds.push([g, a, czRollAt(g, czNoBd(w.at)), z]);   // (one caught folding: on from where it was)
    }
    czCurtain(folds, false);
    for (const [k, r] of now) {   // (coming: grows in from nothing; inside one that comes too, it rides in it)
      if (was.rows.has(k) || !may(r)) continue; const pe = r.parentElement && r.parentElement.closest(was.sel); if (pe && box.contains(pe) && !was.rows.has(keyOf.get(pe))) continue;
      const f = full(r), H = r.getBoundingClientRect().height / sk; if (H < 1) continue; f.height = H + 'px';
      r.style.boxSizing = 'border-box'; r.style.overflow = 'hidden'; czRoll(r, true);
      const gp = moGap(r), z = Object.assign({}, CZ_RW0, { marginTop: -gp + 'px' }); grew.push([r, H + gp]);
      const a = r.animate([z, { opacity: 1, offset: 0.4 }, czRollAt(r, f)], { duration: D, easing: CZ_E, id: 'rowgrow' }); if (!first) first = a; made.push(a); grows.push([r, a, czRollAt(r, f), z]); a.onfinish = a.oncancel = () => { r.style.boxSizing = ''; r.style.overflow = ''; czRoll(r, false); };
    }
    czCurtain(grows, true);
    for (const [k, r] of now) {   // (caught in its motion by this drawing: the same motion, on from where it was, not each easing on its own from there)
      const w = was.rows.get(k); if (!w || w.ghost || !w.run || !may(r)) continue;
      const H = r.getBoundingClientRect().height / sk, endK = w.run.kf[w.run.kf.length - 1] || {}; if (Math.abs(H - (parseFloat(endK.height) || 0)) > 1) continue;   // (its end is not its new height: eased from where it is below)
      dh += H - (parseFloat(w.at.height) || 0);
      r.style.boxSizing = 'border-box'; r.style.overflow = 'hidden'; const un = w.run.roll ? null : moWrap(r); if (w.run.roll) czRoll(r, true);   // (rolled only if its motion was made rolled: its padding once)
      const a = r.animate(w.run.kf, { duration: w.run.dur, easing: w.run.easing, id: 'rowmove', spdKeep: true }); a.currentTime = w.run.ct; carried = carried || a; if (w.run.held) made.push(a);
      a.onfinish = a.oncancel = () => { r.style.boxSizing = ''; r.style.overflow = ''; czRoll(r, false); if (un) un(); }; w.done = true;
    }
    for (const [k, r] of now) {   // (staying, its height changed, or caught growing: eases from what was seen; a box of parts rides on them)
      const w = was.rows.get(k); if (!w || w.ghost || w.done || !may(r) || r.querySelector(was.sel)) continue;
      const H = r.getBoundingClientRect().height / sk, h0 = parseFloat(w.at.height) || 0; if (Math.abs(H - h0) <= 1) continue;
      const f = full(r); f.height = H + 'px'; dh += H - h0;
      const un = moWrap(r); r.style.boxSizing = 'border-box'; r.style.overflow = 'hidden';
      const a = r.animate([w.at, f], { duration: D, easing: CZ_E, id: 'rowgrow' }); if (!first) first = a; made.push(a); a.onfinish = a.oncancel = () => { r.style.boxSizing = ''; r.style.overflow = ''; un(); };
    }
    if (!first) first = carried;   // (a motion carried from the drawing before is the scroll's timing only when nothing else moves)
    czFresh(made);   // (before the scroll's own first frame: it starts with them)
    // (the scroll the drawing cut, put back while the going rows hold their room; a box getting shorter at its end: its
    // scroll eases back with the folds, as Customize's column, not cut every frame)
    const sc = was.sc && was.sc.isConnected ? was.sc : null;
    if (sc && !sc._czs) {
      if (Math.abs(sc.scrollTop - was.st) > 1) sc.scrollTop = Math.min(was.st, sc.scrollHeight - sc.clientHeight);
      let endH = sc.scrollHeight - czGhostH(sc) + dh; for (const [, h] of grew) endH += h;
      const mx = Math.max(0, Math.round(endH - sc.clientHeight)); if (sc.scrollTop > mx + 1) czScrollTo(sc, mx, sc.scrollTop, first);
    }
    return { grew, first };
  } catch (e) { return null; }
}
// (what opened brought into view in a column that scrolls, gliding with the rows as they grow: its end, never past its start)
function moReveal(l, m) {
  if (!l || !m || !m.grew.length || l._czs || motionMode() === 'off') return;   // (already easing back: a box that got shorter)
  const L = l.getBoundingClientRect(); let add = 0, end = 0, top = Infinity;
  for (const [r, h] of m.grew) { const q = r.getBoundingClientRect(); add += h; end = Math.max(end, q.top - L.top + l.scrollTop + add); top = Math.min(top, q.top - L.top + l.scrollTop); }
  if (end + 12 <= l.scrollTop + l.clientHeight) return;
  const to = Math.round(Math.min(end + 12 - l.clientHeight, top - 48));
  if (to > l.scrollTop + 1) czScrollTo(l, to, null, m.first);
}
// (many pages make the page tabs' row scroll sideways; the mouse wheel scrolls it, as a row of tabs does)
addEventListener('wheel', e => { const r = e.target.closest && e.target.closest('.hs-pg .rng, .tz-pg .rng'); if (!r || r.scrollWidth <= r.clientWidth + 1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; r.scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false });
// (and its edges fade where there are more tabs to scroll to, so a half hidden tab says so. Looked at after each
// drawing of the tabs, a scroll and a resize)
function rngMore(r) { if (!r) return; const mx = r.scrollWidth - r.clientWidth; r.classList.toggle('rg-r', mx > 1 && r.scrollLeft < mx - 1); r.classList.toggle('rg-l', mx > 1 && r.scrollLeft > 1);
  // (looked at again when its tabs change and when their motions end: tabs taken away by an undo are still folding
  // away in the row at the first look)
  if (!r._rgMo && typeof MutationObserver === 'function') { r._rgMo = new MutationObserver(() => { if (!r._rgF) r._rgF = requestAnimationFrame(() => { r._rgF = 0; if (r.isConnected) rngMore(r); }); }); r._rgMo.observe(r, { childList: true, subtree: true }); }
  const an = r.getAnimations ? r.getAnimations({ subtree: true }) : []; if (an.length && !r._rgW) { r._rgW = 1; Promise.allSettled(an.map(a => a.finished)).then(() => { r._rgW = 0; if (r.isConnected) rngMore(r); }); } }
document.addEventListener('scroll', e => { const r = e.target; if (r && r.classList && r.classList.contains('rng') && r.closest('.hs-pg, .tz-pg')) rngMore(r); }, true);
addEventListener('resize', () => { for (const r of document.querySelectorAll('.hs-pg .rng, .tz-pg .rng')) rngMore(r); });
$('czBtn').onclick = () => czOpen();
$('czTabs').addEventListener('click', e => { const b = e.target.closest('[data-cz]'); if (!b || b.dataset.cz === czTab) return; lkFlush(); czSwitch(b.dataset.cz, true); });
$('undoC').onclick = czUndo; $('redoC').onclick = czRedo;
// (the window shut: its tab's own part let go, its steps dropped. Only on the window going from open to shut: in the
// opening's hold (two frames painted at 1%, not open yet) its class changes too, which would shut the PC screen tab as it
// opens)
let czWasOpen = false;
new MutationObserver(() => { const o = setmodal.classList.contains('open'), was = czWasOpen; czWasOpen = o; if (czOn && was && !o) { const x = czExt(); if (x && x.shut) x.shut(); if (undoStack.concat(redoStack).some(e => { const h = hostStep(e); return h && h.cz; })) czDrop(); } }).observe(setmodal, { attributes: true, attributeFilter: ['class'] });
// (for a build: CZ.add({ key, name, has(), nw(), box, at, opened(), mount(el), shut(), flush(), stepped(msg) }), CZ.open(key), CZ.step(key, undoMsg, redoMsg))
const CZ = window.CZ = { add(t) { if (!CZ_EXT.some(x => x.key === t.key)) CZ_EXT.push(t); if (czOn && setmodal.classList.contains('open')) czHead(); }, open: czOpen, step: czStep, on: () => czOn && setmodal.classList.contains('open'), tab: () => czTab };
// (what Settings shows from the host: drawn again only when it changed)
const setSigOf = () => JSON.stringify([feed.autostart, feed.hwinfo, feed.keepBusy, feed.keepWait, feed.keep, feed.keepNote, feed.fpsBusy, feed.fpsWait, feed.fps, feed.fpsState, feed.updates, feed.latest, feed.canUpdate, feed.estNote, feed.gameDays, feed.warnDays, feed.gameMerge]);
// (a slider of the look let go by a redraw or a pick, not by the pointer: its change kept as one step and saved first, so a
// theme or a saved look picked right after isn't marked changed by it)
function lkFlush() { clearTimeout(lkIdle); if (lkDrag == null) return; const b = lkDrag; lkDrag = null; if (snapOf() !== b) { S.look.changed = true; pushUndo(b); saveState(); syncUndo(); } }
function renderSettings() {
  // (a slider of the look let go by a redraw, not by the pointer: its change kept as one step and saved)
  lkFlush();
  // (a field being typed in keeps what was typed, and its focus)
  const fa = document.activeElement, typing = fa && fa.tagName === 'INPUT' && fa.type !== 'range' && fa.id && $('setbody').contains(fa) ? { id: fa.id, v: fa.value, a: fa.selectionStart, b: fa.selectionEnd } : null;
  const rng = fa && fa.type === 'range' && fa.id && $('setbody').contains(fa) ? fa.id : null;   // (a slider in focus keeps it, its value as drawn)
  const tw = togSnap($('setbody')), sw = setmodal.classList.contains('open') ? segSnap($('setbody')) : null, pw = sw && pickSnap($('setbody')), aw = sw ? accSnap($('setbody')) : null, kw = sw && keepSnap($('setbody')), uw = sw && updSnap(), lw = sw && lkTilesWas(), spT = spinAt();
  if (lkPick === 'acc' && S.look.tint === 'none') lkPick = null;   // (Mono by an undo or a look picked with the accent's editor open: no box to hang it on)
  const fa0 = document.activeElement, fk = fa0 && fa0.closest && fa0.closest('#setbody [data-lk]') && fa0.matches(':focus-visible') ? [fa0.dataset.lk, fa0.dataset.k || '', fa0.dataset.f || ''] : null;   // (a key on a pick: the focus comes back to it)
  const pvEl = $('lkPv'), thL = $('lkThL'), sv0 = $('setbody').querySelector('.lk-save'), hadSave = sv0 && { el: sv0, on: !!sw, w: sv0.offsetWidth, h: sv0.offsetHeight, op: getComputedStyle(sv0).opacity }; if (thL && setmodal.classList.contains('open')) lkThTop = thL.scrollTop;   // (the Look page: a list from the last time it was open says nothing)
  // (Customize: its left column keeps its place through a drawing; another tab, or the window just opened: from the top)
  const czl0 = czOn ? $('setbody').querySelector('.cz-l') : null, czy = czl0 && czScrollKey === czTab ? czl0.scrollTop : 0, czTo = czl0 && czScrollKey === czTab && czl0._czs ? czl0._czs.to : null;   // (czTo: a scroll on its way, taken on by the new column)
  let lkMo = null; if (czl0 && czTab === 'look' && czScrollKey === 'look') try { lkMo = czSnap($('setbody'), true); } catch (e) { }
  const stMo = !czOn && setmodal.classList.contains('open') ? moSnap($('setbody'), '.setrow', '[data-mo]') : null;   // (Settings' rows that come and go, the Speed test's; Look's rows that come and go grow in and fold away, as the other tabs')
  renderSettings0(); feed.setSig = setSigOf(); nsgMount();
  { const x = czExt(), el = x && $(x.at || 'czExt'); if (el) x.mount(el); }   // (a build's own tab: its part kept, not drawn anew)
  togSlide($('setbody'), tw); segPills($('setbody'), sw); pickSlide($('setbody'), pw); accSlide($('setbody'), aw); keepSlide($('setbody'), kw); spinOn(spT); dselUp($('setbody')); lkAfter(pvEl, hadSave); lkTilesGo(lw);
  // (Look's picture is the one kept from the drawing before, put back by lkAfter: it takes this drawing's size, smaller
  // while a colour's editor is open)
  if (czOn && czTab === 'look') { const pv = $('lkPv'), mw = lkPick ? Math.round(200 * innerWidth / innerHeight) + 'px' : ''; if (pv && pv.style.maxWidth !== mw) { pv.style.maxWidth = mw; pv.classList.toggle('cz-sm', !!lkPick); lkPvAsk(lkHovLook() || S.look); } }
  if (lkMo && czOn && czTab === 'look') try { { const l1 = $('setbody').querySelector('.cz-l'); if (l1 && lkMo.st != null) l1.scrollTop = lkMo.st; }   // (the column where it was before a colour editor is floated: measured at 0)
    if ([...$('setbody').querySelectorAll('.lk-pop:not(.lk-float)')].some(p => !p.hasAttribute('aria-hidden') && !p.closest('.lk-fl') && !p.closest('.lk-gh'))) lkFloat(); czRows($('setbody'), lkMo); } catch (e) { }   // (a colour editor drawn in the rows floated first, as czGlide does)
  if (czOn) czPin();
  { const czl1 = czOn ? $('setbody').querySelector('.cz-l') : null; if (czl1 && czy) { czl1.scrollTop = czy; const mx = Math.max(0, czl1.scrollHeight - czl1.clientHeight); if (czy > mx + 1 && !czl1._czs && motionMode() !== 'off') czScrollTo(czl1, mx, czy); } if (czl1 && czTo != null && !czl1._czs && motionMode() !== 'off') czScrollTo(czl1, Math.max(0, Math.min(czTo, Math.round(czEndH(czl1) - czl1.clientHeight))), czy); czScrollKey = czOn ? czTab : null; }   // (a shorter column, a colour editor gone: it glides back to its end, no jump)
  // (a colour's editor just opened in the left column: brought into view once, under the pinned picture)
  if (czOn && lkPick !== czPickWas) { czPickWas = lkPick; if (lkPick) requestAnimationFrame(() => { const fl = $('setbody').querySelector('.cz-l .lk-fl'); if (fl) fl.scrollIntoView({ block: 'nearest' }); }); }
  lkPopAnchor();
  if (stMo && !czOn) moIn($('setbody'), stMo);
  updSlide(uw);
  if (fk) { const b0 = $('setbody').querySelector('[data-lk="' + fk[0] + '"]' + (fk[1] ? '[data-k="' + CSS.escape(fk[1]) + '"]' : '') + (fk[2] ? '[data-f="' + CSS.escape(fk[2]) + '"]' : '') + ':not(.cz-ghost *)'), b = b0 && b0.disabled ? $('setbody').querySelector('#sTint button.on') : b0; if (b) b.focus({ preventScroll: true }); }   // (the accent's box folded away under Mono: the control beside it, not the page)
  if (rng && $(rng)) $(rng).focus({ preventScroll: true });
  const fi = typing && $(typing.id);
  if (fi) { if (fi.value !== typing.v) fi.dataset.dirty = '1'; fi.value = typing.v; fi.focus(); try { fi.setSelectionRange(typing.a, typing.b); } catch (e) { } }
}
// a pick drawn again (a theme, a palette, a colour chip or tone, a fade's spot): put back as it was for a frame, then
// moved, so its ring and fill fade over as their CSS says (Settings is drawn anew on each pick).
// Switches and pills have their own (togSlide, segPills). Not with animations Off
const pickKey = x => [x.dataset.lk, x.dataset.k, x.dataset.at, x.dataset.v, x.dataset.c].join('|');
const pickSnap = root => { const m = new Map(); for (const x of root.querySelectorAll('[data-lk]:not(.tog2)')) if (!x.closest('.seg3') && !x.closest('.cz-ghost')) m.set(pickKey(x), x.classList.contains('on')); return m; };
function pickSlide(root, was) {
  if (!was || motionMode() === 'off') return;
  const moved = [...root.querySelectorAll('[data-lk]:not(.tog2)')].filter(x => !x.closest('.seg3') && was.has(pickKey(x)) && was.get(pickKey(x)) !== x.classList.contains('on'));
  if (!moved.length) return;
  for (const x of moved) x.classList.toggle('on'); void root.offsetWidth; for (const x of moved) x.classList.toggle('on');
}
// the accent's box folds away under Mono and comes back with Accent or Spectrum: Settings is drawn again on the
// pick, so the new box is put back where the last one was, then let go, and slides to its place as its CSS says. Not
// with animations Off, nor as Settings opens. (Put back with its transition off: the pills before it have the page
// styled already, so the way back would itself start a slide, and letting go then would turn that one around at its start:
// nothing would move. And where it was, not at an end: drawn again mid-slide, by a second pick or any other control, it goes
// on from where it had got to instead of jumping to an end first)
const ACC_AT = ['width', 'marginRight', 'opacity', 'borderLeftWidth', 'borderRightWidth'];
const accSnap = root => { const a = root.querySelector('.lk-acc'); if (!a) return null; const cs = getComputedStyle(a), o = {}; for (const k of ACC_AT) o[k] = cs[k]; return o; };
function accSlide(root, was) {
  const a = root.querySelector('.lk-acc');
  if (!a || !was || motionMode() === 'off') return;
  const cs = getComputedStyle(a), st = a.style;
  if (ACC_AT.every(k => Math.abs(parseFloat(was[k]) - parseFloat(cs[k])) < 0.01)) return;   // (where it ends already)
  st.transition = 'none'; for (const k of ACC_AT) st[k] = was[k]; st.visibility = 'visible';   // (seen on its way: folded it is hidden)
  void a.offsetWidth;
  st.transition = ''; for (const k of ACC_AT) st[k] = ''; st.visibility = '';
}
// Keep sessions / warnings: the days box folds away behind its pill with Forever and comes back with Days. Settings is drawn
// again on the pick, so the box is a new one, or a copy of the one that went; from where it had got to, as the accent's.
// (Its height goes too, in its margins: on a phone it is a little taller than the pill)
const KEEP_AT = ['width', 'paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth', 'marginRight', 'marginTop', 'marginBottom', 'opacity'];
const keepAt = b => { const cs = getComputedStyle(b), o = {}; for (const k of KEEP_AT) o[k] = cs[k]; return o; };
const keepUnder = k => PHONE && k.previousElementSibling && k.offsetTop >= k.previousElementSibling.offsetTop + k.previousElementSibling.offsetHeight - 1;   // (upright the control goes under its words when it doesn't fit beside them)
const keepSnap = root => { const o = {}; for (const s of root.querySelectorAll('.setkeep > .seg[data-keep]')) { const b = s.previousElementSibling; const k = s.parentNode; o[s.dataset.keep] = Object.assign(b ? { el: b, at: keepAt(b) } : {}, PHONE ? { k, un: keepUnder(k), sp: k.offsetParent && [k, k.parentNode].map(e => e.getBoundingClientRect()), w: k.offsetWidth, h: k.offsetHeight, op: getComputedStyle(k).opacity } : {}); } return o; };
function keepSlide(root, was) {
  if (!was || motionMode() === 'off') return;
  for (const s of root.querySelectorAll('.setkeep > .seg[data-keep]')) {
    const w = was[s.dataset.keep], out = !s.previousElementSibling; if (!w || (out && !w.el)) continue;
    let b = s.previousElementSibling;
    // (it changes sides, beside its words or under them: the old one goes, the new one comes in its place, and the row takes its new height)
    { const k = s.parentNode, r = k.parentNode; if (w.sp && k.offsetParent && w.un !== keepUnder(k)) {
      const h1 = r.getBoundingClientRect().height, [K, R] = w.sp, a0 = k.previousElementSibling; for (const e of w.k.querySelectorAll('[id], [data-keep]')) { e.removeAttribute('id'); e.removeAttribute('data-keep'); } tkFadeIn(k, 220, 60);
      Object.assign(r.style, { boxSizing: 'border-box', overflow: 'clip', position: 'relative' }); a0.style.alignSelf = 'flex-start'; tkLeave(w.k, 0, { p: r, css: 'position:absolute;margin:0;left:' + (K.left - R.left) + 'px;top:' + (K.top - R.top) + 'px;width:' + w.w + 'px;height:' + w.h + 'px;opacity:' + w.op });
      const a = r.animate([{ height: R.height + 'px' }, { height: h1 + 'px' }], { duration: 300, easing: EASE }); a.onfinish = a.oncancel = () => { Object.assign(r.style, { boxSizing: '', overflow: '', position: '' }); a0.style.alignSelf = ''; };
      continue;
    } }
    if (out) { b = w.el.cloneNode(true); b.inert = true; b.setAttribute('aria-hidden', 'true'); const i = b.querySelector('input'), i0 = w.el.querySelector('input'); if (i) { i.removeAttribute('id'); i.value = i0.value; } s.before(b); }
    const m = -b.offsetHeight / 2 + 'px', no = { width: '0px', paddingLeft: '0px', paddingRight: '0px', borderLeftWidth: '0px', borderRightWidth: '0px', marginRight: '-10px', marginTop: m, marginBottom: m, opacity: 0 };   // (-10: the gap beside it)
    const from = w.el ? w.at : no, to = out ? no : keepAt(b); if (!out && KEEP_AT.every(k => Math.abs(parseFloat(from[k]) - parseFloat(to[k])) < 0.01)) continue;
    b.style.overflow = 'clip';
    b.animate([from, to], { duration: 300, easing: EASE }).onfinish = () => { if (out) b.remove(); else b.style.overflow = ''; };
  }
}
// the Updates row's Update now and round arrow: one that comes fades in, one that goes fades out where it stood.
// (Drawn again in the middle, by the host's answer: on from where the fade was)
const updSnap = () => $('sUpd') && ['sGet', 'sUpdNow'].map(id => { const b = $(id); return [id, b, b && tkSpot(b), b ? +getComputedStyle(b).opacity : 0]; });
function updSlide(was) {
  const row = was && motionMode() !== 'off' && $('sUpd') && $('sUpd').closest('.setrow'); if (!row) return;
  for (const [id, b, at, op] of was) { const n = $(id); if (n && op < 0.99) n.animate([{ opacity: op }, { opacity: 1 }], { duration: 200, easing: EASE }); else if (!n && at) tkLeave(b, 0, { p: row, css: at.css }); }
}
// the Check now arrow keeps turning through a redraw, and ends its turn when the answer comes
const spinAt = () => { const v = $('sUpdNow') && $('sUpdNow').querySelector('svg'), a = v && v.getAnimations()[0]; if (!a) return null;
  if (a.id === 'spinEnd') { const ct = a.effect.getComputedTiming(), a0 = a._a0 || 0; return { end: a0 + (360 - a0) * (ct.progress || 0), left: Math.max(0, (ct.endTime || 0) - (a.currentTime || 0)) }; }   // (its last turn: where it is, what is left)
  return a.currentTime; };
function spinOn(t) {
  if (t == null) return;
  const v = $('sUpdNow') && $('sUpdNow').querySelector('svg'); if (!v) return;
  const a = v.getAnimations()[0];
  if (typeof t === 'object') { if (a || !motionOn() || t.left < 16) return; const e = v.animate([{ transform: 'rotate(' + t.end.toFixed(1) + 'deg)' }, { transform: 'rotate(360deg)' }], { duration: t.left, easing: 'ease-out', id: 'spinEnd', spdKeep: true }); e._a0 = t.end; return; }
  if (a) { a.currentTime = t; return; }
  if (!motionOn()) return;
  const P = 1100, f = (t % P) / P;
  const e = v.animate([{ transform: 'rotate(' + (f * 360).toFixed(1) + 'deg)' }, { transform: 'rotate(360deg)' }], { duration: Math.max(160, (1 - f) * P), easing: SUM_E, id: 'spinEnd', spdKeep: true }); e._a0 = f * 360;
}
// a switch drawn again in its new state (Settings and Customize draw their rows again on a change, so CSS alone would
// show it jump): put back in its old state for a frame, then switched, so it slides there. Not with animations Off
const togSnap = root => [...root.querySelectorAll('.tog2')].filter(t => !t.closest('.cz-ghost')).map(t => t.classList.contains('on'));   // (a copy folding away is not one of them)
function togSlide(root, was) {
  if (motionMode() === 'off') return;   // (a reply to a click: Minimal slides too)
  const now = [...root.querySelectorAll('.tog2')].filter(t => !t.closest('.cz-ghost')); if (now.length !== was.length) return;
  const moved = now.filter((t, i) => t.classList.contains('on') !== was[i]); if (!moved.length) return;
  for (const t of moved) t.classList.toggle('on');
  void root.offsetWidth;
  for (const t of moved) t.classList.toggle('on');
}
// a segment's pick (Animations, Cards, Colour, Keep's Days or Forever) is a pill that slides over to it, like the view
// tabs': Settings is drawn again on every pick, so the new pill starts where the last pick was.
// Not with animations Off
const segKey = s => s.id || (s.dataset.keep ? 'keep:' + s.dataset.keep : '') || (s.dataset.lay ? 'lay:' + s.dataset.lay : '');   // (lay: the edit panel's)
// (where each pill is now: mid-slide, from where it has got to, so a redraw then doesn't jump it to its end)
const segSnap = root => { const o = {}; for (const s of root.querySelectorAll('.seg.seg3, .seg.pills')) { if (s.closest('.cz-ghost')) continue; const k = segKey(s), b = s.querySelector(':scope > button.on'), ind = s.querySelector(':scope > .ind'); if (!k || !b) continue; if (ind && ind.offsetWidth) { const sr = s.getBoundingClientRect(), ir = ind.getBoundingClientRect(), cs = getComputedStyle(s), kk = sr.width / (parseFloat(cs.width) || s.offsetWidth) || 1; o[k] = { x: (ir.left - sr.left) / kk - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(getComputedStyle(ind).left) || 0), w: ir.width / kk }; } else o[k] = ind ? pillTo(ind, b) : { x: b.offsetLeft - 2, w: b.offsetWidth }; const bs = [...s.querySelectorAll(':scope > button')]; o[k].i = bs.indexOf(b); o[k].n = bs.length; } return o; };   // (i, n: the pick, for the labels' cross)
const segX = new Map();   // (a seg's labels crossing over: from, to, when; by its key)
function segPills(root, was) {
  for (const s of root.querySelectorAll('.seg.seg3, .seg.pills')) {
    const k = segKey(s); if (!k) continue;
    const bs = s.querySelectorAll(':scope > button');
    if (s.classList.contains('pills') && bs.length && bs[0].offsetTop !== bs[bs.length - 1].offsetTop) { s.classList.remove('pills', 'pill'); const i0 = s.querySelector(':scope > .ind'); if (i0) i0.remove(); continue; }   // (chips on two rows: their own highlight)
    const b = s.querySelector(':scope > button.on'), ind = s.querySelector(':scope > .ind') || s.insertBefore(document.createElement('i'), s.firstChild);
    ind.className = 'ind still'; s.classList.add('pill');
    if (!b) { ind.style.width = '0px'; continue; }
    const w = was && was[k], P = pillTo(ind, b);
    if (w && motionMode() !== 'off' && (Math.abs(w.x - P.x) > 0.1 || Math.abs(w.w - P.w) > 0.1)) { ind.style.transform = 'translateX(' + w.x + 'px)'; ind.style.width = w.w + 'px'; void ind.offsetWidth; ind.classList.remove('still'); }
    ind.style.transform = 'translateX(' + P.x + 'px)'; ind.style.width = P.w + 'px';
    if (ind.classList.contains('still')) { void ind.offsetWidth; ind.classList.remove('still'); }
    // (drawn again, the picked button would keep its own fill until the pill takes over, and that fill fade out: a second
    // highlight under the sliding pill and a flash at each redraw. Its fade ends at once: the pill is the only highlight)
    for (const x of bs) { getComputedStyle(x).backgroundColor; for (const a of x.getAnimations()) if (a.transitionProperty === 'background-color') a.finish(); }
    // (the labels cross over as the pill goes, with its glide: only when the pick changed; drawn again mid-cross
    // (another control, a message), the cross carries on where it was, nothing lights or dims twice)
    const bi = [...bs].indexOf(b), now = performance.now(); let x = segX.get(k);
    if (w && w.n === bs.length && w.i >= 0 && w.i !== bi && motionMode() !== 'off') { x = { from: w.i, to: bi, t0: now }; segX.set(k, x); }
    else if (x && (!w || x.to !== bi || now - x.t0 >= spdMs(300) || motionMode() === 'off')) { segX.delete(k); x = null; }
    const old = x && bs[x.from], ref = old && (old.disabled ? [...bs].find(y => y !== b && !y.disabled) : old);
    if (old && old !== b && ref) { const tz = [b, ref, old]; for (const y of tz) { y.style.transition = 'none'; for (const an of y.getAnimations()) if (!an.transitionProperty) an.cancel(); }   // (a cross still on its way: its own colours ended too; their colours as they end, not mid-transition, or names toggled in place read the old colours and cross the wrong way)
      const on = getComputedStyle(b).color, dim = getComputedStyle(ref).color, own = getComputedStyle(old).color, o = { duration: 300, easing: EASE }; for (const y of tz) y.style.transition = '';
      b.animate([{ color: dim }, { color: on }], o).currentTime = now - x.t0; old.animate([{ color: on }, { color: own }], o).currentTime = now - x.t0; }
  }
}
// a section of Settings: its header, then its rows in one block
// the Look's colours: a palette to start from, then each colour on a chip that opens a
// grid of tones (8 hues, light, mid and deep, all muted enough for the greys), any hex, the full picker, and for a
// category Auto (its part's, from the palette). Folded until opened; one chip open at a time
let lkPick = null, lkBg = false, lkCells = false, bgSel = null, lkDrag = null;
// a chip's tones open and shut as the folds beside them glide: Settings drawn again with the
// pick, the one that was open folds away from where it was (a copy of it, inert), the new one unfolds. Off: at once
function lkPickSet(k) {
  const fo = document.querySelector('#setbody .lk-fl:not(.lk-gh):not(.cz-ghost *)'), fg = fo && motionMode() !== 'off' ? fo.cloneNode(true) : null, fin = fo && (fo.parentNode.classList.contains('lk-rows') ? '.lk-rows' : '.lk-colr');
  const old = lkPick && LK_OWN.has(lkPick) && document.querySelector('#setbody .lk-pop:not([aria-hidden])'), ok = lkPick, ghost = old && motionMode() !== 'off' ? old.cloneNode(true) : null;
  lkPick = k; renderSettings();
  if (fg) { const pa = document.querySelector('#setbody ' + fin); if (pa) { fg.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); fg.classList.add('lk-gh'); fg.inert = true; pa.append(fg); fg.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.97)' }], { duration: 140, easing: 'ease-out' }).onfinish = () => fg.remove(); } }
  const nf = k && !LK_OWN.has(k) && document.querySelector('#setbody .lk-fl:not(.lk-gh):not(.cz-ghost *)'); if (nf && motionMode() !== 'off') nf.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 140, easing: 'ease-out' });   // (the floating editor: a fade and a small scale from its swatch)
  if (ghost) {
    const ch = document.querySelector('#setbody .lk-chip[data-k="' + CSS.escape(ok) + '"]'), row = ch && ch.closest('.lk-row');
    if (row) {
      ghost.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
      const gl = ghost.classList.contains('lk-float') && document.querySelector('#setbody .cz-l');   // (a floating one: where it was, over the rows; its place holds, the column's scroll is put back)
      if (gl) { if (getComputedStyle(gl).position === 'static') gl.style.position = 'relative'; gl.append(ghost); } else row.after(ghost);
      lkPopIO(ghost, false);
    }
  }
  const nw = k && LK_OWN.has(k) && document.querySelector('#setbody .lk-pop:not([aria-hidden])'); if (nw) { if (czOn) lkFloat(); lkPopIO(nw, true); }   // (floated at its full height first: measured while it grows, the column would never glide for one low in it)
}
// the floating editor: over the rows under the one it opened from, at its right; its scale from that swatch
function lkPopAnchor() {
  const fl = document.querySelector('#setbody .lk-fl:not(.lk-gh):not(.cz-ghost *)'); if (!fl) return;
  const k = fl.dataset.for, row = k !== 'acc' && fl.parentNode.querySelector('.lk-cr[data-k="' + CSS.escape(k) + '"]');
  if (row) fl.style.top = (row.offsetTop + row.offsetHeight + 4) + 'px';
  const sw = k === 'acc' ? document.querySelector('#setbody .lk-acc i') : row && row.querySelector('.lk-hx i'); if (!sw) return;
  const a = sw.getBoundingClientRect(), b = fl.getBoundingClientRect(); fl.style.transformOrigin = Math.round(a.left + a.width / 2 - b.left) + 'px ' + Math.round(a.top + a.height / 2 - b.top) + 'px';
}
function lkPopIO(el, inn) {
  if (!inn) { el.setAttribute('aria-hidden', 'true'); el.inert = true; }
  if (motionMode() === 'off') { if (!inn) el.remove(); return; }
  const cs = getComputedStyle(el), full = { opacity: 1 }, zero = { opacity: 0 };
  for (const p of ['height', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'borderTopWidth', 'borderBottomWidth']) { full[p] = cs[p]; zero[p] = '0px'; }
  el.style.overflow = 'hidden';
  const a = el.animate(inn ? [zero, full] : [full, zero], { duration: 300, easing: SUM_E });
  a.onfinish = () => { if (inn) el.style.overflow = ''; else el.remove(); };
}
const hslHex = (h, s, l) => { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
const TONES = [[78, 55], [68, 50], [56, 45]].map(([l, s]) => [250, 215, 190, 170, 145, 95, 35, 330].map(h => hslHex(h, s, l)));
// (a background's base and a cell's fill: dark ones, greys first, then the tones' hues deep)
const DARK = [['#000000', '#0b0b0b', '#101010', '#151515', '#1a1a1a', '#202020', '#262626', '#2e2e2e']].concat([[9, 32], [13, 26]].map(([l, s]) => [250, 215, 190, 170, 145, 95, 35, 330].map(h => hslHex(h, s, l))));
const LK_OWN = new Set(['base', 'cell', 'fade']), LK_DARK = new Set(['base', 'cell']);
// a colour's chip (its dot, and its hex beside a name, or the name alone in a row of chips) and, open, its tones
const lkBtn = (key, cur, name, txt, cls) => '<button class="lk-chip' + (cls ? ' ' + cls : '') + (lkPick === key ? ' on' : '') + '" data-lk="chip" data-k="' + esc(key) + '" aria-label="' + esc(name) + ', ' + (cur || 'grey') + '" aria-expanded="' + (lkPick === key) + '" style="--c:' + (cur || '#5a5a5a') + '"><i></i>' + esc(txt) + '</button>';
// (the saved colours in the editor, at most two rows: the + keeps the colour it is on now, the x on one takes it out)
// (the + is always there while there is room, so the way to save is always in sight; dim when the colour the editor is on
// is saved already)
const lkSavedCols = (key, cur) => { const sv = savedCols(), room = sv.length < SAVED_N, add = room && isHex(cur) && !sv.includes(cur.toLowerCase());
  return '<div class="lk-g lk-svg">' + sv.map(c => '<span class="lk-sc"><button data-lk="c" data-k="' + esc(key) + '" data-c="' + c + '" style="--c:' + c + '" aria-label="' + c + '" title="' + c + '" aria-pressed="' + (c === cur) + '"' + (c === cur ? ' class="on"' : '') + '></button><button class="lk-x lk-scx" data-lk="svdel" data-c="' + c + '" title="Remove" aria-label="Remove ' + c + '">' + LK_X + '</button></span>').join('') +
    (room ? '<button class="lk-es lk-sca" data-lk="svadd" data-c="' + (isHex(cur) ? cur.toLowerCase() : '') + '" title="' + (add ? 'Save this colour' : 'This colour is saved') + '" aria-label="Save this colour"' + (add ? '' : ' disabled') + '>' + LK_PLUS + '</button>' : '') + '</div>'; };
// the editor's colours in three sections, Tones, Saved and Recent: the one holding the colour it is on starts open
// (Saved first, then the tones, then Recent; the tones when none has it), the others shut, each showing a strip of its
// first colours. One you open or shut stays so while this colour stays open
let lkSecFor = null, lkSecSet = {};
function lkSecs(key, cur) {
  if (lkSecFor !== key) { lkSecFor = key; lkSecSet = {}; }
  const tones = (LK_DARK.has(key) ? DARK : TONES).flat(), sv = savedCols(), rc = recentShown(), lc = (cur || '').toLowerCase();
  const home = sv.includes(lc) ? 'saved' : tones.includes(lc) ? 'tones' : rc.map(c => c.toLowerCase()).includes(lc) ? 'recent' : 'tones';
  const sec = (k, name, n, cols, body) => { const open = k in lkSecSet ? lkSecSet[k] : k === home;
    return '<div class="lk-sec' + (open ? ' open' : '') + '" data-sec="' + k + '"><button class="lk-sh" aria-expanded="' + open + '">' + SEC_CHEV + '<span class="lk-sn">' + name + '</span>' + (n != null ? '<span class="lk-scn">' + n + '</span>' : '') +
      '<span class="lk-ssum" aria-hidden="true">' + cols.slice(0, 8).map(c => '<i style="--c:' + c + '"></i>').join('') + '</span></button><div class="lk-sb"' + (open ? '' : ' inert') + '><div class="lk-sbi"><div class="lk-sbc">' + body + '</div></div></div></div>'; };
  return sec('tones', 'Tones', null, tones.slice(8, 16), '<div class="lk-g">' + tones.map(c => '<button data-lk="c" data-k="' + esc(key) + '" data-c="' + c + '" style="--c:' + c + '" aria-label="' + c + '" aria-pressed="' + (c === cur) + '"' + (c === cur ? ' class="on"' : '') + '></button>').join('') + '</div>') +
    sec('saved', 'Saved', sv.length, sv, lkSavedCols(key, cur)) +
    // (the colours picked last, in any colour picker; one that is saved shows in its own row only)
    (rc.length ? sec('recent', 'Recent', null, rc, '<div class="lk-g lk-rec">' + rc.map(c => '<button data-lk="c" data-rec="1" data-k="' + esc(key) + '" data-c="' + c + '" style="--c:' + c + '" aria-label="' + c + '" title="' + c + '" aria-pressed="' + (c === cur) + '"' + (c === cur ? ' class="on"' : '') + '></button>').join('') + '</div>') : '');
}
document.addEventListener('click', e => {
  const h = e.target.closest && e.target.closest('.lk-pop .lk-sh'); if (!h) return;
  e.stopImmediatePropagation(); const g = h.parentElement; lkSecTo(g, !g.classList.contains('open'));
}, true);
// a section of the colour editor opened or shut; still: at once (a control in it reached for, see ctlReveal)
function lkSecTo(g, open, still) {
  const h = g.querySelector(':scope > .lk-sh'), b = g.querySelector(':scope > .lk-sb');
  lkSecSet[g.dataset.sec] = open; clearTimeout(g._mv); g.classList.remove('mv');
  if (still) b.style.transition = 'none';
  g.classList.toggle('open', open); h.setAttribute('aria-expanded', open); b.inert = !open;
  if (still) { void b.offsetHeight; b.style.transition = ''; }
  else if (motionMode() !== 'off') { g.classList.add('mv'); g._mv = setTimeout(() => g.classList.remove('mv'), spdMs(300)); }
}
const lkPop = (key, cur) =>
  (lkPick === key ? '<div class="lk-pop">' + lkSecs(key, cur) +
    '<div class="lk-f"><input class="lk-hex" id="lkHex" data-k="' + esc(key) + '" value="' + (cur || '') + '" maxlength="7" spellcheck="false" placeholder="#rrggbb" title="Hex" aria-label="Hex">' +
    '<label class="lk-any" title="Any colour"><input type="color" id="lkAny" data-k="' + esc(key) + '" value="' + (isHex(cur) ? cur : ACC0) + '" aria-label="Any colour"></label>' +
    (key !== 'acc' && !LK_OWN.has(key) ? '<button class="lk-auto' + (S.L.cats.some(c => c.id === key && !c.col) ? ' on' : '') + '" data-lk="c" data-k="' + esc(key) + '" data-c="" title="Part\'s colour">Auto</button>' : '') + '</div></div>' : '');
const lkChip = (key, cur, name, tag) => '<div class="lk-row"><span class="lk-name">' + esc(name) + '</span><span class="lk-tag">' + tag + '</span><span class="sp"></span>' + lkBtn(key, cur, name, cur || 'grey') + '</div>' + lkPop(key, cur);
