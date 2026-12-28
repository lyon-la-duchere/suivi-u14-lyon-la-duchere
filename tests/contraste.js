// Contrôle des contrastes (thème clair ou sombre) : liste les textes visibles sous le seuil WCAG AA (4,5 ; 3 pour les grands).
window.contrastes = (win = window) => {
  const parse = (text) => { const n = text.match(/[\d.]+/g)?.map(Number) || [0, 0, 0, 0]; return /srgb/.test(text) ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1] : [n[0], n[1], n[2], n[3] ?? 1]; };
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const ground = (node) => {
    const layers = [];
    for (let el = node; el; el = el.parentElement) {
      const style = win.getComputedStyle(el);
      if (/gradient|url/.test(style.backgroundImage)) return null;
      const color = parse(style.backgroundColor);
      if (color[3]) layers.push(color);
      if (color[3] === 1) break;
    }
    return layers.reverse().reduce((under, top) => over(top, under), win.document.documentElement.classList.contains('theme-dark') ? [14, 14, 16, 1] : [255, 255, 255, 1]);
  };
  const found = new Map();
  win.document.querySelectorAll('body *').forEach((el) => {
    const text = [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.data.trim()).join('');
    const box = el.getBoundingClientRect();
    if (!text || !box.width || !box.height || el.closest('option,script,style,[hidden],:disabled')) return;
    const style = win.getComputedStyle(el);
    if (style.visibility === 'hidden' || Number(style.opacity) < 0.6) return;
    const under = ground(el);
    if (!under) return;
    const front = over(parse(el.namespaceURI.includes('svg') ? style.fill : style.color), under);
    const [a, b] = [lum(front.slice(0, 3)), lum(under.slice(0, 3))].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const size = parseFloat(style.fontSize);
    if (ratio >= (size >= 24 || (size >= 18.6 && Number(style.fontWeight) >= 700) ? 3 : 4.5)) return;
    const name = `${el.tagName.toLowerCase()}.${el.getAttribute('class') || ''} < ${el.parentElement.getAttribute('class') || el.parentElement.id || el.parentElement.tagName}`;
    if (!found.has(name)) found.set(name, `${ratio.toFixed(1)} ${name} « ${text.slice(0, 24)} » ${front.slice(0, 3).map(Math.round)} / ${under.slice(0, 3).map(Math.round)}`);
  });
  return [...found.values()];
};
