// Présentation de l’appli : menu flottant, ambiances, recherche rapide (Ctrl K), courbe de l’accueil et animations.
// Chargé par secure-app.js (SuiviBureau) avec bureau.css et telephone.css, sur ordinateur comme sur téléphone.
(function () {
  const bureau = window.SuiviBureau;
  const root = document.documentElement, calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const $ = (s, b = document) => b.querySelector(s);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const TEINTES = [['crepuscule', 'Crépuscule', '#d8452f'], ['matin', 'Matin', '#5fa8e0'], ['pelouse', 'Pelouse', '#3f9d62'], ['nuit', 'Nuit', '#15162c']];
  const CLE = 'suivi-ambiance';
  const choisie = () => { let k = ''; try { k = localStorage.getItem(CLE); } catch { /* stockage indisponible */ } return TEINTES.some(([t]) => t === k) && k !== 'nuit' ? k : 'crepuscule'; };
  let teinte = '';

  // Le décor : ciel, tribunes, projecteurs, pelouse tondue en bandes.
  const v = (n) => `style="fill:var(--${n})"`, st = (n) => `style="stop-color:var(--${n})"`;
  const mat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="10" r="190" fill="url(#lueur)"/><path d="M-5 0h10l6 330h-22z" ${v('tribune')}/><rect x="-62" y="-30" width="124" height="62" rx="6" ${v('tribune')}/>${[0, 1, 2, 3].map((i) => [0, 1].map((j) => `<circle cx="${-42 + i * 28}" cy="${-14 + j * 28}" r="11" ${v('soleil')}/>`).join('')).join('')}</g>`;
  const DECOR = `<div id="decor" aria-hidden="true"><svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="ciel" x2="0" y2="1"><stop offset="0" ${st('ciel1')}/><stop offset=".55" ${st('ciel2')}/><stop offset="1" ${st('ciel3')}/></linearGradient><radialGradient id="lueur"><stop offset="0" ${st('soleil')}/><stop offset="1" style="stop-color:var(--soleil);stop-opacity:0"/></radialGradient></defs><rect width="1600" height="620" fill="url(#ciel)"/><circle cx="1130" cy="500" r="420" fill="url(#lueur)" opacity=".9"/><path d="M0 330 420 430 420 600H0zM1600 300 1220 425V600h380z" ${v('tribune')}/><path d="M400 470h840v130H400z" ${v('tribune')} opacity=".85"/><path d="M0 330 430 432v14L0 356zM1600 300 1210 427v14l390-112z" ${v('ligne')} opacity=".6"/>${mat(250, 130, 1)}${mat(560, 250, .62)}${mat(1060, 245, .62)}${mat(1400, 110, 1.05)}<rect y="585" width="1600" height="420" ${v('gazon2')}/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${800 + (i * 2 - 6) * 105} 585h105L${800 + (i * 2 - 5) * 330} 1000h-330z" ${v('gazon1')}/>`).join('')}<g fill="none" style="stroke:var(--ligne)" stroke-width="9" opacity=".75"><ellipse cx="800" cy="800" rx="330" ry="92"/><path d="M0 800h1600M230 625h1140"/></g></svg></div>`;

  // « Nuit » est le mode sombre de l’appli (réglage « Affichage » du profil) ; les autres ambiances sont claires.
  const poser = () => {
    const barre = $('meta[name="theme-color"]');
    if (!$('#secure-admin,#portal-app')) { if (root.dataset.halo) { delete root.dataset.halo; barre?.setAttribute('content', root.classList.contains('theme-dark') ? '#0e0e10' : '#f9f9fb'); } return; } // connexion : présentation habituelle
    teinte = root.classList.contains('theme-dark') ? 'nuit' : choisie();
    if (root.dataset.halo !== teinte) root.dataset.halo = teinte;
    barre?.setAttribute('content', getComputedStyle(root).getPropertyValue('--ciel1').trim()); // barre d’état du téléphone
    document.querySelectorAll('.halo-teintes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.teinte === teinte)));
  };
  const choisir = (k) => {
    try {
      if (k !== 'nuit') localStorage.setItem(CLE, k);
      localStorage.setItem('suivi-affichage', JSON.stringify({ ...window.SuiviDisplay.settings(), theme: k === 'nuit' ? 'dark' : 'light' }));
    } catch { /* stockage indisponible */ }
    window.SuiviDisplay.apply(); poser();
    const champ = $('select[data-display="theme"]'); if (champ) champ.value = k === 'nuit' ? 'dark' : 'light';
  };

  // Le stade s’allume : à l’entrée dans l’appli, une fois par ouverture du navigateur.
  const allumer = () => {
    let vu = calme; try { vu = vu || !!sessionStorage.getItem('suivi-ouverture'); sessionStorage.setItem('suivi-ouverture', '1'); } catch { vu = true; }
    if (vu) return;
    const o = document.createElement('div'); o.id = 'ouverture'; o.setAttribute('aria-hidden', 'true'); o.innerHTML = '<img src="logo.svg" alt="">Suivi U14'; document.body.append(o);
    $('img', o).animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: 'ease-out' });
    o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 500, fill: 'forwards' }); setTimeout(() => o.remove(), 1100);
    $('#decor').animate([{ filter: 'brightness(.15)', transform: 'scale(1.12)' }, { filter: 'none', transform: 'none' }], { duration: 1600, easing: 'cubic-bezier(.2,.7,.2,1)' });
  };

  // Menu : l'en-tête et le menu de l'appli sont rangés dans un même panneau flottant.
  const LABELS = { home: 'Terrain', players: 'Équipe', dashboard: 'Mon espace' };
  const habiller = () => {
    const app = $('#secure-admin') || $('#portal-app'); if (!app) return;
    if (!$('.halo-cote', app)) {
      const cote = document.createElement('div'); cote.className = 'halo-cote';
      const tete = $('.secure-header', app), menu = $('.secure-nav', app); tete.before(cote); cote.append(tete, menu);
      const nav = $('.secure-nav', cote);
      nav.insertAdjacentHTML('afterbegin', '<span class="halo-pastille" aria-hidden="true"></span>');
      [...nav.querySelectorAll('button')].forEach((b) => { const l = LABELS[b.dataset.group || b.dataset.portalTab]; if (l) b.insertAdjacentHTML('beforebegin', `<p class="halo-lab">${l}</p>`); });
      $('#secure-search', cote)?.insertAdjacentHTML('beforeend', '<span class="halo-k">Ctrl K</span>');
      poser(); allumer();
    }
    // Choix de l’ambiance : page Mon profil, « Affichage sur cet appareil ».
    const choix = $('[data-ambiance]', app);
    if (choix && !choix.firstChild) { choix.innerHTML = `<div class="halo-teintes" role="group" aria-label="Ambiance"><span>Ambiance</span>${TEINTES.map(([k, nom, c]) => `<button type="button" data-teinte="${k}"><i style="background:${c}"></i>${nom}</button>`).join('')}</div>`; poser(); }
    const compte = $('.secure-account', app);
    if (compte) {
      const ini = compte.firstChild?.nodeType === 3 ? compte.firstChild.data.trim() : '';
      const nom = (compte.title.split('·')[1] || 'Mon profil').trim();
      if (ini && compte.dataset.ini !== ini) compte.dataset.ini = ini; if (compte.dataset.nom !== nom) compte.dataset.nom = nom;
    }
    glisser(app); document.querySelectorAll('[data-courbe]').forEach(tracer);
  };
  const glisser = (app) => {
    const p = $('.halo-pastille', app), b = $('.secure-nav button.active', app); if (!p) return;
    const t = b ? `translateY(${b.offsetTop}px)` : p.style.transform, o = b ? '1' : '0';
    if (p.style.transform !== t) p.style.transform = t; if (p.style.opacity !== o) p.style.opacity = o;
  };

  // Entrée en douceur des blocs, seulement quand on change de page.
  const entrer = () => {
    if (calme) return;
    const page = $('#secure-content') || $('#portal-content'); if (!page) return;
    [...page.children].slice(0, 8).forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(18px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: i * 60, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-teinte]');
    if (t) { const go = () => choisir(t.dataset.teinte); if (document.startViewTransition && !calme) document.startViewTransition(go).ready.catch(() => {}); else go(); return; }
    const k = e.target.closest('[data-kpi]');
    if (k) { bureau.mesure = k.dataset.kpi; document.querySelectorAll('[data-kpi]').forEach((b) => b.setAttribute('aria-pressed', String(b === k))); document.querySelectorAll('[data-courbe]').forEach((c) => { c.dataset.fait = ''; tracer(c); }); return; }
    if (e.target.closest('.secure-nav button,.sub-nav button,.bottom-nav button,.halo-liste button')) setTimeout(entrer, 0);
  });

  // Courbe de l'accueil : une seule mesure à la fois, choisie avec les trois cartes.
  const tracer = (box) => {
    const W = box.clientWidth, H = box.clientHeight; if (!W || !bureau.series?.[bureau.mesure] || box.dataset.fait === bureau.mesure + W + H) return; box.dataset.fait = bureau.mesure + W + H;
    const s = bureau.series[bureau.mesure], pts = s.points, titre = $('[data-courbe-titre]'); if (titre) titre.textContent = s.titre;
    if (pts.length < 2) { box.innerHTML = '<p class="secure-muted">Pas encore assez de séances.</p>'; return; }
    const L = 46, B = 26, T = 12, vals = pts.map((p) => p.v);
    let pas = s.pas; const lo = Math.max(0, Math.floor((Math.min(...vals) - pas * .4) / pas) * pas), hi = Math.min(s.max || 1e9, Math.ceil((Math.max(...vals) + pas * .2) / pas) * pas);
    while ((hi - lo) / pas > 5) pas *= 2;
    const x = (i) => L + 8 + i * (W - L - 24) / (pts.length - 1), y = (n) => T + (hi - n) / (hi - lo || 1) * (H - T - B);
    const d = pts.map((p, i) => { if (!i) return `M${x(0)} ${y(p.v)}`; const m = (x(i - 1) + x(i)) / 2; return `C${m} ${y(pts[i - 1].v)} ${m} ${y(p.v)} ${x(i)} ${y(p.v)}`; }).join('');
    const grille = []; for (let n = lo; n <= hi + .01; n += pas) grille.push(n);
    const saut = Math.ceil(pts.length / Math.max(2, Math.floor((W - L) / 76)));
    box.innerHTML = `<svg role="img" aria-label="${esc(s.titre)}, ${pts.length} dernières séances, de ${pts[0].v} à ${pts.at(-1).v} ${esc(s.unite)}"><defs><linearGradient id="fond" x2="0" y2="1"><stop offset="0" stop-color="var(--t-acc)" stop-opacity=".32"/><stop offset="1" stop-color="var(--t-acc)" stop-opacity="0"/></linearGradient></defs>${grille.map((n) => `<path d="M${L} ${y(n)}H${W}" stroke="var(--t-line)"/><text x="${L - 8}" y="${y(n) + 4}" text-anchor="end">${n}</text>`).join('')}<path d="${d}L${x(pts.length - 1)} ${H - B}L${x(0)} ${H - B}Z" fill="url(#fond)"/><path class="trait" d="${d}" fill="none" stroke="var(--t-acc)" stroke-width="2.5" stroke-linecap="round"/>${pts.map((p, i) => ((pts.length - 1 - i) % saut ? '' : `<text x="${Math.min(x(i), W - 22)}" y="${H - 5}" text-anchor="middle">${esc(p.court)}</text>`)).join('')}<g class="vise" visibility="hidden"><path stroke="var(--t-mut)" stroke-dasharray="3 4"/><circle r="6" fill="var(--t-acc)" stroke="#fff" stroke-width="2.5"/></g></svg><div class="halo-bulle" hidden></div>`;
    const trait = $('.trait', box); if (!calme) { const n = trait.getTotalLength(); trait.animate([{ strokeDasharray: `${n} ${n}`, strokeDashoffset: n }, { strokeDasharray: `${n} ${n}`, strokeDashoffset: 0 }], { duration: 900, easing: 'ease-out' }); }
    const vise = $('.vise', box), bulle = $('.halo-bulle', box);
    box.onpointermove = (e) => {
      const px = e.clientX - box.getBoundingClientRect().left, i = Math.max(0, Math.min(pts.length - 1, Math.round((px - L - 8) / ((W - L - 24) / (pts.length - 1))))), p = pts[i];
      vise.setAttribute('visibility', 'visible'); $('path', vise).setAttribute('d', `M${x(i)} ${T}V${H - B}`); $('circle', vise).setAttribute('cx', x(i)); $('circle', vise).setAttribute('cy', y(p.v));
      bulle.hidden = false; bulle.innerHTML = `<strong>${p.v} ${esc(s.unite)}</strong>${esc(p.long)}<br>${esc(p.titre)}`; bulle.style.left = `${Math.max(80, Math.min(W - 80, x(i)))}px`; bulle.style.top = `${y(p.v) > 100 ? y(p.v) - 92 : y(p.v) + 16}px`;
    };
    box.onpointerleave = () => { vise.setAttribute('visibility', 'hidden'); bulle.hidden = true; };
    taille.observe(box);
  };
  const taille = new ResizeObserver((l) => l.forEach((e) => e.target.isConnected && tracer(e.target)));

  // Recherche rapide : pages, joueurs et actions.
  const norme = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  bureau.chercher = () => {
    const V = bureau.staff; if (!V || !$('#secure-admin') || $('dialog[open]')) return;
    const pages = V.pages().map(([g, nom, ico, tab]) => ({ g: 'Pages', nom, note: g, ico, go: () => V.goTab(tab) }));
    const joueurs = V.joueurs().map((p) => ({ g: 'Joueurs', nom: p.nom, note: p.poste, ini: p.ini, go: () => V.joueur(p.id) }));
    const actions = V.lecture() ? [] : [['Nouvelle séance', 'calendar', 'new-session'], ['Bilan de la semaine', 'report', 'open-weekly']].map(([nom, ico, a]) => ({ g: 'Actions', nom, ico, go: () => { V.goTab('home'); $(`#secure-content [data-action="${a}"]`)?.click(); } }));
    const boite = document.createElement('dialog'); boite.className = 'halo-cherche'; boite.setAttribute('aria-label', 'Recherche rapide');
    boite.innerHTML = `<label>${V.icon('search')}<input id="halo-q" type="search" autocomplete="off" placeholder="Une page, un joueur, une action…" aria-label="Rechercher"></label><div class="halo-liste" role="listbox"></div>`;
    document.body.append(boite);
    const q = $('input', boite), liste = $('.halo-liste', boite); let vus = [], n = 0;
    const montrer = () => {
      const m = norme(q.value.trim()); const debut = (x) => Number(norme(x.nom).split(/[\s-]+/).some((w) => w.startsWith(m))); const ok = (x) => !m || norme(x.nom).split(/[\s-]+/).some((w) => w.startsWith(m)) || norme(x.nom).includes(m);
      vus = m ? [...joueurs.filter(ok).sort((a, b) => debut(b) - debut(a)).slice(0, 6), ...pages.filter(ok), ...actions.filter(ok)] : [...actions, ...pages.slice(0, 6), ...joueurs.slice(0, 4)]; n = Math.min(n, Math.max(0, vus.length - 1));
      liste.innerHTML = vus.length ? vus.map((x, i) => `${i && vus[i - 1].g === x.g ? '' : `<h3>${x.g}</h3>`}<button type="button" role="option" data-i="${i}" aria-selected="${i === n}">${x.ini ? `<span class="halo-rond">${esc(x.ini)}</span>` : V.icon(x.ico)}${esc(x.nom)}<small>${esc(x.note || '')}</small></button>`).join('') : '<p class="secure-muted" style="padding:14px">Rien trouvé. Essaie un prénom ou le nom d’une page.</p>';
      $('[aria-selected=true]', liste)?.scrollIntoView({ block: 'nearest' });
    };
    const aller = (i) => { const x = vus[i]; if (!x) return; boite.close(); x.go(); entrer(); };
    q.oninput = () => { n = 0; montrer(); };
    boite.onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); n = (n + d + vus.length) % (vus.length || 1); montrer(); } else if (e.key === 'Enter') { e.preventDefault(); aller(n); } };
    boite.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) aller(Number(b.dataset.i)); else if (e.target === boite) boite.close(); };
    boite.onclose = () => boite.remove();
    montrer(); boite.showModal(); q.focus();
    if (!calme) boite.animate([{ opacity: 0, transform: 'translateY(-14px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' });
  };
  window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && $('#secure-admin')) { e.preventDefault(); bureau.chercher(); } }, true);

  // Tableaux : une colonne qui ne contient que des nombres est alignée à droite, titre compris.
  const NOMBRE = /^[+−–-]?\s?\d[\d\s.,]*\s?(%|min|kg|cm|UA|cm\/an|km\/h|s|m|pts)?$/;
  const chiffres = () => document.querySelectorAll('.secure-table').forEach((table) => {
    const corps = table.tBodies[0]; const titres = table.tHead?.rows[table.tHead.rows.length - 1]; if (!corps || !titres || table.querySelector('.pt-cell')) return;
    const cle = `${corps.rows.length}/${titres.cells.length}/${corps.textContent.length}`; if (table.dataset.chiffres === cle) return; table.dataset.chiffres = cle;
    const lignes = [...corps.rows].filter((r) => r.cells.length === titres.cells.length);
    [...titres.cells].forEach((titre, i) => {
      const textes = lignes.map((r) => r.cells[i].textContent.trim()).filter((x) => x && x !== '—');
      const oui = i > 0 && textes.length > 0 && textes.every((x) => NOMBRE.test(x)) && !lignes.some((r) => r.cells[i].querySelector('button,input,select'));
      titre.classList.toggle('chiffre', oui); lignes.forEach((r) => r.cells[i].classList.toggle('chiffre', oui));
    });
  });

  // Mise en place.
  let prevu = 0;
  const suivi = new MutationObserver(() => {
    if ($('#secure-admin,#portal-app') && (!$('.halo-cote') || $('[data-ambiance]:empty'))) habiller();
    if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; habiller(); chiffres(); });
  });
  new MutationObserver(poser).observe(root, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => { const a = $('#secure-admin') || $('#portal-app'); if (a) glisser(a); });
  bureau.pret = true;
  document.body.insertAdjacentHTML('afterbegin', DECOR); poser(); habiller(); chiffres(); suivi.observe(document.body, { childList: true, subtree: true });
  bureau.staff?.accueil();

})();
