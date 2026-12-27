// ---- the theme, the background and the cells ----
const lkFold = (f, open, name, small, dots) => '<div class="setrow lk-head' + (open ? ' open' : '') + '" data-lk="fold" data-f="' + f + '" role="button" tabindex="0" aria-expanded="' + !!open + '"><div>' + name + '<small>' + small + '</small></div><span class="lk-prev">' +
  dots.map(c => '<i class="dk" style="--c:' + c + '"></i>').join('') + '<svg class="lk-chev" viewBox="0 0 10 10"><path d="M3.5 2l3 3-3 3"/></svg></span></div>';
const lkRange = (k, name, v, lo, hi) => '<div class="lk-row"><span class="lk-name">' + name + '</span><span class="sp"></span><input type="range" class="lk-rng" id="lkr-' + k + '" data-k="' + k + '" aria-label="' + name + '" aria-valuetext="' + v + '%" min="' + lo + '" max="' + hi + '" step="1" value="' + v + '" style="--v:' + ((v - lo) / (hi - lo) * 100) + '%"><span class="lk-v">' + v + '%</span></div>';
// ---- the Look page: a live miniature of the window on the left, every theme
// on the right by colour (Saved first) as tall as it, a dropdown that jumps to a colour, Save; the accent's box beside the
// colour control; under Spectrum a palette dropdown and the categories, the colour editor floating over them ----
const THEME_FAMS = ['Greys', 'Browns', 'Reds and oranges', 'Golds and yellows', 'Greens', 'Teals', 'Blues', 'Purples', 'Pinks', 'Mixes'];
const LK_RAD = { sharp: 3, normal: 10, round: 14 };   // (the old corners in px at the base size: the slider's detents)
const famsOn = () => THEME_FAMS.filter(f => Object.values(THEME_PRESETS).some(t => (t.fam || 'Mixes') === f));
const themeFam = id => (THEME_PRESETS[id] && THEME_PRESETS[id].fam) || 'Mixes';
const LK_PLUS = '<svg viewBox="0 0 12 12"><path d="M6 2v8M2 6h8"/></svg>', LK_X = '<svg viewBox="0 0 12 12"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5"/></svg>';
let lkJf = null, lkThTop = null, lkThGo = null, lkJumpAt = 0, lkJumpTo = null, lkHov = null;   // (the colour the list is at, where it was scrolled, a glide asked for, a hovered tile)
// a category's part (more than half of the cells that tell read it), as autoTint counts it
const catPart = cat => { const n = {}; let told = 0; for (const cid of cat.cells) { const p = partOf(S.L.cells[cid]); if (p) { n[p] = (n[p] || 0) + 1; told++; } } let top = null; for (const p in n) if (!top || n[p] > n[top]) top = p; return top && n[top] * 2 > told ? top : null; };
const lkCats = () => S.L.cats.filter(c => c.cells && c.cells.length);
const palCol = (k, cat) => { const p = catPart(cat); return p ? (PALETTES[k] || PALETTES.muted)[1][p] : '#5a5a5a'; };
const lkCols = () => { const o = {}; for (const c of S.L.cats) if (c.col) o[c.id] = c.col; return o; };
const lkSaved = () => S.look.from ? S.lookSaved.find(x => x.id === S.look.from) || null : null;
// (Save shows when the look is not the theme or the saved look it came from: changed, or its categories' own colours)
const lkCore = L => { const o = cleanLook(Object.assign({}, L, { changed: true })); delete o.changed; delete o.from; delete o.pops; return JSON.stringify(o); };
const lkColsKey = cols => S.look.tint === 'spectrum' ? JSON.stringify(Object.entries(cols || {}).sort()) : '';
const lookDirty = () => { const sv = lkSaved(); return lkCore(S.look) !== lkCore(sv ? sv.look : lkPreset(S.look.theme)) || lkColsKey(lkCols()) !== lkColsKey(sv ? sv.cols : {}); };   // (by what it is, not a flag: an undo after a Save shows it changed again)
// (a saved look gone from under its look (deleted, then an undo; a state file): no longer from it, changed)
function lkFromCheck() { if (S.look.from && !S.lookSaved.some(x => x.id === S.look.from)) { delete S.look.from; S.look.changed = true; } }
const lkPreset = id => cleanLook(Object.assign({ theme: id }, THEME_PRESETS[id]));
// a tile's swatch: the look's background, three short graph lines in its palette's colours when it is Spectrum
const lkSw = L => { const pal = (PALETTES[L.pal] || PALETTES.muted)[1], sp = L.tint === 'spectrum';
  return '<span class="lk-sw" style="background:' + bgiOf(L) + '"><span class="lk-ln">' + ['gpu', 'cpu', 'fan'].map(k => '<i style="background:' + (sp ? pal[k] : '#8f8f8f') + '"></i>').join('') + '</span></span>'; };
