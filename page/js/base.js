'use strict';
// HW Deck page. The host (the C# in src) sends the catalog of HWiNFO readings, a tick of values once a second and the saved
// files; this page owns the layout and draws it three ways (Tiles, Overview, Grid).
//   layout   { v, cats: [{ id, name, collapsed, cells: [cellId] }], cells: { cellId: cell }, views? }
//   cell     { key, match, name, dec, graph, gates: { mode none|y|yr, dir above|below, y, r, hold, other?: { y?, r? } },
//              (other: lines on the other side too, e.g. bad above 2,600 and below 300)
//              curve: { src, pts: [[temp, rpm]], tol, hold }, pred }   (pred: a predicted fan, no key)
//   views    how each view is arranged and how its categories look (see "arrangements" below)

const host = window.chrome && window.chrome.webview ? window.chrome.webview : null;
const send = m => { if (host) host.postMessage(m); };
// (the words drawn into a graph: a phone has no Segoe UI, there they take its own letters like the rest of the page)
const CVF = 'px "Segoe UI", system-ui, -apple-system, sans-serif';
const PHONE = !!window.HWPHONE, LINKED = PHONE && !window.HWPHONE.demo, NAR = () => PHONE && document.documentElement.classList.contains('nar');   // (the phone's layout; on a phone linked to a PC; NAR: a page too narrow for the PC's own rows and columns, a phone upright: phone.js)
// shared helpers: the page's one motion curve, its cubic ease-out, a deep copy, the root font size (d: when unset)
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const easeOut = p => 1 - Math.pow(1 - p, 3);
const clone = x => JSON.parse(JSON.stringify(x));
const rootFs = (d = 13) => parseFloat(document.documentElement.style.fontSize) || d;
// hover texts: always the page's own tips (see "tooltips" below), never Windows' (Windows could show a title first,
// or one on a parent). So a title never stays a title: el.title reads and writes data-tip, and a title in new html,
// or set as an attribute, is moved to data-tip before anything can show it (a MutationObserver runs before the next
// input and the next frame). A control with no text of its own (an icon button, a switch, a field) keeps the hint as
// its name for a screen reader; one given its own aria-label keeps that
const tipName = (el, t) => { if (el.textContent.trim() || (el.hasAttribute('aria-label') && !el._tipLab)) return; if (t) { el.setAttribute('aria-label', t); el._tipLab = true; } else if (el._tipLab) { el.removeAttribute('aria-label'); el._tipLab = false; } };
Object.defineProperty(HTMLElement.prototype, 'title', { configurable: true,
  get() { return this.getAttribute('data-tip') || ''; },
  set(v) { const s = v == null ? '' : String(v); if (s) this.setAttribute('data-tip', s); else this.removeAttribute('data-tip'); tipName(this, s); } });
const untitle = el => { const t = el.getAttribute('title'); el.removeAttribute('title'); if (t) el.setAttribute('data-tip', t); else el.removeAttribute('data-tip'); tipName(el, t); };
for (const el of document.querySelectorAll('[title]')) untitle(el);
new MutationObserver(ms => {
  for (const m of ms) {
    if (m.type === 'attributes') { if (m.target.hasAttribute('title')) untitle(m.target); continue; }
    for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.hasAttribute('title')) untitle(n); if (n.firstElementChild) for (const x of n.querySelectorAll('[title]')) untitle(x); }
  }
}).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
// a build's own cell kinds and messages, from its web/extras.js (loaded only when the host says there is one; HW Deck
// itself has none). EXT.kinds[kind] = { eval(out, r, c): fills the value, words, caption, level (true: that's all, no
// lines), body(cid, r, where): html in place of the graph (where: tile, hero, row, band, grid), update(root, r, e, cid):
// on every tick, detail(box, cid, r, e, full): its own section in the popup (full: just opened), desc(cid, r): the
// popup's description, noGraph: the popup shows no graph, after(out, r, c, cid): changes the words once the lines had
// their say, icon(r, c): its icon (an svg, 24 x 24 strokes like ICONS) }. EXT.kindOf(r): a kind for a reading that has none of its own (one of HWiNFO's); EXT.after(out, r, c,
// cid): the same as a kind's after, for every cell; EXT.head(cat): html at the end of a category's header (its own
// buttons); EXT.tag(cat, ids, n): an Overview card's tag instead of "all normal" (null: as usual, '': none).
// EXT.msg(m) gets the host's "x.*" messages; the page sends its own with send({ t: 'x.something' }). EXT.keys(): more
// readings to stream than the cells hold (what its captions read)
const EXT = window.EXT = { kinds: {}, msg: null, loaded: false, kindOf: null, after: null, head: null, tag: null, keys: null };
const xkOf = r => { if (!r) return null; const k = r.kind || (EXT.kindOf ? EXT.kindOf(r) : null); return k ? EXT.kinds[k] || null : null; };
const xBody = (cid, r, where) => { const xk = xkOf(r), h = xk && xk.body ? xk.body(cid, r, where) : null; return h != null ? '<div class="xb" data-x="1">' + h + '</div>' : null; };   // (null for a view: the cell's own graph there)
// ---- a build's own parts (HW Deck has none; HW Dashboard's are in its page-own folder): what they add to the steps
// every part shares. names: a cell's name for a reading's key; under: a reading drawn under another (key: the one
// under it); plain: keys never tinted; load(st, m): the view came; save(): fields of their own for the saved view;
// tick(m): each second; msg[type](m): a message of theirs from the host ----
const XP = { names: {}, under: {}, plain: new Set(), load: [], save: [], tick: [], turned: [], msg: Object.create(null) };
