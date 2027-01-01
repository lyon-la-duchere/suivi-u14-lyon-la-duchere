// ——— Mode sombre : de vraies couleurs sombres, tirées des styles clairs de l'appli ———
// Règle : plus un élément est proche, plus il est clair (fond < cartes < zones dans les cartes < fenêtres).
// Chaque couleur est traduite selon son rôle (fond, texte, bordure). Le résultat ne vaut que pour l'écran :
// les impressions restent en clair, et un nouvel écran suit le thème sans rien écrire de plus.
(function () {
  const BASE = `@media screen{html.theme-dark{color-scheme:dark;--d0:#0e0e10;--d1:#1b1b1e;--d2:#27272b;--d3:#47474e;--dl:#38383e;--dtx:#f2f2f4;--dtx2:#d2d2d8;--dmut:#a9a9b1;--dred:#ff98a2;--dacc:#a81a30}
    html.theme-dark dialog,html.theme-dark .bottom-nav,html.theme-dark #portal-app .secure-nav{--d0:#232327;--d1:#2a2a2f;--d2:#37373d;--d3:#55555d;--dl:#4b4b53}
    html.theme-dark:root{--t-ink:var(--dtx);--t-ink2:var(--dtx2);--t-mut:var(--dmut);--t-line:var(--dl);--t-soft:var(--d2);--t-bg:var(--d0);--t-accsoft:#3a1a20;--t-acc:var(--dred);--t-acc2:var(--dred)}
    html.theme-dark dialog,html.theme-dark .bottom-nav,html.theme-dark #portal-app .secure-nav{--t-line:var(--dl);--t-soft:var(--d2);--t-bg:var(--d0)}
    html.theme-dark,html.theme-dark body{background:var(--d0);color:var(--dtx)}html.theme-dark dialog{background:var(--d1);color:var(--dtx)}html.theme-dark dialog::backdrop{background:#000a}
    html.theme-dark.theme-dark .pp-level:is(.l-light,.l-adapted,.l-indiv){color:#1c1c1e}html.theme-dark.theme-dark .fx .fx-ink{color:var(--c2)}html.theme-dark.theme-dark body .planif .pl-strip .is-active,html.theme-dark.theme-dark body .planif .pl-strip .is-active *{color:var(--bg)}}`;
  // Variables du thème clair → équivalent sombre quand elles servent de fond.
  const BACK = { 't-ink': 'd3', 't-ink2': 'd3', 't-mut': 'd3', 't-acc': 'dacc', 't-acc2': 'dacc', green: 'dacc', green2: 'dacc', coral: 'dacc', 't-soft': 'd2', paper: 'd0', 't-bg': 'd0' };
  const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1] };
  const COLOR = /rgba?\([^)]*\)|#[0-9a-f]{3,8}\b|\b(?:white|black)\b/gi;
  const parse = (text) => {
    const low = text.toLowerCase();
    if (NAMED[low]) return NAMED[low];
    if (low[0] === '#') {
      const hex = low.length < 6 ? [...low.slice(1)].map((c) => c + c).join('') : low.slice(1);
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(hex.length > 6 ? parseInt(hex.slice(6), 16) / 255 : 1);
    }
    const parts = low.match(/[\d.]+%?/g).map((part) => (part.endsWith('%') ? parseFloat(part) / 100 : Number(part)));
    return [parts[0], parts[1], parts[2], parts[3] ?? 1];
  };
  const toHsl = ([r, g, b]) => {
    const [x, y, z] = [r / 255, g / 255, b / 255];
    const max = Math.max(x, y, z), min = Math.min(x, y, z), d = max - min, l = (max + min) / 2;
    const h = !d ? 0 : max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
    return { h: Math.round(h * 60), s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l, d };
  };
  const hsl = (h, s, l) => `hsl(${h} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
  // Les gris (même légèrement teintés) passent par les niveaux du thème ; les vraies couleurs gardent leur teinte.
  const back = (text) => {
    const rgb = parse(text);
    if (rgb[3] < 0.6) return text;
    const { h, s, l, d } = toHsl(rgb);
    if (l > 0.985) return 'var(--d1)';
    if (d < 0.05) return l > 0.85 ? 'var(--d2)' : l > 0.6 ? 'var(--d3)' : l < 0.3 ? 'var(--d3)' : text;
    if (l > 0.82) return hsl(h, Math.min(s, 0.42), 0.17);
    return l < 0.2 && d < 0.12 ? 'var(--d3)' : text;
  };
  const ink = (text) => {
    const rgb = parse(text);
    if (rgb[3] < 0.35) return text;
    const { h, s, l, d } = toHsl(rgb);
    if (l > 0.72) return text;
    if (d < (l < 0.2 ? 0.2 : 0.14)) return l < 0.2 ? 'var(--dtx)' : l < 0.36 ? 'var(--dtx2)' : 'var(--dmut)';
    return hsl(h, Math.min(s, 0.85), 0.75);
  };
  const line = (text) => {
    const rgb = parse(text);
    if (rgb[3] < 0.6) return text;
    const { h, s, l, d } = toHsl(rgb);
    if (l > 0.985) return 'var(--d1)';
    if (d < 0.08) return l > 0.6 ? 'var(--dl)' : 'var(--dmut)';
    return l > 0.8 ? hsl(h, Math.min(s, 0.4), 0.32) : l < 0.4 ? hsl(h, Math.min(s, 0.7), 0.6) : text;
  };
  const swap = (value, fn) => value.split(/(url\((?:"[^"]*"|[^)]*)\))/).map((part, i) => (i % 2 ? part : part.replace(COLOR, fn))).join('');
  const backVars = (value) => value.replace(/var\(\s*--([\w-]+)\s*(?=[,)])/g, (all, name) => (BACK[name] ? `var(--${BACK[name]}` : all));
  // Couleur vive gardée en fond (étiquette du planning, note…) : son texte sombre doit rester sombre.
  const vivid = (value) => {
    if (/color-mix/.test(value)) return false;
    if (/var\(--c\)|var\(--dot\)/.test(value)) return true;
    const found = value.match(COLOR);
    if (!found || /url\(/.test(value)) return false;
    const rgb = parse(found[0]);
    const { l, d } = toHsl(rgb);
    return rgb[3] > 0.6 && d >= 0.12 && l > 0.45 && l <= 0.82;
  };
  const split = (text, mark) => {
    const parts = [];
    let depth = 0, quote = '', from = 0;
    for (let i = 0; i < text.length; i += 1) {
      const c = text[i];
      if (quote) { if (c === '\\') i += 1; else if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c;
      else if (c === '(' || c === '[') depth += 1;
      else if (c === ')' || c === ']') depth -= 1;
      else if (c === mark && !depth) { parts.push(text.slice(from, i)); from = i + 1; }
    }
    return [...parts, text.slice(from)].map((part) => part.trim()).filter(Boolean);
  };
  const declarations = (text) => {
    const list = split(text, ';').map((item) => { const at = item.indexOf(':'); return [item.slice(0, at).trim(), item.slice(at + 1).trim()]; });
    const ground = list.find(([name]) => name === 'background' || name === 'background-color')?.[1] || '';
    const dark = vivid(ground);
    // Fond foncé sans texte propre (barre de progression, trait) : il devient clair pour rester visible.
    const bar = /height: 100%|position: absolute/.test(text) && !list.some(([name]) => name === 'color') && /^(var\(--t-ink2?\)|#1c1c1e|rgb\(28, 28, 30\))$/.test(ground);
    return list.map(([name, value]) => {
      if (/^--(d\d|dl|dtx|dred|dacc|dmut|t-)/.test(name)) return '';
      if (/^--(fb|fh|bg|panel|paper|coralbg|softgreen)$/.test(name)) return `${name}:${swap(backVars(value), back)}`;
      if (/^--(ink|muted|warm|fi|soft|fx|line|green|green2|coral|accent)$/.test(name)) return `${name}:${swap(value, name === '--line' || name === '--fx' ? line : ink)}`;
      if (bar && /^background/.test(name)) return `${name}:var(--dtx2)`;
      if (/^background(-color|-image)?$/.test(name)) return `${name}:${swap(backVars(value), back)}`;
      if (/^(color|-webkit-text-fill-color|fill|caret-color)$/.test(name)) return `${name}:${dark ? value.replace(/var\(--(t-ink2?|ink)\)/g, '#1c1c1e') : swap(value, ink)}`;
      if (/^(border|outline|stroke|column-rule|text-decoration-color)/.test(name) && !/radius|width$|offset|collapse|spacing|linecap|linejoin|dash/.test(name)) return `${name}:${swap(value, line)}`;
      if (name === 'box-shadow' && /inset|0(px)? 0(px)? 0(px)? /.test(value)) return `${name}:${swap(value, line)}`;
      return '';
    }).filter(Boolean).join(';');
  };
  const scope = (selector) => split(selector, ',').map((one) => (
    /^html\.theme-dark/.test(one) ? one.replace('html.theme-dark', 'html.theme-dark.theme-dark')
      : /^html/.test(one) ? one.replace(/^html/, 'html.theme-dark')
        : /^:root/.test(one) ? one.replace(/^:root/, ':root.theme-dark') : `.theme-dark ${one}`)).join(',');
  const translate = (rules) => [...rules].map((rule) => {
    if (rule.selectorText !== undefined && rule.style) {
      const body = /^html\.theme-dark/.test(rule.selectorText) ? rule.style.cssText : declarations(rule.style.cssText);
      return body ? `${scope(rule.selectorText)}{${body}}` : '';
    }
    if (!rule.cssRules || /^@(-webkit-)?keyframes/.test(rule.cssText) || /^@media print/.test(rule.cssText)) return '';
    const inner = translate(rule.cssRules);
    return inner ? `${rule.cssText.slice(0, rule.cssText.indexOf('{'))}{${inner}}` : '';
  }).join('');
  // Graphiques dessinés dans la page (pas les terrains ni les schémas, qui gardent leurs couleurs).
  const INKS = ['#7d8981', '#58665d', '#1d2c26', '#17231e', '#6b7a72', '#8e1b2c', '#b5641b', '#c0392b'];
  const LINES = ['#e2e8e1', '#e3e8e2', '#6b7a72', '#58665d', '#1d2c26', '#17231e', '#8e1b2c'];
  const zone = ':is(#secure-admin,#portal-app,dialog) svg:not(.tb-field,.xi-board svg)';
  const CHARTS = [
    ...INKS.map((color) => `.theme-dark ${zone} [fill="${color}"]{fill:${ink(color)}}`),
    ...LINES.map((color) => `.theme-dark ${zone} [stroke="${color}"]{stroke:${color === '#e2e8e1' || color === '#e3e8e2' ? 'var(--dl)' : ink(color)}}`),
    `.theme-dark ${zone} [fill="#ffffffe6"]{fill:var(--d1)}`,
  ].join('');
  const cache = new WeakMap();
  let sheet = null;
  function build() {
    if (!document.documentElement.classList.contains('theme-dark')) return;
    const parts = [...document.querySelectorAll('style')].filter((style) => style !== sheet && style.sheet).map((style) => {
      const known = cache.get(style);
      if (known && known.size === style.textContent.length) return known.css;
      const css = translate(style.sheet.cssRules);
      cache.set(style, { size: style.textContent.length, css });
      return css;
    });
    if (!sheet) { sheet = document.createElement('style'); sheet.id = 'dark-style'; }
    const css = `@media screen{${parts.join('')}${CHARTS}}${BASE}`;
    if (sheet.textContent !== css) sheet.textContent = css;
    if (document.head.lastElementChild !== sheet) document.head.append(sheet);
  }
  // Un écran ajoute ses styles à son ouverture : le thème est complété avant l'affichage.
  new MutationObserver((changes) => {
    if (changes.some((change) => change.target !== sheet && change.target.parentNode !== sheet && ![...change.addedNodes].includes(sheet))) build();
  }).observe(document.head, { childList: true, subtree: true, characterData: true });
  window.SuiviDark = { build };
})();
(function () {
  // Thème de l’appli : couleurs, police et arrondis, utilisés par tous les styles.
  const theme = document.createElement('style');
  theme.id = 'theme-style';
  theme.textContent = `html:root{--t-acc:#a60f24;--t-acc2:#8a0c1d;--t-ink:#1c1c1e;--t-ink2:#48484d;--t-mut:#65656c;--t-line:#e2e2e7;--t-soft:#f7f7f9;--t-bg:#f2f2f7;--t-accsoft:#fbeff1;--f:-apple-system,'SF Pro Text','Segoe UI Variable Text','Segoe UI',Roboto;--d:var(--f);--r:14px;--rb:10px;--line:var(--t-line);--ink:var(--t-ink);--muted:var(--t-mut);--green:var(--t-acc);--green2:var(--t-acc2);--paper:var(--t-bg);--sans:var(--f),system-ui,sans-serif;--mono:var(--f),system-ui,sans-serif}body{background:var(--t-bg);font-family:var(--sans)}html body .access-screen,html body .player-page{background:var(--t-bg)}html body .access-card,html body .player-card{border:0;border-radius:var(--r)}html body .access-card h1{font-size:28px;letter-spacing:-.3px;color:var(--t-ink)}html body .access-card p{color:var(--t-mut);font-size:14px}html body .access-card label{color:var(--t-ink2);font-size:14px}html body .access-card input:not([type=checkbox]){min-height:44px;border:1px solid #c9c9cf;border-radius:var(--rb);background:#fff;font-size:16px}html body .access-card .btn{justify-content:center;min-height:48px;border-radius:var(--rb);background:var(--t-acc);font-size:16px;font-weight:600}html body .access-brand strong,html body .player-brand strong{color:var(--t-ink);font-size:14px;letter-spacing:0}html body .access-brand span{color:var(--t-mut);font-size:14px}html body .player-brand img{background:none;padding:0;width:64px;height:auto}html body .access-brand img{width:72px;height:auto}html body .access-error{font-size:14px}`;
  document.head.append(theme);
  // Affichage choisi sur cet appareil : thème (clair, sombre, comme le téléphone) et taille du texte.
  const KEY = 'suivi-affichage';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function apply() {
    if (!document.getElementById('display-style')) {
      const style = document.createElement('style');
      style.id = 'display-style';
      style.textContent = 'html.text-large body{zoom:1.15}.player-data{margin-top:20px;padding-top:16px;border-top:1px solid var(--t-line)}.player-data h3{margin:0 0 4px;font-size:16px}.player-data .is-danger{color:var(--t-acc)}#player-erase-form .btn:disabled{opacity:.4;cursor:default}.legal-link{margin:16px 0;font-size:14px;text-align:center}.legal-link a{color:var(--t-mut);text-underline-offset:3px}.display-settings{display:flex;flex-wrap:wrap;gap:12px}.display-settings .secure-field{min-width:200px}';
      document.head.append(style);
    }
    const { theme = 'light', text = 'normal' } = read();
    document.documentElement.classList.toggle('theme-dark', theme === 'dark' || (theme === 'auto' && !!darkQuery?.matches));
    document.documentElement.classList.toggle('text-large', text === 'large');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', document.documentElement.classList.contains('theme-dark') ? '#0e0e10' : '#f9f9fb');
    window.SuiviDark.build();
  }
  darkQuery?.addEventListener?.('change', apply);
  document.addEventListener('change', (event) => {
    const field = event.target.closest?.('[data-display]');
    if (!field) return;
    const settings = { ...read(), [field.dataset.display]: field.value };
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* stockage indisponible */ }
    apply();
  });
  window.SuiviDisplay = {
    settings: read,
    apply,
    panel() {
      const { theme = 'light', text = 'normal' } = read();
      const option = (value, label, current) => `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`;
      return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Affichage</p><h2>Affichage sur cet appareil</h2><p>Mode sombre et grand texte, pratiques au bord du terrain.</p></div></div><div class="display-settings"><label class="secure-field">Thème<select data-display="theme">${option('light', 'Clair', theme)}${option('dark', 'Sombre', theme)}${option('auto', 'Comme le téléphone', theme)}</select></label><label class="secure-field">Taille du texte<select data-display="text">${option('normal', 'Normale', text)}${option('large', 'Grande', text)}</select></label></div><div data-ambiance></div></section><p class="legal-link"><a href="${new URL('guide.html', document.querySelector('script[src*="secure-app.js"]').src).href}">Guide de démarrage</a> · <a href="${new URL('confidentialite.html', document.querySelector('script[src*="secure-app.js"]').src).href}">Confidentialité et mentions légales</a></p>`;
    },
  };
  apply();
})();
// Présentation de l’appli (bureau.css, telephone.css et bureau.js) : décor de stade, ambiances, menu flottant.
// Si le chargement échoue, la présentation simple reste en place. Les liens de questionnaire (?token=) n’en ont pas besoin.
(function () {
  if (window.WellnessRuntime?.token) return;
  const { src } = document.currentScript;
  const file = (name) => new URL(name + (/\?.*$/.exec(src)?.[0] || ''), src).href;
  window.SuiviBureau = { pret: false, mesure: 'wellness', series: null, staff: null };
  const style = (name) => new Promise((ok, no) => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: file(name), onload: ok, onerror: no });
    document.head.append(link);
  });
  Promise.all(['bureau.css', 'telephone.css'].map(style))
    .then(() => document.head.append(Object.assign(document.createElement('script'), { src: file('bureau.js') })))
    .catch(() => { /* présentation simple */ });
})();
// ——— Appli : partie commune (connexion, espace joueurs, fiche). Les écrans du staff sont dans staff.js, ———
// ——— téléchargé seulement après la connexion d’un compte staff. Les deux fichiers partagent les mêmes noms. ———
  const runtime = window.WellnessRuntime || {};
  const {
    todayKey, shiftDays, dayDiff, mondayOf, timeToMinutes, minutesToTime, layoutEvents, blockFactors, placeWeek, usualTraining, planAlerts, blockProgress, adaptAdvice, isMatch, weekLoadTone, sessionLoadTone, wellnessTone,
    WELLNESS_WEIGHTS, wellnessScore, wellnessAdvice, effortAdvice, ownProgress, loadIndicators, injuryStatus, injuryDaysOut,
    scaleOptions, phoneDigits, phoneLogin, loginIdentifier, contactText, stableJson,
    teamStats, ageOn, maturityOffset, heightVelocity, growthStatus, currentSeason, inSeason, nextSeasonLabel,
    FMS_TESTS, FMS_CLEARING, FMS_KEYS, SKINFOLDS, BODY_KEYS, testCatalog, testIndex, customTestKey, fmsScore, bodyFat, squadScores, rankAmong, seasonProgress, itemTrend, vmiGroups,
    parseCsv, rowsToObjects, weeklyResponseRates, seasonReminder, mergeHistory, isIdle, birthdaysSoon, MAX_ZONES, ZONE_INDEX, zoneOf, zonesText, zonesNote, parseZones, isPainQuestion, zoneCounts, mentionsPain, growthAlert, INJURY_GROUPS, INJURY_SPOTS, injuryArea, parseInjuryArea, injuryTypeOf, placeNote, parsePlace, parseNumber, guessColumn, planImport, videoSummary, videoRow, isPercentHeader, nameKey,
  } = window.SuiviCalc;

  const client = runtime.client;
  // Icônes au trait (une couleur, sans détail) pour les menus du téléphone.
  const ICON_PATHS = {
    home: 'M4 11l8-6.5 8 6.5M6 9.5V20h4.5v-5.5h3V20H18V9.5',
    team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 20a5.5 5.5 0 0 1 11 0M16 11a2.5 2.5 0 1 0 0-5M17 14.5a4.5 4.5 0 0 1 3.5 4.5',
    calendar: 'M4 6.5h16V20H4zM4 10.5h16M8.5 4v4M15.5 4v4',
    ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z',
    menu: 'M4 7h16M4 12h16M4 17h16',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
    message: 'M4 5h16v11H9l-5 4z',
    document: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    check: 'M5 4h14v16H5zM8.5 12l2.5 2.5 4.5-5',
    chart: 'M4 20h16M6 16l4-5 3 3 5-7',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    run: 'M13 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8 21l3-6 3 2v5M7 11l3-3 4 1 2 4M11 15l1-4',
    family: 'M8 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM16 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3.5 19a4.5 4.5 0 0 1 9 0M11.5 19a4.5 4.5 0 0 1 9 0',
    list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    report: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2M14 18h2v2M18 18h2v2',
    pin: 'M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    megaphone: 'M4 10v4h3l8 4.5v-13L7 10zM18 9.5a3 3 0 0 1 0 5',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5h.01',
    alert: 'M12 4l9 16H3zM12 10v4.5M12 17.5h.01',
    print: 'M7 9V3.5h10V9M7 17H4.5v-8h15v8H17M7 14h10v6.5H7z',
    camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    edit: 'M5 19h3.5L19 8.5 15.5 5 5 15.5zM13.5 7l3.5 3.5',
    archive: 'M4 5h16v4H4zM5.5 9v10h13V9M10 13h4',
    wifi: 'M3.5 9.5a12 12 0 0 1 17 0M6.5 12.5a8 8 0 0 1 11 0M9.5 15.5a4 4 0 0 1 5 0M12 19h.01',
    book: 'M5 4.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H5zM19 4.5h-6M19 4.5V18h-6',
    pen: 'M4 20l1-4.5L15.5 5 19 8.5 8.5 19zM14 6.5l3.5 3.5',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    eyeoff: 'M4 4l16 16M10 6a9.6 9.6 0 0 1 2-.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.6 6.6C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.4-1.1',
  };
  const icon = (name) => `<svg class="line-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICON_PATHS[name] || ''}"/></svg>`;
  // Cartons : simples rectangles jaune / rouge.
  const CARD_Y = '<i class="card-ico is-yellow" title="Carton jaune"></i>';
  const CARD_R = '<i class="card-ico is-red" title="Carton rouge"></i>';
  const PLAYER_STORAGE_KEY = 'wellness-u14-player-id';
  const sharedToken =typeof runtime.token === 'string' && runtime.token.startsWith('s-') ? runtime.token.slice(2) : null;
  const token = sharedToken ? null : runtime.token;
  const html = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const one = (selector, root = document) => root.querySelector(selector);
  const many = (selector, root = document) => [...root.querySelectorAll(selector)];
  const dateText = (value) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(`${value}T12:00:00`));

  const scaleChoiceInner = (option) => `<span class="scale-dot" style="--dot:${option.color}">${option.value}</span><span class="scale-text"><strong>${html(option.label || `Note ${option.value}`)}</strong>${option.detail ? `<small>${html(option.detail)}</small>` : ''}</span>`;
  // Wellness : la question en cours est ouverte, les réponses données se replient sur une ligne.
  const FOLD_CSS = `.fold-list{display:grid;gap:8px;margin:13px 0}.fold-open{padding:13px;border:1.5px solid var(--t-line);border-radius:14px;background:#fff;scroll-margin-top:84px}.fold-open h3{margin:0 0 3px;font-size:20px;line-height:1.25;outline:0}.fold-open .fold-help{margin:0 0 13px;color:var(--t-ink2);font-size:16px;line-height:1.35}.fold-open .scale-choice{min-height:54px}.fold-open .scale-text strong{font-size:16px;font-weight:600}.fold-list .scale-dot{color:#1c1c1e;text-shadow:none;background:color-mix(in srgb,var(--dot) 78%,#fff)}.fold-list .scale-dot.is-empty{background:var(--t-line)}.fold-row{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;margin:0;padding:8px 13px;border:1.5px solid var(--t-line);border-radius:14px;background:#fff;color:var(--t-ink);text-align:left;font:inherit;cursor:pointer}.fold-row .scale-text strong{font-size:16px}.fold-row .scale-text small{color:var(--t-ink2);font-size:14px}.fold-where{scroll-margin-top:84px;margin-top:13px;padding:13px;border-radius:14px;background:var(--t-soft)}.fold-where>p{margin:0;color:var(--t-ink);font-size:16px}.fold-next{width:100%;min-height:50px;margin-top:13px;border:0;border-radius:14px;background:var(--t-ink);color:#fff;font:700 16px var(--f),system-ui,sans-serif;cursor:pointer}.fold-row:focus-visible,.fold-next:focus-visible{outline:3px solid #8e1b2c55;outline-offset:2px}`;
  const BODY_CSS = `.bz-map{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;max-width:420px;margin:8px auto 0}.bz-map figure{margin:0;text-align:center}.bz-map svg{display:block;width:100%;height:auto;touch-action:manipulation}.bz-map svg text{fill:var(--t-ink2);font:600 11px var(--f),system-ui,sans-serif}.bz-map figcaption{margin-top:3px;color:var(--t-ink2);font-size:14px;font-weight:600}.bz{fill:#e4dcd6;stroke:#fff;stroke-width:1.5}.bz-off{fill:#efe9e4}.bz[data-zone]{cursor:pointer;-webkit-tap-highlight-color:transparent;outline:0}.bz[data-zone]:hover{fill:#d6cac2}.bz[aria-pressed="true"],.bz[aria-pressed="true"]:hover{fill:#c0291f}.bz:focus-visible{stroke:var(--t-ink);stroke-width:3}.bz-n1{fill:#f0a35e}.bz-n2{fill:#e06b3c}.bz-n3{fill:#b3261e}.bz-list{min-height:24px;margin:8px 0 0!important;text-align:center;font-size:16px;font-weight:700}.bz-list::first-letter{text-transform:uppercase}.pain-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:21px;align-items:center}.pain-list{margin:0;padding:0;list-style:none}.pain-list li{display:flex;flex-wrap:wrap;align-items:center;gap:3px 8px;padding:8px 0;border-top:1px solid var(--t-line)}.pain-list li:first-child{border-top:0}.pain-list i{width:13px;height:13px;border-radius:5px}.pain-list i.bz-n1{background:#f0a35e}.pain-list i.bz-n2{background:#e06b3c}.pain-list i.bz-n3{background:#b3261e}.pain-list strong::first-letter{text-transform:uppercase}.pain-list strong{display:inline-block}.pain-list span{margin-left:auto;color:var(--t-ink2);font-size:14px}.inj-where{margin:13px 0;padding:13px;border-radius:14px;background:var(--t-soft)}html.theme-dark .bz{fill:#5d5869}html.theme-dark .bz-off{fill:#4a4555}html.theme-dark .bz[aria-pressed="true"],html.theme-dark .bz[aria-pressed="true"]:hover{fill:#ff5a4f}html.theme-dark .bz-n1{fill:#f0a35e}html.theme-dark .bz-n2{fill:#f07a45}html.theme-dark .bz-n3{fill:#ff5a4f}.inj-where h3{margin:0}#injury-form .inj-where h3:focus{outline:0!important}.inj-where p{margin:5px 0 0}.inj-where [data-spots]{scroll-margin-top:13px}.inj-where h4{margin:21px 0 0;font-size:16px}.inj-guess{display:grid;gap:3px}.inj-guess strong{font-size:16px}.inj-guess+.inj-group{margin-top:8px}.inj-all{margin-top:13px}.inj-all summary{display:flex;align-items:center;min-height:44px;color:var(--t-acc);font-size:14px;font-weight:600;cursor:pointer}.inj-group{display:flex;flex-wrap:wrap;gap:8px;margin:13px 0 0;padding:0;border:0}.inj-group legend{margin-bottom:5px;padding:0;font-size:14px;font-weight:700}.inj-group button{min-height:44px;margin:0;padding:5px 13px;border:1px solid var(--t-line);border-radius:12px;background:#fff;color:var(--t-ink);font:600 14px var(--f),system-ui,sans-serif;cursor:pointer}.inj-group button[aria-pressed="true"]{border-color:var(--t-acc);background:var(--t-acc);color:#fff}`;
  const SCALE_CSS = `${FOLD_CSS}.scale-list{display:grid;gap:7px}.scale-choice{box-sizing:border-box;position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:50px;margin:0;padding:8px 12px;border:1.5px solid var(--t-line);border-radius:14px;background:#fff;color:var(--t-ink);text-align:left;font:inherit;cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s}.scale-choice:hover{border-color:var(--t-line);background:var(--t-soft)}.scale-choice input{position:absolute;opacity:0;pointer-events:none}.scale-dot{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--dot);color:#fff;font-weight:700;font-size:14px;text-shadow:0 1px 1px #0004;box-shadow:inset 0 -2px 0 #0002}.scale-text{flex:1;display:grid;gap:2px;min-width:0;overflow-wrap:anywhere}.scale-text strong{font-size:14px;font-weight:700;line-height:1.25}.scale-text small{color:var(--t-mut);font-size:13px;line-height:1.3}.scale-choice[aria-pressed=true],.scale-choice:has(input:checked){border-color:var(--t-acc);background:var(--t-accsoft);box-shadow:0 0 0 2px #8e1b2c22}.scale-choice[aria-pressed=true]::after,.scale-choice:has(input:checked)::after{content:'✓';margin-left:auto;color:var(--t-acc);font-weight:700}.scale-choice:has(input:focus-visible),.scale-choice:focus-visible{outline:3px solid #8e1b2c55;outline-offset:2px}.scale-choice:disabled{opacity:.55;cursor:not-allowed}`;
  // Questionnaire wellness en liste qui se replie (lien sans compte, espace joueur, aperçu du staff).
  // answers : objet rempli au fil des réponses. onChange(zones) : après chaque réponse ou zone touchée.
  function foldQuestions(box, questions, answers, onChange = () => {}) {
    const list = questions.filter((question) => question.type === 'scale');
    const find = (id) => list.find((question) => String(question.id) === id);
    const hurts = (question) => isPainQuestion(question) && answers[question.id] !== undefined && answers[question.id] < Number(question.scaleMax ?? 5);
    const nextOpen = () => String(list.find((question) => answers[question.id] === undefined)?.id ?? '');
    let zones = [];
    let open = nextOpen();
    let moving = false;
    const nextText = () => (zones.length ? 'Continuer' : 'Nulle part en particulier');
    const row = (question) => {
      const option = scaleOptions(question).find((item) => item.value === answers[question.id]);
      const detail = option ? [option.label, hurts(question) && zonesText(zones)].filter(Boolean).join(' · ') : '';
      return `<button type="button" class="fold-row" data-fold="open" data-id="${html(question.id)}" aria-expanded="false">${option ? `<span class="scale-dot" style="--dot:${option.color}">${option.value}</span>` : '<span class="scale-dot is-empty"></span>'}<span class="scale-text"><strong>${html(question.prompt)}</strong>${detail ? `<small>${html(detail)}</small>` : ''}</span></button>`;
    };
    const opened = (question) => `<section class="fold-open" data-id="${html(question.id)}"><h3 tabindex="-1">${html(question.prompt)}</h3>${question.helpText ? `<p class="fold-help">${html(question.helpText)}</p>` : ''}<div class="scale-list" role="radiogroup" aria-label="${html(question.helpText || question.prompt)}">${scaleOptions(question).map((option) => `<button class="scale-choice" type="button" role="radio" data-fold="rate" data-value="${option.value}" aria-checked="${answers[question.id] === option.value}" aria-pressed="${answers[question.id] === option.value}">${scaleChoiceInner(option)}</button>`).join('')}</div>${hurts(question) ? `<div class="fold-where"><p><strong>Où as-tu mal ?</strong> Touche la zone sur le corps. Tu peux en choisir plusieurs.</p>${bodyMap(zones)}<button type="button" class="fold-next" data-fold="next">${nextText()}</button></div>` : ''}</section>`;
    function draw(move = true) {
      box.innerHTML = list.map((question) => (String(question.id) === open ? opened(question) : row(question))).join('');
      const where = one('.fold-where', box);
      if (where) bindBodyMap(where, zones, (picked) => { zones = picked; one('.fold-next', where).textContent = nextText(); onChange(zones); });
      if (!move) return;
      const target = where || one('.fold-open', box) || box.nextElementSibling;
      one('.fold-open h3', box)?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: open ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    box.addEventListener('click', (event) => {
      const button = event.target.closest('[data-fold]');
      if (!button || moving) return;
      if (button.dataset.fold === 'open') { open = button.dataset.id; draw(); return; }
      if (button.dataset.fold === 'next') { open = nextOpen(); draw(); return; }
      const question = find(open);
      answers[question.id] = Number(button.dataset.value);
      if (isPainQuestion(question) && !hurts(question)) zones = [];
      many('[data-fold="rate"]', box).forEach((item) => { item.setAttribute('aria-pressed', String(item === button)); item.setAttribute('aria-checked', String(item === button)); });
      onChange(zones);
      // Le choix reste visible un instant, puis la question se replie. Douleur : le joueur montre d’abord où (facultatif).
      moving = true;
      setTimeout(() => { moving = false; if (!hurts(question)) open = nextOpen(); draw(); }, 220);
    });
    draw(false);
  }
  const unanswered = (questions, answers) => questions.filter((question) => question.required && (answers[question.id] === undefined || String(answers[question.id]).trim() === '')).length;
  const sendLabel = (left) => (left ? `Encore ${left} réponse${left > 1 ? 's' : ''}` : 'Envoyer mes réponses');

  // ——— Questionnaire sans compte (lien d’une séance, QR code du vestiaire, ancien lien personnel) ———
  // Réseau faible ou serveur occupé : l’appel est refait tout seul (après 1 s, puis 3 s) avant de déranger le joueur.
  // Un refus du serveur (déjà rempli, séance fermée…) n’est jamais répété.
  async function withRetry(call, onRetry = () => {}) {
    let result;
    for (const [index, delay] of [0, 1000, 3000].entries()) {
      if (delay) { onRetry(index); await new Promise((resolve) => setTimeout(resolve, delay)); }
      try { result = await call(); } catch (error) { result = { data: null, error: error || {} }; }
      const status = Number(result.status ?? result.error?.context?.status) || 0;
      if (!result.error) return { ...result, tries: index + 1 };
      if (result.data?.error || (result.error.code && status < 500) || (status >= 400 && status < 500 && status !== 429)) return { ...result, tries: index + 1 };
    }
    return { ...result, tries: 3 };
  }

  // Un écran = un geste : prénom, une question à la fois, vérification, envoi. Le bon questionnaire s’ouvre selon l’heure.
  function startQuestionnaire() {
    const card = one('.player-card');
    if (card && !one('.legal-link')) card.insertAdjacentHTML('afterend', '<p class="legal-link"><a href="confidentialite.html">Confidentialité et mentions légales</a></p>');
    const playerCss = document.createElement('style');
    playerCss.textContent = `${SCALE_CSS}${BODY_CSS}.player-card h1{overflow-wrap:anywhere}.pq-done .pq-advice{margin:13px 0;padding:13px 21px;border-radius:12px;background:#eef6ef;color:var(--t-ink);font-size:16px;font-weight:600;line-height:1.4}.pq-names{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:13px}.pq-names button{min-height:54px;padding:5px 13px;border:1.5px solid var(--t-line);border-radius:14px;background:#fff;color:var(--t-ink);font:700 16px var(--f),system-ui,sans-serif;overflow-wrap:anywhere;cursor:pointer}.pq-names button:hover,.pq-names button:focus-visible{border-color:var(--t-acc)}.pq-names small{display:block;margin-top:2px;color:var(--t-ink);font-size:14px;font-weight:600}.pq-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px}.pq-top strong{font-size:16px}.pq-link{min-height:44px;padding:0 5px;border:0;background:none;color:var(--t-acc);font:600 14px var(--f),system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.pq-bar{height:6px;margin:5px 0 13px;border-radius:3px;background:var(--t-line);overflow:hidden}.pq-bar i{display:block;height:100%;border-radius:3px;background:var(--t-acc)}.player-card h2{margin:0 0 5px;font-size:20px;line-height:1.25;outline:0}.player-card .pq-help{margin:0 0 13px;color:var(--t-ink2);font-size:14px}.pq-field{box-sizing:border-box;width:100%;min-height:48px;margin-top:5px;padding:8px 13px;border:1px solid var(--t-line);border-radius:10px;background:#fff;color:var(--t-ink);font:16px var(--f),system-ui,sans-serif}.pq-label{display:block;margin-top:13px;color:var(--t-ink);font-size:14px;font-weight:600}.pq-recap{margin:13px 0 0;padding:0;list-style:none}.pq-recap button{display:flex;align-items:center;gap:8px;width:100%;min-height:46px;padding:5px 0;border:0;border-top:1px solid var(--t-line);background:none;color:var(--t-ink);font:14px var(--f),system-ui,sans-serif;text-align:left;cursor:pointer}.pq-recap span:nth-child(2){flex:1}.pq-recap small{color:var(--t-ink2);font-size:14px}.pq-main{box-sizing:border-box;width:100%;min-height:54px;margin-top:13px;border:0;border-radius:14px;background:var(--t-acc);color:#fff;font:700 16px var(--f),system-ui,sans-serif;cursor:pointer}.pq-main:disabled{opacity:.6}.pq-main.is-second{border:1px solid var(--t-line);background:#fff;color:var(--t-acc)}.pq-error{margin:13px 0 0;color:#a32a1c!important;font-size:14px!important;font-weight:600}.pq-ok{display:grid;place-items:center;width:64px;height:64px;margin:5px auto 13px;border-radius:50%;background:var(--t-ink);color:#fff;font-size:34px}.pq-done{text-align:center}.player-card.is-fold{padding:0;background:none}.fold-head,.fold-extra{padding:13px;border-radius:14px;background:#fff}.fold-extra .pq-label:first-child{margin-top:0}.is-fold .pq-main{scroll-margin:21px}.is-fold .pq-main:disabled{opacity:1;background:var(--t-line);color:var(--t-ink2)}`;
    document.head.append(playerCss);
    const waiting = one('#player-message');
    one('.player-submit').disabled = true;
    waiting.textContent = 'Chargement du questionnaire…';
    // Bandeau d’erreur : raison donnée par le serveur si elle existe, sinon problème de réseau.
    const reason = async (result, fallback) => {
      if (result?.data?.error) return result.data.error;
      try { return (await result.error.context.clone().json()).error || fallback; } catch { return fallback; }
    };
    const stop = (title, text, retry = false) => {
      card.innerHTML = `<h1>${html(title)}</h1><p>${html(text)}</p>${retry ? '<button type="button" class="pq-main" data-reload>Réessayer</button>' : ''}`;
      const button = one('[data-reload]', card);
      if (button) button.onclick = () => window.location.reload();
    };
    (async () => {
      let shared = sharedToken;
      let hours = /^(\d{4})-(\d{4})$/.exec(new URLSearchParams(window.location.search).get('h') || '')?.slice(1).map((text) => Number(text.slice(0, 2)) * 60 + Number(text.slice(2))) || null;
      const minutes = (text) => (text ? Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5)) : null);
      // Affiche permanente du vestiaire : le serveur donne la séance du jour.
      if (token?.startsWith('v-')) {
        const found = await withRetry(() => client.rpc('vestiaire_session', { p_code: token.slice(2) }));
        if (found.error) { stop('Pas de connexion', 'Vérifie ta connexion internet, puis réessaie.', true); return; }
        if (found.data?.invalid) { stop('QR code périmé', 'Cette affiche n’est plus valable. Préviens le staff.'); return; }
        if (!found.data?.token) { stop('Pas de séance aujourd’hui', 'Rescanne ce QR code le jour de la prochaine séance.'); return; }
        shared = found.data.token;
        if (found.data.start && found.data.end) hours = [minutes(found.data.start), minutes(found.data.end)];
      }
      const loaded = await withRetry(() => client.functions.invoke('get-questionnaire', { body: shared ? { sharedToken: shared } : { token } }));
      const { data } = loaded;
      if (loaded.error || !Array.isArray(data?.questions) || !data.questions.length) {
        const text = await reason(loaded, '');
        stop(/tous les joueurs/i.test(text) ? 'Tout est rempli' : 'Questionnaire indisponible', text || 'Ce lien ne marche plus, ou la connexion a échoué. Réessaie, puis préviens le staff.', !text);
        return;
      }
      window.WellnessPlayerReady = true;
      const questions = { wellness: data.questions, workload: (shared && data.workloadQuestions || []).filter((question) => question.metricKey !== 'duration_minutes') };
      const hasLoad = questions.workload.length > 0;
      // Prénoms seulement ; l’initiale du nom est ajoutée si deux joueurs ont le même.
      const split = (name) => { const words = String(name).trim().split(/\s+/); const first = words.find((word) => word !== word.toUpperCase()) || words[0]; return [first, words.find((word) => word !== first) || '']; };
      const list = (data.players || []).map((player) => ({ ...player, parts: split(player.display_name) }));
      // Le serveur envoie déjà le prénom affichable ; sinon (ancienne version du serveur), on le calcule ici.
      if (data.shortNames) list.forEach((player) => { player.name = player.display_name; });
      else list.forEach((player) => { const [first, last] = player.parts; player.name = last && list.some((other) => other !== player && other.parts[0] === first) ? `${first} ${last[0]}.` : first; });
      list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      const store = (action) => { try { return action(localStorage); } catch { return null; } };
      let player = null;
      let kind = 'wellness';
      let answers = {};
      let step = 0;
      let zones = []; // zones douloureuses touchées sur la silhouette
      let passing = false; // téléphone ou tablette passé de main en main : aucun prénom n’est retenu
      const now = () => { const date = new Date(); return date.getHours() * 60 + date.getMinutes(); };
      const isDone = (key) => (key === 'wellness' ? player?.wellnessDone : player?.workloadDone);
      // Avant la fin de la séance : wellness. À partir des 10 dernières minutes : charge.
      const after = () => !!hours && now() >= hours[1] - 10;
      const steps = () => questions[kind].filter((question) => question.required);
      const extras = () => questions[kind].filter((question) => !question.required);
      const show = (markup) => { card.classList.toggle('is-fold', markup.includes('fold-list')); card.innerHTML = markup; window.scrollTo(0, 0); one('h2', card)?.focus({ preventScroll: true }); };
      const top = () => `<div class="pq-top">${player ? `<strong>${html(player.name)}</strong><button type="button" class="pq-link" data-pq="names">Ce n’est pas toi ?</button>` : `<strong>${html(data.title)}</strong>`}</div>`;
      function names() {
        player = null;
        show(`<p class="eyebrow">${html(dateText(data.sessionDate))}</p><h1>${html(data.title)}</h1><p>Touche ton prénom. Tes réponses vont au staff, pas aux autres joueurs.</p><div class="pq-names">${list.map((item) => `<button type="button" data-pq="name" data-id="${html(item.id)}">${html(item.name)}${item.wellnessDone && item.workloadDone ? '<small>Tout est fait ✓</small>' : item.wellnessDone ? '<small>Wellness fait ✓</small>' : ''}</button>`).join('')}</div><p>Ton prénom n’est pas là ? Tu as peut-être déjà tout rempli. Sinon, préviens le staff.</p>`);
      }
      function begin(wanted) {
        answers = {};
        zones = [];
        step = 0;
        kind = wanted || (hasLoad && !isDone('workload') && (isDone('wellness') || after()) ? 'workload' : 'wellness');
        if (isDone(kind)) { finished(''); return; }
        // Wellness déjà fait et séance pas finie : la charge se remplit après.
        if (!wanted && kind === 'workload' && hours && !after()) { finished('early'); return; }
        question();
      }
      function field(item) {
        const label = `aria-label="${html(item.prompt)}" data-field="${html(item.id)}"`;
        const value = answers[item.id] ?? '';
        if (item.type === 'number') return `<input class="pq-field" ${label} type="number" min="0" max="1000" inputmode="numeric" value="${html(value)}">`;
        if (item.type === 'single_choice') return `<select class="pq-field" ${label}><option value="">Choisir une réponse</option>${item.options.map((option) => `<option value="${html(option)}" ${option === value ? 'selected' : ''}>${html(option)}</option>`).join('')}</select>`;
        if (item.type === 'scale') return `<select class="pq-field" ${label}><option value="">Pas de réponse</option>${scaleOptions(item).map((option) => `<option value="${option.value}" ${option.value === value ? 'selected' : ''}>${option.value} · ${html(option.label || `Note ${option.value}`)}</option>`).join('')}</select>`;
        return `<textarea class="pq-field" ${label} maxlength="500" rows="2">${html(value)}</textarea>`;
      }
      // Wellness : toutes les questions sur une page, l’une après l’autre (foldQuestions).
      function sheet() {
        const extra = questions.wellness.filter((item) => item.type !== 'scale');
        show(`<div class="fold-head">${top()}<div class="pq-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Avancement"><i style="width:0"></i></div><p class="eyebrow">Avant la séance</p><h2 tabindex="-1">Comment ça va aujourd’hui ?</h2>${hasLoad && player && !isDone('workload') ? '<button type="button" class="pq-link" data-pq="swap">La séance est finie ? Note ton effort</button>' : ''}</div><div class="fold-list"></div>${extra.length ? `<div class="fold-extra">${extra.map((item) => `<label class="pq-label">${html(item.prompt)}${item.required ? '' : ' (facultatif)'}${field(item)}</label>`).join('')}</div>` : ''}<p class="pq-error" role="alert"></p><button type="button" class="pq-main" data-pq="send"></button>`);
        foldQuestions(one('.fold-list', card), questions.wellness, answers, (picked) => { zones = picked; progress(); });
        progress();
      }
      function progress() {
        const all = questions.wellness.filter((item) => item.required).length;
        const left = unanswered(questions.wellness, answers);
        const done = all ? Math.round((1 - left / all) * 100) : 100;
        one('.pq-bar', card).setAttribute('aria-valuenow', done);
        one('.pq-bar i', card).style.width = `${done}%`;
        const button = one('[data-pq="send"]', card);
        button.disabled = left > 0;
        button.textContent = sendLabel(left);
      }
      function question() {
        if (kind === 'wellness') { sheet(); return; }
        const list = steps();
        if (step >= list.length) { review(); return; }
        const item = list[step];
        const swap = step === 0 && player && !isDone('wellness') ? '<button type="button" class="pq-link" data-pq="swap">Avant la séance ? Remplis ton wellness</button>' : '';
        const control = item.type === 'scale'
          ? `<div class="scale-list" role="radiogroup" aria-label="${html(item.prompt)}">${scaleOptions(item).map((option) => `<button class="scale-choice" type="button" role="radio" data-pq="rate" data-value="${option.value}" aria-checked="${answers[item.id] === option.value}" aria-pressed="${answers[item.id] === option.value}">${scaleChoiceInner(option)}</button>`).join('')}</div>`
          : `${field(item)}<p class="pq-error" role="alert"></p><button type="button" class="pq-main" data-pq="next">Suivant</button>`;
        show(`${top()}<div class="pq-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${step}" aria-label="Avancement"><i style="width:${Math.round(((step + 1) / (list.length + 1)) * 100)}%"></i></div><p class="eyebrow">Après la séance · ${step + 1} sur ${list.length}</p><h2 tabindex="-1">${html(item.prompt)}</h2>${item.helpText ? `<p class="pq-help">${html(item.helpText)}</p>` : ''}${control}<div class="pq-top">${step ? '<button type="button" class="pq-link" data-pq="back">‹ Question précédente</button>' : swap}</div>`);
      }
      function review() {
        const line = (item, index) => { const option = item.type === 'scale' ? scaleOptions(item).find((entry) => entry.value === answers[item.id]) : null; return `<li><button type="button" data-pq="edit" data-step="${index}">${option ? `<span class="scale-dot" style="--dot:${option.color}">${option.value}</span>` : '<span></span>'}<span>${html(item.prompt)}</span><small>${html(option ? option.label || '' : answers[item.id])} · Modifier</small></button></li>`; };
        show(`${top()}<h2 tabindex="-1">C’est bon pour toi ?</h2><ul class="pq-recap">${steps().map(line).join('')}</ul>${extras().map((item) => `<label class="pq-label">${html(item.prompt)} (facultatif)${field(item)}</label>`).join('')}<p class="pq-error" role="alert"></p><button type="button" class="pq-main" data-pq="send">Envoyer mes réponses</button>`);
      }
      // sent : questionnaire qui vient d’être envoyé, « early » (revenu trop tôt) ou vide (déjà rempli).
      function finished(sent) {
        const name = player ? ` ${html(player.name)}` : '';
        const loadLeft = hasLoad && player && !isDone('workload');
        const rpeQuestion = questions.workload.find((question) => question.metricKey === 'rpe');
        const advice = !sent || sent === 'early' ? '' : sent === 'workload' ? effortAdvice(answers[rpeQuestion?.id]) : wellnessAdvice(questions.wellness, answers);
        const text = sent === 'early' ? 'Ton wellness est bien reçu. Reviens après la séance pour noter ton effort.' : loadLeft ? 'Bonne séance ! Reviens juste après pour noter ton effort.' : sent ? 'Tes réponses sont envoyées au staff.' : 'Tu as déjà répondu, rien d’autre à faire.';
        show(`<div class="pq-done"><div class="pq-ok" aria-hidden="true">✓</div><h2 tabindex="-1">Merci${name} !</h2>${advice ? `<p class="pq-advice">${html(advice)}</p>` : ''}<p>${text}</p>${loadLeft ? '<button type="button" class="pq-main is-second" data-pq="load">La séance est finie : noter mon effort</button>' : ''}${player ? '<button type="button" class="pq-main" data-pq="pass">Au joueur suivant</button>' : ''}</div>`);
      }
      async function send(button) {
        const error = one('.pq-error', card);
        button.disabled = true;
        button.textContent = 'Envoi…';
        error.textContent = '';
        const filled = Object.fromEntries(Object.entries(answers).filter(([, value]) => value !== ''));
        const place = kind === 'wellness' && zones.length ? { note: zonesNote(zones) } : {};
        const result = await withRetry(() => client.functions.invoke('submit-wellness', { body: shared ? { sharedToken: shared, playerId: player.id, questionnaire: kind, answers: filled, ...place } : { token, questionnaire: kind, answers: filled, ...place } }), () => { button.textContent = 'Connexion lente, nouvel essai…'; });
        if (result.error) {
          const text = await reason(result, '');
          if (/déjà (été )?(rempli|enregistr)/i.test(text)) {
            button.textContent = 'Déjà rempli';
            error.textContent = 'Une réponse est déjà enregistrée pour cette séance : celle-ci n’a pas été ajoutée. Si ce n’est pas toi qui as répondu, préviens le staff.';
            return;
          }
          button.disabled = false;
          button.textContent = 'Réessayer';
          error.textContent = text || 'L’envoi n’a pas pu être confirmé. Tes réponses restent à l’écran, réessaie.';
          return;
        }
        if (player) player[kind === 'wellness' ? 'wellnessDone' : 'workloadDone'] = true;
        finished(kind);
      }
      card.addEventListener('input', (event) => {
        const { field: id } = event.target.dataset;
        if (!id) return;
        const item = questions[kind].find((entry) => String(entry.id) === id);
        answers[id] = item?.type === 'scale' && event.target.value !== '' ? Number(event.target.value) : event.target.value;
        if (kind === 'wellness') progress();
      });
      let moving = false;
      card.addEventListener('click', (event) => {
        const button = event.target.closest('[data-pq]');
        if (!button || moving) return;
        const { pq } = button.dataset;
        if (pq === 'name') {
          player = list.find((item) => item.id === button.dataset.id);
          if (!passing) store((box) => box.setItem(PLAYER_STORAGE_KEY, player.id));
          begin();
        } else if (pq === 'names') { store((box) => box.removeItem(PLAYER_STORAGE_KEY)); names(); }
        else if (pq === 'pass') { passing = true; store((box) => box.removeItem(PLAYER_STORAGE_KEY)); names(); }
        else if (pq === 'swap') begin(kind === 'wellness' ? 'workload' : 'wellness');
        else if (pq === 'load') begin('workload');
        else if (pq === 'back') { step -= 1; question(); }
        else if (pq === 'edit') { step = Number(button.dataset.step); question(); }
        else if (pq === 'next') {
          const value = answers[steps()[step].id];
          if (value === undefined || String(value).trim() === '') { one('.pq-error', card).textContent = 'Réponds avant de continuer.'; return; }
          step += 1;
          question();
        } else if (pq === 'rate') {
          const rated = steps()[step];
          answers[rated.id] = Number(button.dataset.value);
          many('[data-pq="rate"]', card).forEach((item) => { item.setAttribute('aria-pressed', String(item === button)); item.setAttribute('aria-checked', String(item === button)); });
          // Le choix reste visible un instant, puis la question suivante arrive. Après une correction : retour à la vérification.
          const complete = steps().every((item) => answers[item.id] !== undefined);
          moving = true;
          setTimeout(() => { moving = false; step = complete ? steps().length : step + 1; question(); }, 220);
        } else if (pq === 'send') send(button);
      });
      if (!shared) { begin('wellness'); return; }
      const known = store((box) => box.getItem(PLAYER_STORAGE_KEY));
      player = list.find((item) => item.id === known) || null;
      if (player) begin(); else names();
    })().catch(() => stop('Questionnaire indisponible', 'Vérifie ta connexion internet, puis réessaie.', true));
  }

  const login = one('#admin-login');
  // Bouton « œil » pour afficher ou masquer un mot de passe.
  function addPasswordToggles(root) {
    many('input[type="password"]', root).forEach((input) => {
      if (input.parentElement.classList.contains('pw-wrap')) return;
      const wrap = document.createElement('span');
      wrap.className = 'pw-wrap';
      input.replaceWith(wrap);
      wrap.append(input);
      wrap.insertAdjacentHTML('beforeend', '<button type="button" class="pw-toggle" aria-label="Afficher le mot de passe" aria-pressed="false">' + icon('eye') + '</button>');
      const button = wrap.lastElementChild;
      button.onclick = () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.setAttribute('aria-pressed', String(show));
        button.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
        button.innerHTML = icon(show ? 'eyeoff' : 'eye');
        input.focus();
      };
    });
  }
  let admin = { players: [], questions: [], workloadQuestions: [], sessions: [], responses: [], workloadResponses: [], attendance: [] };
  let activeTab = 'home';
  // Accès « staff » : toutes les données sont visibles, aucune ne peut être modifiée (la base refuse aussi les écritures).
  let readOnly = false;
  let baseReadOnly = false; // droit du compte (staff en lecture seule) ; readOnly devient vrai aussi sur une saison archivée
  let offlineMode = false; // appli ouverte sans réseau, à partir des données gardées sur le téléphone
  const STAFF_ROLES = new Set(['entraineur', 'preparateur_physique', 'adjoint']);
  let profilePlayerId = '';
  let messageTimer;

  const MIN_BASELINE = 5;
  const WELLNESS_STATES = {
    green: { label: 'En forme', zone: 'Optimal', css: 'wb-green', action: 'Maintenir ou pousser : appliquer la séance prévue, intensité légèrement augmentable si l’athlète se sent excellent.' },
    orange: { label: 'Forme en baisse', zone: 'Baisse modérée', css: 'wb-orange', action: 'Réguler : garder le cœur de la séance, réduire le volume (1 à 2 séries) ou allonger les récupérations.' },
    red: { label: 'Pas en forme', zone: 'Chute critique', css: 'wb-red', action: 'Alléger drastiquement ou modifier : récupération active (mobilité, cardio zone 2 très léger) ou repos complet.' },
  };

  const css = document.createElement('style');
  const TONES = {
    blue: { bg: '#e8f1ff', fg: '#1760a8', bar: '#3b82c4', label: 'Bleu' },
    green: { bg: '#d9efdc', fg: '#2a7a41', bar: '#3f9a55', label: 'Vert' },
    lime: { bg: '#eaf5c8', fg: '#587a14', bar: '#9bc53d', label: 'Vert clair' },
    yellow: { bg: '#fcf1bf', fg: '#7f6400', bar: '#e3b505', label: 'Jaune' },
    orange: { bg: '#fde3c4', fg: '#9a5200', bar: '#e8892b', label: 'Orange' },
    red: { bg: '#f8d7d0', fg: '#a1281a', bar: '#c65343', label: 'Rouge' },
  };
  // Seuils de couleur : charge hebdomadaire, charge de séance (UA) et score wellness (%).
  const ACWR_LABELS = { 'load-pending': 'Historique insuffisant', 'load-under': 'Sous-charge', 'load-normal': 'Zone optimale', 'load-over': 'Vigilance', 'load-risk': 'Risque élevé' };
  const toneBadge = (tone, text, title = '') => `<span class="tone-badge tone-${tone}"${title ? ` title="${html(title)}"` : ''}>${text}</span>`;
  const toneLegend = (items) => `<div class="tone-legend">${items.map(([tone, text]) => toneBadge(tone, text)).join('')}</div>`;
  const WEEK_LOAD_LEGEND = [['red', '> 2300 UA'], ['orange', '1900 – 2300 UA'], ['green', '1500 – 1899 UA'], ['blue', '< 1500 UA']];
  const WELLNESS_LEGEND = [['green', '100 – 77 %'], ['lime', '77 – 62 %'], ['yellow', '62 – 48 %'], ['red', '< 48 %']];

  function toast(text, duration = 2600) {
    let node = one('#secure-toast');
    if (!node) {
      document.body.insertAdjacentHTML('beforeend', '<div id="secure-toast" class="secure-toast" role="status"></div>');
      node = one('#secure-toast');
    }
    node.textContent = text;
    node.classList.add('show');
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => node.classList.remove('show'), duration);
  }

  // Horaires « 18:00:00 » → « 18:00 » ; créneau lisible « 18:00 – 19:30 ».
  const timeText = (value) => (value ? String(value).slice(0, 5) : '');
  const scheduleText = (session) => {
    const start = timeText(session?.start_time);
    const end = timeText(session?.end_time);
    return start && end ? `${start} – ${end}` : start ? `à partir de ${start}` : end ? `jusqu’à ${end}` : '';
  };
  // ——— Saisons ———
  // Rien n’est supprimé au changement de saison : l’affichage est limité aux dates de la saison choisie
  // (compteurs à zéro pour la nouvelle saison) et une saison passée se consulte en lecture seule.
  let selectedSeasonId = '';
  const activeSeason = () => (admin.seasons || []).find((season) => season.id === selectedSeasonId) || currentSeason(admin.seasons);
  // Dans chaque tableau, seule la colonne « Joueur » reste fixe quand on fait défiler horizontalement.
  function markStickyColumns(root) {
    many('table.secure-table', root).forEach((table) => {
      const headers = [...(table.tHead?.rows[0]?.cells || [])];
      const index = headers.findIndex((cell) => cell.textContent.trim().toUpperCase() === 'JOUEUR');
      if (index < 0) return;
      for (const row of table.rows) {
        if (row.cells.length === headers.length) row.cells[index].classList.add('sticky-col');
      }
    });
  }

  const fr = (value, digits = 1) => Number(value).toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

  function attendanceChoices(session) {
    return isMatch(session)
      ? [['present', 'Convoqué'], ['absent', 'Absent'], ['not_called', 'Non convoqué'], ['injured', 'Blessé'], ['called_u15', 'Convoqué U15D2'], ['called_u15r1', 'Convoqué U15R1']]
      : [['present', 'Présent'], ['absent', 'Absent'], ['called_u15', 'U15D2'], ['called_u15r1', 'U15R1'], ['not_called', 'Non convoqué'], ['injured', 'Blessé']];
  }
  // Entraînement : U15D2 et U15R1 comptent comme une présence ; « non convoqué » n’entre pas dans le total (comme l’Excel).
  const PRESENT_STATUSES = new Set(['present', 'called_u15', 'called_u15r1']);
  const isPresentStatus = (status) => PRESENT_STATUSES.has(status);
  const countsInTotal = (status) => status !== 'not_called';

  function attendanceLabel(session, status) {
    return attendanceChoices(session).find(([value]) => value === status)?.[1] || 'À confirmer';
  }


  // Cache des états wellness : chaque réponse est évaluée une seule fois par chargement.
  // La clé est l’objet réponse lui-même, donc le cache se vide de lui-même à chaque loadAdmin().
  const wellnessCache = new WeakMap();

  function computePlayerWellness(playerId) {
    const sessionById = new Map(admin.sessions.map((item) => [item.id, item]));
    const order = (item) => `${item.session_date}|${item.created_at}`;
    const series = admin.responses
      .filter((item) => item.player_id === playerId)
      .map((item) => ({ item, session: sessionById.get(item.session_id) }))
      .filter(({ session }) => session)
      .map(({ item, session }) => ({ item, key: order(session), score: wellnessScore(session, item) }))
      .sort((a, b) => a.key.localeCompare(b.key));
    // Historique = scores des séances strictement antérieures (30 dernières), comme avant.
    const previous = [];
    let index = 0;
    while (index < series.length) {
      let end = index;
      while (end < series.length && series[end].key === series[index].key) end += 1;
      const history = previous.slice(-30);
      for (let current = index; current < end; current += 1) {
        const { item, score } = series[current];
        let result;
        if (score === null) result = { score: null };
        else if (history.length < MIN_BASELINE) result = { score, state: 'pending', count: history.length };
        else {
          const mean = history.reduce((sum, value) => sum + value, 0) / history.length;
          const deviation = Math.sqrt(history.reduce((sum, value) => sum + (value - mean) ** 2, 0) / history.length);
          const z = (score - mean) / Math.max(deviation, 3);
          result = { score, mean, z, count: history.length, state: z <= -1 ? 'red' : z <= -0.5 ? 'orange' : 'green' };
        }
        wellnessCache.set(item, result);
      }
      for (let current = index; current < end; current += 1) {
        if (series[current].score !== null) previous.push(series[current].score);
      }
      index = end;
    }
  }

  function wellnessFor(session, response) {
    if (!wellnessCache.has(response)) computePlayerWellness(response.player_id);
    return wellnessCache.get(response) || { score: wellnessScore(session, response) };
  }

  function wellnessCells(info) {
    if (info.score === null) return '<td class="secure-muted">—</td><td class="secure-muted">—</td>';
    if (info.state === 'pending') {
      return `<td>${toneBadge(wellnessTone(info.score), `${fr(info.score)} %`)}</td><td><span class="wb wb-pending" title="Référence personnelle après ${MIN_BASELINE} séances">Référence ${info.count}/${MIN_BASELINE}</span></td>`;
    }
    const state = WELLNESS_STATES[info.state];
    return `<td><span class="tone-badge tone-${wellnessTone(info.score)}" title="${html(state.zone + ' · ' + state.action)}">${fr(info.score)} %</span><div class="secure-muted">habituel ${fr(info.mean)} %</div></td><td><span class="wb ${state.css}" title="${html(state.zone + ' · ' + state.action)}">${state.label}</span></td>`;
  }


  // Convocations aux matchs de l’équipe (U14R1 et amicaux joués), source unique pour Présences, Effectif et fiche joueur :
  // les feuilles de match quand elles existent, sinon les séances « match » de l’appli.
  function playerConvocations(playerId) {
    const result = { called: 0, total: 0, absent: 0, notCalled: 0, injured: 0, u15: 0 };
    if (admin.matchesSchemaReady) {
      const today = todayKey();
      const teamMatches = admin.matches.filter((match) => (match.team === 'U14R1' || match.team === 'Amical') && match.match_date <= today && matchResult(match));
      for (const match of teamMatches) {
        const row = (admin.matchPlayers || []).find((item) => item.match_id === match.id && item.player_id === playerId);
        const status = row?.status || 'Non convoqué';
        result.total += 1;
        if (PLAYED_STATUSES.has(status)) result.called += 1;
        else if (status === 'Blessé') result.injured += 1;
        else if (status === 'U15-D2' || status === 'U15-R1') result.u15 += 1;
        else if (status === 'Absent') result.absent += 1;
        else result.notCalled += 1;
      }
      return result;
    }
    const sessionById = new Map(admin.sessions.map((item) => [item.id, item]));
    const today = todayKey();
    for (const record of admin.attendance) {
      const session = sessionById.get(record.session_id);
      if (record.player_id !== playerId || !session || session.session_date > today || !isMatch(session)) continue;
      result.total += 1;
      if (record.status === 'present') result.called += 1;
      else if (record.status === 'injured') result.injured += 1;
      else if (record.status === 'called_u15' || record.status === 'called_u15r1') result.u15 += 1;
      else if (record.status === 'absent') result.absent += 1;
      else result.notCalled += 1;
    }
    return result;
  }

  // Motifs d’absence donnés par les joueurs, du plus fréquent au moins fréquent : « École 3 · Malade 1 ».
  function reasonSummary(records) {
    const counts = {};
    records.forEach((item) => { const label = absenceLabel(item.absence_reason); if (label) counts[label] = (counts[label] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([label, n]) => `${label} ${n}`).join(' · ');
  }
  // Indicateurs de charge d’un joueur, partagés par l’onglet Charge et la fiche joueur.
  function playerLoadMetrics(player) {
      const sessionsById = new Map(admin.sessions.map((session) => [session.id, session]));
      const today = todayKey();
      const entries = admin.workloadResponses
        .filter((response) => response.player_id === player.id)
        .map((response) => ({ response, session: sessionsById.get(response.session_id) }))
        .filter(({ session }) => session && session.session_date <= today)
        .sort((a, b) => a.session.session_date.localeCompare(b.session.session_date));
      const daily = new Map();
      for (const { response, session } of entries) {
        if (response.training_load != null) {
          daily.set(session.session_date, (daily.get(session.session_date) || 0) + Number(response.training_load));
        }
      }
      const { rollingDates, weeklyLoad, chronic, chronicWeeks, ratio, monotony, strain, fitness, loadState } = loadIndicators(daily, today);
      const hasMissingLoadBetween = (startKey, endKey) => admin.sessions
        .filter((session) => session.session_date >= startKey && session.session_date <= endKey)
        .some((session) => {
          const attendance = admin.attendance.find((item) => item.session_id === session.id && item.player_id === player.id);
          if (attendance?.status !== 'present') return false;
          const response = entries.find((entry) => entry.session.id === session.id)?.response;
          return response?.training_load == null;
        });
      // Indicateurs (charge aiguë, chronique, ratio, monotonie, contrainte) : voir loadIndicators dans calculs.js.
      const weeklyAverage = chronic;
      const missingRecent = hasMissingLoadBetween(rollingDates[28], rollingDates[34]);
      const loadLabel = ACWR_LABELS[loadState];
      const latest = entries.at(-1)?.response;
      return { entries, daily, weeklyLoad, weeklyAverage, chronic, chronicWeeks, ratio, monotony, strain, fitness, missingRecent, loadState, loadLabel, latest };
  }

  const shortDate = (key) => new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' }).format(new Date(`${key}T12:00:00`));

  // Bilan de saison d’un joueur, comme les feuilles « Présences aux séances » et « Temps de jeu matchs » de l’Excel.
  function playerSeasonStats(player) {
    const today = todayKey();
    const sessionById = new Map(admin.sessions.map((session) => [session.id, session]));
    const records = admin.attendance
      .filter((record) => record.player_id === player.id)
      .map((record) => ({ record, session: sessionById.get(record.session_id) }))
      .filter(({ session }) => session && session.session_date <= today);
    const training = records.filter(({ session, record }) => !isMatch(session) && countsInTotal(record.status));
    const matches = records.filter(({ session }) => isMatch(session));
    const count = (list, status) => list.filter(({ record }) => record.status === status).length;
    const workloadBySession = new Map(admin.workloadResponses.filter((item) => item.player_id === player.id).map((item) => [item.session_id, item]));
    const u14Minutes = matches.filter(({ record }) => record.status === 'present')
      .reduce((sum, { session }) => sum + (Number(workloadBySession.get(session.id)?.duration_minutes) || 0), 0);
    const u15Minutes = matches.filter(({ record }) => record.status === 'called_u15')
      .reduce((sum, { record }) => sum + (Number(record.minutes_played) || 0), 0);
    const availableMinutes = admin.sessions.filter((session) => isMatch(session) && session.session_date <= today)
      .reduce((sum, session) => sum + (Number(session.duration_minutes) || 80), 0);
    const trainingPresent = training.filter(({ record }) => isPresentStatus(record.status)).length;
    const games = playerConvocations(player.id);
    return {
      trainingPresent,
      trainingAbsent: count(training, 'absent'),
      trainingInjured: count(training, 'injured'),
      trainingTotal: training.length,
      trainingRate: training.length ? trainingPresent / training.length * 100 : null,
      matchCalled: games.called,
      matchNotCalled: games.total - games.called,
      matchInjured: games.injured,
      matchU15: games.u15,
      matchTotal: games.total,
      u14Minutes,
      u15Minutes,
      totalMinutes: u14Minutes + u15Minutes,
      playRatio: availableMinutes ? (u14Minutes + u15Minutes) / availableMinutes * 100 : null,
    };
  }

  // Suivi anthropométrique et tests (poids, taille, VMA, VMI) d’un joueur, du plus ancien au plus récent.
  const numberOrNull = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
  const measurementsFor = (playerId) => (admin.measurements || [])
    .filter((item) => item.player_id === playerId)
    .sort((a, b) => a.measured_on.localeCompare(b.measured_on) || String(a.created_at).localeCompare(String(b.created_at)));
  const bmi = (weight, height) => (weight && height ? weight / ((height / 100) ** 2) : null);

  function latestMetrics(playerId) {
    const rows = measurementsFor(playerId);
    const last = (key) => {
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        const value = numberOrNull(rows[index][key]);
        if (value !== null) return value;
      }
      return null;
    };
    const vmis = rows.map((row) => numberOrNull(row.vmi)).filter((value) => value !== null);
    const weight = last('weight_kg');
    const height = last('height_cm');
    return {
      rows,
      vmi: last('vmi'),
      vma: last('vma'),
      weight,
      height,
      imc: bmi(weight, height),
      vmiDelta: vmis.length >= 2 ? vmis.at(-1) - vmis.at(-2) : null,
    };
  }

  const signed = (value, digits = 1) => (value === null ? '—' : `${value > 0 ? '+' : ''}${fr(value, digits)}`);

  // Petite courbe d’un indicateur (VMI, poids, taille) dans le temps : un seul axe, une seule série.
  function renderMetricTrend(title, points, unit, decimals) {
    const measured = points.filter((point) => point.value !== null);
    if (!measured.length) return `<figure class="metric-chart"><figcaption>${html(title)}</figcaption><p class="workload-chart-empty">Aucune mesure.</p></figure>`;
    const width = 320;
    const height = 170;
    const left = 40;
    const right = 14;
    const top = 16;
    const bottom = 140;
    const values = measured.map((point) => point.value);
    const spread = Math.max(...values) - Math.min(...values);
    const padding = Math.max(spread * 0.25, Math.abs(Math.max(...values)) * 0.03, 0.5);
    const yMin = Math.min(...values) - padding;
    const yMax = Math.max(...values) + padding;
    const y = (value) => bottom - (value - yMin) / (yMax - yMin) * (bottom - top);
    const x = (index) => (measured.length === 1 ? (left + width - right) / 2 : left + index * (width - left - right) / (measured.length - 1));
    const guides = [...new Set([yMin + padding, yMax - padding])].map((value) => `<line x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}" stroke="#e3e8e2" stroke-dasharray="3 4"/><text x="${left - 6}" y="${y(value) + 4}" text-anchor="end" fill="#6b7a72" font-size="10">${fr(value, decimals)}</text>`).join('');
    const path = measured.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join('');
    // Sur ordinateur, une date sur deux ou trois : elles ne se chevauchent plus.
    const every = window.SuiviBureau?.pret ? Math.ceil(measured.length / 6) : 1;
    const dated = (index) => index === measured.length - 1 || (index % every === 0 && (every === 1 || index < measured.length - every / 2));
    const marks = measured.map((point, index) => `<g><title>${html(`${dateText(point.date)} · ${fr(point.value, decimals)} ${unit}`)}</title><circle cx="${x(index)}" cy="${y(point.value)}" r="12" fill="transparent"/><circle cx="${x(index)}" cy="${y(point.value)}" r="5" fill="#8e1b2c" stroke="#fff" stroke-width="2"/>${index === measured.length - 1 ? `<text x="${x(index)}" y="${y(point.value) - 10}" text-anchor="${measured.length === 1 ? 'middle' : 'end'}" fill="#17231e" font-size="11" font-weight="700">${fr(point.value, decimals)}</text>` : ''}${dated(index) ? `<text x="${x(index)}" y="${bottom + 18}" text-anchor="middle" fill="#6b7a72" font-size="10">${shortDate(point.date)}</text>` : ''}</g>`).join('');
    return `<figure class="metric-chart"><figcaption>${html(title)}</figcaption><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${html(title)}"><title>${html(title)}</title>${guides}${measured.length > 1 ? `<path d="${path}" fill="none" stroke="#8e1b2c" stroke-width="2" stroke-linejoin="round"/>` : ''}${marks}</svg></figure>`;
  }

  // Courbe d’évolution au choix (VMI, VMA, poids, taille, IMC) : seuls les indicateurs mesurés sont proposés.
  const METRIC_CHARTS = [
    { key: 'vmi', label: 'VMI', title: 'Évolution de la VMI (km/h)', unit: 'km/h', digits: 1, get: (row) => numberOrNull(row.vmi) },
    { key: 'vma', label: 'VMA', title: 'Évolution de la VMA (km/h)', unit: 'km/h', digits: 1, get: (row) => numberOrNull(row.vma) },
    { key: 'weight_kg', label: 'Poids', title: 'Évolution du poids (kg)', unit: 'kg', digits: 1, get: (row) => numberOrNull(row.weight_kg) },
    { key: 'height_cm', label: 'Taille', title: 'Évolution de la taille (cm)', unit: 'cm', digits: 0, get: (row) => numberOrNull(row.height_cm) },
    { key: 'imc', label: 'IMC', title: 'Évolution de l’IMC', unit: '', digits: 1, get: (row) => bmi(numberOrNull(row.weight_kg), numberOrNull(row.height_cm)) },
  ];
  let metricChartKey = 'vmi';
  let secondChartKey = 'height_cm'; // deuxième graphique, visible sur ordinateur

  function renderMetricChartBlock(playerId, second = false) {
    const rows = latestMetrics(playerId).rows;
    const available = METRIC_CHARTS.filter((metric) => rows.some((row) => metric.get(row) !== null));
    if (!available.length) return '';
    if (second && available.length < 2) return '';
    const first = available.find((item) => item.key === metricChartKey) || available[0];
    const metric = second ? available.find((item) => item.key === secondChartKey && item !== first) || available.find((item) => item !== first) : first;
    const points = rows.map((row) => ({ date: row.measured_on, value: metric.get(row) }));
    const options = available.map((item) => `<option value="${item.key}" ${item.key === metric.key ? 'selected' : ''}>${item.label}</option>`).join('');
    return `<div class="metric-chart-block${second ? ' is-second' : ''}" data-metric-player="${html(playerId)}"><label class="metric-chart-toolbar">Graphique <select data-metric-chart aria-label="Indicateur affiché sur le graphique">${options}</select></label><div class="metric-chart-single">${renderMetricTrend(metric.title, points, metric.unit, metric.digits)}</div></div>`;
  }

  function renderPlayerData(player) {
    if (!admin.profileSchemaReady) {
      return '<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Données individuelles</p><h2>Suivi anthropométrique et tests</h2></div></div><p class="secure-muted">Disponible après l’exécution du script Supabase « 2026-11-30_fiche_joueur.sql ».</p></section>';
    }
    const metrics = latestMetrics(player.id);
    const tile = (label, value, suffix = '') => `<div class="metric-tile"><span>${label}</span><strong>${value}${value !== '—' && suffix ? ` <small>${suffix}</small>` : ''}</strong></div>`;
    const tiles = `<div class="metric-grid">${tile('VMI', metrics.vmi === null ? '—' : fr(metrics.vmi), 'km/h')}${tile('Évolution VMI', signed(metrics.vmiDelta), metrics.vmiDelta === null ? '' : 'km/h')}${tile('VMA', metrics.vma === null ? '—' : fr(metrics.vma), 'km/h')}${tile('Taille', metrics.height === null ? '—' : fr(metrics.height, 0), 'cm')}${tile('Poids', metrics.weight === null ? '—' : fr(metrics.weight), 'kg')}${tile('IMC', metrics.imc === null ? '—' : fr(metrics.imc))}</div>`;
    let previousVmi = null;
    const rows = metrics.rows.map((row) => {
      const vmi = numberOrNull(row.vmi);
      const delta = vmi !== null && previousVmi !== null ? vmi - previousVmi : null;
      if (vmi !== null) previousVmi = vmi;
      const value = (field, digits = 1) => (numberOrNull(row[field]) === null ? '—' : fr(row[field], digits));
      const rowBmi = bmi(numberOrNull(row.weight_kg), numberOrNull(row.height_cm));
      return `<tr><td>${dateText(row.measured_on)}</td><td>${value('weight_kg')}</td><td>${value('height_cm', 0)}</td><td>${rowBmi === null ? '—' : fr(rowBmi)}</td><td>${value('vma')}</td><td><strong>${value('vmi')}</strong></td><td>${delta === null ? '—' : `<span class="${delta > 0 ? 'delta-up' : delta < 0 ? 'delta-down' : ''}">${signed(delta)}</span>`}</td><td class="cell-wrap">${html(row.note || '') || '<span class="secure-muted">—</span>'}</td>${isPortal() ? '' : `<td><div class="secure-actions"><button class="btn button-secondary secure-small" data-action="edit-measurement" data-id="${html(row.id)}">Modifier</button><button class="btn button-secondary secure-small" data-action="delete-measurement" data-id="${html(row.id)}">Supprimer</button></div></td>`}</tr>`;
    }).reverse().join('');
    const charts = `<div class="metric-chart-duo">${renderMetricChartBlock(player.id)}${renderMetricChartBlock(player.id, true)}</div>`;
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Données individuelles</p><h2>Suivi anthropométrique et tests</h2></div>${isPortal() ? '' : `<button class="btn" data-action="new-measurement" data-id="${html(player.id)}">+ Ajouter une mesure</button>`}</div>${tiles}${charts}<div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Poids (kg)</th><th>Taille (cm)</th><th>IMC</th><th>VMA (km/h)</th><th>VMI (km/h)</th><th>Évol. VMI</th><th>Note</th>${isPortal() ? '' : '<th></th>'}</tr></thead><tbody>${rows || '<tr><td colspan="9" class="secure-muted">Aucune mesure enregistrée.</td></tr>'}</tbody></table></div></section>`;
  }

  let profileTestCat = '';
  const FMS_CAT = 'FMS';
  const BODY_CAT = 'Plis cutanés';
  const tv = (value) => (value === null || value === undefined || value === '' ? '—' : Number(value).toLocaleString('fr-FR', { maximumFractionDigits: 2 }));
  const testSettings = () => admin.testSettings || { hidden: [], custom: [] };
  const activePlayers = () => admin.players.filter((player) => player.active);
  const testInfo = () => testIndex(testSettings());
  // Le bouton reprend l’action du titre : « Supprimer cette mesure ? » donne « Supprimer la mesure ».
  const deleteLabel = (title) => { const [, small, name] = /^Supprimer (cette|ce|la|le) ([^ ]+) \?$/.exec(title) || []; return name ? `Supprimer ${small === 'cette' ? 'la' : small === 'ce' ? 'le' : small} ${name}` : 'Supprimer'; };
  const confirmDialog = (title, text, onConfirm, label = deleteLabel(title)) => {
    const dialog = openDialog(`<form id="confirm-form"><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">${label}</button></div></form>`);
    one('#confirm-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const message = await onConfirm();
      if (message) { one('#dialog-error', dialog).textContent = message; return; }
      dialog.close();
      await reloadView();
    };
  };
  // Mesures d’un test pour un joueur, de la plus ancienne à la plus récente (VMA / VMI : mesures comprises).
  function testHistory(playerId, key) {
    const list = (admin.tests || []).filter((row) => row.player_id === playerId && row.test_key === key && row.value !== null)
      .map((row) => ({ id: row.id, date: row.measured_on, value: Number(row.value), source: row.source || '' }));
    if (key === 'vma' || key === 'vmi') {
      measurementsFor(playerId).forEach((row) => {
        if (row[key] == null || list.some((item) => item.date === row.measured_on)) return;
        list.push({ id: '', date: row.measured_on, value: Number(row[key]), source: 'Mesures' });
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }
  const lastTest = (playerId, key) => testHistory(playerId, key).at(-1) || null;
  const meanOf = (list) => { const known = list.filter((value) => value !== null && value !== undefined); return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null; };
  const teamMean = (key) => meanOf(activePlayers().map((player) => lastTest(player.id, key)?.value));
  // Valeurs d’un joueur regroupées par date (évaluations FMS, mesures de plis).
  function datedValues(playerId, keys) {
    const byDate = new Map();
    (admin.tests || []).filter((row) => row.player_id === playerId && keys.includes(row.test_key)).forEach((row) => {
      if (!byDate.has(row.measured_on)) byDate.set(row.measured_on, {});
      byDate.get(row.measured_on)[row.test_key] = row.value === null ? null : Number(row.value);
    });
    return [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, values]) => ({ date, values }));
  }
  const lastFms = (playerId) => {
    const history = datedValues(playerId, FMS_KEYS);
    const last = history.at(-1);
    return last ? { date: last.date, ...fmsScore(last.values), history } : null;
  };
  const bodyHistory = (player) => {
    const offset = admin.growthReady ? playerGrowth(player).offset : null;
    return datedValues(player.id, BODY_KEYS).map(({ date, values }) => {
      const calc = bodyFat(values, offset);
      const manual = values.mg_manual ?? null;
      return { date, values, ...calc, manual, fat: manual ?? calc.percent };
    });
  };
  const categoryNames = () => [...testCatalog(testSettings()).map(([name]) => name), FMS_CAT, BODY_CAT];
  const testsOf = (cat) => (testCatalog(testSettings()).find(([name]) => name === cat) || [cat, []])[1];
  const chipGroup = (items, current, action, attr, label) => `<div class="team-filter test-cats" role="group" aria-label="${label}">${items.map(([key, text]) => `<button class="btn ${key === current ? '' : 'button-secondary'} secure-small" data-action="${action}" data-${attr}="${html(key)}">${html(text)}</button>`).join('')}</div>`;
  const catChips = (current, action) => chipGroup(categoryNames().map((name) => [name, name]), current, action, 'cat', 'Catégorie de tests');
  const BODY_METHOD = 'Plis en mm. Masse grasse estimée avec l’équation de Slaughter (1988, garçons de 8 à 18 ans) à partir des plis tricipital et sous-scapulaire, ajustée selon la maturation (avant, pendant ou après le pic de croissance). Un pourcentage saisi à la main est prioritaire. Une mesure par mois suffit.';
  const FMS_METHOD = 'FMS (Cook) : 7 mouvements notés de 0 à 3 ; pour les tests à droite et à gauche, le côté le plus faible est retenu. Un test d’exclusion douloureux met 0 au test associé (épaule → shoulder mobility, extension → trunk stability push-up, flexion → rotary stability). Un total ≤ 14/21, une asymétrie ou une douleur justifient un travail correctif.';

  // ——— Fiche joueur : tests, FMS, plis cutanés ———
  // Bilan de tous les tests mesurés : dernière valeur, rang dans le groupe, progression depuis le début de saison.
  function playerTestSummary(player) {
    const portal = isPortal();
    const startsOn = activeSeason()?.starts_on;
    const rows = testCatalog(testSettings()).flatMap(([, tests]) => tests).map(([key, label, unit]) => {
      const history = testHistory(player.id, key);
      if (!history.length) return '';
      const lower = !!testInfo()[key]?.lower;
      const last = history.at(-1);
      const progress = seasonProgress(history, startsOn, lower);
      const rank = portal ? null : rankAmong(activePlayers().map((item) => ({ id: item.id, value: lastTest(item.id, key)?.value ?? NaN })), lower);
      const place = rank?.ranks.get(player.id);
      const tone = progress?.better === null || !progress ? '' : progress.better ? 'is-better' : 'is-worse';
      return `<tr><td>${html(label)}${unit ? ` <span class="secure-muted">(${html(unit)})</span>` : ''}</td><td><strong>${tv(last.value)}</strong></td>${portal ? '' : `<td>${place ? `<span class="test-rank">${place === 1 ? '1er' : `${place}e`}</span> / ${rank.total}` : '—'}</td>`}<td>${progress ? `${tv(progress.first.value)} → ${tv(progress.last.value)} <span class="test-progress ${tone}">(${progress.delta > 0 ? '+' : ''}${tv(progress.delta)})</span>` : '<span class="secure-muted">une seule mesure</span>'}</td></tr>`;
    }).filter(Boolean);
    if (!rows.length) return '';
    return `<div class="tablewrap test-summary"><table class="secure-table"><thead><tr><th>Test</th><th>Dernière</th>${portal ? '' : '<th>Rang dans le groupe</th>'}<th>Depuis le début de saison</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }
  function renderPlayerTests(player) {
    if (!admin.testsReady) return '';
    const names = categoryNames();
    if (!names.includes(profileTestCat)) profileTestCat = names[0];
    let body;
    if (profileTestCat === FMS_CAT) body = renderFmsCard(player);
    else if (profileTestCat === BODY_CAT) body = renderBodyCard(player);
    else {
      const all = testsOf(profileTestCat);
      const measured = all.filter(([key]) => testHistory(player.id, key).length);
      const others = all.filter((test) => !measured.includes(test));
      const add = others.length ? `<div class="test-others"><span class="secure-muted">${measured.length ? 'Autres tests :' : 'Aucune mesure. Ajouter :'}</span>${others.map(([key, label]) => `<button class="btn button-secondary secure-small" data-action="new-test-value" data-id="${html(player.id)}" data-key="${key}">+ ${html(label)}</button>`).join('')}</div>` : '';
      body = `<div class="test-rows">${measured.map(([key, label, unit]) => {
        const history = testHistory(player.id, key);
        const last = history.at(-1);
        const mean = isPortal() ? null : teamMean(key);
        const lower = !!testInfo()[key]?.lower;
        const progress = seasonProgress(history, activeSeason()?.starts_on, lower);
        const rank = isPortal() ? null : rankAmong(activePlayers().map((item) => ({ id: item.id, value: lastTest(item.id, key)?.value ?? NaN })), lower);
        const place = rank?.ranks.get(player.id);
        const rankText = place ? ` · <span class="test-rank">${place === 1 ? '1er' : `${place}e`} sur ${rank.total}</span>` : '';
        const progressText = progress ? ` · depuis le début de saison <span class="test-progress ${progress.better === null ? '' : progress.better ? 'is-better' : 'is-worse'}">${progress.delta > 0 ? '+' : ''}${tv(progress.delta)}${progress.better === null ? '' : progress.better ? ' (progrès)' : ' (en recul)'}</span>` : '';
        const chips = history.map((item) => `<span class="test-chip">${shortDate(item.date)} : <strong>${tv(item.value)}</strong>${item.source && item.source !== 'Saisie' ? ` <small>${html(item.source)}</small>` : ''}${item.id ? `<button type="button" data-action="delete-test-value" data-id="${html(item.id)}" aria-label="Supprimer la mesure du ${html(dateText(item.date))}">✕</button>` : ''}</span>`).join('');
        return `<div class="test-row"><div class="test-row-head"><div><strong>${html(label)}</strong>${unit ? ` <span class="secure-muted">(${html(unit)})</span>` : ''}<div class="secure-muted">${last ? `Dernière mesure : <strong class="test-last">${tv(last.value)}</strong> le ${dateText(last.date)}` : 'Aucune mesure'}${mean !== null ? ` · moyenne de l’équipe ${tv(mean)}` : ''}${rankText}${progressText}</div></div><button class="btn button-secondary secure-small" data-action="new-test-value" data-id="${html(player.id)}" data-key="${key}" aria-label="Ajouter une mesure : ${html(label)}">+ Mesure</button></div>${chips ? `<div class="test-history">${chips}</div>` : ''}</div>`;
      }).join('')}</div>${add}`;
    }
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Préparation physique</p><h2>Tests physiques</h2></div></div>${playerTestSummary(player)}${catChips(profileTestCat, 'profile-test-cat')}${body}</section>`;
  }
  function renderFmsCard(player) {
    const fms = lastFms(player.id);
    const head = `<div class="secure-title test-sub-title"><div><h3>Functional Movement Screen</h3></div><button class="btn button-secondary secure-small" data-action="new-fms" data-id="${html(player.id)}">+ Nouvelle évaluation</button></div>`;
    if (!fms) return `${head}<p class="secure-muted">Aucune évaluation FMS.</p><p class="growth-note">${FMS_METHOD}</p>`;
    const tile = (label, value, tone = '') => `<div class="metric-tile"><span>${label}</span><strong class="${tone}">${value}</strong></div>`;
    const rows = fms.rows.map((row) => `<tr><td>${html(row.label)}${row.asymmetry ? ' <span class="growth-chip growth-orange">asymétrie</span>' : ''}${row.painful ? ' <span class="growth-chip growth-red">douleur</span>' : ''}</td><td>${row.left ?? '—'}</td><td>${row.both ? row.right ?? '—' : ''}</td><td><strong>${row.score ?? '—'}</strong></td></tr>`).join('');
    const history = fms.history.length > 1 ? `<p class="secure-muted">Historique : ${fms.history.map(({ date, values }) => `${shortDate(date)} : ${fmsScore(values).total ?? '—'}/21`).join(' · ')}</p>` : '';
    return `${head}<div class="metric-grid">${tile(`Score · ${shortDate(fms.date)}`, `${fms.total ?? '—'} / 21`, fms.total !== null && fms.total <= 14 ? 'delta-down' : 'delta-up')}${tile('Asymétries G/D', fms.asymmetries, fms.asymmetries ? 'delta-down' : '')}${tile('Tests d’exclusion douloureux', fms.painful, fms.painful ? 'delta-down' : '')}</div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Test</th><th>Gauche / score</th><th>Droite</th><th>Retenu</th></tr></thead><tbody>${rows}</tbody></table></div>${history}<div class="secure-actions"><button class="btn button-secondary secure-small" data-action="delete-fms" data-id="${html(player.id)}" data-date="${fms.date}">Supprimer l’évaluation du ${shortDate(fms.date)}</button></div><p class="growth-note">${FMS_METHOD}</p>`;
  }
  function renderBodyCard(player) {
    const list = bodyHistory(player);
    const head = `<div class="secure-title test-sub-title"><div><h3>Plis cutanés et masse grasse</h3></div><button class="btn button-secondary secure-small" data-action="new-skinfold" data-id="${html(player.id)}">+ Nouvelle mesure</button></div>`;
    const thisMonth = list.some((row) => row.date.startsWith(todayKey().slice(0, 7)));
    const points = list.filter((row) => row.fat != null).map((row) => ({ date: row.date, value: row.fat }));
    const chart = points.length > 1 ? renderMetricTrend('Masse grasse (%)', points, '%', 1) : '';
    const rows = [...list].reverse().map((row) => `<tr><td>${dateText(row.date)}</td>${SKINFOLDS.map(([key]) => `<td>${tv(row.values[key])}</td>`).join('')}<td>${row.sum4 ? tv(row.sum4) : '—'}</td><td>${row.percent != null ? `${tv(row.percent)} %` : '—'}</td><td>${row.manual != null ? `${tv(row.manual)} %` : '—'}</td><td><button class="btn button-secondary secure-small" data-action="delete-skinfold" data-id="${html(player.id)}" data-date="${row.date}">Supprimer</button></td></tr>`).join('');
    return `${head}<p class="${thisMonth || !list.length ? 'secure-muted' : 'delta-down'}">${!list.length ? 'Aucune mesure.' : thisMonth ? 'Mesure du mois faite.' : 'Pas encore de mesure ce mois-ci.'}</p>${chart}${list.length ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th>${SKINFOLDS.map(([, label]) => `<th>${label}</th>`).join('')}<th>Somme</th><th>% Calculé</th><th>% Manuel</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}<p class="growth-note">${BODY_METHOD}</p>`;
  }
  function renderPlayerSeason(player) {
    const stats = playerSeasonStats(player);
    const item = (label, value) => `<div><span>${label}</span><strong>${value}</strong></div>`;
    const percent = (value) => (value === null ? '—' : `${fr(value, 0)} %`);
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Saison</p><h2>${isPortal() ? 'Présences' : 'Présences et temps de jeu'}</h2></div></div><div class="season-grid"><div class="season-block"><h3>Entraînements</h3>${item('Présences', stats.trainingPresent)}${item('Absences', stats.trainingAbsent)}${item('Blessures', stats.trainingInjured)}${item('Taux de présence', percent(stats.trainingRate))}</div><div class="season-block"><h3>Matchs</h3>${item('Convoqué', stats.matchCalled)}${item('Non convoqué', stats.matchNotCalled)}${item('dont U15D2', stats.matchU15)}${item('dont blessé', stats.matchInjured)}</div>${admin.matchesSchemaReady || isPortal() ? '' : `<div class="season-block"><h3>Temps de jeu</h3>${item('U14R1', `${stats.u14Minutes} min`)}${item('U15D2', `${stats.u15Minutes} min`)}${item('Total', `${stats.totalMinutes} min`)}${item('Ratio', percent(stats.playRatio))}</div>`}</div></section>`;
  }

  // ——— Blessures ———
  const INJURY_TYPES = ['Musculaire', 'Entorse / articulaire', 'Contusion', 'Tendinite', 'Fracture', 'Croissance', 'Commotion', 'Autre'];
  const INJURY_CONTEXTS = ['Entraînement', 'Match', 'Hors football'];
  const INJURY_SEVERITIES = ['Légère', 'Modérée', 'Sévère'];
  const INJURY_MECHANISMS = ['Contact', 'Sans contact', 'Surutilisation'];
  const INJURY_STATUS = { out: ['Indisponible', 'red'], progressive: ['Reprise progressive', 'orange'], recovered: ['Rétabli', 'green'] };
  const injuryLabel = (injury) => [injury.injury_type, injury.body_area].filter(Boolean).join(' · ');

  // Recharge les données puis réaffiche : espace joueurs/parents ou espace staff.
  async function reloadView() {
    if (isPortal()) {
      try { await loadPortal(); } catch { toast('Actualisation impossible. Vérifie ta connexion.'); }
      renderPortal();
    } else {
      await loadAdmin();
      renderAdmin();
    }
  }
  function renderPlayerInjuries(player) {
    if (!admin.injuriesReady) return '';
    const list = admin.injuries.filter((injury) => injury.player_id === player.id);
    const total = list.reduce((sum, injury) => sum + injuryDaysOut(injury), 0);
    const rows = list.map((injury) => {
      const status = injuryStatus(injury);
      const [label, tone] = INJURY_STATUS[status];
      return `<tr><td>${dateText(injury.injury_date)}</td><td class="cell-wrap"><strong>${html(injuryLabel(injury))}</strong>${injury.reported_by ? `<div><span class="test-chip">Déclarée par ${injury.reported_by === 'parent' ? 'un parent' : 'le joueur'}</span></div>` : ''}${injury.notes ? `<div class="secure-muted">${html(injury.notes)}</div>` : ''}</td><td>${html(injury.context)}${injury.mechanism ? `<div class="secure-muted">${html(injury.mechanism)}</div>` : ''}${injury.severity ? `<div class="secure-muted">Gravité : ${html(injury.severity.toLowerCase())}</div>` : ''}</td><td>${toneBadge(tone, label)}</td><td>${injuryDaysOut(injury)} j</td><td>${injury.progressive_from ? dateText(injury.progressive_from) : '—'}</td><td>${injury.return_date ? dateText(injury.return_date) : injury.expected_return ? `<span class="secure-muted">prévu ${dateText(injury.expected_return)}</span>` : '—'}</td><td>${isPortal() && !(injury.reported_by && admin.portalCanEdit) ? '' : `<div class="secure-actions"><button class="btn button-secondary secure-small" data-action="${isPortal() ? 'portal-' : ''}edit-injury" data-id="${html(injury.id)}">Modifier</button><button class="btn button-secondary secure-small" data-action="${isPortal() ? 'portal-' : ''}delete-injury" data-id="${html(injury.id)}">Supprimer</button></div>`}</td></tr>`;
    }).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Santé</p><h2>Blessures</h2><p>${list.length ? `${list.length} blessure${list.length > 1 ? 's' : ''} · ${total} jour${total > 1 ? 's' : ''} d’indisponibilité au total` : 'Aucune blessure enregistrée.'}</p></div>${isPortal() && !admin.portalCanEdit ? '' : `<button class="btn" data-action="${isPortal() ? 'portal-' : ''}new-injury" data-id="${html(player.id)}">+ Déclarer une blessure</button>`}</div>${list.length ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Blessure</th><th>Contexte</th><th>État</th><th>Indisponibilité</th><th>Reprise progressive</th><th>Retour complet</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}</section>`;
  }

  function openInjuryDialog(playerId, injury, defaults = {}) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const editing = !!injury?.id;
    const value = (name) => html(injury?.[name] ?? defaults[name] ?? '');
    const option = (list, current) => list.map((item) => `<option ${item === current ? 'selected' : ''}>${html(item)}</option>`).join('');
    const start = parseInjuryArea(injury?.body_area ?? defaults.body_area);
    const place = parsePlace(injury?.notes ?? defaults.notes);
    const dialog = openDialog(`<form id="injury-form"><h2>${editing ? 'Modifier la blessure' : 'Déclarer une blessure'}</h2><p>${html(player.display_name)}</p><div class="inj-where"><h3 tabindex="-1">Où est la douleur ?</h3><p class="secure-muted">Touche la zone sur le corps. Un schéma agrandi s’ouvre en dessous.</p>${bodyMap(start.zone ? [start.zone] : [])}<div data-spots></div></div><div class="measure-fields"><label class="secure-field">Date de la blessure<input name="injury_date" type="date" required value="${value('injury_date') || todayKey()}"></label><label class="secure-field">Contexte<select name="context">${option(INJURY_CONTEXTS, injury?.context || defaults.context || 'Entraînement')}</select></label><label class="secure-field">Type<select name="injury_type">${option(INJURY_TYPES, injury?.injury_type || 'Musculaire')}</select></label><label class="secure-field">Zone enregistrée<input name="body_area" maxlength="60" value="${value('body_area')}" placeholder="Remplie par le dessin"></label>${admin.injuryExtraReady ? `<label class="secure-field">Gravité<select name="severity"><option value="">Non précisée</option>${option(INJURY_SEVERITIES, injury?.severity || '')}</select></label><label class="secure-field">Mécanisme<select name="mechanism"><option value="">Non précisé</option>${option(INJURY_MECHANISMS, injury?.mechanism || '')}</select></label>` : ''}<label class="secure-field">Retour prévu<input name="expected_return" type="date" value="${value('expected_return')}"></label>${isPortal() ? '' : `<label class="secure-field">Reprise progressive dès le<input name="progressive_from" type="date" value="${value('progressive_from')}"></label>`}<label class="secure-field">Retour complet le<input name="return_date" type="date" value="${value('return_date')}"></label></div><label class="secure-field">${isPortal() ? 'Précisions pour le staff <span class="secure-muted">(comment c’est arrivé, avis du médecin…)</span>' : 'Notes <span class="secure-muted">(diagnostic, consignes, avis médical…)</span>'}<textarea name="notes" rows="3" maxlength="880">${html(place.text)}</textarea></label><p class="secure-muted">${isPortal() ? 'Le staff est prévenu : ' : ''}Tant que la blessure n’est pas rétablie, le joueur est noté « Blessé » dans les nouvelles séances et apparaît dans l’infirmerie du tableau de bord.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer la blessure</button></div></form>`);
    // Silhouette → zone → schéma agrandi (corps.js) → endroit exact. L’appli en déduit l’origine probable, modifiable ensuite.
    const injuryForm = one('#injury-form', dialog);
    let { zone, spot } = start;
    let placeId = -1; // endroit touché sur le schéma
    let sure = !!spot && place.sure; // origine choisie à la main (sinon « à confirmer »)
    one('.inj-where h3', dialog).focus({ preventScroll: true }); // sinon la première zone du dessin est entourée
    const schema = () => window.SuiviCorps;
    const zoneKey = () => zoneOf(zone)?.key;
    const placeOf = () => (zone && schema()?.spotsOf(zoneKey())[placeId]) || null;
    const placeLabel = () => placeOf()?.label || (zone === start.zone ? place.label : '');
    const chip = (name, group) => `<button type="button" data-spot="${html(name)}" data-group="${group}" aria-pressed="${name === spot}">${html(name)}</button>`;
    const fill = () => { injuryForm.elements.body_area.value = injuryArea(zone, spot); };
    // Origine probable, sous le schéma.
    const drawGuess = () => {
      const found = placeOf();
      const label = placeLabel();
      const groups = INJURY_SPOTS[zoneKey()];
      const guess = found ? `<p class="inj-guess"><strong>${html(label.replace(/^./, (letter) => letter.toUpperCase()))}</strong><span>${sure ? 'Origine choisie :' : 'Ça vient sans doute de là :'}</span></p><div class="inj-group">${found.from.map((name) => chip(name, schema().groupOf(zoneKey(), name))).join('')}</div>` : label ? `<p class="inj-guess"><strong>${html(label.replace(/^./, (letter) => letter.toUpperCase()))}</strong></p>` : '';
      one('[data-guess]', dialog).innerHTML = `${guess}<details class="inj-all"${schema() ? '' : ' open'}><summary>${spot ? 'Changer l’origine (liste complète)' : 'Tu connais déjà le nom ? Liste complète'}</summary>${INJURY_GROUPS.filter(([key]) => groups[key]).map(([key, name]) => `<fieldset class="inj-group"><legend>${name}</legend>${groups[key].map((item) => chip(item, key)).join('')}</fieldset>`).join('')}</details><p class="secure-muted">C’est une piste, pas un diagnostic : seul un médecin ou un kiné peut confirmer.${zoneKey() === 'aine' ? ' <strong>Mal à la hanche ou à l’aine en boitant : voir un médecin sans attendre.</strong>' : ''}</p>`;
    };
    const drawZone = () => {
      one('[data-spots]', dialog).innerHTML = zone ? `${schema() ? `<h4>Montre l’endroit exact</h4>${schema().render(zone, placeId)}` : ''}<div data-guess aria-live="polite"></div>` : '';
      if (zone) drawGuess();
    };
    // Blessure déjà enregistrée : retrouve l’endroit par son nom.
    // Avant la v70, les endroits du buste portaient leur côté (« les côtes, à droite »).
    const findPlace = () => { const plain = place.label.replace(/, à (droite|gauche)$/, ''); placeId = zone && zone === start.zone && place.label && schema() ? schema().spotsOf(zoneKey()).findIndex((item) => item.label === place.label || item.label === plain) : -1; };
    findPlace();
    drawZone();
    if (!schema()) loadTool('corps').then(() => { if (dialog.isConnected) { if (placeId < 0) findPlace(); drawZone(); } }, () => {}); // sans réseau : la liste des noms reste utilisable
    bindBodyMap(one('.inj-where', dialog), zone ? [zone] : [], ([picked = '']) => {
      zone = picked; spot = ''; placeId = -1; sure = false;
      fill(); drawZone();
      if (!zone) return;
      const box = one('[data-spots]', dialog);
      const from = dialog.scrollTop;
      box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      // Défilement doux ignoré par certains téléphones : on y va directement.
      setTimeout(() => { if (dialog.open && Math.abs(dialog.scrollTop - from) < 2) box.scrollIntoView({ block: 'start' }); }, 500);
    }, 1);
    const pickPlace = (id) => {
      placeId = id === placeId ? -1 : id;
      many('[data-spot-id]', dialog).forEach((item) => item.setAttribute('aria-pressed', String(Number(item.dataset.spotId) === placeId)));
      const found = placeOf();
      spot = found ? found.from[0] : '';
      sure = false;
      if (found) injuryForm.elements.injury_type.value = injuryTypeOf(schema().groupOf(zoneKey(), spot), spot);
      fill(); drawGuess();
      if (found) one('.inj-guess', dialog).nextElementSibling.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    const spotsBox = one('[data-spots]', dialog);
    spotsBox.addEventListener('click', (event) => {
      const mark = event.target.closest('[data-spot-id]');
      if (mark) { pickPlace(Number(mark.dataset.spotId)); return; }
      const button = event.target.closest('[data-spot]');
      if (!button) return;
      const off = sure && spot === button.dataset.spot;
      spot = off ? '' : button.dataset.spot;
      sure = !off;
      if (!off) injuryForm.elements.injury_type.value = injuryTypeOf(button.dataset.group, spot);
      fill(); drawGuess();
    });
    spotsBox.addEventListener('keydown', (event) => { const mark = event.target.closest('svg [data-spot-id]'); if (mark && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); pickPlace(Number(mark.dataset.spotId)); } });
    injuryForm.onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const date = (name) => form.elements[name].value || null;
      const values = {
        player_id: player.id,
        injury_date: form.elements.injury_date.value,
        injury_type: form.elements.injury_type.value,
        body_area: form.elements.body_area.value.trim(),
        context: form.elements.context.value,
        expected_return: date('expected_return'),
        progressive_from: isPortal() ? null : date('progressive_from'),
        return_date: date('return_date'),
        notes: placeNote(placeLabel(), form.elements.notes.value, sure),
        ...(admin.injuryExtraReady ? { severity: form.elements.severity.value, mechanism: form.elements.mechanism.value } : {}),
        updated_at: new Date().toISOString(),
      };
      if ((values.return_date && values.return_date < values.injury_date) || (values.progressive_from && values.progressive_from < values.injury_date)) {
        one('#dialog-error', dialog).textContent = 'Les dates de reprise doivent être après la date de la blessure.';
        return;
      }
      // Joueurs et parents : fonction dédiée (uniquement leurs joueurs, déclaration marquée « famille »).
      const result = isPortal()
        ? await client.rpc('portal_save_injury', { p_player: player.id, p_id: editing ? injury.id : null, p_injury_date: values.injury_date, p_injury_type: values.injury_type, p_body_area: values.body_area, p_context: values.context, p_mechanism: values.mechanism || '', p_severity: values.severity || '', p_expected_return: values.expected_return, p_return_date: values.return_date, p_notes: values.notes })
        : editing
          ? await client.from('player_injuries').update(values).eq('id', injury.id)
          : await client.from('player_injuries').insert(values);
      if (result.error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie les dates (pas de date future).'; return; }
      if (isPortal() && !editing && typeof result.data === 'string') notifyPush('injury', result.data);
      dialog.close();
      await reloadView();
      toast(editing ? 'Blessure mise à jour.' : isPortal() ? 'Blessure déclarée : le staff est prévenu.' : 'Blessure enregistrée.');
    };
  }

  function openDeleteInjuryDialog(injury) {
    const dialog = openDialog(`<form id="delete-injury-form"><h2>Supprimer cette blessure ?</h2><p>${html(injuryLabel(injury))} du ${dateText(injury.injury_date)}. Cette suppression est définitive.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer la blessure</button></div></form>`);
    one('#delete-injury-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const { error } = isPortal()
        ? await client.rpc('portal_delete_injury', { p_id: injury.id })
        : await client.from('player_injuries').delete().eq('id', injury.id);
      if (error) { one('#dialog-error', dialog).textContent = 'Suppression impossible.'; return; }
      dialog.close();
      await reloadView();
      toast('Blessure supprimée.');
    };
  }

  // ——— Matchs et feuilles de match (reprend le classeur « Statistiques U14R1 ») ———
  const TEAMS = ['U14R1', 'U15D2', 'U15R1', 'Amical'];
  const PLAYED_STATUSES = new Set(['Titulaire', 'Remplaçant']);
  // Les joueurs et les parents ne voient pas le temps de jeu : le serveur leur envoie seulement « played » (a joué ou non).
  const rowPlayed = (row) => Number(row.minutes) > 0 || row.played === true;
  const HOME_AWAY = { DOM: 'Domicile', EXT: 'Extérieur', NEUTRE: 'Terrain neutre' };

  const emptyPeriods = () => [{ in: null, out: null }, { in: null, out: null }, { in: null, out: null }];
  const normalizePeriods = (periods) => {
    const list = Array.isArray(periods) ? periods : [];
    return emptyPeriods().map((empty, index) => ({ in: numberOrNull(list[index]?.in), out: numberOrNull(list[index]?.out) }));
  };
  const matchResult = (match) => {
    if (match.score_for == null || match.score_against == null) return null;
    return match.score_for > match.score_against ? 'V' : match.score_for === match.score_against ? 'N' : 'D';
  };
  const RESULT_LABEL = { V: 'Victoire', N: 'Nul', D: 'Défaite' };
  const teamBadge = (team) => `<span class="team-badge team-${html(team)}">${html(team)}</span>`;
  const matchTitle = (match) => `${match.label ? `${match.label} · ` : ''}${match.opponent}`;

  // ——— Championnat : classement et résultats de la poule ———
  // Les scores viennent de la page FFF (copiée par le staff) ou sont tapés ; le classement est recalculé ici.
  const CHAMP_US = 'La Duchère';
  // Nom affiché ← façon dont la FFF l’écrit.
  const CHAMP_TEAMS = [['Ain Sud', /^ain sud/], ['Bourg-Péronnas', /bourg.*peronnas/], ['Vénissieux FC', /venissieux/], ['Cluses-Scionzier', /cluses/], ['FC Seyssins', /seyssins/], ['OC Eybens', /eybens/], [CHAMP_US, /duchere/], ['FC Vaulx-en-Velin', /vaulx en velin/], ['Rive de Gier', /rive de gier/], ['Thonon Evian GG', /thonon/], ['Rhône Crussol', /rhone crussol/], ['Aix FC', /^aix/]];
  const champTeam = (name) => { const plain = clubName(name); return CHAMP_TEAMS.find(([, rule]) => rule.test(plain))?.[0] || ''; };
  const champLogo = (team) => (team === CHAMP_US ? homeLogo() : clubBadge(team));
  let champ = null; // { matches: [{ day, date, time, home, away, hs, as }], updated }
  let champLoad = { at: 0, busy: false, failed: false };
  const champPlural = (count, word, many) => `${count} ${count > 1 ? many || `${word}s` : word}`;
  // Rangé dans app_settings (« championnat ») : équipes, puis une ligne courte par match. Écrit par les administrateurs, lu par tous les comptes.
  const champDecode = (value) => (Array.isArray(value?.matches) && Array.isArray(value.teams) ? { updated: value.updated || '', matches: value.matches.map(([day, date, time, home, away, hs, as]) => ({ day, date, time, home: value.teams[home], away: value.teams[away], hs, as })) } : null);
  const champEncode = ({ updated, matches }) => { const teams = CHAMP_TEAMS.map(([team]) => team); return { updated, teams, matches: matches.map((match) => [match.day, match.date, match.time, teams.indexOf(match.home), teams.indexOf(match.away), match.hs, match.as]) }; };
  async function readChamp() {
    const { data, error } = await client.from('app_settings').select('key,value').eq('key', 'championnat');
    if (error) throw error;
    return champDecode((data || []).find((row) => row.key === 'championnat')?.value);
  }
  // Relu au plus une fois par minute, quand l’onglet s’affiche : chacun voit les derniers scores enregistrés.
  async function loadChamp() {
    if (champLoad.busy || Date.now() - champLoad.at < 60000) return;
    champLoad = { at: Date.now(), busy: true, failed: false };
    const before = JSON.stringify(champ);
    try { champ = await readChamp() || champ; } catch { champLoad.failed = true; }
    champLoad.busy = false;
    if ((!champ || JSON.stringify(champ) !== before) && one('#secure-admin .ch, #portal-app .ch')) champRefresh();
  }
  let champView = { tab: 'table', scope: 'all', day: 0, ours: false };
  const champPlayed = (match) => match.hs !== null && match.as !== null;
  const champPoints = (gf, ga) => (gf > ga ? 3 : gf === ga ? 1 : 0);

  // Classement : points, puis confrontations directes, différence de buts, buts marqués.
  function champTable(matches, scope = 'all') {
    const rows = new Map(CHAMP_TEAMS.map(([team]) => [team, { team, pts: 0, j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, form: [] }]));
    const add = (team, gf, ga, match) => {
      const row = rows.get(team);
      const result = gf > ga ? 'V' : gf === ga ? 'N' : 'D';
      row.pts += champPoints(gf, ga); row.j += 1; row.bp += gf; row.bc += ga;
      row[{ V: 'g', N: 'n', D: 'p' }[result]] += 1;
      row.form.push({ result, match });
    };
    const played = matches.filter(champPlayed).sort((a, b) => a.date.localeCompare(b.date));
    played.forEach((match) => {
      if (scope !== 'away') add(match.home, match.hs, match.as, match);
      if (scope !== 'home') add(match.away, match.as, match.hs, match);
    });
    const list = [...rows.values()];
    // Points pris entre les équipes à égalité (seulement au classement général).
    const direct = (row) => {
      if (scope !== 'all') return 0;
      const tied = new Set(list.filter((item) => item.pts === row.pts).map((item) => item.team));
      return played.reduce((sum, match) => {
        if (!tied.has(match.home) || !tied.has(match.away)) return sum;
        if (match.home === row.team) return sum + champPoints(match.hs, match.as) * 100 + match.hs - match.as;
        if (match.away === row.team) return sum + champPoints(match.as, match.hs) * 100 + match.as - match.hs;
        return sum;
      }, 0);
    };
    list.forEach((row) => { row.direct = direct(row); row.diff = row.bp - row.bc; });
    return list.sort((a, b) => b.pts - a.pts || b.direct - a.direct || b.diff - a.diff || b.bp - a.bp || a.team.localeCompare(b.team, 'fr'))
      .map((row, index) => ({ ...row, rank: index + 1 }));
  }
  const champLastDay = () => Math.max(1, ...champ.matches.filter(champPlayed).map((match) => match.day));
  const champSign = (value) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0');
  const champForm = (form, count = 5) => `<span class="ch-form">${form.slice(-count).map(({ result, match }) => `<i class="ch-${result}" title="${html(`${match.home} ${match.hs} - ${match.as} ${match.away}`)}">${result}</i>`).join('')}</span>`;
  const champDate = (match, long = false) => new Intl.DateTimeFormat('fr-FR', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${match.date}T12:00:00`));

  const champNums = (row) => [[row.g > 1 ? 'Victoires' : 'Victoire', row.g], [row.n > 1 ? 'Nuls' : 'Nul', row.n], [row.p > 1 ? 'Défaites' : 'Défaite', row.p], ['Buts marqués', row.bp], ['Encaissés', row.bc], ['Différence', champSign(row.diff)]].map(([label, value]) => `<div><dd>${value}</dd><dt>${label}</dt></div>`).join('');

  function champMatch(match) {
    const mine = match.home === CHAMP_US || match.away === CHAMP_US;
    const side = (team, won) => `<button type="button" class="ch-side ${won ? 'is-won' : ''}" data-champ="club" data-team="${html(team)}">${champLogo(team)}<span>${html(team)}</span></button>`;
    const played = champPlayed(match);
    return `<li class="ch-match ${mine ? 'is-ours' : ''}"><small>${champDate(match)} · ${match.time.replace(':', 'h')}</small>${side(match.home, played && match.hs > match.as)}<strong class="ch-score ${played ? '' : 'is-next'}">${played ? `${match.hs} - ${match.as}` : match.time.replace(':', 'h')}</strong>${side(match.away, played && match.as > match.hs)}</li>`;
  }

  // Place après chaque journée : une ligne, la 1re place en haut.
  function champCurve() {
    const last = champLastDay();
    const ranks = Array.from({ length: last }, (_, index) => champTable(champ.matches.filter((match) => match.day <= index + 1)).find((row) => row.team === CHAMP_US).rank);
    if (last < 2) return '';
    const x = (index) => 20 + (index * 280) / (last - 1);
    const y = (rank) => 22 + ((rank - 1) * 66) / 11;
    return `<figure class="ch-curve"><figcaption>Place après chaque journée</figcaption><svg viewBox="0 0 320 116" role="img" aria-label="${html(ranks.map((rank, index) => `J${index + 1} : ${rank}e`).join(', '))}"><polyline points="${ranks.map((rank, index) => `${x(index)},${y(rank)}`).join(' ')}"/>${ranks.map((rank, index) => `<g><title>J${index + 1} : ${rank}${rank === 1 ? 're' : 'e'} place</title><circle cx="${x(index)}" cy="${y(rank)}" r="4"/><text x="${x(index)}" y="${y(rank) - 9}">${rank}</text><text class="ch-axis" x="${x(index)}" y="112">J${index + 1}</text></g>`).join('')}</svg></figure>`;
  }

  function champSummary(table) {
    const us = table.find((row) => row.team === CHAMP_US);
    const above = table[us.rank - 2];
    const below = table[us.rank];
    const gap = (value) => (value === 0 ? 'à égalité avec' : `${value} pt${value > 1 ? 's' : ''}`);
    const next = champ.matches.filter((match) => !champPlayed(match) && (match.home === CHAMP_US || match.away === CHAMP_US)).sort((a, b) => a.date.localeCompare(b.date))[0];
    const rival = next && (next.home === CHAMP_US ? next.away : next.home);
    return `<section class="secure-panel ch-us"><div class="ch-us-main"><div class="ch-rank"><strong>${us.rank}<sup>${us.rank === 1 ? 're' : 'e'}</sup></strong><span>sur ${table.length}</span></div><div class="ch-pts"><strong>${us.pts}</strong><span>${us.pts > 1 ? 'points' : 'point'}</span></div></div><dl class="ch-nums">${champNums(us)}</dl>
      <ul class="ch-gaps">${above ? `<li>${above.pts === us.pts ? 'À égalité avec' : `${gap(above.pts - us.pts)} de retard sur`} <strong>${html(above.team)}</strong> (${above.rank}${above.rank === 1 ? 're' : 'e'})</li>` : ''}${below ? `<li>${below.pts === us.pts ? 'À égalité avec' : `${gap(us.pts - below.pts)} d’avance sur`} <strong>${html(below.team)}</strong> (${below.rank}e)</li>` : ''}</ul>
      ${champCurve()}
      ${next ? `<button type="button" class="ch-next" data-champ="club" data-team="${html(rival)}">${champLogo(rival)}<span><small>Prochain match · J${next.day}</small><strong>${html(rival)}, ${next.home === CHAMP_US ? 'à domicile' : 'à l’extérieur'}</strong><small>${champDate(next, true)} à ${next.time.replace(':', 'h')}</small><small>Classé ${table.find((row) => row.team === rival).rank === 1 ? '1er' : `${table.find((row) => row.team === rival).rank}e`} sur ${table.length}</small></span><b aria-hidden="true">›</b></button>` : ''}</section>`;
  }

  function champTablePanel() {
    const last = champLastDay();
    const table = champTable(champ.matches, champView.scope);
    const before = new Map(champTable(champ.matches.filter((match) => match.day < last), champView.scope).map((row) => [row.team, row.rank]));
    const move = (row) => { const shift = before.get(row.team) - row.rank; return shift ? `<i class="ch-move ${shift > 0 ? 'is-up' : 'is-down'}" title="${shift > 0 ? 'Gagne' : 'Perd'} ${champPlural(Math.abs(shift), 'place')} depuis la J${last - 1}">${shift > 0 ? '▲' : '▼'}${Math.abs(shift)}</i>` : ''; };
    const scopes = [['all', 'Général'], ['home', 'Domicile'], ['away', 'Extérieur']];
    return `<section class="secure-panel"><div class="ch-pills" role="group" aria-label="Classement">${scopes.map(([key, label]) => `<button type="button" data-champ="scope" data-key="${key}" aria-pressed="${champView.scope === key}">${label}</button>`).join('')}</div>
      <table class="ch-table"><thead><tr><th><span class="ch-sr">Place</span></th><th>Équipe</th><th>Pts</th><th><abbr title="Matchs joués">J</abbr></th><th class="ch-wide"><abbr title="Gagnés">G</abbr></th><th class="ch-wide"><abbr title="Nuls">N</abbr></th><th class="ch-wide"><abbr title="Perdus">P</abbr></th><th class="ch-wide"><abbr title="Buts pour">BP</abbr></th><th class="ch-wide"><abbr title="Buts contre">BC</abbr></th><th><abbr title="Différence de buts">Diff.</abbr></th><th class="ch-wide">5 derniers</th></tr></thead><tbody>${table.map((row) => `<tr class="${row.team === CHAMP_US ? 'is-ours' : ''}"><td class="ch-pos">${row.rank}${move(row)}</td><td><button type="button" class="ch-team" data-champ="club" data-team="${html(row.team)}">${champLogo(row.team)}<span>${html(row.team)}</span></button></td><td><strong>${row.pts}</strong></td><td>${row.j}</td><td class="ch-wide">${row.g}</td><td class="ch-wide">${row.n}</td><td class="ch-wide">${row.p}</td><td class="ch-wide">${row.bp}</td><td class="ch-wide">${row.bc}</td><td>${champSign(row.diff)}</td><td class="ch-wide">${champForm(row.form)}</td></tr>`).join('')}</tbody></table>
      <p class="secure-muted ch-note">Touche une équipe pour voir ses matchs.<br>Égalité : confrontations directes, puis buts.</p></section>`;
  }

  function champResultsPanel() {
    const days = Math.max(...champ.matches.map((match) => match.day));
    const day = champView.day || champLastDay();
    const list = champ.matches.filter((match) => (champView.ours ? match.home === CHAMP_US || match.away === CHAMP_US : match.day === day)).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const nav = champView.ours ? '' : `<div class="ch-days"><button type="button" data-champ="day" data-day="${day - 1}" ${day <= 1 ? 'disabled' : ''} aria-label="Journée précédente">‹</button><label><span class="ch-sr">Journée</span><select data-champ-day>${Array.from({ length: days }, (_, index) => `<option value="${index + 1}" ${index + 1 === day ? 'selected' : ''}>Journée ${index + 1}</option>`).join('')}</select></label><button type="button" data-champ="day" data-day="${day + 1}" ${day >= days ? 'disabled' : ''} aria-label="Journée suivante">›</button></div>`;
    return `<section class="secure-panel"><div class="ch-pills" role="group" aria-label="Matchs affichés"><button type="button" data-champ="ours" data-key="" aria-pressed="${!champView.ours}">Par journée</button><button type="button" data-champ="ours" data-key="1" aria-pressed="${champView.ours}">Nos matchs</button></div>${nav}<ul class="ch-list">${list.map(champMatch).join('')}</ul></section>`;
  }

  function renderChampionnat(canEdit) {
    loadChamp();
    if (!champ) return `<div class="ch"><div class="secure-title"><div><h1>Championnat</h1><p>${champLoad.busy ? 'Chargement…' : champLoad.failed ? 'Impossible de charger les scores. Vérifie ta connexion.' : 'Aucun match enregistré.'}</p></div>${champLoad.failed ? '<button type="button" class="btn" data-champ="retry">Réessayer</button>' : ''}</div></div>`;
    const table = champTable(champ.matches);
    const tabs = [['table', 'Classement'], ['results', 'Résultats']];
    return `<div class="ch"><div class="secure-title"><div><p class="eyebrow">U14 Régional 1 niveau B · Poule B</p><h1>Championnat</h1><p>Scores du ${dateText(champ.updated)}</p></div>${canEdit ? '<button type="button" class="btn" data-champ="update">Mettre à jour</button>' : ''}</div>
      <div class="ch-grid">${champSummary(table)}<div class="ch-main"><div class="seg" role="group" aria-label="Affichage">${tabs.map(([key, label]) => `<button type="button" data-champ="tab" data-key="${key}" aria-pressed="${champView.tab === key}">${label}</button>`).join('')}</div>${champView.tab === 'table' ? champTablePanel() : champResultsPanel()}</div></div></div>`;
  }
  const champRefresh = () => { if (appMode === 'portal') renderPortal(); else renderAdmin(); };

  function openChampClub(team) {
    const row = champTable(champ.matches).find((item) => item.team === team);
    const list = champ.matches.filter((match) => match.home === team || match.away === team).sort((a, b) => a.date.localeCompare(b.date));
    const versus = team === CHAMP_US ? [] : list.filter((match) => match.home === CHAMP_US || match.away === CHAMP_US);
    const played = list.filter(champPlayed).reverse();
    const coming = list.filter((match) => !champPlayed(match));
    const block = (title, items) => (items.length ? `<h3>${title}</h3><ul class="ch-list">${items.map(champMatch).join('')}</ul>` : '');
    const dialog = openDialog(`<div class="ch ch-club"><div class="ch-club-head">${champLogo(team)}<div><h2>${html(team)}</h2><p>${row.rank}${row.rank === 1 ? 're' : 'e'} · ${champPlural(row.pts, 'point')}</p>${champForm(row.form)}</div></div><dl class="ch-nums">${champNums(row)}</dl>${block('Contre nous', versus)}${block('Résultats', played)}${block('À venir', coming)}<div class="secure-dialog-actions"><button type="button" class="btn" data-action="close-dialog">Fermer</button></div></div>`);
    dialog.addEventListener('click', (event) => { const next = event.target.closest('[data-champ="club"]'); if (next && next.dataset.team !== team) openChampClub(next.dataset.team); });
  }

  // Page FFF copiée (tout sélectionner, copier) : date, équipe, score, score, équipe.
  function readChampPage(text) {
    const months = { janv: 1, jan: 1, fev: 2, mar: 3, avr: 4, mai: 5, juin: 6, jun: 6, juil: 7, jul: 7, aou: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    const plain = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const lines = text.split(/[\n\t|]+/).map((line) => line.trim()).filter(Boolean);
    const found = [];
    lines.forEach((line, index) => {
      const when = /^(?:lun|mar|mer|jeu|ven|sam|dim)[a-z.]*\s+(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})\s*-\s*(\d{1,2})h(\d{2})/.exec(plain(line));
      if (!when || !months[when[2]]) return;
      const rest = [];
      for (let at = index + 1; at < lines.length && rest.length < 4 && !/\b\d{4}\s*-\s*\d{1,2}h/i.test(lines[at]); at += 1) rest.push(lines[at]);
      const home = champTeam(rest[0] || '');
      const score = /^\d{1,2}$/.test(rest[1] || '') && /^\d{1,2}$/.test(rest[2] || '');
      const away = champTeam((score ? rest[3] : rest[2]) || '');
      if (!home || !away) return;
      found.push({ home, away, date: `${when[3]}-${String(months[when[2]]).padStart(2, '0')}-${when[1].padStart(2, '0')}`, time: `${when[4].padStart(2, '0')}:${when[5]}`, hs: score ? Number(rest[1]) : null, as: score ? Number(rest[2]) : null });
    });
    return found;
  }

  function openChampUpdate() {
    const today = new Date().toLocaleDateString('sv-SE');
    const missing = champ.matches.filter((match) => !champPlayed(match)).sort((a, b) => a.date.localeCompare(b.date));
    const day = missing[0]?.day;
    const due = missing.filter((match) => match.date <= today || match.day === day || match.day === missing.find((item) => item.day !== day)?.day);
    const typed = [...due, ...champ.matches.filter((match) => match.day === champLastDay() && champPlayed(match))];
    const dialog = openDialog(`<div class="ch ch-update"><h2>Mettre à jour le championnat</h2><div class="seg" role="group" aria-label="Méthode"><button type="button" data-way="paste" aria-pressed="true">Coller la page FFF</button><button type="button" data-way="type" aria-pressed="false">Taper les scores</button></div>
      <div data-pane="paste"><ol><li><a href="https://epreuves.fff.fr/competition/engagement/457902-u14-regional-1-niveau-b/phase/1/2/resultats-et-calendrier" target="_blank" rel="noopener">Ouvre la page de la FFF</a>.</li><li>Sélectionne toute la page et copie.</li><li>Colle ici.</li></ol><label class="secure-field">Page copiée<textarea rows="5" placeholder="Colle ici"></textarea></label><div class="ch-preview" aria-live="polite"></div></div>
      <div data-pane="type" hidden><ul class="ch-type">${typed.map((match) => `<li data-index="${champ.matches.indexOf(match)}"><small>J${match.day} · ${champDate(match)}</small><span>${html(match.home)}</span><input data-h type="number" value="${match.hs ?? ''}" min="0" max="40" inputmode="numeric" aria-label="Buts de ${html(match.home)}"><input type="number" value="${match.as ?? ''}" min="0" max="40" inputmode="numeric" aria-label="Buts de ${html(match.away)}"><span>${html(match.away)}</span></li>`).join('')}</ul></div>
      <p class="secure-error" role="alert"></p><div class="secure-dialog-actions"><button type="button" class="btn button-secondary" data-action="close-dialog">Annuler</button><button type="button" class="btn" data-save>Enregistrer les scores</button></div></div>`);
    const error = one('.secure-error', dialog);
    const area = one('textarea', dialog);
    let way = 'paste';
    const changes = () => readChampPage(area.value).map((item) => ({ item, match: champ.matches.find((match) => match.home === item.home && match.away === item.away) }))
      .filter(({ item, match }) => match && (item.date !== match.date || item.time !== match.time || (item.hs !== null && (item.hs !== match.hs || item.as !== match.as))));
    const preview = () => {
      error.textContent = '';
      const read = readChampPage(area.value);
      const list = changes();
      one('.ch-preview', dialog).innerHTML = !area.value.trim() ? '' : !read.length ? '<p>Aucun match reconnu. Vérifie que tu as copié toute la page « Résultats / calendrier ».</p>'
        : `<p><strong>${champPlural(read.length, 'match', 'matchs')} reconnu${read.length > 1 ? 's' : ''}, ${list.length ? `${list.length} à mettre à jour` : 'tout est déjà à jour'}.</strong></p><ul>${list.map(({ item, match }) => `<li><span>${html(item.home)}</span><strong>${item.hs === null ? `${champDate(item)}, ${item.time.replace(':', 'h')}` : `${item.hs} - ${item.as}`}</strong><span>${html(item.away)}</span>${champPlayed(match) && item.hs !== null ? `<small>avant : ${match.hs} - ${match.as}</small>` : ''}</li>`).join('')}</ul>`;
    };
    area.oninput = preview;
    many('[data-way]', dialog).forEach((button) => { button.onclick = () => { way = button.dataset.way; error.textContent = ''; many('[data-way]', dialog).forEach((item) => item.setAttribute('aria-pressed', String(item === button))); many('[data-pane]', dialog).forEach((pane) => { pane.hidden = pane.dataset.pane !== way; }); }; });
    one('[data-save]', dialog).onclick = async (event) => {
      const button = event.currentTarget;
      let list;
      if (way === 'paste') {
        list = changes().map(({ item, match }) => ({ ...item, hs: item.hs ?? match.hs, as: item.hs === null ? match.as : item.as }));
        if (!list.length) { error.textContent = area.value.trim() ? 'Rien de nouveau à enregistrer.' : 'Colle d’abord la page.'; return; }
      } else {
        const rows = many('.ch-type li', dialog).map((row) => ({ match: champ.matches[Number(row.dataset.index)], values: many('input', row).map((input) => input.value.trim()) }))
          .filter(({ match, values }) => values[0] !== String(match.hs ?? '') || values[1] !== String(match.as ?? ''));
        if (!rows.length) { error.textContent = 'Tape au moins un nouveau score.'; return; }
        if (rows.some(({ values }) => !(values.every((value) => /^\d{1,2}$/.test(value)) || values.every((value) => !value)))) { error.textContent = 'Il manque un des deux scores sur une ligne.'; return; }
        list = rows.map(({ match, values }) => ({ ...match, hs: values[0] ? Number(values[0]) : null, as: values[1] ? Number(values[1]) : null }));
      }
      button.disabled = true;
      error.textContent = '';
      try {
        // On repart de la version enregistrée, au cas où un autre membre du staff vient de la modifier.
        const fresh = await readChamp() || champ;
        const next = { updated: today, matches: fresh.matches.map((match) => { const item = list.find((row) => row.home === match.home && row.away === match.away); return item ? { ...match, date: item.date, time: item.time, hs: item.hs, as: item.as } : match; }) };
        const result = await client.from('app_settings').upsert({ key: 'championnat', value: champEncode(next), updated_at: new Date().toISOString() });
        if (result.error) throw result.error;
        champ = next;
      } catch { button.disabled = false; error.textContent = 'Enregistrement impossible. Vérifie ta connexion et réessaie.'; return; }
      champView.day = 0;
      dialog.close();
      champRefresh();
      toast(`${champPlural(list.length, 'match', 'matchs')} mis à jour, classement recalculé.`);
    };
  }

  document.addEventListener('click', (event) => {
    const button = event.target.closest('#secure-admin [data-champ], #portal-app [data-champ]');
    if (!button) return;
    const { champ: action, key, team, day } = button.dataset;
    if (action === 'club') { openChampClub(team); return; }
    if (action === 'update') { openChampUpdate(); return; }
    if (action === 'retry') champLoad.at = 0;
    if (action === 'tab') champView.tab = key;
    if (action === 'scope') champView.scope = key;
    if (action === 'ours') champView.ours = !!key;
    if (action === 'day') champView.day = Number(day);
    champRefresh();
  });
  document.addEventListener('change', (event) => { if (event.target.matches('[data-champ-day]')) { champView.day = Number(event.target.value); champRefresh(); } });
  document.head.insertAdjacentHTML('beforeend', `<style id="champ-style">
    .ch a{color:var(--t-acc)}.ch-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.ch abbr{text-decoration:none}
    #secure-admin .ch,#portal-app .ch{container:ch/inline-size}.ch-main{container:chm/inline-size}.ch-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:0 21px}@container ch (min-width:900px){.ch-grid{grid-template-columns:320px minmax(0,1fr);align-items:start}}
    .ch-us-main{display:flex;align-items:center;gap:21px}.ch-rank strong{display:block;font-size:52px;line-height:1;font-weight:700;letter-spacing:-1px}.ch-rank sup{font-size:20px;letter-spacing:0;vertical-align:20px}.ch-rank span{color:var(--t-mut);font-size:14px}.ch-pts strong{display:block;font-size:52px;line-height:1;font-weight:700;letter-spacing:-1px;font-variant-numeric:tabular-nums}.ch-pts span{color:var(--t-mut);font-size:14px}.ch-us-main{gap:0}.ch-us-main>div{flex:1}.ch-pts{padding-left:21px;border-left:1px solid var(--t-line)}.ch-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px 8px;margin:21px 0 0;padding-top:13px;border-top:1px solid var(--t-line)}.ch-nums div{display:flex;flex-direction:column}.ch-nums dd{margin:0;font-size:20px;line-height:1.2;font-weight:700;font-variant-numeric:tabular-nums}.ch-nums dt{color:var(--t-mut);font-size:14px;white-space:nowrap}
    .ch-gaps{margin:13px 0 0;padding:13px 0 0;border-top:1px solid var(--t-line);list-style:none;font-size:14px;line-height:1.55}.ch-curve{margin:13px 0 0}.ch-curve figcaption{color:var(--t-mut);font-size:14px}.ch-curve svg{display:block;width:100%;max-width:420px}.ch-curve polyline{fill:none;stroke:var(--t-acc);stroke-width:2;stroke-linejoin:round}.ch-curve circle{fill:var(--t-acc);stroke:#fff;stroke-width:2}.ch-curve text{fill:var(--t-ink);font:600 12px var(--f),system-ui,sans-serif;text-anchor:middle}.ch-curve .ch-axis{fill:var(--t-mut);font-weight:400;font-size:12px}
    .ch-next{display:flex;align-items:center;gap:13px;width:100%;margin-top:13px;padding:13px;border:0;border-radius:12px;background:var(--t-soft);color:var(--t-ink);font:inherit;text-align:left;cursor:pointer}.ch-next .club-logo{flex:none;width:44px;height:44px}.ch-next span{flex:1;display:grid;gap:2px;min-width:0}.ch-next strong{font-size:16px}.ch-next small{color:var(--t-mut);font-size:14px}.ch-next b{color:var(--t-mut);font-size:20px}
    .ch-pills{display:flex;gap:8px;margin-bottom:13px}.ch-pills button{min-height:44px;padding:0 13px;border:1px solid var(--t-line);border-radius:999px;background:#fff;color:var(--t-ink);font:600 14px var(--f),system-ui,sans-serif;cursor:pointer}.ch-pills button[aria-pressed=true]{background:var(--t-ink);border-color:var(--t-ink);color:#fff}
    .ch-table{width:100%;border-collapse:collapse;font-size:16px;font-variant-numeric:tabular-nums}.ch-table th{padding:5px 5px;color:var(--t-mut);font-size:14px;font-weight:600;text-align:center}.ch-table th:nth-child(2){text-align:left}.ch-table td{padding:0 5px;border-top:1px solid var(--t-line);text-align:center}.ch-table td:nth-child(2){text-align:left}.ch-table .is-ours td{background:var(--t-accsoft)}.ch-table .is-ours .ch-team{color:var(--t-acc)}.ch-table td.ch-pos{width:46px;padding-left:13px;text-align:left;font-weight:700;white-space:nowrap}.ch-move{margin-left:3px;font-size:12px;font-style:normal;font-weight:600}.ch-move.is-up{color:#1d7a3a}.ch-move.is-down{color:#b3261e}
    .ch-team{display:flex;align-items:center;gap:8px;width:100%;min-height:48px;padding:0;border:0;background:none;color:var(--t-ink);font:600 16px var(--f),system-ui,sans-serif;text-align:left;cursor:pointer}.ch-team .club-logo{flex:none;width:28px;height:28px;font-size:12px}.ch-team:hover span,.ch-side:hover span{text-decoration:underline}.ch-note{margin:13px 0 0;font-size:14px}
    .ch-form{display:inline-flex;gap:3px}.ch-form i{display:grid;place-items:center;width:22px;height:22px;border-radius:6px;font:700 12px var(--f),system-ui,sans-serif}.ch-V{background:#d9f0de;color:#14592a}.ch-N{background:var(--t-line);color:var(--t-ink2)}.ch-D{background:#f9dcd9;color:#8c1d16}
    .ch-days{display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:8px}.ch-days button{width:44px;height:44px;border:0;border-radius:50%;background:var(--t-soft);color:var(--t-ink);font-size:20px;cursor:pointer}.ch-days button:disabled{opacity:.35}.ch-days select{min-height:44px;padding:0 13px;border:1px solid var(--t-line);border-radius:10px;background:#fff;color:var(--t-ink);font:600 16px var(--f),system-ui,sans-serif}
    .ch-list{margin:0;padding:0;list-style:none}.ch-match{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:0 13px;padding:8px 5px;border-top:1px solid var(--t-line)}.ch-match:first-child{border-top:0}.ch-match small{grid-column:1/-1;color:var(--t-mut);font-size:14px;text-align:center}.ch-match.is-ours{border-radius:10px;background:var(--t-accsoft)}.ch-side{display:flex;align-items:center;gap:8px;min-width:0;min-height:44px;padding:0;border:0;background:none;color:var(--t-ink);font:500 16px var(--f),system-ui,sans-serif;text-align:left;cursor:pointer}.ch-side:first-of-type{flex-direction:row-reverse;text-align:right}.ch-side.is-won{font-weight:700}.ch-side .club-logo{flex:none;width:30px;height:30px;font-size:12px}.ch-score{min-width:62px;padding:5px 8px;border-radius:8px;background:var(--t-ink);color:#fff;font-size:16px;font-variant-numeric:tabular-nums;text-align:center;white-space:nowrap}.ch-score.is-next{background:var(--t-line);color:var(--t-ink2);font-weight:600;font-size:16px}
    .secure-dialog>.ch{padding:21px}.ch-update h2{margin:0 0 13px}.ch-club-head{display:flex;align-items:center;gap:13px}.ch-club-head>.club-logo{flex:none;width:64px;height:64px}.ch-club-head h2{margin:0}.ch-club-head p{margin:5px 0 8px;font-size:14px}.ch-club h3{margin:21px 0 5px;font-size:16px}
    .ch-update ol{margin:0 0 13px;padding-left:21px;line-height:1.7}.ch-update textarea{width:100%;box-sizing:border-box}.ch-update [data-example]{margin-top:8px}.ch-preview ul,.ch-type{margin:8px 0 0;padding:0;list-style:none}.ch-preview li{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:5px 8px;padding:8px 0;border-top:1px solid var(--t-line);font-size:14px}.ch-preview li span:first-child{text-align:right}.ch-preview li small{grid-column:1/-1;text-align:center;color:var(--t-mut)}.ch-type li{display:grid;grid-template-columns:minmax(0,1fr) 52px 52px minmax(0,1fr);align-items:center;gap:5px 8px;padding:8px 0;border-top:1px solid var(--t-line);font-size:14px}.ch-type small{grid-column:1/-1;color:var(--t-mut);text-align:center}.ch-type li>span:first-of-type{text-align:right}.ch-type input{width:100%;box-sizing:border-box;min-height:44px;border:1px solid var(--t-line);border-radius:10px;background:#fff;color:var(--t-ink);font:600 16px var(--f),system-ui,sans-serif;text-align:center}
    @container chm (max-width:560px){.ch-wide{display:none}}
    @media(max-width:700px){.ch-table td,.ch-table th{padding-left:3px;padding-right:3px}.ch-match{gap:0 8px;padding:8px 2px}.ch-side,.ch-side:first-of-type{flex-direction:column;gap:5px;text-align:center;font-size:14px;line-height:1.2}.ch-side .club-logo{width:34px;height:34px}}
    @media(max-width:700px){html body .ch .secure-title{flex-direction:row;align-items:center;justify-content:space-between;gap:13px}.ch .secure-title .btn{flex:none}.ch-type li{grid-template-columns:minmax(0,1fr) 64px;gap:5px 13px;padding:8px 0;font-size:16px}.ch-type small{text-align:left}.ch-type li>span:first-of-type{text-align:left}.ch-type li>[data-h]{grid-area:2/2}.ch-type li>input:not([data-h]){grid-area:3/2}.ch-type li>span:last-of-type{grid-area:3/1}.ch-side span{white-space:nowrap}.ch-pills button{flex:1;padding:0 8px}}
    @media(max-width:700px){html body #portal-app .secure-nav:has([data-portal-tab="championnat"]){grid-template-columns:repeat(4,minmax(0,1fr))}}
  </style>`);

  // ——— Logos des clubs adverses ———
  // Fournis avec l’appli (assets/clubs) ; un logo ajouté par le staff (réglage « logo_… ») passe avant.
  const CLUB_FILES = [
    [/^ain sud/, 'ain-sud'], [/^(fc )?aix( fc)?$/, 'aix'], [/^(as )?(saint|st) priest/, 'saint-priest'], [/^caluire( sc| sporting club)?$/, 'caluire'], [/cascol/, 'cascol'],
    [/cluses/, 'cluses-scionzier'], [/eybens/, 'eybens'], [/^fbbp|bourg.*peronnas/, 'fbbp'], [/^goal/, 'goal'], [/rive de gier/, 'rive-de-gier'], [/lyon sud/, 'lyon-sud'],
    [/^(as )?mont?chat/, 'montchat'], [/^ol(ympique)?( de)? vaulx/, 'olympique-vaulx'], [/^(fc )?vaulx en velin/, 'vaulx-en-velin'], [/rhone crussol/, 'rhone-crussol'],
    [/thonon evian/, 'thonon-evian'], [/trinite/, 'trinite'], [/^(fc )?venissieux/, 'venissieux'],
    [/^(ac |fc )?seyssins/, 'seyssins'], [/^asvel/, 'asvel'], [/^os beaujolais|^beaujolais os/, 'beaujolais'], [/^(rc )?beligny/, 'beligny'], [/^(fc )?ren{1,2}eins/, 'renneins'], [/(saint|sainte|st|ste) foy/, 'sainte-foy'],
  ];
  const APP_ROOT = new URL('.', one('script[src*="secure-app.js"]').src).href;
  let clubLogos = {};
  const clubName = (name) => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/^j\d+ /, '').replace(/ \d$/, '');
  const clubFile = (name) => { const plain = clubName(name); return CLUB_FILES.find(([rule]) => rule.test(plain))?.[1] || ''; };
  // Clé du réglage : la même pour toutes les façons d’écrire un club connu (« OC Eybens », « Eybens OC »).
  const clubKey = (name) => `logo_${(clubFile(name) || clubName(name)).replace(/[^a-z0-9]+/g, '_')}`.slice(0, 40);
  const setClubLogos = (rows) => { clubLogos = Object.fromEntries((rows || []).filter((row) => /^logo_/.test(row.key) && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(row.value?.data || '')).map((row) => [row.key, row.value.data])); };
  function clubBadge(name) {
    const file = clubFile(name);
    const source = clubLogos[clubKey(name)] || (file ? new URL(`assets/clubs/${file}.png?v=2`, APP_ROOT).href : '');
    if (source) return `<img class="club-logo" src="${html(source)}" alt="">`;
    const words = clubName(name).split(' ').filter((word) => !/^(fc|as|sc|oc|ac|us|es|rc|os|de|la|le|du|tournoi)$/.test(word));
    return `<span class="club-logo club-initials" aria-hidden="true">${html((words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase())}</span>`;
  }
  const homeLogo = () => `<img class="club-logo" src="${new URL('logo.svg', APP_ROOT).href}" alt="">`;
  // Les deux logos dans l’ordre du match (celui qui reçoit en premier).
  const matchLogos = (opponent, homeAway) => (opponent ? `<span class="match-logos">${homeAway === 'EXT' ? clubBadge(opponent) + homeLogo() : homeLogo() + clubBadge(opponent)}</span>` : '');
  const scoreText = (match) => (match.score_for == null || match.score_against == null ? '— : —' : `${match.score_for} - ${match.score_against}`);
  const resultBadge = (match) => {
    const result = matchResult(match);
    return result ? `<span class="result-badge result-${result}">${RESULT_LABEL[result]}</span>` : '<span class="secure-muted">À jouer</span>';
  };

  // Dernier match joué de l’équipe U14 (championnat, coupe ou amical), score saisi.
  function lastPlayedMatch() {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
    return (admin.matches || [])
      .filter((match) => ['U14R1', 'Amical'].includes(match.team) && matchResult(match) && match.match_date <= today)
      .sort((a, b) => b.match_date.localeCompare(a.match_date) || String(b.created_at || '').localeCompare(String(a.created_at || '')))[0] || null;
  }

  function lastMatchCard(match, action) {
    if (!match) return '';
    const result = matchResult(match);
    const details = [new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${match.match_date}T12:00:00`)), HOME_AWAY[match.home_away], match.venue].filter(Boolean).map(html).join(' · ');
    return `<article class="last-match last-match-${result}" data-action="${action}" data-id="${html(match.id)}" tabindex="0" role="button" aria-label="Voir le match contre ${html(match.opponent)}"><div class="last-match-head"><span>Dernier match · ${[...new Set([match.team, match.competition])].map(html).join(' · ')}${match.label ? ` · ${html(match.label)}` : ''}</span>${resultBadge(match)}</div><div class="last-match-score"><span>${homeLogo()}La Duchère</span><strong>${scoreText(match)}</strong><span>${clubBadge(match.opponent)}${html(match.opponent)}</span></div><div class="last-match-foot"><span>${details}</span><span class="last-match-open">Voir le match →</span></div></article>`;
  }

  function matchRowFor(matchId, playerId) {
    const row = (admin.matchPlayers || []).find((item) => item.match_id === matchId && item.player_id === playerId);
    return row
      ? { ...row, periods: normalizePeriods(row.periods) }
      : { match_id: matchId, player_id: playerId, status: 'Non convoqué', position: '', periods: emptyPeriods(), minutes: 0, goals: 0, assists: 0, yellow_cards: 0, red_cards: 0, observation: '', isNew: true };
  }

  // Statistiques d’un joueur sur les feuilles de match (option : une seule équipe).
  function playerMatchStats(playerId, team = '') {
    const matchById = new Map((admin.matches || []).map((match) => [match.id, match]));
    const stats = { matches: 0, starts: 0, subs: 0, minutes: 0, available: 0, goals: 0, assists: 0, yellow: 0, red: 0, byTeam: Object.fromEntries(TEAMS.map((name) => [name, 0])), countByTeam: Object.fromEntries(TEAMS.map((name) => [name, 0])) };
    for (const row of admin.matchPlayers || []) {
      if (row.player_id !== playerId) continue;
      const match = matchById.get(row.match_id);
      if (!match || (Array.isArray(team) ? !team.includes(match.team) : team && match.team !== team)) continue;
      const played = row.status === 'Titulaire' || (row.status === 'Remplaçant' && rowPlayed(row));
      if (!played && !rowPlayed(row)) continue;
      stats.matches += 1;
      if (row.status === 'Titulaire') stats.starts += 1;
      else stats.subs += 1;
      stats.minutes += Number(row.minutes) || 0;
      stats.available += Number(match.duration_minutes) || 80;
      stats.goals += Number(row.goals) || 0;
      stats.assists += Number(row.assists) || 0;
      stats.yellow += Number(row.yellow_cards) || 0;
      stats.red += Number(row.red_cards) || 0;
      stats.byTeam[match.team] = (stats.byTeam[match.team] || 0) + (Number(row.minutes) || 0);
      stats.countByTeam[match.team] = (stats.countByTeam[match.team] || 0) + 1;
    }
    return stats;
  }

  function sheetPlayers(match) {
    const withRow = new Set(admin.matchPlayers.filter((row) => row.match_id === match.id).map((row) => row.player_id));
    return admin.players.filter((player) => player.active || withRow.has(player.id))
      .sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
  }

  // ——— Composition sur le terrain ———
  // Schémas à 11 : lignes de la défense vers l’attaque, chaque ligne de gauche à droite (le gardien est ajouté).
  const FORMATIONS = {
    '4-3-3': [['DG', 'DC', 'DC', 'DD'], ['MC', 'MDC', 'MC'], ['AG', 'BU', 'AD']],
    '4-4-2': [['DG', 'DC', 'DC', 'DD'], ['MG', 'MC', 'MC', 'MD'], ['BU', 'BU']],
    '4-2-3-1': [['DG', 'DC', 'DC', 'DD'], ['MDC', 'MDC'], ['AG', 'MOC', 'AD'], ['BU']],
    '4-1-4-1': [['DG', 'DC', 'DC', 'DD'], ['MDC'], ['MG', 'MC', 'MC', 'MD'], ['BU']],
    '4-3-1-2': [['DG', 'DC', 'DC', 'DD'], ['MC', 'MDC', 'MC'], ['MOC'], ['BU', 'BU']],
    '4-4-1-1': [['DG', 'DC', 'DC', 'DD'], ['MG', 'MC', 'MC', 'MD'], ['MOC'], ['BU']],
    '3-5-2': [['DC', 'DC', 'DC'], ['MG', 'MC', 'MDC', 'MC', 'MD'], ['BU', 'BU']],
    '3-4-3': [['DC', 'DC', 'DC'], ['MG', 'MC', 'MC', 'MD'], ['AG', 'BU', 'AD']],
    '3-4-1-2': [['DC', 'DC', 'DC'], ['MG', 'MC', 'MC', 'MD'], ['MOC'], ['BU', 'BU']],
    '5-3-2': [['DG', 'DC', 'DC', 'DC', 'DD'], ['MC', 'MDC', 'MC'], ['BU', 'BU']],
  };
  const DEFAULT_FORMATION = '4-3-3';
  const formationOf = (match) => (FORMATIONS[match.formation] ? match.formation : DEFAULT_FORMATION);
  function formationSlots(name, all = FORMATIONS) {
    const lines = all[name] || FORMATIONS[DEFAULT_FORMATION];
    const slots = [{ code: 'GB', x: 50, y: 89 }];
    lines.forEach((line, lineIndex) => {
      const y = 71 - lineIndex * (57 / Math.max(1, lines.length - 1));
      line.forEach((code, index) => slots.push({ code, x: ((index + 1) / (line.length + 1)) * 100, y }));
    });
    return slots;
  }
  // Prénom affiché sur le terrain : le mot qui n’est pas en majuscules (« MENDES Baguebna » → Baguebna), sinon le premier.
  const shortName = (name) => {
    const words = String(name).trim().split(/\s+/);
    return words.find((word) => word !== word.toUpperCase()) || words[0];
  };
  const initials = (name) => String(name).trim().split(/\s+/).slice(0, 2).map((word) => word[0] || '').join('').toUpperCase();

  // Place des titulaires : places enregistrées, puis même poste, puis premières places libres.
  function lineupFor(match, ignoreSavedSlots = false) {
    const slots = formationSlots(formationOf(match));
    const starters = sheetPlayers(match).map((player) => ({ player, row: matchRowFor(match.id, player.id) })).filter(({ row }) => row.status === 'Titulaire');
    const assigned = new Array(slots.length).fill(null);
    const used = new Set();
    const place = (index, entry) => { assigned[index] = entry; used.add(entry.player.id); };
    if (!ignoreSavedSlots) {
      starters.forEach((entry) => {
        const slot = numberOrNull(entry.row.slot);
        if (slot !== null && slot < slots.length && !assigned[slot]) place(slot, entry);
      });
    }
    slots.forEach((slot, index) => {
      if (assigned[index]) return;
      const entry = starters.find((item) => !used.has(item.player.id) && item.row.position === slot.code);
      if (entry) place(index, entry);
    });
    slots.forEach((slot, index) => {
      if (assigned[index]) return;
      const entry = starters.find((item) => !used.has(item.player.id));
      if (entry) place(index, entry);
    });
    return { slots, assigned, extra: starters.filter((entry) => !used.has(entry.player.id)) };
  }

  function renderComposition(match) {
    const editable = admin.lineupSchemaReady;
    const { slots, assigned, extra } = lineupFor(match);
    const formation = formationOf(match);
    const stat = (row) => [isPortal() ? '' : `${row.minutes}′`, row.goals ? `${icon('ball')}${row.goals > 1 ? row.goals : ''}` : '', row.yellow_cards ? CARD_Y : '', row.red_cards ? CARD_R : ''].filter(Boolean).join(' ');
    const slotButtons = slots.map((slot, index) => {
      const entry = assigned[index];
      const label = entry ? `${entry.player.display_name}, ${slot.code}` : `Poste ${slot.code} libre`;
      return `<button type="button" class="pitch-slot ${entry ? '' : 'pitch-empty'}" style="left:${slot.x}%;top:${slot.y}%" ${editable ? `data-action="pick-slot" data-slot="${index}"` : 'disabled'} aria-label="${html(label)}"><span class="pitch-avatar">${entry ? html(initials(entry.player.display_name)) : '+'}</span><span class="pitch-name">${entry ? html(shortName(entry.player.display_name)) : slot.code}</span>${entry ? `<span class="pitch-meta">${[slot.code, stat(entry.row)].filter(Boolean).join(' · ')}</span>` : ''}</button>`;
    }).join('');
    const rows = sheetPlayers(match).map((player) => ({ player, row: matchRowFor(match.id, player.id) }));
    const chip = ({ player, row }, extraText = '') => `<span class="compo-chip"><strong>${html(shortName(player.display_name))}</strong>${row.position ? `<em>${row.position}</em>` : ''}<small>${extraText || stat(row)}</small></span>`;
    const bench = rows.filter(({ row }) => row.status === 'Remplaçant');
    const elsewhere = rows.filter(({ row }) => row.status === 'U15-D2' || row.status === 'U15-R1');
    const options = Object.keys(FORMATIONS).map((name) => `<option value="${name}" ${name === formation ? 'selected' : ''}>${name}</option>`).join('');
    const toolbar = isPortal() ? '' : `<div class="pitch-toolbar"><label>Schéma de jeu <select data-formation="${html(match.id)}" ${editable ? '' : 'disabled'} aria-label="Schéma de jeu">${options}</select></label><span class="secure-muted">${assigned.filter(Boolean).length} / 11 titulaires placés</span></div>${editable ? '' : '<p class="secure-muted">Exécute le script Supabase « 2026-12-01_composition.sql » pour modifier la composition.</p>'}`;
    return `${toolbar}<div class="pitch" role="group" aria-label="Composition sur le terrain"><div class="pitch-box pitch-box-top"></div><div class="pitch-circle"></div><div class="pitch-box pitch-box-bottom"></div>${slotButtons}<span class="pitch-formation">Schéma<strong>${formation}</strong></span></div>${extra.length ? `<div class="compo-line compo-bench"><span>Titulaires hors terrain</span><div>${extra.map((entry) => chip(entry)).join('')}</div></div>` : ''}<div class="compo-line compo-bench"><span>Remplaçants</span><div>${bench.length ? bench.map((entry) => chip(entry)).join('') : '<span class="secure-muted">Aucun</span>'}</div></div>${elsewhere.length ? `<div class="compo-line compo-bench"><span>En U15</span><div>${elsewhere.map((entry) => chip(entry, entry.row.status)).join('')}</div></div>` : ''}`;
  }

  // ——— Convocation de match ———
  const CONVOCATION_STATUSES = [['convoque', 'Convoqué'], ['non_convoque', 'Non convoqué'], ['u15_d2', 'Convoqué en U15-D2'], ['u15_r1', 'Convoqué en U15-R1']];
  const convocationLabel = (status) => (CONVOCATION_STATUSES.find(([value]) => value === status) || CONVOCATION_STATUSES[1])[1];
  const fullDateText = (key) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${key}T12:00:00`));

  // ——— Disponibilités avant la convocation ———
  const AVAILABILITY = { available: ['Disponible', 'present', '✓'], unavailable: ['Pas disponible', 'absent', '✗'], uncertain: ['Incertain', 'pending', '?'] };
  const hasU15Info = (info) => !!info && Object.keys(info).some((key) => key !== 'home_away' && info[key]);
  // Matchs joués par un joueur, pour sa fiche.
  function renderPlayerMatches(player) {
    if (!admin.matchesSchemaReady) return '';
    const matchById = new Map(admin.matches.map((match) => [match.id, match]));
    const rows = admin.matchPlayers
      // Seuls les matchs réellement joués : un statut « U15-D2 » / « U15-R1 » sur la feuille U14 n’apparaît pas
      // (le match joué avec les U15 figure sur sa propre feuille U15D2 / U15R1).
      .filter((row) => row.player_id === player.id && matchById.has(row.match_id) && !row.status.startsWith('U15') && (PLAYED_STATUSES.has(row.status) || rowPlayed(row)))
      .map((row) => ({ row, match: matchById.get(row.match_id) }))
      .sort((a, b) => b.match.match_date.localeCompare(a.match.match_date));
    const stats = playerMatchStats(player.id);
    if (isPortal()) {
      // Joueurs et parents : matchs, buts, passes et cartons, sans temps de jeu.
      const portalRows = rows.map(({ row, match }) => `<tr><td>${dateText(match.match_date)}</td><td>${teamBadge(match.team)}</td><td>${PLAYED_STATUSES.has(row.status) ? `<button class="secure-player-link" type="button" data-action="portal-match" data-id="${html(match.id)}">${html(matchTitle(match))}</button>` : `<strong>${html(matchTitle(match))}</strong>`}</td><td>${scoreText(match)}</td><td>${html(row.status)}${row.position ? ` · ${row.position}` : ''}</td><td>${row.goals || '—'}</td><td>${row.assists || '—'}</td><td>${row.yellow_cards ? CARD_Y.repeat(row.yellow_cards) : ''}${row.red_cards ? CARD_R : ''}${row.yellow_cards || row.red_cards ? '' : '—'}</td></tr>`).join('');
      return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Matchs</p><h2>Matchs joués</h2><p>${stats.matches} match${stats.matches <= 1 ? '' : 's'} · ${stats.goals} but${stats.goals <= 1 ? '' : 's'} · ${stats.assists} passe${stats.assists <= 1 ? '' : 's'}</p></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Équipe</th><th>Match</th><th>Score</th><th>Statut</th><th>Buts</th><th>Passes</th><th>Cartons</th></tr></thead><tbody>${portalRows || '<tr><td colspan="8" class="secure-muted">Aucun match joué.</td></tr>'}</tbody></table></div></section>`;
    }
    const chips = TEAMS.map((team) => `<div class="metric-tile"><span>${team}</span><strong>${stats.byTeam[team] || 0} <small>min</small></strong></div>`).join('');
    const table = rows.map(({ row, match }) => `<tr><td>${dateText(match.match_date)}</td><td>${teamBadge(match.team)}</td><td>${isPortal() ? (row.status === 'Titulaire' || row.status === 'Remplaçant' ? `<button class="secure-player-link" type="button" data-action="portal-match" data-id="${html(match.id)}">${html(matchTitle(match))}</button>` : `<strong>${html(matchTitle(match))}</strong>`) : `<button class="secure-player-link" type="button" data-action="view-match" data-id="${html(match.id)}">${html(matchTitle(match))}</button>`}</td><td>${scoreText(match)}</td><td>${html(row.status)}${row.position ? ` · ${row.position}` : ''}</td><td><strong>${row.minutes}</strong></td><td>${row.goals || '—'}</td><td>${row.assists || '—'}</td><td>${row.yellow_cards ? CARD_Y.repeat(row.yellow_cards) : ''}${row.red_cards ? CARD_R : ''}${row.yellow_cards || row.red_cards ? '' : '—'}</td></tr>`).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Matchs</p><h2>Temps de jeu par équipe</h2><p>${stats.matches} match${stats.matches <= 1 ? '' : 's'} · ${stats.minutes} min · ${stats.goals} but${stats.goals <= 1 ? '' : 's'} · ${stats.assists} passe${stats.assists <= 1 ? '' : 's'}</p></div></div><div class="metric-grid team-minutes">${chips}<div class="metric-tile"><span>Total</span><strong>${stats.minutes} <small>min</small></strong></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Équipe</th><th>Match</th><th>Score</th><th>Statut</th><th>Min</th><th>Buts</th><th>Passes</th><th>Cartons</th></tr></thead><tbody>${table || '<tr><td colspan="9" class="secure-muted">Aucun match joué.</td></tr>'}</tbody></table></div></section>`;
  }

  // Courbe du score wellness séance après séance, avec la moyenne habituelle du joueur en pointillés.
  // Fiche sur ordinateur : graphiques deux par deux, donc dessinés plus étroits.
  const compactCharts = () => !!window.SuiviBureau?.pret && window.innerWidth >= 1100;
  function renderWellnessTrend(points, mean) {
    if (points.length < 2) return '<p class="workload-chart-empty">Au moins 2 réponses wellness sont nécessaires pour tracer l’évolution.</p>';
    const compact = compactCharts();
    const width = compact ? 420 : Math.max(640, points.length * 22 + 112);
    const height = 240;
    const left = 42;
    const right = 70;
    const top = 16;
    const bottom = 196;
    const yMin = 20;
    const yMax = 100;
    const y = (value) => bottom - (Math.min(yMax, Math.max(yMin, value)) - yMin) / (yMax - yMin) * (bottom - top);
    const step = (width - left - right) / Math.max(1, points.length - 1);
    const x = (index) => left + index * step;
    const guides = [20, 48, 62, 77, 100].map((value) => `<line x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}" stroke="#e2e8e1"${value === 20 || value === 100 ? '' : ' stroke-dasharray="3 4"'}/><text x="${left - 7}" y="${y(value) + 4}" text-anchor="end" fill="#7d8981" font-size="10">${value}</text>`).join('');
    const meanLine = Number.isFinite(mean)
      ? `<line x1="${left}" y1="${y(mean)}" x2="${width - right}" y2="${y(mean)}" stroke="#58665d" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${width - right + 6}" y="${y(mean) + 4}" fill="#58665d" font-size="10">habituel ${fr(mean, 0)}</text>`
      : '';
    const path = points.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.score).toFixed(1)}`).join('');
    const labelEvery = Math.ceil(points.length / (compact ? 6 : 12));
    const marks = points.map((point, index) => {
      const state = WELLNESS_STATES[point.state];
      const tip = `${dateText(point.date)} · ${point.title} · ${fr(point.score)} %${state ? ` · ${state.label}` : ''}`;
      const label = (index % labelEvery === 0 && (!compact || index < points.length - labelEvery / 2)) || index === points.length - 1
        ? `<text x="${x(index)}" y="${bottom + 18}" text-anchor="middle" fill="#58665d" font-size="9">${shortDate(point.date)}</text>`
        : '';
      return `<g><title>${html(tip)}</title><circle cx="${x(index)}" cy="${y(point.score)}" r="12" fill="transparent"/><circle cx="${x(index)}" cy="${y(point.score)}" r="${compact ? 4 : 5}" fill="${TONES[wellnessTone(point.score)].bar}" stroke="#fff" stroke-width="${compact ? 1 : 2}"/>${label}</g>`;
    }).join('');
    return `<div class="workload-chart-wrap"><svg class="workload-chart" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Évolution du score wellness"><title>Évolution du score wellness</title>${guides}${meanLine}<path d="${path}" fill="none" stroke="#1d2c26" stroke-width="2" stroke-linejoin="round"/>${marks}</svg></div>`;
  }

  // Charge par blocs de 7 jours glissants (le dernier bloc se termine aujourd’hui), sur 12 semaines.
  function renderWeeklyLoadTrend(daily) {
    const today = todayKey();
    const weeks = Array.from({ length: 12 }, (_, index) => {
      const end = shiftDays(today, -7 * (11 - index));
      const start = shiftDays(end, -6);
      let load = 0;
      for (let offset = 0; offset < 7; offset += 1) load += daily.get(shiftDays(start, offset)) || 0;
      return { start, end, load };
    });
    if (!weeks.some((week) => week.load > 0)) return '<p class="workload-chart-empty">Aucune charge mesurée sur les 12 dernières semaines.</p>';
    const width = compactCharts() ? 420 : 640;
    const height = 250;
    const left = 46;
    const right = 16;
    const top = 18;
    const bottom = 200;
    const maximum = Math.max(2500, Math.ceil(Math.max(...weeks.map((week) => week.load)) * 1.08 / 500) * 500);
    const y = (value) => bottom - value / maximum * (bottom - top);
    const slot = (width - left - right) / weeks.length;
    const guides = [0, 1500, 1900, 2300].map((value) => `<line x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}" stroke="#e2e8e1"${value ? ' stroke-dasharray="3 4"' : ''}/><text x="${left - 7}" y="${y(value) + 4}" text-anchor="end" fill="#7d8981" font-size="10">${fr(value, 0)}</text>`).join('');
    const bars = weeks.map((week, index) => {
      const center = left + index * slot + slot / 2;
      const barWidth = Math.min(30, slot * 0.6);
      const barTop = y(week.load);
      const tip = `Du ${dateText(week.start)} au ${dateText(week.end)} · ${fr(week.load, 0)} UA`;
      const bar = week.load > 0
        ? `<rect x="${center - barWidth / 2}" y="${barTop}" width="${barWidth}" height="${bottom - barTop}" rx="2" fill="${TONES[weekLoadTone(week.load)].bar}"/><text x="${center}" y="${barTop - 5}" text-anchor="middle" fill="#1d2c26" font-size="9">${fr(week.load, 0)}</text>`
        : '';
      return `<g><title>${html(tip)}</title><rect x="${center - slot / 2}" y="${top}" width="${slot}" height="${bottom - top}" fill="transparent"/>${bar}<text x="${center}" y="${bottom + 18}" text-anchor="middle" fill="#58665d" font-size="9">${shortDate(week.end)}</text></g>`;
    }).join('');
    return `<div class="workload-chart-wrap"><svg class="workload-chart" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Charge hebdomadaire sur 12 semaines"><title>Charge hebdomadaire sur 12 semaines</title>${guides}${bars}</svg></div>`;
  }

  // ═══════════════ Fiche joueur détaillée (staff) : onglets ═══════════════
  const PROFILE_TABS = [['morpho', 'Morpho'], ['stats', 'Stats'], ['forme', 'Forme'], ['profil', 'Profil'], ['tests', 'Tests'], ['presences', 'Présences'], ['toile', 'Toile'], ['blessures', 'Blessures'], ['historique', 'Historique']];
  let profileTab = 'morpho';
  const PROFILE_FIELDS = [
    ['foot', 'Pied fort', 'select', ['Droit', 'Gauche', 'Les deux']],
    ['second_position', 'Poste secondaire', 'text'],
    ['previous_club', 'Club précédent', 'text'],
    ['playing_since', 'Pratique le football depuis (année)', 'number'],
    ['target_weight', 'Poids de forme (kg)', 'number'],
    ['injury_history', 'Antécédents de blessure', 'textarea'],
    ['goals', 'Objectifs individuels', 'textarea'],
    ['staff_notes', 'Observations du staff', 'textarea'],
  ];
  const playerProfile = (player) => (player.profile && typeof player.profile === 'object' ? player.profile : {});

  // Dernier questionnaire wellness, item par item, et évolution de chaque item.
  function wellnessItems(player) {
    const sessionById = new Map(admin.sessions.map((session) => [session.id, session]));
    const today = todayKey();
    const list = admin.responses.filter((response) => response.player_id === player.id)
      .map((response) => ({ response, session: sessionById.get(response.session_id) }))
      .filter(({ session }) => session && session.session_date <= today && Array.isArray(session.form_snapshot))
      .sort((a, b) => `${a.session.session_date}|${a.session.created_at}`.localeCompare(`${b.session.session_date}|${b.session.created_at}`));
    return list;
  }
  // Zones touchées sur la silhouette ces 60 derniers jours : plus la couleur est foncée, plus la zone revient souvent.
  function renderPainMap(player, list) {
    const since = shiftDays(todayKey(), -60);
    const recent = list.filter(({ session }) => session.session_date >= since);
    const counts = zoneCounts(recent.map(({ response }) => response.note));
    if (!counts.length) return '';
    const lastDay = (id) => recent.filter(({ response }) => parseZones(response.note).zones.includes(id)).at(-1).session.session_date;
    return `<section class="secure-panel pain-panel"><div class="secure-title"><div><p class="eyebrow">60 derniers jours</p><h2>Douleurs signalées</h2></div></div><div class="pain-body">${bodyMap([], new Map(counts.map((zone) => [zone.id, zone.count])))}<ul class="pain-list">${counts.map((zone) => `<li><i class="bz-n${Math.min(3, zone.count)}" aria-hidden="true"></i><strong>${html(zone.label)}</strong><span>${zone.count} fois · dernière le ${shortDate(lastDay(zone.id))}</span></li>`).join('')}</ul></div>${isPortal() ? '' : '<p class="growth-note">Zones touchées par le joueur dans son questionnaire wellness. Genou, talon, tibia, pied, aine et bas du dos sont les zones sensibles pendant la croissance.</p>'}</section>`;
  }
  function renderWellnessDetail(player) {
    const list = wellnessItems(player);
    const last = list.at(-1);
    if (!last) return '';
    const questions = last.session.form_snapshot.filter((question) => (question.question_type || question.type || 'scale') === 'scale' || WELLNESS_WEIGHTS[question.id]);
    const total = questions.reduce((sum, question) => sum + (WELLNESS_WEIGHTS[question.id] || 0), 0); // moins de 100 si des questions sont cachées
    const items = questions.map((question) => {
      const value = Number(last.response.answers?.[question.id]);
      if (!Number.isFinite(value)) return '';
      const option = scaleOptions(question).find((item) => item.value === value);
      const max = Number(question.scaleMax ?? question.scale_max ?? 5);
      const weight = WELLNESS_WEIGHTS[question.id];
      return `<div class="item-row"><i class="item-dot" style="background:${option?.color || '#9aa59f'}"></i><div><strong>${html(question.prompt)}</strong>${weight ? ` <span class="secure-muted">(${Math.round((weight / total) * 100)} %)</span>` : ''}<div class="secure-muted">${value} / ${max}${option?.label ? ` · ${html(option.label)}` : ''}</div></div></div>`;
    }).join('');
    const note = last.response.note ? `<p class="item-note">Note au staff : « ${html(last.response.note)} »</p>` : '';
    // Évolution de chaque item noté (14 dernières réponses).
    const recent = list.slice(-14);
    const charts = questions.filter((question) => Number(question.scaleMax ?? question.scale_max ?? 5) === 5).map((question) => {
      const points = recent.map(({ session, response }) => ({ date: session.session_date, value: Number.isFinite(Number(response.answers?.[question.id])) ? Number(response.answers[question.id]) : null }));
      return points.filter((point) => point.value !== null).length > 1 ? renderMetricTrend(question.prompt.length > 40 ? `${question.prompt.slice(0, 39)}…` : question.prompt, points, '/ 5', 0) : '';
    }).filter(Boolean).join('');
    return `${renderPainMap(player, list)}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Wellness · ${html(dateText(last.session.session_date))}</p><h2>Dernier questionnaire, item par item</h2></div></div><div class="item-grid">${items}</div>${note}${charts ? `<h3 class="item-title">Évolution de chaque item (14 dernières réponses)</h3><div class="metric-charts">${charts}</div>` : ''}</section>`;
  }

  // Charge de la semaine (monotonie, contrainte, fitness) et ratio aigu / chronique semaine par semaine.
  function renderLoadDetail(player, load) {
    const tile = (label, value, tone = '') => `<div class="metric-tile"><span>${label}</span><strong class="${tone}">${value}</strong></div>`;
    const tiles = `<div class="metric-grid">${tile('Charge aiguë · 7 j', `${fr(load.weeklyLoad, 0)} <small>UA</small>`)}${tile('Charge chronique', load.chronicWeeks ? `${fr(load.chronic, 0)} <small>UA</small>` : '—')}${tile('Ratio A/C', load.ratio === null ? '—' : fr(load.ratio, 2), load.ratio !== null && (load.ratio > 1.3 || load.ratio < 0.8) ? 'delta-down' : '')}${tile('Monotonie', load.monotony === null ? '—' : fr(load.monotony, 2), load.monotony !== null && load.monotony > 2 ? 'delta-down' : '')}${tile('Contrainte', load.strain === null ? '—' : fr(load.strain, 0), load.strain !== null && load.strain > 6000 ? 'delta-down' : '')}${tile('Fitness', load.fitness === null ? '—' : fr(load.fitness, 0))}</div>`;
    const season = activeSeason?.() || null;
    const today = todayKey();
    const start = season?.starts_on && season.starts_on < today ? season.starts_on : shiftDays(today, -7 * 20);
    const points = [];
    for (let day = shiftDays(start, 6 - ((new Date(`${start}T12:00:00`).getDay() + 6) % 7)); day <= shiftDays(today, 6); day = shiftDays(day, 7)) {
      const end = day > today ? today : day;
      const { ratio } = loadIndicators(load.daily, end);
      points.push({ date: end, value: ratio === null ? null : Math.round(ratio * 100) / 100 });
    }
    const chart = points.filter((point) => point.value !== null).length > 1 ? renderMetricTrend('Ratio aigu / chronique, fin de chaque semaine (zone conseillée 0,8 – 1,3)', points, '', 2) : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Charge · 7 derniers jours</p><h2>Charge de la semaine</h2><p class="help-text">Monotonie > 2 : séances trop semblables · contrainte > 6000 : semaine lourde et répétitive · fitness = charge − contrainte.</p></div></div>${tiles}${chart ? `<div class="metric-charts">${chart}</div>` : ''}</section>`;
  }

  // Profil (identité, football, santé, objectifs) : modifiable par les administrateurs.
  // Champs du profil visibles dans l’espace joueurs/parents (antécédents, objectifs et observations du staff restent au staff).
  const PORTAL_PROFILE_FIELDS = ['foot', 'second_position', 'previous_club', 'playing_since'];
  function renderProfileCard(player) {
    const data = playerProfile(player);
    const age = player.birth_date ? ageOn(player.birth_date, todayKey()) : null;
    const row = (label, value) => `<div class="profile-row"><span>${label}</span><strong>${value === null || value === undefined || value === '' ? '<span class="secure-muted">—</span>' : value}</strong></div>`;
    const rows = [
      row('Nom et prénom', html(player.display_name)),
      row('Poste', html(player.position || '')),
      row('Date de naissance', player.birth_date ? dateText(player.birth_date) : ''),
      row('Âge', age === null ? '' : `${fr(age, 1)} ans`),
      ...PROFILE_FIELDS.filter(([key]) => !isPortal() || PORTAL_PROFILE_FIELDS.includes(key)).map(([key, label]) => row(label, key === 'target_weight' && data[key] ? `${html(String(data[key]).replace('.', ','))} kg` : html(data[key] ?? '').replace(/\n/g, '<br>'))),
    ].join('');
    const edit = isPortal() ? (admin.portalCanEdit ? `<button class="btn button-secondary" data-action="portal-edit-profile" data-id="${html(player.id)}">Modifier mes infos</button>` : '') : admin.playerProfileReady ? `<button class="btn button-secondary" data-action="edit-player-profile" data-id="${html(player.id)}">Modifier le profil</button>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Identité et parcours</p><h2>Profil</h2></div>${edit}</div><div class="profile-list">${rows}</div>${admin.playerProfileReady || isPortal() ? '' : '<p class="secure-muted">Pied fort, club précédent, antécédents… : disponibles après le script « 2026-12-10_fiche_detaillee.sql ».</p>'}</section>`;
  }
  // Joueurs et parents : identité et profil modifiables (pas le nom ni les champs réservés au staff).
  function openPortalProfileDialog(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const data = playerProfile(player);
    const input = (name, label, value, attrs = '') => `<label class="secure-field">${label}<input name="${name}" ${attrs} value="${html(value ?? '')}"></label>`;
    const foot = PROFILE_FIELDS.find(([key]) => key === 'foot');
    const dialog = openDialog(`<form id="portal-profile-form"><h2>Modifier mes infos</h2><p>${html(player.display_name)} · le nom ne peut être changé que par le staff.</p><div class="measure-fields">${input('birth_date', 'Date de naissance', player.birth_date, `type="date" min="2005-01-01" max="${todayKey()}"`)}${input('position', 'Poste', player.position, 'maxlength="40" placeholder="Ex. Milieu"')}<label class="secure-field">Pied fort<select name="foot"><option value="">—</option>${foot[3].map((option) => `<option ${data.foot === option ? 'selected' : ''}>${option}</option>`).join('')}</select></label>${input('second_position', 'Poste secondaire', data.second_position, 'maxlength="80"')}${input('previous_club', 'Club précédent', data.previous_club, 'maxlength="80"')}${input('playing_since', 'Pratique le football depuis (année)', data.playing_since, `type="number" min="2005" max="${todayKey().slice(0, 4)}" inputmode="numeric"`)}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer mes infos</button></div></form>`);
    one('#portal-profile-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const text = (name) => form.elements[name].value.trim();
      const number = (name) => (text(name) ? Number(text(name)) : null);
      const { error } = await client.rpc('portal_update_player', { p_player: player.id, p_birth_date: text('birth_date') || null, p_position: text('position'), p_shirt_number: player.shirt_number ?? null, p_foot: text('foot'), p_second_position: text('second_position'), p_previous_club: text('previous_club'), p_playing_since: number('playing_since') });
      if (error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie la date de naissance et l’année.'; return; }
      dialog.close();
      await reloadView();
      toast('Infos enregistrées.');
    };
  }
  // Statistiques de match détaillées (titularisation, actions décisives, minutes par compétition).
  function renderMatchDetail(player) {
    if (!admin.matchesSchemaReady) return '';
    const stats = playerMatchStats(player.id);
    const matchById = new Map(admin.matches.map((match) => [match.id, match]));
    const byCompetition = {};
    (admin.matchPlayers || []).filter((row) => row.player_id === player.id && rowPlayed(row) && matchById.has(row.match_id)).forEach((row) => {
      const competition = matchById.get(row.match_id).competition || 'Autre';
      byCompetition[competition] = (byCompetition[competition] || 0) + (Number(row.minutes) || 0);
    });
    const tile = (label, value) => `<div class="metric-tile"><span>${label}</span><strong>${value}</strong></div>`;
    const decisive = stats.goals + stats.assists;
    const tiles = `<div class="metric-grid">${tile('Matchs joués', stats.matches)}${tile('Titulaire / remplaçant', `${stats.starts} / ${stats.subs}`)}${tile('Titularisation', stats.matches ? `${Math.round(stats.starts / stats.matches * 100)} %` : '—')}${tile('Buts', stats.goals)}${tile('Passes décisives', stats.assists)}${tile('Actions décisives / match', stats.matches ? fr(decisive / stats.matches, 2) : '—')}${isPortal() ? '' : `${tile('Minutes', stats.minutes)}${tile('Temps de jeu', stats.available ? `${Math.round(stats.minutes / stats.available * 100)} %` : '—')}`}${tile('Cartons', `<span class="card-count">${stats.yellow}${CARD_Y}</span><span class="card-count">${stats.red}${CARD_R}</span>`)}</div>`;
    // Joueurs et parents : jamais de temps de jeu (pas de minutes par compétition).
    if (isPortal()) return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Matchs · saison</p><h2>Statistiques de match</h2></div></div>${tiles}</section>`;
    // Part du temps de jeu possible : minutes totales du joueur ÷ temps possible en U14R1 + amicaux (matchs joués × durée).
    const u14Played = new Set((admin.matchPlayers || []).filter((row) => rowPlayed(row)).map((row) => row.match_id));
    const u14Matches = (admin.matches || []).filter((match) => (match.team === 'U14R1' || match.team === 'Amical') && u14Played.has(match.id));
    const u14Possible = u14Matches.reduce((sum, match) => sum + (Number(match.duration_minutes) || 80), 0);
    const shareTile = `<div class="metric-tile playtime-share"><span>% du temps possible</span><strong>${u14Possible ? `${Math.round(stats.minutes / u14Possible * 100)} %` : '—'}</strong><small>${u14Possible ? `${stats.minutes} min sur ${u14Possible} min possibles` : 'Aucun match U14R1 ou amical joué'}</small></div>`;
    // Championnat : minutes en U14R1 + U15D2 + U15R1 ÷ temps possible des seuls matchs U14R1 joués.
    const leagueMatches = u14Matches.filter((match) => match.team === 'U14R1');
    const leaguePossible = leagueMatches.reduce((sum, match) => sum + (Number(match.duration_minutes) || 80), 0);
    const leagueMinutes = (stats.byTeam.U14R1 || 0) + (stats.byTeam.U15D2 || 0) + (stats.byTeam.U15R1 || 0);
    const leagueTile = `<div class="metric-tile playtime-share-league"><span>% du temps possible · championnat</span><strong>${leaguePossible ? `${Math.round(leagueMinutes / leaguePossible * 100)} %` : '—'}</strong><small>${leaguePossible ? `${leagueMinutes} min sur ${leaguePossible} min possibles` : 'Aucun match U14R1 joué'}</small></div>`;
    const comp = Object.entries(byCompetition).sort((a, b) => b[1] - a[1]).map(([name, minutes]) => `<span class="test-chip">${html(name)} : <strong>${minutes} min</strong></span>`).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Matchs · saison</p><h2>Statistiques de match</h2></div></div>${tiles.replace(/<\/div>$/, `${shareTile}${leagueTile}</div>`)}${comp ? `<div class="test-history">${comp}</div>` : ''}</section>`;
  }

  // Présences : chaque statut compté, disponibilité, taux par mois.
  function renderPresenceDetail(player) {
    const sessionById = new Map(admin.sessions.map((session) => [session.id, session]));
    const today = todayKey();
    const records = admin.attendance.filter((record) => record.player_id === player.id)
      .map((record) => ({ record, session: sessionById.get(record.session_id) }))
      .filter(({ session }) => session && session.session_date <= today && !isMatch(session));
    if (!records.length) return '';
    const counts = {};
    records.forEach(({ session, record }) => { const label = attendanceLabel(session, record.status).replace(/<[^>]+>/g, ''); counts[label] = (counts[label] || 0) + 1; });
    const counted = records.filter(({ record }) => countsInTotal(record.status));
    const available = counted.filter(({ record }) => isPresentStatus(record.status)).length;
    const months = {};
    counted.forEach(({ session, record }) => {
      const month = session.session_date.slice(0, 7);
      months[month] = months[month] || { total: 0, present: 0 };
      months[month].total += 1;
      if (isPresentStatus(record.status)) months[month].present += 1;
    });
    const monthName = (key) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${key}-15T12:00:00`));
    const monthRows = Object.entries(months).sort((a, b) => b[0].localeCompare(a[0])).map(([key, value]) => {
      const rate = value.total ? value.present / value.total * 100 : 0;
      return `<tr><td>${monthName(key)}</td><td>${value.present} / ${value.total}</td><td><div class="rate-bar"><i style="width:${Math.round(rate)}%"></i></div></td><td><strong>${Math.round(rate)} %</strong></td></tr>`;
    }).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Entraînements · détail</p><h2>Disponibilité : ${counted.length ? Math.round(available / counted.length * 100) : 0} %</h2><p>${available} séance${available > 1 ? 's' : ''} présent sur ${counted.length} (hors séances où le joueur n’était pas convoqué).</p></div></div><div class="test-history">${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([label, n]) => `<span class="test-chip">${html(label)} : <strong>${n}</strong></span>`).join('')}${reasonSummary(records.map((row) => row.record)) ? `<span class="test-chip">Motifs : <strong>${reasonSummary(records.map((row) => row.record))}</strong></span>` : ''}</div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Mois</th><th>Présences</th><th></th><th>Taux</th></tr></thead><tbody>${monthRows}</tbody></table></div></section>`;
  }

  // Fiche staff : en-tête, onglets, et impression de la fiche complète.
  // Joueurs et parents : même fiche, sans la toile (elle compare aux autres joueurs) ni le temps de jeu.
  const portalTabs = () => PROFILE_TABS.filter(([key]) => key !== 'toile');
  function renderStaffProfile(player, parts) {
    const tabList = isPortal() ? portalTabs() : PROFILE_TABS;
    if (!tabList.some(([key]) => key === profileTab)) profileTab = 'morpho';
    const sections = {
      forme: () => `<div class="forme-duo"><div>${renderWellnessDetail(player)}</div><div>${parts.wellnessChart}</div><div>${renderLoadDetail(player, parts.load)}</div><div>${parts.loadChart}</div></div>`,
      profil: () => `${renderProfileCard(player)}${renderFamilyHistory(player)}`,
      morpho: () => `${isPortal() ? '' : renderPlayerGrowth(player)}${renderPlayerData(player)}${admin.testsReady ? `<section class="secure-panel">${renderBodyCard(player)}</section>` : ''}`,
      tests: () => renderStrength(player) + renderPlayerTests(player) || '<section class="secure-panel"><p class="secure-muted">Aucun test physique enregistré.</p></section>',
      stats: () => `${renderMatchDetail(player)}${renderPlayerMatches(player)}${isPortal() ? '' : renderPlayerVideo(player)}`,
      presences: () => `${renderPlayerSeason(player)}${renderPresenceDetail(player)}`,
      toile: () => renderPlayerRadar(player) || '<section class="secure-panel"><p class="secure-muted">Disponible après le script des tests physiques.</p></section>',
      blessures: () => renderPlayerInjuries(player) || '<section class="secure-panel"><p class="secure-muted">Aucune donnée de blessure.</p></section>',
      historique: () => parts.history,
    };
    const tabs = `<div class="profile-tabs" role="tablist" aria-label="Parties de la fiche">${tabList.map(([key, label]) => `<button type="button" role="tab" class="${key === profileTab ? 'active' : ''}" aria-selected="${key === profileTab}" data-action="profile-tab" data-tab-key="${key}">${label}</button>`).join('')}</div>`;
    const staffButtons = isPortal() ? (admin.portalCanEdit ? `<button class="btn button-secondary" type="button" data-action="portal-edit-profile" data-id="${html(player.id)}">${icon('edit')} Modifier mes infos</button>` : '') : `<button class="btn button-secondary" data-action="edit-player" data-id="${html(player.id)}">Modifier la fiche</button><button class="btn button-secondary" data-action="close-profile">← Retour</button>`;
    const header = `<div class="secure-title id-title">${renderIdCard(player, parts)}<div class="secure-actions id-tools"><button class="btn button-secondary" type="button" data-action="print-profile" data-id="${html(player.id)}">${icon('print')} Fiche complète</button><button class="btn button-secondary" type="button" data-report-player="${html(player.id)}">${icon('document')} Bilan</button>${staffButtons}</div></div>`;
    renderStaffProfile.all = () => tabList.map(([key, label]) => `<h2 class="print-part">${label}</h2>${sections[key]()}`).join('');
    return `${header}${parts.tiles}${tabs}<div class="profile-tab-body">${sections[profileTab]()}</div>`;
  }
  // ——— Photo de profil (staff uniquement, table player_photos, chargée à l’ouverture de la fiche) ———
  const photoCache = new Map();
  async function loadPlayerPhoto(playerId) {
    photoCache.set(playerId, 'loading');
    const { data, error } = await client.from('player_photos').select('player_id,image').eq('player_id', playerId);
    const row = !error && Array.isArray(data) ? data.find((item) => item.player_id === playerId) : null;
    photoCache.set(playerId, row?.image || null);
    if (row?.image && profilePlayerId === playerId) renderAdmin();
  }
  function playerPhotoHtml(player) {
    const initials = player.display_name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
    if (admin.photosReady && admin.photoIds.has(player.id) && !photoCache.has(player.id)) loadPlayerPhoto(player.id);
    const src = photoCache.get(player.id);
    const image = src && src !== 'loading' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src)
      ? `<img src="${src}" alt="Photo de ${html(player.display_name)}">`
      : `<span class="id-initials" aria-hidden="true">${html(initials)}</span>`;
    const canEdit = isPortal() ? !!admin.portalCanEdit : admin.photosReady && !readOnly;
    const buttons = canEdit
      ? `<label class="id-photo-btn" title="${src && src !== 'loading' ? 'Changer la photo' : 'Ajouter une photo'}">${icon('camera')}<input type="file" accept="image/*" data-photo-file="${html(player.id)}" hidden></label>${src && src !== 'loading' ? `<button type="button" class="id-photo-del" title="Supprimer la photo" aria-label="Supprimer la photo" data-action="delete-photo" data-id="${html(player.id)}">✕</button>` : ''}`
      : '';
    return `<div class="id-photo">${image}${buttons}</div>`;
  }
  // Recadrage 4:5 centré (un peu vers le haut pour garder le visage), JPEG léger (~20 Ko).
  async function uploadPlayerPhoto(playerId, file) {
    if (!file || !/^image\//.test(file.type || 'image/')) { toast('Choisis une image (photo JPEG, PNG…).'); return; }
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => { const item = new Image(); item.onload = () => resolve(item); item.onerror = reject; item.src = url; });
      const width = 320;
      const height = 400;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const sw = width / scale;
      const sh = height / scale;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) * 0.3, sw, sh, 0, 0, width, height);
      const data = canvas.toDataURL('image/jpeg', 0.82);
      const { error } = isPortal()
        ? await client.rpc('portal_set_photo', { p_player: playerId, p_image: data })
        : await client.from('player_photos').upsert({ player_id: playerId, image: data, updated_at: new Date().toISOString() }, { onConflict: 'player_id' });
      if (error) { toast('Enregistrement de la photo impossible.'); return; }
      photoCache.set(playerId, data);
      admin.photoIds?.add(playerId);
      if (isPortal()) renderPortal(); else renderAdmin();
      toast('Photo enregistrée.');
    } catch {
      toast('Image illisible : essaie une photo JPEG ou PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  function deletePlayerPhoto(playerId) {
    confirmDialog('Supprimer la photo ?', 'La photo de profil de ce joueur sera effacée.', async () => {
    const { error } = isPortal()
      ? await client.rpc('portal_set_photo', { p_player: playerId, p_image: null })
      : await client.from('player_photos').delete().eq('player_id', playerId);
    if (error) { toast('Suppression impossible.'); return; }
    photoCache.set(playerId, null);
    admin.photoIds?.delete(playerId);
    if (isPortal()) renderPortal(); else renderAdmin();
    toast('Photo supprimée.');
    });
  }
  // En-tête de la fiche : photo, nom, date de naissance et âge, pied fort, poste.
  // ——— Modifications faites par les familles (historique rempli côté serveur) ———
  const FAMILY_KIND = { fiche: 'Fiche', photo: 'Photo', blessure: 'Blessure' };
  const familyChanges = (playerId) => (admin.changeLog || []).filter((row) => row.player_id === playerId);
  const whenText = (iso) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  const whoText = (row) => `${html(row.changed_by_name || (row.role === 'parent' ? 'Un parent' : 'Le joueur'))} (${row.role === 'parent' ? 'parent' : 'joueur'})`;
  function renderFamilyHistory(player) {
    if (isPortal() || !admin.changeLogReady) return '';
    const rows = familyChanges(player.id).slice(0, 15);
    return `<section class="secure-panel family-history"><p class="eyebrow">Modifications par la famille</p><h2>Historique</h2>${rows.length
      ? `<ul>${rows.map((row) => `<li><span class="family-kind">${FAMILY_KIND[row.kind] || html(row.kind)}</span><div><strong>${html(row.summary)}</strong><small>${html(whenText(row.changed_at))} · ${whoText(row)}</small></div></li>`).join('')}</ul>`
      : '<p class="secure-muted">Aucune modification par la famille ces 4 derniers mois.</p>'}</section>`;
  }

  function renderIdCard(player, parts) {
    const age = player.birth_date ? ageOn(player.birth_date, todayKey()) : null;
    const fact = (label, value) => `<div><small>${label}</small><strong>${value || '<span class="secure-muted">—</span>'}</strong></div>`;
    // Au staff, poste et pied fort sont dans l’onglet Profil.
    return `<div class="id-card">${playerPhotoHtml(player)}<div class="id-info"><p class="eyebrow">Fiche joueur${player.active ? '' : ' · Retiré de l’effectif'}</p><h1>${html(player.display_name)}</h1><div class="id-facts">${fact('Date de naissance', player.birth_date ? `${dateText(player.birth_date)}${age === null ? '' : ` · ${fr(age, 1)} ans`}` : '')}${isPortal() ? `${fact('Pied fort', html(playerProfile(player).foot || ''))}${fact('Poste', html(player.position || ''))}` : ''}</div></div></div>`;
  }

  function printPlayerProfile(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player || !renderStaffProfile.all) return;
    one('#print-report')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="print-report"><div class="full-sheet">${renderIdCard(player, { details: '', summary: '' }).replace(/<label class="id-photo-btn"[\s\S]*?<\/label>|<button[^>]*id-photo-del[^>]*>✕<\/button>/g, '')}<p class="secure-muted">Fiche complète · éditée le ${dateText(todayKey())} · document confidentiel (données d’un mineur)</p>${renderStaffProfile.all()}</div></div>`);
    document.body.classList.add('printing-report');
    const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    const previousTitle = document.title;
    document.title = `Fiche ${player.display_name}`;
    setTimeout(() => { window.print(); document.title = previousTitle; }, 150);
  }

  function renderPlayerProfile(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) {
      profilePlayerId = '';
      return '';
    }
    const today = todayKey();
    const order = (session) => `${session.session_date}|${session.created_at}`;
    const wellnessBySession = new Map(admin.responses.filter((item) => item.player_id === player.id).map((item) => [item.session_id, item]));
    const workloadBySession = new Map(admin.workloadResponses.filter((item) => item.player_id === player.id).map((item) => [item.session_id, item]));
    const attendanceBySession = new Map(admin.attendance.filter((item) => item.player_id === player.id).map((item) => [item.session_id, item]));
    const sessions = admin.sessions
      .filter((session) => wellnessBySession.has(session.id) || workloadBySession.has(session.id) || attendanceBySession.has(session.id))
      .sort((a, b) => order(a).localeCompare(order(b)));

    const wellnessPoints = sessions
      .filter((session) => session.session_date <= today && wellnessBySession.has(session.id))
      .map((session) => {
        const info = wellnessFor(session, wellnessBySession.get(session.id));
        return { date: session.session_date, title: session.title, score: info.score, state: info.state, mean: info.mean };
      })
      .filter((point) => point.score !== null)
      .slice(-30);
    const latestWellness = wellnessPoints.at(-1);
    const recentScores = wellnessPoints.slice(-30, -1).map((point) => point.score);
    const habitual = latestWellness?.mean ?? (recentScores.length ? recentScores.reduce((sum, value) => sum + value, 0) / recentScores.length : null);

    const load = playerLoadMetrics(player);
    const past = sessions.filter((session) => session.session_date <= today);
    const pastRecords = (match) => past.filter((session) => isMatch(session) === match && attendanceBySession.has(session.id))
      .map((session) => attendanceBySession.get(session.id).status);
    const trainingRecords = pastRecords(false).filter(countsInTotal);
    const games = playerConvocations(player.id);
    const trainingPresent = trainingRecords.filter((status) => isPresentStatus(status)).length;

    const wellnessTile = latestWellness
      ? `${toneBadge(wellnessTone(latestWellness.score), `${fr(latestWellness.score)} %`)}<small>${latestWellness.state && WELLNESS_STATES[latestWellness.state] ? `<span class="wb ${WELLNESS_STATES[latestWellness.state].css}">${WELLNESS_STATES[latestWellness.state].label}</span>` : `Référence en construction`} · ${dateText(latestWellness.date)}</small>`
      : '—';
    const tiles = `<div class="secure-stat-grid profile-stats"><article class="secure-stat"><span>Dernier wellness</span><strong>${wellnessTile}</strong></article><article class="secure-stat"><span>Charge · 7 j</span><strong>${toneBadge(weekLoadTone(load.weeklyLoad), `${fr(load.weeklyLoad, 0)} UA`)}<small><span class="load-state ${load.loadState}">${load.loadLabel}</span>${load.ratio !== null ? ` · ratio A/C ${fr(load.ratio, 2)}` : ''}</small></strong></article><article class="secure-stat"><span>Présence entraînements</span><strong>${trainingRecords.length ? `${Math.round(trainingPresent / trainingRecords.length * 100)} %` : '—'}<small>${trainingPresent} / ${trainingRecords.length} séances</small></strong></article><article class="secure-stat"><span>Matchs · convoqué</span><strong>${games.called} / ${games.total}<small>${games.injured} blessé · ${games.u15} U15</small></strong></article></div>`;

    const historyRows = [...sessions].reverse().map((session) => {
      const wellness = wellnessBySession.get(session.id);
      const workload = workloadBySession.get(session.id);
      const status = attendanceBySession.get(session.id)?.status || (wellness || workload ? 'present' : '');
      const loadValue = workload?.training_load == null ? null : Number(workload.training_load);
      // Pour un match, la durée saisie est le temps de jeu : non affichée aux joueurs et aux parents.
      const duration = isPortal() && isMatch(session) ? null : workload?.duration_minutes ?? session.duration_minutes;
      return `<tr><td>${dateText(session.session_date)}</td><td>${isPortal() ? `<strong>${html(session.title)}</strong>` : `<button class="secure-player-link" type="button" data-action="view-session" data-id="${html(session.id)}">${html(session.title)}</button>`}<div class="secure-muted">${isMatch(session) ? 'Match' : 'Entraînement'}</div></td><td>${status ? attendanceLabel(session, status) : '—'}</td>${wellness ? wellnessCells(wellnessFor(session, wellness)) : '<td class="secure-muted">—</td><td class="secure-muted">—</td>'}<td>${workload?.rpe == null ? '—' : `${fr(workload.rpe, 0)} / 10`}</td><td>${duration ? `${duration} min` : '—'}</td><td>${loadValue === null ? '—' : toneBadge(sessionLoadTone(loadValue, session), `${fr(loadValue, 0)} UA`)}</td><td class="cell-wrap">${html(wellness?.note || '') || '<span class="secure-muted">—</span>'}</td></tr>`;
    }).join('');

    const details = [player.position || '', player.active ? '' : 'Retiré de l’effectif'].filter(Boolean).map(html).join(' · ');
    {
      // Fiche en onglets (Morpho, Stats, Forme…), la même pour le staff et pour les joueurs/parents (sans temps de jeu ni toile).
      return renderStaffProfile(player, {
        details,
        load,
        summary: `${wellnessBySession.size} réponse${wellnessBySession.size === 1 ? '' : 's'} wellness · ${workloadBySession.size} saisie${workloadBySession.size === 1 ? '' : 's'} de charge`,
        tiles,
        wellnessChart: `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Wellness · 30 dernières réponses</p><h2>Évolution du score wellness</h2></div></div>${renderWellnessTrend(wellnessPoints, habitual)}${toneLegend(WELLNESS_LEGEND)}</section>`,
        loadChart: `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Charge · 12 semaines</p><h2>Charge hebdomadaire</h2></div></div>${renderWeeklyLoadTrend(load.daily)}${toneLegend(WEEK_LOAD_LEGEND)}</section>`,
        history: `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Historique</p><h2>Toutes ses séances</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Séance</th><th>Présence</th><th>Wellness</th><th>État</th><th>RPE</th><th>Durée</th><th>Charge</th><th>Note au staff</th></tr></thead><tbody>${historyRows || '<tr><td colspan="9" class="secure-muted">Aucune séance enregistrée pour ce joueur.</td></tr>'}</tbody></table></div></section>`,
      });
    }
    return `<div class="secure-title"><div><p class="eyebrow">Fiche joueur${details ? ` · ${details}` : ''}</p><h1>${html(player.display_name)}</h1><p>${wellnessBySession.size} réponse${wellnessBySession.size === 1 ? '' : 's'} wellness · ${workloadBySession.size} saisie${workloadBySession.size === 1 ? '' : 's'} de charge</p></div>${isPortal() ? `<div class="secure-actions"><button class="btn" type="button" data-report-player="${html(player.id)}">${icon('document')} Bilan (PDF)</button></div>` : `<div class="secure-actions"><button class="btn button-secondary" type="button" data-report-player="${html(player.id)}">${icon('document')} Bilan</button><button class="btn button-secondary" data-action="edit-player" data-id="${html(player.id)}">Modifier la fiche</button><button class="btn" data-action="close-profile">Retour</button></div>`}</div>${tiles}${renderPlayerData(player)}${renderPlayerGrowth(player)}${renderPlayerTests(player)}${renderPlayerRadar(player)}${renderPlayerInjuries(player)}${renderPlayerSeason(player)}${renderPlayerMatches(player)}${renderPlayerVideo(player)}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Wellness · 30 dernières réponses</p><h2>Évolution du score wellness</h2></div></div>${renderWellnessTrend(wellnessPoints, habitual)}${toneLegend(WELLNESS_LEGEND)}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Charge · 12 semaines</p><h2>Charge hebdomadaire</h2></div></div>${renderWeeklyLoadTrend(load.daily)}${toneLegend(WEEK_LOAD_LEGEND)}</section>${isPortal() && !portal.showHistory ? `<section class="secure-panel history-toggle"><button class="btn button-secondary history-button" type="button" data-action="portal-history" aria-expanded="false">Historique des séances <span>${sessions.length}</span></button></section>` : `<section class="secure-panel" id="portal-history"><div class="secure-title"><div><p class="eyebrow">Historique</p><h2>Toutes ses séances</h2></div>${isPortal() ? '<button class="btn button-secondary" type="button" data-action="portal-history" aria-expanded="true">Masquer l’historique</button>' : ''}</div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Séance</th><th>Présence</th><th>Wellness</th><th>État</th><th>RPE</th><th>Durée</th><th>Charge</th><th>Note au staff</th></tr></thead><tbody>${historyRows || '<tr><td colspan="9" class="secure-muted">Aucune séance enregistrée pour ce joueur.</td></tr>'}</tbody></table></div></section>`}`;
  }

  // ——— Outils chargés à la demande (planche tactique, exports) ———
  const tools = new Map();
  const toolUrl = (name) => { const { src } = one('script[src*="secure-app.js"]'); return new URL(`${name}.js${/\?.*$/.exec(src)?.[0] || ''}`, src).href; };
  function loadTool(name) {
    if (!tools.has(name)) {
      tools.set(name, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = toolUrl(name);
        script.onload = resolve;
        script.onerror = () => { tools.delete(name); script.remove(); reject(new Error(name)); };
        document.head.append(script);
      }));
    }
    return tools.get(name);
  }
  // La Planification et la Composition (planif.js) ne sont téléchargées que pour le staff.
  let planif = null;
  // ——— Mon profil (compte connecté) ———
  const ACCOUNT_ROLES = [['joueur', 'Joueur'], ['entraineur', 'Entraîneur'], ['preparateur_physique', 'Préparateur physique'], ['adjoint', 'Entraîneur adjoint'], ['parent', 'Parent']];

  // Message lisible pour une erreur levée par une fonction serveur (ex. « no_player »).
  const rpcMessage = (error, messages, fallback) => {
    const text = String(error?.message || '');
    const code = Object.keys(messages).find((key) => text.includes(key));
    return code ? messages[code] : fallback;
  };

  const roleLabel = (role) => ACCOUNT_ROLES.find(([value]) => value === role)?.[1] || '—';

  // Changement du mot de passe admin : le mot de passe actuel est vérifié avant d’enregistrer le nouveau.
  function openPasswordDialog() {
    const dialog = openDialog(`<form id="password-form"><h2>Changer le mot de passe</h2><p>Compte administrateur de l’appli.</p><label class="secure-field">Mot de passe actuel<input name="current" type="password" autocomplete="current-password" required></label><label class="secure-field">Nouveau mot de passe<input name="next" type="password" autocomplete="new-password" minlength="10" required></label><label class="secure-field">Confirmer le nouveau mot de passe<input name="confirm" type="password" autocomplete="new-password" minlength="10" required></label><p class="secure-muted">10 caractères minimum, avec au moins une lettre et un chiffre.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Changer le mot de passe</button></div></form>`);
    const form = one('#password-form', dialog);
    const error = one('#dialog-error', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const current = form.elements.current.value;
      const next = form.elements.next.value;
      error.textContent = '';
      if (next !== form.elements.confirm.value) { error.textContent = 'Les deux nouveaux mots de passe ne sont pas identiques.'; return; }
      if (next.length < 10 || !/[A-Za-zÀ-ÿ]/.test(next) || !/\d/.test(next)) { error.textContent = 'Le nouveau mot de passe doit faire au moins 10 caractères, avec une lettre et un chiffre.'; return; }
      if (next === current) { error.textContent = 'Le nouveau mot de passe doit être différent de l’actuel.'; return; }
      const submit = one('button[type="submit"]', form);
      submit.disabled = true;
      try {
        const { data: userData, error: userError } = await client.auth.getUser();
        const email = userData?.user?.email;
        if (userError || !email) { error.textContent = 'Session expirée : reconnecte-toi puis réessaie.'; return; }
        const check = await client.auth.signInWithPassword({ email, password: current });
        if (check.error) { error.textContent = 'Mot de passe actuel incorrect.'; return; }
        const update = await client.auth.updateUser({ password: next });
        if (update.error) {
          error.textContent = /reauth|nonce/i.test(update.error.message || '')
            ? 'Supabase demande une confirmation par e-mail : utilise « Mot de passe oublié » depuis la page de connexion Supabase.'
            : `Changement impossible : ${update.error.message || 'erreur inconnue'}.`;
          return;
        }
        dialog.close();
        toast('Mot de passe modifié. Utilise-le à ta prochaine connexion.');
      } finally {
        submit.disabled = false;
        form.elements.current.value = '';
      }
    };
  }

  // ——— Silhouette des douleurs ———
  // Corps de face et de dos : chaque zone est un bouton. De face, la droite du joueur est à gauche du dessin.
  const BODY_SHAPES = (() => {
    const pair = (key, x, y, w, h, r) => [[key, 0, x, y, w, h, r], [key, 1, 150 - x - w, y, w, h, r]];
    const both = [['tete', null, 58, 6, 34, 36, 17], ...pair('epaule', 29, 50, 21, 23, 10), ...pair('bras', 24, 75, 18, 62, 9), ...pair('main', 21, 139, 18, 23, 9), ...pair('genou', 45, 211, 28, 25, 12), ...pair('cheville', 49, 287, 21, 14, 7)];
    return {
      face: [...both, ...pair('poitrine', 48, 47, 26.3, 47, 13), ...pair('ventre', 50, 96, 24.3, 35, 9), ...pair('aine', 45, 133, 29, 21, 9), ...pair('cuisse', 43, 156, 31, 53, 12), ...pair('tibia', 46, 238, 26, 47, 10), ...pair('pied', 41, 303, 30, 18, 8)],
      dos: [...both, ...pair('hautdos', 48, 47, 26.3, 45, 13), ...pair('basdos', 50, 94, 24.3, 34, 9), ...pair('fesse', 45, 130, 29, 25, 11), ...pair('ischio', 43, 157, 31, 52, 12), ...pair('mollet', 45, 238, 28, 47, 12), ...pair('talon', 48, 303, 23, 18, 8)],
    };
  })();
  // selected : zones choisies. counts (lecture seule, fiche du staff) : Map zone → nombre de fois.
  const loadBody = () => { loadTool('corps3d-modele').then(() => loadTool('corps3d')).catch(() => {}); };
  function bodyMap(selected, counts = null) {
    const view = (name, title, sides) => `<figure><svg viewBox="0 0 150 326" ${counts ? `role="img" aria-label="${title}"` : `role="group" aria-label="${title}"`}><text x="8" y="16">${sides[0] === 'd' ? 'Droite' : 'Gauche'}</text><text x="142" y="16" text-anchor="end">${sides[1] === 'd' ? 'Droite' : 'Gauche'}</text><rect class="bz-off" x="67" y="40" width="16" height="12" rx="4"/>${BODY_SHAPES[name].map(([key, side, x, y, w, h, r]) => {
      const id = side === null ? key : `${key}_${sides[side]}`;
      const { label } = ZONE_INDEX.get(id);
      const count = (counts?.get(id) || 0) + (counts?.get(key) && key !== id ? counts.get(key) : 0); // réponses d’avant la v70 : buste sans côté
      const shape = `x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"`;
      return counts ? `<rect class="bz ${count ? `bz-n${Math.min(3, count)}` : ''}" ${shape}>${count ? `<title>${label} : ${count} fois</title>` : ''}</rect>` : `<rect class="bz" ${shape} data-zone="${id}" role="button" tabindex="0" aria-label="${label}" aria-pressed="${selected.includes(id) || selected.includes(key)}"/>`;
    }).join('')}</svg><figcaption>${title}</figcaption></figure>`;
    // Corps en 3D (corps3d.js) : prend la place des deux dessins à plat dès qu’il est prêt. Sinon, ils restent.
    loadBody();
    return `<div class="bz-map ${counts ? 'is-read' : ''}"><corps-3d${counts ? ` data-counts="${[...counts].map(([id, count]) => `${id}:${count}`).join()}"` : ''}></corps-3d>${view('face', 'Devant', ['d', 'g'])}${view('dos', 'Derrière', ['g', 'd'])}</div>${counts ? '' : `<p class="bz-list" aria-live="polite">${html(zonesText(selected))}</p>`}`;
  }
  // max = 1 : toucher une autre zone remplace la première.
  function bindBodyMap(root, start, onChange, max = MAX_ZONES) {
    let zones = [...start];
    const toggle = (id) => {
      if (max === 1 && !zones.includes(id)) zones = [];
      const full = !zones.includes(id) && zones.length >= max;
      if (!full) zones = zones.includes(id) ? zones.filter((item) => item !== id) : [...zones, id];
      many('[data-zone]', root).forEach((shape) => shape.setAttribute('aria-pressed', String(zones.includes(shape.dataset.zone))));
      one('.bz-list', root).textContent = `${zonesText(zones)}${full ? ` (${max} zones au plus)` : ''}`;
      onChange(zones);
    };
    const map = one('.bz-map', root);
    map.addEventListener('click', (event) => { const shape = event.target.closest('[data-zone]'); if (shape) toggle(shape.dataset.zone); });
    map.addEventListener('keydown', (event) => { const shape = event.target.closest('[data-zone]'); if (shape && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); toggle(shape.dataset.zone); } });
  }

  // ——— Itinéraire : toucher un lieu propose Google Maps, Waze ou Plans ———
  // « Vestiaires » ou « Parking » seuls ne sont pas une adresse : pas de lien.
  function placeLink(place, club = '') {
    const text = String(place || '').trim();
    if (!text) return '';
    if (/^(les |le |au |aux )?(vestiaires?|parking|bus|club-?house|terrain \w+)\b/i.test(text)) return html(text);
    // Nom trop vague (« Stade municipal ») : le club adverse est ajouté à la recherche.
    const vague = /^(stade|terrain|complexe|gymnase|parc des sports)( municipal| synth[ée]tique| sportif)?$/i.test(text);
    const query = /duch[eè]re/i.test(text) && !/lyon/i.test(text) ? `${text}, Lyon` : vague && club ? `${text} ${club}` : text;
    return `<button type="button" class="place-link" data-place="${html(query)}" title="Voir l’itinéraire">${html(text)}</button>`;
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-place]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const goal = encodeURIComponent(button.dataset.place);
    const apple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
    const links = [...(apple ? [['Plans', `https://maps.apple.com/?daddr=${goal}`]] : []), ['Google Maps', `https://www.google.com/maps/dir/?api=1&destination=${goal}`], ['Waze', `https://waze.com/ul?q=${goal}&navigate=yes`]];
    const dialog = openDialog(`<h2>Itinéraire</h2><p>${html(button.textContent)}</p><div class="place-choices">${links.map(([name, url]) => `<a class="btn button-secondary" href="${url}" target="_blank" rel="noopener noreferrer">${name}</a>`).join('')}</div>`);
    many('a', dialog).forEach((link) => { link.onclick = () => dialog.close(); });
  }, true);
  document.addEventListener('keydown', (event) => { if (event.target.closest?.('[data-place]')) event.stopPropagation(); }, true);

  // ——— Mise en page de tous les formulaires (style « Réglages », bureau.css) ———
  // Annuler, titre et Enregistrer restent en haut ; les champs deviennent des lignes regroupées en blocs.
  // Les formulaires gardent leur code : seuls leurs éléments sont déplacés, avec les mêmes noms et les mêmes boutons.
  const FORM_ROWS = '.secure-field,.measure-fields,.scale-fields,.secure-check,.share-check,.xi-check,.club-logo-check,datalist';
  function dressForm(dialog) {
    const form = one(':scope>form,:scope>.ch-update', dialog);
    const title = form && one(':scope>h2', form);
    const actions = form && one(':scope>.secure-dialog-actions', form);
    if (!title || !actions) return;
    // Simple question (supprimer, confirmer) : texte centré et deux grands boutons.
    if (dialog.classList.contains('is-danger') || [...form.children].every((item) => item.matches('h2,p,.secure-dialog-actions'))) { dialog.classList.add('is-ask'); return; }
    dialog.classList.add('is-form');
    form.classList.add('f-form');
    const bar = document.createElement('div');
    bar.className = `f-bar${title.textContent.length > 34 ? ' is-long' : ''}`;
    form.prepend(bar);
    const cancel = one('[data-action="close-dialog"]', actions);
    const submits = many('[type="submit"],[data-save]', actions);
    const questions = form.classList.contains('portal-questionnaire');
    bar.append(...[cancel, title].filter(Boolean));
    // Questionnaire, ou bouton qui annonce un résultat (data-bottom) : l’envoi reste en bas.
    if (submits.length === 1 && !questions && !('bottom' in submits[0].dataset)) {
      const [submit] = submits;
      const words = submit.textContent.trim();
      if (words.length > 12) { submit.setAttribute('aria-label', words); submit.title = words; submit.textContent = words.split(' ')[0]; }
      bar.append(submit);
    }
    // Le message d’erreur suit l’en-tête : il est toujours visible.
    const error = one('.secure-error', form);
    if (error) bar.append(error);
    if (!actions.children.length) actions.hidden = true;
    if (questions) return;
    many('.secure-field', form).forEach(dressField);
    many('[data-pane]', form).forEach((pane) => many(':scope>.secure-field', pane).forEach((field) => { const box = document.createElement('div'); box.className = 'f-group'; field.before(box); box.append(field); }));
    let group = null;
    [...form.children].forEach((item) => {
      if (!item.matches(FORM_ROWS)) { group = null; return; }
      if (!group) { group = document.createElement('div'); group.className = 'f-group'; item.before(group); }
      group.append(item);
    });
  }
  function dressField(label) {
    const controls = many('input,select,textarea', label);
    if (controls.length !== 1) return;
    const [control] = controls;
    const name = document.createElement('span');
    name.className = 'f-name';
    [...label.childNodes].filter((node) => (node.nodeType === Node.TEXT_NODE && node.data.trim()) || node.matches?.('.secure-muted')).forEach((node) => name.append(node));
    label.prepend(name);
    const kind = control.matches('textarea') ? 'textarea' : control.type;
    // Case vide : on voit d’un coup d’œil si elle compte.
    if (!control.placeholder && /^(text|number|url|password|email|textarea)$/.test(kind)) control.placeholder = control.required ? 'À remplir' : /facultatif/i.test(name.textContent) ? '–' : 'Facultatif';
    if (kind === 'textarea' || kind === 'file' || kind === 'range' || (kind === 'text' && control.required)) label.classList.add('is-tall');
    // Deux ou trois choix : des boutons côte à côte, reliés à la liste d’origine.
    if (control.matches('select[data-seg]')) {
      label.classList.add('is-tall');
      const seg = document.createElement('span');
      seg.className = 'f-seg';
      seg.innerHTML = [...control.options].map((option) => `<button type="button" data-value="${html(option.value)}">${html(option.textContent)}</button>`).join('');
      const mark = () => many('button', seg).forEach((button) => button.setAttribute('aria-pressed', button.dataset.value === control.value));
      seg.onclick = (event) => { const button = event.target.closest('button'); if (!button) return; control.value = button.dataset.value; control.dispatchEvent(new Event('change', { bubbles: true })); };
      control.addEventListener('change', mark);
      control.hidden = true;
      label.append(seg);
      mark();
    }
    // Petits nombres : moins et plus, sans clavier. Case vide : « plus » part du minimum s’il vaut 0 ou 1, sinon ouvre la saisie.
    if (kind === 'number' && control.max && Number(control.max) - Number(control.min) <= 300 && !(Number(control.step) < 0.5 && Number(control.step) > 0)) {
      if (/^(À remplir|Facultatif)$/.test(control.placeholder)) control.placeholder = '–';
      if (!control.getAttribute('aria-label')) control.setAttribute('aria-label', name.textContent.trim());
      const box = document.createElement('span');
      box.className = 'f-num';
      control.before(box);
      const button = (sign, words) => { const item = document.createElement('button'); item.type = 'button'; item.textContent = sign; item.setAttribute('aria-label', `${words} : ${name.textContent.trim()}`); return item; };
      const [less, more] = [button('−', 'Moins'), button('+', 'Plus')];
      box.append(less, control, more);
      box.onclick = (event) => {
        const pressed = event.target.closest('button');
        if (!pressed || control.disabled) return;
        if (control.value === '') { if (pressed === less || Number(control.min) > 1) { control.focus(); return; } control.value = control.min || 0; } else if (pressed === more) control.stepUp(); else control.stepDown();
        ['input', 'change'].forEach((type) => control.dispatchEvent(new Event(type, { bubbles: true })));
      };
    }
  }

  function openDialog(markup) {
    const old = one('#secure-dialog');
    old?.remove();
    document.body.insertAdjacentHTML('beforeend', `<dialog id="secure-dialog" class="secure-dialog">${markup}</dialog>`);
    const dialog = one('#secure-dialog');
    const danger = /^(Supprimer|Effacer)/.test(one('h2', dialog)?.textContent.trim() || '');
    dialog.classList.toggle('is-danger', danger);
    dressForm(dialog);
    if (one('h2', dialog) && !one('.f-bar [data-action="close-dialog"]', dialog) && !one('.dialog-x', dialog)) dialog.insertAdjacentHTML('beforeend', '<button type="button" class="dialog-x" data-action="close-dialog" aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>');
    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[data-action="close-dialog"]')) dialog.close();
    });
    dialog.showModal();
    return dialog;
  }

  // ——— Présences sans réseau ———
  // Au bord du terrain, une présence pointée sans connexion est gardée sur le téléphone (identifiants seulement)
  // puis envoyée automatiquement au retour du réseau. Une copie réduite des séances récentes permet aussi
  // d’ouvrir l’appli hors connexion (comptes administrateurs uniquement ; effacée à la déconnexion).
  const OFFLINE_QUEUE_KEY = 'suivi-u14-presences-en-attente';
  const OFFLINE_SNAPSHOT_KEY = 'suivi-u14-hors-connexion';
  const isNetworkError = (error) => !navigator.onLine || (!!error && !error.code && /fetch|network|load failed|connexion/i.test(String(error.message || error)));
  // Staff : la connexion se ferme après 7 jours sans utiliser l’appli (téléphone perdu ou prêté). Sans réseau, on attend
  // qu’il revienne. Les présences pointées hors connexion et pas encore envoyées sont gardées.
  const STAFF_ACTIVITY_KEY = 'suivi-staff-activite';
  const STAFF_IDLE_DAYS = 7;
  const staffActivity = () => { try { return Number(localStorage.getItem(STAFF_ACTIVITY_KEY)) || 0; } catch { return 0; } };
  const setStaffActivity = (value) => { try { if (value) localStorage.setItem(STAFF_ACTIVITY_KEY, String(value)); else localStorage.removeItem(STAFF_ACTIVITY_KEY); } catch { /* stockage indisponible */ } };
  let closingIdle = false;
  async function closeIfIdle() {
    if (closingIdle) return true;
    if (!isIdle(staffActivity(), Date.now(), STAFF_IDLE_DAYS) || !navigator.onLine) return false;
    closingIdle = true;
    setStaffActivity(0);
    try { localStorage.removeItem(OFFLINE_SNAPSHOT_KEY); } catch { /* rien */ }
    await client.auth.signOut({ scope: 'local' });
    try { sessionStorage.setItem('wellness-relogin', 'inactif'); } catch { /* stockage indisponible */ }
    location.reload();
    return true;
  }
  function noteStaffActivity() {
    const last = staffActivity();
    if (!last || closingIdle) return;
    if (isIdle(last, Date.now(), STAFF_IDLE_DAYS)) closeIfIdle();
    else if (Date.now() - last > 60000) setStaffActivity(Date.now());
  }
  ['pointerdown', 'keydown'].forEach((name) => document.addEventListener(name, noteStaffActivity, true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') noteStaffActivity(); });
  window.addEventListener('online', noteStaffActivity);
  function clearOfflineData() {
    setStaffActivity(0);
    try { localStorage.removeItem(OFFLINE_SNAPSHOT_KEY); localStorage.removeItem(OFFLINE_QUEUE_KEY); } catch { /* rien */ }
  }
  // Erreur imprévue (bouton qui ne fait rien) : on prévient toujours, dans la fenêtre ouverte et en bas d’écran.
  let lastErrorAt = 0;
  function reportUnexpectedError(error) {
    try { console.error(error); } catch { /* rien */ }
    if (Date.now() - lastErrorAt < 3000) return;
    lastErrorAt = Date.now();
    const text = 'Un problème est survenu : rien n’a été enregistré. Réessaie, ou recharge la page.';
    const box = one('dialog[open] #dialog-error');
    if (box) box.textContent = text;
    toast(text, 6000);
  }
  // ═══════════════ Espace joueurs et parents ═══════════════
  // Les joueurs ne lisent ni n’écrivent aucune table : tout passe par les fonctions serveur player_portal,
  // player_set_attendance, player_submit_wellness et player_submit_workload, qui contrôlent l’accès et les créneaux.
  // ——— Notifications sur le téléphone (Web Push, fonction Supabase « push ») ———
  const NOTIF_DISMISS_KEY = 'wellness-notif-later';
  const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const notifState = { subscribed: null, busy: false };
  const base64UrlToBytes = (value) => {
    const padded = `${value}${'='.repeat((4 - (value.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
  };

  async function currentPushSubscription() {
    if (!pushSupported()) return null;
    const registration = await navigator.serviceWorker.getRegistration();
    return registration ? registration.pushManager.getSubscription() : null;
  }

  async function saveSubscription(subscription) {
    const json = subscription.toJSON();
    const { data: userData } = await client.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId || !json.keys) return false;
    const { error } = await client.from('push_subscriptions').upsert({ user_id: userId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }, { onConflict: 'endpoint' });
    return !error;
  }

  async function enableNotifications() {
    if (notifState.busy) return;
    if (!pushSupported()) {
      toast(isIos() && !isStandalone() ? 'Sur iPhone : installe d’abord l’appli sur l’écran d’accueil (Partager → « Sur l’écran d’accueil »).' : 'Ce navigateur ne gère pas les notifications.');
      return;
    }
    notifState.busy = true;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { toast('Notifications refusées. Tu peux les autoriser dans les réglages du téléphone.'); return; }
      const { data, error } = await client.functions.invoke('push', { body: { action: 'public-key' } });
      if (error || !data?.publicKey) { toast('Notifications indisponibles pour le moment.'); return; }
      const registration = await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(data.publicKey) });
      if (!(await saveSubscription(subscription))) { toast('Enregistrement de l’appareil impossible. Réessaie.'); return; }
      notifState.subscribed = true;
      toast('Notifications activées sur cet appareil.');
    } catch {
      toast('Activation des notifications impossible sur cet appareil.');
    } finally {
      notifState.busy = false;
      refreshNotifBlocks();
    }
  }

  async function disableNotifications() {
    const subscription = await currentPushSubscription();
    if (subscription) {
      await client.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint);
      await subscription.unsubscribe().catch(() => {});
    }
    notifState.subscribed = false;
    toast('Notifications désactivées sur cet appareil.');
    refreshNotifBlocks();
  }

  // Au démarrage : si l’appareil est déjà abonné, on s’assure qu’il est bien enregistré pour ce compte.
  async function syncNotifications() {
    try {
      const subscription = await currentPushSubscription();
      notifState.subscribed = !!subscription && Notification.permission === 'granted';
      if (notifState.subscribed) await saveSubscription(subscription);
    } catch { notifState.subscribed = false; }
    refreshNotifBlocks();
  }

  // Bandeau d’invitation (tableau de bord) : tant que les notifications ne sont ni activées ni refusées.
  function notifBanner() {
    let later = 0;
    try { later = Number(localStorage.getItem(NOTIF_DISMISS_KEY)) || 0; } catch { later = 0; }
    if (later > Date.now()) return '<div data-notif-block="banner"></div>';
    const iosHint = isIos() && !isStandalone();
    if (!iosHint && (!pushSupported() || Notification.permission !== 'default' || notifState.subscribed)) return '<div data-notif-block="banner"></div>';
    const text = iosHint
      ? 'Sur iPhone, installe l’appli sur l’écran d’accueil (bouton Partager → « Sur l’écran d’accueil ») puis ouvre-la depuis l’icône pour recevoir les notifications.'
      : (isPortal() ? 'Sois prévenu des nouvelles séances, des convocations, des messages du staff et des rappels avant l’entraînement.' : 'Sois prévenu des nouveaux messages des joueurs et des parents.');
    return `<div data-notif-block="banner"><section class="notif-banner"><span class="notif-icon" aria-hidden="true">${icon('bell')}</span><div><strong>Activer les notifications</strong><p>${text}</p></div><div class="notif-actions">${iosHint ? '' : '<button class="btn" type="button" data-notif-action="enable">Activer</button>'}<button class="btn button-secondary" type="button" data-notif-action="later">Plus tard</button></div></section></div>`;
  }

  // Réglage dans « Mon profil ».
  function notifSettings() {
    let status;
    let button = '';
    if (!pushSupported()) status = isIos() && !isStandalone() ? 'Installe l’appli sur l’écran d’accueil pour pouvoir activer les notifications.' : 'Ce navigateur ne gère pas les notifications.';
    else if (Notification.permission === 'denied') status = 'Notifications bloquées : autorise-les dans les réglages du téléphone (Notifications → navigateur ou appli).';
    else if (notifState.subscribed) { status = 'Activées sur cet appareil.'; button = '<button class="btn button-secondary" type="button" data-notif-action="disable">Désactiver</button>'; }
    else { status = 'Désactivées sur cet appareil.'; button = '<button class="btn" type="button" data-notif-action="enable">Activer les notifications</button>'; }
    return `<div data-notif-block="settings"><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Notifications</p><h2>Sur cet appareil</h2><p>${status}</p></div>${button}</div></section>${window.SuiviDisplay ? window.SuiviDisplay.panel() : ''}</div>`;
  }

  function refreshNotifBlocks() {
    many('[data-notif-block="banner"]').forEach((block) => { block.outerHTML = notifBanner(); });
    many('[data-notif-block="settings"]').forEach((block) => { block.outerHTML = notifSettings(); });
  }

  // Envoi d’une notification après une action (sans bloquer l’appli si le service est indisponible).
  function notifyPush(type, id) {
    if (!id) return;
    client.functions.invoke('push', { body: { action: 'notify', type, id } }).catch(() => {});
  }

  // ——— Messagerie (staff, joueurs et parents) ———
  // Toutes les données passent par les fonctions serveur du script « 2026-12-02_messagerie.sql ».
  const msg = { ready: null, me: '', conversations: [], activeId: '', messages: [], loadedAt: 0, timer: null, busy: false };
  const MSG_ERRORS = {
    forbidden: 'Ton compte n’a pas accès à la messagerie.',
    no_member: 'Choisis au moins un destinataire.',
    invalid_member: 'Un des destinataires n’est pas autorisé.',
    invalid_body: 'Le message doit faire entre 1 et 2000 caractères.',
    not_member: 'Tu ne fais pas partie de cette discussion.',
    too_many_members: 'Trop de destinataires (80 au maximum).',
  };
  const msgError = (error, fallback) => {
    const text = `${error?.message || ''} ${error?.details || ''}`;
    const key = Object.keys(MSG_ERRORS).find((code) => text.includes(code));
    return key ? MSG_ERRORS[key] : fallback;
  };
  const onMessagingView = () => (isPortal() ? portal.tab === 'messages' : activeTab === 'messages');
  const msgUnread = () => msg.conversations.reduce((sum, conversation) => sum + (Number(conversation.unread) || 0), 0);
  const personLabel = (person) => {
    if (person.kind === 'staff') return `${person.name} · ${roleLabel(person.role) === '—' ? 'Staff' : roleLabel(person.role)}`;
    const players = (person.players || []).map(shortName).join(', ');
    const of = /^[aeiouyhàâéèêëîïôûü]/i.test(players) ? 'd’' : 'de ';
    return person.role === 'parent' ? `${person.name} · parent${players ? ` ${of}${players}` : ''}` : `${person.name} · joueur`;
  };
  const conversationTitle = (conversation) => {
    if (conversation.title) return conversation.title;
    const others = (conversation.members || []).filter((member) => member.user_id !== msg.me);
    if (!others.length) return 'Discussion';
    return others.length > 3 ? `${others.slice(0, 3).map((member) => member.name).join(', ')} +${others.length - 3}` : others.map((member) => member.name).join(', ');
  };
  const messageTime = (iso) => {
    const date = new Date(iso);
    const today = new Date().toDateString() === date.toDateString();
    return new Intl.DateTimeFormat('fr-FR', today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
  };

  async function loadConversations() {
    const { data, error } = await client.rpc('my_conversations');
    if (error) {
      if (msg.ready === null) msg.ready = false;
      return false;
    }
    msg.ready = true;
    msg.me = data?.me || msg.me;
    msg.conversations = data?.conversations || [];
    msg.loadedAt = Date.now();
    return true;
  }

  async function loadActiveMessages() {
    if (!msg.activeId) { msg.messages = []; return; }
    const { data, error } = await client.rpc('conversation_messages', { p_conversation_id: msg.activeId });
    if (error) { toast(msgError(error, 'Impossible de charger la discussion.')); msg.activeId = ''; msg.messages = []; return; }
    msg.messages = data || [];
    const conversation = msg.conversations.find((item) => item.id === msg.activeId);
    if (conversation) conversation.unread = 0;
  }

  // Badge « Messagerie » dans la barre d’onglets (admin et espace joueurs), sans redessiner la page.
  function updateMessagingBadges() {
    if (viewAs) { many('[data-portal-tab="messages"]').forEach((button) => { button.hidden = false; }); return; }
    const unread = msgUnread();
    many('[data-tab="messages"], [data-portal-tab="messages"]').forEach((button) => {
      button.hidden = msg.ready === false;
      button.innerHTML = `${icon('message')}${unread ? ` <span class="nav-count" title="Messages non lus">${unread}</span>` : ''}`;
    });
  }

  function renderMessagingInner() {
    if (msg.ready === null) return '<p class="secure-muted msg-empty">Chargement de la messagerie…</p>';
    if (msg.ready === false) return '<p class="secure-muted msg-empty">La messagerie n’est pas encore activée.</p>';
    const list = msg.conversations.map((conversation) => {
      const last = conversation.last_message;
      const fromMe = last?.sender_id === msg.me;
      return `<button type="button" class="msg-item ${conversation.id === msg.activeId ? 'active' : ''} ${Number(conversation.unread) ? 'unread' : ''}" data-msg-action="open" data-id="${html(conversation.id)}"><span class="msg-avatar">${html(initials(conversationTitle(conversation)) || '?')}</span><span class="msg-item-body"><span class="msg-item-top"><strong>${html(conversationTitle(conversation))}</strong><small>${last ? html(messageTime(last.created_at)) : ''}</small></span><span class="msg-item-last">${last ? `${fromMe ? 'Toi : ' : ''}${html(last.body)}` : ''}</span></span>${Number(conversation.unread) ? `<span class="nav-count">${Number(conversation.unread)}</span>` : ''}</button>`;
    }).join('');
    const active = msg.conversations.find((conversation) => conversation.id === msg.activeId);
    let thread = '<div class="msg-placeholder"><p>Choisis une discussion ou crée-en une nouvelle.</p></div>';
    if (active) {
      const nameOf = (userId) => (active.members || []).find((member) => member.user_id === userId)?.name || 'Ancien membre';
      let previousDay = '';
      const bubbles = msg.messages.map((message) => {
        const day = new Date(message.created_at).toDateString();
        const divider = day !== previousDay ? `<div class="msg-day">${html(new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(message.created_at)))}</div>` : '';
        previousDay = day;
        const mine = message.sender_id === msg.me;
        return `${divider}<div class="msg-bubble ${mine ? 'mine' : ''}">${mine ? '' : `<span class="msg-sender">${html(nameOf(message.sender_id))}</span>`}<p>${html(message.body)}</p><time>${html(new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(message.created_at)))}</time></div>`;
      }).join('');
      const members = (active.members || []).filter((member) => member.user_id !== msg.me).map((member) => personLabel(member)).join(' · ');
      thread = `<div class="msg-thread-head"><button type="button" class="btn button-secondary secure-small msg-back" data-msg-action="back" aria-label="Retour aux discussions">←</button><div><strong>${html(conversationTitle(active))}</strong><small>${html(members)}</small></div></div><div class="msg-thread" id="msg-thread">${bubbles || '<p class="secure-muted">Aucun message.</p>'}</div><div class="msg-composer"><textarea id="msg-input" rows="2" maxlength="2000" placeholder="Écrire un message…" aria-label="Message"></textarea><button type="button" class="btn" data-msg-action="send">Envoyer</button></div>`;
    }
    return `<div class="msg-layout ${active ? 'has-active' : ''}"><aside class="msg-list">${list || '<p class="secure-muted msg-empty">Aucune discussion pour le moment.<br><button type="button" class="btn" data-msg-action="new">Écrire un message</button></p>'}</aside><section class="msg-main">${thread}</section></div>`;
  }

  function renderMessaging() {
    if (viewAs) return '<div class="secure-title"><div><h1>Messagerie</h1></div></div><section class="secure-panel"><p>Les messages de ce compte sont privés : ils ne sont pas affichés ici.</p></section>';
    if (!msg.loadedAt || Date.now() - msg.loadedAt > 10000) refreshMessaging();
    return `<div class="secure-title"><div><p class="eyebrow page-label">Messagerie</p><h1>Messagerie</h1><p>${isPortal() ? 'Écris au staff : à toute l’équipe d’encadrement ou à un seul membre.' : 'Écris à un joueur, à un parent, à plusieurs familles ou au staff.'}</p></div><button class="btn" type="button" data-msg-action="new">+ Nouvelle discussion</button></div><div id="msg-root">${renderMessagingInner()}</div>`;
  }

  // Redessine seulement la messagerie en gardant le texte en cours de saisie et la position de lecture.
  function rerenderMessaging({ toBottom = false } = {}) {
    updateMessagingBadges();
    const root = one('#msg-root');
    if (!root) return;
    const input = one('#msg-input', root);
    const draft = input?.value || '';
    const focused = document.activeElement === input;
    const thread = one('#msg-thread', root);
    const nearBottom = !thread || thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80;
    root.innerHTML = renderMessagingInner();
    const newInput = one('#msg-input', root);
    if (newInput) { newInput.value = draft; if (focused) newInput.focus(); }
    const newThread = one('#msg-thread', root);
    if (newThread && (toBottom || nearBottom)) newThread.scrollTop = newThread.scrollHeight;
  }

  async function refreshMessaging({ withMessages = true } = {}) {
    if (msg.busy) return;
    msg.busy = true;
    try {
      await loadConversations();
      if (withMessages && msg.activeId && onMessagingView()) await loadActiveMessages();
    } finally {
      msg.busy = false;
    }
    rerenderMessaging();
  }

  // Actualisation automatique : toutes les 15 s sur la messagerie, toutes les minutes ailleurs (badge).
  function startMessagingPolling() {
    if (msg.timer || viewAs) return;
    syncNotifications();
    let tick = 0;
    msg.timer = setInterval(() => {
      tick += 1;
      if (document.visibilityState !== 'visible' || msg.ready === false) return;
      if (onMessagingView()) refreshMessaging();
      else if (tick % 4 === 0) refreshMessaging({ withMessages: false });
    }, 15000);
    refreshMessaging({ withMessages: false });
  }

  async function sendCurrentMessage() {
    const input = one('#msg-input');
    const body = input?.value.trim() || '';
    if (!body || !msg.activeId) return;
    const button = one('[data-msg-action="send"]');
    if (button) button.disabled = true;
    const { error } = await client.rpc('send_message', { p_conversation_id: msg.activeId, p_body: body });
    if (button) button.disabled = false;
    if (error) { toast(msgError(error, 'Message non envoyé. Réessaie.')); return; }
    notifyPush('message', msg.activeId);
    input.value = '';
    await loadConversations();
    await loadActiveMessages();
    rerenderMessaging({ toBottom: true });
    one('#msg-input')?.focus();
  }

  async function openNewConversationDialog() {
    const { data, error } = await client.rpc('messaging_contacts');
    if (error) { toast(msgError(error, 'Impossible de charger les contacts.')); return; }
    const contacts = (data || []).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    const staff = contacts.filter((person) => person.kind === 'staff');
    const families = contacts.filter((person) => person.kind !== 'staff');
    const option = (person) => `<label class="msg-contact" data-search="${html(`${person.name} ${(person.players || []).join(' ')}`.toLowerCase())}"><input type="checkbox" name="member" value="${html(person.user_id)}" data-kind="${person.kind}"><span>${html(personLabel(person))}</span></label>`;
    const group = (title, people, kind) => (people.length ? `<div class="msg-contact-group"><div class="msg-contact-head"><strong>${title}</strong><button type="button" class="btn button-secondary secure-small" data-select-all="${kind}">${kind === 'staff' ? 'Tout le staff' : 'Tout sélectionner'}</button></div>${people.map(option).join('')}</div>` : '');
    const dialog = openDialog(`<form id="msg-new-form" class="msg-new-form"><h2>Nouvelle discussion</h2>${contacts.length > 8 ? '<input class="msg-search" type="search" placeholder="Rechercher un nom…" aria-label="Rechercher un contact">' : ''}<div class="msg-contacts">${group(isPortal() ? 'Staff de l’équipe' : 'Staff', staff, 'staff')}${isPortal() ? '' : group('Joueurs et parents', families, 'family')}${contacts.length ? '' : '<p class="secure-muted">Aucun contact disponible pour le moment.</p>'}</div><label class="secure-field msg-title-field" hidden>Nom de la discussion <span class="secure-muted">(facultatif)</span><input name="title" maxlength="80" placeholder="Ex. Déplacement à Rive-de-Gier"></label><label class="secure-field">Message<textarea name="body" rows="4" maxlength="2000" required placeholder="Écris ton message…"></textarea></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Envoyer le message</button></div></form>`);
    const form = one('#msg-new-form', dialog);
    const sync = () => { one('.msg-title-field', form).hidden = many('input[name="member"]:checked', form).length < 2; };
    form.addEventListener('change', sync);
    form.addEventListener('click', (event) => {
      const all = event.target.closest('[data-select-all]');
      if (!all) return;
      const boxes = many(`input[name="member"][data-kind="${all.dataset.selectAll}"]`, form).filter((box) => !box.closest('.msg-contact').hidden);
      const check = boxes.some((box) => !box.checked);
      boxes.forEach((box) => { box.checked = check; });
      sync();
    });
    one('.msg-search', form)?.addEventListener('input', (event) => {
      const query = event.target.value.trim().toLowerCase();
      many('.msg-contact', form).forEach((label) => { label.hidden = !!query && !label.dataset.search.includes(query); });
    });
    form.onsubmit = async (event) => {
      event.preventDefault();
      const members = many('input[name="member"]:checked', form).map((box) => box.value);
      if (!members.length) { one('#dialog-error', dialog).textContent = 'Choisis au moins un destinataire.'; return; }
      const submit = one('button[type="submit"]', form);
      submit.disabled = true;
      const { data: id, error: createError } = await client.rpc('create_conversation', { p_member_ids: members, p_title: members.length > 1 ? form.elements.title.value.trim() : '', p_body: form.elements.body.value });
      submit.disabled = false;
      if (createError) { one('#dialog-error', dialog).textContent = msgError(createError, 'Discussion non créée. Réessaie.'); return; }
      notifyPush('message', id);
      dialog.close();
      msg.activeId = id;
      await loadConversations();
      await loadActiveMessages();
      rerenderMessaging({ toBottom: true });
      toast('Message envoyé.');
    };
  }

  let appMode = 'admin';
  const isPortal = () => appMode === 'portal';
  const portal = { data: null, tab: 'dashboard', playerId: '', sessionId: '', convocationId: '', match: null, offset: 0, showHistory: false };
  const PORTAL_ERRORS = {
    not_played: 'Ce match n’est consultable que s’il a été joué.',
    not_called: 'Tu n’es pas convoqué à cette séance.',
    session_over: 'La séance est terminée : la présence ne peut plus être modifiée.',
    outside_window: 'Le questionnaire n’est pas ouvert en ce moment.',
    already_answered: 'Ce questionnaire a déjà été rempli.',
    not_present: 'Indique d’abord la présence à la séance.',
    session_closed: 'Cette séance est clôturée.',
    missing_answer: 'Réponds à toutes les questions obligatoires.',
    invalid_answer: 'Une réponse n’est pas valide.',
    invalid_answers: 'Une réponse n’est pas valide.',
    missing_rpe: 'Indique l’effort ressenti (RPE).',
    forbidden: 'Accès refusé.',
    session_not_found: 'Cette séance n’existe plus.',
  };
  const parisFormat = (iso, options) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...options }).format(new Date(iso));
  const parisTime = (iso) => parisFormat(iso, { hour: '2-digit', minute: '2-digit' });
  const portalNow = () => Date.now() + portal.offset;

  // Créneaux d’une séance pour le joueur (même règle que le serveur, qui reste seul juge).
  function portalWindows(session) {
    const start = new Date(session.starts_at).getTime();
    const end = new Date(session.ends_at).getTime();
    const now = portalNow();
    return {
      over: now > end,
      wellnessOpen: now >= start - 3600e3 && now <= end,
      wellnessBefore: now < start - 3600e3,
      wellnessOpensAt: new Date(start - 3600e3).toISOString(),
      workloadOpen: now >= end && now <= end + 86400e3,
      workloadBefore: now < end,
      workloadOpensAt: session.ends_at,
    };
  }

  const attendanceOf = (sessionId, playerId) => (admin.attendance || []).find((item) => item.session_id === sessionId && item.player_id === playerId);
  const responseOf = (list, sessionId, playerId) => (list || []).find((item) => item.session_id === sessionId && item.player_id === playerId);
  const isConvoked = (record) => !!record && record.status !== 'not_called';
  const isElsewhere = (record) => record?.status === 'called_u15' || record?.status === 'called_u15r1';
  // Motif d’absence : facultatif, donné par le joueur après « Absent » (après « 2026-12-24_motif_absence_relance.sql »).
  const ABSENCE_REASONS = [['ecole', 'École'], ['famille', 'Famille'], ['malade', 'Malade'], ['transport', 'Transport'], ['autre', 'Autre']];
  const absenceLabel = (key) => ABSENCE_REASONS.find(([value]) => value === key)?.[1] || '';
  function reasonPicker(session, record) {
    if (!record || record.status !== 'absent' || record.source === 'initial' || !('absence_reason' in record)) return '';
    return `<div class="reason-pick" role="group" aria-label="Motif de l’absence (facultatif)"><span>Pourquoi ? <small>(facultatif)</small></span>${ABSENCE_REASONS.map(([key, label]) => `<button type="button" data-action="portal-reason" data-id="${html(session.id)}" data-reason="${key}" aria-pressed="${record.absence_reason === key}">${label}</button>`).join('')}</div>`;
  }
  function portalStatus(record) {
    if (!record) return ['pending', 'Non convoqué'];
    if (record.status === 'present') return ['present', 'Présent'];
    if (record.status === 'injured') return ['injured', 'Blessé'];
    if (record.status === 'called_u15') return ['u15', 'Convoqué en U15D2'];
    if (record.status === 'called_u15r1') return ['u15', 'Convoqué en U15R1'];
    if (record.status === 'not_called') return ['not_called', 'Non convoqué'];
    return record.source === 'initial' ? ['pending', 'Présence à confirmer'] : ['absent', 'Absent'];
  }

  async function loadPortal() {
    const { data, error } = await client.rpc('player_portal');
    if (error) throw error;
    // Saison en cours uniquement (après « 2026-12-05_saisons_croissance.sql ») : les compteurs repartent à zéro.
    const season = data?.season;
    if (season?.starts_on) {
      const keep = (date) => !!date && date >= season.starts_on;
      data.sessions = (data.sessions || []).filter((session) => keep(session.session_date));
      const sessionIds = new Set(data.sessions.map((session) => session.id));
      ['attendance', 'wellness', 'workload'].forEach((key) => { data[key] = (data[key] || []).filter((row) => sessionIds.has(row.session_id)); });
      data.matches = (data.matches || []).filter((match) => keep(match.match_date));
      const matchIds = new Set(data.matches.map((match) => match.id));
      data.match_players = (data.match_players || []).filter((row) => matchIds.has(row.match_id));
    }
    portal.data = data || {};
    // Logos des clubs ajoutés par le staff (sans eux, l’écusson de repli s’affiche).
    try {
      const logos = await client.from('app_settings').select('key,value').like('key', 'logo_%');
      if (!logos.error) setClubLogos(logos.data);
    } catch { /* logos fournis avec l’appli */ }
    portal.offset = data?.now ? new Date(data.now).getTime() - Date.now() : 0;
    const players = data?.players || [];
    if (!players.some((player) => player.id === portal.playerId)) portal.playerId = players[0]?.id || '';
    // Les fonctions d’affichage de la fiche lisent l’objet « admin » : on n’y met que les données du joueur.
    admin = {
      players,
      questions: [],
      workloadQuestions: [],
      sessions: data?.sessions || [],
      responses: data?.wellness || [],
      workloadResponses: data?.workload || [],
      attendance: data?.attendance || [],
      measurements: data?.measurements || [],
      matches: data?.matches || [],
      matchPlayers: data?.match_players || [],
      profileSchemaReady: true,
      matchesSchemaReady: true,
      lineupSchemaReady: false,
      portalSchemaReady: true,
      accounts: [],
      accountLinks: [],
      account: { email: data?.profile?.email || '', profile: data?.profile || null },
    };
    // Fiche détaillée (après « 2026-12-10_espace_joueurs_fiche.sql ») : date de naissance, pied fort, photo, tests
    // physiques et blessures des seuls joueurs reliés au compte. Jamais de temps de jeu, ni d’observations du staff.
    try {
      const extra = await client.rpc('player_portal_extra');
      if (!extra.error && extra.data) {
        const byId = new Map((extra.data.players || []).map((row) => [row.id, row]));
        admin.players.forEach((player) => {
          const row = byId.get(player.id) || {};
          player.birth_date = row.birth_date || null;
          player.profile = Object.fromEntries(PORTAL_PROFILE_FIELDS.filter((key) => row[key] !== null && row[key] !== undefined && row[key] !== '').map((key) => [key, row[key]]));
        });
        (extra.data.photos || []).forEach((row) => photoCache.set(row.player_id, row.image));
        admin.tests = extra.data.tests || [];
        const saved = extra.data.test_settings;
        admin.testSettings = { hidden: saved?.hidden || [], custom: saved?.custom || [] };
        admin.testsReady = true;
        admin.injuries = extra.data.injuries || [];
        admin.injuryExtraReady = true;
        // Modifications par la famille (après « 2026-12-10_espace_joueurs_modif.sql ») : photo, infos, blessures.
        admin.portalCanEdit = extra.data.can_edit === true;
        admin.injuriesReady = true;
      }
    } catch { /* fiche simple si le script n’est pas encore exécuté */ }
    // Programme montré par le staff, travail à la maison et charges (après « 2026-12-22_travail_joueurs.sql »).
    try {
      const work = await client.rpc('player_work');
      if (!work.error && work.data) {
        admin.workReady = true;
        admin.shares = (work.data.shares || []).map((share) => ({ ...share, work: share.work || [] }));
        admin.workDone = work.data.done || [];
        admin.strength = (work.data.strength || []).filter((row) => Array.isArray(row.sets) && row.sets.length);
      }
    } catch { /* rien à montrer */ }
  }

  // Écran d’accueil d’un compte pas encore validé (ou refusé), dans la carte de connexion.
  function showAccessMessage(title, message) {
    const card = one('.access-card');
    if (!card) return;
    card.innerHTML = `<div class="access-brand"><img src="logo.svg" alt=""><div><strong>LA DUCHÈRE · U14</strong><span>Suivi U14</span></div></div><h1>${html(title)}</h1><p>${message}</p><button class="btn" type="button" id="access-logout">Se déconnecter</button>`;
    one('#access-logout').onclick = async () => { await client.auth.signOut({ scope: 'local' }); location.reload(); };
  }

  // ——— Voir l’espace d’un joueur ou d’un parent (administrateurs, lecture seule) ———
  // La page se recharge avec le compte choisi : le serveur (« admin_portal_view », après « 2026-12-24_voir_comme.sql »)
  // renvoie exactement ce que ce compte reçoit. Tout autre appel est coupé : rien ne peut être envoyé, ni lu dans ses
  // messages privés, et l’administrateur reste connecté à son propre compte.
  const VIEW_KEY = 'suivi-voir-compte';
  const VIEW_ACTIONS = new Set(['portal-session', 'portal-tab', 'portal-account', 'portal-history', 'portal-convocation', 'portal-match', 'portal-questionnaire', 'profile-tab', 'profile-test-cat', 'print-profile', 'close-dialog']);
  let viewAs = '';
  function quitAccountView(message = '') {
    try { sessionStorage.removeItem(VIEW_KEY); sessionStorage.setItem(`${VIEW_KEY}-retour`, message || 'ok'); } catch { /* stockage indisponible */ }
    location.reload();
  }
  function startAccountView(userId) {
    viewAs = userId;
    const rpc = client.rpc.bind(client);
    const refused = { data: null, error: { message: 'view_only' } };
    const asked = {};
    client.rpc = async (name, params) => {
      if (name === 'player_match') return rpc('admin_portal_match', { p_user_id: userId, p_match_id: params.p_match_id, p_player_id: params.p_player_id });
      if (name === 'player_portal') { Object.assign(asked, await rpc('admin_portal_view', { p_user_id: userId })); return asked.error ? { data: null, error: asked.error } : { data: asked.data.portal, error: null }; }
      if (name === 'player_portal_extra' && asked.data) return { data: asked.data.extra, error: null };
      if (name === 'player_work' && asked.data) return { data: asked.data.work, error: null };
      return refused;
    };
    const closed = () => { throw new Error('view_only'); };
    client.from = closed;
    Object.defineProperty(client, 'functions', { value: { invoke: async () => refused }, configurable: true });
    Object.defineProperty(client, 'storage', { value: { from: closed }, configurable: true });
    const stop = (event) => { event.preventDefault(); event.stopImmediatePropagation(); toast('Lecture seule : rien n’est envoyé.'); };
    window.addEventListener('click', (event) => {
      if (event.target.closest?.('[data-view-quit]')) { quitAccountView(); return; }
      const button = event.target.closest?.('[data-action], [data-work], [data-notif-action], [data-msg-action], [data-photo-file], label');
      if (!button) return;
      const { action, work } = button.dataset;
      const photo = button.matches('[data-photo-file]') || (button.matches('label') && button.querySelector('[data-photo-file]'));
      if (photo || (action && !VIEW_ACTIONS.has(action)) || (work && work !== 'exo') || button.matches('[data-notif-action], [data-msg-action]')) stop(event);
    }, true);
    window.addEventListener('submit', stop, true);
  }

  async function openPortal() {
    try {
      await loadPortal();
    } catch {
      if (viewAs) { quitAccountView('Cet espace ne peut pas être affiché pour le moment.'); return; }
      showAccessMessage('Espace joueurs indisponible', 'L’espace joueurs n’est pas encore ouvert. Réessaie plus tard ou contacte le staff.');
      return;
    }
    const profile = portal.data.profile;
    if (viewAs && (!profile || profile.status !== 'approved' || !admin.players.length)) { quitAccountView('Ce compte n’est pas encore relié à une fiche joueur.'); return; }
    const name = html(profile?.full_name || '');
    if (profile && STAFF_ROLES.has(profile.role) && profile.status !== 'rejected') {
      showAccessMessage('Compte en attente', `${name ? `Bonjour ${name}, ton` : 'Ton'} compte staff a bien été créé. L’administrateur de l’équipe doit le valider et choisir ton niveau d’accès : tu pourras ensuite te connecter à l’appli.`);
      return;
    }
    if (!profile || profile.status === 'pending' || (profile.status === 'approved' && !admin.players.length)) {
      showAccessMessage('Compte en attente', `${name ? `Bonjour ${name}, ton` : 'Ton'} compte a bien été créé. Le staff doit le valider et le relier à ta fiche joueur : tu pourras ensuite accéder à ton espace.`);
      return;
    }
    if (profile.status === 'rejected') {
      showAccessMessage('Accès non autorisé', 'Ce compte n’a pas accès à l’espace joueurs. Contacte le staff si tu penses qu’il s’agit d’une erreur.');
      return;
    }
    appMode = 'portal';
    one('.access-screen')?.remove();
    one('.shell')?.remove();
    let root = one('#portal-app');
    if (!root) {
      document.body.insertAdjacentHTML('beforeend', '<div id="portal-app" class="portal-app"><header class="secure-header"><div class="secure-brand"><img src="logo.svg" alt="Lyon-La Duchère"><strong>U14R1</strong></div><div class="secure-header-actions"><span id="portal-child"></span><button class="secure-search-btn" type="button" data-portal-tab="messages" title="Messagerie" aria-label="Messagerie" hidden>' + icon('message') + '</button><button class="secure-account" type="button" data-action="portal-account" aria-label="Ouvrir mon profil"></button></div></header><nav class="secure-nav" aria-label="Espace joueur"><button data-portal-tab="dashboard">' + icon('home') + 'Accueil</button><button data-portal-tab="fiche">' + icon('user') + 'Fiche joueur</button><button data-portal-tab="progress">' + icon('chart') + 'Mes progrès</button><button data-portal-tab="championnat">' + icon('ball') + 'Championnat</button></nav><main class="secure-content" id="portal-content"></main></div>');
      root = one('#portal-app');
      if (viewAs) root.insertAdjacentHTML('afterbegin', `<div class="view-bar" role="status"><span>Espace de <strong>${html(profile.full_name || contactText(profile.email))}</strong> · lecture seule</span><button type="button" data-view-quit>Quitter</button></div>`);
      root.addEventListener('click', handlePortalClick);
      root.addEventListener('change', (event) => {
        if (event.target.matches('[data-photo-file]')) { if (event.target.files[0]) uploadPlayerPhoto(event.target.dataset.photoFile, event.target.files[0]); return; }
        if (event.target.matches('#portal-player')) { portal.playerId = event.target.value; portal.sessionId = ''; portal.match = null; if (portal.tab === 'match') portal.tab = 'fiche'; if (portal.tab === 'session') portal.tab = 'dashboard'; renderPortal(); }
      });
    }
    renderPortal();
  }

  function renderPortal() {
    const root = one('#portal-app');
    if (!root) return;
    const profile = portal.data?.profile || {};
    const players = admin.players;
    const player = players.find((item) => item.id === portal.playerId);
    const badge = one('.secure-account', root);
    badge.textContent = profile.full_name ? initials(profile.full_name) : (profile.email || '?').slice(0, 2).toUpperCase();
    badge.classList.toggle('active', portal.tab === 'account');
    badge.title = `Mon profil${profile.full_name ? ` · ${profile.full_name}` : ''}`;
    one('#portal-child').innerHTML = players.length > 1
      ? `<select id="portal-player" class="portal-child-select" aria-label="Choisir l’enfant">${players.map((item) => `<option value="${html(item.id)}" ${item.id === portal.playerId ? 'selected' : ''}>${html(shortName(item.display_name))}</option>`).join('')}</select>`
      : '';
    const ficheLabel = profile.role === 'joueur' ? 'Ma fiche' : `Fiche de ${player ? shortName(player.display_name) : 'joueur'}`;
    many('[data-portal-tab]', root).forEach((button) => {
      if (button.dataset.portalTab === 'progress') button.innerHTML = icon('chart') + (profile.role === 'joueur' ? 'Mes progrès' : 'Progrès');
      if (button.dataset.portalTab === 'fiche') button.innerHTML = icon('user') + html(ficheLabel);
      if (button.dataset.portalTab === 'dashboard') { const unseen = unseenConvocations() + admin.players.reduce((sum, item) => sum + admin.sessions.filter((session) => answerSoon(session, item.id)).length + missingAvailability(item.id), 0); button.innerHTML = `${icon('home')}Accueil${unseen ? ` <span class="nav-count" title="Nouveautés : convocation ou séance à confirmer">${unseen}</span>` : ''}`; }
      button.classList.toggle('active', button.dataset.portalTab === portal.tab || ((portal.tab === 'session' || portal.tab === 'convocation') && button.dataset.portalTab === 'dashboard') || (portal.tab === 'match' && button.dataset.portalTab === (portal.matchFrom === 'dashboard' ? 'dashboard' : 'fiche')));
    });
    const content = one('#portal-content');
    if (portal.tab === 'fiche' && player) content.innerHTML = renderPlayerProfile(player.id);
    else if (portal.tab === 'progress' && player) content.innerHTML = renderPortalProgress(player);
    else if (portal.tab === 'account') content.innerHTML = renderPortalAccount();
    else if (portal.tab === 'session') content.innerHTML = renderPortalSession(portal.sessionId);
    else if (portal.tab === 'match') content.innerHTML = renderPortalMatch();
    else if (portal.tab === 'convocation') content.innerHTML = renderPortalConvocation(portal.convocationId);
    else if (portal.tab === 'championnat') content.innerHTML = renderChampionnat(false);
    else if (portal.tab === 'messages') content.innerHTML = renderMessaging();
    else content.innerHTML = renderPortalDashboard();
    markStickyColumns(content);
    updateMessagingBadges();
    startMessagingPolling();
    if (portal.tab === 'messages') { const thread = one('#msg-thread'); if (thread) thread.scrollTop = thread.scrollHeight; }
  }

  // Match joué : résultat, composition et changements, en lecture seule (sans la feuille de match).
  function renderPortalMatch() {
    const view = portal.match;
    if (!view?.match) return '<section class="secure-panel"><p class="secure-muted">Match introuvable.</p></section>';
    const match = view.match;
    // Les fonctions de composition lisent l’objet « admin » : on leur donne le temps du rendu les joueurs du match.
    const saved = admin;
    admin = { ...saved, players: (view.players || []).map((player) => ({ ...player, active: false })), matchPlayers: view.rows || [], matches: [match], lineupSchemaReady: false };
    let composition;
    // Pas de changements (minutes d’entrée et de sortie) : le temps de jeu n’est pas montré aux joueurs et aux parents.
    try {
      composition = renderComposition(match);
    } finally {
      admin = saved;
    }
    const details = [dateText(match.match_date), match.competition, HOME_AWAY[match.home_away], match.venue].filter(Boolean).map(html).join(' · ');
    return `<div class="portal-match"><div class="secure-title"><div><p class="eyebrow">Match · ${html(match.team)}</p><h1>${html(matchTitle(match))}</h1><p>${details}</p></div><button class="btn button-secondary" data-action="portal-tab" data-tab="${portal.matchFrom === 'dashboard' ? 'dashboard' : 'fiche'}">${portal.matchFrom === 'dashboard' ? 'Retour au tableau de bord' : 'Retour à la fiche'}</button></div><div class="match-hero"><div class="hero-club">${homeLogo()}<span>La Duchère</span>${teamBadge(match.team)}</div><strong>${scoreText(match)}</strong><div class="hero-club">${clubBadge(match.opponent)}<span>${html(match.opponent)}</span>${resultBadge(match)}</div></div><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Composition</p><h2>Équipe alignée</h2></div></div>${composition}</section></div>`;
  }

  // Séance à venir où le joueur convoqué n’a pas encore dit s’il vient : mise en avant jusqu’à sa réponse.
  // Séances du mois créées à l’avance : la réponse n’est réclamée que pour les 7 prochains jours (les suivantes restent dans la liste).
  const answerSoon = (session, playerId) => needsAnswer(session, playerId) && session.session_date <= shiftDays(todayKey(), 7);
  function needsAnswer(session, playerId) {
    const record = attendanceOf(session.id, playerId);
    return !!record && record.source === 'initial' && isConvoked(record) && !isElsewhere(record) && !portalWindows(session).over;
  }

  // Disponibilité : uniquement le prochain match U14R1 / amical, tant que sa convocation n’est pas envoyée.
  const portalAvailability = (matchId, playerId) => (portal.data?.availability || []).find((row) => row.match_id === matchId && row.player_id === playerId) || null;
  function availabilityMatches() {
    if (!Array.isArray(portal.data?.availability)) return [];
    const sent = new Set((portal.data?.convocations || []).map((convocation) => convocation.id));
    const next = (admin.matches || []).filter((match) => ['U14R1', 'Amical'].includes(match.team) && match.match_date >= portalTodayKey())
      .sort((a, b) => a.match_date.localeCompare(b.match_date) || String(a.created_at || '').localeCompare(String(b.created_at || '')))[0];
    return next && !sent.has(next.id) ? [next] : [];
  }
  const missingAvailability = (playerId) => availabilityMatches().filter((match) => !portalAvailability(match.id, playerId)).length;

  function renderPortalAvailability(playerId) {
    const matches = availabilityMatches();
    if (!matches.length) return '';
    const cards = matches.map((match) => {
      const answer = portalAvailability(match.id, playerId);
      const title = match.home_away === 'EXT' ? `${match.opponent} – La Duchère` : `La Duchère – ${match.opponent}`;
      const buttons = Object.entries(AVAILABILITY).map(([status, [label]]) => `<button type="button" class="rsvp avail-btn avail-btn-${status} ${answer?.status === status ? 'on' : ''}" data-action="portal-availability" data-id="${html(match.id)}" data-status="${status}" aria-pressed="${answer?.status === status}">${label}</button>`).join('');
      return `<article class="avail-card ${answer ? '' : 'avail-ask'}"><p class="avail-head">${icon('calendar')} ${answer ? 'Disponibilité donnée' : 'Es-tu disponible ?'} · ${[...new Set([match.team, match.competition])].map(html).join(' · ')}</p>${matchLogos(match.opponent, match.home_away)}<h3>${html(title)}</h3><p class="avail-when">${html(fullDateText(match.match_date))}${match.venue ? ` · ${html(match.venue)}` : ''}</p><div class="rsvp-group" role="group" aria-label="Disponibilité">${buttons}</div><input class="avail-comment" data-avail-comment="${html(match.id)}" maxlength="200" placeholder="Un mot pour le staff ? (facultatif, ex. retour de vacances le samedi)" value="${html(answer?.comment || '')}"></article>`;
    }).join('');
    return `<section class="portal-section"><h2>Disponibilité pour le prochain match</h2>${cards}</section>`;
  }

  // Bandeau « nouvelle séance » : même mise en avant qu’une convocation, avec les boutons de présence.
  function portalSessionHero(session, playerId) {
    const date = new Date(session.starts_at);
    const facts = [
      ['calendar', parisFormat(date, { weekday: 'long', day: 'numeric', month: 'long' })],
      scheduleText(session) ? ['clock', scheduleText(session)] : null,
      session.location ? ['pin', session.location] : null,
    ].filter(Boolean);
    return `<article class="session-hero" data-action="portal-session" data-id="${html(session.id)}" tabindex="0" role="button" aria-label="Ouvrir la séance ${html(session.title)}"><div class="convoc-hero-top"><span class="convoc-hero-kicker">${icon('bell')} Nouvelle séance · ${isMatch(session) ? 'Match' : 'Entraînement'}</span><span class="convoc-hero-new">À confirmer</span></div><h3>${html(session.title)}</h3><ul class="convoc-hero-facts">${facts.map(([glyph, text]) => `<li>${icon(glyph)}${glyph === 'pin' ? placeLink(text) : html(text)}</li>`).join('')}</ul>${session.details ? `<p class="session-hero-details">${icon('info')} ${html(session.details.length > 140 ? `${session.details.slice(0, 140)}…` : session.details)}</p>` : ''}<p class="session-hero-ask">Tu viens ?</p>${portalActions(session, playerId, true)}</article>`;
  }

  function portalSessionCard(session, playerId) {
    const record = attendanceOf(session.id, playerId);
    const [state, label] = portalStatus(record);
    const date = new Date(session.starts_at);
    const where = [scheduleText(session) || 'Horaires à venir', session.location].filter(Boolean);
    const pending = needsAnswer(session, playerId);
    return `<article class="portal-session ${pending ? 'ps-new' : ''}" data-action="portal-session" data-id="${html(session.id)}" tabindex="0"><div class="ps-date"><span>${parisFormat(date, { weekday: 'short' })}</span><strong>${parisFormat(date, { day: 'numeric' })}</strong><span>${parisFormat(date, { month: 'short' })}</span></div><div class="ps-body">${pending ? '<p class="ps-new-badge">' + icon('bell') + ' Nouvelle séance · indique ta présence</p>' : ''}<p class="ps-type">${isMatch(session) ? 'Match' : 'Entraînement'} · ${html(session.title)}</p><h3>${html(where[0])}</h3>${where[1] ? `<p class="ps-place">${html(where[1])}</p>` : ''}${session.details ? `<p class="ps-details">${icon('info')} ${html(session.details.length > 90 ? `${session.details.slice(0, 90)}…` : session.details)}</p>` : ''}<div class="ps-status"><span class="att-chip att-${state}">${label}</span></div>${portalActions(session, playerId, true)}</div></article>`;
  }

  // Boutons de présence et de questionnaires d’une séance pour un joueur.
  function portalActions(session, playerId, compact = false) {
    const record = attendanceOf(session.id, playerId);
    if (!isConvoked(record) || isElsewhere(record)) return '';
    const win = portalWindows(session);
    const wellness = responseOf(admin.responses, session.id, playerId);
    const workload = responseOf(admin.workloadResponses, session.id, playerId);
    const open = session.status === 'open';
    const confirmedPresent = record.status === 'present' || record.source === 'initial';
    const rsvp = !win.over
      ? `<div class="rsvp-group" role="group" aria-label="Présence">${[['present', 'Présent'], ['absent', 'Absent'], ['injured', 'Blessé']].map(([value, text]) => {
        const on = record.status === value && record.source !== 'initial';
        return `<button type="button" class="rsvp rsvp-${value} ${on ? 'on' : ''}" data-action="portal-rsvp" data-id="${html(session.id)}" data-status="${value}" aria-pressed="${on}">${text}</button>`;
      }).join('')}</div>`
      : '';
    const questionnaire = (kind, done, isOpen, before, opensAt) => {
      const name = kind === 'wellness' ? 'Wellness' : 'Charge';
      if (done) return `<span class="q-chip q-done">${name} ✓</span>`;
      if (!open || !confirmedPresent) return '';
      if (isOpen) return `<button type="button" class="btn secure-small" data-action="portal-questionnaire" data-kind="${kind}" data-id="${html(session.id)}">${kind === 'wellness' ? 'Répondre au wellness' : 'Questionnaire de charge'}</button>`;
      if (before) return `<span class="q-chip q-later">${name} dès ${parisTime(opensAt)}${compact && new Date(opensAt).toDateString() !== new Date(portalNow()).toDateString() ? ` le ${parisFormat(opensAt, { day: 'numeric', month: 'short' })}` : ''}</span>`;
      return `<span class="q-chip q-closed">${name} fermé</span>`;
    };
    const items = [
      questionnaire('wellness', wellness, win.wellnessOpen, win.wellnessBefore, win.wellnessOpensAt),
      questionnaire('workload', workload, win.workloadOpen, win.workloadBefore, win.workloadOpensAt),
    ].filter(Boolean).join('');
    return `${rsvp}${win.over ? '' : reasonPicker(session, record)}${items ? `<div class="q-group">${items}</div>` : ''}`;
  }

  // Après l’envoi : merci et une phrase utile, d’après les réponses précédentes du joueur.
  function showAnswerAdvice(session, kind, questions, answers, playerId) {
    const order = new Map(admin.sessions.map((item) => [item.id, item.starts_at]));
    const earlier = (kind === 'wellness' ? admin.responses : admin.workloadResponses)
      .filter((row) => row.player_id === playerId && row.session_id !== session.id && order.get(row.session_id) < session.starts_at)
      .sort((a, b) => order.get(a.session_id).localeCompare(order.get(b.session_id)));
    const text = kind === 'wellness'
      ? wellnessAdvice(questions, answers, earlier.map((row) => row.answers))
      : effortAdvice(answers[questions.find((question) => question.metricKey === 'rpe')?.id], earlier.filter((row) => row.rpe != null).map((row) => row.rpe));
    if (!text) { toast('Réponses envoyées. Merci !'); return; }
    const child = portal.data?.profile?.role === 'joueur' ? '' : `<p class="secure-muted">Message pour ${html(shortName(admin.players.find((item) => item.id === playerId)?.display_name || ''))}</p>`;
    openDialog(`<div class="answer-advice"><div class="advice-ok">${icon('check')}</div><h2>Merci, c’est envoyé !</h2>${child}<p class="advice-text">${html(text)}</p><button class="btn" type="button" data-action="close-dialog">Fermer</button></div>`);
  }

  function renderPortalDashboard() {
    const playerId = portal.playerId;
    const player = admin.players.find((item) => item.id === playerId);
    const now = portalNow();
    const sessions = admin.sessions.filter((session) => isConvoked(attendanceOf(session.id, playerId)));
    const upcoming = sessions.filter((session) => new Date(session.ends_at).getTime() >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    // Nouvelles séances sans réponse : en bandeau tout en haut (comme une convocation) jusqu’à la réponse du joueur.
    const pending = upcoming.filter((session) => answerSoon(session, playerId));
    const others = upcoming.filter((session) => !answerSoon(session, playerId));
    const pendingBlock = pending.length ? `<section class="portal-section"><h2>Nouvelle${pending.length > 1 ? 's' : ''} séance${pending.length > 1 ? 's' : ''} à confirmer</h2>${pending.map((session) => portalSessionHero(session, playerId)).join('')}</section>` : '';
    const past = sessions.filter((session) => new Date(session.ends_at).getTime() < now).sort((a, b) => b.starts_at.localeCompare(a.starts_at)).slice(0, 5);
    const greeting = portal.data?.profile?.role === 'joueur' ? `Salut ${html(shortName(player?.display_name || ''))} !` : `Suivi de ${html(shortName(player?.display_name || ''))}`;
    return `<div class="secure-title"><div><p class="eyebrow page-label">Tableau de bord</p><h1>${greeting}</h1></div></div>${notifBanner()}${pendingBlock}${renderPortalConvocations(playerId)}${renderPortalAvailability(playerId)}${renderPortalWork(playerId)}${lastPlayedMatch() ? `<section class="portal-section"><h2>Dernier match</h2>${lastMatchCard(lastPlayedMatch(), 'portal-match')}</section>` : ''}<section class="portal-section"><h2>Prochaines séances</h2>${others.length ? others.map((session) => portalSessionCard(session, playerId)).join('') : `<p class="secure-muted portal-empty">${pending.length ? 'Aucune autre séance prévue.' : 'Aucune séance prévue pour le moment.'}</p>`}</section>${past.length ? `<section class="portal-section"><h2>Dernières séances</h2>${past.map((session) => portalSessionCard(session, playerId)).join('')}</section>` : ''}`;
  }

  let strengthExo = '';
  const kgText = (value) => (Number(value) ? `${fr(value, Number(value) % 1 ? 1 : 0)} kg` : 'poids du corps');
  // « 3 × 10 à 20 kg, 8 à 22,5 kg » : les séries identiques qui se suivent sont regroupées.
  function setsText(sets) {
    const groups = [];
    (sets || []).forEach((set) => { const last = groups.at(-1); if (last && last.kg === set.kg && last.reps === set.reps) last.count += 1; else groups.push({ ...set, count: 1 }); });
    return groups.map((group) => `${group.count > 1 ? `${group.count} × ` : ''}${group.reps} ${Number(group.kg) ? `à ${kgText(group.kg)}` : 'au poids du corps'}`).join(', ');
  }
  const strengthOf = (playerId) => (admin.strength || []).filter((row) => row.player_id === playerId).sort((a, b) => a.performed_on.localeCompare(b.performed_on));
  const strengthTop = (row) => Math.max(...row.sets.map((set) => Number(set.kg) || 0));
  const strengthVolume = (row) => row.sets.reduce((sum, set) => sum + (Number(set.kg) || 0) * (Number(set.reps) || 0), 0);
  const canEditStrength = (row) => (isPortal() ? row.source !== 'staff' : !readOnly);
  function renderStrength(player) {
    if (!admin.workReady) return '';
    const rows = strengthOf(player.id);
    const names = [...new Set(rows.map((row) => row.exercise))].sort((a, b) => a.localeCompare(b, 'fr'));
    if (!names.includes(strengthExo)) strengthExo = rows.at(-1)?.exercise || '';
    const mine = rows.filter((row) => row.exercise === strengthExo);
    // Un point par jour : la meilleure charge et le volume total de la journée.
    const days = [...new Set(mine.map((row) => row.performed_on))].map((date) => { const list = mine.filter((row) => row.performed_on === date); return { date, top: Math.max(...list.map(strengthTop)), volume: list.reduce((sum, row) => sum + strengthVolume(row), 0), reps: Math.max(...list.flatMap((row) => row.sets.map((set) => Number(set.reps) || 0))) }; });
    const loaded = days.some((day) => day.top > 0);
    const [key, unit] = loaded ? ['top', 'kg'] : ['reps', 'répétitions'];
    const [first, last] = [days[0], days.at(-1)];
    const delta = days.length > 1 ? Math.round((last[key] - first[key]) * 10) / 10 : null;
    const summary = last ? `<p class="strength-sum">Dernière fois, le ${dateText(last.date)} : <strong>${loaded ? kgText(last.top) : `${last.reps} répétitions`}</strong>${delta === null ? '' : ` · ${delta > 0 ? '+' : ''}${fr(delta, delta % 1 ? 1 : 0)} ${unit} depuis le ${dateText(first.date)}`}</p>` : '';
    const chart = (title, field, label) => renderMetricTrend(title, days.slice(-10).map((day) => ({ date: day.date, value: day[field] })), label, field === 'top' && days.some((day) => day.top % 1) ? 1 : 0);
    const charts = !last ? '' : `<div class="metric-charts strength-charts">${loaded ? `${chart('Charge la plus lourde (kg)', 'top', 'kg')}${chart('Volume : kg × répétitions', 'volume', 'kg')}` : chart('Répétitions par série (maximum)', 'reps', 'répétitions')}</div>`;
    const list = [...mine].reverse().slice(0, 20).map((row) => `<li><div><strong>${dateText(row.performed_on)}</strong> ${html(setsText(row.sets))}${row.note ? `<small>${html(row.note)}</small>` : ''}</div>${canEditStrength(row) ? `<span><button type="button" class="btn button-secondary secure-small" data-work="edit" data-id="${html(row.id)}">Modifier</button><button type="button" class="btn button-secondary secure-small" data-work="delete" data-id="${html(row.id)}">Supprimer</button></span>` : isPortal() ? '<small>Saisi par le staff</small>' : ''}</li>`).join('');
    return `<section class="secure-panel" id="strength-panel"><div class="secure-title"><div><p class="eyebrow">Musculation</p><h2>Charges et progression</h2></div>${!isPortal() && readOnly ? '' : `<button class="btn" type="button" data-work="new" data-player="${html(player.id)}">+ Noter une charge</button>`}</div>${names.length ? `<div class="prog-chips" role="group" aria-label="Exercice">${names.map((name) => `<button type="button" class="btn secure-small ${name === strengthExo ? '' : 'button-secondary'}" aria-pressed="${name === strengthExo}" data-work="exo" data-name="${html(name)}">${html(name)}</button>`).join('')}</div>${summary}${charts}<ul class="strength-list">${list}</ul>` : '<p class="secure-muted">Aucune charge notée pour l’instant.</p>'}</section>`;
  }
  const reloadWork = async () => { if (isPortal()) await refreshPortal(); else { await loadAdmin(); renderAdmin(); } };
  const STRENGTH_LIST = ['Goblet squat', 'Squat barre', 'Squat avant', 'Fente avant', 'Fente bulgare', 'Soulevé de terre roumain', 'Hip thrust', 'Montée sur banc', 'Mollets debout', 'Développé couché', 'Développé haltères', 'Développé militaire', 'Pompes', 'Rowing haltère', 'Tirage vertical', 'Traction'];
  function openStrengthDialog(playerId, row, preset = '') {
    const history = strengthOf(playerId);
    const names = [...new Set([...history.map((item) => item.exercise), ...STRENGTH_LIST])];
    const start = row?.exercise || preset || '';
    const lastSets = (name) => history.filter((item) => item.exercise === name).at(-1)?.sets;
    const line = (set, index) => `<div class="strength-set"><span>Série ${index + 1}</span><label>Charge (kg)<input data-kg type="number" inputmode="decimal" min="0" max="300" step="0.5" value="${html(set?.kg ?? '')}" placeholder="0"></label><label>Répétitions<input data-reps type="number" inputmode="numeric" min="1" max="100" value="${html(set?.reps ?? '')}" required></label><button type="button" data-drop aria-label="Retirer la série ${index + 1}">✕</button></div>`;
    const dialog = openDialog(`<form id="strength-form"><h2>${row ? 'Modifier une charge' : 'Noter une charge'}</h2><p>Laisse la charge vide pour un exercice au poids du corps.${isPortal() ? ' La technique passe avant le poids : augmente avec l’accord du staff.' : ''}</p><div class="measure-fields"><label class="secure-field">Exercice<input name="exercise" list="strength-names" maxlength="60" required autocomplete="off" value="${html(start)}" placeholder="Ex. Goblet squat"></label><datalist id="strength-names">${names.map((name) => `<option value="${html(name)}">`).join('')}</datalist><label class="secure-field">Date<input name="date" type="date" required max="${todayKey()}" value="${html(row?.performed_on || todayKey())}"></label></div><p class="secure-muted" data-last></p><div data-sets></div><button type="button" class="btn button-secondary secure-small" data-add>+ Série</button><label class="secure-field">Remarque (facultatif)<input name="note" maxlength="200" value="${html(row?.note || '')}"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer la charge</button></div></form>`);
    const form = one('#strength-form', dialog);
    const box = one('[data-sets]', dialog);
    const read = () => many('.strength-set', box).map((item) => ({ kg: one('[data-kg]', item).value, reps: one('[data-reps]', item).value }));
    const draw = (sets) => { box.innerHTML = sets.map(line).join(''); one('[data-add]', dialog).hidden = sets.length >= 12; many('[data-drop]', box).forEach((button, index) => { button.hidden = sets.length < 2; button.onclick = () => draw(read().filter((_, at) => at !== index)); }); };
    const remind = () => { const sets = row ? null : lastSets(form.elements.exercise.value.trim()); one('[data-last]', dialog).textContent = sets ? `La dernière fois : ${setsText(sets)}` : ''; };
    draw(row?.sets || [{}, {}, {}]);
    remind();
    form.elements.exercise.oninput = remind;
    // Une nouvelle série reprend la précédente : il n’y a que ce qui change à corriger.
    one('[data-add]', dialog).onclick = () => { const sets = read(); draw([...sets, { ...sets.at(-1) }]); };
    // Première série remplie : les suivantes, encore vides, se remplissent pareil.
    box.onchange = (event) => { const key = event.target.matches('[data-kg]') ? 'kg' : 'reps'; if (event.target.closest('.strength-set') !== box.firstElementChild) return; draw(read().map((set) => ({ ...set, [key]: set[key] === '' ? event.target.value : set[key] }))); };
    form.onsubmit = async (event) => {
      event.preventDefault();
      const sets = read().map((set) => ({ kg: Number(set.kg) || 0, reps: Number(set.reps) }));
      const value = { performed_on: form.elements.date.value, exercise: form.elements.exercise.value.trim(), sets, note: form.elements.note.value.trim() };
      const submit = one('[type=submit]', form);
      submit.disabled = true;
      const { error } = isPortal()
        ? await client.rpc('player_save_strength', { p_player: playerId, p_id: row?.id || null, p_date: value.performed_on, p_exercise: value.exercise, p_sets: sets, p_note: value.note })
        : row ? await client.from('player_strength').update({ ...value, updated_at: new Date().toISOString() }).eq('id', row.id) : await client.from('player_strength').insert({ ...value, player_id: playerId, source: 'staff' });
      submit.disabled = false;
      if (error) { one('#dialog-error', dialog).textContent = rpcMessage(error, WORK_ERRORS, 'Enregistrement impossible : rien n’a été enregistré.'); return; }
      strengthExo = value.exercise;
      dialog.close();
      await reloadWork();
      toast('Charge enregistrée.');
    };
  }
  const WORK_ERRORS = { invalid_date: 'Date invalide.', invalid_exercise: 'Donne le nom de l’exercice.', invalid_sets: 'Vérifie les charges (0 à 300 kg) et les répétitions (1 à 100).', too_many: 'Trop de saisies pour ce jour.', not_allowed: 'Cette ligne a été saisie par le staff : tu ne peux pas la modifier.', work_not_found: 'Ce travail n’existe plus : actualise la page.' };
  const workKey = (share, item) => `${share.key}:${item.id}`;
  const workDone = (share, item, playerId) => (admin.workDone || []).find((row) => row.item_key === workKey(share, item) && row.player_id === playerId);
  // Travail d’un joueur, du plus urgent au plus lointain.
  const portalWork = (playerId) => (admin.shares || []).flatMap((share) => share.work.filter((item) => item.for.includes(playerId)).map((item) => ({ share, item, done: workDone(share, item, playerId) }))).sort((a, b) => (a.item.due || a.share.date).localeCompare(b.item.due || b.share.date));
  function workCard({ share, item, done }) {
    const late = !done && item.due && item.due < todayKey();
    return `<article class="work-card ${done ? 'is-done' : ''}"><div><h3>${html(item.title)}</h3>${item.detail ? `<p>${html(item.detail)}</p>` : ''}${item.due ? `<small class="${late ? 'is-late' : ''}">${late ? 'À faire depuis' : 'Pour'} le ${parisFormat(`${item.due}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' })}</small>` : ''}</div><div class="secure-actions">${item.log ? `<button type="button" class="btn button-secondary" data-work="new" data-player="${html(portal.playerId)}" data-name="${html(item.title)}">Noter mes charges</button>` : ''}<button type="button" class="btn ${done ? 'button-secondary' : ''}" data-work="done" data-key="${html(workKey(share, item))}" data-done="${done ? '' : '1'}" aria-pressed="${!!done}">${done ? 'Fait ✓' : 'Marquer comme fait'}</button></div></article>`;
  }
  function renderPortalWork(playerId) {
    const recent = shiftDays(todayKey(), -3);
    const list = portalWork(playerId).filter(({ share, item, done }) => (done ? done.done_at.slice(0, 10) >= recent : (item.due || share.date) >= shiftDays(todayKey(), -14)));
    return list.length ? `<section class="portal-section"><h2>Travail à la maison</h2>${list.map(workCard).join('')}</section>` : '';
  }
  // Page d’une séance côté joueur : seulement ce que le staff a choisi de montrer.
  function renderPortalProgram(session, playerId) {
    const share = (admin.shares || []).find((item) => item.session_id === session.id);
    if (!share) return '';
    const work = portalWork(playerId).filter((row) => row.share === share);
    if (!share.theme && !share.gear && !work.length) return '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Au programme</p><h2>${share.theme ? html(share.theme) : 'Ce qu’il faut préparer'}</h2></div></div>${share.gear ? `<div class="portal-details"><span>À apporter</span><p>${html(share.gear)}</p></div>` : ''}${work.length ? `<h3 class="work-title">Travail à la maison</h3>${work.map(workCard).join('')}` : ''}</section>`;
  }
  // ——— Convocations dans l’espace joueur ———
  const portalTodayKey = () => new Date(portalNow()).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
  const myConvocationStatus = (convocation, playerId) => (convocation.mine || []).find((row) => row.player_id === playerId)?.status || 'non_convoque';
  // Notification : convocation envoyée (ou renvoyée) pas encore ouverte, pour un joueur convoqué.
  const isNewConvocation = (convocation, playerId) => {
    const mine = (convocation.mine || []).find((row) => row.player_id === playerId);
    return !!mine && mine.status !== 'non_convoque' && !mine.seen && convocation.match_date >= portalTodayKey();
  };
  const unseenConvocations = () => (portal.data?.convocations || [])
    .filter((convocation) => admin.players.some((player) => isNewConvocation(convocation, player.id))).length;

  function convocationStatusChip(status) {
    const tone = status === 'convoque' ? 'present' : status === 'non_convoque' ? 'not_called' : 'u15';
    return `<span class="att-chip att-${tone}">${convocationLabel(status)}</span>`;
  }
  // Convocation : bandeau aux couleurs du club, distinct des cartes de séance (et animé tant qu’elle n’est pas ouverte).
  const isU15Status = (status) => status === 'u15_d2' || status === 'u15_r1';
  const u15Team = (status) => (status === 'u15_d2' ? 'U15-D2' : 'U15-R1');
  // Infos affichées au joueur : celles du match U15 s’il y est convoqué, sinon celles du match U14.
  function convocationView(convocation, status) {
    if (!isU15Status(status)) {
      return {
        opponent: convocation.opponent, title: convocation.home_away === 'EXT' ? `${convocation.opponent} – La Duchère` : `La Duchère – ${convocation.opponent}`,
        date: convocation.match_date, kickoff: convocation.kickoff_time, meetingTime: convocation.meeting_time,
        meetingPlace: convocation.meeting_place, homeAway: convocation.home_away, venue: convocation.venue, note: convocation.convocation_note,
      };
    }
    const info = convocation[`${status}_info`] || {};
    const team = u15Team(status);
    return {
      opponent: info.opponent || '', title: info.opponent ? (info.home_away === 'EXT' ? `${info.opponent} – La Duchère ${team}` : `La Duchère ${team} – ${info.opponent}`) : `Match ${team}`,
      date: info.match_date || '', kickoff: info.kickoff_time || '', meetingTime: info.meeting_time || '',
      meetingPlace: info.meeting_place || '', homeAway: info.home_away || '', venue: info.venue || '', note: info.note || '',
      missing: !hasU15Info(info),
    };
  }

  function portalConvocationCard(convocation, playerId) {
    const status = myConvocationStatus(convocation, playerId);
    const fresh = isNewConvocation(convocation, playerId);
    const called = status !== 'non_convoque';
    const u15 = isU15Status(status);
    const view = convocationView(convocation, status);
    const meeting = [timeText(view.meetingTime), view.meetingPlace].filter(Boolean).join(' · ');
    const facts = [
      ['calendar', view.date ? fullDateText(view.date) : 'Date à confirmer par le staff'],
      view.kickoff ? ['ball', `Coup d’envoi ${timeText(view.kickoff)}`] : null,
      meeting ? ['pin', `RDV ${meeting}`, view.meetingPlace] : null,
    ].filter(Boolean);
    const statusText = status === 'convoque' ? '✓ Convoqué' : status === 'non_convoque' ? 'Non convoqué' : `✓ Convoqué en ${u15Team(status)}`;
    const kicker = u15 ? `${icon('megaphone')} Convocation ${u15Team(status)}` : `${icon('megaphone')} Convocation · ${[...new Set([convocation.team, convocation.competition])].map(html).join(' · ')}`;
    return `<article class="convoc-hero ${called ? 'is-called' : 'is-not-called'} ${u15 ? 'is-u15' : ''} ${fresh ? 'is-new' : ''}" data-action="portal-convocation" data-id="${html(convocation.id)}" tabindex="0" role="button" aria-label="Ouvrir la convocation ${html(view.title)}"><div class="convoc-hero-top"><span class="convoc-hero-kicker">${kicker}</span>${fresh ? '<span class="convoc-hero-new">Nouveau</span>' : ''}</div>${u15 ? `<p class="convoc-u15-banner">Convoqué avec les ${u15Team(status)} (pas avec les U14)</p>` : ''}${matchLogos(view.opponent, view.homeAway)}<h3>${html(view.title)}</h3>${!u15 && convocation.label ? `<p class="convoc-hero-label">${html(convocation.label)}</p>` : ''}<ul class="convoc-hero-facts">${facts.map(([glyph, text, place]) => `<li>${icon(glyph)}${place ? html(text).replace(html(place), () => placeLink(place, view.homeAway === 'EXT' ? view.opponent : '')) : html(text)}</li>`).join('')}</ul>${u15 && view.missing ? '<p class="convoc-hero-label">Les détails du match U15 seront précisés par le staff.</p>' : ''}<div class="convoc-hero-bottom"><span class="convoc-hero-status">${html(statusText)}</span><span class="convoc-hero-open">Voir la convocation →</span></div></article>`;
  }

  function renderPortalConvocations(playerId) {
    const list = (portal.data?.convocations || []).filter((convocation) => convocation.match_date >= portalTodayKey());
    if (!list.length) return '';
    return `<section class="portal-section convoc-section"><h2>Convocations</h2>${list.map((convocation) => portalConvocationCard(convocation, playerId)).join('')}</section>`;
  }

  function renderPortalConvocation(matchId) {
    const convocation = (portal.data?.convocations || []).find((item) => item.id === matchId);
    if (!convocation) { portal.tab = 'dashboard'; return renderPortalDashboard(); }
    const player = admin.players.find((item) => item.id === portal.playerId);
    const name = html(shortName(player?.display_name || ''));
    const status = myConvocationStatus(convocation, portal.playerId);
    const u15 = isU15Status(status);
    const view = convocationView(convocation, status);
    const info = (title, value) => `<div><span>${title}</span><strong>${value}</strong></div>`;
    const group = (value, title) => {
      const names = (convocation.squad || []).filter((row) => row.status === value).map((row) => row.name);
      return names.length ? `<div class="convoc-group"><strong>${title} (${names.length})</strong><ul>${names.map((item) => `<li>${html(item)}</li>`).join('')}</ul></div>` : '';
    };
    const message = status === 'non_convoque'
      ? `${name} n’est pas convoqué pour ce match.`
      : status === 'convoque' ? `${name} est convoqué pour ce match.` : `${name} est convoqué en ${u15Team(status)}, pas avec les U14.`;
    const details = `<div class="portal-info">${info('Date', html(view.date ? fullDateText(view.date) : 'À confirmer'))}${info('Coup d’envoi', html(timeText(view.kickoff) || 'À venir'))}${info('Rendez-vous', [html(timeText(view.meetingTime)), placeLink(view.meetingPlace)].filter(Boolean).join(' · ') || 'À venir')}${info('Match', [html(HOME_AWAY[view.homeAway]), placeLink(view.venue, view.homeAway === 'EXT' ? view.opponent : '')].filter(Boolean).join(' · ') || 'À venir')}</div>${view.note ? `<div class="portal-details"><span>Infos du staff</span><p>${html(view.note)}</p></div>` : ''}`;
    const head = u15
      ? `<section class="u15-hero"><p class="u15-hero-kicker">${icon('megaphone')} Convocation ${u15Team(status)}</p><h2>${name} est convoqué en ${u15Team(status)}</h2><p class="u15-hero-match">${html(view.title)}</p>${view.missing ? '<p>Les détails du match U15 seront précisés par le staff.</p>' : ''}</section><section class="secure-panel u15-panel"><div class="secure-title"><div><p class="eyebrow">Match ${u15Team(status)}</p><h2>Infos de la convocation</h2></div></div>${details}</section>`
      : `<section class="secure-panel convoc-status-panel convoc-status-${html(status)}"><p class="convoc-message">${convocationStatusChip(status)} <span>${message}</span></p></section><section class="secure-panel">${details}</section>`;
    const u14Reminder = u15 ? `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Pour info · match U14</p><h2>${html(matchTitle(convocation))}</h2><p>${html(fullDateText(convocation.match_date))}${convocation.kickoff_time ? ` · coup d’envoi ${html(timeText(convocation.kickoff_time))}` : ''}</p></div></div></section>` : '';
    return `<div class="secure-title"><div><p class="eyebrow">Convocation · ${u15 ? u15Team(status) : html(convocation.team)}</p>${matchLogos(view.opponent, view.homeAway)}<h1>${html(view.title)}</h1></div><button class="btn button-secondary" data-action="portal-tab" data-tab="dashboard">Retour</button></div>${head}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Groupe</p><h2>Joueurs convoqués</h2></div></div>${group('convoque', 'Convoqués U14') || '<p class="secure-muted">La liste n’est pas encore connue.</p>'}${group('u15_d2', 'Convoqués en U15-D2')}${group('u15_r1', 'Convoqués en U15-R1')}</section>${u14Reminder}`;
  }

  // Détail d’une séance : informations, présence, questionnaires et récapitulatif des réponses.
  function renderPortalSession(sessionId) {
    const session = admin.sessions.find((item) => item.id === sessionId);
    if (!session) { portal.tab = 'dashboard'; return renderPortalDashboard(); }
    const playerId = portal.playerId;
    const record = attendanceOf(session.id, playerId);
    const [state, label] = portalStatus(record);
    const wellness = responseOf(admin.responses, session.id, playerId);
    const workload = responseOf(admin.workloadResponses, session.id, playerId);
    const info = (title, value) => `<div><span>${title}</span><strong>${value}</strong></div>`;
    const answerValue = (question, value) => {
      if (value === undefined || value === null || value === '') return '<span class="secure-muted">—</span>';
      if (question.type === 'scale') return `${html(value)} / ${html(question.scaleMax)}`;
      return html(value);
    };
    const wellnessRecap = wellness
      ? `<div class="recap-list">${(session.form_snapshot || []).map((question) => `<div><span>${html(question.prompt)}</span><strong>${answerValue(question, wellness.answers?.[question.id])}</strong></div>`).join('')}${wellnessScore(session, wellness) !== null ? `<div><span>Score wellness</span><strong>${toneBadge(wellnessTone(wellnessScore(session, wellness)), `${fr(wellnessScore(session, wellness))} %`)}</strong></div>` : ''}${wellness.note ? `<div><span>Note au staff</span><strong class="recap-note">${html(wellness.note)}</strong></div>` : ''}</div>`
      : '<p class="secure-muted">Pas encore de réponse.</p>';
    const workloadQuestions = (session.workload_snapshot || []).filter((question) => question.metricKey !== 'duration_minutes');
    const workloadRecap = workload
      ? `<div class="recap-list">${workloadQuestions.map((question) => `<div><span>${html(question.metricKey === 'rpe' ? 'Effort ressenti (RPE)' : question.prompt)}</span><strong>${answerValue(question, workload.answers?.[question.id] ?? (question.metricKey === 'rpe' ? workload.rpe : undefined))}</strong></div>`).join('')}<div><span>Durée</span><strong>${workload.duration_minutes ? `${workload.duration_minutes} min` : '—'}</strong></div><div><span>Charge</span><strong>${workload.training_load == null ? '—' : toneBadge(sessionLoadTone(Number(workload.training_load), session), `${fr(workload.training_load, 0)} UA`)}</strong></div></div>`
      : '<p class="secure-muted">Pas encore de réponse.</p>';
    return `<div class="secure-title"><div><p class="eyebrow">${isMatch(session) ? 'Match' : 'Entraînement'}</p><h1>${html(session.title)}</h1></div><button class="btn button-secondary" data-action="portal-tab" data-tab="dashboard">Retour</button></div><section class="secure-panel"><div class="portal-info">${info('Date', parisFormat(session.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${info('Horaires', html(scheduleText(session) || 'À venir'))}${info('Lieu', placeLink(session.location) || 'À venir')}${info('Présence', `<span class="att-chip att-${state}">${label}</span>`)}</div>${session.details ? `<div class="portal-details"><span>Infos complémentaires</span><p>${html(session.details)}</p></div>` : ''}${portalActions(session, playerId)}</section>${renderPortalProgram(session, playerId)}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Avant la séance</p><h2>Questionnaire wellness</h2></div></div>${wellnessRecap}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Après la séance</p><h2>Questionnaire de charge</h2></div></div>${workloadRecap}</section>`;
  }

  // « Mes progrès » : chaque test comparé aux mesures précédentes du joueur, jamais aux autres joueurs.
  function renderPortalProgress(player) {
    const mine = portal.data?.profile?.role === 'joueur';
    const STATES = { better: ['En progrès', 'is-better'], stable: ['Stable', ''], lower: ['En baisse', 'is-lower'], first: ['1re mesure', ''] };
    const count = { better: 0, stable: 0, lower: 0 };
    const gap = (value, unit) => `${value > 0 ? '+' : ''}${tv(value)}${unit ? ` ${html(unit)}` : ''}`;
    const groups = testCatalog(testSettings()).map(([name, tests]) => {
      const cards = tests.map(([key, label, unit]) => {
        const history = testHistory(player.id, key);
        const progress = ownProgress(history, !!testInfo()[key]?.lower);
        if (!progress) return '';
        const [text, tone] = STATES[progress.state];
        if (progress.state !== 'first') count[progress.state] += 1;
        const lines = progress.state === 'first'
          ? `<p>Mesuré le ${dateText(progress.last.date)}. La prochaine mesure montrera l’évolution.</p>`
          : `<p><strong>${gap(progress.delta, unit)}</strong> depuis le ${dateText(progress.previous.date)} (${tv(progress.previous.value)})</p>${history.length > 2 ? `<p>${gap(progress.last.value - progress.first.value, unit)} depuis la première mesure, le ${dateText(progress.first.date)}</p>` : ''}`;
        return `<article class="own-card"><header><h3>${html(label)}</h3><span class="own-state ${tone}">${progress.record ? 'Record' : text}</span></header><p class="own-value">${tv(progress.last.value)}${unit ? ` <span>${html(unit)}</span>` : ''}</p>${lines}${testInfo()[key]?.lower ? '<p class="secure-muted">Plus le chiffre est petit, mieux c’est.</p>' : ''}${history.length > 1 ? `<details><summary>Voir la courbe</summary>${renderMetricTrend(label, history, unit || '', 2)}</details>` : ''}</article>`;
      }).join('');
      return cards ? `<section class="portal-section"><h2>${html(name)}</h2><div class="own-list">${cards}</div></section>` : '';
    }).join('');
    const heights = measurementsFor(player.id).filter((row) => row.height_cm != null).sort((a, b) => a.measured_on.localeCompare(b.measured_on));
    const grown = heights.length > 1 ? Number(heights.at(-1).height_cm) - Number(heights[0].height_cm) : 0;
    const note = grown >= 1
      ? `${mine ? 'Tu as' : 'Il a'} pris ${tv(grown)} cm depuis le ${dateText(heights[0].measured_on)}. Pendant la croissance, un résultat peut baisser quelque temps : c’est normal.`
      : 'Pendant la croissance, un résultat peut baisser quelque temps : c’est normal.';
    const summary = [[count.better, 'en progrès'], [count.stable, 'stable'], [count.lower, 'en baisse']].filter(([value]) => value).map(([value, text]) => `${value} ${text}${text === 'stable' && value > 1 ? 's' : ''}`).join(' · ');
    return `<div class="secure-title"><div><h1>${mine ? 'Mes progrès' : `Progrès de ${html(shortName(player.display_name))}`}</h1><p>${summary || (groups ? 'Première série de mesures' : '')}</p></div></div>${groups ? `<p class="own-note">${note} Ces résultats sont comparés ${mine ? 'aux tiens' : 'aux siens'}, jamais à ceux des autres.</p>${groups}` : '<section class="secure-panel"><p class="secure-muted">Aucun test mesuré pour le moment. Les résultats apparaîtront ici après la prochaine séance de tests.</p></section>'}`;
  }

  function renderPortalAccount() {
    const profile = portal.data?.profile || {};
    const linked = admin.players.map((player) => html(player.display_name)).join(', ');
    return `<div class="secure-title"><div><p class="eyebrow page-label">Mon profil</p><h1>${html(profile.full_name || 'Mon profil')}</h1></div></div><section class="secure-panel account-card"><div class="account-head"><span class="account-avatar">${html(profile.full_name ? initials(profile.full_name) : (profile.email || '?').slice(0, 2).toUpperCase())}</span><div><strong>${html(profile.full_name || 'Nom non renseigné')}</strong><span class="account-role">${html(roleLabel(profile.role))}</span><span class="secure-muted">${html(contactText(profile.email))}</span></div></div><div class="portal-info">${linked ? `<div><span>${profile.role === 'parent' ? 'Enfant(s) suivi(s)' : 'Fiche joueur'}</span><strong>${linked}</strong></div>` : ''}</div></section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Sécurité</p><h2>Connexion</h2></div></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-action="change-password">Changer le mot de passe</button></div></section>${notifSettings()}${isPortal() || readOnly ? '' : '<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Sauvegarde</p><h2>Sauvegarde complète</h2><p>Télécharge toutes les données de l’équipe dans un fichier Excel (une feuille par tableau) : effectif, séances, présences, wellness, charge, matchs, convocations, blessures, mesures, comptes. À faire une fois par mois et à garder en lieu sûr : il contient des données personnelles de mineurs.</p></div><button class="btn" type="button" data-backup="full">Télécharger la sauvegarde</button></div></section>'}<section class="secure-panel account-logout"><button class="btn" type="button" data-action="logout">Déconnexion</button></section>`;
  }

  // Questionnaire construit d’après les questions figées dans la séance ; le serveur valide et contrôle le créneau.
  function openPortalQuestionnaire(session, kind) {
    const questions = kind === 'wellness'
      ? (session.form_snapshot || [])
      : (session.workload_snapshot || []).filter((question) => question.metricKey !== 'duration_minutes');
    const field = (question) => {
      const name = `q-${question.id}`;
      const required = question.required ? 'required' : '';
      if (question.type === 'scale') {
        return `<div class="scale-list" role="radiogroup" aria-label="${html(question.prompt)}">${scaleOptions(question).map((option) => `<label class="scale-choice"><input type="radio" name="${html(name)}" value="${option.value}" ${required}>${scaleChoiceInner(option)}</label>`).join('')}</div>`;
      }
      if (question.type === 'number') return `<input type="number" name="${html(name)}" min="0" max="1000" step="1" inputmode="numeric" ${required}>`;
      if (question.type === 'single_choice') return `<select name="${html(name)}" ${required}><option value="">Choisir</option>${(question.options || []).map((option) => `<option value="${html(option)}">${html(option)}</option>`).join('')}</select>`;
      return `<textarea name="${html(name)}" maxlength="500" rows="2" ${required}></textarea>`;
    };
    // Wellness : les questions notées sont dans la liste qui se replie, le reste (texte, choix) en dessous.
    const fold = kind === 'wellness';
    const plain = fold ? questions.filter((question) => question.type !== 'scale') : questions;
    const fields = (fold ? '<div class="fold-list"></div>' : '') + plain.map((question, index) => `<fieldset class="pq-question"><legend>${fold ? '' : `${index + 1}. `}${html(question.metricKey === 'rpe' ? 'Effort ressenti pendant la séance (RPE)' : question.prompt)}${question.required ? '' : ' <span class="secure-muted">(facultatif)</span>'}</legend>${question.helpText ? `<p class="secure-muted">${html(question.helpText)}</p>` : ''}${field(question)}</fieldset>`).join('');
    const title = kind === 'wellness' ? 'Questionnaire wellness' : 'Questionnaire de charge';
    const dialog = openDialog(`<form id="portal-questionnaire" class="portal-questionnaire"><h2>${title}</h2><p>${html(session.title)} · ${parisFormat(session.starts_at, { weekday: 'long', day: 'numeric', month: 'long' })}</p>${fields || '<p class="secure-muted">Aucune question.</p>'}${kind === 'wellness' ? '<label class="secure-field">Un mot pour le staff ? (facultatif)<textarea name="note" maxlength="240" rows="2"></textarea></label>' : ''}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Envoyer mes réponses</button></div></form>`);
    const form = one('#portal-questionnaire', dialog);
    let zones = [];
    const rated = {};
    if (fold) {
      const notes = questions.filter((question) => question.type === 'scale');
      const progress = () => { const left = unanswered(notes, rated); const button = one('button[type="submit"]', form); button.disabled = left > 0; button.textContent = sendLabel(left); };
      foldQuestions(one('.fold-list', form), notes, rated, (picked) => { zones = picked; progress(); });
      progress();
    }
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const note = zonesNote(zones, form.elements.note?.value);
      if (note.length > 240) { one('#dialog-error', dialog).textContent = `Ton mot est trop long : enlève ${note.length - 240} lettre${note.length > 241 ? 's' : ''}.`; return; }
      const answers = { ...rated };
      for (const question of plain) {
        const value = question.type === 'scale'
          ? form.querySelector(`input[name="q-${CSS.escape(question.id)}"]:checked`)?.value
          : form.elements[`q-${question.id}`]?.value;
        if (value !== undefined && value !== '') answers[question.id] = question.type === 'scale' || question.type === 'number' ? Number(value) : value;
      }
      const submit = one('button[type="submit"]', form);
      submit.disabled = true;
      const params = { p_session_id: session.id, p_player_id: portal.playerId, p_answers: answers };
      const label = submit.textContent;
      submit.textContent = 'Envoi…';
      const { error: failed, tries } = await withRetry(() => (kind === 'wellness'
        ? client.rpc('player_submit_wellness', { ...params, p_note: note })
        : client.rpc('player_submit_workload', params)), () => { submit.textContent = 'Connexion lente, nouvel essai…'; });
      // « Déjà rempli » au deuxième essai : le premier était bien arrivé, seule sa confirmation s’est perdue.
      const error = tries > 1 && /already_answered/.test(String(failed?.message || '')) ? null : failed;
      submit.disabled = false;
      submit.textContent = label;
      if (error) { one('#dialog-error', dialog).textContent = rpcMessage(error, PORTAL_ERRORS, 'Envoi impossible. Réessaie dans un instant.'); return; }
      dialog.close();
      const playerId = params.p_player_id;
      await refreshPortal();
      showAnswerAdvice(session, kind, questions, answers, playerId);
    };
  }

  async function refreshPortal() {
    try { await loadPortal(); } catch { toast('Actualisation impossible. Vérifie ta connexion.'); }
    renderPortal();
  }

  async function handlePortalClick(event) {
    const tabButton = event.target.closest('[data-portal-tab]');
    if (tabButton) { portal.tab = tabButton.dataset.portalTab; portal.sessionId = ''; renderPortal(); window.scrollTo(0, 0); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const session = admin.sessions.find((item) => item.id === button.dataset.id);
    if (action === 'portal-session' && session) { portal.tab = 'session'; portal.sessionId = session.id; renderPortal(); window.scrollTo(0, 0); }
    else if (action === 'portal-tab') { portal.tab = button.dataset.tab; portal.sessionId = ''; renderPortal(); window.scrollTo(0, 0); }
    else if (action === 'portal-account') { portal.tab = 'account'; renderPortal(); window.scrollTo(0, 0); }
    else if (action === 'profile-tab') { profileTab = button.dataset.tabKey; renderPortal(); }
    else if (action === 'profile-test-cat') { profileTestCat = button.dataset.cat; renderPortal(); }
    else if (action === 'print-profile') printPlayerProfile(button.dataset.id);
    else if (action === 'portal-edit-profile') openPortalProfileDialog(button.dataset.id);
    else if (action === 'delete-photo') deletePlayerPhoto(button.dataset.id);
    else if (action === 'portal-new-injury') openInjuryDialog(button.dataset.id);
    else if (action === 'portal-edit-injury' || action === 'portal-delete-injury') { const injury = admin.injuries.find((item) => item.id === button.dataset.id); if (injury) (action === 'portal-edit-injury' ? openInjuryDialog(injury.player_id, injury) : openDeleteInjuryDialog(injury)); }
    else if (action === 'portal-availability') {
      const comment = one(`[data-avail-comment="${CSS.escape(button.dataset.id)}"]`)?.value.trim() || '';
      button.disabled = true;
      const { error } = await client.rpc('player_set_availability', { p_match_id: button.dataset.id, p_player_id: portal.playerId, p_status: button.dataset.status, p_comment: comment });
      button.disabled = false;
      if (error) { toast(rpcMessage(error, { ...PORTAL_ERRORS, match_closed: 'Ce match est passé : la disponibilité ne peut plus être modifiée.' }, 'Enregistrement impossible. Réessaie.')); return; }
      const list = portal.data.availability || (portal.data.availability = []);
      const existing = list.find((row) => row.match_id === button.dataset.id && row.player_id === portal.playerId);
      if (existing) Object.assign(existing, { status: button.dataset.status, comment }); else list.push({ match_id: button.dataset.id, player_id: portal.playerId, status: button.dataset.status, comment });
      renderPortal();
      toast('Disponibilité envoyée au staff. Merci !');
    }
    else if (action === 'portal-history') {
      portal.showHistory = !portal.showHistory;
      renderPortal();
      if (portal.showHistory) one('#portal-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    else if (action === 'portal-convocation') {
      const convocation = (portal.data?.convocations || []).find((item) => item.id === button.dataset.id);
      if (!convocation) return;
      portal.tab = 'convocation';
      portal.convocationId = convocation.id;
      renderPortal();
      window.scrollTo(0, 0);
      // Ouverture = notification lue (pour tous les joueurs reliés au compte).
      if ((convocation.mine || []).some((row) => !row.seen)) {
        const { error } = await client.rpc('player_seen_convocation', { p_match_id: convocation.id });
        if (!error) { (convocation.mine || []).forEach((row) => { row.seen = true; }); renderPortal(); }
      }
    }
    else if (action === 'portal-match') {
      button.disabled = true;
      const { data, error } = await client.rpc('player_match', { p_match_id: button.dataset.id, p_player_id: portal.playerId });
      button.disabled = false;
      if (error || !data?.match) { toast(error ? rpcMessage(error, PORTAL_ERRORS, 'Ce match n’est pas encore consultable.') : 'Match introuvable.'); return; }
      portal.match = data;
      portal.matchFrom = portal.tab === 'dashboard' ? 'dashboard' : 'fiche';
      portal.tab = 'match';
      renderPortal();
      window.scrollTo(0, 0);
    }
    else if (action === 'portal-rsvp' && session) {
      button.disabled = true;
      const { error } = await client.rpc('player_set_attendance', { p_session_id: session.id, p_player_id: portal.playerId, p_status: button.dataset.status });
      if (error) { toast(rpcMessage(error, PORTAL_ERRORS, 'Enregistrement impossible. Réessaie.')); button.disabled = false; return; }
      await refreshPortal();
      toast(button.dataset.status === 'present' ? 'Présence confirmée.' : button.dataset.status === 'injured' ? 'Blessure signalée au staff.' : 'Absence signalée au staff.');
    }
    else if (action === 'portal-reason' && session) {
      const record = attendanceOf(session.id, portal.playerId);
      const before = record.absence_reason;
      // Un second appui enlève le motif.
      const reason = before === button.dataset.reason ? null : button.dataset.reason;
      record.absence_reason = reason;
      renderPortal();
      const { error } = await client.rpc('player_set_absence_reason', { p_session_id: session.id, p_player_id: portal.playerId, p_reason: reason });
      if (error) { record.absence_reason = before; renderPortal(); toast(rpcMessage(error, PORTAL_ERRORS, 'Le motif n’a pas été enregistré. Ton absence, elle, est bien signalée.')); return; }
      toast(reason ? 'Motif envoyé au staff. Merci !' : 'Motif retiré.');
    }
    else if (action === 'portal-questionnaire' && session) openPortalQuestionnaire(session, button.dataset.kind);
    else if (action === 'change-password') openPasswordDialog();
    else if (action === 'logout') { button.disabled = true; clearOfflineData(); await client.auth.signOut({ scope: 'local' }); location.reload(); }
  }

  // ═══════════════ Connexion et inscription ═══════════════
  // Session fermée côté serveur (déconnexion ailleurs, compte modifié…) : le jeton local paraît encore valide
  // mais certaines actions échouent. On le détecte au démarrage et on redemande la connexion.
  const isDeadSession = (error) => !!error && (error.code === 'session_not_found' || error.status === 401 || error.status === 403);
  async function forceRelogin() {
    await client.auth.signOut({ scope: 'local' });
    try { sessionStorage.setItem('wellness-relogin', '1'); } catch { /* stockage indisponible */ }
    location.reload();
  }

  // Écrans du staff (staff.js) : téléchargés seulement après la connexion d’un compte staff.
  const loadStaff = () => loadTool('staff');

  // Sans réseau : ouverture à partir de la copie gardée sur ce téléphone, si elle appartient au compte connecté.
  async function openOffline() {
    let snapshotUser = '';
    try { snapshotUser = JSON.parse(localStorage.getItem(OFFLINE_SNAPSHOT_KEY) || 'null')?.userId || ''; } catch { return false; }
    const { data } = await client.auth.getSession();
    if (!snapshotUser || data?.session?.user?.id !== snapshotUser) return false;
    await loadStaff();
    if (!loadOfflineSnapshot()) return false;
    offlineMode = true;
    baseReadOnly = false;
    readOnly = false;
    activeTab = 'sessions';
    await loadPlanif();
    openAdmin();
    return true;
  }

  async function routeSignedIn() {
    if (!navigator.onLine && await openOffline()) return;
    const { error: userError } = await client.auth.getUser();
    if (isDeadSession(userError)) { await forceRelogin(); return; }
    if (userError && isNetworkError(userError) && await openOffline()) return;
    const { data: allowed } = await client.rpc('is_app_admin');
    if (allowed === true) {
      let chosen = '';
      try { chosen = sessionStorage.getItem(VIEW_KEY) || ''; } catch { /* stockage indisponible */ }
      if (chosen) { startAccountView(chosen); await openPortal(); return; }
      baseReadOnly = false;
      readOnly = false;
      await loadStaff();
      await Promise.all([loadAdmin(), loadPlanif()]);
      let back = '';
      try { back = sessionStorage.getItem(`${VIEW_KEY}-retour`) || ''; sessionStorage.removeItem(`${VIEW_KEY}-retour`); } catch { /* stockage indisponible */ }
      if (back) activeTab = 'accounts';
      openAdmin();
      if (back && back !== 'ok') toast(back);
      flushOfflineQueue();
      return;
    }
    // Compte staff validé avec l’accès « staff » : l’appli admin en lecture seule.
    const { data: staff, error: staffError } = await client.rpc('is_app_staff');
    if (!staffError && staff === true) {
      baseReadOnly = true;
      readOnly = true;
      await loadStaff();
      await Promise.all([loadAdmin(), loadPlanif()]);
      openAdmin();
      return;
    }
    await openPortal();
  }

  // Session gardée sur l’appareil : on ouvre directement l’appli. Si le chargement échoue (réseau faible…),
  // on garde la connexion et on propose de réessayer au lieu de redemander e-mail et mot de passe.
  async function resumeSession() {
    const { data } = await client.auth.getSession();
    if (!data.session) return;
    if (await closeIfIdle()) return;
    try {
      await routeSignedIn();
    } catch {
      if (await openOffline().catch(() => false)) return;
      const card = login.closest('.access-card');
      if (!card || one('#resume-retry', card)) return;
      login.hidden = true;
      const heading = one('h1', card);
      if (heading) heading.textContent = 'Chargement impossible';
      one('#auth-switch', card)?.setAttribute('hidden', '');
      card.insertAdjacentHTML('beforeend', `<div id="resume-retry" class="resume-retry"><p>Tu es toujours connecté, mais les données n’ont pas pu être chargées. Vérifie ta connexion internet puis réessaie.</p><button class="btn" type="button" data-resume="retry">Réessayer</button><button class="btn button-secondary" type="button" data-resume="other">Changer de compte</button></div>`);
      one('#resume-retry', card).onclick = async (event) => {
        const choice = event.target.closest('[data-resume]')?.dataset.resume;
        if (choice === 'retry') location.reload();
        else if (choice === 'other') { await client.auth.signOut({ scope: 'local' }); location.reload(); }
      };
    }
  }

  // ——— Démarrage ———
  function startApp() {
  try {
    const relogin = sessionStorage.getItem('wellness-relogin');
    if (relogin) {
      sessionStorage.removeItem('wellness-relogin');
      const loginError = one('#login-error');
      if (loginError) loginError.textContent = relogin === 'inactif' ? `Par sécurité, tu as été déconnecté après ${STAFF_IDLE_DAYS} jours sans utilisation. Reconnecte-toi.` : 'Ta session a expiré. Reconnecte-toi pour continuer.';
    }
  } catch { /* stockage indisponible */ }
  css.textContent = `
    #secure-admin{min-height:100vh;background:var(--t-bg);color:var(--t-ink);font-family:var(--f),'Segoe UI',system-ui,sans-serif}
    .secure-header{display:flex;align-items:center;justify-content:space-between;gap:13px;padding:13px 34px;background:#fff;border-bottom:1px solid var(--t-line)}
    .secure-brand{display:flex;align-items:center;gap:8px}.secure-brand img{width:46px;height:auto}.secure-brand strong{font-size:14px;letter-spacing:0;color:var(--t-acc)}
    .secure-header-actions{display:flex;align-items:center;gap:8px}.secure-nav{display:flex;gap:5px;padding:0 34px;background:#fff;border-bottom:1px solid var(--t-line)}
    .secure-nav button{border:0;background:transparent;padding:13px 13px;color:var(--t-mut);font-size:14px;border-bottom:2px solid transparent}.secure-nav button.active{color:var(--t-acc);border-color:var(--t-acc);font-weight:600}
    .secure-content{max-width:1180px;margin:0 auto;padding:21px 21px 42px}.secure-title{display:flex;align-items:flex-end;justify-content:space-between;gap:13px;margin-bottom:21px}.secure-title h1{font-size:28px;margin:0}.secure-title p{margin:5px 0 0;color:var(--t-mut);font-size:14px}
    .secure-panel{background:white;border:1px solid var(--t-line);padding:21px;margin-bottom:13px}.secure-table{width:100%;border-collapse:collapse;text-align:left}.secure-table th{padding:8px 8px;border-bottom:1px solid var(--t-line);color:var(--t-mut);font:12px var(--f),system-ui,sans-serif;text-transform:none}.secure-table td{padding:13px 8px;border-bottom:1px solid var(--t-line);font-size:14px;vertical-align:middle}.secure-table tr:last-child td{border-bottom:0}.secure-actions{display:flex;gap:5px;flex-wrap:wrap}.secure-small{min-height:30px;padding:0 8px;font-size:12px}.secure-muted{color:var(--t-mut);font-size:14px}.secure-tag{display:inline-block;padding:5px 8px;background:#f5edcf;color:#756126;font-size:12px}.secure-stat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:13px}.secure-stat{background:#fff;border:1px solid var(--t-line);padding:13px}.secure-stat span{display:block;color:var(--t-mut);font:12px var(--f),system-ui,sans-serif}.secure-stat strong{display:block;margin-top:8px;font:20px var(--f),system-ui,sans-serif}
    .secure-content{max-width:1380px}.tablewrap{overflow:auto;border:1px solid var(--t-line)}.secure-table{min-width:760px}.secure-table th{position:sticky;top:0;background:var(--t-soft);z-index:1;line-height:1.4}.secure-table td{line-height:1.45}.secure-results-table{min-width:1180px}.secure-table tbody tr:nth-child(even){background:var(--t-soft)}
    .secure-attendance{min-height:30px;border:1px solid var(--t-line);background:#fff;padding:5px 8px;font-size:14px}
    .secure-row-click{cursor:pointer}.secure-row-click:hover{background:var(--t-accsoft)}
    .wb{display:inline-block;padding:5px 8px;font-size:12px;font-weight:600;white-space:nowrap}.wb-green{background:#e6f0e5;color:var(--t-ink2)}.wb-orange{background:#fdf0d5;color:#a86400}.wb-red{background:#f9eae5;color:#a84433}.wb-pending{background:#edf0ed;color:var(--t-mut)}
.wellness-alert{display:flex;align-items:flex-start;gap:13px;padding:13px 21px;margin-bottom:13px;background:#fff0ec;border:1px solid #e4a397;border-left:4px solid #bf3d32;color:#702c27}.wellness-alert strong{display:block;margin-bottom:3px}.wellness-alert p{margin:0;color:#7e403a;font-size:14px}.wellness-alert .secure-small{margin-left:auto;flex:none}

    .secure-dialog{width:min(560px,calc(100vw - 28px));max-height:88vh;overflow:auto;border:0;padding:0;box-shadow:0 20px 70px #102f2833}.secure-dialog::backdrop{background:#102f2877}.secure-dialog form,.secure-dialog-content{padding:21px}.secure-dialog h2{margin:0 0 5px;font-size:20px}.secure-dialog p{color:var(--t-mut);font-size:14px}.secure-field{display:grid;gap:5px;margin:13px 0;color:var(--t-ink2);font-size:14px}.secure-field input,.secure-field select,.secure-field textarea{width:100%;min-height:38px;border:1px solid var(--t-line);background:#fff;padding:8px 13px}.secure-field textarea{resize:vertical}.secure-check{display:flex;align-items:center;gap:8px;margin:13px 0;color:var(--t-ink2);font-size:14px}.secure-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:21px}.secure-error{color:#a84433!important;min-height:16px}.secure-toast{position:fixed;right:20px;bottom:20px;padding:13px 21px;background:#281d20;color:white;font-size:14px;opacity:0;pointer-events:none;transition:opacity .2s}.secure-toast.show{opacity:1}.invite-row{display:grid;grid-template-columns:145px minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--t-line)}.invite-row input{min-width:0;height:34px;border:1px solid var(--t-line);padding:0 8px;font-size:12px}.invite-row button{height:34px;border:0;background:var(--t-acc);color:white;padding:0 13px;font-size:12px}
    @media(max-width:700px){.secure-header{padding:13px 13px}.secure-nav{padding:0 8px;overflow:auto}.secure-nav button{white-space:nowrap;padding:13px 8px}.secure-content{padding:21px 13px}.secure-title{align-items:flex-start;flex-direction:column}.secure-title h1{font-size:28px}.secure-stat-grid{gap:5px}.secure-stat{padding:8px}.secure-stat span{font-size:12px}.secure-stat strong{font-size:16px}.secure-panel{padding:13px 8px}.invite-row{grid-template-columns:1fr auto}.invite-row input{grid-column:1/-1;grid-row:2}.wellness-alert{flex-wrap:wrap}.wellness-alert .secure-small{margin-left:0}}
    .convoc-help{display:block;margin-top:3px;color:var(--t-mut);font-size:14px;font-weight:500}
    .convoc-help.is-low{color:#b4232f;font-weight:700}
    .convoc-dots{white-space:nowrap}
    .convoc-dot{display:inline-grid;place-items:center;min-width:20px;height:18px;padding:0 3px;margin-left:2px;border-radius:5px;font-style:normal;font-size:12px;font-weight:700;color:#fff;background:var(--t-mut)}
    .convoc-dot.is-start{background:var(--t-ink)}.convoc-dot.is-sub{background:#1760a8}.convoc-dot.is-out{background:var(--t-line);color:var(--t-ink2)}
    .convoc-legend{margin:8px 0;color:var(--t-mut);font-size:14px;line-height:1.7}
    .week-chips{display:flex;flex-wrap:wrap;gap:8px}
    .week-chip{display:inline-flex;align-items:baseline;gap:5px;padding:8px 13px;border:1px solid var(--t-line);border-radius:999px;background:#fff;font:500 14px var(--f),system-ui,sans-serif;color:var(--t-ink);cursor:pointer}
    .week-chip strong{font-weight:700}
    .week-chip.tone-red{background:#fdecec;border-color:#f3c4c4}.week-chip.tone-orange{background:#fff4e3;border-color:#f6d9a8}
    .week-sessions{display:grid;gap:5px;margin:13px 0 0;padding:0;list-style:none}.week-sessions li{display:flex;gap:8px;flex-wrap:wrap;font-size:14px}.week-sessions span{min-width:150px;color:var(--t-mut)}
    .metric-tile small{display:block;margin-top:2px;color:var(--t-mut);font-size:14px}
    .line-ico{width:1.15em;height:1.15em;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.2em}
    .card-ico{display:inline-block;width:.6em;height:.82em;margin:0 1px;border-radius:2px;vertical-align:middle}html body strong .card-count,html body .card-count{display:inline-flex;align-items:center;gap:5px;margin:0;font-size:inherit;font-weight:inherit;color:inherit;line-height:1;letter-spacing:inherit;text-transform:none}html body .card-count+.card-count{margin-left:21px}html body .card-count .card-ico{width:.55em;height:.78em;margin:0}.card-ico.is-yellow{background:#f2c200}.card-ico.is-red{background:#d22f2f}
    .notif-icon .line-ico{width:1.2em;height:1.2em}
    .secure-nav .line-ico{display:none}
    #secure-admin .bottom-nav .line-ico{width:24px;height:24px}
    .secure-search-btn .line-ico{width:20px;height:20px}
    .plan-box{margin:13px 0;padding:8px 13px;border:1px solid var(--t-line);border-radius:12px;background:var(--t-soft)}.plan-box summary{cursor:pointer;font-weight:700}
    .plan-box p{margin:8px 0;font-size:14px}.plan-alert{color:#b4232f;font-weight:700}.plan-ok{color:var(--t-ink);font-weight:700}
    .plan-list{margin:5px 0 8px;padding-left:21px;font-size:14px}
    .family-history ul{display:grid;gap:8px;margin:0;padding:0;list-style:none}
    .family-history li{display:flex;gap:8px;align-items:flex-start;padding:8px 13px;border-radius:10px;background:var(--t-soft)}

    .family-history small{display:block;color:var(--t-mut);font-size:14px;margin-top:2px}
    .family-kind{flex:none;min-width:68px;padding:2px 8px;border-radius:6px;background:#fff;border:1px solid var(--t-line);font-size:14px;font-weight:700;text-align:center}
    .bottom-nav{display:none}
    .secure-search-btn{display:inline-grid;place-items:center;width:40px;height:40px;margin-right:8px;border:1px solid var(--t-line);border-radius:50%;background:#fff;font-size:16px;cursor:pointer}
    .secure-search-btn:hover{border-color:var(--t-acc)}

    @media(max-width:700px){
      #secure-admin .secure-nav{display:none}
      #secure-admin .secure-content{padding-bottom:96px}
      #secure-admin .bottom-nav{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:40;background:#fff;border-top:1px solid var(--t-line);box-shadow:0 -6px 20px #102f2814;padding:5px 5px calc(5px + env(safe-area-inset-bottom))}
      #secure-admin .bottom-nav button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px 5px;border:0;border-radius:12px;background:none;color:var(--t-ink2);font:600 14px var(--f),system-ui,sans-serif;cursor:pointer;position:relative}
      
      #secure-admin .bottom-nav button.active{color:var(--t-acc);background:var(--t-accsoft)}
      #secure-admin .bottom-nav .nav-count{position:absolute;top:2px;right:18%;font-style:normal}
      body:has(#secure-admin) .secure-toast{bottom:92px}
    }
    .secure-header .secure-search-btn{position:relative}.secure-header .secure-search-btn.active{border-color:var(--t-acc);color:var(--t-acc)}.secure-header .secure-search-btn .nav-count{position:absolute;top:-5px;right:-5px}
    .secure-account{position:relative}.secure-account .nav-count{position:absolute;top:-10px;right:0;box-shadow:0 0 0 2px #fff}
    .day-card{border-left:6px solid var(--t-mut)}.day-card.is-today{border-left-color:var(--t-acc)}.day-head{display:flex;align-items:flex-start;justify-content:space-between;gap:13px}.day-head h2{margin:2px 0 8px;font-size:20px;font-weight:700;overflow-wrap:anywhere}.day-head .btn{flex:none}
    .day-meters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin:5px 0 13px}.day-meter{display:grid;grid-template-columns:1fr auto;gap:5px 8px;font-size:14px;color:var(--t-ink2)}.day-meter strong{color:var(--t-ink)}.day-meter i{grid-column:1/-1;height:7px;border-radius:4px;background:var(--t-line);overflow:hidden}.day-meter b{display:block;height:100%;border-radius:4px;background:var(--t-ink)}
    .day-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.day-action{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;padding:8px 13px;border:1px solid var(--t-line);border-radius:12px;background:#fff;color:var(--t-acc);font:700 16px var(--f),system-ui,sans-serif;cursor:pointer}.day-action:hover{border-color:var(--t-acc);background:var(--t-accsoft)}.day-action .line-ico{flex:none;width:22px;height:22px}.day-card.is-today .day-action:first-child{border-color:var(--t-acc);background:var(--t-acc);color:#fff}
    @media(max-width:700px){.day-actions{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .qr-dialog{text-align:center}.qr-dialog .invite-row{text-align:left}.qr-tabs{display:flex;justify-content:center;gap:8px;margin:0 0 12px}.qr-box{margin:12px auto;width:min(340px,72vw,52vh)}.qr-box .qr,.qr-poster .qr{display:block;width:100%;height:auto}.qr-steps{font-size:15px}
    .qr-poster{max-width:640px;margin:0 auto;padding:24px;text-align:center;color:var(--t-ink);font-family:var(--f),system-ui,sans-serif}.qr-poster img{height:80px}.qr-poster h1{margin:12px 0 4px;font-size:34px}.qr-poster p{margin:0 0 10px;font-size:19px}.qr-poster .qr{width:430px;max-width:100%;margin:0 auto}.qr-poster ol{display:inline-block;margin:6px 0 10px;padding-left:22px;text-align:left;font-size:21px;line-height:1.6}.qr-poster small{display:block;font-size:15px;color:var(--t-ink2)}
    .sub-nav{box-sizing:border-box;width:100%;max-width:1380px;margin:0 auto;display:flex;gap:8px;padding:13px 21px 0;overflow-x:auto;scrollbar-width:none}.sub-nav::-webkit-scrollbar{display:none}
    .sub-nav button{flex:none;min-height:40px;padding:0 21px;border:1px solid var(--t-line);border-radius:999px;background:#fff;color:var(--t-ink);font:600 14px var(--f),system-ui,sans-serif;white-space:nowrap;cursor:pointer}.sub-nav button:hover{border-color:var(--t-acc)}.sub-nav button.active{border-color:var(--t-ink);background:var(--t-ink);color:#fff}
    @media(max-width:700px){
      .sub-nav{padding:13px 13px 0}.sub-nav button{min-height:44px}
      html body .secure-header .secure-search-btn,html body #secure-admin .secure-account,html body #portal-app .secure-account{width:44px;height:44px}
      /* Doigt : au moins 44 px pour les boutons et les listes, 40 px pour les noms dans les tableaux. */
      html body #secure-admin #secure-content .btn,html body #secure-admin #secure-content select,html body #secure-admin #secure-content input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]){min-height:44px}
      html body #secure-admin #secure-content .secure-small{font-size:14px}
      html body #secure-admin #secure-content .secure-player-link{display:inline-flex;align-items:center;min-height:40px}
      html body #secure-admin #secure-content summary{padding-top:13px;padding-bottom:13px}
      html body #secure-admin #secure-content .week-chip{min-height:44px}
      html body #secure-admin #secure-content .cal-event{min-height:26px;font-size:14px}
      html body #secure-admin #secure-content .planif .pl-modules button{min-height:44px}
      /* Lecture : plus de texte sous 12 px. */
      html body #secure-admin #secure-content :is(.eyebrow,.secure-muted,.secure-tag,.team-badge,.result-badge,.scale-dot,.prog-tag,.access-tag,.tone-badge,.load-warning,.cal-weekday,.nav-count,th,small,.secure-stat span,.chart-average span,.match-row td,.pl-head){font-size:14px}
      html body #secure-admin .secure-brand strong{font-size:14px;letter-spacing:0;white-space:nowrap}html body .secure-header .secure-search-btn{margin-right:2px}
    }
    /* Téléphone : lisibilité (préfixe html body pour passer devant les règles plus anciennes). */
    html body .secure-small{min-height:36px;padding:0 13px;font-size:14px}
    html body .equity-summary strong small{display:block;margin-top:3px;font-size:14px;font-weight:600;line-height:1.3;color:var(--t-ink2)}
    html body .team-stats-tables>div{min-width:0}
    @media(max-width:700px){
      html body .team-stats-tables{grid-template-columns:minmax(0,1fr)}
      html body #secure-admin .team-stats-tables .secure-table{min-width:0;width:100%}
      html body #secure-admin .team-stats-tables .secure-table th,html body #secure-admin .team-stats-tables .secure-table td{padding:8px 5px;text-align:center}
      html body #secure-admin .team-stats-tables .secure-table th:first-child,html body #secure-admin .team-stats-tables .secure-table td:first-child{text-align:left;padding-left:8px}
      html body .cal-weekday{font-size:14px}
      html body .pitch-name{max-width:74px;font-size:14px}
      html body .pitch-meta{font-size:12px}
      html body .convoc-hero-new{white-space:nowrap}
      html body .secure-table th{font-size:14px;white-space:nowrap}
      html body .secure-actions{flex-wrap:wrap}
      html body .metric-tile span,html body .secure-stat span{overflow-wrap:anywhere}
      html body #portal-app .secure-nav{position:fixed;left:0;right:0;bottom:0;z-index:40;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;padding:5px 5px calc(5px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid var(--t-line);box-shadow:0 -6px 20px #102f2814;overflow:visible}html body #portal-app .secure-nav button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px 5px;border:0;border-radius:12px;font-size:14px;white-space:normal;text-align:center;line-height:1.2;position:relative}html body #portal-app .secure-nav .line-ico{display:block;width:24px;height:24px}html body #portal-app .secure-nav button.active{background:var(--t-accsoft)}html body #portal-app .secure-nav .nav-count{position:absolute;top:2px;right:14%}html body #portal-app .secure-content{padding-bottom:96px}body:has(#portal-app) .secure-toast{bottom:92px}
      html body #secure-admin .matches-table{min-width:0;width:100%}
      html body .matches-table thead{display:none}
      html body .matches-table tr.secure-row-click{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"team title score" "team date res";gap:2px 8px;align-items:center;padding:8px 8px 8px 8px;border-bottom:1px solid var(--t-line);border-left:5px solid var(--t-mut)}
      html body .matches-table tr.mrow-U14R1{border-left-color:var(--t-acc)}html body .matches-table tr.mrow-U15D2{border-left-color:#1760a8}html body .matches-table tr.mrow-U15R1{border-left-color:#5b3aa3}html body .matches-table tr.mrow-Amical{border-left-color:#c9a200}
      html body .matches-table .team-badge{display:inline-block;min-width:52px;text-align:center;padding:5px 5px;border-radius:8px;font-size:14px;font-weight:700;color:#fff}html body .matches-table .team-badge.team-U14R1{background:var(--t-acc)}html body .matches-table .team-badge.team-U15D2{background:#1760a8}html body .matches-table .team-badge.team-U15R1{background:#5b3aa3}html body .matches-table .team-badge.team-Amical{background:#c9a200}
      html body .matches-table tr.secure-row-click td:nth-child(3) .secure-muted{display:none}html body .matches-table .result-badge{font-size:14px;padding:1px 8px}
      html body #secure-admin .matches-table tr.secure-row-click td{border:0;padding:0;white-space:normal}
      html body .matches-table tr.secure-row-click td:nth-child(1){grid-area:date;align-self:center;color:var(--t-mut);font-size:14px}
      html body .matches-table tr.secure-row-click td:nth-child(2){grid-area:team;align-self:center}
      html body .matches-table tr.secure-row-click td:nth-child(3){grid-area:title;font-size:14px;line-height:1.25}
      html body .matches-table tr.secure-row-click td:nth-child(4){grid-area:score;align-self:center;justify-self:end;font-size:16px}
      html body .matches-table tr.secure-row-click td:nth-child(5){grid-area:res;justify-self:end}
      html body .matches-table tr.secure-row-click td:nth-child(6){display:none}
      html body .matches-table tr.secure-row-click td:nth-child(7){display:none}
      html body .matches-table tbody{display:block}html body #secure-admin .matches-table tr.session-month{display:block}html body #secure-admin .matches-table tr.session-month td{display:block;padding:13px 8px 5px}
      html body #secure-admin .team-stats-tables .secure-table td:first-child{white-space:normal;min-width:76px}
      html body .team-stats-tables .secure-table th{letter-spacing:0}
    }
  `;
  css.textContent += '\n    .workload-chart-wrap{overflow:auto}.workload-chart{display:block;max-width:none}.workload-chart-empty{margin:0;padding:24px;color:var(--t-mut);text-align:center;font-size:13px}.workload-chart-filter{min-width:170px}.secure-session-duration{width:90px;min-height:32px;border:1px solid var(--t-line);background:#fff;padding:4px 7px}.load-state{display:inline-block;padding:4px 7px;font-size:12px;font-weight:600;white-space:nowrap}.load-under{color:#1760a8}.load-normal{color:var(--t-ink2)}.load-over{color:#a84433}.load-pending{color:var(--t-mut)}.load-state.load-under{background:var(--t-line)}.load-state.load-normal{background:#e6f0e5}.load-state.load-over{background:#f9eae5}.load-state.load-pending{background:#edf0ed}\n  ';
  css.textContent += `\n    ${Object.entries(TONES).map(([name, tone]) => `.tone-${name}{background:${tone.bg};color:${tone.fg}}`).join('')}.tone-badge{display:inline-block;padding:5px 8px;font:600 14px var(--f),system-ui,sans-serif;white-space:nowrap}.tone-legend{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.tone-legend .tone-badge{font-size:12px}\n  `;
  document.head.append(css);

  css.textContent += '\n    .secure-player-link{border:0;background:none;padding:0;font:inherit;font-weight:700;color:var(--t-ink);cursor:pointer;text-align:left;text-decoration:underline;text-decoration-color:var(--t-line);text-underline-offset:3px}.secure-player-link:hover,.secure-player-link:focus-visible{color:var(--t-acc);text-decoration-color:currentColor}.profile-stats{grid-template-columns:repeat(4,minmax(0,1fr))}.reminder-panel{border-left:4px solid #e3b505}.reminder-panel textarea{font:14px/1.5 var(--f),\'Segoe UI\',system-ui,sans-serif}.reminder-done{border-left-color:var(--t-ink2)}.reminder-done p:last-child{margin:5px 0 0;font-size:14px;color:var(--t-ink2)}.reminder-lists{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin-bottom:5px}.reminder-lists strong{display:block;margin-bottom:8px;font-size:14px}.reminder-chip{display:inline-block;margin:0 5px 5px 0;padding:5px 8px;background:#fcf1bf;color:#7f6400;font-size:14px}@media(max-width:700px){.reminder-lists{grid-template-columns:1fr}}.secure-stat .tone-badge,.secure-stat .wb,.secure-stat .load-state{display:inline-block}.secure-stat .load-state{max-width:100%;box-sizing:border-box;white-space:normal}.secure-stat small{display:block;margin-top:8px;color:var(--t-mut);font:14px var(--f),\'Segoe UI\',system-ui,sans-serif}@media(max-width:700px){.profile-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}\n  ';
  css.textContent += `
    #secure-admin [hidden]{display:none!important}
    .secure-field input,.secure-field select,.secure-field textarea{box-sizing:border-box;max-width:100%}
    .session-filters{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:8px;margin-bottom:13px}
    .session-filters input,.session-filters select{min-width:0;min-height:38px;border:1px solid var(--t-line);background:#fff;padding:0 13px;font:inherit;font-size:14px}
    .session-month td{background:var(--t-bg);color:var(--t-acc);font:600 12px var(--f),system-ui,sans-serif;letter-spacing:0;padding:8px}
    .session-count{font:600 14px var(--f),system-ui,sans-serif;white-space:nowrap}.count-done{color:var(--t-ink2)}.count-partial{color:#a86400}.count-none{color:#a84433}
    .tag-open{background:#e6f0e5;color:var(--t-ink2)}.session-actions .secure-actions{justify-content:flex-end;flex-wrap:nowrap}
    @media(max-width:700px){
      .secure-title{margin-bottom:13px;gap:8px}.secure-title h1{font-size:20px}.secure-title h2{font-size:16px;margin:2px 0 0}.secure-title p{margin-top:3px}
      .secure-title .secure-actions{width:100%}.secure-title .secure-actions .btn{flex:1 1 auto}
      .secure-panel{margin-bottom:8px}.secure-table td{padding:8px 5px}.secure-table th{padding:8px 5px}
      .session-filters{grid-template-columns:1fr 1fr}.session-filters input{grid-column:1/-1}
      .sessions-table{min-width:0}.sessions-table thead{display:none}.sessions-table tbody tr:nth-child(even){background:transparent}
      .sessions-table tr.session-month,.sessions-table tr.session-month td{display:block}
      .sessions-table tr.session-row{display:grid;grid-template-columns:1fr auto;grid-template-areas:"title status" "date type" "wellness charge" "actions actions";gap:5px 8px;padding:13px 8px;border-bottom:1px solid var(--t-line)}
      .sessions-table tr.session-row td{border:0;padding:0}
      .sessions-table td:nth-child(1){grid-area:date;color:var(--t-ink2)}.sessions-table td:nth-child(2){grid-area:title}.sessions-table td:nth-child(3){grid-area:type;justify-self:end;color:var(--t-ink2)}
      .sessions-table td:nth-child(4){grid-area:wellness}.sessions-table td:nth-child(5){grid-area:charge;justify-self:end}.sessions-table td:nth-child(6){grid-area:status;justify-self:end}
      .sessions-table td:nth-child(4)::before,.sessions-table td:nth-child(5)::before{content:attr(data-label) ' ';color:var(--t-mut);font-size:14px}
      .sessions-table td.session-actions{grid-area:actions}.session-actions .secure-actions{justify-content:flex-start;flex-wrap:wrap}
    }
  `;
  // Lisibilité : police var(--f), cartes arrondies, textes plus grands, chiffres alignés, contrastes plus nets.
  css.textContent += `
    #secure-admin{font-family:var(--f),'Segoe UI',system-ui,sans-serif;font-size:14px;color:var(--t-ink);background:var(--t-line);-webkit-font-smoothing:antialiased}
    #secure-admin .eyebrow{margin:0 0 5px;color:var(--t-mut);font:600 14px/1.3 var(--f),system-ui,sans-serif;letter-spacing:0}
    .secure-header{padding:13px 21px;box-shadow:0 1px 0 var(--t-line);border:0}.secure-brand strong{font-size:14px;letter-spacing:0}
    .secure-nav{gap:2px;padding:0 21px;box-shadow:0 1px 0 var(--t-line);border:0}.secure-nav button{padding:13px 13px;font:500 14px var(--f),system-ui,sans-serif;color:var(--t-ink2);cursor:pointer}.secure-nav button.active{font-weight:700}
    .secure-content{padding:21px 21px 48px}
    .secure-title{margin-bottom:13px}.secure-title h1{font-size:28px;font-weight:700;letter-spacing:-.02em;line-height:1.15}.secure-title h2{margin:0;font-size:20px;font-weight:700;letter-spacing:-.01em}.secure-title p{color:var(--t-mut);font-size:14px}
    .secure-panel{border:0;border-radius:14px;padding:21px;margin-bottom:13px;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a}
    .secure-stat-grid{gap:13px}.secure-stat{border:0;border-radius:14px;padding:13px;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a}
    .secure-stat span{color:var(--t-mut);font:600 14px var(--f),system-ui,sans-serif;letter-spacing:0}.secure-stat strong{margin-top:5px;font:800 28px/1.1 var(--f),system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
    .tablewrap{border:0;border-radius:10px}
    .secure-table th{padding:8px;background:var(--t-soft);color:var(--t-mut);font:600 14px var(--f),system-ui,sans-serif;letter-spacing:0}
    .secure-table td{padding:13px 13px;font-size:14px;font-variant-numeric:tabular-nums;border-bottom-color:var(--t-line)}
    .secure-table tbody tr:nth-child(even){background:transparent}.secure-row-click:hover,.secure-table tbody tr:hover{background:var(--t-soft)}
    #secure-admin .btn{border-radius:9px;font:600 14px var(--f),system-ui,sans-serif;min-height:40px;cursor:pointer}#secure-admin .secure-small{min-height:36px;padding:0 13px;font-size:14px;border-radius:8px}
    .secure-tag,.wb,.load-state,.tone-badge,.reminder-chip{border-radius:999px}.secure-tag{padding:5px 8px;font-size:14px;font-weight:600}
    .wb,.load-state{padding:5px 13px;font-size:14px}.tone-badge{padding:5px 13px;font:700 14px var(--f),system-ui,sans-serif;font-variant-numeric:tabular-nums}
    .tone-legend .tone-badge{font-size:14px;font-weight:600}
    .secure-dialog{border-radius:16px}.secure-dialog h2{font-size:20px;font-weight:700}
    .secure-field{font-size:14px;color:var(--t-ink2)}.secure-field input,.secure-field select,.secure-field textarea,.session-filters input,.session-filters select,.secure-attendance,.secure-answer-edit,.secure-session-duration,.secure-player-duration{border-radius:8px;font-family:inherit;font-size:14px}
    .secure-player-link{font-weight:600}
    .session-count{font:700 14px var(--f),system-ui,sans-serif;font-variant-numeric:tabular-nums}
    .session-month td{font:700 14px var(--f),system-ui,sans-serif;letter-spacing:0}
    .workload-chart text,.metric-chart text{font-family:var(--f),system-ui,sans-serif}
    .metric-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:13px}
    .metric-tile{padding:13px;border-radius:12px;background:var(--t-soft)}.metric-tile span{display:block;color:var(--t-mut);font-size:14px;font-weight:600}.metric-tile strong{display:block;margin-top:5px;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.metric-tile small{font-size:14px;font-weight:600;color:var(--t-mut)}
    .metric-charts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin-bottom:13px}.metric-charts-1{grid-template-columns:minmax(0,420px)}.metric-charts-2{grid-template-columns:repeat(2,minmax(0,1fr))}.metric-chart{margin:0;padding:13px;border-radius:12px;background:var(--t-soft);border:1px solid var(--t-line)}.metric-chart figcaption{font-size:14px;font-weight:700;margin-bottom:5px}.metric-chart svg{display:block;width:100%;height:auto}
    .delta-up{color:var(--t-ink);font-weight:700}.delta-down{color:#a1281a;font-weight:700}
    .season-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}.season-block{padding:13px;border-radius:12px;background:var(--t-soft)}.season-block h3{margin:0 0 8px;font-size:14px;font-weight:700}.season-block div{display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-top:1px solid var(--t-line);font-size:14px}.season-block div:first-of-type{border-top:0}.season-block span{color:var(--t-ink2)}.season-block strong{font-variant-numeric:tabular-nums}
    .measure-fields{display:grid;grid-template-columns:1fr 1fr;gap:0 13px}
    .u15-minutes{display:inline-flex;align-items:center;gap:5px;margin-left:8px;font-size:14px;color:var(--t-ink2);white-space:nowrap}.u15-minutes input{width:64px;min-height:30px;border:1px solid var(--t-line);border-radius:8px;padding:2px 5px;font:inherit}
    .team-badge{display:inline-block;padding:3px 8px;border-radius:999px;font-size:14px;font-weight:700;white-space:nowrap}.team-U14R1{background:#f8d7d0;color:var(--t-acc)}.team-U15D2{background:var(--t-line);color:#1760a8}.team-U15R1{background:var(--t-line);color:#5b3aa3}.team-Amical{background:#fcf1bf;color:#7f6400}
    .result-badge{display:inline-block;padding:3px 8px;border-radius:999px;font-size:14px;font-weight:700}.result-V{background:#d9efdc;color:var(--t-ink)}.result-N{background:#edf0ed;color:var(--t-ink2)}.result-D{background:#f8d7d0;color:#a1281a}
    .match-score{font-size:16px;font-variant-numeric:tabular-nums;white-space:nowrap}.team-filter{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:13px}.match-stats{grid-template-columns:repeat(4,minmax(0,1fr))}
    .leader-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px}.leader-card{padding:13px;border-radius:12px;background:var(--t-soft)}.leader-card h3{margin:0 0 8px;font-size:14px}.leader-card ol{margin:0;padding-left:21px}.leader-card li{display:flex;justify-content:space-between;gap:8px;padding:5px 0}.leader-card li strong{font-variant-numeric:tabular-nums;white-space:nowrap}
    .match-hero{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:13px;margin-bottom:13px;padding:21px 21px;border-radius:14px;background:#fff;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a}.match-hero div{display:flex;flex-direction:column;gap:5px;font-weight:700;font-size:16px}.match-hero div{align-items:flex-start}.match-hero div:last-child{align-items:flex-end;text-align:right}.match-hero>strong{font-size:34px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .match-link{margin:-5px 0 13px}.match-link a{color:var(--t-acc);font-weight:600}.match-notes{margin:5px 0 0;white-space:pre-wrap}
    .match-columns{display:grid;grid-template-columns:3fr 2fr;gap:13px}.compo-line{display:grid;grid-template-columns:96px 1fr;gap:8px;align-items:start;padding:8px 0;border-top:1px solid var(--t-line)}.compo-line:first-child{border-top:0}.compo-line>span{color:var(--t-mut);font-size:14px;font-weight:700;padding-top:5px}.compo-line>div{display:flex;flex-wrap:wrap;gap:5px}.compo-bench>span{color:#a86400}
    .compo-chip{display:inline-flex;align-items:baseline;gap:5px;padding:5px 13px;border-radius:10px;background:var(--t-soft);font-size:14px}.compo-chip em{font-style:normal;font-size:14px;font-weight:700;color:var(--t-acc)}.compo-chip small{color:var(--t-mut);font-size:14px}
    .subs-list{list-style:none;margin:0;padding:0}.subs-list li{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--t-line)}.subs-list li:first-child{border-top:0}.subs-list strong{min-width:36px;font-variant-numeric:tabular-nums}.sub-out{color:#a1281a}.sub-in{color:var(--t-ink)}
    .team-minutes{grid-template-columns:repeat(5,minmax(0,1fr))}
    .cal-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.cal-head h2{margin:0;font-size:20px;font-weight:700;text-align:center}.cal-head p{margin:2px 0 0;color:var(--t-mut);font-size:14px;text-align:center}.cal-head .btn{min-width:40px;font-size:20px}
    .cal-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:8px 0}.cal-legend{display:flex;flex-wrap:wrap;align-items:center;gap:5px 13px;color:var(--t-ink2);font-size:14px}.cal-legend i{display:inline-block;width:10px;height:10px;margin-right:-5px;border-radius:3px}
    .cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cal-weekday{padding:4px;color:var(--t-mut);font-size:13px;font-weight:700;text-align:center;text-transform:none}
    .cal-day{min-height:86px;padding:5px;border-radius:10px;background:var(--t-soft);display:flex;flex-direction:column;gap:3px;min-width:0}.cal-out{background:transparent}.cal-today{box-shadow:inset 0 0 0 2px var(--t-acc)}.cal-num{font-size:14px;font-weight:700;color:var(--t-ink2)}.cal-today .cal-num{color:var(--t-acc)}
    .cal-event{display:block;width:100%;overflow:hidden;padding:3px 5px;border:0;border-radius:6px;font:inherit;font-size:14px;font-weight:700;text-align:left;white-space:nowrap;text-overflow:ellipsis;cursor:pointer}.cal-event span{margin-left:5px;font-weight:500}
    .cal-training{background:#d9efdc;color:var(--t-ink)}.cal-match-session{background:#f8d7d0;color:#a1281a}.cal-game{background:var(--t-line);color:#1760a8}.cal-legend .cal-game{background:#1760a8}.cal-legend .cal-training{background:var(--t-ink2)}.cal-legend .cal-match-session{background:#c65343}
    .cal-legend i[class^="team-"]{background:currentColor}.cal-legend .team-U14R1{color:#c65343}.cal-legend .team-U15D2{color:#3b82c4}.cal-legend .team-U15R1{color:#7c5cc4}.cal-legend .team-Amical{color:#e3b505}
    .cal-result{display:inline-grid;place-items:center;width:16px;height:16px;margin-right:5px;border-radius:4px;font-size:12px}.cal-result.result-V{background:var(--t-ink);color:#fff}.cal-result.result-N{background:var(--t-mut);color:#fff}.cal-result.result-D{background:#a1281a;color:#fff}
    @media(max-width:700px){.cal-day{min-height:54px;padding:3px}.cal-event{padding:2px 3px;font-size:12px}.cal-event span{display:none}.cal-weekday{font-size:12px;padding:2px}}
    .attendance-board{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}
    .board-group{padding:13px;border-radius:12px;border-top:4px solid}.board-group h3{display:flex;justify-content:space-between;align-items:center;margin:0 0 8px;font-size:14px}.board-group h3 span{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}.board-group>div{display:flex;flex-wrap:wrap;gap:5px}
    .board-chip{display:inline-flex;align-items:baseline;gap:5px;padding:5px 13px;border:0;border-radius:999px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}.board-chip em{font-style:normal;font-size:12px;font-weight:700;opacity:.85}
    .board-present{background:var(--t-line);border-color:var(--t-ink)}.board-present .board-chip{background:var(--t-ink);color:#fff}
    .board-u15{background:var(--t-line);border-color:#7a8b3a}.board-u15 .board-chip{background:#7a8b3a;color:#fff}
    .board-absent{background:#fbe6e3;border-color:#c0392b}.board-absent .board-chip{background:#c0392b;color:#fff}
    .board-injured{background:#fdf0d5;border-color:#d9822b}.board-injured .board-chip{background:#d9822b;color:#fff}
    .board-not_called{background:var(--t-line);border-color:var(--t-mut)}.board-not_called .board-chip{background:var(--t-mut);color:#fff}
    .board-pending{background:#fff;border-color:var(--t-line);box-shadow:inset 0 0 0 1px var(--t-line)}.board-pending .board-chip{background:#f3f5f3;color:var(--t-ink2)}
    .workload-table{min-width:0;width:max-content}.workload-table th,.workload-table td{padding:8px 13px;white-space:nowrap}.workload-table td:nth-last-child(2),.workload-table th:nth-last-child(2){min-width:90px}.workload-table th:first-child,.workload-table td:first-child{padding-right:21px}
    .workload-table select,.workload-table input{box-sizing:border-box;min-height:32px;border:1px solid var(--t-line);border-radius:8px;background:#fff;padding:2px 5px;font:inherit;font-size:14px}.workload-table select{width:64px}.workload-table input[type="number"]{width:72px}.workload-table input[type="text"]{width:150px}
    .wl-entry{text-align:right}.wl-done{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#d9efdc;color:var(--t-ink);font-weight:700}.wl-pending td{background:#fffaf0}.wl-away td{color:var(--t-mut)}
    .secure-account{display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:var(--t-acc);color:#fff;font:800 14px var(--f),system-ui,sans-serif;letter-spacing:0;cursor:pointer;box-shadow:0 1px 3px #8e1b2c55;transition:transform .15s,box-shadow .15s}
    .secure-account:hover,.secure-account:focus-visible{transform:scale(1.06);box-shadow:0 0 0 3px #8e1b2c33}.secure-account.active{box-shadow:0 0 0 3px #8e1b2c55}
    .account-card{max-width:620px}.account-head{display:flex;align-items:center;gap:13px;margin-bottom:13px}.account-head>div{display:flex;flex-direction:column;gap:2px;min-width:0}.account-head strong{font-size:20px}.account-role{color:var(--t-acc);font-weight:700;font-size:14px}.account-access{margin-left:auto;align-self:flex-start}
    .account-avatar{display:grid;place-items:center;flex:none;width:56px;height:56px;border-radius:16px;background:var(--t-acc);color:#fff;font-size:20px;font-weight:700}
    .account-logout{display:flex;justify-content:flex-start}.account-logout .btn{min-width:180px}
    .account-form{display:grid;gap:2px}.account-form input[readonly]{background:var(--t-soft);color:var(--t-ink2)}
    @media(max-width:700px){.account-head{flex-wrap:wrap}.account-access{margin-left:0}}
    .signup-form select{height:40px;border:1px solid var(--t-line);background:#fff;padding:0 13px;font:inherit}.signup-form[hidden],#admin-login[hidden]{display:none}
    .resume-retry p{margin:0 0 13px}.resume-retry .btn{width:100%;margin-top:8px}.remember-me{margin:5px 0 8px!important}.signup-consent{display:flex!important;align-items:flex-start;gap:8px;line-height:1.4}.signup-consent input{height:auto!important;margin:2px 0 0;flex:none}.signup-note{margin:5px 0 0;font-size:14px!important}.signup-form [hidden]{display:none!important}.pw-wrap{position:relative;display:block}.pw-wrap input{width:100%;box-sizing:border-box;padding-right:46px!important}.pw-toggle{position:absolute!important;right:4px;left:auto!important;top:50%;transform:translateY(-50%);width:38px!important;min-width:0!important;height:34px!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:8px;background:transparent!important;color:inherit!important;font-size:16px;line-height:1;cursor:pointer}.pw-toggle:hover,.pw-toggle:focus-visible{background:var(--t-line)}.signup-method{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:13px 0 0}.signup-method label{position:relative;display:block!important;margin:0!important}.signup-method input{position:absolute;opacity:0;inset:0}.signup-method span{display:block;padding:8px 8px;border:1px solid var(--t-line);border-radius:10px;background:#fff;color:var(--t-ink2);font-size:14px;font-weight:700;text-align:center;cursor:pointer}.signup-method input:checked+span{border-color:var(--t-acc);background:var(--t-accsoft);color:var(--t-acc)}.signup-method input:focus-visible+span{outline:3px solid #8e1b2c55}
    .access-switch{margin:13px 0 0;text-align:center}.access-switch button{width:auto!important;margin:0!important;border:0;background:none;color:var(--t-acc);font-weight:700;font-size:14px;text-decoration:underline;cursor:pointer}
    .portal-app{min-height:100vh;background:var(--t-line);color:var(--t-ink);font-family:var(--f),'Segoe UI',system-ui,sans-serif;font-size:14px}.portal-app .secure-content{max-width:760px}
    .portal-child-select{min-height:34px;border:1px solid var(--t-line);border-radius:999px;background:#fff;padding:0 13px;font:600 14px var(--f),system-ui,sans-serif;color:var(--t-acc)}
    .portal-section{margin-bottom:21px}.portal-section h2{margin:0 0 8px;font-size:16px;font-weight:700}.portal-empty{padding:21px;border-radius:14px;background:#fff;text-align:center}
    .portal-session{display:flex;gap:13px;margin-bottom:8px;padding:13px;border-radius:14px;background:#fff;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a;cursor:pointer}.portal-session:hover,.portal-session:focus-visible{box-shadow:0 0 0 2px #8e1b2c33,0 2px 10px #17231e14;outline:none}
    .ps-date{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:58px;padding:5px 0;border-radius:12px;background:var(--t-acc);color:#fff;text-transform:capitalize}.ps-date span{font-size:14px;font-weight:600;opacity:.9}.ps-date strong{font-size:28px;font-weight:700;line-height:1.1}
    .ps-body{flex:1;min-width:0}.ps-type{margin:0;color:var(--t-mut);font-size:14px;font-weight:600}.ps-body h3{margin:2px 0;font-size:16px;font-weight:700}.ps-place{margin:0;color:var(--t-ink2);font-size:14px}.ps-status{margin:8px 0 0}
    .att-chip{display:inline-block;padding:5px 13px;border-radius:999px;font-size:14px;font-weight:700}.att-present{background:#d9efdc;color:var(--t-ink)}.att-absent{background:#f8d7d0;color:#a1281a}.att-injured{background:#fde3c4;color:#9a5200}.att-u15{background:var(--t-line);color:#5d6b2a}.att-pending{background:#fcf1bf;color:#7f6400}.att-not_called{background:#edf0ed;color:var(--t-ink2)}
    .rsvp-group{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.rsvp{min-height:36px;padding:0 13px;border:1px solid var(--t-line);border-radius:999px;background:#fff;color:var(--t-ink2);font:600 14px var(--f),system-ui,sans-serif;cursor:pointer}.rsvp:hover{border-color:var(--t-acc)}
    html body #secure-admin .planif .prog-chips .btn,html body #secure-admin .planif [data-prog-print]{min-height:44px;padding:0 21px;border:1px solid var(--t-line);border-radius:12px;background:#fff;color:var(--t-ink);font-weight:600}html body #secure-admin .planif .prog-chips .btn[aria-pressed=true]{background:var(--t-ink);border-color:var(--t-ink);color:#fff}
    .view-bar{position:sticky;top:0;z-index:60;display:flex;align-items:center;justify-content:space-between;gap:13px;padding:8px 13px;background:#ffd84d;color:var(--t-ink);font-size:14px}.view-bar span{min-width:0;overflow-wrap:anywhere}.view-bar button{min-height:40px;padding:0 21px;border:0;border-radius:999px;background:var(--t-ink);color:#fff;font:inherit;font-weight:700;cursor:pointer}
    .reason-pick{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:8px;font-size:14px}.reason-pick>span{flex:1 0 100%;font-weight:600}.reason-pick small{font-weight:400}.reason-pick button{min-height:40px;padding:0 13px;border:1px solid var(--t-line);border-radius:999px;background:#fff;color:var(--t-ink);font:inherit;cursor:pointer}.reason-pick button[aria-pressed=true]{background:var(--t-ink);border-color:var(--t-ink);color:#fff}
    .answer-advice{padding:21px 21px;display:grid;justify-items:center;gap:8px;text-align:center}.answer-advice h2,.answer-advice p{margin:0}.advice-ok{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--t-ink);color:#fff}.advice-ok .line-ico{width:28px;height:28px}html body .secure-dialog .advice-text{padding:13px 21px;border-radius:12px;background:#eef6ef;color:var(--t-ink);font-size:16px;font-weight:600;line-height:1.4}.answer-advice .btn{min-width:140px;min-height:46px;margin-top:5px}
    .push-remind{margin:13px 0;padding:13px;border-radius:12px;background:var(--t-line)}.push-remind .btn{min-height:44px}.push-remind p{margin:8px 0 0;font-size:14px}
    .own-note{margin:0 0 13px;padding:13px 13px;border-radius:12px;background:#eef6ef;color:var(--t-ink);line-height:1.45}.own-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px}.own-card{padding:13px;border:1px solid var(--t-line);border-radius:14px;background:#fff}.own-card header{display:flex;align-items:center;justify-content:space-between;gap:8px}.own-card h3{margin:0;font-size:16px}.own-card p{margin:5px 0 0;font-size:14px}.own-card .own-value{font-size:28px;font-weight:700}.own-value span{font-size:14px;font-weight:500;color:var(--t-ink2)}.own-state{padding:5px 13px;border-radius:999px;background:var(--t-line);color:var(--t-ink2);font-size:14px;font-weight:700;white-space:nowrap}.own-state.is-better{background:#d9efdc;color:var(--t-ink)}.own-state.is-lower{background:#fcefd2;color:#7a5200}.own-card summary{min-height:32px;margin-top:8px;padding-top:5px;font-size:14px;cursor:pointer}
    .rsvp-present.on{background:var(--t-ink);border-color:var(--t-ink);color:#fff}.rsvp-absent.on{background:#c0392b;border-color:#c0392b;color:#fff}.rsvp-injured.on{background:#d9822b;border-color:#d9822b;color:#fff}
    .q-group{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.q-chip{display:inline-flex;align-items:center;min-height:32px;padding:0 13px;border-radius:999px;font-size:14px;font-weight:600}.q-done{background:#d9efdc;color:var(--t-ink)}.q-later{background:#f3f5f3;color:var(--t-ink2)}.q-closed{background:#edf0ed;color:var(--t-mut)}
    .portal-info{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.portal-info>div{padding:8px 13px;border-radius:12px;background:var(--t-soft)}.portal-info span{display:block;color:var(--t-mut);font-size:14px;font-weight:600}.portal-info strong{display:block;margin-top:3px;font-size:14px;text-transform:none}
    .recap-list{display:grid;gap:0}.recap-list>div{display:flex;justify-content:space-between;align-items:baseline;gap:13px;padding:8px 0;border-top:1px solid var(--t-line)}.recap-list>div:first-child{border-top:0}.recap-list span{color:var(--t-ink2)}.recap-list strong{text-align:right;font-variant-numeric:tabular-nums}.recap-note{font-weight:500;white-space:pre-wrap}
    .response-rates h2{margin:0}.response-rates>p{margin:5px 0 8px}.rate{display:flex;align-items:center;gap:8px}.rate i{flex:1;min-width:44px;max-width:220px;height:8px;border-radius:8px;background:var(--t-line);overflow:hidden}.rate b{display:block;height:100%;border-radius:8px;background:var(--t-acc)}.rate strong{min-width:44px;text-align:right}
    .notif-banner{display:flex;align-items:center;gap:13px;margin:0 0 13px;padding:13px 13px;border-radius:16px;background:var(--t-soft);border:1px solid #c8d8f5}.notif-icon{font-size:28px}.notif-banner strong{display:block;font-size:16px}.notif-banner p{margin:3px 0 0;color:#3d4a63;font-size:14px}.notif-actions{display:flex;gap:5px;margin-left:auto;flex-wrap:wrap}@media(max-width:700px){.notif-banner{flex-wrap:wrap}.notif-actions{margin-left:0;width:100%}.notif-actions .btn{flex:1}}
    #print-report{display:none}@media print{@page{size:A4;margin:12mm}body.printing-report>*:not(#print-report){display:none!important}body.printing-report #print-report{display:block!important}body.printing-report{background:#fff!important}}
.doc-dl{flex:none;color:var(--t-acc);font-weight:700;font-size:14px}
    .avail-card{margin:0 0 8px;padding:13px 21px;border-radius:16px;background:#fff;border:1px solid var(--t-line)}.avail-card.avail-ask{border:2px solid var(--t-ink);background:var(--t-soft)}.avail-head{margin:0;color:var(--t-ink);font-size:14px;font-weight:700;text-transform:none;letter-spacing:0}.avail-card h3{margin:5px 0 2px;font-size:20px;font-weight:700}.avail-when{margin:0;color:var(--t-ink2);font-size:14px}.avail-btn-available.on{background:var(--t-ink);border-color:var(--t-ink);color:#fff}.avail-btn-unavailable.on{background:#c0392b;border-color:#c0392b;color:#fff}.avail-btn-uncertain.on{background:#d9822b;border-color:#d9822b;color:#fff}.avail-comment{box-sizing:border-box;width:100%;min-height:38px;margin-top:8px;border:1px solid var(--t-line);border-radius:10px;padding:5px 13px;font:inherit;font-size:14px}.avail-chip{margin-left:5px;padding:2px 8px;font-size:14px;vertical-align:1px}.avail-group{margin-top:8px}.avail-group p{margin:3px 0 0;color:var(--t-ink2)}.avail-group em{color:var(--t-mut)}.avail-unavailable strong{color:#a1281a}.avail-available strong{color:var(--t-ink)}.avail-uncertain strong{color:#9a5200}.avail-none strong{color:var(--t-mut)}
    .team-form{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:5px 0 13px}.team-form>span:first-child{margin-right:5px;color:var(--t-mut);font-size:14px;font-weight:700;text-transform:none}.form-chip{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;color:#fff;font-weight:700;font-size:14px}.form-V{background:#1f7a45}.form-N{background:var(--t-mut)}.form-D{background:#c0392b}.team-stats-tables{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.team-stats-tables h3{margin:5px 0;font-size:14px}@media(max-width:800px){.team-stats-tables{grid-template-columns:1fr}}
    .metric-grid.growth-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.growth-grid .metric-tile strong,.growth-grid .metric-tile small{white-space:nowrap}.growth-grid .metric-tile strong{font-size:clamp(17px,2vw,24px)}@media(max-width:900px){.metric-grid.growth-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.metric-grid.growth-grid{grid-template-columns:1fr}}
    .secure-dialog:has(.quick-form){width:min(760px,94vw)}.quick-form{min-width:0}.quick-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 8px}.quick-list{max-height:60vh;overflow:auto;border-top:1px solid var(--t-line)}.quick-row{display:flex;flex-wrap:wrap;align-items:center;gap:5px 13px;padding:8px 2px;border-bottom:1px solid var(--t-line)}.quick-name{min-width:140px;font-weight:600}.quick-choices{display:flex;flex-wrap:wrap;gap:5px}.quick-choice{display:inline-block;margin:0;padding:5px 13px;border:1px solid var(--t-line);border-radius:999px;font:inherit;font-size:14px;line-height:1.2;color:var(--t-ink);cursor:pointer;background:#fff;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.quick-choice[aria-pressed="true"]{background:var(--t-ink);border-color:var(--t-ink);color:#fff}.quick-choice.q-absent[aria-pressed="true"],.quick-choice.q-injured[aria-pressed="true"]{background:#b3261e;border-color:#b3261e}.quick-choice:focus-visible{outline:2px solid var(--t-acc);outline-offset:1px}.quick-field{display:inline-flex;align-items:center;gap:5px;font-size:14px}.quick-field select,.quick-field input{min-height:34px;width:auto}.quick-field input{width:80px}
    .test-rank{font-weight:700;color:var(--t-ink)}.test-summary{margin:5px 0 13px}.test-progress{font-weight:700}.test-progress.is-better{color:var(--t-ink)}.test-progress.is-worse{color:#b3261e}
    .height-curve{margin-top:13px}.height-curve .eyebrow{margin:0 0 5px}.height-legend{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;margin:5px 0 0;font-size:14px;color:var(--t-ink2)}.height-legend span{display:inline-block;width:18px;height:3px;border-radius:2px;margin-left:8px}.height-legend span:first-child{margin-left:0}.hl-green{background:var(--t-ink2)}.hl-orange{background:#e8892b}.hl-red{background:#c0392b}
    .growth-load-panel tr.growth-load-high td{background:#fdecea}.growth-load-panel .secure-table tbody tr.growth-load-high .sticky-col{background:#fdecea}.growth-load-flag{color:#a32a1d;white-space:nowrap}
    .auto-backups{margin-top:13px;padding-top:13px;border-top:1px solid var(--t-line)}.auto-backup-list{list-style:none;margin:0 0 8px;padding:0}.auto-backup-list li{display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--t-line)}.auto-backup-list li span{font-weight:600;min-width:110px}.auto-backup-list li small{color:var(--t-mut);flex:1}
    .more-rows:not(.is-open) :is(tr,li).more-row{display:none}.leader-card .more-toggle{width:100%}.rpe-list,.rpe-all select{display:none}
    .rpe-all{display:flex;flex-wrap:wrap;align-items:center;gap:5px 13px;flex:1 1 100%}.rpe-all .quick-field,.quick-rpe-row .quick-name{width:190px;font-weight:600}
    .rpe-scale{display:grid;grid-template-columns:repeat(11,minmax(34px,1fr));gap:5px;flex:1;min-width:min(100%,414px)}.rpe-scale button{height:42px;padding:0;border:1px solid var(--t-line);border-radius:10px;background:none;color:var(--t-ink);font:600 16px var(--f),system-ui,sans-serif;cursor:pointer;touch-action:manipulation}.rpe-scale button[aria-pressed=true]{background:#a50f26;border-color:#a50f26;color:#fff}@media(hover:hover){.rpe-scale button:hover{border-color:var(--t-acc)}}
    @media(max-width:700px){#quick-rpe-form{width:auto;padding-inline:13px}.rpe-scale{flex:1 0 100%;min-width:0;grid-template-columns:repeat(11,minmax(0,1fr));gap:2px}.rpe-scale button{height:44px;border-radius:8px}.rpe-all .quick-field,.quick-rpe-row .quick-name{width:auto}.quick-rpe-row{padding:8px 0}}
    .more-toggle{margin-top:8px}
    .prog-chips{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 8px}.prog-settings{display:flex;flex-wrap:wrap;gap:8px;margin:5px 0}.prog-settings .secure-field{min-width:170px;flex:1 1 170px}.prog-help{margin:5px 0 0;font-size:14px}.prog-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}.prog-group{border-radius:14px;padding:13px;border-top:5px solid;background:var(--t-soft)}.prog-group header{display:flex;flex-direction:column;gap:2px}.prog-group header strong{font-size:16px}.prog-group header span{font-size:14px;color:var(--t-mut)}.prog-distance{margin:5px 0 0;font-size:28px;font-weight:700;line-height:1}.prog-distance-sub{margin:2px 0 5px;font-size:14px;color:var(--t-mut)}.prog-group ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:3px}.prog-group li{display:flex;justify-content:space-between;gap:8px;font-size:14px}.prog-group li span{color:var(--t-mut);font-size:14px}.prog-pyr{width:100%;margin:5px 0;border-collapse:collapse;font-size:14px}.prog-pyr th{text-align:left;font-weight:600;padding:3px 0}.prog-pyr td{padding:3px 0 3px 8px;font-weight:700;white-space:nowrap}.prog-pyr td.secure-muted{font-weight:400;font-size:14px}.prog-g1{border-color:var(--t-acc)}.prog-g2{border-color:#1760a8}.prog-g3{border-color:var(--t-ink)}.prog-g4{border-color:#c9a200}.prog-g5{border-color:#6a1b9a}.prog-g6{border-color:#d35400}.prog-g7{border-color:#008b8b}.prog-tag{display:inline-block;padding:1px 8px;border-radius:999px;color:#fff;font-size:14px;font-weight:700}.prog-tag.prog-g1{background:var(--t-acc)}.prog-tag.prog-g2{background:#1760a8}.prog-tag.prog-g3{background:var(--t-ink)}.prog-tag.prog-g4{background:#c9a200}.prog-tag.prog-g5{background:#6a1b9a}.prog-tag.prog-g6{background:#d35400}.prog-tag.prog-g7{background:#008b8b}.prog-off td{opacity:.5}.prog-check{display:flex;align-items:center;gap:5px;font-weight:600}.prog-missing{margin:13px 0 0;padding:8px 13px;border-radius:10px;background:#fff1dc;color:#6b4300;font-size:14px}.prog-sheet .prog-group{break-inside:avoid}
    .phv-counts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 13px}.phv-count{padding:8px 13px;border-radius:12px;border-left:5px solid}.phv-count span{display:block;font-size:14px;font-weight:600}.phv-count strong{font-size:28px}.phv-count.phv-before{background:var(--t-line);border-color:#1760a8;color:#0f4a85}.phv-count.phv-after{background:#e6f4ea;border-color:var(--t-ink2);color:var(--t-ink)}.phv-count.phv-unknown{background:var(--t-line);border-color:var(--t-mut);color:var(--t-ink2)}
    .phv-table .phv-group td{padding:8px 13px;font-size:14px;border-top:2px solid #fff}.phv-table .phv-group span{margin-left:13px;font-size:14px;font-weight:400;opacity:.8}.phv-table tr.phv-group.phv-before td{background:var(--t-line);color:#0f4a85}.phv-table tr.phv-group.phv-after td{background:#e6f4ea;color:var(--t-ink)}.phv-table tr.phv-group.phv-unknown td{background:var(--t-line);color:var(--t-ink2)}.phv-table tr.phv-before td:first-child{box-shadow:inset 4px 0 0 #1760a8}.phv-table tr.phv-after td:first-child{box-shadow:inset 4px 0 0 var(--t-ink2)}.phv-table tr.phv-unknown td:first-child{box-shadow:inset 4px 0 0 var(--t-mut)}.phv-before .phv-offset{color:#1760a8}.phv-after .phv-offset{color:var(--t-ink)}
    .phv-track{position:relative;width:150px;height:14px;border-radius:7px;background:linear-gradient(90deg,#d6e4f5 50%,var(--t-line) 50%)}.phv-zone{position:absolute;left:33.3%;width:33.4%;top:0;bottom:0;background:#fde3c3;opacity:.7}.phv-peak{position:absolute;left:50%;top:-3px;bottom:-3px;width:2px;background:var(--t-ink)}.phv-track i{position:absolute;top:50%;width:12px;height:12px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--t-ink);border:2px solid #fff;box-shadow:0 0 0 1px var(--t-ink)}
    .growth-advice{margin:8px 0 0;padding:8px 13px;border-radius:12px;background:#fff1dc;color:#6b4300;font-size:14px}.growth-chip{display:inline-block;padding:3px 8px;border-radius:999px;font-size:14px;font-weight:700}.growth-red{background:#fde8e6;color:#a32a1d}.growth-orange{background:#fff1dc;color:#9a5a00}.growth-green{background:#e6f4ea;color:var(--t-ink)}.growth-note{margin:8px 0 0;color:var(--t-mut);font-size:14px}
    .season-banner{display:flex;align-items:center;justify-content:space-between;gap:13px;margin:0 0 13px;padding:13px 21px;border-radius:14px;background:#fff6e0;border:1px solid #f0d58a;font-weight:600}.season-banner.is-current{background:var(--t-soft);border-color:var(--t-line);font-weight:700;color:var(--t-ink)}.season-picker{display:flex;align-items:center;gap:5px;font-size:14px;font-weight:600}.season-picker select{min-height:32px;border-radius:8px;border:1px solid var(--t-line);padding:0 8px;font:inherit;font-weight:700;background:#fff}.season-players{margin:8px 0;padding:8px 13px;border:1px solid var(--t-line);border-radius:12px;max-height:280px;overflow:auto}.season-players legend{font-weight:700;padding:0 5px}.season-player{display:flex;align-items:center;gap:8px;padding:5px 0;font-size:14px}.offline-banner{margin:0 0 13px;padding:13px 21px;border-radius:14px;background:var(--t-soft);border:1px solid #c8d8f5;font-weight:600}
    #portal-app :is([data-action="new-measurement"],[data-action="new-test-value"],[data-action="delete-test-value"],[data-action="new-fms"],[data-action="delete-fms"],[data-action="new-skinfold"],[data-action="delete-skinfold"],[data-action="new-injury"],[data-action="edit-injury"],[data-action="delete-injury"],[data-action="edit-player-profile"]),#portal-app .test-others{display:none!important}
    .chart-average{display:flex;flex-direction:column;align-items:flex-end;padding:8px 13px;border-radius:12px;background:var(--t-line);border:1px dashed var(--t-ink)}.chart-average em{font-style:normal;font-size:14px;color:var(--t-ink2)}.chart-average span{font-size:14px;color:var(--t-ink2);text-transform:none;letter-spacing:0}.chart-average strong{font-size:20px;font-weight:700;color:var(--t-ink)}
    .secure-nav{overflow-x:auto;scrollbar-width:none}.secure-nav::-webkit-scrollbar{display:none}@media(max-width:1360px){.secure-nav{padding:0 8px}.secure-nav button{padding:13px 8px;font-size:14px}}.secure-nav button{white-space:nowrap}
    .eyebrow.page-label{display:none}.secure-panel .eyebrow{color:var(--t-mut);font-weight:600}
    .help-tip{margin:5px 0 0;font-size:14px;color:var(--t-ink2)}.help-tip>summary{display:inline-block;cursor:pointer;color:var(--t-mut);font-size:14px;list-style:none;user-select:none}.help-tip>summary::-webkit-details-marker{display:none}.help-tip>summary:hover{color:var(--t-ink)}.help-tip[open]>summary{margin-bottom:5px}.help-tip>p,.help-tip>div{margin:0;padding:8px 13px;background:var(--t-soft);border-radius:10px;font-size:14px;line-height:1.5;color:var(--t-ink2)}
    .season-banner.is-current{background:transparent;border:0;box-shadow:none;padding:0 2px;margin:0 0 8px;justify-content:flex-end;gap:8px;font-size:14px;color:var(--t-mut)}.season-banner.is-current>span{display:none}.season-banner.is-current select{font-size:14px;padding:5px 8px}
    .tone-legend{opacity:.8;font-size:14px}.profile-stats .secure-stat>strong>.tone-badge:first-child{font-size:20px;font-weight:700;padding:3px 13px;border-radius:10px}.profile-stats .secure-stat>strong small{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:5px;font-weight:500}
    .report-presets{display:flex;flex-wrap:wrap;gap:5px;margin:5px 0 8px}.report-preset{cursor:pointer;border:1px solid var(--t-line);font:inherit;font-size:14px}
    .id-title{align-items:flex-start}.id-card{display:flex;gap:21px;align-items:flex-start;min-width:0}.id-photo{position:relative;flex:none;width:104px;height:130px;border-radius:14px;overflow:hidden;background:linear-gradient(160deg,var(--t-ink),var(--t-ink2));display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(29,44,38,.15)}.id-photo img{width:100%;height:100%;object-fit:cover;display:block}.id-initials{color:#fff;font-size:34px;font-weight:700;letter-spacing:0}.id-photo-btn,.id-photo-del{position:absolute;bottom:6px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(255,255,255,.92);display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.2)}.id-photo-btn{right:6px}.id-photo-del{left:6px;font-size:14px;color:#b42318}.id-info h1{margin:2px 0 8px}.id-facts{display:flex;flex-wrap:wrap;gap:8px 21px}.id-facts div{display:flex;flex-direction:column}.id-facts small{color:var(--t-ink2);font-size:14px;text-transform:none;letter-spacing:0}.id-facts strong{font-size:16px}.id-summary{margin:8px 0 0;font-size:14px}@media (max-width:560px){.id-photo{width:84px;height:105px}.id-card{gap:13px}.id-facts{gap:5px 13px}}
    .profile-tabs{display:flex;flex-wrap:wrap;gap:5px;margin:21px 0 5px}.profile-tabs button{border:1px solid var(--t-line);background:#fff;color:var(--t-ink);border-radius:999px;padding:8px 13px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}.profile-tabs button.active{background:var(--t-ink);border-color:var(--t-ink);color:#fff}.profile-tab-body>.secure-panel:first-child{margin-top:13px}
    .item-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}.item-row{display:flex;gap:8px;align-items:flex-start;padding:8px 13px;border:1px solid var(--t-line);border-radius:10px;background:var(--t-soft)}.item-dot{flex:none;width:12px;height:12px;border-radius:50%;margin-top:5px}.item-note{margin:13px 0 0;padding:8px 13px;border-left:3px solid #c9a227;background:#fdf8e8;border-radius:6px}.item-title{margin:21px 0 8px;font-size:14px}
    .profile-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:0 21px}.profile-row{display:flex;justify-content:space-between;gap:13px;padding:8px 0;border-bottom:1px solid var(--t-line)}.profile-row span{color:var(--t-ink2)}.profile-row strong{text-align:right;font-weight:600}.profile-wide{grid-column:1/-1}
    .rate-bar{width:120px;height:8px;border-radius:4px;background:var(--t-line);overflow:hidden}.rate-bar i{display:block;height:100%;background:var(--t-ink)}
    .full-sheet{max-width:900px;margin:0 auto;padding:13px;background:#fff;color:var(--t-ink);font:14px/1.45 var(--f),system-ui,sans-serif}.full-sheet .print-part{margin:21px 0 5px;padding-bottom:5px;border-bottom:2px solid var(--t-ink);font-size:16px;break-after:avoid}.full-sheet .secure-panel{break-inside:avoid;box-shadow:none;border:1px solid var(--t-line)}.full-sheet button,.full-sheet .profile-tabs{display:none!important}
    .test-others{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:8px}.test-cats{margin:0 0 13px}.test-table td,.test-table th{text-align:center;white-space:nowrap}.test-table td:first-child,.test-table th:first-child{text-align:left}.test-mean td{background:var(--t-soft)}.test-rows{display:grid;gap:8px}.test-row{padding:13px 13px;border:1px solid var(--t-line);border-radius:14px;background:#fff}.test-row-head{display:flex;align-items:flex-start;justify-content:space-between;gap:13px}.test-last{color:var(--t-ink)}.test-history{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.test-chip{display:inline-flex;align-items:center;gap:5px;padding:5px 8px;border-radius:999px;background:var(--t-soft);border:1px solid var(--t-line);font-size:14px}.test-chip small{color:var(--t-mut)}.test-chip button{border:0;background:none;color:#a32a1d;cursor:pointer;font-size:14px;padding:0 2px}.test-sub-title{margin-bottom:8px}.test-sub-title h3{margin:0}.radar-layout{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:13px;align-items:start}.radar-svg{width:100%;max-width:520px;display:block;margin:0 auto}.radar-legend{display:flex;justify-content:center;gap:13px;font-size:14px;color:var(--t-mut)}.radar-legend span{display:inline-flex;align-items:center;gap:5px}.radar-key{display:inline-block;width:18px;height:10px;border-radius:3px;background:#8e1b2c55;border:2px solid var(--t-acc)}.radar-key-team{background:none;border:2px dashed var(--t-mut)}.radar-picker{min-width:180px}.injury-splits{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:13px;margin:5px 0 13px}.injury-split h3{margin:0 0 5px;font-size:14px;color:var(--t-mut);text-transform:none}.injury-bar{display:grid;grid-template-columns:120px 1fr 28px;align-items:center;gap:8px;margin:5px 0;font-size:14px}.injury-bar i{display:block;height:10px;border-radius:6px;background:var(--t-acc)}.injury-bar strong{text-align:right}.injury-details summary{cursor:pointer;font-weight:700;margin:5px 0}@media(max-width:760px){.radar-layout{grid-template-columns:1fr}.test-row-head{flex-direction:column}}
    .equity-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:5px 0 13px}.equity-summary>div{padding:8px 13px;border-radius:12px;background:var(--t-soft);border:1px solid var(--t-line)}.equity-summary span{display:block;color:var(--t-mut);font-size:14px;font-weight:700;text-transform:none}.equity-summary strong{font-size:20px}.equity-alerts{margin-bottom:13px}.equity-bar{position:relative;min-width:120px;height:22px;border-radius:999px;background:var(--t-line);overflow:hidden}.equity-bar i{position:absolute;inset:0 auto 0 0;background:var(--t-ink2);border-radius:999px}.equity-low .equity-bar i{background:#e08a2c}.equity-bar span{position:relative;display:block;padding:0 8px;line-height:22px;font-size:14px;font-weight:700}.equity-low td{background:#fffaf0}.equity-recent{white-space:nowrap}.equity-dot{margin-right:3px;padding:2px 5px;font-size:14px}@media(max-width:700px){.equity-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .watch-advice{box-sizing:border-box;max-width:100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px 13px;flex:1 0 100%;margin-top:3px;padding:8px 13px;border-radius:10px;background:#fff;text-align:left}.watch-advice p{flex:1 1 240px;margin:0;font-size:14px;line-height:1.4}.watch-advice.is-done{background:#eef6ef}
    .birthdays h2{margin:0 0 5px}.birthdays ul{margin:0;padding:0;list-style:none}.birthdays li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:3px 13px;padding:5px 0;border-top:1px solid var(--t-line)}.birthdays li:first-child{border-top:0}.birthdays li span{color:var(--t-ink2)}.birthdays .is-today span{color:var(--t-acc);font-weight:700}
    .watch-panel{border-top:4px solid #c0392b}.watch-count{display:inline-grid;place-items:center;min-width:26px;height:26px;margin-left:5px;padding:0 8px;border-radius:999px;background:#c0392b;color:#fff;font-size:14px;vertical-align:3px}.watch-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}.watch-row{display:grid;grid-template-columns:auto minmax(140px,200px) 1fr;align-items:center;gap:13px;padding:8px 13px;border-radius:12px;background:#fff7f5;border:1px solid #f3d6cf}.watch-row.watch-medium{background:#fffaf0;border-color:#f2e2b8}.watch-dot{width:12px;height:12px;border-radius:50%;background:#c0392b;box-shadow:0 0 0 4px #c0392b22}.watch-medium .watch-dot{background:#e08a2c;box-shadow:0 0 0 4px #e08a2c22}.watch-name{display:grid}.watch-name small{color:var(--t-mut);font-size:14px;font-weight:700;text-transform:none;letter-spacing:0}.watch-signals{display:flex;flex-wrap:wrap;gap:5px}.watch-chip{padding:5px 8px;border-radius:999px;font-size:14px;font-weight:700}.watch-chip-high{background:#f8d7d0;color:#a1281a}.watch-chip-medium{background:#fde9c8;color:#8a5200}.watch-ok{margin:0;padding:13px;border-radius:12px;background:var(--t-line);color:var(--t-ink);font-weight:700}.watch-help{margin:8px 0 0;font-size:14px}.watch-panel:has(.watch-ok){border-top-color:var(--t-ink)}@media(max-width:700px){.watch-row{grid-template-columns:auto 1fr}.watch-signals{grid-column:1/-1}}
    .last-match.last-session{border-left-color:var(--t-ink)}.last-session-title{margin:8px 0 5px;font-size:20px;font-weight:700}.last-session-facts{display:flex;flex-wrap:wrap;gap:5px 13px;margin:0 0 13px;padding:0;list-style:none;color:var(--t-ink2);font-size:14px;font-weight:600}.last-session-facts li{display:flex;align-items:center;gap:5px}.last-session-attendance{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:13px}.last-session-attendance .att-chip strong{font-size:16px}.att-u15{background:var(--t-line);color:#5d6b2a}
    .session-hero{position:relative;display:block;margin:0 0 13px;padding:21px;border-radius:18px;background:linear-gradient(135deg,var(--t-ink) 0%,#0f3f28 100%);color:#fff;cursor:pointer;box-shadow:0 10px 24px #1f6b4555;overflow:hidden;animation:session-glow 2.2s ease-in-out infinite}.session-hero::after{content:"";position:absolute;right:-40px;top:-40px;width:160px;height:160px;border-radius:50%;background:#ffffff14;pointer-events:none}.session-hero h3{position:relative;margin:8px 0 2px;font-size:20px;font-weight:700}.session-hero .convoc-hero-new{background:#ffd23f;color:#0f3f28}.session-hero-details{position:relative;margin:0 0 8px;font-size:14px;opacity:.9;white-space:pre-wrap}.session-hero-ask{position:relative;margin:5px 0 0;font-size:16px;font-weight:700}.session-hero .rsvp-group{position:relative}.session-hero .rsvp{background:#fff;border-color:#fff;color:#0f3f28;font-weight:700;min-height:42px;padding:0 21px}.session-hero .rsvp:hover{background:#ffd23f;border-color:#ffd23f}.session-hero .q-group{position:relative}.session-hero:focus-visible{outline:3px solid #ffd23f;outline-offset:3px}@keyframes session-glow{50%{box-shadow:0 10px 30px #1f6b4590,0 0 0 4px #ffd23f66}}@media(prefers-reduced-motion:reduce){.session-hero{animation:none}}
    .portal-session.ps-new{border:2px solid var(--t-acc);background:#fff8f8;box-shadow:0 6px 18px #8e1b2c26;animation:ps-new-glow 2.2s ease-in-out infinite}.ps-new-badge{display:inline-block;margin:0 0 5px;padding:5px 13px;border-radius:999px;background:var(--t-acc);color:#fff;font-size:14px;font-weight:700}@keyframes ps-new-glow{50%{box-shadow:0 6px 22px #8e1b2c55,0 0 0 3px #8e1b2c22}}@media(prefers-reduced-motion:reduce){.portal-session.ps-new{animation:none}}
    .convoc-hero.is-u15{background:linear-gradient(135deg,#1f4f9a 0%,#0d2a5c 100%);box-shadow:0 10px 24px #1f4f9a55}.convoc-hero.is-u15 .convoc-hero-status{color:#0d2a5c}.convoc-hero.is-u15 .convoc-hero-new{background:#ffd23f;color:#0d2a5c}.convoc-hero.is-u15.is-new{animation:convoc-glow-u15 2s ease-in-out infinite}@keyframes convoc-glow-u15{50%{box-shadow:0 10px 30px #1f4f9a90,0 0 0 4px #ffd23f80}}.convoc-u15-banner{position:relative;display:inline-block;margin:8px 0 0;padding:5px 13px;border-radius:10px;background:#ffd23f;color:#0d2a5c;font-weight:700;font-size:14px;text-transform:none;letter-spacing:0}.u15-hero{margin:0 0 13px;padding:21px;border-radius:18px;background:linear-gradient(135deg,#1f4f9a 0%,#0d2a5c 100%);color:#fff}.u15-hero-kicker{margin:0;font-size:14px;font-weight:700;letter-spacing:0;text-transform:none;color:#ffd23f}.u15-hero h2{margin:8px 0 5px;font-size:28px;font-weight:700}.u15-hero-match{margin:0;font-size:16px;font-weight:700;opacity:.9}.u15-hero p{margin:5px 0 0}.u15-panel{border-left:5px solid #1f4f9a}.u15-fieldset{margin:13px 0;padding:13px 13px;border:2px solid #1f4f9a;border-radius:14px;background:var(--t-soft)}.u15-fieldset legend{padding:0 5px;color:#0d2a5c;font-weight:700}.u15-fieldset legend span{color:#5d6b84;font-size:14px;font-weight:600}.u15-summary{margin:5px 0 0;padding:5px 13px;border-radius:8px;background:var(--t-soft);color:#0d2a5c;font-size:14px}
    .last-match{display:block;padding:13px 21px;border-radius:18px;background:#fff;border:1px solid var(--t-line);border-left:6px solid var(--t-mut);cursor:pointer;transition:transform .15s,box-shadow .15s}.last-match:hover{transform:translateY(-2px);box-shadow:0 8px 20px #1d2c2614}.last-match:focus-visible{outline:3px solid #8e1b2c55;outline-offset:3px}.last-match-V{border-left-color:var(--t-ink)}.last-match-N{border-left-color:#e0a82e}.last-match-D{border-left-color:#c0392b}.last-match-head{display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--t-mut);font-size:14px;font-weight:700;letter-spacing:0;text-transform:none}.last-match-score{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:13px;margin:13px 0}.last-match-score span{font-size:16px;font-weight:700}.last-match-score span:last-child{text-align:right}.last-match-score strong{padding:5px 21px;border-radius:12px;background:var(--t-ink);color:#fff;font-size:28px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.last-match-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;color:var(--t-ink2);font-size:14px}.last-match-open{color:var(--t-acc);font-weight:700}.home-highlights{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:13px;margin-bottom:21px}.home-highlights .convoc-hero{margin:0}.home-title{margin-bottom:5px}.session-month-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:13px;padding-bottom:13px;border-bottom:1px solid var(--t-line)}.session-month-nav>div{display:grid;justify-items:center;text-align:center}.session-month-nav strong{font-size:16px}.session-month-nav span{font-size:14px}
    .msg-layout{display:grid;grid-template-columns:minmax(220px,320px) minmax(0,1fr);gap:13px;min-height:420px}.msg-list,.msg-main{background:#fff;border:1px solid var(--t-line);border-radius:16px;overflow:hidden}.msg-list{display:flex;flex-direction:column;max-height:70vh;overflow:auto}.msg-item{display:flex;align-items:center;gap:8px;width:100%;padding:13px;border:0;border-bottom:1px solid var(--t-line);background:#fff;text-align:left;font:inherit;color:var(--t-ink);cursor:pointer}.msg-item:hover{background:var(--t-soft)}.msg-item.active{background:var(--t-accsoft)}.msg-item.unread strong{font-weight:700}.msg-avatar{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:var(--t-acc);color:#fff;font-size:14px;font-weight:700}.msg-item-body{flex:1;min-width:0;display:grid;gap:2px}.msg-item-top{display:flex;justify-content:space-between;gap:8px}.msg-item-top strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.msg-item-top small{flex:none;color:var(--t-mut);font-size:14px}.msg-item-last{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--t-mut);font-size:14px}.msg-main{display:flex;flex-direction:column;max-height:70vh}.msg-placeholder{display:grid;place-items:center;flex:1;padding:34px;color:var(--t-mut);text-align:center}.msg-thread-head{display:flex;align-items:center;gap:8px;padding:13px 13px;border-bottom:1px solid var(--t-line)}.msg-thread-head div{display:grid;min-width:0}.msg-thread-head small{color:var(--t-mut);font-size:14px}.msg-back{display:none}.msg-thread{flex:1;overflow:auto;padding:13px;background:var(--t-soft);display:flex;flex-direction:column;gap:5px;min-height:240px}.msg-day{align-self:center;margin:8px 0 5px;padding:3px 8px;border-radius:999px;background:var(--t-line);color:var(--t-ink2);font-size:14px;font-weight:700;text-transform:capitalize}.msg-bubble{align-self:flex-start;max-width:78%;padding:8px 13px;border-radius:16px 16px 16px 4px;background:#fff;border:1px solid var(--t-line)}.msg-bubble.mine{align-self:flex-end;border-radius:16px 16px 4px 16px;background:var(--t-acc);border-color:var(--t-acc);color:#fff}.msg-bubble p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}.msg-sender{display:block;margin-bottom:2px;color:var(--t-acc);font-size:14px;font-weight:700}.msg-bubble time{display:block;margin-top:3px;font-size:12px;opacity:.7;text-align:right}.msg-composer{display:flex;gap:8px;padding:8px;border-top:1px solid var(--t-line);background:#fff}.msg-composer textarea{flex:1;box-sizing:border-box;min-height:44px;max-height:140px;border:1px solid var(--t-line);border-radius:12px;padding:8px;font:inherit;resize:vertical}.msg-empty{padding:21px;text-align:center}.msg-new-form .msg-search{box-sizing:border-box;width:100%;min-height:40px;margin:5px 0 8px;border:1px solid var(--t-line);border-radius:10px;padding:8px 8px;font:inherit}.msg-contacts{display:grid;gap:13px;max-height:38vh;overflow:auto;margin-bottom:8px}.msg-contact-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px}.msg-contact{display:flex;align-items:center;gap:8px;padding:8px 8px;border:1px solid var(--t-line);border-radius:10px;margin-bottom:5px;font-size:14px;cursor:pointer}.msg-contact:has(input:checked){border-color:var(--t-acc);background:var(--t-accsoft)}@media(max-width:760px){.msg-layout{grid-template-columns:1fr}.msg-layout.has-active .msg-list{display:none}.msg-layout:not(.has-active) .msg-main{display:none}.msg-back{display:inline-flex}.msg-list,.msg-main{max-height:none}.msg-thread{max-height:60vh}}
    .convoc-section h2{display:flex;align-items:center;gap:8px}.convoc-hero{position:relative;display:block;margin:0 0 13px;padding:21px 21px 13px;border-radius:18px;background:linear-gradient(135deg,var(--t-acc) 0%,#5f0f1d 100%);color:#fff;cursor:pointer;box-shadow:0 10px 24px #8e1b2c40;overflow:hidden;transition:transform .15s}.convoc-hero::after{content:"";position:absolute;right:-40px;top:-40px;width:160px;height:160px;border-radius:50%;background:#ffffff14}.convoc-hero:hover{transform:translateY(-2px)}.convoc-hero:focus-visible{outline:3px solid #f4c542;outline-offset:3px}.convoc-hero.is-not-called{background:#fff;color:var(--t-ink);border:2px solid var(--t-acc);box-shadow:none}.convoc-hero.is-not-called::after{background:#8e1b2c0d}.convoc-hero-top{display:flex;align-items:center;justify-content:space-between;gap:8px}.convoc-hero-kicker{font-size:14px;font-weight:700;letter-spacing:0;text-transform:none;opacity:.9}.convoc-hero-new{padding:3px 13px;border-radius:999px;background:#f4c542;color:#5f0f1d;font-size:14px;font-weight:700;text-transform:none;animation:convoc-pulse 1.6s ease-in-out infinite}.convoc-hero h3{position:relative;margin:8px 0 2px;font-size:20px;font-weight:700;line-height:1.15}.convoc-hero-label{margin:0;opacity:.8;font-size:14px;font-weight:600}.convoc-hero-facts{position:relative;display:flex;flex-wrap:wrap;gap:5px 13px;margin:13px 0 13px;padding:0;list-style:none;font-size:14px;font-weight:600}.convoc-hero-facts li{display:flex;align-items:center;gap:5px}.convoc-hero-bottom{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.convoc-hero-status{padding:5px 13px;border-radius:999px;background:#fff;color:var(--t-ink);font-weight:700;font-size:14px}.convoc-hero.is-not-called .convoc-hero-status{background:#edf0ed;color:var(--t-ink2)}.convoc-hero-open{font-weight:700;font-size:14px}.convoc-hero.is-new{animation:convoc-glow 2s ease-in-out infinite}@keyframes convoc-pulse{50%{transform:scale(1.08)}}@keyframes convoc-glow{50%{box-shadow:0 10px 30px #8e1b2c80,0 0 0 4px #f4c54266}}@media(prefers-reduced-motion:reduce){.convoc-hero-new,.convoc-hero.is-new{animation:none}}.history-toggle{display:flex;justify-content:center}.history-button{min-width:240px;justify-content:center}.history-button span{display:inline-grid;place-items:center;min-width:22px;height:22px;margin-left:5px;padding:0 5px;border-radius:999px;background:var(--t-acc);color:#fff;font-size:14px}
    .session-details,.ps-details{white-space:pre-wrap}.session-details{margin:8px 0;padding:8px 13px;border-left:3px solid var(--t-acc);border-radius:8px;background:#fbf7f2;color:var(--t-ink2)}.ps-details{margin:5px 0 0;color:var(--t-ink2);font-size:14px}.portal-details{margin-top:13px;padding:8px 13px;border-radius:12px;background:#fbf7f2}.portal-details span{display:block;color:var(--t-mut);font-size:14px;font-weight:600}.portal-details p{margin:5px 0 0;white-space:pre-wrap}.convoc-state{display:inline-block;margin-top:5px;padding:5px 8px;border-radius:999px;font-size:14px;font-weight:700}.convoc-sent{background:#d9efdc;color:var(--t-ink)}.convoc-draft{background:#fcf1bf;color:#7f6400}.convoc-infos{margin:0 0 5px;font-weight:600}.convoc-group{margin-top:8px}.convoc-group p{margin:5px 0 0;color:var(--t-ink2)}.convoc-group ul{margin:5px 0 0;padding-left:21px;columns:2;column-gap:21px}.convoc-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:13px 0 8px}.convoc-head #convoc-count{color:var(--t-mut);font-size:14px}.convoc-head .secure-actions{margin-left:auto}.convoc-players{display:grid;gap:5px;max-height:42vh;overflow:auto;padding-right:5px}.convoc-player{display:grid;gap:5px;padding:8px 0;border-bottom:1px solid var(--t-line)}.convoc-player>span{font-weight:600;font-size:14px}.convoc-choice{display:flex;flex-wrap:wrap;gap:5px}.convoc-opt{position:relative}.convoc-opt input{position:absolute;opacity:0;inset:0}.convoc-opt span{display:inline-block;padding:5px 8px;border:1px solid var(--t-line);border-radius:999px;font-size:14px;font-weight:600;cursor:pointer;background:#fff}.convoc-opt input:focus-visible+span{outline:3px solid #8e1b2c55}.convoc-convoque input:checked+span{background:var(--t-ink);border-color:var(--t-ink);color:#fff}.convoc-non_convoque input:checked+span{background:var(--t-mut);border-color:var(--t-mut);color:#fff}.convoc-u15_d2 input:checked+span,.convoc-u15_r1 input:checked+span{background:#5d6b2a;border-color:#5d6b2a;color:#fff}.convoc-new{border-color:var(--t-acc)!important;box-shadow:0 0 0 2px #8e1b2c33}.convoc-badge{display:inline-block;margin-left:5px;padding:2px 8px;border-radius:999px;background:var(--t-acc);color:#fff;font-size:14px;font-weight:700}.convoc-message{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0;font-size:16px;font-weight:600}.convoc-status-convoque{border-left:4px solid var(--t-ink)}.convoc-status-non_convoque{border-left:4px solid var(--t-mut)}.convoc-status-u15_d2,.convoc-status-u15_r1{border-left:4px solid #5d6b2a}@media(max-width:700px){.convoc-group ul{columns:1}}
    .question-score{margin:0 0 13px;padding:13px;border-radius:12px;background:var(--t-soft);color:var(--t-ink);font-size:14px}.question-card.is-off{background:var(--t-soft)}.question-card.is-off h3{color:var(--t-mut)}.q-switch{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 5px;border:0;background:none;color:var(--t-ink);font:600 14px var(--f),system-ui,sans-serif;cursor:pointer}.q-switch i{position:relative;flex:none;width:52px;height:32px;border-radius:16px;background:#8e8e93}.q-switch i::after{content:'';position:absolute;top:3px;left:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:left .15s}.q-switch[aria-checked="true"] i{background:#2a8a47}.q-switch[aria-checked="true"] i::after{left:23px}.q-switch:focus-visible{outline:3px solid #8e1b2c55;outline-offset:2px}.q-switch:disabled{opacity:.6}
    .question-cards{display:grid;gap:8px}.question-card{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:13px;align-items:start;padding:13px;border:1px solid var(--t-line);border-radius:14px;background:#fff}.question-order{display:grid;justify-items:center;gap:5px}.question-order span{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--t-bg);font-weight:700}.question-order .btn{min-width:30px;padding:0 5px}.question-body h3{margin:2px 0 5px;font-size:16px}.question-body>p{margin:0 0 8px}.question-meta{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}.question-protected{background:#fcf1bf;color:#7f6400}.answers-preview{display:grid;gap:5px;margin:5px 0 0;padding:0;list-style:none}.answers-preview li{display:flex;align-items:center;gap:8px;font-size:14px}.answers-preview .scale-dot{width:22px;height:22px;font-size:14px}.answers-preview small{color:var(--t-mut)}.answers-chips{display:flex;flex-wrap:wrap;gap:5px}.answers-chips span{padding:5px 8px;border:1px solid var(--t-line);border-radius:999px;font-size:14px}.answers-free{margin:5px 0 0}.question-actions{flex-direction:column;align-items:stretch}.questions-banner{display:flex;align-items:center;justify-content:space-between;gap:13px;margin:0 0 13px;padding:13px 13px;border-radius:14px;background:#fff6d6;border:1px solid #f0d77b}.questions-banner span{display:block;margin-top:3px;color:#6b5a1a;font-size:14px}.questions-uptodate{margin:0 0 13px}.retired-questions{margin-top:13px;font-size:14px}.retired-questions summary{cursor:pointer;font-weight:700;color:var(--t-ink2)}.retired-question{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid var(--t-line)}.answer-labels-field{grid-column:1/-1;margin-top:5px}.answer-labels-field>p{margin:2px 0 8px;font-size:14px}.answer-labels{display:grid;gap:5px}.answer-label-row{display:grid;grid-template-columns:32px minmax(0,1.3fr) minmax(0,1fr);gap:8px;align-items:center}.answer-label-row input{box-sizing:border-box;width:100%;min-height:38px;border:1px solid var(--t-line);border-radius:10px;padding:5px 8px;font:inherit}@media(max-width:700px){.question-card{grid-template-columns:auto minmax(0,1fr)}.question-actions{grid-column:1/-1;flex-direction:row}.questions-banner{flex-direction:column;align-items:stretch}.answer-label-row{grid-template-columns:32px minmax(0,1fr)}.answer-label-row input[data-answer-detail]{grid-column:2}}
    .acwr-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:5px;margin:5px 0 13px}.acwr-count{display:flex;align-items:center;gap:8px;padding:8px 13px;border-radius:10px;font-weight:600}.acwr-count strong{font-size:20px;line-height:1}.acwr-count span{font-size:14px}.acwr-cell{display:flex;align-items:center;gap:8px}.acwr-gauge{position:relative;flex:none;width:90px;height:8px;border-radius:999px;background:linear-gradient(90deg,#3b82c4 0 40%,var(--t-ink2) 40% 65%,#e08a2c 65% 75%,#c0392b 75% 100%);opacity:.85}.acwr-gauge i{position:absolute;top:50%;width:12px;height:12px;border:2px solid #fff;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 0 1px var(--t-ink)}.load-risk{color:#fff;background:#c0392b}.load-warning{margin-top:3px;color:#a1570d;font-size:14px;font-weight:600;white-space:nowrap}.acwr-help{margin-top:13px;padding:8px 13px;border-radius:12px;background:var(--t-soft);font-size:14px}.acwr-help summary{cursor:pointer;font-weight:700}.acwr-help p{margin:8px 0 0;color:var(--t-ink2)}
    .weekly-load-table th,.weekly-load-table td{text-align:center;white-space:nowrap}.weekly-load-table th:first-child,.weekly-load-table td:first-child{text-align:left}.weekly-load-table .weekly-average td{background:var(--t-line);border-bottom:2px solid var(--t-line)}.weekly-load-table .weekly-average .sticky-col{background:var(--t-line)}
    ${SCALE_CSS}${BODY_CSS}.place-link{display:inline;min-height:0;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer}.portal-info .place-link,.match-info .place-link{color:var(--t-acc);font-weight:700}.place-choices{display:grid;gap:8px;margin:13px 0 0}.place-choices .btn{display:flex;align-items:center;justify-content:center;min-height:48px;text-decoration:none}
    .portal-questionnaire .pq-question{margin:21px 0 0;padding:0;border:0}.portal-questionnaire legend{margin-bottom:8px;font-size:14px;font-weight:700}.pq-scale{display:flex;flex-wrap:wrap;gap:5px}.pq-scale label{position:relative}.pq-scale input{position:absolute;opacity:0;inset:0}
    .pq-scale span{display:grid;place-items:center;min-width:40px;height:40px;border:1px solid var(--t-line);border-radius:10px;background:#fff;font-weight:700;cursor:pointer}.pq-scale input:checked+span{background:var(--t-acc);border-color:var(--t-acc);color:#fff}.pq-scale input:focus-visible+span{box-shadow:0 0 0 3px #8e1b2c33}
    .pq-labels{display:flex;justify-content:space-between;margin-top:5px;color:var(--t-mut);font-size:14px}.portal-questionnaire select,.portal-questionnaire textarea,.portal-questionnaire input[type="number"]{box-sizing:border-box;width:100%;min-height:40px;border:1px solid var(--t-line);border-radius:10px;padding:8px 13px;font:inherit}
    .session-where{color:var(--t-acc)!important;font-weight:600}
    .accounts-panel .pending-count{display:inline-block;margin-left:8px;padding:3px 13px;border-radius:999px;background:#fcf1bf;color:#7f6400;font-size:14px;font-weight:700;vertical-align:middle}.account-pending td{background:#fffaf0}
    .account-status{display:inline-block;padding:3px 13px;border-radius:999px;font-size:14px;font-weight:700}.status-pending{background:#fcf1bf;color:#7f6400}.status-approved{background:#d9efdc;color:var(--t-ink)}.status-rejected{background:#edf0ed;color:var(--t-mut)}
    .account-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;max-height:320px;overflow:auto}.account-choice{display:flex;align-items:center;gap:8px;padding:8px 13px;border:1px solid var(--t-line);border-radius:10px;font-size:14px;cursor:pointer}.account-choice:has(input:checked){border-color:var(--t-acc);background:var(--t-accsoft)}
    @media(max-width:700px){.portal-info{grid-template-columns:1fr}.portal-session{gap:8px;padding:13px}.ps-date{width:50px}.ps-date strong{font-size:20px}.account-choices{grid-template-columns:1fr}}
    .secure-table .sticky-col{position:sticky;left:0;z-index:2;background:#fff;box-shadow:1px 0 0 var(--t-line)}.secure-table tbody tr:nth-child(even) .sticky-col{background:var(--t-soft)}.secure-table th.sticky-col{z-index:3;background:var(--t-soft)}
    .account-banner{display:flex;align-items:center;gap:13px;margin:0 0 13px;padding:13px 13px;border-radius:12px;background:#fdf3d6;border-left:4px solid #e8b42b}.account-banner p{flex:1;margin:0;display:grid;gap:2px}.account-banner p strong{font-size:14px}.account-banner p span{color:#6b6440;font-size:14px}.account-banner-dot{display:grid;place-items:center;min-width:30px;height:30px;border-radius:999px;background:var(--t-acc);color:#fff;font-weight:700;font-size:14px}
    .access-tag{display:inline-block;padding:3px 8px;border-radius:999px;font-size:14px;font-weight:700;white-space:nowrap}.access-admin{background:#f6e3e6;color:var(--t-acc)}.access-staff{background:var(--t-line);color:#2d5a8c}.access-choice span{display:grid;gap:3px}.access-choice small{color:var(--t-mut);font-size:14px;line-height:1.4;font-weight:400}
    #secure-admin.read-only .secure-header-actions::before{content:"Lecture seule";padding:5px 13px;border-radius:999px;background:var(--t-line);color:#2d5a8c;font-size:14px;font-weight:700;align-self:center}
    .nav-count{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:5px;padding:0 5px;border-radius:999px;background:var(--t-acc);color:#fff;font-size:12px;font-weight:700;vertical-align:1px}.account-delete{color:#a84433!important}
    .metric-chart-toolbar{display:flex;align-items:center;gap:8px;margin:13px 0 5px;font-size:14px;color:var(--t-ink2)}.metric-chart-toolbar select{min-height:34px;border:1px solid var(--t-line);background:#fff;padding:0 13px;font:inherit;font-size:14px;font-weight:600}.metric-chart-single{max-width:560px}.metric-chart-block.is-second{display:none}
    .portal-match .match-columns{margin-top:0}.player-match-row{cursor:pointer}
    @media(max-width:700px){.account-banner{flex-wrap:wrap}.account-banner .btn{width:100%}}
    .shortage-box{margin-top:13px;padding:13px 13px;border-radius:12px;background:#fdf0d5;border-left:4px solid #e8892b}.shortage-none{background:#e6f0e5;border-left-color:var(--t-ink2)}.shortage-box p{display:flex;flex-wrap:wrap;align-items:baseline;gap:5px 8px;margin:0 0 8px}.shortage-box p strong{font-size:14px}.shortage-box p span{color:var(--t-mut);font-size:14px}.shortage-box>div{display:flex;flex-wrap:wrap;gap:5px}
.playtime-lines{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;margin:8px 0 0;font-size:14px;color:var(--t-ink2)}.playtime-lines span{display:inline-block;width:22px;height:0;border-top:2px dashed var(--t-ink)}.playtime-lines .pl-reference{border-top:2px dotted #e8892b;margin-left:13px}
    .playtime-scope{margin:0 0 8px}.playtime-scope select{min-width:260px}.playtime-table .pt-rank{display:inline-block;min-width:22px;color:var(--t-mut);font-weight:700;font-size:14px}.playtime-table .pt-cell{text-align:center}.playtime-table td.pt-cell strong{display:block;font-size:14px}.playtime-table td.pt-cell small,.playtime-table .pt-total small{display:block;color:var(--t-mut);font-size:14px}.playtime-table .pt-empty{color:var(--t-mut)}.playtime-table .pt-total{min-width:190px}.pt-total-bar{position:relative;height:22px;border-radius:6px;background:var(--t-line);overflow:hidden}.pt-total-bar i{position:absolute;inset:0 auto 0 0;background:#8e1b2c33;border-radius:6px}.pt-total-bar strong{position:relative;display:block;padding:2px 8px;font-size:14px;line-height:18px}.playtime-table tfoot td{border-top:2px solid var(--t-line);background:var(--t-soft);font-weight:600}.playtime-table tfoot td.pt-cell strong{font-size:14px}
    .shortage-chip{display:inline-flex;align-items:baseline;gap:5px;padding:5px 13px;border-radius:999px;background:#fff;font-size:14px;font-variant-numeric:tabular-nums}.shortage-chip em{font-style:normal;color:#a1281a;font-size:14px;font-weight:700}
    .pitch-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.pitch-toolbar label{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px}.pitch-toolbar select{min-height:36px;border:1px solid var(--t-line);border-radius:8px;padding:0 13px;font:inherit;font-weight:700}
    .pitch{position:relative;width:100%;max-width:520px;aspect-ratio:4/5;margin:0 auto 13px;border-radius:14px;overflow:hidden;background:repeating-linear-gradient(180deg,var(--t-ink2) 0 10%,var(--t-ink2) 10% 20%);box-shadow:inset 0 0 0 3px #ffffffb3}
    .pitch::before{content:'';position:absolute;left:3px;right:3px;top:50%;border-top:2px solid #ffffffb3}
    .pitch-circle{position:absolute;left:50%;top:50%;width:26%;aspect-ratio:1;border:2px solid #ffffffb3;border-radius:50%;transform:translate(-50%,-50%)}
    .pitch-box{position:absolute;left:24%;right:24%;height:15%;border:2px solid #ffffffb3}.pitch-box-top{top:-2px}.pitch-box-bottom{bottom:-2px}
    .pitch-slot{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;width:84px;border:0;background:none;padding:0;color:#fff;cursor:pointer;font:inherit}.pitch-slot:disabled{cursor:default}
    .pitch-avatar{display:grid;place-items:center;width:44px;height:44px;border:3px solid #c8102e;border-radius:12px;background:var(--t-acc);color:#fff;font-weight:700;font-size:16px;letter-spacing:0;box-shadow:0 2px 6px #0004;transition:transform .15s}.pitch-slot:not(:disabled):hover .pitch-avatar,.pitch-slot:focus-visible .pitch-avatar{transform:scale(1.08)}
    .pitch-empty .pitch-avatar{border-style:dashed;border-color:#fff;background:#ffffff33;font-size:20px;font-weight:600}
    .pitch-name{max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:700;text-transform:none;text-shadow:0 1px 3px #000a}.pitch-meta{font-size:12px;font-weight:600;text-shadow:0 1px 3px #000a;white-space:nowrap}
    .pitch-formation{position:absolute;left:10px;bottom:8px;color:#fff;font-size:12px;font-weight:700;letter-spacing:0;text-shadow:0 1px 3px #000a}.pitch-formation strong{display:block;font-size:16px;letter-spacing:0}
    .picker-title{margin:13px 0 5px;color:var(--t-mut)!important;font-size:14px!important;font-weight:700;letter-spacing:0;text-transform:none}.picker-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.picker-item{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 13px;border:1px solid var(--t-line);border-radius:10px;background:#fff;text-align:left;cursor:pointer;font:inherit}.picker-item:hover{border-color:var(--t-acc)}.picker-item small{color:var(--t-mut);font-size:14px}.picker-current{border-color:var(--t-acc);background:var(--t-accsoft)}
    .sub-form{display:grid;grid-template-columns:90px minmax(0,1fr);gap:8px;align-items:end;margin-bottom:13px;padding:13px;border-radius:12px;background:var(--t-soft)}.sub-form label:nth-of-type(3),.sub-form button{grid-column:1/-1}.sub-form label{display:grid;gap:5px;font-size:14px;font-weight:600;color:var(--t-ink2)}.sub-form input,.sub-form select{box-sizing:border-box;width:100%;min-height:36px;border:1px solid var(--t-line);border-radius:8px;background:#fff;padding:0 8px;font:inherit;font-size:14px}
    .sub-remove{margin-left:auto;border:0;background:none;color:#a1281a;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
    @media(max-width:700px){.pitch-slot{width:66px}.pitch-avatar{width:36px;height:36px;font-size:14px;border-width:2px;border-radius:10px}.pitch-name{max-width:66px;font-size:12px}.pitch-meta{font-size:12px}.picker-list{grid-template-columns:1fr}.sub-form{grid-template-columns:72px minmax(0,1fr)}}
    @media(max-width:900px){.metric-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.metric-charts,.season-grid{grid-template-columns:1fr}.leader-grid{grid-template-columns:1fr 1fr}.match-columns{grid-template-columns:1fr}.match-stats{grid-template-columns:1fr 1fr}}
    @media(max-width:700px){.match-hero{padding:13px;gap:8px}.match-hero div{font-size:14px}.match-hero>strong{font-size:28px}.leader-grid{grid-template-columns:1fr}.compo-line{grid-template-columns:1fr}.team-minutes{grid-template-columns:repeat(3,minmax(0,1fr))}}
    .secure-toast{border-radius:10px;font-size:14px}
    @media(max-width:700px){#secure-admin{font-size:16px}.secure-content{padding:13px 13px 40px}.secure-panel{padding:13px;border-radius:12px}.secure-stat{padding:13px;border-radius:12px}.secure-stat strong{font-size:20px}.secure-nav{padding:0 8px}.secure-nav button{padding:13px 8px;font-size:14px}.secure-title h1{font-size:28px}}
  `;
  // Tous les tableaux : colonnes à la largeur de leur contenu (comme « Charge de travail »), sans s’étirer sur la page ;
  // les colonnes de texte long (questions, notes) passent à la ligne.
  css.textContent += `
    #secure-admin .secure-table{width:max-content;min-width:0;max-width:none}
    #secure-admin .secure-table th,#secure-admin .secure-table td{white-space:nowrap;padding:8px 13px}
    #secure-admin .secure-table th:first-child,#secure-admin .secure-table td:first-child{padding-right:21px}
    #secure-admin .secure-table td.cell-wrap{white-space:normal;min-width:220px;max-width:420px}
    #secure-admin .secure-table .session-month td{padding:8px 13px}
    #secure-admin .secure-table .secure-actions{align-items:center;flex-wrap:nowrap}
    @media(max-width:700px){#secure-admin .secure-table th,#secure-admin .secure-table td{padding:8px 8px}#secure-admin .sessions-table{width:100%}#secure-admin .sessions-table tr.session-row td{padding:0;white-space:normal}#secure-admin .secure-table td.cell-wrap{min-width:180px}}
  `;
  // Mise en page des maquettes (décembre 2026) : pages plus compactes au téléphone.
  css.textContent += `
    .season-banner.is-current{margin:21px 0 0}
    .sub-nav .sub-back{margin-left:auto;border-color:transparent;border-radius:10px;background:var(--t-line);color:var(--t-ink2)}
    .last-session-attendance,.day-card .last-session-attendance{justify-content:center}
    .watch-panel .watch-row{display:flex;flex-wrap:wrap;gap:8px 13px}.watch-panel .watch-signals{flex:1;justify-content:flex-end}
    .date-title,.one-line{white-space:nowrap}
    .watch-group{margin:0 0 8px;font-size:16px}.watch-later{margin-top:13px}.watch-later .watch-group span{margin-left:5px;padding:1px 8px;border-radius:999px;background:#fde9c8;color:#8a5200;font-size:14px}.watch-later .watch-list{margin-top:8px}
    .session-head{align-items:center;margin-bottom:13px}.session-head .btn{flex:none}.session-where{color:var(--t-acc)!important;font-weight:600}.session-tools{margin-bottom:13px}
    html body .btn.reminders-open{display:flex;align-items:center;gap:8px;width:100%;min-height:52px;margin-bottom:13px;padding:0 21px;font-size:16px;text-align:left}.reminders-open small{margin-left:auto;font-weight:500}.reminders-open b{font-size:20px;line-height:1}
    .share-head{align-items:center;margin-bottom:0}.share-head .btn{flex:none}.share-head+.share-lines{margin-top:5px}
    .match-top{flex-wrap:wrap}.match-top>div:first-child{flex:1 1 400px;min-width:0}.match-info dd.is-long{white-space:normal}html body .match-top .match-name{overflow:hidden;font-size:clamp(17px,calc(155vw / var(--n)),30px);line-height:1.25;white-space:nowrap;text-overflow:ellipsis}.match-info{display:grid;gap:5px;margin:8px 0 0}.match-info>div{display:grid;grid-template-columns:52px minmax(0,1fr);align-items:baseline;gap:8px}.match-info dt{color:var(--t-mut);font-size:14px}.match-info dd{margin:0;overflow:hidden;font-size:16px;font-weight:600;white-space:nowrap;text-overflow:ellipsis}.match-info dd::first-letter{text-transform:uppercase}
    .match-hero>span{font-weight:700;font-size:20px;overflow-wrap:anywhere}.match-hero>span:last-child{text-align:right}.match-hero>div,.match-hero>div:last-child{align-items:center;text-align:center;gap:5px}.match-hero>div>strong{font-size:28px;font-weight:700;line-height:1.1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}
    .match-parts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:13px;margin-bottom:13px}html body .match-parts .btn{justify-content:center;min-height:52px;font-size:16px;font-weight:700;color:var(--t-ink)}html body .match-parts .btn[aria-expanded=true]{background:var(--t-ink);color:#fff}
    html body .equity-summary.team-facts{grid-template-columns:repeat(3,minmax(0,1fr))}
    .growth-state{margin:8px 0 0!important}.metric-grid.growth-grid{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}
    @media(max-width:700px){
      html body .home-tools{flex-wrap:nowrap}html body .home-tools .btn{padding:0 8px;gap:5px;white-space:nowrap;justify-content:center}html body .last-session-facts{gap:5px 13px}
      html body .day-actions{grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px}html body .day-action{gap:5px;padding:5px;font-size:14px;line-height:1.2}html body .day-action .line-ico{width:19px;height:19px}html body .day-action:nth-child(4){grid-column:1/-1;min-height:44px}
      html body .watch-panel .watch-row{padding:8px 8px}html body .watch-panel .watch-chip{text-align:right}
      html body .sub-nav:has(.sub-back){gap:5px}html body .sub-nav:has(.sub-back) button{padding:0 13px;font-size:14px}
      html body .session-head,html body .share-head{flex-direction:row;align-items:center}html body .session-head>div,html body .share-head>div{flex:1;min-width:0}html body .day-head .date-title{font-size:min(20px,4.8vw)}html body .session-head .date-title{font-size:min(20px,5vw)}html body .day-head .btn{padding:0 8px}html body .session-head{gap:8px}html body .session-head .btn{padding:0 8px;font-size:14px;white-space:nowrap}
      html body .session-tools{display:flex;flex-wrap:nowrap;gap:8px}html body .session-tools .btn{flex:1 1 auto;min-height:44px;padding:0 5px!important;white-space:nowrap}
      html body .match-top>div{width:100%}html body .match-top>div:first-child{flex:none}.match-info dd{font-size:clamp(12px,calc(145vw / var(--n)),16px)}.match-info dd.is-long{font-size:14px}html body .match-tools,html body .id-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}html body .match-tools .btn:last-child:nth-child(odd),html body .id-tools .btn:last-child:nth-child(odd){grid-column:1/-1}
      html body .match-hero{gap:8px;padding:13px 13px}html body .match-hero>span{font-size:16px}
      html body .team-row{display:grid;grid-template-columns:repeat(5,auto);gap:5px}html body .team-row .btn{justify-content:center;min-height:44px;padding:0 5px!important}
      html body .team-form{flex-wrap:nowrap;gap:5px}html body .team-form>span:first-child{white-space:nowrap}
      html body .profile-tabs{gap:5px}html body .profile-tabs button{flex:1 1 auto;min-height:40px;padding:0 8px}
      html body .metric-grid.growth-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)}html body .growth-grid .metric-tile:nth-child(n+3){grid-column:1/-1}html body .growth-grid .metric-tile small{white-space:normal}
    }
  `;
  // Feuille de match en lignes, listes courtes et présences (décembre 2026).
  css.textContent += `
    .seg{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:0 0 13px;padding:5px;border-radius:14px;background:var(--t-line)}.seg button{min-height:44px;border:0;border-radius:10px;background:transparent;color:var(--t-ink2);font:inherit;font-size:16px;font-weight:700;cursor:pointer}.seg button[aria-pressed=true]{background:#fff;color:var(--t-ink);box-shadow:0 1px 3px #17231e22}
    .match-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:13px;margin-bottom:13px}.next-match{border-left-color:var(--t-acc)}html body .list-all{width:100%;min-height:44px;margin-top:13px}
    .ms-tip{margin:0 0 8px;font-size:14px}.ms-head,.ms-row{display:grid;grid-template-columns:minmax(0,1fr) 150px repeat(5,68px);gap:8px;align-items:center}.ms-head{padding:0 8px 5px;color:var(--t-mut);font-size:14px;font-weight:700}.ms-head span:nth-child(n+3){text-align:center;white-space:nowrap}.ms-head span:nth-child(5){margin:0 -8px}.ms-yellow::before,.ms-red::before{content:"";display:inline-block;width:8px;height:11px;margin-right:5px;border-radius:2px;background:#f2b705;vertical-align:-1px}.ms-red::before{background:#d92d20}.ms-list{container-type:inline-size}.ms-cell>span{display:none}
    .ms-group{display:flex;align-items:center;gap:8px;margin:13px 0 5px;color:var(--t-ink);font-size:16px;font-weight:700}.ms-group[hidden],.ms-list [hidden]{display:none}.ms-group b{padding:1px 8px;border-radius:999px;background:var(--t-line);color:var(--t-ink2);font-size:14px}.ms-fold{width:100%;min-height:44px;padding:0 13px;border:0;border-radius:10px;background:var(--t-soft);font-family:inherit;cursor:pointer}.ms-fold::after{content:"›";margin-left:auto;font-size:20px;transform:rotate(90deg)}.ms-fold[aria-expanded=true]::after{transform:rotate(-90deg)}
    .ms-row{padding:5px 8px;border-bottom:1px solid var(--t-line)}.ms-played{box-shadow:inset 3px 0 0 var(--t-ink2)}.ms-name{display:flex;flex-direction:column;justify-content:center;min-width:0;min-height:44px;padding:0 0 0 5px;border:0;background:none;color:var(--t-ink);font:inherit;text-align:left;cursor:pointer}.ms-name strong{overflow:hidden;font-size:16px;text-overflow:ellipsis}.ms-name strong::after{content:" ›";color:var(--t-acc)}.ms-name[aria-expanded=true] strong::after{content:" ⌄"}.ms-name small{color:var(--t-ink2);font-size:14px;line-height:1.25}
    .ms-row .ms-input{box-sizing:border-box;width:100%;min-width:0;min-height:44px;padding:2px 5px;border:1px solid var(--t-line);border-radius:10px;background:#fff;color:var(--t-ink);font:inherit;font-size:16px}.ms-row .ms-num{text-align:center}.ms-row .ms-minutes{font-weight:700}.ms-idle>.ms-cell{visibility:hidden}
    .ms-rest{grid-column:1/-1;padding:8px;border-radius:12px;background:var(--t-soft)}.ms-fields{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:8px}.ms-periods{grid-template-columns:repeat(6,minmax(0,1fr))}.ms-rest label span{display:block;margin-bottom:2px;color:var(--t-ink2);font-size:14px;font-weight:600}.ms-link{min-height:44px;padding:0;border:0;background:none;color:var(--t-acc);font:inherit;font-size:14px;font-weight:700;cursor:pointer}
    @container (max-width:640px){.ms-head{display:none}.ms-row{grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.ms-row>.ms-name{grid-column:span 3}.ms-row>.ms-status{grid-column:span 2}.ms-cell>span{display:block;margin-bottom:2px;color:var(--t-mut);font-size:12px;font-weight:600;text-align:center}.ms-idle>.ms-cell{display:none}}
    .ms-total{display:flex;flex-wrap:wrap;gap:5px 13px;margin:13px 0 0;padding:8px 13px;border-radius:10px;background:var(--t-soft);font-size:14px}
    .prz-row{border-bottom:1px solid var(--t-line)}.prz-row>summary{display:grid;grid-template-columns:minmax(80px,150px) minmax(0,1fr) 52px 56px;gap:8px;align-items:center;min-height:48px;cursor:pointer;list-style:none}.prz-row>summary::-webkit-details-marker{display:none}.prz-name{overflow:hidden;font-size:16px;text-overflow:ellipsis}.prz-bar{position:relative;height:14px;border-radius:7px;background:var(--t-line)}.prz-bar i{display:block;height:100%;border-radius:7px;background:var(--t-ink2)}.prz-bar u{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--t-ink)}.prz-rate{font-size:16px;text-align:right;white-space:nowrap}.prz-row small{color:var(--t-ink2);font-size:14px;text-align:right;white-space:nowrap}
    .prz-body{margin-bottom:8px;padding:8px 13px 0;border-radius:12px;background:var(--t-soft)}.prz-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.prz-facts span{color:var(--t-ink2);font-size:14px}.prz-facts div>span{display:block}.prz-facts strong span{font-size:inherit}
    .growth-reminder{display:flex;align-items:center;justify-content:space-between;gap:13px;width:100%;min-height:48px;margin:0 0 13px;padding:8px 13px;border:0;border-radius:12px;background:#fff1dc;color:#6b4300;font:inherit;font-size:14px;text-align:left;cursor:pointer}.growth-reminder>span:last-child{flex:none;font-weight:700}.growth-reminder small{display:block;margin-top:2px;font-size:14px}.watch-later .growth-reminder{margin:8px 0 0}.growth-names{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:0 21px;margin:5px 0 0;padding:0 13px;list-style:none}.growth-names li{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;min-height:44px;border-bottom:1px solid var(--t-line)}.growth-names small{color:var(--t-mut);font-size:14px;white-space:nowrap}
    @media(max-width:700px){.ms-row{padding-left:5px;padding-right:0}.ms-row .ms-num{padding:2px}.ms-periods{grid-template-columns:repeat(2,minmax(0,1fr))}.prz-row>summary{grid-template-columns:84px minmax(0,1fr) 46px 48px;gap:8px}}
  `;
  // Présentation (thème) : cadre, menu, cartes. Toujours en dernier.
  css.textContent += `
    
    /* Cadre commun */
    html body #secure-admin,html body #portal-app{min-height:100vh;background:var(--t-bg);color:var(--t-ink)}
    html body .eyebrow{text-transform:none;letter-spacing:0;font-size:14px;color:var(--t-mut)}
    html body .secure-table th{letter-spacing:0;color:var(--t-mut);font-size:14px}
    html body .secure-panel{border-radius:var(--r);padding:21px;margin-bottom:21px}
    html body .secure-title h1{font:700 28px/1.1 var(--d),system-ui,sans-serif;letter-spacing:-.3px}
    html body .secure-title h2,html body .secure-panel h2,html body .day-head h2{font:700 20px/1.2 var(--d),system-ui,sans-serif;letter-spacing:-.2px}
    html body .btn{border-radius:var(--rb);font-weight:600;font-size:16px;min-height:44px;justify-content:center}
    html body .secure-small{min-height:36px;font-size:14px}
    html body .btn:not(.button-secondary){background:var(--t-acc)}html body .btn:not(.button-secondary):hover{background:var(--t-acc2)}
    html body .secure-field input,html body .secure-field select,html body .secure-field textarea{border-radius:var(--rb);min-height:44px;font-size:16px}
    html body .secure-dialog{border-radius:var(--r)}
    html body .secure-toast{border-radius:var(--rb)}
    html body :focus-visible{outline:3px solid #0a6cff;outline-offset:2px}
    
    /* Ordinateur : bandeau en haut, menu à gauche */
    @media(min-width:701px){
      html body #secure-admin,html body #portal-app{display:grid;grid-template-columns:216px minmax(0,1fr);grid-template-rows:auto auto 1fr;align-content:start}
      html body .secure-header{grid-column:1/-1;padding:8px 21px;position:sticky;top:0;z-index:45}
      html body .view-bar{grid-column:1/-1}
      html body .secure-nav{grid-column:1;grid-row:2/4;flex-direction:column;gap:5px;padding:21px 13px;border:0;border-right:1px solid var(--t-line);position:sticky;top:65px;align-self:start;height:calc(100vh - 65px)}
      html body #portal-app:has(.view-bar) .secure-nav{grid-row:3/5}
      html body .secure-nav button{display:flex;align-items:center;gap:13px;min-height:46px;padding:0 13px;border:0;border-radius:var(--rb);font-size:16px;font-weight:500;color:var(--t-ink);text-align:left}
      html body .secure-nav button .line-ico{display:block!important;width:22px;height:22px}
      html body .sub-nav{grid-column:2}html body .secure-content{grid-column:2;box-sizing:border-box;width:100%;padding:34px 34px 48px}
      html body .sub-nav{padding:21px 34px 0}
    }
    
    /* Barre du haut, menu, cartes */
    html body .secure-header{background:#f9f9fb;border-bottom:1px solid var(--t-line)}
    html body .secure-brand strong{color:var(--t-ink);font:700 20px var(--d),sans-serif;letter-spacing:-.2px}
    html body .secure-header .secure-search-btn{background:none;border-color:transparent;color:var(--t-acc)}
    html body .secure-account{background:var(--t-ink)!important;color:#fff!important;border-color:var(--t-ink)!important}
    html body .secure-panel{border:0;background:#fff}
    html body .button-secondary{background:#e9e9ee;border-color:transparent;color:var(--t-acc)}
    @media(min-width:701px){html body .secure-nav{background:#f9f9fb}html body .secure-nav button.active{background:var(--t-acc);color:#fff}}
    html body .sub-nav button{border:0;background:#e9e9ee;color:var(--t-ink)}html body .sub-nav button.active{background:var(--t-ink);color:#fff}
    
    /* Téléphone */
    @media(max-width:700px){
      html body .secure-header{padding:8px 13px;position:sticky;top:0;z-index:45}
      html body #secure-admin .secure-content,html body #portal-app .secure-content{padding:21px 13px 110px}
      html body .secure-panel{padding:13px}
      html body #secure-admin .secure-title h1,html body #portal-app .secure-title h1{font-size:28px}
      html body #secure-admin .bottom-nav,html body #portal-app .secure-nav{box-shadow:none;border-top:1px solid var(--t-line);background:#fff}
      html body #secure-admin .bottom-nav button,html body #portal-app .secure-nav button{color:var(--t-ink2);font-size:12px}
      html body #secure-admin .bottom-nav button.active,html body #portal-app .secure-nav button.active{background:none!important;color:var(--t-acc);font-weight:700}
    }
    
    /* Cartes et accents : aplats simples, sans dégradé, halo ni animation */
    html body .secure-panel,html body .day-card{box-shadow:none}
    html body .day-card{border-left-width:0}
    html body .session-hero,html body .convoc-hero,html body .u15-hero{border-radius:var(--r);box-shadow:none;animation:none!important;border:0}
    html body .session-hero{background:var(--t-ink)}html body .convoc-hero:not(.is-not-called):not(.is-u15){background:var(--t-acc)}html body .convoc-hero.is-u15,html body .u15-hero{background:#1f4f9a}
    html body .session-hero::after,html body .convoc-hero::after{display:none}html body .convoc-hero:hover{transform:none}
    html body .session-hero h3,html body .convoc-hero h3{font:700 28px/1.1 var(--d),system-ui,sans-serif}
    html body .convoc-hero-new{animation:none!important}
    html body .rsvp,html body .day-action,html body .day-card .day-action{border-radius:var(--rb)}
    html body .id-photo{background:var(--t-ink2)}
    html body .tablewrap{border-radius:var(--rb)}
    @media(min-width:701px){html body .planif .pl-bar{flex-wrap:wrap}html body .planif .pl-bar h2{white-space:nowrap}}
    html body .match-cards>*{border-left-width:1px!important;border-left-color:var(--t-line)!important;border-radius:var(--r)}
    @media(max-width:700px){html body .day-card .day-actions{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:700px){html body .day-card .day-actions>*{grid-column:auto!important}}
    html body :is(.reminder-panel,.u15-panel,.phv-count,.account-banner,.shortage-box,.wellness-alert,.last-match){border-left-width:1px;border-radius:var(--r)}
    html body dialog::backdrop{background:rgba(20,16,16,.5)!important}
    @media(min-width:701px){html body #secure-admin .matches-table{display:table;width:100%;max-width:none}}
    html body .planif .pl-strip .is-active,html body .planif .pl-strip .is-active *{color:#fff}
    
    /* Logos des clubs */
    .club-logo{display:inline-grid;place-items:center;flex:none;width:44px;height:44px;object-fit:contain;vertical-align:middle}
    html.theme-dark img.club-logo:not([src$="logo.svg"]){padding:3px;border-radius:8px;background:#fff}
    .club-logo-check{display:flex;align-items:center;gap:8px;min-height:44px}.club-logo-check input{width:20px;height:20px}
    .club-initials{border-radius:50%;background:#e9e9ee;color:var(--t-ink2);font:700 12px/1 var(--f),system-ui,sans-serif}
    html body .last-match-score>span{display:flex;align-items:center;gap:8px;min-width:0}
    html body .last-match-score>span:last-child{flex-direction:row-reverse}
    @media(max-width:700px){html body .last-match-score>span,html body .last-match-score>span:last-child{flex-direction:column;justify-content:center;gap:5px;text-align:center}}
    .match-club{display:flex;align-items:center;gap:8px}.match-club .club-logo{width:34px;height:34px}.match-club>div{min-width:0}
    html body .match-hero .hero-club{display:grid;justify-items:center;gap:5px;text-align:center;font-weight:700}.hero-club .club-logo{width:60px;height:60px;font-size:20px}
    .hero-club .club-logo-btn{display:grid;place-items:center;min-width:60px;min-height:60px;padding:0;border:0;border-radius:12px;background:none;font:inherit;cursor:pointer}.hero-club .club-logo-btn:hover,.hero-club .club-logo-btn:active{opacity:.7}
    .match-logos{display:flex;align-items:center;gap:8px;margin:8px 0 5px}.match-logos .club-logo{width:44px;height:44px}
    .club-logo-form{display:grid;gap:13px}.club-logo-preview .club-logo{width:88px;height:88px;font-size:28px}
  `;
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-toggle-more]');
    if (!button) return;
    const box = button.closest('.more-rows');
    const open = box.classList.toggle('is-open');
    button.textContent = open ? 'Voir moins' : `Voir plus (${button.dataset.more})`;
  });
  // Changement d’indicateur : seul le graphique est redessiné (valable pour l’admin et l’espace joueurs).
  document.addEventListener('change', (event) => {
    if (!event.target.matches('select[data-metric-chart]')) return;
    const block = event.target.closest('.metric-chart-block');
    if (!block) return;
    const second = block.classList.contains('is-second');
    if (second) secondChartKey = event.target.value; else metricChartKey = event.target.value;
    const duo = block.parentElement;
    duo.innerHTML = renderMetricChartBlock(block.dataset.metricPlayer) + renderMetricChartBlock(block.dataset.metricPlayer, true);
    one(`.metric-chart-block${second ? '.is-second' : ''} select[data-metric-chart]`, duo)?.focus();
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-report-player]');
    if (!button) return;
    const playerId = button.dataset.reportPlayer;
    loadTool('bilans').then(() => (isPortal() ? window.SuiviBilans.openPortalReport(playerId) : window.SuiviBilans.openStaffReport(playerId)), () => toast('Bilan indisponible. Vérifie ta connexion.'));
  });

  window.addEventListener('unhandledrejection', (event) => reportUnexpectedError(event.reason));
  window.addEventListener('error', (event) => { if (!event.filename || /(secure-app|staff)\.js/.test(event.filename)) reportUnexpectedError(event.error || event.message); });
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-notif-action]');
    if (!button) return;
    const action = button.dataset.notifAction;
    if (action === 'enable') enableNotifications();
    else if (action === 'disable') disableNotifications();
    else if (action === 'later') {
      try { localStorage.setItem(NOTIF_DISMISS_KEY, String(Date.now() + 7 * 86400000)); } catch { /* stockage indisponible */ }
      refreshNotifBlocks();
    }
  });

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-msg-action]');
    if (!button) return;
    const action = button.dataset.msgAction;
    if (action === 'open') {
      msg.activeId = button.dataset.id;
      msg.messages = [];
      rerenderMessaging();
      await loadActiveMessages();
      rerenderMessaging({ toBottom: true });
    } else if (action === 'back') {
      msg.activeId = '';
      rerenderMessaging();
    } else if (action === 'send') {
      await sendCurrentMessage();
    } else if (action === 'new') {
      await openNewConversationDialog();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.target.id === 'msg-input' && event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); sendCurrentMessage(); }
    if (event.key === 'Enter' && event.target.matches?.('.convoc-hero, .last-match, .session-hero')) event.target.click();
  });

  document.addEventListener('click', async (event) => {
    const button = event.target.closest?.('[data-work]');
    if (!button) return;
    const { work, id, player, name, key, done } = button.dataset;
    const render = () => (isPortal() ? renderPortal() : renderAdmin());
    const row = id ? (admin.strength || []).find((item) => item.id === id) : null;
    if (work === 'exo') { strengthExo = name; render(); }
    else if (work === 'share') { if (planif) planif.openShareDialog(id || button.dataset.session); else toast('Page indisponible. Vérifie ta connexion.'); }
    else if (work === 'new') openStrengthDialog(player, null, name);
    else if (work === 'edit' && row) openStrengthDialog(row.player_id, row);
    else if (work === 'delete' && row) {
      const dialog = openDialog(`<div class="secure-dialog-content"><h2>Supprimer cette charge ?</h2><p>${html(row.exercise)}, ${dateText(row.performed_on)} : ${html(setsText(row.sets))}</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="button" data-yes>Supprimer la charge</button></div></div>`);
      one('[data-yes]', dialog).onclick = async () => {
        const { error } = isPortal() ? await client.rpc('player_delete_strength', { p_id: row.id }) : await client.from('player_strength').delete().eq('id', row.id);
        if (error) { one('#dialog-error', dialog).textContent = rpcMessage(error, WORK_ERRORS, 'Suppression impossible. Réessaie.'); return; }
        dialog.close();
        await reloadWork();
        toast('Charge supprimée.');
      };
    } else if (work === 'done') {
      button.disabled = true;
      const { error } = await client.rpc('player_set_done', { p_player: portal.playerId, p_key: key, p_done: !!done });
      button.disabled = false;
      if (error) { toast(rpcMessage(error, WORK_ERRORS, 'Impossible à enregistrer. Vérifie ta connexion.')); return; }
      admin.workDone = (admin.workDone || []).filter((item) => !(item.item_key === key && item.player_id === portal.playerId));
      if (done) admin.workDone.push({ item_key: key, player_id: portal.playerId, done_at: new Date().toISOString() });
      render();
      toast(done ? 'Bravo, c’est noté !' : 'Remis à faire.');
    }
  });
  document.head.insertAdjacentHTML('beforeend', `<style>
    .work-card{display:flex;flex-wrap:wrap;gap:13px;align-items:center;justify-content:space-between;margin-bottom:8px;padding:13px;border:1px solid var(--t-line);border-radius:12px;background:#fff}.work-card>div:first-child{flex:1 1 240px;min-width:0}.work-card h3{margin:0;font-size:16px}.work-card p{margin:5px 0 0;font-size:14px;line-height:1.45;white-space:pre-line}.work-card small{display:block;margin-top:5px;color:var(--t-ink2);font-size:14px}.work-card small.is-late{color:#a32a1c;font-weight:600}.work-card.is-done{background:#f1f6f1}.work-card.is-done h3{color:var(--t-ink2)}.work-card .btn{min-height:44px;font-size:14px}.work-title{margin:21px 0 8px;font-size:16px}
    .strength-sum{margin:13px 0;font-size:14px}.strength-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:13px}.strength-list{margin:13px 0 0;padding:0;list-style:none}.strength-list li{display:flex;flex-wrap:wrap;gap:8px 13px;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--t-line);font-size:14px}.strength-list strong{margin-right:8px}.strength-list small{display:block;color:var(--t-ink2);font-size:14px}.strength-list span{display:flex;gap:5px}
    .strength-set{display:grid;grid-template-columns:58px 1fr 1fr 40px;gap:8px;align-items:end;margin-bottom:8px;font-size:14px}.strength-set>span{padding-bottom:13px;font-weight:600}.strength-set label{display:grid;gap:5px;color:var(--t-ink2)}.strength-set input{box-sizing:border-box;width:100%;min-height:42px;padding:0 13px;border:1px solid var(--t-line);border-radius:8px;font:inherit;font-size:16px}.strength-set button{height:42px;border:0;background:none;color:var(--t-ink2);font-size:16px;cursor:pointer}
    .share-lines{margin:0;padding:0;list-style:none}.share-lines li{padding:8px 0;border-top:1px solid var(--t-line);font-size:14px;line-height:1.45}.share-lines li:first-child{border-top:0}.share-lines small{display:block;color:var(--t-ink2);font-size:14px}.share-item{margin:0 0 13px;padding:13px;border:1px solid var(--t-line);border-radius:10px}.share-item legend{padding:0 5px;font-weight:600;font-size:14px}.share-check{display:flex;gap:8px;align-items:center;margin:8px 0;font-size:14px}.share-check input{flex:none;width:18px;height:18px}.share-players{display:flex;flex-wrap:wrap;gap:5px 13px;max-height:190px;overflow:auto}.share-item summary{padding:5px 0;font-size:14px;cursor:pointer}
  </style>`);

  // Carte de connexion : staff, joueurs et parents ; lien vers l’inscription (joueur ou parent).
  (function setupAccessCard() {
    const card = login.closest('.access-card');
    if (!card) return;
    const title = one('h1', card);
    const intro = one('p', card);
    const brand = one('.access-brand span', card);
    if (title) title.textContent = 'Connexion';
    if (intro) intro.textContent = 'Staff, joueurs et parents du groupe U14.';
    if (brand) brand.textContent = 'Suivi U14';
    const loginEmail = one('#admin-email');
    if (loginEmail) {
      loginEmail.type = 'text';
      loginEmail.setAttribute('autocomplete', 'username');
      loginEmail.setAttribute('autocapitalize', 'none');
      loginEmail.placeholder = 'nom@exemple.fr ou 06 12 34 56 78';
      const label = loginEmail.closest('label');
      if (label?.firstChild?.nodeType === Node.TEXT_NODE) label.firstChild.textContent = 'E-mail ou numéro de téléphone';
    }
    addPasswordToggles(login);
    // « Rester connecté » : cochée par défaut. Décochée, la connexion s’arrête à la fermeture de l’appli (voir index.html).
    const loginError = one('#login-error', login);
    if (loginError && !one('#remember-me', login)) {
      let remember = true;
      try { remember = !localStorage.getItem('suivi-session-courte'); } catch { /* stockage indisponible */ }
      loginError.insertAdjacentHTML('beforebegin', `<label class="signup-consent remember-me"><input type="checkbox" id="remember-me"${remember ? ' checked' : ''}> Rester connecté sur cet appareil</label>`);
    }
    card.insertAdjacentHTML('beforeend', `<form id="signup-form" class="signup-form" hidden><label>Nom et prénom<input name="full_name" required maxlength="80" autocomplete="name" placeholder="Ex. NOM Prénom"></label><label>Je suis<select name="role"><option value="joueur">Joueur</option><option value="parent">Parent</option><option value="entraineur">Entraîneur</option><option value="preparateur_physique">Préparateur physique</option><option value="adjoint">Entraîneur adjoint</option></select></label><label id="signup-players-field"><span id="signup-players-label">Nom de mon ou mes enfants</span><input name="requested_players" maxlength="200" placeholder="Ex. NOM Prénom, NOM Prénom"></label><div class="signup-method" role="radiogroup" aria-label="Identifiant du compte"><label><input type="radio" name="method" value="email" checked><span>Avec mon e-mail</span></label><label><input type="radio" name="method" value="phone"><span>Avec mon téléphone</span></label></div><label id="signup-email-field">Adresse e-mail<input name="email" type="email" autocomplete="email" autocapitalize="none" placeholder="nom@exemple.fr"></label><label id="signup-phone-field" hidden>Numéro de téléphone<input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="06 12 34 56 78"></label><label>Mot de passe<input name="password" type="password" minlength="10" required autocomplete="new-password"></label><label>Confirmer le mot de passe<input name="confirm" type="password" minlength="10" required autocomplete="new-password"></label><label class="signup-consent" id="signup-consent-field" hidden><input name="consent" type="checkbox"><span id="signup-consent-text">Je suis le parent ou le responsable légal du ou des joueurs indiqués.</span></label><p class="signup-note" id="signup-note">Ton compte sera validé par le staff avant de donner accès à ta fiche.</p><p class="access-error" id="signup-error" role="alert"></p><button class="btn" type="submit">Créer mon compte</button></form><p class="access-switch"><button type="button" id="auth-switch">Créer un compte</button></p>`);
    card.insertAdjacentHTML('beforeend', '<p class="legal-link"><a href="guide.html">Guide de démarrage</a> · <a href="confidentialite.html">Confidentialité</a></p>');
    const signup = one('#signup-form', card);
    const toggle = one('#auth-switch', card);
    toggle.onclick = () => {
      const toSignup = signup.hidden;
      signup.hidden = !toSignup;
      login.hidden = toSignup;
      if (title) title.textContent = toSignup ? 'Créer un compte' : 'Connexion';
      if (intro) intro.textContent = toSignup ? 'Pour le staff, les joueurs du groupe U14 et leurs parents.' : 'Staff, joueurs et parents du groupe U14.';
      toggle.textContent = toSignup ? 'J’ai déjà un compte' : 'Créer un compte';
    };
    addPasswordToggles(signup);
    // Joueur : juste « Nom et prénom ». Parent : nom du ou des enfants + attestation. Staff : rien de plus.
    const syncRole = () => {
      const role = signup.elements.role.value;
      const parent = role === 'parent';
      const staff = STAFF_ROLES.has(role);
      one('#signup-players-field', card).hidden = !parent;
      signup.elements.requested_players.required = parent;
      one('#signup-consent-field', card).hidden = !parent;
      signup.elements.consent.required = parent;
      one('#signup-note', card).textContent = staff
        ? 'Ton compte sera validé par l’administrateur de l’équipe, qui choisira ton niveau d’accès.'
        : 'Ton compte sera validé par le staff avant de donner accès à ta fiche.';
    };
    const syncMethod = () => {
      const phone = signup.elements.method.value === 'phone';
      one('#signup-email-field', card).hidden = phone;
      one('#signup-phone-field', card).hidden = !phone;
      signup.elements.email.required = !phone;
      signup.elements.phone.required = phone;
    };
    signup.elements.role.onchange = syncRole;
    many('input[name="method"]', signup).forEach((input) => { input.onchange = syncMethod; });
    syncRole();
    syncMethod();
    signup.onsubmit = async (event) => {
      event.preventDefault();
      const error = one('#signup-error', card);
      const values = Object.fromEntries(new FormData(signup));
      error.textContent = '';
      const byPhone = values.method === 'phone';
      let identifier = '';
      if (byPhone) {
        const digits = phoneDigits(values.phone);
        if (!digits) { error.textContent = 'Numéro de téléphone invalide. Exemple : 06 12 34 56 78.'; return; }
        identifier = phoneLogin(digits);
      } else {
        identifier = String(values.email || '').trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifier)) { error.textContent = 'Adresse e-mail invalide.'; return; }
      }
      if (values.password !== values.confirm) { error.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
      if (values.password.length < 10 || !/[A-Za-zÀ-ÿ]/.test(values.password) || !/\d/.test(values.password)) { error.textContent = 'Le mot de passe doit faire au moins 10 caractères, avec une lettre et un chiffre.'; return; }
      // Joueur : le joueur à relier est celui indiqué dans « Nom et prénom ».
      const requested = values.role === 'parent' ? String(values.requested_players || '').trim() : values.role === 'joueur' ? values.full_name.trim() : '';
      const submit = one('button[type="submit"]', signup);
      submit.disabled = true;
      const { data, error: signUpError } = await client.auth.signUp({
        email: identifier,
        password: values.password,
        options: {
          data: { full_name: values.full_name.trim(), role: values.role, requested_players: requested, ...(byPhone ? { phone: contactText(identifier) } : {}) },
          emailRedirectTo: `${location.origin}${location.pathname}`,
        },
      });
      submit.disabled = false;
      if (signUpError) {
        const text = String(signUpError.message || '');
        error.textContent = /already|registered|exists/i.test(text) ? `Un compte existe déjà avec ${byPhone ? 'ce numéro' : 'cette adresse e-mail'}.`
          : /signups? not allowed|disabled/i.test(text) ? 'Les inscriptions ne sont pas ouvertes pour le moment.'
            : /password/i.test(text) ? 'Mot de passe refusé : choisis-en un plus long ou plus complexe.'
              : /email|invalid/i.test(text) && byPhone ? 'Création par téléphone refusée par le serveur. Préviens le staff ou utilise une adresse e-mail.'
                : 'Création du compte impossible. Réessaie dans un instant.';
        return;
      }
      if (data?.session) { await routeSignedIn(); return; }
      showAccessMessage('Compte créé', byPhone
        ? 'Ton compte a été créé. Connecte-toi avec ton numéro de téléphone et ton mot de passe. Le staff validera ensuite ton accès.'
        : `Un e-mail de confirmation a été envoyé à <strong>${html(identifier)}</strong>. Ouvre-le pour confirmer ton adresse, puis reviens te connecter. Le staff validera ensuite ton accès.`);
    };
  })();

  login.onsubmit = async (event) => {
    event.preventDefault();
    const button = one('#admin-login button');
    button.disabled = true;
    one('#login-error').textContent = '';
    const identifier = loginIdentifier(one('#admin-email').value);
    if (!identifier) {
      one('#login-error').textContent = 'Saisis ton adresse e-mail ou ton numéro de téléphone (ex. 06 12 34 56 78).';
      button.disabled = false;
      return;
    }
    const { data, error } = await client.auth.signInWithPassword({ email: identifier, password: one('#admin-password').value });
    if (error || !data.user) {
      one('#login-error').textContent = /confirm/i.test(String(error?.message || '')) ? 'Confirme d’abord ton adresse e-mail grâce au lien reçu.' : 'Connexion impossible : vérifie ton identifiant (e-mail ou téléphone) et ton mot de passe.';
      button.disabled = false;
      return;
    }
    setStaffActivity(0);
    try {
      if (one('#remember-me')?.checked === false) {
        localStorage.setItem('suivi-session-courte', '1');
        sessionStorage.setItem('suivi-session-ouverte', '1');
      } else localStorage.removeItem('suivi-session-courte');
    } catch { /* stockage indisponible */ }
    try {
      await routeSignedIn();
    } catch {
      await client.auth.signOut({ scope: 'local' });
      one('#login-error').textContent = 'Chargement des données impossible. Réessaie dans un instant.';
      button.disabled = false;
    }
  };
  resumeSession();
  window.WellnessAdminReady = true;
  }
  if (runtime.configured && runtime.client) {
    if (token || sharedToken) startQuestionnaire();
    else if (login) startApp();
  }