const lkThemeTile = id => { const on = S.look.theme === id && !S.look.from;
  return '<button class="lk-t' + (on ? ' on' : '') + '" data-lk="theme" data-k="' + esc(id) + '" aria-pressed="' + on + '">' + lkSw(lkPreset(id)) + '<span class="lk-tn">' + esc(THEME_PRESETS[id].name) + '</span></button>'; };
const lkSavedTile = sv => { const on = S.look.from === sv.id;
  return '<div class="lk-t lk-sv' + (on ? ' on' : '') + '"><button class="lk-tb" data-lk="saved" data-k="' + esc(sv.id) + '" aria-pressed="' + on + '" aria-label="' + esc(sv.name) + '">' + lkSw(sv.look) + '</button>' +
    '<span class="lk-tn" data-k="' + esc(sv.id) + '">' + esc(sv.name) + '</span>' + (PHONE ? '<button class="lk-x lk-pen" data-pen="' + esc(sv.id) + '" aria-label="Rename ' + esc(sv.name) + '"><svg viewBox="0 0 24 24"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg></button>' : '') + '<button class="lk-x" data-lk="savex" data-k="' + esc(sv.id) + '" title="Delete" aria-label="Delete ' + esc(sv.name) + '">' + LK_X + '</button></div>'; };
