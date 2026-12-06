// ---------- formatting ----------
// default decimals per unit (the host's Alerts.DecFor says the same in the warning log)
function decFor(r) {
  const u = r ? r.unit || '' : '';
  if (u === 'V') return 3; if (u === 'A' || u === 'x') return 2;
  if (u.indexOf('\u00b0') >= 0 || ['W', 'ms', 'GT/s', 'GB', 'MB', 'MB/s', 'KB/s', 'GB/s'].includes(u)) return 1;   // (MB shows in GB)
  return 0;
}
const decOfCell = (c, r) => c.dec != null ? c.dec : r ? decFor(r) : 0;
const NF = [0, 1, 2, 3].map(d => new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
const NFL = [0, 1, 2, 3].map(d => new Intl.NumberFormat('en-US', { maximumFractionDigits: d }));
// a value that rounds to zero loses its sign: -0.03 with 1 decimal is 0.0, not -0.0
const noNeg0 = s => s[0] === '-' && !/[1-9]/.test(s) ? s.slice(1) : s;
function fmt(v, dec) { return v == null || !isFinite(v) ? '--' : noNeg0((NF[dec] || NF[0]).format(+v)); }
const isYN = r => !!r && r.unit === 'Yes/No';
// (a device that switches, a screen or a plug: its Yes / No said On / Off; Game time stays Yes / No)
const ynOn = r => !!r && (r.kind === 'screen' || r.kind === 'smart'), ynW = (on, v) => on ? (v ? 'On' : 'Off') : (v ? 'Yes' : 'No'), ynU = r => ynOn(r) ? 'On/Off' : 'Yes/No', isYNu = u => u === 'Yes/No' || u === 'On/Off';
// a value as the cell shows it: Yes/No readings in words, the rest with their decimals
// HWiNFO gives memory sizes in MB: they show in GB, and their lines are typed in GB (kept in MB, as the host reads
// them). gbK: what a value in the reading's own unit is multiplied by to show
const inGB = r => !!r && r.unit === 'MB';
const gbK = r => inGB(r) ? 1 / 1024 : 1;
const fmtV = (v, dec, r) => isYN(r) ? (v == null || !isFinite(v) ? '--' : ynW(ynOn(r), v >= 0.5)) : fmt(v == null ? v : v * gbK(r), dec);
const unitOf = r => !r || r.unit === 'Yes/No' ? '' : inGB(r) ? 'GB' : r.unit;
function valTxt(r) { if (!r || r.v == null) return '--'; if (r.key === BNECK) return BN[r.v] ? BN[r.v][0] + ' ' + BN[r.v][1] : '--'; if (r.unit === 'Mbit/s' && isFinite(r.v)) return nf1(r.v) + ' Mbit/s'; return isYN(r) ? fmtV(r.v, 0, r) : fmtV(r.v, decFor(r), r) + (r.unit ? ' ' + unitOf(r) : ''); }
// a memory reading's partner: the same sensor's "... Memory Available" (used + available = what there is), for the
// "34% of 64 GB" caption; worked out once per catalog
let memPairs = null, memPairsOf = null;
function memPair(r) {
  if (!inGB(r) || /Available$/.test(r.label)) return null;
  if (memPairsOf !== READ) {
    memPairsOf = READ; memPairs = new Map();
    for (const x of READ) if (x.unit === 'MB' && /^(Physical|GPU) Memory Available$/.test(x.label)) memPairs.set(x.s, x);
  }
  return /Used|Allocated/.test(r.label) ? memPairs.get(r.s) || null : null;   // (not D3D Dedicated: its total isn't used + available)
}
// what's installed, from what Windows can use (used + available leaves out what the hardware keeps: 64 GB of RAM
// reads 62.x): the memory size it rounds up to, so the caption says the size on the box
const MEM_SIZES = [1, 2, 3, 4, 6, 8, 10, 11, 12, 16, 18, 20, 24, 32, 36, 40, 48, 64, 72, 80, 96, 128, 160, 192, 256, 384, 512, 768, 1024, 1536, 2048];   // (36 and 72: 32 or 64 plus memory soldered on)
const memSize = gb => MEM_SIZES.find(s => s >= gb - 0.3) || Math.ceil(gb);
const fmtL = (x, dec) => noNeg0((NFL[dec == null ? 1 : dec] || NFL[1]).format(+x));
// a line's value; a Yes/No one in words: the state that crosses it (above, a line over 0 is crossed by Yes; below, a line
// under 1 by No)
const lnTxt = (x, dec, r, below) => isYN(r) ? ynW(ynOn(r), below ? !(x < 1) : x > 0) : fmtL(x, dec);
// a curve's points go by temperature, a tie by rpm (two points at one temperature: a step)
const ptOrd = (a, b) => a[0] - b[0] || a[1] - b[1];
function interp(pts, x) {
  if (!pts || !pts.length || x == null || !isFinite(x)) return null;
  let p = pts;   // (saved curves are kept in order: a copy is sorted only for one that isn't, as while it is edited)
  for (let i = 1; i < pts.length; i++) if (ptOrd(pts[i - 1], pts[i]) > 0) { p = pts.slice().sort(ptOrd); break; }
  if (x <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [x0, y0] = p[i - 1], [x1, y1] = p[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1); }
  return p[p.length - 1][1];
}
const mixHex = (a, b, w) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(a.substr(i, 2), 16) * (1 - w) + parseInt(b.substr(i, 2), 16) * w))).toString(16).padStart(2, '0')).join('');   // (each channel kept in 0 to 255: an overshoot made a colour the canvas refused)
const durTxt = sec => { const m = Math.max(0, Math.round(sec / 60)); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + ('0' + (m % 60)).slice(-2) + 'm'; };
const durS = sec => sec < 59.5 ? Math.max(0, Math.round(sec)) + 's' : durTxt(sec);   // (a session of your own can be under a minute)
const plural = (n, one, many) => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many || one + 's');
const hhmmD = d => ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), hhmm = u => hhmmD(new Date(u * 1000));
const hhmmss = u => hhmm(u) + ':' + ('0' + new Date(u * 1000).getSeconds()).slice(-2);
const localDay = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayKeys = () => { const y = new Date(); y.setDate(y.getDate() - 1); return [localDay(new Date()), localDay(y)]; };   // today and yesterday as local days

