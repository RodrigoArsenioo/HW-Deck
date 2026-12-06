// ---------- fan icons turn with their fan: one turn a second at 1500 rpm ----------
function spinWrap(svg) {
  let w = svg.parentNode;
  if (w.className !== 'spw') { w = document.createElement('i'); w.className = 'spw'; svg.replaceWith(w); w.appendChild(svg); spinSeen.observe(w); }
  return w;
}
// a fan out of sight (scrolled away, in a folded category) doesn't keep the clock going
const spinSeen = new IntersectionObserver(es => { for (const e of es) { const svg = e.target.firstChild; if (!svg) continue; svg._seen = e.isIntersecting; if (e.isIntersecting && svg._srate) motionRun(); } });
// (one still in the view keeps its angle: it stops where it is and turns on from there)
const unstep = svg => { stepped.delete(svg); if (svg.parentNode) { if (!svg.isConnected) svg.parentNode.style.transform = ''; spinSeen.unobserve(svg.parentNode); } };
// the motion clock: one timer for all that moves, 30 steps a second in Full; it stops when nothing moves
const MOTION_HZ = 30;
const stepped = new Set();
let motionT = 0, motionAt = 0, graphMore = false;
function motionRun() { if (motionT) return; motionAt = MOTION_HZ; motionT = setInterval(motionTick, 1000 / MOTION_HZ); }
function motionTick() {
  const now = performance.now(), spin = motionOn();
  for (const svg of stepped) if (!svg.isConnected || !spin) unstep(svg);
  const turning = s => s._srate && s._seen !== false;
  const fans = [...stepped].some(turning);
  if (!fans && !rolling.size && !graphMore) { clearInterval(motionT); motionT = 0; return; }
  if (document.hidden) { clearInterval(motionT); motionT = 0; return; }   // (hidden: stopped, back on the show below)
  for (const svg of stepped) if (turning(svg)) { svg._ang = (svg._ang + svg._srate * 360 / motionAt) % 360; svg.parentNode.style.transform = 'rotate(' + svg._ang.toFixed(1) + 'deg)'; }
  rollStep(now);
  if (graphMore) { graphMore = false; kickGraphs(); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && ([...stepped].some(s => s._srate) || rolling.size || graphMore)) motionRun(); });
function spinIcon(svg, rpm) {
  if (!svg) return;
  const rate = motionOn() && rpm > 0 && feed.status === 'ok' && !stillUnder(svg) ? Math.min(2.5, Math.max(0.05, Math.round(rpm / 1500 * 20) / 20)) : 0;   // (2.5 turns a second at most: faster, the four blades look to turn backwards)
  if (!rate && !stepped.has(svg)) return;
  const w = spinWrap(svg);
  if (!stepped.has(svg)) spinSeen.observe(w);   // (again after a stop that kept its wrapper: Minimal, then Full)
  svg._srate = rate; if (svg._ang == null) svg._ang = 0;
  stepped.add(svg);
  if (rate) motionRun();
}
const pauseSpin = svg => { if (svg) svg._srate = 0; };
// Full and Minimal swapped (a game came to the front or left it, a session of yours started or stopped): what moves
// settles where it is now; nothing is drawn again. Back to Full, the next tick turns the fans and rolls the digits
// again
function calmSettle() {
  if (motionOn()) { motionRun(); return; }
  nsCalm();   // (the number switch's changes, done where they end)
  for (const svg of [...stepped]) unstep(svg);
  for (const rl of [...rolling]) { rolling.delete(rl); rl._p = rl._to; settleReel(rl); }
  for (const G of graphs.values()) if (G.t0 || G.rev0 || G.colT0) { G.cur = G.from = G.to; G.t0 = 0; G.rev0 = 0; G.colT0 = 0; G.dirty = true; }
  kickGraphs();
}
function sweepSpins() { for (const s of stepped) if (!s.isConnected) unstep(s); }
function glow(r, lvl) {
  const mm = motionMode(); if (mm === 'off' || stillUnder(r.root)) return;   // (behind a popup's blur nobody sees it)
  // (a tile: a tinted layer under its content whose opacity fades, on the compositor, so the tile isn't painted again
  // every frame; 1.8 s in Full, 0.9 s in Minimal, which is the mode while a game is in front. Other rows keep the inset
  // shadow, in Full only)
  if (r.kind === 'tile') {   // (a tile is always positioned: no style read mid-write)
    const o = document.createElement('i'); o.className = 'glw ' + (lvl === 2 ? 'r' : 'y'); r.root.appendChild(o);
    o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: mm === 'full' ? 1800 : 900, easing: EASE }).finished.then(() => o.remove(), () => o.remove());
    return;
  }
  if (mm !== 'full') return;
  const c = lvl === 2 ? '229,72,77' : '230,200,74';
  const kf = [{ boxShadow: 'inset 0 0 0 999px rgba(' + c + ',0.16)' }, { boxShadow: 'inset 0 0 0 999px rgba(' + c + ',0)' }];
  for (const el of r.root.tagName === 'TR' ? [...r.root.children] : [r.root]) el.animate(kf, { duration: 1800, easing: EASE });
}