const lkSec = (f, tiles) => '<section data-f="' + esc(f) + '"><div class="lk-fh">' + esc(f) + '</div><div class="lk-tg">' + tiles + '</div></section>';
function lookTheme() {
  const L = S.look, sv = lkSaved(), dirty = lookDirty(), fams = famsOn();
  if (!lkJf || (lkJf !== 'Saved' && !fams.includes(lkJf))) lkJf = sv ? 'Saved' : themeFam(L.theme);
  // (Customize: the theme's name and the window's picture at the left, pinned; its tiles at the right in a column of their own)
  return {
    l: '<div class="cz-pin"><div class="lk-th-h cz-th"><div class="cz-nm">Theme<small>' + esc(sv ? sv.name : THEME_PRESETS[L.theme].name) + (dirty ? ', changed' : '') + '</small></div><span class="lk-th-r">' +
      (dirty && (sv || S.lookSaved.length < 12) ? '<button class="btn lk-save" data-lk="save">Save</button>' : '') + '</span></div>' +
      '<div class="lk-pv' + (lkPick ? ' cz-sm' : '') + '" id="lkPv" aria-hidden="true" style="aspect-ratio:' + innerWidth + ' / ' + innerHeight + (lkPick ? ';max-width:' + Math.round(200 * innerWidth / innerHeight) + 'px' : '') + '"></div></div>',   // (a colour's editor open: the picture smaller, the editor has the room)
    r: '<span class="lk-dd"><select id="lkJump" aria-label="Theme colours">' + ['Saved'].concat(fams).map(f => '<option value="' + esc(f) + '"' + (f === lkJf ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></span>' +
      '<div class="lk-th-l" id="lkThL">' +
      lkSec('Saved', S.lookSaved.map(lkSavedTile).join('') + (S.lookSaved.length < 12 ? '<button class="lk-t lk-add" data-lk="saveadd" title="Save" aria-label="Save the look"><span class="lk-sw lk-es">' + LK_PLUS + '</span><span class="lk-tn">&nbsp;</span></button>' : '')) +
      fams.map(f => lkSec(f, Object.keys(THEME_PRESETS).filter(id => themeFam(id) === f).map(lkThemeTile).join(''))).join('') + '</div>'
  };
}
// the accent's box, beside the control under Accent and Spectrum; its editor floats under the row. Under Mono, where the
// accent shows nowhere, it is folded away behind the control (off: no width, not seen, not for the keys)
const lkAccBox = () => { const off = S.look.tint === 'none';
  return '<button class="lk-acc' + (off ? ' off' : '') + (lkPick === 'acc' ? ' on' : '') + '" data-lk="chip" data-k="acc" title="Accent" aria-label="Accent, ' + S.look.acc + '" aria-expanded="' + (lkPick === 'acc') + '"' + (off ? ' disabled aria-hidden="true" tabindex="-1"' : '') + '><i style="--c:' + S.look.acc + '"></i></button>'; };
// a category's sample line (the same for it each time)
const lkSpark = seed => { let s = 7; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) % 9973; const p = []; for (let i = 0; i <= 14; i++) { s = (s * 7919 + 13) % 9973; p.push((i / 14 * 100).toFixed(1) + ' ' + (3 + s / 9973 * 12).toFixed(1)); } return 'M' + p.join(' L'); };
const lkCatRow = c => { const col = catTint(c) || '#7a7a7a', on = lkPick === c.id;
  return '<div class="lk-cr' + (on ? ' on' : '') + '" data-k="' + esc(c.id) + '"><span class="lk-cn" style="--c:' + col + '">' + esc(c.name) + '</span><span class="lk-cl"><svg viewBox="0 0 100 18" preserveAspectRatio="none"><path style="stroke:' + col + '" d="' + lkSpark(c.id) + '"/></svg></span>' +
    '<button class="lk-hx" data-lk="chip" data-k="' + esc(c.id) + '" aria-expanded="' + on + '" aria-label="' + esc(c.name) + ', ' + col + '"><i style="--c:' + col + '"></i>' + col.toUpperCase() + '</button></div>'; };
// the palette (Spectrum): the theme's own first, then every theme's by colour, then the others; once a category's colour is
// your own, Custom (from the one it was). Its categories under it, a row each
function lookPalette() {
  const L = S.look, cats = lkCats(), own = 't_' + L.theme, custom = Object.keys(lkCols()).length > 0, sq = k => cats.map(c => palCol(k, c)).join(',');
  const nm = k => k === own ? THEME_PRESETS[L.theme].name + '\'s own' : k.startsWith('t_') && THEME_PRESETS[k.slice(2)] ? THEME_PRESETS[k.slice(2)].name : PALETTES[k][0];
  const opt = k => '<option value="' + esc(k) + '" data-sq="' + sq(k) + '"' + (!custom && k === L.pal ? ' selected' : '') + '>' + esc(nm(k)) + '</option>';
  let o = custom ? '<option value="__custom" data-sq="' + cats.map(c => catTint(c) || '#5a5a5a').join(',') + '" selected>Custom</option>' : '';
  if (PALETTES[own]) o += opt(own);
  for (const f of famsOn()) { const ks = Object.keys(THEME_PRESETS).filter(id => themeFam(id) === f && 't_' + id !== own && PALETTES['t_' + id]).map(id => 't_' + id); if (ks.length) o += '<optgroup label="' + esc(f) + '">' + ks.map(opt).join('') + '</optgroup>'; }
  o += '<optgroup label="Others">' + Object.keys(PALETTES).filter(k => !k.startsWith('t_')).map(opt).join('') + '</optgroup>';
  const ed = lkPick && lkPick !== 'acc' && cats.find(c => c.id === lkPick);
  return '<div class="setrow lk-palh"><div>Palette<small' + (custom ? '>Custom, from ' + esc(nm(L.pal)) : ' class="lk-ph">&nbsp;') + '</small></div><span class="lk-dd"><select id="lkPal" aria-label="Palette">' + o + '</select></span></div>' +
    '<div class="lk-rows">' + cats.map(lkCatRow).join('') + (ed ? '<div class="lk-fl" data-for="' + esc(ed.id) + '">' + lkPop(ed.id, catTint(ed)) + '</div>' : '') + '</div>';
}
// ---- the preview: the window as it is now, in the look pointed at (a tile under the pointer or the keys), else its own.
// Drawn only then: a copy of the view in a shadow root (its own ids: nothing of the page finds it) with deck.css read for
// it (its :root the copy's box), its graphs copied over in that look's colours. A 120 ms cross-fade ----
let pvSheetP = null, pvKey = '', pvT = 0, pvWant = null;
const PV_CSS = '.pvr { position: absolute; left: 0; top: 0; overflow: hidden; transform-origin: 0 0; background: var(--bgi, var(--bg)); color: var(--fg); font-family: var(--f-body); line-height: 1.4; pointer-events: none; } .pvr *, .pvr *::before, .pvr *::after { animation: none !important; transition: none !important; } .pvr * { -webkit-app-region: none !important; app-region: none !important; }';
const pvSheet = () => pvSheetP || (pvSheetP = fetch('deck.css').then(r => r.text()).then(t => { const s = new CSSStyleSheet(); s.replaceSync(t.replace(/@font-face\s*\{[^}]*\}/g, '').replace(/:root/g, '.pvr') + PV_CSS); return s; }).catch(() => { pvSheetP = null; return null; }));
$('moreBtn').addEventListener('click', pvSheet);   // (ready by the time Customize is open)
const lkLookOf = (lk, k) => { if (lk === 'saved') { const sv = S.lookSaved.find(x => x.id === k); return sv ? Object.assign(clone(sv.look), { pops: S.look.pops, _cols: sv.cols || {} }) : null; } return THEME_PRESETS[k] ? Object.assign(lkPreset(k), { pops: S.look.pops }) : null; };
const lkHovLook = () => lkHov && lkLookOf(lkHov.lk, lkHov.k);
function lkPvAsk(L) { pvWant = L; clearTimeout(pvT); pvT = setTimeout(() => lkPvDraw(pvWant), 60); }
// (each category's colour in a look: Spectrum's from its palette, a colour of your own kept; asked of the look for a moment)
function lkTintsFor(L) { const m = new Map(); if (L.tint !== 'spectrum') return m; const was = S.look, keep = L._cols ? S.L.cats.map(c => [c, c.col]) : null; S.look = L; TINT.clear();
  if (keep) for (const c of S.L.cats) { if (L._cols[c.id]) c.col = L._cols[c.id]; else delete c.col; }   // (a saved look's own colours, for a moment)
  try { for (const c of S.L.cats) { const t = catTint(c); if (t) m.set(c.id, t); } } finally { S.look = was; if (keep) for (const [c, col] of keep) { if (col) c.col = col; else delete c.col; } TINT.clear(); } return m; }
