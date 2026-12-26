// ---------- the setup screen: no readings yet ----------
// What HWiNFO still needs, as three lines that tick themselves (the host says how it stands, hwIs: 0 not on this PC, 1
// closed, 2 open, and it shares once readings come), one button that does what is left, and the steps by hand folded
// under it. Drawn once, then changed in place: a line ticks, nothing jumps. Restart HWiNFO is the whole setup: it turns
// sharing on in HWiNFO's settings, skips its first window and starts it next to the clock
const SU = { hand: false, said: '', from: -1, last: null, seen: false };
const suOn = () => document.querySelector('#view.setup');
const suWant = () => feed.got && !feed.fake && (!READ.length ? feed.status === 'missing' : !!feed.starterWait && SU.seen);   // (and until the first layout is there: its last line ticks)
const SU_ROWS = ['HWiNFO is installed', 'HWiNFO is open', 'It shares its sensors'];
// the lines ticked (n), the one being worked on (go), and the words on each one's right
function suState() {
  const hw = hwIs(), busy = hwBusy(), done = READ.length > 0;
  let n = done ? 3 : hw;
  if (busy && !done) { if (SU.from < 0) SU.from = n; n = SU.from = Math.max(SU.from, n); } else SU.from = -1;   // (a restart closes it for a moment: its line stays ticked)
  const go = busy && !done ? n : -1;
  return { hw, n, go, done, say: SU_ROWS.map((t, i) => i < n ? '' : i === go && i ? (i === 1 ? 'starting' : 'turning it on') : i > n ? '' : ['not on this PC yet', 'closed now', 'not yet'][i]) };
}
function setupHtml() {
  const app = esc(feed.brand || 'HW Deck'), li = t => '<li>' + t + '</li>';
  SU.seen = true;
  return '<div class="setup" id="view"><h2>Set up HWiNFO</h2><span class="su-lead"></span>' +
    '<div class="su-rows" role="status">' + SU_ROWS.map(t => '<div class="su-row"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5.5 12.5l4.3 4.3L18.5 8"/></svg></i><span>' + t + '</span><span class="sr"></span><small></small></div>').join('') + '</div>' +
    '<div class="su-fold su-said"><div><p class="su-why"></p></div></div><div class="su-do"><button class="btn" id="setupRestart"></button></div>' +
    '<div class="su-under"><span></span>' + (PHONE ? '' : '<button class="linkbtn" id="suHand">Do it by hand</button>') + '</div>' +
    (PHONE ? '' : '<div class="su-fold"><div><ol>' +
      li('Open HWiNFO. In its small first window press <b>Settings</b>, tick <b>Shared Memory Support</b> and <b>Auto Start</b>, then OK.') +
      li('Tick <b>Sensors-only</b> and press <b>Start</b>. Is it open already? Its settings are behind the grey gear at the bottom right, under <b>Main Settings</b>.') +
      li('Leave HWiNFO open. Closing it stops the numbers.') +
      li('The free version stops sharing after 12 hours. ' + (feed.keep && !feed.keepNote ? app + ' restarts it before that (<b>Keep HWiNFO sharing</b> in Settings).' : feed.keep || feed.keepCant ? '<b>Restart HWiNFO</b> brings the numbers back.' : 'Optional: turn on <b>Keep HWiNFO sharing</b> in Settings and ' + app + ' restarts it for you, so it never runs out.')) + '</ol></div></div>') + '</div>';
}
// (first: a new screen, or one drawn again: as it last stood, without moving, and what changed since moves right after)
function setupLive(first) {
  const v = suOn(); if (!v) return;
  if (first) {
    v.classList.add('su-still'); suDraw(v, SU.last || suState()); v.offsetWidth; v.classList.remove('su-still');
    requestAnimationFrame(() => setupLive()); return;
  }
  suDraw(v, SU.last = suState());
}
function suDraw(v, s) {
  const app = feed.brand || 'HW Deck', none = s.n === 0 && s.hw === 0, q = c => v.querySelector(c);
  if (s.done || (s.go < 0 && SU.at != null && s.n > SU.at) || (SU.open && s.go < 0 && s.hw < 2)) SU.said = '';   // (it got further since, or what it says is open was closed: the old answer goes)
  SU.at = s.n;
  setText(q('.su-lead'), s.done ? 'Reading your sensors. Your first layout is here in a moment.'
    : none ? app + ' shows the numbers. HWiNFO, a free program, measures them.' : app + ' shows what HWiNFO measures. One press does the rest, in half a minute.');
  [...v.querySelectorAll('.su-row')].forEach((r, i) => {
    r.classList.toggle('y', i < s.n); r.classList.toggle('go', i === s.go);
    const w = r.lastChild; if (w.textContent !== s.say[i] || w.classList.contains('no')) { if (s.say[i]) setText(w, s.say[i]); w.classList.toggle('no', !s.say[i]); w.setAttribute('aria-hidden', String(!s.say[i])); }
    setText(w.previousSibling, i < s.n ? 'done' : s.say[i] ? '' : 'not done');
  });
  const why = q('.su-said'), sa = !!SU.said && s.go < 0; if (SU.said) setText(q('.su-why'), SU.said); why.classList.toggle('open', sa); why.inert = !sa;   // (shutting, it keeps its words)
  const b = $('setupRestart'); suBtn(v, b, s.done ? b.textContent : hwDo(true), hwBusy() || s.done || !!feed.fake); b.parentNode.hidden = PHONE && none;   // (a phone opens no page on the PC)
  v.classList.toggle('su-done', s.done);
  setText(q('.su-under > span'), none ? (PHONE ? 'Set it up on the PC first, then its numbers come here.' : 'Install it, then come back here: the lines tick themselves. Have it already, in a folder of its own? Open it once.')
    : feed.keep || PHONE ? '' : 'Windows may ask for permission once.');
  const h = $('suHand'), f = q('.su-under + .su-fold'); if (!h) return;
  const open = SU.hand && !none && !s.done;
  h.hidden = none; setText(h, SU.hand ? 'Hide the steps' : 'Do it by hand'); h.setAttribute('aria-expanded', open);
  f.classList.toggle('open', open); f.inert = !open;
}
// (the button's other words, and off or not: its width goes over to theirs, from where it is now. Off it is not bold, so
// both are set before the new width is read)
function suBtn(v, b, t, off) {
  if (b.textContent === t && b.disabled === off) return;
  const mv = b.textContent && !v.classList.contains('su-still') && motionMode() !== 'off' && !document.hidden, wd = () => parseFloat(getComputedStyle(b).width) || 0, w0 = mv ? wd() : 0;
  if (b._wA) b._wA.cancel(); b._wA = null; b.style.overflow = ''; setText(b, t); b.disabled = off;
  const w1 = w0 ? wd() : 0; if (!w1 || Math.abs(w1 - w0) < 1) return;
  b.style.overflow = 'clip';
  const a = b._wA = b.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: 280, easing: EASE }); a.onfinish = () => { if (b._wA === a) { b._wA = null; b.style.overflow = ''; } };
}
// (the view takes its place: a copy of it fades out where it stood, cut to the view's box. Beside the view, not in it: in
// there it would count as height while the view is fitted)
function suLeave(v) {
  if (motionMode() === 'off' || document.hidden) return;
  const p = sectionsEl.parentNode, P = p.getBoundingClientRect(), B = sectionsEl.getBoundingClientRect(), r = v.getBoundingClientRect(), b = $('setupRestart'), cs = b && getComputedStyle(b), look = cs && ['backgroundColor', 'borderColor', 'color', 'fontWeight'].map(k => [k, cs[k]]);
  const g = tkLeave(v, 0, { p, css: 'position:absolute;margin:0;left:' + (r.left - P.left) + 'px;top:' + (r.top - P.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px;clip-path:inset(' + Math.max(0, B.top - r.top) + 'px 0 ' + Math.max(0, r.bottom - B.bottom) + 'px)' }); if (!g) return;
  for (const x of g.querySelectorAll('[id]')) { if (x.id === 'setupRestart') for (const [k, c] of look) x.style[k] = c; x.removeAttribute('id'); }   // (its button's look goes by its id)
}
function suHand() { SU.hand = !SU.hand; setupLive(); if (SU.hand) { const f = suOn().querySelector('.su-under + .su-fold'); setTimeout(() => { if (SU.hand && f.isConnected) f.scrollIntoView({ block: 'nearest', behavior: motionMode() === 'full' ? 'smooth' : 'auto' }); }, motionMode() === 'off' ? 0 : 280); } }
