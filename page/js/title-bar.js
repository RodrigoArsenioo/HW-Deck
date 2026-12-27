// edit mode: the tabs' padding 14 to 10 px, the time closes (fading as it goes), the gaps 10 to 6 and the name 17 to
// 15 px, Restart HWiNFO and undo / redo close, then the tabs to 7, the gaps to 4, the buttons' padding 7 to 5. Edit
// mode: first the edit buttons' words shrink away, then the same turns (its tabs by 9), and last the name closes, its
// room going to the edit buttons. Both end with one stage tighter still (tabs 5, gaps 2, buttons' padding 3 px) for a
// bar with more buttons than fit at the smallest window. TBS: each stage's values at its end. tbStages measures once,
// on a copy of the bar laid out unseen beside it (on the bar itself a step on its way would be put back and taken
// again every frame of a drag), how wide the bar is at the end of each stage (a stage is a straight line between two
// of them); tbSolve, at every frame, works out how far into which stage the bar's width is and sets the values, read
// again only when the bar, its window or its text changed (the key). A drag that stops with a part part closed closes
// it the rest of the way, eased (titleRest), and it comes back, eased, once it fits whole. A jump (maximized, put
// back, snapped to a side, edit mode entered) takes the steps at once, as the window itself jumps. Last, a long title
// of your own gets smaller text, then the dots; never hidden
const TBS = [
  // (the last stage of each, tighter still: with every part closed, edit mode at the smallest window was 26 px too
  // wide, the window's buttons past its end)
  [{ tp: 14, tg: 10, nf: 17, ip: 7, ck: 1, rh: 1 }, { tp: 10 }, { ck: 0 }, { tg: 6, nf: 15 }, { rh: 0 }, { tp: 7, tg: 4, ip: 5 }, { tp: 5, tg: 2, ip: 3 }],
  [{ tp: 14, tg: 10, nf: 17, ip: 7, eip: 7, ck: 1, rh: 1, ew: 1, nm: 1 }, { ew: 0 }, { tp: 10 }, { ck: 0 }, { tp: 9, tg: 6, nf: 15 }, { rh: 0 }, { tp: 7, tg: 4, ip: 5, eip: 5 }, { nm: 0 }, { tp: 5, tg: 2, ip: 3, eip: 3 }],
].map(t => { let cur = {}; return t.map(x => (cur = Object.assign({}, cur, x))); });
// (what closes, 1 to 0: the time; Restart HWiNFO with undo / redo, in edit mode with the strip's separator; the edit
// buttons' words; the name. Never left part closed once a drag has stopped)
const TB_OPEN = ['ck', 'rh', 'ew', 'nm'], TBC = '.tclock, #rstBtn, .histtools, .eblab';
const tbParts = (bar, tt, p, ed) => p === 'ck' ? [...bar.querySelectorAll('.tclock')] : p === 'rh' ? [...bar.querySelectorAll(ed ? '#rstBtn, .ebsep' : '#rstBtn, .histtools')] : p === 'ew' ? [...bar.querySelectorAll('.eblab, .ebb, .editbar')] : [tt];
let tbKey = '', tbSig = '', tbW = 0, tbN = null, tbSt = null;
const tbHold = {};
function tbPut(bar, tt, v, ed) {
  bar.style.setProperty('--tp', v.tp.toFixed(2) + 'px'); bar.style.setProperty('--tg', v.tg.toFixed(2) + 'px'); bar.style.setProperty('--ip', v.ip.toFixed(2) + 'px');
  tt.style.setProperty('--nf', v.nf.toFixed(2) + 'px');
  for (const e of tbParts(bar, tt, 'ck', ed)) e.style.setProperty('--on', v.ck.toFixed(3));
  for (const e of tbParts(bar, tt, 'rh', ed)) e.style.setProperty('--on', v.rh.toFixed(3));
  if (ed) { bar.style.setProperty('--ew', v.ew.toFixed(3)); bar.style.setProperty('--eip', v.eip.toFixed(2) + 'px'); tt.style.setProperty('--on', v.nm.toFixed(3)); tt.classList.toggle('tbc', v.nm < 1); }
  else { bar.style.removeProperty('--ew'); bar.style.removeProperty('--eip'); tt.style.removeProperty('--on'); tt.classList.remove('tbc'); }
}
function tbStages(bar, tt, ed) {
  const c = bar.cloneNode(true), ct = c.querySelector('.name'), S = TBS[ed ? 1 : 0];
  c.removeAttribute('id'); c.classList.add('tbm', 'tbn'); c.style.width = bar.offsetWidth + 'px';
  for (const e of c.querySelectorAll('.tbo')) e.classList.remove('tbo');
  for (const e of c.querySelectorAll(TBC + ', .name')) e.style.removeProperty('--mw');
  ct.style.fontSize = ''; ct.style.visibility = '';
  bar.parentNode.appendChild(c);
  try {
    const cs = getComputedStyle(c), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, x0 = c.getBoundingClientRect().left + pl;
    const ext = () => { const kids = [...c.children].filter(e => e.getClientRects().length); return kids.length ? kids[kids.length - 1].getBoundingClientRect().right - x0 : 0; };
    const N = [];
    tbPut(c, ct, S[0], ed); N.push(ext());
    // (their own widths, read while they are open: what they close from and open to; the name's, edit mode's last stage)
    const real = bar.querySelectorAll(TBC);
    c.querySelectorAll(TBC).forEach((e, k) => { const w = e.getBoundingClientRect().width; if (real[k] && w > 1) real[k].style.setProperty('--mw', (w + 0.02).toFixed(2) + 'px'); });
    const rg = document.createRange(); let capped = false, textW = 0;
    if (ct.firstChild) { rg.selectNodeContents(ct); textW = rg.getBoundingClientRect().width; capped = textW > ct.getBoundingClientRect().width + 0.05; }   // (a long title, cut by its cap: the cap goes with the window, measured every time)
    if (textW > 0) tt.style.setProperty('--mw', (textW + 1).toFixed(2) + 'px');
    for (let k = 1; k < S.length; k++) { tbPut(c, ct, S[k], ed); N.push(ext()); }
    return { N, capped, textW, pad: pl + pr };
  } finally { c.remove(); }
}
function tbSolve(bar, tt, sig, bw, smooth, ed) {
  const S = TBS[ed ? 1 : 0], n = S.length - 1;
  // (kept while the title's text is under its cap, 32vw, 36vw from 960 px down, at this window)
  const st = tbN && tbN.sig === sig && !tbN.capped && tbN.textW < innerWidth * (innerWidth <= 960 ? 0.36 : 0.32) - 1 ? tbN : (tbN = Object.assign(tbStages(bar, tt, ed), { sig })), N = st.N, avail = bw - st.pad - 1;
  // (how far into each stage: 0 before it, 1 past it; a value goes from the stage before's to this one's by that much)
  const v = Object.assign({}, S[0]);
  for (let k = 0; k < n; k++) {
    const t = N[k] - N[k + 1] > 0.01 ? Math.min(1, Math.max(0, (N[k] - avail) / (N[k] - N[k + 1]))) : avail < N[k] ? 1 : 0;
    if (t > 0) for (const p in S[k + 1]) if (S[k + 1][p] !== S[k][p]) v[p] = S[k][p] + (S[k + 1][p] - S[k][p]) * t;
  }
  const ease = [];
  for (const p of TB_OPEN) if (p in v) {
    // (held closed since a drag stopped on it part closed: back, eased, once it fits whole)
    // (not a title cut by its cap: its size is fitted against its box below, which an ease would have at 0 px)
    if (tbHold[p]) { if (v[p] >= 1) { tbHold[p] = false; if (!(p === 'nm' && st.capped)) ease.push(...tbParts(bar, tt, p, ed)); } else v[p] = 0; }
    // (a jump of the window lands where a drag would stop: nothing left part closed)
    if (!smooth && v[p] > 0 && v[p] < 1) { tbHold[p] = true; v[p] = 0; }
  }
  if (smooth) tbEase(ease);
  tbPut(bar, tt, v, ed);
  tbSt = { v, ed };
  // a title the bar still has no room for (every stage used), or one cut by its own cap: smaller text, down to 60%, then
  // the dots (not the name as it closes, edit mode's last stage)
  let fs = ed && v.nm < 1 ? tt.style.fontSize : '';   // (closing: the size it had, not back to full size for the frames it takes)
  tt.style.visibility = '';
  if ((st.capped || avail < N[n]) && !(ed && v.nm < 1)) {
    if (tt.style.fontSize) tt.style.fontSize = '';
    if (tt.firstChild) { const rg = document.createRange(); rg.selectNodeContents(tt); const nw = rg.getBoundingClientRect().width, w = tt.getBoundingClientRect().width; if (nw > w + 0.05) fs = (parseFloat(getComputedStyle(tt).fontSize) * Math.max(0.6, Math.floor(w / nw * 100) / 100)).toFixed(2) + 'px'; }
  }
  if (tt.style.fontSize !== fs) tt.style.fontSize = fs;
  placeTabInd(true);
}
// (a part that closes or opens by itself: eased for the 180 ms it takes, see deck.css)
function tbEase(els) { for (const e of els) { e.classList.add('tbo'); clearTimeout(e._tbo); e._tbo = setTimeout(() => e.classList.remove('tbo'), spdMs(260)); } }
// a drag stopped (winSettle): a part left part closed (the time, Restart HWiNFO and undo / redo, the edit buttons'
// words, edit mode's name) closes the rest of the way
function titleRest() {
  const bar = document.getElementById('titlebar'), tt = document.getElementById('title');
  if (!bar || !tt || !tbSt) return;
  const v = tbSt.v, ed = tbSt.ed; let any = false;
  for (const p of TB_OPEN) if (p in v && v[p] > 0 && v[p] < 1) { tbHold[p] = true; v[p] = 0; tbEase(tbParts(bar, tt, p, ed)); any = true; }
  if (any) tbPut(bar, tt, v, ed);
}
function titleFit() {
  const tt = document.getElementById('title'), bar = document.getElementById('titlebar'), ck = document.getElementById('clock');
  if (!tt || !bar || PHONE) return;
  const ed = app.classList.contains('editing');
  const bw = bar.clientWidth, sig = [ed, app.classList.contains('insetup') && !document.body.classList.contains('gd-on'), tt.textContent, ck ? ck.textContent.length + (ck.hidden ? 'h' : '') : '', [...bar.children].map(e => (e.id || e.className.replace(/ ?tbo/, '')) + (e.hidden ? 'h' : '')).join()].join('|'), key = bw + '|' + innerWidth + '|' + sig;
  if (key === tbKey) return;
  // (a frame of a drag: the bar a little wider or narrower than at the last fit, or, however far it went, the resize
  // before it under 100 ms ago; else a jump: maximized, put back, snapped to a side, edit mode in or out)
  const same = sig === tbSig, smooth = same && (Math.abs(bw - tbW) <= 24 || winLast - winPrev < 100);
  tbKey = key; tbSig = sig; tbW = bw;
  if (!same) for (const p of TB_OPEN) tbHold[p] = false;   // (another bar: nothing held closed from the one before)
  bar.classList.remove('e1', 'e2', 'e3', 'e4', 'e5', 'tbt', 'tbi');   // (older step classes: none left on it)
  tbSolve(bar, tt, sig, bw, smooth, ed);
}
// ---------- the "..." menu: the title bar keeps the everyday buttons; Edit layout, Save, Saves, Customize and Restart
// HWiNFO open from here (Edit layout not while editing: the edit bar's Done leaves it). Their own buttons stay in the
// bar, hidden (.tbx), so each keeps its handler, its tip and its state: a menu item presses its button. The dot on "..." is Save's (unsaved changes, undo.js)
const tmenu = document.createElement('div'); tmenu.className = 'smenu tmenu'; tmenu.id = 'moreMenu'; tmenu.setAttribute('role', 'menu'); tmenu.hidden = true;
document.body.appendChild(tmenu);
const TM_ITEMS = [['editBtn', 'Edit layout', 'E'], ['qsaveBtn', 'Save', 'Ctrl+S'], ['savesBtn', 'Saves'], ['czBtn', 'Customize'], ['guide:', 'Guide', 'F1'], null, ['rstBtn', 'Restart HWiNFO']];
// (on top of it the three views, side by side: the title bar has no tabs of its own. While
// the guide stands on them the menu stays, so each can be tried)
const TM_VIEWS = [['tiles', 'Tiles', '<rect x="3" y="4" width="10" height="7" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/><rect x="3" y="15" width="4" height="5" rx="1.5"/><rect x="11" y="15" width="10" height="5" rx="1.5"/>'],
  ['overview', 'Overview', '<rect x="3" y="4" width="7.5" height="16" rx="2"/><rect x="14.5" y="4" width="6.5" height="9" rx="2"/><path d="M14.5 17h6.5M14.5 20h6.5"/>'], ['grid', 'Grid', '<path d="M3 5h18M3 10h18M3 15h18M3 20h18"/>']];
