// a control in a cell's own body (an extra's button, a field, a link): a click there is the control's; anywhere else in
// the body (the pins' bars, a strip) it opens the cell as anywhere on it
const inCtl = t => !!(t && t.closest && t.closest('[data-x] button, [data-x] input, [data-x] select, [data-x] textarea, [data-x] a, [data-x] [role=button]'));
// HW Deck's own 12V-2x6 connector (a GPU that reports its pins): its most loaded pin as the value, with lines like any
// cell (9.2 / 9.5 A to start with), the pins as bars and the pin table in its popup coloured by those lines, and yellow
// when a pin carries 1.5x its share for 3 s (the host keeps that in the warning log too)
const CONN = 'hwdeck.0/12v';
// the pin rule's hold and episode, in the host's seconds like the lines': lopsided for 3 s turns it, and an episode goes
// on through a calm second or two (it ends on the 3rd), as the warning log has it
let c12Since = 0;
let notOkAt = 0, notOkMarked = false;
function resetSeen() { for (const k in holdSince) delete holdSince[k]; for (const k in cellEp) delete cellEp[k]; c12Since = 0; c12Ep.on = false; c12Ep.calm = 0; }
// the pin rule, once a second in the tick as the host judges it: drawn or not, its readings there or not (gone, the
// seconds are calm ones); only while a connector cell is in the view, as the host's rule
function stepPins() {
  if (feed.status !== 'ok' || !Object.values(S.L.cells).some(c => c && c.key === CONN)) return;
  const c = feed.c12, now = nowTs, hot = c ? c[1] : -1, lop = !!(c && c[0]);
  if (lop) { if (!c12Since) c12Since = now; c12Ep.calm = 0; if (now - c12Since >= 3 || c12Ep.on) { c12Ep.on = true; c12Ep.words = 'pin ' + (hot + 1) + ' carrying ' + c[2] + 'x its share'; } }
  else { c12Since = 0; if (c12Ep.on && !c12Ep.calm) c12Ep.calm = now; if (c12Ep.on && now - c12Ep.calm >= 2) { c12Ep.on = false; c12Ep.calm = 0; } }
}   // (the feed not ok since: host seconds, 0 = ok; the 10 s Mark done)
const c12Ep = { on: false, calm: 0, words: '' };
const pinVals = i => (feed.c12keys && feed.c12keys[i] || []).map(k => { const r = BYKEY.get(k); return r && r.v != null ? r.v : null; });
const CONN_LINES = { mode: 'yr', dir: 'above', y: 9.2, r: 9.5, hold: 0 };
// a pin's colour by its cell's own lines, as the cell's: 'r' past red, 'y' past yellow, '' under them or with no lines
// the pins' colour: the tile's own graph colour (its category's under Spectrum, the graphs' grey otherwise)
const pinCol = (cid, e) => e && (e.col === 'grey' || e.col === 'past') ? sparkColor(e, false) : cellTint(cid) || '#7c7c7c';   // (a dimmed tile's pins dim with its graph)
const pinLvl = (v, cid) => { const c = S.L.cells[cid], gl = gateLines(c && c.gates); return v == null || gl.below ? '' : gl.r !== undefined && v >= gl.r ? 'r' : gl.y !== undefined && v >= gl.y ? 'y' : ''; };
EXT.kinds['12v'] = {
  body: () => '<span class="xpins">' + '<i><b></b></i>'.repeat(Math.max(1, feed.c12keys ? feed.c12keys[0].length : 6)) + '</span>',
  update(root, rd, e, cid) {
    const a = pinVals(0);
    root.querySelectorAll('.xb .xpins b').forEach((b, i) => { const v = a[i]; b.style.height = (v == null ? 0 : Math.min(100, v / 9.5 * 100)) + '%'; b.className = pinLvl(v, cid); });
    const sp = root.querySelector('.xb .xpins'), pc = pinCol(cid, e); if (sp && sp._pc !== pc) { sp._pc = pc; sp.style.setProperty('--pc', pc); }   // (the tile's own graph colour)
  },
  after(out) {
    if (feed.status !== 'ok') return;   // (a stalled feed judges nothing: the cell stays grey)
    const c = feed.c12, a = pinVals(0), hot = c ? c[1] : -1;   // (the pin rule itself steps once a second: stepPins)
    if (out.lvl && hot >= 0 && a[hot] != null) out.sub = 'pin ' + (hot + 1) + ' at ' + fmt(a[hot], 1) + ' A';
    else if (c12Ep.on) { out.lvl = Math.max(out.lvl, 1); out.col = out.lvl === 2 ? 'red' : 'yellow'; out.warm = 0; out.sub = c12Ep.words; }
  },
  desc: () => 'The GPU\'s 12V-2x6 power connector, by its pins: the value is the most loaded one. A pin is rated 9.5 A, and a healthy connector at a 600 W limit peaks near 9.1 A. A pin carrying 1.5x its share of the load, from 15 A up, is the early sign of a bad contact: the cell turns yellow and the warning history keeps it.',
  detail(box, cid, r, e, full) {
    if (full || !box.querySelector('.mpinwrap')) box.innerHTML = '<div class="msec">the pins</div><div class="mpinwrap"></div>';
    // (each pin's voltage between its amps and its watts, where HWiNFO shares it)
    const a = pinVals(0), w = pinVals(1), u = feed.c12keys && feed.c12keys[2] ? pinVals(2) : null;
    let h = '';
    for (let i = 0; i < a.length; i++) {
      const v = a[i];
      h += '<div class="mpin"><span class="lbl">pin ' + (i + 1) + '</span><span class="trk"><span style="width:' + (v == null ? 0 : Math.min(100, v / 9.5 * 100)) + '%;background:' +
        ({ r: COLORS.red, y: COLORS.yellow }[pinLvl(v, cid)] || pinCol(cid, e)) + '"></span></span><span class="num">' + (v == null ? '--' : v.toFixed(2)) + ' A</span>' + (u ? '<span class="num">' + (u[i] == null ? '--' : u[i].toFixed(2)) + ' V</span>' : '') + '<span class="num">' + (w[i] == null ? '--' : w[i].toFixed(1)) + ' W</span></div>';
    }
    const el = box.querySelector('.mpinwrap'); el.classList.toggle('v', !!u); if (el._h !== h) { el.innerHTML = h; el._h = h; }
  }
};
