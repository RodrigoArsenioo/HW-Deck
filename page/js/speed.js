// ---- animation speed (Look: super fast, fast, normal, slow; normal by default): every motion that answers something
// (popups, folds,
// glides, a number changing, a graph's line morphing into the next) takes its time times this. The browser's own
// (el.animate) and the page's CSS transitions and animations are scaled here, in one place; the page's own clocks (the
// number roll, the number switch, graph morphs, the scroll that goes with a fold) and the timers that wait for a motion
// to end use spdMs(). What keeps pace with the readings (spinning fans, a live count over its second, a spinner) and what
// waits for a person (hover delays, a double-click's time, how long a toast stays) keep their time. Off: nothing moves.
// An animation that carries one already scaled (a glide picked up mid-way) says spdKeep ----
const SPD = [['slow', 'Slow', 1.5], ['normal', 'Normal', 1], ['fast', 'Fast', 0.75], ['xfast', 'Super fast', 0.5]];
const spdPick = () => SPD.some(x => x[0] === S.aSpd) ? S.aSpd : 'normal';
const spdK = () => motionMode() === 'off' ? 1 : (SPD.find(x => x[0] === spdPick()) || SPD[1])[2];
const spdMs = ms => ms * spdK();
function spdVar() { document.documentElement.style.setProperty('--spd', String(spdK())); }   // (for a CSS animation's own delay, which runs before animationstart can set its clock)
(() => {
  const own = Element.prototype.animate;
  Element.prototype.animate = function (k, o) {
    const f = spdK();
    if (f !== 1 && o != null) {
      if (typeof o === 'number') o *= f;
      else if (typeof o === 'object' && !o.spdKeep) {
        o = Object.assign({}, o);
        if (o.duration > 0 && isFinite(o.duration)) o.duration *= f;
        if (o.delay) o.delay *= f;
        if (o.endDelay) o.endDelay *= f;
      }
    }
    return own.call(this, k, o);
  };
  // (a CSS transition or animation: at its start, on its own clock, as they have no duration of their own to set; a
  // spinner, which never ends, keeps its pace; an element that says _spdKeep too: the speed test's bar, aimed at the
  // test's own pace)
  const css = e => {
    const f = spdK(); if (f === 1) return;
    const t = e.target; if (!t || !t.getAnimations || t._spdKeep) return;
    const pe = e.pseudoElement || null;
    for (const a of t.getAnimations(pe ? { subtree: true } : undefined)) {
      if (a._spd || !a.effect || (a.effect.pseudoElement || null) !== pe) continue;
      if (e.type === 'transitionrun' ? a.transitionProperty !== e.propertyName : a.animationName !== e.animationName) continue;
      a._spd = true;
      if (a.effect.getTiming().iterations === Infinity) continue;
      a.updatePlaybackRate(1 / f);
    }
  };
  addEventListener('transitionrun', css, true); addEventListener('animationstart', css, true);
})();