const tmViews = () => '<div class="tmv" role="group" aria-label="View">' + TM_VIEWS.map((v, i) => '<button role="menuitemradio" data-v="' + v[0] + '" data-tip="Key ' + (i + 1) + '"><svg viewBox="0 0 24 24">' + v[2] + '</svg><span>' + v[1] + '</span></button>').join('') + '</div><i role="separator"></i>';
const tmStays = () => !!gd && gd.sc.includes('menu');   // (the guide stands on the menu)
const tmViewLit = s => { for (const b of tmenu.querySelectorAll('button[data-v]')) { const on = b.dataset.v === (s || wantScreen || S.screen); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); } };
const tmPlace = () => { const r = $('moreBtn').getBoundingClientRect(), w = tmenu.offsetWidth; tmenu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; tmenu.style.top = (r.bottom + 6) + 'px'; };
function tmenuOpen() {
  const b = $('moreBtn');
  const RG = PHONE ? [] : PH.list.filter(p => p.ring).map(p => ['ring:' + p.id, 'Ring ' + p.name]);   // (the phones that may be rung, phone.js)
  const UN = PHONE ? [['undo', 'Undo'], ['redo', 'Redo']].filter(x => !$(x[0]).disabled) : [];   // (the title bar has no room for them there)
  tmenu.innerHTML = tmViews() + [...UN, ...TM_ITEMS, ...RG].filter(it => !(it && (PHONE && it.sw || it[0] === 'editBtn' && (S.edit || PHONE)))).map(it => {
    if (!it) return '<i role="separator"></i>';
    if (it.sw) return '<button role="menuitemcheckbox" data-sw="' + TM_ITEMS.indexOf(it) + '" aria-checked="' + it.sw() + '"><svg viewBox="0 0 24 24">' + it.ic + '</svg><span>' + it.t + '</span><b class="tog2' + (it.sw() ? ' on' : '') + '"></b></button>';
    if (it[0].startsWith('ring:')) return '<button role="menuitem" data-for="' + esc(it[0]) + '"><svg viewBox="0 0 24 24"><rect x="8" y="3.5" width="8" height="17" rx="2.2"/><path d="M4.5 8.5v7M19.5 8.5v7M1.8 10.5v3M22.2 10.5v3"/></svg><span>' + esc(it[1]) + '</span></button>';
    const src = $(it[0]), ic = src && src.querySelector('svg') ? src.querySelector('svg').outerHTML : it[0] === 'guide:' ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6"/><path d="M9.7 9.7a2.4 2.4 0 1 1 3.3 2.2c-.7.3-1 .8-1 1.6M12 16.3h.01"/></svg>' : '';
    const dis = src && src.disabled, tip = dis && src.title ? ' data-tip="' + esc(src.title) + '"' : '';
    return '<button role="menuitem" data-for="' + it[0] + '"' + (dis ? ' aria-disabled="true" class="off"' : '') + tip + '>' + ic + '<span>' + it[1] + '</span>' + (it[2] ? '<kbd>' + it[2] + '</kbd>' : '') + '</button>';
  }).join('');
  tmViewLit(); tmenu.hidden = false; b.classList.add('open'); b.setAttribute('aria-expanded', 'true');
  tmPlace();
  if (motionMode() !== 'off') tmenu.animate([{ opacity: 0, translate: '0 -4px' }, { opacity: 1, translate: '0 0' }], { duration: 140, easing: EASE });
}
function tmenuClose(focusBtn) {
  if (tmenu.hidden) return;
  if (motionMode() !== 'off' && !document.hidden) { const g = tmenu.cloneNode(true); g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true'); if (PHONE) { g.style.boxSizing = 'border-box'; g.style.width = tmenu.offsetWidth + 'px'; for (const k of g.querySelectorAll('button > kbd')) k.remove(); } tmenu.after(g); tkOut(g, -4); }   // (a copy fades where it stood; the menu itself is gone at once, for the keys and the next opening)
  tmenu.hidden = true; const b = $('moreBtn'); b.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); if (focusBtn) b.focus();
}
$('moreBtn').onclick = e => { e.stopPropagation(); if (tmenu.hidden) { const a = document.activeElement; if (e.detail && a && a.matches('input, textarea, select')) a.blur();   // (a field lets go: 1 2 3 are the views' now)
  tmenuOpen(); if (e.detail === 0) { const f = tmenu.querySelector('button.on') || tmenu.querySelector('button:not(.off)'); if (f) f.focus(); } } else tmenuClose(); };
