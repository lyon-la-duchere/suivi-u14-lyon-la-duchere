// QR codes (affichage du questionnaire au vestiaire). Texte simple, correction d'erreur « M », versions 1 à 10 (213 caractères au plus).
// Chargé seulement quand le staff affiche un QR code : window.SuiviQr.svg(texte).
window.SuiviQr = (() => {
  // Version : [octets de correction par bloc, [nombre de blocs, octets de données], …]
  const BLOCKS = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const EXP = [];
  const LOG = [];
  for (let i = 0, x = 1; i < 255; i += 1) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
  const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
  // Octets de correction (Reed-Solomon) d'un bloc.
  function correction(data, count) {
    let poly = [1];
    for (let i = 0; i < count; i += 1) poly = [...poly, 0].map((value, index) => value ^ times(index ? poly[index - 1] : 0, EXP[i]));
    const rest = [...data, ...Array(count).fill(0)];
    data.forEach((_, index) => { const lead = rest[index]; poly.forEach((value, at) => { rest[index + at] ^= times(value, lead); }); });
    return rest.slice(data.length);
  }
  const sizeOf = (version) => BLOCKS[version].slice(1).reduce((sum, [count, size]) => sum + count * size, 0);
  function codewords(bytes, version) {
    const bits = [];
    const push = (value, length) => { for (let i = length - 1; i >= 0; i -= 1) bits.push((value >> i) & 1); };
    push(4, 4);
    push(bytes.length, version < 10 ? 8 : 16);
    bytes.forEach((byte) => push(byte, 8));
    const total = sizeOf(version);
    push(0, Math.min(4, total * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = Array.from({ length: bits.length / 8 }, (_, index) => parseInt(bits.slice(index * 8, index * 8 + 8).join(''), 2));
    for (let pad = 0xec; data.length < total; pad ^= 0xec ^ 0x11) data.push(pad);
    const [ecSize, ...groups] = BLOCKS[version];
    const blocks = groups.flatMap(([count, size]) => Array(count).fill(size)).map((size) => data.splice(0, size));
    const checks = blocks.map((block) => correction(block, ecSize));
    const mix = (lists) => Array.from({ length: Math.max(...lists.map((list) => list.length)) }, (_, index) => lists.map((list) => list[index]).filter((value) => value !== undefined)).flat();
    return [...mix(blocks), ...mix(checks)];
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  // Lisibilité : longues lignes, carrés 2 × 2, faux repères, déséquilibre noir/blanc. Le masque au plus petit total est gardé.
  function penalty(grid) {
    const size = grid.length;
    let score = 0;
    const lines = [...grid, ...grid.map((_, x) => grid.map((row) => row[x]))].map((line) => line.map(Number).join(''));
    lines.forEach((line) => {
      (line.match(/0{5,}|1{5,}/g) || []).forEach((run) => { score += run.length - 2; });
      for (let i = 0; i <= size - 11; i += 1) if (['10111010000', '00001011101'].includes(line.slice(i, i + 11))) score += 40;
    });
    for (let y = 1; y < size; y += 1) for (let x = 1; x < size; x += 1) if (grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y - 1][x - 1]) score += 3;
    const dark = grid.flat().filter(Boolean).length / (size * size);
    return score + Math.floor(Math.abs(dark * 100 - 50) / 5) * 10;
  }
  function matrix(text) {
    const bytes = [...new TextEncoder().encode(text)];
    const version = BLOCKS.findIndex((_, index) => index && bytes.length + (index < 10 ? 2 : 3) <= sizeOf(index));
    if (version < 1) throw new Error('Texte trop long pour un QR code.');
    const size = version * 4 + 17;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => Array(size).fill(false));
    const set = (x, y, dark) => { if (x < 0 || y < 0 || x >= size || y >= size) return; grid[y][x] = !!dark; fixed[y][x] = true; };
    for (let i = 0; i < size; i += 1) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy += 1) for (let dx = -4; dx <= 4; dx += 1) { const ring = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, ring !== 2 && ring !== 4); } });
    const spots = ALIGN[version];
    const last = spots.length - 1;
    spots.forEach((cx, i) => spots.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const check = (value, poly, length) => { let rest = value; for (let i = 0; i < length; i += 1) rest = (rest << 1) ^ ((rest >>> (length - 1)) * poly); return (value << length) | rest; };
    const format = (mask) => {
      const bits = check(mask, 0x537, 10) ^ 0x5412;
      const bit = (i) => (bits >>> i) & 1;
      for (let i = 0; i <= 5; i += 1) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i += 1) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i += 1) set(8, size - 15 + i, bit(i));
      set(8, size - 8, 1);
    };
    format(0);
    if (version >= 7) { const bits = check(version, 0x1f25, 12); for (let i = 0; i < 18; i += 1) { const a = size - 11 + (i % 3); const b = Math.floor(i / 3); set(a, b, (bits >>> i) & 1); set(b, a, (bits >>> i) & 1); } }
    const stream = codewords(bytes, version);
    let at = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step += 1) for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
        if (!fixed[y][x] && at < stream.length * 8) { grid[y][x] = !!((stream[at >> 3] >>> (7 - (at & 7))) & 1); at += 1; }
      }
    }
    const flip = (mask) => grid.forEach((row, y) => row.forEach((_, x) => { if (!fixed[y][x] && MASKS[mask](x, y) === 0) row[x] = !row[x]; }));
    const scores = MASKS.map((_, mask) => { flip(mask); format(mask); const score = penalty(grid); flip(mask); return score; });
    const best = scores.indexOf(Math.min(...scores));
    flip(best);
    format(best);
    return grid;
  }
  // Marge blanche de 4 cases : obligatoire pour que les téléphones le lisent.
  function svg(text) {
    const grid = matrix(text);
    const full = grid.length + 8;
    const path = grid.map((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
    return `<svg class="qr" viewBox="0 0 ${full} ${full}" role="img" aria-label="QR code" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${full}v${full}H0z"/><path fill="#000" d="${path}"/></svg>`;
  }
  return { svg, matrix, correction };
})();
