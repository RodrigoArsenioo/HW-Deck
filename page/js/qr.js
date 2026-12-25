// ---------- a QR code (the phone's link): bytes, error correction M, versions 1 to 10 (up to 213 bytes); an array of rows of
// true (dark). force: a mask of your own, for the test ----------
const QR = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], ALL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  function divisor(n) { const r = Array(n - 1).fill(0).concat(1); let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
  const rest = (d, div) => { const r = div.map(() => 0); for (const b of d) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  return (text, force) => {
    const bytes = [...new TextEncoder().encode(text)]; let v = 1; const room = k => ALL[k] - ECC[k] * BLK[k], len = k => k < 10 ? 8 : 16;
    while (v <= 10 && 4 + len(v) + bytes.length * 8 > room(v) * 8) v++; if (v > 10) return null;
    const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
    put(4, 4); put(bytes.length, len(v)); for (const b of bytes) put(b, 8); put(0, Math.min(4, room(v) * 8 - bits.length)); put(0, (8 - bits.length % 8) % 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xec; data.length < room(v); p ^= 0xec ^ 0x11) data.push(p);
    // its blocks, each with its own correction, dealt out in turns
    const nb = BLK[v], short = nb - ALL[v] % nb, sl = Math.floor(ALL[v] / nb), div = divisor(ECC[v]), bl = []; let k = 0;
    for (let i = 0; i < nb; i++) { const d = data.slice(k, k += sl - ECC[v] + (i < short ? 0 : 1)); bl.push([d, rest(d, div)]); }
    const all = []; for (let i = 0; i <= sl - ECC[v]; i++) for (const b of bl) if (i < b[0].length) all.push(b[0][i]); for (let i = 0; i < ECC[v]; i++) for (const b of bl) all.push(b[1][i]);
    const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fix = m.map(r => r.slice()), set = (x, y, d) => { m[y][x] = !!d; fix[y][x] = true; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); }
    const al = v === 1 ? [] : v < 7 ? [6, n - 7] : [6, (n - 1) / 2, n - 7];
    al.forEach((x, i) => al.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    const format = q => { let r = q; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = (q << 10 | r) ^ 0x5412, g = i => (b >>> i) & 1;   // (M's own two bits are 00)
      for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); };
    format(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const d = (b >>> i) & 1, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, d); set(c, a, d); } }
    let i = 0; for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let t = 0; t < n; t++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - t : t; if (!fix[y][x] && i < all.length * 8) { m[y][x] = !!((all[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }
    const flip = q => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fix[y][x] && MASK[q](x, y) === 0) m[y][x] = !m[y][x]; };
    const bad = () => {   // (the standard's four counts: long runs, 2 x 2 blocks, shapes like a corner's, dark against light)
      let s = 0, dark = 0; const lines = m.concat(m.map((_, x) => m.map(r => r[x])));
      for (const l of lines) { const t = l.map(Number).join(''); for (const r of t.match(/0{5,}|1{5,}/g) || []) s += r.length - 2; for (let a = 0; a + 11 <= n; a++) { const w = t.substr(a, 11); if (w === '10111010000' || w === '00001011101') s += 40; } }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) s += 3; }
      return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    };
    let best = force, low = Infinity; if (best == null) for (let q = 0; q < 8; q++) { flip(q); format(q); const s = bad(); if (s < low) { low = s; best = q; } flip(q); }
    flip(best); format(best); return m;
  };
})();
