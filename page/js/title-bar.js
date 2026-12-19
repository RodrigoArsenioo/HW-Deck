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
  if (!tt || !bar) return;
  const ed = app.classList.contains('editing');
  const bw = bar.clientWidth, sig = [ed, tt.textContent, ck ? ck.textContent.length + (ck.hidden ? 'h' : '') : '', [...bar.children].map(e => (e.id || e.className.replace(/ ?tbo/, '')) + (e.hidden ? 'h' : '')).join()].join('|'), key = bw + '|' + innerWidth + '|' + sig;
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
const TM_ITEMS = [['editBtn', 'Edit layout', 'E'], ['qsaveBtn', 'Save', 'Ctrl+S'], ['savesBtn', 'Saves'], ['czBtn', 'Customize'], null, ['rstBtn', 'Restart HWiNFO']];
function tmenuOpen() {
  const b = $('moreBtn'), r = b.getBoundingClientRect();
  tmenu.innerHTML = TM_ITEMS.filter(it => !(it && it[0] === 'editBtn' && S.edit)).map(it => {
    if (!it) return '<i role="separator"></i>';
    const src = $(it[0]), ic = src && src.querySelector('svg') ? src.querySelector('svg').outerHTML : '';
    const dis = src && src.disabled, tip = dis && src.title ? ' data-tip="' + esc(src.title) + '"' : '';
    return '<button role="menuitem" data-for="' + it[0] + '"' + (dis ? ' aria-disabled="true" class="off"' : '') + tip + '>' + ic + '<span>' + it[1] + '</span>' + (it[2] ? '<kbd>' + it[2] + '</kbd>' : '') + '</button>';
  }).join('');
  tmenu.hidden = false; b.classList.add('open'); b.setAttribute('aria-expanded', 'true');
  const w = tmenu.offsetWidth; tmenu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; tmenu.style.top = (r.bottom + 6) + 'px';
  if (motionMode() !== 'off') tmenu.animate([{ opacity: 0, translate: '0 -4px' }, { opacity: 1, translate: '0 0' }], { duration: 140, easing: EASE });
}
function tmenuClose(focusBtn) {
  if (tmenu.hidden) return;
  tmenu.hidden = true; const b = $('moreBtn'); b.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); if (focusBtn) b.focus();
}
$('moreBtn').onclick = e => { e.stopPropagation(); if (tmenu.hidden) { tmenuOpen(); if (e.detail === 0) { const f = tmenu.querySelector('button:not(.off)'); if (f) f.focus(); } } else tmenuClose(); };
tmenu.addEventListener('click', e => {
  const it = e.target.closest('button[data-for]'); if (!it || it.classList.contains('off')) return;
  tmenuClose(true); const src = $(it.dataset.for); if (src && !src.disabled) src.click();   // (the focus on "..." first: a popup opened from it gives it back there)
});
document.addEventListener('pointerdown', e => { if (!tmenu.hidden && !tmenu.contains(e.target) && !e.target.closest('#moreBtn')) tmenuClose(); }, true);
tmenu.addEventListener('keydown', e => {
  const its = [...tmenu.querySelectorAll('button:not(.off)')], i = its.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tmenuClose(true); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = its.length; if (n) its[(i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n].focus(); }
  else if (e.key === 'Tab') tmenuClose();
});
addEventListener('resize', () => tmenuClose());
addEventListener('blur', () => tmenuClose());
