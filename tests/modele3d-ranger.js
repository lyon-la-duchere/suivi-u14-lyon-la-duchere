// Range le corps 3D pour qu’il pèse le moins possible (utilisé par modele3d.js ; lu par « build » dans corps3d.js).
// On avance de triangle en triangle par leurs bords : un point nouveau se devine à partir du triangle voisin, seul l’écart est écrit.
// Entrée : pos (3 par point), dir (3), ombre (1), bord (0 ou 1) ; tri (3 par triangle), zone (1), trois (3 muscles).
window.rangerCorps = ({ pos, dir, ombre, bord, tri, zone, trois }) => {
  const T = zone.length, P = ombre.length;
  const out = { t: [], x: [], y: [], z: [], d: [], o: [], b: [], q: [], m: [] };
  const done = new Uint8Array(T), rank = new Int32Array(P).fill(-1), edges = new Map();
  const key = (a, b) => a * 65536 + b, zig = (v) => (v < 0 ? -2 * v - 1 : 2 * v);
  for (let t = 0; t < T; t += 1) for (let i = 0; i < 3; i += 1) { const k = key(tri[t * 3 + i], tri[t * 3 + (i + 1) % 3]); if (!edges.has(k)) edges.set(k, []); edges.get(k).push(t); }
  let count = 0;
  const point = (p, a, b, c) => { // a, b : bord commun ; c : troisième point du triangle voisin
    if (rank[p] >= 0) { out.t.push(count - rank[p] + 1); return; }
    out.t.push(0);
    rank[p] = count; count += 1;
    [out.x, out.y, out.z].forEach((list, i) => list.push(zig(pos[p * 3 + i] - (a < 0 ? 0 : pos[a * 3 + i] + pos[b * 3 + i] - pos[c * 3 + i]))));
    for (let i = 0; i < 3; i += 1) out.d.push(zig(dir[p * 3 + i] - (a < 0 ? 0 : (dir[a * 3 + i] + dir[b * 3 + i]) >> 1)));
    out.o.push(zig(ombre[p] - (a < 0 ? 0 : (ombre[a] + ombre[b]) >> 1)));
    out.b.push(bord[p]);
  };
  const side = (t, from) => {
    out.q.push(from >= 0 && zone[from] === zone[t] ? 0 : zone[t] + 1);
    const sort = (n) => [...trois.slice(n * 3, n * 3 + 3)].sort((a, b) => a - b), mine = sort(t), near = from >= 0 ? sort(from) : [];
    mine.forEach((id, i) => out.m.push(near[i] === id ? 0 : id + 1));
  };
  const gates = [];
  for (let first = 0; first < T; first += 1) {
    if (done[first]) continue;
    done[first] = 1;
    const [a, b, c] = tri.slice(first * 3, first * 3 + 3);
    [a, b, c].forEach((p) => point(p, -1));
    side(first, -1);
    gates.push([b, a, c, first], [c, b, a, first], [a, c, b, first]);
    while (gates.length) {
      const [u, v, w, from] = gates.pop();
      const t = (edges.get(key(u, v)) || []).find((k) => !done[k]);
      if (t === undefined) { out.t.push(1); continue; }
      done[t] = 1;
      const at = [0, 1, 2].find((i) => tri[t * 3 + i] === u && tri[t * 3 + (i + 1) % 3] === v), p = tri[t * 3 + (at + 2) % 3];
      point(p, u, v, w);
      side(t, from);
      gates.push([p, v, u, t], [u, p, v, t]);
    }
  }
  // Un nombre = une lettre ; au-delà de 20000, deux lettres après un repère.
  const text = (list) => JSON.stringify(list.map((v) => (v < 20000 ? String.fromCharCode(v + 35) : String.fromCharCode(20035, (v >> 12) + 35, (v & 4095) + 35))).join('')).replace(/[\u2028\u2029\u007f-\u009f\u00ad]/g, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return `{ ${Object.entries(out).map(([name, list]) => `${name}: ${text(list)}`).join(', ')} }`;
};