// (a graph copied; a cell's own graph recoloured from the current look's colour to that look's: a warning keeps its colours)
function pvCanvas(s, d, L, tints) {
  if (!s.width || !s.height) return;
  d.width = s.width; d.height = s.height; const x = d.getContext('2d'); if (!x) return;
  try { x.drawImage(s, 0, 0); } catch (e) { return; }
  const tile = s.closest('[data-cid]'); if (!tile || s.closest('.xb') || tile.matches('.yellow, .red, .warm')) return;
  const cat = catOf(tile.dataset.cid), grey = s.closest('.hero') ? '#8f8f8f' : '#7c7c7c';
  const now = S.look.tint === 'spectrum' && cat ? catTint(cat) || grey : grey, want = L.tint === 'spectrum' && cat ? tints.get(cat.id) || grey : grey;
  if (now === want) return;
  x.globalCompositeOperation = 'source-in'; x.fillStyle = want; x.fillRect(0, 0, d.width, d.height);
}
async function lkPvDraw(L) {
  const box = $('lkPv'), sm = document.getElementById('setmodal'); if (!L || !box || !sm.classList.contains('open') || !box.clientWidth || S.setFold.look) return;   // (Look folded away: no preview made)
  const key = JSON.stringify(L) + JSON.stringify(lkCols()) + '|' + innerWidth + 'x' + innerHeight + '|' + box.clientWidth; if (key === pvKey && box.querySelector('.lk-pvh')) return;
  const sheet = await pvSheet(); if (!sheet || !box.isConnected || pvWant !== L || !sm.classList.contains('open')) return;
  pvKey = key;
  const app = $('app'), W = innerWidth, H = innerHeight;
  const host = document.createElement('div'); host.className = 'lk-pvh';
  const sr = host.attachShadow({ mode: 'open' }); sr.adoptedStyleSheets = [sheet];
  const root = document.createElement('div'); root.className = PHONE ? 'pvr phone' : 'pvr'; root.dataset.tint = L.tint; root.dataset.pops = L.pops; root.dataset.motion = 'off';
  root.style.width = W + 'px'; root.style.height = H + 'px'; root.style.transform = 'scale(' + (box.clientWidth / W) + ')';
  const v = lookVars(L); for (const n in v) root.style.setProperty(n, v[n]);
  root.style.setProperty('--acc', L.acc); root.style.setProperty('--edit', editOf(L));
  const cl = app.cloneNode(true); cl.inert = true; root.append(cl); sr.append(root);
  const tints = lkTintsFor(L);
  for (const d of cl.querySelectorAll('.dcat[data-cat]')) { const t = tints.get(d.dataset.cat); if (t) d.style.setProperty('--cc', t); else d.style.removeProperty('--cc'); }
  const src = app.querySelectorAll('canvas'), dst = cl.querySelectorAll('canvas');
  for (let i = 0; i < src.length && i < dst.length; i++) pvCanvas(src[i], dst[i], L, tints);
  // (the 12V-2x6 connector's pins are drawn in their tile's graph colour, written on them by their update: the copy would
  // keep the current look's, so they get that look's colour, as a graph gets in pvCanvas; a dimmed tile's pins stay as
  // they are)
  for (const sp of cl.querySelectorAll('.xpins')) {
    const tile = sp.closest('[data-cid]'), cat = tile && catOf(tile.dataset.cid), grey = '#7c7c7c';
    const now = S.look.tint === 'spectrum' && cat ? catTint(cat) || grey : grey, want = L.tint === 'spectrum' && cat ? tints.get(cat.id) || grey : grey;
    if (now !== want && sp.style.getPropertyValue('--pc') === now) sp.style.setProperty('--pc', want);
  }
  const old = [...box.querySelectorAll('.lk-pvh')];
  box.append(host);
  if (motionMode() === 'off' || !old.length) { old.forEach(x => x.remove()); return; }
  host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' }).onfinish = () => old.forEach(x => x.remove());
}
// (Settings shut: the preview goes once it has faded, nothing kept, nothing drawn while closed)
let lkOpenAt = 0;   // (home only as the window opens: a question over it changes its classes too, and would take the list back to the start)
new MutationObserver(() => { const sm = document.getElementById('setmodal'); if (sm.classList.contains('open')) { if (!pvKey) lkPvAsk(lkHovLook() || S.look); if (!lkOpenAt) lkOpenAt = performance.now(); if (performance.now() - lkOpenAt < 600) requestAnimationFrame(() => { const l = $('lkThL'); if (l && sm.classList.contains('open')) lkThHome(l); }); return; } lkOpenAt = 0; clearTimeout(pvT); pvWant = null; pvKey = ''; lkThTop = null; lkJf = null; lkHov = null;
  setTimeout(() => { if (!sm.classList.contains('open')) { const b = $('lkPv'); if (b) b.querySelectorAll('.lk-pvh').forEach(x => x.remove()); } }, spdMs(450)); }).observe(document.getElementById('setmodal'), { attributes: true, attributeFilter: ['class'] });