tmenu.addEventListener('mousedown', e => e.preventDefault());   // (as the title bar's buttons: a click takes no focus, so a later Space or Enter doesn't press it again, and a cell keeps its own)
tmenu.addEventListener('click', e => {
  const v = e.target.closest('button[data-v]'); if (v) { tmViewLit(v.dataset.v); if (!tmStays()) tmenuClose(!e.detail); requestScreen(v.dataset.v); return; }
  const s = e.target.closest('button[data-sw]'); if (s) { const x = TM_ITEMS[+s.dataset.sw]; x.act(); s.setAttribute('aria-checked', x.sw()); s.querySelector('.tog2').classList.toggle('on', x.sw()); return; }   // (a switch: the menu stays)
  const it = e.target.closest('button[data-for]'); if (!it || it.classList.contains('off')) return;
  tmenuClose(!e.detail); if (it.dataset.for === 'guide:') { guideOpen(-2); return; } if (it.dataset.for.startsWith('ring:')) { phoneRing(it.dataset.for.slice(5)); return; } const src = $(it.dataset.for); if (src && !src.disabled) src.click();   // (by key, the focus on "..." first: a popup opened from it gives it back there)
});
document.addEventListener('pointerdown', e => { if (!tmenu.hidden && !tmStays() && !tmenu.contains(e.target) && !e.target.closest('#moreBtn, .guide')) tmenuClose(); }, true);   // (the guide's card beside it: its step shuts the menu)
tmenu.addEventListener('keydown', e => {
  const its = [...tmenu.querySelectorAll('button:not(.off)')].filter(b => b.offsetParent), i = its.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tmenuClose(true); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = its.length; if (n) its[(i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n].focus(); }
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && document.activeElement.dataset.v) { e.preventDefault(); its[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3].focus(); }   // (among the three, which come first)
  else if (e.key === 'Tab') { if (tmStays()) { e.preventDefault(); $('gdGo').focus({ preventScroll: true }); } else tmenuClose(); }
});
addEventListener('keydown', e => { if (e.key !== 'Escape' || tmenu.hidden || gd && !gd.away) return; e.preventDefault(); e.stopImmediatePropagation(); tmenuClose(true); }, true);   // (opened with the mouse nothing in it has the focus)
addEventListener('resize', () => { if (tmStays() && !tmenu.hidden) tmPlace(); else if (!tmenu.hidden) { tmenuClose(); for (const g of document.querySelectorAll('.tmenu[aria-hidden]')) g.remove(); } });   // (another window size: its copy would stand at the old place)
addEventListener('blur', () => { if (!tmStays()) tmenuClose(); });
