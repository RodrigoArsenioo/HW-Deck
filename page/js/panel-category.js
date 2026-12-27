// ---------- the right panel for a category, for the view, and the layout bits of a cell ----------
// a row of chips: one button each, the one in effect lit (and pressed, for a screen reader); lit(v) says which
const chipsH = (key, opts, lit, cls, label) => '<div class="seg' + (cls ? ' ' + cls : '') + (key === 'cf' || /\b(qs|qt|tog)\b/.test(cls || '') ? '' : ' pills') + '" data-lay="' + key + '" role="group"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' +
  opts.map(([v, t, off]) => { const on = !!lit(v); return '<button data-v="' + v + '"' + (off ? ' disabled' : '') + ' class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + t + '</button>'; }).join('') + '</div>';
const segL = (label, key, opts, cur, cls) => '<div class="fld"><span>' + label + '</span>' + chipsH(key, opts, v => String(v) === String(cur), cls, label) + '</div>';
const TPLS = [['two', '2 a row', '1fr 1fr', '1fr 1fr 1fr', ['1/1', '1/2', '2/1', '2/2', '3/1/4/3']], ['three', '3 a row', '1fr 1fr 1fr', '1fr 1fr', ['1/1', '1/2', '1/3', '2/1/3/4']],
  ['one', '1 a row', '1fr', '1fr 1fr 1fr', ['1/1', '2/1', '3/1']], ['copy', 'Copy', '1fr 1fr 1fr', '1fr 0.6fr 1fr', ['1/1', '1/2', '1/3', '2/1/3/4', '3/1', '3/2', '3/3']]];
const LOOKS = [['', 'Card', [[6, 8, 40, 38], [52, 14, 42, 26], [6, 58, 88, 12], [6, 78, 88, 12]]], ['small', 'Small card', [[6, 8, 30, 24], [42, 12, 52, 16], [6, 42, 88, 12], [6, 62, 88, 12], [6, 82, 88, 12]]],
  ['list', 'List', [[6, 8, 88, 14], [6, 30, 88, 14], [6, 52, 88, 14], [6, 74, 88, 14]]], ['band', 'Band', [[4, 20, 14, 60], [22, 20, 16, 60], [41, 20, 16, 60], [60, 20, 16, 60], [79, 20, 16, 60]]]];
const LOOK_HINT = { '': 'Card: its first reading large with a graph, the rest as rows.', small: 'Small card: a card with a smaller big reading.', list: 'List: every reading as a row, none large.',
  band: 'Band: the name on the left (on top in a narrow column) and every reading side by side in one strip, each with a small graph. Best on a row of its own.' };
const otherView = vn => vn === 'tiles' ? 'overview' : 'tiles';
function outlineHtml(rows, vn) {
  const fa = vn === 'tiles' && fillAll('tiles');   // (a row that fills: marked)
  return '<div class="outline" data-mo="outline" role="group" aria-label="Outline">' + rows.map(r => '<div class="orow' + (vn === 'tiles' && (fa || r.h) ? ' fill' : '') + '" style="grid-template-columns:' + r.cols.map(c => (c.w || 1) + 'fr').join(' ') + '">' +
    r.cols.map(c => '<div class="ocol">' + stackLines(c.stack).map(ln => (ln.length > 1 ? '<div class="oline">' : '') + ln.map(s => { const id = sid(s), cat = catById(id); return '<button class="obox' + (id === selCat ? ' on' : '') + '"' + (id === selCat ? ' aria-current="true"' : '') + ' data-ocat="' + esc(id) + '" title="' + esc(cat ? cat.name : '') + '">' + esc(cat ? cat.name : '') + '</button>'; }).join('') + (ln.length > 1 ? '</div>' : '')).join('') + '</div>').join('') + '</div>').join('') + '</div>';
}
function viewPanel() {
  const vn = S.screen, v = stored(vn), own = !!(v && v.rows), cells = Object.values(S.L.cells);
  if (!READ.length && !S.L.cats.length) return '<div class="none"><span>Nothing to pick from yet: HWiNFO isn\'t sharing its sensors. The steps are in the middle.</span></div>';
  let h = '';
  if (S.L.cats.length) {
    // (Grid: how many tables, Auto following the window; one control for its Arrangement and Tables)
    if (vn === 'grid') {
      const n = own ? v.rows[0].cols.length : document.querySelectorAll('#view .gtable').length;
      h += segL('Tables', 'tables', [['auto', 'Auto']].concat([[1, '1'], [2, '2'], [3, '3']].slice(0, Math.max(1, n, Math.min(3, S.L.cats.length)))), own ? n : 'auto');   // (no more tables than categories)
    } else h += segL('Arrangement', 'arr', [['auto', 'Automatic'], ['own', 'Your own']], own ? 'own' : 'auto');
    h += '<span class="hint" data-mo="arrhint">' + (!own ? 'Follows the window.' : vn === 'grid' ? 'Drag a category onto a table edge.' : 'Drag a category by its handle.') + '</span>';
    h += '<div class="fgrp"><span class="lab">Outline</span>' + outlineHtml(own ? v.rows : rowsNow(vn), vn) + '</div>';
    if (vn !== 'grid') {
      const ov = otherView(vn), canCopy = !!(stored(ov) && stored(ov).rows);
      h += '<div class="fgrp"><span class="lab">Start from</span><div class="tpls">' + TPLS.map(([k, t, gc, gr, areas]) => '<button class="tpl" data-tpl="' + k + '"' + (k === 'copy' && !canCopy ? ' disabled title="' + VNAME[ov] + ' is automatic"' : '') + '>' +
        '<span class="pic" aria-hidden="true" style="grid-template-columns:' + gc + ';grid-template-rows:' + gr + '">' + areas.map(a => '<i style="grid-area:' + a + '"></i>').join('') + '</span>' + (k === 'copy' ? 'Copy ' + VNAME[ov] : t) + '</button>').join('') + '</div></div>';
      const hv = v && v.fill ? 'fill' : own && v.rows.some(r => r.h) ? 'some' : 'fit';   // (some rows fill, set in their categories: neither lit, the outline marks them)
      h += '<div class="fgrp">' + (vn === 'tiles' ? segL('Height', 'fill', [['fit', 'Fit'], ['fill', 'Fill']], hv) : '') + segL('Spacing', 'gap', [['tight', 'Tight'], ['', 'Normal'], ['roomy', 'Roomy']], v && v.gap || '') + '</div>';
    }
  }
  // (what is in it, one line; Automatic is at the top)
  const nb = (n, one, many) => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many);
  h += '<div class="fgrp"><span class="foot" data-mo="foot">' + nb(S.L.cats.length, 'category', 'categories') + ', ' + nb(cells.length, 'cell', 'cells') + ', ' + cells.filter(x => gatesOn(x.gates)).length + ' with lines, ' + cells.filter(x => x.curve).length + ' on a curve</span>' +
    (S.L.cats.length ? '' : '<span class="hint">Pick a type in Storage, then <b>+ all</b> on a sensor.</span>') + '</div>';
  return h;
}
// a tile of the category with a size or a new row of yours in Tiles (what Reset its look in Tiles also takes back)
const TILE_KEYS = ['f', 'fx', 'w', 'h', 'size', 'nl'];
const tileSet = id => { const t = stored('tiles'), e = t && t.cell && t.cell[id]; return !!e && TILE_KEYS.some(k => e[k] !== undefined); };
// a category's look on every category of the view: its style and title in Overview, its
// tiles' style and title in Tiles; not what is shown first, sizes or widths. One step, one Undo. Off when every
// category already looks like it
const LOOK_ALL = { tiles: ['size', 'title'], overview: ['style', 'title'] };
const lookAllSame = (vn, id) => { const ks = LOOK_ALL[vn], a = catLook(id, vn); return S.L.cats.every(c => ks.every(k => (catLook(c.id, vn)[k] || '') === (a[k] || ''))); };
const lookAllBtn = (vn, id) => LOOK_ALL[vn] ? '<div class="btnrow lkall"><button class="btn" data-lay="lookall"' + (lookAllSame(vn, id) ? ' disabled' : '') + '>Apply this look to all</button></div>' : '';
function catPanel(cat) {
  const vn = S.screen, V = VNAME[vn], lk = catLook(cat.id), ids = cellsOf(cat);
  const leadOpts = '<option value="">' + (ids.length ? 'The first one, ' + esc(nameIn(ids[0])) : 'The first one') + '</option>' +
    ids.slice(1).map(id => '<option value="' + esc(id) + '"' + (lk.lead === id ? ' selected' : '') + '>' + esc(nameIn(id)) + '</option>').join('');
  let h = '<label class="fld"><span>Name</span><input id="lName" maxlength="' + NAME_MAX + '" value="' + esc(cat.name) + '"></label>', ph = '', psum = '';
  if (vn !== 'grid') {
    const v = stored(vn), rows = rowsNow(vn), p = posIn(rows, cat.id), alone = !p || p.row.cols.length < 2;
    if (p) ph += '<span class="row3" data-mo="row3">Row ' + (p.ri + 1) + ' of ' + rows.length + (alone ? ', alone' : ', column ' + (p.ci + 1) + ' of ' + p.row.cols.length) + stackTxt(p.col.stack, p.k) + '</span>';
    // its column's width: a % size box, its list Auto and the shares; the ones that can't fit are greyed, with why
    const mine = !alone && p.row.cols.every(c => c.w), b = mine ? p.row.cols.map(c => c.w) : [1];
    const blk = document.querySelector('#view .dcat[data-cat="' + CSS.escape(cat.id) + '"]'), col = blk && blk.closest('.lcol'), row = col && col.closest('.lrow');
    const folded = !alone && !!row && row.classList.contains('fold') && (!mine || foldStuck(p.ri)), cs = row ? [...row.children].filter(e => e.classList.contains('lcol')) : [], cw = cs.reduce((a, c) => a + c.getBoundingClientRect().width, 0);   // (folded: one under the other, each the row's whole width)
    const tw = alone ? '' : mine ? (folded ? '' : Math.round(b[p.ci] / b.reduce((x, y) => x + y, 0) * 1200) / 100) : 'auto';
    const mt = alone || folded ? null : minTwelfths(p.ri), ok = !!mt && mt.length === p.row.cols.length, lo = ok ? mt[p.ci] : 1, hi = ok ? 12 - mt.reduce((a, x, i) => i === p.ci ? a : a + x, 0) : alone ? 12 : 12 - (p.row.cols.length - 1);   // (only widths that leave every column at its narrowest)
    const pct = alone || folded ? 100 : mine ? Math.round(b[p.ci] / b.reduce((x, y) => x + y, 0) * 1000) / 10 : col && cw ? Math.round(col.getBoundingClientRect().width / cw * 1000) / 10 : '';   // (an Auto row: its columns without the gaps, two equal ones 50)
    const why = x => alone ? 'Alone in its row: it takes the whole width' : x === 'auto' ? folded && !mine && 'Its row is one under the other at this window size' : folded ? 'Its row is one under the other at this window size' : x < lo ? 'Too narrow for what is in it' : x > hi ? 'Leaves the columns beside it too narrow' : false;
    ph += '<div class="fld"><span>Column width</span>' + szBoxH('width', '<label class="spin"><input type="number" data-cw="1" data-lo="' + lo + '" data-hi="' + hi + '" data-now="' + pct + '" aria-label="Column width, %" value="' + (tw === 'auto' ? '' : pct) + '" placeholder="Auto" step="' + 100 / 12 + '" min="' + 100 / 12 + '" max="100"' + (alone || folded ? ' disabled' : '') + '><i>%</i>' + SPIN_UD + '</label>',
      [['auto', 'Auto'], [3, '25%'], [4, '33%'], [6, '50%'], [8, '67%'], [9, '75%']].map(([x, t]) => [x, t, why(x)]), x => String(x) === String(tw), 'Column width') + '</div>';
    if (vn === 'tiles') ph += segL('Its row', 'rowh', [[0, 'Fit'], [1, 'Fill']], (v && v.fill) || (v && v.rows && p && p.row.h) ? 1 : 0);
    // the four moves always there, off where they can't go, each with its key
    const mo = moveOptions(cat.id);
    ph += '<div class="fld"><span>Move</span><div class="seg mvseg" role="group" aria-label="Move">' + [['row', 'Own row', 'R'], ['beside', 'Beside', 'B'], ['stack', 'Stack', 'S'], ['unstack', 'Unstack', 'U']].map(m =>
      '<button class="' + (m[0] === 'beside' && mo.besideOn ? 'on' : '') + '" data-lay="move" data-v="' + m[0] + '" title="' + (m[0] === 'row' ? 'Own row' : m[0] === 'beside' ? 'Beside the one above' : m[0] === 'stack' ? 'Stack on the one at its left' : 'Unstack') + ', ' + m[2] + '" aria-keyshortcuts="' + m[2] + '"' + (m[0] === 'beside' && mo.besideOn ? ' aria-pressed="true"' : '') + (mo[m[0]] ? '' : ' disabled') + '>' + m[1] + '</button>').join('') + '</div></div>';
    psum = !p ? '' : (alone ? 'Own row' : 'Column ' + (p.ci + 1) + ' of ' + p.row.cols.length) + (alone ? '' : ', ' + (tw === 'auto' || tw === '' ? 'auto width' : Math.round(pct) + '% wide'));
  } else {
    const rows = rowsNow('grid'), p = posIn(rows, cat.id), n = rows.length ? rows[0].cols.length : 1;
    ph += segL('Table', 'table', [...Array(Math.min(3, n + 1))].map((_, i) => [i, i < n ? String(i + 1) : 'New table', i >= n && !!p && p.ci === n - 1 && p.col.stack.length === 1]), p ? p.ci : 0);   // (alone in the last table: a new one would be the same)
    psum = 'Table ' + ((p ? p.ci : 0) + 1);
  }
  h += secH('place', 'Place', psum, ph, false);
  if (vn === 'tiles')   // (a cell's own First)
    h += secH('tiles', 'Its tiles', [lk.size === 'short' ? 'Short' : 'Normal', lk.title === 'hide' ? 'title hidden' : 'title shown', catSizeSum(ids)].join(', '),
      '<div class="two">' + segL('Style', 'size', [['', 'Normal'], ['short', 'Short']], lk.size || '') + segL('Title', 'title', [['', 'Show'], ['hide', 'Hide']], lk.title || '') + '</div>' + catSizeHtml(cat, ids) +
      '<div class="btnrow lvl2"><button class="btn" data-lay="fitrow"' + (ids.length && (() => { const bk = document.querySelector('#view .blk[data-cat="' + CSS.escape(cat.id) + '"]'); return bk && colEnds(bk).cols.length; })() ? '' : ' disabled title="Nothing beside it to line up with"') + '>Level the rows</button>' +
      '<button class="btn" data-lay="lookall"' + (lookAllSame(vn, cat.id) ? ' disabled title="Every category already looks like this"' : '') + '>Apply look to all</button></div>', true);
  else if (vn === 'overview') {
    const st = lk.style || '';
    h += '<div class="fgrp"><span class="lab">Look in Overview</span><div class="looks" data-lay="style" role="group" aria-label="Look">' + LOOKS.map(([k, t, rects]) => '<button class="look' + (st === k ? ' on' : '') + '" data-v="' + k + '" aria-pressed="' + (st === k) + '"><span class="pic" aria-hidden="true">' +
      rects.map(q => '<i style="left:' + q[0] + '%;top:' + q[1] + '%;width:' + q[2] + '%;height:' + q[3] + '%"></i>').join('') + '</span>' + t + '</button>').join('') + '</div><span class="hint" data-mo="lkhint">' + LOOK_HINT[st] + '</span>' +
      '<div class="two">' + segL('Title', 'title', [['', 'Show'], ['hide', 'Hide']], lk.title || '') + '<label class="fld" data-mo="lead"><span>' + (st === '' || st === 'small' ? 'Big reading' : 'Shown first') + '</span><select data-lay="lead">' + leadOpts + '</select></label></div>' + lookAllBtn(vn, cat.id) + '</div>';
  } else h += '<div class="fgrp"><span class="lab">Look in Grid</span><label class="fld"><span>Listed first</span><select data-lay="lead">' + leadOpts + '</select></label></div>';
  h += '<div class="fgrp"><div class="btnrow"><button class="btn" data-lay="reset"' + (Object.keys(lk).length || (vn === 'tiles' && ids.some(tileSet)) ? '' : ' disabled') + '>Reset ' + V + ' look</button>' +
    '<button class="btn warn" data-lay="remove" aria-keyshortcuts="Delete">Remove category<span class="kb" aria-hidden="true">Del</span></button></div></div>';
  return h;
}
// a category's tiles' sizes: Auto when none is set (an old 'tall' tile is Auto wide), and the one share or height they
// all have (null: none set, or mixed). A share as drawn, as each tile's Width says
function catSizeState(ids) {
  const zs = ids.map(cellSize), pc = ids.map(cellPct), fAuto = zs.every(z => !z.f && z.w === 1), hAuto = zs.every(z => Math.abs(z.h - 1) < 0.01);
  return { zs, fAuto, hAuto, fAll: !fAuto && pc.every(x => x != null && Math.abs(x - pc[0]) < 0.5) ? pc[0] : null, hAll: !hAuto && zs.every(z => Math.abs(z.h - zs[0].h) < 0.01) ? zs[0].h : null };
}
// the share chips for a tile's width (off: a share too narrow here, greyed)
function pctChips(off) { return [['auto', 'Auto']].concat(PCTS.map(x => [r4(x), Math.round(x) + '%', off(x) && 'Too narrow for its readings at this window size'])); }
// Tiles: one width or height for every tile of a category (Auto: none set), and Level: its tiles a little taller or
// shorter, so its column ends level with the tallest beside it
function catSizeHtml(cat, ids) {
  if (!ids.length) return '';
  const { fAuto, fAll, hAuto, hAll } = catSizeState(ids), blk = document.querySelector('#view .blk[data-cat="' + CSS.escape(cat.id) + '"]');
  const G = blk ? tileGeo(blk.querySelector('.tg.pk > .tile')) : null, awOff = x => !!G && x < 100 - PE && (x / 100 * G.k) * G.p - G.g < G.min - 0.5;   // (a share its tiles can't be drawn at here: greyed)
  const box = (k, v, u, ph, lab) => '<label class="spin"><input type="number" data-csz="' + k + '" aria-label="' + lab + '" value="' + v + '" placeholder="' + ph + '" step="any" min="0"><i>' + u + '</i>' + SPIN_UD + '</label>';
  return '<div class="two"><div class="fld"><span>Tile width</span>' + szBoxH('aw', box('f', fAll == null ? '' : Math.round(fAll * 10) / 10, '%', fAuto ? 'Auto' : 'Mixed', 'Tile width, %'),
      pctChips(awOff), x => x === 'auto' ? fAuto : fAll != null && Math.abs(x - fAll) < 0.5, 'Tile width') + '</div>' +
    '<div class="fld"><span>Tile height</span>' + szBoxH('ah', box('h', hAll == null ? '' : fmtSz(hAll), 'x', hAuto ? 'Auto' : 'Mixed', 'Tile height'),
      [['auto', 'Auto'], [1.5, '1.5'], [2, '2']], x => x === 'auto' ? hAuto : hAll != null && Math.abs(x - hAll) < 0.01, 'Tile height') + '</div></div>';
}
// (what Its tiles says while shut: the tiles' size)
function catSizeSum(ids) {
  if (!ids.length) return 'no tiles';
  const { fAuto, hAuto, fAll, hAll } = catSizeState(ids);
  if (fAuto && hAuto) return 'auto size';
  return (fAll != null ? Math.round(fAll) + '% wide' : fAuto ? 'auto width' : 'mixed widths') + (hAuto ? '' : ', ' + (hAll != null ? fmtSz(hAll) + ' high' : 'mixed heights'));
}
function cellLayHtml(cid, c) {
  const vn = S.screen, V = VNAME[vn], cl = cellLook(cid), cat = catOf(cid), lk = cat ? catLook(cat.id) : {};
  let h = '', sum = [];
  if (vn === 'tiles') {
    // (the share it is drawn at: a row of tiles you haven't sized spreads out to fill its width, three of 25% drawn at a
    // third each; one you size is drawn as you set it. Auto: none set)
    const z = cellSize(cid), pct = cellPct(cid), off = cfOff(cid), auto = !z.f && z.w === 1;
    const num = (k, v, u, lab) => '<label class="spin"><input type="number" data-sz="' + k + '" aria-label="' + lab + '" value="' + v + '" step="any" min="0"><i>' + u + '</i>' + SPIN_UD + '</label>';
    h += '<div class="two"><div class="fld"><span>Width</span>' + szBoxH('cf', num('f', pct == null ? '' : Math.round(pct * 10) / 10, '%', 'Width, %'),
      pctChips(off), x => x === 'auto' ? auto : !auto && pct != null && Math.abs(x - pct) < 0.5, 'Width') + '</div>' +
      '<div class="fld"><span>Height</span>' + szBoxH('ch', num('h', r4(z.h), 'x', 'Height'), RQ.map(x => [x, String(x)]), x => Math.abs(x - z.h) < 0.01, 'Height') + '</div></div>';
    sum.push(auto || pct == null ? 'auto width' : Math.round(pct) + '% wide', fmtSz(z.h) + ' high');
  }
  // First (the category's lead) and New row as two toggles
  if (cat) {
    const first = idsIn(cat)[0] === cid, natural = cellsOf(cat)[0] === cid && !lk.lead, big = vn === 'overview' && lk.style !== 'list' && lk.style !== 'band', nl = !!cl.nl && !first;
    h += '<div class="seg tog" role="group" aria-label="In its category"><button data-lay="lead-me" class="' + (first ? 'on' : '') + '" aria-pressed="' + first + '"' + (first && natural ? ' disabled' : '') + '>' + (big ? 'Big reading' : 'First') + '</button>' +
      (vn === 'tiles' ? '<button data-lay="nl" class="' + (nl ? 'on' : '') + '" aria-pressed="' + nl + '"' + (first ? ' disabled' : '') + '>New row</button>' : '') + '</div>';
    if (first && !natural) sum.push(big ? 'big reading' : 'first'); else if (nl) sum.push('new row');
  }
  if (!h) return '';
  const s0 = sum.join(', ');
  return secH('place', vn === 'tiles' ? 'Size and place' : 'Place', s0 ? s0.charAt(0).toUpperCase() + s0.slice(1) : 'In order', h, vn === 'tiles');
}
function removeCat(id) {
  const c = catById(id); if (!c) return;
  mutate(() => { for (const x of c.cells) delete S.L.cells[x]; S.L.cats = S.L.cats.filter(x => x !== c); fixSel(); }, 'Removed "' + c.name + '"');
}
function applyTemplate(k) {
  preview = null; tplUsed = k;
  const v = templateView(k); if (!v) return;
  layoutChange(() => { const vv = vset(S.screen); if (!vv.rows) froze = true; vv.rows = v.rows; });
}
function layoutAct(key, v) {
  const vn = S.screen, id = selCat;
  if (key === 'arr' && v === 'own') layoutChange(() => ownRows());
  else if ((key === 'arr' && v === 'auto') || key === 'auto' || (key === 'tables' && v === 'auto')) { if (stored(vn) && stored(vn).rows) mutate(() => { delete vset(vn).rows; }, VNAME[vn] + ' is placed automatically again'); }
  else if (key === 'fill') {   // (the view's: an automatic view stays automatic)
    const t = stored(vn) || {}, on = v === 'fill', some = (t.rows || []).some(r => r.h);
    if (!some && !!t.fill === on) return;
    mutate(() => { const w = vset(vn); if (on) w.fill = true; else delete w.fill; for (const r of w.rows || []) delete r.h; });
  }
  else if (key === 'gap') mutate(() => { if (v) vset(vn).gap = v; else delete vset(vn).gap; });
  else if (key === 'tables' && stored('grid') && stored('grid').rows && +v === (stored('grid').rows[0] || { cols: [] }).cols.length) return;   // (the count already lit: nothing cut again; from Auto a count makes it yours)
  else if (key === 'tables') layoutChange(() => { const g = vset('grid'); if (!g.rows) { froze = true; g.rows = gridTables(+v); } else g.rows = [{ cols: retable(g.rows[0].cols, +v) }]; });
  else if (key === 'width') setWidth(id, v === 'auto' ? 0 : +v);
  else if (key === 'rowh') setRowHeight(id, +v);
  else if (key === 'move') moveCat(id, v);
  else if (key === 'table') layoutChange(() => {
    const t = +v, p = posIn(rowsNow(vn), id); if (!p || p.ci === t) return;   // (in that table already: an automatic view stays automatic)
    const rows = ownRows();
    vset('grid').rows = placeCat(rows, id, t >= rows[0].cols.length ? { zone: 'right', table: rows[0].cols.length - 1 } : { zone: 'into', table: t });
  });
  else if (key === 'size' || key === 'title' || key === 'style') mutate(() => setLook('cat', id, key, v));
  else if (key === 'lookall') { const ks = LOOK_ALL[vn], a = Object.assign({}, catLook(id, vn)); if (ks && catById(id)) mutate(() => { for (const c of S.L.cats) for (const k of ks) setLook('cat', c.id, k, a[k], vn); }, 'Same look for all categories'); }
  else if (key === 'reset') mutate(() => { const w = vset(vn), cat = catById(id); if (w.cat) delete w.cat[id]; if (vn === 'tiles' && w.cell && cat) for (const c of cellsOf(cat)) { const e = w.cell[c]; if (!e) continue; for (const k of TILE_KEYS) delete e[k]; if (!Object.keys(e).length) delete w.cell[c]; } });
  else if (key === 'remove') removeCat(id);
  else if (key === 'cf' || key === 'ch') { if (nudge) flushNudge(); const z = cellSize(sel); mutate(() => key === 'cf' ? (v === 'auto' ? setSize(sel, 1, z.h) : setShare(sel, +v / 100, z.h)) : z.f ? setShare(sel, z.f, +v, undefined, z.fx) : setSize(sel, z.w, +v)); }   // (Auto: no width of its own)
  else if (key === 'fitrow') fitRow(id);
  else if (key === 'lead-me') { const c = catOf(sel); if (c) mutate(() => setLook('cat', c.id, 'lead', idsIn(c)[0] === sel || cellsOf(c)[0] === sel ? '' : sel)); }   // (on again: off, its first one back)
  else if (key === 'nl') mutate(() => setLook('cell', sel, 'nl', cellLook(sel).nl ? '' : true));
  else if (key === 'nscope') { const has = cellLook(sel).name != null, any = VIEWS.some(vn => cellLook(sel, vn).name != null); if (v === 'one' && !has) { nmOnly = { cid: sel, vn: S.screen }; renderInsp(); const f = $('lvName'); if (f) f.focus(); } else if (v === 'all' && any) { nmOnly = null; mutate(() => { for (const vn of VIEWS) if (cellLook(sel, vn).name != null) setLook('cell', sel, 'name', '', vn); }); } else { if (v === 'all') nmOnly = null; renderInsp(); } }   // (Only: nothing kept until a name is typed; All views: every view's own name goes)
  else if (key === 'dec') mutate(() => { const c = S.L.cells[sel]; if (!c) return; if (v === '') delete c.dec; else c.dec = +v; });
  else if (key === 'graph') mutate(() => { const c = S.L.cells[sel]; if (c) c.graph = v === '1'; });
  else if (key === 'aw' || key === 'ah') { const cat = catById(id); if (!cat) return; if (v !== 'auto') catSizeInput(id, key === 'aw' ? 'f' : 'h', +v);
    else mutate(() => { for (const c of cellsOf(cat)) { const z = cellSize(c); if (key === 'aw') setSize(c, 1, z.h); else if (z.f) setShare(c, z.f, 1, undefined, z.fx); else setSize(c, z.w, 1); } }); }
}
// the second press of a double-click on a remove button lands on the panel drawn in its place: it does nothing there
let inspGoneAt = -1e9;
insp.addEventListener('click', e => { if (e.detail > 1 && e.target.closest && e.target.closest('#insp button, #insp .pt') && !e.target.closest('.dsel')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);   // (a redraw may have put another button there)
insp.addEventListener('click', e => { if (e.detail > 1 && performance.now() - inspGoneAt < 700) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
insp.addEventListener('click', e => {
  if (!S.edit) return;
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.tpl) { applyTemplate(b.dataset.tpl); return; }
  if (b.dataset.ocat) { selectCat(b.dataset.ocat); return; }
  const grp = b.closest('[data-lay]'), key = b.dataset.lay || (grp && grp.dataset.lay);
  if (key === 'remove') inspGoneAt = performance.now();
  if (key) layoutAct(key, b.dataset.v);
});
insp.addEventListener('change', e => {
  if (!S.edit) return;
  const t = e.target;
  if (t.dataset && t.dataset.sz && sel) { const id = sel, k = t.dataset.sz, v = parseFloat(t.value); setTimeout(() => sizeInput(id, k, v), 0); return; }
  if (t.dataset && t.dataset.csz && selCat) { const id = selCat, k = t.dataset.csz, v = parseFloat(t.value); setTimeout(() => catSizeInput(id, k, v), 0); return; }
  if (t.dataset && t.dataset.cw && selCat) { const id = selCat, v = parseFloat(t.value); setTimeout(() => { if (!isFinite(v) || v <= 0) { renderInsp(); szFlash('input[data-cw]', NaN); return; } setWidth(id, Math.max(1, Math.round(v * 12 / 100))); renderInsp(); szFlash('input[data-cw]', v); }, 0); return; }   // (its column's width typed, in twelfths of the row)
  if (t.id === 'lvName' && !t.value.trim()) { nmOnly = null; renderInsp(); return; }   // (its name typed away: the panel says All views again)
  if (t.id === 'lName') {
    const cat = selCat && catById(selCat), v = t.value.trim().slice(0, 200);
    if (cat && v && v !== cat.name) mutate(() => { cat.name = v; }); else if (cat) t.value = cat.name;
    return;
  }
  if (!selCat || !t.dataset || !t.dataset.lay) return;
  if (t.dataset.lay === 'per') mutate(() => setLook('cat', selCat, 'per', t.value ? +t.value : ''));
  if (t.dataset.lay === 'lead') mutate(() => setLook('cat', selCat, 'lead', t.value));
});
insp.addEventListener('input', e => {   // a name in this view, as it's typed (the cell's own input listener took the undo step)
  const t = e.target;
  if (t.id === 'lName' && selCat) { const cat = catById(selCat); if (cat) catNameShow(cat.id, t.value.trim() || cat.name, 'panel'); return; }   // (a category's: its header as it is typed)
  if (t.id !== 'lvName' || !sel || !S.L.cells[sel]) return;
  setLook('cell', sel, 'name', t.value.trim() ? t.value.slice(0, 200) : '');
  tidyViews(S.L); saveState(); syncSaves(); inspTitle('Cell', nameIn(sel));
  const el = document.querySelector('#view .dc[data-cid="' + sel + '"] .tn > span, #view .dc[data-cid="' + sel + '"] .nm > span, #view .dc[data-cid="' + sel + '"] .gname > span');
  if (el) { el.textContent = nameIn(sel); nameFitSoon(); }
});
insp.addEventListener('keydown', e => { if (e.target.id === 'lName' && e.key === 'Escape') { const cat = catById(selCat); if (cat) { e.target.value = cat.name; catNameShow(cat.id, cat.name); } e.target.blur(); } });
// a template shows itself while the pointer rests on it
let tplT = 0, tplUsed = null;   // (tplUsed: the one just used, not previewed again until the pointer leaves it)
insp.addEventListener('pointerdown', e => { const l = e.target.closest && e.target.closest('select'); if (l) l._ptr = true; }, true);
const listKey = e => e.altKey || /^(Arrow|Page|Home$|End$|Enter$| $|F4$)/.test(e.key || '');   // (what a list takes from the keyboard)
insp.addEventListener('keydown', e => { if (e.target.tagName === 'SELECT' && listKey(e)) e.target._ptr = false; }, true);
insp.addEventListener('focusout', e => { if (e.target.tagName === 'SELECT') e.target._ptr = false; if (inspFitLater) { inspFitLater = false; setTimeout(inspAfterFit, 0); } inspCatFlush(); });   // (reached again later with Tab: a keyboard list)
// a press in the settings while a typed name or size is still to go in: its change redraws the panel under the press
// and the browser drops the click; at the release the same control in the new panel gets it (a field: the focus)
let inspPress = null;
insp.addEventListener('pointerdown', e => {
  inspPress = null;
  const a = document.activeElement;
  if (!e.isPrimary || e.button !== 0 || !((a && a._typed && a.matches && a.matches('#lName, #insp input[data-sz], #insp input[data-csz], #insp input[data-cw]')) || inspFitLater)) return;   // (or a refit's redraw waiting for the field to be left; the main button only)
  const lb = e.target.closest && e.target.closest('label'), t = (e.target.closest && e.target.closest('button, input, select, textarea')) || (lb && lb.control);   // (a checkbox pressed on its words: its box)
  if (!t || t === a || !insp.contains(t)) return;
  const q = ctlSel(t, insp); if (q) inspPress = { el: t, q, x: e.clientX, y: e.clientY };
}, true);
document.addEventListener('pointerup', e => {
  const p = inspPress; inspPress = null;
  if (!p || e.button !== 0 || p.el.isConnected || Math.abs(e.clientX - p.x) > 6 || Math.abs(e.clientY - p.y) > 6) return;   // (still there: its own click comes)
  setTimeout(() => { const n = insp.querySelector(p.q); if (!n || n.disabled) return; if (n.matches('input:not([type=checkbox]):not([type=radio]), select, textarea')) n.focus(); else n.click(); }, 0);
}, true);
let ptrPick = false;   // (read before any handler: a redraw's focusout would clear the list's own flag first)
insp.addEventListener('change', e => { ptrPick = e.target.tagName === 'SELECT' && !!e.target._ptr; }, true);
insp.addEventListener('change', e => {   // (after the handlers above: a redraw may have put a new list in its place)
  const t = e.target; if (t.tagName !== 'SELECT' || !ptrPick) return;
  ptrPick = false; t._ptr = false; const a = document.activeElement; if (a && a.tagName === 'SELECT' && insp.contains(a)) a.blur();
});
insp.addEventListener('mouseover', e => {
  const b = e.target.closest('.tpl'); if (!b || b.disabled || (preview && preview.k === b.dataset.tpl) || (drag && drag.started) || rs || dragPt) return;   // (none under a drag)
  if (b.dataset.tpl === tplUsed) { if (!e.relatedTarget || b.contains(e.relatedTarget)) return; tplUsed = null; }   // (the one just used, redrawn under the pointer: not again until it is entered again)
  clearTimeout(tplT);
  tplT = setTimeout(() => { if (!b.isConnected || (drag && drag.started) || rs || dragPt) return; const v = templateView(b.dataset.tpl); if (!v) return; preview = { vn: S.screen, view: v, k: b.dataset.tpl }; flipNext = true; renderView(false); }, 180);   // (gliding into it and back)
});
insp.addEventListener('mouseout', e => {
  const b = e.target.closest('.tpl'); if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
  clearTimeout(tplT); tplUsed = null;
  // (onto the next template: it takes over from this preview, no stop at the real view between them)
  const nx = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tpl'); if (nx && !nx.disabled) return;   // (a disabled one has no preview: the view as it is)
  if (preview) { preview = null; flipNext = true; renderView(false); }
});

