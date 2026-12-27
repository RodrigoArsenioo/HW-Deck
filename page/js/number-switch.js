// ---------- the number switch (Customize > Look; not for Minimal / Off): how a number changes to its next value.
// Roll is the reel above (odoFlip for a number gaining or losing a digit); Slide, Fade, Flip and Count are drawn here,
// over the digit cells; Snap just shows. Full only (Minimal and Off: shown at once; under a popup the view holds
// still). On the motion clock (rollStep, 30 steps a second) but the sideways moves, which are the browser's own as
// odoFlip's. Every frame reads the old number, the new one or, Roll and Count, one in between; a digit that comes or
// goes travels with the rest and changes when the number does ----------
const NSW = [['roll', 'Roll'], ['slide', 'Slide'], ['fade', 'Fade'], ['flip', 'Flip'], ['count', 'Count'], ['snap', 'Snap']];
const NSW_WORD = { roll: 'Rolling numbers', slide: 'Sliding numbers', fade: 'Fading numbers', flip: 'Flipping numbers', count: 'Counting numbers', snap: 'Numbers that just change' };
const nswPick = () => NSW.some(x => x[0] === S.numSw) ? S.numSw : 'roll';
const nswOf = el => (el && el._nsStyle) || nswPick();   // (a picker cell: its own style)
const NS_DUR = { slide: 480, fade: 420, flip: 520, count: 700 }, NS_QUICK = 150;
const nsCl = x => x < 0 ? 0 : x > 1 ? 1 : x, nsSeg = (p, a, b) => nsCl((p - a) / (b - a)), nsIsD = ch => ch >= '0' && ch <= '9';
const nsShape = x => x.replace(/[0-9]/g, '0'), nsPlain = x => /^-?[0-9.,]+$/.test(x), nsNum = x => { const n = parseFloat(String(x).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? null : n; };
let nsCur = 'roll';
// a digit drawn over its cell (between .odh and .odr: firstChild and lastChild stay what the roll expects)
function nsOvl(cell, ch, cls) { const x = document.createElement('span'); x.className = 'nsx' + (cls ? ' ' + cls : ''); x.textContent = ch; x.setAttribute('aria-hidden', 'true'); cell.insertBefore(x, cell.lastChild); return x; }
const nsFs = c => parseFloat(getComputedStyle(c).fontSize) || 16;
// the colour under a number, if solid (a tile, the popup's card): Flip's halves are cards of it
function nsCardBg(c) {
  for (let a = c.parentElement; a && a !== document.body; a = a.parentElement) {
    const bg = getComputedStyle(a).backgroundColor, m = bg.match(/rgba?\(([^)]+)\)/); if (!m) continue;
    const v = m[1].split(',').map(Number); if (v.length > 3 && v[3] === 0) continue;
    return v.length > 3 && v[3] < 1 ? null : bg;
  }
  return null;
}
// how one digit leaves (out) and one arrives (in), p 0..1
const NS_STY = {
  slide: {   // the old digit moves up a little and fades, the new one comes up from below and settles (going down: mirrored)
    out(x, p, up) { const d = up ? 1 : -1; x.style.transform = 'translateY(' + (-d * 34 * easeOut(p)).toFixed(2) + '%)'; x.style.opacity = (1 - easeOut(nsSeg(p, 0, 0.42))).toFixed(3); },
    in(x, p, up) { const d = up ? 1 : -1; x.style.transform = 'translateY(' + (d * 34 * (1 - easeOut(p))).toFixed(2) + '%)'; x.style.opacity = easeOut(nsSeg(p, 0.12, 0.62)).toFixed(3); }
  },
  fade: {    // the old digit fades out, then the new one fades in (never two numbers on each other: 8 to 13 read "18")
    out(x, p) { x.style.opacity = (1 - easeOut(nsSeg(p, 0, 0.45))).toFixed(3); },
    in(x, p) { x.style.opacity = easeOut(nsSeg(p, 0.4, 1)).toFixed(3); }
  },
  xfade: {   // a plain cross-fade: Count's own steps (a value next to the one before)
    out(x, p) { x.style.opacity = (1 - easeOut(nsSeg(p, 0, 0.75))).toFixed(3); },
    in(x, p) { x.style.opacity = easeOut(nsSeg(p, 0.1, 1)).toFixed(3); }
  },
  flip: {    // a departure board: the old digit's top half folds down over the middle, the new one's bottom half follows
    out(x, p) { x.style.opacity = (1 - easeOut(nsSeg(p, 0, 0.42))).toFixed(3); },
    in(x, p) { x.style.opacity = easeOut(nsSeg(p, 0.42, 1)).toFixed(3); },
    swap(c, a, b, up) {
      // (each half on a card of the tile's own colour, so a half folding over the other hides it, as a real board; a
      // see-through tile (a theme's cell opacity): no cards, the halves fade. A coming / going digit flips from / to blank)
      const per = 'perspective(' + (nsFs(c) * 8).toFixed(0) + 'px) ', T = up ? 'nst' : 'nsb', B = up ? 'nsb' : 'nst', sg = up ? 1 : -1, bg = nsCardBg(c);
      const nT = nsOvl(c, b, T), oB = nsOvl(c, a, B), f1 = nsOvl(c, a, T), f2 = nsOvl(c, b, B);
      if (bg) for (const x of [nT, oB, f1, f2]) x.style.background = bg;
      const f = p => {
        const q1 = nsSeg(p, 0, 0.42), q2 = nsSeg(p, 0.42, 1);
        f1.style.transform = per + 'rotateX(' + (-sg * 90 * q1).toFixed(2) + 'deg)'; f1.style.visibility = q1 < 1 ? '' : 'hidden';
        f2.style.transform = per + 'rotateX(' + (sg * 90 * (1 - easeOut(q2))).toFixed(2) + 'deg)'; f2.style.visibility = q2 > 0 ? '' : 'hidden';
        if (!bg) { nT.style.opacity = (q1 * q1).toFixed(3); oB.style.opacity = (1 - easeOut(q2)).toFixed(3); }
      };
      return { f, end() { for (const x of [nT, oB, f1, f2]) x.remove(); } };
    }
  }
};
// one digit cell changing from a to b in a style (a or b '': coming / going on its own)
function nsSwap(key, c, a, b, up) {
  const st = NS_STY[key]; c.classList.add('nsa');
  if (st.swap && a && b) { const t = st.swap(c, a, b, up), e = t.end; t.end = () => { e(); c.classList.remove('nsa'); }; return t; }
  const o = a ? nsOvl(c, a) : null, n = b ? nsOvl(c, b) : null;
  return { f: p => { if (o) st.out(o, p, up); if (n) st.in(n, p, up); }, end() { if (o) o.remove(); if (n) n.remove(); c.classList.remove('nsa'); } };
}
// a sideways move (as odoFlip's), on the roll's curve: nsGlide from dx to its place, nsGlideBy from its
// place by dx (an outgoing digit travelling with the rest)
const nsAnim = (x, k, dur) => { const a = clkAnim(x, k, { duration: dur, easing: ODO_EASE, fill: 'forwards' }); return { f() { }, end() { try { a.cancel(); } catch (e) { } } }; };
const nsGlide = (x, dx, dur) => nsAnim(x, [{ transform: 'translateX(' + dx.toFixed(2) + 'px)' }, { transform: 'none' }], dur);
const nsGlideBy = (x, dx, dur) => nsAnim(x, [{ transform: 'none' }, { transform: 'translateX(' + dx.toFixed(2) + 'px)' }], dur);
// a coming / going point, comma or minus: in its style's own window ([out, in] of a change; now: at once)
const NS_WIN = { now: [[-1, 0], [-1, 0]], slide: [[0, 0.42], [0.12, 0.62]], fade: [[0, 0.45], [0.4, 1]], flip: [[0, 0.42], [0.42, 1]], count: [[0, 0.25], [0.2, 0.5]] };
const nsFadeIn = (x, k) => { const w = (NS_WIN[k || nsCur] || [[0, 1], [0, 1]])[1]; return { f: p => { x.style.opacity = p >= 1 ? '' : easeOut(nsSeg(p, w[0], w[1])).toFixed(3); }, end() { x.style.opacity = ''; } }; };
const nsFadeOut = (x, k) => { const w = (NS_WIN[k || nsCur] || [[0, 1], [0, 1]])[0]; return { f: p => { x.style.opacity = (1 - easeOut(nsSeg(p, w[0], w[1]))).toFixed(3); }, end() { } }; };
// the changes under way, stepped by the motion clock (NS_DRIVER: one entry in `rolling`, see rollStep)
const nsGroups = new Set(), NS_DRIVER = { nsDriver: true };
function nsFinish(g) {
  if (!g || g.done) return; g.done = true;
  for (const sg of [...g.subs]) nsFinish(sg);
  nsGroups.delete(g);
  for (const t of g.tasks) try { t.f(1); t.end(); } catch (e) { }
  if (g.parent) g.parent.subs.delete(g);
  if (g.el._nsg === g) g.el._nsg = null;
}
function nsStep(now) {
  for (const g of [...nsGroups]) { if (g.done) continue; if (!g.el.isConnected) { nsFinish(g); continue; } const p = Math.min(1, (now - g.t0) / g.dur); for (const t of g.tasks) t.f(p); if (p >= 1 && !g.subs.size) nsFinish(g); }
  return nsGroups.size > 0;
}
function nsRun(el, dur, tasks, parent) {
  if (!tasks.length) return null;
  const g = { el, t0: performance.now(), dur: spdMs(dur), tasks, subs: new Set(), parent: parent || null, done: false };
  if (parent) parent.subs.add(g); else el._nsg = g;
  for (const t of tasks) t.f(0); nsGroups.add(g); rolling.add(NS_DRIVER); motionRun(); return g;
}
// (a digit that comes or goes with a roll follows the digit beside it: it rolls exactly while that one wraps, 9 to 0 going
// up or 0 to 9 going down, read from that one's own reel each step: "19" was seen between 8 and 13)
function nsFollow(rl, f) { const k = nsCl(rl._up ? rl._p - 19 : 10 - rl._p); for (const x of rl._fol) x.at(k); if (f) { for (const x of rl._fol) x.end(); rl._fol = null; } }
function nsUnfollow(rl) { if (rl && rl._fol) { for (const x of rl._fol) x.end(); rl._fol = null; } }
// Full left (calmSettle): every change finished where it ends (finishing one may start another, Count's last step)
function nsCalm() { for (let k = 0; k < 5 && nsGroups.size; k++) for (const g of [...nsGroups]) nsFinish(g); rolling.delete(NS_DRIVER); clkStep(Infinity); rolling.delete(CLK_DRIVER); for (const rl of rolling) nsUnfollow(rl); }
// a number drawn again while one of its changes is still going: that one done first
function nsDone(el) {
  if (el._nsg) nsFinish(el._nsg);
  for (const g of el.querySelectorAll(':scope > .nsg')) g.remove();
  if (el._ocells) for (const c of el._ocells) if (c.rl && c.rl._fol) { if (rolling.has(c.rl)) { c.rl._p = c.rl._to; nsFollow(c.rl, true); } else nsUnfollow(c.rl); }
}
// a number's digits where they are drawn now (in its own px: a cell drawn smaller is zoomed), and the unit after it
function nsMeasure(el, old) {
  const z = el.currentCSSZoom || 1, R = el.getBoundingClientRect(), u = el.nextElementSibling, u0 = u ? u.getBoundingClientRect().left : 0;
  const was = [...el.children].map((sp, i) => { const b = sp.getBoundingClientRect(); return { ch: old[i], x: (b.left - R.left) / z, y: (b.top - R.top) / z, sp }; });
  return { z, u, u0, was };
}
// a digit that went: left where it was, out of the flow, to leave (cls: nsg or odg)
function ghostOut(el, o, cls) {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const g = o.sp; g.classList.remove('roll'); if (g.lastChild && g.lastChild.className === 'odr') rolling.delete(g.lastChild);
  g.classList.add(cls); g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { position: 'absolute', left: o.x + 'px', top: o.y + 'px', pointerEvents: 'none' });
  el.appendChild(g); return g;
}
function nsBuild(el, s) {   // (the number drawn anew)
  let h = '';
  for (const ch of s) h += nsIsD(ch) ? '<span class="od"><span class="odh">' + ch + '</span><span class="odr" aria-hidden="true"></span></span>' : '<span>' + esc(ch) + '</span>';
  el.innerHTML = h;
  const cells = [...el.children].map((sp, i) => ({ d: +s[i], rl: sp.className === 'od' ? sp.lastChild : null, h: sp.className === 'od' ? sp.firstChild : null }));
  for (const c of cells) if (c.rl) reelAt(c.rl, c.d + 10);
  el._ocells = cells;
}
// the same shape: each digit that changes is set and (animate) moves in the style
function nsSame(el, s, up, animate) {
  const tasks = [];
  el._ocells.forEach((c, i) => {
    if (!c.rl) return; const d = +s[i]; if (d === c.d) return;
    const from = c.d; c.d = d; c.h.textContent = s[i]; rolling.delete(c.rl); c.rl.parentNode.classList.remove('roll'); reelAt(c.rl, d + 10);
    if (animate) tasks.push(nsSwap(nsCur, c.rl.parentNode, String(from), s[i], up));
  });
  if (animate) nsRun(el, NS_DUR[nsCur], tasks);
}
// a new shape (7 to 16, 97.6 to 121.7): the kept digits (lined up from the right) change in the style and slide to their
// new place, a coming / going digit travels with them, the unit slides along. Distances in the number's own px (a cell
// drawn smaller is zoomed). op: swaps false = Count's (it changes the digits itself)
function nsReshape(el, old, s, up, op = {}) {
  const sw = op.swaps !== false, changed = [], dur = op.dur || NS_DUR[nsCur];
  const { z, u, u0, was } = nsMeasure(el, old);
  if (was.length !== old.length) { nsBuild(el, s); return changed; }
  nsBuild(el, s);
  const R2 = el.getBoundingClientRect(), kids = [...el.children], off = s.length - old.length, kept = new Set(), tasks = [], blank = nsCur === 'flip' ? ' ' : '';
  const X = kids.map(k => (k.getBoundingClientRect().left - R2.left) / z), uL = u ? u.getBoundingClientRect().left : 0;
  const isNew = (o, ch) => !o || (nsIsD(o.ch) ? !nsIsD(ch) : o.ch !== ch);
  const at = j => { const i = j - off; return { i, o: i >= 0 && i < was.length ? was[i] : null, ch: s[j] }; };
  let K = 0;   // (the kept ones' shift: all the same)
  for (let j = kids.length - 1; j >= 0; j--) { const { o, ch } = at(j); if (!isNew(o, ch)) { K = o.x - X[j]; break; } }
  kids.forEach((sp, j) => {
    const { i, o, ch } = at(j);
    if (isNew(o, ch)) { tasks.push(nsIsD(ch) && sw ? nsSwap(nsCur, sp, blank, ch, up) : nsFadeIn(sp, op.win)); if (Math.abs(K) > 0.5) tasks.push(nsGlide(sp, K, dur)); return; }
    kept.add(i);
    if (nsIsD(ch) && o.ch !== ch) { if (sw) tasks.push(nsSwap(nsCur, sp, o.ch, ch, up)); else changed.push([sp, o.ch, ch]); }
    const dx = o.x - X[j];
    if (Math.abs(dx) > 0.5) tasks.push(nsGlide(sp, dx, dur));
  });
  was.forEach((o, i) => {   // (gone: the old one, where it was, leaving in the style)
    if (kept.has(i)) return;
    const g = ghostOut(el, o, 'nsg');
    const t = nsIsD(o.ch) && sw ? nsSwap(nsCur, g, o.ch, blank, up) : nsFadeOut(g, op.win), e = t.end; t.end = () => { e(); g.remove(); }; tasks.push(t);
    if (Math.abs(K) > 0.5) tasks.push(nsGlideBy(g, -K, dur));
  });
  if (u) { const dx = (u0 - uL) / z; if (Math.abs(dx) > 0.5) tasks.push(nsGlide(u, dx, dur)); }
  nsRun(el, dur, tasks, op.parent);
  return changed;
}
// Count: the number runs through the values in between, one each motion-clock step; a step fades (150 ms) only when the
// next one is 90 ms or more away (fast steps faded over each other: "0", "1" flashed); a width change on the way (9 to 10)
// slides as the other styles, its digits out then in when slow, at once in a run of quick steps (never "19")
function nsCount(el, old, s, up) {
  const a = nsNum(old), b = nsNum(s), dec = Math.min(3, (s.split('.')[1] || '').length), D = NS_DUR.count;
  let cur = old, main = null;
  const quick = (cell, from, to, k, ms) => { if (cell._nsq) nsFinish(cell._nsq); if (!ms) return; const sw = nsSwap(k, cell, from, to, up); cell._nsq = nsRun(el, ms, [{ f: sw.f, end() { sw.end(); cell._nsq = null; } }], main); };
  const val = p => p >= 1 ? s : noNeg0(NF[dec].format(a + (b - a) * easeOut(p))), when = [];
  for (let k = 1, pv = old; ; k++) { const t = Math.min(D, k * 1000 / MOTION_HZ), v = val(t / D); if (v !== pv) { when.push(t); pv = v; } if (t >= D) break; }
  const gap = T => { const n = when.find(x => x > T + 1); return n === undefined ? 400 : n - T; };
  const step = (t, T) => {
    const g = gap(T), ms = g >= 90 ? Math.min(NS_QUICK, g) : 0;
    if (nsShape(t) === nsShape(cur)) {
      el._ocells.forEach((c, i) => {
        if (!c.rl) return; const d = +t[i]; if (d === c.d) return;
        const from = c.d, cell = c.rl.parentNode; c.d = d; c.h.textContent = t[i]; rolling.delete(c.rl); cell.classList.remove('roll'); reelAt(c.rl, d + 10);
        quick(cell, String(from), t[i], 'xfade', ms);
      });
    } else {
      for (const sg of [...main.subs]) nsFinish(sg);
      const slow = ms >= NS_QUICK;
      for (const [cell, f, to] of nsReshape(el, cur, t, up, { swaps: false, dur: 300, parent: main, win: slow ? 'count' : 'now' })) quick(cell, f, to, 'fade', slow ? NS_QUICK : 0);
    }
    cur = t;
  };
  main = nsRun(el, D, [{ f: p => { if (!main) return; const t = val(p); if (t !== cur) step(t, p * D); }, end() { if (cur !== s) { nsBuild(el, s); cur = s; } } }]);
}
// odo's way for every style but Roll (roll: Full, no cut, not under a popup)
function nsDraw(el, old, s, built, up, st, roll) {
  nsCur = st;
  const anim = st !== 'snap' && roll && el.isConnected && built;
  if (anim && st === 'count' && nsPlain(old) && nsPlain(s) && nsNum(old) !== null && nsNum(s) !== null) { nsCount(el, old, s, up); return; }
  if (!built || nsShape(old) !== nsShape(s)) { if (anim && nsPlain(old) && nsPlain(s)) nsReshape(el, old, s, up); else nsBuild(el, s); return; }
  nsSame(el, s, up, anim && st !== 'count');
}
// ---- its picker, in Customize > Look under Popups: Look's tiles, each a CPU usage cell going 5 to 25 % and
// back in its own style, all in step. One node kept across the window's redraws (it would start again at every redraw);
// it moves only while on show and in Full. Minimal or Off: greyed, as "Even with the game in the background" ----
const NSG_SEQ = ['5', '8', '13', '19', '25', '21', '16', '9'];
let nsgEl = null, nsgT = 0, nsgK = 0;
const nsgRow = () => '<div class="setrow" id="lkNum"><div>Number switch</div><div id="lkNumG"></div></div>';   // (no grey line)
function nsgMake() {
  const d = document.createElement('div');
  d.innerHTML = '<div class="lk-tg ns-g" id="lkNumG">' + NSW.map(([k, n]) => '<button class="lk-t" data-nsk="' + k + '"><span class="lk-sw ns-sw"><span class="tile"><span class="tn">' + ICONS.load + '<span>CPU usage</span></span><span class="tv"><span class="v"></span><small class="u">%</small></span></span></span><span class="lk-tn">' + n + '</span></button>').join('') + '</div>';
  nsgEl = d.firstChild;
  for (const b of nsgEl.querySelectorAll('[data-nsk]')) { const v = b.querySelector('.v'); v._nsStyle = b.dataset.nsk; odo(v, NSG_SEQ[nsgK], true, true); }
}
function nsgMark() {
  const off = motionPicked() !== 'full';
  nsgEl.classList.toggle('ns-off', off);
  for (const b of nsgEl.querySelectorAll('[data-nsk]')) { const on = b.dataset.nsk === nswPick(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = off; b.title = off ? 'Only with Full animations' : ''; }
}
function nsgTick() {
  if (!nsgEl || !nsgEl.isConnected) { clearInterval(nsgT); nsgT = 0; return; }
  if (motionPicked() !== 'full' || document.hidden || !setmodal.classList.contains('open')) return;   // (Customize shut: its tiles wait)
  nsgK = (nsgK + 1) % NSG_SEQ.length;
  for (const v of nsgEl.querySelectorAll('.v')) odo(v, NSG_SEQ[nsgK], true);
}
function nsgMount() {
  const at = $('lkNumG'); if (!at || at === nsgEl) { if (nsgEl && nsgEl.isConnected) nsgMark(); return; }
  if (!nsgEl) nsgMake();
  at.replaceWith(nsgEl); nsgMark();
  if (!nsgT) nsgT = setInterval(nsgTick, 1500);
}
// ---- its row, in Customize > Look: Look's thin slider, slow on the left, Super fast on the right; the stop's name
// beside it. Let go: the number switch's tiles under it change once at the new speed. Animations Off: dimmed ----
const spdRow = () => {
  const i = Math.max(0, SPD.findIndex(x => x[0] === spdPick())), off = motionPicked() === 'off', n = SPD.length - 1;
  return '<div class="setrow" id="lkSpd"><div>Animation speed</div><span class="lk-spd"><input type="range" class="lk-rng" id="lkSpdR" min="0" max="' + n + '" step="1" value="' + i + '" style="--v:' + (i / n * 100) + '%" aria-label="Animation speed" aria-valuetext="' + SPD[i][1] + '"' + (off ? ' disabled title="Animations are off"' : '') + '><span class="lk-v">' + SPD[i][1] + '</span></span></div>';
};
document.addEventListener('input', e => {
  const r = e.target; if (r.id !== 'lkSpdR') return;
  const x = SPD[+r.value] || SPD[1], v = r.parentNode.querySelector('.lk-v');
  r.style.setProperty('--v', (+r.value / (SPD.length - 1) * 100) + '%'); r.setAttribute('aria-valuetext', x[1]); if (v) v.textContent = x[1];
});
document.addEventListener('change', e => {
  const r = e.target; if (r.id !== 'lkSpdR') return;
  const x = SPD[+r.value] || SPD[1]; if (spdPick() === x[0]) return;
  S.aSpd = x[0]; saveState(); spdVar();
  if (nsgEl && nsgEl.isConnected && motionPicked() === 'full') { clearInterval(nsgT); nsgTick(); nsgT = setInterval(nsgTick, 1500); }   // (its tiles: once now, at the new speed)
});

// a popup is open: the view under its blur holds still (no spins, rolls or slides; its values still change every second),
// the popup itself moves as usual)
let modalUp = false;
// a popup opened by a click grows out of what was clicked (a tile, a title bar button), in Full; Minimal and Off fade
// (a tile left through its lifted bottom edge stays lifted (.hovk) while the mouse is still where the tile was before
// it lifted, so the hover's 2 px lift can't flicker on and off under a still mouse; a real move away, a scroll,
// leaving the window or another tile lets it go)
let tileHold = null;
const tileFree = () => { if (tileHold) { tileHold.classList.remove('hovk'); tileHold = null; } };
document.addEventListener('mouseout', e => {
  const t = e.target && e.target.closest ? e.target.closest('.tile') : null; if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
  if (t.closest('.app.editing') || motionMode() === 'off') return;
  const r = t.getBoundingClientRect();
  if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.bottom - 1 && e.clientY <= r.bottom + 2.5) { if (tileHold !== t) { tileFree(); tileHold = t; t.classList.add('hovk'); } }
  else if (tileHold === t) tileFree();
}, true);
document.addEventListener('mousemove', e => {
  if (!tileHold) return;
  const t = tileHold; if (!t.isConnected) { tileHold = null; return; }
  if (e.target && e.target.closest && e.target.closest('.tile') && e.target.closest('.tile') !== t) { tileFree(); return; }   // (another tile under the mouse: its own hover)
  const r = t.getBoundingClientRect();
  if (!(e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom + 2.5)) tileFree();
}, true);
addEventListener('scroll', tileFree, true); addEventListener('blur', tileFree); document.addEventListener('mouseleave', tileFree);
let lastPress = null;
document.addEventListener('pointerdown', e => { lastPress = { el: e.target, t: performance.now(), x: e.clientX, y: e.clientY }; }, true);
document.addEventListener('keydown', () => { lastPress = null; }, true);   // (a popup a key opened grows as before, not out of the last click)
// the card is solid from its first frames (no see-through card with the view's numbers showing through), only the
// dim and blur fade in under it; it starts slow and settles long (no first-frame jump); and it goes back into what
// opened it on the way out, the open played backwards and quicker, the dim fading under it. Full only, as the grow.
// Every step starts from where the card and the dim are that frame, so a quick close, or a reopen on the way home,
// never jumps
const POP_IN = 380, POP_OUT = 230, POP_EASE_IN = 'cubic-bezier(0.2, 0, 0, 1)', POP_EASE_OUT = 'cubic-bezier(0.3, 0, 0.8, 0.15)', POP_DIM_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const popCard = m => m.querySelector(':scope > .mcard, :scope > .mwrap');   // (.mwrap: a card with a panel docked beside it, both grow as one: the dashboard's Controls and its TV remote)
// the transform that puts the card (open, its transform aside) on a rect: centred on it, its size
function popAt(card, r) {
  const w = card.offsetWidth, h = card.offsetHeight; if (!w || !h) return null;
  const cx = card.offsetLeft + w / 2, cy = card.offsetTop + h / 2, s = Math.max(0.05, Math.min(0.9, Math.max(r.width / w, r.height / h)));
  return 'translate(' + (r.left + r.width / 2 - cx).toFixed(1) + 'px, ' + (r.top + r.height / 2 - cy).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
}
// what opened it, where it is NOW (it may have moved, or been drawn again: found by its cell or id), or null: gone,
// hidden, or out of the window (then it leaves as before)
function popSrc(m) {
  let el = m._src; if (!el) return null;
  if (!el.isConnected && m._srcKey) el = [...document.querySelectorAll(m._srcKey)].find(e => !e.closest('.modal:not(.open)') && e.getClientRects().length) || null;
  if (!el || !el.isConnected || el.closest('.modal:not(.open)') || m.contains(el)) return null;
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  return r.width > 0 && r.height > 0 && x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight ? el : null;
}
function popHome(m) { const el = popSrc(m); return el ? el.getBoundingClientRect() : null; }
// the card and the dim as drawn this frame (read before any of their animations is cancelled: a cancelled one no longer counts)
function popNow(m) {
  const card = popCard(m); if (!card) return null;
  const c = getComputedStyle(card), d = getComputedStyle(m);
  return { card, tf: c.transform === 'none' ? 'none' : c.transform, op: +c.opacity, bg: d.backgroundColor, bf: d.backdropFilter === 'none' ? 'blur(0px)' : d.backdropFilter };
}
const popStop = m => { for (const k of ['_grow', '_dimIn', '_zout', '_dimOut', '_fade']) if (m[k]) { const a = m[k]; m[k] = null; a.cancel(); } };
const popDimIn = (m, bg, bf) => { m._dimIn = m.animate([{ opacity: 1, backgroundColor: bg, backdropFilter: bf }, { opacity: 1 }], { duration: 280, easing: POP_DIM_EASE }); };
