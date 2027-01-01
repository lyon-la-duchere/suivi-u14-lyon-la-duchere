// Planche tactique (schémas d'exercice) et dessin des compositions. Chargé à la demande par secure-app.js.
// Tout est dessiné en SVG : la même image sert à l'écran, dans la fiche de séance et dans les fichiers exportés.
(function () {
  const W = 900;
  const H = 600;
  const FONT = 'Arial, Helvetica, sans-serif';
  const esc = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const num = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Math.round(Number(value) * 10) / 10 : fallback);
  const hex = (value, fallback = '#d7263d') => (/^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback);
  const isLight = (color) => { const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex(color).slice(at, at + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 > 150; };
  const ink = (color) => (isLight(color) ? '#111111' : '#ffffff');
  const COLORS = [['#d7263d', 'rouge'], ['#1f6fd1', 'bleu'], ['#f2c230', 'jaune'], ['#111111', 'noir'], ['#ffffff', 'blanc']];
  // Cercle chromatique : l'angle donne la teinte (0 à 360), la distance au centre la force (0 à 1).
  function fromWheel({ h, s, v }) {
    const part = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); };
    return `#${[part(5), part(3), part(1)].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  }
  function toWheel(color) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex(color).slice(at, at + 2), 16) / 255);
    const v = Math.max(r, g, b);
    const c = v - Math.min(r, g, b);
    const turn = !c ? 0 : v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
    return { h: turn * 60, s: v ? c / v : 0, v };
  }

  // ——— Terrains ———
  const FIELDS = [['half', 'Demi-terrain, but en haut'], ['halfDown', 'Demi-terrain, but en bas'], ['full', 'Terrain entier'], ['box', 'Devant le but'], ['square', 'Carré'], ['blank', 'Sans tracé']];
  // Une moitié de terrain en mètres : ligne de but en haut (y = 0), 68 m de large, 52,5 m de profondeur.
  const halfLines = (depth) => `<path d="M0 0H68V${depth}H0Z"/><path d="M13.84 0V16.5H54.16V0M24.84 0V5.5H43.16V0"/><path d="M26.69 16.5A9.15 9.15 0 0 0 41.31 16.5"/><path d="M30.34 0V-2H37.66V0" stroke-width=".45"/><circle cx="34" cy="11" r=".35" fill="#fff"/>${depth >= 52.5 ? '<path d="M24.85 52.5A9.15 9.15 0 0 1 43.15 52.5"/>' : ''}<path d="M1 0A1 1 0 0 1 0 1M67 0A1 1 0 0 0 68 1"/>`;
  function fieldSvg(field, grass) {
    const flat = grass !== 'gazon';
    let out = `<rect width="${W}" height="${H}" fill="${flat ? '#c4d79b' : '#6fa84f'}"/>`;
    if (!flat) for (let index = 0; index < 5; index += 1) out += field === 'full' ? `<rect x="${index * 180}" width="90" height="${H}" fill="#639c44"/>` : `<rect y="${index * 120}" width="${W}" height="60" fill="#639c44"/>`;
    const lines = (transform, width, depth) => `<g transform="${transform}" fill="none" stroke="#fff" stroke-width="${width}">${halfLines(depth)}</g>`;
    if (field === 'half') out += lines(`translate(${450 - 34 * 10.7} 28) scale(10.7)`, 0.28, 52.5);
    if (field === 'halfDown') out += lines(`translate(${450 - 34 * 10.7} ${H - 28}) scale(10.7 -10.7)`, 0.28, 52.5);
    if (field === 'box') out += lines(`translate(${450 - 34 * 12.8} 34) scale(12.8)`, 0.24, 42);
    if (field === 'full') {
      const s = 8.1;
      const top = (H - 68 * s) / 2;
      out += lines(`matrix(0 ${s} ${s} 0 ${450 - 52.5 * s} ${top})`, 0.36, 52.5) + lines(`matrix(0 ${s} ${-s} 0 ${450 + 52.5 * s} ${top})`, 0.36, 52.5) + '<circle cx="450" cy="300" r="3.5" fill="#fff"/>';
    }
    if (field === 'square') out += '<rect x="190" y="40" width="520" height="520" fill="none" stroke="#fff" stroke-width="5"/>';
    return out;
  }

  // Petite image d'un terrain, traits épaissis pour rester lisibles.
  const fieldThumb = (field, grass) => `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${fieldSvg(field, grass).replace(/stroke-width="([\d.]+)"/g, (_, width) => `stroke-width="${width * 4}"`)}</svg>`;

  // ——— Objets ———
  const GEAR = {
    ball: ['Ballon', () => '<circle r="9" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M0-4.5L4.3-1.4 2.6 3.6H-2.6L-4.3-1.4Z" fill="#111"/><path d="M0-4.5V-9M4.3-1.4L8.5-2.8M2.6 3.6L5.3 7.3M-2.6 3.6L-5.3 7.3M-4.3-1.4L-8.5-2.8" stroke="#111" stroke-width="1.2"/>', 13],
    cone: ['Cône', (c) => `<g fill="${c}" stroke="#111" stroke-width="1.4" stroke-linejoin="round"><path d="M-14 11L0 6.5 14 11 0 15.5Z"/><path d="M-2.2-16H2.2L6.8 11H-6.8Z"/></g>`, 18],
    cup: ['Coupelle', (c) => `<ellipse rx="10" ry="6" fill="${c}" stroke="#0006"/><ellipse cy="-1.5" rx="4" ry="2" fill="#0004"/>`, 13],
    pole: ['Jalon', (c) => `<path d="M0-26V14" stroke="${c}" stroke-width="4" stroke-linecap="round"/><ellipse cy="15" rx="9" ry="3.5" fill="${c}" stroke="#0005"/>`, 26],
    hoop: ['Cerceau', (c) => `<ellipse rx="17" ry="15" fill="none" stroke="${c}" stroke-width="4"/>`, 20],
    hurdle: ['Haie', (c) => `<path d="M-22 10L-24-6H24L22 10" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`, 25],
    ladder: ['Échelle', (c) => `<path d="M-60-13H60M-60 13H60${[-60, -40, -20, 0, 20, 40, 60].map((x) => `M${x}-13V13`).join('')}" fill="none" stroke="${c}" stroke-width="3.5"/>`, 40],
    slat: ['Latte', (c) => `<path d="M-24 0H24" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`, 20],
    mini: ['Mini-but', () => '<path d="M-26 12V-12H26V12" fill="#fff8" stroke="#111" stroke-width="3.5"/><path d="M-13-12V12M0-12V12M13-12V12M-26 0H26" stroke="#1116"/>', 26],
    goal: ['But', () => '<path d="M-50 18V-18H50V18" fill="#fff8" stroke="#111" stroke-width="4.5"/><path d="M-30-18V18M-10-18V18M10-18V18M30-18V18M-50-6H50M-50 6H50" stroke="#1115"/>', 42],
    dummy: ['Mannequin', (c) => `<circle cy="-20" r="6.5" fill="${c}" stroke="#0006"/><path d="M-9-11H9L6 8H-6Z" fill="${c}" stroke="#0006"/><path d="M0 8V20M-9 20H9" stroke="#333" stroke-width="3"/>`, 26],
  };
  const LINES = { run: 'Déplacement', dribble: 'Conduite', pass: 'Passe', shot: 'Tir', line: 'Trait', free: 'Dessin libre' };
  const ZONES = { rect: 'Zone carrée', ellipse: 'Zone ronde' };
  const isLine = (type) => type in LINES;
  const isZone = (type) => type in ZONES;
  const DEFAULTS = { cone: '#f57c1f', cup: '#f2c230', pole: '#f2c230', hoop: '#d7263d', hurdle: '#d7263d', ladder: '#1d1d1d', slat: '#f2c230', dummy: '#f2c230' };

  // Courbe passant par le point du milieu, découpée en petits segments.
  function samples(item) {
    if (item.t === 'free') return item.p;
    const [a, m, b] = item.p;
    const c = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2];
    const count = Math.max(12, Math.round((Math.hypot(m[0] - a[0], m[1] - a[1]) + Math.hypot(b[0] - m[0], b[1] - m[1])) / 3));
    return Array.from({ length: count + 1 }, (_, index) => { const t = index / count; return [0, 1].map((axis) => (1 - t) ** 2 * a[axis] + 2 * t * (1 - t) * c[axis] + t ** 2 * b[axis]); });
  }
  function lineSvg(item, edit) {
    const color = hex(item.c, '#111111');
    let points = samples(item);
    if (points.length < 2) return '';
    const raw = points;
    const end = points.at(-1);
    let head = '';
    if (item.t !== 'line' && item.t !== 'free') {
      let from = points.length - 1;
      while (from > 0 && Math.hypot(end[0] - points[from][0], end[1] - points[from][1]) < 16) from -= 1;
      const angle = Math.atan2(end[1] - points[from][1], end[0] - points[from][0]);
      const side = (turn, length) => `${num(end[0] - length * Math.cos(angle + turn))} ${num(end[1] - length * Math.sin(angle + turn))}`;
      head = `<path d="M${num(end[0])} ${num(end[1])}L${side(0.42, 19)} ${side(-0.42, 19)}Z" fill="${color}"/>`;
      if (from > 0) points = points.slice(0, from + 1);
    }
    if (item.t === 'dribble') {
      let travelled = 0;
      points = points.map((point, index) => {
        if (index) travelled += Math.hypot(point[0] - points[index - 1][0], point[1] - points[index - 1][1]);
        const next = points[Math.min(points.length - 1, index + 1)];
        const before = points[Math.max(0, index - 1)];
        const length = Math.hypot(next[0] - before[0], next[1] - before[1]) || 1;
        const wave = index === points.length - 1 ? 0 : 7 * Math.sin((travelled / 24) * 2 * Math.PI);
        return [point[0] - ((next[1] - before[1]) / length) * wave, point[1] + ((next[0] - before[0]) / length) * wave];
      });
    }
    const path = (list) => `M${list.map((point) => `${num(point[0])} ${num(point[1])}`).join('L')}`;
    const stroke = `fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="${item.t === 'run' ? 'butt' : 'round'}"`;
    const body = item.t === 'shot' ? `<path d="${path(points)}" ${stroke} stroke-width="8"/><path d="${path(points)}" fill="none" stroke="#fff" stroke-width="3"/>` : `<path d="${path(points)}" ${stroke} stroke-width="3.5" ${item.t === 'run' ? 'stroke-dasharray="11 7"' : ''}/>`;
    return `${edit ? `<path d="${path(raw)}" fill="none" stroke="#0000" stroke-width="26" stroke-linecap="round"/>` : ''}${body}${head}`;
  }
  function itemSvg(item, edit) {
    if (isLine(item.t)) return lineSvg(item, edit);
    const color = hex(item.c);
    if (isZone(item.t)) {
      const style = `fill="${color}" fill-opacity=".25" stroke="${color}" stroke-width="3" stroke-dasharray="9 6"`;
      return item.t === 'rect' ? `<rect x="${num(item.x)}" y="${num(item.y)}" width="${num(item.w)}" height="${num(item.h)}" ${style}/>` : `<ellipse cx="${num(item.x + item.w / 2)}" cy="${num(item.y + item.h / 2)}" rx="${num(item.w / 2)}" ry="${num(item.h / 2)}" ${style}/>`;
    }
    const place = `transform="translate(${num(item.x)} ${num(item.y)}) rotate(${num(item.r)}) scale(${num((item.s || 1) * 100) / 100})"`;
    if (item.t === 'text') return `<g ${place}><text text-anchor="middle" dominant-baseline="central" font-family="${FONT}" font-weight="700" font-size="24" fill="${color}">${esc(item.n || 'Texte')}</text></g>`;
    if (item.t === 'player') return `<g ${place}><circle r="17" fill="${color}" stroke="#111" stroke-width="2"/><text y="6" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${String(item.n || '').length > 2 ? 12 : 17}" fill="${ink(color)}">${esc(item.n)}</text>${item.name ? `<text y="34" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="14" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(item.name)}</text>` : ''}</g>`;
    return GEAR[item.t] ? `<g ${place}>${GEAR[item.t][1](color)}</g>` : '';
  }
  const boardSvg = (board, { field = true } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${field ? fieldSvg(board.field, board.grass) : ''}${(board.items || []).filter((item) => !item.e).map((item) => itemSvg(item)).join('')}</svg>`;

  const loadImage = (src) => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error('image')); image.src = src; });
  const svgUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  // Le fond importé est dessiné à part : certains téléphones ignorent une image placée dans un SVG.
  async function boardImage(board, background, scale = 1.25) {
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const context = canvas.getContext('2d');
    context.scale(scale, scale);
    if (background) {
      context.fillStyle = '#c4d79b';
      context.fillRect(0, 0, W, H);
      const image = await loadImage(background);
      const ratio = Math.min(W / image.naturalWidth, H / image.naturalHeight);
      context.drawImage(image, (W - image.naturalWidth * ratio) / 2, (H - image.naturalHeight * ratio) / 2, image.naturalWidth * ratio, image.naturalHeight * ratio);
    }
    context.drawImage(await loadImage(svgUrl(boardSvg(board, { field: !background }))), 0, 0, W, H);
    return canvas.toDataURL('image/jpeg', 0.85);
  }
  function download(data, name) {
    const link = document.createElement('a');
    link.href = data;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
  }

  // ——— Éditeur ———
  const STYLE = `.tb{width:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#f3f5f3;color:var(--t-ink);font:14px/1.35 var(--f),'Segoe UI',system-ui,sans-serif}.tb[open]{display:grid;grid-template:auto minmax(0,1fr)/250px minmax(0,1fr)}.tb *{box-sizing:border-box}.tb button,.tb select,.tb input{font:inherit;color:inherit}.tb button{min-height:38px;padding:6px 12px;border:1px solid var(--t-line);border-radius:8px;background:#fff;cursor:pointer}.tb button:hover{border-color:var(--t-acc)}.tb button:disabled{opacity:.4;cursor:default}.tb button:focus-visible,.tb select:focus-visible,.tb input:focus-visible{outline:2px solid #3987e5;outline-offset:1px}.tb .is-main{border-color:var(--t-acc);background:var(--t-acc);color:#fff;font-weight:600}
.tb-top{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--t-line);background:#fff}.tb-top h2{margin:0 auto 0 0;font-size:18px}.tb-side{overflow:auto;padding:12px 14px;border-right:1px solid var(--t-line);background:#fff}.tb-side h3{margin:12px 0 6px;font-size:14px;font-weight:600;color:var(--t-ink2)}.tb-side h3:first-child{margin-top:0}.tb-grid{display:flex;flex-wrap:wrap;gap:5px}.tb-grid button{display:grid;place-items:center;width:52px;height:44px;min-height:0;padding:2px;touch-action:none}.tb-grid button[aria-pressed=true]{border-color:var(--t-acc);background:var(--t-accsoft);box-shadow:inset 0 0 0 1px var(--t-acc)}.tb-grid svg{width:44px;height:32px;pointer-events:none}.tb-colors button{width:30px;height:30px;border-radius:50%;border:1px solid #0004}.tb-colors button[aria-pressed=true]{outline:3px solid var(--t-ink);outline-offset:1px;box-shadow:none}.tb-colors input{width:36px;height:30px;padding:1px;border:1px solid var(--t-mut);border-radius:7px;background:none}
.tb{touch-action:pan-x pan-y}.tb-zoom{display:flex;gap:5px;align-items:center;justify-content:flex-end;padding-top:8px}.tb-zoom button{min-width:44px;min-height:40px}.tb-zoom [data-tb=zoomAll]{min-width:74px;font-variant-numeric:tabular-nums}.tb .tb-more{background:conic-gradient(red,#ff0,#0f0,#0ff,#00f,#f0f,red)}.tb-more[aria-expanded=true]{outline:3px solid var(--t-ink);outline-offset:1px}.tb-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.tb .tb-fields button{min-height:0;padding:4px;line-height:0}.tb-fields svg{display:block;width:100%;height:auto;border-radius:4px;pointer-events:none}.tb .tb-fields button[aria-pressed=true]{border-color:var(--t-acc);background:var(--t-accsoft);box-shadow:inset 0 0 0 1px var(--t-acc)}.tb-size{display:flex;gap:6px;align-items:center}.tb-size svg{flex:none;width:20px;height:20px;color:var(--t-ink2)}.tb-size input,.tb-mix input{flex:1;width:100%;min-width:0;height:32px;margin:0;accent-color:var(--t-acc);touch-action:pan-y}.tb-size output{min-width:46px;text-align:right;font-variant-numeric:tabular-nums}.tb-mix{display:grid;gap:10px;margin-top:10px;padding:12px;border:1px solid var(--t-line);border-radius:12px}.tb-mix p{margin:0;font-size:13px;color:var(--t-ink2)}.tb-wheel{position:relative;width:min(100%,190px);aspect-ratio:1;margin:0 auto;border-radius:50%;background:radial-gradient(closest-side,#fff,#fff0),conic-gradient(from 90deg,red,#ff0,#0f0,#0ff,#00f,#f0f,red);cursor:crosshair;touch-action:none}.tb-wheel:focus-visible{outline:2px solid #3987e5;outline-offset:3px}.tb-wheel i{position:absolute;inset:0;border-radius:50%;background:#000;opacity:0;pointer-events:none}.tb-wheel b{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #0008,0 1px 4px #0006;pointer-events:none}
.tb-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.tb-row select,.tb-row input:not([type=color]){min-height:38px;min-width:0;flex:1 1 90px;padding:6px 9px;border:1px solid var(--t-line);border-radius:8px;background:#fff}.tb-main{display:flex;flex-direction:column;min-width:0;min-height:0;padding:12px}.tb-canvas{flex:1;min-height:0;display:grid;place-items:center}.tb-canvas>svg{max-width:100%;max-height:100%;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none}.tb-edit{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-height:50px;padding-top:10px}.tb-edit input{width:130px;min-height:38px;padding:6px 9px;border:1px solid var(--t-line);border-radius:8px}.tb-edit p{margin:0;color:var(--t-ink2)}.tb .is-zoomed{cursor:grab}.tb .is-zoomed [data-i]{cursor:move}.tb .is-placing,.tb .is-placing [data-i]{cursor:crosshair}.tb .is-moving,.tb .is-moving [data-i]{cursor:grabbing}
.tb-steps{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:10px}.tb-steps strong{font-size:14px}.tb-steps button[aria-pressed=true]{border-color:var(--t-ink);background:var(--t-ink);color:#fff}.tb-steps p{margin:0;color:var(--t-ink2);font-size:14px}.tb.tb-play[open]{display:flex;flex-direction:column}.tb-play .tb-canvas{padding:10px}.tb-controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;padding:10px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--t-line);background:#fff}.tb-controls button{min-width:52px;min-height:48px;font-size:17px}.tb-controls .is-main{min-width:120px}.tb-controls label{display:flex;gap:7px;align-items:center}.tb-controls select{min-height:44px;padding:4px 8px;border:1px solid var(--t-line);border-radius:8px;background:#fff}.tb-controls input{width:20px;height:20px}
@media(max-width:760px){.tb[open]{display:flex;flex-direction:column;overflow:auto}.tb-top{position:sticky;top:0;z-index:2;padding:8px}.tb-top h2{width:100%;font-size:16px}.tb-top button{padding:6px 9px}.tb-main{order:1;flex:none;padding:8px}.tb-canvas>svg{height:auto}.tb-side{order:2;overflow:visible;border:0}.tb-grid button{width:56px;height:48px}.tb-colors button{width:36px;height:36px}.tb input,.tb select{font-size:16px!important}}`;
  const sampleOf = (type, color) => {
    const [width, height] = type === 'goal' || type === 'ladder' ? [130, 60] : [64, 60];
    const item = isLine(type) ? (type === 'free' ? { t: type, c: color, p: [[-26, 8], [-14, -10], [0, 6], [12, -10], [26, 4]] } : { t: type, c: color, p: [[-28, 0], [0, 0], [28, 0]] }) : isZone(type) ? { t: type, c: color, x: -24, y: -17, w: 48, h: 34 } : { t: type, x: 0, y: 0, c: color, n: type === 'text' ? 'Aa' : '' };
    return `<svg viewBox="${-width / 2} ${-height / 2} ${width} ${height}" aria-hidden="true">${(isLine(type) || isZone(type)) && isLight(color) ? '<rect x="-32" y="-26" width="64" height="52" rx="8" fill="#6fa84f"/>' : ''}${itemSvg(item)}</svg>`;
  };

  const addStyle = () => { if (!document.getElementById('tb-style')) document.head.insertAdjacentHTML('beforeend', `<style id="tb-style">${STYLE}</style>`); };

  // ——— Animation : étapes ———
  // board.steps = une entrée par étape, { identifiant: [x, y] } pour chaque joueur, ballon ou objet. Sans animation : absent.
  // Un trait porte « e », l'étape où il est visible ; il disparaît à la suivante.
  const isPoint = (item) => !isLine(item.t) && !isZone(item.t);
  const shownAt = (item, step) => item.e === undefined || item.e === step;
  const still = (item) => ({ ...item, x: 0, y: 0 });
  // Trajet entre deux étapes : le long de la flèche qui relie les deux positions, sinon tout droit.
  function trackOf(board, from, to, step) {
    const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 55;
    if (near(from, to) && Math.hypot(from[0] - to[0], from[1] - to[1]) < 2) return () => to;
    const line = board.items.find((item) => isLine(item.t) && item.e === step && item.p.length > 1 && near(item.p[0], from) && near(item.p.at(-1), to));
    if (!line) return (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    const path = samples(line);
    const lengths = path.map(() => 0);
    path.forEach((point, index) => { if (index) lengths[index] = lengths[index - 1] + Math.hypot(point[0] - path[index - 1][0], point[1] - path[index - 1][1]); });
    const [a, b] = [path[0], path.at(-1)];
    return (t) => {
      const goal = t * lengths.at(-1);
      const at = Math.max(1, lengths.findIndex((value) => value >= goal));
      const part = lengths[at] > lengths[at - 1] ? (goal - lengths[at - 1]) / (lengths[at] - lengths[at - 1]) : 1;
      // Le trajet part et arrive exactement sur le joueur, même si la flèche est un peu à côté.
      return [0, 1].map((axis) => path[at - 1][axis] + (path[at][axis] - path[at - 1][axis]) * part + (from[axis] - a[axis]) * (1 - t) + (to[axis] - b[axis]) * t);
    };
  }
  const canPlay = (board) => Array.isArray(board?.steps) && board.steps.length > 1;
  // Lecture en plein écran, pour montrer l'exercice sur tablette.
  function playBoard({ board, background = '', title = '' }) {
    if (!canPlay(board)) return null;
    addStyle();
    document.querySelector('dialog.tb-play')?.remove();
    const last = board.steps.length - 1;
    const points = board.items.filter((item) => isPoint(item));
    const back = background ? `<rect width="${W}" height="${H}" fill="#c4d79b"/><image href="${esc(background)}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid meet"/>` : fieldSvg(board.field, board.grass);
    document.body.insertAdjacentHTML('beforeend', `<dialog class="tb tb-play" aria-label="Schéma animé"><header class="tb-top"><h2>${esc(title || 'Schéma animé')}</h2><button type="button" data-p="close">Fermer</button></header><div class="tb-canvas"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Schéma animé"><g>${back}</g><g data-l></g><g>${points.map((item) => `<g data-k="${esc(item.i)}">${itemSvg(still(item))}</g>`).join('')}</g></svg></div><div class="tb-controls"><button type="button" data-p="before" aria-label="Étape précédente">‹</button><button type="button" class="is-main" data-p="play"></button><button type="button" data-p="after" aria-label="Étape suivante">›</button><strong aria-live="polite"></strong><label>Vitesse<select data-speed><option value="2600">Lente</option><option value="1500" selected>Normale</option><option value="800">Rapide</option></select></label><label><input type="checkbox" data-loop checked> En boucle</label></div></dialog>`);
    const dialog = document.body.lastElementChild;
    const find = (selector) => dialog.querySelector(selector);
    const nodes = new Map([...dialog.querySelectorAll('[data-k]')].map((node) => [node.dataset.k, node]));
    const place = (item, [x, y]) => nodes.get(String(item.i))?.setAttribute('transform', `translate(${num(x)} ${num(y)})`);
    const spot = (item, step) => board.steps[step]?.[item.i] || [item.x, item.y];
    const state = { step: 0, playing: false, start: 0, tracks: null, frame: 0 };
    const label = () => { find('[data-p=play]').textContent = state.playing ? '❚❚ Pause' : '▶ Lire'; find('strong').textContent = `Étape ${state.step + 1} / ${last + 1}`; };
    function show(step) {
      state.step = step;
      state.tracks = null;
      find('[data-l]').innerHTML = board.items.filter((item) => !isPoint(item) && shownAt(item, step)).map((item) => itemSvg(item)).join('');
      points.forEach((item) => place(item, spot(item, step)));
      label();
    }
    function tick(now) {
      if (!dialog.isConnected || !state.playing) return;
      const time = Number(find('[data-speed]').value);
      if (!state.start) state.start = now;
      const passed = now - state.start;
      const pause = 500;
      if (state.step === last) {
        if (passed > pause * 2) { if (!find('[data-loop]').checked) { state.playing = false; label(); return; } show(0); state.start = now; }
      } else if (passed > pause) {
        state.tracks ||= points.map((item) => [item, trackOf(board, spot(item, state.step), spot(item, state.step + 1), state.step)]);
        const t = Math.min(1, (passed - pause) / time);
        const soft = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        state.tracks.forEach(([item, track]) => place(item, track(soft)));
        if (t === 1) { show(state.step + 1); state.start = now; }
      }
      state.frame = requestAnimationFrame(tick);
    }
    const stop = () => { state.playing = false; cancelAnimationFrame(state.frame); };
    const play = () => { if (state.step === last) show(0); else show(state.step); state.playing = true; state.start = 0; label(); state.frame = requestAnimationFrame(tick); };
    const leave = () => { stop(); dialog.close(); dialog.remove(); };
    dialog.addEventListener('click', (event) => {
      const action = event.target.closest('[data-p]')?.dataset.p;
      if (action === 'close') leave();
      else if (action === 'play') { if (state.playing) { stop(); show(state.step); } else play(); }
      else if (action) { stop(); show(Math.max(0, Math.min(last, state.step + (action === 'after' ? 1 : -1)))); }
    });
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); leave(); });
    dialog.showModal();
    show(0);
    play();
    return dialog;
  }

  // ——— Sélection de plusieurs éléments ———
  const clone = (value) => JSON.parse(JSON.stringify(value));
  // Éléments copiés : gardés quand la planche se ferme, pour les coller dans le schéma d'un autre exercice.
  let clipboard = null;
  const reach = (item) => (item.t === 'player' ? 24 : item.t === 'text' ? 14 + String(item.n || 'Texte').length * 6 : (GEAR[item.t]?.[2] || 20) + 8) * (item.s || 1);
  // Cadre qui entoure des éléments : [gauche, haut, droite, bas]. Avec « steps », toutes les étapes de l'animation comptent.
  function frameOf(items, steps) {
    const corners = items.flatMap((item) => {
      if (isLine(item.t)) return samples(item);
      if (isZone(item.t)) return [[item.x, item.y], [item.x + item.w, item.y + item.h]];
      const radius = reach(item);
      return [[item.x, item.y], ...(steps || []).map((step) => step[item.i]).filter(Boolean)].flatMap(([x, y]) => [[x - radius, y - radius], [x + radius, y + radius]]);
    });
    const [xs, ys] = [0, 1].map((axis) => corners.map((corner) => corner[axis]));
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  const inside = (frame, [x, y]) => x >= frame[0] && x <= frame[2] && y >= frame[1] && y <= frame[3];
  const middle = (frame) => [(frame[0] + frame[2]) / 2, (frame[1] + frame[3]) / 2];

  // options : { board, background, title, formations, confirm(texte, action), save({ data, board }) → true si enregistré }
  function openBoard(options) {
    addStyle();
    document.querySelector('dialog.tb')?.remove();
    const board = JSON.parse(JSON.stringify(options.board || { v: 1, field: 'half', grass: 'gazon', items: [] }));
    const background = options.background || '';
    const state = { tool: 'select', color: COLORS[0][0], colors: {}, size: 1, wheel: null, held: false, view: { x: 0, y: 0, w: W }, fingers: new Map(), pinch: null, placed: null, selected: -1, group: [], box: null, note: '', past: [], future: [], changed: false, drag: null, step: 0 };
    document.body.insertAdjacentHTML('beforeend', `<dialog class="tb" aria-label="Dessiner un schéma"><header class="tb-top"><h2>${esc(options.title || 'Dessiner un schéma')}</h2><button type="button" data-tb="undo" aria-label="Annuler la dernière action">↶ Annuler</button><button type="button" data-tb="redo" aria-label="Rétablir">↷ Rétablir</button><button type="button" data-tb="clear">Tout effacer</button><button type="button" data-tb="image">Image</button><button type="button" data-tb="close">Fermer</button><button type="button" class="is-main" data-tb="save">Enregistrer</button></header><div class="tb-side"></div><div class="tb-main"><div class="tb-canvas"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Terrain"></svg></div><div class="tb-zoom" role="group" aria-label="Zoom du schéma"><button type="button" data-tb="zoomOut" aria-label="Éloigner">−</button><button type="button" data-tb="zoomAll" aria-label="Voir tout le schéma">100 %</button><button type="button" data-tb="zoomIn" aria-label="Rapprocher">+</button></div><div class="tb-edit"></div><div class="tb-steps"></div></div></dialog>`);
    const dialog = document.body.lastElementChild;
    const svg = dialog.querySelector('.tb-canvas svg');
    const side = dialog.querySelector('.tb-side');
    const edit = dialog.querySelector('.tb-edit');
    const current = () => board.items[state.selected];
    // selected : un seul élément choisi ; group : plusieurs (numéros dans board.items).
    const picked = () => (state.group.length ? state.group : state.selected >= 0 ? [state.selected] : []);
    // « g » : numéro du groupe. Choisir un membre choisit tout son groupe.
    const mates = (index) => { const { g } = board.items[index]; return g ? visible().filter((other) => board.items[other].g === g) : [index]; };
    const sameGroup = (list) => list.length > 1 && !!board.items[list[0]].g && list.every((index) => board.items[index].g === board.items[list[0]].g);
    const pick = (list) => { const sorted = [...new Set(list.flatMap(mates))].sort((a, b) => a - b); state.group = sorted.length > 1 ? sorted : []; state.selected = sorted.length === 1 ? sorted[0] : -1; };
    const visible = () => board.items.map((_, index) => index).filter((index) => shownAt(board.items[index], state.step));
    const grouped = () => state.group.length > 0 || state.tool === 'multi';
    // Pendant le dessin, x et y des objets sont ceux de l'étape affichée ; keep() les range dans board.steps.
    function keep() {
      if (!board.steps) return;
      const points = board.items.filter(isPoint);
      let next = Math.max(0, ...points.map((item) => item.i || 0));
      points.forEach((item) => { item.i ||= next += 1; board.steps.forEach((step, index) => { if (index === state.step || !step[item.i]) step[item.i] = [num(item.x), num(item.y)]; }); });
      const ids = new Set(points.map((item) => String(item.i)));
      board.steps.forEach((step) => Object.keys(step).forEach((id) => { if (!ids.has(id)) delete step[id]; }));
    }
    function load(step) {
      state.step = step;
      pick([]);
      if (board.steps) board.items.filter(isPoint).forEach((item) => { [item.x, item.y] = board.steps[step][item.i] || [item.x, item.y]; });
    }
    const snapshot = () => { keep(); return JSON.stringify({ board, step: state.step }); };
    const remember = (before = snapshot()) => { if (state.past.at(-1) !== before) state.past.push(before); if (state.past.length > 80) state.past.shift(); state.future = []; state.changed = true; };
    const restore = (text) => { const next = JSON.parse(text); Object.keys(board).forEach((key) => delete board[key]); Object.assign(board, next.board); state.step = next.step; pick([]); state.wheel = null; state.changed = true; draw(true); };
    // Couleur des prochains objets : flèches en noir, zones en blanc, sauf si une autre est choisie avec l'outil.
    const family = (type) => (isLine(type) ? 'line' : isZone(type) ? 'zone' : type);
    const colorFor = (type) => (['player', 'text', 'select', 'multi'].includes(type) ? state.color : state.colors[family(type)] || (isLine(type) ? '#111111' : isZone(type) ? '#ffffff' : DEFAULTS[type] || state.color));
    // Éléments touchés par la couleur : la sélection, ou la flèche ou la zone qui vient d'être dessinée.
    const painted = () => (['select', 'multi'].includes(state.tool) || isLine(state.tool) || isZone(state.tool) ? picked() : []);
    const activeColor = () => hex(painted().length ? board.items[painted()[0]].c : colorFor(state.tool));
    const sized = () => picked().map((index) => board.items[index]).filter(isPoint);
    const activeSize = () => (sized().length ? sized()[0].s || 1 : state.size);

    function handles(item) {
      if (!item) return '';
      const dot = (x, y, name) => `<circle cx="${num(x)}" cy="${num(y)}" r="22" fill="#0000" data-h="${name}"/><circle cx="${num(x)}" cy="${num(y)}" r="9" fill="#fff" stroke="#3987e5" stroke-width="3" pointer-events="none"/>`;
      if (isLine(item.t)) return item.t === 'free' ? '' : item.p.map((point, index) => dot(point[0], point[1], index)).join('');
      if (isZone(item.t)) return `<rect x="${num(item.x)}" y="${num(item.y)}" width="${num(item.w)}" height="${num(item.h)}" fill="none" stroke="#3987e5" stroke-width="2" pointer-events="none"/>${dot(item.x + item.w, item.y + item.h, 'size')}`;
      return `<circle cx="${num(item.x)}" cy="${num(item.y)}" r="${num(reach(item))}" fill="none" stroke="#3987e5" stroke-width="3" stroke-dasharray="7 5" pointer-events="none"/>`;
    }
    function marks() {
      const rect = ([x1, y1, x2, y2], pad, style) => `<rect x="${num(x1 - pad)}" y="${num(y1 - pad)}" width="${num(x2 - x1 + pad * 2)}" height="${num(y2 - y1 + pad * 2)}" rx="5" pointer-events="none" ${style}/>`;
      const items = picked().map((index) => board.items[index]);
      return `${(sameGroup(picked()) ? [] : items).map((item) => rect(frameOf([item]), 3, 'fill="#3987e5" fill-opacity=".16" stroke="#3987e5" stroke-width="2"')).join('')}${items.length > 1 ? rect(frameOf(items), 9, 'fill="none" stroke="#fff" stroke-width="5" stroke-opacity=".8"') + rect(frameOf(items), 9, 'fill="none" stroke="#1f6fd1" stroke-width="3" stroke-dasharray="10 6"') : ''}${state.box ? rect(state.box, 0, 'fill="#3987e5" fill-opacity=".14" stroke="#1f6fd1" stroke-width="2"') : ''}`;
    }
    function draw(full) {
      svg.classList.toggle('is-placing', !['select', 'multi'].includes(state.tool));
      svg.innerHTML = `${background ? `<rect width="${W}" height="${H}" fill="#c4d79b"/><image href="${esc(background)}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid meet"/>` : fieldSvg(board.field, board.grass)}${board.items.map((item, index) => (shownAt(item, state.step) ? `<g data-i="${index}">${itemSvg(item, true)}</g>` : '')).join('')}${grouped() || state.box ? marks() : handles(current())}`;
      dialog.querySelector('[data-tb=undo]').disabled = !state.past.length;
      dialog.querySelector('[data-tb=redo]').disabled = !state.future.length;
      if (full) { drawEdit(); drawSide(); drawSteps(); }
    }
    function drawSteps() {
      const count = board.steps?.length || 1;
      dialog.querySelector('.tb-steps').innerHTML = `<strong>Animation</strong>${count > 1 ? board.steps.map((_, index) => `<button type="button" data-step="${index}" aria-pressed="${index === state.step}" aria-label="Étape ${index + 1}">${index + 1}</button>`).join('') : ''}<button type="button" data-tb="addStep" ${count >= 12 ? 'disabled' : ''}>+ Étape</button>${count > 1 ? '<button type="button" data-tb="dropStep">Supprimer l’étape</button><button type="button" class="is-main" data-tb="play">▶ Lire</button>' : ''}<p>${count > 1 ? 'Déplace les joueurs et le ballon à chaque étape. Une flèche tracée donne la trajectoire.' : 'Ajoute une étape, puis déplace les joueurs : le schéma s’anime.'}</p>`;
    }
    function drawSide() {
      const tool = (type, label) => `<button type="button" data-tool="${type}" aria-pressed="${state.tool === type}" aria-label="${label}" title="${label}">${type === 'select' ? '<svg viewBox="0 0 24 24"><path d="M6 3l12 9-6 1 3 7-3 1-3-7-3 4z" fill="#1d2c26"/></svg>' : type === 'multi' ? '<svg viewBox="0 0 32 24"><rect x="2" y="2" width="28" height="20" rx="2" fill="none" stroke="#1f6fd1" stroke-width="2" stroke-dasharray="4 3"/><circle cx="11" cy="12" r="4" fill="#1d2c26"/><circle cx="21" cy="12" r="4" fill="#1d2c26"/></svg>' : sampleOf(type, colorFor(type))}</button>`;
      const now = activeColor();
      const swatch = ([value, label]) => `<button type="button" data-color="${value}" aria-pressed="${value === now}" aria-label="${label}" title="${label}" style="background:${value}"></button>`;
      const top = side.scrollTop;
      side.innerHTML = `<h3>Choisir et dessiner</h3><div class="tb-grid">${tool('select', 'Déplacer')}${tool('multi', 'Sélectionner plusieurs éléments')}${Object.entries(LINES).map(([type, label]) => tool(type, label)).join('')}${Object.entries(ZONES).map(([type, label]) => tool(type, label)).join('')}${tool('text', 'Texte')}</div><h3>Joueurs et matériel</h3><div class="tb-grid">${tool('player', 'Joueur')}${Object.entries(GEAR).map(([type, [label]]) => tool(type, label)).join('')}</div><h3>Taille</h3><label class="tb-size"><svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="7" fill="currentColor"/></svg><input type="range" data-size min="40" max="250" step="5" value="${Math.round(activeSize() * 100)}" aria-label="Taille des objets"><svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="15" fill="currentColor"/></svg><output>${Math.round(activeSize() * 100)} %</output></label><h3>Couleur</h3><div class="tb-grid tb-colors">${COLORS.map(swatch).join('')}${(board.colors || []).filter((value) => !COLORS.some(([base]) => base === value)).map((value, index) => swatch([value, `couleur ajoutée ${index + 1}`])).join('')}<button type="button" class="tb-more" data-tb="wheel" aria-expanded="${!!state.wheel}" aria-label="Autre couleur" title="Autre couleur"></button></div>${state.wheel ? `<div class="tb-mix"><div class="tb-wheel" data-wheel tabindex="0" role="application" aria-label="Cercle des couleurs : glisse le curseur, ou utilise les flèches du clavier"><i></i><b></b></div><label>Luminosité<input type="range" data-light min="0" max="100" value="${Math.round(state.wheel.v * 100)}"></label><p>La couleur choisie s’ajoute à la barre, pour ce dessin seulement.</p><button type="button" data-tb="wheel">Terminé</button></div>` : ''}${background ? '' : `<h3>Terrain</h3><div class="tb-fields" role="group" aria-label="Terrain">${FIELDS.map(([value, label]) => `<button type="button" data-field="${value}" aria-pressed="${value === board.field}" aria-label="${label}" title="${label}">${fieldThumb(value, board.grass)}</button>`).join('')}</div><h3>Fond</h3><div class="tb-fields" role="group" aria-label="Fond">${[['gazon', 'Gazon'], ['clair', 'Vert clair']].map(([value, label]) => `<button type="button" data-grass="${value}" aria-pressed="${value === (board.grass === 'clair' ? 'clair' : 'gazon')}" aria-label="${label}" title="${label}">${fieldThumb('blank', value)}</button>`).join('')}</div>`}${options.formations && !background ? `<h3>Équipe entière</h3><div class="tb-row"><select data-formation-pick aria-label="Système">${Object.keys(options.formations).map((name) => `<option ${name === state.formation ? 'selected' : ''}>${name}</option>`).join('')}</select><button type="button" data-tb="team">Placer</button></div>` : ''}`;
      side.scrollTop = top;
      placeCursor();
    }
    function placeCursor() {
      const wheel = side.querySelector('[data-wheel]');
      if (!wheel || !state.wheel) return;
      const { h, s, v } = state.wheel;
      const angle = (h * Math.PI) / 180;
      const cursor = wheel.querySelector('b');
      Object.assign(cursor.style, { left: `${50 + 50 * s * Math.cos(angle)}%`, top: `${50 + 50 * s * Math.sin(angle)}%`, background: fromWheel(state.wheel) });
      wheel.querySelector('i').style.opacity = 1 - v;
    }
    // Couleur en cours de réglage : appliquée tout de suite, et gardée dans la barre de ce dessin (board.colors).
    function mix(change) {
      if (!state.held) { remember(); state.held = true; }
      Object.assign(state.wheel, change);
      const value = fromWheel(state.wheel);
      board.colors ||= [];
      // Autre élément ou autre outil : une nouvelle couleur, sans toucher à la précédente.
      const target = `${state.tool}/${picked()}`;
      if (state.wheel.target !== target) { state.wheel.target = target; delete state.wheel.slot; }
      if (state.wheel.slot === undefined) { if (board.colors.length >= 12) board.colors.shift(); state.wheel.slot = board.colors.length; }
      board.colors[state.wheel.slot] = value;
      paint(value);
      placeCursor();
      draw();
    }
    function release() {
      if (!state.held) return;
      state.held = false;
      draw(true);
    }
    function paint(value) {
      if (painted().length) painted().forEach((index) => { board.items[index].c = value; });
      else if (['select', 'multi', 'player', 'text'].includes(state.tool)) state.color = value;
      else state.colors[family(state.tool)] = value;
    }
    function resize(value) {
      if (!state.held) { remember(); state.held = true; }
      if (sized().length) sized().forEach((item) => { item.s = value; });
      // Avec un outil en main, les prochains objets gardent cette taille.
      if (!sized().length || !['select', 'multi'].includes(state.tool)) state.size = value;
      side.querySelector('.tb-size output').textContent = `${Math.round(value * 100)} %`;
      draw();
    }
    function drawEdit() {
      const item = current();
      const many = picked().length;
      const all = visible().length > 1 ? '<button type="button" data-tb="all">Tout sélectionner</button>' : '';
      const paste = clipboard ? '<button type="button" data-tb="paste">Coller</button>' : '';
      const several = visible().length > 1 ? '<button type="button" data-tool="multi">Sélectionner plusieurs</button>' : '';
      if (grouped()) {
        const done = state.tool === 'multi' ? '<button type="button" data-tool="select">Terminé</button>' : '<button type="button" data-tb="none">Désélectionner</button>';
        edit.innerHTML = many ? `<strong aria-live="polite">${sameGroup(picked()) ? `Groupe de ${many}` : `${many} élément${many > 1 ? 's' : ''}`}</strong><button type="button" class="is-main" data-tb="copy">Dupliquer</button>${many > 1 && !sameGroup(picked()) ? '<button type="button" data-tb="join">Grouper</button>' : ''}${picked().some((index) => board.items[index].g) ? '<button type="button" data-tb="split">Dégrouper</button>' : ''}<button type="button" data-tb="less">Réduire</button><button type="button" data-tb="more">Agrandir</button><button type="button" data-tb="flipX">Miroir ↔</button><button type="button" data-tb="flipY">Miroir ↕</button><button type="button" data-tb="store">Copier</button>${paste}<button type="button" data-tb="remove">Supprimer</button>${state.tool === 'multi' ? all : ''}${done}<p>${state.note || 'Glisse la sélection pour la déplacer.'}</p>` : `<p>Touche les éléments un par un, ou entoure-les en glissant le doigt.</p>${all}${paste}${done}`;
        return;
      }
      if (!item) { edit.innerHTML = `${several}${all}${paste}<p>${state.tool === 'select' ? (state.view.w < W - 1 ? 'Glisse une zone vide pour déplacer le schéma.' : 'Touche un objet pour le modifier, ou entoure-en plusieurs en glissant.') : isLine(state.tool) || isZone(state.tool) ? 'Glisse sur le terrain pour dessiner.' : 'Touche le terrain pour placer. Tu peux en placer plusieurs.'}</p>`; return; }
      const point = !isLine(item.t) && !isZone(item.t);
      edit.innerHTML = `${item.t === 'player' ? `<input data-e="n" maxlength="3" value="${esc(item.n)}" aria-label="Numéro (facultatif)" placeholder="N°" style="width:64px"><input data-e="name" maxlength="16" value="${esc(item.name)}" aria-label="Nom" placeholder="Nom">` : item.t === 'text' ? `<input data-e="n" maxlength="60" value="${esc(item.n)}" aria-label="Texte" placeholder="Texte" style="width:220px">` : ''}${point ? '<button type="button" data-tb="less" aria-label="Plus petit">A−</button><button type="button" data-tb="more" aria-label="Plus grand">A+</button>' : ''}${point && item.t !== 'player' && item.t !== 'ball' ? '<button type="button" data-tb="turn">Tourner</button>' : ''}<button type="button" data-tb="copy">Dupliquer</button><button type="button" data-tb="remove">Supprimer</button>${several}${isLine(item.t) && item.t !== 'free' ? '<p>Tire le point du milieu pour courber.</p>' : ''}`;
    }
    const select = (index) => { state.selected = index; state.group = []; draw(true); };
    const position = (event) => { const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [Math.max(0, Math.min(W, point.x)), Math.max(0, Math.min(H, point.y))]; };
    function placeAt(type, [x, y]) {
      remember();
      const color = colorFor(type);
      // Un joueur se pose sans numéro : il s'ajoute ensuite dans la case « N° ».
      board.items.push({ t: type, x: num(x), y: num(y), c: color, ...(state.size === 1 ? {} : { s: state.size }), ...(type === 'player' ? { n: '' } : type === 'text' ? { n: 'Texte' } : {}) });
      pick([board.items.length - 1]);
      if (type === 'text') state.tool = 'select';
      draw(true);
      if (type === 'text') { const field = edit.querySelector('[data-e=n]'); field.focus(); field.select(); }
    }
    function shift(item, dx, dy) {
      if (isLine(item.t)) item.p = item.p.map(([x, y]) => [x + dx, y + dy]);
      else { item.x += dx; item.y += dy; }
    }
    const tidy = (item) => { if (item.p) item.p = item.p.map((point) => point.map((value) => num(value))); ['x', 'y', 'w', 'h'].forEach((key) => { if (item[key] !== undefined) item[key] = num(item[key]); }); };
    // Animation : ajoute les flèches des autres étapes qui partent d'un élément choisi, pour dupliquer l'exercice complet.
    function linked(list) {
      if (!board.steps) return list;
      const ids = list.map((index) => board.items[index]).filter(isPoint).map((item) => item.i);
      const more = board.items.map((_, index) => index).filter((index) => { const item = board.items[index]; return !list.includes(index) && isLine(item.t) && item.e !== undefined && item.e !== state.step && ids.some((id) => { const at = board.steps[item.e]?.[id]; return at && Math.hypot(at[0] - item.p[0][0], at[1] - item.p[0][1]) < 55; }); });
      return [...list, ...more].sort((a, b) => a - b);
    }
    // Place libre pour une copie : à droite, à gauche, en dessous, au-dessus ; sinon légèrement décalée.
    function beside(frame) {
      const [wide, high] = [frame[2] - frame[0] + 14, frame[3] - frame[1] + 14];
      const centers = visible().map((index) => middle(frameOf([board.items[index]])));
      const room = [[wide, 0], [-wide, 0], [0, high], [0, -high]].find(([dx, dy]) => {
        const next = [frame[0] + dx, frame[1] + dy, frame[2] + dx, frame[3] + dy];
        return next[0] >= 0 && next[1] >= 0 && next[2] <= W && next[3] <= H && !centers.some((center) => inside(next, center));
      });
      state.note = room ? '' : 'Pas assez de place à côté : la copie est posée par-dessus. Glisse-la, ou réduis-la d’abord.';
      return room || [frame[2] + 28 > W ? -28 : 28, frame[3] + 28 > H ? -28 : 28];
    }
    // Ajoute des copies décalées ; dans une animation, elles suivent le même parcours que les originaux.
    function insert(items, [dx, dy]) {
      let next = Math.max(0, ...board.items.map((item) => item.i || 0));
      const from = board.items.length;
      // Une copie de groupe forme son propre groupe.
      const groups = new Map();
      const first = Math.max(0, ...board.items.map((item) => item.g || 0), ...items.map((item) => item.g || 0)) + 1;
      items.forEach((source) => {
        const item = clone(source);
        if (item.g) { if (!groups.has(item.g)) groups.set(item.g, first + groups.size); item.g = groups.get(item.g); }
        delete item.team;
        delete item.i;
        if (board.steps && isPoint(item)) {
          item.i = next += 1;
          board.steps.forEach((step) => { const [x, y] = step[source.i] || [source.x, source.y]; step[item.i] = [num(x + dx), num(y + dy)]; });
        }
        shift(item, dx, dy);
        tidy(item);
        board.items.push(item);
      });
      pick(visible().filter((index) => index >= from));
      draw(true);
    }
    // Réduire, agrandir, retourner : même calcul pour tous les éléments choisis, à toutes les étapes.
    function reshape(move, extra = () => {}) {
      keep();
      linked(picked()).forEach((index) => {
        const item = board.items[index];
        if (isLine(item.t)) item.p = item.p.map(move);
        else if (isZone(item.t)) {
          const [a, b] = [move([item.x, item.y]), move([item.x + item.w, item.y + item.h])];
          Object.assign(item, { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) });
        } else {
          [item.x, item.y] = move([item.x, item.y]);
          board.steps?.forEach((step) => { if (step[item.i]) step[item.i] = move(step[item.i]).map((value) => num(value)); });
          extra(item);
        }
        tidy(item);
      });
      draw(true);
    }
    const wholeFrame = () => { keep(); return frameOf(linked(picked()).map((index) => board.items[index]), board.steps); };
    function zoom(factor) {
      const points = picked().map((index) => board.items[index]).filter(isPoint);
      const frame = wholeFrame();
      state.note = '';
      if (points.some((item) => (item.s || 1) * factor < 0.35 || (item.s || 1) * factor > 3) || (factor > 1 && ((frame[2] - frame[0]) * factor > W || (frame[3] - frame[1]) * factor > H))) { state.note = factor > 1 ? 'Taille maximale atteinte.' : 'Taille minimale atteinte.'; draw(true); return; }
      remember();
      const [cx, cy] = middle(frame);
      reshape(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor], (item) => { item.s = num((item.s || 1) * factor * 100) / 100; });
    }
    function flip(axis) {
      remember();
      state.note = '';
      const center = middle(wholeFrame())[axis];
      // Les buts se retournent ; un texte, un joueur ou un jalon reste droit.
      reshape((point) => point.map((value, at) => (at === axis ? 2 * center - value : value)), (item) => { if (item.t === 'goal' || item.t === 'mini') item.r = ((axis ? 180 : 360) - (item.r || 0) + 360) % 360; else if (item.r && item.t !== 'text') item.r = (360 - item.r) % 360; });
    }
    // ——— Zoom : seul le schéma grandit (cadre « viewBox »), jamais les boutons autour ———
    const onBoard = (x, y) => { const point = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM().inverse()); return [point.x, point.y]; };
    const zoomed = () => state.view.w < W - 1;
    function setView({ x, y, w }) {
      const was = zoomed();
      const wide = Math.max(W / 6, Math.min(W, w));
      const high = (wide * H) / W;
      state.view = { x: Math.max(0, Math.min(W - wide, x)), y: Math.max(0, Math.min(H - high, y)), w: wide };
      svg.setAttribute('viewBox', `${state.view.x} ${state.view.y} ${wide} ${high}`);
      dialog.querySelector('[data-tb=zoomAll]').textContent = `${Math.round((W / wide) * 100)} %`;
      dialog.querySelector('[data-tb=zoomOut]').disabled = wide >= W;
      dialog.querySelector('[data-tb=zoomIn]').disabled = wide <= W / 6;
      svg.classList.toggle('is-zoomed', zoomed());
      if (was !== zoomed() && !picked().length) drawEdit();
    }
    // Le point du schéma placé sous le doigt ou la souris ne bouge pas.
    function zoomAt(wide, [x, y], anchor = onBoard(x, y)) {
      setView({ ...state.view, w: wide });
      const now = onBoard(x, y);
      setView({ x: state.view.x + anchor[0] - now[0], y: state.view.y + anchor[1] - now[1], w: state.view.w });
    }
    const center = () => { const box = svg.getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height / 2]; };
    const twoFingers = () => { const [a, b] = [...state.fingers.values()]; return { gap: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
    // Un deuxième doigt arrive : ce que le premier venait de commencer est annulé.
    function startPinch() {
      const { drag } = state;
      state.drag = null;
      state.box = null;
      svg.classList.remove('is-moving');
      if (state.placed !== null || (drag?.moved && !['box', 'pan'].includes(drag.mode))) restore(state.past.pop()); else if (drag) { if (drag.mode === 'box') pick(drag.chosen); draw(true); }
      state.placed = null;
      const { gap, mid } = twoFingers();
      state.pinch = { gap, wide: state.view.w, anchor: onBoard(...mid) };
    }
    dialog.addEventListener('wheel', (event) => {
      const over = svg.contains(event.target);
      if (!over && !event.ctrlKey) return;
      event.preventDefault();
      if (state.drag) return;
      const step = event.deltaY * (event.deltaMode ? 30 : 1);
      zoomAt(state.view.w * Math.exp(Math.max(-80, Math.min(80, step)) * (event.ctrlKey ? 0.008 : 0.0025)), over ? [event.clientX, event.clientY] : center());
    }, { passive: false });
    // iPhone et iPad : le pincement n'agrandit pas la page entière.
    ['gesturestart', 'gesturechange'].forEach((name) => dialog.addEventListener(name, (event) => event.preventDefault()));
    dialog.addEventListener('touchmove', (event) => { if (event.touches.length > 1) event.preventDefault(); }, { passive: false });
    svg.addEventListener('pointerdown', (event) => {
      if (event.button === 1 && !state.drag) { event.preventDefault(); svg.setPointerCapture(event.pointerId); state.drag = { id: event.pointerId, mode: 'pan', anchor: onBoard(event.clientX, event.clientY), from: [event.clientX, event.clientY] }; svg.classList.add('is-moving'); return; }
      if (event.button) return;
      state.fingers.set(event.pointerId, [event.clientX, event.clientY]);
      if (state.fingers.size === 2) { event.preventDefault(); svg.setPointerCapture(event.pointerId); startPinch(); return; }
      if (state.drag || state.pinch) return;
      event.preventDefault();
      if (dialog.contains(document.activeElement)) document.activeElement.blur?.();
      svg.setPointerCapture(event.pointerId);
      const at = position(event);
      const handle = event.target.closest('[data-h]')?.dataset.h;
      const hit = event.target.closest('[data-i]');
      const base = { id: event.pointerId, from: at, before: snapshot(), moved: false };
      if (handle !== undefined) { state.drag = { ...base, mode: 'handle', handle }; return; }
      if (isLine(state.tool) || isZone(state.tool)) { state.drag = { ...base, mode: 'new' }; pick([]); return; }
      const index = hit ? Number(hit.dataset.i) : -1;
      let chosen = picked();
      const several = state.tool === 'multi' || (state.tool === 'select' && (event.shiftKey || event.ctrlKey || event.metaKey));
      state.note = '';
      // Un groupe se prend d'un seul geste, comme un objet unique.
      const whole = hit && !several && !chosen.includes(index) && mates(index).length > 1 && (state.tool === 'select' || isPoint(board.items[index]));
      if (whole) { pick([index]); chosen = picked(); draw(); }
      if (several || whole || (state.tool === 'select' && (!hit || state.group.length))) {
        // Sur la sélection : on la déplace. À côté : on entoure, ou on déplace le schéma s'il est zoomé. Un simple appui ajoute, retire ou désélectionne.
        const own = chosen.includes(index) || (!hit && state.group.length && inside(frameOf(chosen.map((at2) => board.items[at2])), at));
        if (own || !hit || several) {
          const tap = () => { if (several) { if (hit) pick(chosen.includes(index) ? chosen.filter((value) => !mates(index).includes(value)) : [...chosen, index]); } else pick(hit ? [index] : []); };
          if (!own && !hit && !several && zoomed()) { state.drag = { id: base.id, mode: 'pan', anchor: onBoard(event.clientX, event.clientY), from: [event.clientX, event.clientY], tap }; svg.classList.add('is-moving'); return; }
          state.drag = { ...base, tap, ...(own ? { mode: 'group', list: chosen, start: clone(chosen.map((value) => board.items[value])), frame: frameOf(chosen.map((value) => board.items[value])) } : { mode: 'box', chosen: several ? chosen : [] }) };
          return;
        }
      }
      if (hit && (state.tool === 'select' || (!isZone(board.items[hit.dataset.i].t) && !isLine(board.items[hit.dataset.i].t)))) {
        state.drag = { ...base, mode: 'move', start: JSON.parse(JSON.stringify(board.items[hit.dataset.i])) };
        select(Number(hit.dataset.i));
        return;
      }
      placeAt(state.tool, at);
      state.placed = event.pointerId;
    });
    svg.addEventListener('pointermove', (event) => {
      const { drag } = state;
      if (state.fingers.has(event.pointerId)) state.fingers.set(event.pointerId, [event.clientX, event.clientY]);
      if (state.pinch) { if (state.fingers.size === 2) { const { gap, mid } = twoFingers(); zoomAt((state.pinch.wide * state.pinch.gap) / gap, mid, state.pinch.anchor); } return; }
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.mode === 'pan') { if (!drag.moved && Math.hypot(event.clientX - drag.from[0], event.clientY - drag.from[1]) < 5) return; drag.moved = true; zoomAt(state.view.w, [event.clientX, event.clientY], drag.anchor); return; }
      const at = position(event);
      const [dx, dy] = [at[0] - drag.from[0], at[1] - drag.from[1]];
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) { drag.moved = true; if (drag.mode !== 'box') remember(drag.before); }
      if (drag.mode === 'box') {
        state.box = [Math.min(at[0], drag.from[0]), Math.min(at[1], drag.from[1]), Math.max(at[0], drag.from[0]), Math.max(at[1], drag.from[1])];
        // Une zone doit être entourée en entier ; pour le reste, le milieu suffit.
        pick([...drag.chosen, ...visible().filter((value) => { const frame = frameOf([board.items[value]]); return isZone(board.items[value].t) ? inside(state.box, frame) && inside(state.box, frame.slice(2)) : inside(state.box, middle(frame)); })]);
        draw();
        return;
      }
      if (drag.mode === 'group') {
        const [x1, y1, x2, y2] = drag.frame;
        const hold = (value, low, high) => Math.min(Math.max(value, Math.min(0, low)), Math.max(0, high));
        drag.list.forEach((value, place) => { const item = board.items[value]; Object.assign(item, clone(drag.start[place])); shift(item, hold(dx, -x1, W - x2), hold(dy, -y1, H - y2)); });
        draw();
        return;
      }
      if (drag.mode === 'new') {
        if (drag.index === undefined) {
          drag.index = board.items.length;
          const c = colorFor(state.tool);
          board.items.push(isZone(state.tool) ? { t: state.tool, c } : { t: state.tool, c, p: [drag.from], ...(board.steps ? { e: state.step } : {}) });
          pick([drag.index]);
        }
        const item = board.items[drag.index];
        if (isZone(item.t)) Object.assign(item, { x: Math.min(at[0], drag.from[0]), y: Math.min(at[1], drag.from[1]), w: Math.max(12, Math.abs(dx)), h: Math.max(12, Math.abs(dy)) });
        else if (item.t === 'free') { const last = item.p.at(-1); if (Math.hypot(at[0] - last[0], at[1] - last[1]) > 5) item.p.push(at.map((value) => num(value))); } else item.p = [drag.from, [(drag.from[0] + at[0]) / 2, (drag.from[1] + at[1]) / 2], at];
      } else {
        const item = current();
        if (drag.mode === 'move') { Object.assign(item, JSON.parse(JSON.stringify(drag.start))); shift(item, dx, dy); } else if (drag.handle === 'size') { item.w = Math.max(12, at[0] - item.x); item.h = Math.max(12, at[1] - item.y); } else {
          const index = Number(drag.handle);
          // Déplacer un bout garde la courbure ; le point du milieu règle la courbure.
          if (index !== 1) { const old = item.p[index]; item.p[1] = [item.p[1][0] + (at[0] - old[0]) / 2, item.p[1][1] + (at[1] - old[1]) / 2]; }
          item.p[index] = at;
        }
      }
      draw();
    });
    const finish = (event) => {
      const { drag } = state;
      state.fingers.delete(event.pointerId);
      if (state.placed === event.pointerId) state.placed = null;
      if (state.pinch) { if (!state.fingers.size) state.pinch = null; return; }
      if (drag?.mode === 'pan') { if (drag.id !== event.pointerId) return; state.drag = null; svg.classList.remove('is-moving'); if (!drag.moved && event.type === 'pointerup' && drag.tap) { drag.tap(); draw(true); } return; }
      if (!drag || drag.id !== event.pointerId) return;
      state.drag = null;
      state.box = null;
      if (drag.moved) picked().forEach((index) => tidy(board.items[index])); else if (event.type === 'pointerup') drag.tap?.();
      draw(true);
    };
    svg.addEventListener('pointerup', finish);
    svg.addEventListener('pointercancel', finish);
    // Un élément se choisit d'un appui, ou se glisse directement jusqu'au terrain.
    side.addEventListener('pointerdown', (event) => {
      const button = event.target.closest('[data-tool]');
      if (!button) return;
      const type = button.dataset.tool;
      const start = [event.clientX, event.clientY];
      const up = (end) => {
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (end.type !== 'pointerup' || isLine(type) || isZone(type) || type === 'select' || type === 'multi' || Math.hypot(end.clientX - start[0], end.clientY - start[1]) < 12) return;
        const box = svg.getBoundingClientRect();
        if (end.clientX > box.left && end.clientX < box.right && end.clientY > box.top && end.clientY < box.bottom) { state.tool = 'select'; placeAt(type, position(end)); }
      };
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
    function setColor(value) {
      if (painted().length) remember();
      paint(value);
      if (state.wheel) state.wheel = toWheel(value);
      draw(true);
    }
    // Le curseur du cercle suit le doigt, même s'il sort du cercle.
    side.addEventListener('pointerdown', (event) => {
      const wheel = event.target.closest('[data-wheel]');
      if (!wheel || event.button) return;
      event.preventDefault();
      wheel.focus({ preventScroll: true });
      const move = (next) => {
        if (next.pointerId !== event.pointerId) return;
        const box = wheel.getBoundingClientRect();
        const [x, y] = [(next.clientX - box.left) / box.width - 0.5, (next.clientY - box.top) / box.height - 0.5];
        mix({ h: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(x, y) * 2), v: state.wheel.v || 1 });
      };
      const end = (last) => {
        if (last.pointerId !== event.pointerId) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        release();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
      move(event);
    });
    side.addEventListener('input', (event) => {
      if (event.target.matches('[data-size]')) resize(Number(event.target.value) / 100);
      else if (event.target.matches('[data-light]')) mix({ v: Number(event.target.value) / 100 });
    });
    side.addEventListener('change', (event) => {
      const key = ['size', 'light'].find((name) => name in event.target.dataset);
      if (key) { release(); side.querySelector(`[data-${key}]`)?.focus({ preventScroll: true }); }
    });
    function placeTeam() {
      const slots = options.formations[state.formation || Object.keys(options.formations)[0]];
      const color = state.color;
      remember();
      board.items = board.items.filter((item) => !(item.t === 'player' && item.c === color && item.team));
      const right = board.field === 'full' && board.items.some((item) => item.team);
      slots.forEach((slot, index) => {
        const depth = (95 - slot.y) / 90;
        const across = slot.x / 100;
        const [x, y] = board.field === 'full' ? (right ? [870 - depth * 400, 25 + (1 - across) * 550] : [30 + depth * 400, 25 + across * 550]) : board.field === 'halfDown' ? [across * 727 + 87, 555 - depth * 520] : [(1 - across) * 727 + 87, 45 + depth * 520];
        board.items.push({ t: 'player', team: true, x: num(x), y: num(y), c: color, n: String(index + 1) });
      });
      pick([]);
      state.tool = 'select';
      draw(true);
    }
    async function save(button) {
      button.disabled = true;
      let ok = false;
      // L'image de la fiche montre toujours la première étape.
      keep();
      load(0);
      draw(true);
      try { ok = await options.save({ data: await boardImage(board, background), board }); } catch { ok = false; }
      if (ok) { dialog.close(); dialog.remove(); return; }
      button.disabled = false;
      edit.innerHTML = '<p role="alert"><strong>Enregistrement impossible.</strong> Vérifie ta connexion et réessaie : ton dessin est toujours là.</p>';
    }
    const close = () => {
      const leave = () => { dialog.close(); dialog.remove(); };
      if (state.changed && options.confirm) options.confirm('Quitter sans enregistrer ?', 'Ton dessin sera perdu.', 'Quitter', leave); else leave();
    };
    const actions = {
      zoomIn: () => zoomAt(state.view.w / 1.4, center()),
      zoomOut: () => zoomAt(state.view.w * 1.4, center()),
      zoomAll: () => setView({ x: 0, y: 0, w: W }),
      wheel: () => { state.wheel = state.wheel ? null : { ...toWheel(activeColor()) }; draw(true); if (state.wheel) side.querySelector('.tb-mix').scrollIntoView({ block: 'nearest' }); },
      undo: () => { if (state.past.length) { state.future.push(snapshot()); restore(state.past.pop()); } },
      redo: () => { if (state.future.length) { state.past.push(snapshot()); restore(state.future.pop()); } },
      clear: () => { if (board.items.length) { remember(); board.items = []; delete board.steps; state.step = 0; select(-1); } },
      image: async () => download(await boardImage({ ...board, items: board.items.filter((item) => shownAt(item, state.step)).map(({ e, ...item }) => item) }, background, 2), 'schema.jpg'),
      addStep: () => {
        remember();
        if (!board.steps) { board.steps = [{}]; board.items.forEach((item) => { if (isLine(item.t)) item.e = 0; }); }
        keep();
        board.items.forEach((item) => { if (item.e > state.step) item.e += 1; });
        board.steps.splice(state.step + 1, 0, JSON.parse(JSON.stringify(board.steps[state.step])));
        load(state.step + 1);
        state.tool = 'select';
        draw(true);
      },
      dropStep: () => {
        remember();
        const gone = state.step;
        board.items = board.items.filter((item) => item.e !== gone);
        board.items.forEach((item) => { if (item.e > gone) item.e -= 1; });
        board.steps.splice(gone, 1);
        load(Math.max(0, gone - 1));
        if (board.steps.length < 2) { delete board.steps; board.items.forEach((item) => { delete item.e; delete item.i; }); }
        draw(true);
      },
      play: () => { keep(); playBoard({ board: JSON.parse(JSON.stringify(board)), background, title: options.title }); },
      close,
      team: placeTeam,
      all: () => { state.tool = 'select'; state.note = ''; pick(visible()); draw(true); },
      none: () => select(-1),
      join: () => {
        if (picked().length < 2 || sameGroup(picked())) return;
        remember();
        const g = Math.max(0, ...board.items.map((item) => item.g || 0)) + 1;
        picked().forEach((index) => { board.items[index].g = g; });
        state.tool = 'select';
        state.note = 'Groupé : un seul appui le choisit en entier.';
        draw(true);
      },
      split: () => { const list = picked(); if (!list.some((index) => board.items[index].g)) return; remember(); list.forEach((index) => { delete board.items[index].g; }); state.note = ''; draw(true); },
      flipX: () => flip(0),
      flipY: () => flip(1),
      store: () => { clipboard = picked().map((index) => { const { i, e, team, ...item } = clone(board.items[index]); return item; }); state.note = 'Copié. Tu peux le coller ici, ou dans le schéma d’un autre exercice.'; draw(true); },
      paste: () => {
        if (!clipboard?.length) return;
        remember();
        const items = clone(clipboard).map((item) => (board.steps && isLine(item.t) ? { ...item, e: state.step } : item));
        const frame = frameOf(items);
        const busy = visible().some((index) => inside(frame, middle(frameOf([board.items[index]]))));
        state.tool = 'select';
        state.note = '';
        insert(items, busy ? beside(frame) : [0, 0]);
      },
      less: () => { if (grouped()) { zoom(0.9); return; } remember(); current().s = Math.max(0.5, num(((current().s || 1) - 0.15) * 100) / 100); draw(true); },
      more: () => { if (grouped()) { zoom(1 / 0.9); return; } remember(); current().s = Math.min(3, num(((current().s || 1) + 0.15) * 100) / 100); draw(true); },
      turn: () => { remember(); current().r = ((current().r || 0) + 45) % 360; draw(true); },
      copy: () => {
        remember();
        const list = grouped() ? linked(picked()) : picked();
        insert(list.map((index) => board.items[index]), grouped() ? beside(wholeFrame()) : [28, 28]);
      },
      remove: () => { remember(); const gone = grouped() ? linked(picked()) : picked(); board.items = board.items.filter((_, index) => !gone.includes(index)); select(-1); },
    };
    dialog.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.tool) { const next = button.dataset.tool; if (next !== 'multi' && !(next === 'select' && state.tool === 'multi')) pick([]); state.tool = next; state.note = ''; draw(true); } else if (button.dataset.color) setColor(button.dataset.color);
      else if (button.dataset.field || button.dataset.grass) {
        const key = button.dataset.field ? 'field' : 'grass';
        if (board[key] !== button.dataset[key]) { remember(); board[key] = button.dataset[key]; draw(true); }
        side.querySelector(`[data-${key}="${board[key]}"]`)?.focus({ preventScroll: true });
      }
      else if (button.dataset.step) { keep(); load(Number(button.dataset.step)); draw(true); }
      else if (button.dataset.tb === 'save') save(button);
      else actions[button.dataset.tb]?.();
    });
    dialog.addEventListener('change', (event) => {
      const { target } = event;
      if (target.matches('[data-formation-pick]')) state.formation = target.value;
    });
    dialog.addEventListener('input', (event) => { const key = event.target.dataset.e; if (key && current()) { remember(); current()[key] = event.target.value; draw(); } });
    dialog.addEventListener('keydown', (event) => {
      if (event.target.matches('input,select')) return;
      if (event.target.matches('[data-wheel]') && /^Arrow/.test(event.key)) {
        event.preventDefault();
        const { h, s, v } = state.wheel;
        mix({ h: (h + { ArrowLeft: -6, ArrowRight: 6 }[event.key] + 360 || h) % 360, s: Math.max(0, Math.min(1, s + ({ ArrowUp: 0.05, ArrowDown: -0.05 }[event.key] || 0))), v: v || 1 });
        release();
        side.querySelector('[data-wheel]')?.focus({ preventScroll: true });
        return;
      }
      const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[event.key];
      if ((event.ctrlKey || event.metaKey) && /^[zy]$/i.test(event.key)) { event.preventDefault(); actions[/y/i.test(event.key) || event.shiftKey ? 'redo' : 'undo'](); } else if ((event.ctrlKey || event.metaKey) && /^[acdgv]$/i.test(event.key)) { event.preventDefault(); const key = event.key.toLowerCase(); if (key === 'a') actions.all(); else if (key === 'g') actions[event.shiftKey ? 'split' : 'join'](); else if (key === 'v') actions.paste(); else if (picked().length) actions[key === 'c' ? 'store' : 'copy'](); } else if (picked().length && (event.key === 'Delete' || event.key === 'Backspace')) { event.preventDefault(); actions.remove(); } else if (picked().length && step) { event.preventDefault(); remember(); picked().forEach((index) => shift(board.items[index], ...step)); draw(); }
    });
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
    dialog.showModal();
    setView(state.view);
    draw(true);
    return dialog;
  }

  // ——— Composition d'équipe ———
  // Terrain couché, attaque vers la droite. Les postes gardent leurs coordonnées (x : largeur, y : 89 = gardien).
  const XI_W = 1082;
  const XI_H = 772;
  const SHIRT = 'M-14-34L-36-23-29-3-21-7V38H21V-7L29-3 36-23 14-34Q0-23-14-34Z';
  const PATTERNS = [['bands', 'Bandes en biais'], ['plain', 'Uni'], ['stripes', 'Rayures'], ['hoops', 'Cerceaux'], ['half', 'Moitié'], ['sash', 'Écharpe']];
  const measure = document.createElement('canvas').getContext('2d');
  const textWide = (text, size) => { measure.font = `${size}px ${FONT}`; return measure.measureText(text).width; };
  function shirtSvg(kit, number, id) {
    const c1 = hex(kit.c1);
    const c2 = hex(kit.c2, '#ffffff');
    const line = (path, width) => `<path d="${path}" stroke="${c2}" stroke-width="${width}"/>`;
    const art = { bands: line('M-31-30L-12-2', 5) + line('M-22-34L-3-6', 5) + line('M2 14L24 46', 8), stripes: [-26, -10, 6, 22].map((x) => `<rect x="${x}" y="-36" width="8" height="76" fill="${c2}"/>`).join(''), hoops: [-24, -8, 8, 24].map((y) => `<rect x="-38" y="${y}" width="76" height="8" fill="${c2}"/>`).join(''), half: `<rect x="0" y="-36" width="38" height="76" fill="${c2}"/>`, sash: `<path d="M-38-30L22 42 40 42-20-30Z" fill="${c2}"/>` }[kit.p] || '';
    return `<defs><clipPath id="${id}"><path d="${SHIRT}"/></clipPath></defs><path d="${SHIRT}" fill="${c1}"/><g clip-path="url(#${id})">${art}</g><path d="${SHIRT}" fill="none" stroke="#0004" stroke-width="1.5" stroke-linejoin="round"/><path d="M-14-34Q0-23 14-34" fill="none" stroke="${c2}" stroke-width="5"/>${number ? `<text y="17" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="28" fill="${ink(c1)}" stroke="${isLight(c1) ? '#fff' : '#111'}" stroke-width="4" paint-order="stroke">${esc(number)}</text>` : ''}`;
  }
  const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
  const compoSpot = (slot) => [145 + (89 - Math.max(0, Math.min(97, slot.y))) * 9.8, Math.max(7, Math.min(91, slot.x)) * 7.52 - 5.4];
  const compoPlace = (slot) => { const [x, y] = compoSpot(slot); return `translate(${num(x)} ${num(y)})`; };
  // Remplaçants en bas du terrain, à la suite ; une nouvelle ligne si besoin.
  function benchRows(compo) {
    const rows = [[]];
    let x = 42;
    [...(compo.subs || []).filter((item) => item.name).map((item) => item.name), ...(compo.coach ? [`Entraîneur : ${compo.coach}`] : [])].forEach((text) => {
      const width = textWide(text, 23) + 12;
      if (x + width > XI_W - 20 && rows.at(-1).length) { rows.push([]); x = 42; }
      rows.at(-1).push({ text, x, width });
      x += width + 14;
    });
    return rows;
  }
  const compoHeight = (compo) => XI_H + (benchRows(compo).length - 1) * 42;
  function compoField(compo) {
    const height = compoHeight(compo);
    const grass = compo.pitch === 'simple' ? `<rect width="${XI_W}" height="${height}" fill="#4f8f4a"/>` : `<defs><pattern id="xi-grass" width="84" height="84" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="84" height="84" fill="#649e54"/><rect width="42" height="84" fill="#2f6b2a" fill-opacity=".2"/><rect width="84" height="42" fill="#2f6b2a" fill-opacity=".14"/></pattern></defs><rect width="${XI_W}" height="${height}" fill="url(#xi-grass)"/>`;
    const half = '<path d="M28 190H189V596H28M28 295H87V481H28M28 351H9V431H28M189 312A90 90 0 0 1 189 466M48 52A20 20 0 0 1 28 72M28 706A20 20 0 0 1 48 726"/><circle cx="143" cy="389" r="3.5" fill="#fff"/>';
    return `${grass}<g fill="none" stroke="#fff" stroke-width="3"><rect x="28" y="52" width="1032" height="674"/><path d="M544 52V726"/><circle cx="544" cy="389" r="90"/><circle cx="544" cy="389" r="3.5" fill="#fff"/>${half}<g transform="matrix(-1 0 0 1 1088 0)">${half}</g></g>`;
  }
  // zoom : maillots et noms agrandis quand le terrain est affiché en petit (téléphone).
  function compoPlayers(compo, { logo = '', edit = false, zoom = 1 } = {}) {
    const players = compo.slots.map((slot, index) => {
      const name = cut(slot.name || (edit ? slot.code : ''), 16);
      const second = slot.name ? cut(slot.name2 || '', 18) : '';
      const width = Math.max(48, textWide(name, 23) + 14, textWide(second, 18) + 14);
      const label = `${slot.code} : ${slot.name ? [slot.name, slot.name2].filter(Boolean).join(' / ') : 'à choisir'}`;
      return `<g ${edit ? `data-slot="${index}" tabindex="0" role="button" aria-label="${esc(label)}" style="cursor:grab"` : ''} transform="${compoPlace(slot)}" ${edit && !slot.name ? 'opacity=".7"' : ''}>${zoom === 1 ? '' : `<g transform="scale(${zoom})">`}${edit ? '<rect x="-52" y="-34" width="104" height="106" fill="#0000"/>' : ''}<g transform="scale(.82)">${shirtSvg(index ? compo.kit : compo.gk, compo.mark === 'number' ? slot.number : '', `xi-${index}`)}${logo && compo.mark === 'logo' ? `<image href="${esc(logo)}" x="-14" y="-15" width="28" height="28"/>` : ''}</g>${name ? `<rect x="${num(-width / 2)}" y="33" width="${num(width)}" height="${second ? 68 : 36}" rx="9" fill="#22326e"/><text y="59" text-anchor="middle" font-family="${FONT}" font-size="23" fill="#fff">${esc(name)}</text>${second ? `<text y="85" text-anchor="middle" font-family="${FONT}" font-size="18" fill="#ffd21e">${esc(second)}</text>` : ''}` : ''}${compo.captain === index ? `<g transform="translate(30 -26)"><circle r="12" fill="#ffd21e" stroke="#111" stroke-width="1.5"/><text y="5.5" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="15" fill="#111">C</text></g>` : ''}${zoom === 1 ? '' : '</g>'}</g>`;
    }).join('');
    const bench = benchRows(compo).map((row, line) => row.map((item) => `<rect x="${num(item.x)}" y="${731 + line * 42}" width="${num(item.width)}" height="36" rx="9" fill="#22326e" fill-opacity=".62"/><text x="${num(item.x + item.width / 2)}" y="${757 + line * 42}" text-anchor="middle" font-family="${FONT}" font-size="23" fill="#e8eef0">${esc(item.text)}</text>`).join('')).join('');
    return players + bench;
  }
  const compoWrap = (compo, content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${XI_W} ${compoHeight(compo)}" width="${XI_W}" height="${compoHeight(compo)}">${content}</svg>`;
  const compoSvg = (compo, { logo = '', edit = false, zoom = 1 } = {}) => compoWrap(compo, `${compoField(compo)}${logo ? `<image href="${esc(logo)}" x="474" y="319" width="140" height="140" opacity=".2"/>` : ''}${compoPlayers(compo, { logo, edit, zoom })}`);
  // Image du terrain seul. Le logo est dessiné à part : certains téléphones ignorent une image placée dans un SVG.
  async function compoImage(compo, logo, type = 'image/png') {
    const [height, scale] = [compoHeight(compo), 2];
    const canvas = document.createElement('canvas');
    canvas.width = XI_W * scale;
    canvas.height = height * scale;
    const context = canvas.getContext('2d');
    context.scale(scale, scale);
    const badge = logo ? await loadImage(logo).catch(() => null) : null;
    context.drawImage(await loadImage(svgUrl(compoWrap(compo, compoField(compo)))), 0, 0, XI_W, height);
    if (badge) { context.globalAlpha = 0.2; context.drawImage(badge, 474, 319, 140, 140); context.globalAlpha = 1; }
    context.drawImage(await loadImage(svgUrl(compoWrap(compo, compoPlayers(compo)))), 0, 0, XI_W, height);
    if (badge && compo.mark === 'logo') compo.slots.forEach((slot) => { const [x, y] = compoSpot(slot); context.drawImage(badge, x - 11.5, y - 12.3, 23, 23); });
    if (type === 'image/jpeg') return { data: canvas.toDataURL(type, 0.93), width: canvas.width, height: canvas.height };
    return new Promise((resolve) => canvas.toBlob(resolve, type));
  }
  // Position d'un point de l'écran sur le terrain, en coordonnées de poste.
  function compoPoint(svg, event) {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [Math.max(7, Math.min(91, (point.y + 5.4) / 7.52)), Math.max(0, Math.min(97, 89 - (point.x - 145) / 9.8))].map((value) => num(value));
  }

  window.SuiviTactique = { openBoard, playBoard, canPlay, trackOf, boardSvg, boardImage, compoSvg, compoImage, compoPoint, compoPlace, PATTERNS };
})();
