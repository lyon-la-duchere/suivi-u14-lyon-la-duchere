// Fabrique le corps en 3D (à lancer seulement pour changer sa forme, ses zones ou ses muscles ; pas utilisé par l’appli).
// Corps de base : MakeHuman, libre de droits (CC0). Mettre dans tests/makehuman/ les fichiers base.obj (data/3dobjs) et les
// quatre .target nommés plus bas (data/targets/macrodetails), pris sur https://github.com/makehumancommunity/makehuman
// Ouvrir ensuite tests/modele3d.html (quelques secondes de calcul) : la page affiche le contenu de corps3d-modele.js.
// Repères en cm : x > 0 à gauche du joueur (l’autre côté est en miroir), y vers le haut, z > 0 devant.
(async () => {
  // Muscles, tendons et os dessinés : [m muscle, t tendon ou ligament, o os ; endroit ; structure ; de ; à ; demi-largeur ; forme].
  // Forme d’un muscle : 0 fuseau, 1 éventail, 2 fibres en plume, 3 abdominaux, 4 large.
  const PIECES = [
    ['m', 'le milieu de la cuisse', 'Droit fémoral', [9.8, 81.3, 11.2], [11.7, 56.5, 9.2], 4.1],
    ['m', 'le devant de la cuisse, côté extérieur', 'Vaste latéral', [16.2, 77.6, 6.7], [15.4, 52.8, 7], 5],
    ['m', 'le bas de la cuisse, côté intérieur', 'Vaste médial', [7.9, 69.3, 10.7], [9.3, 51.9, 6.9], 3.9],
    ['m', 'l’intérieur de la cuisse', 'Adducteurs', [3.8, 78.5, 6.6], [7.7, 60.2, 3.9], 4.5],
    ['m', 'la bande qui traverse la cuisse', 'Couturier', [12.9, 89.9, 9.8], [6.4, 65.7, 7.5], 1.6],
    ['m', 'le haut de la hanche, sur le côté', 'Tenseur du fascia lata', [16.4, 89.9, 6.6], [17.1, 76.7, 5.9], 3],
    ['m', 'le pli de l’aine', 'Psoas-iliaque', [7.2, 86.4, 10], [6.6, 79.4, 10.9], 3],
    ['t', 'près du pubis', 'Tendon des adducteurs', [2.1, 82.2, 8.4], [4.1, 76.7, 8.5], 1.3],
    ['o', 'la pointe de l’os du bassin', 'Épine iliaque haute (EIAS)', [13.4, 97, 9.8], [13.4, 96.9, 9.8], 1.9],
    ['o', 'le côté de la hanche', 'Grand trochanter', [17.4, 81.3, 3.2], [17.4, 81.2, 3.1], 2.5],
    ['t', 'la bande sur le côté de la cuisse', 'Bandelette ilio-tibiale', [17.5, 76.7, 3.2], [17.9, 48.2, 2.2], 1.6],
    ['t', 'juste au-dessus de la rotule', 'Tendon du quadriceps', [11.8, 56.5, 8.7], [12.8, 51.6, 8.5], 2.1],
    ['o', 'sur la rotule', 'Syndrome rotulien', [13.2, 49.7, 8.5], [13.3, 49.3, 8.4], 2.5],
    ['t', 'juste sous la rotule', 'Tendon rotulien', [13.8, 47.1, 7.6], [15.4, 43.9, 7.1], 1.3],
    ['o', 'la bosse de l’os, sous le genou', 'Osgood-Schlatter', [15.8, 42.2, 7.1], [16, 41.4, 7.1], 1.6],
    ['t', 'le côté intérieur du genou', 'Ligament latéral interne', [8.3, 51.9, 3.7], [11, 43.4, 2.2], 1.5],
    ['t', 'le côté extérieur du genou', 'Ligament latéral externe', [17.1, 51.5, 2.7], [20, 43.4, 0.3], 1.3],
    ['t', 'l’intérieur, un peu sous le genou', 'Patte d’oie', [12.2, 42.9, 5], [14.4, 38.7, 5.1], 1.6],
    ['m', 'le creux derrière le genou', 'Poplité', [13.1, 50.1, -2.1], [14.3, 46, -3.5], 2.5],
    ['t', 'derrière le genou, côté intérieur', 'Bas des ischios', [9.2, 56.5, 0.1], [11.1, 45.5, -2], 1.3],
    ['t', 'derrière le genou, côté extérieur', 'Bas des ischios', [14.3, 56.5, 0.1], [18.2, 45.5, -1.8], 1.3],
    ['m', 'l’arrière de la cuisse, côté extérieur', 'Biceps fémoral', [12.4, 76.7, -3.2], [14.6, 54.7, -0.6], 4],
    ['m', 'l’arrière de la cuisse, côté intérieur', 'Semi-tendineux', [8.4, 76.7, -3.2], [9.4, 54.7, -0.6], 3.9],
    ['t', 'tout en haut de la cuisse, sous la fesse', 'Haut des ischios', [8.5, 78.5, -5.2], [9.2, 76.2, -4.2], 2.1],
    ['m', 'la fesse', 'Grand fessier', [4.6, 91.1, -7.1], [13.7, 80.3, -4.3], 7.1],
    ['m', 'le haut de la fesse, sur le côté', 'Moyen fessier', [10.5, 98, -1.2], [15.5, 85.2, 1.5], 4.6],
    ['o', 'le devant de l’os', 'Tibia', [16.4, 39.7, 6.4], [18.8, 11.2, 4.8], 1.3],
    ['o', 'le bord intérieur de l’os', 'Périostite tibiale', [14.7, 37.6, 3.9], [17.8, 11.2, 3.1], 1.2],
    ['m', 'le muscle à côté de l’os', 'Tibial antérieur', [18.2, 40.8, 4.9], [19.7, 17.5, 3.5], 2.3],
    ['t', 'le devant de la cheville', 'Tibial antérieur (tendon)', [19.2, 18.6, 0.8], [18.6, 6.2, 6.4], 1],
    ['m', 'le côté extérieur de la jambe', 'Fibulaires (péroniers)', [20.4, 41.8, 0.8], [21.6, 14.4, 1.1], 2.4],
    ['m', 'le mollet, côté intérieur', 'Jumeau interne', [12.7, 45, -4.1], [15.3, 26, -4.5], 3.8],
    ['m', 'le mollet, côté extérieur', 'Jumeau externe', [17.5, 45, -4.1], [19.7, 28.1, -4.3], 3.6],
    ['m', 'le bas du mollet', 'Soléaire', [17.2, 31.3, -4], [19.1, 14.4, -2], 3.6],
    ['t', 'derrière la cheville, en haut du talon', 'Tendon d’Achille', [18.4, 21.8, -1.9], [19.2, 5.8, -4], 1.5],
    ['o', 'la boule de la cheville, côté extérieur', 'Malléole externe', [22, 7.4, 1.5], [22, 7.1, 1.4], 1.6],
    ['o', 'la boule de la cheville, côté intérieur', 'Malléole interne', [16.6, 8.5, 2.6], [16.6, 8, 2.6], 1.6],
    ['t', 'juste devant la boule, côté extérieur', 'Ligament externe avant (LTFA)', [21.9, 6.2, 3.8], [22.6, 4.5, 6.2], 0.9],
    ['t', 'juste sous la boule, côté extérieur', 'Ligament externe milieu (LCF)', [22.1, 5.2, 1.1], [21.5, 3.2, 0.1], 0.9],
    ['t', 'derrière la boule, côté extérieur', 'Fibulaires (tendon)', [21.5, 12.3, -0.5], [21.9, 5.4, -0.9], 0.9],
    ['t', 'juste sous la boule, côté intérieur', 'Ligament interne (deltoïde)', [16.5, 5.9, 2.7], [15.6, 4.2, 2.6], 1.3],
    ['t', 'derrière la boule, côté intérieur', 'Tibial postérieur', [17, 12.3, -0.5], [16.4, 5.4, -0.7], 0.9],
    ['o', 'l’arrière du talon', 'Maladie de Sever', [19, 4.2, -4.6], [18.2, 2.5, -4.5], 2.2],
    ['o', 'sous le talon', 'Talon (calcanéum)', [18.3, 0, -1.8], [18.3, 0, -1.4], 2.3],
    ['t', 'la plante du pied', 'Aponévrose plantaire', [18.2, 0.5, 1.5], [18.8, 0.2, 10.2], 2.6],
    ['t', 'le dessus du pied', 'Extenseurs des orteils', [19.3, 5.4, 7.1], [19.4, 3.2, 13.1], 2.4],
    ['o', 'le bord extérieur du pied', 'Base du 5e métatarsien', [23.3, 2, 5.9], [23.5, 2, 10.2], 1.4],
    ['o', 'le bord intérieur du pied', 'Os naviculaire', [15.3, 3.4, 4.7], [15.1, 3.2, 5.6], 1.4],
    ['o', 'les orteils', 'Orteils', [16.4, 1.6, 18.9], [22.8, 1.4, 16.6], 1.7],
    ['m', 'la poitrine', 'Grand pectoral', [4.3, 127, 10.7], [10.4, 128.9, 6.9], 6.9],
    ['m', 'le milieu du ventre', 'Grand droit (abdominaux)', [2.8, 116.3, 11.7], [2.7, 86.4, 10.6], 3.7],
    ['m', 'le côté du ventre', 'Obliques', [9.4, 112, 6.1], [11.6, 99, 7.8], 5.4],
    ['m', 'les côtes, sur le côté', 'Dentelé, intercostaux', [12.4, 120.6, 3.6], [10.8, 112, 4.5], 3.2],
    ['t', 'le bas du ventre, au-dessus du pubis', 'Pubalgie', [1, 85.2, 10.1], [1.1, 82.7, 9.9], 1.5],
    ['o', 'le milieu de la poitrine', 'Sternum', [0, 133.7, 5.5], [0, 118.4, 12], 1.3],
    ['o', 'l’os devant, en haut', 'Clavicule', [2.2, 136.1, 4.5], [12.2, 137.5, 2.8], 1.2],
    ['m', 'entre le cou et l’épaule', 'Trapèze', [1.5, 143.5, -1], [10.8, 137.5, -1.8], 3.7],
    ['m', 'le haut du dos, au milieu', 'Trapèze, rhomboïdes', [2.3, 135.6, -8.9], [2.5, 117.4, -8], 3.9],
    ['m', 'sur l’omoplate', 'Coiffe des rotateurs', [7.1, 129.8, -9.8], [13.5, 130.3, -6.3], 5.2],
    ['m', 'le côté du dos', 'Grand dorsal', [10.5, 118.4, -5.7], [6.7, 102, -3.9], 6],
    ['o', 'la colonne', 'Colonne vertébrale', [0, 139.5, -4.4], [0, 91.1, -6], 1],
    ['m', 'à côté de la colonne, en bas', 'Muscles lombaires', [3.3, 111, -6], [3.4, 98.5, -6.5], 2.7],
    ['t', 'au-dessus de la fesse', 'Sacro-iliaque', [3.6, 97, -7], [3.4, 95, -7.5], 2.2],
    ['o', 'le haut de l’os du bassin', 'Crête iliaque', [13.9, 98.5, 6.2], [12.7, 98.5, -0.4], 1.5],
    ['m', 'le côté du cou', 'Sterno-cléido-mastoïdien', [1.4, 137.5, 5.4], [5.3, 148.1, 3.6], 1.6],
    ['m', 'la nuque', 'Muscles du cou', [1.9, 148.4, -2.3], [1.4, 142, -2.4], 2.8],
    ['m', 'le côté de l’épaule', 'Deltoïde', [15.7, 135.3, 2], [24.7, 124.4, 2.3], 6.7],
    ['m', 'le devant du bras', 'Biceps', [21.6, 128.4, 6], [31.4, 115.7, 5.6], 2.8],
    ['m', 'l’arrière du bras', 'Triceps', [22.6, 128.7, -1.7], [31.6, 115.7, -1.5], 3.2],
    ['o', 'la pointe du coude', 'Olécrane', [33.7, 113.8, -1.9], [35.1, 111.5, -0.9], 1.5],
    ['t', 'le côté extérieur du coude', 'Coude, côté externe', [36.4, 115, 1.5], [36.8, 114.3, 2.4], 1.5],
    ['t', 'le côté intérieur du coude', 'Coude, côté interne', [31.3, 112.2, 1.3], [32.2, 111.3, 2.2], 1.5],
    ['m', 'l’avant-bras, devant', 'Fléchisseurs', [34, 112.4, 7], [43.4, 103.6, 19.2], 3],
    ['m', 'l’avant-bras, derrière', 'Extenseurs', [38.4, 111.4, 3.3], [46.7, 102.7, 16.2], 3],
    ['o', 'le poignet', 'Poignet', [46.3, 101.5, 19.5], [46.6, 100.7, 20.3], 3],
    ['t', 'la main', 'Main', [47.8, 98.3, 23.2], [48.6, 96.4, 25.5], 3.7],
    ['o', 'les doigts', 'Doigts', [50.1, 93.9, 28.3], [52.2, 88.7, 34.1], 3.9],
    ['o', 'le front', 'Contusion, commotion', [0, 160.6, 13.8], [0, 159.6, 14.4], 5.4],
    ['o', 'la tempe', 'Contusion, commotion', [6.6, 157.2, 7.8], [7.4, 155.3, 7.4], 3],
    ['o', 'le nez', 'Fracture du nez', [0, 153.3, 14.7], [0, 151.4, 15.5], 1.5],
    ['o', 'la mâchoire', 'Mâchoire', [0, 145.1, 12], [4.8, 147.9, 7.3], 2.4],
    ['o', 'l’arrière du crâne', 'Commotion', [0, 161.1, -3.3], [0, 155.3, -3.9], 8.6],
  ];
  const SHAPE = { 'Grand pectoral': 1, 'Grand dorsal': 1, 'Moyen fessier': 1, 'Droit fémoral': 2, 'Tibial antérieur': 2, 'Jumeau interne': 2, 'Jumeau externe': 2, 'Deltoïde': 2, 'Grand droit (abdominaux)': 3, 'Obliques': 4, 'Dentelé, intercostaux': 4, 'Grand fessier': 4, 'Trapèze, rhomboïdes': 4 };

  const fabrique = async ({ muscle = 0.95, raw = false, sharp = 0.6, lines = 1 } = {}) => {
  const text = (f) => fetch(`makehuman/${f}`).then((r) => r.text());
  const [obj, ...targets] = await Promise.all(['base.obj', 'caucasian-male-young.target', 'african-male-young.target', 'asian-male-young.target', 'universal-male-young-maxmuscle-averageweight.target'].map(text));
  const V = [], faces = [], joints = {}; let g = '';
  for (const l of obj.split('\n')) { const w = l.trim().split(/\s+/);
    if (w[0] === 'v') V.push([+w[1], +w[2], +w[3]]); else if (w[0] === 'g') g = w[1];
    else if (w[0] === 'f') { const f = w.slice(1).map((x) => parseInt(x, 10) - 1); if (g === 'body') faces.push(f); else if (/^joint/.test(g)) (joints[g.slice(6)] ??= new Set()), f.forEach((i) => joints[g.slice(6)].add(i)); } }
  targets.forEach((t, k) => { const w = k < 3 ? 1 / 3 : muscle; for (const l of t.split('\n')) { if (!l || l[0] === '#') continue; const [i, x, y, z] = l.trim().split(/\s+/).map(Number); V[i][0] += x * w; V[i][1] += y * w; V[i][2] += z * w; } });
  const used = [...new Set(faces.flat())], remap = new Map(used.map((v, i) => [v, i]));
  let lo = 1e9, hi = -1e9; used.forEach((i) => { lo = Math.min(lo, V[i][1]); hi = Math.max(hi, V[i][1]); });
  const s = 165 / (hi - lo), fix = ([x, y, z]) => [x * s, (y - lo) * s, z * s];
  const J = {}; for (const k in joints) { const a = [...joints[k]]; J[k] = fix([0, 1, 2].map((c) => a.reduce((t, i) => t + V[i][c], 0) / a.length)); }
  let P = used.map((i) => fix(V[i])), F = faces.map((f) => { const q = f.map((i) => remap.get(i)); return q[3] === q[0] ? q.slice(0, 3) : q; });
  if (raw) return { P, F, J };
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const around = (n, F) => { const s = Array.from({ length: n }, () => new Set()); F.forEach((f) => f.forEach((a, i) => { const b = f[(i + 1) % f.length]; s[a].add(b); s[b].add(a); })); return s.map((x) => [...x]); };
  const smooth = (P, near, weight, times) => { let Q = P; for (let k = 0; k < times; k++) Q = Q.map((p, i) => { const w = weight ? weight[i] : 1; if (!w) return p; const m = [0, 0, 0]; near[i].forEach((j) => { m[0] += Q[j][0]; m[1] += Q[j][1]; m[2] += Q[j][2]; }); return mix(p, m.map((x) => x / near[i].length), 0.5 * w); }); return Q; };
  const normals = (P, F) => { const n = P.map(() => [0, 0, 0]); F.forEach((f) => { const A = P[f[0]], B = P[f[1]], C = P[f[2]], D = P[f[3] ?? f[0]], u = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], v = f.length > 3 ? [D[0] - B[0], D[1] - B[1], D[2] - B[2]] : [A[0] - B[0], A[1] - B[1], A[2] - B[2]], w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; f.forEach((i) => { n[i][0] += w[0]; n[i][1] += w[1]; n[i][2] += w[2]; }); }); return n.map((x) => { const l = Math.hypot(...x) || 1; return x.map((y) => y / l); }); };

  // Visage simplifié : la peau suit une enveloppe lissée de la tête (ni yeux ni bouche).
  const O = [0, 154, 4.5], NU = 72, NV = 36, polar = (p) => { const d = p.map((x, i) => x - O[i]), r = Math.hypot(...d); return [Math.atan2(d[0], d[2]), Math.asin(Math.max(-1, Math.min(1, d[1] / r))), r]; };
  const face = (p) => ramp(5.5, 9, p[2]) * ramp(143.6, 146.6, p[1]);
  let grid = new Float32Array(NU * NV); const cell = (u, v) => (((Math.round(u) % NU) + NU) % NU) + NU * Math.min(NV - 1, Math.max(0, Math.round(v)));
  const uv = ([a, b]) => [(a / Math.PI + 1) / 2 * NU, (b / Math.PI + 0.5) * (NV - 1)];
  F.forEach((f) => { const q = f.map((i) => P[i]); if (q.some((p) => p[1] < 141 || Math.abs(p[0]) > 7.6 || (Math.abs(p[0]) > 6.4 && p[2] < 5))) return; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const p = mix(mix(q[0], q[1], a / 4), mix(q[3] ?? q[2], q[2], a / 4), b / 4), t = polar(p), c = cell(...uv(t)); grid[c] = Math.max(grid[c], t[2]); } });
  const blur = (g, keep) => g.map((_, c) => { const u = c % NU, v = (c - u) / NU; let s = 0, w = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = g[cell(u + a, v + b)], k = (2 - Math.abs(a)) * (2 - Math.abs(b)); if (x) { s += x * k; w += k; } } return keep && g[c] ? g[c] : w ? s / w : 0; });
  for (let k = 0; k < 20; k++) grid = blur(grid, true); for (let k = 0; k < 5; k++) grid = blur(grid);
  const radius = (t) => { const [u, v] = uv(t), a = Math.floor(u), b = Math.floor(v), x = u - a, y = v - b; return (grid[cell(a, b)] * (1 - x) + grid[cell(a + 1, b)] * x) * (1 - y) + (grid[cell(a, b + 1)] * (1 - x) + grid[cell(a + 1, b + 1)] * x) * y; };
  const onHead = (p) => { const t = polar(p), k = radius(t) / t[2]; return p.map((x, i) => O[i] + (x - O[i]) * k); };
  const headNormal = (p) => { const t = polar(p), at = (a, b) => { const r = radius([a, b]); return [r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a)]; }, e = 0.06, [a, b] = [at(t[0] + e, t[1]), at(t[0] - e, t[1])], [c, d] = [at(t[0], t[1] + e), at(t[0], t[1] - e)], u = a.map((x, i) => x - b[i]), v = c.map((x, i) => x - d[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
  const mask0 = P.map(face); P = P.map((p, i) => mask0[i] ? mix(p, onHead(p), mask0[i]) : p);

  // Reliefs des muscles accentués (sauf tête, mains et pieds).
  let near = around(P.length, F); const arm = (p) => Math.abs(p[0]) > 24;
  const relief = P.map((p) => (arm(p) ? 1 - ramp(38, 44, Math.abs(p[0])) : ramp(9, 14, p[1]) * (1 - ramp(136, 142, p[1]))) * ramp(3, 11, Math.hypot(p[0], (p[1] - 80) * 0.9)));
  // Poitrine et bassin : lissés, corps neutre.
  const plain = P.map((p) => Math.max(1 - ramp(2.6, 4, Math.hypot(Math.abs(p[0]) - 7.7, p[1] - 124.5)), 0.6 * (1 - ramp(2, 8, Math.hypot(p[0], (p[1] - 82) * 0.8)))) * (p[2] > 0 ? 1 : 0));
  P = smooth(P, near, plain, 9);
  const soft = smooth(P, near, null, 14); P = P.map((p, i) => mix(p, p.map((x, k) => 2 * x - soft[i][k]), sharp * relief[i]));

  // Une subdivision (Catmull-Clark) pour une peau lisse.
  const n0 = P.length, fp = F.map((f) => [0, 1, 2].map((k) => f.reduce((t, i) => t + P[i][k], 0) / f.length)), edges = new Map(), key = (a, b) => (a < b ? a * 1e5 + b : b * 1e5 + a);
  F.forEach((f, t) => f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = key(a, b); if (!edges.has(k)) edges.set(k, { a, b, f: [] }); edges.get(k).f.push(t); }));
  const Q = [], vf = P.map(() => []), ve = P.map(() => []), border = new Set(); F.forEach((f, t) => f.forEach((i) => vf[i].push(t)));
  let at = n0 + F.length; const E = []; edges.forEach((e) => { e.id = at++; const m = mix(P[e.a], P[e.b], 0.5); E.push(e.f.length > 1 ? mix(m, mix(fp[e.f[0]], fp[e.f[1]], 0.5), 0.5) : m); ve[e.a].push(m); ve[e.b].push(m); if (e.f.length < 2) { border.add(e.a); border.add(e.b); } });
  P.forEach((p, i) => { const n = vf[i].length; if (border.has(i)) { Q.push(p); return; } const mean = (l) => [0, 1, 2].map((k) => l.reduce((t, x) => t + x[k], 0) / l.length), a = mean(vf[i].map((t) => fp[t])), b = mean(ve[i]); Q.push(p.map((x, k) => (a[k] + 2 * b[k] + (n - 3) * x) / n)); });
  // Tête, mains et orteils : déjà très fins, pas de subdivision (fichier deux fois plus léger).
  const coarse = F.map((f, t) => { const [x, y, z] = fp[t]; return Math.abs(x) > 45.5 || (y > 145.5 && y > 143 + (9 - z) * 0.4) || (y < 4.5 && z > 13); });
  const F2 = []; F.forEach((f, t) => {
    if (!coarse[t]) { f.forEach((a, i) => F2.push([a, edges.get(key(a, f[(i + 1) % f.length])).id, n0 + t, edges.get(key(f[(i + f.length - 1) % f.length], a)).id])); return; }
    const ring = f.flatMap((a, i) => { const e = edges.get(key(a, f[(i + 1) % f.length])); return e.f.some((k) => !coarse[k]) ? [a, e.id] : [a]; });
    if (ring.length === f.length) F2.push(f); else ring.forEach((a, i) => F2.push([n0 + t, a, ring[(i + 1) % ring.length]]));
  });
  const all = [...Q, ...fp, ...E], used2 = [...new Set(F2.flat())], renum = new Map(used2.map((v, i) => [v, i])); P = used2.map((i) => all[i]); F = F2.map((f) => f.map((i) => renum.get(i))); near = around(P.length, F);
  const mask = P.map(face); P = P.map((p, i) => mask[i] > 0.98 ? onHead(p) : p);
  // Séparations entre les muscles : [devant ou derrière, profondeur, largeur, points x,y…]
  const LINES = [
    [1, 0.3, 0.8, [0.8, 118.5], [6.4, 117.5]], [1, 0.3, 0.8, [0.8, 112.5], [6.6, 112]], [1, 0.28, 0.8, [0.8, 106.5], [6.6, 106.5]], [1, 0.32, 0.9, [8, 118], [8, 107], [7, 97], [4.5, 89]], [1, 0.25, 0.8, [0, 119], [0, 92]],
    [1, 0.34, 1.3, [3.5, 84], [8.5, 90], [13.5, 97.5]], [1, 0.3, 1, [14, 84], [16.2, 70], [16.9, 57]], [1, 0.32, 1, [9.6, 73], [11.4, 62], [12.6, 55.5]], [1, 0.3, 1, [12.8, 92], [8, 80], [5.6, 70], [8.4, 56]],
    [0, 0.3, 1.1, [10.4, 75], [12, 65], [13.6, 53]], [0, 0.4, 1.1, [2.5, 80], [8, 77.5], [14, 80]], [0, 0.28, 0.9, [15.6, 44], [16.4, 36], [16.9, 27]], [0, 0.36, 0.9, [12.4, 32], [14.5, 27.5], [16.9, 26.5], [19, 29], [21.4, 33]],
    [0, 0.3, 1, [14.6, 127], [9, 119], [7, 108], [3.5, 100]], [0, 0.3, 1, [3.4, 131], [9.5, 127.5], [15, 129]], [0, 0.32, 1, [0, 134], [0, 97]],
  ];
  const cutIn = (p) => { const x = Math.abs(p[0]), y = p[1], mid = y > 60 ? 0.8 : 0.5; let d = 0; if (x > 24 || y > 140) return 0; for (const [front, deep, wide, ...pts] of LINES) { const side = ramp(0, 2.5, front ? p[2] - mid : mid - p[2]); if (!side) continue; let near = 1e9; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], u = [b[0] - a[0], b[1] - a[1]], t = Math.min(1, Math.max(0, ((x - a[0]) * u[0] + (y - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2))); near = Math.min(near, Math.hypot(x - a[0] - u[0] * t, y - a[1] - u[1] * t)); } d = Math.max(d, deep * side * Math.exp(-((near / wide) ** 2))); } return d; };
  const N0 = normals(P, F), cutBy = P.map(cutIn); P = P.map((p, i) => cutBy[i] ? p.map((x, k) => x - N0[i][k] * cutBy[i] * lines) : p);
  let N = normals(P, F); N = N.map((n, i) => { if (!mask[i]) return n; const h = headNormal(P[i]), m = mix(n, h, Math.min(1, mask[i] * 1.6)), l = Math.hypot(...m) || 1; return m.map((x) => x / l); });
  // Creux plus sombres, bosses plus claires, à deux échelles.
  const hollow = (times, k) => { const q = smooth(P, near, null, times); let s = P.map((p, i) => k * (1 - mask[i]) * ((q[i][0] - p[0]) * N[i][0] + (q[i][1] - p[1]) * N[i][1] + (q[i][2] - p[2]) * N[i][2])); for (let r = 0; r < 2; r++) s = s.map((x, i) => (x + near[i].reduce((t, j) => t + s[j], 0) / near[i].length) / 2); return s; };
  const h1 = hollow(8, 1), h2 = hollow(50, 1), S = P.map((_, i) => 0.9 - 0.17 * Math.tanh(1.7 * h1[i] + 0.28 * h2[i]) - 0.32 * cutBy[i] * lines - (h1[i] + h2[i] > 0 ? 0.1 * Math.tanh(h1[i] + 0.2 * h2[i]) : 0));
  return { P, F, J, N, S, ramp, mix };
  };

  const { P, F, J, N, S, ramp } = await fabrique({});
  const ZONES = [...window.SuiviCalc.ZONE_INDEX.keys()], ZONE_ID = new Map(ZONES.map((id, i) => [id, i]));
  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  const [SH, EL, HA] = [J['l-shoulder'], J['l-elbow'], J['l-hand']], up = unit(sub(EL, SH)), fore = unit(sub(HA, EL)), upL = Math.hypot(...sub(EL, SH)), foreL = Math.hypot(...sub(HA, EL));
  function zoneAt(px, y, z) {
    const x = Math.abs(px), side = '_g', p = [x, y, z];
    if (y > 143.4 - Math.max(0, 5 - z) * 0.35 && x < 9) return 'tete';
    if (y > 85 && x > (y > 123.6 ? 13.2 + (138.5 - y) * 0.33 : 18.1 + (123.6 - y) * 0.35)) {
      if (x > 30 && dot(sub(p, EL), fore) > foreL - 1.2) return `main${side}`;
      return dot(sub(p, SH), up) < upL * 0.4 ? `epaule${side}` : `bras${side}`;
    }
    const fold = 82 + x * 1.1, mid = y > 100 ? 1 : y > 80 ? 0.6 : 0.6 + (80 - y) / 32 * 1.6, front = z > mid;
    if (y > 55.4) {
      if (!front) return y > 113 ? `hautdos${side}` : y > 97 ? `basdos${side}` : y > 78 ? `fesse${side}` : `ischio${side}`;
      if (y > 118.6 - Math.max(0, 9 - x) * 0.12) return `poitrine${side}`;
      if (y > fold) return `ventre${side}`;
      return y > fold - 9.5 && y > 73 ? `aine${side}` : `cuisse${side}`;
    }
    if (y > 41.2) return `genou${side}`;
    if (y > 12.4) return `${z > 1.5 ? 'tibia' : 'mollet'}${side}`;
    if (z < -0.6 && y < 6.4) return `talon${side}`;
    return y > 5 - Math.max(0, z) * 0.05 && z < 6 ? `cheville${side}` : `pied${side}`;
  }
  // Moitié gauche seulement.
  const keep = F.filter((f) => f.every((i) => P[i][0] > -1e-3) && f.reduce((t, i) => t + P[i][0], 0) > 1e-3), ids = [...new Set(keep.flat())], at = new Map(ids.map((v, i) => [v, i]));
  const points = ids.map((i) => [Math.max(0, P[i][0]), P[i][1], P[i][2]]), skin = ids.map((i) => ({ n: points[at.get(i)][0] < 0.002 ? [0, N[i][1], N[i][2]] : N[i], open: S[i] }));
  let triangles = keep.flatMap((f) => { const q = f.map((i) => at.get(i)); return q.length < 4 ? [q] : [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; });
    const zoneId = ([x, y, z]) => ZONE_ID.get(zoneAt(x, y, z)) ?? 0;
    const zone = points.map(zoneId);

    // Limite nette entre deux zones : les triangles à cheval sont coupés exactement sur la limite.
    const middle = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
    const cuts = new Map();
    const cut = (a, b) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (!cuts.has(key)) {
        const [from, to] = a < b ? [a, b] : [b, a];
        let [low, high] = [0, 1];
        for (let i = 0; i < 6; i += 1) { const t = (low + high) / 2; if (zoneId(middle(points[from], points[to], t)) === zone[from]) low = t; else high = t; }
        const t = (low + high) / 2;
        cuts.set(key, points.length);
        points.push(middle(points[from], points[to], t));
        skin.push({ n: middle(skin[from].n, skin[to].n, t), open: skin[from].open + (skin[to].open - skin[from].open) * t });

      }
      return cuts.get(key);
    };
    const inner = points.length; // au-delà : sommets posés sur une limite
    const owner = [];
    const split = [];
    const add = (id, ...triangle) => { split.push(triangle); owner.push(id); };
    triangles.forEach(([a, b, d]) => {
      const [u, v, w] = [zone[a], zone[b], zone[d]];
      if (u === v && v === w) { add(u, a, b, d); return; }
      if (u !== v && v !== w && u !== w) {
        const [ab, bd, da] = [cut(a, b), cut(b, d), cut(d, a)];
        add(u, a, ab, da); add(v, b, bd, ab); add(w, d, da, bd); add(u, ab, bd, da);
        return;
      }
      const [p, q, r] = v === w ? [a, b, d] : u === w ? [b, d, a] : [d, a, b]; // p : seul dans sa zone
      const [pq, pr] = [cut(p, q), cut(p, r)];
      add(zone[p], p, pq, pr); add(zone[q], pq, q, r); add(zone[q], pq, r, pr);
    });
    triangles = split;
  // Extrémités de chaque muscle ramenées sur la peau.
  const snap = (p) => { let [best, found] = [1e9, p]; points.forEach((q) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < best) { best = d; found = q; } }); return [...found]; };
  const KIND = { m: 0, t: 1, o: 2 };
  const bands = PIECES.map(([kind, , name, from, to, wide]) => { const a = snap(from); let b = snap(to); if (Math.hypot(...sub(a, b)) < 0.2) b = [b[0], b[1] - 0.3, b[2]]; return { k: KIND[kind], shape: SHAPE[name] || 0, a, b, wide }; });
  // Muscles visibles sur chaque triangle : les trois plus proches suffisent au dessin. Même calcul que « score » dans corps3d.js.
  const score = (band, p, n) => {
    const d = sub(band.b, band.a), o = sub(p, band.a), t = Math.min(1, Math.max(0, dot(o, d) / dot(d, d))), l = Math.hypot(...d);
    const step = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    const g = o.map((v, i) => v - d[i] * t), c = Math.min(1.3, Math.max(-1.3, dot(g, n))), { k, shape, wide: w } = band;
    const r = w * (k === 1 && l > w * 2 ? 0.78 + 0.34 * (2 * t - 1) ** 2 : shape === 1 ? 1.12 - 0.7 * step(0.25, 1, t) : shape > 2 || l < w * 2.4 ? 1 : 0.36 + 0.64 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, t))) ** 0.65);
    const s = 1 - Math.hypot(...g.map((v, i) => v - n[i] * c)) / r;
    return s + (k ? (s > 0 ? 0.5 : 0) : 0.2);
  };
  const three = triangles.map((t) => {
    const spots = [...t.map((i) => [points[i], skin[i].n]), [[0, 1, 2].map((k) => (points[t[0]][k] + points[t[1]][k] + points[t[2]][k]) / 3), unit([0, 1, 2].map((k) => skin[t[0]].n[k] + skin[t[1]].n[k] + skin[t[2]].n[k]))]];
    return bands.map((band, id) => [id, Math.max(...spots.map(([p, n]) => score(band, p, n)))]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
  });
  // Fichier compact : positions au 1/150 cm, directions et ombres sur un octet, triangles, zone et muscles de chaque triangle.
  const [Pn, Tn] = [points.length, triangles.length], file = new ArrayBuffer(Pn * 10 + Tn * 10), view = new DataView(file);
  points.forEach((point, i) => { point.forEach((value, axis) => view.setInt16(i * 6 + axis * 2, Math.round(value * 150), true)); skin[i].n.forEach((value, axis) => view.setInt8(Pn * 6 + i * 3 + axis, Math.round(value * 127))); view.setUint8(Pn * 9 + i, Math.round(Math.min(1, skin[i].open) * 255)); });
  triangles.forEach((t, k) => { t.forEach((p, c) => view.setUint16(Pn * 10 + (k * 3 + c) * 2, p, true)); view.setUint8(Pn * 10 + Tn * 6 + k, owner[k]); three[k].forEach((id, c) => view.setUint8(Pn * 10 + Tn * 7 + k * 3 + c, id)); });
  let data = ''; new Uint8Array(file).forEach((b) => { data += String.fromCharCode(b); });
  const short = (v) => +v.toFixed(2), list = PIECES.map(([, place, name], i) => { const { k, shape, a, b, wide } = bands[i]; return `    [${k}, ${shape}, '${place}', '${name}', [${a.map(short)}], [${b.map(short)}], ${wide}],`; });
  document.querySelector('pre').textContent = `// Fabriqué par tests/modele3d.html : ne pas modifier à la main. Corps de base : MakeHuman, libre de droits (CC0).\nwindow.SuiviCorpsModele = {\n  points: ${Pn}, triangles: ${Tn}, edge: ${inner}, zones: '${ZONES.join(' ')}',\n  // [genre, forme, endroit, structure, de, à, demi-largeur]\n  pieces: [\n${list.join('\n')}\n  ],\n  data: '${btoa(data)}',\n};\n`;
})();
