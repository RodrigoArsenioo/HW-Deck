// the page's own small helpers for the document ($, esc, setText), its icons and the warning colours
const $ = id => document.getElementById(id);
const app = $('app'), sectionsEl = $('sections'), dropmark = $('dropmark');
const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// a list on its way: grey stand-in rows in a list's rhythm instead of the word loading (role status says it to a reader)
function skelRows(n = 5) {
  const a = [64, 52, 70, 58, 66], b = [46, 38, 55, 42, 50], c = [40, 48, 36, 44, 40];
  let h = '<div class="skel" role="status" aria-label="Loading">';
  for (let i = 0; i < n; i++) h += '<div class="skr"><i style="width:' + a[i % 5] + 'px"></i><i style="width:' + b[i % 5] + '%"></i><i style="width:' + c[i % 5] + 'px"></i></div>';
  return h + '</div>';
}
function setText(el, s) { s = s === null || s === undefined ? '' : String(s); if (el && el._t !== s) { el.textContent = s; el._t = s; } }

const ICONS = {
  temp: '<svg viewBox="0 0 24 24"><path d="M12 4a2 2 0 0 1 2 2v8.3a4 4 0 1 1-4 0V6a2 2 0 0 1 2-2z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/></svg>',
  fan: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M12 10c0-3 -1-6 3-6 3 0 3 4 0 5M12 14c0 3 1 6-3 6-3 0-3-4 0-5M10 12c-3 0-6 1-6-3 0-3 4-3 5 0M14 12c3 0 6-1 6 3 0 3-4 3-5 0"/></svg>',
  load: '<svg viewBox="0 0 24 24"><path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><path d="M4 12h3l2-6 4 12 2-6h5"/></svg>',
  mem: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 15V11M12 15V8M16 15v-2"/></svg>',
  game: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3"/></svg>',
  grip: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.6 3.1M6.6 6.6A17 17 0 0 0 3 12s4 6 9 6a9 9 0 0 0 4.4-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',
  corner: '<svg viewBox="0 0 14 14"><path d="M12 5v7H5M12 12L7 7"/></svg>',
  neck: '<svg viewBox="0 0 24 24"><path d="M5 6h14l-5 6v6l-4 2v-8z"/></svg>',
  pad: '<svg viewBox="0 0 64 64"><rect x="8" y="12" width="20" height="16" rx="3"/><rect x="36" y="12" width="20" height="16" rx="3"/><rect x="8" y="36" width="20" height="16" rx="3"/><rect x="36" y="36" width="20" height="16" rx="3" stroke-dasharray="3 3"/></svg>'
};
const COLORS = { white: '#e8e8e8', yellow: '#e6c84a', red: '#e5484d', get grey() { return gv('#707070'); } };   // (grey: the look's dim text grey)