addEventListener('resize', () => { if (!document.getElementById('setmodal').classList.contains('open')) return; const b = $('lkPv'); if (b) b.style.aspectRatio = innerWidth + ' / ' + innerHeight; lkPvAsk(lkHovLook() || S.look); });   // (the window's new shape)
// ---- after Settings is drawn: the preview kept (a copy of it is costly), the list where it was, Save's fade ----
function lkAfter(pvEl, hadSave) {
  const nb = $('lkPv'); if (pvEl && nb && pvEl !== nb) { pvEl.style.aspectRatio = nb.style.aspectRatio; nb.replaceWith(pvEl); }
  const l = $('lkThL');
  if (l) {
    if (lkThTop != null) l.scrollTop = lkThTop; else lkThHome(l);
    if (lkThGo) { const s = l.querySelector('section[data-f="' + CSS.escape(lkThGo) + '"]'); lkThGo = null; if (s) lkThTo(l, s); }
    lkMore(l);
  }
  const sv = $('setbody').querySelector('.lk-save'); if (sv && !hadSave && motionMode() !== 'off') sv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });   // (Save comes in: a fade, nothing moves)
  const sr = $('setbody').querySelector('.lk-th-r');
  if (!sv && sr && hadSave && hadSave.on) { const g = tkLeave(hadSave.el, 0, { p: sr, css: 'position:absolute;margin:0;right:0;top:' + (sr.offsetHeight - hadSave.h) / 2 + 'px;width:' + hadSave.w + 'px;height:' + hadSave.h + 'px;opacity:' + hadSave.op }); if (g) { g.classList.remove('lk-save'); g.removeAttribute('data-lk'); } }   // (Save goes: a copy fades where it stood)
  if (document.getElementById('setmodal').classList.contains('open')) lkPvAsk(lkHovLook() || S.look);
}
// ---- your own looks: one saved or deleted, the tiles after it glide to their new places, the colours under them too when a
// row comes or goes. Places in the list's content: it may start to scroll at the same moment ----
function lkPlaces(l) {
  const L = l.getBoundingClientRect(), k = l.offsetWidth ? L.width / l.offsetWidth : 1, m = new Map();   // (k: Customize a step back under the question is drawn smaller)
  for (const e of l.querySelectorAll('section[data-f="Saved"] .lk-t, section:not([data-f="Saved"])')) { const b = e.querySelector('.lk-tb'), q = e.getBoundingClientRect(); m.set(e.dataset.f ? 'f:' + e.dataset.f : b ? b.dataset.k : 'add', { el: e, x: (q.left - L.left) / k, y: (q.top - L.top) / k + l.scrollTop, w: e.offsetWidth, h: e.offsetHeight }); }
  return m;
}
const lkTilesWas = () => { const l = $('lkThL'); return l && l.offsetWidth && motionMode() !== 'off' && [...l.querySelectorAll('section .lk-sv .lk-tb')].map(x => x.dataset.k).join() !== S.lookSaved.map(x => x.id).join() ? lkPlaces(l) : null; };
function lkTilesGo(was) {
  const l = was && $('lkThL'); if (!l) return;
  const now = lkPlaces(l), made = [], out = q => q.y + q.h < l.scrollTop || q.y > l.scrollTop + l.clientHeight || q.x + q.w < 0 || q.x > l.clientWidth;
  for (const [k, n] of now) {
    const w = was.get(k); if (!w) { czA(made, n.el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); continue; }
    const dx = w.x - n.x, dy = w.y - n.y; if ((Math.abs(dx) < 1 && Math.abs(dy) < 1) || (out(w) && out(n))) continue;
    czA(made, n.el, [{ transform: 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 300, easing: EASE, id: 'glide' });
  }
  for (const [k, w] of was) {   // (gone: a copy fades where it stood; first in the list, its last section has rules of its own)
    if (now.has(k) || out(w)) continue;
    const g = w.el.cloneNode(true); g.setAttribute('aria-hidden', 'true'); for (const x of [g, ...g.querySelectorAll('*')]) for (const a of ['data-lk', 'data-k', 'data-pen', 'data-f']) x.removeAttribute(a);
    g.style.cssText = 'position:absolute;margin:0;left:' + w.x + 'px;top:' + w.y + 'px;width:' + w.w + 'px;height:' + w.h + 'px'; l.prepend(g); tkOut(g);
  }
  czFresh(made);
}
// (at the theme's colour, the theme in view: at Settings' opening, and on the first drawing)
function lkThHome(l) { lkJf = lkSaved() ? 'Saved' : themeFam(S.look.theme); lkJumpShow(); const s = l.querySelector('section[data-f="' + CSS.escape(lkJf) + '"]'); l.scrollTop = s ? s.offsetTop : 0;
  const on = l.querySelector('section .lk-t.on'); if (on) { const d = on.getBoundingClientRect().bottom - l.getBoundingClientRect().bottom; if (d > 0) l.scrollTop += d + 10; } lkThTop = l.scrollTop; lkMore(l); }
// the list to a colour: it glides there (at once with animations Off); the dropdown says that colour
function lkThTo(l, s) { lkJf = s.dataset.f; lkJumpAt = performance.now(); lkJumpTo = Math.min(s.offsetTop, l.scrollHeight - l.clientHeight); lkJumpShow(); l.scrollTo({ top: s.offsetTop, behavior: motionMode() === 'off' ? 'auto' : 'smooth' }); }
function lkJumpShow() { const s = $('lkJump'); if (!s || s.value === lkJf) return; s.value = lkJf; const b = s.nextElementSibling; if (b && b.classList.contains('dsel')) b.firstChild.innerHTML = dselLab(s.options[s.selectedIndex]); }
// (scrolled by the wheel: the dropdown follows the colour at the top; at the end, the last one in view)
const lkMore = l => l.classList.toggle('lk-more', l.scrollTop + l.clientHeight < l.scrollHeight - 1);   // (more below: its bottom edge fades)
function lkThScroll(l) {
  if (!document.getElementById('setmodal').classList.contains('open')) return;   // (shut, or not yet open: its scroll says nothing)
  lkThTop = l.scrollTop; lkMore(l); if (lkJumpTo != null) { if (Math.abs(l.scrollTop - lkJumpTo) > 1.5 && performance.now() - lkJumpAt < 2000) return; lkJumpTo = null; return; }   // (a jump gliding there: the colour picked stays shown until the list is there)
  let f = null; const end = l.scrollTop + l.clientHeight >= l.scrollHeight - 2;
  for (const s of l.querySelectorAll('section')) if (s.offsetTop <= l.scrollTop + 4 || (end && s.offsetTop < l.scrollTop + l.clientHeight)) f = s.dataset.f;
  if (f && f !== lkJf) { lkJf = f; lkJumpShow(); }
}
$('setbody').addEventListener('scroll', e => { if (e.target.id === 'lkThL') lkThScroll(e.target); }, true);
$('setbody').addEventListener('change', e => {
  if (e.target.id === 'lkJump') { const l = $('lkThL'), s = l && l.querySelector('section[data-f="' + CSS.escape(e.target.value) + '"]'); if (s) lkThTo(l, s); }
  else if (e.target.id === 'lkPal' && e.target.value !== '__custom') pickPalette(e.target.value);
});
const LK_TILE = '#lkThL [data-lk="theme"], #lkThL [data-lk="saved"]';
const lkTileOf = el => { if (!el || !el.closest) return null; const t = el.closest(LK_TILE); if (t) return t; const s = el.closest('#lkThL .lk-sv'); return s ? s.querySelector('.lk-tb') : null; };   // (a saved look's name and x are its tile too)
$('setbody').addEventListener('pointerover', e => { const t = lkTileOf(e.target); if (!t) return; lkHov = { lk: t.dataset.lk, k: t.dataset.k }; const L = lkHovLook(); if (L) lkPvAsk(L); });
$('setbody').addEventListener('pointerout', e => { if (!(e.target.closest && e.target.closest('#lkThL'))) return; if (lkTileOf(e.relatedTarget)) return; lkHov = null; lkPvAsk(S.look); });
$('setbody').addEventListener('focusin', e => { const t = e.target.closest && e.target.closest(LK_TILE); if (t && t.matches(':focus-visible')) { const L = lkLookOf(t.dataset.lk, t.dataset.k); if (L) lkPvAsk(L); } });
