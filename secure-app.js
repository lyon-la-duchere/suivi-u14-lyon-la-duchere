(function () {
  // Affichage choisi sur cet appareil : thème (clair, sombre, comme le téléphone) et taille du texte.
  const KEY = 'suivi-affichage';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function apply() {
    if (!document.getElementById('display-style')) {
      const style = document.createElement('style');
      style.id = 'display-style';
      style.textContent = 'html.theme-dark{filter:invert(.92) hue-rotate(180deg);background:#fff}html.theme-dark img,html.theme-dark video,html.theme-dark canvas{filter:invert(1) hue-rotate(180deg)}html.text-large body{zoom:1.15}.display-settings{display:flex;flex-wrap:wrap;gap:12px}.display-settings .secure-field{min-width:200px}';
      document.head.append(style);
    }
    const { theme = 'light', text = 'normal' } = read();
    document.documentElement.classList.toggle('theme-dark', theme === 'dark' || (theme === 'auto' && !!darkQuery?.matches));
    document.documentElement.classList.toggle('text-large', text === 'large');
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
    panel() {
      const { theme = 'light', text = 'normal' } = read();
      const option = (value, label, current) => `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`;
      return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">AFFICHAGE</p><h2>Affichage sur cet appareil</h2><p>Mode sombre et grand texte, pratiques au bord du terrain.</p></div></div><div class="display-settings"><label class="secure-field">Thème<select data-display="theme">${option('light', 'Clair', theme)}${option('dark', 'Sombre', theme)}${option('auto', 'Comme le téléphone', theme)}</select></label><label class="secure-field">Taille du texte<select data-display="text">${option('normal', 'Normale', text)}${option('large', 'Grande', text)}</select></label></div></section>`;
    },
  };
  apply();
})();
(function () {
  const runtime = window.WellnessRuntime;
  if (!runtime?.configured || !runtime.client) return;
  // Calculs partagés (calculs.js, chargé avant ce fichier).
  if (!window.SuiviCalc) { console.error("calculs.js manquant"); return; }
  const {
    todayKey, shiftDays, dayDiff, mondayOf, timeToMinutes, minutesToTime, layoutEvents, blockFactors, placeWeek, usualTraining, planAlerts, blockProgress, adaptAdvice, isMatch, weekLoadTone, sessionLoadTone, wellnessTone,
    WELLNESS_WEIGHTS, wellnessScore, loadIndicators, injuryStatus, injuryDaysOut,
    scaleOptions, phoneDigits, phoneLogin, loginIdentifier, contactText, stableJson,
    teamStats, ageOn, maturityOffset, heightVelocity, growthStatus, currentSeason, inSeason, nextSeasonLabel,
    FMS_TESTS, FMS_CLEARING, FMS_KEYS, SKINFOLDS, BODY_KEYS, testCatalog, testIndex, customTestKey, fmsScore, bodyFat, squadScores, rankAmong, seasonProgress, itemTrend, vmiGroups,
    parseCsv, rowsToObjects, parseNumber, guessColumn, planImport, videoSummary, videoRow, isPercentHeader, nameKey,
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
  const SCALE_CSS = `.scale-list{display:grid;gap:7px}.scale-choice{box-sizing:border-box;position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:50px;margin:0;padding:8px 12px;border:1.5px solid #e2e8e1;border-radius:14px;background:#fff;color:#1d2c26;text-align:left;font:inherit;cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s}.scale-choice:hover{border-color:#c9d3c8;background:#f9fbf8}.scale-choice input{position:absolute;opacity:0;pointer-events:none}.scale-dot{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--dot);color:#fff;font-weight:800;font-size:14px;text-shadow:0 1px 1px #0004;box-shadow:inset 0 -2px 0 #0002}.scale-text{flex:1;display:grid;gap:2px;min-width:0;overflow-wrap:anywhere}.scale-text strong{font-size:14px;font-weight:700;line-height:1.25}.scale-text small{color:#6b7a72;font-size:12px;line-height:1.3}.scale-choice[aria-pressed=true],.scale-choice:has(input:checked){border-color:#8e1b2c;background:#fbeff0;box-shadow:0 0 0 2px #8e1b2c22}.scale-choice[aria-pressed=true]::after,.scale-choice:has(input:checked)::after{content:'✓';margin-left:auto;color:#8e1b2c;font-weight:800}.scale-choice:has(input:focus-visible),.scale-choice:focus-visible{outline:3px solid #8e1b2c55;outline-offset:2px}.scale-choice:disabled{opacity:.55;cursor:not-allowed}`;

  if (token || sharedToken) {
    const form = one('#player-questionnaire');
    const message = one('#player-message');
    const submit = one('.player-submit');
    const playerCss = document.createElement('style');
    playerCss.textContent = `.shared-player-select{display:grid;gap:7px;margin:16px 0;color:#58665d;font-size:12px}.shared-player-select select,.player-answer-number,.player-answer-choice,.player-answer-text{box-sizing:border-box;width:100%;min-height:42px;border:1px solid #e2e8e1;background:#fff;padding:9px 11px;color:#1d2c26}.player-questionnaire-section{margin-top:22px;padding-top:18px;border-top:1px solid #e2e8e1}.player-questionnaire-section h2{margin:4px 0 6px;font-size:19px}.player-questionnaire-section>p{margin:0 0 14px;color:#748177;font-size:12px}.player-questionnaire-section .formbox{margin-top:10px}.remembered-player{margin:-8px 0 14px;color:#748177;font-size:12px}.player-question legend{font-size:15px}.player-question>p{margin:-6px 0 10px;color:#748177;font-size:12px}.player-ratings.scale-list{display:grid}.player-rating.scale-choice{width:100%;height:auto;font:inherit}.player-rating.scale-choice[aria-pressed=true]{color:#1d2c26;background:#fbeff0}${SCALE_CSS}`;
    document.head.append(playerCss);
    form.onsubmit = null;
    submit.disabled = true;
    message.textContent = 'Chargement du questionnaire…';

    client.functions.invoke('get-questionnaire', { body: sharedToken ? { sharedToken } : { token } }).then(({ data, error }) => {
      if (error || !Array.isArray(data?.questions) || !data.questions.length) {
        one('#player-questions').replaceChildren();
        message.textContent = 'Ce lien est invalide, expiré ou déjà utilisé. Préviens le staff.';
        return;
      }

      const wellnessQuestions = data.questions;
      const workloadQuestions = sharedToken && Array.isArray(data.workloadQuestions)
        ? data.workloadQuestions.filter((question) => question.metricKey !== 'duration_minutes')
        : [];
      one('.player-card .eyebrow').textContent = `SÉANCE · ${dateText(data.sessionDate)}`;
      one('.player-card h1').textContent = data.title;
      one('.player-card > p:not(.eyebrow)').textContent = sharedToken
        ? 'Choisis ton prénom et complète séparément le questionnaire wellness et le questionnaire de charge.'
        : 'Réponds selon ton ressenti. Tes réponses sont transmises au staff et ne sont pas visibles par les autres joueurs.';
      if (sharedToken) {
        const playerOptions = data.players.map((player) => `<option value="${html(player.id)}">${html(player.display_name)}</option>`).join('');
        one('.player-card > p:not(.eyebrow)').insertAdjacentHTML('afterend', `<label class="shared-player-select" for="shared-player">Ton prénom<select id="shared-player" required><option value="">Choisir ton prénom</option>${playerOptions}</select></label>`);
        form.insertAdjacentHTML('afterend', `<section class="player-questionnaire-section" id="workload-section"><p class="eyebrow">QUESTIONNAIRE 2 · APRÈS LA SÉANCE</p><h2>Charge de travail</h2><p>Évalue l'effort global ressenti pendant la séance.</p><form class="formbox" id="workload-questionnaire"><div id="workload-questions"></div><p class="player-message" id="workload-message" role="status"></p><button class="btn player-submit" id="workload-submit" type="submit">Envoyer ma charge →</button></form></section>`);
      }
      function markupFor(questions, kind) {
        return questions.map((question, index) => {
          let control = '';
          if (question.type === 'scale') {
            control = `<div class="player-ratings scale-list" data-kind="${kind}" data-question="${html(question.id)}" role="radiogroup" aria-label="${html(question.prompt)}">${scaleOptions(question).map((option) => `<button class="player-rating scale-choice" type="button" data-value="${option.value}" aria-pressed="false">${scaleChoiceInner(option)}</button>`).join('')}</div>`;
          } else if (question.type === 'number') {
            const duration = question.metricKey === 'duration_minutes';
            control = `<input class="player-answer-number" data-kind="${kind}" data-question="${html(question.id)}" type="number" min="${duration ? 1 : 0}" max="${duration ? 300 : 1000}" step="1" inputmode="numeric" aria-label="${html(question.prompt)}">`;
          } else if (question.type === 'short_text') {
            control = `<textarea class="player-answer-text" data-kind="${kind}" data-question="${html(question.id)}" maxlength="500" rows="2" aria-label="${html(question.prompt)}"></textarea>`;
          } else if (question.type === 'single_choice') {
            control = `<select class="player-answer-choice" data-kind="${kind}" data-question="${html(question.id)}" aria-label="${html(question.prompt)}"><option value="">Choisir une réponse</option>${question.options.map((option) => `<option value="${html(option)}">${html(option)}</option>`).join('')}</select>`;
          }
          return `<fieldset class="player-question"><legend>0${index + 1} · ${html(question.prompt)}</legend>${question.helpText ? `<p>${html(question.helpText)}</p>` : ''}${control}</fieldset>`;
        }).join('');
      }

      one('#player-questions').innerHTML = markupFor(wellnessQuestions, 'wellness');
      one('#player-note', form)?.remove();
      if (sharedToken) one('#workload-questions').innerHTML = markupFor(workloadQuestions, 'workload');

      const answers = { wellness: {}, workload: {} };
      const forms = {
        wellness: { form, questions: wellnessQuestions, button: submit, message },
        workload: sharedToken ? {
          form: one('#workload-questionnaire'),
          questions: workloadQuestions,
          button: one('#workload-submit'),
          message: one('#workload-message'),
        } : null,
      };

      function syncPlayerState() {
        const player = data.players?.find((item) => item.id === one('#shared-player')?.value);
        for (const [kind, setup] of Object.entries(forms)) {
          if (!setup) continue;
          const done = kind === 'wellness' ? player?.wellnessDone : player?.workloadDone;
          setup.form.querySelectorAll('input,select,textarea,button.player-rating').forEach((control) => {
            control.disabled = !player || !!done;
          });
          setup.button.disabled = !player || !!done;
          setup.message.textContent = done ? 'Déjà rempli, merci.' : '';
        }
        if (player && player.wellnessDone && player.workloadDone) message.textContent = 'Les deux questionnaires sont remplis. Merci !';
        else message.textContent = '';
      }

      if (sharedToken) {
        one('#shared-player').addEventListener('change', () => {
          answers.wellness = {};
          answers.workload = {};
          form.querySelectorAll('.player-rating').forEach((button) => button.setAttribute('aria-pressed', 'false'));
          one('#workload-questionnaire').querySelectorAll('.player-rating').forEach((button) => button.setAttribute('aria-pressed', 'false'));
          form.querySelectorAll('textarea,input,select').forEach((field) => { if (field.id !== 'shared-player') field.value = ''; });
          one('#workload-questionnaire').querySelectorAll('textarea,input,select').forEach((field) => { field.value = ''; });
          try {
            if (one('#shared-player').value) localStorage.setItem(PLAYER_STORAGE_KEY, one('#shared-player').value);
          } catch { /* stockage indisponible (navigation privée) : on continue sans mémoriser */ }
          one('#remembered-player')?.remove();
          syncPlayerState();
        });
        // Le téléphone retient le dernier prénom choisi pour éviter de le chercher à chaque séance.
        let rememberedId = '';
        try { rememberedId = localStorage.getItem(PLAYER_STORAGE_KEY) || ''; } catch { rememberedId = ''; }
        if (rememberedId && data.players.some((player) => player.id === rememberedId)) {
          one('#shared-player').value = rememberedId;
          one('.shared-player-select').insertAdjacentHTML('afterend', '<p class="remembered-player" id="remembered-player">Prénom retenu sur ce téléphone. Si ce n’est pas toi, choisis ton prénom dans la liste.</p>');
        }
        syncPlayerState();
      } else {
        submit.disabled = false;
      }

      many('.player-ratings').forEach((group) => group.addEventListener('click', (event) => {
        const button = event.target.closest('.player-rating');
        if (!button) return;
        answers[group.dataset.kind][group.dataset.question] = Number(button.dataset.value);
        many('.player-rating', group).forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      }));
      many('.player-answer-text,.player-answer-number').forEach((field) => field.addEventListener('input', () => {
        answers[field.dataset.kind][field.dataset.question] = field.value;
      }));
      many('.player-answer-choice').forEach((field) => field.addEventListener('change', () => {
        answers[field.dataset.kind][field.dataset.question] = field.value;
      }));

      for (const [kind, setup] of Object.entries(forms)) {
        if (!setup) continue;
        setup.form.onsubmit = async (event) => {
          event.preventDefault();
          const missing = setup.questions.some((question) => question.required
            && (answers[kind][question.id] === undefined || answers[kind][question.id] === null || answers[kind][question.id] === ''));
          if (missing) {
            setup.message.textContent = 'Réponds à toutes les questions avant l’envoi.';
            return;
          }
          const selectedPlayer = sharedToken ? one('#shared-player').value : null;
          if (sharedToken && !selectedPlayer) {
            setup.message.textContent = 'Choisis ton prénom avant l’envoi.';
            return;
          }
          const buttonLabel = setup.button.textContent;
          setup.button.disabled = true;
          setup.message.textContent = 'Envoi en cours…';
          const body = sharedToken
            ? { sharedToken, playerId: selectedPlayer, questionnaire: kind, answers: answers[kind] }
            : { token, questionnaire: kind, answers: answers[kind] };
          const result = await client.functions.invoke('submit-wellness', { body });
          if (result.error) {
            setup.button.disabled = false;
            setup.message.textContent = result.data?.error || 'Envoi impossible. Préviens le staff.';
            return;
          }
          setup.button.textContent = 'Envoyé';
          setup.message.textContent = 'Réponses enregistrées.';
          const player = data.players?.find((item) => item.id === selectedPlayer);
          if (player) {
            if (kind === 'wellness') player.wellnessDone = true;
            else player.workloadDone = true;
            syncPlayerState();
          }
        };
      }
      window.WellnessPlayerReady = true;
    });
    return;
  }

  const login = one('#admin-login');
  if (!login) return;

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
  try {
    if (sessionStorage.getItem('wellness-relogin')) {
      sessionStorage.removeItem('wellness-relogin');
      const loginError = one('#login-error');
      if (loginError) loginError.textContent = 'Ta session a expiré. Reconnecte-toi pour continuer.';
    }
  } catch { /* stockage indisponible */ }
  let admin = { players: [], questions: [], workloadQuestions: [], sessions: [], responses: [], workloadResponses: [], attendance: [] };
  let activeTab = 'home';
  // Accès « staff » : toutes les données sont visibles, aucune ne peut être modifiée (la base refuse aussi les écritures).
  let readOnly = false;
  let baseReadOnly = false; // droit du compte (staff en lecture seule) ; readOnly devient vrai aussi sur une saison archivée
  let offlineMode = false; // appli ouverte sans réseau, à partir des données gardées sur le téléphone
  const STAFF_ROLES = new Set(['entraineur', 'preparateur_physique', 'adjoint']);
  // Actions qui modifient des données (masquées et bloquées en lecture seule).
  const WRITE_ACTIONS = ['edit-player-profile', 'delete-photo', 'new-session', 'new-season', 'edit-session', 'delete-session', 'close-session', 'reopen-session', 'new-player', 'edit-player', 'archive-player', 'restore-player',
    'new-question', 'edit-question', 'archive-question', 'restore-question', 'move-question', 'new-workload-question', 'edit-workload-question', 'archive-workload-question',
    'restore-workload-question', 'new-measurement', 'edit-measurement', 'delete-measurement', 'new-match', 'edit-match', 'delete-match', 'pick-slot', 'remove-sub',
    'enter-wellness', 'enter-workload', 'quick-attendance', 'quick-rpe', 'copy-reminder', 'open-whatsapp', 'show-link', 'account-approve', 'account-reject', 'account-delete', 'open-accounts', 'apply-questions', 'edit-convocation', 'new-injury', 'edit-injury', 'delete-injury', 'account-password', 'upload-document', 'delete-document',
    'save-test-entry', 'run-test-import', 'toggle-test', 'add-custom-test', 'delete-custom-test', 'new-test-value', 'delete-test-value', 'new-fms', 'delete-fms', 'new-skinfold', 'delete-skinfold', 'import-video', 'import-players'];
  // Champs modifiables directement dans les tableaux (désactivés en lecture seule).
  const EDIT_FIELDS = '.ms-input, select[data-attendance], .secure-answer-edit, .secure-session-duration, .secure-player-duration, .secure-u15-minutes, [data-formation], .sub-form input, .sub-form select, .sub-form button, #account-form input, #account-form select, #account-form button';
  let selectedSessionId = '';
  let detailSessionId = '';
  let selectedWorkloadPlayerId = '';
  let showArchivedPlayers = false;
  let profilePlayerId = '';
  let matchDetailId = '';
  let matchTeamFilter = '';
  let calendarMonth = new Date().toLocaleDateString('sv-SE').slice(0, 7);
  let rankingMetric = 'vmi';
  let leaderScope = 'total';
  const sessionFilters = { q: '', type: '', month: '', status: '' };
  let messageTimer;

  // Pondérations McGahan et al. (2019), identifiées par l’id des questions wellness.
  const isScoredQuestion = (question) => !!(question && WELLNESS_WEIGHTS[question.id]);
  const MIN_BASELINE = 5;
  const WELLNESS_STATES = {
    green: { label: 'En forme', zone: 'Optimal', css: 'wb-green', action: 'Maintenir ou pousser : appliquer la séance prévue, intensité légèrement augmentable si l’athlète se sent excellent.' },
    orange: { label: 'Forme en baisse', zone: 'Baisse modérée', css: 'wb-orange', action: 'Réguler : garder le cœur de la séance, réduire le volume (1 à 2 séries) ou allonger les récupérations.' },
    red: { label: 'Pas en forme', zone: 'Chute critique', css: 'wb-red', action: 'Alléger drastiquement ou modifier : récupération active (mobilité, cardio zone 2 très léger) ou repos complet.' },
  };

  const css = document.createElement('style');
  css.textContent = `
    #secure-admin{min-height:100vh;background:#f3f5ef;color:#1d2c26;font-family:'Inter','Segoe UI',system-ui,sans-serif}
    .secure-header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 28px;background:#fff;border-bottom:1px solid #e2e8e1}
    .secure-brand{display:flex;align-items:center;gap:10px}.secure-brand img{width:38px;height:38px;object-fit:contain}.secure-brand strong{font-size:11px;letter-spacing:.7px;color:#8e1b2c}
    .secure-header-actions{display:flex;align-items:center;gap:8px}.secure-nav{display:flex;gap:4px;padding:0 28px;background:#fff;border-bottom:1px solid #e2e8e1}
    .secure-nav button{border:0;background:transparent;padding:13px 12px;color:#6d7971;font-size:12px;border-bottom:2px solid transparent}.secure-nav button.active{color:#8e1b2c;border-color:#8e1b2c;font-weight:600}
    .secure-content{max-width:1180px;margin:0 auto;padding:27px 24px 42px}.secure-title{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:20px}.secure-title h1{font-size:28px;margin:0}.secure-title p{margin:6px 0 0;color:#7d8981;font-size:12px}
    .secure-panel{background:white;border:1px solid #e2e8e1;padding:18px;margin-bottom:14px}.secure-table{width:100%;border-collapse:collapse;text-align:left}.secure-table th{padding:10px 8px;border-bottom:1px solid #e2e8e1;color:#859087;font:9px 'Inter',system-ui,sans-serif;text-transform:uppercase}.secure-table td{padding:11px 8px;border-bottom:1px solid #edf0ec;font-size:12px;vertical-align:middle}.secure-table tr:last-child td{border-bottom:0}.secure-actions{display:flex;gap:6px;flex-wrap:wrap}.secure-small{min-height:30px;padding:0 9px;font-size:10px}.secure-muted{color:#839087;font-size:11px}.secure-tag{display:inline-block;padding:4px 7px;background:#f5edcf;color:#756126;font-size:9px}.secure-stat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px}.secure-stat{background:#fff;border:1px solid #e2e8e1;padding:14px}.secure-stat span{display:block;color:#839087;font:9px 'Inter',system-ui,sans-serif}.secure-stat strong{display:block;margin-top:8px;font:22px 'Inter',system-ui,sans-serif}
    .secure-content{max-width:1380px}.tablewrap{overflow:auto;border:1px solid #edf0ec}.secure-table{min-width:760px}.secure-table th{position:sticky;top:0;background:#f7f8f4;z-index:1;line-height:1.4}.secure-table td{line-height:1.45}.secure-results-table{min-width:1180px}.secure-table tbody tr:nth-child(even){background:#fbfcf9}
    .secure-attendance{min-height:30px;border:1px solid #e2e8e1;background:#fff;padding:4px 7px;font-size:11px}
    .secure-row-click{cursor:pointer}.secure-row-click:hover{background:#faf6ea}
    .wb{display:inline-block;padding:4px 8px;font-size:10px;font-weight:600;white-space:nowrap}.wb-green{background:#e6f0e5;color:#3f7d4e}.wb-orange{background:#fdf0d5;color:#a86400}.wb-red{background:#f9eae5;color:#a84433}.wb-pending{background:#edf0ed;color:#74817a}
    .wb-score{font:600 12px 'Inter',system-ui,sans-serif;padding:6px 9px}.wellness-alert{display:flex;align-items:flex-start;gap:12px;padding:14px 16px;margin-bottom:14px;background:#fff0ec;border:1px solid #e4a397;border-left:4px solid #bf3d32;color:#702c27}.wellness-alert strong{display:block;margin-bottom:3px}.wellness-alert p{margin:0;color:#7e403a;font-size:12px}.wellness-alert .secure-small{margin-left:auto;flex:none}
    .wellness-legend{display:grid;gap:8px;margin-top:6px}.wellness-legend div{display:grid;grid-template-columns:150px minmax(0,1fr);gap:10px;align-items:start;font-size:11px;color:#58665d}
    .secure-dialog{width:min(560px,calc(100vw - 28px));max-height:88vh;overflow:auto;border:0;padding:0;box-shadow:0 20px 70px #102f2833}.secure-dialog::backdrop{background:#102f2877}.secure-dialog form,.secure-dialog-content{padding:22px}.secure-dialog h2{margin:0 0 6px;font-size:20px}.secure-dialog p{color:#748177;font-size:12px}.secure-field{display:grid;gap:6px;margin:12px 0;color:#58665d;font-size:11px}.secure-field input,.secure-field select,.secure-field textarea{width:100%;min-height:38px;border:1px solid #e2e8e1;background:#fff;padding:8px 10px}.secure-field textarea{resize:vertical}.secure-check{display:flex;align-items:center;gap:8px;margin:12px 0;color:#59665d;font-size:11px}.secure-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}.secure-error{color:#a84433!important;min-height:16px}.secure-toast{position:fixed;right:20px;bottom:20px;padding:12px 16px;background:#281d20;color:white;font-size:12px;opacity:0;pointer-events:none;transition:opacity .2s}.secure-toast.show{opacity:1}.invite-row{display:grid;grid-template-columns:145px minmax(0,1fr) auto;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #e2e8e1}.invite-row input{min-width:0;height:34px;border:1px solid #e2e8e1;padding:0 7px;font-size:10px}.invite-row button{height:34px;border:0;background:#8e1b2c;color:white;padding:0 10px;font-size:10px}
    @media(max-width:700px){.secure-header{padding:12px 14px}.secure-nav{padding:0 10px;overflow:auto}.secure-nav button{white-space:nowrap;padding:12px 9px}.secure-content{padding:20px 12px}.secure-title{align-items:flex-start;flex-direction:column}.secure-title h1{font-size:24px}.secure-stat-grid{gap:6px}.secure-stat{padding:10px}.secure-stat span{font-size:7px}.secure-stat strong{font-size:17px}.secure-panel{padding:12px 9px}.invite-row{grid-template-columns:1fr auto}.invite-row input{grid-column:1/-1;grid-row:2}.wellness-legend div{grid-template-columns:1fr}.wellness-alert{flex-wrap:wrap}.wellness-alert .secure-small{margin-left:0}}
    .convoc-help{display:block;margin-top:3px;color:#6b7a72;font-size:12px;font-weight:500}
    .convoc-help.is-low{color:#b4232f;font-weight:700}
    .convoc-dots{white-space:nowrap}
    .convoc-dot{display:inline-grid;place-items:center;min-width:20px;height:18px;padding:0 3px;margin-left:2px;border-radius:5px;font-style:normal;font-size:10.5px;font-weight:800;color:#fff;background:#a7b0aa}
    .convoc-dot.is-start{background:#2f7d4a}.convoc-dot.is-sub{background:#1760a8}.convoc-dot.is-out{background:#c9d0cb;color:#4a564f}
    .convoc-legend{margin:8px 0;color:#6b7a72;font-size:12px;line-height:1.7}
    .week-chips{display:flex;flex-wrap:wrap;gap:8px}
    .week-chip{display:inline-flex;align-items:baseline;gap:6px;padding:8px 12px;border:1px solid #e2e8e1;border-radius:999px;background:#fff;font:500 13px 'Inter',system-ui,sans-serif;color:#1d2c26;cursor:pointer}
    .week-chip strong{font-weight:700}
    .week-chip.tone-red{background:#fdecec;border-color:#f3c4c4}.week-chip.tone-orange{background:#fff4e3;border-color:#f6d9a8}
    .week-sessions{display:grid;gap:4px;margin:12px 0 0;padding:0;list-style:none}.week-sessions li{display:flex;gap:10px;flex-wrap:wrap;font-size:14px}.week-sessions span{min-width:150px;color:#6b7a72}
    .metric-tile small{display:block;margin-top:2px;color:#6b7a72;font-size:12px}
    .line-ico{width:1.15em;height:1.15em;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.2em}
    .card-ico{display:inline-block;width:.6em;height:.82em;margin:0 1px;border-radius:2px;vertical-align:middle}html body strong .card-count,html body .card-count{display:inline-flex;align-items:center;gap:6px;margin:0;font-size:inherit;font-weight:inherit;color:inherit;line-height:1;letter-spacing:inherit;text-transform:none}html body .card-count+.card-count{margin-left:16px}html body .card-count .card-ico{width:.55em;height:.78em;margin:0}.card-ico.is-yellow{background:#f2c200}.card-ico.is-red{background:#d22f2f}
    .notif-icon .line-ico,.doc-group h2 .line-ico{width:1.2em;height:1.2em}
    .secure-nav .line-ico{display:none}
    #secure-admin .bottom-nav .line-ico,.more-grid .line-ico{width:24px;height:24px}
    .secure-search-btn .line-ico{width:20px;height:20px}
    .plan-box{margin:12px 0;padding:10px 12px;border:1px solid #e2e8e1;border-radius:12px;background:#f7f9f6}.plan-box summary{cursor:pointer;font-weight:700}
    .plan-box p{margin:8px 0;font-size:14px}.plan-alert{color:#b4232f;font-weight:700}.plan-ok{color:#2f7d4a;font-weight:700}
    .plan-list{margin:4px 0 8px;padding-left:18px;font-size:14px}
    .family-badge{display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:3px 9px;border-radius:999px;background:#fff4e3;color:#8a5300;font:700 12px 'Inter',system-ui,sans-serif;vertical-align:middle}
    .family-history ul,.family-news ul{display:grid;gap:8px;margin:0;padding:0;list-style:none}
    .family-history li,.family-news li{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:10px;background:#f7f9f6}
    .family-news li.is-injury{background:#fdecec}
    .family-history small,.family-news small{display:block;color:#6b7a72;font-size:12px;margin-top:2px}
    .family-kind{flex:none;min-width:68px;padding:2px 8px;border-radius:6px;background:#fff;border:1px solid #e2e8e1;font-size:12px;font-weight:700;text-align:center}
    .bottom-nav{display:none}
    .secure-search-btn{display:inline-grid;place-items:center;width:40px;height:40px;margin-right:8px;border:1px solid #e2e8e1;border-radius:50%;background:#fff;font-size:17px;cursor:pointer}
    .secure-search-btn:hover{border-color:#8e1b2c}
    .player-search .search-results{display:grid;gap:6px;margin:6px 0 4px;max-height:50vh;overflow:auto}
    .player-search .search-results button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:12px 14px;border:1px solid #e2e8e1;border-radius:12px;background:#fff;text-align:left;font:inherit;cursor:pointer}
    .player-search .search-results button:hover,.player-search .search-results button:focus{border-color:#8e1b2c;background:#fbf4f5}
    .player-search .search-results strong{font-size:16px}.player-search .search-results span{color:#6b7a72;font-size:13px}
    .more-sheet{padding:20px}.more-sheet h2{margin:0 0 14px}
    .more-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .more-grid button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 6px;border:1px solid #e2e8e1;border-radius:14px;background:#fff;font:600 13px 'Inter',system-ui,sans-serif;color:#1d2c26;cursor:pointer;position:relative}
    .more-grid button.active{border-color:#8e1b2c;background:#fbf4f5;color:#8e1b2c}
    .more-grid .nav-count{position:absolute;top:6px;right:8px}
    @media(max-width:700px){
      #secure-admin .secure-nav{display:none}
      #secure-admin .secure-content{padding-bottom:96px}
      #secure-admin .bottom-nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:40;background:#fff;border-top:1px solid #e2e8e1;box-shadow:0 -6px 20px #102f2814;padding:4px 4px calc(4px + env(safe-area-inset-bottom))}
      #secure-admin .bottom-nav button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 2px 6px;border:0;border-radius:12px;background:none;color:#5d6b63;font:600 11.5px 'Inter',system-ui,sans-serif;cursor:pointer;position:relative}
      
      #secure-admin .bottom-nav button.active{color:#8e1b2c;background:#fbf4f5}
      #secure-admin .bottom-nav .nav-count{position:absolute;top:2px;right:18%;font-style:normal}
      body:has(#secure-admin) .secure-toast{bottom:92px}
    }
    /* Téléphone : lisibilité (préfixe html body pour passer devant les règles plus anciennes). */
    html body .secure-small{min-height:34px;padding:0 12px;font-size:12px}
    html body .equity-summary strong small{display:block;margin-top:3px;font-size:13px;font-weight:600;line-height:1.3;color:#5d6b63}
    html body .team-stats-tables>div{min-width:0}
    @media(max-width:700px){
      html body .team-stats-tables{grid-template-columns:minmax(0,1fr)}
      html body #secure-admin .team-stats-tables .secure-table{min-width:0;width:100%}
      html body #secure-admin .team-stats-tables .secure-table th,html body #secure-admin .team-stats-tables .secure-table td{padding:9px 6px;text-align:center}
      html body #secure-admin .team-stats-tables .secure-table th:first-child,html body #secure-admin .team-stats-tables .secure-table td:first-child{text-align:left;padding-left:8px}
      html body .cal-weekday{font-size:11px}
      html body .pitch-name{max-width:74px;font-size:11px}
      html body .pitch-meta{font-size:10.5px}
      html body .convoc-hero-new{white-space:nowrap}
      html body .secure-table th{font-size:11px;white-space:nowrap}
      html body .secure-actions{flex-wrap:wrap}
      html body .metric-tile span,html body .secure-stat span{overflow-wrap:anywhere}
      html body #portal-app .secure-nav{position:fixed;left:0;right:0;bottom:0;z-index:40;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;padding:4px 4px calc(4px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #e2e8e1;box-shadow:0 -6px 20px #102f2814;overflow:visible}html body #portal-app .secure-nav button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 2px 6px;border:0;border-radius:12px;font-size:11.5px;white-space:normal;text-align:center;line-height:1.2;position:relative}html body #portal-app .secure-nav .line-ico{display:block;width:24px;height:24px}html body #portal-app .secure-nav button.active{background:#fbf4f5}html body #portal-app .secure-nav .nav-count{position:absolute;top:2px;right:14%}html body #portal-app .secure-content{padding-bottom:96px}body:has(#portal-app) .secure-toast{bottom:92px}
      html body #secure-admin .matches-table{min-width:0;width:100%}
      html body .matches-table thead{display:none}
      html body .matches-table tr.secure-row-click{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"team title score" "team date res";gap:2px 10px;align-items:center;padding:8px 8px 8px 10px;border-bottom:1px solid #edf0ec;border-left:5px solid #a7b0aa}
      html body .matches-table tr.mrow-U14R1{border-left-color:#8e1b2c}html body .matches-table tr.mrow-U15D2{border-left-color:#1760a8}html body .matches-table tr.mrow-U15R1{border-left-color:#5b3aa3}html body .matches-table tr.mrow-Amical{border-left-color:#c9a200}
      html body .matches-table .team-badge{display:inline-block;min-width:52px;text-align:center;padding:4px 6px;border-radius:8px;font-size:11px;font-weight:800;color:#fff}html body .matches-table .team-badge.team-U14R1{background:#8e1b2c}html body .matches-table .team-badge.team-U15D2{background:#1760a8}html body .matches-table .team-badge.team-U15R1{background:#5b3aa3}html body .matches-table .team-badge.team-Amical{background:#c9a200}
      html body .matches-table tr.secure-row-click td:nth-child(3) .secure-muted{display:none}html body .matches-table .result-badge{font-size:11px;padding:1px 7px}
      html body #secure-admin .matches-table tr.secure-row-click td{border:0;padding:0;white-space:normal}
      html body .matches-table tr.secure-row-click td:nth-child(1){grid-area:date;align-self:center;color:#6b7a72;font-size:11px}
      html body .matches-table tr.secure-row-click td:nth-child(2){grid-area:team;align-self:center}
      html body .matches-table tr.secure-row-click td:nth-child(3){grid-area:title;font-size:14px;line-height:1.25}
      html body .matches-table tr.secure-row-click td:nth-child(4){grid-area:score;align-self:center;justify-self:end;font-size:16px}
      html body .matches-table tr.secure-row-click td:nth-child(5){grid-area:res;justify-self:end}
      html body .matches-table tr.secure-row-click td:nth-child(6){display:none}
      html body .matches-table tr.secure-row-click td:nth-child(7){display:none}
      html body .matches-table tbody{display:block}html body #secure-admin .matches-table tr.session-month{display:block}html body #secure-admin .matches-table tr.session-month td{display:block;padding:12px 8px 6px}
      html body #secure-admin .team-stats-tables .secure-table td:first-child{white-space:normal;min-width:76px}
      html body .team-stats-tables .secure-table th{letter-spacing:0}
    }
  `;
  css.textContent += '\n    .workload-chart-wrap{overflow:auto}.workload-chart{display:block;max-width:none}.workload-chart-empty{margin:0;padding:24px;color:#748177;text-align:center;font-size:12px}.workload-chart-filter{min-width:170px}.secure-session-duration{width:90px;min-height:32px;border:1px solid #e2e8e1;background:#fff;padding:4px 7px}.load-state{display:inline-block;padding:4px 7px;font-size:10px;font-weight:600;white-space:nowrap}.load-under{color:#1760a8}.load-normal{color:#3f7d4e}.load-over{color:#a84433}.load-pending{color:#74817a}.load-state.load-under{background:#e8f1ff}.load-state.load-normal{background:#e6f0e5}.load-state.load-over{background:#f9eae5}.load-state.load-pending{background:#edf0ed}\n  ';
  const TONES = {
    blue: { bg: '#e8f1ff', fg: '#1760a8', bar: '#3b82c4', label: 'Bleu' },
    green: { bg: '#d9efdc', fg: '#2a7a41', bar: '#3f9a55', label: 'Vert' },
    lime: { bg: '#eaf5c8', fg: '#587a14', bar: '#9bc53d', label: 'Vert clair' },
    yellow: { bg: '#fcf1bf', fg: '#7f6400', bar: '#e3b505', label: 'Jaune' },
    orange: { bg: '#fde3c4', fg: '#9a5200', bar: '#e8892b', label: 'Orange' },
    red: { bg: '#f8d7d0', fg: '#a1281a', bar: '#c65343', label: 'Rouge' },
  };
  css.textContent += `\n    ${Object.entries(TONES).map(([name, tone]) => `.tone-${name}{background:${tone.bg};color:${tone.fg}}`).join('')}.tone-badge{display:inline-block;padding:4px 8px;font:600 12px 'Inter',system-ui,sans-serif;white-space:nowrap}.tone-legend{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.tone-legend .tone-badge{font-size:10px}\n  `;
  document.head.append(css);

  // Seuils de couleur : charge hebdomadaire, charge de séance (UA) et score wellness (%).
  const ACWR_LABELS = { 'load-pending': 'Historique insuffisant', 'load-under': 'Sous-charge', 'load-normal': 'Zone optimale', 'load-over': 'Vigilance', 'load-risk': 'Risque élevé' };
  const toneBadge = (tone, text, title = '') => `<span class="tone-badge tone-${tone}"${title ? ` title="${html(title)}"` : ''}>${text}</span>`;
  const playerLink = (player) => `<button class="secure-player-link" type="button" data-action="view-player" data-id="${html(player.id)}" title="Ouvrir la fiche de ${html(player.display_name)}">${html(shortName(player.display_name))}</button>`;
  css.textContent += '\n    .secure-player-link{border:0;background:none;padding:0;font:inherit;font-weight:700;color:#1d2c26;cursor:pointer;text-align:left;text-decoration:underline;text-decoration-color:#c9d1ca;text-underline-offset:3px}.secure-player-link:hover,.secure-player-link:focus-visible{color:#8e1b2c;text-decoration-color:currentColor}.profile-stats{grid-template-columns:repeat(4,minmax(0,1fr))}.reminder-panel{border-left:4px solid #e3b505}.reminder-panel textarea{font:13px/1.5 \'Inter\',\'Segoe UI\',system-ui,sans-serif}.reminder-done{border-left-color:#3f9a55}.reminder-done p:last-child{margin:6px 0 0;font-size:12px;color:#3f7d4e}.reminder-lists{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:4px}.reminder-lists strong{display:block;margin-bottom:7px;font-size:12px}.reminder-chip{display:inline-block;margin:0 5px 5px 0;padding:4px 8px;background:#fcf1bf;color:#7f6400;font-size:11px}@media(max-width:700px){.reminder-lists{grid-template-columns:1fr}}.secure-stat .tone-badge,.secure-stat .wb,.secure-stat .load-state{display:inline-block}.secure-stat small{display:block;margin-top:7px;color:#839087;font:11px \'Inter\',\'Segoe UI\',system-ui,sans-serif}@media(max-width:700px){.profile-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}\n  ';
  css.textContent += `
    #secure-admin [hidden]{display:none!important}
    .secure-field input,.secure-field select,.secure-field textarea{box-sizing:border-box;max-width:100%}
    .session-filters{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:8px;margin-bottom:12px}
    .session-filters input,.session-filters select{min-width:0;min-height:38px;border:1px solid #e2e8e1;background:#fff;padding:0 10px;font:inherit;font-size:12px}
    .session-month td{background:#f3f5ef;color:#8e1b2c;font:600 10px 'Inter',system-ui,sans-serif;letter-spacing:.6px;padding:8px}
    .session-count{font:600 12px 'Inter',system-ui,sans-serif;white-space:nowrap}.count-done{color:#3f7d4e}.count-partial{color:#a86400}.count-none{color:#a84433}
    .tag-open{background:#e6f0e5;color:#3f7d4e}.session-actions .secure-actions{justify-content:flex-end;flex-wrap:nowrap}
    @media(max-width:700px){
      .secure-title{margin-bottom:12px;gap:10px}.secure-title h1{font-size:22px}.secure-title h2{font-size:17px;margin:2px 0 0}.secure-title p{margin-top:3px}
      .secure-title .secure-actions{width:100%}.secure-title .secure-actions .btn{flex:1 1 auto}
      .secure-panel{margin-bottom:10px}.secure-table td{padding:9px 6px}.secure-table th{padding:8px 6px}
      .session-filters{grid-template-columns:1fr 1fr}.session-filters input{grid-column:1/-1}
      .sessions-table{min-width:0}.sessions-table thead{display:none}.sessions-table tbody tr:nth-child(even){background:transparent}
      .sessions-table tr.session-month,.sessions-table tr.session-month td{display:block}
      .sessions-table tr.session-row{display:grid;grid-template-columns:1fr auto;grid-template-areas:"title status" "date type" "wellness charge" "actions actions";gap:5px 10px;padding:11px 8px;border-bottom:1px solid #edf0ec}
      .sessions-table tr.session-row td{border:0;padding:0}
      .sessions-table td:nth-child(1){grid-area:date;color:#58665d}.sessions-table td:nth-child(2){grid-area:title}.sessions-table td:nth-child(3){grid-area:type;justify-self:end;color:#58665d}
      .sessions-table td:nth-child(4){grid-area:wellness}.sessions-table td:nth-child(5){grid-area:charge;justify-self:end}.sessions-table td:nth-child(6){grid-area:status;justify-self:end}
      .sessions-table td:nth-child(4)::before,.sessions-table td:nth-child(5)::before{content:attr(data-label) ' ';color:#839087;font-size:11px}
      .sessions-table td.session-actions{grid-area:actions}.session-actions .secure-actions{justify-content:flex-start;flex-wrap:wrap}
    }
  `;
  // Lisibilité : police Inter, cartes arrondies, textes plus grands, chiffres alignés, contrastes plus nets.
  css.textContent += `
    #secure-admin{font-family:'Inter','Segoe UI',system-ui,sans-serif;font-size:14px;color:#17231e;background:#f4f6f3;-webkit-font-smoothing:antialiased}
    #secure-admin .eyebrow{margin:0 0 4px;color:#6b7a72;font:600 11px/1.3 'Inter',system-ui,sans-serif;letter-spacing:.06em}
    .secure-header{padding:12px 24px;box-shadow:0 1px 0 #e3e8e2;border:0}.secure-brand strong{font-size:13px;letter-spacing:.02em}
    .secure-nav{gap:2px;padding:0 20px;box-shadow:0 1px 0 #e3e8e2;border:0}.secure-nav button{padding:14px 12px;font:500 14px 'Inter',system-ui,sans-serif;color:#5d6b64;cursor:pointer}.secure-nav button.active{font-weight:700}
    .secure-content{padding:24px 20px 48px}
    .secure-title{margin-bottom:16px}.secure-title h1{font-size:26px;font-weight:800;letter-spacing:-.02em;line-height:1.15}.secure-title h2{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em}.secure-title p{color:#6b7a72;font-size:13px}
    .secure-panel{border:0;border-radius:14px;padding:20px;margin-bottom:14px;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a}
    .secure-stat-grid{gap:12px}.secure-stat{border:0;border-radius:14px;padding:16px;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a}
    .secure-stat span{color:#6b7a72;font:600 11px 'Inter',system-ui,sans-serif;letter-spacing:.06em}.secure-stat strong{margin-top:6px;font:800 26px/1.1 'Inter',system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
    .tablewrap{border:0;border-radius:10px}
    .secure-table th{padding:10px;background:#f7f9f6;color:#6b7a72;font:600 11px 'Inter',system-ui,sans-serif;letter-spacing:.05em}
    .secure-table td{padding:12px 10px;font-size:14px;font-variant-numeric:tabular-nums;border-bottom-color:#edf1ec}
    .secure-table tbody tr:nth-child(even){background:transparent}.secure-row-click:hover,.secure-table tbody tr:hover{background:#f7f9f6}
    #secure-admin .btn{border-radius:9px;font:600 14px 'Inter',system-ui,sans-serif;min-height:40px;cursor:pointer}#secure-admin .secure-small{min-height:32px;padding:0 11px;font-size:12px;border-radius:8px}
    .secure-tag,.wb,.load-state,.tone-badge,.reminder-chip{border-radius:999px}.secure-tag{padding:4px 9px;font-size:11px;font-weight:600}
    .wb,.load-state{padding:4px 10px;font-size:12px}.tone-badge{padding:4px 10px;font:700 13px 'Inter',system-ui,sans-serif;font-variant-numeric:tabular-nums}
    .tone-legend .tone-badge{font-size:11px;font-weight:600}
    .secure-dialog{border-radius:16px}.secure-dialog h2{font-size:20px;font-weight:800}
    .secure-field{font-size:13px;color:#4b5a53}.secure-field input,.secure-field select,.secure-field textarea,.session-filters input,.session-filters select,.secure-attendance,.secure-answer-edit,.secure-session-duration,.secure-player-duration{border-radius:8px;font-family:inherit;font-size:14px}
    .secure-player-link{font-weight:600}
    .session-count{font:700 13px 'Inter',system-ui,sans-serif;font-variant-numeric:tabular-nums}
    .session-month td{font:700 12px 'Inter',system-ui,sans-serif;letter-spacing:.06em}
    .workload-chart text,.metric-chart text{font-family:'Inter',system-ui,sans-serif}
    .metric-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:16px}
    .metric-tile{padding:12px;border-radius:12px;background:#f7f9f6}.metric-tile span{display:block;color:#6b7a72;font-size:12px;font-weight:600}.metric-tile strong{display:block;margin-top:4px;font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.metric-tile small{font-size:12px;font-weight:600;color:#6b7a72}
    .metric-charts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}.metric-charts-1{grid-template-columns:minmax(0,420px)}.metric-charts-2{grid-template-columns:repeat(2,minmax(0,1fr))}.metric-chart{margin:0;padding:12px;border-radius:12px;background:#fbfcfa;border:1px solid #edf1ec}.metric-chart figcaption{font-size:13px;font-weight:700;margin-bottom:4px}.metric-chart svg{display:block;width:100%;height:auto}
    .delta-up{color:#2a7a41;font-weight:700}.delta-down{color:#a1281a;font-weight:700}
    .season-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.season-block{padding:14px;border-radius:12px;background:#f7f9f6}.season-block h3{margin:0 0 8px;font-size:14px;font-weight:700}.season-block div{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid #e8ede7;font-size:14px}.season-block div:first-of-type{border-top:0}.season-block span{color:#5d6b64}.season-block strong{font-variant-numeric:tabular-nums}
    .measure-fields{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}
    .u15-minutes{display:inline-flex;align-items:center;gap:5px;margin-left:8px;font-size:12px;color:#5d6b64;white-space:nowrap}.u15-minutes input{width:64px;min-height:30px;border:1px solid #e2e8e1;border-radius:8px;padding:2px 6px;font:inherit}
    .team-badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap}.team-U14R1{background:#f8d7d0;color:#8e1b2c}.team-U15D2{background:#e8f1ff;color:#1760a8}.team-U15R1{background:#ece4fb;color:#5b3aa3}.team-Amical{background:#fcf1bf;color:#7f6400}
    .result-badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700}.result-V{background:#d9efdc;color:#2a7a41}.result-N{background:#edf0ed;color:#4b5a53}.result-D{background:#f8d7d0;color:#a1281a}
    .match-score{font-size:16px;font-variant-numeric:tabular-nums;white-space:nowrap}.team-filter{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}.match-stats{grid-template-columns:repeat(4,minmax(0,1fr))}
    .leader-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.leader-card{padding:14px;border-radius:12px;background:#f7f9f6}.leader-card h3{margin:0 0 8px;font-size:14px}.leader-card ol{margin:0;padding-left:20px}.leader-card li{display:flex;justify-content:space-between;gap:8px;padding:4px 0}.leader-card li strong{font-variant-numeric:tabular-nums;white-space:nowrap}
    .match-hero{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:14px;margin-bottom:14px;padding:18px 20px;border-radius:14px;background:#fff;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a}.match-hero div{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:16px}.match-hero div{align-items:flex-start}.match-hero div:last-child{align-items:flex-end;text-align:right}.match-hero>strong{font-size:34px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .match-link{margin:-4px 0 14px}.match-link a{color:#8e1b2c;font-weight:600}.match-notes{margin:4px 0 0;white-space:pre-wrap}
    .match-sheet{min-width:1180px}.match-sheet td{padding:6px}.match-sheet select,.match-sheet input{box-sizing:border-box;min-height:34px;border:1px solid #e2e8e1;border-radius:8px;background:#fff;padding:2px 6px;font:inherit;font-size:13px}.match-sheet .ms-num{width:58px;text-align:center}.match-sheet .ms-minutes{font-weight:700;background:#f7f9f6}.match-sheet .ms-text{width:170px}.match-sheet .ms-status{width:128px}.match-sheet .ms-position{width:70px}
    .ms-idle td{color:#7b8780}.ms-idle input,.ms-idle .ms-position{opacity:.55}.ms-played td:first-child{box-shadow:inset 3px 0 0 #3f9a55}.ms-total td{background:#f7f9f6;font-weight:700;text-align:center}.ms-total td:first-child{text-align:left}
    .match-columns{display:grid;grid-template-columns:3fr 2fr;gap:14px}.compo-line{display:grid;grid-template-columns:96px 1fr;gap:10px;align-items:start;padding:8px 0;border-top:1px solid #edf1ec}.compo-line:first-child{border-top:0}.compo-line>span{color:#6b7a72;font-size:12px;font-weight:700;padding-top:6px}.compo-line>div{display:flex;flex-wrap:wrap;gap:6px}.compo-bench>span{color:#a86400}
    .compo-chip{display:inline-flex;align-items:baseline;gap:6px;padding:6px 10px;border-radius:10px;background:#f7f9f6;font-size:13px}.compo-chip em{font-style:normal;font-size:11px;font-weight:700;color:#8e1b2c}.compo-chip small{color:#6b7a72;font-size:11px}
    .subs-list{list-style:none;margin:0;padding:0}.subs-list li{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #edf1ec}.subs-list li:first-child{border-top:0}.subs-list strong{min-width:36px;font-variant-numeric:tabular-nums}.sub-out{color:#a1281a}.sub-in{color:#2a7a41}
    .team-minutes{grid-template-columns:repeat(5,minmax(0,1fr))}
    .cal-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.cal-head h2{margin:0;font-size:20px;font-weight:800;text-align:center}.cal-head p{margin:2px 0 0;color:#6b7a72;font-size:12px;text-align:center}.cal-head .btn{min-width:40px;font-size:18px}
    .cal-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:10px 0}.cal-legend{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;color:#5d6b64;font-size:12px}.cal-legend i{display:inline-block;width:10px;height:10px;margin-right:-6px;border-radius:3px}
    .cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cal-weekday{padding:4px;color:#6b7a72;font-size:11px;font-weight:700;text-align:center;text-transform:uppercase}
    .cal-day{min-height:86px;padding:5px;border-radius:10px;background:#f7f9f6;display:flex;flex-direction:column;gap:3px;min-width:0}.cal-out{background:transparent}.cal-today{box-shadow:inset 0 0 0 2px #8e1b2c}.cal-num{font-size:12px;font-weight:700;color:#4b5a53}.cal-today .cal-num{color:#8e1b2c}
    .cal-event{display:block;width:100%;overflow:hidden;padding:3px 6px;border:0;border-radius:6px;font:inherit;font-size:11px;font-weight:700;text-align:left;white-space:nowrap;text-overflow:ellipsis;cursor:pointer}.cal-event span{margin-left:4px;font-weight:500}
    .cal-training{background:#d9efdc;color:#2a7a41}.cal-match-session{background:#f8d7d0;color:#a1281a}.cal-game{background:#e8f1ff;color:#1760a8}.cal-legend .cal-game{background:#1760a8}.cal-legend .cal-training{background:#3f9a55}.cal-legend .cal-match-session{background:#c65343}
    .cal-legend i[class^="team-"]{background:currentColor}.cal-legend .team-U14R1{color:#c65343}.cal-legend .team-U15D2{color:#3b82c4}.cal-legend .team-U15R1{color:#7c5cc4}.cal-legend .team-Amical{color:#e3b505}
    .cal-result{display:inline-grid;place-items:center;width:16px;height:16px;margin-right:4px;border-radius:4px;font-size:10px}.cal-result.result-V{background:#2a7a41;color:#fff}.cal-result.result-N{background:#6b7a72;color:#fff}.cal-result.result-D{background:#a1281a;color:#fff}
    @media(max-width:700px){.cal-day{min-height:54px;padding:3px}.cal-event{padding:2px 3px;font-size:9px}.cal-event span{display:none}.cal-weekday{font-size:9px;padding:2px}}
    .attendance-board{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
    .board-group{padding:12px;border-radius:12px;border-top:4px solid}.board-group h3{display:flex;justify-content:space-between;align-items:center;margin:0 0 8px;font-size:14px}.board-group h3 span{font-size:18px;font-weight:800;font-variant-numeric:tabular-nums}.board-group>div{display:flex;flex-wrap:wrap;gap:6px}
    .board-chip{display:inline-flex;align-items:baseline;gap:5px;padding:5px 10px;border:0;border-radius:999px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}.board-chip em{font-style:normal;font-size:10px;font-weight:800;opacity:.85}
    .board-present{background:#e6f4e8;border-color:#2e9e4f}.board-present .board-chip{background:#2e9e4f;color:#fff}
    .board-u15{background:#eef0dc;border-color:#7a8b3a}.board-u15 .board-chip{background:#7a8b3a;color:#fff}
    .board-absent{background:#fbe6e3;border-color:#c0392b}.board-absent .board-chip{background:#c0392b;color:#fff}
    .board-injured{background:#fdf0d5;border-color:#d9822b}.board-injured .board-chip{background:#d9822b;color:#fff}
    .board-not_called{background:#eef0ef;border-color:#8a948f}.board-not_called .board-chip{background:#8a948f;color:#fff}
    .board-pending{background:#fff;border-color:#c9d1ca;box-shadow:inset 0 0 0 1px #e3e8e2}.board-pending .board-chip{background:#f3f5f3;color:#4b5a53}
    .workload-table{min-width:0;width:max-content}.workload-table th,.workload-table td{padding:8px 14px;white-space:nowrap}.workload-table td:nth-last-child(2),.workload-table th:nth-last-child(2){min-width:90px}.workload-table th:first-child,.workload-table td:first-child{padding-right:18px}
    .workload-table select,.workload-table input{box-sizing:border-box;min-height:32px;border:1px solid #e2e8e1;border-radius:8px;background:#fff;padding:2px 6px;font:inherit;font-size:13px}.workload-table select{width:64px}.workload-table input[type="number"]{width:72px}.workload-table input[type="text"]{width:150px}
    .wl-entry{text-align:right}.wl-done{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#d9efdc;color:#2a7a41;font-weight:800}.wl-pending td{background:#fffaf0}.wl-away td{color:#8a948f}
    .secure-account{display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:#8e1b2c;color:#fff;font:800 12px 'Inter',system-ui,sans-serif;letter-spacing:.02em;cursor:pointer;box-shadow:0 1px 3px #8e1b2c55;transition:transform .15s,box-shadow .15s}
    .secure-account:hover,.secure-account:focus-visible{transform:scale(1.06);box-shadow:0 0 0 3px #8e1b2c33}.secure-account.active{box-shadow:0 0 0 3px #8e1b2c55}
    .account-card{max-width:620px}.account-head{display:flex;align-items:center;gap:14px;margin-bottom:16px}.account-head>div{display:flex;flex-direction:column;gap:2px;min-width:0}.account-head strong{font-size:18px}.account-role{color:#8e1b2c;font-weight:700;font-size:13px}.account-access{margin-left:auto;align-self:flex-start}
    .account-avatar{display:grid;place-items:center;flex:none;width:56px;height:56px;border-radius:16px;background:#8e1b2c;color:#fff;font-size:20px;font-weight:800}
    .account-logout{display:flex;justify-content:flex-start}.account-logout .btn{min-width:180px}
    .account-form{display:grid;gap:2px}.account-form input[readonly]{background:#f7f9f6;color:#5d6b64}
    @media(max-width:700px){.account-head{flex-wrap:wrap}.account-access{margin-left:0}}
    .signup-form select{height:40px;border:1px solid #e2e8e1;background:#fff;padding:0 10px;font:inherit}.signup-form[hidden],#admin-login[hidden]{display:none}
    .resume-retry p{margin:0 0 12px}.resume-retry .btn{width:100%;margin-top:8px}.remember-me{margin:4px 0 10px!important}.signup-consent{display:flex!important;align-items:flex-start;gap:8px;line-height:1.4}.signup-consent input{height:auto!important;margin:2px 0 0;flex:none}.signup-note{margin:6px 0 0;font-size:11px!important}.signup-form [hidden]{display:none!important}.pw-wrap{position:relative;display:block}.pw-wrap input{width:100%;box-sizing:border-box;padding-right:46px!important}.pw-toggle{position:absolute!important;right:4px;left:auto!important;top:50%;transform:translateY(-50%);width:38px!important;min-width:0!important;height:34px!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:8px;background:transparent!important;color:inherit!important;font-size:17px;line-height:1;cursor:pointer}.pw-toggle:hover,.pw-toggle:focus-visible{background:#f1f4f0}.signup-method{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:14px 0 0}.signup-method label{position:relative;display:block!important;margin:0!important}.signup-method input{position:absolute;opacity:0;inset:0}.signup-method span{display:block;padding:10px 8px;border:1px solid #e2e8e1;border-radius:10px;background:#fff;color:#4b5a53;font-size:12px;font-weight:700;text-align:center;cursor:pointer}.signup-method input:checked+span{border-color:#8e1b2c;background:#fbeff0;color:#8e1b2c}.signup-method input:focus-visible+span{outline:3px solid #8e1b2c55}
    .access-switch{margin:14px 0 0;text-align:center}.access-switch button{width:auto!important;margin:0!important;border:0;background:none;color:#8e1b2c;font-weight:700;font-size:12px;text-decoration:underline;cursor:pointer}
    .portal-app{min-height:100vh;background:#f4f6f3;color:#17231e;font-family:'Inter','Segoe UI',system-ui,sans-serif;font-size:14px}.portal-app .secure-content{max-width:760px}
    .portal-child-select{min-height:34px;border:1px solid #e2e8e1;border-radius:999px;background:#fff;padding:0 12px;font:600 13px 'Inter',system-ui,sans-serif;color:#8e1b2c}
    .portal-section{margin-bottom:20px}.portal-section h2{margin:0 0 10px;font-size:16px;font-weight:800}.portal-empty{padding:18px;border-radius:14px;background:#fff;text-align:center}
    .portal-session{display:flex;gap:14px;margin-bottom:10px;padding:14px;border-radius:14px;background:#fff;box-shadow:0 1px 2px #17231e0f,0 2px 10px #17231e0a;cursor:pointer}.portal-session:hover,.portal-session:focus-visible{box-shadow:0 0 0 2px #8e1b2c33,0 2px 10px #17231e14;outline:none}
    .ps-date{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:58px;padding:6px 0;border-radius:12px;background:#8e1b2c;color:#fff;text-transform:capitalize}.ps-date span{font-size:11px;font-weight:600;opacity:.9}.ps-date strong{font-size:24px;font-weight:800;line-height:1.1}
    .ps-body{flex:1;min-width:0}.ps-type{margin:0;color:#6b7a72;font-size:12px;font-weight:600}.ps-body h3{margin:2px 0;font-size:17px;font-weight:800}.ps-place{margin:0;color:#4b5a53;font-size:13px}.ps-status{margin:8px 0 0}
    .att-chip{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}.att-present{background:#d9efdc;color:#2a7a41}.att-absent{background:#f8d7d0;color:#a1281a}.att-injured{background:#fde3c4;color:#9a5200}.att-u15{background:#eef0dc;color:#5d6b2a}.att-pending{background:#fcf1bf;color:#7f6400}.att-not_called{background:#edf0ed;color:#5d6b64}
    .rsvp-group{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.rsvp{min-height:36px;padding:0 14px;border:1px solid #e2e8e1;border-radius:999px;background:#fff;color:#4b5a53;font:600 13px 'Inter',system-ui,sans-serif;cursor:pointer}.rsvp:hover{border-color:#8e1b2c}
    .rsvp-present.on{background:#2e9e4f;border-color:#2e9e4f;color:#fff}.rsvp-absent.on{background:#c0392b;border-color:#c0392b;color:#fff}.rsvp-injured.on{background:#d9822b;border-color:#d9822b;color:#fff}
    .q-group{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.q-chip{display:inline-flex;align-items:center;min-height:32px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:600}.q-done{background:#d9efdc;color:#2a7a41}.q-later{background:#f3f5f3;color:#5d6b64}.q-closed{background:#edf0ed;color:#8a948f}
    .portal-info{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.portal-info>div{padding:10px 12px;border-radius:12px;background:#f7f9f6}.portal-info span{display:block;color:#6b7a72;font-size:12px;font-weight:600}.portal-info strong{display:block;margin-top:3px;font-size:14px;text-transform:none}
    .recap-list{display:grid;gap:0}.recap-list>div{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:9px 0;border-top:1px solid #edf1ec}.recap-list>div:first-child{border-top:0}.recap-list span{color:#4b5a53}.recap-list strong{text-align:right;font-variant-numeric:tabular-nums}.recap-note{font-weight:500;white-space:pre-wrap}
    .notif-banner{display:flex;align-items:center;gap:14px;margin:0 0 14px;padding:14px 16px;border-radius:16px;background:#eef4ff;border:1px solid #c8d8f5}.notif-icon{font-size:26px}.notif-banner strong{display:block;font-size:15px}.notif-banner p{margin:3px 0 0;color:#3d4a63;font-size:13px}.notif-actions{display:flex;gap:6px;margin-left:auto;flex-wrap:wrap}@media(max-width:700px){.notif-banner{flex-wrap:wrap}.notif-actions{margin-left:0;width:100%}.notif-actions .btn{flex:1}}
    #print-report{display:none}.month-report{max-width:780px;margin:0 auto;padding:24px;color:#1d2c26;font:13px/1.45 Inter,system-ui,sans-serif;background:#fff}.rp-head{display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:3px solid #8e1b2c;margin-bottom:14px}.rp-head img{width:64px;height:64px}.rp-head p{margin:0;color:#8e1b2c;font-size:11px;font-weight:800;letter-spacing:.08em}.rp-head h1{margin:2px 0;font-size:22px}.rp-head h2{margin:0;font-size:16px;color:#3d4a43}.month-report section{margin:0 0 14px;break-inside:avoid}.month-report h3{margin:0 0 8px;padding-bottom:4px;border-bottom:1px solid #e2e8e1;font-size:14px;color:#8e1b2c;text-transform:uppercase;letter-spacing:.04em}.rp-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:8px}.rp-tile{padding:8px 10px;border:1px solid #e2e8e1;border-radius:10px;background:#f7f9f6}.rp-tile span{display:block;color:#6b7a72;font-size:10px;font-weight:700;text-transform:uppercase}.rp-tile strong{display:block;font-size:18px}.rp-tile small{display:block;color:#6b7a72;font-size:10px}.rp-table{width:100%;border-collapse:collapse;font-size:11px}.rp-table th,.rp-table td{padding:4px 6px;border-bottom:1px solid #e2e8e1;text-align:left}.rp-weeks{display:grid;gap:4px}.rp-week{display:grid;grid-template-columns:120px 1fr 80px;align-items:center;gap:8px;font-size:11px}.rp-bar{height:10px;border-radius:5px;background:#edf1ec;overflow:hidden}.rp-bar i{display:block;height:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}.rp-week strong{text-align:right}.rp-muted{margin:0;color:#6b7a72}.rp-list{margin:0;padding-left:18px}.rp-comment{margin:0;padding:10px 12px;border-left:3px solid #8e1b2c;background:#fbf7f2;white-space:pre-wrap}.rp-foot{margin-top:16px;padding-top:8px;border-top:1px solid #e2e8e1;color:#7d8981;font-size:10px}@media print{@page{size:A4;margin:12mm}body.printing-report>*:not(#print-report){display:none!important}body.printing-report #print-report{display:block!important}body.printing-report{background:#fff!important}.month-report{padding:0;max-width:none}.rp-tile,.rp-head{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
    .doc-group h2{margin:0 0 10px;font-size:17px}.doc-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}.doc-item{display:flex;align-items:center;gap:8px}.doc-open{flex:1;display:flex;align-items:center;gap:12px;min-width:0;padding:10px 12px;border:1px solid #e2e8e1;border-radius:12px;background:#fff;text-align:left;font:inherit;color:#1d2c26;cursor:pointer}.doc-open:hover{border-color:#8e1b2c;background:#fbf7f2}.doc-icon{flex:none;display:grid;place-items:center;width:42px;height:42px;border-radius:10px;background:#8e1b2c;color:#fff;font-size:11px;font-weight:900}.doc-body{flex:1;display:grid;gap:2px;min-width:0}.doc-body strong{font-size:14px}.doc-body small{color:#6b7a72;font-size:12px}.doc-meta b{color:#8e1b2c}.doc-dl{flex:none;color:#8e1b2c;font-weight:800;font-size:13px}
    .avail-card{margin:0 0 10px;padding:14px 16px;border-radius:16px;background:#fff;border:1px solid #e2e8e1}.avail-card.avail-ask{border:2px solid #1f6b45;background:#f3faf5}.avail-head{margin:0;color:#1f6b45;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em}.avail-card h3{margin:6px 0 2px;font-size:18px;font-weight:900}.avail-when{margin:0;color:#5d6b64;font-size:13px}.avail-btn-available.on{background:#2e9e4f;border-color:#2e9e4f;color:#fff}.avail-btn-unavailable.on{background:#c0392b;border-color:#c0392b;color:#fff}.avail-btn-uncertain.on{background:#d9822b;border-color:#d9822b;color:#fff}.avail-comment{box-sizing:border-box;width:100%;min-height:38px;margin-top:8px;border:1px solid #e2e8e1;border-radius:10px;padding:6px 10px;font:inherit;font-size:13px}.avail-chip{margin-left:6px;padding:2px 8px;font-size:11px;vertical-align:1px}.avail-group{margin-top:8px}.avail-group p{margin:3px 0 0;color:#3d4a43}.avail-group em{color:#6b7a72}.avail-unavailable strong{color:#a1281a}.avail-available strong{color:#2a7a41}.avail-uncertain strong{color:#9a5200}.avail-none strong{color:#6b7a72}
    .team-form{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0 12px}.team-form>span:first-child{margin-right:6px;color:#6b7a72;font-size:12px;font-weight:700;text-transform:uppercase}.form-chip{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;color:#fff;font-weight:800;font-size:13px}.form-V{background:#1f8a4c}.form-N{background:#8a8f8c}.form-D{background:#c0392b}.team-stats-tables{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.team-stats-tables h3{margin:6px 0;font-size:14px}@media(max-width:800px){.team-stats-tables{grid-template-columns:1fr}}
    .metric-grid.growth-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.growth-grid .metric-tile strong,.growth-grid .metric-tile small{white-space:nowrap}.growth-grid .metric-tile strong{font-size:clamp(17px,2vw,24px)}@media(max-width:900px){.metric-grid.growth-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.metric-grid.growth-grid{grid-template-columns:1fr}}
    .secure-dialog:has(.quick-form){width:min(760px,94vw)}.quick-form{min-width:0}.quick-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 10px}.quick-list{max-height:60vh;overflow:auto;border-top:1px solid #e2e8e1}.quick-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:8px 2px;border-bottom:1px solid #edf1ec}.quick-name{min-width:140px;font-weight:600}.quick-choices{display:flex;flex-wrap:wrap;gap:4px}.quick-choice{display:inline-block;margin:0;padding:6px 10px;border:1px solid #dde3dc;border-radius:999px;font:inherit;font-size:12px;line-height:1.2;color:#1d2c26;cursor:pointer;background:#fff;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.quick-choice[aria-pressed="true"]{background:#183c32;border-color:#183c32;color:#fff}.quick-choice.q-absent[aria-pressed="true"],.quick-choice.q-injured[aria-pressed="true"]{background:#b3261e;border-color:#b3261e}.quick-choice:focus-visible{outline:2px solid #8e1b2c;outline-offset:1px}.quick-field{display:inline-flex;align-items:center;gap:6px;font-size:13px}.quick-field select,.quick-field input{min-height:34px;width:auto}.quick-field input{width:80px}
    .test-rank{font-weight:700;color:#1d2c26}.test-summary{margin:4px 0 14px}.test-progress{font-weight:700}.test-progress.is-better{color:#2a7a41}.test-progress.is-worse{color:#b3261e}
    .height-curve{margin-top:16px}.height-curve .eyebrow{margin:0 0 6px}.height-legend{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:6px 0 0;font-size:12px;color:#58665d}.height-legend span{display:inline-block;width:18px;height:3px;border-radius:2px;margin-left:8px}.height-legend span:first-child{margin-left:0}.hl-green{background:#3f9a55}.hl-orange{background:#e8892b}.hl-red{background:#c0392b}
    .growth-load-panel tr.growth-load-high td{background:#fdecea}.growth-load-panel .secure-table tbody tr.growth-load-high .sticky-col{background:#fdecea}.growth-load-flag{color:#a32a1d;white-space:nowrap}
    .auto-backups{margin-top:14px;padding-top:12px;border-top:1px solid #edf0ec}.auto-backup-list{list-style:none;margin:0 0 10px;padding:0}.auto-backup-list li{display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid #f1f3f0}.auto-backup-list li span{font-weight:600;min-width:110px}.auto-backup-list li small{color:#7d8981;flex:1}
    .more-rows:not(.is-open) tr.more-row{display:none}.more-toggle{margin-top:10px}
    .prog-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.prog-settings{display:flex;flex-wrap:wrap;gap:10px;margin:6px 0}.prog-settings .secure-field{min-width:170px;flex:1 1 170px}.prog-help{margin:6px 0 0;font-size:12px}.prog-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.prog-group{border-radius:14px;padding:12px;border-top:5px solid;background:#f7f9f6}.prog-group header{display:flex;flex-direction:column;gap:2px}.prog-group header strong{font-size:15px}.prog-group header span{font-size:12px;color:#6b7a72}.prog-distance{margin:6px 0 0;font-size:30px;font-weight:800;line-height:1}.prog-distance-sub{margin:2px 0 6px;font-size:12px;color:#6b7a72}.prog-group ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:3px}.prog-group li{display:flex;justify-content:space-between;gap:8px;font-size:13px}.prog-group li span{color:#6b7a72;font-size:12px}.prog-pyr{width:100%;margin:6px 0;border-collapse:collapse;font-size:13px}.prog-pyr th{text-align:left;font-weight:600;padding:3px 0}.prog-pyr td{padding:3px 0 3px 8px;font-weight:800;white-space:nowrap}.prog-pyr td.secure-muted{font-weight:400;font-size:11px}.prog-g1{border-color:#8e1b2c}.prog-g2{border-color:#1760a8}.prog-g3{border-color:#2a7a41}.prog-g4{border-color:#c9a200}.prog-g5{border-color:#6a1b9a}.prog-g6{border-color:#d35400}.prog-g7{border-color:#008b8b}.prog-tag{display:inline-block;padding:1px 8px;border-radius:999px;color:#fff;font-size:11px;font-weight:800}.prog-tag.prog-g1{background:#8e1b2c}.prog-tag.prog-g2{background:#1760a8}.prog-tag.prog-g3{background:#2a7a41}.prog-tag.prog-g4{background:#c9a200}.prog-tag.prog-g5{background:#6a1b9a}.prog-tag.prog-g6{background:#d35400}.prog-tag.prog-g7{background:#008b8b}.prog-off td{opacity:.5}.prog-check{display:flex;align-items:center;gap:6px;font-weight:600}.prog-missing{margin:12px 0 0;padding:8px 12px;border-radius:10px;background:#fff1dc;color:#6b4300;font-size:13px}.prog-sheet .prog-group{break-inside:avoid}
    .phv-counts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 12px}.phv-count{padding:10px 14px;border-radius:12px;border-left:5px solid}.phv-count span{display:block;font-size:12px;font-weight:600}.phv-count strong{font-size:24px}.phv-count.phv-before{background:#e8f0fa;border-color:#1760a8;color:#0f4a85}.phv-count.phv-after{background:#e6f4ea;border-color:#3f9a55;color:#1f6b45}.phv-count.phv-unknown{background:#f1f3f0;border-color:#a7b0aa;color:#58665d}
    .phv-table .phv-group td{padding:10px 12px;font-size:13px;border-top:2px solid #fff}.phv-table .phv-group span{margin-left:10px;font-size:12px;font-weight:400;opacity:.8}.phv-table tr.phv-group.phv-before td{background:#e8f0fa;color:#0f4a85}.phv-table tr.phv-group.phv-after td{background:#e6f4ea;color:#1f6b45}.phv-table tr.phv-group.phv-unknown td{background:#f1f3f0;color:#58665d}.phv-table tr.phv-before td:first-child{box-shadow:inset 4px 0 0 #1760a8}.phv-table tr.phv-after td:first-child{box-shadow:inset 4px 0 0 #3f9a55}.phv-table tr.phv-unknown td:first-child{box-shadow:inset 4px 0 0 #a7b0aa}.phv-before .phv-offset{color:#1760a8}.phv-after .phv-offset{color:#2f7d45}
    .phv-track{position:relative;width:150px;height:14px;border-radius:7px;background:linear-gradient(90deg,#d6e4f5 50%,#d4ecd9 50%)}.phv-zone{position:absolute;left:33.3%;width:33.4%;top:0;bottom:0;background:#fde3c3;opacity:.7}.phv-peak{position:absolute;left:50%;top:-3px;bottom:-3px;width:2px;background:#17231e}.phv-track i{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#17231e;border:2px solid #fff;box-shadow:0 0 0 1px #17231e}
    .growth-advice{margin:10px 0 0;padding:10px 12px;border-radius:12px;background:#fff1dc;color:#6b4300;font-size:13px}.growth-chip{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700}.growth-red{background:#fde8e6;color:#a32a1d}.growth-orange{background:#fff1dc;color:#9a5a00}.growth-green{background:#e6f4ea;color:#1f6b45}.growth-note{margin:8px 0 0;color:#6b7a72;font-size:12px}
    .season-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px;padding:12px 16px;border-radius:14px;background:#fff6e0;border:1px solid #f0d58a;font-weight:600}.season-banner.is-current{background:#f7f9f6;border-color:#e2e8e1;font-weight:700;color:#183c32}.season-picker{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600}.season-picker select{min-height:32px;border-radius:8px;border:1px solid #cfd8ce;padding:0 8px;font:inherit;font-weight:700;background:#fff}.season-players{margin:10px 0;padding:10px 12px;border:1px solid #e2e8e1;border-radius:12px;max-height:280px;overflow:auto}.season-players legend{font-weight:700;padding:0 4px}.season-player{display:flex;align-items:center;gap:8px;padding:5px 0;font-size:14px}.offline-banner{margin:0 0 14px;padding:12px 16px;border-radius:14px;background:#eef4ff;border:1px solid #c8d8f5;font-weight:600}
    #portal-app :is([data-action="new-measurement"],[data-action="new-test-value"],[data-action="delete-test-value"],[data-action="new-fms"],[data-action="delete-fms"],[data-action="new-skinfold"],[data-action="delete-skinfold"],[data-action="new-injury"],[data-action="edit-injury"],[data-action="delete-injury"],[data-action="edit-player-profile"]),#portal-app .test-others{display:none!important}
    .chart-average{display:flex;flex-direction:column;align-items:flex-end;padding:8px 14px;border-radius:12px;background:#f3f5f2;border:1px dashed #17231e}.chart-average em{font-style:normal;font-size:11px;color:#5d6b63}.chart-average span{font-size:11px;color:#58665d;text-transform:uppercase;letter-spacing:.04em}.chart-average strong{font-size:22px;font-weight:800;color:#17231e}
    .secure-nav{overflow-x:auto;scrollbar-width:none}.secure-nav::-webkit-scrollbar{display:none}@media(max-width:1180px){.secure-nav{padding:0 10px}.secure-nav button{padding:14px 8px;font-size:13.5px}}.secure-nav button{white-space:nowrap}.nav-more{display:flex}.nav-more-toggle{display:flex;align-items:center;gap:4px}.nav-more-menu{position:fixed;z-index:60;min-width:220px;padding:6px;background:#fff;border:1px solid #e2e8e1;border-radius:12px;box-shadow:0 10px 30px rgba(29,44,38,.16);display:flex;flex-direction:column}.nav-more-menu[hidden]{display:none}.nav-more-menu button{text-align:left;border-radius:8px;border-bottom:0!important;padding:11px 12px!important}.nav-more-menu button.active,.nav-more-menu button:hover{background:#f6f1f2}
    .eyebrow.page-label{display:none}.secure-panel .eyebrow{color:#9aa59f;font-weight:600}
    .help-tip{margin:6px 0 0;font-size:12.5px;color:#58665d}.help-tip>summary{display:inline-block;cursor:pointer;color:#7d8981;font-size:12px;list-style:none;user-select:none}.help-tip>summary::-webkit-details-marker{display:none}.help-tip>summary:hover{color:#1d2c26}.help-tip[open]>summary{margin-bottom:6px}.help-tip>p,.help-tip>div{margin:0;padding:10px 12px;background:#f6f8f5;border-radius:10px;font-size:12.5px;line-height:1.5;color:#45524b}
    .season-banner.is-current{background:transparent;border:0;box-shadow:none;padding:0 2px;margin:0 0 8px;justify-content:flex-end;gap:10px;font-size:12px;color:#7d8981}.season-banner.is-current>span{display:none}.season-banner.is-current select{font-size:12px;padding:5px 8px}
    .tone-legend{opacity:.8;font-size:11px}.profile-stats .secure-stat>strong>.tone-badge:first-child{font-size:22px;font-weight:800;padding:3px 10px;border-radius:10px}.profile-stats .secure-stat>strong small{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:6px;font-weight:500}
    .report-presets{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}.report-preset{cursor:pointer;border:1px solid #d7dfd8;font:inherit;font-size:12px}
    .id-title{align-items:flex-start}.id-card{display:flex;gap:18px;align-items:flex-start;min-width:0}.id-photo{position:relative;flex:none;width:104px;height:130px;border-radius:14px;overflow:hidden;background:linear-gradient(160deg,#1d2c26,#3c5a4c);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(29,44,38,.15)}.id-photo img{width:100%;height:100%;object-fit:cover;display:block}.id-initials{color:#fff;font-size:34px;font-weight:700;letter-spacing:1px}.id-photo-btn,.id-photo-del{position:absolute;bottom:6px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(255,255,255,.92);display:flex;align-items:center;justify-content:center;font-size:15px;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.2)}.id-photo-btn{right:6px}.id-photo-del{left:6px;font-size:12px;color:#b42318}.id-info h1{margin:2px 0 10px}.id-facts{display:flex;flex-wrap:wrap;gap:8px 22px}.id-facts div{display:flex;flex-direction:column}.id-facts small{color:#58665d;font-size:11px;text-transform:uppercase;letter-spacing:.04em}.id-facts strong{font-size:15px}.id-summary{margin:10px 0 0;font-size:12px}@media (max-width:560px){.id-photo{width:84px;height:105px}.id-card{gap:12px}.id-facts{gap:6px 16px}}
    .profile-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:18px 0 4px}.profile-tabs button{border:1px solid #d7dfd8;background:#fff;color:#1d2c26;border-radius:999px;padding:7px 14px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}.profile-tabs button.active{background:#1d2c26;border-color:#1d2c26;color:#fff}.profile-tab-body>.secure-panel:first-child{margin-top:12px}
    .item-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.item-row{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid #e2e8e1;border-radius:10px;background:#fbfcfa}.item-dot{flex:none;width:12px;height:12px;border-radius:50%;margin-top:4px}.item-note{margin:12px 0 0;padding:10px 12px;border-left:3px solid #c9a227;background:#fdf8e8;border-radius:6px}.item-title{margin:18px 0 8px;font-size:14px}
    .profile-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:0 24px}.profile-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #edf1ec}.profile-row span{color:#58665d}.profile-row strong{text-align:right;font-weight:600}.profile-wide{grid-column:1/-1}
    .rate-bar{width:120px;height:8px;border-radius:4px;background:#e8ede7;overflow:hidden}.rate-bar i{display:block;height:100%;background:#2fa84f}
    .full-sheet{max-width:900px;margin:0 auto;padding:16px;background:#fff;color:#1d2c26;font:12px/1.45 Inter,system-ui,sans-serif}.full-sheet .print-part{margin:22px 0 6px;padding-bottom:4px;border-bottom:2px solid #1d2c26;font-size:16px;break-after:avoid}.full-sheet .secure-panel{break-inside:avoid;box-shadow:none;border:1px solid #e2e8e1}.full-sheet button,.full-sheet .profile-tabs{display:none!important}
    .test-others{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px}.test-cats{margin:0 0 12px}.test-table td,.test-table th{text-align:center;white-space:nowrap}.test-table td:first-child,.test-table th:first-child{text-align:left}.test-mean td{background:#f7f9f6}.test-rows{display:grid;gap:10px}.test-row{padding:12px 14px;border:1px solid #e2e8e1;border-radius:14px;background:#fff}.test-row-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.test-last{color:#1d2c26}.test-history{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.test-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:999px;background:#f7f9f6;border:1px solid #e2e8e1;font-size:12px}.test-chip small{color:#6b7a72}.test-chip button{border:0;background:none;color:#a32a1d;cursor:pointer;font-size:12px;padding:0 2px}.test-sub-title{margin-bottom:8px}.test-sub-title h3{margin:0}.test-manage-cat{margin:14px 0 6px;font-size:14px}.test-entry-input{width:110px}.radar-layout{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;align-items:start}.radar-svg{width:100%;max-width:520px;display:block;margin:0 auto}.radar-legend{display:flex;justify-content:center;gap:16px;font-size:12px;color:#6b7a72}.radar-legend span{display:inline-flex;align-items:center;gap:6px}.radar-key{display:inline-block;width:18px;height:10px;border-radius:3px;background:#8e1b2c55;border:2px solid #8e1b2c}.radar-key-team{background:none;border:2px dashed #6b7a72}.radar-picker{min-width:180px}.injury-splits{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:4px 0 12px}.injury-split h3{margin:0 0 6px;font-size:13px;color:#6b7a72;text-transform:uppercase}.injury-bar{display:grid;grid-template-columns:120px 1fr 28px;align-items:center;gap:8px;margin:4px 0;font-size:13px}.injury-bar i{display:block;height:10px;border-radius:6px;background:#8e1b2c}.injury-bar strong{text-align:right}.injury-details summary{cursor:pointer;font-weight:700;margin:6px 0}@media(max-width:760px){.radar-layout{grid-template-columns:1fr}.test-row-head{flex-direction:column}}
    .equity-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:4px 0 12px}.equity-summary>div{padding:10px 12px;border-radius:12px;background:#f7f9f6;border:1px solid #e2e8e1}.equity-summary span{display:block;color:#6b7a72;font-size:11px;font-weight:700;text-transform:uppercase}.equity-summary strong{font-size:20px}.equity-alerts{margin-bottom:12px}.equity-bar{position:relative;min-width:120px;height:22px;border-radius:999px;background:#edf1ec;overflow:hidden}.equity-bar i{position:absolute;inset:0 auto 0 0;background:#3f9a55;border-radius:999px}.equity-low .equity-bar i{background:#e08a2c}.equity-bar span{position:relative;display:block;padding:0 8px;line-height:22px;font-size:12px;font-weight:800}.equity-low td{background:#fffaf0}.equity-recent{white-space:nowrap}.equity-dot{margin-right:3px;padding:2px 6px;font-size:11px}@media(max-width:700px){.equity-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .watch-panel{border-top:4px solid #c0392b}.watch-count{display:inline-grid;place-items:center;min-width:26px;height:26px;margin-left:6px;padding:0 8px;border-radius:999px;background:#c0392b;color:#fff;font-size:14px;vertical-align:3px}.watch-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}.watch-row{display:grid;grid-template-columns:auto minmax(140px,200px) 1fr;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;background:#fff7f5;border:1px solid #f3d6cf}.watch-row.watch-medium{background:#fffaf0;border-color:#f2e2b8}.watch-dot{width:12px;height:12px;border-radius:50%;background:#c0392b;box-shadow:0 0 0 4px #c0392b22}.watch-medium .watch-dot{background:#e08a2c;box-shadow:0 0 0 4px #e08a2c22}.watch-name{display:grid}.watch-name small{color:#6b7a72;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.watch-signals{display:flex;flex-wrap:wrap;gap:6px}.watch-chip{padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}.watch-chip-high{background:#f8d7d0;color:#a1281a}.watch-chip-medium{background:#fde9c8;color:#8a5200}.watch-ok{margin:0;padding:12px;border-radius:12px;background:#e6f2e8;color:#2a7a41;font-weight:700}.watch-help{margin:10px 0 0;font-size:12px}.watch-panel:has(.watch-ok){border-top-color:#2e9e4f}@media(max-width:700px){.watch-row{grid-template-columns:auto 1fr}.watch-signals{grid-column:1/-1}}
    .last-match.last-session{border-left-color:#183c32}.last-session-title{margin:10px 0 6px;font-size:20px;font-weight:900}.last-session-facts{display:flex;flex-wrap:wrap;gap:6px 14px;margin:0 0 12px;padding:0;list-style:none;color:#3d4a43;font-size:14px;font-weight:600}.last-session-facts li{display:flex;align-items:center;gap:6px}.last-session-attendance{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}.last-session-attendance .att-chip strong{font-size:15px}.att-u15{background:#eef0dc;color:#5d6b2a}
    .session-hero{position:relative;display:block;margin:0 0 12px;padding:18px;border-radius:18px;background:linear-gradient(135deg,#1f6b45 0%,#0f3f28 100%);color:#fff;cursor:pointer;box-shadow:0 10px 24px #1f6b4555;overflow:hidden;animation:session-glow 2.2s ease-in-out infinite}.session-hero::after{content:"";position:absolute;right:-40px;top:-40px;width:160px;height:160px;border-radius:50%;background:#ffffff14;pointer-events:none}.session-hero h3{position:relative;margin:10px 0 2px;font-size:22px;font-weight:900}.session-hero .convoc-hero-new{background:#ffd23f;color:#0f3f28}.session-hero-details{position:relative;margin:0 0 8px;font-size:13px;opacity:.9;white-space:pre-wrap}.session-hero-ask{position:relative;margin:4px 0 0;font-size:15px;font-weight:900}.session-hero .rsvp-group{position:relative}.session-hero .rsvp{background:#fff;border-color:#fff;color:#0f3f28;font-weight:800;min-height:42px;padding:0 18px}.session-hero .rsvp:hover{background:#ffd23f;border-color:#ffd23f}.session-hero .q-group{position:relative}.session-hero:focus-visible{outline:3px solid #ffd23f;outline-offset:3px}@keyframes session-glow{50%{box-shadow:0 10px 30px #1f6b4590,0 0 0 4px #ffd23f66}}@media(prefers-reduced-motion:reduce){.session-hero{animation:none}}
    .portal-session.ps-new{border:2px solid #8e1b2c;background:#fff8f8;box-shadow:0 6px 18px #8e1b2c26;animation:ps-new-glow 2.2s ease-in-out infinite}.ps-new-badge{display:inline-block;margin:0 0 6px;padding:4px 10px;border-radius:999px;background:#8e1b2c;color:#fff;font-size:12px;font-weight:800}@keyframes ps-new-glow{50%{box-shadow:0 6px 22px #8e1b2c55,0 0 0 3px #8e1b2c22}}@media(prefers-reduced-motion:reduce){.portal-session.ps-new{animation:none}}
    .convoc-hero.is-u15{background:linear-gradient(135deg,#1f4f9a 0%,#0d2a5c 100%);box-shadow:0 10px 24px #1f4f9a55}.convoc-hero.is-u15 .convoc-hero-status{color:#0d2a5c}.convoc-hero.is-u15 .convoc-hero-new{background:#ffd23f;color:#0d2a5c}.convoc-hero.is-u15.is-new{animation:convoc-glow-u15 2s ease-in-out infinite}@keyframes convoc-glow-u15{50%{box-shadow:0 10px 30px #1f4f9a90,0 0 0 4px #ffd23f80}}.convoc-u15-banner{position:relative;display:inline-block;margin:10px 0 0;padding:6px 12px;border-radius:10px;background:#ffd23f;color:#0d2a5c;font-weight:900;font-size:14px;text-transform:uppercase;letter-spacing:.03em}.u15-hero{margin:0 0 12px;padding:20px;border-radius:18px;background:linear-gradient(135deg,#1f4f9a 0%,#0d2a5c 100%);color:#fff}.u15-hero-kicker{margin:0;font-size:12px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#ffd23f}.u15-hero h2{margin:8px 0 4px;font-size:24px;font-weight:900}.u15-hero-match{margin:0;font-size:16px;font-weight:700;opacity:.9}.u15-hero p{margin:6px 0 0}.u15-panel{border-left:5px solid #1f4f9a}.u15-fieldset{margin:12px 0;padding:12px 14px;border:2px solid #1f4f9a;border-radius:14px;background:#f2f6fd}.u15-fieldset legend{padding:0 6px;color:#0d2a5c;font-weight:900}.u15-fieldset legend span{color:#5d6b84;font-size:12px;font-weight:600}.u15-summary{margin:4px 0 0;padding:6px 10px;border-radius:8px;background:#f2f6fd;color:#0d2a5c;font-size:13px}
    .last-match{display:block;padding:16px 18px;border-radius:18px;background:#fff;border:1px solid #e2e8e1;border-left:6px solid #9aa59f;cursor:pointer;transition:transform .15s,box-shadow .15s}.last-match:hover{transform:translateY(-2px);box-shadow:0 8px 20px #1d2c2614}.last-match:focus-visible{outline:3px solid #8e1b2c55;outline-offset:3px}.last-match-V{border-left-color:#2e9e4f}.last-match-N{border-left-color:#e0a82e}.last-match-D{border-left-color:#c0392b}.last-match-head{display:flex;align-items:center;justify-content:space-between;gap:10px;color:#6b7a72;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase}.last-match-score{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;margin:12px 0}.last-match-score span{font-size:16px;font-weight:800}.last-match-score span:last-child{text-align:right}.last-match-score strong{padding:6px 16px;border-radius:12px;background:#1d2c26;color:#fff;font-size:26px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}.last-match-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;color:#5d6b64;font-size:13px}.last-match-open{color:#8e1b2c;font-weight:800}.home-highlights{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-bottom:18px}.home-highlights .convoc-hero{margin:0}.home-title{margin-bottom:6px}.session-month-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid #edf1ec}.session-month-nav>div{display:grid;justify-items:center;text-align:center}.session-month-nav strong{font-size:16px}.session-month-nav span{font-size:12px}
    .msg-layout{display:grid;grid-template-columns:minmax(220px,320px) minmax(0,1fr);gap:12px;min-height:420px}.msg-list,.msg-main{background:#fff;border:1px solid #e2e8e1;border-radius:16px;overflow:hidden}.msg-list{display:flex;flex-direction:column;max-height:70vh;overflow:auto}.msg-item{display:flex;align-items:center;gap:10px;width:100%;padding:12px;border:0;border-bottom:1px solid #edf1ec;background:#fff;text-align:left;font:inherit;color:#1d2c26;cursor:pointer}.msg-item:hover{background:#f7f9f6}.msg-item.active{background:#fbeff0}.msg-item.unread strong{font-weight:900}.msg-avatar{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#8e1b2c;color:#fff;font-size:13px;font-weight:800}.msg-item-body{flex:1;min-width:0;display:grid;gap:2px}.msg-item-top{display:flex;justify-content:space-between;gap:8px}.msg-item-top strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.msg-item-top small{flex:none;color:#7d8981;font-size:11px}.msg-item-last{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#6b7a72;font-size:13px}.msg-main{display:flex;flex-direction:column;max-height:70vh}.msg-placeholder{display:grid;place-items:center;flex:1;padding:30px;color:#7d8981;text-align:center}.msg-thread-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #edf1ec}.msg-thread-head div{display:grid;min-width:0}.msg-thread-head small{color:#6b7a72;font-size:12px}.msg-back{display:none}.msg-thread{flex:1;overflow:auto;padding:14px;background:#f7f9f6;display:flex;flex-direction:column;gap:6px;min-height:240px}.msg-day{align-self:center;margin:8px 0 4px;padding:3px 10px;border-radius:999px;background:#e9eee8;color:#5d6b64;font-size:11px;font-weight:700;text-transform:capitalize}.msg-bubble{align-self:flex-start;max-width:78%;padding:8px 12px;border-radius:16px 16px 16px 4px;background:#fff;border:1px solid #e2e8e1}.msg-bubble.mine{align-self:flex-end;border-radius:16px 16px 4px 16px;background:#8e1b2c;border-color:#8e1b2c;color:#fff}.msg-bubble p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}.msg-sender{display:block;margin-bottom:2px;color:#8e1b2c;font-size:12px;font-weight:800}.msg-bubble time{display:block;margin-top:3px;font-size:10px;opacity:.7;text-align:right}.msg-composer{display:flex;gap:8px;padding:10px;border-top:1px solid #edf1ec;background:#fff}.msg-composer textarea{flex:1;box-sizing:border-box;min-height:44px;max-height:140px;border:1px solid #e2e8e1;border-radius:12px;padding:10px;font:inherit;resize:vertical}.msg-empty{padding:20px;text-align:center}.msg-new-form .msg-search{box-sizing:border-box;width:100%;min-height:40px;margin:4px 0 8px;border:1px solid #e2e8e1;border-radius:10px;padding:8px 10px;font:inherit}.msg-contacts{display:grid;gap:12px;max-height:38vh;overflow:auto;margin-bottom:10px}.msg-contact-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}.msg-contact{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #e2e8e1;border-radius:10px;margin-bottom:4px;font-size:14px;cursor:pointer}.msg-contact:has(input:checked){border-color:#8e1b2c;background:#fbeff0}@media(max-width:760px){.msg-layout{grid-template-columns:1fr}.msg-layout.has-active .msg-list{display:none}.msg-layout:not(.has-active) .msg-main{display:none}.msg-back{display:inline-flex}.msg-list,.msg-main{max-height:none}.msg-thread{max-height:60vh}}
    .convoc-section h2{display:flex;align-items:center;gap:8px}.convoc-hero{position:relative;display:block;margin:0 0 12px;padding:18px 18px 16px;border-radius:18px;background:linear-gradient(135deg,#8e1b2c 0%,#5f0f1d 100%);color:#fff;cursor:pointer;box-shadow:0 10px 24px #8e1b2c40;overflow:hidden;transition:transform .15s}.convoc-hero::after{content:"";position:absolute;right:-40px;top:-40px;width:160px;height:160px;border-radius:50%;background:#ffffff14}.convoc-hero:hover{transform:translateY(-2px)}.convoc-hero:focus-visible{outline:3px solid #f4c542;outline-offset:3px}.convoc-hero.is-not-called{background:#fff;color:#1d2c26;border:2px solid #8e1b2c;box-shadow:none}.convoc-hero.is-not-called::after{background:#8e1b2c0d}.convoc-hero-top{display:flex;align-items:center;justify-content:space-between;gap:10px}.convoc-hero-kicker{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;opacity:.9}.convoc-hero-new{padding:3px 10px;border-radius:999px;background:#f4c542;color:#5f0f1d;font-size:11px;font-weight:900;text-transform:uppercase;animation:convoc-pulse 1.6s ease-in-out infinite}.convoc-hero h3{position:relative;margin:10px 0 2px;font-size:22px;font-weight:900;line-height:1.15}.convoc-hero-label{margin:0;opacity:.8;font-size:13px;font-weight:600}.convoc-hero-facts{position:relative;display:flex;flex-wrap:wrap;gap:6px 14px;margin:12px 0 14px;padding:0;list-style:none;font-size:14px;font-weight:600}.convoc-hero-facts li{display:flex;align-items:center;gap:6px}.convoc-hero-bottom{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.convoc-hero-status{padding:6px 14px;border-radius:999px;background:#fff;color:#2a7a41;font-weight:900;font-size:14px}.convoc-hero.is-not-called .convoc-hero-status{background:#edf0ed;color:#5d6b64}.convoc-hero-open{font-weight:800;font-size:13px}.convoc-hero.is-new{animation:convoc-glow 2s ease-in-out infinite}@keyframes convoc-pulse{50%{transform:scale(1.08)}}@keyframes convoc-glow{50%{box-shadow:0 10px 30px #8e1b2c80,0 0 0 4px #f4c54266}}@media(prefers-reduced-motion:reduce){.convoc-hero-new,.convoc-hero.is-new{animation:none}}.history-toggle{display:flex;justify-content:center}.history-button{min-width:240px;justify-content:center}.history-button span{display:inline-grid;place-items:center;min-width:22px;height:22px;margin-left:6px;padding:0 6px;border-radius:999px;background:#8e1b2c;color:#fff;font-size:11px}
    .session-details,.ps-details{white-space:pre-wrap}.session-details{margin:8px 0;padding:10px 12px;border-left:3px solid #8e1b2c;border-radius:8px;background:#fbf7f2;color:#3d4a43}.ps-details{margin:4px 0 0;color:#5d6b64;font-size:12px}.portal-details{margin-top:12px;padding:10px 12px;border-radius:12px;background:#fbf7f2}.portal-details span{display:block;color:#6b7a72;font-size:12px;font-weight:600}.portal-details p{margin:4px 0 0;white-space:pre-wrap}.convoc-state{display:inline-block;margin-top:6px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}.convoc-sent{background:#d9efdc;color:#2a7a41}.convoc-draft{background:#fcf1bf;color:#7f6400}.convoc-infos{margin:0 0 6px;font-weight:600}.convoc-group{margin-top:10px}.convoc-group p{margin:4px 0 0;color:#3d4a43}.convoc-group ul{margin:6px 0 0;padding-left:18px;columns:2;column-gap:24px}.convoc-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:14px 0 8px}.convoc-head #convoc-count{color:#6b7a72;font-size:13px}.convoc-head .secure-actions{margin-left:auto}.convoc-players{display:grid;gap:4px;max-height:42vh;overflow:auto;padding-right:4px}.convoc-player{display:grid;gap:5px;padding:8px 0;border-bottom:1px solid #edf1ec}.convoc-player>span{font-weight:600;font-size:14px}.convoc-choice{display:flex;flex-wrap:wrap;gap:4px}.convoc-opt{position:relative}.convoc-opt input{position:absolute;opacity:0;inset:0}.convoc-opt span{display:inline-block;padding:5px 10px;border:1px solid #e2e8e1;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;background:#fff}.convoc-opt input:focus-visible+span{outline:3px solid #8e1b2c55}.convoc-convoque input:checked+span{background:#2e9e4f;border-color:#2e9e4f;color:#fff}.convoc-non_convoque input:checked+span{background:#6b7a72;border-color:#6b7a72;color:#fff}.convoc-u15_d2 input:checked+span,.convoc-u15_r1 input:checked+span{background:#5d6b2a;border-color:#5d6b2a;color:#fff}.convoc-new{border-color:#8e1b2c!important;box-shadow:0 0 0 2px #8e1b2c33}.convoc-badge{display:inline-block;margin-left:4px;padding:2px 8px;border-radius:999px;background:#8e1b2c;color:#fff;font-size:11px;font-weight:700}.convoc-message{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0;font-size:15px;font-weight:600}.convoc-status-convoque{border-left:4px solid #2e9e4f}.convoc-status-non_convoque{border-left:4px solid #9aa59f}.convoc-status-u15_d2,.convoc-status-u15_r1{border-left:4px solid #5d6b2a}@media(max-width:700px){.convoc-group ul{columns:1}}
    .question-cards{display:grid;gap:10px}.question-card{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:start;padding:14px;border:1px solid #e2e8e1;border-radius:14px;background:#fff}.question-order{display:grid;justify-items:center;gap:4px}.question-order span{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#f3f5ef;font-weight:800}.question-order .btn{min-width:30px;padding:0 6px}.question-body h3{margin:2px 0 4px;font-size:16px}.question-body>p{margin:0 0 8px}.question-meta{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.question-protected{background:#fcf1bf;color:#7f6400}.answers-preview{display:grid;gap:4px;margin:6px 0 0;padding:0;list-style:none}.answers-preview li{display:flex;align-items:center;gap:8px;font-size:13px}.answers-preview .scale-dot{width:22px;height:22px;font-size:11px}.answers-preview small{color:#6b7a72}.answers-chips{display:flex;flex-wrap:wrap;gap:6px}.answers-chips span{padding:4px 10px;border:1px solid #e2e8e1;border-radius:999px;font-size:12px}.answers-free{margin:4px 0 0}.question-actions{flex-direction:column;align-items:stretch}.questions-banner{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:0 0 14px;padding:14px 16px;border-radius:14px;background:#fff6d6;border:1px solid #f0d77b}.questions-banner span{display:block;margin-top:3px;color:#6b5a1a;font-size:13px}.questions-uptodate{margin:0 0 14px}.retired-questions{margin-top:12px;font-size:13px}.retired-questions summary{cursor:pointer;font-weight:700;color:#4b5a53}.retired-question{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid #edf1ec}.answer-labels-field{grid-column:1/-1;margin-top:6px}.answer-labels-field>p{margin:2px 0 8px;font-size:12px}.answer-labels{display:grid;gap:6px}.answer-label-row{display:grid;grid-template-columns:32px minmax(0,1.3fr) minmax(0,1fr);gap:8px;align-items:center}.answer-label-row input{box-sizing:border-box;width:100%;min-height:38px;border:1px solid #e2e8e1;border-radius:10px;padding:6px 10px;font:inherit}@media(max-width:700px){.question-card{grid-template-columns:auto minmax(0,1fr)}.question-actions{grid-column:1/-1;flex-direction:row}.questions-banner{flex-direction:column;align-items:stretch}.answer-label-row{grid-template-columns:32px minmax(0,1fr)}.answer-label-row input[data-answer-detail]{grid-column:2}}
    .acwr-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:6px;margin:4px 0 14px}.acwr-count{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;font-weight:600}.acwr-count strong{font-size:20px;line-height:1}.acwr-count span{font-size:12px}.acwr-cell{display:flex;align-items:center;gap:8px}.acwr-gauge{position:relative;flex:none;width:90px;height:8px;border-radius:999px;background:linear-gradient(90deg,#3b82c4 0 40%,#3f9a55 40% 65%,#e08a2c 65% 75%,#c0392b 75% 100%);opacity:.85}.acwr-gauge i{position:absolute;top:50%;width:12px;height:12px;border:2px solid #fff;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 0 1px #1d2c26}.load-risk{color:#fff;background:#c0392b}.load-warning{margin-top:3px;color:#a1570d;font-size:11px;font-weight:600;white-space:nowrap}.acwr-help{margin-top:14px;padding:10px 14px;border-radius:12px;background:#f7f9f6;font-size:13px}.acwr-help summary{cursor:pointer;font-weight:700}.acwr-help p{margin:8px 0 0;color:#4b5a53}
    .weekly-load-table th,.weekly-load-table td{text-align:center;white-space:nowrap}.weekly-load-table th:first-child,.weekly-load-table td:first-child{text-align:left}.weekly-load-table .weekly-average td{background:#f3f6f1;border-bottom:2px solid #dfe6dd}.weekly-load-table .weekly-average .sticky-col{background:#f3f6f1}
    ${SCALE_CSS}.portal-questionnaire .pq-question{margin:18px 0 0;padding:0;border:0}.portal-questionnaire legend{margin-bottom:8px;font-size:14px;font-weight:700}.pq-scale{display:flex;flex-wrap:wrap;gap:6px}.pq-scale label{position:relative}.pq-scale input{position:absolute;opacity:0;inset:0}
    .pq-scale span{display:grid;place-items:center;min-width:40px;height:40px;border:1px solid #e2e8e1;border-radius:10px;background:#fff;font-weight:700;cursor:pointer}.pq-scale input:checked+span{background:#8e1b2c;border-color:#8e1b2c;color:#fff}.pq-scale input:focus-visible+span{box-shadow:0 0 0 3px #8e1b2c33}
    .pq-labels{display:flex;justify-content:space-between;margin-top:4px;color:#6b7a72;font-size:11px}.portal-questionnaire select,.portal-questionnaire textarea,.portal-questionnaire input[type="number"]{box-sizing:border-box;width:100%;min-height:40px;border:1px solid #e2e8e1;border-radius:10px;padding:8px 10px;font:inherit}
    .session-where{color:#8e1b2c!important;font-weight:600}
    .accounts-panel .pending-count{display:inline-block;margin-left:8px;padding:3px 10px;border-radius:999px;background:#fcf1bf;color:#7f6400;font-size:12px;font-weight:700;vertical-align:middle}.account-pending td{background:#fffaf0}
    .account-status{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}.status-pending{background:#fcf1bf;color:#7f6400}.status-approved{background:#d9efdc;color:#2a7a41}.status-rejected{background:#edf0ed;color:#6b7a72}
    .account-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;max-height:320px;overflow:auto}.account-choice{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #e2e8e1;border-radius:10px;font-size:13px;cursor:pointer}.account-choice:has(input:checked){border-color:#8e1b2c;background:#fbeff0}
    @media(max-width:700px){.portal-info{grid-template-columns:1fr}.portal-session{gap:10px;padding:12px}.ps-date{width:50px}.ps-date strong{font-size:20px}.account-choices{grid-template-columns:1fr}}
    .secure-table .sticky-col{position:sticky;left:0;z-index:2;background:#fff;box-shadow:1px 0 0 #edf0ec}.secure-table tbody tr:nth-child(even) .sticky-col{background:#fbfcf9}.secure-table th.sticky-col{z-index:3;background:#f7f8f4}.secure-table .ms-played .sticky-col{background:inherit}
    .account-banner{display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:12px 14px;border-radius:12px;background:#fdf3d6;border-left:4px solid #e8b42b}.account-banner p{flex:1;margin:0;display:grid;gap:2px}.account-banner p strong{font-size:14px}.account-banner p span{color:#6b6440;font-size:12px}.account-banner-dot{display:grid;place-items:center;min-width:30px;height:30px;border-radius:999px;background:#8e1b2c;color:#fff;font-weight:800;font-size:13px}
    .access-tag{display:inline-block;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap}.access-admin{background:#f6e3e6;color:#8e1b2c}.access-staff{background:#e7eef7;color:#2d5a8c}.access-choice span{display:grid;gap:3px}.access-choice small{color:#6b7a72;font-size:12px;line-height:1.4;font-weight:400}
    #secure-admin.read-only .secure-header-actions::before{content:"Lecture seule";padding:4px 10px;border-radius:999px;background:#e7eef7;color:#2d5a8c;font-size:11px;font-weight:700;align-self:center}
    .nav-count{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:5px;padding:0 5px;border-radius:999px;background:#8e1b2c;color:#fff;font-size:10px;font-weight:800;vertical-align:1px}.account-delete{color:#a84433!important}
    .metric-chart-toolbar{display:flex;align-items:center;gap:8px;margin:14px 0 4px;font-size:12px;color:#58665d}.metric-chart-toolbar select{min-height:34px;border:1px solid #e2e8e1;background:#fff;padding:0 10px;font:inherit;font-size:12px;font-weight:600}.metric-chart-single{max-width:560px}
    .portal-match .match-columns{margin-top:0}.player-match-row{cursor:pointer}
    @media(max-width:700px){.account-banner{flex-wrap:wrap}.account-banner .btn{width:100%}}
    .shortage-box{margin-top:12px;padding:12px 14px;border-radius:12px;background:#fdf0d5;border-left:4px solid #e8892b}.shortage-none{background:#e6f0e5;border-left-color:#3f9a55}.shortage-box p{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin:0 0 8px}.shortage-box p strong{font-size:14px}.shortage-box p span{color:#6b7a72;font-size:12px}.shortage-box>div{display:flex;flex-wrap:wrap;gap:6px}
.playtime-lines{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:8px 0 0;font-size:12px;color:#58665d}.playtime-lines span{display:inline-block;width:22px;height:0;border-top:2px dashed #17231e}.playtime-lines .pl-reference{border-top:2px dotted #e8892b;margin-left:12px}
    .playtime-scope{margin:0 0 10px}.playtime-scope select{min-width:260px}.playtime-table .pt-rank{display:inline-block;min-width:22px;color:#7d8981;font-weight:700;font-size:12px}.playtime-table .pt-cell{text-align:center}.playtime-table td.pt-cell strong{display:block;font-size:14px}.playtime-table td.pt-cell small,.playtime-table .pt-total small{display:block;color:#7d8981;font-size:11px}.playtime-table .pt-empty{color:#c3cac5}.playtime-table .pt-total{min-width:190px}.pt-total-bar{position:relative;height:22px;border-radius:6px;background:#f0f3ef;overflow:hidden}.pt-total-bar i{position:absolute;inset:0 auto 0 0;background:#8e1b2c33;border-radius:6px}.pt-total-bar strong{position:relative;display:block;padding:2px 8px;font-size:13px;line-height:18px}.playtime-table tfoot td{border-top:2px solid #dfe5de;background:#f7f8f4;font-weight:600}.playtime-table tfoot td.pt-cell strong{font-size:13px}
    .shortage-chip{display:inline-flex;align-items:baseline;gap:6px;padding:5px 10px;border-radius:999px;background:#fff;font-size:13px;font-variant-numeric:tabular-nums}.shortage-chip em{font-style:normal;color:#a1281a;font-size:12px;font-weight:700}
    .pitch-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}.pitch-toolbar label{display:flex;align-items:center;gap:8px;font-weight:600;font-size:13px}.pitch-toolbar select{min-height:36px;border:1px solid #e2e8e1;border-radius:8px;padding:0 10px;font:inherit;font-weight:700}
    .pitch{position:relative;width:100%;max-width:520px;aspect-ratio:4/5;margin:0 auto 12px;border-radius:14px;overflow:hidden;background:repeating-linear-gradient(180deg,#3c9a4b 0 10%,#36904a 10% 20%);box-shadow:inset 0 0 0 3px #ffffffb3}
    .pitch::before{content:'';position:absolute;left:3px;right:3px;top:50%;border-top:2px solid #ffffffb3}
    .pitch-circle{position:absolute;left:50%;top:50%;width:26%;aspect-ratio:1;border:2px solid #ffffffb3;border-radius:50%;transform:translate(-50%,-50%)}
    .pitch-box{position:absolute;left:24%;right:24%;height:15%;border:2px solid #ffffffb3}.pitch-box-top{top:-2px}.pitch-box-bottom{bottom:-2px}
    .pitch-slot{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;width:84px;border:0;background:none;padding:0;color:#fff;cursor:pointer;font:inherit}.pitch-slot:disabled{cursor:default}
    .pitch-avatar{display:grid;place-items:center;width:44px;height:44px;border:3px solid #c8102e;border-radius:12px;background:#8e1b2c;color:#fff;font-weight:800;font-size:15px;letter-spacing:.02em;box-shadow:0 2px 6px #0004;transition:transform .15s}.pitch-slot:not(:disabled):hover .pitch-avatar,.pitch-slot:focus-visible .pitch-avatar{transform:scale(1.08)}
    .pitch-empty .pitch-avatar{border-style:dashed;border-color:#fff;background:#ffffff33;font-size:22px;font-weight:600}
    .pitch-name{max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:800;text-transform:uppercase;text-shadow:0 1px 3px #000a}.pitch-meta{font-size:10px;font-weight:600;text-shadow:0 1px 3px #000a;white-space:nowrap}
    .pitch-formation{position:absolute;left:10px;bottom:8px;color:#fff;font-size:10px;font-weight:700;letter-spacing:.06em;text-shadow:0 1px 3px #000a}.pitch-formation strong{display:block;font-size:16px;letter-spacing:0}
    .picker-title{margin:14px 0 6px;color:#6b7a72!important;font-size:11px!important;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.picker-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.picker-item{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:9px 11px;border:1px solid #e2e8e1;border-radius:10px;background:#fff;text-align:left;cursor:pointer;font:inherit}.picker-item:hover{border-color:#8e1b2c}.picker-item small{color:#6b7a72;font-size:11px}.picker-current{border-color:#8e1b2c;background:#fbeff0}
    .sub-form{display:grid;grid-template-columns:90px minmax(0,1fr);gap:8px;align-items:end;margin-bottom:12px;padding:12px;border-radius:12px;background:#f7f9f6}.sub-form label:nth-of-type(3),.sub-form button{grid-column:1/-1}.sub-form label{display:grid;gap:4px;font-size:12px;font-weight:600;color:#4b5a53}.sub-form input,.sub-form select{box-sizing:border-box;width:100%;min-height:36px;border:1px solid #e2e8e1;border-radius:8px;background:#fff;padding:0 8px;font:inherit;font-size:13px}
    .sub-remove{margin-left:auto;border:0;background:none;color:#a1281a;font:inherit;font-size:12px;font-weight:600;cursor:pointer}
    @media(max-width:700px){.pitch-slot{width:66px}.pitch-avatar{width:36px;height:36px;font-size:13px;border-width:2px;border-radius:10px}.pitch-name{max-width:66px;font-size:10px}.pitch-meta{font-size:9px}.picker-list{grid-template-columns:1fr}.sub-form{grid-template-columns:72px minmax(0,1fr)}}
    @media(max-width:900px){.metric-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.metric-charts,.season-grid{grid-template-columns:1fr}.leader-grid{grid-template-columns:1fr 1fr}.match-columns{grid-template-columns:1fr}.match-stats{grid-template-columns:1fr 1fr}}
    @media(max-width:700px){.match-hero{padding:14px;gap:8px}.match-hero div{font-size:13px}.match-hero>strong{font-size:26px}.leader-grid{grid-template-columns:1fr}.compo-line{grid-template-columns:1fr}.team-minutes{grid-template-columns:repeat(3,minmax(0,1fr))}}
    .secure-toast{border-radius:10px;font-size:14px}
    @media(max-width:700px){#secure-admin{font-size:15px}.secure-content{padding:16px 12px 40px}.secure-panel{padding:14px;border-radius:12px}.secure-stat{padding:12px;border-radius:12px}.secure-stat strong{font-size:22px}.secure-nav{padding:0 8px}.secure-nav button{padding:13px 10px;font-size:14px}.secure-title h1{font-size:23px}}
  `;
  // Tous les tableaux : colonnes à la largeur de leur contenu (comme « Charge de travail »), sans s’étirer sur la page ;
  // les colonnes de texte long (questions, notes) passent à la ligne.
  css.textContent += `
    #secure-admin .secure-table{width:max-content;min-width:0;max-width:none}
    #secure-admin .secure-table th,#secure-admin .secure-table td{white-space:nowrap;padding:9px 14px}
    #secure-admin .secure-table th:first-child,#secure-admin .secure-table td:first-child{padding-right:18px}
    #secure-admin .secure-table td.cell-wrap{white-space:normal;min-width:220px;max-width:420px}
    #secure-admin .secure-table .session-month td{padding:8px 14px}
    #secure-admin .secure-table .secure-actions{align-items:center;flex-wrap:nowrap}
    @media(max-width:700px){#secure-admin .secure-table th,#secure-admin .secure-table td{padding:8px 10px}#secure-admin .sessions-table{width:100%}#secure-admin .sessions-table tr.session-row td{padding:0;white-space:normal}#secure-admin .secure-table td.cell-wrap{min-width:180px}}
  `;
  const toneLegend = (items) => `<div class="tone-legend">${items.map(([tone, text]) => toneBadge(tone, text)).join('')}</div>`;
  const WEEK_LOAD_LEGEND = [['red', '> 2300 UA'], ['orange', '1900 – 2300 UA'], ['green', '1500 – 1899 UA'], ['blue', '< 1500 UA']];
  const MATCH_LOAD_LEGEND = [['red', '> 700 UA'], ['orange', '550 – 700 UA'], ['green', '400 – 550 UA'], ['blue', '< 400 UA']];
  const TRAINING_LOAD_LEGEND = [['red', '> 700 UA'], ['orange', '450 – 700 UA'], ['green', '200 – 450 UA'], ['blue', '< 200 UA']];
  const sessionLoadLegend = (session) => toneLegend(isMatch(session) ? MATCH_LOAD_LEGEND : TRAINING_LOAD_LEGEND);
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

  // Supabase renvoie au plus 1000 lignes par requête : on lit chaque table par pages
  // pour ne jamais perdre silencieusement les plus anciennes réponses en cours de saison.
  const PAGE_SIZE = 1000;
  async function selectAll(buildQuery) {
    const rows = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
      if (error) return { data: null, error };
      rows.push(...(data || []));
      if (!data || data.length < PAGE_SIZE) return { data: rows, error: null };
    }
  }

  // Horaires « 18:00:00 » → « 18:00 » ; créneau lisible « 18:00 – 19:30 ».
  const timeText = (value) => (value ? String(value).slice(0, 5) : '');
  const scheduleText = (session) => {
    const start = timeText(session?.start_time);
    const end = timeText(session?.end_time);
    return start && end ? `${start} – ${end}` : start ? `à partir de ${start}` : end ? `jusqu’à ${end}` : '';
  };
  const SESSION_COLUMNS ='id,title,session_date,session_type,status,shared_token,duration_minutes,form_snapshot,workload_snapshot,created_at';

  // ——— Saisons ———
  // Rien n’est supprimé au changement de saison : l’affichage est limité aux dates de la saison choisie
  // (compteurs à zéro pour la nouvelle saison) et une saison passée se consulte en lecture seule.
  let selectedSeasonId = '';
  const activeSeason = () => (admin.seasons || []).find((season) => season.id === selectedSeasonId) || currentSeason(admin.seasons);
  const viewingArchive = () => {
    const current = currentSeason(admin.seasons);
    const season = activeSeason();
    return !!(current && season && season.id !== current.id);
  };
  function applySeasonFilter() {
    readOnly = baseReadOnly || viewingArchive();
    const season = activeSeason();
    if (!admin.seasonsReady || !season) return;
    const sessions = admin.sessions.filter((session) => inSeason(season, session.session_date));
    const sessionIds = new Set(sessions.map((session) => session.id));
    const matches = admin.matches.filter((match) => inSeason(season, match.match_date));
    const matchIds = new Set(matches.map((match) => match.id));
    admin.sessions = sessions;
    admin.responses = admin.responses.filter((row) => sessionIds.has(row.session_id));
    admin.workloadResponses = admin.workloadResponses.filter((row) => sessionIds.has(row.session_id));
    admin.attendance = admin.attendance.filter((row) => sessionIds.has(row.session_id));
    admin.matches = matches;
    admin.matchPlayers = admin.matchPlayers.filter((row) => matchIds.has(row.match_id));
    admin.convocations = (admin.convocations || []).filter((row) => matchIds.has(row.match_id));
    admin.availability = (admin.availability || []).filter((row) => matchIds.has(row.match_id));
    // Blessures : celles qui ont duré pendant la saison (une blessure en cours reste visible).
    admin.injuries = (admin.injuries || []).filter((injury) => injury.injury_date <= (season.ends_on || '9999-12-31') && (!injury.return_date || injury.return_date >= season.starts_on));
    if (viewingArchive()) {
      // Saison passée : l’effectif de l’époque = les joueurs qui ont des données sur la saison.
      const involved = new Set([...admin.attendance, ...admin.matchPlayers, ...admin.responses, ...admin.workloadResponses].map((row) => row.player_id));
      admin.players = admin.players.map((player) => ({ ...player, active: involved.has(player.id) }));
    }
  }
  function seasonBanner() {
    if (!admin.seasonsReady || offlineMode || (admin.seasons || []).length < 2) return '';
    const season = activeSeason();
    const options = [...admin.seasons].sort((a, b) => b.starts_on.localeCompare(a.starts_on))
      .map((item) => `<option value="${html(item.id)}" ${item.id === season?.id ? 'selected' : ''}>${html(item.label)}${item.ends_on ? '' : ' (en cours)'}</option>`).join('');
    const archived = viewingArchive();
    return `<div class="season-banner ${archived ? 'is-archive' : 'is-current'}"><span>${archived ? `${icon('archive')} Saison ${html(season.label)} archivée (du ${html(dateText(season.starts_on))} au ${html(dateText(season.ends_on))}) : consultation seule.` : `Saison ${html(season.label)}`}</span><label class="season-picker">Voir la saison <select data-season-select aria-label="Choisir la saison">${options}</select></label></div>`;
  }
  async function changeSeason(id) {
    selectedSeasonId = id;
    detailSessionId = '';
    profilePlayerId = '';
    matchDetailId = '';
    await loadAdmin();
    renderAdmin();
    window.scrollTo(0, 0);
  }
  function renderSeasonSettings() {
    if (!admin.seasonsReady || baseReadOnly || offlineMode) return '';
    const current = currentSeason(admin.seasons);
    const past = (admin.seasons || []).filter((season) => season.ends_on).length;
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SAISON</p><h2>${current ? `Saison ${html(current.label)}` : 'Saisons'}</h2><p>${current ? `En cours depuis le ${html(dateText(current.starts_on))}.` : ''}${past ? ` ${past} saison${past > 1 ? 's' : ''} archivée${past > 1 ? 's' : ''}, consultable${past > 1 ? 's' : ''} en haut de chaque page.` : ''} En fin de saison, passe à la suivante : les compteurs repartent à zéro, les joueurs qui partent sont archivés et tout l’historique reste consultable.</p></div><button class="btn button-secondary" type="button" data-action="new-season">Passer à la saison suivante</button></div></section>`;
  }
  function openSeasonDialog() {
    const current = currentSeason(admin.seasons);
    const players = admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
    const label = nextSeasonLabel(current?.label);
    const minDate = current ? shiftDays(current.starts_on, 1) : '';
    const dialog = openDialog(`<form id="season-form"><h2>Nouvelle saison</h2><p class="secure-muted">Avant de continuer, télécharge la sauvegarde complète (plus haut sur cette page).</p><div class="measure-fields"><label class="secure-field">Nom de la saison<input name="label" required maxlength="40" value="${html(label)}"></label><label class="secure-field">Début de la saison<input name="starts_on" type="date" required ${minDate ? `min="${minDate}"` : ''} value="${html(todayKey() > minDate ? todayKey() : minDate)}"></label></div><fieldset class="season-players"><legend>Joueurs qui restent dans le groupe</legend><p class="secure-muted">Décoche ceux qui partent : ils seront archivés (leurs données restent consultables). Les nouveaux joueurs s’ajoutent ensuite depuis l’effectif.</p>${players.map((player) => `<label class="season-player"><input type="checkbox" name="keep" value="${html(player.id)}" checked> ${html(player.display_name)}</label>`).join('') || '<p class="secure-muted">Aucun joueur actif.</p>'}</fieldset><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Démarrer la nouvelle saison</button></div></form>`);
    const form = one('#season-form', dialog);
    const submit = one('button[type="submit"]', form);
    const refresh = () => {
      const leaving = players.length - many('input[name="keep"]:checked', form).length;
      submit.textContent = `Démarrer la saison ${form.elements.label.value.trim() || ''}${leaving ? ` · ${leaving} départ${leaving > 1 ? 's' : ''}` : ''}`;
    };
    form.addEventListener('input', refresh);
    refresh();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      submit.disabled = true;
      const keep = many('input[name="keep"]:checked', form).map((input) => input.value);
      const { error } = await client.rpc('admin_start_season', { p_label: form.elements.label.value.trim(), p_starts_on: form.elements.starts_on.value, p_keep_player_ids: keep });
      if (error) {
        submit.disabled = false;
        one('#dialog-error', dialog).textContent = /season_date/.test(error.message || '') ? 'La nouvelle saison doit commencer après le début de la saison en cours.' : /season_label/.test(error.message || '') ? 'Ce nom de saison existe déjà.' : 'Changement de saison impossible. Réessaie.';
        return;
      }
      dialog.close();
      selectedSeasonId = '';
      await loadAdmin();
      activeTab = 'home';
      renderAdmin();
      toast(`Saison ${form.elements.label.value.trim()} démarrée.`);
    };
  }

  // Chargement des données : 1) les saisons (petite requête) ; 2) tout le reste EN MÊME TEMPS,
  // limité à la saison affichée (séances, réponses, présences, matchs…). L’historique d’une saison passée
  // n’est chargé que quand on la choisit dans « Voir la saison ».
  async function loadAdmin() {
    const seasons = await selectAll(() => client.from('seasons').select('id,label,starts_on,ends_on,created_at').order('starts_on').order('id'));
    const seasonList = seasons.error ? [] : (seasons.data || []);
    const season = seasonList.find((item) => item.id === selectedSeasonId) || currentSeason(seasonList);
    const from = season?.starts_on || '';
    const to = season?.ends_on || '';
    // Filtre par date (séances / matchs) et, pour les tables liées, par la date de la séance ou du match.
    const byDate = (query, column) => { let q = query; if (from) q = q.gte(column, from); if (to) q = q.lte(column, to); return q; };
    const bySession = (table, columns) => () => byDate(client.from(table).select(from ? `${columns},sessions!inner(session_date)` : columns), 'sessions.session_date');
    const byMatch = (table, columns) => () => byDate(client.from(table).select(from ? `${columns},matches!inner(match_date)` : columns), 'matches.match_date');
    const strip = (result, key) => { (result.data || []).forEach((row) => { delete row[key]; }); return result; };
    const matchColumns = 'id,match_date,team,competition,label,opponent,home_away,score_for,score_against,venue,duration_minutes,video_url,notes,created_at,formation,kickoff_time,meeting_time,meeting_place,convocation_note,convocation_sent_at,u15_d2_info,u15_r1_info';
    const sheetColumns = 'match_id,player_id,status,position,periods,minutes,goals,assists,yellow_cards,red_cards,observation,slot,video_stats';
    const run = (key, build) => selectAll(build).then((result) => [key, result]);
    const jobs = [
      run('players', () => client.from('players').select('id,display_name,position,shirt_number,active,created_at,birth_date,profile').order('display_name').order('id')),
      run('questions', () => client.from('questionnaire_questions').select('id,prompt,help_text,question_type,required,scale_min,scale_max,min_label,max_label,options,sort_order,active').order('sort_order').order('id')),
      run('workloadQuestions', () => client.from('workload_questions').select('id,prompt,help_text,question_type,metric_key,required,scale_min,scale_max,min_label,max_label,options,sort_order,active').order('sort_order').order('id')),
      run('sessions', () => byDate(client.from('sessions').select(`${SESSION_COLUMNS},start_time,end_time,location,details`), 'session_date').order('created_at', { ascending: false }).order('id')),
      run('responses', () => bySession('wellness_responses', 'id,session_id,player_id,answers,note,submitted_at')().order('submitted_at', { ascending: false }).order('id')),
      run('workloadResponses', () => bySession('workload_responses', 'id,session_id,player_id,answers,duration_minutes,rpe,training_load,submitted_at')().order('submitted_at', { ascending: false }).order('id')),
      run('attendance', () => bySession('session_attendance', 'session_id,player_id,status,source,updated_at,minutes_played')().order('session_id').order('player_id')),
      run('measurements', () => client.from('player_measurements').select('id,player_id,measured_on,weight_kg,height_cm,vma,vmi,note,created_at,sitting_height_cm').order('measured_on').order('id')),
      run('matches', () => byDate(client.from('matches').select(matchColumns), 'match_date').order('match_date', { ascending: false }).order('id')),
      run('matchPlayers', () => byMatch('match_players', sheetColumns)().order('match_id').order('player_id')),
      run('convocations', () => byMatch('match_convocations', 'match_id,player_id,status,seen_at,updated_at')().order('match_id').order('player_id')),
      run('availability', () => byMatch('match_availability', 'match_id,player_id,status,comment,updated_at')().order('match_id').order('player_id')),
      run('documents', () => client.from('team_documents').select('id,title,category,description,file_path,file_name,mime_type,size_bytes,audience,created_at').order('created_at', { ascending: false }).order('id')),
      run('injuries', () => client.from('player_injuries').select('id,player_id,injury_date,injury_type,body_area,context,expected_return,progressive_from,return_date,notes,created_at,severity,mechanism,reported_by').order('injury_date', { ascending: false }).order('id')),
      run('tests', () => client.from('player_tests').select('id,player_id,test_key,measured_on,value,source').order('measured_on').order('id')),
      run('settings', () => client.from('app_settings').select('key,value').not('key', 'like', 'plan_img_%').order('key')),
      run('changeLog', () => client.from('player_change_log').select('id,player_id,changed_at,changed_by_name,role,kind,summary,ref_id').gte('changed_at', `${shiftDays(todayKey(), -120)}T00:00:00Z`).order('changed_at', { ascending: false }).order('id')),
      run('photos', () => client.from('player_photos').select('player_id').order('player_id')),
      run('accounts', () => client.from('user_profiles').select('user_id,full_name,role,email,requested_players,status,created_at').order('created_at', { ascending: false }).order('user_id')),
      run('links', () => client.from('account_players').select('user_id,player_id').order('user_id').order('player_id')),
    ];
    if (!baseReadOnly) jobs.push(run('members', () => client.from('team_members').select('user_id,access').order('user_id')));
    const [results, owner, ownerId, userResult] = await Promise.all([
      Promise.all(jobs).then(Object.fromEntries),
      baseReadOnly ? null : client.rpc('is_team_owner'),
      baseReadOnly ? null : client.rpc('team_owner_id'),
      client.auth.getUser(),
    ]);
    const r = results;
    ['responses', 'workloadResponses', 'attendance'].forEach((key) => strip(r[key], 'sessions'));
    ['matchPlayers', 'convocations', 'availability'].forEach((key) => strip(r[key], 'matches'));
    const error = r.players.error || r.questions.error || r.workloadQuestions.error || r.sessions.error || r.responses.error || r.workloadResponses.error || r.attendance.error;
    if (error) throw error;
    const matchesOk = !r.matches.error && !r.matchPlayers.error;
    admin = {
      players: r.players.data || [],
      questions: r.questions.data || [],
      workloadQuestions: r.workloadQuestions.data || [],
      sessions: (r.sessions.data || []).map((session) => ({ ...session, details: session.details || '' })),
      responses: r.responses.data || [],
      workloadResponses: r.workloadResponses.data || [],
      attendance: r.attendance.data || [],
      measurements: r.measurements.data || [],
      profileSchemaReady: !r.measurements.error,
      matches: (r.matches.data || []).map((match) => ({ ...match, u15_d2_info: match.u15_d2_info || {}, u15_r1_info: match.u15_r1_info || {} })),
      matchPlayers: r.matchPlayers.data || [],
      matchesSchemaReady: matchesOk,
      lineupSchemaReady: matchesOk,
      portalSchemaReady: true,
      accounts: r.accounts.data || [],
      accountLinks: r.links.data || [],
      convocations: r.convocations.error ? [] : (r.convocations.data || []),
      convocationSchemaReady: !r.convocations.error,
      u15InfoReady: !r.matches.error,
      availability: r.availability.error ? [] : (r.availability.data || []),
      availabilityReady: !r.availability.error,
      documents: r.documents.error ? [] : (r.documents.data || []),
      documentsReady: !r.documents.error,
      injuries: r.injuries.error ? [] : (r.injuries.data || []).map((injury) => ({ ...injury, severity: injury.severity || '', mechanism: injury.mechanism || '', reported_by: injury.reported_by || '' })),
      injuriesReady: !r.injuries.error,
      injuryExtraReady: !r.injuries.error,
      growthReady: !r.players.error && !r.measurements.error,
      testsReady: !r.tests.error && !r.settings.error,
      tests: r.tests.error ? [] : (r.tests.data || []),
      testSettings: { hidden: [], custom: [] },
      changeLog: r.changeLog.error ? [] : (r.changeLog.data || []),
      changeLogReady: !r.changeLog.error,
      videoReady: !r.matchPlayers.error,
      playerProfileReady: !r.players.error,
      photosReady: !r.photos.error,
      photoIds: new Set(r.photos.error ? [] : (r.photos.data || []).map((row) => row.player_id)),
      seasons: seasonList,
      seasonsReady: !seasons.error,
    };
    admin.players.forEach((player) => { player.profile = player.profile || {}; player.birth_date = player.birth_date || null; });
    admin.measurements.forEach((row) => { row.sitting_height_cm = row.sitting_height_cm ?? null; });
    admin.matchPlayers.forEach((row) => { row.video_stats = row.video_stats || null; });
    const savedTests = (r.settings.data || []).find((row) => row.key === 'tests')?.value;
    admin.planRows = (r.settings.data || []).filter((row) => row.key.startsWith('plan_') && row.value);
    if (savedTests) admin.testSettings = { hidden: savedTests.hidden || [], custom: savedTests.custom || [] };
    if (!baseReadOnly) {
      admin.staffSchemaReady = !r.members.error && !owner?.error;
      admin.teamMembers = r.members.data || [];
      admin.isOwner = owner?.data === true;
      admin.ownerId = ownerId?.data || null;
    }
    // Compte connecté et son profil (nom, statut).
    const authUser = userResult?.data?.user || null;
    let accountProfile = null;
    let accountSchemaReady = false;
    if (authUser) {
      accountProfile = (admin.accounts || []).find((row) => row.user_id === authUser.id) || null;
      if (!accountProfile) {
        const profileResult = await client.from('user_profiles').select('user_id,full_name,role,updated_at').eq('user_id', authUser.id).maybeSingle();
        accountProfile = Array.isArray(profileResult.data) ? profileResult.data[0] || null : profileResult.data || null;
        accountSchemaReady = !profileResult.error;
      } else accountSchemaReady = true;
    }
    admin.account = { id: authUser?.id || '', email: authUser?.email || '', lastSignIn: authUser?.last_sign_in_at || '', profile: accountProfile, schemaReady: accountSchemaReady };
    applySeasonFilter();
    saveOfflineSnapshot();
    if (!selectedSessionId || !admin.sessions.some((session) => session.id === selectedSessionId)) {
      selectedSessionId = admin.sessions[0]?.id || '';
    }
  }

  function openAdmin() {
    one('.access-screen')?.remove();
    one('.shell').hidden = true;
    let root = one('#secure-admin');
    if (!root) {
      document.body.insertAdjacentHTML('beforeend', `<div id="secure-admin"><header class="secure-header"><div class="secure-brand"><img src="logo.svg" alt=""><strong>LA DUCHÈRE · U14</strong></div><div class="secure-header-actions"><button class="secure-search-btn" id="secure-search" type="button" title="Chercher un joueur" aria-label="Chercher un joueur">${icon('search')}</button><button class="secure-account" id="secure-account" type="button" title="Mon profil" aria-label="Ouvrir mon profil"></button></div></header><nav class="secure-nav" aria-label="Administration"><button data-tab="home">Accueil</button><button data-tab="players">Effectif</button><button data-tab="planning">Planification</button><button data-tab="sessions">Séances</button><button data-tab="matches">Matchs</button><button data-tab="playtime">Temps de jeu</button><button data-tab="attendance">Présences</button><button data-tab="workload">Charge</button><button data-tab="wellness">Wellness</button><button data-tab="programming">Programmation</button><button data-tab="messages">Messagerie</button><div class="nav-more"><button type="button" class="nav-more-toggle" aria-expanded="false" aria-haspopup="true">Plus <span class="nav-count nav-more-count" hidden></span> ▾</button><div class="nav-more-menu" hidden><button data-tab="weekly">Bilan de la semaine</button><button data-tab="accounts">Espace joueurs</button><button data-tab="questions">Questionnaires</button></div></div></nav><nav class="bottom-nav" aria-label="Menu principal"><button data-tab="home">${icon('home')}Accueil</button><button data-tab="players">${icon('team')}Effectif</button><button data-tab="sessions">${icon('calendar')}Séances</button><button data-tab="matches">${icon('ball')}Matchs</button><button type="button" class="bottom-more">${icon('menu')}Plus<i class="nav-count bottom-more-count" hidden></i></button></nav><main class="secure-content" id="secure-content"></main></div>`);
      root = one('#secure-admin');
      root.addEventListener('click', handleAction);
      root.addEventListener('change', (event) => {
        if (event.target.matches('[data-season-select]')) { changeSeason(event.target.value); return; }
        if (event.target.matches('[data-radar-view]')) { radarView = event.target.value; renderAdmin(); return; }
        if (event.target.matches('[data-test-entry-key]')) { testEntryKey = event.target.value; renderAdmin(); return; }
        if (event.target.matches('[data-test-entry-date]')) { testEntryDate = event.target.value || todayKey(); renderAdmin(); return; }
        if (event.target.matches('[data-import-field]')) {
          importState[event.target.dataset.importField] = event.target.value;
          if (event.target.dataset.importField === 'source' && importState.headers.length) {
            const index = testInfo();
            importState.mapping = Object.fromEntries(importState.headers.map((header) => [header, guessColumn(header, importState.source, index)]));
          }
          renderAdmin();
          return;
        }
        if (event.target.matches('[data-photo-file]')) { if (event.target.files[0]) uploadPlayerPhoto(event.target.dataset.photoFile, event.target.files[0]); return; }
        if (event.target.matches('[data-import-file]')) { if (event.target.files[0]) loadImportFile(event.target.files[0]); return; }
        if (event.target.matches('[data-import-map]')) { importState.mapping[event.target.dataset.importMap] = event.target.value; renderAdmin(); return; }
        if (readOnly && event.target.matches(EDIT_FIELDS)) { renderAdmin(); return; }
        if (event.target.closest('.ms-input')) handleMatchSheetChange(event);
        else if (event.target.matches('[data-formation]')) {
          const match = admin.matches.find((item) => item.id === event.target.dataset.formation);
          if (match) changeFormation(match, event.target.value);
        }
        else if (event.target.closest('select[data-attendance]')) handleAttendanceChange(event);
        else if (event.target.closest('.secure-answer-edit')) handleAnswerChange(event);
        else if (event.target.matches('.secure-session-duration')) handleSessionDurationChange(event);
        else if (event.target.matches('.secure-player-duration')) handlePlayerDurationChange(event);
        else if (event.target.matches('.secure-u15-minutes')) handleU15MinutesChange(event);
        else if (event.target.matches('[data-workload-chart-player]')) {
          selectedWorkloadPlayerId = event.target.value;
          renderAdmin();
        }
      });
      root.addEventListener('submit', (event) => {
        if (readOnly) { event.preventDefault(); toast('Accès en lecture seule.'); return; }
        if (event.target.id === 'account-form') {
          event.preventDefault();
          saveAccountProfile(event.target);
          return;
        }
        const form = event.target.closest('[data-sub-form]');
        if (!form) return;
        event.preventDefault();
        const match = admin.matches.find((item) => item.id === form.dataset.subForm);
        if (match) addSubstitution(match, Number(form.elements.minute.value), form.elements.out.value, form.elements.in.value);
      });
      root.addEventListener('input', (event) => {
        const filter = event.target.closest('[data-session-filter]');
        if (!filter) return;
        sessionFilters[filter.dataset.sessionFilter] = filter.value;
        applySessionFilters();
      });
      const moreMenu = one('.nav-more-menu', root);
      const moreToggle = one('.nav-more-toggle', root);
      const closeMore = () => { moreMenu.hidden = true; moreToggle.setAttribute('aria-expanded', 'false'); };
      moreToggle.addEventListener('click', (event) => { event.stopPropagation(); const box = moreToggle.getBoundingClientRect(); moreMenu.style.top = `${Math.round(box.bottom)}px`; moreMenu.style.left = `${Math.round(Math.max(8, Math.min(box.left, window.innerWidth - 228)))}px`; moreMenu.hidden = !moreMenu.hidden; moreToggle.setAttribute('aria-expanded', String(!moreMenu.hidden)); });
      document.addEventListener('click', (event) => { if (!event.target.closest('.nav-more')) closeMore(); });
      many('.secure-nav button[data-tab], .bottom-nav button[data-tab]', root).forEach((button) => button.addEventListener('click', () => { closeMore(); goTab(button.dataset.tab); }));
      one('.bottom-more', root).addEventListener('click', openMoreSheet);
      one('#secure-search', root).addEventListener('click', openPlayerSearch);
      one('#secure-account').onclick = () => {
        activeTab = 'account';
        detailSessionId = '';
        profilePlayerId = '';
        matchDetailId = '';
        renderAdmin();
        window.scrollTo(0, 0);
      };
    }
    renderAdmin();
  }

  // Changement d’onglet (menu du haut, menu du bas, panneau « Plus »).
  function goTab(tab) {
    activeTab = tab;
    if (activeTab === 'sessions') calendarMonth = todayKey().slice(0, 7);
    detailSessionId = '';
    profilePlayerId = '';
    matchDetailId = '';
    renderAdmin();
    window.scrollTo(0, 0);
  }
  // Téléphone : « Plus » ouvre la liste des autres pages.
  const MORE_TABS = [['planning', 'calendar', 'Planification'], ['weekly', 'report', 'Bilan de la semaine'], ['playtime', 'clock', 'Temps de jeu'], ['attendance', 'check', 'Présences'], ['workload', 'chart', 'Charge'], ['wellness', 'heart', 'Wellness'], ['programming', 'run', 'Programmation'], ['messages', 'message', 'Messagerie'], ['accounts', 'family', 'Espace joueurs'], ['questions', 'list', 'Questionnaires']];
  function openMoreSheet() {
    const pending = admin.portalSchemaReady && !baseReadOnly ? pendingAccounts().length : 0;
    const tabs = MORE_TABS.filter(([tab]) => tab !== 'accounts' || (admin.portalSchemaReady && !baseReadOnly));
    const dialog = openDialog(`<div class="more-sheet"><h2>Autres pages</h2><div class="more-grid">${tabs.map(([tab, glyph, label]) => `<button type="button" class="${tab === activeTab ? 'active' : ''}" data-goto-tab="${tab}">${icon(glyph)}${label}${tab === 'accounts' && pending ? ` <i class="nav-count">${pending}</i>` : ''}</button>`).join('')}</div><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Fermer</button></div></div>`);
    dialog.addEventListener('click', (event) => {
      const button = event.target.closest('[data-goto-tab]');
      if (!button) return;
      dialog.close();
      goTab(button.dataset.gotoTab);
    });
  }
  // Recherche rapide : quelques lettres du nom ou du prénom (accents ignorés) ouvrent la fiche.
  const searchKey = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function openPlayerSearch() {
    const dialog = openDialog(`<form id="player-search-form" class="player-search"><h2>Chercher un joueur</h2><label class="secure-field">Nom ou prénom<input name="q" type="search" autocomplete="off" placeholder="Ex. Kai" autofocus></label><div class="search-results" id="search-results" role="list"></div><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Fermer</button></div></form>`);
    const form = one('#player-search-form', dialog);
    const results = one('#search-results', dialog);
    const matches = () => {
      const query = searchKey(form.elements.q.value.trim());
      if (!query) return [];
      return admin.players
        .filter((player) => searchKey(player.display_name).split(/[\s-]+/).some((part) => part.startsWith(query)) || searchKey(player.display_name).includes(query))
        .sort((a, b) => Number(b.active) - Number(a.active) || a.display_name.localeCompare(b.display_name, 'fr'))
        .slice(0, 8);
    };
    const show = () => {
      const list = matches();
      results.innerHTML = form.elements.q.value.trim()
        ? (list.length ? list.map((player) => `<button type="button" role="listitem" data-open-player="${html(player.id)}"><strong>${html(player.display_name)}</strong><span>${[player.position, player.shirt_number ? `n° ${player.shirt_number}` : '', player.active ? '' : 'retiré'].filter(Boolean).map(html).join(' · ')}</span></button>`).join('') : '<p class="secure-muted">Aucun joueur trouvé.</p>')
        : '';
    };
    const open = (id) => {
      dialog.close();
      activeTab = 'players';
      profilePlayerId = id;
      profileTab = 'morpho';
      renderAdmin();
      window.scrollTo(0, 0);
    };
    form.elements.q.addEventListener('input', show);
    form.onsubmit = (event) => { event.preventDefault(); const first = matches()[0]; if (first) open(first.id); };
    results.addEventListener('click', (event) => { const button = event.target.closest('[data-open-player]'); if (button) open(button.dataset.openPlayer); });
    form.elements.q.focus();
  }

  // Rond du compte en haut à droite : initiales du nom et prénom du profil (sinon début de l’e-mail).
  function updateAccountBadge() {
    const badge = one('#secure-account');
    if (!badge) return;
    const name = admin.account?.profile?.full_name || '';
    const email = admin.account?.email || '';
    badge.textContent = name ? initials(name) : (email.slice(0, 2).toUpperCase() || '?');
    badge.title = `Mon profil${name ? ` · ${name}` : email ? ` · ${contactText(email)}` : ''}`;
    badge.classList.toggle('active', activeTab === 'account');
  }

  // Explications (méthode de calcul, mode d’emploi, légendes) repliées derrière « ⓘ Explications » :
  // les données restent au premier plan, l’explication est à un clic.
  function foldHelp(root) {
    many('.help-text, .watch-help, .growth-note', root).forEach((element) => {
      if (element.closest('.help-tip, dialog, #print-report') || !element.textContent.trim()) return;
      const details = document.createElement('details');
      details.className = 'help-tip';
      details.innerHTML = '<summary>ⓘ Explications</summary>';
      element.replaceWith(details);
      details.append(element);
    });
  }
  function renderAdmin() {
    updateAccountBadge();
    many('.secure-nav button[data-tab]').forEach((button) => button.classList.toggle('active', button.dataset.tab === activeTab));
    one('.nav-more-toggle')?.classList.toggle('active', Boolean(one(`.nav-more-menu [data-tab="${activeTab}"]`)));
    many('.bottom-nav button[data-tab]').forEach((button) => button.classList.toggle('active', button.dataset.tab === activeTab));
    one('.bottom-more')?.classList.toggle('active', MORE_TABS.some(([tab]) => tab === activeTab));
    const accountsTab = one('.secure-nav [data-tab="accounts"]');
    if (accountsTab) {
      const pending = pendingAccounts().length;
      accountsTab.hidden = !admin.portalSchemaReady || baseReadOnly;
      const moreCount = one('.nav-more-count');
      if (moreCount) { moreCount.hidden = !pending || accountsTab.hidden; moreCount.textContent = pending; }
      const bottomCount = one('.bottom-more-count');
      if (bottomCount) { bottomCount.hidden = !pending || accountsTab.hidden; bottomCount.textContent = pending; }
      accountsTab.innerHTML = `Espace joueurs${pending ? ` <span class="nav-count" aria-label="${pending} demande${pending > 1 ? 's' : ''} en attente">${pending}</span>` : ''}`;
    }
    const content = one('#secure-content');
    const profile = profilePlayerId ? renderPlayerProfile(profilePlayerId) : '';
    if (profile) content.innerHTML = profile;
    else if (activeTab === 'messages') content.innerHTML = renderMessaging();
    else if (activeTab === 'documents') content.innerHTML = renderDocuments();
    else if (activeTab === 'questions') content.innerHTML = renderQuestions() + renderWorkloadQuestions();
    else if (activeTab === 'players') content.innerHTML = renderPlayers();
    else if (activeTab === 'tests') content.innerHTML = renderTests();
    else if (activeTab === 'programming') content.innerHTML = renderProgramming();
    else if (activeTab === 'planning') content.innerHTML = renderPlanSpace();
    else if (activeTab === 'accounts') content.innerHTML = renderAccountsPage();
    else if (activeTab === 'attendance') content.innerHTML = renderAttendance();
    else if (activeTab === 'wellness') content.innerHTML = renderWellness();
    else if (activeTab === 'workload') content.innerHTML = renderWorkload();
    else if (activeTab === 'weekly') content.innerHTML = renderWeeklyReport();
    else if (activeTab === 'home') content.innerHTML = renderHome();
    else if (activeTab === 'playtime') content.innerHTML = renderPlayingTime();
    else if (activeTab === 'account') { content.innerHTML = renderAccount(); fillAccountExtras(); }
    else if (activeTab === 'matches') content.innerHTML = matchDetailId ? renderMatchSheet(matchDetailId) : renderMatches();
    else {
      content.innerHTML = detailSessionId ? renderSessionDetail(detailSessionId) : renderSessions();
      if (!detailSessionId) applySessionFilters();
    }
    content.insertAdjacentHTML('afterbegin', `${offlineBanner()}${seasonBanner()}`);
    const planning = !profile && activeTab === 'planning';
    content.classList.toggle('is-planning', planning);
    if (planning) setupPlanSpace();
    foldHelp(content);
    markStickyColumns(content);
    many('#weekly-load-panel .workload-chart-wrap', content).forEach((wrap) => { wrap.scrollLeft = wrap.scrollWidth; });
    updateMessagingBadges();
    startMessagingPolling();
    if (activeTab === 'messages') { const thread = one('#msg-thread'); if (thread) thread.scrollTop = thread.scrollHeight; }
    one('#secure-admin')?.classList.toggle('read-only', readOnly);
    if (readOnly) {
      many(EDIT_FIELDS, content).forEach((field) => { field.disabled = true; });
      many('.pitch-slot', content).forEach((slot) => { slot.disabled = true; });
      // Message de relance (envoi au groupe) et bouton d’enregistrement du profil : inutiles en lecture seule.
      [one('#reminder-message', content)?.closest('label'), one('#account-form button[type="submit"]', content)?.closest('.secure-actions')]
        .forEach((element) => { if (element) element.hidden = true; });
    }
  }

  // Bouton masqué en lecture seule (voir WRITE_ACTIONS) : une règle CSS suffit, le clic est aussi bloqué.
  document.head.insertAdjacentHTML('beforeend', `<style>${WRITE_ACTIONS.map((action) => `#secure-admin.read-only [data-action="${action}"]`).join(',')},#secure-admin.read-only .sub-form,#secure-admin.read-only .sub-remove,#secure-admin.read-only .account-banner{display:none!important}#secure-admin.read-only .secure-row-click[data-action]{display:table-row!important}</style>`);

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


  function renderWellnessAlert(session) {
    const playerById = new Map(admin.players.map((player) => [player.id, player]));
    const redPlayers = admin.responses
      .filter((response) => response.session_id === session.id && wellnessFor(session, response).state === 'red')
      .map((response) => ({
        name: playerById.get(response.player_id)?.display_name || 'Joueur',
        score: wellnessScore(session, response),
      }));
    if (!redPlayers.length) return '';
    const list = redPlayers.map((player) => `${html(player.name)} (${fr(player.score)} %)`).join(' · ');
    return `<div class="wellness-alert" role="alert" aria-live="polite"><div><strong>Alerte wellness · ${redPlayers.length} joueur${redPlayers.length === 1 ? '' : 's'} en rouge</strong><p>${list}. Alléger ou remplacer la séance par de la récupération.</p></div></div>`;
  }

  function answerControl(kind, session, player, question, value) {
    const durationField = kind === 'workload' && question.metricKey === 'duration_minutes';
    if ((value === undefined || value === null) && !durationField) return '<td>—</td>';
    const data = `class="secure-answer-edit" data-answer-kind="${kind}" data-session-id="${html(session.id)}" data-player-id="${html(player.id)}" data-question-id="${html(question.id)}"`;
    if (question.type === 'scale') {
      const options = Array.from({ length: question.scaleMax - question.scaleMin + 1 }, (_, index) => question.scaleMin + index)
        .map((number) => `<option value="${number}" ${Number(value) === number ? 'selected' : ''}>${number}</option>`).join('');
      return `<td><select ${data} aria-label="${html(question.prompt)}">${options}</select></td>`;
    }
    if (question.type === 'single_choice') {
      const options = (question.options || []).map((option) => `<option value="${html(option)}" ${value === option ? 'selected' : ''}>${html(option)}</option>`).join('');
      return `<td><select ${data} aria-label="${html(question.prompt)}"><option value="">—</option>${options}</select></td>`;
    }
    if (question.type === 'number') {
      const duration = question.metricKey === 'duration_minutes';
      return `<td><input ${data} type="number" min="${duration ? 1 : 0}" max="${duration ? 300 : 1000}" step="1" value="${html(value ?? '')}" aria-label="${html(question.prompt)}"></td>`;
    }
    return `<td><input ${data} type="text" maxlength="500" value="${html(value)}" aria-label="${html(question.prompt)}"></td>`;
  }

  function renderResults(session) {
    const questions = Array.isArray(session.form_snapshot) ? session.form_snapshot : [];
    const responsesByPlayer = new Map(admin.responses.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item]));
    const attendanceByPlayer = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item]));
    const players = admin.players.filter((player) => player.active || responsesByPlayer.has(player.id) || attendanceByPlayer.has(player.id));
    const headers = questions.map((question) => `<th>${html(question.prompt)}</th>`).join('');
    const rows = players.map((player) => {
      const response = responsesByPlayer.get(player.id);
      const value = attendanceByPlayer.get(player.id)?.status || (response ? 'present' : '');
      const options = `<option value="" ${!value ? 'selected' : ''}>À confirmer</option>${attendanceChoices(session).map(([status, label]) => `<option value="${status}" ${value === status ? 'selected' : ''}>${label}</option>`).join('')}`;
      const answers = questions.map((question) => answerControl('wellness', session, player, question, response?.answers?.[question.id])).join('');
      const wellness = response ? wellnessCells(wellnessFor(session, response)) : '<td class="secure-muted">—</td><td class="secure-muted">—</td>';
      const note = response
        ? `<input class="secure-answer-edit" data-answer-kind="wellness" data-answer-note="true" data-session-id="${html(session.id)}" data-player-id="${html(player.id)}" type="text" maxlength="240" value="${html(response.note || '')}" aria-label="Note au staff de ${html(player.display_name)}">`
        : '—';
      const wellnessStatus = response
        ? '<span class="secure-tag">Répondu</span>'
        : `<span class="secure-tag">En attente</span><button class="btn button-secondary secure-small" data-action="enter-wellness" data-session-id="${html(session.id)}" data-player-id="${html(player.id)}">Saisir</button>`;
      return `<tr><td>${playerLink(player)}${player.active ? '' : ' <span class="secure-muted">(retiré)</span>'}</td><td><select class="secure-attendance" data-attendance="true" data-session-id="${html(session.id)}" data-player-id="${html(player.id)}" aria-label="Présence de ${html(player.display_name)}">${options}</select>${value === 'called_u15' && admin.profileSchemaReady && !admin.matchesSchemaReady ? `<label class="u15-minutes">U15D2 <input class="secure-u15-minutes" type="number" min="0" max="300" step="1" inputmode="numeric" data-session-id="${html(session.id)}" data-player-id="${html(player.id)}" value="${html(attendanceByPlayer.get(player.id)?.minutes_played ?? '')}" aria-label="Minutes jouées en U15D2 par ${html(player.display_name)}"> min</label>` : ''}</td><td><div class="secure-actions">${wellnessStatus}</div></td>${wellness}${answers}<td>${note}</td></tr>`;
    }).join('');
    return `${renderWellnessAlert(session)}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">WELLNESS</p><h2>Réponses et état de forme</h2></div></div><div class="tablewrap"><table class="secure-table secure-results-table"><thead><tr><th>JOUEUR</th><th>${isMatch(session) ? 'CONVOCATION' : 'PRÉSENCE'}</th><th>QUESTIONNAIRE</th><th>WELLNESS</th><th>ÉTAT</th>${headers}<th>NOTE AU STAFF</th></tr></thead><tbody>${rows || `<tr><td colspan="${6 + questions.length}" class="secure-muted">Aucun joueur dans l’effectif.</td></tr>`}</tbody></table></div></section>${renderWorkloadResults(session)}`;
  }

  function renderWorkloadResults(session) {
    const questions = Array.isArray(session.workload_snapshot)
      ? session.workload_snapshot.filter((question) => question.metricKey !== 'duration_minutes')
      : [];
    const responsesByPlayer = new Map(admin.workloadResponses.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item]));
    const statusByPlayer = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
    const notExpected = new Set(['absent', 'not_called', 'injured', 'called_u15', 'called_u15r1']);
    const players = admin.players.filter((player) => player.active || responsesByPlayer.has(player.id));
    const headers = questions.map((question) => `<th>${html(question.metricKey === 'rpe' ? 'RPE' : question.prompt)}</th>`).join('');
    const matchSession = isMatch(session);
    // Tri : réponses par charge décroissante, puis joueurs attendus sans réponse, puis joueurs non attendus.
    const rank = (player) => {
      const response = responsesByPlayer.get(player.id);
      if (response) return [0, -(Number(response.training_load) || 0)];
      return [notExpected.has(statusByPlayer.get(player.id)) ? 2 : 1, 0];
    };
    const sorted = [...players].sort((a, b) => {
      const [ga, la] = rank(a);
      const [gb, lb] = rank(b);
      return ga - gb || la - lb || shortName(a.display_name).localeCompare(shortName(b.display_name), 'fr');
    });
    const rows = sorted.map((player) => {
      const response = responsesByPlayer.get(player.id);
      const away = !response && notExpected.has(statusByPlayer.get(player.id));
      const values = questions.map((question) => {
        const value = question.metricKey === 'duration_minutes'
          ? response?.duration_minutes ?? ''
          : response?.answers?.[question.id];
        return answerControl('workload', session, player, question, value);
      }).join('');
      const loadValue = response?.training_load == null ? null : Number(response.training_load);
      const load = !response ? '<span class="secure-muted">—</span>' : loadValue === null ? '<span class="secure-muted">Durée ?</span>' : toneBadge(sessionLoadTone(loadValue, session), `${fr(loadValue, 0)} UA`);
      const durationCell = matchSession
        ? (response
          ? `<td><input class="secure-player-duration" data-session-id="${html(session.id)}" data-player-id="${html(player.id)}" type="number" min="1" max="300" step="1" value="${html(response.duration_minutes ?? '')}" aria-label="Temps de jeu de ${html(player.display_name)} en minutes"></td>`
          : '<td class="secure-muted">—</td>')
        : `<td>${!away && (response?.duration_minutes ?? session.duration_minutes) ? `${response?.duration_minutes ?? session.duration_minutes} min` : '<span class="secure-muted">—</span>'}</td>`;
      const entry = response
        ? '<span class="wl-done" title="Questionnaire rempli">✓</span>'
        : away
          ? `<span class="secure-muted">${html(attendanceLabel(session, statusByPlayer.get(player.id)))}</span>`
          : `<button class="btn button-secondary secure-small" data-action="enter-workload" data-session-id="${html(session.id)}" data-player-id="${html(player.id)}">Saisir</button>`;
      return `<tr class="${response ? '' : away ? 'wl-away' : 'wl-pending'}"><td>${playerLink(player)}</td>${values}${durationCell}<td>${load}</td><td class="wl-entry">${entry}</td></tr>`;
    }).join('');
    const answered = [...responsesByPlayer.values()];
    const loads = answered.map((item) => item.training_load).filter((value) => value != null).map(Number);
    const rpes = answered.map((item) => item.rpe).filter((value) => value != null).map(Number);
    const average = (list) => (list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null);
    const expectedCount = players.filter((player) => responsesByPlayer.has(player.id) || (player.active && !notExpected.has(statusByPlayer.get(player.id)))).length;
    const summary = `${answered.length} / ${expectedCount} réponses${rpes.length ? ` · RPE moyen ${fr(average(rpes), 1)}` : ''}${loads.length ? ` · charge moyenne ${fr(average(loads), 0)} UA` : ''}`;
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CHARGE DE TRAVAIL</p><h2>${matchSession ? 'Temps de jeu, RPE et charge' : 'Durée, RPE et charge'}</h2><p>${summary}</p></div></div><div class="tablewrap"><table class="secure-table workload-table"><thead><tr><th>JOUEUR</th>${headers}<th>${matchSession ? 'TEMPS DE JEU' : 'DURÉE'}</th><th>CHARGE</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="${4 + questions.length}" class="secure-muted">Aucun joueur dans l’effectif.</td></tr>`}</tbody></table></div></section>`;
  }

  const sharedLink = (session) => (session?.shared_token ? `${location.origin}${location.pathname}?token=s-${session.shared_token}` : '');

  // Joueurs attendus qui n’ont pas encore répondu, et message prêt à coller dans le groupe.
  function renderReminders(session) {
    const notExpected = new Set(['absent', 'not_called', 'injured', 'called_u15', 'called_u15r1']);
    const statusByPlayer = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
    const wellnessDone = new Set(admin.responses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    const workloadDone = new Set(admin.workloadResponses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    const expected = admin.players.filter((player) => player.active && !notExpected.has(statusByPlayer.get(player.id)));
    const missingWellness = expected.filter((player) => !wellnessDone.has(player.id));
    const missingWorkload = expected.filter((player) => !workloadDone.has(player.id));
    if (!missingWellness.length && !missingWorkload.length) {
      return `<section class="secure-panel reminder-panel reminder-done"><p class="eyebrow">RELANCES</p><p>Tous les joueurs attendus ont rempli les deux questionnaires.</p></section>`;
    }
    // Prénom seul, sauf si deux joueurs actifs partagent le même prénom.
    const firstName = (player) => player.display_name.trim().split(/\s+/)[0];
    const firstNameCount = new Map();
    admin.players.filter((player) => player.active).forEach((player) => firstNameCount.set(firstName(player), (firstNameCount.get(firstName(player)) || 0) + 1));
    const names = (list) => list.map((player) => (firstNameCount.get(firstName(player)) > 1 ? player.display_name : firstName(player))).join(', ');
    const link = sharedLink(session);
    const lines = [
      `Salut l’équipe ! Pensez à remplir le questionnaire de la séance « ${session.title} » du ${dateText(session.session_date)}.`,
      missingWellness.length ? `Wellness manquant : ${names(missingWellness)}` : '',
      missingWorkload.length ? `Charge manquante : ${names(missingWorkload)}` : '',
      link ? `Lien : ${link}` : '',
    ].filter(Boolean);
    const chips = (list) => list.length
      ? list.map((player) => `<span class="reminder-chip">${html(shortName(player.display_name))}</span>`).join('')
      : '<span class="secure-muted">Tout le monde a répondu.</span>';
    return `<section class="secure-panel reminder-panel"><div class="secure-title"><div><p class="eyebrow">RELANCES</p><h2>${new Set([...missingWellness, ...missingWorkload]).size} joueur${new Set([...missingWellness, ...missingWorkload]).size === 1 ? '' : 's'} à relancer</h2></div></div><div class="reminder-lists"><div><strong>Wellness · ${missingWellness.length}</strong><div>${chips(missingWellness)}</div></div><div><strong>Charge · ${missingWorkload.length}</strong><div>${chips(missingWorkload)}</div></div></div><label class="secure-field">Message pour le groupe<textarea id="reminder-message" rows="${lines.length + 1}">${html(lines.join('\n'))}</textarea></label><div class="secure-actions"><button class="btn secure-small" type="button" data-action="copy-reminder">Copier le message</button><button class="btn button-secondary secure-small" type="button" data-action="open-whatsapp">Ouvrir dans WhatsApp</button></div></section>`;
  }

  // Export CSV lisible par Excel en français : séparateur « ; », virgule décimale, BOM UTF-8 pour les accents.
  function exportSessionsCsv(sessions, filename) {
    const ordered = [...sessions].sort((a, b) => `${a.session_date}|${a.created_at}`.localeCompare(`${b.session_date}|${b.created_at}`));
    const questionPrompts = new Map();
    ordered.forEach((session) => (Array.isArray(session.form_snapshot) ? session.form_snapshot : [])
      .forEach((question) => { if (!questionPrompts.has(question.id)) questionPrompts.set(question.id, question.prompt); }));
    const playerById = new Map(admin.players.map((player) => [player.id, player]));
    const number = (value, digits = 1) => (value == null || !Number.isFinite(Number(value)) ? '' : Number(value).toFixed(digits).replace('.', ','));
    const header = ['Date', 'Séance', 'Type', 'Joueur', 'Présence', 'Wellness (%)', 'État wellness', 'Wellness habituel (%)', ...questionPrompts.values(), 'Note au staff', 'RPE', 'Durée (min)', 'Charge (UA)'];
    const rows = [];
    for (const session of ordered) {
      const wellness = new Map(admin.responses.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item]));
      const workload = new Map(admin.workloadResponses.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item]));
      const attendance = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
      const playerIds = [...new Set([...attendance.keys(), ...wellness.keys(), ...workload.keys()])]
        .filter((id) => playerById.has(id))
        .sort((a, b) => playerById.get(a).display_name.localeCompare(playerById.get(b).display_name, 'fr'));
      for (const playerId of playerIds) {
        const response = wellness.get(playerId);
        const load = workload.get(playerId);
        const info = response ? wellnessFor(session, response) : { score: null };
        const status = attendance.get(playerId) || (response || load ? 'present' : '');
        rows.push([
          session.session_date,
          session.title,
          isMatch(session) ? 'Match' : 'Entraînement',
          playerById.get(playerId).display_name,
          status ? attendanceLabel(session, status) : '',
          number(info.score),
          info.state && WELLNESS_STATES[info.state] ? WELLNESS_STATES[info.state].label : info.state === 'pending' ? `Référence ${info.count}/${MIN_BASELINE}` : '',
          number(info.mean),
          ...[...questionPrompts.keys()].map((id) => {
            const value = response?.answers?.[id];
            return typeof value === 'number' ? String(value).replace('.', ',') : value ?? '';
          }),
          response?.note || '',
          number(load?.rpe, 0),
          load?.duration_minutes ?? (load ? session.duration_minutes ?? '' : ''),
          number(load?.training_load, 0),
        ]);
      }
    }
    const cell = (value) => {
      const text = String(value ?? '');
      return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const csv = `﻿${[header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return rows.length;
  }

  const fileSafe = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

  function openExportDialog() {
    const today = todayKey();
    const dialog = openDialog(`<form id="export-form"><h2>Exporter les réponses</h2><p>Un fichier CSV à ouvrir dans Excel : une ligne par joueur et par séance (présence, wellness, réponses détaillées, RPE, durée, charge).</p><label class="secure-field">Du<input name="from" type="date" required value="${shiftDays(today, -30)}"></label><label class="secure-field">Au<input name="to" type="date" required value="${today}"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Télécharger</button></div></form>`);
    one('#export-form', dialog).onsubmit = (event) => {
      event.preventDefault();
      const from = event.currentTarget.elements.from.value;
      const to = event.currentTarget.elements.to.value;
      if (from > to) {
        one('#dialog-error', dialog).textContent = 'La date de début doit précéder la date de fin.';
        return;
      }
      const sessions = admin.sessions.filter((session) => session.session_date >= from && session.session_date <= to);
      if (!sessions.length) {
        one('#dialog-error', dialog).textContent = 'Aucune séance sur cette période.';
        return;
      }
      const count = exportSessionsCsv(sessions, `suivi-u14_${from}_${to}.csv`);
      dialog.close();
      toast(`${count} ligne${count === 1 ? '' : 's'} exportée${count === 1 ? '' : 's'}.`);
    };
  }

  // Tableau des présences de la séance en couleur : présent vert, U15D2/U15R1 kaki, absent rouge, non convoqué gris.
  function renderAttendanceBoard(session) {
    const responded = new Set(admin.responses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    const statusByPlayer = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
    const players = admin.players.filter((player) => player.active || statusByPlayer.has(player.id))
      .sort((a, b) => shortName(a.display_name).localeCompare(shortName(b.display_name), 'fr'));
    const GROUPS = [
      ['present', 'Présents', ['present']],
      ['u15', 'U15D2 / U15R1', ['called_u15', 'called_u15r1']],
      ['absent', 'Absents', ['absent']],
      ['injured', 'Blessés', ['injured']],
      ['not_called', 'Non convoqués', ['not_called']],
      ['pending', 'À confirmer', ['']],
    ];
    const statusOf = (player) => statusByPlayer.get(player.id) || (responded.has(player.id) ? 'present' : '');
    const chips = (statuses) => players.filter((player) => statuses.includes(statusOf(player))).map((player) => {
      const status = statusOf(player);
      const tag = status === 'called_u15' ? '<em>U15D2</em>' : status === 'called_u15r1' ? '<em>U15R1</em>' : '';
      return `<button type="button" class="board-chip" data-action="view-player" data-id="${html(player.id)}" title="${html(player.display_name)}">${html(shortName(player.display_name))}${tag}</button>`;
    }).join('');
    const columns = GROUPS.map(([key, label, statuses]) => {
      const list = chips(statuses);
      const count = players.filter((player) => statuses.includes(statusOf(player))).length;
      if (!count && (key === 'injured' || key === 'pending')) return '';
      return `<div class="board-group board-${key}"><h3>${label}<span>${count}</span></h3><div>${list || '<span class="secure-muted">—</span>'}</div></div>`;
    }).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">${isMatch(session) ? 'CONVOCATIONS' : 'PRÉSENCES'}</p><h2>${isMatch(session) ? 'Joueurs convoqués' : 'Présences de la séance'}</h2></div></div><div class="attendance-board">${columns}</div></section>`;
  }

  // Page d’accueil : récapitulatif de la dernière séance créée (même contenu que son détail).
  function renderHome() {
    const latest = admin.sessions[0];
    // Tableau de bord : convocation envoyée, dernière séance (résumé cliquable) et dernier résultat.
    const highlights = [staffConvocationCard(), lastSessionCard(latest), lastMatchCard(lastPlayedMatch(), 'view-match')].filter(Boolean);
    return `<div class="secure-title"><div><p class="eyebrow page-label">TABLEAU DE BORD</p><h1>Tableau de bord</h1>${latest ? '' : '<p>Aucune séance enregistrée.</p>'}</div><div class="secure-actions"><button class="btn" data-action="new-session">+ Nouvelle séance</button><button class="btn button-secondary" type="button" data-action="open-weekly">${icon('report')} Bilan de la semaine</button></div></div>${notifBanner()}${renderWatchlist()}${renderInfirmary()}${highlights.length ? `<div class="home-highlights">${highlights.join('')}</div>` : ''}`;
  }

  // « Joueurs à surveiller » : signaux des 7 derniers jours croisés pour chaque joueur actif.
  //   forte alerte (rouge) : wellness très bas ou en forte baisse, ratio aigu/chronique > 1,5, douleurs fortes ;
  //   vigilance (orange)   : wellness en baisse, monotonie > 2, douleurs modérées, remarque douleur/blessure.
  // Sommeil et douleurs : alerte quand l'item baisse 3 réponses de suite, ou reste à 2 ou moins 3 fois (14 derniers jours).
  const TREND_ITEMS = [
    { suffix: 'a2', match: /sommeil|dormi/i, worse: 'Sommeil en baisse 3 fois de suite', low: 'Sommeil mauvais 3 fois de suite', level: 'medium' },
    { suffix: 'a4', match: /douleur|courbature/i, worse: 'Douleurs en hausse 3 fois de suite', low: 'Douleurs importantes 3 fois de suite', level: 'high' },
  ];
  function trendSignals(player, sessionById) {
    const since = shiftDays(todayKey(), -14);
    const recent = admin.responses
      .filter((response) => response.player_id === player.id)
      .map((response) => ({ response, session: sessionById.get(response.session_id) }))
      .filter(({ session }) => session && session.session_date >= since && session.session_date <= todayKey())
      .sort((a, b) => `${a.session.session_date}|${a.session.created_at}`.localeCompare(`${b.session.session_date}|${b.session.created_at}`));
    return TREND_ITEMS.flatMap((item) => {
      const values = recent.map(({ response, session }) => {
        const question = (session.form_snapshot || []).find((q) => String(q.id).endsWith(item.suffix) || item.match.test(q.prompt || ''));
        return question ? Number(response.answers?.[question.id]) : NaN;
      }).filter((value) => Number.isFinite(value));
      const trend = itemTrend(values);
      if (!trend) return [];
      const last = values.slice(-3).join(' → ');
      return [[trend === 'bas' ? item.level : 'medium', `${trend === 'bas' ? item.low : item.worse} (${last} sur 5)`]];
    });
  }
  // Listes longues : seules les 3 premières lignes sont visibles, le bouton « Voir plus » affiche le reste.
  const limitRows = (rows, keep = 3) => rows.map((row, index) => (index < keep ? row : row.replace(/^<tr(?: class="([^"]*)")?/, (match, cls) => `<tr class="${cls ? `${cls} ` : ''}more-row"`))).join('');
  const moreButton = (count, keep = 3) => (count > keep ? `<button class="btn button-secondary secure-small more-toggle" type="button" data-toggle-more data-more="${count - keep}">Voir plus (${count - keep})</button>` : '');
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-toggle-more]');
    if (!button) return;
    const box = button.closest('.more-rows');
    const open = box.classList.toggle('is-open');
    button.textContent = open ? 'Voir moins' : `Voir plus (${button.dataset.more})`;
  });
  function watchlistSignals(player) {
    const since = shiftDays(todayKey(), -7);
    const sessionById = new Map(admin.sessions.map((session) => [session.id, session]));
    const signals = [];
    const injury = admin.injuriesReady ? currentInjury(player.id) : null;
    if (injury && injuryStatus(injury) === 'progressive') signals.push(['medium', `Reprise progressive (${injuryLabel(injury)})`]);
    const recent = admin.responses
      .filter((response) => response.player_id === player.id)
      .map((response) => ({ response, session: sessionById.get(response.session_id) }))
      .filter(({ session }) => session && session.session_date >= since && session.session_date <= todayKey())
      .sort((a, b) => `${b.session.session_date}|${b.session.created_at}`.localeCompare(`${a.session.session_date}|${a.session.created_at}`));
    const latest = recent[0];
    if (latest) {
      const info = wellnessFor(latest.session, latest.response);
      if (info.score !== null && info.score !== undefined) {
        if (info.score < 48) signals.push(['high', `Wellness très bas (${fr(info.score, 0)} %)`]);
        else if (info.state === 'red') signals.push(['high', `Wellness en forte baisse (${fr(info.score, 0)} %, habituel ${fr(info.mean, 0)} %)`]);
        else if ((info.state === 'orange' && info.score < 77) || info.score < 62) signals.push(['medium', `Wellness en baisse (${fr(info.score, 0)} %)`]);
      }
      const painQuestion = (latest.session.form_snapshot || []).find((question) => String(question.id).endsWith('a4') || /douleur|courbature/i.test(question.prompt || ''));
      const pain = painQuestion ? Number(latest.response.answers?.[painQuestion.id]) : NaN;
      if (pain === 1) signals.push(['high', 'Douleurs fortes signalées']);
      else if (pain === 2) signals.push(['medium', 'Douleurs signalées']);
      if (latest.response.note && /douleur|mal |bless|genou|cheville|dos|cuisse|mollet|tendon|entorse/i.test(latest.response.note)) signals.push(['medium', `Note : « ${latest.response.note.slice(0, 60)}${latest.response.note.length > 60 ? '…' : ''} »`]);
    }
    trendSignals(player, sessionById).forEach((signal) => signals.push(signal));
    const load = playerLoadMetrics(player);
    if (load.ratio !== null && load.ratio > 1.5) signals.push(['high', `Ratio aigu/chronique ${fr(load.ratio, 2)}`]);
    if (load.monotony !== null && load.monotony > 2) signals.push(['medium', `Monotonie ${fr(load.monotony, 2)}`]);
    // Remarques libres du questionnaire de charge (ex. « Autres informations (douleur, blessure…) »).
    admin.workloadResponses
      .filter((response) => response.player_id === player.id && sessionById.get(response.session_id)?.session_date >= since)
      .forEach((response) => {
        const session = sessionById.get(response.session_id);
        (session.workload_snapshot || []).filter((question) => question.type === 'short_text' && /douleur|bless/i.test(question.prompt || '')).forEach((question) => {
          const text = String(response.answers?.[question.id] || '').trim();
          if (text && !/^(rien|non|ras|r\.a\.s\.?|aucune?|0|-)$/i.test(text)) signals.push(['medium', `Signalé : « ${text.slice(0, 60)}${text.length > 60 ? '…' : ''} »`]);
        });
      });
    // Pic de croissance : période sensible (vigilance sur la charge).
    if (admin.growthReady) {
      const growth = playerGrowth(player).status;
      if (growth?.alert) signals.push(['medium', `${growth.label}${growth.speed !== null ? ` (${fr(growth.speed, 1)} cm/an)` : ''}`]);
    }
    return signals;
  }

  function renderWatchlist() {
    const rows = admin.players.filter((player) => player.active && !(admin.injuriesReady && currentInjury(player.id) && injuryStatus(currentInjury(player.id)) === 'out'))
      .map((player) => ({ player, signals: watchlistSignals(player) }))
      .filter((row) => row.signals.length)
      .map((row) => ({ ...row, weight: row.signals.reduce((sum, [level]) => sum + (level === 'high' ? 3 : 1), 0), high: row.signals.some(([level]) => level === 'high') }))
      .sort((a, b) => b.weight - a.weight || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const body = rows.length
      ? `<ul class="watch-list">${rows.map(({ player, signals, high }) => `<li class="watch-row ${high ? 'watch-high' : 'watch-medium'}"><span class="watch-dot" aria-hidden="true"></span><div class="watch-name">${playerLink(player)}<small>${high ? 'À alléger / à voir' : 'Vigilance'}</small></div><div class="watch-signals">${signals.map(([level, text]) => `<span class="watch-chip watch-chip-${level}">${html(text)}</span>`).join('')}</div></li>`).join('')}</ul>`
      : '<p class="watch-ok">✓ Aucun signal d’alerte sur les 7 derniers jours.</p>';
    return `<section class="secure-panel watch-panel"><div class="secure-title"><div><p class="eyebrow">7 DERNIERS JOURS</p><h2>Joueurs à surveiller${rows.length ? ` <span class="watch-count">${rows.length}</span>` : ''}</h2></div></div>${body}<p class="secure-muted watch-help">Rouge : wellness très bas ou en forte baisse, ratio aigu/chronique &gt; 1,5, douleurs fortes. Orange : wellness en baisse, monotonie &gt; 2, douleurs ou remarque signalées.</p></section>`;
  }

  // Séance pas encore commencée (date future, ou aujourd’hui avant l’heure de début) : « Prochaine séance ».
  const sessionUpcoming = (session) => {
    const today = todayKey();
    if (session.session_date !== today) return session.session_date > today;
    if (!session.start_time) return false;
    const now = new Date();
    return String(session.start_time).slice(0, 5) > `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };
  // Dernière (ou prochaine) séance : nom, date, horaires, lieu et présences ; un clic ouvre le détail (wellness, charge…).
  function lastSessionCard(session) {
    if (!session) return '';
    const records = admin.attendance.filter((item) => item.session_id === session.id);
    const count = (test) => records.filter(test).length;
    const unanswered = count((item) => item.source === 'initial' && item.status !== 'not_called');
    const chips = [
      ['present', isMatch(session) ? 'Convoqués' : 'Présents', count((item) => item.status === 'present')],
      ['absent', 'Absents', count((item) => item.status === 'absent' && item.source !== 'initial')],
      ['injured', 'Blessés', count((item) => item.status === 'injured')],
      ['u15', 'En U15', count((item) => item.status === 'called_u15' || item.status === 'called_u15r1')],
      ['pending', 'Sans réponse', unanswered],
    ].filter(([, , value], index) => value > 0 || index < 2);
    const date = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${session.session_date}T12:00:00`));
    const open = session.status === 'open';
    return `<article class="last-match last-session" data-action="view-session" data-id="${html(session.id)}" tabindex="0" role="button" aria-label="Voir le détail de la séance ${html(session.title)}"><div class="last-match-head"><span>${sessionUpcoming(session) ? 'Prochaine séance' : 'Dernière séance'} · ${isMatch(session) ? 'Match' : 'Entraînement'}</span><span class="secure-tag ${open ? 'tag-open' : ''}">${open ? 'Ouverte' : 'Clôturée'}</span></div><h3 class="last-session-title">${html(session.title)}</h3><ul class="last-session-facts"><li>${icon('calendar')}${html(date)}</li>${scheduleText(session) ? `<li>${icon('clock')}${html(scheduleText(session))}</li>` : ''}${session.location ? `<li>${icon('pin')}${html(session.location)}</li>` : ''}</ul><div class="last-session-attendance">${chips.map(([tone, label, value]) => `<span class="att-chip att-${tone}"><strong>${value}</strong> ${value > 1 || tone === 'u15' || tone === 'pending' ? label : label.replace(/s$/, '')}</span>`).join('')}</div><div class="last-match-foot"><span>${records.length} joueur${records.length > 1 ? 's' : ''} sur la séance</span><span class="last-match-open">Voir wellness, charge et détail →</span></div></article>`;
  }

  function renderSessionDetail(sessionId, { home = false } = {}) {
    const session = admin.sessions.find((item) => item.id === sessionId);
    if (!session) {
      detailSessionId = '';
      return renderSessions();
    }
    const responses = admin.responses.filter((item) => item.session_id === session.id);
    const counts = {};
    admin.attendance.filter((item) => item.session_id === session.id).forEach((item) => {
      counts[item.status] = (counts[item.status] || 0) + 1;
    });
    const summary = attendanceChoices(session).map(([status, label]) => `${counts[status] || 0} ${label.toLowerCase()}`).join(' · ');
    const scores = responses.map((item) => wellnessScore(session, item)).filter((value) => value !== null);
    const average = scores.length ? `${fr(scores.reduce((sum, value) => sum + value, 0) / scores.length)} %` : '—';
    const link = session.shared_token ? `<button class="btn secure-small" data-action="show-link" data-id="${html(session.id)}">Lien joueurs</button>` : '';
    const backOrNew = home
      ? '<button class="btn" data-action="new-session">+ Nouvelle séance</button>'
      : '<button class="btn button-secondary" data-action="back-sessions">Retour aux séances</button>';
    return `<div class="secure-title"><div><p class="eyebrow">${home ? (sessionUpcoming(session) ? 'PROCHAINE SÉANCE · ' : 'DERNIÈRE SÉANCE · ') : ''}${dateText(session.session_date)} · ${isMatch(session) ? 'MATCH' : 'ENTRAÎNEMENT'} · ${session.status === 'open' ? 'OUVERTE' : 'CLÔTURÉE'}</p><h1>${html(session.title)}</h1>${scheduleText(session) || session.location ? `<p class="session-where">${[scheduleText(session), session.location].filter(Boolean).map(html).join(' · ')}</p>` : ''}${session.details ? `<p class="session-details">${html(session.details)}</p>` : ''}<p>${responses.length} réponse${responses.length === 1 ? '' : 's'} · ${summary}</p></div><div class="secure-actions">${link}<button class="btn button-secondary secure-small" data-action="quick-attendance" data-id="${html(session.id)}">${isMatch(session) ? 'Convocations rapides' : 'Présences rapides'}</button><button class="btn button-secondary secure-small" data-action="quick-rpe" data-id="${html(session.id)}">RPE rapide</button><button class="btn button-secondary secure-small" data-action="export-session" data-id="${html(session.id)}">Exporter</button>${backOrNew}</div></div><div class="secure-stat-grid"><article class="secure-stat"><span>RÉPONSES</span><strong>${responses.length} / ${expectedPlayers(session)}</strong></article><article class="secure-stat"><span>WELLNESS MOYEN</span><strong>${scores.length ? toneBadge(wellnessTone(scores.reduce((sum, value) => sum + value, 0) / scores.length), average) : average}</strong></article><article class="secure-stat"><span>${isMatch(session) ? 'CONVOQUÉS' : 'PRÉSENTS'}</span><strong>${isMatch(session) ? counts.present || 0 : (counts.present || 0) + (counts.called_u15 || 0) + (counts.called_u15r1 || 0)}</strong></article></div>${renderAttendanceBoard(session)}${renderSessionLoadCharts(session)}${renderReminders(session)}${renderResults(session)}`;
  }

  function renderRankedSessionChart(title, subtitle, entries, unit, color, maximum, decimals, toneFor, legend, average = null, possible = null, options = {}) {
    // options : toolbar (menu au-dessus du graphique), hideTile (pas d'encadré de moyenne), reference ({ value, label } : 2e ligne en pointillés).
    const { toolbar = '', hideTile = false, reference = null } = options;
    const hasReference = reference && Number.isFinite(reference.value) && reference.value > 0;
    // possible : temps de jeu total possible (somme des durées des matchs joués) pour situer la moyenne en %.
    const share = Number.isFinite(average) && possible > 0 ? Math.round(average / possible * 100) : null;
    const averageText = Number.isFinite(average) ? `Moyenne ${fr(average, decimals)} ${unit}${share === null ? "" : ` · ${share} %`}` : "";
    const labelWidth = share === null ? 112 : 150;
    const measured = entries
      .filter((entry) => Number.isFinite(entry.value))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'fr'));
    const missing = entries
      .filter((entry) => !Number.isFinite(entry.value))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    const ranked = [...measured, ...missing];
    const chartWidth = Math.max(640, ranked.length * 82 + 62);
    const chartHeight = 260;
    const chartLeft = 42;
    const chartRight = 16;
    const chartTop = 22;
    const chartBottom = 190;
    const chartMax = maximum ?? Math.max(100, Math.ceil(Math.max(0, average ?? 0, hasReference ? reference.value : 0, ...measured.map((entry) => entry.value)) / 100) * 100);
    const plotWidth = chartWidth - chartLeft - chartRight;
    const plotHeight = chartBottom - chartTop;
    const grid = [0, 0.5, 1].map((fraction) => {
      const y = chartBottom - fraction * plotHeight;
      return `<line x1="${chartLeft}" y1="${y}" x2="${chartWidth - chartRight}" y2="${y}" stroke="#e2e8e1"/><text x="${chartLeft - 7}" y="${y + 4}" text-anchor="end" fill="#7d8981" font-size="10">${fr(chartMax * fraction, 0)}</text>`;
    }).join('');
    const slot = plotWidth / Math.max(1, ranked.length);
    const bars = ranked.map((entry, index) => {
      const center = chartLeft + index * slot + slot / 2;
      const measuredValue = Number.isFinite(entry.value);
      const barHeight = measuredValue ? entry.value / chartMax * plotHeight : 0;
      const y = chartBottom - barHeight;
      const barWidth = Math.min(38, slot * 0.58);
      const first = shortName(entry.name);
      const label = first.length > 11 ? `${first.slice(0, 10)}…` : first;
      const valueLabel = measuredValue ? `${fr(entry.value, decimals)} ${unit}` : '—';
      return `<g><title>${html(entry.name)} · ${valueLabel}</title><rect x="${center - barWidth / 2}" y="${y}" width="${barWidth}" height="${barHeight}" rx="2" fill="${measuredValue ? (toneFor ? TONES[toneFor(entry.value)].bar : color) : '#a7b0aa'}"/><text x="${center}" y="${Math.max(chartTop + 10, y - 5)}" text-anchor="middle" fill="#1d2c26" font-size="9">${measuredValue ? fr(entry.value, decimals) : '—'}</text><text x="${center}" y="${chartBottom + 18}" text-anchor="middle" fill="#58665d" font-size="9">${html(label)}</text></g>`;
    }).join('');
    // Ligne de moyenne (option) : pointillés sombres au-dessus des barres, valeur affichée à droite.
    const averageLine = Number.isFinite(average) && average > 0
      ? (() => {
        const y = chartBottom - average / chartMax * plotHeight;
        return `<line x1="${chartLeft}" y1="${y}" x2="${chartWidth - chartRight}" y2="${y}" stroke="#17231e" stroke-width="1.5" stroke-dasharray="6 4"/><rect x="${chartLeft + 4}" y="${y - 19}" width="${labelWidth}" height="16" rx="4" fill="#ffffffe6"/><text x="${chartLeft + 8}" y="${y - 7}" fill="#17231e" font-size="11" font-weight="700">${averageText}</text>${hasReference ? '' : `<rect x="${chartWidth - chartRight - labelWidth}" y="${y - 19}" width="${labelWidth}" height="16" rx="4" fill="#ffffffe6"/><text x="${chartWidth - chartRight - 4}" y="${y - 7}" text-anchor="end" fill="#17231e" font-size="11" font-weight="700">${averageText}</text>`}`;
      })()
      : '';
    // Ligne de repère (option) : pointillés orange, libellé à droite (la moyenne est libellée à gauche).
    const referenceLine = hasReference
      ? (() => {
        const y = chartBottom - reference.value / chartMax * plotHeight;
        const width = Math.max(150, reference.label.length * 6 + 10);
        return `<line x1="${chartLeft}" y1="${y}" x2="${chartWidth - chartRight}" y2="${y}" stroke="#e8892b" stroke-width="2" stroke-dasharray="3 3"/><rect x="${chartWidth - chartRight - width}" y="${y - 19}" width="${width}" height="16" rx="4" fill="#ffffffe6"/><text x="${chartWidth - chartRight - 4}" y="${y - 7}" text-anchor="end" fill="#b5641b" font-size="11" font-weight="700">${html(reference.label)}</text>`;
      })()
      : '';
    const chart = ranked.length
      ? `<div class="workload-chart-wrap"><svg class="workload-chart" width="${chartWidth}" height="${chartHeight}" viewBox="0 0 ${chartWidth} ${chartHeight}" role="img" aria-label="${html(title)}"><title>${html(title)}</title>${grid}${bars}${averageLine}${referenceLine}</svg></div>`
      : '<p class="workload-chart-empty">Aucun joueur dans l’effectif.</p>';
    const averageTile = !hideTile && Number.isFinite(average) && average > 0 ? `<div class="chart-average"><span>Moyenne de l’effectif</span><strong>${fr(average, decimals)} ${unit}${share === null ? "" : ` · ${share} %`}</strong>${share === null ? "" : `<em>sur ${fr(possible, 0)} ${unit} possibles</em>`}</div>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">${html(subtitle)}</p><h2>${html(title)}</h2></div>${averageTile}</div>${toolbar}${chart}${legend || ''}</section>`;
  }

  function renderSessionLoadCharts(session) {
    const wellnessByPlayer = new Map(admin.responses
      .filter((response) => response.session_id === session.id)
      .map((response) => [response.player_id, response]));
    const workloadByPlayer = new Map(admin.workloadResponses
      .filter((response) => response.session_id === session.id)
      .map((response) => [response.player_id, response]));
    const attendanceByPlayer = new Set(admin.attendance
      .filter((record) => record.session_id === session.id)
      .map((record) => record.player_id));
    const players = admin.players.filter((player) => player.active
      || wellnessByPlayer.has(player.id)
      || workloadByPlayer.has(player.id)
      || attendanceByPlayer.has(player.id));
    const workloadEntries = players.map((player) => {
      const rawLoad = workloadByPlayer.get(player.id)?.training_load;
      const load = rawLoad == null ? null : Number(rawLoad);
      return { name: player.display_name, value: Number.isFinite(load) ? load : null };
    });
    const wellnessEntries = players.map((player) => {
      const response = wellnessByPlayer.get(player.id);
      const score = response ? wellnessScore(session, response) : null;
      return { name: player.display_name, value: Number.isFinite(score) ? score : null };
    });
    return `${renderRankedSessionChart('Charge par joueur', 'CHARGE DE LA SÉANCE', workloadEntries, 'UA', '#8e1b2c', null, 0, (value) => sessionLoadTone(value, session), sessionLoadLegend(session))}${renderRankedSessionChart('Score wellness par joueur', 'WELLNESS DE LA SÉANCE', wellnessEntries, '%', '#4f8d5d', 100, 1, wellnessTone, toneLegend(WELLNESS_LEGEND))}`;
  }

  function renderWellness() {
    const sessionsById = new Map(admin.sessions.map((session) => [session.id, session]));
    const today = todayKey();
    const weekStart = new Date(`${today}T12:00:00`);
    weekStart.setDate(weekStart.getDate() - 6);
    const weekStartKey = weekStart.toLocaleDateString('sv-SE');
    const order = (session) => `${session.session_date}|${session.created_at}`;
    const questions = admin.questions.filter((question) => question.active && question.question_type === 'scale');
    const chartEntries = [];
    const playerRows = admin.players.filter((player) => player.active).map((player) => {
      const entries = admin.responses
        .filter((response) => response.player_id === player.id)
        .map((response) => ({ response, session: sessionsById.get(response.session_id) }))
        .filter(({ session }) => session && session.session_date <= today)
        .sort((a, b) => order(a.session).localeCompare(order(b.session)));
      const latest = entries.at(-1);
      const recentScores = entries
        .filter(({ session }) => session.session_date >= weekStartKey)
        .map(({ session, response }) => wellnessScore(session, response))
        .filter((value) => value !== null);
      const weekAverage = recentScores.length ? recentScores.reduce((sum, value) => sum + value, 0) / recentScores.length : null;
      const latestScore = latest ? wellnessScore(latest.session, latest.response) : null;
      chartEntries.push({ name: player.display_name, value: latestScore });
      const answers = questions.map((question) => `<td>${html(latest?.response.answers?.[question.id] ?? '—')}</td>`).join('');
      const scoreCells = latest ? wellnessCells(wellnessFor(latest.session, latest.response)) : '<td class="secure-muted">—</td><td class="secure-muted">—</td>';
      return `<tr><td>${playerLink(player)}</td>${scoreCells}<td>${weekAverage === null ? '—' : toneBadge(wellnessTone(weekAverage), `${fr(weekAverage)} %`)}</td>${answers}<td>${latest ? dateText(latest.session.session_date) : '—'}</td><td>${entries.length}</td></tr>`;
    }).join('');
    const sessionRows = [...admin.sessions].sort((a, b) => order(b).localeCompare(order(a))).map((session) => {
      const responses = admin.responses.filter((response) => response.session_id === session.id);
      const expectedPlayers = admin.attendance.filter((item) => item.session_id === session.id).length
        || admin.players.filter((player) => player.active).length;
      const scores = responses.map((response) => wellnessScore(session, response)).filter((value) => value !== null);
      const average = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : null;
      const alerts = responses.filter((response) => wellnessFor(session, response).state === 'red').length;
      return `<tr><td><strong>${html(session.title)}</strong><div class="secure-muted">${dateText(session.session_date)}</div></td><td>${isMatch(session) ? 'Match' : 'Entraînement'}</td><td>${responses.length} / ${expectedPlayers}</td><td>${average === null ? '—' : toneBadge(wellnessTone(average), `${fr(average)} %`)}</td><td>${alerts ? toneBadge('red', `${alerts} joueur${alerts === 1 ? '' : 's'}`) : '—'}</td><td><button class="btn button-secondary secure-small" data-action="view-session" data-id="${html(session.id)}">Détail</button></td></tr>`;
    });
    const chart = renderRankedSessionChart('Score wellness par joueur', 'DERNIÈRE RÉPONSE · WELLNESS', chartEntries, '%', '#4f8d5d', 100, 1, wellnessTone, toneLegend(WELLNESS_LEGEND));
    const questionHeaders = questions.map((question) => `<th>${html(question.prompt)}</th>`).join('');
    return `<div class="secure-title"><div><p class="eyebrow page-label">BIEN-ÊTRE · SUIVI U14</p><h1>Wellness</h1></div></div>${chart}<section class="secure-panel more-rows"><div class="secure-title"><div><p class="eyebrow">SUIVI SÉANCE PAR SÉANCE</p><h2>Wellness par séance</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>SÉANCE</th><th>TYPE</th><th>RÉPONSES</th><th>WELLNESS MOYEN</th><th>ALERTES</th><th></th></tr></thead><tbody>${limitRows(sessionRows) || '<tr><td colspan="6" class="secure-muted">Aucune séance créée.</td></tr>'}</tbody></table></div>${moreButton(sessionRows.length)}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">INDICATEURS ATHLÈTE</p><h2>Dernières réponses des joueurs</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>JOUEUR</th><th>DERNIER WELLNESS</th><th>ÉTAT</th><th>MOYENNE · 7 J</th>${questionHeaders}<th>DATE</th><th>RÉPONSES</th></tr></thead><tbody>${playerRows || `<tr><td colspan="${6 + questions.length}" class="secure-muted">Aucun joueur actif dans l’effectif.</td></tr>`}</tbody></table></div></section>`;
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

  // Page « Temps de jeu » : un seul graphique (périmètre au choix) avec la moyenne de l’effectif,
  // le tableau des minutes par équipe.
  const PLAYTIME_SCOPES = [
    ['total', 'Total (U14R1 + U15D2 + U15R1 + amicaux)', null, '#8e1b2c'],
    ['U14R1', 'U14R1 seulement', ['U14R1'], '#3f9a55'],
    ['championnats', 'U14R1 + U15D2 + U15R1', ['U14R1', 'U15D2', 'U15R1'], '#1760a8'],
    ['U15D2', 'U15D2 seulement', ['U15D2'], '#6b4fa0'],
    ['U15R1', 'U15R1 seulement', ['U15R1'], '#b5641b'],
  ];
  let playtimeScope = 'total';
  function renderPlaytimeChart() {
    const [key, label, teams, color] = PLAYTIME_SCOPES.find(([id]) => id === playtimeScope) || PLAYTIME_SCOPES[0];
    const entries = admin.players.filter((player) => player.active).map((player) => {
      const value = playerMatchStats(player.id);
      return { name: player.display_name, value: teams ? teams.reduce((sum, team) => sum + (value.byTeam[team] || 0), 0) : value.minutes };
    });
    const average = entries.length ? entries.reduce((sum, entry) => sum + entry.value, 0) / entries.length : null;
    // Temps de jeu total possible : durée cumulée des matchs joués (au moins un joueur sur la feuille) du périmètre.
    const playedMatchIds = new Set((admin.matchPlayers || []).filter((row) => rowPlayed(row)).map((row) => row.match_id));
    const possible = (admin.matches || []).filter((match) => playedMatchIds.has(match.id) && (!teams || teams.includes(match.team))).reduce((sum, match) => sum + (Number(match.duration_minutes) || 80), 0);
    // 2e ligne : moitié du temps de jeu possible en U14R1 + amicaux (matchs U14R1 et amicaux joués × leur durée ÷ 2), identique quel que soit le choix.
    const u14Played = (admin.matches || []).filter((match) => (match.team === 'U14R1' || match.team === 'Amical') && playedMatchIds.has(match.id));
    const u14Possible = u14Played.reduce((sum, match) => sum + (Number(match.duration_minutes) || 80), 0);
    const half = u14Possible / 2;
    const reference = half > 0 ? { value: half, label: `50 % du temps U14R1 + amicaux · ${fr(half, 0)} min` } : null;
    // Joueurs en manque de temps de jeu : sous 85 % de la ligne orange (moitié du temps possible U14R1 + amicaux), à défaut de la moyenne.
    const SHORTAGE_RATIO = 0.85;
    let shortage = '';
    const base = reference ? reference.value : average;
    if (base) {
      const threshold = base * SHORTAGE_RATIO;
      const list = entries.filter((entry) => entry.value < threshold).sort((a, b) => a.value - b.value || a.name.localeCompare(b.name, 'fr'));
      const chips = list.map((entry) => `<span class="shortage-chip"><strong>${html(shortName(entry.name))}</strong>${entry.value} min<em>−${fr(base - entry.value, 0)}</em></span>`).join('');
      shortage = `<div class="shortage-box ${list.length ? '' : 'shortage-none'}"><p><strong>En manque de temps de jeu</strong><span>sous ${fr(threshold, 0)} min (85 % ${reference ? 'de la ligne orange' : 'de la moyenne'})</span></p>${list.length ? `<div>${chips}</div>` : '<div class="secure-muted">Aucun joueur sous le seuil.</div>'}</div>`;
    }
    const key2 = `<p class="playtime-lines"><span class="pl-average"></span>Moyenne de l'effectif${Number.isFinite(average) ? ` : ${fr(average, 0)} min` : ''}</p>`;
    const toolbar = `<label class="metric-chart-toolbar playtime-scope">Matchs pris en compte<select data-playtime-scope>${PLAYTIME_SCOPES.map(([id, text]) => `<option value="${id}" ${id === key ? 'selected' : ''}>${html(text)}</option>`).join('')}</select></label>`;
    return `<div class="playtime-chart">${renderRankedSessionChart(`Temps de jeu · ${label}`, 'MINUTES JOUÉES PAR JOUEUR', entries, 'min', color, null, 0, null, key2 + shortage, average, possible, { toolbar, hideTile: true, reference })}</div>`;
  }

  // Tableau des minutes : une colonne par équipe (minutes + nombre de matchs), total mis en avant, moyenne en bas.
  function renderPlaytimeTable() {
    const columns = [['U14R1', 'U14 R1'], ['U15D2', 'U15 D2'], ['U15R1', 'U15 R1'], ['Amical', 'Amicaux']];
    const stats = admin.players.filter((player) => player.active).map((player) => ({ player, stats: playerMatchStats(player.id) }))
      .sort((a, b) => b.stats.minutes - a.stats.minutes || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    if (!stats.length) return '';
    const max = Math.max(1, ...stats.map(({ stats: value }) => value.minutes));
    const cell = (minutes, count) => (minutes || count
      ? `<td class="pt-cell"><strong>${minutes}</strong><small>${count} match${count > 1 ? 's' : ''}</small></td>`
      : '<td class="pt-cell pt-empty">—</td>');
    const rows = stats.map(({ player, stats: value }, index) => `<tr><td><span class="pt-rank">${index + 1}</span>${playerLink(player)}</td><td class="pt-total"><div class="pt-total-bar"><i style="width:${Math.round(value.minutes / max * 100)}%"></i><strong>${value.minutes} min</strong></div><small>${value.matches} match${value.matches > 1 ? 's' : ''} joué${value.matches > 1 ? 's' : ''}${value.matches ? ` · ${fr(value.minutes / value.matches, 0)} min / match` : ''}</small></td>${columns.map(([team]) => cell(value.byTeam[team] || 0, value.countByTeam[team] || 0)).join('')}</tr>`).join('');
    const avg = (pick) => fr(stats.reduce((sum, item) => sum + pick(item.stats), 0) / stats.length, 0);
    const foot = `<tr class="pt-average"><td>Moyenne de l’effectif</td><td class="pt-total"><strong>${avg((value) => value.minutes)} min</strong></td>${columns.map(([team]) => `<td class="pt-cell"><strong>${avg((value) => value.byTeam[team] || 0)}</strong></td>`).join('')}</tr>`;
    return `<section class="secure-panel playtime-table"><div class="secure-title"><div><p class="eyebrow">DÉTAIL PAR ÉQUIPE</p><h2>Minutes jouées</h2><p class="help-text">Classement du plus grand au plus petit temps de jeu total. Dans chaque équipe : minutes jouées en gras, nombre de matchs joués en dessous. « — » = aucun match dans cette équipe.</p></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>JOUEUR</th><th>TOTAL</th>${columns.map(([, name]) => `<th class="pt-cell">${name}</th>`).join('')}</tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div></section>`;
  }

  document.addEventListener('change', (event) => {
    if (!event.target.matches('select[data-playtime-scope]')) return;
    playtimeScope = event.target.value;
    const block = event.target.closest('.playtime-chart');
    if (block) block.outerHTML = renderPlaytimeChart();
  });

  function renderPlayingTime() {
    if (!admin.matchesSchemaReady) {
      return '<div class="secure-title"><div><h1>Temps de jeu</h1><p>Disponible après l’exécution du script Supabase « 2026-11-30_feuilles_de_match.sql ».</p></div></div>';
    }
    const players = admin.players.filter((player) => player.active);
    const matchCount = admin.matches.filter((match) => matchResult(match)).length;
    return `<div class="secure-title"><div><h1>Temps de jeu</h1><p>${players.length} joueurs · ${matchCount} matchs joués</p></div></div>${renderPlaytimeChart()}${renderPlaytimeTable()}`;
  }

  function renderAttendance() {
    const sessionById = new Map(admin.sessions.map((item) => [item.id, item]));
    const today = todayKey();
    const percent = (part, total) => (total ? `${Math.round((part / total) * 100)} %` : '—');
    const ranking = [];
    const rows = admin.players.filter((player) => player.active).map((player) => {
      const training = admin.attendance.filter((item) => {
        const session = sessionById.get(item.session_id);
        return item.player_id === player.id && session && session.session_date <= today && !isMatch(session) && countsInTotal(item.status);
      });
      const trainingPresent = training.filter((item) => isPresentStatus(item.status)).length;
      const trainingInjured = training.filter((item) => item.status === 'injured').length;
      const games = playerConvocations(player.id);
      ranking.push({ player, present: trainingPresent, total: training.length, rate: training.length ? trainingPresent / training.length * 100 : null });
      return `<tr><td>${playerLink(player)}</td><td>${trainingPresent} / ${training.length}</td><td><strong>${percent(trainingPresent, training.length)}</strong></td><td>${trainingInjured}</td><td>${games.called} / ${games.total}</td><td><strong>${percent(games.called, games.total)}</strong></td><td>${games.absent}</td><td>${games.notCalled}</td><td>${games.injured}</td><td>${games.u15}</td></tr>`;
    }).join('');
    return `<div class="secure-title"><div><p class="eyebrow page-label">SUIVI DE LA PRÉSENCE</p><h1>Taux de présence</h1></div></div><section class="secure-panel"><div class="tablewrap"><table class="secure-table"><thead><tr><th>JOUEUR</th><th>ENTRAÎNEMENTS</th><th>TAUX</th><th>BLESSÉ (ENTR.)</th><th>MATCHS CONVOQUÉ</th><th>TAUX</th><th>ABSENT</th><th>NON CONVOQUÉ</th><th>BLESSÉ</th><th>U15</th></tr></thead><tbody>${rows || '<tr><td colspan="10" class="secure-muted">Aucun joueur actif dans l’effectif.</td></tr>'}</tbody></table></div></section>${renderTrainingRanking(ranking)}`;
  }

  // Classement du taux de présence aux entraînements (U15D2/U15R1 comptés présents, non convoqués hors total).
  function renderTrainingRanking(ranking) {
    const measured = ranking.filter((entry) => entry.rate !== null);
    const average = measured.length ? measured.reduce((sum, entry) => sum + entry.rate, 0) / measured.length : null;
    const chart = renderRankedSessionChart('Taux de présence aux entraînements', 'CLASSEMENT', ranking.map((entry) => ({ name: entry.player.display_name, value: entry.rate })), '%', '#3f9a55', 100, 0, null, '', average);
    const sorted = [...measured].sort((a, b) => b.rate - a.rate || b.present - a.present || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const rows = sorted.map((entry, index) => `<tr><td>${index + 1}</td><td>${playerLink(entry.player)}</td><td><strong>${fr(entry.rate, 0)} %</strong></td><td>${entry.present} / ${entry.total}</td><td>${average === null ? '—' : `<span class="${entry.rate >= average ? 'delta-up' : 'delta-down'}">${signed(entry.rate - average, 0)} pt</span>`}</td></tr>`).join('');
    return `${chart}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CLASSEMENT · ENTRAÎNEMENTS</p><h2>Taux de présence</h2><p>Moyenne de l’effectif : ${average === null ? '—' : `${fr(average, 0)} %`}</p></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>#</th><th>JOUEUR</th><th>TAUX</th><th>PRÉSENCES</th><th>ÉCART À LA MOYENNE</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="secure-muted">Aucune présence enregistrée.</td></tr>'}</tbody></table></div></section>`;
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
    const marks = measured.map((point, index) => `<g><title>${html(`${dateText(point.date)} · ${fr(point.value, decimals)} ${unit}`)}</title><circle cx="${x(index)}" cy="${y(point.value)}" r="12" fill="transparent"/><circle cx="${x(index)}" cy="${y(point.value)}" r="5" fill="#8e1b2c" stroke="#fff" stroke-width="2"/>${index === measured.length - 1 ? `<text x="${x(index)}" y="${y(point.value) - 10}" text-anchor="${measured.length === 1 ? 'middle' : 'end'}" fill="#17231e" font-size="11" font-weight="700">${fr(point.value, decimals)}</text>` : ''}<text x="${x(index)}" y="${bottom + 18}" text-anchor="middle" fill="#6b7a72" font-size="10">${shortDate(point.date)}</text></g>`).join('');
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

  function renderMetricChartBlock(playerId) {
    const rows = latestMetrics(playerId).rows;
    const available = METRIC_CHARTS.filter((metric) => rows.some((row) => metric.get(row) !== null));
    if (!available.length) return '';
    const metric = available.find((item) => item.key === metricChartKey) || available[0];
    const points = rows.map((row) => ({ date: row.measured_on, value: metric.get(row) }));
    const options = available.map((item) => `<option value="${item.key}" ${item.key === metric.key ? 'selected' : ''}>${item.label}</option>`).join('');
    return `<div class="metric-chart-block" data-metric-player="${html(playerId)}"><label class="metric-chart-toolbar">Graphique <select data-metric-chart aria-label="Indicateur affiché sur le graphique">${options}</select></label><div class="metric-chart-single">${renderMetricTrend(metric.title, points, metric.unit, metric.digits)}</div></div>`;
  }

  // Changement d’indicateur : seul le graphique est redessiné (valable pour l’admin et l’espace joueurs).
  document.addEventListener('change', (event) => {
    if (!event.target.matches('select[data-metric-chart]')) return;
    metricChartKey = event.target.value;
    const block = event.target.closest('.metric-chart-block');
    if (!block) return;
    block.outerHTML = renderMetricChartBlock(block.dataset.metricPlayer);
    one('.metric-chart-block select[data-metric-chart]')?.focus();
  });

  // Période de la charge hebdomadaire : seule la section est redessinée.
  document.addEventListener('change', (event) => {
    if (!event.target.matches('select[data-weekly-weeks]')) return;
    weeklyLoadWeeks = Number(event.target.value) || 12;
    const panel = one('#weekly-load-panel');
    if (!panel) return;
    panel.outerHTML = renderWeeklyTeamLoad();
    const fresh = one('#weekly-load-panel');
    markStickyColumns(fresh);
    many('.workload-chart-wrap', fresh).forEach((wrap) => { wrap.scrollLeft = wrap.scrollWidth; });
    one('select[data-weekly-weeks]', fresh)?.focus();
  });

  function renderPlayerData(player) {
    if (!admin.profileSchemaReady) {
      return '<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">DONNÉES INDIVIDUELLES</p><h2>Suivi anthropométrique et tests</h2></div></div><p class="secure-muted">Disponible après l’exécution du script Supabase « 2026-11-30_fiche_joueur.sql ».</p></section>';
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
    const charts = renderMetricChartBlock(player.id);
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">DONNÉES INDIVIDUELLES</p><h2>Suivi anthropométrique et tests</h2></div>${isPortal() ? '' : `<button class="btn" data-action="new-measurement" data-id="${html(player.id)}">+ Ajouter une mesure</button>`}</div>${tiles}${charts}<div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>POIDS (KG)</th><th>TAILLE (CM)</th><th>IMC</th><th>VMA (KM/H)</th><th>VMI (KM/H)</th><th>ÉVOL. VMI</th><th>NOTE</th>${isPortal() ? '' : '<th></th>'}</tr></thead><tbody>${rows || '<tr><td colspan="9" class="secure-muted">Aucune mesure enregistrée.</td></tr>'}</tbody></table></div></section>`;
  }

  // ——— Croissance et maturation (staff uniquement) ———
  // Date de naissance + dernière mesure complète (taille, taille assise et poids le même jour) → position par rapport
  // au pic de croissance (équation de Mirwald), et vitesse de croissance sur environ un an.
  function playerGrowth(player) {
    const rows = measurementsFor(player.id);
    const today = todayKey();
    const complete = [...rows].reverse().find((row) => numberOrNull(row.height_cm) && numberOrNull(row.sitting_height_cm) && numberOrNull(row.weight_kg));
    const measureAge = complete && player.birth_date ? ageOn(player.birth_date, complete.measured_on) : null;
    const measured = measureAge === null ? null : maturityOffset({ age: measureAge, height: Number(complete.height_cm), sitting: Number(complete.sitting_height_cm), weight: Number(complete.weight_kg) });
    // Position aujourd’hui : on avance du temps écoulé depuis la mesure.
    const offset = measured === null ? null : measured + dayDiff(complete.measured_on, today) / 365.25;
    const velocity = heightVelocity(rows);
    const missing = [];
    if (!player.birth_date) missing.push('la date de naissance (fiche joueur)');
    if (!complete) missing.push('une mesure avec taille, taille assise et poids le même jour');
    return { age: player.birth_date ? ageOn(player.birth_date, today) : null, offset, aphv: measured === null ? null : measureAge - measured, measuredOn: complete?.measured_on || null, velocity, status: growthStatus(offset, velocity), missing };
  }
  const yearsText = (value) => `${fr(Math.abs(value), 1)} an${Math.abs(value) >= 2 ? 's' : ''}`;
  const offsetText = (offset) => (offset === null ? '—' : Math.abs(offset) < 0.05 ? 'Au pic' : offset < 0 ? `${yearsText(offset)} avant le pic` : `${yearsText(offset)} après le pic`);
  const velocityText = (velocity) => (velocity ? `${fr(velocity.value, 1)} cm/an` : '—');
  const growthChip = (status) => (status ? `<span class="growth-chip growth-${status.tone}">${html(status.label)}</span>` : '<span class="secure-muted">—</span>');
  const GROWTH_TIPS = 'adapter la charge (moins de sauts, de sprints et de frappes répétés, plus de récupération), surveiller les douleurs aux genoux, aux talons et au dos.';
  const GROWTH_ADVICE = `Période sensible : ${GROWTH_TIPS}`;
  const GROWTH_METHOD = 'Estimation (équation de Mirwald, garçons) à partir de l’âge, de la taille, de la taille assise et du poids : précision d’environ ± 6 mois. Vitesse calculée entre deux tailles mesurées à 3–15 mois d’écart ; au-delà de 7 cm/an, le joueur est en pleine poussée.';

  function renderPlayerGrowth(player) {
    if (isPortal() || !admin.growthReady) return '';
    const growth = playerGrowth(player);
    const tile = (label, value, sub = '') => `<div class="metric-tile"><span>${label}</span><strong>${value}</strong>${sub ? `<small class="secure-muted">${sub}</small>` : ''}</div>`;
    const tiles = `<div class="metric-grid growth-grid">${tile('Âge', growth.age === null ? '—' : `${fr(growth.age, 1)} ans`)}${tile('Position', offsetText(growth.offset), growth.measuredOn ? `mesure du ${dateText(growth.measuredOn)}` : '')}${tile('Pic estimé vers', growth.aphv === null ? '—' : `${fr(growth.aphv, 1)} ans`)}${tile('Vitesse de croissance', velocityText(growth.velocity), growth.velocity ? `sur ${Math.round(growth.velocity.days / 30.4)} mois` : '')}</div>`;
    const advice = growth.status?.alert ? `<p class="growth-advice"><strong>${icon('alert')} ${html(growth.status.label)}.</strong> ${GROWTH_ADVICE}</p>` : '';
    const missing = growth.missing.length ? `<p class="secure-muted">Pour estimer le pic de croissance, il manque ${growth.missing.join(' et ')}.</p>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CROISSANCE ET MATURATION</p><h2>Pic de croissance</h2></div>${growthChip(growth.status)}</div>${tiles}${advice}${missing}${renderHeightCurve(player)}<p class="growth-note">${GROWTH_METHOD}</p></section>`;
  }

  // Courbe de taille : toutes les tailles mesurées ; chaque segment est coloré selon la vitesse de croissance
  // (rouge ≥ 7 cm/an = pleine poussée, orange ≥ 5 cm/an), calculée seulement si les mesures ont au moins 2 mois d’écart.
  function renderHeightCurve(player) {
    const points = measurementsFor(player.id).filter((row) => Number(row.height_cm) > 0)
      .map((row) => ({ date: row.measured_on, height: Number(row.height_cm) }))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (points.length < 2) return '<p class="workload-chart-empty">Au moins 2 tailles mesurées sont nécessaires pour tracer la courbe.</p>';
    const width = Math.max(640, points.length * 90 + 80);
    const height = 230;
    const left = 46;
    const right = 24;
    const top = 26;
    const bottom = 182;
    const first = new Date(`${points[0].date}T12:00:00`).getTime();
    const last = new Date(`${points.at(-1).date}T12:00:00`).getTime();
    const span = Math.max(1, last - first);
    const min = Math.floor(Math.min(...points.map((point) => point.height)) - 2);
    const max = Math.ceil(Math.max(...points.map((point) => point.height)) + 2);
    const x = (date) => left + (new Date(`${date}T12:00:00`).getTime() - first) / span * (width - left - right);
    const y = (value) => bottom - (value - min) / Math.max(1, max - min) * (bottom - top);
    const grid = [0, 0.5, 1].map((fraction) => {
      const value = min + (max - min) * fraction;
      return `<line x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}" stroke="#e2e8e1"/><text x="${left - 7}" y="${y(value) + 4}" text-anchor="end" fill="#7d8981" font-size="10">${fr(value, 0)}</text>`;
    }).join('');
    const segments = points.slice(1).map((point, index) => {
      const previous = points[index];
      const days = dayDiff(previous.date, point.date);
      const speed = days >= 60 ? (point.height - previous.height) / (days / 365.25) : null;
      const color = speed === null ? '#a7b0aa' : speed >= 7 ? '#c0392b' : speed >= 5 ? '#e8892b' : '#3f9a55';
      const label = speed === null ? '' : `<text x="${(x(previous.date) + x(point.date)) / 2}" y="${(y(previous.height) + y(point.height)) / 2 - 8}" text-anchor="middle" fill="${color}" font-size="10" font-weight="700">${fr(speed, 1)} cm/an</text>`;
      return `<line x1="${x(previous.date)}" y1="${y(previous.height)}" x2="${x(point.date)}" y2="${y(point.height)}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>${label}`;
    }).join('');
    const dots = points.map((point) => `<g><title>${dateText(point.date)} · ${fr(point.height, 1)} cm</title><circle cx="${x(point.date)}" cy="${y(point.height)}" r="4.5" fill="#17231e"/><text x="${x(point.date)}" y="${y(point.height) - 9}" text-anchor="middle" fill="#17231e" font-size="10">${fr(point.height, 1)}</text><text x="${x(point.date)}" y="${bottom + 18}" text-anchor="middle" fill="#58665d" font-size="9">${new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' }).format(new Date(`${point.date}T12:00:00`))}</text></g>`).join('');
    return `<div class="height-curve"><p class="eyebrow">COURBE DE TAILLE (CM)</p><div class="workload-chart-wrap"><svg class="workload-chart" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Courbe de taille"><title>Courbe de taille</title>${grid}${segments}${dots}</svg></div><p class="height-legend"><span class="hl-green"></span>moins de 5 cm/an<span class="hl-orange"></span>5 à 7 cm/an<span class="hl-red"></span>7 cm/an et plus (pleine poussée)</p></div>`;
  }

  // Page Charge : joueurs en période sensible de croissance (autour du pic ou en pleine poussée) croisés avec leur charge.
  // « Charge à réduire » si la charge des 7 derniers jours est en zone orange / rouge ou si le ratio aigu / chronique est en vigilance / risque.
  function renderGrowthLoadPanel(indicators) {
    if (!admin.growthReady) return '';
    const rows = indicators.map((item) => ({ ...item, growth: playerGrowth(item.player) })).filter((item) => item.growth.status?.alert);
    const high = (item) => ['orange', 'red'].includes(weekLoadTone(item.weeklyLoad)) || ['load-over', 'load-risk'].includes(item.loadState);
    rows.sort((a, b) => Number(high(b)) - Number(high(a)) || (b.weeklyLoad || 0) - (a.weeklyLoad || 0));
    const flagged = rows.filter(high).length;
    const body = rows.map((item) => `<tr class="${high(item) ? 'growth-load-high' : ''}"><td>${playerLink(item.player)}</td><td>${growthChip(item.growth.status)}</td><td>${offsetText(item.growth.offset)}</td><td>${velocityText(item.growth.velocity)}</td><td>${toneBadge(weekLoadTone(item.weeklyLoad), `${fr(item.weeklyLoad, 0)} UA`)}</td><td><span class="load-state ${item.loadState}">${item.loadLabel}</span></td><td>${high(item) ? `<strong class="growth-load-flag">${icon('alert')} Charge à réduire</strong>` : '<span class="secure-muted">Charge maîtrisée</span>'}</td></tr>`).join('');
    const intro = rows.length
      ? `${rows.length} joueur${rows.length > 1 ? 's' : ''} en période sensible de croissance${flagged ? `, dont <strong>${flagged} avec une charge élevée</strong>` : ', charge maîtrisée pour tous'}. C’est la période où les douleurs de croissance (genou : Osgood-Schlatter, talon : Sever) sont les plus fréquentes : ${GROWTH_TIPS}`
      : 'Aucun joueur en période sensible de croissance pour le moment.';
    return `<section class="secure-panel growth-load-panel"><div class="secure-title"><div><p class="eyebrow">CROISSANCE × CHARGE</p><h2>Charge des joueurs en période de croissance${flagged ? ` <span class="watch-count">${flagged}</span>` : ''}</h2><p>${intro}</p></div></div>${rows.length ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>JOUEUR</th><th>CROISSANCE</th><th>POSITION</th><th>VITESSE</th><th>CHARGE · 7 J</th><th>RATIO A/C</th><th>À FAIRE</th></tr></thead><tbody>${body}</tbody></table></div>` : ''}</section>`;
  }

  // Effectif : joueurs regroupés « avant le pic » / « après le pic » (puis données manquantes),
  // les plus proches du pic en premier dans chaque groupe, avec une frise de −3 à +3 ans autour du pic.
  function renderGrowthPanel() {
    if (!admin.growthReady) return '';
    const rows = admin.players.filter((player) => player.active).map((player) => ({ player, growth: playerGrowth(player) }));
    const byName = (a, b) => a.player.display_name.localeCompare(b.player.display_name, 'fr');
    const before = rows.filter(({ growth }) => growth.offset !== null && growth.offset < 0).sort((a, b) => b.growth.offset - a.growth.offset || byName(a, b));
    const after = rows.filter(({ growth }) => growth.offset !== null && growth.offset >= 0).sort((a, b) => a.growth.offset - b.growth.offset || byName(a, b));
    const unknown = rows.filter(({ growth }) => growth.offset === null).sort(byName);
    const alerts = rows.filter(({ growth }) => growth.status?.alert).length;
    const frise = (offset) => {
      const position = Math.max(0, Math.min(100, (offset + 3) / 6 * 100));
      return `<div class="phv-track" title="${html(offsetText(offset))}"><span class="phv-zone"></span><span class="phv-peak"></span><i style="left:${position}%"></i></div>`;
    };
    const line = ({ player, growth }, phase) => `<tr class="phv-row phv-${phase}"><td>${playerLink(player)}</td><td><strong class="phv-offset">${offsetText(growth.offset)}</strong></td><td>${growth.offset === null ? '' : frise(growth.offset)}</td><td>${growth.age === null ? '—' : `${fr(growth.age, 1)} ans`}</td><td>${growth.aphv === null ? '—' : `${fr(growth.aphv, 1)} ans`}</td><td>${velocityText(growth.velocity)}</td><td>${growthChip(growth.status)}</td></tr>`;
    const group = (list, phase, title, help) => (list.length ? `<tr class="phv-group phv-${phase}"><td colspan="7"><strong>${title} · ${list.length} joueur${list.length > 1 ? 's' : ''}</strong><span>${help}</span></td></tr>${list.map((item) => line(item, phase)).join('')}` : '');
    const body = `${group(before, 'before', 'Avant le pic', 'du plus proche au plus éloigné du pic')}${group(after, 'after', 'Après le pic', 'du pic le plus récent au plus ancien')}${group(unknown, 'unknown', 'Non calculé', 'date de naissance ou mesure complète manquante')}`;
    const count = (phase, label, value) => `<div class="phv-count phv-${phase}"><span>${label}</span><strong>${value}</strong></div>`;
    return `<section class="secure-panel phv-panel"><div class="secure-title"><div><p class="eyebrow">CROISSANCE ET MATURATION</p><h2>Pic de croissance${alerts ? ` <span class="watch-count">${alerts}</span>` : ''}</h2><p>${alerts ? `${alerts} joueur${alerts > 1 ? 's' : ''} en période sensible : ${GROWTH_TIPS}` : 'Aucun joueur en période sensible pour le moment.'}</p></div></div><div class="phv-counts">${count('before', 'Avant le pic', before.length)}${count('after', 'Après le pic', after.length)}${count('unknown', 'Non calculé', unknown.length)}</div><div class="tablewrap"><table class="secure-table phv-table"><thead><tr><th>JOUEUR</th><th>POSITION</th><th>−3 ANS · PIC · +3 ANS</th><th>ÂGE</th><th>PIC ESTIMÉ VERS</th><th>VITESSE</th><th>STATUT</th></tr></thead><tbody>${body || '<tr><td colspan="7" class="secure-muted">Aucun joueur.</td></tr>'}</tbody></table></div><p class="growth-note">${GROWTH_METHOD} Renseigne la date de naissance dans la fiche joueur et la taille assise lors des mesures (tous les 2–3 mois).</p></section>`;
  }

  // ═══════════════ Programmation du travail athlétique (puissance aérobie) ═══════════════
  // Repris du fichier « Organisation - Travail Puissance Aérobie » : à partir de la dernière VMI (30-15 IFT) de chaque joueur,
  // distance = VMI (m/s) × durée de l’effort × % de travail, moins 10 % pour les demi-tours, divisée par le nombre
  // de longueurs (2 en aller-retour, 3 pour les efforts de 30 s et plus de la pyramide). Groupes faits automatiquement :
  // au plus 2 km/h d’écart de VMI dans un groupe (vmiGroups) ; chaque groupe court la distance de son meilleur joueur
  // (VMI la plus haute), arrondie au demi-mètre : on reste à ± 1 m de ce que ce joueur doit parcourir.
  const PROG_EXERCISES = {
    n3030: { label: 'Fractionné navette 30"/30"', short: '30"/30"', efforts: [30] },
    n1515: { label: 'Fractionné navette 15"/15"', short: '15"/15"', efforts: [15] },
    pyramide: { label: 'Fractionné navette Pyramide (50"-10" / 40"-20" / 30"-30" / 20"-40" / 10"-50")', short: 'Pyramide', efforts: [50, 40, 30, 20, 10] },
  };
  const PROG_MAX_GAP = 2;
  const PROG_KEY = 'suivi-programmation';
  const progState = (() => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(PROG_KEY)) || {}; } catch { saved = {}; }
    return { exercise: PROG_EXERCISES[saved.exercise] ? saved.exercise : 'n3030', percent: Number(saved.percent) || 100, excluded: new Set() };
  })();
  const saveProg = () => { try { localStorage.setItem(PROG_KEY, JSON.stringify({ exercise: progState.exercise, percent: progState.percent })); } catch { /* stockage indisponible */ } };
  const progLegs = (seconds, exercise) => (exercise === 'pyramide' && seconds >= 30 ? 3 : 2);
  const progDistance = (vmi, seconds, exercise, percent) => (vmi / 3.6) * seconds * (percent / 100) * 0.9 / progLegs(seconds, exercise);
  const metres = (value) => (value === null || !Number.isFinite(value) ? '—' : `${(Math.round(value * 2) / 2).toLocaleString('fr-FR')} m`);

  function programmingPlan(state = progState) {
    const config = PROG_EXERCISES[state.exercise];
    const players = admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
    const withVmi = [];
    const missing = [];
    players.forEach((player) => {
      const test = lastTest(player.id, 'vmi');
      if (!test || !Number.isFinite(test.value) || test.value <= 0) { missing.push(player); return; }
      const distances = config.efforts.map((seconds) => progDistance(test.value, seconds, state.exercise, state.percent));
      withVmi.push({ player, vmi: test.value, date: test.date, distances, included: !state.excluded.has(player.id) });
    });
    const ranked = withVmi.filter((item) => item.included).sort((a, b) => b.vmi - a.vmi || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const groups = vmiGroups(ranked.map((item) => item.vmi), PROG_MAX_GAP).map((indexes, index) => ({ index, members: indexes.map((position) => ranked[position]) }));
    groups.forEach((group) => {
      group.distances = config.efforts.map((_, effort) => {
        if (!group.members.length) return null;
        return group.members[0].distances[effort];
      });
    });
    return { config, withVmi, missing, groups, ranked };
  }

  function renderProgramming() {
    const plan = programmingPlan();
    const { config } = plan;
    const chips = Object.entries(PROG_EXERCISES).map(([key, item]) => `<button type="button" class="btn ${key === progState.exercise ? '' : 'button-secondary'} secure-small" data-prog-exercise="${key}">${html(item.short)}</button>`).join('');
    const percents = [80, 85, 90, 95, 100, 105, 110, 115, 120].map((value) => `<option value="${value}" ${value === progState.percent ? 'selected' : ''}>${value} %</option>`).join('');
    const settings = `<p class="secure-muted prog-help">Groupes faits automatiquement : au plus ${PROG_MAX_GAP} km/h d’écart de VMI dans chaque groupe, le moins de groupes possible, de tailles aussi proches que possible.</p>`;
    const effortHead = config.efforts.map((seconds) => `${seconds}"`);
    const groupCard = (group) => {
      const distances = config.efforts.length === 1
        ? `<p class="prog-distance">${metres(group.distances[0])}</p><p class="prog-distance-sub">par longueur, à faire en ${config.efforts[0]}"${group.members.length ? ` · distance de ${html(group.members[0].player.display_name)}` : ''}</p>`
        : `${group.members.length ? `<p class="prog-distance-sub">Distances de ${html(group.members[0].player.display_name)}</p>` : ''}<table class="prog-pyr"><tbody>${config.efforts.map((seconds, effort) => `<tr><th>${seconds}" d’effort</th><td>${metres(group.distances[effort])}</td><td class="secure-muted">${progLegs(seconds, progState.exercise)} longueurs</td></tr>`).join('')}</tbody></table>`;
      const members = group.members.length ? `<ul>${group.members.map((item) => `<li>${playerLink(item.player)}<span>${fr(item.vmi, 1)} km/h</span></li>`).join('')}</ul>` : '<p class="secure-muted">Aucun joueur</p>';
      return `<article class="prog-group prog-g${group.index + 1}"><header><strong>Groupe ${group.index + 1}</strong><span>${group.members.length} joueur${group.members.length > 1 ? 's' : ''} · VMI ${group.members.length > 1 && group.members[0].vmi !== group.members.at(-1).vmi ? `${fr(group.members.at(-1).vmi, 1)} à ${fr(group.members[0].vmi, 1)}` : fr(group.members[0].vmi, 1)} km/h</span></header>${distances}${members}</article>`;
    };
    const rows = plan.withVmi.sort((a, b) => b.vmi - a.vmi).map((item) => {
      const group = plan.groups.find((entry) => entry.members.includes(item));
      return `<tr class="${item.included ? '' : 'prog-off'}"><td><label class="prog-check"><input type="checkbox" data-prog-include="${html(item.player.id)}" ${item.included ? 'checked' : ''}> ${html(item.player.display_name)}</label></td><td>${fr(item.vmi, 1)}</td><td>${fr(item.vmi / 3.6, 2)}</td>${item.distances.map((value) => `<td>${metres(value)}</td>`).join('')}<td>${group ? `<span class="prog-tag prog-g${group.index + 1}">G${group.index + 1}</span>` : '<span class="secure-muted">absent</span>'}</td><td class="secure-muted">${dateText(item.date)}</td></tr>`;
    }).join('');
    const missing = plan.missing.length ? `<p class="prog-missing"><strong>VMI manquante (${plan.missing.length}) :</strong> ${plan.missing.map((player) => playerLink(player)).join(', ')}. Ajoute-la dans la fiche joueur (onglet Morpho, « + Ajouter une mesure »).</p>` : '';
    return `<div class="secure-title"><div><p class="eyebrow page-label">TRAVAIL ATHLÉTIQUE · PUISSANCE AÉROBIE</p><h1>Programmation</h1><p>Groupes et distances calculés à partir de la dernière VMI (test 30-15 IFT) de chaque joueur.</p></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-prog-print>Imprimer</button></div></div>
<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">EXERCICE</p><h2>${html(config.label)}</h2></div></div><div class="prog-chips">${chips}</div><div class="prog-settings"><label class="secure-field">Pourcentage de travail (% de la VMI)<select data-prog-percent>${percents}</select></label></div>${settings}</section>
<section class="secure-panel prog-print"><div class="secure-title"><div><p class="eyebrow">GROUPES DE TRAVAIL · ${progState.percent} % VMI</p><h2>${html(config.label)}</h2><p>${plan.ranked.length} joueur${plan.ranked.length > 1 ? 's' : ''} · distance d’une longueur de navette, à placer entre les plots.</p></div></div><div class="prog-groups">${plan.groups.map(groupCard).join('')}</div>${missing}</section>
<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">DÉTAIL PAR JOUEUR</p><h2>Distances individuelles</h2><p>Décoche un joueur absent ou blessé : les groupes se recalculent.</p></div></div><div class="tablewrap"><table class="secure-table prog-table"><thead><tr><th>JOUEUR</th><th>VMI (KM/H)</th><th>M/S</th>${effortHead.map((label) => `<th>${label}</th>`).join('')}<th>GROUPE</th><th>TEST DU</th></tr></thead><tbody>${rows || `<tr><td colspan="${5 + config.efforts.length}" class="secure-muted">Aucune VMI enregistrée.</td></tr>`}</tbody></table></div><p class="secure-muted prog-help">Calcul : VMI ÷ 3,6 × durée de l’effort × % de travail, moins 10 % pour les demi-tours, divisé par 2 (aller-retour)${progState.exercise === 'pyramide' ? ', ou par 3 pour les efforts de 30" et plus' : ''}. Chaque groupe court la distance de son meilleur joueur. Distances arrondies au demi-mètre.</p></section>`;
  }
  function printProgramming() {
    one('#print-report')?.remove();
    const body = one('.prog-print')?.outerHTML || '';
    document.body.insertAdjacentHTML('beforeend', `<div id="print-report"><div class="full-sheet prog-sheet">${body}</div></div>`);
    document.body.classList.add('printing-report');
    const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    const previousTitle = document.title;
    document.title = `Programmation · ${PROG_EXERCISES[progState.exercise].short} · ${progState.percent} %`;
    setTimeout(() => { window.print(); document.title = previousTitle; }, 150);
  }
  document.addEventListener('click', (event) => {
    const exercise = event.target.closest?.('[data-prog-exercise]');
    if (exercise) { progState.exercise = exercise.dataset.progExercise; saveProg(); renderAdmin(); return; }
    if (event.target.closest?.('[data-prog-print]')) printProgramming();
  });
  document.addEventListener('change', (event) => {
    const target = event.target;
    if (!target.closest?.('#secure-content')) return;
    if (target.matches('[data-prog-percent]')) progState.percent = Number(target.value) || 100;
    else if (target.matches('[data-prog-include]')) {
      if (target.checked) progState.excluded.delete(target.dataset.progInclude); else progState.excluded.add(target.dataset.progInclude);
    } else return;
    saveProg();
    const scroll = window.scrollY;
    renderAdmin();
    window.scrollTo(0, scroll);
  });

  // ═══════════════ Tests physiques, FMS, plis cutanés, toile d’araignée ═══════════════
  // Chaque test garde toutes ses mesures datées (table player_tests). VMA et VMI saisies avec les mesures
  // (taille, poids…) sont reprises automatiquement. Écriture réservée aux administrateurs.
  let testsView = 'results';
  let testsCat = '';
  let testsRankKey = '';
  let profileTestCat = '';
  let radarView = 'global';
  let testEntryKey = 'vma';
  let testEntryDate = '';
  let importState = { source: 'sprint', date: '', jump: 'cmj', file: '', headers: [], rows: [], mapping: {} };
  const FMS_CAT = 'FMS';
  const BODY_CAT = 'Plis cutanés';
  const tv = (value) => (value === null || value === undefined || value === '' ? '—' : Number(value).toLocaleString('fr-FR', { maximumFractionDigits: 2 }));
  const testSettings = () => admin.testSettings || { hidden: [], custom: [] };
  const activePlayers = () => admin.players.filter((player) => player.active);
  const testInfo = () => testIndex(testSettings());
  const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
  const confirmDialog = (title, text, onConfirm) => {
    const dialog = openDialog(`<form id="confirm-form"><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer</button></div></form>`);
    one('#confirm-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const message = await onConfirm();
      if (message) { one('#dialog-error', dialog).textContent = message; return; }
      dialog.close();
      await loadAdmin(); renderAdmin();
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

  // ——— Onglet « Tests » ———
  function renderTests() {
    if (!admin.testsReady) {
      return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">PRÉPARATION PHYSIQUE</p><h2>Tests physiques</h2><p>Le script « 2026-12-09_tests_physiques.sql » doit d’abord être exécuté dans Supabase.</p></div></div></section>`;
    }
    const views = [['results', 'Résultats'], ...(readOnly ? [] : [['entry', 'Saisie collective'], ['import', 'Import'], ['manage', 'Gérer les tests']])];
    if (!views.some(([key]) => key === testsView)) testsView = 'results';
    const body = testsView === 'entry' ? renderTestEntry() : testsView === 'import' ? renderTestImport() : testsView === 'manage' ? renderTestManage() : renderTestResults();
    return `<div class="secure-title"><div><p class="eyebrow page-label">PRÉPARATION PHYSIQUE</p><h1>Tests physiques</h1><p class="help-text">Toutes les mesures sont gardées et datées : plusieurs passages par saison sont possibles.</p></div></div>${chipGroup(views, testsView, 'tests-view', 'view', 'Affichage')}${body}`;
  }

  function renderTestResults() {
    const names = categoryNames();
    if (!names.includes(testsCat)) testsCat = names[0];
    const players = activePlayers();
    let table;
    let note = 'Dernière mesure de chaque test ; ×n = nombre de mesures dans l’historique (détail dans la fiche du joueur, partie « Tests physiques »).';
    if (testsCat === FMS_CAT) {
      const rows = players.map((player) => {
        const fms = lastFms(player.id);
        if (!fms) return `<tr><td>${playerLink(player)}</td><td colspan="4" class="secure-muted">Aucune évaluation</td></tr>`;
        return `<tr><td>${playerLink(player)}</td><td><strong class="${fms.total !== null && fms.total <= 14 ? 'delta-down' : ''}">${fms.total ?? '—'}</strong> / 21</td><td>${fms.asymmetries}</td><td>${fms.painful ? `<span class="delta-down">${fms.painful}</span>` : '0'}</td><td>${dateText(fms.date)}</td></tr>`;
      }).join('');
      table = `<thead><tr><th>JOUEUR</th><th>SCORE FMS</th><th>ASYMÉTRIES G/D</th><th>DOULEURS</th><th>DATE</th></tr></thead><tbody>${rows}</tbody>`;
      note = `${FMS_METHOD} Saisie dans la fiche du joueur.`;
    } else if (testsCat === BODY_CAT) {
      const rows = players.map((player) => {
        const last = bodyHistory(player).at(-1);
        if (!last) return `<tr><td>${playerLink(player)}</td><td colspan="${SKINFOLDS.length + 3}" class="secure-muted">Aucune mesure</td></tr>`;
        return `<tr><td>${playerLink(player)}</td>${SKINFOLDS.map(([key]) => `<td>${tv(last.values[key])}</td>`).join('')}<td>${last.sum4 ? tv(last.sum4) : '—'}</td><td><strong>${last.fat != null ? `${tv(last.fat)} %` : '—'}</strong></td><td>${dateText(last.date)}</td></tr>`;
      }).join('');
      table = `<thead><tr><th>JOUEUR</th>${SKINFOLDS.map(([, label]) => `<th>${label.toUpperCase()}<br><small>mm</small></th>`).join('')}<th>SOMME</th><th>MASSE GRASSE</th><th>DATE</th></tr></thead><tbody>${rows}</tbody>`;
      note = `${BODY_METHOD} Saisie dans la fiche du joueur.`;
    } else {
      // Seuls les tests déjà mesurés sont affichés (les autres restent disponibles dans la saisie).
      const all = testsOf(testsCat);
      const tests = all.filter(([key]) => players.some((player) => lastTest(player.id, key)));
      const empty = all.filter((test) => !tests.includes(test)).map(([, label]) => label);
      if (empty.length) note += ` Pas encore de mesure : ${empty.join(', ')}.`;
      if (!tests.length) table = '<tbody><tr><td class="secure-muted">Aucune mesure dans cette catégorie. Utilise « Saisie collective » ou « Import ».</td></tr></tbody>';
      const rows = players.map((player) => `<tr><td>${playerLink(player)}</td>${tests.map(([key]) => {
        const history = testHistory(player.id, key);
        const last = history.at(-1);
        return `<td title="${last ? html(dateText(last.date)) : ''}">${last ? `<strong>${tv(last.value)}</strong>${history.length > 1 ? ` <small class="secure-muted">×${history.length}</small>` : ''}` : '<span class="secure-muted">—</span>'}</td>`;
      }).join('')}</tr>`).join('');
      const mean = `<tr class="test-mean"><td><strong>Moyenne</strong></td>${tests.map(([key]) => `<td><strong>${tv(teamMean(key))}</strong></td>`).join('')}</tr>`;
      if (tests.length) table = `<thead><tr><th>JOUEUR</th>${tests.map(([, label, unit, lower]) => `<th title="${lower ? 'Plus bas = meilleur' : 'Plus haut = meilleur'}">${html(label.toUpperCase())}${unit ? `<br><small>${html(unit)}</small>` : ''}</th>`).join('')}</tr></thead><tbody>${rows}${mean}</tbody>`;
    }
    return `${catChips(testsCat, 'tests-cat')}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">DERNIÈRES MESURES</p><h2>${html(testsCat)}</h2></div></div><div class="tablewrap"><table class="secure-table test-table">${table}</table></div><p class="growth-note">${note}</p></section>${renderTestRanking()}`;
  }

  // Classement de l’effectif sur un test (dernière mesure), du meilleur au moins bon.
  function renderTestRanking() {
    if (testsCat === FMS_CAT || testsCat === BODY_CAT) return '';
    const withData = testsOf(testsCat).filter(([key]) => activePlayers().some((player) => lastTest(player.id, key)));
    if (!withData.length) return '';
    const [key, label, unit, lower] = withData.find(([candidate]) => candidate === testsRankKey) || withData[0];
    const list = activePlayers().map((player) => ({ player, last: lastTest(player.id, key) })).filter((item) => item.last)
      .sort((a, b) => (lower ? a.last.value - b.last.value : b.last.value - a.last.value));
    const mean = teamMean(key);
    const rows = list.map((item, index) => {
      const gap = mean === null ? null : item.last.value - mean;
      const good = gap !== null && (lower ? gap <= 0 : gap >= 0);
      return `<tr><td>${index + 1}</td><td>${playerLink(item.player)}</td><td><strong>${tv(item.last.value)}</strong></td><td>${gap === null ? '—' : `<span class="${good ? 'delta-up' : 'delta-down'}">${gap > 0 ? '+' : ''}${tv(gap)}</span>`}</td><td>${dateText(item.last.date)}</td></tr>`;
    }).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CLASSEMENT</p><h2>${html(label)}${unit ? ` (${html(unit)})` : ''}</h2><p>${lower ? 'Plus bas = meilleur.' : 'Plus haut = meilleur.'} Moyenne de l’effectif : ${tv(mean)}</p></div></div>${chipGroup(withData.map(([k, l]) => [k, l]), key, 'tests-rank', 'key', 'Test classé')}<div class="tablewrap"><table class="secure-table"><thead><tr><th>#</th><th>JOUEUR</th><th>RÉSULTAT</th><th>ÉCART À LA MOYENNE</th><th>DATE</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }

  const testOptions = (selected) => testCatalog(testSettings()).map(([cat, tests]) => `<optgroup label="${html(cat)}">${tests.map(([key, label, unit]) => `<option value="${key}" ${key === selected ? 'selected' : ''}>${html(label)}${unit ? ` (${html(unit)})` : ''}</option>`).join('')}</optgroup>`).join('');
  function renderTestEntry() {
    const index = testInfo();
    const visible = testCatalog(testSettings()).flatMap(([, tests]) => tests.map(([key]) => key));
    if (!visible.includes(testEntryKey)) testEntryKey = visible[0];
    if (!testEntryDate) testEntryDate = todayKey();
    const rows = activePlayers().map((player) => {
      const current = testHistory(player.id, testEntryKey).find((item) => item.date === testEntryDate && item.id);
      const last = lastTest(player.id, testEntryKey);
      return `<tr><td>${playerLink(player)}</td><td><input class="test-entry-input" type="text" inputmode="decimal" autocomplete="off" data-test-entry="${html(player.id)}" value="${current ? html(String(current.value).replace('.', ',')) : ''}" aria-label="Résultat de ${html(player.display_name)}"></td><td class="secure-muted">${last ? `${tv(last.value)} le ${shortDate(last.date)}` : 'aucune mesure'}</td></tr>`;
    }).join('');
    const unit = index[testEntryKey]?.unit;
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">JOUR DE TESTS</p><h2>Saisie collective</h2><p>Choisis le test et la date, puis note le résultat de chaque joueur. Une nouvelle date s’ajoute à l’historique sans effacer les précédentes ; une case vide n’enregistre rien.</p></div></div><div class="measure-fields"><label class="secure-field">Test<select data-test-entry-key>${testOptions(testEntryKey)}</select></label><label class="secure-field">Date<input type="date" data-test-entry-date value="${html(testEntryDate)}"></label></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>JOUEUR</th><th>RÉSULTAT${unit ? ` (${html(unit)})` : ''}</th><th>DERNIÈRE MESURE</th></tr></thead><tbody>${rows}</tbody></table></div><div class="secure-actions"><button class="btn" data-action="save-test-entry">Enregistrer les résultats</button></div></section>`;
  }
  async function saveTestEntry() {
    const values = [];
    let invalid = 0;
    many('[data-test-entry]').forEach((input) => {
      if (!input.value.trim()) return;
      const value = parseNumber(input.value);
      if (value === null) { invalid += 1; return; }
      values.push({ player_id: input.dataset.testEntry, test_key: testEntryKey, measured_on: testEntryDate, value, source: 'Saisie' });
    });
    if (invalid) { toast(`${plural(invalid, 'résultat')} illisible${invalid > 1 ? 's' : ''} : écris un nombre (ex. 12,5).`); return; }
    if (!values.length) { toast('Aucun résultat à enregistrer.'); return; }
    const { error } = await client.from('player_tests').upsert(values, { onConflict: 'player_id,test_key,measured_on' });
    if (error) { toast('Enregistrement impossible.'); return; }
    await loadAdmin(); renderAdmin();
    toast(`${plural(values.length, 'résultat')} enregistré${values.length > 1 ? 's' : ''} (${testInfo()[testEntryKey]?.label || ''}).`);
  }

  // ——— Import MySprint / MyJump / fichier CSV ou Excel ———
  const IMPORT_SOURCES = [['sprint', 'MySprint (sprint, profil force-vitesse)'], ['jump', 'MyJump (CMJ, SJ, DJ, broad jump)'], ['autre', 'Autre fichier CSV / Excel']];
  const JUMP_TYPES = [['cmj', 'CMJ'], ['sj', 'Squat jump'], ['dj', 'Drop jump'], ['bj', 'Broad jump']];
  const JUMP_FIELDS = [['J:h', 'Hauteur'], ['J:tv', 'Temps de vol'], ['J:tc', 'Temps de contact'], ['J:rsi', 'RSI'], ['J:pm', 'Puissance max'], ['J:dist', 'Distance']];
  async function readTableFile(file) {
    const buffer = await file.arrayBuffer();
    if (/\.xlsx$/i.test(file.name)) return rowsToObjects(await window.SuiviExcel.readXlsx(buffer));
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch (error) { text = new TextDecoder('windows-1252').decode(buffer); }
    return parseCsv(text);
  }
  const importPlan = () => planImport({ rows: importState.rows, headers: importState.headers, mapping: importState.mapping, players: admin.players, defaultDate: importState.date || todayKey(), defaultJump: importState.jump, index: testInfo() });
  function renderTestImport() {
    if (!importState.date) importState.date = todayKey();
    const option = (list, current) => list.map(([key, label]) => `<option value="${key}" ${key === current ? 'selected' : ''}>${html(label)}</option>`).join('');
    let mapping = '';
    if (importState.headers.length) {
      const plan = importPlan();
      const select = (header) => {
        const current = importState.mapping[header];
        const opt = (key, label) => `<option value="${html(key)}" ${current === key ? 'selected' : ''}>${html(label)}</option>`;
        return `<select data-import-map="${html(header)}" aria-label="Correspondance ${html(header)}">${opt('ign', '— ignorer —')}<optgroup label="Identification">${opt('name', 'Nom complet')}${opt('first', 'Prénom')}${opt('last', 'Nom')}${opt('date', 'Date')}${opt('type', 'Type de saut')}</optgroup><optgroup label="Saut (selon le type de la ligne)">${JUMP_FIELDS.map(([key, label]) => opt(key, label)).join('')}</optgroup>${opt('vmax@ms', 'V max en m/s (convertie en km/h)')}${testCatalog(testSettings()).map(([cat, tests]) => `<optgroup label="${html(cat)}">${tests.map(([key, label, unit]) => opt(key, `${label}${unit ? ` (${unit})` : ''}`)).join('')}</optgroup>`).join('')}</select>`;
      };
      const example = (header) => { const value = importState.rows.find((row) => row[header] !== null && row[header] !== undefined)?.[header]; return value === undefined ? '' : String(value).slice(0, 20); };
      mapping = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CORRESPONDANCE DES COLONNES</p><h2>${html(importState.file)}</h2><p>${plural(importState.rows.length, 'ligne')} dans le fichier. Vérifie chaque colonne avant d’importer.</p></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>COLONNE DU FICHIER</th><th>EXEMPLE</th><th>DONNÉE DE L’APPLI</th></tr></thead><tbody>${importState.headers.map((header) => `<tr><td>${html(header)}</td><td class="secure-muted">${html(example(header))}</td><td>${select(header)}</td></tr>`).join('')}</tbody></table></div><p>${plural(plan.list.length, 'mesure')} prête${plan.list.length > 1 ? 's' : ''} pour ${plural(plan.players, 'joueur')}.${plan.unknown.length ? ` <span class="delta-down">Noms non reconnus : ${html(plan.unknown.slice(0, 8).join(', '))}${plan.unknown.length > 8 ? '…' : ''}</span> (ils doivent être écrits comme dans l’effectif).` : ''} Plusieurs essais le même jour : le meilleur est gardé.</p><div class="secure-actions"><button class="btn button-secondary" data-action="cancel-test-import">Annuler</button><button class="btn" data-action="run-test-import" ${plan.list.length ? '' : 'disabled'}>Importer ${plural(plan.list.length, 'mesure')}</button></div></section>`;
    }
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">IMPORT</p><h2>Importer des résultats</h2><p>Exporte les données depuis l’application (CSV ou Excel .xlsx), puis choisis le fichier. Les colonnes sont reconnues automatiquement ; les joueurs sont retrouvés par leur nom.</p></div></div><div class="measure-fields"><label class="secure-field">Source<select data-import-field="source">${option(IMPORT_SOURCES, importState.source)}</select></label><label class="secure-field">Date si absente du fichier<input type="date" data-import-field="date" value="${html(importState.date)}"></label><label class="secure-field">Type de saut si absent du fichier<select data-import-field="jump">${option(JUMP_TYPES, importState.jump)}</select></label><label class="secure-field">Fichier<input type="file" accept=".csv,.txt,.xlsx" data-import-file></label></div></section>${mapping}`;
  }
  async function loadImportFile(file) {
    try {
      const { headers, rows } = await readTableFile(file);
      if (!headers.length) throw new Error('vide');
      const index = testInfo();
      importState = { ...importState, file: file.name, headers, rows, mapping: Object.fromEntries(headers.map((header) => [header, guessColumn(header, importState.source, index)])) };
    } catch (error) {
      toast('Fichier illisible. Enregistre-le en CSV ou en Excel (.xlsx).');
      importState = { ...importState, file: '', headers: [], rows: [], mapping: {} };
    }
    renderAdmin();
  }
  async function runTestImport() {
    const plan = importPlan();
    if (!plan.list.length) return;
    const source = importState.source === 'sprint' ? 'MySprint' : importState.source === 'jump' ? 'MyJump' : 'Import';
    const { error } = await client.from('player_tests').upsert(plan.list.map((item) => ({ ...item, source })), { onConflict: 'player_id,test_key,measured_on' });
    if (error) { toast('Import impossible.'); return; }
    importState = { ...importState, file: '', headers: [], rows: [], mapping: {} };
    testsView = 'results';
    await loadAdmin(); renderAdmin();
    toast(`${plural(plan.list.length, 'mesure')} importée${plan.list.length > 1 ? 's' : ''} pour ${plural(plan.players, 'joueur')}.`);
  }

  // ——— Tests de la saison : masquer un test prévu, ajouter un test ———
  function renderTestManage() {
    const settings = testSettings();
    const hidden = new Set(settings.hidden || []);
    const builtIn = window.SuiviCalc.TEST_CATALOG.map(([cat, tests]) => `<h3 class="test-manage-cat">${html(cat)}</h3><div class="team-filter">${tests.map(([key, label, unit]) => `<button class="btn ${hidden.has(key) ? 'button-secondary' : ''} secure-small" data-action="toggle-test" data-key="${key}" aria-pressed="${!hidden.has(key)}">${html(label)}${unit ? ` (${html(unit)})` : ''}${hidden.has(key) ? ' · masqué' : ''}</button>`).join('')}</div>`).join('');
    const custom = (settings.custom || []).map((test) => `<tr><td><strong>${html(test.label)}</strong>${test.unit ? ` (${html(test.unit)})` : ''}</td><td>${html(test.cat)}</td><td>${test.lower ? 'Plus bas = meilleur' : 'Plus haut = meilleur'}</td><td><div class="secure-actions"><button class="btn button-secondary secure-small" data-action="toggle-test" data-key="${test.key}">${hidden.has(test.key) ? 'Afficher' : 'Masquer'}</button><button class="btn button-secondary secure-small" data-action="delete-custom-test" data-key="${test.key}">Supprimer</button></div></td></tr>`).join('');
    const cats = [...new Set([...window.SuiviCalc.TEST_CATALOG.map(([cat]) => cat), ...(settings.custom || []).map((test) => test.cat)])];
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SAISON</p><h2>Tests prévus</h2><p>Touche un test pour le masquer s’il n’est pas fait cette saison (ses mesures sont gardées).</p></div></div>${builtIn}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">AJOUT</p><h2>Ajouter un test</h2><p>Pour un test qui n’est pas dans la liste (ex. Yo-Yo IR2, gainage, souplesse…).</p></div></div>${custom ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>TEST</th><th>CATÉGORIE</th><th>MEILLEUR SCORE</th><th></th></tr></thead><tbody>${custom}</tbody></table></div>` : ''}<form id="custom-test-form" class="measure-fields"><label class="secure-field">Nom du test<input name="label" required maxlength="40" placeholder="Ex. Yo-Yo IR2"></label><label class="secure-field">Unité<input name="unit" maxlength="12" placeholder="Ex. m, s, cm"></label><label class="secure-field">Catégorie<input name="cat" required maxlength="30" list="test-cats" value="Endurance"><datalist id="test-cats">${cats.map((cat) => `<option value="${html(cat)}">`).join('')}</datalist></label><label class="secure-field">Meilleur score<select name="lower"><option value="0">Plus haut = meilleur</option><option value="1">Plus bas = meilleur (chrono)</option></select></label></form><div class="secure-actions"><button class="btn" data-action="add-custom-test">Ajouter le test</button></div></section>`;
  }
  async function saveTestSettings(settings) {
    const { error } = await client.from('app_settings').upsert({ key: 'tests', value: settings, updated_at: new Date().toISOString() });
    if (error) { toast('Enregistrement impossible.'); return false; }
    admin.testSettings = settings;
    renderAdmin();
    return true;
  }
  function toggleTest(key) {
    const settings = testSettings();
    const hidden = new Set(settings.hidden || []);
    if (hidden.has(key)) hidden.delete(key); else hidden.add(key);
    saveTestSettings({ ...settings, hidden: [...hidden] });
  }
  async function addCustomTest() {
    const form = one('#custom-test-form');
    if (!form || !form.reportValidity()) return;
    const settings = testSettings();
    const label = form.elements.label.value.trim();
    const existing = Object.keys(testInfo());
    if (Object.values(testInfo()).some((test) => test.label.toLowerCase() === label.toLowerCase())) { toast('Ce test existe déjà.'); return; }
    const test = { key: customTestKey(label, existing), label, unit: form.elements.unit.value.trim(), cat: form.elements.cat.value.trim(), lower: form.elements.lower.value === '1' };
    if (await saveTestSettings({ ...settings, custom: [...(settings.custom || []), test] })) toast(`Test « ${label} » ajouté.`);
  }
  function deleteCustomTest(key) {
    const settings = testSettings();
    const test = (settings.custom || []).find((item) => item.key === key);
    if (!test) return;
    const count = (admin.tests || []).filter((row) => row.test_key === key).length;
    confirmDialog(`Supprimer le test « ${html(test.label)} » ?`, count ? `${plural(count, 'mesure')} de ce test ser${count > 1 ? 'ont' : 'a'} aussi supprimée${count > 1 ? 's' : ''}. Pour garder les mesures, masque plutôt le test.` : 'Aucune mesure n’a été saisie pour ce test.', async () => {
      if (count) {
        const { error } = await client.from('player_tests').delete().eq('test_key', key);
        if (error) return 'Suppression impossible.';
      }
      const next = { ...settings, custom: settings.custom.filter((item) => item.key !== key), hidden: (settings.hidden || []).filter((item) => item !== key) };
      const { error } = await client.from('app_settings').upsert({ key: 'tests', value: next, updated_at: new Date().toISOString() });
      return error ? 'Suppression impossible.' : '';
    });
  }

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
    return `<div class="tablewrap test-summary"><table class="secure-table"><thead><tr><th>TEST</th><th>DERNIÈRE</th>${portal ? '' : '<th>RANG DANS LE GROUPE</th>'}<th>DEPUIS LE DÉBUT DE SAISON</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">PRÉPARATION PHYSIQUE</p><h2>Tests physiques</h2></div></div>${playerTestSummary(player)}${catChips(profileTestCat, 'profile-test-cat')}${body}</section>`;
  }
  function openTestValueDialog(playerId, key) {
    const player = admin.players.find((item) => item.id === playerId);
    const info = testInfo()[key];
    if (!player || !info) return;
    const dialog = openDialog(`<form id="test-value-form"><h2>${html(info.label)}${info.unit ? ` (${html(info.unit)})` : ''}</h2><p>${html(player.display_name)}</p><div class="measure-fields"><label class="secure-field">Date<input name="date" type="date" required value="${todayKey()}"></label><label class="secure-field">Résultat<input name="value" required inputmode="decimal" autocomplete="off"></label></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#test-value-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const value = parseNumber(form.elements.value.value);
      if (value === null) { one('#dialog-error', dialog).textContent = 'Écris un nombre (ex. 12,5).'; return; }
      const { error } = await client.from('player_tests').upsert({ player_id: player.id, test_key: key, measured_on: form.elements.date.value, value, source: 'Saisie' }, { onConflict: 'player_id,test_key,measured_on' });
      if (error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible.'; return; }
      dialog.close();
      await loadAdmin(); renderAdmin();
      toast('Mesure enregistrée.');
    };
  }
  function deleteTestValue(id) {
    const row = (admin.tests || []).find((item) => item.id === id);
    if (!row) return;
    const info = testInfo()[row.test_key];
    confirmDialog('Supprimer cette mesure ?', `${html(info?.label || row.test_key)} : ${tv(row.value)} le ${html(dateText(row.measured_on))}.`, async () => {
      const { error } = await client.from('player_tests').delete().eq('id', id);
      return error ? 'Suppression impossible.' : '';
    });
  }
  // Suppression de toutes les valeurs d’une date (évaluation FMS ou mesure de plis).
  function deleteDatedValues(playerId, keys, date, label) {
    confirmDialog(`Supprimer ${label} du ${html(dateText(date))} ?`, '', async () => {
      const { error } = await client.from('player_tests').delete().eq('player_id', playerId).eq('measured_on', date).in('test_key', keys);
      return error ? 'Suppression impossible.' : '';
    });
  }

  function renderFmsCard(player) {
    const fms = lastFms(player.id);
    const head = `<div class="secure-title test-sub-title"><div><h3>Functional Movement Screen</h3></div><button class="btn button-secondary secure-small" data-action="new-fms" data-id="${html(player.id)}">+ Nouvelle évaluation</button></div>`;
    if (!fms) return `${head}<p class="secure-muted">Aucune évaluation FMS.</p><p class="growth-note">${FMS_METHOD}</p>`;
    const tile = (label, value, tone = '') => `<div class="metric-tile"><span>${label}</span><strong class="${tone}">${value}</strong></div>`;
    const rows = fms.rows.map((row) => `<tr><td>${html(row.label)}${row.asymmetry ? ' <span class="growth-chip growth-orange">asymétrie</span>' : ''}${row.painful ? ' <span class="growth-chip growth-red">douleur</span>' : ''}</td><td>${row.left ?? '—'}</td><td>${row.both ? row.right ?? '—' : ''}</td><td><strong>${row.score ?? '—'}</strong></td></tr>`).join('');
    const history = fms.history.length > 1 ? `<p class="secure-muted">Historique : ${fms.history.map(({ date, values }) => `${shortDate(date)} : ${fmsScore(values).total ?? '—'}/21`).join(' · ')}</p>` : '';
    return `${head}<div class="metric-grid">${tile(`Score · ${shortDate(fms.date)}`, `${fms.total ?? '—'} / 21`, fms.total !== null && fms.total <= 14 ? 'delta-down' : 'delta-up')}${tile('Asymétries G/D', fms.asymmetries, fms.asymmetries ? 'delta-down' : '')}${tile('Tests d’exclusion douloureux', fms.painful, fms.painful ? 'delta-down' : '')}</div><div class="tablewrap"><table class="secure-table"><thead><tr><th>TEST</th><th>GAUCHE / SCORE</th><th>DROITE</th><th>RETENU</th></tr></thead><tbody>${rows}</tbody></table></div>${history}<div class="secure-actions"><button class="btn button-secondary secure-small" data-action="delete-fms" data-id="${html(player.id)}" data-date="${fms.date}">Supprimer l’évaluation du ${shortDate(fms.date)}</button></div><p class="growth-note">${FMS_METHOD}</p>`;
  }
  function openFmsDialog(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const select = (name, label) => `<select name="${name}" aria-label="${html(label)}"><option value="">—</option>${[0, 1, 2, 3].map((score) => `<option>${score}</option>`).join('')}</select>`;
    const rows = FMS_TESTS.map(([key, label, both]) => `<tr><td>${html(label)}</td><td>${select(both ? `fms_${key}_g` : `fms_${key}`, `${label}${both ? ' gauche' : ''}`)}</td><td>${both ? select(`fms_${key}_d`, `${label} droite`) : ''}</td></tr>`).join('');
    const clearing = FMS_CLEARING.map(([key, label]) => `<label class="season-player"><input type="checkbox" name="fms_${key}"> ${html(label)}</label>`).join('');
    const dialog = openDialog(`<form id="fms-form"><h2>Évaluation FMS</h2><p>${html(player.display_name)}</p><label class="secure-field">Date<input name="date" type="date" required value="${todayKey()}"></label><div class="tablewrap"><table class="secure-table"><thead><tr><th>TEST</th><th>GAUCHE / SCORE</th><th>DROITE</th></tr></thead><tbody>${rows}</tbody></table></div><h3>Tests d’exclusion (cocher en cas de douleur)</h3><div class="season-players">${clearing}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#fms-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const date = form.elements.date.value;
      const rows = FMS_KEYS.map((key) => {
        const field = form.elements[key];
        const value = field.type === 'checkbox' ? (field.checked ? 1 : 0) : field.value === '' ? null : Number(field.value);
        return value === null ? null : { player_id: player.id, test_key: key, measured_on: date, value, source: 'FMS' };
      }).filter(Boolean);
      if (!rows.some((row) => FMS_TESTS.some(([key]) => row.test_key.startsWith(`fms_${key}`)))) { one('#dialog-error', dialog).textContent = 'Note au moins un test.'; return; }
      const { error } = await client.from('player_tests').upsert(rows, { onConflict: 'player_id,test_key,measured_on' });
      if (error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible.'; return; }
      dialog.close();
      await loadAdmin(); renderAdmin();
      toast('Évaluation FMS enregistrée.');
    };
  }

  function renderBodyCard(player) {
    const list = bodyHistory(player);
    const head = `<div class="secure-title test-sub-title"><div><h3>Plis cutanés et masse grasse</h3></div><button class="btn button-secondary secure-small" data-action="new-skinfold" data-id="${html(player.id)}">+ Nouvelle mesure</button></div>`;
    const thisMonth = list.some((row) => row.date.startsWith(todayKey().slice(0, 7)));
    const points = list.filter((row) => row.fat != null).map((row) => ({ date: row.date, value: row.fat }));
    const chart = points.length > 1 ? renderMetricTrend('Masse grasse (%)', points, '%', 1) : '';
    const rows = [...list].reverse().map((row) => `<tr><td>${dateText(row.date)}</td>${SKINFOLDS.map(([key]) => `<td>${tv(row.values[key])}</td>`).join('')}<td>${row.sum4 ? tv(row.sum4) : '—'}</td><td>${row.percent != null ? `${tv(row.percent)} %` : '—'}</td><td>${row.manual != null ? `${tv(row.manual)} %` : '—'}</td><td><button class="btn button-secondary secure-small" data-action="delete-skinfold" data-id="${html(player.id)}" data-date="${row.date}">Supprimer</button></td></tr>`).join('');
    return `${head}<p class="${thisMonth || !list.length ? 'secure-muted' : 'delta-down'}">${!list.length ? 'Aucune mesure.' : thisMonth ? 'Mesure du mois faite.' : 'Pas encore de mesure ce mois-ci.'}</p>${chart}${list.length ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th>${SKINFOLDS.map(([, label]) => `<th>${label.toUpperCase()}</th>`).join('')}<th>SOMME</th><th>% CALCULÉ</th><th>% MANUEL</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}<p class="growth-note">${BODY_METHOD}</p>`;
  }
  function openSkinfoldDialog(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const field = (name, label) => `<label class="secure-field">${label}<input name="${name}" inputmode="decimal" autocomplete="off"></label>`;
    const dialog = openDialog(`<form id="skinfold-form"><h2>Plis cutanés</h2><p>${html(player.display_name)}</p><label class="secure-field">Date<input name="date" type="date" required value="${todayKey()}"></label><div class="measure-fields">${SKINFOLDS.map(([key, label]) => field(key, `${label} (mm)`)).join('')}${field('mg_manual', 'Masse grasse mesurée autrement (%)')}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#skinfold-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const rows = [];
      for (const key of BODY_KEYS) {
        if (!form.elements[key].value.trim()) continue;
        const value = parseNumber(form.elements[key].value);
        if (value === null || value <= 0 || value > (key === 'mg_manual' ? 60 : 80)) { one('#dialog-error', dialog).textContent = 'Valeur impossible : vérifie les plis (en mm) et le pourcentage.'; return; }
        rows.push({ player_id: player.id, test_key: key, measured_on: form.elements.date.value, value, source: 'Plis' });
      }
      if (!rows.length) { one('#dialog-error', dialog).textContent = 'Renseigne au moins un pli.'; return; }
      const { error } = await client.from('player_tests').upsert(rows, { onConflict: 'player_id,test_key,measured_on' });
      if (error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible.'; return; }
      dialog.close();
      await loadAdmin(); renderAdmin();
      toast('Plis cutanés enregistrés.');
    };
  }

  // ——— Toile d’araignée : le joueur (0 = plus faible de l’effectif, 100 = meilleur) et la moyenne de l’équipe ———
  function radarData(view) {
    const players = activePlayers();
    const catalog = testCatalog(testSettings());
    const scoresOf = (key, lower) => squadScores(players.map((player) => lastTest(player.id, key)?.value ?? null), lower);
    if (view !== 'global') {
      return { players, axes: testsOf(view).map(([key, label, unit, lower]) => ({ label: unit ? `${label} (${unit})` : label, scores: scoresOf(key, lower) })) };
    }
    const today = todayKey();
    const from = shiftDays(today, -28);
    const sessionsById = new Map(admin.sessions.map((session) => [session.id, session]));
    const axes = catalog.map(([name, tests]) => {
      const perTest = tests.map(([key, , , lower]) => scoresOf(key, lower));
      return { label: name, scores: players.map((_, index) => { const value = meanOf(perTest.map((scores) => scores[index])); return value === null ? null : Math.round(value); }) };
    });
    axes.push({ label: 'FMS', scores: squadScores(players.map((player) => lastFms(player.id)?.total ?? null)) });
    axes.push({ label: 'Masse grasse', scores: squadScores(players.map((player) => bodyHistory(player).at(-1)?.fat ?? null), true) });
    axes.push({ label: 'Wellness', scores: players.map((player) => {
      const value = meanOf(admin.responses.filter((response) => response.player_id === player.id)
        .map((response) => ({ response, session: sessionsById.get(response.session_id) }))
        .filter(({ session }) => session && session.session_date >= from && session.session_date <= today)
        .map(({ session, response }) => wellnessFor(session, response).score));
      return value === null ? null : Math.round(value);
    }) });
    axes.push({ label: 'Charge', scores: players.map((player) => {
      const { ratio } = playerLoadMetrics(player);
      if (ratio === null) return null;
      const gap = ratio < 0.8 ? 0.8 - ratio : ratio > 1.3 ? ratio - 1.3 : 0;
      return Math.max(0, Math.round(100 - gap * 150));
    }) });
    axes.push({ label: 'Présence', scores: players.map((player) => { const rate = playerSeasonStats(player).trainingRate; return rate === null ? null : Math.round(rate); }) });
    axes.push({ label: 'Buts + passes', scores: squadScores(players.map((player) => { const stats = playerMatchStats(player.id); return stats.matches ? (stats.goals + stats.assists) / stats.matches : null; })) });
    return { players, axes };
  }
  function radarSvg(values, means, labels) {
    const cx = 170, cy = 135, r = 84, n = values.length;
    const point = (k, value) => [cx + Math.sin((k * 2 * Math.PI) / n) * r * value / 100, cy - Math.cos((k * 2 * Math.PI) / n) * r * value / 100];
    const poly = (list) => list.map((value, k) => point(k, value ?? 0).map((x) => x.toFixed(1)).join(',')).join(' ');
    let svg = `<svg class="radar-svg" viewBox="-44 0 428 270" role="img" aria-label="Toile d’araignée : joueur comparé à la moyenne de l’équipe">`;
    [25, 50, 75, 100].forEach((level) => { svg += `<polygon fill="none" stroke="#e2e8e1" points="${poly(values.map(() => level))}"/>`; });
    labels.forEach((label, k) => {
      const [x, y] = point(k, 100);
      const [lx, ly] = point(k, 120);
      svg += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e2e8e1"/><text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" font-size="${n > 10 ? 9 : 10.5}" text-anchor="${lx < cx - 5 ? 'end' : lx > cx + 5 ? 'start' : 'middle'}" fill="#1d2c26">${html(label.length > 24 ? `${label.slice(0, 23)}…` : label)}</text>`;
    });
    svg += `<polygon fill="none" stroke="#6b7a72" stroke-dasharray="4 3" stroke-width="2" points="${poly(means)}"/>`;
    svg += `<polygon fill="rgba(142,27,44,.22)" stroke="#8e1b2c" stroke-width="2.5" points="${poly(values)}"/>`;
    return `${svg}</svg><div class="radar-legend"><span><i class="radar-key"></i>Joueur</span><span><i class="radar-key radar-key-team"></i>Moyenne de l’équipe</span></div>`;
  }
  function renderPlayerRadar(player) {
    if (isPortal() || !admin.testsReady) return '';
    const views = [['global', 'Vue globale'], ...testCatalog(testSettings()).map(([name]) => [name, name])];
    if (!views.some(([key]) => key === radarView)) radarView = 'global';
    const { players, axes } = radarData(radarView);
    const index = players.findIndex((item) => item.id === player.id);
    if (index < 0) return '';
    const shown = axes.filter((axis) => axis.scores.some((score) => score !== null));
    const values = shown.map((axis) => axis.scores[index]);
    const means = shown.map((axis) => { const value = meanOf(axis.scores); return value === null ? null : Math.round(value); });
    const picker = `<label class="secure-field radar-picker">Données<select data-radar-view>${views.map(([key, label]) => `<option value="${html(key)}" ${key === radarView ? 'selected' : ''}>${html(label)}</option>`).join('')}</select></label>`;
    const chart = shown.length >= 3 ? radarSvg(values, means, shown.map((axis) => axis.label)) : '<p class="secure-muted">Il faut au moins 3 données mesurées dans l’effectif pour dessiner la toile.</p>';
    const table = shown.length ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>AXE</th><th>JOUEUR</th><th>ÉQUIPE</th></tr></thead><tbody>${shown.map((axis, k) => `<tr><td>${html(axis.label)}</td><td><strong>${values[k] ?? '—'}</strong></td><td>${means[k] ?? '—'}</td></tr>`).join('')}</tbody></table></div>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">PROFIL ATHLÉTIQUE</p><h2>Toile d’araignée</h2><p class="help-text">Chaque axe va de 0 (plus faible de l’effectif) à 100 (meilleur). Wellness, charge et présence sont notés sur une échelle absolue ; un axe sans donnée pour le joueur est à 0.</p></div>${picker}</div><div class="radar-layout"><div class="radar-chart">${chart}</div>${table}</div></section>`;
  }

  // ——— Suivi traumatologique de la saison (Effectif) ———
  function renderInjuryReport() {
    if (!admin.injuriesReady) return '';
    const list = admin.injuries || [];
    if (!list.length) return '';
    const today = todayKey();
    const days = list.reduce((sum, injury) => sum + injuryDaysOut(injury, today), 0);
    const count = (field, values) => values.map((value) => [value, list.filter((injury) => injury[field] === value).length]).filter(([, n]) => n);
    const block = (title, rows) => (rows.length ? `<div class="injury-split"><h3>${title}</h3>${rows.map(([label, n]) => `<div class="injury-bar"><span>${html(label)}</span><i style="width:${Math.round((n / list.length) * 100)}%"></i><strong>${n}</strong></div>`).join('')}</div>` : '');
    const byPlayer = new Map(admin.players.map((player) => [player.id, player]));
    const rows = [...list].sort((a, b) => b.injury_date.localeCompare(a.injury_date)).map((injury) => {
      const player = byPlayer.get(injury.player_id);
      const [label, tone] = INJURY_STATUS[injuryStatus(injury, today)];
      return `<tr><td>${dateText(injury.injury_date)}</td><td>${player ? playerLink(player) : '—'}</td><td class="cell-wrap">${html(injuryLabel(injury))}</td><td>${html(injury.severity || '—')}</td><td>${html(injury.mechanism || '—')}</td><td>${html(injury.context)}</td><td>${injuryDaysOut(injury, today)} j</td><td>${toneBadge(tone, label)}</td></tr>`;
    }).join('');
    const split = [
      block('Type', count('injury_type', INJURY_TYPES)),
      block('Contexte', count('context', INJURY_CONTEXTS)),
      admin.injuryExtraReady ? block('Mécanisme', count('mechanism', INJURY_MECHANISMS)) : '',
      admin.injuryExtraReady ? block('Gravité', count('severity', INJURY_SEVERITIES)) : '',
    ].join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SANTÉ · SAISON</p><h2>Suivi traumatologique</h2><p>${plural(list.length, 'blessure')} · ${plural(new Set(list.map((injury) => injury.player_id)).size, 'joueur')} touché${new Set(list.map((injury) => injury.player_id)).size > 1 ? 's' : ''} · ${plural(days, 'jour')} d’indisponibilité au total</p></div></div><div class="injury-splits">${split}</div><details class="injury-details"><summary>Toutes les blessures</summary><div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>JOUEUR</th><th>BLESSURE</th><th>GRAVITÉ</th><th>MÉCANISME</th><th>CONTEXTE</th><th>INDISPONIBILITÉ</th><th>ÉTAT</th></tr></thead><tbody>${rows}</tbody></table></div></details></section>`;
  }

  // ——— Import d’une liste de joueurs (copier-coller depuis un tableur) ———
  function openPlayersImportDialog() {
    const dialog = openDialog(`<form id="players-import-form"><h2>Importer une liste de joueurs</h2><p>Une ligne par joueur : <strong>Nom Prénom ; Poste ; N° ; date de naissance</strong>. Seul le nom est obligatoire. Les colonnes copiées depuis Excel (tabulations) fonctionnent aussi.</p><label class="secure-field">Liste<textarea name="list" rows="8" required placeholder="DUPONT Léo ; MDC ; 8 ; 14/03/2013"></textarea></label><p class="secure-muted" id="players-import-preview"></p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Importer</button></div></form>`);
    const form = one('#players-import-form', dialog);
    const known = new Set(admin.players.map((player) => nameKey(player.display_name)));
    const parse = () => form.elements.list.value.split(/\r?\n/).map((line) => line.split(/\t|;/).map((cell) => cell.trim())).filter((cells) => cells[0])
      .map(([name, position = '', number = '', birth = '']) => {
        const shirt = Number(number);
        const date = window.SuiviCalc.toIsoDate(birth);
        return { display_name: name.slice(0, 80), position: position.slice(0, 20), shirt_number: Number.isInteger(shirt) && shirt > 0 && shirt < 100 ? shirt : null, birth_date: date && date >= '2000-01-01' ? date : null };
      });
    const refresh = () => {
      const list = parse();
      const duplicates = list.filter((row) => known.has(nameKey(row.display_name))).length;
      one('#players-import-preview', dialog).textContent = list.length ? `${plural(list.length, 'joueur')} lu${list.length > 1 ? 's' : ''}${duplicates ? ` · ${duplicates} déjà dans l’effectif (ignoré${duplicates > 1 ? 's' : ''})` : ''}.` : '';
    };
    form.elements.list.addEventListener('input', refresh);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const list = parse().filter((row) => !known.has(nameKey(row.display_name)));
      if (!list.length) { one('#dialog-error', dialog).textContent = 'Aucun nouveau joueur à importer.'; return; }
      const rows = list.map((row) => (admin.growthReady ? row : { display_name: row.display_name, position: row.position, shirt_number: row.shirt_number }));
      const { error } = await client.from('players').insert(rows);
      if (error) { one('#dialog-error', dialog).textContent = 'Import impossible : vérifie les numéros (un numéro par joueur) et les noms.'; return; }
      dialog.close();
      await loadAdmin(); renderAdmin();
      toast(`${plural(rows.length, 'joueur')} ajouté${rows.length > 1 ? 's' : ''}.`);
    };
  }

  // ——— Statistiques vidéo (export Veo / Eyeball) d’un match ———
  function openVideoImportDialog(match) {
    if (!match) return;
    const sheet = (admin.matchPlayers || []).filter((row) => row.match_id === match.id);
    const dialog = openDialog(`<form id="video-import-form"><h2>Importer les statistiques vidéo</h2><p>${html(matchTitle(match))} · ${dateText(match.match_date)}</p><p>Choisis l’export joueurs de Veo ou Eyeball (CSV ou Excel .xlsx). Les joueurs sont retrouvés par leur nom ; toutes les colonnes chiffrées sont gardées.</p><label class="secure-field">Fichier<input name="file" type="file" accept=".csv,.txt,.xlsx" required></label><label class="secure-field">Colonne du nom<select name="nameColumn" disabled><option>Choisis d’abord le fichier</option></select></label><p class="secure-muted" id="video-preview"></p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit" disabled>Importer</button></div></form>`);
    const form = one('#video-import-form', dialog);
    let table = null;
    const plan = () => {
      if (!table) return { matched: [], unknown: [] };
      const nameColumn = form.elements.nameColumn.value;
      const findPlayer = window.SuiviCalc.playerMatcher(admin.players.filter((player) => sheet.some((item) => item.player_id === player.id)));
      const matched = [];
      const unknown = [];
      table.rows.forEach((row) => {
        const name = row[nameColumn];
        if (!name) return;
        const playerId = findPlayer(name);
        const inSheet = playerId && sheet.some((item) => item.player_id === playerId);
        if (!inSheet) { unknown.push(String(name)); return; }
        matched.push({ player_id: playerId, stats: videoRow(row, table.headers, [nameColumn]) });
      });
      return { matched, unknown };
    };
    const refresh = () => {
      const { matched, unknown } = plan();
      one('#video-preview', dialog).textContent = table ? `${plural(matched.length, 'joueur')} de la feuille de match reconnu${matched.length > 1 ? 's' : ''}${unknown.length ? ` · non trouvés (absents de la feuille ou nom différent) : ${unknown.slice(0, 8).join(', ')}${unknown.length > 8 ? '…' : ''}` : ''}.` : '';
      form.querySelector('[type="submit"]').disabled = !matched.length;
    };
    form.elements.file.addEventListener('change', async () => {
      const file = form.elements.file.files[0];
      if (!file) return;
      try {
        table = await readTableFile(file);
        if (!table.headers.length) throw new Error('vide');
      } catch (error) {
        table = null;
        one('#dialog-error', dialog).textContent = 'Fichier illisible. Enregistre-le en CSV ou en Excel (.xlsx).';
        refresh();
        return;
      }
      one('#dialog-error', dialog).textContent = '';
      const guess = table.headers.find((header) => guessColumn(header, 'autre') === 'name') || table.headers[0];
      form.elements.nameColumn.innerHTML = table.headers.map((header) => `<option ${header === guess ? 'selected' : ''}>${html(header)}</option>`).join('');
      form.elements.nameColumn.disabled = false;
      refresh();
    });
    form.elements.nameColumn.addEventListener('change', refresh);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const { matched } = plan();
      const results = await Promise.all(matched.map(({ player_id: playerId, stats }) => client.from('match_players')
        .update({ video_stats: stats }).eq('match_id', match.id).eq('player_id', playerId)));
      if (results.some((result) => result.error)) { one('#dialog-error', dialog).textContent = 'Import impossible.'; return; }
      dialog.close();
      await loadAdmin(); renderAdmin();
      toast(`Statistiques vidéo importées pour ${plural(matched.length, 'joueur')}.`);
    };
  }
  // Fiche joueur (staff) : toutes les statistiques vidéo, et pour un gardien les buts encaissés et clean sheets.
  function renderPlayerVideo(player) {
    if (isPortal() || !admin.videoReady) return '';
    const matchById = new Map((admin.matches || []).map((match) => [match.id, match]));
    const rows = (admin.matchPlayers || []).filter((row) => row.player_id === player.id && matchById.has(row.match_id));
    const summary = videoSummary(rows.map((row) => row.video_stats).filter(Boolean));
    const keeper = player.position === 'GB' || rows.some((row) => row.position === 'GB');
    let keeperBlock = '';
    if (keeper) {
      const played = rows.filter((row) => row.position === 'GB' && rowPlayed(row) && matchById.get(row.match_id).score_against !== null && matchById.get(row.match_id).score_against !== undefined);
      const conceded = played.reduce((sum, row) => sum + Number(matchById.get(row.match_id).score_against || 0), 0);
      const minutes = played.reduce((sum, row) => sum + (Number(row.minutes) || 0), 0);
      const clean = played.filter((row) => Number(matchById.get(row.match_id).score_against) === 0).length;
      const tile = (label, value) => `<div class="metric-tile"><span>${label}</span><strong>${value}</strong></div>`;
      keeperBlock = `<h3>Gardien de but</h3><div class="metric-grid">${tile('Matchs dans les buts', played.length)}${tile('Buts encaissés', conceded)}${tile('Clean sheets', clean)}${tile('Buts encaissés / 80 min', minutes ? fr(conceded / minutes * 80, 2) : '—')}</div>`;
    }
    if (!summary.matches && !keeperBlock) return '';
    const value = (row) => (row.kind === 'pair' ? `${tv(row.success)} / ${tv(row.attempts)} (${Math.round(row.rate)} %)` : row.kind === 'avg' ? `${tv(Math.round(row.value * 10) / 10)}${row.percent ? ' %' : ''} <span class="secure-muted">moy.</span>` : tv(row.value));
    const table = summary.matches ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>STATISTIQUE</th><th>TOTAL / MOYENNE</th><th>PAR MATCH</th></tr></thead><tbody>${summary.rows.map((row) => `<tr><td>${html(row.label)}</td><td><strong>${value(row)}</strong></td><td>${row.kind === 'sum' ? tv(Math.round(row.perMatch * 10) / 10) : '—'}</td></tr>`).join('')}</tbody></table></div>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">VIDÉO · VEO / EYEBALL</p><h2>Statistiques vidéo</h2><p>${summary.matches ? `${plural(summary.matches, 'match')} importé${summary.matches > 1 ? 's' : ''} (bouton « Statistiques vidéo » de la feuille de match).` : 'Aucun export vidéo importé pour ce joueur.'}</p></div></div>${keeperBlock}${table}</section>`;
  }

  function renderPlayerSeason(player) {
    const stats = playerSeasonStats(player);
    const item = (label, value) => `<div><span>${label}</span><strong>${value}</strong></div>`;
    const percent = (value) => (value === null ? '—' : `${fr(value, 0)} %`);
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SAISON</p><h2>${isPortal() ? 'Présences' : 'Présences et temps de jeu'}</h2></div></div><div class="season-grid"><div class="season-block"><h3>Entraînements</h3>${item('Présences', stats.trainingPresent)}${item('Absences', stats.trainingAbsent)}${item('Blessures', stats.trainingInjured)}${item('Taux de présence', percent(stats.trainingRate))}</div><div class="season-block"><h3>Matchs</h3>${item('Convoqué', stats.matchCalled)}${item('Non convoqué', stats.matchNotCalled)}${item('dont U15D2', stats.matchU15)}${item('dont blessé', stats.matchInjured)}</div>${admin.matchesSchemaReady || isPortal() ? '' : `<div class="season-block"><h3>Temps de jeu</h3>${item('U14R1', `${stats.u14Minutes} min`)}${item('U15D2', `${stats.u15Minutes} min`)}${item('Total', `${stats.totalMinutes} min`)}${item('Ratio', percent(stats.playRatio))}</div>`}</div></section>`;
  }

  // ——— Bilan d’un joueur sur une période au choix (impression ou « Enregistrer en PDF » du téléphone / ordinateur) ———
  // `month` est soit un mois « AAAA-MM », soit une période { start, end } (dates « AAAA-MM-JJ »).
  const reportRange = (month) => (typeof month === 'string'
    ? { start: `${month}-01`, end: shiftDays(`${new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1).toLocaleDateString('sv-SE').slice(0, 7)}-01`, -1) }
    : month);
  function reportTitle(month) {
    const range = reportRange(month);
    const long = (date) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
    const monthStart = range.start.slice(0, 7);
    // Un mois entier : « Bilan mensuel · Novembre 2026 » ; sinon « Bilan du 1er septembre au 9 décembre 2026 ».
    if (range.start === `${monthStart}-01` && range.end === reportRange(monthStart).end) {
      const label = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${monthStart}-15T12:00:00`));
      return `Bilan mensuel · ${label.charAt(0).toUpperCase()}${label.slice(1)}`;
    }
    const first = long(range.start).replace(/^1 /, '1er ');
    if (range.start === range.end) return `Bilan du ${first}`;
    // Même année : « du 1er septembre au 15 novembre 2026 ».
    return `Bilan du ${range.start.slice(0, 4) === range.end.slice(0, 4) ? first.replace(/ \d{4}$/, '') : first} au ${long(range.end).replace(/^1 /, '1er ')}`;
  }
  function playerMonthReport(player, month) {
    const range = reportRange(month);
    const inMonth = (date) => Boolean(date) && String(date).slice(0, 10) >= range.start && String(date).slice(0, 10) <= range.end;
    const sessionById = new Map(admin.sessions.map((session) => [session.id, session]));
    const monthSessions = admin.sessions.filter((session) => inMonth(session.session_date) && session.session_date <= todayKey());
    const records = admin.attendance.filter((item) => item.player_id === player.id && sessionById.has(item.session_id) && inMonth(sessionById.get(item.session_id).session_date) && sessionById.get(item.session_id).session_date <= todayKey());
    const trainingRecords = records.filter((item) => !isMatch(sessionById.get(item.session_id)) && countsInTotal(item.status));
    const attendance = {
      total: trainingRecords.length,
      present: trainingRecords.filter((item) => isPresentStatus(item.status)).length,
      absent: trainingRecords.filter((item) => item.status === 'absent').length,
      injured: trainingRecords.filter((item) => item.status === 'injured').length,
      u15: trainingRecords.filter((item) => item.status === 'called_u15' || item.status === 'called_u15r1').length,
    };
    const matchById = new Map((admin.matches || []).map((match) => [match.id, match]));
    const games = (admin.matchPlayers || []).filter((row) => row.player_id === player.id && matchById.has(row.match_id) && inMonth(matchById.get(row.match_id).match_date))
      .filter((row) => row.status === 'Titulaire' || rowPlayed(row))
      .map((row) => ({ row, match: matchById.get(row.match_id) }))
      .sort((a, b) => a.match.match_date.localeCompare(b.match.match_date));
    const loads = admin.workloadResponses.filter((response) => response.player_id === player.id && inMonth(sessionById.get(response.session_id)?.session_date))
      .map((response) => ({ response, session: sessionById.get(response.session_id) }))
      .sort((a, b) => a.session.session_date.localeCompare(b.session.session_date));
    const loadValues = loads.map(({ response }) => Number(response.training_load)).filter(Number.isFinite);
    const rpes = loads.map(({ response }) => Number(response.rpe)).filter(Number.isFinite);
    const wellness = admin.responses.filter((response) => response.player_id === player.id && inMonth(sessionById.get(response.session_id)?.session_date))
      .map((response) => wellnessScore(sessionById.get(response.session_id), response)).filter((value) => value !== null);
    // Période précédente de même durée (le mois précédent pour un bilan mensuel).
    const previousRange = typeof month === 'string'
      ? reportRange(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 2, 15).toLocaleDateString('sv-SE').slice(0, 7))
      : { start: shiftDays(range.start, -(dayDiff(range.start, range.end) + 1)), end: shiftDays(range.start, -1) };
    const inPrevious = (date) => Boolean(date) && date >= previousRange.start && date <= previousRange.end;
    const previousWellness = admin.responses.filter((response) => response.player_id === player.id && inPrevious(sessionById.get(response.session_id)?.session_date))
      .map((response) => wellnessScore(sessionById.get(response.session_id), response)).filter((value) => value !== null);
    const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
    // Charge par semaine (lundi) du mois.
    const weeks = new Map();
    loads.forEach(({ response, session }) => {
      const monday = shiftDays(session.session_date, -((new Date(`${session.session_date}T12:00:00`).getDay() + 6) % 7));
      weeks.set(monday, (weeks.get(monday) || 0) + (Number(response.training_load) || 0));
    });
    const injuries = (admin.injuries || []).filter((injury) => injury.player_id === player.id
      && injury.injury_date <= range.end && (!injury.return_date || injury.return_date >= range.start));
    return {
      monthSessions: monthSessions.length, attendance, games, loadTotal: loadValues.reduce((sum, value) => sum + value, 0),
      loadCount: loadValues.length, rpe: mean(rpes), weeks: [...weeks].sort((a, b) => a[0].localeCompare(b[0])),
      wellness: mean(wellness), wellnessMin: wellness.length ? Math.min(...wellness) : null, wellnessCount: wellness.length, previousWellness: mean(previousWellness), injuries,
    };
  }

  function renderMonthReport(player, month, comment) {
    const data = playerMonthReport(player, month);
    const title = reportTitle(month);
    const rate = data.attendance.total ? Math.round(data.attendance.present / data.attendance.total * 100) : null;
    // Le bilan est destiné à la famille : pas de temps de jeu.
    const goals = data.games.reduce((sum, { row }) => sum + (Number(row.goals) || 0), 0);
    const assists = data.games.reduce((sum, { row }) => sum + (Number(row.assists) || 0), 0);
    const tile = (label, value, sub = '') => `<div class="rp-tile"><span>${label}</span><strong>${value}</strong>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const trend = data.wellness !== null && data.previousWellness !== null ? `${data.wellness >= data.previousWellness ? '▲' : '▼'} ${fr(Math.abs(data.wellness - data.previousWellness), 0)} pts vs ${typeof month === 'string' ? 'mois précédent' : 'période précédente'}` : '';
    const maxWeek = Math.max(1, ...data.weeks.map(([, value]) => value));
    const weekBars = data.weeks.length
      ? `<div class="rp-weeks">${data.weeks.map(([monday, value]) => `<div class="rp-week"><span>Sem. du ${shortDate(monday)}</span><div class="rp-bar"><i style="width:${Math.round(value / maxWeek * 100)}%;background:${TONES[weekLoadTone(value)].bar}"></i></div><strong>${fr(value, 0)} UA</strong></div>`).join('')}</div>`
      : '<p class="rp-muted">Aucune charge saisie sur la période.</p>';
    const gameRows = data.games.length
      ? `<table class="rp-table"><thead><tr><th>Date</th><th>Match</th><th>Statut</th><th>Buts</th><th>Passes</th></tr></thead><tbody>${data.games.map(({ row, match }) => `<tr><td>${shortDate(match.match_date)}</td><td>${html(match.team)} · ${html(matchTitle(match))}${matchResult(match) ? ` (${scoreText(match)})` : ''}</td><td>${html(row.status)}</td><td>${Number(row.goals) || 0}</td><td>${Number(row.assists) || 0}</td></tr>`).join('')}</tbody></table>`
      : '<p class="rp-muted">Aucun match joué sur la période.</p>';
    const injuryBlock = data.injuries.length && !isPortal()
      ? `<section><h3>Blessures</h3><ul class="rp-list">${data.injuries.map((injury) => `<li>${dateText(injury.injury_date)} · ${html(injuryLabel(injury))} · ${INJURY_STATUS[injuryStatus(injury)][0]}${injury.return_date ? ` (retour le ${dateText(injury.return_date)})` : ''}</li>`).join('')}</ul></section>`
      : '';
    return `<article class="month-report"><header class="rp-head"><img src="logo.svg" alt=""><div><p>LYON-LA DUCHÈRE · U14</p><h1>${html(title)}</h1><h2>${html(player.display_name)}${player.position ? ` · ${html(player.position)}` : ''}</h2></div></header>
<section><h3>Présences aux entraînements</h3><div class="rp-tiles">${tile('Taux de présence', rate === null ? '—' : `${rate} %`, `${data.attendance.present} / ${data.attendance.total} séances`)}${tile('Absences', data.attendance.absent)}${tile('Blessé', data.attendance.injured)}${tile('Avec les U15', data.attendance.u15)}</div></section>
<section><h3>Matchs</h3><div class="rp-tiles">${tile('Matchs joués', data.games.length)}${tile('Buts', goals)}${tile('Passes décisives', assists)}</div>${gameRows}</section>
<section><h3>Charge d’entraînement</h3><div class="rp-tiles">${tile('Charge totale', `${fr(data.loadTotal, 0)} UA`, `${data.loadCount} séance${data.loadCount > 1 ? 's' : ''} saisie${data.loadCount > 1 ? 's' : ''}`)}${tile('RPE moyen', data.rpe === null ? '—' : `${fr(data.rpe, 1)} / 10`)}${tile('Moyenne / semaine', data.weeks.length ? `${fr(data.loadTotal / data.weeks.length, 0)} UA` : '—')}</div>${weekBars}</section>
<section><h3>Wellness (forme ressentie)</h3><div class="rp-tiles">${tile('Score moyen', data.wellness === null ? '—' : `${fr(data.wellness, 0)} %`, trend)}${tile('Score le plus bas', data.wellnessMin === null ? '—' : `${fr(data.wellnessMin, 0)} %`)}${tile('Questionnaires remplis', data.wellnessCount)}</div></section>
${injuryBlock}${comment ? `<section><h3>Le mot du staff</h3><p class="rp-comment">${html(comment)}</p></section>` : ''}
<footer class="rp-foot">Document généré le ${dateText(todayKey())} · Suivi U14 Lyon-La Duchère · Données personnelles : usage réservé au joueur et à sa famille.</footer></article>`;
  }

  function openMonthReportDialog(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const today = todayKey();
    const previous = new Date(); previous.setDate(1); previous.setMonth(previous.getMonth() - 1);
    const lastMonth = reportRange(previous.toLocaleDateString('sv-SE').slice(0, 7));
    const thisMonth = { start: `${today.slice(0, 7)}-01`, end: today };
    const seasonStart = activeSeason()?.starts_on && activeSeason().starts_on <= today ? activeSeason().starts_on : shiftDays(today, -90);
    const presets = { month: thisMonth, last: lastMonth, days30: { start: shiftDays(today, -29), end: today }, season: { start: seasonStart, end: today } };
    const initial = new Date().getDate() <= 7 ? lastMonth : thisMonth;
    const chip = (key, label) => `<button type="button" class="test-chip report-preset" data-report-preset="${key}">${label}</button>`;
    const dialog = openDialog(`<form id="report-form"><h2>Bilan</h2><p>${html(player.display_name)} · choisis la période (n’importe quelles dates).</p><div class="report-presets">${chip('month', 'Ce mois-ci')}${chip('last', 'Mois dernier')}${chip('days30', '30 derniers jours')}${chip('season', 'Depuis le début de la saison')}</div><div class="measure-fields"><label class="secure-field">Du<input type="date" name="start" required value="${initial.start}" max="${today}"></label><label class="secure-field">Au<input type="date" name="end" required value="${initial.end}" max="${today}"></label></div>${isPortal() ? '' : '<label class="secure-field">Le mot du staff <span class="secure-muted">(facultatif, imprimé dans le bilan)</span><textarea name="comment" rows="3" maxlength="800" placeholder="Ex. Très bonne période, investissement remarquable aux entraînements."></textarea></label>'}<p class="secure-error" id="dialog-error" role="alert"></p><p class="secure-muted">Le bilan s’ouvre en mode impression : choisis « Enregistrer en PDF » pour l’envoyer à la famille (par WhatsApp, e-mail…).</p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Créer le PDF</button></div></form>`);
    dialog.querySelectorAll('[data-report-preset]').forEach((button) => {
      button.onclick = () => {
        const range = presets[button.dataset.reportPreset];
        const form = one('#report-form', dialog);
        form.elements.start.value = range.start;
        form.elements.end.value = range.end;
      };
    });
    one('#report-form', dialog).onsubmit = (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const range = { start: form.elements.start.value, end: form.elements.end.value };
      if (!range.start || !range.end || range.start > range.end) { one('#dialog-error', dialog).textContent = 'La date de début doit précéder la date de fin.'; return; }
      // Un mois entier reste un « bilan mensuel » (comparaison avec le mois précédent).
      const month = range.start.endsWith('-01') && range.end === reportRange(range.start.slice(0, 7)).end ? range.start.slice(0, 7) : range;
      const markup = renderMonthReport(player, month, form.elements.comment?.value.trim() || '');
      dialog.close();
      one('#print-report')?.remove();
      document.body.insertAdjacentHTML('beforeend', `<div id="print-report">${markup}</div>`);
      document.body.classList.add('printing-report');
      const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      const previousTitle = document.title;
      document.title = `${reportTitle(month)} - ${player.display_name}`.replace(/ · /, ' ');
      setTimeout(() => { window.print(); document.title = previousTitle; }, 150);
    };
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-report-player]');
    if (button) openMonthReportDialog(button.dataset.reportPlayer);
  });

  // ——— Blessures ———
  const INJURY_TYPES = ['Musculaire', 'Entorse / articulaire', 'Contusion', 'Tendinite', 'Fracture', 'Croissance', 'Commotion', 'Autre'];
  const INJURY_CONTEXTS = ['Entraînement', 'Match', 'Hors football'];
  const INJURY_SEVERITIES = ['Légère', 'Modérée', 'Sévère'];
  const INJURY_MECHANISMS = ['Contact', 'Sans contact', 'Surutilisation'];
  const INJURY_STATUS = { out: ['Indisponible', 'red'], progressive: ['Reprise progressive', 'orange'], recovered: ['Rétabli', 'green'] };
  const currentInjury = (playerId) => (admin.injuries || []).find((injury) => injury.player_id === playerId && injuryStatus(injury) !== 'recovered') || null;
  const injuryLabel = (injury) => [injury.injury_type, injury.body_area].filter(Boolean).join(' · ');

  function renderInfirmary() {
    if (!admin.injuriesReady) return '';
    const today = todayKey();
    const rows = admin.players.filter((player) => player.active)
      .map((player) => ({ player, injury: currentInjury(player.id) }))
      .filter((row) => row.injury)
      .sort((a, b) => (injuryStatus(a.injury, today) === 'out' ? 0 : 1) - (injuryStatus(b.injury, today) === 'out' ? 0 : 1) || a.injury.injury_date.localeCompare(b.injury.injury_date));
    if (!rows.length) return '';
    return `<section class="secure-panel infirmary"><div class="secure-title"><div><p class="eyebrow">INFIRMERIE</p><h2>Joueurs blessés ou en reprise <span class="watch-count infirmary-count">${rows.length}</span></h2></div></div><ul class="watch-list">${rows.map(({ player, injury }) => {
      const status = injuryStatus(injury, today);
      const [label, tone] = INJURY_STATUS[status];
      const expected = injury.expected_return ? (injury.expected_return < today ? `retour prévu dépassé (${shortDate(injury.expected_return)})` : `retour prévu le ${shortDate(injury.expected_return)}`) : 'retour à définir';
      return `<li class="watch-row ${status === 'out' ? 'watch-high' : 'watch-medium'}"><span class="watch-dot" aria-hidden="true"></span><div class="watch-name">${playerLink(player)}<small>${label}</small></div><div class="watch-signals"><span class="watch-chip watch-chip-${tone === 'red' ? 'high' : 'medium'}">${html(injuryLabel(injury))}</span><span class="watch-chip injury-chip">${injuryDaysOut(injury, today)} j depuis le ${shortDate(injury.injury_date)}</span><span class="watch-chip injury-chip">${html(expected)}</span></div></li>`;
    }).join('')}</ul></section>`;
  }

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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SANTÉ</p><h2>Blessures</h2><p>${list.length ? `${list.length} blessure${list.length > 1 ? 's' : ''} · ${total} jour${total > 1 ? 's' : ''} d’indisponibilité au total` : 'Aucune blessure enregistrée.'}</p></div>${isPortal() && !admin.portalCanEdit ? '' : `<button class="btn" data-action="${isPortal() ? 'portal-' : ''}new-injury" data-id="${html(player.id)}">+ Déclarer une blessure</button>`}</div>${list.length ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>BLESSURE</th><th>CONTEXTE</th><th>ÉTAT</th><th>INDISPONIBILITÉ</th><th>REPRISE PROGRESSIVE</th><th>RETOUR COMPLET</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}</section>`;
  }

  function openInjuryDialog(playerId, injury, defaults = {}) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const editing = !!injury?.id;
    const value = (name) => html(injury?.[name] ?? defaults[name] ?? '');
    const option = (list, current) => list.map((item) => `<option ${item === current ? 'selected' : ''}>${html(item)}</option>`).join('');
    const dialog = openDialog(`<form id="injury-form"><h2>${editing ? 'Modifier la blessure' : 'Déclarer une blessure'}</h2><p>${html(player.display_name)}</p><div class="measure-fields"><label class="secure-field">Date de la blessure<input name="injury_date" type="date" required value="${value('injury_date') || todayKey()}"></label><label class="secure-field">Contexte<select name="context">${option(INJURY_CONTEXTS, injury?.context || defaults.context || 'Entraînement')}</select></label><label class="secure-field">Type<select name="injury_type">${option(INJURY_TYPES, injury?.injury_type || 'Musculaire')}</select></label><label class="secure-field">Zone<input name="body_area" maxlength="60" value="${value('body_area')}" placeholder="Ex. Ischio droit, cheville gauche"></label>${admin.injuryExtraReady ? `<label class="secure-field">Gravité<select name="severity"><option value="">Non précisée</option>${option(INJURY_SEVERITIES, injury?.severity || '')}</select></label><label class="secure-field">Mécanisme<select name="mechanism"><option value="">Non précisé</option>${option(INJURY_MECHANISMS, injury?.mechanism || '')}</select></label>` : ''}<label class="secure-field">Retour prévu<input name="expected_return" type="date" value="${value('expected_return')}"></label>${isPortal() ? '' : `<label class="secure-field">Reprise progressive dès le<input name="progressive_from" type="date" value="${value('progressive_from')}"></label>`}<label class="secure-field">Retour complet le<input name="return_date" type="date" value="${value('return_date')}"></label></div><label class="secure-field">${isPortal() ? 'Précisions pour le staff <span class="secure-muted">(comment c’est arrivé, avis du médecin…)</span>' : 'Notes <span class="secure-muted">(diagnostic, consignes, avis médical…)</span>'}<textarea name="notes" rows="3" maxlength="1000">${value('notes')}</textarea></label><p class="secure-muted">${isPortal() ? 'Le staff est prévenu : ' : ''}Tant que la blessure n’est pas rétablie, le joueur est noté « Blessé » dans les nouvelles séances et apparaît dans l’infirmerie du tableau de bord.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#injury-form', dialog).onsubmit = async (event) => {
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
        notes: form.elements.notes.value.trim(),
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
    const dialog = openDialog(`<form id="delete-injury-form"><h2>Supprimer cette blessure ?</h2><p>${html(injuryLabel(injury))} du ${dateText(injury.injury_date)}. Cette suppression est définitive.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer</button></div></form>`);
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

  // Nouvelle séance : les joueurs indisponibles sont notés « Blessé » d’office.
  async function markInjuredInSession(sessionId) {
    if (!admin.injuriesReady || !sessionId) return;
    const injured = admin.players.filter((player) => player.active && currentInjury(player.id) && injuryStatus(currentInjury(player.id)) === 'out');
    if (!injured.length) return;
    await client.from('session_attendance').upsert(injured.map((player) => ({ session_id: sessionId, player_id: player.id, status: 'injured', source: 'admin', updated_at: new Date().toISOString() })));
  }

  function openMeasurementDialog(playerId, measurement) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const editing = !!measurement;
    const field = (name, label, value, attrs) => `<label class="secure-field">${label}<input name="${name}" type="number" inputmode="decimal" ${attrs} value="${html(value ?? '')}"></label>`;
    const dialog = openDialog(`<form id="measurement-form"><h2>${editing ? 'Modifier la mesure' : 'Nouvelle mesure'}</h2><p>${html(player.display_name)}</p><label class="secure-field">Date<input name="measured_on" type="date" required value="${html(measurement?.measured_on || todayKey())}"></label><div class="measure-fields">${field('weight_kg', 'Poids (kg)', measurement?.weight_kg, 'min="20" max="150" step="0.1"')}${field('height_cm', 'Taille (cm)', measurement?.height_cm, 'min="100" max="220" step="0.5"')}${admin.growthReady ? field('sitting_height_cm', 'Taille assise (cm)', measurement?.sitting_height_cm, 'min="50" max="120" step="0.5"') : ''}${field('vma', 'VMA (km/h)', measurement?.vma, 'min="5" max="30" step="0.5"')}${field('vmi', 'VMI (km/h)', measurement?.vmi, 'min="5" max="30" step="0.5"')}</div><label class="secure-field">Note<input name="note" maxlength="240" value="${html(measurement?.note || '')}" placeholder="Ex. Test 30-15 IFT"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#measurement-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const read = (name) => (form.elements[name].value === '' ? null : Number(form.elements[name].value));
      const values = {
        player_id: player.id,
        measured_on: form.elements.measured_on.value,
        weight_kg: read('weight_kg'),
        height_cm: read('height_cm'),
        vma: read('vma'),
        vmi: read('vmi'),
        note: form.elements.note.value.trim(),
      };
      if (admin.growthReady) values.sitting_height_cm = read('sitting_height_cm');
      if ([values.weight_kg, values.height_cm, values.vma, values.vmi, values.sitting_height_cm ?? null].every((value) => value === null)) {
        one('#dialog-error', dialog).textContent = 'Renseigne au moins une valeur.';
        return;
      }
      if (!form.reportValidity()) return;
      const result = editing
        ? await client.from('player_measurements').update(values).eq('id', measurement.id)
        : await client.from('player_measurements').insert(values);
      if (result.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie les valeurs.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast(editing ? 'Mesure modifiée.' : 'Mesure ajoutée.');
    };
  }

  function openDeleteMeasurementDialog(measurement) {
    const dialog = openDialog(`<form id="delete-measurement-form"><h2>Supprimer cette mesure ?</h2><p>Mesure du ${dateText(measurement.measured_on)}. Cette suppression est définitive.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer</button></div></form>`);
    one('#delete-measurement-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const { error } = await client.from('player_measurements').delete().eq('id', measurement.id);
      if (error) {
        one('#dialog-error', dialog).textContent = 'Suppression impossible.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast('Mesure supprimée.');
    };
  }

  // ——— Matchs et feuilles de match (reprend le classeur « Statistiques U14R1 ») ———
  const TEAMS = ['U14R1', 'U15D2', 'U15R1', 'Amical'];
  const COMPETITIONS = ['Championnat', 'Coupe', 'Amical', 'Tournoi', 'Autre'];
  const MATCH_STATUSES = ['Titulaire', 'Remplaçant', 'Non convoqué', 'Blessé', 'Suspendu', 'Absent', 'Muté', 'U15-D2', 'U15-R1'];
  const POSITIONS = ['GB', 'DD', 'DC', 'DG', 'MDC', 'MC', 'MOC', 'MG', 'MD', 'AD', 'AG', 'BU'];
  // MG et MD ne sont acceptés par la base qu’après le script « 2026-12-01_composition.sql ».
  const positionOptions = () => (admin.lineupSchemaReady ? POSITIONS : POSITIONS.filter((position) => position !== 'MG' && position !== 'MD'));
  const PLAYED_STATUSES = new Set(['Titulaire', 'Remplaçant']);
  // Les joueurs et les parents ne voient pas le temps de jeu : le serveur leur envoie seulement « played » (a joué ou non).
  const rowPlayed = (row) => Number(row.minutes) > 0 || row.played === true;
  const HOME_AWAY = { DOM: 'Domicile', EXT: 'Extérieur', NEUTRE: 'Terrain neutre' };

  const emptyPeriods = () => [{ in: null, out: null }, { in: null, out: null }, { in: null, out: null }];
  const normalizePeriods = (periods) => {
    const list = Array.isArray(periods) ? periods : [];
    return emptyPeriods().map((empty, index) => ({ in: numberOrNull(list[index]?.in), out: numberOrNull(list[index]?.out) }));
  };
  // Même calcul que l’Excel : pour chaque entrée, (sortie ou fin du match) − entrée.
  const periodMinutes = (periods, duration) => normalizePeriods(periods)
    .reduce((sum, period) => (period.in === null ? sum : sum + Math.max(0, (period.out === null ? duration : period.out) - period.in)), 0);
  const matchResult = (match) => {
    if (match.score_for == null || match.score_against == null) return null;
    return match.score_for > match.score_against ? 'V' : match.score_for === match.score_against ? 'N' : 'D';
  };
  const RESULT_LABEL = { V: 'Victoire', N: 'Nul', D: 'Défaite' };
  const teamBadge = (team) => `<span class="team-badge team-${html(team)}">${html(team)}</span>`;
  const matchTitle = (match) => `${match.label ? `${match.label} · ` : ''}${match.opponent}`;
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
    return `<article class="last-match last-match-${result}" data-action="${action}" data-id="${html(match.id)}" tabindex="0" role="button" aria-label="Voir le match contre ${html(match.opponent)}"><div class="last-match-head"><span>Dernier match · ${[...new Set([match.team, match.competition])].map(html).join(' · ')}${match.label ? ` · ${html(match.label)}` : ''}</span>${resultBadge(match)}</div><div class="last-match-score"><span>La Duchère</span><strong>${scoreText(match)}</strong><span>${html(match.opponent)}</span></div><div class="last-match-foot"><span>${details}</span><span class="last-match-open">Voir le match →</span></div></article>`;
  }

  // Convocation envoyée la plus proche (match à venir), pour le tableau de bord du staff.
  function staffConvocationCard() {
    if (!admin.convocationSchemaReady) return '';
    const today = todayKey();
    const match = (admin.matches || []).filter((item) => item.convocation_sent_at && item.match_date >= today)
      .sort((a, b) => a.match_date.localeCompare(b.match_date))[0];
    if (!match) return '';
    const rows = admin.convocations.filter((row) => row.match_id === match.id);
    const called = rows.filter((row) => row.status === 'convoque').length;
    const u15 = rows.filter((row) => row.status === 'u15_d2' || row.status === 'u15_r1').length;
    const notified = rows.filter((row) => row.status !== 'non_convoque');
    const seen = notified.filter((row) => row.seen_at && row.seen_at >= match.convocation_sent_at).length;
    const meeting = [timeText(match.meeting_time), match.meeting_place].filter(Boolean).join(' · ');
    const facts = [
      ['calendar', new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${match.match_date}T12:00:00`))],
      match.kickoff_time ? ['ball', `Coup d’envoi ${timeText(match.kickoff_time)}`] : null,
      meeting ? ['pin', `RDV ${meeting}`] : null,
    ].filter(Boolean);
    return `<article class="convoc-hero is-called" data-action="view-match" data-id="${html(match.id)}" tabindex="0" role="button" aria-label="Ouvrir la convocation"><div class="convoc-hero-top"><span class="convoc-hero-kicker">${icon('megaphone')} Convocation envoyée · ${[...new Set([match.team, match.competition])].map(html).join(' · ')}</span></div><h3>${html(match.home_away === 'EXT' ? `${match.opponent} – La Duchère` : `La Duchère – ${match.opponent}`)}</h3><ul class="convoc-hero-facts">${facts.map(([glyph, text]) => `<li>${icon(glyph)}${html(text)}</li>`).join('')}</ul><div class="convoc-hero-bottom"><span class="convoc-hero-status">${called} convoqué${called > 1 ? 's' : ''}${u15 ? ` · ${u15} en U15` : ''}</span><span class="convoc-hero-open">Vue par ${seen} / ${notified.length} · Voir →</span></div></article>`;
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

  // Statistiques collectives : bilan, forme, séries, domicile / extérieur, mois par mois (équipe filtrée, U14R1 par défaut).
  function renderTeamStats() {
    const team = matchTeamFilter || 'U14R1';
    const stats = teamStats((admin.matches || []).filter((match) => match.team === team));
    const head = `<div class="secure-title"><div><p class="eyebrow">STATISTIQUES D’ÉQUIPE · ${html(team)}</p><h2>Bilan de l’équipe</h2>${stats.played ? `<p>${stats.played} match${stats.played > 1 ? 's' : ''} joué${stats.played > 1 ? 's' : ''} · ${stats.points} point${stats.points > 1 ? 's' : ''} · différence de buts ${stats.diff > 0 ? '+' : ''}${stats.diff}</p>` : ''}</div></div>`;
    if (!stats.played) return `<section class="secure-panel team-stats">${head}<p class="secure-muted">Aucun match avec un score saisi pour ${html(team)}.</p></section>`;
    const word = { V: ['victoire', 'victoires'], N: ['nul', 'nuls'], D: ['défaite', 'défaites'] };
    const form = `<div class="team-form"><span>Forme · 5 derniers</span>${stats.form.map(({ match, result }) => `<span class="form-chip form-${result}" title="${html(`${shortDate(match.match_date)} · ${matchTitle(match)} · ${scoreText(match)}`)}">${result}</span>`).join('')}</div>`;
    const big = (match) => (match ? `${scoreText(match)} <small>${html(match.opponent)}</small>` : '—');
    const tile = (label, value) => `<div><span>${label}</span><strong>${value}</strong></div>`;
    const tiles = `<div class="equity-summary">${tile('Buts marqués / match', fr(stats.avgFor, 1))}${tile('Buts encaissés / match', fr(stats.avgAgainst, 1))}${tile('Série en cours', `${stats.streak.count} ${word[stats.streak.result][stats.streak.count > 1 ? 1 : 0]}`)}${tile('Sans défaite depuis', `${stats.unbeaten} match${stats.unbeaten > 1 ? 's' : ''}`)}${tile('Plus large victoire', big(stats.biggestWin))}${tile('Plus lourde défaite', big(stats.biggestLoss))}${tile('Matchs sans encaisser', stats.cleanSheets)}${tile('Points par match', fr(stats.points / stats.played, 2))}</div>`;
    const line = (label, record) => `<tr><td><strong>${label}</strong></td><td>${record.played}</td><td>${record.wins}</td><td>${record.draws}</td><td>${record.losses}</td><td>${record.goalsFor}</td><td>${record.goalsAgainst}</td><td>${record.goalsFor - record.goalsAgainst > 0 ? '+' : ''}${record.goalsFor - record.goalsAgainst}</td></tr>`;
    const table = (title, rows) => `<div><h3>${title}</h3><div class="tablewrap"><table class="secure-table"><thead><tr><th></th><th>J</th><th>V</th><th>N</th><th>D</th><th>BP</th><th>BC</th><th>DIFF.</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
    const places = table('Domicile / extérieur', `${line('Domicile', stats.home)}${line('Extérieur', stats.away)}`);
    const months = table('Mois par mois', stats.months.map((month) => line(html(monthLabel(month.month)), month)).join(''));
    return `<section class="secure-panel team-stats">${head}${form}${tiles}<div class="team-stats-tables">${places}${months}</div></section>`;
  }

  function renderMatches() {
    if (!admin.matchesSchemaReady) {
      return '<div class="secure-title"><div><h1>Matchs</h1><p>Disponible après l’exécution du script Supabase « 2026-11-30_feuilles_de_match.sql ».</p></div></div>';
    }
    const matches = admin.matches.filter((match) => !matchTeamFilter || match.team === matchTeamFilter)
      .sort((a, b) => b.match_date.localeCompare(a.match_date) || String(b.created_at).localeCompare(String(a.created_at)));
    const played = matches.filter((match) => matchResult(match));
    const count = (result) => played.filter((match) => matchResult(match) === result).length;
    const goalsFor = played.reduce((sum, match) => sum + match.score_for, 0);
    const goalsAgainst = played.reduce((sum, match) => sum + match.score_against, 0);
    const cleanSheets = played.filter((match) => match.score_against === 0).length;
    const filters = `<div class="team-filter" role="group" aria-label="Équipe">${['', ...TEAMS].map((team) => `<button class="btn ${matchTeamFilter === team ? '' : 'button-secondary'} secure-small" data-action="match-team-filter" data-team="${team}">${team || 'Toutes'}</button>`).join('')}</div>`;
    const tiles = `<div class="secure-stat-grid match-stats"><article class="secure-stat"><span>MATCHS JOUÉS</span><strong>${played.length}</strong></article><article class="secure-stat"><span>V / N / D</span><strong>${count('V')} / ${count('N')} / ${count('D')}</strong></article><article class="secure-stat"><span>BUTS POUR / CONTRE</span><strong>${goalsFor} / ${goalsAgainst}</strong></article><article class="secure-stat"><span>CLEAN SHEETS</span><strong>${cleanSheets}</strong></article></div>`;
    const months = [...new Set(matches.map((match) => match.match_date.slice(0, 7)))];
    const rows = months.map((month) => `<tr class="session-month"><td colspan="7">${monthLabel(month)}</td></tr>${matches.filter((match) => match.match_date.startsWith(month)).map((match) => {
      const sheetCount = admin.matchPlayers.filter((row) => row.match_id === match.id && (PLAYED_STATUSES.has(row.status) || rowPlayed(row))).length;
      return `<tr class="secure-row-click match-row mrow-${html(match.team)}" data-action="view-match" data-id="${html(match.id)}"><td>${dateText(match.match_date)}</td><td>${teamBadge(match.team)}</td><td><strong>${html(matchTitle(match))}</strong><div class="secure-muted">${html(match.competition)} · ${HOME_AWAY[match.home_away] || ''}</div></td><td><strong class="match-score">${scoreText(match)}</strong></td><td>${resultBadge(match)}</td><td>${sheetCount ? `${sheetCount} joueur${sheetCount === 1 ? '' : 's'}` : '<span class="secure-muted">Feuille vide</span>'}</td><td class="session-actions"><div class="secure-actions"><button class="btn button-secondary secure-small" data-action="edit-match" data-id="${html(match.id)}">Modifier</button></div></td></tr>`;
    }).join('')}`).join('');

    // Statistiques individuelles (feuille « Stats joueurs ») pour le filtre choisi.
    const players = admin.players.filter((player) => player.active || admin.matchPlayers.some((row) => row.player_id === player.id));
    const statRows = players.map((player) => ({ player, stats: playerMatchStats(player.id, matchTeamFilter) }))
      .sort((a, b) => b.stats.minutes - a.stats.minutes || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const teamColumns = matchTeamFilter ? '' : TEAMS.map((team) => `<th>MIN ${team.toUpperCase()}</th>`).join('');
    const statTable = statRows.map(({ player, stats }) => `<tr><td>${playerLink(player)}</td><td>${stats.matches}</td><td>${stats.starts}</td><td>${stats.subs}</td><td><strong>${stats.minutes}</strong></td><td>${stats.matches ? fr(stats.minutes / stats.matches, 0) : '—'}</td><td>${stats.available ? `${fr(stats.minutes / stats.available * 100, 0)} %` : '—'}</td>${matchTeamFilter ? '' : TEAMS.map((team) => `<td>${stats.byTeam[team] || 0}</td>`).join('')}<td>${stats.goals}</td><td>${stats.assists}</td><td>${stats.yellow}</td><td>${stats.red}</td></tr>`).join('');

    // Tableau de bord : meilleurs buteurs, passeurs, joueurs les plus et les moins utilisés,
    // au choix sur tous les matchs, sur U14R1 seul ou sur U14R1 + U15D2.
    const LEADER_SCOPES = { total: ['Total', null], u14: ['U14R1', ['U14R1']], u14u15: ['U14R1 + U15D2', ['U14R1', 'U15D2']] };
    const [scopeLabel, scopeTeams] = LEADER_SCOPES[leaderScope] || LEADER_SCOPES.total;
    const activeStats = admin.players.filter((player) => player.active).map((player) => ({ player, stats: playerMatchStats(player.id, scopeTeams || '') }));
    const scopePicker = `<div class="team-filter" role="group" aria-label="Statistiques du classement">${Object.entries(LEADER_SCOPES).map(([key, [label]]) => `<button class="btn ${key === leaderScope ? '' : 'button-secondary'} secure-small" data-action="leader-scope" data-scope="${key}">${label}</button>`).join('')}</div>`;
    const top = (key, direction = -1) => [...activeStats]
      .filter(({ stats }) => direction > 0 || stats[key] > 0)
      .sort((a, b) => (direction < 0 ? b.stats[key] - a.stats[key] : a.stats[key] - b.stats[key]) || a.player.display_name.localeCompare(b.player.display_name, 'fr'))
      .slice(0, 3);
    const leader = (title, list, key, unit) => `<div class="leader-card"><h3>${title}</h3>${list.length ? `<ol>${list.map(({ player, stats }) => `<li>${playerLink(player)}<strong>${stats[key]}${unit}</strong></li>`).join('')}</ol>` : '<p class="secure-muted">—</p>'}</div>`;
    const leaders = `<div class="leader-grid">${leader('Buteurs', top('goals'), 'goals', '')}${leader('Passeurs', top('assists'), 'assists', '')}${leader('Plus utilisés', top('minutes'), 'minutes', ' min')}${leader('Moins utilisés', top('minutes', 1), 'minutes', ' min')}</div>`;

    return `<div class="secure-title"><div><h1>Matchs</h1><p>${matches.length} match${matches.length === 1 ? '' : 's'}${matchTeamFilter ? ` · ${matchTeamFilter}` : ''}</p></div><button class="btn" data-action="new-match">+ Nouveau match</button></div>${renderCalendar(true)}${filters}${tiles}${renderTeamStats()}<section class="secure-panel"><div class="tablewrap"><table class="secure-table matches-table"><thead><tr><th>DATE</th><th>ÉQUIPE</th><th>MATCH</th><th>SCORE</th><th>RÉSULTAT</th><th>FEUILLE</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="secure-muted">Aucun match enregistré.</td></tr>'}</tbody></table></div></section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">TABLEAU DE BORD · ${scopeLabel.toUpperCase()}</p><h2>Classements</h2></div></div>${scopePicker}${leaders}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">STATISTIQUES INDIVIDUELLES${matchTeamFilter ? ` · ${matchTeamFilter}` : ''}</p><h2>Temps de jeu et statistiques</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>JOUEUR</th><th>MATCHS</th><th>TITUL.</th><th>ENTRÉES</th><th>MINUTES</th><th>MOY./MATCH</th><th>% TEMPS</th>${teamColumns}<th>BUTS</th><th>PASSES</th><th>JAUNES</th><th>ROUGES</th></tr></thead><tbody>${statTable || '<tr><td colspan="11" class="secure-muted">Aucun joueur.</td></tr>'}</tbody></table></div></section>`;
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
  function formationSlots(name) {
    const lines = FORMATIONS[name] || FORMATIONS[DEFAULT_FORMATION];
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
    return `${toolbar}<div class="pitch" role="group" aria-label="Composition sur le terrain"><div class="pitch-box pitch-box-top"></div><div class="pitch-circle"></div><div class="pitch-box pitch-box-bottom"></div>${slotButtons}<span class="pitch-formation">SCHÉMA<strong>${formation}</strong></span></div>${extra.length ? `<div class="compo-line compo-bench"><span>Titulaires hors terrain</span><div>${extra.map((entry) => chip(entry)).join('')}</div></div>` : ''}<div class="compo-line compo-bench"><span>Remplaçants</span><div>${bench.length ? bench.map((entry) => chip(entry)).join('') : '<span class="secure-muted">Aucun</span>'}</div></div>${elsewhere.length ? `<div class="compo-line compo-bench"><span>En U15</span><div>${elsewhere.map((entry) => chip(entry, entry.row.status)).join('')}</div></div>` : ''}`;
  }

  // Enregistre plusieurs lignes de feuille de match ; minutes recalculées depuis les entrées/sorties.
  async function saveMatchRows(match, rows) {
    const duration = Number(match.duration_minutes) || 80;
    const payloads = rows.map((row) => {
      const periods = normalizePeriods(row.periods);
      const hasPeriods = periods.some((period) => period.in !== null);
      const minutes = !PLAYED_STATUSES.has(row.status) ? 0 : hasPeriods ? periodMinutes(periods, duration) : Number(row.minutes) || 0;
      const payload = {
        match_id: match.id, player_id: row.player_id, status: row.status, position: row.position || '', periods, minutes,
        goals: Number(row.goals) || 0, assists: Number(row.assists) || 0, yellow_cards: Number(row.yellow_cards) || 0, red_cards: Number(row.red_cards) || 0,
        observation: row.observation || '', updated_at: new Date().toISOString(),
      };
      if (admin.lineupSchemaReady) payload.slot = numberOrNull(row.slot);
      return payload;
    });
    if (!payloads.length) return true;
    const { error } = await client.from('match_players').upsert(payloads, { onConflict: 'match_id,player_id' });
    if (error) return false;
    payloads.forEach((payload) => {
      const index = admin.matchPlayers.findIndex((item) => item.match_id === payload.match_id && item.player_id === payload.player_id);
      if (index >= 0) admin.matchPlayers[index] = { ...admin.matchPlayers[index], ...payload };
      else admin.matchPlayers.push(payload);
    });
    return true;
  }

  const compactPeriods = (periods) => {
    const filled = normalizePeriods(periods).filter((period) => period.in !== null).sort((a, b) => a.in - b.in);
    return [...filled, ...emptyPeriods()].slice(0, 3);
  };

  // Place un joueur sur un poste du terrain (ou le libère) ; l’ancien occupant passe remplaçant.
  async function assignSlot(match, slotIndex, playerId) {
    const { slots, assigned } = lineupFor(match);
    const updates = new Map();
    const rowOf = (id) => updates.get(id) || matchRowFor(match.id, id);
    assigned.forEach((entry, index) => {
      if (!entry) return;
      const row = rowOf(entry.player.id);
      row.slot = index;
      row.position = slots[index].code;
      updates.set(entry.player.id, row);
    });
    const previous = assigned[slotIndex];
    if (previous && previous.player.id !== playerId) {
      const row = rowOf(previous.player.id);
      row.slot = null;
      row.status = 'Remplaçant';
      row.periods = compactPeriods(row.periods.map((period) => (period.in === 0 ? { in: null, out: null } : period)));
      if (row.periods.every((period) => period.in === null)) row.minutes = 0;
      updates.set(previous.player.id, row);
    }
    if (playerId) {
      const row = rowOf(playerId);
      row.slot = slotIndex;
      row.position = slots[slotIndex].code;
      if (row.status !== 'Titulaire') {
        row.status = 'Titulaire';
        if (!row.periods.some((period) => period.in === 0)) row.periods = compactPeriods([{ in: 0, out: null }, ...row.periods]);
      }
      updates.set(playerId, row);
    }
    if (!(await saveMatchRows(match, [...updates.values()]))) toast('Impossible d’enregistrer la composition.');
    renderAdmin();
  }

  async function changeFormation(match, formation) {
    if (!FORMATIONS[formation]) return;
    const { error } = await client.from('matches').update({ formation }).eq('id', match.id);
    if (error) {
      toast('Impossible de changer le schéma de jeu.');
      renderAdmin();
      return;
    }
    match.formation = formation;
    // Nouveau schéma : chaque titulaire est replacé d’après son poste, puis sur les places restantes.
    const { slots, assigned } = lineupFor(match, true);
    const rows = assigned.map((entry, index) => (entry ? { ...entry.row, slot: index, position: slots[index].code } : null)).filter(Boolean);
    if (!(await saveMatchRows(match, rows))) toast('Schéma enregistré, mais les places n’ont pas pu être mises à jour.');
    else toast(`Schéma ${formation} appliqué.`);
    renderAdmin();
  }

  function openSlotPicker(match, slotIndex) {
    const { slots, assigned } = lineupFor(match);
    const current = assigned[slotIndex];
    const slot = slots[slotIndex];
    const rows = sheetPlayers(match).map((player) => ({ player, row: matchRowFor(match.id, player.id) }));
    const placedSlot = new Map(assigned.map((entry, index) => (entry ? [entry.player.id, index] : null)).filter(Boolean));
    const unavailable = new Set(['Blessé', 'Suspendu', 'Absent', 'Muté', 'U15-D2', 'U15-R1']);
    const group = (title, list) => (list.length ? `<p class="picker-title">${title}</p><div class="picker-list">${list.map(({ player, row }) => `<button type="button" class="picker-item ${current?.player.id === player.id ? 'picker-current' : ''}" data-pick-player="${html(player.id)}"><strong>${html(shortName(player.display_name))}</strong><small>${placedSlot.has(player.id) ? `sur le terrain · ${slots[placedSlot.get(player.id)].code}` : row.status}${row.position && !placedSlot.has(player.id) ? ` · ${row.position}` : ''}</small></button>`).join('')}</div>` : '');
    const benchList = rows.filter(({ player, row }) => !placedSlot.has(player.id) && row.status === 'Remplaçant');
    const freeStarters = rows.filter(({ player, row }) => !placedSlot.has(player.id) && row.status === 'Titulaire');
    const others = rows.filter(({ player, row }) => !placedSlot.has(player.id) && !PLAYED_STATUSES.has(row.status) && !unavailable.has(row.status));
    const onPitch = rows.filter(({ player }) => placedSlot.has(player.id) && placedSlot.get(player.id) !== slotIndex);
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>Poste ${slot.code}</h2><p>${current ? `Actuellement : ${html(current.player.display_name)}` : 'Poste libre'}</p>${group('Remplaçants', benchList)}${group('Titulaires sans place', freeStarters)}${group('Autres joueurs', others)}${group('Échanger de place avec', onPitch)}<div class="secure-dialog-actions">${current ? '<button class="btn button-secondary" type="button" data-pick-player="">Libérer le poste</button>' : ''}<button class="btn" type="button" data-action="close-dialog">Fermer</button></div></div>`);
    dialog.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-pick-player]');
      if (!button) return;
      const playerId = button.dataset.pickPlayer;
      dialog.close();
      if (playerId && placedSlot.has(playerId) && current) await swapSlots(match, slotIndex, placedSlot.get(playerId));
      else await assignSlot(match, slotIndex, playerId);
    });
  }

  async function swapSlots(match, first, second) {
    const { slots, assigned } = lineupFor(match);
    const rows = assigned.map((entry, index) => {
      if (!entry) return null;
      const target = index === first ? second : index === second ? first : index;
      return { ...entry.row, slot: target, position: slots[target].code };
    }).filter(Boolean);
    if (!(await saveMatchRows(match, rows))) toast('Impossible d’échanger les joueurs.');
    renderAdmin();
  }

  // ——— Changements : saisis ici, ils mettent à jour les entrées/sorties et les minutes de la feuille ———
  function substitutionsFor(match) {
    const duration = Number(match.duration_minutes) || 80;
    const byMinute = new Map();
    const entry = (minute) => byMinute.get(minute) || byMinute.set(minute, { out: [], in: [] }).get(minute);
    for (const player of sheetPlayers(match)) {
      const row = matchRowFor(match.id, player.id);
      if (!PLAYED_STATUSES.has(row.status)) continue;
      for (const period of row.periods) {
        if (period.in !== null && period.in > 0) entry(period.in).in.push(player);
        if (period.in !== null && period.out !== null && period.out < duration) entry(period.out).out.push(player);
      }
    }
    const list = [];
    [...byMinute.entries()].sort((a, b) => a[0] - b[0]).forEach(([minute, change]) => {
      const count = Math.max(change.out.length, change.in.length);
      for (let index = 0; index < count; index += 1) list.push({ minute, out: change.out[index] || null, in: change.in[index] || null });
    });
    return list;
  }

  function renderSubstitutions(match) {
    const duration = Number(match.duration_minutes) || 80;
    const rows = sheetPlayers(match).map((player) => ({ player, row: matchRowFor(match.id, player.id) }));
    const unavailable = new Set(['Blessé', 'Suspendu', 'Absent', 'Muté', 'U15-D2', 'U15-R1']);
    const outOptions = rows.filter(({ row }) => PLAYED_STATUSES.has(row.status) && row.periods.some((period) => period.in !== null))
      .map(({ player, row }) => `<option value="${html(player.id)}">${html(shortName(player.display_name))}${row.position ? ` · ${row.position}` : ''}</option>`).join('');
    const inOptions = rows.filter(({ row }) => !unavailable.has(row.status) && row.status !== 'Titulaire')
      .map(({ player, row }) => `<option value="${html(player.id)}">${html(shortName(player.display_name))}${row.status === 'Remplaçant' ? '' : ` · ${row.status.toLowerCase()}`}</option>`).join('');
    const form = `<form class="sub-form" data-sub-form="${html(match.id)}"><label>Minute<input name="minute" type="number" min="1" max="${duration}" step="1" inputmode="numeric" required></label><label>Sortant<select name="out" required><option value="">Choisir</option>${outOptions}</select></label><label>Entrant<select name="in" required><option value="">Choisir</option>${inOptions}</select></label><button class="btn secure-small" type="submit">+ Ajouter</button></form>`;
    const list = substitutionsFor(match);
    const items = list.map((change) => `<li><strong>${change.minute}′</strong>${change.out ? `<span class="sub-out">↓ ${html(shortName(change.out.display_name))}</span>` : ''}${change.in ? `<span class="sub-in">↑ ${html(shortName(change.in.display_name))}</span>` : ''}${isPortal() ? '' : `<button type="button" class="sub-remove" data-action="remove-sub" data-minute="${change.minute}" data-out="${html(change.out?.id || '')}" data-in="${html(change.in?.id || '')}" aria-label="Supprimer le changement de la ${change.minute}e minute">Supprimer</button>`}</li>`).join('');
    return `${isPortal() ? '' : form}${items ? `<ul class="subs-list">${items}</ul>` : '<p class="secure-muted">Aucun changement.</p>'}`;
  }

  async function addSubstitution(match, minute, outId, inId) {
    const duration = Number(match.duration_minutes) || 80;
    if (!Number.isInteger(minute) || minute < 1 || minute > duration) return toast(`La minute doit être comprise entre 1 et ${duration}.`);
    if (!outId || !inId || outId === inId) return toast('Choisis un joueur sortant et un joueur entrant différents.');
    const outRow = matchRowFor(match.id, outId);
    const inRow = matchRowFor(match.id, inId);
    const name = (id) => admin.players.find((player) => player.id === id)?.display_name || 'Ce joueur';
    const openPeriod = outRow.periods.find((period) => period.in !== null && period.in < minute && (period.out === null || period.out > minute));
    if (!openPeriod) return toast(`${name(outId)} n’est pas sur le terrain à la ${minute}e minute.`);
    if (openPeriod.out !== null) return toast(`${name(outId)} sort déjà à la ${openPeriod.out}e minute : supprime d’abord ce changement.`);
    const onPitch = inRow.periods.some((period) => period.in !== null && period.in <= minute && (period.out === null || period.out > minute));
    if (onPitch) return toast(`${name(inId)} est déjà sur le terrain à la ${minute}e minute.`);
    const laterEntry = inRow.periods.find((period) => period.in !== null && period.in > minute);
    if (laterEntry) return toast(`${name(inId)} entre déjà à la ${laterEntry.in}e minute : supprime d’abord ce changement.`);
    const free = inRow.periods.findIndex((period) => period.in === null);
    if (free < 0) return toast(`${name(inId)} a déjà 3 entrées dans ce match.`);
    openPeriod.out = minute;
    inRow.periods[free] = { in: minute, out: null };
    inRow.periods = compactPeriods(inRow.periods);
    if (!PLAYED_STATUSES.has(inRow.status)) inRow.status = 'Remplaçant';
    if (!inRow.position) inRow.position = outRow.position;
    if (!(await saveMatchRows(match, [outRow, inRow]))) toast('Impossible d’enregistrer le changement.');
    else toast(`${minute}′ : ${shortName(name(outId))} ↓ · ${shortName(name(inId))} ↑`);
    renderAdmin();
  }

  async function removeSubstitution(match, minute, outId, inId) {
    const rows = [];
    if (outId) {
      const row = matchRowFor(match.id, outId);
      const index = row.periods.findIndex((period) => period.out === minute);
      if (index >= 0) {
        // Si le joueur était revenu plus tard, ses deux passages sont fusionnés.
        const later = row.periods.find((period, other) => other !== index && period.in !== null && period.in > minute);
        row.periods[index].out = later ? later.out : null;
        if (later) { later.in = null; later.out = null; }
        row.periods = compactPeriods(row.periods);
        rows.push(row);
      }
    }
    if (inId) {
      const row = matchRowFor(match.id, inId);
      const index = row.periods.findIndex((period) => period.in === minute);
      if (index >= 0) {
        row.periods[index] = { in: null, out: null };
        row.periods = compactPeriods(row.periods);
        if (row.periods.every((period) => period.in === null)) row.minutes = 0;
        rows.push(row);
      }
    }
    if (!(await saveMatchRows(match, rows))) toast('Impossible de supprimer le changement.');
    else toast('Changement supprimé.');
    renderAdmin();
  }

  function matchTotals(match) {
    const rows = admin.matchPlayers.filter((row) => row.match_id === match.id && PLAYED_STATUSES.has(row.status));
    const sum = (key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
    return { minutes: sum('minutes'), goals: sum('goals'), assists: sum('assists'), yellow: sum('yellow_cards'), red: sum('red_cards'), players: rows.filter((row) => row.status === 'Titulaire' || rowPlayed(row)).length };
  }

  // ——— Convocation de match ———
  const CONVOCATION_STATUSES = [['convoque', 'Convoqué'], ['non_convoque', 'Non convoqué'], ['u15_d2', 'Convoqué en U15-D2'], ['u15_r1', 'Convoqué en U15-R1']];
  const convocationLabel = (status) => (CONVOCATION_STATUSES.find(([value]) => value === status) || CONVOCATION_STATUSES[1])[1];
  const convocationRowsOf = (matchId) => admin.convocations.filter((row) => row.match_id === matchId);
  const fullDateText = (key) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${key}T12:00:00`));

  // Statut proposé par défaut : celui déjà enregistré, sinon d’après la feuille de match, sinon « non convoqué ».
  function defaultConvocationStatus(match, playerId) {
    const saved = admin.convocations.find((row) => row.match_id === match.id && row.player_id === playerId);
    if (saved) return saved.status;
    const sheet = admin.matchPlayers.find((row) => row.match_id === match.id && row.player_id === playerId)?.status;
    if (sheet === 'U15-D2') return 'u15_d2';
    if (sheet === 'U15-R1') return 'u15_r1';
    if (sheet === 'Titulaire' || sheet === 'Remplaçant') return 'convoque';
    return 'non_convoque';
  }

  // ——— Disponibilités avant la convocation ———
  const AVAILABILITY = { available: ['Disponible', 'present', '✓'], unavailable: ['Pas disponible', 'absent', '✗'], uncertain: ['Incertain', 'pending', '?'] };
  const availabilityOf = (matchId, playerId) => (admin.availability || []).find((row) => row.match_id === matchId && row.player_id === playerId) || null;
  const availabilityChip = (row) => (row ? `<span class="att-chip att-${AVAILABILITY[row.status][1]} avail-chip" title="${html(`${AVAILABILITY[row.status][0]}${row.comment ? ` · ${row.comment}` : ''}`)}">${AVAILABILITY[row.status][2]} ${AVAILABILITY[row.status][0]}${row.comment ? ` ${icon('message')}` : ''}</span>` : '<span class="att-chip att-not_called avail-chip">Sans réponse</span>');

  function renderAvailabilityPanel(match) {
    if (!admin.availabilityReady || !['U14R1', 'Amical'].includes(match.team)) return '';
    const players = admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
    const groups = { available: [], unavailable: [], uncertain: [], none: [] };
    players.forEach((player) => {
      const row = availabilityOf(match.id, player.id);
      groups[row ? row.status : 'none'].push({ player, row });
    });
    if (match.match_date < todayKey() && players.every((player) => !availabilityOf(match.id, player.id))) return '';
    const list = (key, title) => (groups[key].length ? `<div class="avail-group avail-${key}"><strong>${title} (${groups[key].length})</strong><p>${groups[key].map(({ player, row }) => `${html(shortName(player.display_name))}${row?.comment ? ` <em>(${html(row.comment)})</em>` : ''}`).join(', ')}</p></div>` : '');
    return `<section class="secure-panel avail-panel"><div class="secure-title"><div><p class="eyebrow">DISPONIBILITÉS</p><h2>Réponses des joueurs</h2><p>${groups.available.length} disponible${groups.available.length > 1 ? 's' : ''} · ${groups.unavailable.length} pas disponible${groups.unavailable.length > 1 ? 's' : ''} · ${groups.uncertain.length} incertain${groups.uncertain.length > 1 ? 's' : ''} · ${groups.none.length} sans réponse</p></div></div>${list('unavailable', 'Pas disponibles')}${list('uncertain', 'Incertains')}${list('available', 'Disponibles')}${list('none', 'Sans réponse')}</section>`;
  }

  function renderConvocationPanel(match) {
    if (!admin.convocationSchemaReady) return '';
    const rows = convocationRowsOf(match.id);
    const sent = !!match.convocation_sent_at;
    const nameOf = (playerId) => admin.players.find((player) => player.id === playerId)?.display_name || '';
    const group = (status) => rows.filter((row) => row.status === status).map((row) => nameOf(row.player_id)).filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr'));
    const called = rows.filter((row) => row.status !== 'non_convoque');
    const seen = called.filter((row) => row.seen_at && sent && row.seen_at >= match.convocation_sent_at).length;
    const infos = [
      match.kickoff_time ? `Coup d’envoi ${timeText(match.kickoff_time)}` : '',
      match.meeting_time || match.meeting_place ? `Rendez-vous ${[timeText(match.meeting_time), match.meeting_place].filter(Boolean).join(' · ')}` : '',
    ].filter(Boolean);
    const list = (title, names) => (names.length ? `<div class="convoc-group"><strong>${title} (${names.length})</strong><p>${names.map(html).join(', ')}</p></div>` : '');
    const body = rows.length
      ? `${infos.length ? `<p class="convoc-infos">${infos.map(html).join(' · ')}</p>` : ''}${match.convocation_note ? `<p class="session-details">${html(match.convocation_note)}</p>` : ''}${list('Convoqués', group('convoque'))}${list('Convoqués en U15-D2', group('u15_d2'))}${group('u15_d2').length && hasU15Info(match.u15_d2_info) ? `<p class="u15-summary">${html(u15Summary(match.u15_d2_info))}</p>` : ''}${list('Convoqués en U15-R1', group('u15_r1'))}${group('u15_r1').length && hasU15Info(match.u15_r1_info) ? `<p class="u15-summary">${html(u15Summary(match.u15_r1_info))}</p>` : ''}`
      : '<p class="secure-muted">Aucune convocation préparée pour ce match.</p>';
    const state = sent
      ? `<span class="convoc-state convoc-sent">Envoyée le ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(match.convocation_sent_at))} · vue par ${seen} / ${called.length} convoqué${called.length > 1 ? 's' : ''}</span>`
      : rows.length ? '<span class="convoc-state convoc-draft">Brouillon · pas encore envoyée</span>' : '';
    return `<section class="secure-panel convoc-panel"><div class="secure-title"><div><p class="eyebrow">CONVOCATION</p><h2>Convocation des joueurs</h2>${state}</div><button class="btn" data-action="edit-convocation" data-id="${html(match.id)}">${rows.length ? 'Modifier la convocation' : 'Préparer la convocation'}</button></div>${body}</section>`;
  }

  // Match U15-D2 / U15-R1 lié à la convocation : saisie (visible dès qu’un joueur y est convoqué) et lecture.
  function u15Fieldset(key, label, info = {}) {
    const value = (name) => html(info?.[name] || '');
    const homeAway = info?.home_away || 'DOM';
    return `<fieldset class="u15-fieldset" data-u15-fieldset="${key}" hidden><legend>Match ${label} <span>pour les joueurs convoqués en ${label}</span></legend><div class="measure-fields"><label class="secure-field">Date du match<input type="date" data-u15="match_date" value="${value('match_date')}"></label><label class="secure-field">Adversaire<input data-u15="opponent" maxlength="80" value="${value('opponent')}" placeholder="Ex. FC Villefranche"></label><label class="secure-field">Domicile / extérieur<select data-u15="home_away">${Object.entries(HOME_AWAY).map(([code, text]) => `<option value="${code}" ${code === homeAway ? 'selected' : ''}>${text}</option>`).join('')}</select></label><label class="secure-field">Stade / ville<input data-u15="venue" maxlength="80" value="${value('venue')}"></label><label class="secure-field">Coup d’envoi<input type="time" data-u15="kickoff_time" value="${value('kickoff_time')}"></label><label class="secure-field">Heure de rendez-vous<input type="time" data-u15="meeting_time" value="${value('meeting_time')}"></label></div><label class="secure-field">Lieu de rendez-vous<input data-u15="meeting_place" maxlength="120" value="${value('meeting_place')}" placeholder="Ex. Parking du stade"></label><label class="secure-field">Infos pour ces joueurs <span class="secure-muted">(facultatif)</span><textarea data-u15="note" maxlength="1000" rows="2" placeholder="Ex. Tenue U15, transport avec le staff U15">${value('note')}</textarea></label></fieldset>`;
  }

  function readU15Fieldset(fieldset) {
    const info = {};
    many('[data-u15]', fieldset).forEach((field) => {
      const text = field.value.trim().slice(0, field.dataset.u15 === 'note' ? 1000 : 120);
      if (text) info[field.dataset.u15] = text;
    });
    return info;
  }

  const hasU15Info = (info) => !!info && Object.keys(info).some((key) => key !== 'home_away' && info[key]);
  const u15Summary = (info) => [
    info.match_date ? fullDateText(info.match_date) : '',
    info.opponent ? `contre ${info.opponent}` : '',
    [HOME_AWAY[info.home_away], info.venue].filter(Boolean).join(' · '),
    info.kickoff_time ? `coup d’envoi ${timeText(info.kickoff_time)}` : '',
    info.meeting_time || info.meeting_place ? `RDV ${[timeText(info.meeting_time), info.meeting_place].filter(Boolean).join(' · ')}` : '',
  ].filter(Boolean).join(' · ');

  // Règle commune « en manque de temps de jeu » (graphique, aide à la convocation, bilan de la semaine) :
  // temps de jeu total (toutes équipes) sous 85 % de la ligne orange = moitié du temps possible des matchs U14R1 + amicaux joués.
  function playtimeShortageRule(untilDate = null, excludeMatchId = null) {
    const playedIds = new Set((admin.matchPlayers || []).filter((row) => rowPlayed(row)).map((row) => row.match_id));
    const matches = (admin.matches || []).filter((match) => playedIds.has(match.id) && match.id !== excludeMatchId && (!untilDate || match.match_date <= untilDate));
    const ids = new Set(matches.map((match) => match.id));
    const possible = matches.filter((match) => match.team === 'U14R1' || match.team === 'Amical').reduce((sum, match) => sum + (Number(match.duration_minutes) || 80), 0);
    const reference = possible / 2;
    const minutesOf = (playerId) => (admin.matchPlayers || []).filter((row) => row.player_id === playerId && ids.has(row.match_id)).reduce((sum, row) => sum + (Number(row.minutes) || 0), 0);
    return { possible, reference, threshold: reference * 0.85, minutesOf, matches };
  }

  // Aide à la convocation : temps de jeu total de la saison avant ce match (part du temps possible U14R1 + amicaux),
  // « en manque » selon la règle commune (sous 85 % de la ligne orange), et 3 derniers matchs.
  function convocationHelp(match) {
    const rule = playtimeShortageRule(match.match_date, match.id);
    const { possible, minutesOf } = rule;
    const last = rule.matches.filter((item) => match.team === 'Amical' || item.team === match.team).sort((a, b) => b.match_date.localeCompare(a.match_date)).slice(0, 3);
    const short = { Titulaire: 'T', Remplaçant: 'R', 'Non convoqué': '–', Blessé: 'B', Absent: 'A', Suspendu: 'S', 'U15-D2': '15', 'U15-R1': '15' };
    return (playerId) => {
      if (!possible) return '';
      const minutes = minutesOf(playerId);
      const low = rule.reference > 0 && minutes < rule.threshold;
      const dots = last.map((item) => {
        const row = (admin.matchPlayers || []).find((entry) => entry.match_id === item.id && entry.player_id === playerId);
        const status = row?.status || 'Non convoqué';
        const played = row && rowPlayed(row);
        return `<i class="convoc-dot ${played ? (status === 'Titulaire' ? 'is-start' : 'is-sub') : 'is-out'}" title="${html(`${shortDate(item.match_date)} · ${matchTitle(item)} · ${status}${played ? ` · ${Number(row.minutes) || 0} min` : ''}`)}">${played ? short[status] || 'R' : short[status] || '–'}</i>`;
      }).join('');
      return `<small class="convoc-help ${low ? 'is-low' : ''}">${minutes} min · ${Math.round(minutes / possible * 100)} %${low ? ' · en manque' : ''}${dots ? ` <span class="convoc-dots" aria-label="3 derniers matchs">${dots}</span>` : ''}</small>`;
    };
  }
  function openConvocationDialog(match) {
    const players = admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
    const sent = !!match.convocation_sent_at;
    const defaultPlace = match.meeting_place || (match.home_away === 'DOM' ? 'Stade de La Duchère' : '');
    const help = convocationHelp(match);
    const playerRows = players.map((player) => {
      const current = defaultConvocationStatus(match, player.id);
      return `<div class="convoc-player"><span>${html(player.display_name)}${admin.availabilityReady && ['U14R1', 'Amical'].includes(match.team) ? ` ${availabilityChip(availabilityOf(match.id, player.id))}` : ''}${help(player.id)}</span><div class="convoc-choice" role="radiogroup" aria-label="Convocation de ${html(player.display_name)}">${CONVOCATION_STATUSES.map(([value, label]) => `<label class="convoc-opt convoc-${value}"><input type="radio" name="c-${html(player.id)}" value="${value}" ${value === current ? 'checked' : ''}><span>${value === 'convoque' ? 'Convoqué' : value === 'non_convoque' ? 'Non' : value === 'u15_d2' ? 'U15-D2' : 'U15-R1'}</span></label>`).join('')}</div></div>`;
    }).join('');
    const dialog = openDialog(`<form id="convocation-form" class="convoc-form"><h2>Convocation · ${html(matchTitle(match))}</h2><p class="secure-muted">${html(fullDateText(match.match_date))} · ${html(HOME_AWAY[match.home_away] || '')}${match.venue ? ` · ${html(match.venue)}` : ''}</p><div class="measure-fields"><label class="secure-field">Coup d’envoi<input name="kickoff_time" type="time" value="${html(timeText(match.kickoff_time))}"></label><label class="secure-field">Heure de rendez-vous<input name="meeting_time" type="time" value="${html(timeText(match.meeting_time))}"></label></div><label class="secure-field">Lieu de rendez-vous<input name="meeting_place" maxlength="120" value="${html(defaultPlace)}" placeholder="Ex. Parking du stade de La Duchère"></label><label class="secure-field">Infos pour les joueurs <span class="secure-muted">(facultatif)</span><textarea name="convocation_note" maxlength="1000" rows="3" placeholder="Ex. Tenue du club, protège-tibias, gourde. Transport en minibus.">${html(match.convocation_note || '')}</textarea></label><div class="convoc-head"><strong>Joueurs</strong><span id="convoc-count"></span><div class="secure-actions"><button class="btn button-secondary secure-small" type="button" data-convoc-all="convoque">Tous convoqués</button><button class="btn button-secondary secure-small" type="button" data-convoc-all="non_convoque">Aucun</button></div></div><p class="convoc-legend">Sous chaque nom : temps de jeu de la saison (${match.team === 'Amical' ? 'tous les matchs' : html(match.team)}) et part du temps possible, puis les 3 derniers matchs : <i class="convoc-dot is-start">T</i> titulaire · <i class="convoc-dot is-sub">R</i> remplaçant · <i class="convoc-dot is-out">–</i> pas joué · <i class="convoc-dot is-out">15</i> en U15. <strong>En manque</strong> = sous 85 % de la moyenne.</p><div class="convoc-players">${playerRows || '<p class="secure-muted">Aucun joueur actif dans l’effectif.</p>'}</div>${admin.u15InfoReady ? `${u15Fieldset('u15_d2', 'U15-D2', match.u15_d2_info)}${u15Fieldset('u15_r1', 'U15-R1', match.u15_r1_info)}` : ''}<p class="secure-muted">Tous les joueurs voient la convocation dans leur espace. Les joueurs convoqués (U14, U15-D2 ou U15-R1) reçoivent une notification ; les autres voient « Non convoqué ».</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn button-secondary" type="submit" value="draft">Enregistrer sans envoyer</button><button class="btn" type="submit" value="send">${sent ? 'Renvoyer aux joueurs' : 'Envoyer aux joueurs'}</button></div></form>`);
    const form = one('#convocation-form', dialog);
    const count = () => {
      const values = players.map((player) => form.querySelector(`input[name="c-${CSS.escape(player.id)}"]:checked`)?.value);
      const called = values.filter((value) => value === 'convoque').length;
      const u15 = values.filter((value) => value === 'u15_d2' || value === 'u15_r1').length;
      many('[data-u15-fieldset]', form).forEach((fieldset) => { fieldset.hidden = !values.includes(fieldset.dataset.u15Fieldset); });
      one('#convoc-count', form).textContent = `${called} convoqué${called > 1 ? 's' : ''}${u15 ? ` · ${u15} en U15` : ''}`;
    };
    form.addEventListener('change', count);
    form.addEventListener('click', (event) => {
      const all = event.target.closest('[data-convoc-all]');
      if (!all) return;
      many(`.convoc-players input[value="${all.dataset.convocAll}"]`, form).forEach((input) => { input.checked = true; });
      count();
    });
    count();
    form.onsubmit = async (event) => {
      event.preventDefault();
      const send = event.submitter?.value === 'send';
      const values = {
        kickoff_time: form.elements.kickoff_time.value || null,
        meeting_time: form.elements.meeting_time.value || null,
        meeting_place: form.elements.meeting_place.value.trim(),
        convocation_note: form.elements.convocation_note.value.trim(),
      };
      if (send) values.convocation_sent_at = new Date().toISOString();
      if (admin.u15InfoReady) {
        for (const key of ['u15_d2', 'u15_r1']) {
          const fieldset = one(`[data-u15-fieldset="${key}"]`, form);
          values[`${key}_info`] = fieldset && !fieldset.hidden ? readU15Fieldset(fieldset) : {};
        }
      }
      const rows = players.map((player) => ({
        match_id: match.id,
        player_id: player.id,
        status: form.querySelector(`input[name="c-${CSS.escape(player.id)}"]:checked`)?.value || 'non_convoque',
        updated_at: new Date().toISOString(),
      }));
      many('button[type="submit"]', form).forEach((button) => { button.disabled = true; });
      const [matchResult, rowsResult] = await Promise.all([
        client.from('matches').update(values).eq('id', match.id),
        rows.length ? client.from('match_convocations').upsert(rows, { onConflict: 'match_id,player_id' }) : { error: null },
      ]);
      many('button[type="submit"]', form).forEach((button) => { button.disabled = false; });
      if (matchResult.error || rowsResult.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Réessaie dans un instant.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      if (send) notifyPush('convocation', match.id);
      toast(send ? 'Convocation envoyée : les joueurs la voient dans leur espace.' : 'Convocation enregistrée (pas encore envoyée).');
    };
  }

  function renderMatchSheet(matchId) {
    const match = admin.matches.find((item) => item.id === matchId);
    if (!match) {
      matchDetailId = '';
      return renderMatches();
    }
    const duration = Number(match.duration_minutes) || 80;
    const option = (value, current, label = value) => `<option value="${html(value)}" ${value === current ? 'selected' : ''}>${html(label)}</option>`;
    const num = (row, field, value, max) => `<input class="ms-input ms-num" type="number" inputmode="numeric" min="0" max="${max}" step="1" data-player="${html(row.player_id)}" data-field="${field}" value="${value ?? ''}" aria-label="${field}">`;
    const rows = sheetPlayers(match).map((player) => {
      const row = matchRowFor(match.id, player.id);
      const playedRow = PLAYED_STATUSES.has(row.status);
      const periodCells = row.periods.map((period, index) => `<td>${num(row, `in${index + 1}`, period.in, duration)}</td><td>${num(row, `out${index + 1}`, period.out, duration)}</td>`).join('');
      return `<tr class="ms-row ${playedRow ? 'ms-played' : 'ms-idle'}" data-player-row="${html(player.id)}"><td>${playerLink(player)}</td><td><select class="ms-input ms-status" data-player="${html(player.id)}" data-field="status" aria-label="Statut de ${html(player.display_name)}">${MATCH_STATUSES.map((status) => option(status, row.status)).join('')}</select></td><td><select class="ms-input ms-position" data-player="${html(player.id)}" data-field="position" aria-label="Poste de ${html(player.display_name)}">${option('', row.position, '—')}${positionOptions().map((position) => option(position, row.position)).join('')}</select></td>${periodCells}<td>${num(row, 'minutes', row.minutes, 150).replace('ms-num', 'ms-num ms-minutes')}</td><td>${num(row, 'goals', row.goals, 20)}</td><td>${num(row, 'assists', row.assists, 20)}</td><td>${num(row, 'yellow_cards', row.yellow_cards, 2)}</td><td>${num(row, 'red_cards', row.red_cards, 1)}</td><td><input class="ms-input ms-text" type="text" maxlength="240" data-player="${html(player.id)}" data-field="observation" value="${html(row.observation)}" aria-label="Observation sur ${html(player.display_name)}"></td></tr>`;
    }).join('');
    const totals = matchTotals(match);
    const details = [dateText(match.match_date), match.competition, HOME_AWAY[match.home_away], match.venue].filter(Boolean).map(html).join(' · ');
    return `<div class="secure-title"><div><p class="eyebrow">FEUILLE DE MATCH · ${html(match.team)}</p><h1>${html(matchTitle(match))}</h1><p>${details}</p></div><div class="secure-actions">${admin.videoReady ? `<button class="btn button-secondary" data-action="import-video" data-id="${html(match.id)}">Statistiques vidéo</button>` : ''}<button class="btn button-secondary" data-action="edit-match" data-id="${html(match.id)}">Modifier le match</button><button class="btn button-secondary" data-action="delete-match" data-id="${html(match.id)}">Supprimer</button><button class="btn" data-action="back-matches">Retour aux matchs</button></div></div><div class="match-hero"><div>${teamBadge(match.team)}<span>La Duchère</span></div><strong>${scoreText(match)}</strong><div><span>${html(match.opponent)}</span>${resultBadge(match)}</div></div>${renderAvailabilityPanel(match)}${renderConvocationPanel(match)}${match.video_url ? `<p class="match-link"><a href="${html(match.video_url)}" target="_blank" rel="noopener">Voir la vidéo du match</a></p>` : ''}${match.notes ? `<section class="secure-panel"><p class="eyebrow">NOTES</p><p class="match-notes">${html(match.notes)}</p></section>` : ''}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">FEUILLE DE MATCH · ${duration} MIN</p><h2>Joueurs</h2></div></div><div class="tablewrap"><table class="secure-table match-sheet"><thead><tr><th>JOUEUR</th><th>STATUT</th><th>POSTE</th><th>ENTRÉE 1</th><th>SORTIE 1</th><th>ENTRÉE 2</th><th>SORTIE 2</th><th>ENTRÉE 3</th><th>SORTIE 3</th><th>MINUTES</th><th>BUTS</th><th>PASSES</th><th>JAUNE</th><th>ROUGE</th><th>OBSERVATION</th></tr></thead><tbody>${rows}</tbody><tfoot><tr class="ms-total"><td colspan="9"><strong>Total équipe</strong> · <span data-total="players">${totals.players}</span> joueurs utilisés</td><td data-total="minutes">${totals.minutes}</td><td data-total="goals">${totals.goals}</td><td data-total="assists">${totals.assists}</td><td data-total="yellow">${totals.yellow}</td><td data-total="red">${totals.red}</td><td></td></tr></tfoot></table></div></section><div class="match-columns"><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">COMPOSITION</p><h2>Équipe alignée</h2></div></div><div id="match-composition">${renderComposition(match)}</div></section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CHANGEMENTS</p><h2>Entrées et sorties</h2></div></div><div id="match-substitutions">${renderSubstitutions(match)}</div></section></div>`;
  }

  // Met à jour les valeurs calculées sans re-rendre la feuille (le focus et la saisie au clavier sont préservés).
  function refreshMatchSheet(match, playerId) {
    const row = matchRowFor(match.id, playerId);
    const tr = one(`[data-player-row="${CSS.escape(playerId)}"]`);
    if (tr) {
      row.periods.forEach((period, index) => {
        const inField = one(`[data-field="in${index + 1}"]`, tr);
        const outField = one(`[data-field="out${index + 1}"]`, tr);
        if (inField && document.activeElement !== inField) inField.value = period.in ?? '';
        if (outField && document.activeElement !== outField) outField.value = period.out ?? '';
      });
      const minutes = one('[data-field="minutes"]', tr);
      if (minutes) minutes.value = row.minutes;
      tr.classList.toggle('ms-played', PLAYED_STATUSES.has(row.status));
      tr.classList.toggle('ms-idle', !PLAYED_STATUSES.has(row.status));
    }
    const totals = matchTotals(match);
    Object.entries(totals).forEach(([key, value]) => { const cell = one(`[data-total="${key}"]`); if (cell) cell.textContent = value; });
    const composition = one('#match-composition');
    if (composition) composition.innerHTML = renderComposition(match);
    const substitutions = one('#match-substitutions');
    if (substitutions) substitutions.innerHTML = renderSubstitutions(match);
  }

  async function handleMatchSheetChange(event) {
    const field = event.target.closest('.ms-input');
    const match = admin.matches.find((item) => item.id === matchDetailId);
    if (!field || !match) return;
    const duration = Number(match.duration_minutes) || 80;
    const playerId = field.dataset.player;
    const key = field.dataset.field;
    const previous = matchRowFor(match.id, playerId);
    const row = { ...previous, periods: previous.periods.map((period) => ({ ...period })) };
    const raw = field.value.trim();
    const revert = (message) => {
      toast(message);
      refreshMatchSheet(match, playerId);
      const original = /^(in|out)[123]$/.test(key) ? previous.periods[Number(key.slice(-1)) - 1][key.replace(/\d/, '')] : previous[key];
      field.value = original ?? '';
    };
    if (key === 'status') {
      row.status = raw;
      if (raw === 'Titulaire' && row.periods.every((period) => period.in === null)) row.periods[0].in = 0;
      // Un titulaire passé remplaçant n’était pas sur le terrain au coup d’envoi : on retire son entrée à la 0e minute
      // (sinon il gardait le match entier). Ses entrées en cours de match restent.
      if (raw === 'Remplaçant') {
        row.periods = compactPeriods(row.periods.map((period) => (period.in === 0 ? { in: null, out: null } : period)));
        if (row.periods.every((period) => period.in === null)) row.minutes = 0;
      }
    } else if (key === 'position' || key === 'observation') {
      row[key] = raw;
    } else if (/^(in|out)[123]$/.test(key)) {
      const value = raw === '' ? null : Number(raw);
      if (value !== null && (!Number.isInteger(value) || value < 0 || value > duration)) return revert(`Les minutes doivent être comprises entre 0 et ${duration}.`);
      const period = row.periods[Number(key.slice(-1)) - 1];
      period[key.startsWith('in') ? 'in' : 'out'] = value;
      if (period.in !== null && period.out !== null && period.out <= period.in) return revert('La sortie doit être après l’entrée.');
      if (period.in !== null && row.status !== 'Titulaire' && row.status !== 'Remplaçant') row.status = period.in === 0 ? 'Titulaire' : 'Remplaçant';
    } else {
      const limits = { minutes: 150, goals: 20, assists: 20, yellow_cards: 2, red_cards: 1 };
      const value = raw === '' ? 0 : Number(raw);
      if (!Number.isInteger(value) || value < 0 || value > limits[key]) return revert(`Valeur entre 0 et ${limits[key]}.`);
      row[key] = value;
      // Minutes saisies à la main (tournoi, temps partagé…) : elles font foi. Les entrées/sorties sont effacées,
      // sinon la prochaine modification de la ligne (but, statut, composition) recalculerait le temps de jeu.
      if (key === 'minutes') row.periods = emptyPeriods();
    }
    const hasPeriods = row.periods.some((period) => period.in !== null);
    if (!PLAYED_STATUSES.has(row.status)) row.minutes = 0;
    else if (hasPeriods && key !== 'minutes') row.minutes = periodMinutes(row.periods, duration);
    const payload = {
      match_id: match.id, player_id: playerId, status: row.status, position: row.position, periods: row.periods, minutes: row.minutes,
      goals: row.goals, assists: row.assists, yellow_cards: row.yellow_cards, red_cards: row.red_cards, observation: row.observation, updated_at: new Date().toISOString(),
    };
    const { error } = await client.from('match_players').upsert(payload, { onConflict: 'match_id,player_id' });
    if (error) return revert('Impossible d’enregistrer cette ligne.');
    const index = admin.matchPlayers.findIndex((item) => item.match_id === match.id && item.player_id === playerId);
    if (index >= 0) admin.matchPlayers[index] = { ...admin.matchPlayers[index], ...payload };
    else admin.matchPlayers.push(payload);
    const statusField = one(`[data-player-row="${CSS.escape(playerId)}"] [data-field="status"]`);
    if (statusField) statusField.value = row.status;
    refreshMatchSheet(match, playerId);
  }

  function openMatchDialog(match, preset = null) {
    const editing = !!match;
    const source = match || preset;
    const option = (value, current, label = value) => `<option value="${html(value)}" ${value === current ? 'selected' : ''}>${html(label)}</option>`;
    const team = source?.team || matchTeamFilter || 'U14R1';
    const dialog = openDialog(`<form id="match-form"><h2>${editing ? 'Modifier le match' : 'Nouveau match'}</h2><div class="measure-fields"><label class="secure-field">Date<input name="match_date" type="date" required value="${html(source?.match_date || todayKey())}"></label><label class="secure-field">Équipe<select name="team">${TEAMS.map((value) => option(value, team)).join('')}</select></label><label class="secure-field">Compétition<select name="competition">${COMPETITIONS.map((value) => option(value, source?.competition || (team === 'Amical' ? 'Amical' : 'Championnat'))).join('')}</select></label><label class="secure-field">Journée / nom<input name="label" maxlength="40" value="${html(source?.label || '')}" placeholder="Ex. J12"></label></div><label class="secure-field">Adversaire<input name="opponent" required maxlength="80" value="${html(source?.opponent || '')}"></label><div class="measure-fields"><label class="secure-field">Lieu du match<select name="home_away">${Object.entries(HOME_AWAY).map(([value, label]) => option(value, source?.home_away || 'DOM', label)).join('')}</select></label><label class="secure-field">Stade / ville<input name="venue" maxlength="80" value="${html(source?.venue || '')}"></label><label class="secure-field">Score La Duchère<input name="score_for" type="number" min="0" max="99" inputmode="numeric" value="${html(source?.score_for ?? '')}"></label><label class="secure-field">Score adversaire<input name="score_against" type="number" min="0" max="99" inputmode="numeric" value="${html(source?.score_against ?? '')}"></label><label class="secure-field">Durée (min)<input name="duration_minutes" type="number" min="10" max="150" required value="${html(source?.duration_minutes ?? 80)}"></label></div><label class="secure-field">Lien vidéo<input name="video_url" type="url" maxlength="300" value="${html(source?.video_url || '')}" placeholder="https://"></label><label class="secure-field">Notes<textarea name="notes" maxlength="1000" rows="3">${html(source?.notes || '')}</textarea></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">${editing ? 'Enregistrer' : 'Créer la feuille de match'}</button></div></form>`);
    one('#match-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const score = (name) => (form.elements[name].value === '' ? null : Number(form.elements[name].value));
      const values = {
        match_date: form.elements.match_date.value,
        team: form.elements.team.value,
        competition: form.elements.competition.value,
        label: form.elements.label.value.trim(),
        opponent: form.elements.opponent.value.trim(),
        home_away: form.elements.home_away.value,
        venue: form.elements.venue.value.trim(),
        score_for: score('score_for'),
        score_against: score('score_against'),
        duration_minutes: Number(form.elements.duration_minutes.value),
        video_url: form.elements.video_url.value.trim(),
        notes: form.elements.notes.value.trim(),
      };
      if ((values.score_for === null) !== (values.score_against === null)) {
        one('#dialog-error', dialog).textContent = 'Renseigne les deux scores, ou aucun si le match n’est pas joué.';
        return;
      }
      const result = editing
        ? await client.from('matches').update(values).eq('id', match.id).select('id').single()
        : await client.from('matches').insert(values).select('id').single();
      if (result.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie les champs.';
        return;
      }
      dialog.close();
      await loadAdmin();
      activeTab = 'matches';
      matchDetailId = result.data?.id || match?.id || '';
      renderAdmin();
      window.scrollTo(0, 0);
      toast(editing ? 'Match modifié.' : 'Match créé.');
      // Nouveau match : on enchaîne directement sur la convocation des joueurs.
      if (!editing && ['U14R1', 'Amical'].includes(values.team) && values.match_date >= todayKey()) notifyPush('match', matchDetailId);
      const created = !editing && admin.convocationSchemaReady ? admin.matches.find((item) => item.id === matchDetailId) : null;
      if (created) openConvocationDialog(created);
    };
  }

  function openDeleteMatchDialog(match) {
    const dialog = openDialog(`<form id="delete-match-form"><h2>Supprimer ce match ?</h2><p>« ${html(matchTitle(match))} » du ${dateText(match.match_date)} et toute sa feuille de match seront supprimés définitivement.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer le match</button></div></form>`);
    one('#delete-match-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const { error } = await client.from('matches').delete().eq('id', match.id);
      if (error) {
        one('#dialog-error', dialog).textContent = 'Suppression impossible.';
        return;
      }
      dialog.close();
      matchDetailId = '';
      await loadAdmin();
      renderAdmin();
      toast('Match supprimé.');
    };
  }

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
      return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">MATCHS</p><h2>Matchs joués</h2><p>${stats.matches} match${stats.matches <= 1 ? '' : 's'} · ${stats.goals} but${stats.goals <= 1 ? '' : 's'} · ${stats.assists} passe${stats.assists <= 1 ? '' : 's'}</p></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>ÉQUIPE</th><th>MATCH</th><th>SCORE</th><th>STATUT</th><th>BUTS</th><th>PASSES</th><th>CARTONS</th></tr></thead><tbody>${portalRows || '<tr><td colspan="8" class="secure-muted">Aucun match joué.</td></tr>'}</tbody></table></div></section>`;
    }
    const chips = TEAMS.map((team) => `<div class="metric-tile"><span>${team}</span><strong>${stats.byTeam[team] || 0} <small>min</small></strong></div>`).join('');
    const table = rows.map(({ row, match }) => `<tr><td>${dateText(match.match_date)}</td><td>${teamBadge(match.team)}</td><td>${isPortal() ? (row.status === 'Titulaire' || row.status === 'Remplaçant' ? `<button class="secure-player-link" type="button" data-action="portal-match" data-id="${html(match.id)}">${html(matchTitle(match))}</button>` : `<strong>${html(matchTitle(match))}</strong>`) : `<button class="secure-player-link" type="button" data-action="view-match" data-id="${html(match.id)}">${html(matchTitle(match))}</button>`}</td><td>${scoreText(match)}</td><td>${html(row.status)}${row.position ? ` · ${row.position}` : ''}</td><td><strong>${row.minutes}</strong></td><td>${row.goals || '—'}</td><td>${row.assists || '—'}</td><td>${row.yellow_cards ? CARD_Y.repeat(row.yellow_cards) : ''}${row.red_cards ? CARD_R : ''}${row.yellow_cards || row.red_cards ? '' : '—'}</td></tr>`).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">MATCHS</p><h2>Temps de jeu par équipe</h2><p>${stats.matches} match${stats.matches <= 1 ? '' : 's'} · ${stats.minutes} min · ${stats.goals} but${stats.goals <= 1 ? '' : 's'} · ${stats.assists} passe${stats.assists <= 1 ? '' : 's'}</p></div></div><div class="metric-grid team-minutes">${chips}<div class="metric-tile"><span>Total</span><strong>${stats.minutes} <small>min</small></strong></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>ÉQUIPE</th><th>MATCH</th><th>SCORE</th><th>STATUT</th><th>MIN</th><th>BUTS</th><th>PASSES</th><th>CARTONS</th></tr></thead><tbody>${table || '<tr><td colspan="9" class="secure-muted">Aucun match joué.</td></tr>'}</tbody></table></div></section>`;
  }

  // Courbe du score wellness séance après séance, avec la moyenne habituelle du joueur en pointillés.
  function renderWellnessTrend(points, mean) {
    if (points.length < 2) return '<p class="workload-chart-empty">Au moins 2 réponses wellness sont nécessaires pour tracer l’évolution.</p>';
    const width = Math.max(640, points.length * 22 + 112);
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
    const labelEvery = Math.ceil(points.length / 12);
    const marks = points.map((point, index) => {
      const state = WELLNESS_STATES[point.state];
      const tip = `${dateText(point.date)} · ${point.title} · ${fr(point.score)} %${state ? ` · ${state.label}` : ''}`;
      const label = index % labelEvery === 0 || index === points.length - 1
        ? `<text x="${x(index)}" y="${bottom + 18}" text-anchor="middle" fill="#58665d" font-size="9">${shortDate(point.date)}</text>`
        : '';
      return `<g><title>${html(tip)}</title><circle cx="${x(index)}" cy="${y(point.score)}" r="12" fill="transparent"/><circle cx="${x(index)}" cy="${y(point.score)}" r="5" fill="${TONES[wellnessTone(point.score)].bar}" stroke="#fff" stroke-width="2"/>${label}</g>`;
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
    const width = 640;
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
  function renderWellnessDetail(player) {
    const list = wellnessItems(player);
    const last = list.at(-1);
    if (!last) return '';
    const questions = last.session.form_snapshot.filter((question) => (question.question_type || question.type || 'scale') === 'scale' || WELLNESS_WEIGHTS[question.id]);
    const items = questions.map((question) => {
      const value = Number(last.response.answers?.[question.id]);
      if (!Number.isFinite(value)) return '';
      const option = scaleOptions(question).find((item) => item.value === value);
      const max = Number(question.scaleMax ?? question.scale_max ?? 5);
      const weight = WELLNESS_WEIGHTS[question.id];
      return `<div class="item-row"><i class="item-dot" style="background:${option?.color || '#9aa59f'}"></i><div><strong>${html(question.prompt)}</strong>${weight ? ` <span class="secure-muted">(${weight} %)</span>` : ''}<div class="secure-muted">${value} / ${max}${option?.label ? ` · ${html(option.label)}` : ''}</div></div></div>`;
    }).join('');
    const note = last.response.note ? `<p class="item-note">Note au staff : « ${html(last.response.note)} »</p>` : '';
    // Évolution de chaque item noté (14 dernières réponses).
    const recent = list.slice(-14);
    const charts = questions.filter((question) => WELLNESS_WEIGHTS[question.id]).map((question) => {
      const points = recent.map(({ session, response }) => ({ date: session.session_date, value: Number.isFinite(Number(response.answers?.[question.id])) ? Number(response.answers[question.id]) : null }));
      return points.filter((point) => point.value !== null).length > 1 ? renderMetricTrend(question.prompt.length > 40 ? `${question.prompt.slice(0, 39)}…` : question.prompt, points, '/ 5', 0) : '';
    }).filter(Boolean).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">WELLNESS · ${html(dateText(last.session.session_date))}</p><h2>Dernier questionnaire, item par item</h2></div></div><div class="item-grid">${items}</div>${note}${charts ? `<h3 class="item-title">Évolution de chaque item (14 dernières réponses)</h3><div class="metric-charts">${charts}</div>` : ''}</section>`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CHARGE · 7 DERNIERS JOURS</p><h2>Charge de la semaine</h2><p class="help-text">Monotonie > 2 : séances trop semblables · contrainte > 6000 : semaine lourde et répétitive · fitness = charge − contrainte.</p></div></div>${tiles}${chart ? `<div class="metric-charts">${chart}</div>` : ''}</section>`;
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
      row('Numéro', html(player.shirt_number ?? '')),
      row('Poste', html(player.position || '')),
      row('Date de naissance', player.birth_date ? dateText(player.birth_date) : ''),
      row('Âge', age === null ? '' : `${fr(age, 1)} ans`),
      ...PROFILE_FIELDS.filter(([key]) => !isPortal() || PORTAL_PROFILE_FIELDS.includes(key)).map(([key, label]) => row(label, key === 'target_weight' && data[key] ? `${html(String(data[key]).replace('.', ','))} kg` : html(data[key] ?? '').replace(/\n/g, '<br>'))),
    ].join('');
    const edit = isPortal() ? (admin.portalCanEdit ? `<button class="btn button-secondary" data-action="portal-edit-profile" data-id="${html(player.id)}">Modifier mes infos</button>` : '') : admin.playerProfileReady ? `<button class="btn button-secondary" data-action="edit-player-profile" data-id="${html(player.id)}">Modifier le profil</button>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">IDENTITÉ ET PARCOURS</p><h2>Profil</h2></div>${edit}</div><div class="profile-list">${rows}</div>${admin.playerProfileReady || isPortal() ? '' : '<p class="secure-muted">Pied fort, club précédent, antécédents… : disponibles après le script « 2026-12-10_fiche_detaillee.sql ».</p>'}</section>`;
  }
  function openPlayerProfileDialog(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const data = playerProfile(player);
    const field = ([key, label, type, options]) => {
      const value = html(data[key] ?? '');
      if (type === 'select') return `<label class="secure-field">${label}<select name="${key}"><option value="">—</option>${options.map((option) => `<option ${data[key] === option ? 'selected' : ''}>${option}</option>`).join('')}</select></label>`;
      if (type === 'textarea') return `<label class="secure-field profile-wide">${label}<textarea name="${key}" rows="3" maxlength="1000">${value}</textarea></label>`;
      if (type === 'number') return `<label class="secure-field">${label}<input name="${key}" inputmode="decimal" value="${value}"></label>`;
      return `<label class="secure-field">${label}<input name="${key}" maxlength="80" value="${value}"></label>`;
    };
    const dialog = openDialog(`<form id="player-profile-form"><h2>Profil du joueur</h2><p>${html(player.display_name)} · nom, numéro, poste et date de naissance : bouton « Modifier la fiche ».</p><div class="measure-fields">${PROFILE_FIELDS.map(field).join('')}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#player-profile-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const profile = {};
      for (const [key, , type] of PROFILE_FIELDS) {
        const raw = form.elements[key].value.trim();
        if (!raw) continue;
        if (type === 'number') {
          const value = parseNumber(raw);
          if (value === null || value < 0 || (key === 'playing_since' && (value < 2005 || value > 2035)) || (key === 'target_weight' && value > 150)) { one('#dialog-error', dialog).textContent = 'Vérifie l’année et le poids de forme.'; return; }
          profile[key] = value;
        } else profile[key] = raw;
      }
      const { error } = await client.from('players').update({ profile }).eq('id', player.id);
      if (error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible.'; return; }
      dialog.close();
      await loadAdmin(); renderAdmin();
      toast('Profil enregistré.');
    };
  }

  // Joueurs et parents : identité et profil modifiables (pas le nom ni les champs réservés au staff).
  function openPortalProfileDialog(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const data = playerProfile(player);
    const input = (name, label, value, attrs = '') => `<label class="secure-field">${label}<input name="${name}" ${attrs} value="${html(value ?? '')}"></label>`;
    const foot = PROFILE_FIELDS.find(([key]) => key === 'foot');
    const dialog = openDialog(`<form id="portal-profile-form"><h2>Modifier mes infos</h2><p>${html(player.display_name)} · le nom ne peut être changé que par le staff.</p><div class="measure-fields">${input('birth_date', 'Date de naissance', player.birth_date, `type="date" min="2005-01-01" max="${todayKey()}"`)}${input('shirt_number', 'Numéro de maillot', player.shirt_number, 'type="number" min="1" max="99" inputmode="numeric"')}${input('position', 'Poste', player.position, 'maxlength="40" placeholder="Ex. Milieu"')}<label class="secure-field">Pied fort<select name="foot"><option value="">—</option>${foot[3].map((option) => `<option ${data.foot === option ? 'selected' : ''}>${option}</option>`).join('')}</select></label>${input('second_position', 'Poste secondaire', data.second_position, 'maxlength="80"')}${input('previous_club', 'Club précédent', data.previous_club, 'maxlength="80"')}${input('playing_since', 'Pratique le football depuis (année)', data.playing_since, `type="number" min="2005" max="${todayKey().slice(0, 4)}" inputmode="numeric"`)}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#portal-profile-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const text = (name) => form.elements[name].value.trim();
      const number = (name) => (text(name) ? Number(text(name)) : null);
      const { error } = await client.rpc('portal_update_player', { p_player: player.id, p_birth_date: text('birth_date') || null, p_position: text('position'), p_shirt_number: number('shirt_number'), p_foot: text('foot'), p_second_position: text('second_position'), p_previous_club: text('previous_club'), p_playing_since: number('playing_since') });
      if (error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie la date de naissance, le numéro (1 à 99) et l’année.'; return; }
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
    if (isPortal()) return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">MATCHS · SAISON</p><h2>Statistiques de match</h2></div></div>${tiles}</section>`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">MATCHS · SAISON</p><h2>Statistiques de match</h2></div></div>${tiles.replace(/<\/div>$/, `${shareTile}${leagueTile}</div>`)}${comp ? `<div class="test-history">${comp}</div>` : ''}</section>`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">ENTRAÎNEMENTS · DÉTAIL</p><h2>Disponibilité : ${counted.length ? Math.round(available / counted.length * 100) : 0} %</h2><p>${available} séance${available > 1 ? 's' : ''} présent sur ${counted.length} (hors séances où le joueur n’était pas convoqué).</p></div></div><div class="test-history">${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([label, n]) => `<span class="test-chip">${html(label)} : <strong>${n}</strong></span>`).join('')}</div><div class="tablewrap"><table class="secure-table"><thead><tr><th>MOIS</th><th>PRÉSENCES</th><th></th><th>TAUX</th></tr></thead><tbody>${monthRows}</tbody></table></div></section>`;
  }

  // Fiche staff : en-tête, onglets, et impression de la fiche complète.
  // Joueurs et parents : même fiche, sans la toile (elle compare aux autres joueurs) ni le temps de jeu.
  const portalTabs = () => PROFILE_TABS.filter(([key]) => key !== 'toile');
  function renderStaffProfile(player, parts) {
    const tabList = isPortal() ? portalTabs() : PROFILE_TABS;
    if (!tabList.some(([key]) => key === profileTab)) profileTab = 'morpho';
    const sections = {
      forme: () => `${renderWellnessDetail(player)}${parts.wellnessChart}${renderLoadDetail(player, parts.load)}${parts.loadChart}`,
      profil: () => `${renderProfileCard(player)}${renderFamilyHistory(player)}`,
      morpho: () => `${isPortal() ? '' : renderPlayerGrowth(player)}${renderPlayerData(player)}${admin.testsReady ? `<section class="secure-panel">${renderBodyCard(player)}</section>` : ''}`,
      tests: () => renderPlayerTests(player) || '<section class="secure-panel"><p class="secure-muted">Aucun test physique enregistré.</p></section>',
      stats: () => `${renderMatchDetail(player)}${renderPlayerMatches(player)}${isPortal() ? '' : renderPlayerVideo(player)}`,
      presences: () => `${renderPlayerSeason(player)}${renderPresenceDetail(player)}`,
      toile: () => renderPlayerRadar(player) || '<section class="secure-panel"><p class="secure-muted">Disponible après le script des tests physiques.</p></section>',
      blessures: () => renderPlayerInjuries(player) || '<section class="secure-panel"><p class="secure-muted">Aucune donnée de blessure.</p></section>',
      historique: () => parts.history,
    };
    const tabs = `<div class="profile-tabs" role="tablist" aria-label="Parties de la fiche">${tabList.map(([key, label]) => `<button type="button" role="tab" class="${key === profileTab ? 'active' : ''}" aria-selected="${key === profileTab}" data-action="profile-tab" data-tab-key="${key}">${label}</button>`).join('')}</div>`;
    const staffButtons = isPortal() ? (admin.portalCanEdit ? `<button class="btn button-secondary" type="button" data-action="portal-edit-profile" data-id="${html(player.id)}">${icon('edit')} Modifier mes infos</button>` : '') : `<button class="btn button-secondary" data-action="edit-player" data-id="${html(player.id)}">Modifier la fiche</button><button class="btn button-secondary" data-action="close-profile">← Retour</button>`;
    const header = `<div class="secure-title id-title">${renderIdCard(player, parts)}<div class="secure-actions"><button class="btn button-secondary" type="button" data-action="print-profile" data-id="${html(player.id)}">${icon('print')} Fiche complète</button><button class="btn button-secondary" type="button" data-report-player="${html(player.id)}">${icon('document')} Bilan</button>${staffButtons}</div></div>`;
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
  function familyBadge(player) {
    if (isPortal()) return '';
    const recent = familyChanges(player.id).find((row) => Date.now() - new Date(row.changed_at) < 30 * 864e5);
    return recent ? ` <span class="family-badge" title="Dernière modification : ${html(whenText(recent.changed_at))}">${icon('edit')} Modifié par la famille</span>` : '';
  }
  function renderFamilyHistory(player) {
    if (isPortal() || !admin.changeLogReady) return '';
    const rows = familyChanges(player.id).slice(0, 15);
    return `<section class="secure-panel family-history"><p class="eyebrow">MODIFICATIONS PAR LA FAMILLE</p><h2>Historique</h2>${rows.length
      ? `<ul>${rows.map((row) => `<li><span class="family-kind">${FAMILY_KIND[row.kind] || html(row.kind)}</span><div><strong>${html(row.summary)}</strong><small>${html(whenText(row.changed_at))} · ${whoText(row)}</small></div></li>`).join('')}</ul>`
      : '<p class="secure-muted">Aucune modification par la famille ces 4 derniers mois.</p>'}</section>`;
  }

  function renderIdCard(player, parts) {
    const age = player.birth_date ? ageOn(player.birth_date, todayKey()) : null;
    const foot = playerProfile(player).foot || '';
    const fact = (label, value) => `<div><small>${label}</small><strong>${value || '<span class="secure-muted">—</span>'}</strong></div>`;
    return `<div class="id-card">${playerPhotoHtml(player)}<div class="id-info"><p class="eyebrow">FICHE JOUEUR${player.active ? '' : ' · RETIRÉ DE L’EFFECTIF'}</p><h1>${html(player.display_name)}${familyBadge(player)}</h1><div class="id-facts">${fact('Date de naissance', player.birth_date ? `${dateText(player.birth_date)}${age === null ? '' : ` · ${fr(age, 1)} ans`}` : '')}${fact('Pied fort', html(foot))}${fact('Poste', html(player.position || ''))}${fact('Numéro', player.shirt_number ? html(player.shirt_number) : '')}</div></div></div>`;
  }

  // Impression (ou PDF) de toutes les parties de la fiche, l’une après l’autre.
  // ——— Bilan de la semaine (lundi → dimanche) : charge, wellness, blessures, temps de jeu, présences ———
  let weeklyReportStart = '';
  const mondayOfKey = (key) => shiftDays(key, -((new Date(`${key}T12:00:00`).getDay() + 6) % 7));
  function renderWeeklyReport() {
    const today = todayKey();
    // Par défaut : la semaine terminée (le lundi, on lit la semaine écoulée).
    if (!weeklyReportStart) weeklyReportStart = shiftDays(mondayOfKey(today), -7);
    const start = weeklyReportStart;
    const end = shiftDays(start, 6);
    const inWeek = (key) => key >= start && key <= end;
    const players = admin.players.filter((player) => player.active);
    const nameOf = (id) => admin.players.find((player) => player.id === id)?.display_name || '';
    const sessions = admin.sessions.filter((session) => inWeek(session.session_date)).sort((a, b) => `${a.session_date}${a.start_time || ''}`.localeCompare(`${b.session_date}${b.start_time || ''}`));
    const trainings = sessions.filter((session) => !isMatch(session));
    const sessionIds = new Set(sessions.map((session) => session.id));
    const trainingIds = new Set(trainings.map((session) => session.id));
    // Présences (entraînements)
    const att = admin.attendance.filter((record) => trainingIds.has(record.session_id) && countsInTotal(record.status));
    const present = att.filter((record) => isPresentStatus(record.status)).length;
    const absences = players.map((player) => ({ player, missed: att.filter((record) => record.player_id === player.id && !isPresentStatus(record.status)).length, total: att.filter((record) => record.player_id === player.id).length }))
      .filter((row) => row.missed > 0).sort((a, b) => b.missed - a.missed);
    // Charge de la semaine par joueur
    const loads = players.map((player) => {
      const total = admin.workloadResponses.filter((response) => response.player_id === player.id && sessionIds.has(response.session_id) && response.training_load != null).reduce((sum, response) => sum + Number(response.training_load), 0);
      return { player, total };
    }).filter((row) => row.total > 0);
    const meanLoad = loads.length ? loads.reduce((sum, row) => sum + row.total, 0) / loads.length : null;
    const highLoads = loads.filter((row) => ['red', 'orange'].includes(weekLoadTone(row.total))).sort((a, b) => b.total - a.total);
    // Wellness de la semaine
    const sessionById = new Map(sessions.map((session) => [session.id, session]));
    const wellness = admin.responses.filter((response) => sessionById.has(response.session_id)).map((response) => ({ response, info: wellnessFor(sessionById.get(response.session_id), response) })).filter(({ info }) => info.score != null);
    const meanWellness = wellness.length ? wellness.reduce((sum, { info }) => sum + info.score, 0) / wellness.length : null;
    const lowWellness = [...new Map(wellness.filter(({ info }) => info.state === 'red' || info.state === 'orange').sort((a, b) => a.info.score - b.info.score).map((entry) => [entry.response.player_id, entry])).values()];
    // Blessures
    const newInjuries = (admin.injuries || []).filter((injury) => inWeek(injury.injury_date));
    const stillOut = players.map((player) => ({ player, injury: currentInjury(player.id) })).filter(({ injury }) => injury);
    // Matchs et temps de jeu
    const matches = (admin.matches || []).filter((match) => inWeek(match.match_date)).sort((a, b) => a.match_date.localeCompare(b.match_date));
    // Temps de jeu de la saison jusqu’à la fin de la semaine : règle commune « en manque » (sous 85 % de la ligne orange).
    const rule = playtimeShortageRule(end);
    const shortage = players.map((player) => ({ player, minutes: rule.minutesOf(player.id) })).filter((row) => rule.reference > 0 && row.minutes < rule.threshold).sort((a, b) => a.minutes - b.minutes);

    const title = `Semaine du ${dateText(start)} au ${dateText(end)}`;
    const tile = (label, value, sub = '') => `<div class="metric-tile"><span>${label}</span><strong>${value}</strong>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const chips = (list) => (list.length ? `<div class="week-chips">${list.join('')}</div>` : '<p class="secure-muted">Rien à signaler.</p>');
    const chip = (player, text, tone = '') => `<button type="button" class="week-chip ${tone}" data-action="view-player" data-id="${html(player.id)}"><strong>${html(shortName(player.display_name))}</strong>${text}</button>`;
    const section = (eyebrow, heading, body) => `<section class="secure-panel week-part"><p class="eyebrow">${eyebrow}</p><h2>${heading}</h2>${body}</section>`;
    const parts = [
      section('SÉANCES', `${trainings.length} entraînement${trainings.length > 1 ? 's' : ''} · ${matches.length} match${matches.length > 1 ? 's' : ''}`, `<div class="metric-grid">${tile('Présence aux entraînements', att.length ? `${Math.round(present / att.length * 100)} %` : '—', att.length ? `${present} présences sur ${att.length}` : '')}${tile('Charge moyenne', meanLoad === null ? '—' : `${fr(meanLoad, 0)} UA`, meanLoad === null ? '' : `${loads.length} joueurs`)}${tile('Wellness moyen', meanWellness === null ? '—' : `${fr(meanWellness)} %`, wellness.length ? `${wellness.length} réponses` : '')}${tile('Blessés / en reprise', stillOut.length, newInjuries.length ? `${newInjuries.length} nouvelle${newInjuries.length > 1 ? 's' : ''} blessure${newInjuries.length > 1 ? 's' : ''}` : '')}</div>${sessions.length ? `<ul class="week-sessions">${sessions.map((session) => `<li><span>${html(fullDateText(session.session_date))}</span><strong>${html(session.title)}</strong></li>`).join('')}</ul>` : '<p class="secure-muted">Aucune séance cette semaine.</p>'}`),
      section('CHARGE', 'Charge élevée (zone orange ou rouge)', chips(highLoads.map((row) => chip(row.player, `${fr(row.total, 0)} UA`, `tone-${weekLoadTone(row.total)}`)))),
      section('WELLNESS', 'Wellness en baisse', chips(lowWellness.map(({ response, info }) => chip(admin.players.find((player) => player.id === response.player_id) || { id: response.player_id, display_name: nameOf(response.player_id) }, `${fr(info.score)} %`, `tone-${info.state === 'red' ? 'red' : 'orange'}`)))),
      section('SANTÉ', 'Blessés et reprises', chips(stillOut.map(({ player, injury }) => chip(player, `${html(injuryLabel(injury))}${injury.reported_by ? ' · déclarée par la famille' : ''}`, injuryStatus(injury) === 'out' ? 'tone-red' : 'tone-orange')))),
      section('TEMPS DE JEU', `${matches.length ? matches.map((match) => `${html(matchTitle(match))} ${scoreText(match)}`).join(' · ') : 'Pas de match cette semaine'}`, `<p class="secure-muted">En manque sur la saison (sous ${fr(rule.threshold, 0)} min, 85 % de la ligne orange à ${fr(rule.reference, 0)} min = moitié du temps possible U14R1 + amicaux) :</p>${chips(shortage.map((row) => chip(row.player, `${row.minutes} min`, 'tone-orange')))}`),
      section('PRÉSENCES', 'Absences aux entraînements', chips(absences.map((row) => chip(row.player, `${row.missed} / ${row.total} absent${row.missed > 1 ? 's' : ''}`, row.missed === row.total ? 'tone-red' : 'tone-orange')))),
    ];
    const header = `<div class="secure-title"><div><p class="eyebrow">BILAN DE LA SEMAINE</p><h1>${title}</h1></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-action="week-shift" data-days="-7" aria-label="Semaine précédente">‹ Précédente</button>${start < mondayOfKey(today) ? '<button class="btn button-secondary" type="button" data-action="week-shift" data-days="7" aria-label="Semaine suivante">Suivante ›</button>' : ''}<button class="btn" type="button" data-action="print-week">${icon('print')} Imprimer</button></div></div>`;
    renderWeeklyReport.title = title;
    return `<div class="weekly-report">${header}${parts.join('')}</div>`;
  }
  function printWeeklyReport() {
    one('#print-report')?.remove();
    const body = one('.weekly-report')?.outerHTML.replace(/<div class="secure-actions">[\s\S]*?<\/div><\/div>/, '</div>') || '';
    document.body.insertAdjacentHTML('beforeend', `<div id="print-report"><div class="full-sheet">${body}</div></div>`);
    document.body.classList.add('printing-report');
    const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    const previousTitle = document.title;
    document.title = `Bilan U14 · ${renderWeeklyReport.title || ''}`;
    setTimeout(() => { window.print(); document.title = previousTitle; }, 150);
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
    const tiles = `<div class="secure-stat-grid profile-stats"><article class="secure-stat"><span>DERNIER WELLNESS</span><strong>${wellnessTile}</strong></article><article class="secure-stat"><span>CHARGE · 7 J</span><strong>${toneBadge(weekLoadTone(load.weeklyLoad), `${fr(load.weeklyLoad, 0)} UA`)}<small><span class="load-state ${load.loadState}">${load.loadLabel}</span>${load.ratio !== null ? ` · ratio A/C ${fr(load.ratio, 2)}` : ''}</small></strong></article><article class="secure-stat"><span>PRÉSENCE ENTRAÎNEMENTS</span><strong>${trainingRecords.length ? `${Math.round(trainingPresent / trainingRecords.length * 100)} %` : '—'}<small>${trainingPresent} / ${trainingRecords.length} séances</small></strong></article><article class="secure-stat"><span>MATCHS · CONVOQUÉ</span><strong>${games.called} / ${games.total}<small>${games.injured} blessé · ${games.u15} U15</small></strong></article></div>`;

    const historyRows = [...sessions].reverse().map((session) => {
      const wellness = wellnessBySession.get(session.id);
      const workload = workloadBySession.get(session.id);
      const status = attendanceBySession.get(session.id)?.status || (wellness || workload ? 'present' : '');
      const loadValue = workload?.training_load == null ? null : Number(workload.training_load);
      // Pour un match, la durée saisie est le temps de jeu : non affichée aux joueurs et aux parents.
      const duration = isPortal() && isMatch(session) ? null : workload?.duration_minutes ?? session.duration_minutes;
      return `<tr><td>${dateText(session.session_date)}</td><td>${isPortal() ? `<strong>${html(session.title)}</strong>` : `<button class="secure-player-link" type="button" data-action="view-session" data-id="${html(session.id)}">${html(session.title)}</button>`}<div class="secure-muted">${isMatch(session) ? 'Match' : 'Entraînement'}</div></td><td>${status ? attendanceLabel(session, status) : '—'}</td>${wellness ? wellnessCells(wellnessFor(session, wellness)) : '<td class="secure-muted">—</td><td class="secure-muted">—</td>'}<td>${workload?.rpe == null ? '—' : `${fr(workload.rpe, 0)} / 10`}</td><td>${duration ? `${duration} min` : '—'}</td><td>${loadValue === null ? '—' : toneBadge(sessionLoadTone(loadValue, session), `${fr(loadValue, 0)} UA`)}</td><td class="cell-wrap">${html(wellness?.note || '') || '<span class="secure-muted">—</span>'}</td></tr>`;
    }).join('');

    const details = [player.shirt_number ? `N° ${player.shirt_number}` : '', player.position || '', player.active ? '' : 'RETIRÉ DE L’EFFECTIF'].filter(Boolean).map(html).join(' · ');
    {
      // Fiche en onglets (Morpho, Stats, Forme…), la même pour le staff et pour les joueurs/parents (sans temps de jeu ni toile).
      return renderStaffProfile(player, {
        details,
        load,
        summary: `${wellnessBySession.size} réponse${wellnessBySession.size === 1 ? '' : 's'} wellness · ${workloadBySession.size} saisie${workloadBySession.size === 1 ? '' : 's'} de charge`,
        tiles,
        wellnessChart: `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">WELLNESS · 30 DERNIÈRES RÉPONSES</p><h2>Évolution du score wellness</h2></div></div>${renderWellnessTrend(wellnessPoints, habitual)}${toneLegend(WELLNESS_LEGEND)}</section>`,
        loadChart: `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CHARGE · 12 SEMAINES</p><h2>Charge hebdomadaire</h2></div></div>${renderWeeklyLoadTrend(load.daily)}${toneLegend(WEEK_LOAD_LEGEND)}</section>`,
        history: `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">HISTORIQUE</p><h2>Toutes ses séances</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>SÉANCE</th><th>PRÉSENCE</th><th>WELLNESS</th><th>ÉTAT</th><th>RPE</th><th>DURÉE</th><th>CHARGE</th><th>NOTE AU STAFF</th></tr></thead><tbody>${historyRows || '<tr><td colspan="9" class="secure-muted">Aucune séance enregistrée pour ce joueur.</td></tr>'}</tbody></table></div></section>`,
      });
    }
    return `<div class="secure-title"><div><p class="eyebrow">FICHE JOUEUR${details ? ` · ${details}` : ''}</p><h1>${html(player.display_name)}</h1><p>${wellnessBySession.size} réponse${wellnessBySession.size === 1 ? '' : 's'} wellness · ${workloadBySession.size} saisie${workloadBySession.size === 1 ? '' : 's'} de charge</p></div>${isPortal() ? `<div class="secure-actions"><button class="btn" type="button" data-report-player="${html(player.id)}">${icon('document')} Bilan (PDF)</button></div>` : `<div class="secure-actions"><button class="btn button-secondary" type="button" data-report-player="${html(player.id)}">${icon('document')} Bilan</button><button class="btn button-secondary" data-action="edit-player" data-id="${html(player.id)}">Modifier la fiche</button><button class="btn" data-action="close-profile">Retour</button></div>`}</div>${tiles}${renderPlayerData(player)}${renderPlayerGrowth(player)}${renderPlayerTests(player)}${renderPlayerRadar(player)}${renderPlayerInjuries(player)}${renderPlayerSeason(player)}${renderPlayerMatches(player)}${renderPlayerVideo(player)}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">WELLNESS · 30 DERNIÈRES RÉPONSES</p><h2>Évolution du score wellness</h2></div></div>${renderWellnessTrend(wellnessPoints, habitual)}${toneLegend(WELLNESS_LEGEND)}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CHARGE · 12 SEMAINES</p><h2>Charge hebdomadaire</h2></div></div>${renderWeeklyLoadTrend(load.daily)}${toneLegend(WEEK_LOAD_LEGEND)}</section>${isPortal() && !portal.showHistory ? `<section class="secure-panel history-toggle"><button class="btn button-secondary history-button" type="button" data-action="portal-history" aria-expanded="false">Historique des séances <span>${sessions.length}</span></button></section>` : `<section class="secure-panel" id="portal-history"><div class="secure-title"><div><p class="eyebrow">HISTORIQUE</p><h2>Toutes ses séances</h2></div>${isPortal() ? '<button class="btn button-secondary" type="button" data-action="portal-history" aria-expanded="true">Masquer l’historique</button>' : ''}</div><div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>SÉANCE</th><th>PRÉSENCE</th><th>WELLNESS</th><th>ÉTAT</th><th>RPE</th><th>DURÉE</th><th>CHARGE</th><th>NOTE AU STAFF</th></tr></thead><tbody>${historyRows || '<tr><td colspan="9" class="secure-muted">Aucune séance enregistrée pour ce joueur.</td></tr>'}</tbody></table></div></section>`}`;
  }

  // Charge par semaine calendaire (lundi → dimanche) : graphique de la moyenne par joueur + tableau joueur × semaine.
  let weeklyLoadWeeks = 12;
  function renderWeeklyTeamLoad() {
    const today = todayKey();
    const mondayOf = (key) => shiftDays(key, -((new Date(`${key}T12:00:00`).getDay() + 6) % 7));
    const currentMonday = mondayOf(today);
    const weeks = Array.from({ length: weeklyLoadWeeks }, (_, index) => {
      const start = shiftDays(currentMonday, -7 * (weeklyLoadWeeks - 1 - index));
      return { start, end: shiftDays(start, 6), current: start === currentMonday };
    });
    const players = admin.players.filter((player) => player.active);
    const table = players.map((player) => {
      const { daily } = playerLoadMetrics(player);
      const loads = weeks.map((week) => {
        let total = 0;
        let seen = false;
        for (let offset = 0; offset < 7; offset += 1) {
          const value = daily.get(shiftDays(week.start, offset));
          if (value != null) { total += value; seen = true; }
        }
        return seen ? total : null;
      });
      return { player, loads };
    });
    const averages = weeks.map((_, index) => {
      const values = table.map((row) => row.loads[index]).filter((value) => value != null);
      return values.length ? { value: values.reduce((sum, value) => sum + value, 0) / values.length, count: values.length } : null;
    });
    const weekLabel = (week) => `${shortDate(week.start)}${week.current ? ' · en cours' : ''}`;
    const toolbar = `<label class="metric-chart-toolbar">Période<select data-weekly-weeks>${[8, 12, 24, 52].map((count) => `<option value="${count}" ${count === weeklyLoadWeeks ? 'selected' : ''}>${count} semaines</option>`).join('')}</select></label>`;
    let chart = '<p class="workload-chart-empty">Aucune charge mesurée sur cette période.</p>';
    if (averages.some(Boolean)) {
      const slotWidth = weeklyLoadWeeks > 24 ? 22 : 50;
      const left = 46;
      const right = 16;
      const top = 22;
      const bottom = 200;
      const width = Math.max(640, left + right + weeks.length * slotWidth);
      const height = 252;
      const maximum = Math.max(2500, Math.ceil(Math.max(...averages.map((item) => item?.value || 0)) * 1.1 / 500) * 500);
      const y = (value) => bottom - value / maximum * (bottom - top);
      const slot = (width - left - right) / weeks.length;
      const guides = [0, 1500, 1900, 2300].map((value) => `<line x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}" stroke="#e2e8e1"${value ? ' stroke-dasharray="3 4"' : ''}/><text x="${left - 7}" y="${y(value) + 4}" text-anchor="end" fill="#7d8981" font-size="10">${fr(value, 0)}</text>`).join('');
      const every = weeks.length > 24 ? 4 : 1;
      const bars = weeks.map((week, index) => {
        const center = left + index * slot + slot / 2;
        const barWidth = Math.min(30, slot * 0.62);
        const average = averages[index];
        const tip = `Semaine du ${dateText(week.start)} au ${dateText(week.end)}${week.current ? ' (en cours)' : ''} · ${average ? `${fr(average.value, 0)} UA en moyenne · ${average.count} joueur${average.count > 1 ? 's' : ''}` : 'aucune charge'}`;
        const barTop = average ? y(average.value) : bottom;
        const bar = average
          ? `<rect x="${center - barWidth / 2}" y="${barTop}" width="${barWidth}" height="${bottom - barTop}" rx="2" fill="${TONES[weekLoadTone(average.value)].bar}"${week.current ? ' fill-opacity=".55"' : ''}/>${weeks.length <= 24 ? `<text x="${center}" y="${barTop - 5}" text-anchor="middle" fill="#1d2c26" font-size="9">${fr(average.value, 0)}</text>` : ''}`
          : '';
        const label = index % every === 0 || week.current ? `<text x="${center}" y="${bottom + 16}" text-anchor="middle" fill="#58665d" font-size="9">${shortDate(week.start)}</text>` : '';
        return `<g><title>${html(tip)}</title><rect x="${center - slot / 2}" y="${top}" width="${slot}" height="${bottom - top}" fill="transparent"/>${bar}${label}</g>`;
      }).join('');
      chart = `<div class="workload-chart-wrap"><svg class="workload-chart" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Charge moyenne par joueur, semaine par semaine"><title>Charge moyenne par joueur, semaine par semaine</title>${guides}${bars}<text x="${left}" y="${bottom + 36}" fill="#7d8981" font-size="10">Semaine du (lundi)</text></svg></div>`;
    }
    const ordered = weeks.map((week, index) => ({ week, index })).reverse();
    const head = ordered.map(({ week }) => `<th title="Du ${html(dateText(week.start))} au ${html(dateText(week.end))}">${html(weekLabel(week))}</th>`).join('');
    const cell = (value) => (value == null ? '<td class="secure-muted">—</td>' : `<td>${toneBadge(weekLoadTone(value), `${fr(value, 0)}`)}</td>`);
    const rows = table.map(({ player, loads }) => `<tr><td>${playerLink(player)}</td>${ordered.map(({ index }) => cell(loads[index])).join('')}</tr>`).join('');
    const averageRow = `<tr class="weekly-average"><td><strong>Moyenne équipe</strong></td>${ordered.map(({ index }) => cell(averages[index]?.value ?? null)).join('')}</tr>`;
    const tableHtml = `<div class="tablewrap"><table class="secure-table weekly-load-table"><thead><tr><th>JOUEUR</th>${head}</tr></thead><tbody>${players.length ? averageRow + rows : `<tr><td colspan="${weeks.length + 1}" class="secure-muted">Aucun joueur actif dans l’effectif.</td></tr>`}</tbody></table></div>`;
    return `<section class="secure-panel" id="weekly-load-panel"><div class="secure-title"><div><p class="eyebrow">CHARGE D’ENTRAÎNEMENT · SEMAINE PAR SEMAINE</p><h2>Charge hebdomadaire</h2><p class="help-text">Total des charges (RPE × durée) de chaque joueur du lundi au dimanche, en UA. Le graphique montre la moyenne par joueur ayant une charge dans la semaine.</p></div>${toolbar}</div>${chart}<p class="secure-muted" style="margin:14px 0 6px">Détail par joueur (semaine la plus récente à gauche)</p>${tableHtml}${toneLegend(WEEK_LOAD_LEGEND)}</section>`;
  }

  function renderWorkload() {
    const playerMetrics = [];
    const ACWR_ORDER = { 'load-risk': 0, 'load-over': 1, 'load-under': 2, 'load-normal': 3, 'load-pending': 4 };
    const ACWR_TONE = { 'load-risk': 'red', 'load-over': 'orange', 'load-under': 'blue', 'load-normal': 'green' };
    const monotonyTone = (value) => (value > 2 ? 'red' : value >= 1.5 ? 'orange' : 'green');
    const gauge = (ratio, tone) => {
      const position = Math.min(2, Math.max(0, ratio)) / 2 * 100;
      return `<span class="acwr-gauge" aria-hidden="true"><i style="left:${position}%;background:${TONES[tone].bar}"></i></span>`;
    };
    const indicators = admin.players.filter((player) => player.active).map((player) => {
      const metrics = playerLoadMetrics(player);
      playerMetrics.push({ name: player.display_name, load: metrics.weeklyLoad, state: metrics.loadState, label: metrics.loadLabel });
      return { player, ...metrics };
    }).sort((a, b) => ACWR_ORDER[a.loadState] - ACWR_ORDER[b.loadState] || (b.ratio ?? 0) - (a.ratio ?? 0) || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const zoneCount = (state) => indicators.filter((item) => item.loadState === state).length;
    const highMonotony = indicators.filter((item) => item.monotony !== null && item.monotony > 2).length;
    const summary = `<div class="acwr-summary">${[['load-risk', 'red'], ['load-over', 'orange'], ['load-normal', 'green'], ['load-under', 'blue']].map(([state, tone]) => `<div class="acwr-count tone-${tone}"><strong>${zoneCount(state)}</strong><span>${ACWR_LABELS[state]}</span></div>`).join('')}<div class="acwr-count tone-${highMonotony ? 'red' : 'green'}"><strong>${highMonotony}</strong><span>Monotonie élevée</span></div></div>${zoneCount('load-pending') ? `<p class="secure-muted" style="margin:8px 0 0">${zoneCount('load-pending')} joueur${zoneCount('load-pending') > 1 ? 's' : ''} sans ratio : il faut au moins 3 semaines de charge sur les 4 dernières.</p>` : ''}`;
    const playerRows = indicators.map((item) => {
      const tone = ACWR_TONE[item.loadState];
      const ratioCell = item.ratio === null
        ? '<span class="secure-muted">—</span>'
        : `<div class="acwr-cell">${toneBadge(tone, fr(item.ratio, 2))}${gauge(item.ratio, tone)}</div>`;
      const warning = item.missingRecent ? '<div class="load-warning" title="Le joueur était présent à une séance des 7 derniers jours sans charge saisie : les valeurs sont sous-estimées.">' + icon('alert') + ' Charge manquante sur 7 j</div>' : '';
      return `<tr><td>${playerLink(item.player)}${warning}</td><td>${toneBadge(weekLoadTone(item.weeklyLoad), `${fr(item.weeklyLoad, 0)} UA`)}</td><td>${item.chronicWeeks ? `${fr(item.chronic, 0)} UA` : '<span class="secure-muted">—</span>'}</td><td>${ratioCell}</td><td><span class="load-state ${item.loadState}">${item.loadLabel}</span></td><td>${item.monotony === null ? '<span class="secure-muted">—</span>' : toneBadge(monotonyTone(item.monotony), fr(item.monotony, 2))}</td><td>${item.strain === null ? '<span class="secure-muted">—</span>' : `${fr(item.strain, 0)}`}</td><td>${item.fitness === null ? '<span class="secure-muted">—</span>' : `${fr(item.fitness, 0)}`}</td><td>${item.latest?.rpe != null ? `${fr(item.latest.rpe, 0)} / 10` : '—'}</td></tr>`;
    }).join('');
    const indicatorsSection = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">INDICATEURS ATHLÈTE · 7 DERNIERS JOURS</p><h2>Ratio aigu / chronique et monotonie</h2><p class="help-text">Joueurs à surveiller en premier, puis du ratio le plus élevé au plus faible.</p></div></div>${summary}<div class="tablewrap"><table class="secure-table acwr-table"><thead><tr><th>JOUEUR</th><th title="Somme des charges des 7 derniers jours">CHARGE AIGUË · 7 J</th><th title="Moyenne hebdomadaire des 28 derniers jours">CHARGE CHRONIQUE · 28 J</th><th>RATIO A/C</th><th>ZONE</th><th title="Moyenne journalière ÷ écart-type sur 7 jours">MONOTONIE</th><th title="Charge aiguë × monotonie">CONTRAINTE</th><th title="Charge aiguë − contrainte (Gazzano) : plus la valeur est négative, plus la semaine est répétitive et pénible">FITNESS</th><th>DERNIER RPE</th></tr></thead><tbody>${playerRows || '<tr><td colspan="9" class="secure-muted">Aucun joueur actif dans l’effectif.</td></tr>'}</tbody></table></div><p class="secure-muted" style="margin:12px 0 0">Ratio aigu / chronique</p>${toneLegend([['blue', '< 0,8 · sous-charge'], ['green', '0,8 – 1,3 · zone optimale'], ['orange', '1,3 – 1,5 · vigilance'], ['red', '> 1,5 · risque élevé']])}<p class="secure-muted" style="margin:10px 0 0">Monotonie</p>${toneLegend([['green', '< 1,5 · charge variée'], ['orange', '1,5 – 2 · à surveiller'], ['red', '> 2 · trop répétitive']])}<details class="acwr-help"><summary>Comment lire ces indicateurs ?</summary><p><strong>Charge aiguë :</strong> total des charges (RPE × durée) des 7 derniers jours. C’est la fatigue récente.</p><p><strong>Charge chronique :</strong> moyenne par semaine des 28 derniers jours. C’est ce à quoi le joueur est habitué.</p><p><strong>Ratio aigu / chronique :</strong> charge aiguë ÷ charge chronique. Entre 0,8 et 1,3, la charge augmente sans à-coup. Au-dessus de 1,5, la semaine est beaucoup plus dure que d’habitude et le risque de blessure augmente.</p><p><strong>Monotonie :</strong> charge moyenne par jour ÷ écart-type sur 7 jours (repos comptés à 0). Au-dessus de 2, les séances se ressemblent trop, sans vraie journée légère.</p><p><strong>Contrainte :</strong> charge aiguë × monotonie. Plus elle est haute, plus la semaine est lourde et répétitive.</p><p><strong>Fitness :</strong> charge aiguë − contrainte (Gazzano). Une valeur qui baisse, voire négative, signale une semaine lourde sans récupération suffisante.</p></details></section>`;
    const workloadSessions = [...admin.sessions].sort((a, b) => b.session_date.localeCompare(a.session_date));
    const sessionRows = workloadSessions.map((session) => {
      const responses = admin.workloadResponses.filter((response) => response.session_id === session.id);
      const expectedPlayers = admin.attendance.filter((item) => item.session_id === session.id).length
        || admin.players.filter((player) => player.active).length;
      const average = (field) => {
        const values = responses.map((response) => response[field]).filter((value) => value != null).map(Number);
        return values.length ? fr(values.reduce((sum, value) => sum + value, 0) / values.length, 1) : '—';
      };
      const loadValues = responses.map((response) => response.training_load).filter((value) => value != null).map(Number);
      const averageLoad = loadValues.length ? loadValues.reduce((sum, value) => sum + value, 0) / loadValues.length : null;
      const averageLoadCell = averageLoad === null ? '—' : toneBadge(sessionLoadTone(averageLoad, session), `${fr(averageLoad, 1)} UA`);
      const duration = `<input class="secure-session-duration" data-session-id="${html(session.id)}" type="number" min="1" max="300" step="1" value="${html(session.duration_minutes ?? '')}" aria-label="Durée de ${html(session.title)} en minutes">`;
      return `<tr><td><strong>${html(session.title)}</strong><div class="secure-muted">${dateText(session.session_date)}</div></td><td>${session.session_type === 'match' ? 'Match' : 'Entraînement'}</td><td>${duration}</td><td>${responses.length} / ${expectedPlayers}</td><td>${average('rpe')}${responses.length ? ' / 10' : ''}</td><td>${averageLoadCell}</td><td><button class="btn button-secondary secure-small" data-action="view-session" data-id="${html(session.id)}">Détail</button></td></tr>`;
    });
    const rankedPlayers = playerMetrics.sort((a, b) => b.load - a.load || a.name.localeCompare(b.name, 'fr'));
    const rankingWidth = Math.max(640, rankedPlayers.length * 82 + 62);
    const rankingHeight = 280;
    const rankingLeft = 42;
    const rankingRight = 16;
    const rankingTop = 22;
    const rankingBottom = 210;
    const rankingPlotWidth = rankingWidth - rankingLeft - rankingRight;
    const rankingPlotHeight = rankingBottom - rankingTop;
    const rankingMax = Math.max(100, Math.ceil(Math.max(0, ...rankedPlayers.map((player) => player.load)) / 100) * 100);
    const rankingGrid = [0, 0.5, 1].map((fraction) => {
      const y = rankingBottom - fraction * rankingPlotHeight;
      return `<line x1="${rankingLeft}" y1="${y}" x2="${rankingWidth - rankingRight}" y2="${y}" stroke="#e2e8e1"/><text x="${rankingLeft - 7}" y="${y + 4}" text-anchor="end" fill="#7d8981" font-size="10">${fr(rankingMax * fraction, 0)}</text>`;
    }).join('');
    const rankingBars = rankedPlayers.map((player, index) => {
      const slot = rankingPlotWidth / Math.max(1, rankedPlayers.length);
      const center = rankingLeft + index * slot + slot / 2;
      const barWidth = Math.min(38, slot * 0.58);
      const barHeight = player.load / rankingMax * rankingPlotHeight;
      const y = rankingBottom - barHeight;
      const first = shortName(player.name);
      const label = first.length > 11 ? `${first.slice(0, 10)}…` : first;
      return `<g><title>${html(player.name)} · ${fr(player.load, 0)} UA · ${player.label}</title><rect x="${center - barWidth / 2}" y="${y}" width="${barWidth}" height="${barHeight}" rx="2" fill="${TONES[weekLoadTone(player.load)].bar}"/><text x="${center}" y="${Math.max(rankingTop + 10, y - 5)}" text-anchor="middle" fill="#1d2c26" font-size="9">${fr(player.load, 0)}</text><text x="${center}" y="${rankingBottom + 18}" text-anchor="middle" fill="#58665d" font-size="9">${html(label)}</text></g>`;
    }).join('');
    const chart = rankedPlayers.length
      ? `<svg class="workload-chart" width="${rankingWidth}" height="${rankingHeight}" viewBox="0 0 ${rankingWidth} ${rankingHeight}" role="img" aria-label="Classement des charges d’entraînement des joueurs sur les 7 derniers jours"><title>Charge totale sur les 7 derniers jours, du plus élevé à gauche au plus faible à droite</title>${rankingGrid}${rankingBars}</svg>`
      : '<p class="workload-chart-empty">Aucun joueur actif dans l’effectif.</p>';
    const chartSection = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CHARGE D’ENTRAÎNEMENT · 7 JOURS</p><h2>Classement des joueurs</h2></div></div><div class="workload-chart-wrap">${chart}</div>${toneLegend(WEEK_LOAD_LEGEND)}</section>`;
    return `<div class="secure-title"><div><p class="eyebrow page-label">CHARGE INTERNE · SUIVI U14</p><h1>Charge & RPE</h1></div></div>${renderGrowthLoadPanel(indicators)}${chartSection}${renderWeeklyTeamLoad()}${indicatorsSection}<section class="secure-panel more-rows"><div class="secure-title"><div><p class="eyebrow">SUIVI SÉANCE PAR SÉANCE</p><h2>Charge et RPE par séance</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>SÉANCE</th><th>TYPE</th><th>DURÉE · STAFF</th><th>RÉPONSES</th><th>RPE MOYEN</th><th>CHARGE MOYENNE</th><th></th></tr></thead><tbody>${limitRows(sessionRows) || '<tr><td colspan="7" class="secure-muted">Aucune séance créée.</td></tr>'}</tbody></table></div>${moreButton(sessionRows.length)}<p class="secure-muted" style="margin:10px 0 0">Entraînement</p>${toneLegend(TRAINING_LOAD_LEGEND)}<p class="secure-muted" style="margin:10px 0 0">Match</p>${toneLegend(MATCH_LOAD_LEGEND)}</section>`;
  }

  // ---- Page Questionnaires : modèle utilisé pour les séances créées ensuite ----
  const QUESTION_KINDS = {
    wellness: { table: 'questionnaire_questions', list: () => admin.questions, snapshot: 'form_snapshot', responses: () => admin.responses, title: 'Questionnaire wellness' },
    workload: { table: 'workload_questions', list: () => admin.workloadQuestions, snapshot: 'workload_snapshot', responses: () => admin.workloadResponses, title: 'Questionnaire de charge' },
  };
  const activeQuestions = (kind) => QUESTION_KINDS[kind].list().filter((question) => question.active)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const templateSnapshot = (kind) => activeQuestions(kind).map(snapshotOf);
  // Séances à venir, ouvertes, sans aucune réponse à ce questionnaire, dont la version diffère du modèle actuel.
  function outdatedSessions(kind) {
    const config = QUESTION_KINDS[kind];
    const template = stableJson(templateSnapshot(kind));
    const answered = new Set(config.responses().map((response) => response.session_id));
    return admin.sessions.filter((session) => session.session_date >= todayKey() && session.status !== 'closed'
      && !answered.has(session.id) && stableJson(session[config.snapshot] || []) !== template);
  }

  function questionTypeLabel(question) {
    if (question.metric_key === 'duration_minutes') return 'Durée · calcul de la charge';
    if (question.metric_key === 'rpe') return `RPE ${question.scale_min}–${question.scale_max} · calcul de la charge`;
    if (question.question_type === 'scale') return `Échelle ${question.scale_min}–${question.scale_max}`;
    return { number: 'Nombre', short_text: 'Texte court', single_choice: 'Choix unique' }[question.question_type] || question.question_type;
  }

  function questionAnswersPreview(question) {
    if (question.question_type === 'scale') {
      return `<ol class="answers-preview">${scaleOptions(snapshotOf(question)).map((option) => `<li><span class="scale-dot" style="--dot:${option.color}">${option.value}</span><span>${html(option.label || '—')}${option.detail ? ` <small>${html(option.detail)}</small>` : ''}</span></li>`).join('')}</ol>`;
    }
    if (question.question_type === 'single_choice') return `<div class="answers-chips">${(question.options || []).map((option) => `<span>${html(option)}</span>`).join('')}</div>`;
    return `<p class="secure-muted answers-free">${question.question_type === 'number' ? 'Réponse : un nombre' : 'Réponse libre (texte)'}</p>`;
  }

  function renderQuestionList(kind) {
    const config = QUESTION_KINDS[kind];
    const active = activeQuestions(kind);
    const retired = config.list().filter((question) => !question.active);
    const editAction = kind === 'wellness' ? 'edit-question' : 'edit-workload-question';
    const card = (question, index) => {
      const protectedNote = kind === 'wellness'
        ? (isScoredQuestion(question) ? 'Comptée dans le score wellness' : '')
        : (question.metric_key ? 'Indispensable au calcul de la charge' : '');
      const removeButton = protectedNote ? '' : `<button class="btn button-secondary secure-small" data-action="${kind === 'wellness' ? 'archive-question' : 'archive-workload-question'}" data-id="${html(question.id)}">Retirer</button>`;
      return `<article class="question-card"><div class="question-order"><span>${index + 1}</span><button class="btn button-secondary secure-small" data-action="move-question" data-kind="${kind}" data-id="${html(question.id)}" data-direction="-1" ${index === 0 ? 'disabled' : ''} aria-label="Monter la question">↑</button><button class="btn button-secondary secure-small" data-action="move-question" data-kind="${kind}" data-id="${html(question.id)}" data-direction="1" ${index === active.length - 1 ? 'disabled' : ''} aria-label="Descendre la question">↓</button></div><div class="question-body"><h3>${html(question.prompt)}</h3>${question.help_text ? `<p class="secure-muted">${html(question.help_text)}</p>` : ''}<div class="question-meta"><span class="secure-tag">${html(questionTypeLabel(question))}</span><span class="secure-tag">${question.required ? 'Obligatoire' : 'Facultative'}</span>${protectedNote ? `<span class="secure-tag question-protected">${protectedNote}</span>` : ''}</div>${question.metric_key === 'duration_minutes' ? '' : questionAnswersPreview(question)}</div><div class="secure-actions question-actions"><button class="btn secure-small" data-action="${editAction}" data-id="${html(question.id)}">Modifier</button>${removeButton}</div></article>`;
    };
    const retiredBlock = retired.length
      ? `<details class="retired-questions"><summary>Questions retirées (${retired.length})</summary>${retired.map((question) => `<div class="retired-question"><span>${html(question.prompt)}</span><button class="btn button-secondary secure-small" data-action="${kind === 'wellness' ? 'restore-question' : 'restore-workload-question'}" data-id="${html(question.id)}">Remettre dans le questionnaire</button></div>`).join('')}</details>`
      : '';
    const intro = kind === 'wellness'
      ? 'Rempli avant la séance. Les 6 questions du score wellness gardent leur échelle de 1 à 5 (5 = meilleur état) ; leur texte et leurs réponses restent modifiables.'
      : 'Rempli après la séance. Le RPE et la durée servent au calcul de la charge (RPE × durée).';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">${kind === 'wellness' ? 'AVANT LA SÉANCE' : 'APRÈS LA SÉANCE'}</p><h2>${config.title}</h2><p class="help-text">${intro}</p></div><div class="secure-actions"><button class="btn button-secondary" data-action="preview-questionnaire" data-kind="${kind}">Aperçu joueur</button><button class="btn" data-action="${kind === 'wellness' ? 'new-question' : 'new-workload-question'}">+ Ajouter une question</button></div></div><div class="question-cards">${active.map(card).join('') || '<p class="secure-muted">Ajoute au moins une question pour créer une séance.</p>'}</div>${retiredBlock}</section>`;
  }

  function renderQuestions() {
    const pending = [...new Set([...outdatedSessions('wellness'), ...outdatedSessions('workload')].map((session) => session.id))];
    const banner = pending.length
      ? `<div class="questions-banner"><div><strong>${pending.length} séance${pending.length > 1 ? 's' : ''} à venir ${pending.length > 1 ? 'utilisent' : 'utilise'} encore l’ancienne version.</strong><span>${pending.length > 1 ? "Mets-les" : "Mets-la"} à jour pour que les joueurs reçoivent ces questions. Les séances qui ont déjà des réponses ne sont pas modifiées.</span></div><button class="btn" data-action="apply-questions">Mettre à jour ${pending.length > 1 ? 'ces séances' : 'cette séance'}</button></div>`
      : '<p class="secure-muted questions-uptodate">✓ Toutes les séances à venir utilisent cette version des questionnaires.</p>';
    return `<div class="secure-title"><div><p class="eyebrow page-label">QUESTIONS ENVOYÉES AUX JOUEURS</p><h1>Questionnaires</h1><p class="help-text">Modifie le texte, les réponses proposées et l’ordre des questions. Chaque nouvelle séance reprend automatiquement cette version.</p></div></div>${banner}${renderQuestionList('wellness')}${renderQuestionList('workload')}`;
  }

  function renderWorkloadQuestions() {
    return '';
  }

  function openQuestionnairePreview(kind) {
    const questions = templateSnapshot(kind).filter((question) => question.metricKey !== 'duration_minutes');
    const field = (question) => {
      if (question.type === 'scale') return `<div class="scale-list">${scaleOptions(question).map((option) => `<label class="scale-choice"><input type="radio" name="preview-${html(question.id)}" value="${option.value}">${scaleChoiceInner(option)}</label>`).join('')}</div>`;
      if (question.type === 'number') return '<input type="number" placeholder="Nombre">';
      if (question.type === 'single_choice') return `<select><option>Choisir</option>${(question.options || []).map((option) => `<option>${html(option)}</option>`).join('')}</select>`;
      return '<textarea rows="2" placeholder="Réponse libre"></textarea>';
    };
    const fields = questions.map((question, index) => `<fieldset class="pq-question"><legend>${index + 1}. ${html(question.metricKey === 'rpe' ? 'Effort ressenti pendant la séance (RPE)' : question.prompt)}${question.required ? '' : ' <span class="secure-muted">(facultatif)</span>'}</legend>${question.helpText ? `<p class="secure-muted">${html(question.helpText)}</p>` : ''}${field(question)}</fieldset>`).join('');
    const dialog = openDialog(`<form class="portal-questionnaire questionnaire-preview"><p class="secure-tag">Aperçu · rien n’est enregistré</p><h2>${QUESTION_KINDS[kind].title}</h2>${fields || '<p class="secure-muted">Aucune question.</p>'}<div class="secure-dialog-actions"><button class="btn" type="button" data-action="close-dialog">Fermer l’aperçu</button></div></form>`);
    one('.questionnaire-preview', dialog).onsubmit = (event) => event.preventDefault();
  }

  async function applyQuestionsToSessions() {
    const updates = new Map();
    for (const kind of ['wellness', 'workload']) {
      const snapshot = templateSnapshot(kind);
      for (const session of outdatedSessions(kind)) {
        updates.set(session.id, { ...(updates.get(session.id) || {}), [QUESTION_KINDS[kind].snapshot]: snapshot });
      }
    }
    const results = await Promise.all([...updates].map(([id, values]) => client.from('sessions').update(values).eq('id', id)));
    const failed = results.filter((result) => result.error).length;
    await loadAdmin();
    renderAdmin();
    toast(failed ? `Mise à jour incomplète : ${failed} séance${failed > 1 ? 's' : ''} non modifiée${failed > 1 ? 's' : ''}.` : `${updates.size} séance${updates.size > 1 ? 's' : ''} mise${updates.size > 1 ? 's' : ''} à jour.`);
  }

  // Nombre de joueurs attendus à une séance : actifs, hors absents, non convoqués, blessés et U15D2.
  function expectedPlayers(session) {
    const notExpected = new Set(['absent', 'not_called', 'injured', 'called_u15', 'called_u15r1']);
    const statusByPlayer = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
    // Un joueur qui a répondu compte toujours parmi les attendus (ex. U15D2 qui remplit quand même le questionnaire).
    const responded = new Set(admin.responses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    return admin.players.filter((player) => responded.has(player.id) || (player.active && !notExpected.has(statusByPlayer.get(player.id)))).length;
  }

  const monthLabel = (key) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${key}-15T12:00:00`)).toUpperCase();

  // ═══════════════ Planification ═══════════════
  // Espace dédié : modèles à gauche (à glisser), calendrier à droite (mois, semaine, jour, agenda, saison).
  // Séances et matchs restent dans leurs tables. Réunions, rendez-vous, cycles et modèles (staff uniquement)
  // sont rangés dans app_settings, une ligne par élément : plan_tpl_…, plan_evt_…, plan_cyc_….
  const PLAN_COLORS = { vert: '#6fcf7c', menthe: '#a5ecb8', rouge: '#f07f7d', orange: '#f49a52', jaune: '#f3d362', bleu: '#7fb2fa', ciel: '#aee7fb', violet: '#b09af8', rose: '#dd96f3', turquoise: '#66d3bf' };
  const PLAN_TEAM_COLORS = { U14R1: 'rouge', U15D2: 'bleu', U15R1: 'violet', Amical: 'jaune' };
  const PLAN_VIEWS = [['month', 'Mois'], ['week', 'Semaine'], ['day', 'Jour'], ['agenda', 'Agenda'], ['season', 'Saison']];
  const PLAN_KINDS = {
    session: { label: 'Séances', one: 'Séance', glyph: 'run', hint: 'Visibles par les joueurs' },
    match: { label: 'Matchs', one: 'Match', glyph: 'ball', hint: 'Visibles par les joueurs' },
    meeting: { label: 'Réunions', one: 'Réunion', glyph: 'message', hint: 'Staff uniquement' },
    rdv: { label: 'Rendez-vous', one: 'Rendez-vous', glyph: 'user', hint: 'Staff uniquement' },
    cycle: { label: 'Blocs de travail', one: 'Bloc', glyph: 'chart', hint: 'Staff uniquement' },
  };
  const PLAN_DEFAULT_TEMPLATES = [
    ['s1', 'session', 'Séance collective', 'vert', 90, 6], ['s2', 'session', 'Récupération J+1', 'menthe', 60, 3], ['s3', 'session', 'Séance intensive', 'orange', 90, 8],
    ['s4', 'session', 'Veille de match', 'jaune', 60, 4], ['s5', 'session', 'Préparation physique', 'bleu', 60, 7],
    ['m1', 'meeting', 'Réunion staff', 'violet', 60], ['m2', 'meeting', 'Analyse vidéo', 'ciel', 30], ['m3', 'meeting', 'Réunion parents', 'rose', 60],
    ['r1', 'rdv', 'Kiné', 'turquoise', 30], ['r2', 'rdv', 'Rendez-vous médical', 'rouge', 30], ['r3', 'rdv', 'Entretien individuel', 'ciel', 20], ['r4', 'rdv', 'Réathlétisation', 'orange', 45],
    ['c1', 'cycle', 'Développement', 'turquoise', 21], ['c2', 'cycle', 'Compétition', 'violet', 28], ['c3', 'cycle', 'Récupération', 'menthe', 7],
  ].map(([id, kind, title, color, duration, rpe]) => ({ id, kind, title, color, duration, rpe: rpe || null }));
  const planPhone = () => window.matchMedia('(max-width:760px)').matches;
  const planState = { view: '', date: todayKey(), filter: '', q: '', side: true, sheet: false, manage: false, closed: {}, scroll: null, undo: null };
  try { const saved = JSON.parse(localStorage.getItem('suivi-planif')) || {}; ['view', 'side', 'closed'].forEach((key) => { if (saved[key] !== undefined) planState[key] = saved[key]; }); } catch { /* stockage indisponible */ }
  const savePlanState = () => { try { localStorage.setItem('suivi-planif', JSON.stringify({ view: planState.view, side: planState.side, closed: planState.closed })); } catch { /* stockage indisponible */ } };
  // Couleur libre : éclaircie si besoin pour que le texte foncé reste lisible dessus.
  const planColor = (name) => {
    if (!/^#[0-9a-f]{6}$/i.test(name || '')) return PLAN_COLORS[name] || PLAN_COLORS.vert;
    let rgb = [1, 3, 5].map((at) => parseInt(name.slice(at, at + 2), 16));
    const light = () => rgb.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    while (light() < 0.27) rgb = rgb.map((value) => Math.min(255, Math.round(value + (255 - value) * 0.1) + 1));
    return `#${rgb.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  };
  const planRows = (prefix) => (admin.planRows || []).filter((row) => row.key.startsWith(prefix)).map((row) => ({ ...row.value, id: row.key.slice(prefix.length) }));
  const planId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const planDay = (key, options) => new Intl.DateTimeFormat('fr-FR', options).format(new Date(`${key}T12:00:00`));
  const planDuration = (minutes) => (minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, '0')}` : ''}` : `${minutes} min`);

  function planTemplates() {
    const saved = new Map(planRows('plan_tpl_').map((item) => [item.id, item]));
    const list = PLAN_DEFAULT_TEMPLATES.map((item) => saved.get(item.id) || item);
    saved.forEach((item, id) => { if (!PLAN_DEFAULT_TEMPLATES.some((base) => base.id === id)) list.push(item); });
    return [...list.filter((item) => !item.deleted), ...TEAMS.map((team) => ({ id: `team-${team}`, kind: 'match', title: team, team, color: PLAN_TEAM_COLORS[team], duration: 80, fixed: true }))];
  }
  function planEvents() {
    const templates = planTemplates();
    const colors = new Map(templates.map((item) => [`${item.kind}|${nameKey(item.title)}`, item.color]));
    const list = admin.sessions.map((session) => {
      const start = timeToMinutes(session.start_time);
      const end = timeToMinutes(session.end_time);
      const duration = start !== null && end > start ? end - start : session.duration_minutes || 90;
      const meta = sessionMeta(session.id);
      return { kind: 'session', id: session.id, title: session.title, date: session.session_date, start, duration, place: session.location || '', team: '', color: isMatch(session) ? 'rouge' : colors.get(`session|${nameKey(session.title)}`) || qualityColor(meta?.quality), raw: session };
    });
    (admin.matches || []).forEach((match) => list.push({ kind: 'match', id: match.id, title: `${match.team} · ${matchTitle(match)}`, date: match.match_date, start: timeToMinutes(match.kickoff_time), duration: match.duration_minutes || 80, place: match.venue || '', team: match.team, color: PLAN_TEAM_COLORS[match.team], raw: match }));
    planRows('plan_evt_').forEach((item) => {
      const player = item.player_id ? admin.players.find((entry) => entry.id === item.player_id) : null;
      list.push({ kind: ['rdv', 'draft'].includes(item.kind) ? item.kind : 'meeting', id: item.id, title: `${item.title}${player ? ` · ${player.display_name}` : ''}`, date: item.date, start: timeToMinutes(item.start), duration: item.duration || 30, place: item.place || '', team: '', color: item.color, raw: item });
    });
    list.forEach((item) => { item.color = paintOf(item.kind, item.id, item.color); });
    const q = searchKey(planState.q);
    return list.filter((item) => item.date
      && (!planState.filter || item.kind === planState.filter || (planState.filter === 'session' && item.kind === 'draft') || (planState.filter === 'staff' && ['meeting', 'rdv'].includes(item.kind)) || item.team === planState.filter)
      && (!q || searchKey(`${item.title} ${item.place}`).includes(q)))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? -1) - (b.start ?? -1) || a.title.localeCompare(b.title));
  }
  const planCycles = () => planRows('plan_cyc_').filter((item) => item.from && item.to).map((item) => ({ ...item, painted: !!paintOf('cycle', item.id), color: paintOf('cycle', item.id, item.color) })).sort((a, b) => a.from.localeCompare(b.from));

  // ——— Affichage ———
  const planEventButton = (item, extra = '', style = '') => `<button type="button" class="pl-event ${extra} ${item.kind === 'draft' ? 'is-draft' : ''}" style="--c:${planColor(item.color)};${style}" data-plan-open="${item.kind}" data-id="${html(item.id)}" ${readOnly ? '' : `data-plan-drag="${item.kind}"`} title="${html(item.title)}"><b>${icon(isMatch(item.raw) ? 'ball' : planKind(item.kind).glyph)}<span>${html(item.title)}</span></b><small>${item.start === null ? 'Sans horaire' : `${minutesToTime(item.start)} · ${planDuration(item.duration)}`}</small></button>`;
  const planCycleBars = (days) => {
    const [first, last] = [days[0], days.at(-1)];
    return [...planCycles(), ...planMarkers().map((item) => ({ ...item, marker: true }))].filter((item) => item.from <= last && item.to >= first).map((item) => {
      const start = days.indexOf(item.from < first ? first : item.from);
      const end = days.indexOf(item.to > last ? last : item.to);
      return `<button type="button" class="pl-cycle" style="--c:${planColor(item.color)};grid-column:${start + 1}/${end + 2}" ${item.marker ? 'data-prep="marker"' : 'data-plan-open="cycle"'} data-id="${html(item.id)}"><span>${html(item.title)}</span></button>`;
    }).join('');
  };
  function renderPlanGrid(days, events) {
    const timed = events.filter((item) => days.includes(item.date) && item.start !== null);
    const from = Math.min(8, ...timed.map((item) => Math.floor(item.start / 60)));
    const to = Math.max(22, ...timed.map((item) => Math.min(24, Math.ceil((item.start + item.duration) / 60))));
    const hours = Array.from({ length: to - from }, (_, index) => from + index);
    const today = todayKey();
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const columns = `--days:${days.length}`;
    const heads = days.map((day) => {
      const minutes = events.filter((item) => item.date === day && ['session', 'draft'].includes(item.kind)).reduce((sum, item) => sum + item.duration, 0);
      return `<button type="button" class="pl-head ${day === today ? 'is-today' : ''}" data-plan-day="${day}">${planDay(day, { weekday: 'short' })} <strong>${Number(day.slice(8))}</strong>${minutes ? `<i>${planDuration(minutes)}</i>` : ''}</button>`;
    }).join('');
    const allDay = days.map((day) => `<div class="pl-allday" data-plan-cell="${day}">${events.filter((item) => item.date === day && item.start === null).map((item) => planEventButton(item, 'is-chip')).join('')}</div>`).join('');
    const cycles = planCycleBars(days);
    const cols = days.map((day) => {
      const list = timed.filter((item) => item.date === day);
      const places = layoutEvents(list.map((item) => ({ start: item.start, end: item.start + Math.max(30, item.duration) })));
      const line = day === today && nowMinutes >= from * 60 && nowMinutes < to * 60 ? `<div class="pl-now" style="top:${((nowMinutes / 60 - from) / hours.length) * 100}%"></div>` : '';
      return `<div class="pl-col ${day === today ? 'is-today' : ''}" data-plan-cell="${day}" data-from="${from}" data-hours="${hours.length}">${line}${list.map((item, index) => {
        const { column, columns: count } = places[index];
        return planEventButton(item, item.duration < 45 ? 'is-block is-short' : 'is-block', `top:${((item.start / 60 - from) / hours.length) * 100}%;height:${(Math.max(30, item.duration) / 60 / hours.length) * 100}%;left:${(column / count) * 100}%;width:${100 / count}%`);
      }).join('')}</div>`;
    }).join('');
    return `<div class="pl-scroll" style="${columns}"><div class="pl-top"><div class="pl-row"><span class="pl-gutter"></span>${heads}</div>${cycles ? `<div class="pl-row"><span class="pl-gutter">Blocs</span><div class="pl-cycles">${cycles}</div></div>` : ''}<div class="pl-row pl-row-allday"><span class="pl-gutter">Sans h.</span>${allDay}</div></div><div class="pl-row pl-hours" style="--hours:${hours.length}"><div class="pl-gutter pl-times">${hours.map((hour) => `<span>${String(hour).padStart(2, '0')}:00</span>`).join('')}</div>${cols}</div></div>`;
  }
  function renderPlanMonth(events) {
    const month = planState.date.slice(0, 7);
    const weeks = [];
    for (let day = mondayOf(`${month}-01`); day.slice(0, 7) <= month; day = shiftDays(day, 7)) weeks.push(Array.from({ length: 7 }, (_, index) => shiftDays(day, index)));
    const today = todayKey();
    const limit = planPhone() ? 3 : 4;
    return `<div class="pl-scroll pl-month"><div class="pl-month-head">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((name) => `<span>${name}</span>`).join('')}</div>${weeks.map((days) => {
      const cycles = planCycleBars(days);
      return `<div class="pl-week">${cycles ? `<div class="pl-cycles">${cycles}</div>` : ''}<div class="pl-week-days">${days.map((day) => {
        const list = events.filter((item) => item.date === day);
        return `<div class="pl-cell ${day.startsWith(month) ? '' : 'is-out'} ${day === today ? 'is-today' : ''}" data-plan-cell="${day}"><button type="button" class="pl-num" data-plan-day="${day}" aria-label="${html(planDay(day, { day: 'numeric', month: 'long' }))}">${Number(day.slice(8))}</button>${list.slice(0, limit).map((item) => planEventButton(item, 'is-chip')).join('')}${list.length > limit ? `<button type="button" class="pl-more" data-plan-day="${day}">+ ${list.length - limit}</button>` : ''}</div>`;
      }).join('')}</div></div>`;
    }).join('')}</div>`;
  }
  function renderPlanAgenda(events) {
    const end = shiftDays(planState.date, 27);
    const list = events.filter((item) => item.date >= planState.date && item.date <= end);
    const days = [...new Set(list.map((item) => item.date))];
    const cycles = planCycles().filter((item) => item.from <= end && item.to >= planState.date);
    return `<div class="pl-scroll pl-agenda">${cycles.map((item) => `<button type="button" class="pl-cycle" style="--c:${planColor(item.color)}" data-plan-open="cycle" data-id="${html(item.id)}"><span>${html(item.title)} · du ${html(planDay(item.from, { day: 'numeric', month: 'short' }))} au ${html(planDay(item.to, { day: 'numeric', month: 'short' }))}</span></button>`).join('')}${days.map((day) => `<div class="pl-agenda-day"><button type="button" class="pl-agenda-date ${day === todayKey() ? 'is-today' : ''}" data-plan-day="${day}"><strong>${Number(day.slice(8))}</strong>${html(planDay(day, { weekday: 'short', month: 'short' }))}</button><div>${list.filter((item) => item.date === day).map((item) => planEventButton(item, 'is-line')).join('')}</div></div>`).join('') || '<p class="pl-empty">Rien de prévu sur ces 4 semaines.</p>'}</div>`;
  }
  function planSeasonStart() {
    const season = activeSeason();
    if (season?.starts_on && season.starts_on <= planState.date && (!season.ends_on || season.ends_on >= planState.date)) return season.starts_on.slice(0, 7);
    const [year, month] = planState.date.split('-').map(Number);
    return `${month >= 7 ? year : year - 1}-07`;
  }
  function renderPlanSeason(events) {
    const [year, month] = planSeasonStart().split('-').map(Number);
    const byDay = new Map();
    events.forEach((item) => (byDay.get(item.date) || byDay.set(item.date, []).get(item.date)).push(item));
    const cycles = planCycles();
    const today = todayKey();
    return `<div class="pl-scroll pl-season">${Array.from({ length: 12 }, (_, index) => {
      const key = new Date(year, month - 1 + index, 1, 12).toLocaleDateString('sv-SE').slice(0, 7);
      const count = new Date(Number(key.slice(0, 4)), Number(key.slice(5)), 0).getDate();
      const offset = dayDiff(mondayOf(`${key}-01`), `${key}-01`);
      const inMonth = events.filter((item) => item.date.startsWith(key));
      const games = inMonth.filter((item) => item.kind === 'match').length;
      const sessions = inMonth.filter((item) => ['session', 'draft'].includes(item.kind)).length;
      return `<section class="pl-mini"><button type="button" class="pl-mini-title" data-plan-month="${key}">${html(planDay(`${key}-15`, { month: 'long', year: 'numeric' }))}</button><p>${plural(sessions, 'séance')} · ${plural(games, 'match')}</p><div class="pl-mini-grid">${'<span></span>'.repeat(offset)}${Array.from({ length: count }, (_, dayIndex) => {
        const day = `${key}-${String(dayIndex + 1).padStart(2, '0')}`;
        const list = byDay.get(day) || [];
        const main = list.find((item) => item.kind === 'match') || list[0];
        const cycle = cycles.find((item) => item.from <= day && item.to >= day);
        return `<button type="button" class="${main ? 'has-event' : ''} ${day === today ? 'is-today' : ''}" style="${main ? `--c:${planColor(main.color)};` : ''}${cycle ? `box-shadow:inset 0 -3px ${planColor(cycle.color)}` : ''}" data-plan-day="${day}" title="${html([...list.map((item) => item.title), cycle ? `Cycle : ${cycle.title}` : ''].filter(Boolean).join(' · '))}">${dayIndex + 1}</button>`;
      }).join('')}</div></section>`;
    }).join('')}</div>`;
  }
  function planTitle() {
    const { view, date } = planState;
    if (view === 'season') { const start = Number(planSeasonStart().slice(0, 4)); return `Saison ${start}-${start + 1}`; }
    if (view === 'day') return planDay(date, { weekday: 'long', day: 'numeric', month: 'long' });
    if (view === 'agenda') return `À partir du ${planDay(date, { day: 'numeric', month: 'long' })}`;
    if (view === 'week') {
      const [from, to] = [mondayOf(date), shiftDays(mondayOf(date), 6)];
      return from.slice(0, 7) === to.slice(0, 7) ? planDay(from, { month: 'long', year: 'numeric' }) : `${planDay(from, { month: 'short' })} – ${planDay(to, { month: 'short', year: 'numeric' })}`;
    }
    return planDay(date, { month: 'long', year: 'numeric' });
  }
  function renderPlanning() {
    if (!PLAN_VIEWS.some(([key]) => key === planState.view)) planState.view = planPhone() ? 'day' : 'week';
    const { view, date } = planState;
    const events = planEvents();
    const templates = planTemplates();
    const week = Array.from({ length: 7 }, (_, index) => shiftDays(mondayOf(date), index));
    const body = view === 'month' ? renderPlanMonth(events) : view === 'agenda' ? renderPlanAgenda(events) : view === 'season' ? renderPlanSeason(events) : renderPlanGrid(view === 'day' ? [date] : week, events);
    const strip = view === 'day' ? `<div class="pl-strip">${week.map((day) => `<button type="button" class="${day === date ? 'is-active' : ''} ${day === todayKey() ? 'is-today' : ''}" data-plan-day="${day}" data-plan-cell="${day}">${planDay(day, { weekday: 'narrow' })}<strong>${Number(day.slice(8))}</strong><i>${events.filter((item) => item.date === day).slice(0, 3).map((item) => `<u style="background:${planColor(item.color)}"></u>`).join('')}</i></button>`).join('')}</div>` : '';
    const sections = Object.entries(PLAN_KINDS).map(([kind, info]) => {
      const open = !planState.closed[kind];
      return `<section class="pl-section"><div class="pl-section-head"><button type="button" data-plan-toggle="${kind}" aria-expanded="${open}">${info.label}<small>${info.hint}</small></button>${kind === 'match' || readOnly ? '' : `<button type="button" class="pl-add" data-plan-template-new="${kind}" aria-label="Nouveau modèle : ${info.one}" title="Nouveau modèle">+</button>`}</div>${open ? `<div class="pl-chips">${templates.filter((item) => item.kind === kind).map((item) => `<button type="button" class="pl-chip" style="--c:${planColor(item.color)}" data-plan-template="${html(item.id)}" ${readOnly || planState.manage ? '' : 'data-plan-drag="template"'} data-id="${html(item.id)}" ${readOnly || (planState.manage && item.fixed) ? 'disabled' : ''}>${icon(planState.manage && !item.fixed ? 'edit' : info.glyph)}${html(item.title)}</button>`).join('') || '<p class="pl-empty">Aucun modèle.</p>'}</div>` : ''}</section>`;
    }).join('');
    const [spanFrom, spanTo] = view === 'week' ? [week[0], week[6]] : [date, date];
    const waiting = ['week', 'day'].includes(view) ? events.filter((item) => item.kind === 'draft' && item.date >= spanFrom && item.date <= spanTo).length : 0;
    const filters = [['', 'Tout le planning'], ['session', 'Séances'], ['match', 'Tous les matchs'], ...TEAMS.map((team) => [team, `Matchs ${team}`]), ['staff', 'Réunions et rendez-vous']];
    return `<div class="planif ${planState.side ? '' : 'side-closed'} ${planState.sheet ? 'sheet-open' : ''} ${planState.manage ? 'is-manage' : ''}"><h1 class="pl-sr">Planification</h1><aside class="pl-side"><div class="pl-side-top"><label class="pl-search">${icon('search')}<input type="search" data-plan-search placeholder="Rechercher" value="${html(planState.q)}" aria-label="Rechercher dans le planning"></label><button type="button" class="pl-icon pl-sheet-close" data-plan-sheet aria-label="Fermer les modèles">×</button></div><div class="pl-side-title"><span>Modèles d’événements</span>${readOnly ? '' : `<button type="button" data-plan-manage>${planState.manage ? 'Terminé' : 'Modifier'}</button>`}</div><div class="pl-side-body">${sections}</div><p class="pl-side-foot">${readOnly ? 'Consultation seule' : planState.manage ? 'Touche un modèle pour le modifier' : planPhone() ? 'Touche un modèle pour l’ajouter' : 'Glisse un modèle dans le calendrier'}</p></aside><div class="pl-main"><div class="pl-bar"><button type="button" class="pl-icon pl-side-toggle" data-plan-side aria-label="Afficher ou masquer les modèles" title="Modèles">${icon('menu')}</button><button type="button" class="pl-pill" data-plan-today>Aujourd’hui</button><button type="button" class="pl-icon" data-plan-step="-1" aria-label="Précédent">‹</button><button type="button" class="pl-icon" data-plan-step="1" aria-label="Suivant">›</button><h2>${html(planTitle())}</h2>${waiting ? `<button type="button" class="pl-pill pl-publish" data-prep="publish" data-from="${spanFrom}" data-to="${spanTo}" data-w>Publier ${waiting}</button>` : ''}<select data-plan-filter aria-label="Filtrer le planning">${filters.map(([value, label]) => `<option value="${value}" ${planState.filter === value ? 'selected' : ''}>${label}</option>`).join('')}</select><div class="pl-views" role="group" aria-label="Vue">${PLAN_VIEWS.map(([key, label]) => `<button type="button" class="${key === view ? 'is-active' : ''}" aria-pressed="${key === view}" data-plan-view="${key}">${label}</button>`).join('')}</div>${readOnly ? '' : '<button type="button" class="pl-icon pl-new" data-plan-new aria-label="Ajouter un événement" title="Ajouter">+</button>'}</div>${strip}${body}${planState.undo ? `<div class="pl-undo" role="status"><span>${html(planState.undo.text)}</span><button type="button" data-plan-undo>Annuler</button></div>` : ''}</div></div>`;
  }
  // Après chaque affichage : hauteur de l’espace, et heure de départ de la grille (ou position gardée).
  function setupPlanning() {
    const box = one('.planif');
    if (!box) return;
    const top = box.getBoundingClientRect().top + window.scrollY;
    box.style.setProperty('--pl-top', `${Math.round(top)}px`);
    const scroller = one('.pl-scroll', box);
    const hours = one('.pl-hours', scroller);
    const key = `${planState.view}`;
    if (planState.scroll?.key === key) scroller.scrollTop = planState.scroll.top;
    else if (hours) {
      const events = many('.pl-event.is-block', hours);
      const first = events.length ? Math.min(...events.map((event) => event.offsetTop)) : hours.offsetHeight * 0.6;
      scroller.scrollTop = Math.max(0, first - 40);
    }
    scroller.addEventListener('scroll', () => { planState.scroll = { key, top: scroller.scrollTop }; }, { passive: true });
  }

  // ——— Couleur choisie pour un élément du calendrier (séance, match, réunion, bloc, vacances, tests) ———
  const paintKey = (kind, id) => `plan_c_${{ session: 's', match: 'm', cycle: 'c', marker: 'k' }[kind] || 'e'}${String(id).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const paintOf = (kind, id, fallback) => (admin.planRows || []).find((row) => row.key === paintKey(kind, id))?.value?.color || fallback;
  const paintTools = (kind, id, current) => (readOnly ? '' : `<div class="pl-paint" role="group" aria-label="Couleur" data-kind="${html(kind)}" data-id="${html(id)}">${Object.entries(PLAN_COLORS).map(([name, value]) => `<button type="button" data-paint="${name}" style="background:${value}" aria-label="${name}" title="${name}" aria-pressed="${name === current}"></button>`).join('')}<label title="Autre couleur"><input type="color" data-paint-free value="${/^#[0-9a-f]{6}$/i.test(current) ? current : planColor(current)}" aria-label="Autre couleur"></label><button type="button" class="is-text" data-paint="">D’origine</button></div>`);
  async function paintItem(box, color) {
    if (readOnly) { toast('Accès en lecture seule.'); return; }
    const { kind, id } = box.dataset;
    if (!(color ? await savePlanRow(paintKey(kind, id), { color }) : await deletePlanRow(paintKey(kind, id)))) { toast(PLAN_SAVE_ERROR); return; }
    const review = one('#bloc-review')?.value;
    renderAdmin();
    if (review !== undefined && one('#bloc-review')) one('#bloc-review').value = review;
    if (!box.isConnected) return;
    many('[data-paint]', box).forEach((button) => button.setAttribute('aria-pressed', String(!!color && button.dataset.paint === color)));
    const pop = box.closest('.pl-pop-box');
    const item = pop && planEvents().find((entry) => entry.id === id);
    if (item) pop.style.setProperty('--c', planColor(item.color));
  }
  document.addEventListener('click', (event) => { const button = event.target.closest?.('[data-paint]'); if (button) paintItem(button.closest('.pl-paint'), button.dataset.paint); });
  document.addEventListener('change', (event) => { if (event.target.matches?.('[data-paint-free]')) paintItem(event.target.closest('.pl-paint'), event.target.value); });

  // ——— Enregistrement ———
  async function savePlanRow(key, value) {
    const { error } = await client.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) return false;
    admin.planRows = [...(admin.planRows || []).filter((row) => row.key !== key), { key, value }];
    return true;
  }
  async function deletePlanRow(key) {
    const { error } = await client.from('app_settings').delete().eq('key', key);
    if (error) return false;
    admin.planRows = (admin.planRows || []).filter((row) => row.key !== key);
    return true;
  }
  let planUndoTimer;
  function showPlanUndo(text, undo) {
    planState.undo = { text, undo };
    clearTimeout(planUndoTimer);
    planUndoTimer = setTimeout(() => { planState.undo = null; one('.pl-undo')?.remove(); }, 9000);
  }
  function planConfirm(title, text, label, action) {
    const dialog = openDialog(`<form id="plan-confirm"><h2>${html(title)}</h2><p>${html(text)}</p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">${html(label)}</button></div></form>`);
    one('#plan-confirm', dialog).onsubmit = (event) => { event.preventDefault(); dialog.close(); action(); };
  }
  // Nouveaux champs pour un déplacement ; time = null : seule la date change.
  function planMoveValues(item, date, time) {
    const raw = item.raw;
    if (item.kind === 'session') {
      const values = { session_date: date };
      if (time !== null && admin.portalSchemaReady) Object.assign(values, { start_time: minutesToTime(time), end_time: minutesToTime(Math.min(1439, time + item.duration)) });
      return values;
    }
    if (item.kind === 'match') {
      const values = { match_date: date };
      if (time !== null && admin.convocationSchemaReady) {
        values.kickoff_time = minutesToTime(time);
        // Le rendez-vous garde le même écart avec le coup d’envoi.
        const meeting = timeToMinutes(raw.meeting_time);
        if (meeting !== null && item.start !== null) values.meeting_time = minutesToTime(Math.max(0, meeting + time - item.start));
      }
      return values;
    }
    return { date, ...(time === null ? {} : { start: minutesToTime(time) }) };
  }
  async function applyPlanMove(item, values, text) {
    const before = Object.fromEntries(Object.keys(values).map((key) => [key, item.raw[key] ?? null]));
    let ok;
    if (item.kind === 'session' || item.kind === 'match') {
      const { error } = await client.from(item.kind === 'session' ? 'sessions' : 'matches').update(values).eq('id', item.id);
      ok = !error;
    } else {
      const { id, ...value } = item.raw;
      ok = await savePlanRow(`plan_evt_${id}`, { ...value, ...values });
    }
    if (!ok) { toast('Déplacement impossible : rien n’a été enregistré.'); return; }
    if (item.kind === 'session' || item.kind === 'match') Object.assign((item.kind === 'session' ? admin.sessions : admin.matches).find((row) => row.id === item.id) || {}, values);
    if (text) showPlanUndo(text, () => applyPlanMove({ ...item, raw: { ...item.raw, ...values } }, before, ''));
    else planState.undo = null;
    if (activeTab === 'planning') renderAdmin();
  }
  function movePlanItem(item, date, time) {
    if (readOnly) { toast('Accès en lecture seule.'); return; }
    if (item.date === date && (time === null || time === item.start)) return;
    if (['session', 'match'].includes(item.kind) && admin.seasonsReady && !inSeason(activeSeason(), date)) { toast('Cette date est en dehors de la saison affichée.'); return; }
    const values = planMoveValues(item, date, time);
    const when = `${planDay(date, { weekday: 'short', day: 'numeric', month: 'short' })}${time === null ? '' : ` à ${minutesToTime(time)}`}`;
    const go = () => applyPlanMove(item, values, `« ${item.title} » déplacé au ${when}.${['session', 'match'].includes(item.kind) ? ' Les joueurs ne sont pas prévenus.' : ''}`);
    const answers = item.kind === 'session' ? [...admin.responses, ...admin.workloadResponses].filter((row) => row.session_id === item.id).length : 0;
    if (answers || (item.kind === 'session' && item.date < todayKey())) planConfirm('Déplacer cette séance ?', `« ${item.title} » est ${item.date < todayKey() ? 'déjà passée' : 'à venir'}${answers ? ` et compte ${plural(answers, 'réponse')} de joueurs. Ces réponses suivront la séance` : ''}. Nouvelle date : ${when}. Les calculs de charge changeront en conséquence.`, 'Déplacer', go);
    else if (item.kind === 'match') planConfirm('Déplacer ce match ?', `« ${item.title} » passera au ${when}.${item.raw.convocation_sent_at ? ' La convocation est déjà envoyée : pense à prévenir les joueurs et les parents.' : ''}`, 'Déplacer', go);
    else go();
  }

  // ——— Fenêtres ———
  const planColorField = (current) => `<fieldset class="pl-colors"><legend>Couleur</legend>${Object.entries(PLAN_COLORS).map(([name, value]) => `<label title="${name}"><input type="radio" name="color" value="${name}" ${name === current ? 'checked' : ''} aria-label="${name}"><i style="background:${value}"></i></label>`).join('')}</fieldset>`;
  const planError = (dialog, text) => { one('#dialog-error', dialog).textContent = text; };
  const PLAN_SAVE_ERROR = 'Enregistrement impossible. Vérifie ta connexion et réessaie.';
  function openPlanItemDialog(kind, item, preset = {}) {
    const source = item || preset;
    const info = PLAN_KINDS[kind];
    const players = [...admin.players].filter((player) => player.active || player.id === source.player_id).sort((a, b) => a.display_name.localeCompare(b.display_name));
    const dialog = openDialog(`<form id="plan-item"><h2>${item ? 'Modifier' : 'Ajouter'} · ${info.one.toLowerCase()}</h2><p>Visible par le staff uniquement.</p><label class="secure-field">Nom<input name="title" required maxlength="80" value="${html(source.title || '')}"></label>${kind === 'rdv' ? `<label class="secure-field">Joueur<select name="player_id"><option value="">Aucun en particulier</option>${players.map((player) => `<option value="${html(player.id)}" ${player.id === source.player_id ? 'selected' : ''}>${html(player.display_name)}</option>`).join('')}</select></label>` : ''}<div class="measure-fields"><label class="secure-field">Date<input type="date" name="date" required value="${html(source.date || planState.date)}"></label><label class="secure-field">Heure<input type="time" name="start" value="${html(source.start || '')}"></label><label class="secure-field">Durée (minutes)<input type="number" name="duration" min="5" max="600" required value="${html(source.duration || 60)}"></label><label class="secure-field">Lieu<input name="place" maxlength="120" value="${html(source.place || '')}"></label></div><label class="secure-field">Notes<textarea name="notes" rows="3" maxlength="1000">${html(source.notes || '')}</textarea></label>${planColorField(source.color || 'violet')}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${item ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#plan-item', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const value = { kind, title: data.title.trim(), date: data.date, start: data.start || null, duration: Number(data.duration), place: data.place.trim(), notes: data.notes.trim(), color: data.color, player_id: data.player_id || null };
      if (!value.title) { planError(dialog, 'Donne un nom.'); return; }
      if (!await savePlanRow(`plan_evt_${item?.id || planId()}`, value)) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
      toast('Enregistré.');
    };
    const remove = one('[data-plan-remove]', dialog);
    if (remove) remove.onclick = () => removePlanRow(`plan_evt_${item.id}`, item.title);
  }
  function removePlanRow(key, title) {
    planConfirm('Supprimer ?', `« ${title} » sera supprimé définitivement.`, 'Supprimer', async () => {
      if (!await deletePlanRow(key)) { toast('Suppression impossible : rien n’a changé.'); return; }
      renderAdmin();
      toast('Supprimé.');
    });
  }
  function openPlanTemplateDialog(kind, item) {
    const cycle = kind === 'cycle';
    const dialog = openDialog(`<form id="plan-template"><h2>${item ? 'Modifier le modèle' : 'Nouveau modèle'} · ${PLAN_KINDS[kind].one.toLowerCase()}</h2><p>Un modèle se glisse dans le calendrier. Les événements déjà créés ne sont pas modifiés.</p><label class="secure-field">Nom<input name="title" required maxlength="60" value="${html(item?.title || '')}"></label><div class="measure-fields"><label class="secure-field">Durée (${cycle ? 'jours' : 'minutes'})<input type="number" name="duration" required min="${cycle ? 1 : 5}" max="300" value="${html(item?.duration || (cycle ? 7 : 60))}"></label>${kind === 'session' ? `<label class="secure-field">Intensité prévue (RPE)<select name="rpe">${[3, 4, 5, 6, 7, 8, 9].map((value) => `<option ${value === (item?.rpe || 6) ? 'selected' : ''}>${value}</option>`).join('')}</select></label>` : ''}</div>${planColorField(item?.color || 'vert')}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${item ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#plan-template', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      if (!data.title.trim()) { planError(dialog, 'Donne un nom.'); return; }
      if (!await savePlanRow(`plan_tpl_${item?.id || planId()}`, { kind, title: data.title.trim(), color: data.color, duration: Number(data.duration), rpe: data.rpe ? Number(data.rpe) : null, quality: item?.quality || '', parts: item?.parts || [], sheet: item?.sheet })) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
      toast('Modèle enregistré.');
    };
    const remove = one('[data-plan-remove]', dialog);
    if (remove) remove.onclick = async () => {
      // Un modèle fourni d’origine est masqué ; un modèle ajouté est supprimé.
      const base = PLAN_DEFAULT_TEMPLATES.some((entry) => entry.id === item.id);
      if (!(base ? await savePlanRow(`plan_tpl_${item.id}`, { ...item, deleted: true }) : await deletePlanRow(`plan_tpl_${item.id}`))) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
      toast('Modèle supprimé.');
    };
  }
  // Création à partir d’un modèle, à une date (et une heure si connue).
  function createFromTemplate(template, date, time = null) {
    planState.sheet = false;
    const start = time === null ? '' : minutesToTime(time);
    if (template.kind === 'session') openSessionDialog(null, { title: template.title, session_date: date, duration_minutes: template.duration, start_time: start, end_time: start ? minutesToTime(Math.min(1439, time + template.duration)) : '', rpe: template.rpe, plan: { quality: template.quality || '', parts: template.parts || [], sheet: template.sheet } });
    else if (template.kind === 'match') openMatchDialog(null, { match_date: date, team: template.team });
    else if (template.kind === 'cycle') openBlocDialog(null, { title: template.title, duration: template.duration, date, ...(template.title === 'Récupération' ? { quality: 'recup', target: 900, progress: 0 } : {}) });
    else if (template.kind === 'draft') openDraftDialog(null, { date, start });
    else openPlanItemDialog(template.kind, null, { ...template, date, start });
  }
  function openPlanNewDialog(date, time = null) {
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>Ajouter au planning</h2><p>${html(planDay(date, { weekday: 'long', day: 'numeric', month: 'long' }))}${time === null ? '' : ` à ${minutesToTime(time)}`}</p><div class="pl-new-list">${Object.entries(PLAN_KINDS).map(([kind, info]) => `<button type="button" data-kind="${kind}">${icon(info.glyph)}<span><strong>${info.one}</strong><small>${info.hint}</small></span></button>`).join('')}<button type="button" data-kind="draft">${icon('pen')}<span><strong>Séance prévue</strong><small>Staff uniquement, à publier plus tard</small></span></button></div><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button></div></div>`);
    dialog.addEventListener('click', (event) => {
      const kind = event.target.closest('[data-kind]')?.dataset.kind;
      if (!kind) return;
      dialog.close();
      createFromTemplate({ kind, title: '', team: 'U14R1', color: '', duration: { session: 90, cycle: 7 }[kind] || 60, rpe: 6 }, date, time);
    });
  }
  function openPlanMoveDialog(item) {
    const dialog = openDialog(`<form id="plan-move"><h2>Déplacer</h2><p>${html(item.title)}</p><div class="measure-fields"><label class="secure-field">Nouvelle date<input type="date" name="date" required value="${html(item.date)}"></label><label class="secure-field">Heure de début<input type="time" name="time" value="${item.start === null ? '' : minutesToTime(item.start)}"></label></div><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Déplacer</button></div></form>`);
    one('#plan-move', dialog).onsubmit = (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const [date, time] = [form.elements.date.value, timeToMinutes(form.elements.time.value)];
      dialog.close();
      movePlanItem(item, date, time);
    };
  }
  // Fiche d’un événement, à côté de la case touchée (en bas de l’écran sur téléphone).
  function openPlanPopover(kind, id, anchor) {
    if (kind === 'cycle') {
      Object.assign(planState, { module: 'annual', bloc: id, scroll: null });
      renderAdmin();
      return;
    }
    const item = planEvents().find((entry) => entry.kind === kind && entry.id === id);
    if (!item) return;
    const { raw } = item;
    const lines = [['calendar', planDay(item.date, { weekday: 'long', day: 'numeric', month: 'long' })], ['clock', item.start === null ? `Sans horaire · ${planDuration(item.duration)}` : `${minutesToTime(item.start)} – ${minutesToTime(Math.min(1439, item.start + item.duration))} (${planDuration(item.duration)})`]];
    if (item.place) lines.push(['pin', item.place]);
    const training = ['session', 'draft'].includes(kind) && !isMatch(raw) ? findTraining(kind, id) : null;
    if (training) lines.push(['run', `${training.quality ? `${qualityName(training.quality)} · ` : ''}RPE prévu ${training.rpe}/10${training.known ? '' : ' (estimé)'} · ${fr(training.duration * training.rpe, 0)} UA`], ['list', training.parts.length ? `${plural(training.parts.length, 'exercice')} · ${minutesOf(training.parts)} min` : 'Aucun exercice']);
    const felt = training && kind === 'session' ? feltRpe(training) : null;
    if (felt) lines.push(['run', `RPE ressenti ${fr(felt.mean)}/10 (${plural(felt.count, 'réponse')})${felt.text ? ` : ${felt.text}` : ''}`]);
    if (kind === 'draft') lines.push(['eyeoff', 'Pas encore visible des joueurs']);
    if (kind === 'session') {
      const attendance = admin.attendance.filter((row) => row.session_id === id);
      const responses = admin.responses.filter((row) => row.session_id === id);
      const loads = admin.workloadResponses.filter((row) => row.session_id === id);
      const scores = responses.map((row) => wellnessScore(raw, row)).filter((value) => value !== null);
      if (attendance.length) lines.push(['team', `${attendance.filter((row) => row.status === 'present').length} présents sur ${attendance.length} pointés`]);
      if (scores.length) lines.push(['heart', `Wellness moyen ${fr(scores.reduce((sum, value) => sum + value, 0) / scores.length, 0)} % (${plural(scores.length, 'réponse')})`]);
      if (loads.length) lines.push(['chart', `Charge moyenne ${fr(loads.reduce((sum, row) => sum + (row.training_load || 0), 0) / loads.length, 0)} UA`]);
      if (raw.details) lines.push(['info', raw.details]);
    } else if (kind === 'match') {
      lines.push(['ball', matchResult(raw) ? `Score ${scoreText(raw)}` : 'À jouer']);
      if (raw.meeting_time) lines.push(['bell', `Rendez-vous ${timeText(raw.meeting_time)}${raw.meeting_place ? ` · ${raw.meeting_place}` : ''}`]);
    } else if (raw.notes) lines.push(['info', raw.notes]);
    const own = ['session', 'match'].includes(kind);
    const canDuplicate = !readOnly && !(kind === 'session' && isMatch(raw)) && kind !== 'match';
    const dialog = openDialog(`<div class="pl-pop-box" style="--c:${planColor(item.color)}"><header><strong>${icon(planKind(kind).glyph)}${html(item.title)}</strong><button type="button" data-action="close-dialog" aria-label="Fermer">×</button></header><ul>${lines.map(([glyph, text]) => `<li>${icon(glyph)}<span>${html(text)}</span></li>`).join('')}</ul>${paintTools(kind, id, item.color)}<footer>${own ? `<button type="button" class="is-main" data-pop="open">${kind === 'match' ? 'Feuille de match' : 'Ouvrir la séance'}</button>` : ''}${kind === 'draft' && !readOnly ? '<button type="button" class="is-main" data-pop="publish">Publier</button>' : ''}${training ? `${readOnly ? '' : '<button type="button" data-pop="build">Contenu</button>'}<button type="button" data-pop="sheet">Fiche terrain</button>` : ''}${readOnly ? '' : `<button type="button" data-pop="edit">Modifier</button><button type="button" data-pop="move">Déplacer</button>${canDuplicate ? '<button type="button" data-pop="copy">Dupliquer</button>' : ''}${kind === 'match' ? '' : '<button type="button" data-pop="delete">Supprimer</button>'}`}</footer></div>`);
    dialog.classList.add('pl-pop');
    if (!planPhone() && anchor) {
      const box = anchor.getBoundingClientRect();
      const size = dialog.getBoundingClientRect();
      const left = box.right + 8 + size.width < window.innerWidth ? box.right + 8 : Math.max(8, box.left - size.width - 8);
      Object.assign(dialog.style, { margin: '0', left: `${left}px`, top: `${Math.max(8, Math.min(box.top, window.innerHeight - size.height - 8))}px` });
    }
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) { dialog.close(); return; }
      const action = event.target.closest('[data-pop]')?.dataset.pop;
      if (!action) return;
      dialog.close();
      if (action === 'open') {
        activeTab = kind === 'match' ? 'matches' : 'sessions';
        if (kind === 'match') matchDetailId = id; else { selectedSessionId = id; detailSessionId = id; }
        renderAdmin();
        window.scrollTo(0, 0);
      } else if (action === 'publish') publishDrafts([training]);
      else if (action === 'build') openBuilder(training);
      else if (action === 'sheet') openSheet(training);
      else if (action === 'move') openPlanMoveDialog(item);
      else if (action === 'edit') { if (kind === 'session') openSessionDialog(raw); else if (kind === 'match') openMatchDialog(raw); else if (kind === 'draft') openDraftDialog(raw); else openPlanItemDialog(kind, raw); }
      else if (action === 'copy') { if (kind === 'session') openSessionDialog(null, { ...raw, session_date: shiftDays(item.date, 7), rpe: training?.rpe, plan: sessionMeta(id) }); else if (kind === 'draft') openDraftDialog(null, { ...raw, date: shiftDays(item.date, 7) }); else openPlanItemDialog(kind, null, { ...raw, date: shiftDays(item.date, 7) }); }
      else if (action === 'delete') { if (kind === 'session') openDeleteSessionDialog(raw); else removePlanRow(`plan_evt_${id}`, item.title); }
    });
  }

  // ——— Glisser-déposer : souris (dès 5 px) et doigt (appui long, pour ne pas gêner le défilement) ———
  let planDrag = null;
  let planDragEnded = 0;
  function planDropTarget(x, y) {
    const cell = document.elementFromPoint(x, y)?.closest?.('[data-plan-cell]');
    if (!cell) return null;
    if (!cell.dataset.hours) return { cell, date: cell.dataset.planCell, time: null };
    const box = cell.getBoundingClientRect();
    const minutes = Number(cell.dataset.from) * 60 + ((y - box.top) / box.height) * Number(cell.dataset.hours) * 60;
    return { cell, date: cell.dataset.planCell, time: Math.max(0, Math.min(1425, Math.round(minutes / 15) * 15)) };
  }
  function startPlanDrag() {
    planDrag.active = true;
    planDrag.ghost = document.createElement('div');
    planDrag.ghost.className = 'pl-ghost';
    planDrag.ghost.style.background = getComputedStyle(planDrag.source).getPropertyValue('--c');
    document.body.append(planDrag.ghost);
    planDrag.source.classList.add('is-dragging');
    document.body.classList.add('pl-dragging');
    if (planDrag.touch) navigator.vibrate?.(15);
    movePlanGhost(planDrag.x, planDrag.y);
  }
  function movePlanGhost(x, y) {
    const target = planDropTarget(x, y - (planDrag.offset || 0)) || planDropTarget(x, y);
    planDrag.target = target;
    many('.is-drop').forEach((cell) => cell.classList.remove('is-drop'));
    target?.cell.classList.add('is-drop');
    planDrag.ghost.textContent = `${planDrag.title}${target ? ` · ${planDay(target.date, { weekday: 'short', day: 'numeric' })}${target.time === null ? '' : ` ${minutesToTime(target.time)}`}` : ''}`;
    planDrag.ghost.style.transform = `translate(${x + 10}px,${y + 10}px)`;
    const scroller = one('.pl-scroll');
    const box = scroller?.getBoundingClientRect();
    if (box && x > box.left && target) scroller.scrollTop += y > box.bottom - 36 ? 12 : y < box.top + 90 && y > box.top ? -12 : 0;
  }
  function endPlanDrag(drop) {
    if (!planDrag) return;
    const drag = planDrag;
    planDrag = null;
    clearTimeout(drag.timer);
    if (!drag.active) return;
    planDragEnded = Date.now();
    drag.ghost.remove();
    drag.source.classList.remove('is-dragging');
    document.body.classList.remove('pl-dragging');
    many('.is-drop').forEach((cell) => cell.classList.remove('is-drop'));
    if (!drop || !drag.target) return;
    const { date, time } = drag.target;
    if (drag.kind === 'template') { const template = planTemplates().find((item) => item.id === drag.id); if (template) createFromTemplate(template, date, time); return; }
    const item = planEvents().find((entry) => entry.kind === drag.kind && entry.id === drag.id);
    if (item) movePlanItem(item, date, time);
  }
  document.addEventListener('pointerdown', (event) => {
    const source = event.target.closest?.('[data-plan-drag]');
    if (!source || readOnly || event.button !== 0 || planDrag) return;
    const touch = event.pointerType !== 'mouse';
    planDrag = { source, kind: source.dataset.planDrag, id: source.dataset.id, title: source.innerText.split('\n')[0], x: event.clientX, y: event.clientY, pointer: event.pointerId, touch, offset: source.classList.contains('is-block') ? event.clientY - source.getBoundingClientRect().top : 0 };
    if (touch) planDrag.timer = setTimeout(() => { if (planDrag) startPlanDrag(); }, 380);
  });
  document.addEventListener('pointermove', (event) => {
    if (!planDrag || event.pointerId !== planDrag.pointer) return;
    const far = Math.hypot(event.clientX - planDrag.x, event.clientY - planDrag.y);
    if (!planDrag.active) {
      if (planDrag.touch) { if (far > 9) endPlanDrag(false); return; }
      if (far < 5) return;
      startPlanDrag();
    }
    movePlanGhost(event.clientX, event.clientY);
  });
  document.addEventListener('pointerup', (event) => { if (planDrag && event.pointerId === planDrag.pointer) endPlanDrag(true); });
  document.addEventListener('pointercancel', () => endPlanDrag(false));
  document.addEventListener('touchmove', (event) => { if (planDrag?.active) event.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (event) => { if (planDrag?.touch) event.preventDefault(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && planDrag) endPlanDrag(false); });

  document.addEventListener('click', (event) => {
    const box = event.target.closest?.('.planif');
    if (!box || Date.now() - planDragEnded < 80) return;
    const button = event.target.closest('button');
    const data = button?.dataset || {};
    const redraw = () => { savePlanState(); renderAdmin(); };
    if (data.planOpen) openPlanPopover(data.planOpen, data.id, button);
    else if (data.planTemplate) {
      const template = planTemplates().find((item) => item.id === data.planTemplate);
      if (!template || readOnly) return;
      if (planState.manage) openPlanTemplateDialog(template.kind, template);
      else createFromTemplate(template, planState.date);
    } else if (data.planTemplateNew) openPlanTemplateDialog(data.planTemplateNew);
    else if (data.planToggle) { planState.closed[data.planToggle] = !planState.closed[data.planToggle]; redraw(); }
    else if ('planManage' in data) { planState.manage = !planState.manage; redraw(); }
    else if ('planSheet' in data) { planState.sheet = false; redraw(); }
    else if ('planSide' in data) { if (planPhone()) planState.sheet = !planState.sheet; else planState.side = !planState.side; redraw(); }
    else if ('planToday' in data) { planState.date = todayKey(); redraw(); }
    else if (data.planStep) {
      const step = Number(data.planStep);
      const { view, date } = planState;
      if (view === 'week' || view === 'day' || view === 'agenda') planState.date = shiftDays(date, step * { week: 7, day: 1, agenda: 28 }[view]);
      else { const next = new Date(`${date.slice(0, 7)}-01T12:00:00`); next.setMonth(next.getMonth() + step * (view === 'season' ? 12 : 1)); planState.date = next.toLocaleDateString('sv-SE'); }
      redraw();
    } else if (data.planView) { planState.view = data.planView; planState.scroll = null; redraw(); }
    else if (data.planDay) { planState.date = data.planDay; planState.view = 'day'; planState.scroll = null; redraw(); }
    else if (data.planMonth) { planState.date = `${data.planMonth}-01`; planState.view = 'month'; planState.scroll = null; redraw(); }
    else if ('planNew' in data) openPlanNewDialog(planState.date);
    else if ('planUndo' in data) { const undo = planState.undo?.undo; planState.undo = null; if (undo) undo(); }
    else if (!button && !readOnly) {
      const target = event.target.closest('.pl-cell, .pl-col, .pl-allday') && planDropTarget(event.clientX, event.clientY);
      if (target) openPlanNewDialog(target.date, target.time === null ? null : Math.floor(target.time / 30) * 30);
    }
  });
  document.addEventListener('change', (event) => { if (event.target.matches?.('[data-plan-filter]')) { planState.filter = event.target.value; renderAdmin(); } });
  document.addEventListener('input', (event) => {
    if (!event.target.matches?.('[data-plan-search]')) return;
    planState.q = event.target.value;
    const position = event.target.selectionStart;
    renderAdmin();
    const field = one('[data-plan-search]');
    field?.focus();
    try { field?.setSelectionRange(position, position); } catch { /* champ sans sélection */ }
  });

  document.head.insertAdjacentHTML('beforeend', `<style>
    html body .secure-content.is-planning{max-width:none;padding:0}.is-planning .season-banner,.is-planning .offline-banner{margin:8px 12px}
    .planif{--bg:#fff;--panel:#f6f8f5;--line:#dde3de;--soft:#5d6b64;--ink:#1d2c26;--accent:#8e1b2c;--hover:#1d2c260d;--drop:#1d2c261f;--warm:#a8500c;--real:#2a78d6;--target:#c9511f;position:relative;display:grid;grid-template-columns:290px minmax(0,1fr);height:max(540px,calc(100vh - var(--pl-top,120px)));background:var(--bg);color:var(--ink);overflow:hidden;font-family:'Inter','Segoe UI',system-ui,sans-serif}
    html.theme-dark .planif{color-scheme:dark;--bg:#141816;--panel:#1b201e;--line:#2c3330;--soft:#a3afa9;--ink:#f1f4f2;--accent:#a32338;--hover:#ffffff0d;--drop:#ffffff1f;--warm:#f49a52;--real:#3987e5;--target:#e8773f}html.theme-dark .planif,html.theme-dark .pl-ghost{filter:invert(1) hue-rotate(180deg)}
    .planif button{font-family:inherit;color:inherit;background:none;border:0;cursor:pointer;letter-spacing:0;text-transform:none}.planif button:focus-visible,.planif input:focus-visible,.planif select:focus-visible{outline:2px solid var(--ink);outline-offset:1px}.planif .line-ico{width:15px;height:15px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .pl-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .planif.side-closed{grid-template-columns:minmax(0,1fr)}.planif.side-closed .pl-side{display:none}
    .pl-side{display:flex;flex-direction:column;min-height:0;padding:0;color:var(--ink);background:var(--panel);border-right:1px solid var(--line)}.pl-side-top{display:flex;gap:8px;padding:12px}.pl-search{flex:1;display:flex;align-items:center;gap:8px;padding:0 10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--soft)}.planif .pl-search input{flex:1;min-width:0;height:36px;border:0;background:transparent;color:var(--ink);font:400 13px inherit;font-family:inherit;outline:0;box-shadow:none;padding:0}.planif .pl-search input::placeholder{color:var(--soft)}.planif .pl-icon.pl-sheet-close{display:none}
    .pl-side-title{display:flex;align-items:center;justify-content:space-between;padding:4px 14px 10px;color:var(--soft);font-size:12px}.pl-side-title button{font-size:12px;color:var(--ink);text-decoration:underline;text-underline-offset:3px;padding:4px}
    .pl-side-body{flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.pl-section{border-top:1px solid var(--line);padding:10px 14px 12px}.pl-section-head{display:flex;align-items:center;gap:8px}.planif .pl-section-head>button:first-child{flex:1;display:flex;align-items:baseline;gap:8px;padding:5px 0;font-size:14px;font-weight:650;text-align:left}.pl-section-head small{font-size:11px;font-weight:400;color:var(--soft)}.planif .pl-add{width:26px;height:26px;border-radius:50%;background:var(--ink);color:var(--bg);font-size:17px;line-height:1;font-weight:600}
    .pl-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px}.planif .pl-chip{display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:5px 11px 5px 9px;border-radius:999px;background:var(--c);color:#14201a;font-size:12px;font-weight:650;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.planif .pl-chip:hover{filter:brightness(1.08)}.planif .pl-chip:disabled{opacity:.55;cursor:default}.is-manage .pl-chip{cursor:pointer}.pl-side-foot{margin:0;padding:11px;border-top:1px solid var(--line);color:var(--soft);font-size:12px;text-align:center}.pl-empty{margin:0;color:var(--soft);font-size:13px}
    .pl-main{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0}.pl-bar{display:flex;align-items:center;gap:8px;padding:12px;border-bottom:1px solid var(--line)}.pl-bar h2{margin:0 auto 0 6px;font-size:17px;font-weight:650;white-space:nowrap;color:var(--ink)}.pl-bar h2::first-letter{text-transform:uppercase}.planif .pl-pill{height:36px;padding:0 14px;border:1px solid var(--line);border-radius:999px;font-size:13px}.planif .pl-icon{display:grid;place-items:center;width:36px;height:36px;flex:none;border:1px solid var(--line);border-radius:9px;font-size:18px;line-height:1}.planif .pl-new{background:var(--accent);border-color:var(--accent);color:#fff;font-size:21px}
    .planif .pl-bar select{height:36px;max-width:190px;padding:0 8px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);font-size:13px;font-family:inherit}.pl-views{display:flex;padding:3px;border:1px solid var(--line);border-radius:999px}.planif .pl-views button{height:30px;padding:0 12px;border-radius:999px;font-size:13px;color:var(--soft)}.planif .pl-views .is-active{background:var(--ink);color:var(--bg);font-weight:650}
    .pl-scroll{flex:1;min-height:0;overflow:auto;position:relative;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.pl-top{position:sticky;top:0;z-index:4;background:var(--bg);border-bottom:1px solid var(--line)}.pl-row{display:grid;grid-template-columns:54px repeat(var(--days),minmax(0,1fr))}.pl-gutter{font-size:11px;color:var(--soft);padding:5px 6px;text-align:right}.planif .pl-head{padding:9px 4px;border-left:1px solid var(--line);font-size:13px;color:var(--soft)}.pl-head strong{font-size:16px;color:var(--ink)}.pl-head i{margin-left:6px;font-style:normal;font-size:12px;color:var(--warm)}.pl-head.is-today strong{display:inline-grid;place-items:center;min-width:26px;height:26px;border-radius:50%;background:var(--accent);color:#fff}
    .pl-row .pl-cycles{grid-column:2/-1}.pl-cycles{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px 0;padding:2px 0}[style*="--days:1"] .pl-cycles{grid-template-columns:minmax(0,1fr)}.planif .pl-cycle{min-height:22px;margin:0 2px;padding:2px 9px;border-radius:5px;background:var(--c);color:#14201a;font-size:12px;font-weight:650;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.pl-allday{min-height:26px;padding:2px;border-left:1px solid var(--line);display:grid;gap:2px;align-content:start}
    .pl-hours{height:calc(var(--hours)*56px)}.pl-times{display:grid;grid-template-rows:repeat(var(--hours),1fr);padding:0 6px}.pl-times span{transform:translateY(-7px)}.pl-times span:first-child{transform:none}.pl-col{position:relative;border-left:1px solid var(--line);background-image:linear-gradient(var(--line) 1px,transparent 1px);background-size:100% 56px;cursor:cell}.pl-col.is-today{background-color:var(--hover)}.pl-now{position:absolute;left:0;right:0;border-top:2px solid #f07f7d;z-index:2;pointer-events:none}.is-drop{background-color:var(--drop)!important}
    .planif .pl-event{display:block;min-width:0;overflow:hidden;padding:4px 7px;border-radius:6px;background:var(--c);color:#14201a;text-align:left;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.planif .pl-event[data-plan-drag]{cursor:grab}.pl-event b{display:flex;align-items:center;gap:5px;min-width:0;font-size:12px;font-weight:650;line-height:1.35}.pl-event b span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pl-event small{display:block;margin-top:2px;font-size:11px;color:#14201acc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.planif .pl-event.is-block{position:absolute;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;border:1px solid var(--bg);z-index:1}.pl-event.is-short small,.pl-event.is-chip small{display:none}.planif .pl-event.is-chip{width:100%;padding:2px 6px}.planif .pl-event.is-line{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:10px 12px}.pl-event.is-line b{font-size:14px}.pl-event.is-line small{margin:0;font-size:13px;flex:none}.planif .is-dragging{opacity:.4}
    .pl-month{display:flex;flex-direction:column}.pl-month-head,.pl-week-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.pl-month-head{position:sticky;top:0;z-index:3;background:var(--bg);border-bottom:1px solid var(--line)}.pl-month-head span{padding:8px;font-size:12px;color:var(--soft)}.pl-week{flex:1 0 auto;display:flex;flex-direction:column;border-bottom:1px solid var(--line)}.pl-week-days{flex:1}.pl-cell{display:grid;gap:3px;align-content:start;min-width:0;min-height:104px;padding:4px;border-left:1px solid var(--line);cursor:cell}.pl-cell.is-out{opacity:.45}.planif .pl-num{justify-self:start;min-width:26px;height:26px;border-radius:50%;font-size:13px}.pl-cell.is-today .pl-num,.pl-agenda-date.is-today strong{background:var(--accent);color:#fff}.planif .pl-more{font-size:12px;color:var(--soft);text-align:left;padding:2px 6px}
    .pl-agenda{padding:14px;display:grid;gap:12px;align-content:start}.pl-agenda-day{display:grid;grid-template-columns:76px minmax(0,1fr);gap:10px;border-top:1px solid var(--line);padding-top:12px}.pl-agenda-day>div{display:grid;gap:6px}.planif .pl-agenda-date{display:grid;justify-items:center;align-content:start;font-size:12px;color:var(--soft)}.pl-agenda-date strong{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;font-size:20px;color:var(--ink)}
    .pl-season{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:22px 26px;padding:18px;align-content:start}.planif .pl-mini-title{padding:0;font-size:15px;font-weight:650;text-transform:capitalize}.pl-mini p{margin:3px 0 8px;font-size:12px;color:var(--soft)}.pl-mini-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.planif .pl-mini-grid button{height:28px;padding:0;border-radius:5px;font-size:12px;color:var(--soft)}.planif .pl-mini-grid .has-event{background:var(--c);color:#14201a;font-weight:650}.planif .pl-mini-grid .is-today{outline:2px solid var(--ink)}
    .pl-strip{display:grid;grid-template-columns:repeat(7,1fr);border-bottom:1px solid var(--line);padding:6px}.planif .pl-strip button{display:grid;justify-items:center;gap:3px;padding:5px 0;border-radius:9px;font-size:12px;color:var(--soft)}.pl-strip strong{font-size:16px;color:var(--ink)}.planif .pl-strip .is-active{background:var(--ink)}.pl-strip .is-active,.pl-strip .is-active strong{color:var(--bg)}.pl-strip i{display:flex;gap:3px;height:5px}.pl-strip u{width:5px;height:5px;border-radius:50%}
    .pl-strip+.pl-scroll .pl-top>.pl-row:first-child{display:none}
    .pl-undo{position:absolute;left:50%;bottom:16px;z-index:8;transform:translateX(-50%);display:flex;align-items:center;gap:14px;width:max-content;max-width:calc(100% - 24px);padding:10px 10px 10px 16px;border-radius:10px;background:var(--ink);color:var(--bg);font-size:13px}.planif .pl-undo button{padding:8px 12px;border-radius:7px;background:var(--bg);color:var(--ink);font-weight:650;font-size:13px}
    .pl-ghost{position:fixed;left:0;top:0;z-index:9999;max-width:290px;padding:7px 12px;border-radius:8px;color:#14201a;font:650 13px 'Inter','Segoe UI',system-ui,sans-serif;pointer-events:none;box-shadow:0 8px 24px #0006}.pl-dragging,.pl-dragging *{cursor:grabbing!important;user-select:none;-webkit-user-select:none}
    .pl-colors{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;padding:0;border:0}.pl-colors legend{margin-bottom:6px;color:#58665d;font-size:11px}.pl-colors label{position:relative;cursor:pointer}.pl-colors input{position:absolute;opacity:0;width:32px;height:32px;margin:0}.pl-colors i{display:block;width:32px;height:32px;border-radius:50%}.pl-colors input:checked+i{box-shadow:0 0 0 2px #fff,0 0 0 4px #1d2c26}.pl-colors input:focus-visible+i{outline:2px solid #1760a8;outline-offset:4px}
    .pl-new-list{display:grid;gap:8px;margin-top:12px}.pl-new-list button{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;border:1px solid #e2e8e1;border-radius:10px;background:#fff;color:#1d2c26;text-align:left;cursor:pointer}.pl-new-list button:hover{background:#f3f5ef}.pl-new-list strong,.pl-new-list small{display:block}.pl-new-list strong{font-size:14px}.pl-new-list small{color:#6d7971;font-size:12px}.pl-new-list .line-ico{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8}
    html body dialog.pl-pop,html body dialog.pl-pop button{font-family:'Inter','Segoe UI',system-ui,sans-serif}html body dialog.pl-pop{width:min(350px,calc(100vw - 20px));padding:0;border:1px solid #d9dfda;border-radius:12px;background:#fff;color:#1d2c26;overflow:hidden}dialog.pl-pop::backdrop{background:#0003}.pl-pop header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 8px 10px 14px;background:var(--c);color:#14201a}.pl-pop header strong{display:flex;align-items:center;gap:8px;font-size:15px}.pl-pop header button{width:36px;height:36px;border:0;background:none;color:inherit;font-size:22px;cursor:pointer}.pl-pop .line-ico{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8}.pl-pop ul{display:grid;gap:11px;margin:0;padding:15px;list-style:none;max-height:45vh;overflow:auto}.pl-pop li{display:flex;gap:10px;font-size:13px;line-height:1.4}.pl-pop li span::first-letter{text-transform:uppercase}.pl-pop li .line-ico{color:#5d6b64}.pl-pop footer{display:flex;flex-wrap:wrap;gap:7px;padding:12px 15px;border-top:1px solid #e2e8e1}.pl-pop footer button{min-height:36px;padding:0 12px;border:1px solid #d9dfda;border-radius:8px;background:none;color:#1d2c26;font-size:13px;cursor:pointer}.pl-pop footer .is-main{background:#1d2c26;color:#fff;font-weight:650}html.theme-dark body dialog.pl-pop{background:#1b201e;color:#f1f4f2;border-color:#3a423f}html.theme-dark .pl-pop footer{border-color:#2c3330}html.theme-dark .pl-pop footer button{color:#f1f4f2;border-color:#3a423f}html.theme-dark .pl-pop footer .is-main{background:#f1f4f2;color:#141816}
    @media(max-width:1080px){.pl-bar{flex-wrap:wrap}.planif{grid-template-columns:250px minmax(0,1fr)}}
    @media(max-width:760px){.planif,.planif.side-closed{display:block;height:max(460px,calc(100dvh - var(--pl-top,120px) - 62px - env(safe-area-inset-bottom)))}.pl-main{height:100%}.pl-side,.planif.side-closed .pl-side{display:none}.planif.sheet-open .pl-side{display:flex;position:absolute;inset:0;z-index:10;border:0}.planif .pl-icon.pl-sheet-close{display:grid;width:40px;height:40px}.planif .pl-chip{min-height:40px;font-size:14px;padding:8px 14px 8px 11px}.planif .pl-add{width:34px;height:34px}
      .pl-bar{gap:6px;padding:8px}.pl-bar h2{order:1;flex:1 0 100%;margin:0 2px;font-size:16px;white-space:normal}.planif .pl-bar select{flex:1;min-width:0;font-size:14px}.planif .pl-pill{padding:0 10px}.pl-views{order:2;width:100%}.planif .pl-views button{flex:1;padding:0;font-size:12.5px}.pl-row{grid-template-columns:44px repeat(var(--days),minmax(0,1fr))}.planif .pl-head{padding:7px 0;font-size:11px}.pl-head strong{display:block}.pl-head i{display:none}.pl-gutter{font-size:10px;padding:4px 3px}.pl-cell{min-height:86px;padding:2px}.planif .pl-event.is-chip{padding:2px 3px}.pl-event.is-chip .line-ico{display:none}[style*="--days:7"] .pl-event{padding:3px}[style*="--days:7"] .pl-event b{font-size:10px}[style*="--days:7"] .pl-event b span{white-space:normal}[style*="--days:7"] .pl-event .line-ico,[style*="--days:7"] .pl-event small{display:none}.pl-month .pl-event b{font-size:10px}.pl-agenda-day{grid-template-columns:52px minmax(0,1fr)}.pl-season{grid-template-columns:1fr 1fr;gap:18px 14px;padding:12px}.planif .pl-mini-grid button{height:24px;font-size:10px}.pl-undo{width:calc(100% - 20px);justify-content:space-between}
      html body dialog.pl-pop{width:100vw;max-width:100vw;margin:auto 0 0;border-radius:16px 16px 0 0}.pl-pop footer{padding-bottom:calc(14px + env(safe-area-inset-bottom))}.pl-pop footer button{min-height:44px;flex:1 1 40%}}
  </style>`);

  // ═══════════════ Préparation physique (onglets de la Planification) ═══════════════
  // Tout est réservé au staff et rangé dans app_settings, une ligne par élément : plan_cyc_ (blocs), plan_wk_ (semaines types),
  // plan_exo_ (exercices), plan_bt_ (modèles de bloc), plan_mrk_ (vacances, tests), plan_s_ (contenu et RPE prévu d’une séance),
  // plan_r_ (retour de blessure), plan_adapt (décisions par joueur). Une séance « prévue » (plan_evt_, kind = draft) n’est pas
  // visible des joueurs tant qu’elle n’est pas publiée.
  const PLAN_QUALITIES = {
    aerobie: ['Puissance aérobie', 'bleu', ['Endurance']], vitesse: ['Vitesse', 'rouge', ['Vitesse']], force: ['Force', 'orange', ['Force haut', 'Force bas']],
    appuis: ['Appuis et agilité', 'violet', ['Agilité']], coordination: ['Coordination', 'rose', []], mobilite: ['Mobilité et prévention', 'turquoise', []],
    recup: ['Récupération', 'menthe', []], technique: ['Technico-tactique', 'jaune', []],
  };
  const PLAN_QUALITY_TESTS = { aerobie: ['vmi'], vitesse: ['t10', 't30'], force: ['cmj_h', 'pompes'], appuis: ['a505'] };
  const PLAN_PHASES = [['warm', 'Échauffement'], ['speed', 'Vitesse et appuis'], ['strength', 'Force et prévention'], ['aerobic', 'Aérobie'], ['game', 'Jeu et technique'], ['cool', 'Retour au calme'], ['tests', 'Tests et mesures']];
  const PLAN_PHASE_OF = { aerobie: 'aerobic', vitesse: 'speed', appuis: 'speed', force: 'strength', mobilite: 'strength', coordination: 'warm', recup: 'cool', technique: 'game' };
  const PLAN_MODULES = [['cal', 'Calendrier'], ['annual', 'Programmation annuelle'], ['weeks', 'Semaines types'], ['exos', 'Exercices'], ['tests', 'Tests et mesures'], ['players', 'Joueurs']];
  const PLAN_MATCH_RPE = 8;
  const PLAN_DEFAULT_RPE = 6;
  const PLAN_LEVELS = { normal: ['Comme le groupe', 'Séance complète.'], light: ['Volume réduit', 'Environ 20 % de répétitions en moins, même qualité.'], adapted: ['Séance adaptée', 'Moins de sauts, de sprints et de freinages. Garder technique, mobilité et gainage.'], indiv: ['Programme individuel', 'Hors du groupe, selon les étapes de reprise.'] };
  const PLAN_RETURN_STAGES = [['Soins et mobilité', 'Marche et mobilité sans douleur, accord du médical.'], ['Course en ligne', 'Course continue puis accélérations progressives, sans douleur pendant ni le lendemain.'], ['Appuis et intensité', 'Changements de direction, freinages, sauts, sprints à pleine vitesse.'], ['Retour partiel au groupe', 'Échauffement et jeu sans opposition, puis avec opposition réduite.'], ['Retour complet', 'Au moins une semaine complète d’entraînement avant un match.']];
  // Les consignes sont rangées dans les cases de la fiche : but(s), comportements attendus, variables, critères de réussite.
  const CLUB_OBJECTIVES = { warm: 'Préparer le corps à l’effort', aerobie: 'Développer la puissance aérobie', vitesse: 'Vivacité et vitesse', appuis: 'Vivacité et vitesse, avec changements de direction', force: 'Puissance et explosivité (pliométrie)', technique: 'Travail technique', d3: 'Préparer le corps à l’effort, notion de cadrage', d4: 'Préparer le corps à l’effort, notion de cadrage et couverture', d5: 'Préparer le corps à l’effort, ressortir de la pression adverse', d19: 'Préparer le corps à l’effort, appui-remise et contrôle orienté', d47: 'Travail aérobie associé à la technique', d48: 'Travail aérobie associé : jeu réduit et haute intensité', d49: 'Travail aérobie associé : jeu réduit et haute intensité', d50: 'Puissance aérobie intégrée au jeu', d51: 'Répéter des sprints (RSA)', d74: 'Renforcement musculaire et gainage', d80: 'Travail de finition', d81: 'Travail de finition', d82: 'Travail de finition', d83: 'Travail de finition', d84: 'Travail de finition', d85: 'Conserver dans un espace réduit', d86: 'Jouer dans les intervalles et entre les lignes', d87: 'Jouer dans les intervalles et entre les lignes', d88: 'Empêcher l’adversaire de ressortir le ballon d’une zone', d89: 'Créer de la densité autour du porteur adverse sur le côté', d90: 'Enfermer l’équipe adverse sur le côté', d99: 'Mesurer la VMI' };
  function ficheFields(item) {
    const out = { notes: [], goal: item.id === 'd99' ? ['Atteindre la plus haute VMI possible.'] : [], behaviors: [], variables: [], criteria: [] };
    const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
    item.notes.split('\n').forEach((line) => {
      let key = 'notes';
      line.split(/(?:^|\s)(Variantes?|Attendu(?: en défense)?|Réussite) : /).forEach((chunk, index) => {
        if (index % 2) { key = chunk[0] === 'V' ? 'variables' : chunk[0] === 'A' ? 'behaviors' : 'criteria'; return; }
        const text = chunk.trim();
        if (!text) return;
        if (key !== 'notes') { out[key].push(capital(text)); return; }
        // « … = 1 pt » : c’est le but de l’exercice.
        const kept = [];
        text.split(/(?<=[.!?]) (?=[A-ZÀ-Ý0-9])/).forEach((sentence) => (/= [−\d]+ pts?\b/.test(sentence) ? out.goal : kept).push(sentence));
        if (kept.length) out.notes.push(kept.join(' '));
      });
    });
    const space = item.notes.match(/\d+ × \d+ m|3\/4 de terrain/);
    return { ...item, objective: CLUB_OBJECTIVES[item.id] || CLUB_OBJECTIVES[item.phase] || CLUB_OBJECTIVES[item.quality] || '', space: space ? space[0] : '', group: 'Global', ...Object.fromEntries(Object.entries(out).map(([key, list]) => [key, list.join('\n')])) };
  }
  // Ateliers tirés des séances athlétiques U14R1 (août à décembre 2026), schémas dans assets/exos.
  const CLUB_EXOS = [
    ['d1', 'technique', 'warm', 'Gammes athlétiques + circuit de passe en losange', 12, 0, '', '', '', '4-8', 'Gammes : haut du corps, montées de genoux, talons-fesses, hanches, pas chassés, accélérations, freinages, changements de direction. Puis circuit de passe en losange avec un joueur au centre.'],
    ['d2', 'technique', 'warm', 'Gammes athlétiques + passes à deux', 12, 0, '', '', 'Ballons, coupelles', '6-8', 'Gammes athlétiques, puis passes à deux : 2 touches, 3 touches, les deux pieds, 1 touche.'],
    ['d3', 'technique', 'warm', 'Conduite et cadrage dans le carré', 12, 0, '', '', 'Ballons', '7-8', 'Carré de 50 × 50 m. La moitié des joueurs conduit un ballon, l’autre trottine en faisant ses gammes. Au top, les joueurs sans ballon cadrent le porteur le plus proche, recul-frein sur 2 à 3 m, puis on inverse les rôles.\nVariante : inversion toutes les 30 s, les défenseurs peuvent récupérer le ballon.\nAttendu : cadrer en orientant vers le côté.'],
    ['d4', 'technique', 'warm', 'Rondo 4 contre 2, cadrage et couverture', 12, 0, '', '', 'Ballons, coupelles', '8-8', 'Carré de 12 × 12 m, 4 joueurs dehors et 2 dedans. Passe entre les deux défenseurs = 2 pts, joueur opposé trouvé = 1 pt, ballon récupéré = 1 pt.\nVariante : taille du carré.\nAttendu : cadrage par recul-frein et couverture. Réussite : ne pas prendre de point en 2 min.'],
    ['d5', 'technique', 'warm', 'Jeu à 11 avec 2 appuis extérieurs', 12, 0, '', '', 'Ballons, chasubles', '10-8', '50 × 40 m, 2 équipes en 4-2-3-1 et 2 appuis. Trouver les 2 appuis = 1 pt, 3 touches maximum.\nAttendu : voir avant de recevoir, s’orienter, agrandir l’espace.'],
    ['d6', 'coordination', 'warm', 'Conduite, passe et motricité en étoile', 12, 0, '', '', 'Ballons, échelle, cerceaux, haies, lattes', '11-8', 'Conduite, contournement du cône et passe au groupe suivant, puis atelier de motricité (échelle, lattes, cerceaux ou haies) avant de changer de poste.'],
    ['d7', 'coordination', 'warm', 'Conduite et motricité en losange', 12, 0, '', '', 'Ballons, haies, cerceaux, lattes, cônes', '18-8', 'Conduite jusqu’au cône puis passe au joueur suivant. Ateliers de motricité au centre : haies, cerceaux, cônes, lattes.'],
    ['d8', 'technique', 'warm', 'Circuit de passe et conduite, 2 schémas', 12, 2, '5 min', '', '', '12-8', 'Suivre le schéma de passe, changer de schéma entre les 2 séquences.\nAttendu : appel au moment de la prise d’information, orientation face au jeu, passe de l’intérieur du pied, cheville verrouillée.'],
    ['d9', 'technique', 'warm', 'Passe longue et appui central', 12, 6, '2 min', '', 'Ballons', '14-8', 'Suivre le schéma, joueurs espacés de 50 m avec un relais au centre. Changer de schéma en cours de route.\nAttendu : appel avec intensité, prise de balle vers l’avant, passe devant le partenaire.'],
    ['d10', 'technique', 'warm', 'Conduite puis 3 appuis-remises', 12, 0, '', '', 'Ballons, coupelles', '15-8', 'Conduite sur 10 m jusqu’à la coupelle, 3 appuis-remises à 8 m avec un partenaire en piétinement. Gammes athlétiques en changeant de poste.'],
    ['d11', 'technique', 'warm', 'Circuit de passe en carré, 2 ballons', 10, 0, '', '', 'Ballons, coupelles', '16-8', 'Carré de 12 × 12 m avec 2 joueurs en appui à l’intérieur, 2 ballons en même temps. Gammes athlétiques entre les postes.\nVariantes : distance de passe, sens de rotation, schéma.'],
    ['d12', 'technique', 'warm', 'Circuit de passe en carré + appuis dynamiques', 10, 0, '', '', 'Ballons, coupelles', '37-8', 'Comme le circuit en carré à 2 ballons, avec des appuis dynamiques sur les coupelles entre les changements de poste.\nVariantes : distance de passe, sens de rotation, schéma.'],
    ['d13', 'coordination', 'warm', 'Ateliers de motricité + appui-remise', 14, 6, '2 min', '', 'Cerceaux, haies, échelle, lattes, ballons', '5-26', 'Faire l’atelier moteur, puis tout de suite un appui-remise, et passer à l’atelier suivant.\nAttendu : sur l’avant des pieds, bras actifs, centre de gravité bas, coordination haut et bas du corps. Réussite : précision, sans toucher le matériel.'],
    ['d14', 'coordination', 'warm', 'Parcours de motricité + appui-remise', 12, 0, '', '', 'Cerceaux, haies, échelle, lattes, ballons', '20b-8', 'Deux parcours en parallèle : chaque atelier moteur est suivi d’un appui-remise, puis on passe au suivant.\nAttendu : sur l’avant des pieds, bras actifs. Réussite : sans toucher le matériel.'],
    ['d15', 'coordination', 'warm', '6 ateliers de motricité + appui-remise', 10, 0, '', '', 'Haies, cerceaux, échelle, lattes, cônes, ballons', '21-8', 'Atelier de motricité, puis appui-remise. Prendre la place de celui qui attendait, qui part sur l’atelier suivant.\nRéussite : ne pas toucher les obstacles.'],
    ['d16', 'coordination', 'warm', 'Motricité en étoile + technique', 10, 0, '', '', 'Cerceaux, haies, échelle, cônes, ballons', '28-8', 'Atelier de motricité vers l’extérieur, puis échange de passes avec le joueur placé au centre.\nAttendu : dynamique sur les appuis, bras actifs.'],
    ['d17', 'technique', 'warm', 'Passes par couleurs, 3 équipes', 12, 0, '', '', 'Ballons, chasubles', '19-8', '50 × 40 m, 3 équipes de 7 à 8 joueurs, 1 ballon par équipe. 1) Passes dans son équipe : pied droit, pied gauche, 2 touches maximum, 3 touches minimum. 2) Les rouges passent aux verts, qui passent aux bleus, qui passent aux rouges.\nRéussite : le ballon ne sort pas du carré.'],
    ['d18', 'coordination', 'warm', 'Échauffement ludique : coupelles et cercle', 10, 0, '', '', 'Coupelles, ballons', '20-8', '1) Prendre la place d’un joueur extérieur quand il change de coupelle ; changement obligatoire toutes les 30 s, interdiction de revenir. 2) Les joueurs en cercle se tiennent par la main et protègent un ballon ; un joueur dehors essaie de le récupérer.'],
    ['d19', 'technique', 'warm', 'Appui-remise et contrôle orienté', 12, 6, '2 min', '', 'Ballons, coupelles', '22-8', 'Suivre le schéma de passe à trois.\nAttendu : épaules orientées dans la direction souhaitée, prise de balle vers l’avant, passe devant le partenaire.'],
    ['d20', 'technique', 'warm', 'Rondos 4 contre 1 avec changement de carré', 12, 0, '', '', 'Ballons, coupelles', '23-8', '4 carrés de 12 × 12 m, 4 ou 5 contre 1. Au signal, le toro reste et les autres courent au carré suivant en faisant des gammes. 10 passes = 1 tour de plus pour le toro.\nVariantes : 2 touches, 1 touche, les deux pieds.'],
    ['d21', 'technique', 'warm', 'Circuit de passe en losange, suivre son ballon', 10, 0, '', '', 'Ballons', '24-8', 'Suivre son ballon après la passe. Gammes athlétiques en changeant de poste.\nVariantes : sens de rotation, déplacement à l’inverse du ballon, nombre de touches.\nRéussite : passe au sol, dosée, dans les pieds.'],
    ['d22', 'technique', 'warm', 'Trouver le joueur intérieur', 10, 0, '', '', 'Ballons, chasubles', '25-8', 'Les joueurs extérieurs sont inattaquables, jeu au sol. Trouver le joueur du milieu en appui-remise = 1 pt ; ballon récupéré = 1 pt.\nVariantes : un attaquant de plus au milieu, défenseurs libres de sortir du carré.\nRéussite : le trouver au moins 3 fois.'],
    ['d23', 'coordination', 'warm', 'Passe et motricité en carré, 2 schémas', 10, 0, '', '', 'Ballons, cerceaux, cônes, haies', '36-8', 'Après sa passe, faire l’atelier de motricité ou les gammes, puis aller au poste suivant.\nVariantes : ballon dans un sens et joueurs dans l’autre, passage au 2e schéma en diagonale.'],
    ['d24', 'technique', 'warm', 'Circuit de passe à 8 postes, 2 ballons', 10, 0, '', '', 'Ballons', '31-8', '20 × 20 m, 2 ballons. Gammes athlétiques en changeant de poste, intensité qui monte peu à peu.\nVariante : sens du ballon.'],
    ['d25', 'technique', 'warm', 'Joueur intérieur et sortie au cadrage', 10, 0, '', '', 'Ballons, chasubles', '32-8', '30 × 30 m, joueurs fixes dans les zones. Un seul défenseur peut sortir du carré pour cadrer le porteur. Trouver le joueur intérieur = 1 pt ; récupérer = 1 pt.\nAttendu : fermer l’axe, puis cadrer quand le jeu est isolé sur un côté.'],
    ['d26', 'technique', 'warm', 'Toros 5 contre 2 avec changement de carré', 10, 0, '', '', 'Ballons, chasubles', '33-8', 'Carrés de 10 × 10 m. Celui qui perd le ballon défend. Dès qu’un carré atteint 8 passes, les défenseurs changent de carré. Les 6 défenseurs de la fin ont perdu.'],
    ['d27', 'technique', 'warm', 'Toros 4 contre 1', 10, 0, '', '', 'Ballons', '35-8', 'Carrés de 10 × 10 m, 5 min en 2 touches puis 5 min en 1 touche. À la perte, les 4 joueurs touchent le défenseur : le dernier prend sa place.'],
    ['d28', 'technique', 'warm', 'Toros 5 contre 2 + gammes à côté', 10, 0, '', '', 'Ballons, jalons, coupelles, haies', '38-8', 'Carrés de 10 × 10 m, 2 touches. Toutes les minutes, gammes athlétiques à côté du toro.'],
    ['d29', 'coordination', 'warm', 'Motricité et circuit technique en 2 groupes', 10, 0, '', '', 'Ballons, haies, cerceaux, échelle, cônes, lattes', '39-8', '2 min de passes à deux en mouvement avec gammes, puis 4 min de motricité et 4 min de circuit technique, en alternant les deux groupes.'],
    ['d30', 'technique', 'warm', 'Appui dans les carrés et 3e joueur', 12, 0, '', '', 'Ballons, chasubles', '40-8', '2 min de passes à deux en mouvement, 4 min de passes par équipe, puis 6 min de jeu. Trouver un joueur dans un carré et remise en 1 touche à un 3e joueur = 1 pt.'],
    ['d31', 'technique', 'warm', 'Toros 4 contre 1 + 1 en deux zones', 10, 0, '', '', 'Ballons, coupelles', '41-8', '16 × 8 m, 2 touches. 5 passes pour pouvoir jouer dans la 2e zone = 1 pt. Trois joueurs suivent, un reste. Celui qui perd le ballon passe au milieu.\nVariante : 1 touche.'],
    ['d32', 'coordination', 'warm', 'Passe en étoile + motricité', 10, 0, '', '', 'Ballons, cônes, cerceaux, haies', '42-8', '2 min de passes à deux en mouvement, puis 8 min de circuit : après sa passe, atelier de motricité ou gammes, et poste suivant.\nVariante : ballon dans un sens, joueurs dans l’autre.'],
    ['d33', 'technique', 'warm', 'Circuit de passe puis rivière 4 contre 2', 12, 0, '', '', 'Ballons, chasubles', '43-8', '5 min de circuit de passe, puis 7 min de rivière en 4 contre 2. 8 passes = 1 pt, rivière traversée par la passe = 1 pt.'],
    ['d34', 'technique', 'warm', 'Toros 6 contre 4 + 2 jokers en deux zones', 12, 0, '', '', 'Ballons, chasubles', '44-8', '30 × 25 m. 2 min de passes à 2 ou 3, puis 10 min de jeu : jokers fixes, 2 par zone. Libre puis 2 touches. 5 passes et passe dans la 2e zone = 1 pt.\nVariante : 1 touche.'],
    ['d40', 'aerobie', 'aerobic', '30/30 à 95 % de VMI, 2 × 8 min', 20, 2, '8 min', '3 min 30', 'Coupelles', '', 'Fractionné navette. Réussite : être dans les temps à chaque passage.', { prog: { exercise: 'n3030', percent: 95 } }],
    ['d41', 'aerobie', 'aerobic', '30/30 à 100 % de VMI, 2 × 9 min', 21, 2, '9 min', '3 min', 'Coupelles', '', 'Fractionné navette. Réussite : être dans les temps à chaque passage.', { prog: { exercise: 'n3030', percent: 100 } }],
    ['d42', 'aerobie', 'aerobic', '30/30 à 120 % de VMI, 2 × 5 min', 13, 2, '5 min', '3 min', 'Coupelles', '', 'Fractionné navette très intense : à garder pour un groupe déjà préparé. Réussite : être dans les temps à chaque passage.', { prog: { exercise: 'n3030', percent: 120 } }],
    ['d43', 'aerobie', 'aerobic', '15/15 à 100 % de VMI, 2 × 6 min', 15, 2, '6 min', '3 min', 'Coupelles', '', 'Fractionné navette. Réussite : être dans les temps à chaque passage.', { prog: { exercise: 'n1515', percent: 100 } }],
    ['d44', 'aerobie', 'aerobic', '15/15 à 110 % de VMI, 2 × 6 min', 14, 2, '6 min', '2 min', 'Coupelles', '', 'Fractionné navette. Réussite : être dans les temps à chaque passage.', { prog: { exercise: 'n1515', percent: 110 } }],
    ['d45', 'aerobie', 'aerobic', 'Pyramide à 100 % de VMI, 2 × 5 min', 12, 2, '5 min', '2 min', 'Coupelles', '', '10/50, 20/40, 30/30, 40/20 puis 50/10. Réussite : être dans les temps à chaque passage.', { prog: { exercise: 'pyramide', percent: 100 } }],
    ['d46', 'aerobie', 'aerobic', 'Fractionné 30/30, 15/15 et aléatoire', 30, 0, '', '', 'Coupelles', '', '30/30 : 10 min à 110 % de VMA, récupération passive.\n15/15 : 10 min à 110 % de VMA, récupération semi-active.\nAléatoire : 8 min à 100 % de VMA, récupération active.'],
    ['d47', 'aerobie', 'aerobic', 'Aérobie avec passes à trois', 20, 9, '2 min', '', 'Ballons, coupelles', '4-26', 'Sur 40 m, le joueur du centre travaille 2 min, puis rotation. Enchaîner les 3 schémas : appui, course latérale, conduite.\nAttendu : intensité dans le déplacement qui suit la passe.'],
    ['d48', 'aerobie', 'aerobic', 'Jeu à 11 + courses à haute intensité', 14, 2, '6 min', '', 'Ballons, chasubles, cônes', '18-26', 'Deux équipes en 4-2-3-1. Stop-ball = 1 pt, porte passée en conduite = 1 pt. Toutes les minutes environ, au signal, course à haute intensité jusqu’à un cône extérieur et retour, 10 s maximum. Varier les cônes et le repos.\nRéussite : ne pas prendre de point dans les 30 s qui suivent.'],
    ['d49', 'aerobie', 'aerobic', '3 contre 3 stop-ball + courses', 12, 3, '4 min', '', 'Ballons, chasubles, cônes', '30-26', 'Stop-ball dans la porte = 3 pts, but dans la porte = 1 pt. Toutes les minutes environ, au signal, course à haute intensité jusqu’à un cône extérieur et retour, 10 s maximum.'],
    ['d50', 'aerobie', 'aerobic', '5 contre 5 à portes, aérobie intégrée', 24, 4, '4 min', '1 min 30 à 2 min', 'Ballons, chasubles, buts, cônes', '39-26', '40 × 30 m, 5 contre 5 ou 6 contre 6. But ou porte passée = 1 pt ; ballon récupéré dans les 10 s = 3 pts. Porte puis but, ou 3 points d’écart : 2 allers-retours en 30 s.\nVariantes : marquage individuel, taille du terrain, 2 ou 3 touches.'],
    ['d51', 'vitesse', 'aerobic', 'Sprints répétés (RSA) 5 s / 25 s', 12, 2, '6 × 30 m', '3 min', 'Coupelles', '36-26', '5 s à 90 % de la vitesse maximale sur 30 m, 25 s de retour marché.\nVariante : aller-retour court avant le sprint (schéma 2).\nRéussite : garder une bonne qualité de course.'],
    ['d60', 'vitesse', 'speed', 'Duel en courbe vers le mini-but', 10, 3, '1 passage', '', 'Ballons, cônes, but', '5-44', 'Deux joueurs contournent leurs cônes. Tirer en premier dans le mini-but = 1 pt.\nAttendu : fréquence au départ puis amplitude, contacts au sol très courts.'],
    ['d61', 'vitesse', 'speed', 'Parcours en duel : cônes, haies, cerceaux', 10, 3, '1 passage', '1 min 30', 'Cônes, haies, cerceaux', '14-26', 'Parcours le plus vite et le plus précisément possible. Premier arrivé = 1 pt, objet touché = −1 pt.\nAttendu : fréquence au départ puis amplitude, contacts au sol très courts.'],
    ['d62', 'appuis', 'speed', 'Relais haies et changements de direction', 10, 3, '1 passage', '1 min 30', 'Haies, cônes, jalons, coupelles', '17-26', 'Relais par équipe : haies, contournement des cônes, déposer la coupelle sur le jalon et revenir taper dans la main du partenaire.\nRéussite : finir premier sans toucher d’objet.'],
    ['d63', 'vitesse', 'speed', 'Relais slalom avec ballon', 10, 3, '1 passage', '1 min 30', 'Cônes, coupelles, ballons', '20-26', 'Relais par équipe : appuis entre les coupelles, tour des cônes, déposer le ballon entre les deux coupelles, puis revenir taper dans la main du partenaire.'],
    ['d64', 'vitesse', 'speed', 'Duel haies, cônes et slalom croisé', 10, 0, '', '', 'Haies, cônes, coupelles', '26-26', 'Duel sur parcours symétrique : haies, contournement des cônes, slalom croisé. Premier dans la porte = 1 pt.\nVariante : modifier le parcours. Réussite : garder une bonne qualité de course.'],
    ['d65', 'vitesse', 'speed', 'Conduite, coupelle à déplacer et but', 10, 0, '', '', 'Ballons, jalons, coupelles, but', '33-26', 'Départ en conduite puis passe en retrait, prendre la coupelle du premier jalon et la poser sur le deuxième, revenir marquer dans le mini-but.\nRéussite : marquer le premier.'],
    ['d66', 'vitesse', 'speed', 'Course en duel entre cônes et jalons', 10, 3, '1 passage', '', 'Cônes, jalons, coupelles', '38-26', 'Tour des cônes, slalom entre les jalons, sortie par la porte. Le premier arrivé gagne.\nAttendu : fréquence au départ puis amplitude.'],
    ['d67', 'vitesse', 'speed', 'Haies, jalons, conduite et tir', 10, 3, '1 passage', '', 'Haies, jalons, ballons, coupelles, but', '41-26', 'Haies, contournement des jalons, prise de balle, slalom en conduite et tir dans le mini-but. Le premier à marquer gagne.'],
    ['d68', 'appuis', 'speed', 'Course en courbe et changements d’appuis', 10, 3, '1 passage', '', 'Cônes, coupelles, jalons', '44-26', 'Aller-retour court entre les cônes, course en courbe le long des coupelles, contournement puis sprint au jalon. Duel : le premier gagne.'],
    ['d70', 'force', 'strength', 'Pliométrie, découverte en 5 ateliers', 12, 3, '1 passage par atelier', '30 s, puis 1 min 30 entre ateliers', 'Coupelles, haies, cônes, cerceaux', '15-26', 'Attendu : contact au sol très court, sur l’avant du pied, pied armé, ne pas s’affaisser.\nÀ réduire en pleine croissance ou en cas de douleur au genou ou au talon.'],
    ['d71', 'force', 'strength', 'Pliométrie + freinage sur une jambe', 12, 3, '1 passage par atelier', '30 s, puis 1 min 30 entre ateliers', 'Coupelles, haies, cônes, cerceaux', '24-26', 'Après chaque atelier de sauts, accélération puis freinage sur une jambe, à droite puis à gauche (force excentrique).\nAttendu : contact au sol très court, genou dans l’axe au freinage.\nÀ réduire en pleine croissance.'],
    ['d72', 'force', 'strength', 'Pliométrie en 4 ateliers', 12, 3, '1 passage par atelier', '30 s, puis 1 min 30 entre ateliers', 'Coupelles, haies, lattes', '34-26', 'Attendu : contact au sol le plus court possible, sur l’avant du pied, pied armé.\nÀ réduire en pleine croissance.'],
    ['d73', 'force', 'strength', 'Pliométrie extensive et latérale', 12, 3, '1 passage par atelier', '30 s, puis 1 min 30 entre ateliers', 'Coupelles, haies', '42-26', 'Sauts vers l’avant et sur les côtés.\nAttendu : contact au sol le plus court possible, pied armé.\nÀ réduire en pleine croissance.'],
    ['d74', 'force', 'strength', 'Renforcement général et gainage', 10, 0, '', '', 'Tapis', '', 'Planche ventrale et latérale (droite et gauche), squats, fentes latérales, superman.\nRéussite : tenir la position sur tout le temps de travail.'],
    ['d80', 'technique', 'game', 'Finition : 3 frappes enchaînées', 12, 0, '', '', 'Ballons, but, cônes', '19-26', 'Trois ballons de nature différente, 2 touches maximum, tour du cône après chaque frappe. But = 1 pt, frappe non cadrée = −1 pt.\nVariantes : type de ballon, distances.\nAttendu : chercher une zone plutôt que la force. Réussite : 100 % cadré, 80 % de buts.'],
    ['d81', 'technique', 'game', 'Finition après appui-remise', 12, 0, '', '', 'Ballons, but', '25-26', 'Appui-remise puis conduite et frappe, depuis 3 positions. But = 1 pt, frappe non cadrée = −1 pt.\nRéussite : 100 % cadré, 80 % de buts.'],
    ['d82', 'technique', 'game', 'Finition : 3 schémas de passe', 12, 0, '', '', 'Ballons, but', '32-44', 'Combinaison à trois puis finition, en passant sur les 3 schémas. Changer de poste à chaque passage.\nRéussite : 100 % cadré, 80 % de buts.'],
    ['d83', 'technique', 'game', 'Finition : appui et course croisée', 15, 0, '', '', 'Ballons, but, coupelles', '37-26', 'Suivre le schéma. Frappe non cadrée = −1 pt. Ramasseur de balles après 2 frappes non cadrées ou moins de 3 sur 5.'],
    ['d84', 'technique', 'game', 'Finition en 2 combinaisons', 20, 0, '', '', 'Ballons, but, cônes', '40-26', 'Suivre le schéma. But = 1 pt, frappe à côté ou au-dessus = −1 pt.\nRéussite : 100 % cadré, 80 % de buts.'],
    ['d85', 'technique', 'game', 'Conservation à 3 équipes avec rivière', 10, 2, '5 min', '', 'Ballons, chasubles', '20-44', '45 × 35 m, 3 équipes de 7. Traverser la rivière par la passe = 1 pt, 3 touches maximum. Défense : 4 au pressing, 3 dans la zone centrale. À la récupération, on change de rôle.\nVariante : un attaquant peut décrocher dans la rivière.'],
    ['d86', 'technique', 'game', 'Jeu par zones, entre les lignes', 20, 0, '', '', 'Ballons, chasubles, buts', '24-44', 'Deux équipes de 10 en 4-2-3-1. On change de zone par la passe uniquement. But = 1 pt.\nAttendu : partenaires dans les intervalles, orientation de trois quarts, déplacements constants.'],
    ['d87', 'technique', 'game', 'Jeu à 11 avec portes', 25, 0, '', '', 'Ballons, chasubles, buts, cônes', '24-62', 'But = 1 pt, porte passée en conduite ou par la passe = 1 pt.\nVariante : taille des portes. Attendu : jouer dans les intervalles et entre les lignes.'],
    ['d88', 'technique', 'game', 'Conservation : 10 passes ou carré central', 15, 0, '', '', 'Ballons, chasubles, coupelles', '31-26', '30 × 30 m. 10 passes, ou entrer dans le carré par une porte et sortir par une autre = 1 pt.\nVariante : 3 touches. Attendu en défense : zone de pressing, cadrage et couverture.'],
    ['d89', 'technique', 'game', 'Défendre : densité autour du porteur sur le côté', 30, 2, '15 min', '', 'Ballons, chasubles, buts, cônes', '31-62', '3/4 de terrain, 3-5-2 contre 4-2-3-1. L’équipe qui défend le but marque en passant par les deux portes.\nVariante : porte puis but = 3 pts. Attendu : signal de pressing, sortir sur le porteur, couvrir, revenir dans le bloc.'],
    ['d90', 'technique', 'game', 'Défendre : enfermer l’adversaire sur le côté', 24, 2, '12 min', '', 'Ballons, chasubles, buts, cônes', '32-26', '3/4 de terrain, 4-2-3-1 contre 3-5-2. Carré central traversé d’un côté à l’autre = 1 pt, but = 1 pt.\nAttendu : fermer l’axe d’abord, puis cadrer et couvrir quand le jeu est sur le côté.'],
    ['d99', 'aerobie', 'tests', 'Test VMI : 30-15 IFT', 25, 0, '', '', 'Coupelles, enceinte', '29-26', 'Navettes sur 40 m. Départ à 8 km/h, +0,5 km/h toutes les 45 s. VMI retenue : dernier palier entièrement validé.', { tests: ['vmi'] }],
  ].map(([id, quality, phase, title, minutes, sets, reps, rest, equipment, image, notes, extra]) => ({ id, quality, phase, title, minutes, sets, reps, rest, equipment, image, notes, video: '', ...extra })).map(ficheFields);
  // Fiches Excel de la saison 2026-2027 (n° 3 à 44) : [numéro, date, phase de jeu, principe, travail physique, exercices].
  const CLUB_PHASES = ['On n’a pas le ballon : s’opposer à la progression', 'Conserver / Progresser', 'S’opposer pour récupérer', 'On a le ballon : conserver / progresser', 'Déséquilibrer'];
  const CLUB_PRINCIPLES = ['Déplacements latéraux du bloc défensif - relation entre la ligne défensive et les joueurs du milieu (4231)', 'Améliorer la création et l’utilisation de la largeur (relation défense / milieu)', 'Améliorer la création et l’utilisation de la largeur', 'Jouer dans les intervalles et entre les lignes', 'Améliorer la création de densité autour du porteur adverse sur les côtés (relation milieu / attaquant)', 'Jouer dans les intervalles et entre les lignes sur les côtés', 'Jouer dans les intervalles et entre les lignes dans l’axe', 'Améliorer le jeu à l’opposé après avoir fixé collectivement'];
  const CLUB_SESSIONS = [
    [3, '2026-08-16', 0, 0, 'Puissance aérobie + renforcement musculaire', ['e1', 'd40', 'd74']],
    [4, '2026-08-18', 0, 0, 'Travail aérobie + renforcement musculaire', ['d1', 'd47', 'd74']],
    [5, '2026-08-19', 0, 0, 'Motricité/coordination + vitesse', ['e1', 'd13', 'd60']],
    [6, '2026-08-21', 0, 0, 'Puissance aérobie + renforcement musculaire', ['d2', 'd41', 'd74']],
    [7, '2026-08-24', 0, 0, 'Motricité + coordination', ['d13', 'd3']],
    [8, '2026-08-25', 0, 0, 'Puissance aérobie', ['d4', 'd43']],
    [10, '2026-09-01', 0, 0, '', ['d5']],
    [11, '2026-09-04', 0, 0, 'Motricité/coordination', ['d6']],
    [12, '2026-09-08', 0, 0, 'Puissance aérobie + renforcement musculaire', ['d8', 'd45', 'd74']],
    [13, '2026-09-09', 0, 0, '', ['d4']],
    [14, '2026-09-11', 0, 0, 'Vitesse / Vivacité', ['d9', 'd61']],
    [15, '2026-09-15', 0, 0, 'Explosivité / pliométrie', ['d10', 'd70']],
    [16, '2026-09-16', 0, 0, '', ['d11']],
    [17, '2026-09-18', 0, 0, 'Vitesse / Vivacité', ['d13', 'd62']],
    [18, '2026-09-22', 0, 0, 'Travail aérobie', ['d7', 'd48']],
    [19, '2026-09-23', -1, -1, '', ['d17', 'd80']],
    [20, '2026-09-25', 1, 1, 'Vitesse / Vivacité', ['d18', 'd63', 'd85']],
    ['20 bis', '2026-09-25', -1, -1, 'Vitesse / Vivacité', ['d14', 'd63']],
    [21, '2026-09-29', -1, -1, 'Puissance aérobie', ['d15', 'd46']],
    [22, '2026-09-30', 1, 2, '', ['d80', 'd19']],
    [23, '2026-10-02', 1, 2, 'Vitesse / Vivacité', ['d63', 'd20']],
    [24, '2026-10-06', 1, 3, 'Force / Explosivité', ['d21', 'd71', 'd86', 'd87']],
    [25, '2026-10-07', 1, 3, 'Force / Explosivité', ['d22', 'd81', 'd86', 'd87']],
    [26, '2026-10-09', 1, 3, 'Vitesse / Vivacité', ['d22', 'd64']],
    [28, '2026-10-27', -1, -1, 'Puissance aérobie', ['d16', 'd42']],
    [29, '2026-10-28', -1, -1, 'Test VMI : 30-15 IFT', ['e1', 'd99']],
    [30, '2026-10-29', -1, -1, 'Puissance aérobie', ['d23', 'd49']],
    [31, '2026-11-03', 2, 4, 'Athlétique', ['d24', 'd88', 'd44', 'd89']],
    [32, '2026-11-04', 2, 4, 'Tactique', ['d25', 'd90', 'd82']],
    [33, '2026-11-06', 2, 4, 'Vitesse / Vivacité', ['d26', 'd65']],
    [34, '2026-11-10', 3, 3, 'Explosivité / pliométrie', ['d13', 'd72']],
    [35, '2026-11-13', 1, 5, 'Tactique', ['d27']],
    [36, '2026-11-17', 1, 6, 'Répétition de sprints (RSA)', ['d23', 'd51']],
    [37, '', 1, 5, '', ['d12', 'd83']],
    [38, '2026-11-20', 1, 5, 'Tactique', ['d28', 'd66']],
    [39, '2026-11-24', 1, 6, 'Puissance aérobie intégrée', ['d29', 'd50']],
    [40, '2026-11-25', 1, 6, '', ['d30', 'd84']],
    [41, '2026-11-27', 1, 5, 'Vitesse / Vivacité', ['d31', 'd67']],
    [42, '2026-12-01', 4, 7, 'Puissance / Explosivité', ['d32', 'd73']],
    [43, '2026-12-02', 4, 7, '', ['d33']],
    [44, '', 1, 5, 'Vitesse / Vivacité', ['d68', 'd34']],
  ];
  const EXO_IMAGES = new URL('assets/exos/', document.currentScript?.src || window.location.href).href;
  const PLAN_DEFAULT_EXOS = [
    ['e1', 'coordination', 'Gammes athlétiques + passes en losange', 12, 0, '', '', 'Coupelles, ballons', 'Haut du corps, montées de genoux, talons-fesses, ouverture et fermeture de hanche, pas chassés, accélérations, freinages, changements de direction. Puis gammes techniques (voir schéma).'],
    ['e2', 'coordination', 'Échelle de rythme', 6, 3, '4 passages', 'Retour marché', 'Échelle', 'Un puis deux appuis par case, regard devant.'],
    ['e3', 'coordination', 'Corde à sauter', 5, 4, '30 s', '30 s', 'Cordes', 'Petits rebonds, chevilles toniques. À éviter en cas de douleur au genou ou au talon.'],
    ['e4', 'mobilite', 'Mobilité hanches et chevilles', 8, 2, '8 par côté', '', 'Aucun', 'Fentes avec rotation, squat profond tenu, genou au mur.'],
    ['e5', 'mobilite', 'Équilibre sur un pied', 5, 3, '30 s par côté', '15 s', 'Ballons', 'Avec passe en vol, genou dans l’axe du pied.'],
    ['e6', 'mobilite', 'Ischio-jambiers à deux (nordique)', 6, 2, '4 à 5', '90 s', 'Tapis', 'Descente lente et contrôlée, corps gainé. Peu de répétitions au début.'],
    ['e7', 'mobilite', 'Adducteurs (Copenhague genou plié)', 5, 2, '6 par côté', '45 s', 'Tapis', 'Version courte, appui sous le genou.'],
    ['e8', 'force', 'Gainage ventral et latéral', 6, 3, '30 s', '20 s', 'Tapis', 'Bassin neutre, arrêter quand la position se dégrade.'],
    ['e9', 'force', 'Squat au poids du corps', 6, 3, '10', '60 s', 'Aucun', 'Genoux dans l’axe, talons au sol. La technique avant la charge.'],
    ['e10', 'force', 'Fentes avant', 6, 3, '8 par jambe', '60 s', 'Aucun', 'Grand pas, buste droit, poussée du talon.'],
    ['e11', 'force', 'Pompes', 5, 3, '8 à 12', '60 s', 'Tapis', 'Sur les genoux si besoin, corps aligné.'],
    ['e12', 'force', 'Pont fessier', 5, 3, '12', '45 s', 'Tapis', 'Version sur une jambe pour progresser.'],
    ['e13', 'force', 'Sauts avec réception contrôlée', 6, 3, '5', '90 s', 'Petites haies', 'Réception silencieuse, 2 s d’arrêt.\nÀ réduire en pleine croissance.'],
    ['e14', 'vitesse', 'Sprints 10 m départs variés', 10, 6, '10 m', '60 s', 'Plots', 'Debout, de dos, au sol. Récupération complète entre les courses.'],
    ['e15', 'vitesse', 'Sprints 20 à 30 m', 12, 5, '20 à 30 m', '2 min', 'Plots', 'Intensité maximale, jamais en état de fatigue.'],
    ['e16', 'vitesse', 'Duels de vitesse avec ballon', 12, 6, '15 m', '90 s', 'Ballons, but', 'Départ au signal, finir par une frappe.'],
    ['e17', 'appuis', 'Slalom et changements de direction', 10, 5, '10 s', '60 s', 'Piquets, plots', 'Baisser le centre de gravité avant l’appui.'],
    ['e18', 'appuis', 'Navette 5-10-5', 10, 5, '1 passage', '75 s', 'Plots', 'Freiner court, repartir fort, des deux côtés.'],
    ['e19', 'appuis', 'Réaction miroir à deux', 8, 5, '8 s', '45 s', 'Plots', 'Un meneur, un suiveur, puis inverser.'],
    ['e20', 'aerobie', 'Jeu réduit 4 contre 4', 20, 4, '4 min', '1 min', 'Ballons, chasubles, buts', 'Terrain 30 × 25 m, relances rapides.'],
    ['e21', 'aerobie', 'Circuit technique continu', 15, 3, '4 min', '1 min', 'Ballons, plots', 'Conduite, passe, course. Allure régulière.'],
    ['e22', 'technique', 'Conservation 5 contre 5 + 2', 15, 3, '4 min', '1 min', 'Ballons, chasubles', 'Jouer en deux touches, changer les jokers.'],
    ['e23', 'technique', 'Match à thème', 20, 2, '10 min', '2 min', 'Ballons, chasubles, buts', 'Une consigne principale par période.'],
    ['e24', 'recup', 'Footing léger et étirements', 10, 1, '10 min', '', 'Aucun', 'Allure où l’on peut parler.'],
    ['e25', 'recup', 'Retour au calme et respiration', 6, 1, '6 min', '', 'Tapis', 'Respiration lente, bilan de la séance.'],
  ].map(([id, quality, title, minutes, sets, reps, rest, equipment, notes]) => ({ id, quality, title, minutes, sets, reps, rest, equipment, notes, video: '', ...(id === 'e1' ? { image: '3-8' } : {}) })).concat(CLUB_EXOS);
  const planRef = (title, ref, offset, duration, rpe, quality) => ({ title, ref, offset, duration, rpe, quality, start: '' });
  const PLAN_DEFAULT_WEEKS = [
    { id: 'w1', title: '1 match', sessions: [planRef('Reprise et technique', 'match', 2, 75, 5, 'technique'), planRef('Séance intensive', 'match', -3, 90, 7, 'main'), planRef('Veille de match', 'match', -1, 60, 4, 'vitesse')] },
    { id: 'w2', title: '2 matchs', sessions: [planRef('Récupération', 'match', 2, 45, 3, 'recup'), planRef('Veille de match', 'match', -1, 60, 4, 'vitesse')] },
    { id: 'w3', title: 'Sans match', sessions: [planRef('Développement', 'day', 0, 90, 6, 'main'), planRef('Séance intensive', 'day', 2, 90, 7, 'second'), planRef('Jeu et technique', 'day', 4, 90, 6, 'technique')] },
    { id: 'w4', title: 'Reprise', sessions: [planRef('Reprise aérobie', 'day', 0, 60, 4, 'aerobie'), planRef('Renforcement', 'day', 2, 75, 5, 'force'), planRef('Jeu et appuis', 'day', 4, 75, 5, 'appuis')] },
    { id: 'w5', title: 'Récupération', sessions: [planRef('Mobilité et jeu', 'day', 0, 60, 3, 'mobilite'), planRef('Jeu léger', 'day', 2, 60, 4, 'technique')] },
  ];
  planState.module = 'cal';
  Object.assign(planState, { bloc: '', build: null, week: 'w1', exoQ: '', exoQuality: '', exoPhase: '', groupBy: 'state' });

  const planKey = (id) => String(id).toLowerCase().replace(/[^a-z0-9]/g, '');
  const planKind = (kind) => PLAN_KINDS[kind] || { label: 'Séances prévues', one: 'Séance prévue', glyph: 'pen', hint: 'Staff uniquement, à publier plus tard' };
  const planRow = (key) => (admin.planRows || []).find((row) => row.key === key)?.value || null;
  const sessionMeta = (id) => planRow(`plan_s_${planKey(id)}`);
  const qualityName = (key) => PLAN_QUALITIES[key]?.[0] || 'Non précisée';
  const qualityColor = (key) => PLAN_QUALITIES[key]?.[1] || 'vert';
  const qualityOptions = (current, extra = '') => `${extra}${Object.entries(PLAN_QUALITIES).map(([key, [label]]) => `<option value="${key}" ${key === current ? 'selected' : ''}>${label}</option>`).join('')}`;
  const rpeOptions = (current) => [2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => `<option ${value === Number(current) ? 'selected' : ''}>${value}</option>`).join('');
  const planTag = (quality) => (quality ? `<span class="pp-tag" style="--c:${planColor(qualityColor(quality))}">${html(qualityName(quality))}</span>` : '');
  const mergeDefaults = (defaults, prefix) => {
    const saved = new Map(planRows(prefix).map((item) => [item.id, item]));
    return [...defaults.map((item) => saved.get(item.id) || item), ...[...saved.values()].filter((item) => !defaults.some((base) => base.id === item.id))].filter((item) => !item.deleted);
  };
  const planExos = () => mergeDefaults(PLAN_DEFAULT_EXOS, 'plan_exo_').sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  const planWeeks = () => mergeDefaults(PLAN_DEFAULT_WEEKS, 'plan_wk_');
  const planMarkers = () => planRows('plan_mrk_').map((item) => ({ ...item, color: paintOf('marker', item.id, item.type === 'tests' ? 'ciel' : 'jaune') })).sort((a, b) => a.from.localeCompare(b.from));
  const planBlocs = () => planCycles().map((item) => ({ ...item, secondary: item.secondary || [], weeks: Math.max(1, Math.ceil((dayDiff(mondayOf(item.from), item.to) + 1) / 7)) }));
  const blocFactors = (bloc) => blockFactors(bloc.weeks, bloc.progress || 0, !!bloc.deload);
  const minutesOf = (parts) => (parts || []).reduce((sum, part) => sum + (Number(part.minutes) || 0), 0);
  const shortDay = (key) => planDay(key, { weekday: 'short', day: 'numeric', month: 'short' });
  const weekLabel = (monday) => `${planDay(monday, { day: 'numeric', month: 'short' })} – ${planDay(shiftDays(monday, 6), { day: 'numeric', month: 'short' })}`;

  // Séances (réelles et prévues) avec leur charge ; « known » : RPE enregistré, sinon estimation.
  function planTrainings() {
    const templates = new Map(planTemplates().filter((item) => item.kind === 'session').map((item) => [nameKey(item.title), item]));
    const real = admin.sessions.filter((session) => !isMatch(session)).map((session) => {
      const meta = sessionMeta(session.id) || {};
      return { kind: 'session', id: session.id, date: session.session_date, title: session.title, start: timeText(session.start_time), duration: session.duration_minutes || 90, rpe: Number(meta.rpe) || templates.get(nameKey(session.title))?.rpe || PLAN_DEFAULT_RPE, known: !!meta.rpe, quality: meta.quality || '', parts: meta.parts || [], sheet: meta.sheet, raw: session };
    });
    const drafts = planRows('plan_evt_').filter((item) => item.kind === 'draft' && item.date).map((item) => ({ kind: 'draft', id: item.id, date: item.date, title: item.title, start: item.start || '', duration: item.duration, rpe: item.rpe, known: true, quality: item.quality || '', parts: item.parts || [], sheet: item.sheet, bloc: item.bloc || '', raw: item }));
    return [...real, ...drafts].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  }
  const planMatchDays = () => new Set([...(admin.matches || []).map((match) => match.match_date), ...admin.sessions.filter(isMatch).map((session) => session.session_date)]);
  function planLoads() {
    const trainings = planTrainings();
    const matchDays = planMatchDays();
    const today = todayKey();
    const thisWeek = mondayOf(today);
    const planned = new Map();
    const real = new Map();
    const target = new Map();
    const add = (map, date, value) => map.set(mondayOf(date), (map.get(mondayOf(date)) || 0) + value);
    trainings.forEach((item) => { if (item.known || item.date >= today) add(planned, item.date, item.duration * item.rpe); });
    matchDays.forEach((date) => { if (planned.has(mondayOf(date)) || mondayOf(date) >= thisWeek) add(planned, date, 80 * PLAN_MATCH_RPE); });
    const dates = new Map(admin.sessions.map((session) => [session.id, session.session_date]));
    const bySession = new Map();
    admin.workloadResponses.forEach((row) => { if (row.training_load != null && dates.has(row.session_id)) (bySession.get(row.session_id) || bySession.set(row.session_id, []).get(row.session_id)).push(Number(row.training_load)); });
    bySession.forEach((list, id) => add(real, dates.get(id), list.reduce((sum, value) => sum + value, 0) / list.length));
    planBlocs().forEach((bloc) => { if (bloc.target) blocFactors(bloc).forEach((factor, index) => target.set(shiftDays(mondayOf(bloc.from), index * 7), Math.round(bloc.target * factor.load))); });
    const weeks = Array.from({ length: 13 }, (_, index) => shiftDays(thisWeek, (index - 4) * 7)).map((monday) => ({ monday, load: monday < thisWeek ? real.get(monday) || 0 : planned.get(monday) || 0 }));
    const alerts = planAlerts(weeks, [...trainings.filter((item) => item.date >= shiftDays(today, -1)), ...[...matchDays].filter((date) => date >= shiftDays(today, -1)).map((date) => ({ date, rpe: PLAN_MATCH_RPE }))]).filter((item) => item.date >= thisWeek);
    return { trainings, matchDays, planned, real, target, alerts };
  }
  const alertText = (item) => (item.type === 'load' ? `Semaine du ${shortDay(item.date)} : charge prévue à ${fr(item.ratio, 2)} fois la moyenne des semaines précédentes (conseillé : 1,3 au plus).` : `Deux jours intenses de suite : ${shortDay(item.previous)} et ${shortDay(item.date)}.`);
  const alertList = (alerts) => (alerts.length ? `<ul class="pp-alerts">${alerts.map((item) => `<li>${icon('alert')}<span>${html(alertText(item))}</span></li>`).join('')}</ul>` : `<p class="pp-ok">${icon('check')} Aucune alerte de charge sur les prochaines semaines.</p>`);

  // ——— Programmation annuelle ———
  function renderPlanAnnual() {
    const loads = planLoads();
    const blocs = planBlocs();
    const markers = planMarkers();
    const start = mondayOf(`${planSeasonStart()}-01`);
    const mondays = Array.from({ length: 53 }, (_, index) => shiftDays(start, index * 7));
    const last = shiftDays(mondays.at(-1), 6);
    const thisWeek = mondayOf(todayKey());
    const place = (from, to) => `grid-column:${Math.max(0, Math.floor(dayDiff(start, from < start ? start : from) / 7)) + 1}/${Math.floor(dayDiff(start, to > last ? last : to) / 7) + 2}`;
    const visible = (item) => item.from <= last && item.to >= start;
    const months = [];
    mondays.forEach((monday) => { const month = shiftDays(monday, 3).slice(0, 7); if (months.at(-1)?.month === month) months.at(-1).count += 1; else months.push({ month, count: 1 }); });
    const row = (label, content, extra = '') => `<div class="an-row"><div class="an-label">${label}</div><div class="an-track" ${extra}>${content}</div></div>`;
    const games = mondays.map((monday, index) => {
      const count = [...loads.matchDays].filter((date) => mondayOf(date) === monday).length;
      return count ? `<span class="an-match" style="grid-column:${index + 1}" title="${plural(count, 'jour')} de match">${count}</span>` : '';
    }).join('');
    const qualities = Object.entries(PLAN_QUALITIES).map(([key, [label, color]]) => row(label, blocs.filter(visible).filter((bloc) => bloc.quality === key || bloc.secondary.includes(key)).map((bloc) => `<button type="button" class="an-bar ${bloc.quality === key ? '' : 'is-second'}" style="--c:${planColor(bloc.painted ? bloc.color : color)};${place(bloc.from, bloc.to)}" data-prep="bloc" data-id="${html(bloc.id)}" title="${html(`${bloc.title} · ${label}${bloc.quality === key ? '' : ' (secondaire)'}`)}">${html(bloc.title)}</button>`).join(''), `data-prep-track="${key}"`)).join('');
    // Barres = charge réelle, trait plein = prévue, tirets = visée. Une seule échelle (UA par joueur et par semaine).
    const W = 30;
    const H = 150;
    const top = Math.max(2000, ...mondays.flatMap((monday) => [loads.planned, loads.real, loads.target].map((map) => map.get(monday) || 0))) * 1.08;
    const y = (value) => H - (value / top) * H;
    const segments = (map, inset) => mondays.map((monday, index) => (map.get(monday) ? `M${index * W + inset} ${y(map.get(monday)).toFixed(1)}h${W - inset * 2}` : '')).join('');
    const values = (monday) => [['Visée', loads.target], ['Prévue', loads.planned], ['Réelle', loads.real]].map(([name, map]) => `${name} : ${map.get(monday) ? `${fr(map.get(monday), 0)} UA` : '—'}`).join(' · ');
    const ticks = [0, 1000, 2000, 3000, 4000].filter((value) => value < top);
    const chart = `<svg class="an-chart" width="${W * 53}" height="${H + 2}" viewBox="0 0 ${W * 53} ${H + 2}" role="img" aria-label="Charge visée, prévue et réelle par semaine">${ticks.map((value) => `<path class="an-grid" d="M0 ${y(value)}H${W * 53}"/>`).join('')}${mondays.map((monday, index) => (loads.real.get(monday) ? `<rect class="an-real" x="${index * W + 7}" y="${y(loads.real.get(monday))}" width="${W - 14}" height="${H - y(loads.real.get(monday))}" rx="3"/>` : '')).join('')}<path class="an-target" d="${segments(loads.target, 2)}"/><path class="an-plan" d="${segments(loads.planned, 4)}"/>${mondays.map((monday, index) => `<rect class="an-hit" x="${index * W}" y="0" width="${W}" height="${H}" data-tip="${html(`${weekLabel(monday)} · ${values(monday)}`)}"/>`).join('')}</svg>`;
    const scale = `<div class="an-scale" style="height:${H}px">${ticks.map((value) => `<span style="bottom:${(value / top) * 100}%">${fr(value, 0)}</span>`).join('')}</div>`;
    const table = mondays.filter((monday) => [loads.planned, loads.real, loads.target].some((map) => map.get(monday))).map((monday) => `<tr><td>${html(weekLabel(monday))}</td>${[loads.target, loads.planned, loads.real].map((map) => `<td>${map.get(monday) ? fr(map.get(monday), 0) : '—'}</td>`).join('')}</tr>`).join('');
    const models = planRows('plan_bt_');
    return `<div class="pp-head"><div><h2>${html(`Saison ${start.slice(0, 4)}-${Number(start.slice(0, 4)) + 1}`)}</h2><p>Une ligne par qualité, une colonne par semaine. Touche une ligne pour y poser un bloc.</p></div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="bloc-new" data-w>+ Nouveau bloc</button><button type="button" class="pp-btn" data-prep="marker-new" data-w>+ Vacances</button><button type="button" class="pp-btn" data-prep="testday-new" data-w>+ Tests</button></div></div>
<div class="an-scroll"><div class="an-grid-box" style="--n:53"><div class="an-row an-months"><div class="an-label"></div><div class="an-track">${months.map((item) => `<span style="grid-column:span ${item.count}">${html(planDay(`${item.month}-15`, { month: item.count > 2 ? 'long' : 'short' }))}</span>`).join('')}</div></div><div class="an-row an-weeks"><div class="an-label">Semaine du</div><div class="an-track">${mondays.map((monday) => `<button type="button" class="${monday === thisWeek ? 'is-now' : ''}" data-prep="goto-week" data-id="${monday}" title="${html(weekLabel(monday))}">${Number(monday.slice(8))}</button>`).join('')}</div></div>${row('Matchs', games)}${row('Vacances, tests', [...markers, ...sessionTestDays()].filter(visible).map((item) => `<button type="button" class="an-bar an-marker" style="--c:${planColor(item.type === 'tests' ? 'ciel' : 'jaune')};${place(item.from, item.to)}" data-prep="marker" data-id="${html(item.id)}" title="${html(`${item.title} · ${shortDay(item.from)} – ${shortDay(item.to)}`)}">${html(item.title)}</button>`).join(''))}${qualities}<div class="an-row an-load"><div class="an-label"><strong>Charge</strong><small>UA / semaine</small>${scale}</div><div class="an-chart-box">${chart}</div></div></div></div>
<div class="an-legend"><span><i class="k-real"></i>Réelle (moyenne par joueur)</span><span><i class="k-plan"></i>Prévue</span><span><i class="k-target"></i>Visée par le bloc</span><output id="an-tip">Survole ou touche une semaine pour voir ses chiffres.</output></div>
<details class="pp-details"><summary>Voir les chiffres et la méthode</summary><p>Charge = durée × RPE. Une séance sans RPE enregistré compte ${PLAN_DEFAULT_RPE}/10, un jour de match 80 min à ${PLAN_MATCH_RPE}/10. Pour les semaines passées, la charge prévue n’apparaît que si un RPE avait été enregistré.</p>${table ? `<div class="pp-table"><table><thead><tr><th>Semaine</th><th>Visée</th><th>Prévue</th><th>Réelle</th></tr></thead><tbody>${table}</tbody></table></div>` : ''}</details>
<section class="pp-section"><h3>À surveiller</h3>${alertList(loads.alerts)}</section>
<section class="pp-section"><h3>Blocs de la saison</h3>${blocs.filter(visible).length ? `<div class="pp-cards">${blocs.filter(visible).map((bloc) => `<button type="button" class="pp-card" style="--c:${planColor(bloc.color)}" data-prep="bloc" data-id="${html(bloc.id)}"><strong>${html(bloc.title)}</strong><span>${html(shortDay(bloc.from))} – ${html(shortDay(bloc.to))} · ${plural(bloc.weeks, 'semaine')}</span><span>${bloc.quality ? html(qualityName(bloc.quality)) : 'Qualité à choisir'}</span></button>`).join('')}</div>` : '<p class="pl-empty">Aucun bloc. Commence par « Nouveau bloc ».</p>'}</section>
${models.length ? `<section class="pp-section"><h3>Modèles de bloc</h3><div class="pp-cards">${models.map((model) => `<div class="pp-card" style="--c:${planColor(qualityColor(model.quality))}"><strong>${html(model.title)}</strong><span>${plural(model.weeks, 'semaine')} · ${plural((model.sessions || []).length, 'séance')}</span><span class="pp-actions"><button type="button" class="pp-btn" data-prep="model-use" data-id="${html(model.id)}" data-w>Utiliser</button><button type="button" class="pp-btn" data-prep="model-delete" data-id="${html(model.id)}" data-w>Supprimer</button></span></div>`).join('')}</div></section>` : ''}`;
  }

  // ——— Page d’un bloc : semaines, publication, bilan ———
  const sessionDone = (item) => item.kind === 'session' && item.date <= todayKey() && (admin.attendance.some((row) => row.session_id === item.id && row.status === 'present') || admin.workloadResponses.some((row) => row.session_id === item.id));
  function renderPlanBloc(bloc) {
    const loads = planLoads();
    const inside = loads.trainings.filter((item) => item.date >= bloc.from && item.date <= bloc.to);
    const factors = blocFactors(bloc);
    const drafts = inside.filter((item) => item.kind === 'draft');
    const value = (map, monday) => (map.get(monday) ? `${fr(map.get(monday), 0)} UA` : '—');
    const weeks = factors.map((factor, index) => {
      const monday = shiftDays(mondayOf(bloc.from), index * 7);
      const list = inside.filter((item) => mondayOf(item.date) === monday);
      const games = [...loads.matchDays].filter((date) => mondayOf(date) === monday).length;
      const holiday = planMarkers().filter((item) => item.from <= shiftDays(monday, 6) && item.to >= monday);
      const waiting = list.filter((item) => item.kind === 'draft').length;
      return `<article class="pp-week"><header><strong>Semaine ${index + 1}${factor.light ? ' · allégée' : ''}</strong><span>${html(weekLabel(monday))}</span></header><p>${[games ? plural(games, 'jour') + ' de match' : 'Aucun match saisi', ...holiday.map((item) => item.title)].map(html).join(' · ')}</p><dl><div><dt>Visée</dt><dd>${value(loads.target, monday)}</dd></div><div><dt>Prévue</dt><dd>${value(loads.planned, monday)}</dd></div><div><dt>Réelle</dt><dd>${value(loads.real, monday)}</dd></div></dl><div class="pp-list">${list.map((item) => `<button type="button" class="pp-line ${item.kind === 'draft' ? 'is-draft' : ''}" style="--c:${planColor(paintOf(item.kind, item.id, qualityColor(item.quality)))}" data-prep="session" data-kind="${item.kind}" data-id="${html(item.id)}"><strong>${html(shortDay(item.date))}</strong><span>${html(item.title)}</span><small>${item.duration} min · RPE ${item.rpe}${item.kind === 'draft' ? ' · à publier' : ''}${feltText(item)}</small></button>`).join('') || '<p class="pl-empty">Aucune séance.</p>'}</div>${waiting ? `<button type="button" class="pp-btn" data-prep="publish" data-from="${monday}" data-to="${shiftDays(monday, 6)}" data-w>Publier ${plural(waiting, 'séance')}</button>` : ''}</article>`;
    }).join('');
    // Volume par qualité : prévu (séances du bloc) et fait (présences ou RPE saisis).
    const volume = Object.keys(PLAN_QUALITIES).map((key) => ({ key, list: inside.filter((item) => item.quality === key) })).filter((item) => item.list.length || item.key === bloc.quality);
    const unknown = inside.filter((item) => !item.quality).length;
    const volumeRows = volume.map(({ key, list }) => { const done = list.filter(sessionDone); return `<tr><td>${planTag(key)}</td><td>${list.length}</td><td>${done.length}</td><td>${done.reduce((sum, item) => sum + item.duration, 0)} min</td></tr>`; }).join('');
    const cats = [...new Set([bloc.quality, ...bloc.secondary].flatMap((key) => PLAN_QUALITIES[key]?.[2] || []))];
    const tests = Object.values(testInfo()).filter((test) => cats.includes(test.cat)).map((test) => ({ test, rows: admin.players.filter((player) => player.active).map((player) => ({ player, result: blockProgress(testHistory(player.id, test.key), bloc.from, bloc.to, test.lower) })).filter((item) => item.result) })).filter((item) => item.rows.length);
    const signed = (number) => `${number > 0 ? '+' : ''}${tv(Math.round(number * 100) / 100)}`;
    const testBlocks = tests.map(({ test, rows }) => {
      const better = rows.filter((item) => item.result.better).length;
      return `<details class="pp-details"><summary><strong>${html(test.label)}</strong> : ${better} joueur${better > 1 ? 's' : ''} en progrès sur ${rows.length} · moyenne ${signed(rows.reduce((sum, item) => sum + item.result.delta, 0) / rows.length)} ${html(test.unit)}</summary><div class="pp-table"><table><thead><tr><th>Joueur</th><th>Avant</th><th>Après</th><th>Évolution</th></tr></thead><tbody>${rows.map(({ player, result }) => `<tr><td>${html(player.display_name)}</td><td>${tv(result.start.value)}</td><td>${tv(result.end.value)}</td><td>${signed(result.delta)}${result.better === null ? '' : result.better ? ' · mieux' : ' · moins bien'}</td></tr>`).join('')}</tbody></table></div></details>`;
    }).join('');
    return `<button type="button" class="pp-back" data-prep="back">‹ Programmation annuelle</button><div class="pp-head"><div><h2>${html(bloc.title)}</h2><p>${html(shortDay(bloc.from))} – ${html(shortDay(bloc.to))} · ${plural(bloc.weeks, 'semaine')}</p><p class="pp-tags">${planTag(bloc.quality)}${bloc.secondary.map(planTag).join('')}</p>${bloc.notes ? `<p>${html(bloc.notes)}</p>` : ''}${paintTools('cycle', bloc.id, bloc.color)}</div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="fill" data-w>Remplir avec des semaines types</button><button type="button" class="pp-btn" data-prep="testday-new" data-w>Programmer les tests</button><button type="button" class="pp-btn" data-prep="bloc-edit" data-w>Modifier</button><button type="button" class="pp-btn" data-prep="model-save" data-w>Enregistrer comme modèle</button></div></div>
${drafts.length ? `<p class="pp-info">${plural(drafts.length, 'séance')} à publier : le staff les voit, pas les joueurs. Publie-les semaine par semaine.</p>` : ''}<div class="pp-weeks">${weeks}</div>
<section class="pp-section"><h3>Bilan du bloc</h3><div class="pp-two"><div><h4>Volume par qualité</h4><div class="pp-table"><table><thead><tr><th>Qualité</th><th>Prévues</th><th>Faites</th><th>Temps fait</th></tr></thead><tbody>${volumeRows || '<tr><td colspan="4">Aucune séance classée.</td></tr>'}</tbody></table></div>${unknown ? `<p class="pl-empty">${plural(unknown, 'séance')} sans qualité : précise-la dans son contenu.</p>` : ''}</div><div><h4>Tests avant et après</h4>${testBlocks || `<p class="pl-empty">${cats.length ? `Pas encore de joueur testé avant et après ce bloc (${html(cats.join(', '))}). Il faut un test dans les 6 semaines avant ou la première semaine, puis un autre jusqu’à 2 semaines après la fin.` : 'Pas de test lié à cette qualité.'}</p>`}</div></div><label class="pp-field">Conclusion du staff<textarea rows="3" maxlength="2000" id="bloc-review" ${readOnly ? 'disabled' : ''}>${html(bloc.review || '')}</textarea></label><button type="button" class="pp-btn" data-prep="review-save" data-w>Enregistrer la conclusion</button></section>`;
  }
  function openBlocDialog(bloc, preset = {}) {
    const source = bloc || preset;
    const from = source.from || source.date || mondayOf(planState.date);
    const weeks = source.weeks || Math.max(1, Math.round((source.duration || 28) / 7));
    const dialog = openDialog(`<form id="plan-cycle"><h2>${bloc ? 'Modifier le bloc' : 'Nouveau bloc'}</h2><p>Visible par le staff uniquement.</p><label class="secure-field">Nom<input name="title" required maxlength="60" value="${html(source.title || '')}" placeholder="Ex. Développement aérobie 1"></label><div class="measure-fields"><label class="secure-field">Qualité principale<select name="quality">${qualityOptions(source.quality || 'aerobie')}</select></label><label class="secure-field">Première semaine (date)<input type="date" name="from" required value="${html(from)}"></label><label class="secure-field">Nombre de semaines<input type="number" name="weeks" min="1" max="16" required value="${weeks}"></label><label class="secure-field">Charge visée, semaine 1 (UA)<input type="number" name="target" min="0" max="6000" step="50" value="${html(source.target ?? 1600)}"></label><label class="secure-field">Hausse par semaine (%)<input type="number" name="progress" min="0" max="20" value="${html(source.progress ?? 5)}"></label></div><label class="secure-check"><input type="checkbox" name="deload" ${source.deload ?? weeks > 2 ? 'checked' : ''}> Alléger la dernière semaine</label><fieldset class="pp-checks"><legend>Qualités secondaires (2 au plus)</legend>${Object.entries(PLAN_QUALITIES).map(([key, [label]]) => `<label><input type="checkbox" name="secondary" value="${key}" ${(source.secondary || []).includes(key) ? 'checked' : ''}> ${label}</label>`).join('')}</fieldset><label class="secure-field">Objectif<textarea name="notes" rows="2" maxlength="1000">${html(source.notes || '')}</textarea></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${bloc ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#plan-cycle', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const title = data.get('title').trim();
      const secondary = data.getAll('secondary').filter((key) => key !== data.get('quality'));
      if (!title) { planError(dialog, 'Donne un nom.'); return; }
      if (secondary.length > 2) { planError(dialog, 'Choisis deux qualités secondaires au plus.'); return; }
      const start = mondayOf(data.get('from'));
      const id = bloc?.id || planId();
      const value = { title, from: start, to: shiftDays(start, Number(data.get('weeks')) * 7 - 1), notes: data.get('notes').trim(), quality: data.get('quality'), secondary, color: qualityColor(data.get('quality')), target: Number(data.get('target')) || 0, progress: Number(data.get('progress')) || 0, deload: data.has('deload'), review: bloc?.review || '' };
      if (!await savePlanRow(`plan_cyc_${id}`, value)) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      Object.assign(planState, { module: 'annual', bloc: id });
      renderAdmin();
      toast('Bloc enregistré.');
    };
    const remove = one('[data-plan-remove]', dialog);
    if (remove) remove.onclick = () => {
      const drafts = planRows('plan_evt_').filter((item) => item.kind === 'draft' && item.bloc === bloc.id);
      planConfirm('Supprimer ce bloc ?', `« ${bloc.title} »${drafts.length ? ` et ses ${plural(drafts.length, 'séance')} non publiées seront supprimés` : ' sera supprimé'}. Les séances déjà publiées restent.`, 'Supprimer', async () => {
        if (!await deletePlanRows([`plan_cyc_${bloc.id}`, ...drafts.map((item) => `plan_evt_${item.id}`)])) { toast('Suppression impossible : rien n’a changé.'); return; }
        planState.bloc = '';
        renderAdmin();
        toast('Bloc supprimé.');
      });
    };
  }
  function openMarkerDialog(marker, date) {
    if (marker?.type === 'tests') { openTestDayDialog(marker); return; }
    const from = marker?.from || date || planState.date;
    const dialog = openDialog(`<form id="plan-marker"><h2>${marker ? 'Modifier les vacances' : 'Vacances'}</h2>${marker ? paintTools('marker', marker.id, marker.color) : ''}<div class="measure-fields"><label class="secure-field">Type<select name="type"><option value="vacances">Vacances</option></select></label><label class="secure-field">Nom<input name="title" maxlength="40" value="${html(marker?.title || '')}" placeholder="Ex. Vacances d’hiver"></label><label class="secure-field">Du<input type="date" name="from" required value="${html(from)}"></label><label class="secure-field">Au<input type="date" name="to" required value="${html(marker?.to || from)}"></label></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${marker ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#plan-marker', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      if (data.to < data.from) { planError(dialog, 'La fin doit être après le début.'); return; }
      if (!await savePlanRow(`plan_mrk_${marker?.id || planId()}`, { type: data.type, title: data.title.trim() || (data.type === 'tests' ? 'Tests' : 'Vacances'), from: data.from, to: data.to })) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
    };
    const remove = one('[data-plan-remove]', dialog);
    if (remove) remove.onclick = () => removePlanRow(`plan_mrk_${marker.id}`, marker.title);
  }

  // ——— Semaines types ———
  const refOptions = (item) => { const current = `${item.ref}:${item.offset}`; const list = [...[-6, -5, -4, -3, -2, -1].map((value) => [`match:${value}`, `J${value} (avant match)`]), ...[1, 2, 3].map((value) => [`match:${value}`, `J+${value} (après match)`]), ...['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map((name, index) => [`day:${index}`, name])]; return list.map(([value, label]) => `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`).join(''); };
  const refLabel = (item) => (item.ref === 'match' ? `J${item.offset > 0 ? '+' : ''}${item.offset}` : ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'][item.offset]);
  const weekQuality = (key) => ({ main: 'Qualité principale du bloc', second: 'Qualité secondaire du bloc' }[key] || qualityName(key));
  function renderPlanWeeks() {
    return `<div class="pp-head"><div><h2>Semaines types</h2><p>Les séances se placent par rapport au match (J-3, J+2…) ou à un jour fixe. Pour les utiliser : ouvre un bloc, puis « Remplir avec des semaines types ».</p></div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="week-new" data-w>+ Nouvelle semaine type</button></div></div><div class="pp-weeks">${planWeeks().map((week) => `<article class="pp-week"><header><strong>${html(week.title)}</strong><span>${fr(week.sessions.reduce((sum, item) => sum + item.duration * item.rpe, 0), 0)} UA hors match</span></header><div class="pp-list">${week.sessions.map((item) => `<div class="pp-line" style="--c:${planColor(qualityColor(item.quality))}"><strong>${refLabel(item)}</strong><span>${html(item.title)}</span><small>${item.duration} min · RPE ${item.rpe} · ${html(weekQuality(item.quality))}</small></div>`).join('')}</div><button type="button" class="pp-btn" data-prep="week-edit" data-id="${html(week.id)}" data-w>Modifier</button></article>`).join('')}</div>`;
  }
  function openWeekDialog(week) {
    const rows = (week?.sessions || [planRef('Séance', 'match', -3, 90, 6, 'main')]).map((item) => ({ ...item }));
    const dialog = openDialog('<form id="plan-week"></form>');
    dialog.classList.add('pp-wide');
    const form = one('#plan-week', dialog);
    let title = week?.title || '';
    const draw = () => {
      form.innerHTML = `<h2>${week ? 'Modifier la semaine type' : 'Nouvelle semaine type'}</h2><label class="secure-field">Nom<input name="title" required maxlength="40" value="${html(title)}"></label><div class="pp-rows">${rows.map((item, index) => `<div class="pp-row" data-index="${index}"><label>Séance<input data-f="title" required maxlength="60" value="${html(item.title)}"></label><label>Quand<select data-f="when">${refOptions(item)}</select></label><label>Minutes<input data-f="duration" type="number" min="10" max="240" required value="${item.duration}"></label><label>RPE<select data-f="rpe">${rpeOptions(item.rpe)}</select></label><label>Qualité<select data-f="quality">${qualityOptions(item.quality, `<option value="main" ${item.quality === 'main' ? 'selected' : ''}>Principale du bloc</option><option value="second" ${item.quality === 'second' ? 'selected' : ''}>Secondaire du bloc</option>`)}</select></label><button type="button" data-remove="${index}" aria-label="Retirer cette séance">×</button></div>`).join('')}</div><button class="btn button-secondary" type="button" data-add>+ Ajouter une séance</button><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${week ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div>`;
    };
    draw();
    form.addEventListener('input', (event) => {
      if (event.target.name === 'title') { title = event.target.value; return; }
      const item = rows[event.target.closest('[data-index]')?.dataset.index];
      const field = event.target.dataset.f;
      if (!item || !field) return;
      if (field === 'when') { const [ref, offset] = event.target.value.split(':'); Object.assign(item, { ref, offset: Number(offset) }); }
      else item[field] = ['duration', 'rpe'].includes(field) ? Number(event.target.value) : event.target.value;
    });
    form.addEventListener('click', async (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if ('add' in button.dataset) { rows.push(planRef('Séance', 'match', -2, 75, 6, 'main')); draw(); }
      else if (button.dataset.remove) { rows.splice(Number(button.dataset.remove), 1); draw(); }
      else if ('planRemove' in button.dataset) {
        const base = PLAN_DEFAULT_WEEKS.some((item) => item.id === week.id);
        if (!(base ? await savePlanRow(`plan_wk_${week.id}`, { ...week, deleted: true }) : await deletePlanRow(`plan_wk_${week.id}`))) { planError(dialog, PLAN_SAVE_ERROR); return; }
        dialog.close();
        renderAdmin();
      }
    });
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!rows.length) { planError(dialog, 'Ajoute au moins une séance.'); return; }
      if (!await savePlanRow(`plan_wk_${week?.id || planId()}`, { title: title.trim() || 'Semaine type', sessions: rows })) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
      toast('Semaine type enregistrée.');
    };
  }
  // Remplissage d’un bloc : une semaine type par semaine, aperçu modifiable, puis séances « prévues ».
  function openFillDialog(bloc) {
    const weeks = planWeeks();
    if (!weeks.length) { toast('Crée d’abord une semaine type.'); return; }
    const usual = usualTraining(admin.sessions);
    const templates = planTemplates().filter((item) => item.kind === 'session');
    const trainings = planTrainings();
    const matchDays = [...planMatchDays()].sort();
    const holidays = planMarkers().filter((item) => item.type === 'vacances');
    const pick = (index) => {
      const monday = shiftDays(mondayOf(bloc.from), index * 7);
      const games = matchDays.filter((date) => mondayOf(date) === monday).length;
      const wanted = games > 1 ? 'w2' : games === 0 && matchDays.some((date) => date > monday) ? 'w3' : 'w1';
      return weeks.find((week) => week.id === wanted)?.id || weeks[0].id;
    };
    const chosen = Array.from({ length: bloc.weeks }, (_, index) => pick(index));
    let snap = usual.days.length > 0;
    let rows = [];
    const build = () => {
      rows = blocFactors(bloc).flatMap((factor, index) => {
        const monday = shiftDays(mondayOf(bloc.from), index * 7);
        const week = weeks.find((item) => item.id === chosen[index]);
        const games = matchDays.filter((date) => mondayOf(date) === monday);
        const dates = placeWeek(week.sessions, { monday, match: games.at(-1) || '', previous: matchDays.filter((date) => date < monday && dayDiff(date, monday) <= 7).at(-1) || '', matchDays: games, usualDays: snap ? usual.days : [] });
        return week.sessions.map((item, position) => {
          const quality = item.quality === 'main' ? bloc.quality || '' : item.quality === 'second' ? bloc.secondary[0] || bloc.quality || '' : item.quality;
          const date = dates[position];
          const holiday = holidays.find((entry) => entry.from <= date && entry.to >= date);
          const busy = trainings.find((entry) => entry.date === date) || games.includes(date);
          return { week: index, title: item.title, date, start: item.start || usual.start || '', duration: Math.max(20, Math.min(180, Math.round((item.duration * factor.duration) / 5) * 5)), rpe: Math.max(2, item.rpe + factor.rpe), quality, parts: templates.find((entry) => nameKey(entry.title) === nameKey(item.title))?.parts || [], sheet: templates.find((entry) => nameKey(entry.title) === nameKey(item.title))?.sheet, on: !holiday && !busy && date >= todayKey(), why: holiday ? holiday.title : busy ? 'jour déjà pris' : date < todayKey() ? 'date passée' : '' };
        });
      });
    };
    const dialog = openDialog('<form id="plan-fill"></form>');
    dialog.classList.add('pp-wide');
    const form = one('#plan-fill', dialog);
    const summary = () => {
      const active = rows.filter((row) => row.on);
      const button = one('button[type="submit"]', form);
      button.textContent = `Ajouter ${plural(active.length, 'séance')}`;
      button.disabled = !active.length;
      const games = new Set(matchDays);
      const others = trainings.filter((item) => item.date >= shiftDays(bloc.from, -28) && item.date <= bloc.to);
      const monday = mondayOf(bloc.from);
      const list = Array.from({ length: bloc.weeks + 4 }, (_, index) => shiftDays(monday, (index - 4) * 7)).map((key) => ({ monday: key, load: [...others, ...active].filter((item) => mondayOf(item.date) === key).reduce((sum, item) => sum + item.duration * item.rpe, 0) + [...games].filter((date) => mondayOf(date) === key).length * 80 * PLAN_MATCH_RPE }));
      const alerts = planAlerts(list, [...others, ...active, ...[...games].map((date) => ({ date, rpe: PLAN_MATCH_RPE }))]).filter((item) => item.date >= monday && item.date <= bloc.to);
      one('#fill-alerts', form).innerHTML = alertList(alerts).replace('sur les prochaines semaines', 'avec ce programme');
    };
    const draw = () => {
      form.innerHTML = `<h2>Remplir « ${html(bloc.title)} »</h2><p>Les séances seront visibles du staff seulement, jusqu’à leur publication.</p><div class="pp-picks">${chosen.map((id, index) => `<label>Semaine ${index + 1}<select data-week="${index}">${weeks.map((week) => `<option value="${html(week.id)}" ${week.id === id ? 'selected' : ''}>${html(week.title)}</option>`).join('')}</select></label>`).join('')}</div>${usual.days.length ? `<label class="secure-check"><input type="checkbox" data-snap ${snap ? 'checked' : ''}> Caler sur vos jours habituels (${usual.days.map((day) => ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][day]).join(', ')})</label>` : ''}<div class="pp-rows">${rows.map((row, index) => `${index === 0 || rows[index - 1].week !== row.week ? `<h3>Semaine ${row.week + 1}</h3>` : ''}<div class="pp-row is-fill" data-index="${index}"><label class="pp-on"><input type="checkbox" data-f="on" ${row.on ? 'checked' : ''} aria-label="Garder ${html(row.title)}"></label><label>Séance${row.why ? ` · ${html(row.why)}` : ''}<input data-f="title" maxlength="80" value="${html(row.title)}"></label><label>Date<input data-f="date" type="date" value="${row.date}"></label><label>Heure<input data-f="start" type="time" value="${html(row.start)}"></label><label>Minutes<input data-f="duration" type="number" min="10" max="240" value="${row.duration}"></label><label>RPE<select data-f="rpe">${rpeOptions(row.rpe)}</select></label></div>`).join('')}</div><div id="fill-alerts"></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Ajouter</button></div>`;
      summary();
    };
    build();
    draw();
    form.addEventListener('change', (event) => {
      const { target } = event;
      if (target.dataset.week) { chosen[Number(target.dataset.week)] = target.value; build(); draw(); return; }
      if ('snap' in target.dataset) { snap = target.checked; build(); draw(); return; }
      const row = rows[target.closest('[data-index]')?.dataset.index];
      const field = target.dataset.f;
      if (!row || !field) return;
      row[field] = field === 'on' ? target.checked : ['duration', 'rpe'].includes(field) ? Number(target.value) : target.value;
      summary();
    });
    form.onsubmit = async (event) => {
      event.preventDefault();
      const active = rows.filter((row) => row.on);
      if (active.some((row) => !row.date || !row.title.trim() || !(row.duration >= 10))) { planError(dialog, 'Chaque séance a besoin d’un nom, d’une date et d’une durée.'); return; }
      const list = active.map((row) => ({ key: `plan_evt_${planId()}`, value: { kind: 'draft', title: row.title.trim(), date: row.date, start: row.start || null, duration: row.duration, rpe: row.rpe, quality: row.quality, parts: row.parts, sheet: row.sheet, bloc: bloc.id, color: qualityColor(row.quality) } }));
      if (!await savePlanRows(list)) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      showPlanUndo(`${plural(list.length, 'séance')} ajoutée${list.length > 1 ? 's' : ''} au bloc.`, async () => { if (await deletePlanRows(list.map((row) => row.key))) renderAdmin(); else toast('Annulation impossible.'); });
      renderAdmin();
    };
  }
  async function savePlanRows(list) {
    const now = new Date().toISOString();
    const { error } = await client.from('app_settings').upsert(list.map((row) => ({ ...row, updated_at: now })));
    if (error) return false;
    const keys = new Set(list.map((row) => row.key));
    admin.planRows = [...(admin.planRows || []).filter((row) => !keys.has(row.key)), ...list];
    return true;
  }
  async function deletePlanRows(keys) {
    const { error } = await client.from('app_settings').delete().in('key', keys);
    if (error) return false;
    admin.planRows = (admin.planRows || []).filter((row) => !keys.includes(row.key));
    return true;
  }
  // Publication : la séance prévue devient une vraie séance (questionnaires, présences), puis le brouillon est retiré.
  async function publishDraft(item) {
    const { data, error } = await client.functions.invoke('create-session-links', { body: { title: item.title, sessionDate: item.date, sessionType: 'training', durationMinutes: item.duration } });
    const id = data?.session?.id;
    if (error || !id) return false;
    // Le contenu est copié sur la séance, puis la séance prévue est retirée pour ne pas être publiée deux fois.
    const plan = [`plan_s_${planKey(id)}`, { rpe: item.rpe, quality: item.quality, parts: item.parts, sheet: item.sheet }];
    let complete = await savePlanRow(...plan) || await savePlanRow(...plan);
    const color = paintOf('draft', item.id, '');
    if (color && await savePlanRow(paintKey('session', id), { color })) await deletePlanRow(paintKey('draft', item.id));
    if (!await deletePlanRow(`plan_evt_${item.id}`)) complete = false;
    const start = timeToMinutes(item.start);
    if (start !== null && admin.portalSchemaReady && (await client.from('sessions').update({ start_time: minutesToTime(start), end_time: minutesToTime(Math.min(1439, start + item.duration)) }).eq('id', id)).error) complete = false;
    await markInjuredInSession(id);
    return complete ? 'ok' : 'partial';
  }
  function publishDrafts(list) {
    if (!list.length) return;
    planConfirm(`Publier ${plural(list.length, 'séance')} ?`, `${list.map((item) => `${shortDay(item.date)} : ${item.title}`).join(' ; ')}. Les joueurs les verront dans leur espace et pourront répondre aux questionnaires. Aucune notification n’est envoyée maintenant ; les rappels habituels partiront le jour de la séance.`, 'Publier', async () => {
      let done = 0;
      let partial = 0;
      for (const item of list) {
        toast(`Publication ${done + 1} sur ${list.length}…`, 15000);
        let result = false;
        try { result = await publishDraft(item); } catch { result = false; }
        if (!result) break;
        done += 1;
        if (result === 'partial') partial += 1;
      }
      if (done) try { await loadAdmin(); } catch { /* affichage actualisé au prochain chargement */ }
      renderAdmin();
      toast(done === list.length ? `${plural(done, 'séance')} publiée${done > 1 ? 's' : ''}.${partial ? ' Vérifie les horaires et le contenu : un enregistrement a échoué.' : ''}` : `${done} sur ${list.length} publiée${done > 1 ? 's' : ''}. Les autres restent à publier : vérifie ta connexion et réessaie.`, 6000);
    });
  }
  function openDraftDialog(item, preset = {}) {
    const source = item || preset;
    const dialog = openDialog(`<form id="plan-draft"><h2>${item ? 'Modifier la séance prévue' : 'Séance prévue'}</h2><p>Visible par le staff uniquement, jusqu’à sa publication.</p><label class="secure-field">Nom<input name="title" required maxlength="80" value="${html(source.title || '')}"></label><div class="measure-fields"><label class="secure-field">Date<input type="date" name="date" required value="${html(source.date || planState.date)}"></label><label class="secure-field">Heure<input type="time" name="start" value="${html(source.start || '')}"></label><label class="secure-field">Durée (minutes)<input type="number" name="duration" min="10" max="240" required value="${html(source.duration || 90)}"></label><label class="secure-field">Intensité prévue (RPE)<select name="rpe">${rpeOptions(source.rpe || PLAN_DEFAULT_RPE)}</select></label><label class="secure-field">Qualité<select name="quality">${qualityOptions(source.quality || 'technique')}</select></label></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#plan-draft', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      if (!data.title.trim()) { planError(dialog, 'Donne un nom.'); return; }
      if (!await savePlanRow(`plan_evt_${item?.id || planId()}`, { kind: 'draft', title: data.title.trim(), date: data.date, start: data.start || null, duration: Number(data.duration), rpe: Number(data.rpe), quality: data.quality, color: qualityColor(data.quality), parts: source.parts || [], sheet: source.sheet, bloc: source.bloc || '' })) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
      toast('Séance prévue enregistrée.');
    };
  }
  // Modèles de bloc : séances rangées par semaine et jour, réutilisables à une autre date.
  function saveBlocModel(bloc) {
    const list = planTrainings().filter((item) => item.date >= bloc.from && item.date <= bloc.to);
    if (!list.length) { toast('Ce bloc n’a encore aucune séance.'); return; }
    const first = mondayOf(bloc.from);
    planConfirm('Enregistrer comme modèle ?', `« ${bloc.title} » : ${plural(bloc.weeks, 'semaine')} et ${plural(list.length, 'séance')}, avec leur contenu.`, 'Enregistrer', async () => {
      const value = { title: bloc.title, quality: bloc.quality || '', secondary: bloc.secondary, weeks: bloc.weeks, target: bloc.target || 0, progress: bloc.progress || 0, deload: !!bloc.deload, notes: bloc.notes || '', sessions: list.map((item) => ({ day: dayDiff(first, item.date), title: item.title, start: item.start || null, duration: item.duration, rpe: item.rpe, quality: item.quality, parts: item.parts, sheet: item.sheet })) };
      toast(await savePlanRow(`plan_bt_${planId()}`, value) ? 'Modèle de bloc enregistré.' : PLAN_SAVE_ERROR);
      renderAdmin();
    });
  }
  function useBlocModel(model) {
    const dialog = openDialog(`<form id="plan-model"><h2>Utiliser « ${html(model.title)} »</h2><p>${plural(model.weeks, 'semaine')} et ${plural(model.sessions.length, 'séance')}, visibles du staff seulement jusqu’à leur publication.</p><label class="secure-field">Première semaine (date)<input type="date" name="from" required value="${mondayOf(shiftDays(todayKey(), 7))}"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Créer le bloc</button></div></form>`);
    one('#plan-model', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const start = mondayOf(event.currentTarget.elements.from.value);
      const id = planId();
      const { sessions, id: _, ...rest } = model;
      const list = [{ key: `plan_cyc_${id}`, value: { ...rest, color: qualityColor(model.quality), from: start, to: shiftDays(start, model.weeks * 7 - 1), review: '' } }, ...sessions.map(({ day, ...item }) => ({ key: `plan_evt_${planId()}`, value: { ...item, kind: 'draft', date: shiftDays(start, day), bloc: id, color: qualityColor(item.quality) } }))];
      if (!await savePlanRows(list)) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      planState.bloc = id;
      renderAdmin();
      toast('Bloc créé : vérifie les dates par rapport aux matchs.');
    };
  }

  // ——— Exercices ———
  const exoPhase = (item) => item.phase || PLAN_PHASE_OF[item.quality] || 'game';
  const schemaSrc = (image) => { const own = /^img:([a-z0-9]{1,30})$/.exec(image || ''); return own ? `data-img="${own[1]}" ${planImages.has(own[1]) ? `src="${planImages.get(own[1])}"` : ''}` : `src="${EXO_IMAGES}${html(image)}.jpg"`; };
  const exoImage = (item, extra = '') => (/^(img:)?[a-z0-9-]{1,30}$/.test(item.image || '') ? `<button type="button" class="pp-schema ${extra}" data-prep="schema" data-title="${html(item.title)}" aria-label="Agrandir le schéma"><img ${schemaSrc(item.image)} alt="Schéma : ${html(item.title)}" ${extra === 'is-sheet' ? '' : 'loading="lazy"'}></button>` : '');
  // Ce qu’une séance garde d’un exercice de la bibliothèque.
  const exoPart = ({ title, sets, reps, rest, minutes, notes, equipment, video, quality, image, prog, tests, objective, goal, behaviors, variables, criteria, space, group }) => ({ objective, goal, behaviors, variables, criteria, space, group, sequence: undefined, title, sets, reps, rest, minutes, notes, equipment, video, quality, image, prog: prog ? { ...prog } : undefined, tests: tests ? [...tests] : undefined, load: undefined });
  const exoMatches = () => { const q = searchKey(planState.exoQ); return planExos().filter((item) => (!planState.exoQuality || item.quality === planState.exoQuality) && (!planState.exoPhase || exoPhase(item) === planState.exoPhase) && (!q || searchKey(`${item.title} ${item.equipment} ${item.notes} ${item.objective || ''}`).includes(q))); };
  const exoDose = (item) => [item.sets && item.reps ? `${item.sets} × ${item.reps}` : item.reps || '', item.rest ? `récup. ${item.rest}` : '', item.minutes ? `${item.minutes} min` : ''].filter(Boolean).join(' · ');
  const exoFilters = () => `<div class="pp-filters"><input type="search" data-exo-q placeholder="Rechercher un exercice" aria-label="Rechercher un exercice" value="${html(planState.exoQ)}"><select data-exo-quality aria-label="Qualité travaillée"><option value="">Toutes les qualités</option>${qualityOptions(planState.exoQuality)}</select><select data-exo-phase aria-label="Moment de la séance"><option value="">Toute la séance</option>${PLAN_PHASES.map(([key, label]) => `<option value="${key}" ${key === planState.exoPhase ? 'selected' : ''}>${label}</option>`).join('')}</select></div>`;
  const safeVideo = (url) => (/^https:\/\//i.test(url || '') ? url : '');
  function renderPlanExos() {
    const list = exoMatches();
    return `<div class="pp-head"><div><h2>Exercices</h2><p>${plural(list.length, 'exercice')}. Tes ateliers de la saison y sont, avec leurs schémas. Modifie-les et ajoute les tiens.</p></div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="exo-new" data-w>+ Nouvel exercice</button></div></div>${exoFilters()}<div class="pp-exos">${list.map((item) => `<article class="pp-exo">${exoImage(item)}<header><strong>${html(item.title)}</strong>${planTag(item.quality)}</header><p class="pp-dose">${html(exoDose(item))}</p>${item.notes ? `<p class="pp-notes">${html(item.notes)}</p>` : ''}${[['goal', 'But'], ['behaviors', 'Attendu'], ['variables', 'Variables'], ['criteria', 'Réussite']].filter(([key]) => item[key]).map(([key, label]) => `<p class="pp-notes"><strong>${label} :</strong> ${html(item[key])}</p>`).join('')}${item.equipment ? `<p class="pp-soft">Matériel : ${html(item.equipment)}</p>` : ''}<div class="pp-actions">${safeVideo(item.video) ? `<a class="pp-btn" href="${html(item.video)}" target="_blank" rel="noopener noreferrer">Voir la vidéo</a>` : ''}<button type="button" class="pp-btn" data-prep="exo-edit" data-id="${html(item.id)}" data-w>Modifier</button><button type="button" class="pp-btn" data-prep="exo-schema" data-id="${html(item.id)}" data-w>Schéma</button></div></article>`).join('') || '<p class="pl-empty">Aucun exercice trouvé.</p>'}</div>`;
  }
  function openExoDialog(item) {
    const dialog = openDialog(`<form id="plan-exo"><h2>${item ? 'Modifier l’exercice' : 'Nouvel exercice'}</h2><label class="secure-field">Nom<input name="title" required maxlength="80" value="${html(item?.title || '')}"></label><div class="measure-fields"><label class="secure-field">Qualité travaillée<select name="quality">${qualityOptions(item?.quality || planState.exoQuality || 'force')}</select></label><label class="secure-field">Moment de la séance<select name="phase">${PLAN_PHASES.map(([key, label]) => `<option value="${key}" ${key === (item ? exoPhase(item) : planState.exoPhase || 'strength') ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="secure-field">Durée totale (minutes)<input type="number" name="minutes" min="1" max="120" required value="${html(item?.minutes || 8)}"></label><label class="secure-field">Séries<input type="number" name="sets" min="1" max="30" value="${html(item?.sets || '')}"></label><label class="secure-field">Répétitions ou durée<input name="reps" maxlength="40" value="${html(item?.reps || '')}" placeholder="Ex. 8 par jambe"></label><label class="secure-field">Récupération<input name="rest" maxlength="40" value="${html(item?.rest || '')}" placeholder="Ex. 60 s"></label><label class="secure-field">Matériel<input name="equipment" maxlength="120" value="${html(item?.equipment || '')}"></label></div><label class="secure-field">Consignes<textarea name="notes" rows="3" maxlength="1000">${html(item?.notes || '')}</textarea></label><label class="secure-field">Lien vidéo (https)<input name="video" type="url" maxlength="400" value="${html(item?.video || '')}" placeholder="https://…"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${item ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#plan-exo', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
      if (!data.title) { planError(dialog, 'Donne un nom.'); return; }
      if (data.video && !safeVideo(data.video)) { planError(dialog, 'Le lien vidéo doit commencer par https://'); return; }
      if (!await savePlanRow(`plan_exo_${item?.id || planId()}`, { ...(item?.image ? { image: item.image } : {}), ...(item?.prog ? { prog: item.prog } : {}), ...(item?.tests ? { tests: item.tests } : {}), ...data, minutes: Number(data.minutes), sets: Number(data.sets) || null })) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
      toast('Exercice enregistré.');
    };
    const remove = one('[data-plan-remove]', dialog);
    if (remove) remove.onclick = async () => {
      const base = PLAN_DEFAULT_EXOS.some((entry) => entry.id === item.id);
      if (!(base ? await savePlanRow(`plan_exo_${item.id}`, { ...item, deleted: true }) : await deletePlanRow(`plan_exo_${item.id}`))) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
      toast('Exercice supprimé. Les séances qui l’utilisent le gardent.');
    };
  }

  // ——— Constructeur de séance ———
  const findTraining = (kind, id) => planTrainings().find((item) => item.kind === kind && item.id === id);
  function openBuilder(item) {
    // Numéro proposé : celui de la dernière fiche avant cette date, plus un.
    const last = planTrainings().filter((entry) => entry.date < item.date && Number(entry.sheet?.number)).at(-1);
    planState.build = { kind: item.kind, id: item.id, title: item.title, date: item.date, start: item.start, duration: item.duration, rpe: item.rpe, quality: item.quality, parts: orderedParts(item).map((part) => ({ ...part })), sheet: item.sheet ? { ...item.sheet } : last ? { number: String(Number(last.sheet.number) + 1) } : {}, dirty: false, back: planState.module };
    planState.scroll = null;
    renderAdmin();
  }
  // ——— Fiche de séance (même présentation que la fiche Excel du club) ———
  // Le même modèle sert à l’écran (toutes les cases modifiables) et à la fiche terrain (lecture, impression).
  const FICHE_HEAD = [['number', 'N° de séance', 10], ['phase', 'Phase de jeu', 160], ['category', 'Catégorie', 30], ['principle', 'Principe de jeu', 240], ['date', 'Date'], ['physical', 'Travail physique', 160]];
  const dots = (colors, draw) => colors.map((color, index) => draw(color, index)).join('');
  const FICHE_GEAR = [
    ['players', 'Joueurs', dots(['#0070c0', '#ff0000', '#ffff00', '#00b050'], (color, index) => `<circle cx="${9 + index * 14}" cy="12" r="5.5" fill="${color}" stroke="#222"/>`), 60],
    ['keepers', 'Gardien', '<circle cx="12" cy="12" r="6" fill="#fff" stroke="#222"/>', 24],
    ['balls', 'Ballon', '<circle cx="12" cy="12" r="6" fill="#fff" stroke="#222"/><path d="M12 9l3 2-1 3.4h-4L9 11z" fill="#222"/>', 24],
    ['goals', 'Buts', '<path d="M6 19V5h36v14" fill="#fff" stroke="#222" stroke-width="1.6"/>', 48],
    ['poles', 'Jalons', dots(['#ffc000', '#ff0000', '#222'], (color, index) => `<path d="M${10 + index * 16} 3v16" stroke="${color}" stroke-width="2.4"/><ellipse cx="${10 + index * 16}" cy="20" rx="5" ry="2" fill="${color}"/>`), 52],
    ['cones', 'Cônes', dots(['#ed7d31', '#ff0000', '#222'], (color, index) => `<path d="M${10 + index * 16} 5l5 14h-10z" fill="${color}"/>`), 52],
    ['hoops', 'Cerceaux', dots(['#ffc000', '#ff0000', '#222'], (color, index) => `<ellipse cx="${10 + index * 16}" cy="12" rx="6.5" ry="5.5" fill="none" stroke="${color}" stroke-width="2"/>`), 52],
    ['cups', 'Coupelles', dots(['#ffc000', '#ff0000', '#222'], (color, index) => `<ellipse cx="${10 + index * 16}" cy="13" rx="5.5" ry="3.2" fill="${color}"/>`), 52],
    ['other', 'Autres', '<path d="M4 18V8h16v10" fill="none" stroke="#ff0000" stroke-width="2"/><path d="M28 7h20v11H28zM33 7v11M38 7v11M43 7v11" fill="#fff" stroke="#222"/>', 52],
  ];
  const FICHE_ARROWS = [['Déplacement', '<path d="M3 12h38" stroke="#222" stroke-width="1.6" stroke-dasharray="4 3"/><path d="M41 8l7 4-7 4z" fill="#222"/>'], ['Conduite', '<path d="M3 12q5-9 10 0t10 0 10 0 8 0" fill="none" stroke="#222" stroke-width="1.6"/><path d="M41 8l7 4-7 4z" fill="#222"/>'], ['Passe / tir', '<path d="M3 12h38" stroke="#222" stroke-width="1.6"/><path d="M41 8l7 4-7 4z" fill="#222"/>']];
  const ficheIcon = (content, width = 52) => `<svg viewBox="0 0 ${width} 24" width="${width}" height="24" aria-hidden="true">${content}</svg>`;
  const phaseLabel = (key) => PLAN_PHASES.find(([value]) => value === key)?.[1] || '';
  const ficheSequence = (part) => part.sequence ?? (part.sets && part.reps ? `${part.sets} × ${part.reps}` : phaseLabel(part.phase));
  const ficheSheet = (item) => ({ category: 'U14R1', physical: item.quality ? qualityName(item.quality) : '', ...item.sheet });
  // Avant la fiche, les exercices étaient rangés par moment de la séance : on garde cet ordre pour les anciennes séances.
  const phaseOrder = (part) => PLAN_PHASES.findIndex(([key]) => key === part.phase);
  const orderedParts = (item) => (item.sheet ? item.parts || [] : [...(item.parts || [])].sort((a, b) => phaseOrder(a) - phaseOrder(b)));
  function ficheHead(item, edit) {
    const sheet = ficheSheet(item);
    const cells = FICHE_HEAD.map(([key, label, max]) => `<label class="fx-h is-${key}"><span>${label}</span>${key === 'date' ? (edit ? `<input type="date" data-sheet-date value="${html(item.date)}">` : `<b>${html(planDay(item.date, { day: '2-digit', month: '2-digit', year: 'numeric' }))}</b>`) : edit && key === 'principle' ? `<textarea data-sheet="principle" rows="1" maxlength="240">${html(sheet.principle ?? '')}</textarea>` : edit ? `<input data-sheet="${key}" maxlength="${max}" value="${html(sheet[key] ?? '')}">` : `<b>${html(sheet[key] ?? '')}</b>`}</label>`).join('');
    const gear = FICHE_GEAR.map(([key, label, drawing, width]) => `<label>${ficheIcon(drawing, width)}<span>${label}</span>${edit ? `<input data-sheet="g_${key}" maxlength="40" value="${html(sheet[`g_${key}`] ?? '')}" placeholder="–">` : `<b>${html(sheet[`g_${key}`] ?? '')}</b>`}</label>`).join('');
    return `<header class="fx-head"><img class="fx-logo" src="${new URL('../../icon-192.png', EXO_IMAGES).href}" alt="Lyon-La Duchère">${cells}</header><div class="fx-gear">${gear}${FICHE_ARROWS.map(([label, drawing]) => `<div>${ficheIcon(drawing)}<span>${label}</span></div>`).join('')}</div>`;
  }
  function ficheBlock(part, index, edit) {
    const area = (key, label, rows, extra = '') => `<div class="fx-cell ${extra}"><h4>${label}</h4>${key === 'objective' ? (edit ? `<textarea class="fx-title" data-part="${index}" data-f="title" rows="1" maxlength="80" placeholder="Nom de l’exercice" aria-label="Nom de l’exercice">${html(part.title || '')}</textarea>` : `<strong class="fx-title">${html(part.title || '')}</strong>`) : ''}${edit ? `<textarea data-part="${index}" data-f="${key}" rows="${rows}" maxlength="1500" aria-label="${label}">${html(part[key] || '')}</textarea>` : `<div class="fx-text">${html(part[key] || '')}</div>`}</div>`;
    const small = (key, label, value, extra = '') => `<label class="fx-small"><span>${label}</span>${edit ? `<input data-part="${index}" data-f="${key}" value="${html(value ?? '')}" ${extra || 'maxlength="60"'}>` : `<b>${html(value ?? '')}${key === 'minutes' && value ? '’' : ''}</b>`}</label>`;
    return `<div class="fx-grid"><div class="fx-org" aria-hidden="true"><span>Organisation</span></div><div class="fx-col">${area('objective', 'Objectif', 2)}${area('goal', 'But(s)', 2)}${area('notes', 'Consignes', 5, 'is-grow')}</div><div class="fx-col">${area('behaviors', 'Comportements attendus', 4, 'is-grow')}${area('variables', 'Variables', 2)}${area('criteria', 'Critères de réussite', 2)}</div><div class="fx-col is-draw"><div class="fx-smalls">${small('space', 'Surface', part.space)}${small('minutes', 'Durée', part.minutes, 'type="number" min="0" max="180" inputmode="numeric" title="En minutes"')}${small('sequence', 'Séquence', ficheSequence(part))}${small('group', 'Effectif', part.group ?? 'Global')}</div><div class="fx-field">${exoImage(part, 'is-sheet')}${edit ? `<button type="button" class="pp-btn" data-prep="part-schema" data-id="${index}">${part.image ? 'Changer le schéma' : '+ Schéma'}</button>` : ''}</div></div></div>`;
  }
  // Séances où reprendre des exercices : celles de l’appli, les modèles, puis les fiches Excel de la saison.
  function planSources() {
    const { build } = planState;
    const exos = new Map([...CLUB_EXOS, ...planExos()].map((item) => [item.id, item]));
    return [
      ...planTrainings().filter((item) => item.parts.length && !(item.kind === build?.kind && item.id === build?.id)).reverse().map((item) => ({ key: `${item.kind}|${item.id}`, title: item.title, detail: shortDay(item.date), parts: orderedParts(item), sheet: item.sheet })),
      ...planTemplates().filter((item) => item.parts?.length).map((item) => ({ key: `tpl|${item.id}`, title: item.title, detail: 'Modèle', parts: orderedParts(item), sheet: item.sheet })),
      ...CLUB_SESSIONS.map(([number, date, phase, principle, physical, ids]) => ({ key: `club|${number}`, title: `Séance ${number}`, detail: [date ? shortDay(date) : '', physical].filter(Boolean).join(' · '), parts: ids.map((id) => exos.get(id)).filter(Boolean).map((item) => ({ ...exoPart(item), phase: exoPhase(item) })), sheet: { phase: CLUB_PHASES[phase] || '', principle: CLUB_PRINCIPLES[principle] || '', physical } })).reverse(),
    ];
  }
  const copyPart = (part) => JSON.parse(JSON.stringify(part));
  function renderSources() {
    const q = searchKey(planState.exoQ);
    const list = planSources().filter((item) => !q || searchKey(`${item.title} ${item.detail} ${item.sheet?.principle || ''} ${item.parts.map((part) => part.title).join(' ')}`).includes(q));
    return `<div class="pp-filters"><input type="search" data-exo-q placeholder="Rechercher une séance" aria-label="Rechercher une séance" value="${html(planState.exoQ)}"></div><div class="pp-pick is-sessions">${list.map((item) => `<details><summary><strong>${html(item.title)}</strong><small>${html([item.detail, plural(item.parts.length, 'exercice')].filter(Boolean).join(' · '))}</small></summary>${item.parts.map((part, index) => `<button type="button" data-prep="src-add" data-id="${html(item.key)}" data-n="${index}"><strong>${html(part.title || 'Sans nom')}</strong><small>${part.minutes ? `${part.minutes} min` : phaseLabel(part.phase)}</small></button>`).join('')}<button type="button" class="is-all" data-prep="src-all" data-id="${html(item.key)}">Reprendre toute la séance</button></details>`).join('') || '<p class="pl-empty">Aucune séance trouvée.</p>'}</div>`;
  }
  const openParts = new WeakSet();
  document.addEventListener('toggle', (event) => {
    const box = event.target;
    if (!box.matches?.('.fx-more') || !planState.build) return;
    const part = planState.build.parts[Number(box.dataset.index)];
    if (part) openParts[box.open ? 'add' : 'delete'](part);
  }, true);
  // Les cases s’agrandissent avec le texte.
  const fitCell = (cell) => { cell.style.height = 'auto'; cell.style.height = `${cell.scrollHeight + 2}px`; };
  function renderBuilder() {
    const { build } = planState;
    const live = findTraining(build.kind, build.id);
    if (live) Object.assign(build, { date: live.date, start: live.start, duration: live.duration });
    const total = minutesOf(build.parts);
    const field = (index, key, label, extra = '') => `<label>${label}<input data-part="${index}" data-f="${key}" value="${html(build.parts[index][key] ?? '')}" ${extra}></label>`;
    const select = (index, key, label, options) => `<label>${label}<select data-part="${index}" data-f="${key}">${options}</select></label>`;
    const blocks = build.parts.map((part, index) => `<article class="pp-part fx ${index && part.linked ? 'is-linked' : ''}"><div class="pp-part-head"><strong>Exercice ${index + 1}</strong><span>${part.prog || part.tests ? '' : `<button type="button" class="is-text" data-prep="part-replace" data-id="${index}">Remplacer</button>`}<button type="button" data-prep="part-up" data-id="${index}" aria-label="Monter" ${index ? '' : 'disabled'}>↑</button><button type="button" data-prep="part-down" data-id="${index}" aria-label="Descendre" ${index < build.parts.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="is-text" data-prep="part-remove" data-id="${index}">Retirer</button></span></div>${ficheBlock(part, index, true)}${part.tests ? `<div class="pp-tests"><p>${html(part.tests.map((key) => metricName(metricInfo(key))).join(', '))}</p><div class="pp-actions"><button type="button" class="pp-btn" data-prep="part-tests" data-id="${index}">Choisir les tests</button><button type="button" class="pp-btn is-main" data-prep="part-results" data-w>Saisir les résultats</button></div></div>` : ''}${part.prog ? `<p class="pp-soft">Groupes : ${html(progSummary(part.prog))}</p>` : ''}${part.load ? `<div class="pp-soft">${loadSheet(part)}</div>` : ''}<details class="fx-more" data-index="${index}" ${openParts.has(part) ? 'open' : ''}><summary>Réglages : séries, récupération, dose</summary><div class="pp-part-fields">${field(index, 'sets', 'Séries', 'type="number" min="0" max="50"')}${field(index, 'reps', 'Répétitions', 'maxlength="40"')}${field(index, 'rest', 'Récupération', 'maxlength="40"')}${field(index, 'equipment', 'Matériel', 'maxlength="160"')}${select(index, 'phase', 'Moment', PLAN_PHASES.map(([value, name]) => `<option value="${value}" ${value === part.phase ? 'selected' : ''}>${name}</option>`).join(''))}${part.prog ? select(index, 'percent', '% de la VMI', [80, 85, 90, 95, 100, 105, 110, 115, 120].map((value) => `<option ${value === part.prog.percent ? 'selected' : ''}>${value}</option>`).join('')) : part.tests ? '' : select(index, 'loadKey', 'Dose d’après un test', `<option value="">Aucun</option>${loadTests().map((test) => `<option value="${html(test.key)}" ${part.load?.key === test.key ? 'selected' : ''}>${html(metricName(test))}</option>`).join('')}`)}${part.load ? field(index, 'loadPercent', '% du résultat', 'type="number" min="10" max="150" step="5"').replace(/value="[^"]*"/, `value="${Number(part.load.percent) || 70}"`) : ''}</div>${index ? `<label class="pp-link"><input type="checkbox" data-part="${index}" data-f="linked" ${part.linked ? 'checked' : ''}> Enchaîner avec l’exercice précédent</label>` : ''}<button type="button" class="pp-btn" data-prep="part-save" data-id="${index}" data-w>Garder dans la base d’exercices</button></details></article>`).join('');
    const sessions = planState.source === 'sessions';
    const side = `<div class="pp-side"><h3>Ajouter un exercice</h3><div class="pp-switch" role="group" aria-label="Où chercher"><button type="button" data-prep="source" data-id="exos" aria-pressed="${!sessions}">Base d’exercices</button><button type="button" data-prep="source" data-id="sessions" aria-pressed="${sessions}">Séances</button></div>${sessions ? renderSources() : `<div class="pp-actions"><button type="button" class="pp-btn" data-prep="part-empty">+ Vide</button>${admin.testsReady ? '<button type="button" class="pp-btn" data-prep="part-tests" data-id="">+ Tests</button>' : ''}${Object.entries(PROG_EXERCISES).map(([key, item]) => `<button type="button" class="pp-btn" data-prep="part-prog" data-id="${key}">${html(item.short)}</button>`).join('')}</div>${exoFilters()}<div class="pp-pick">${exoMatches().map((item) => `<button type="button" data-prep="part-add" data-id="${html(item.id)}" style="--c:${planColor(qualityColor(item.quality))}"><strong>${html(item.title)}</strong><small>${html(exoDose(item))}</small></button>`).join('') || '<p class="pl-empty">Aucun exercice trouvé.</p>'}</div>`}</div>`;
    return `<button type="button" class="pp-back" data-prep="build-close">‹ Retour</button><div class="pp-head"><div><h2>${html(build.title)}</h2><p>${html(shortDay(build.date))}${build.start ? ` à ${html(build.start)}` : ''} · ${build.duration} min prévues</p></div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="build-save" data-w>Enregistrer</button><button type="button" class="pp-btn" data-prep="build-sheet">Fiche terrain</button><button type="button" class="pp-btn" data-prep="build-template" data-w>En faire un modèle</button></div></div><div class="pp-build-info"><label>Qualité<select data-build="quality"><option value="">À choisir</option>${qualityOptions(build.quality)}</select></label><label>RPE prévu<select data-build="rpe">${rpeOptions(build.rpe)}</select></label><p id="build-total" class="${total > build.duration ? 'is-over' : ''}">${total} min sur ${build.duration}${total > build.duration ? ' : trop long' : ''}</p></div><div class="pp-builder">${side}<div class="fx-page"><div class="fx">${ficheHead(build, true)}</div>${blocks || '<p class="pl-empty">Aucun exercice pour l’instant : choisis-en un dans la liste, ou ajoute un bloc vide.</p>'}<button type="button" class="pp-btn fx-add" data-prep="part-empty">+ Ajouter un exercice vide</button></div></div>`;
  }
  // Un exercice ajouté se place après ceux du même moment de la séance (échauffement au début, retour au calme à la fin).
  function insertPart(part) {
    const { parts } = planState.build;
    let index = parts.length;
    while (index > 0 && phaseOrder(parts[index - 1]) > phaseOrder(part)) index -= 1;
    parts.splice(index, 0, part);
    return index;
  }
  // Schéma : un de ceux de la bibliothèque, ou une image importée (rangée à part pour ne pas ralentir l’appli).
  const planImages = new Map();
  async function loadSchemas(root = document) {
    const waiting = many('img[data-img]:not([src])', root);
    const ids = [...new Set(waiting.map((image) => image.dataset.img))].filter((id) => !planImages.has(id));
    if (ids.length) {
      const { data } = await client.from('app_settings').select('key,value').in('key', ids.map((id) => `plan_img_${id}`));
      (data || []).filter((row) => row.key.startsWith('plan_img_') && /^data:image\/jpeg;base64,/.test(row.value?.data || '')).forEach((row) => planImages.set(row.key.slice(9), row.value.data));
    }
    waiting.forEach((image) => { const src = planImages.get(image.dataset.img); if (src) image.src = src; });
  }
  async function importSchema(file) {
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => { const item = new Image(); item.onload = () => resolve(item); item.onerror = reject; item.src = url; });
      const scale = Math.min(1, 800 / image.naturalWidth, 800 / image.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.78);
    } finally { URL.revokeObjectURL(url); }
  }
  function openSchemaDialog(current, done) {
    const used = [...new Map([...planExos(), ...planTrainings().flatMap((item) => item.parts)].filter((item) => item.image).map((item) => [item.image, item])).values()];
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>Schéma de l’exercice</h2><div class="pp-actions"><label class="btn">Importer une image<input type="file" accept="image/*" hidden></label>${current ? '<button class="btn button-secondary" type="button" data-pick="">Enlever le schéma</button>' : ''}</div><p>Photo, capture d’écran ou dessin. Évite les photos de joueurs. Tu peux aussi reprendre un schéma existant :</p><div class="fx-schemas">${used.map((item) => `<button type="button" data-pick="${html(item.image)}"><img ${schemaSrc(item.image)} alt="" loading="lazy"><small>${html(item.title)}</small></button>`).join('')}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button></div></div>`);
    dialog.classList.add('pp-wide');
    loadSchemas(dialog);
    many('[data-pick]', dialog).forEach((button) => { button.onclick = () => { dialog.close(); done(button.dataset.pick); }; });
    one('input[type=file]', dialog).onchange = async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      let data = '';
      try { data = await importSchema(file); } catch { planError(dialog, 'Image illisible : essaie une image JPEG ou PNG.'); return; }
      const id = planId();
      const { error } = await client.from('app_settings').upsert({ key: `plan_img_${id}`, value: { data }, updated_at: new Date().toISOString() });
      if (error) { planError(dialog, PLAN_SAVE_ERROR); return; }
      planImages.set(id, data);
      dialog.close();
      done(`img:${id}`);
    };
  }
  const progPlanFor = (prog) => programmingPlan({ exercise: PROG_EXERCISES[prog.exercise] ? prog.exercise : 'n3030', percent: prog.percent, excluded: new Set(admin.players.filter((player) => playerDecision(player).level === 'indiv').map((player) => player.id)) });
  const progSummary = (prog) => { const plan = progPlanFor(prog); return plan.groups.filter((group) => group.members.length).map((group) => `G${group.index + 1} (${group.members.length}) ${group.distances.map(metres).join(' / ')}`).join(' ; ') || 'aucune VMI enregistrée'; };
  async function saveBuilder() {
    const { build } = planState;
    const plan = { rpe: Number(build.rpe), quality: build.quality, parts: build.parts, sheet: ficheSheet(build) };
    const draft = build.kind === 'draft' ? planRow(`plan_evt_${build.id}`) : null;
    const ok = build.kind === 'draft' ? !!draft && await savePlanRow(`plan_evt_${build.id}`, { ...draft, ...plan, color: qualityColor(build.quality) }) : await savePlanRow(`plan_s_${planKey(build.id)}`, plan);
    if (!ok) { toast(PLAN_SAVE_ERROR); return; }
    build.dirty = false;
    toast('Séance enregistrée.');
  }
  // Fiche terrain : lisible sur téléphone et imprimable. Aucune raison médicale n’y figure.
  function sessionSheet(item) {
    const equipment = [...new Set(item.parts.flatMap((part) => (part.equipment || '').split(',').map((text) => text.trim())).filter((text) => text && text !== 'Aucun').map((text) => text[0].toUpperCase() + text.slice(1)))];
    const blocks = orderedParts(item).map((part, index) => {
      const plan = part.prog ? progPlanFor(part.prog) : null;
      const groups = plan ? `<table><thead><tr><th>Groupe</th><th>${plan.config.efforts.map((value) => `${value}"`).join(' / ')}</th><th>Joueurs</th></tr></thead><tbody>${plan.groups.filter((group) => group.members.length).map((group) => `<tr><td>G${group.index + 1}</td><td>${group.distances.map(metres).join(' / ')}</td><td>${group.members.map((member) => html(member.player.display_name)).join(', ')}</td></tr>`).join('')}</tbody></table>${plan.missing.length ? `<p>Sans VMI : ${plan.missing.map((player) => html(player.display_name)).join(', ')}</p>` : ''}` : '';
      const dose = [part.sets && part.reps ? `${part.sets} × ${part.reps}` : '', part.rest ? `récup. ${part.rest}` : '', part.prog ? `${part.prog.percent} % VMI` : ''].filter(Boolean).join(' · ');
      return `<div class="fs-part fx">${index && part.linked ? '<p>Enchaîner avec :</p>' : ''}${ficheBlock(part, index, false)}${dose ? `<p>${html(dose)}</p>` : ''}${part.load ? loadSheet(part) : ''}${groups}</div>${part.tests ? testSheet(part) : ''}`;
    }).join('');
    const adapted = admin.players.filter((player) => player.active).map((player) => ({ player, ...playerDecision(player) })).filter((row) => row.level !== 'normal');
    return `<div class="field-sheet"><h2>${html(item.title)}</h2><p>${html(planDay(item.date, { weekday: 'long', day: 'numeric', month: 'long' }))}${item.start ? ` à ${html(item.start)}` : ''} · ${item.duration} min · RPE prévu ${item.rpe}/10${item.quality ? ` · ${html(qualityName(item.quality))}` : ''}</p><div class="fx">${ficheHead(item, false)}</div>${equipment.length ? `<p><strong>Matériel :</strong> ${html(equipment.join(', '))}</p>` : ''}${blocks || '<p>Aucun exercice : ajoute-les dans « Contenu ».</p>'}${adapted.length ? `<h3>Adaptations</h3><ul>${adapted.map((row) => `<li><strong>${html(row.player.display_name)}</strong> : ${PLAN_LEVELS[row.level][0].toLowerCase()}${row.decided ? '' : ' (proposé, à valider)'}${row.note ? ` · ${html(row.note)}` : ''}</li>`).join('')}</ul>` : ''}</div>`;
  }
  function openSheet(item) {
    const markup = sessionSheet(item);
    const dialog = openDialog(`<div class="secure-dialog-content">${markup}<div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-print>Imprimer</button><button class="btn" type="button" data-action="close-dialog">Fermer</button></div></div>`);
    dialog.classList.add('pp-wide', 'is-fiche');
    loadSchemas(dialog);
    one('[data-print]', dialog).onclick = () => {
      dialog.close();
      one('#print-report')?.remove();
      document.body.insertAdjacentHTML('beforeend', `<div id="print-report"><div class="full-sheet">${sessionSheet(item)}</div></div>`);
      document.body.classList.add('printing-report');
      const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      setTimeout(() => window.print(), 150);
    };
  }

  // ——— Joueurs : adaptations et retour de blessure ———
  function playerDecision(player) {
    const load = playerLoadMetrics(player);
    const injury = admin.injuriesReady ? currentInjury(player.id) : null;
    const growth = admin.growthReady ? playerGrowth(player).status : null;
    const advice = adaptAdvice({ injury: injury ? injuryStatus(injury) : '', growth: growth?.tone || '', loadState: load.loadState, weekTone: weekLoadTone(load.weeklyLoad) });
    const saved = planRow('plan_adapt')?.[player.id];
    const active = saved && saved.until >= todayKey() ? saved : null;
    return { level: active?.level || advice.level, note: active?.note || '', until: active?.until || '', decided: !!active, advice, injury, growth, load };
  }
  function renderPlanPlayers() {
    const rows = admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr')).map((player) => ({ player, ...playerDecision(player), vmi: lastTest(player.id, 'vmi')?.value || null }));
    const vmiSets = vmiGroups(rows.map((row) => row.vmi ?? NaN), PROG_MAX_GAP);
    const groups = planState.groupBy === 'vmi'
      ? [...vmiSets.map((set, index) => [`Groupe ${index + 1} · VMI ${fr(rows[set.at(-1)].vmi)} à ${fr(rows[set[0]].vmi)} km/h`, set.map((position) => rows[position])]), ['Sans VMI', rows.filter((row) => !row.vmi)]]
      : planState.groupBy === 'growth'
        ? [['pre', 'Avant le pic de croissance'], ['peak', 'Autour du pic'], ['post', 'Après le pic'], [null, 'Croissance non calculée']].map(([phase, label]) => [label, rows.filter((row) => (row.growth?.phase ?? null) === phase)])
        : Object.entries(PLAN_LEVELS).reverse().map(([level, [label]]) => [label, rows.filter((row) => row.level === level)]);
    const facts = (row) => [row.vmi ? `VMI ${fr(row.vmi)}` : 'VMI manquante', row.growth?.label || 'Croissance non calculée', `${fr(row.load.weeklyLoad, 0)} UA sur 7 j`].join(' · ');
    const injured = rows.filter((row) => row.injury);
    return `<div class="pp-head"><div><h2>Joueurs</h2><p>L’appli propose, tu décides. Une décision vaut 14 jours, puis la proposition revient.</p></div><label class="pp-field">Grouper par<select data-group-by>${[['state', 'Adaptation'], ['vmi', 'VMI'], ['growth', 'Croissance']].map(([value, label]) => `<option value="${value}" ${value === planState.groupBy ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div>
${injured.length ? `<section class="pp-section"><h3>Retour de blessure</h3><p class="pl-empty">Repères généraux : l’avis du médecin ou du kiné passe toujours avant. Valide une étape seulement si elle se passe sans douleur.</p><div class="pp-weeks">${injured.map(({ player, injury }) => { const stages = planRow(`plan_r_${planKey(injury.id)}`)?.stages || []; const current = stages.length; return `<article class="pp-week"><header><strong>${html(player.display_name)}</strong><span>${html(injuryLabel(injury))}</span></header><ol class="pp-stages">${PLAN_RETURN_STAGES.map(([title, detail], index) => `<li class="${index < current ? 'is-done' : index === current ? 'is-now' : ''}"><strong>${title}</strong><small>${index < current ? `Validée le ${html(shortDay(stages[index]))}` : detail}</small></li>`).join('')}</ol>${returnTests(player, injury)}<div class="pp-actions">${current < PLAN_RETURN_STAGES.length ? `<button type="button" class="pp-btn is-main" data-prep="stage" data-id="${html(injury.id)}" data-w>Valider l’étape ${current + 1}</button>` : '<p class="pl-empty">Parcours terminé : pense à clôturer la blessure dans sa fiche.</p>'}${current ? `<button type="button" class="pp-btn" data-prep="stage-back" data-id="${html(injury.id)}" data-w>Revenir en arrière</button>` : ''}</div></article>`; }).join('')}</div></section>` : ''}
${groups.filter(([, list]) => list.length).map(([label, list]) => `<section class="pp-section"><h3>${html(label)} <small>${plural(list.length, 'joueur')}</small></h3><div class="pp-players">${list.map((row) => `<article><div><strong>${html(row.player.display_name)}</strong><small>${html(facts(row))}</small></div><div><span class="pp-level l-${row.level}">${PLAN_LEVELS[row.level][0]}</span><small>${row.decided ? `Décidé jusqu’au ${html(shortDay(row.until))}${row.note ? ` · ${html(row.note)}` : ''}` : row.advice.reasons.length ? `Proposé : ${html(row.advice.reasons.join(', '))}` : 'Rien à signaler'}</small></div><button type="button" class="pp-btn" data-prep="decide" data-id="${html(row.player.id)}" data-w>Décider</button></article>`).join('')}</div></section>`).join('')}`;
  }
  function openDecisionDialog(player) {
    const current = playerDecision(player);
    const dialog = openDialog(`<form id="plan-decide"><h2>${html(player.display_name)}</h2><p>Proposition : ${PLAN_LEVELS[current.advice.level][0].toLowerCase()}${current.advice.reasons.length ? ` (${html(current.advice.reasons.join(', ').toLowerCase())})` : ''}.</p><fieldset class="pp-choices"><legend>Ta décision</legend>${Object.entries(PLAN_LEVELS).map(([key, [label, detail]]) => `<label><input type="radio" name="level" value="${key}" ${key === current.level ? 'checked' : ''}><span><strong>${label}</strong><small>${detail}</small></span></label>`).join('')}</fieldset><label class="secure-field">Jusqu’au<input type="date" name="until" required min="${todayKey()}" value="${html(current.until || shiftDays(todayKey(), 14))}"></label><label class="secure-field">Consigne (affichée sur la fiche terrain)<input name="note" maxlength="120" value="${html(current.note)}" placeholder="Ex. pas de sauts"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${current.decided ? '<button class="btn button-secondary" type="button" data-auto>Revenir à la proposition</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#plan-decide', dialog);
    const save = async (value) => {
      const next = Object.fromEntries(Object.entries(planRow('plan_adapt') || {}).filter(([id, item]) => id !== player.id && item.until >= todayKey()));
      if (value) next[player.id] = value;
      if (!await savePlanRow('plan_adapt', next)) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      renderAdmin();
    };
    form.onsubmit = (event) => { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); save({ level: data.level, until: data.until, note: data.note.trim() }); };
    const auto = one('[data-auto]', dialog);
    if (auto) auto.onclick = () => save(null);
  }

  // ——— Tests et mesures ———
  // Les résultats vont dans les mêmes tables que l’onglet Tests et la fiche joueur (player_tests, player_measurements) : rien à saisir deux fois.
  const PLAN_BODY = [['m:weight_kg', 'Poids', 'kg', 20, 150], ['m:height_cm', 'Taille', 'cm', 100, 220], ['m:sitting_height_cm', 'Taille assise', 'cm', 50, 120]];
  const PLAN_TEST_SETS = [['Mesures (croissance)', PLAN_BODY.map(([key]) => key)], ['Vitesse et sauts', ['t10', 't30', 'cmj_h']], ['Endurance', ['vmi']], ['Batterie complète', ['m:weight_kg', 'm:height_cm', 'm:sitting_height_cm', 't10', 't30', 'a505', 'cmj_h', 'vmi']]];
  Object.assign(planState, { testDay: '', testInput: {}, testKey: 'vmi' });
  const metricInfo = (key) => { const body = PLAN_BODY.find(([id]) => id === key); return body ? { key, label: body[1], unit: body[2], min: body[3], max: body[4], neutral: true } : testInfo()[key] || { key, label: key, unit: '' }; };
  const metricHistory = (playerId, key) => (key.startsWith('m:')
    ? measurementsFor(playerId).filter((row) => row[key.slice(2)] != null).map((row) => ({ date: row.measured_on, value: Number(row[key.slice(2)]) })).sort((a, b) => a.date.localeCompare(b.date))
    : testHistory(playerId, key));
  const metricName = (info) => `${info.label}${info.unit ? ` (${info.unit})` : ''}`;
  const metricGroups = () => [['Mesures', PLAN_BODY.map(([key]) => key)], ...testCatalog(testSettings()).map(([cat, list]) => [cat, list.map(([key]) => key)])];
  // Une séance qui contient des tests compte comme une journée de tests.
  const sessionTestDays = () => planTrainings().map((training) => ({ training, tests: [...new Set(training.parts.flatMap((part) => part.tests || []))] })).filter((item) => item.tests.length).map(({ training, tests }) => ({ id: `s-${training.kind}-${training.id}`, type: 'tests', title: training.title, from: training.date, to: training.date, tests, training }));
  const testDays = () => [...planMarkers().filter((item) => item.type === 'tests'), ...sessionTestDays()].sort((a, b) => a.from.localeCompare(b.from));
  const planPlayers = () => admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
  const signedValue = (number) => `${number > 0 ? '+' : ''}${tv(Math.round(number * 100) / 100)}`;
  const inputDirty = () => Object.keys(planState.testInput).length > 0;

  function renderPlanTests() {
    if (!admin.testsReady) return '<p class="pl-empty">Les tests ne sont pas disponibles pour ce compte.</p>';
    const players = planPlayers();
    const days = testDays();
    const today = todayKey();
    const day = days.find((item) => item.id === planState.testDay) || null;
    const cards = [...days.filter((item) => item.to >= today), ...days.filter((item) => item.to < today).reverse()].map((item) => {
      const keys = item.tests || [];
      const filled = keys.reduce((sum, key) => sum + players.filter((player) => metricHistory(player.id, key).some((row) => row.date >= item.from && row.date <= item.to)).length, 0);
      return `<button type="button" class="pp-card ${item.id === day?.id ? 'is-open' : ''}" style="--c:${planColor('ciel')}" data-prep="testday" data-id="${html(item.id)}"><strong>${html(item.title)}</strong><span>${html(shortDay(item.from))}${item.to !== item.from ? ` – ${html(shortDay(item.to))}` : ''}${item.training ? ' · dans la séance' : ''}</span><span>${keys.length ? `${html(keys.map((key) => metricInfo(key).label).join(', '))} · ${filled} résultat${filled > 1 ? 's' : ''} sur ${keys.length * players.length}` : 'Tests à choisir'}</span></button>`;
    }).join('');
    const grid = day ? renderTestGrid(day, players) : '';
    return `<div class="pp-head"><div><h2>Tests et mesures</h2><p>Programme une journée, saisis tout le groupe d’un coup, puis suis l’évolution. Tout est partagé avec l’onglet Tests et les fiches joueurs.</p></div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="testday-new" data-w>+ Programmer une journée</button></div></div>${cards ? `<div class="pp-cards">${cards}</div>` : '<p class="pl-empty">Aucune journée de tests programmée.</p>'}${grid}${renderTestTrend(players)}`;
  }
  function renderTestGrid(day, players) {
    const keys = day.tests || [];
    const cell = (player, key) => {
      const info = metricInfo(key);
      const history = metricHistory(player.id, key);
      const current = history.filter((row) => row.date >= day.from && row.date <= day.to).at(-1);
      const before = history.filter((row) => row.date < day.from).at(-1);
      const typed = planState.testInput[`${player.id}|${key}`];
      const value = typed ?? (current ? String(current.value).replace('.', ',') : '');
      return `<td><input type="text" inputmode="decimal" autocomplete="off" data-metric="${html(key)}" data-player="${html(player.id)}" value="${html(value)}" aria-label="${html(`${info.label}, ${player.display_name}`)}" ${readOnly ? 'disabled' : ''}><small>${before ? `avant : ${tv(before.value)}${current ? ` · ${signedValue(current.value - before.value)}` : ''}` : 'premier test'}</small></td>`;
    };
    return `<section class="pp-section"><div class="pp-head"><div><h3>${html(day.title)} · ${html(shortDay(day.from))}</h3><p>Une case vide n’enregistre rien. Date enregistrée : ${html(dateText(day.from))}.</p></div><div class="pp-actions"><button type="button" class="pp-btn" data-prep="testday-edit" data-w>${day.training ? 'Ouvrir la séance' : 'Modifier la journée'}</button></div></div>${keys.length ? `<div class="pp-table pp-testgrid"><table><thead><tr><th>Joueur</th>${keys.map((key) => `<th>${html(metricName(metricInfo(key)))}</th>`).join('')}</tr></thead><tbody>${players.map((player) => `<tr><th scope="row">${html(player.display_name)}</th>${keys.map((key) => cell(player, key)).join('')}</tr>`).join('')}</tbody></table></div><button type="button" class="pp-btn is-main" data-prep="testday-save" data-w>Enregistrer les résultats</button>` : '<p class="pl-empty">Choisis les tests avec « Modifier la journée ».</p>'}</section>`;
  }
  function renderTestTrend(players) {
    const info = metricInfo(planState.testKey);
    const rows = players.map((player) => ({ player, history: metricHistory(player.id, planState.testKey) })).filter((row) => row.history.length);
    const byDate = new Map();
    rows.forEach((row) => row.history.forEach((item) => byDate.set(item.date, [...(byDate.get(item.date) || []), item.value])));
    // Une moyenne n’a de sens que si une bonne partie du groupe a été testée ce jour-là.
    const need = Math.max(2, Math.ceil(rows.length / 2));
    const points = [...byDate].filter(([, list]) => list.length >= need).sort(([a], [b]) => a.localeCompare(b)).slice(-10).map(([date, list]) => ({ date, count: list.length, value: list.reduce((sum, value) => sum + value, 0) / list.length }));
    let chart = '';
    if (points.length > 1) {
      const W = 680;
      const low = Math.min(...points.map((item) => item.value));
      const high = Math.max(...points.map((item) => item.value));
      const span = high - low || 1;
      const days = dayDiff(points[0].date, points.at(-1).date) || 1;
      const x = (item) => 50 + (dayDiff(points[0].date, item.date) / days) * (W - 100);
      const y = (item) => 120 - ((item.value - low) / span) * 80;
      chart = `<figure class="pp-trend"><figcaption>Moyenne du groupe, ${html(metricName(info))}. ${info.neutral ? '' : info.lower ? 'Plus bas = mieux.' : 'Plus haut = mieux.'}</figcaption><svg viewBox="0 0 ${W} 160" role="img" aria-label="Évolution de la moyenne du groupe"><path class="an-grid" d="M30 136H${W - 30}"/><path class="tr-line" d="M${points.map((item) => `${x(item).toFixed(1)} ${y(item).toFixed(1)}`).join('L')}"/>${points.map((item, index) => { const ends = index === 0 || index === points.length - 1; return `<circle class="tr-dot" cx="${x(item)}" cy="${y(item)}" r="5"><title>${html(`${shortDay(item.date)} : ${tv(item.value)} (${plural(item.count, 'joueur')})`)}</title></circle>${ends ? `<text x="${x(item)}" y="${y(item) - 13}">${tv(item.value)}</text><text class="is-soft" x="${x(item)}" y="154">${html(planDay(item.date, { day: 'numeric', month: 'short', year: '2-digit' }))}</text>` : ''}`; }).join('')}</svg></figure>`;
    }
    const table = rows.map(({ player, history }) => {
      const first = history[0];
      const last = history.at(-1);
      const previous = history.at(-2);
      const values = history.map((item) => item.value);
      const best = info.lower ? Math.min(...values) : Math.max(...values);
      const record = !info.neutral && previous && last.value === best && (info.lower ? values.slice(0, -1).every((value) => value > best) : values.slice(0, -1).every((value) => value < best));
      return `<tr><th scope="row">${html(player.display_name)}</th><td>${tv(first.value)} <small>${html(shortDate(first.date))}</small></td><td>${previous ? tv(previous.value) : '—'}</td><td>${tv(last.value)} <small>${html(shortDate(last.date))}</small>${record ? ' <span class="pp-level">Record</span>' : ''}</td><td>${previous ? signedValue(last.value - previous.value) : '—'}</td></tr>`;
    }).join('');
    return `<section class="pp-section"><div class="pp-head"><h3>Évolution</h3><label class="pp-field">Test ou mesure<select data-trend-key>${metricGroups().map(([cat, keys]) => `<optgroup label="${html(cat)}">${keys.map((key) => `<option value="${html(key)}" ${key === planState.testKey ? 'selected' : ''}>${html(metricName(metricInfo(key)))}</option>`).join('')}</optgroup>`).join('')}</select></label></div>${chart}${table ? `<div class="pp-table"><table><thead><tr><th>Joueur</th><th>Premier</th><th>Avant-dernier</th><th>Dernier</th><th>Évolution</th></tr></thead><tbody>${table}</tbody></table></div>` : '<p class="pl-empty">Aucun résultat pour ce test.</p>'}</section>`;
  }
  const testChoices = (chosen) => `<div class="pp-sets">${PLAN_TEST_SETS.map(([label], index) => `<button type="button" class="btn button-secondary" data-set="${index}">${label}</button>`).join('')}</div>${metricGroups().map(([cat, keys]) => `<fieldset class="pp-checks"><legend>${html(cat)}</legend>${keys.map((key) => `<label><input type="checkbox" name="tests" value="${html(key)}" ${chosen.has(key) ? 'checked' : ''}> ${html(metricName(metricInfo(key)))}</label>`).join('')}</fieldset>`).join('')}`;
  const bindTestSets = (form) => many('[data-set]', form).forEach((button) => { button.onclick = () => { const keys = PLAN_TEST_SETS[Number(button.dataset.set)][1]; many('[name="tests"]', form).forEach((box) => { box.checked = keys.includes(box.value); }); }; });
  function openTestDayDialog(day, preset = {}) {
    const source = day || preset;
    const chosen = new Set(source.tests || []);
    const dialog = openDialog(`<form id="plan-testday"><h2>${day ? 'Modifier la journée' : 'Programmer des tests'}</h2>${day ? paintTools('marker', day.id, day.color) : ''}<p>Visible par le staff uniquement. Pense à créer aussi la séance si les joueurs doivent la voir.</p><div class="measure-fields"><label class="secure-field">Nom<input name="title" maxlength="40" value="${html(source.title || '')}" placeholder="Tests"></label><label class="secure-field">Date<input type="date" name="from" required value="${html(source.from || todayKey())}"></label>${day ? '' : `<label class="secure-field">Refaire les mêmes tests le (facultatif)<input type="date" name="again" value="${html(source.again || '')}"></label>`}</div>${testChoices(chosen)}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${day ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    dialog.classList.add('pp-wide');
    const form = one('#plan-testday', dialog);
    bindTestSets(form);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const tests = data.getAll('tests');
      if (!tests.length) { planError(dialog, 'Choisis au moins un test ou une mesure.'); return; }
      const again = data.get('again');
      if (again && again <= data.get('from')) { planError(dialog, 'La deuxième date doit être après la première.'); return; }
      const id = day?.id || planId();
      const value = (date) => ({ type: 'tests', title: data.get('title').trim() || 'Tests', from: date, to: date, tests });
      if (!await savePlanRows([{ key: `plan_mrk_${id}`, value: value(data.get('from')) }, ...(again ? [{ key: `plan_mrk_${planId()}`, value: value(again) }] : [])])) { planError(dialog, PLAN_SAVE_ERROR); return; }
      dialog.close();
      Object.assign(planState, { module: 'tests', testDay: id });
      renderAdmin();
      toast(again ? 'Deux journées de tests programmées.' : 'Journée de tests enregistrée.');
    };
    const remove = one('[data-plan-remove]', dialog);
    if (remove) remove.onclick = () => planConfirm('Supprimer cette journée ?', `« ${day.title} » disparaît du planning. Les résultats déjà saisis sont conservés.`, 'Supprimer', async () => {
      if (!await deletePlanRow(`plan_mrk_${day.id}`)) { toast('Suppression impossible.'); return; }
      Object.assign(planState, { testDay: '', testInput: {} });
      renderAdmin();
    });
  }
  async function saveTestDay() {
    const day = testDays().find((item) => item.id === planState.testDay);
    if (!day) return;
    const tests = [];
    const bodies = new Map();
    const problems = [];
    Object.entries(planState.testInput).forEach(([id, text]) => {
      if (!text.trim()) return;
      const [playerId, key] = id.split('|');
      const info = metricInfo(key);
      const value = parseNumber(text);
      if (value === null || value < 0 || (info.min && (value < info.min || value > info.max))) { problems.push(`${info.label} de ${admin.players.find((player) => player.id === playerId)?.display_name}`); return; }
      if (key.startsWith('m:')) bodies.set(playerId, { ...bodies.get(playerId), [key.slice(2)]: value });
      else tests.push({ player_id: playerId, test_key: key, measured_on: day.from, value, source: 'Saisie' });
    });
    if (problems.length) { toast(`À corriger : ${problems.slice(0, 3).join(', ')}${problems.length > 3 ? '…' : ''}. Rien n’a été enregistré.`, 6000); return; }
    if (!tests.length && !bodies.size) { toast('Aucun nouveau résultat à enregistrer.'); return; }
    // Une mesure existe déjà ce jour-là : elle est complétée, sinon elle est créée.
    const inserts = [];
    const updates = [];
    bodies.forEach((values, playerId) => {
      const existing = measurementsFor(playerId).find((row) => row.measured_on === day.from);
      if (existing) updates.push([existing.id, values]);
      else inserts.push({ player_id: playerId, measured_on: day.from, note: day.title, weight_kg: null, height_cm: null, sitting_height_cm: null, ...values });
    });
    const results = await Promise.all([
      ...(tests.length ? [client.from('player_tests').upsert(tests, { onConflict: 'player_id,test_key,measured_on' })] : []),
      ...(inserts.length ? [client.from('player_measurements').insert(inserts)] : []),
      ...updates.map(([id, values]) => client.from('player_measurements').update(values).eq('id', id)),
    ].map(async (request) => { try { return await request; } catch (error) { return { error }; } }));
    const failed = results.some((result) => result.error);
    if (!failed) planState.testInput = {};
    try { await loadAdmin(); } catch { /* affichage actualisé au prochain chargement */ }
    renderAdmin();
    toast(failed ? 'Une partie n’a pas été enregistrée. Ta saisie est gardée : réessaie.' : 'Résultats enregistrés.', 5000);
  }
  // Retest après blessure : dernier résultat avant l’arrêt et premier résultat depuis.
  function returnTests(player, injury) {
    const rows = ['vmi', 't10', 't30', 'cmj_h'].map((key) => {
      const history = testHistory(player.id, key);
      return { info: metricInfo(key), before: history.filter((item) => item.date < injury.injury_date).at(-1), after: history.filter((item) => item.date > injury.injury_date).at(-1) };
    }).filter((row) => row.before);
    return rows.length ? `<details class="pp-details"><summary>Retests de reprise</summary>${rows.map(({ info, before, after }) => `<p>${html(info.label)} : ${tv(before.value)} avant, ${after ? `${tv(after.value)} depuis (${signedValue(after.value - before.value)} ${html(info.unit)})` : 'à refaire'}</p>`).join('')}</details>` : '';
  }
  // Charge individuelle : pourcentage du dernier test du joueur (ex. 60 % du maximum de pompes).
  const loadTests = () => Object.values(testInfo()).filter((test) => !test.lower && (/^(kg|km\/h|rép\.|s|cm)$/.test(test.unit || '')) && admin.players.some((player) => player.active && lastTest(player.id, test.key)));
  function partLoads(part) {
    const info = metricInfo(part.load.key);
    const round = (value) => (info.unit === 'kg' ? Math.round(value * 2) / 2 : info.unit === 'km/h' ? Math.round(value * 10) / 10 : Math.round(value));
    return planPlayers().filter((player) => playerDecision(player).level !== 'indiv').map((player) => ({ player, value: lastTest(player.id, part.load.key)?.value ?? null })).map((row) => ({ ...row, target: row.value === null ? null : round((row.value * part.load.percent) / 100), unit: info.unit }));
  }
  const loadSheet = (part) => { const rows = partLoads(part); const known = rows.filter((row) => row.target !== null); const missing = rows.filter((row) => row.target === null); return `<p><strong>${part.load.percent} % de ${html(metricInfo(part.load.key).label)} :</strong> ${known.map((row) => `${html(row.player.display_name)} ${tv(row.target)} ${html(row.unit)}`).join(' ; ') || 'aucun test enregistré'}</p>${missing.length ? `<p>Sans test : ${missing.map((row) => html(row.player.display_name)).join(', ')}</p>` : ''}`; };
  // Feuille de relevé à remplir sur le terrain, avec le dernier résultat de chaque joueur.
  const testSheet = (part) => `<table class="fs-tests"><thead><tr><th>Joueur</th>${part.tests.map((key) => `<th>${html(metricName(metricInfo(key)))}</th>`).join('')}</tr></thead><tbody>${planPlayers().map((player) => `<tr><td>${html(player.display_name)}</td>${part.tests.map((key) => { const last = metricHistory(player.id, key).at(-1); return `<td><small>${last ? `dernier : ${tv(last.value)}` : ''}</small></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  function openPartTestsDialog(index) {
    const { build } = planState;
    const part = index === null ? null : build.parts[index];
    const chosen = new Set(part?.tests || []);
    const dialog = openDialog(`<form id="plan-part-tests"><h2>Tests de la séance</h2><p>Les résultats se saisissent ensuite pour tout le groupe, à la date de la séance.</p>${testChoices(chosen)}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">${part ? 'Valider' : 'Ajouter à la séance'}</button></div></form>`);
    dialog.classList.add('pp-wide');
    const form = one('#plan-part-tests', dialog);
    bindTestSets(form);
    form.onsubmit = (event) => {
      event.preventDefault();
      const tests = new FormData(form).getAll('tests');
      if (!tests.length) { planError(dialog, 'Choisis au moins un test ou une mesure.'); return; }
      if (part) part.tests = tests;
      else insertPart({ phase: 'tests', objective: 'Mesurer les progrès', title: tests.every((key) => key.startsWith('m:')) ? 'Mesures' : 'Tests physiques', sets: null, reps: '', rest: '', minutes: 20, notes: '', equipment: '', tests });
      build.dirty = true;
      dialog.close();
      renderAdmin();
    };
  }
  function openReplaceDialog(index) {
    const part = planState.build.parts[index];
    const list = planExos().filter((item) => item.title !== part.title && exoPhase(item) === part.phase && (!part.quality || item.quality === part.quality));
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>Remplacer « ${html(part.title)} »</h2><p>Même qualité, même moment de la séance.</p><div class="pp-replace">${list.map((item) => `<button type="button" data-id="${html(item.id)}"><strong>${html(item.title)}</strong><small>${html([exoDose(item), item.equipment].filter(Boolean).join(' · '))}</small></button>`).join('') || '<p>Aucun autre exercice de cette famille.</p>'}</div><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button></div></div>`);
    many('.pp-replace button', dialog).forEach((button) => { button.onclick = () => {
      Object.assign(part, exoPart(planExos().find((item) => item.id === button.dataset.id)));
      planState.build.dirty = true;
      dialog.close();
      renderAdmin();
    }; });
  }
  const feltText = (item) => { const felt = item.kind === 'session' ? feltRpe(item) : null; return felt ? ` · ressenti ${fr(felt.mean)}${felt.text ? ` (${felt.text})` : ''}` : ''; };
  // Ressenti des joueurs après la séance, comparé à l’intensité prévue.
  function feltRpe(item) {
    const values = admin.workloadResponses.filter((row) => row.session_id === item.id && row.rpe != null).map((row) => Number(row.rpe));
    if (!values.length) return null;
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return { mean, count: values.length, text: !item.known || Math.abs(mean - item.rpe) < 1.5 ? '' : mean > item.rpe ? 'plus dur que prévu' : 'plus facile que prévu' };
  }

  // ——— Cadre et actions ———
  function renderPlanSpace() {
    if (planState.build && planState.module === 'cal' && !findTraining(planState.build.kind, planState.build.id) && !planState.build.dirty) planState.build = null;
    const tabs = `<nav class="pl-modules" aria-label="Rubriques de la planification">${PLAN_MODULES.map(([key, label]) => `<button type="button" class="${key === planState.module ? 'is-active' : ''}" data-prep="module" data-id="${key}">${label}</button>`).join('')}</nav>`;
    const bloc = planState.module === 'annual' && planState.bloc ? planBlocs().find((item) => item.id === planState.bloc) : null;
    if (!planState.build && planState.module === 'cal') return `<div class="pl-space">${tabs}${renderPlanning()}</div>`;
    const page = planState.build ? renderBuilder() : bloc ? renderPlanBloc(bloc) : { annual: renderPlanAnnual, weeks: renderPlanWeeks, exos: renderPlanExos, tests: renderPlanTests, players: renderPlanPlayers }[planState.module]();
    const undo = planState.undo ? `<div class="pl-undo" role="status"><span>${html(planState.undo.text)}</span><button type="button" data-plan-undo>Annuler</button></div>` : '';
    return `<div class="pl-space">${tabs}<div class="planif is-page"><h1 class="pl-sr">Planification</h1><div class="pl-page">${page}</div>${undo}</div></div>`;
  }
  function setupPlanSpace() {
    const modules = one('.pl-modules');
    const active = one('.is-active', modules || document);
    if (modules && active) modules.scrollLeft = active.offsetLeft - (modules.clientWidth - active.offsetWidth) / 2;
    if (one('.planif:not(.is-page)')) { setupPlanning(); return; }
    const box = one('.planif.is-page');
    if (!box) return;
    many('.fx textarea', box).forEach(fitCell);
    loadSchemas(box);
    box.style.setProperty('--pl-top', `${Math.round(box.getBoundingClientRect().top + window.scrollY)}px`);
    const scroller = one('.pl-page', box);
    const key = planState.build ? 'build' : `${planState.module}${planState.bloc}`;
    const annual = one('.an-scroll', scroller);
    if (planState.scroll?.key === key) { scroller.scrollTop = planState.scroll.top; if (annual) annual.scrollLeft = planState.scroll.left; }
    else if (annual) annual.scrollLeft = Math.max(0, (one('.an-weeks .is-now', annual)?.offsetLeft || 0) - 260);
    const keep = () => { planState.scroll = { key, top: scroller.scrollTop, left: annual?.scrollLeft || 0 }; };
    scroller.addEventListener('scroll', keep, { passive: true });
    annual?.addEventListener('scroll', keep, { passive: true });
  }
  const leaveBuilder = (go) => {
    const leave = () => { planState.build = null; planState.testInput = {}; go(); };
    if (planState.build?.dirty || inputDirty()) planConfirm('Quitter sans enregistrer ?', 'Ce que tu as saisi et pas enregistré sera perdu.', 'Quitter', leave);
    else leave();
  };
  document.addEventListener('click', async (event) => {
    const space = event.target.closest?.('.pl-space');
    if (!space) return;
    const button = event.target.closest('[data-prep]');
    if (!button) {
      const track = event.target.closest('[data-prep-track]');
      if (track && !readOnly) {
        const box = track.getBoundingClientRect();
        const index = Math.max(0, Math.min(52, Math.floor(((event.clientX - box.left) / box.width) * 53)));
        openBlocDialog(null, { quality: track.dataset.prepTrack, from: shiftDays(mondayOf(`${planSeasonStart()}-01`), index * 7) });
      }
      return;
    }
    const { prep, id } = button.dataset;
    if ('w' in button.dataset && readOnly) { toast('Accès en lecture seule.'); return; }
    const { build } = planState;
    const bloc = planState.bloc ? planBlocs().find((item) => item.id === planState.bloc) : null;
    const show = () => { planState.scroll = null; renderAdmin(); };
    const keepPart = (index) => { build.dirty = true; renderAdmin(); if (index !== undefined) one(`[data-part="${index}"]`)?.closest('.pp-part')?.scrollIntoView({ block: 'nearest' }); };
    if (prep === 'module') leaveBuilder(() => { planState.module = id; planState.bloc = ''; show(); });
    else if (prep === 'back') { planState.bloc = ''; show(); }
    else if (prep === 'bloc') { planState.bloc = id; show(); }
    else if (prep === 'goto-week') { Object.assign(planState, { module: 'cal', view: 'week', date: id }); show(); }
    else if (prep === 'bloc-new') openBlocDialog(null);
    else if (prep === 'bloc-edit') openBlocDialog(bloc);
    else if (prep === 'marker-new') openMarkerDialog(null);
    else if (prep === 'marker') {
      const marker = [...planMarkers(), ...sessionTestDays()].find((item) => item.id === id);
      if (marker.type === 'tests') { Object.assign(planState, { module: 'tests', testDay: id, testInput: {} }); show(); }
      else if (!readOnly) openMarkerDialog(marker);
    } else if (prep === 'testday') {
      const go = () => { Object.assign(planState, { testDay: planState.testDay === id ? '' : id, testInput: {} }); renderAdmin(); };
      if (inputDirty()) planConfirm('Quitter sans enregistrer ?', 'Les résultats saisis et non enregistrés seront perdus.', 'Quitter', go); else go();
    } else if (prep === 'testday-new') openTestDayDialog(null, bloc ? { title: `Tests ${bloc.title}`.slice(0, 40), from: bloc.from, again: bloc.to, tests: [bloc.quality, ...bloc.secondary].flatMap((key) => PLAN_QUALITY_TESTS[key] || []) } : {});
    else if (prep === 'testday-edit') {
      const day = testDays().find((item) => item.id === planState.testDay);
      if (day?.training) leaveBuilder(() => openBuilder(day.training)); else openTestDayDialog(day);
    } else if (prep === 'schema') { const dialog = openDialog(`<div class="secure-dialog-content"><h2>${html(button.dataset.title)}</h2><img class="pp-zoom" src="${html(one('img', button).src)}" alt="Schéma : ${html(button.dataset.title)}"><div class="secure-dialog-actions"><button class="btn" type="button" data-action="close-dialog">Fermer</button></div></div>`); dialog.classList.add('pp-wide'); }
    else if (prep === 'source') { Object.assign(planState, { source: id, exoQ: '' }); renderAdmin(); }
    else if (prep === 'part-empty') keepPart('n' in button.dataset || !build.parts.length ? insertPart({ phase: 'game', title: '' }) : build.parts.push({ phase: build.parts.at(-1).phase, title: '' }) - 1);
    else if (prep === 'part-schema') openSchemaDialog(build.parts[Number(id)].image, (image) => { build.parts[Number(id)].image = image; build.dirty = true; renderAdmin(); });
    else if (prep === 'exo-schema') {
      const exo = planExos().find((item) => item.id === id);
      openSchemaDialog(exo.image, async (image) => { const { id: _, ...value } = exo; toast(await savePlanRow(`plan_exo_${id}`, { ...value, image }) ? 'Schéma enregistré.' : PLAN_SAVE_ERROR); renderAdmin(); });
    } else if (prep === 'part-save') {
      const part = build.parts[Number(id)];
      if (!part.title?.trim()) { toast('Donne d’abord un nom à l’exercice.'); return; }
      const { linked, load, sequence, ...value } = part;
      toast(await savePlanRow(`plan_exo_${planId()}`, copyPart({ ...value, title: part.title.trim(), minutes: part.minutes || 10, quality: part.quality || build.quality || 'technique', notes: part.notes || '', equipment: part.equipment || '' })) ? 'Exercice ajouté à la base.' : PLAN_SAVE_ERROR);
      renderAdmin();
    } else if (prep === 'src-add') keepPart(insertPart(copyPart(planSources().find((item) => item.key === id).parts[Number(button.dataset.n)])));
    else if (prep === 'src-all') {
      const source = planSources().find((item) => item.key === id);
      const first = build.parts.push(...source.parts.map(copyPart)) - source.parts.length;
      Object.entries(source.sheet || {}).forEach(([key, value]) => { if (key !== 'number' && value && !build.sheet[key]) build.sheet[key] = value; });
      keepPart(first);
    }
    else if (prep === 'part-tests') openPartTestsDialog(id === '' ? null : Number(id));
    else if (prep === 'part-results') {
      if (build.dirty) await saveBuilder();
      if (build.dirty) return;
      planState.build = null;
      Object.assign(planState, { module: 'tests', bloc: '', testDay: `s-${build.kind}-${build.id}`, testInput: {} });
      show();
    }
    else if (prep === 'testday-save') saveTestDay();
    else if (prep === 'part-replace') openReplaceDialog(Number(id));
    else if (prep === 'fill') openFillDialog(bloc);
    else if (prep === 'publish') publishDrafts(planTrainings().filter((item) => item.kind === 'draft' && item.date >= button.dataset.from && item.date <= button.dataset.to));
    else if (prep === 'session') openPlanPopover(button.dataset.kind, id, button);
    else if (prep === 'review-save') { const { id: key, weeks, ...value } = bloc; toast(await savePlanRow(`plan_cyc_${key}`, { ...value, review: one('#bloc-review').value.trim() }) ? 'Conclusion enregistrée.' : PLAN_SAVE_ERROR); }
    else if (prep === 'model-save') saveBlocModel(bloc);
    else if (prep === 'model-use') useBlocModel(planRows('plan_bt_').find((item) => item.id === id));
    else if (prep === 'model-delete') removePlanRow(`plan_bt_${id}`, planRow(`plan_bt_${id}`).title);
    else if (prep === 'week-new') openWeekDialog(null);
    else if (prep === 'week-edit') openWeekDialog(planWeeks().find((item) => item.id === id));
    else if (prep === 'exo-new') openExoDialog(null);
    else if (prep === 'exo-edit') openExoDialog(planExos().find((item) => item.id === id));
    else if (prep === 'decide') openDecisionDialog(admin.players.find((player) => player.id === id));
    else if (prep === 'stage' || prep === 'stage-back') {
      const key = `plan_r_${planKey(id)}`;
      const stages = planRow(key)?.stages || [];
      if (!await savePlanRow(key, { stages: prep === 'stage' ? [...stages, todayKey()] : stages.slice(0, -1) })) { toast(PLAN_SAVE_ERROR); return; }
      renderAdmin();
    } else if (prep === 'build-close') leaveBuilder(show);
    else if (prep === 'build-save') saveBuilder();
    else if (prep === 'build-sheet') openSheet(build);
    else if (prep === 'build-template') toast(await savePlanRow(`plan_tpl_${planId()}`, { kind: 'session', title: build.title, color: qualityColor(build.quality), duration: build.duration, rpe: Number(build.rpe), quality: build.quality, parts: build.parts, sheet: { ...build.sheet, number: '' } }) ? 'Modèle ajouté au calendrier, avec son contenu.' : PLAN_SAVE_ERROR);
    else if (prep === 'part-add') {
      const item = planExos().find((entry) => entry.id === id);
      keepPart(insertPart({ ...exoPart(item), phase: exoPhase(item) }));
    } else if (prep === 'part-prog') {
      keepPart(insertPart({ phase: 'aerobic', objective: 'Développer la puissance aérobie', title: PROG_EXERCISES[id].label, sets: 2, reps: id === 'pyramide' ? '1 pyramide' : '6 min', rest: '3 min', minutes: 15, notes: '', equipment: 'Plots', prog: { exercise: id, percent: 100 } }));
    } else if (prep === 'part-remove') { build.parts.splice(Number(id), 1); keepPart(); }
    else if (prep === 'part-up' || prep === 'part-down') {
      const from = Number(id);
      const to = from + (prep === 'part-up' ? -1 : 1);
      if (build.parts[to]) { [build.parts[from], build.parts[to]] = [build.parts[to], build.parts[from]]; keepPart(to); }
    }
  });
  document.addEventListener('input', (event) => {
    const { target } = event;
    if (!target.closest?.('.pl-space')) return;
    const { build } = planState;
    if (target.matches('.fx textarea')) fitCell(target);
    if (build && target.dataset.sheet) { build.sheet[target.dataset.sheet] = target.value; build.dirty = true; }
    else if (target.matches('[data-exo-q]')) {
      planState.exoQ = target.value;
      const position = target.selectionStart;
      renderAdmin();
      const field = one('[data-exo-q]');
      field?.focus();
      try { field?.setSelectionRange(position, position); } catch { /* champ sans sélection */ }
    } else if (target.dataset.metric) planState.testInput[`${target.dataset.player}|${target.dataset.metric}`] = target.value;
    else if (build && target.dataset.part && !['phase', 'percent', 'loadKey', 'loadPercent', 'linked'].includes(target.dataset.f)) {
      const value = ['minutes', 'sets'].includes(target.dataset.f) ? Number(target.value) || null : target.value;
      build.parts[Number(target.dataset.part)][target.dataset.f] = value;
      build.dirty = true;
      const part = build.parts[Number(target.dataset.part)];
      if (['sets', 'reps'].includes(target.dataset.f) && part.sequence === undefined) one(`[data-part="${target.dataset.part}"][data-f="sequence"]`).value = ficheSequence(part);
      const total = minutesOf(build.parts);
      const box = one('#build-total');
      box.textContent = `${total} min sur ${build.duration}${total > build.duration ? ' : trop long' : ''}`;
      box.classList.toggle('is-over', total > build.duration);
    }
  });
  document.addEventListener('change', (event) => {
    const { target } = event;
    if (!target.closest?.('.pl-space')) return;
    const { build } = planState;
    if (build && target.matches('[data-sheet-date]')) {
      // Changer la date déplace la séance (avec les mêmes confirmations que dans le calendrier).
      const date = target.value;
      target.value = build.date;
      if (!date || date === build.date) return;
      const { filter, q } = planState;
      Object.assign(planState, { filter: '', q: '' });
      const item = planEvents().find((entry) => entry.kind === build.kind && entry.id === build.id);
      Object.assign(planState, { filter, q });
      if (item) movePlanItem(item, date, null);
    }
    else if (target.matches('[data-exo-quality]')) { planState.exoQuality = target.value; renderAdmin(); }
    else if (target.matches('[data-exo-phase]')) { planState.exoPhase = target.value; renderAdmin(); }
    else if (target.matches('[data-trend-key]')) { planState.testKey = target.value; renderAdmin(); }
    else if (target.matches('[data-group-by]')) { planState.groupBy = target.value; renderAdmin(); }
    else if (build && target.dataset.build) { build[target.dataset.build] = target.value; build.dirty = true; }
    else if (build && ['phase', 'percent', 'loadKey', 'loadPercent', 'linked'].includes(target.dataset.f)) {
      const part = build.parts[Number(target.dataset.part)];
      if (target.dataset.f === 'phase') part.phase = target.value;
      else if (target.dataset.f === 'linked') part.linked = target.checked;
      else if (target.dataset.f === 'loadKey') part.load = target.value ? { key: target.value, percent: part.load?.percent || 70 } : undefined;
      else if (target.dataset.f === 'loadPercent') part.load = { ...part.load, percent: Math.max(10, Math.min(150, Number(target.value) || 70)) };
      else part.prog = { ...part.prog, percent: Number(target.value) };
      build.dirty = true;
      renderAdmin();
    }
  });
  const showPlanTip = (event) => { const tip = event.target.dataset?.tip; if (tip && one('#an-tip')) one('#an-tip').textContent = tip; };
  document.addEventListener('pointerover', showPlanTip);
  document.addEventListener('pointerdown', showPlanTip);

  document.head.insertAdjacentHTML('beforeend', `<style>
    #secure-admin.read-only .pl-space [data-w]{display:none!important}
    .pl-modules{display:flex;gap:4px;padding:8px 12px;overflow-x:auto;background:#fff;border-bottom:1px solid #d9dfda;scrollbar-width:none}.pl-modules button{flex:none;height:38px;padding:0 15px;border:0;border-radius:9px;background:none;color:#4e5a53;font:500 14px 'Inter','Segoe UI',system-ui,sans-serif;cursor:pointer}.pl-modules button:hover{background:#f3f5ef}.pl-modules .is-active,.pl-modules .is-active:hover{background:#1d2c26;color:#fff;font-weight:650}.pl-modules button:focus-visible{outline:2px solid #1760a8;outline-offset:1px}
    .planif.is-page{display:block}.pl-page{height:100%;overflow:auto;padding:20px;font-size:14px;line-height:1.45}.pl-page h2{margin:0;font-size:22px;color:var(--ink)}.pl-page h3{margin:0 0 10px;font-size:16px;color:var(--ink)}.pl-page h3 small{font-weight:400;color:var(--soft)}.pl-page h4{margin:0 0 8px;font-size:14px;color:var(--ink)}.pl-page p{margin:4px 0;color:var(--soft);max-width:72ch;font-size:14px}
    .pl-page input,.pl-page select,.pl-page textarea,.pp-wide input,.pp-wide select{box-sizing:border-box}
    .pp-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:16px}.pp-actions{display:flex;flex-wrap:wrap;gap:8px}.planif .pp-btn{display:inline-flex;align-items:center;min-height:38px;padding:0 14px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);font-size:14px;text-decoration:none}.planif .pp-btn:hover{border-color:var(--soft)}.planif .pp-btn.is-main{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}.planif .pp-back{padding:0 0 10px;color:var(--soft);font-size:14px}.pp-section{margin-top:28px}.pp-info{padding:10px 14px;border-radius:9px;background:var(--panel)}
    .an-scroll{overflow-x:auto;border:1px solid var(--line);border-radius:12px;position:relative}.an-grid-box{width:max-content}.an-row{display:grid;grid-template-columns:168px auto;border-bottom:1px solid var(--line)}.an-row:last-child{border-bottom:0}.an-label{position:sticky;left:0;z-index:3;padding:8px 12px;background:var(--panel);border-right:1px solid var(--line);font-size:13px;color:var(--ink)}.an-label small{display:block;font-size:12px;color:var(--soft)}.an-track{display:grid;grid-template-columns:repeat(var(--n),30px);grid-auto-rows:minmax(28px,auto);align-items:center;min-height:36px;background-image:linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:30px 100%}.an-track[data-prep-track]{cursor:cell}.an-track[data-prep-track]:hover{background-color:var(--hover)}.an-months .an-track,.an-weeks .an-track{background-image:none;min-height:30px}.an-months span{padding-left:6px;border-left:1px solid var(--line);font-size:13px;font-weight:600;overflow:hidden;white-space:nowrap}.an-months span::first-letter{text-transform:uppercase}.planif .an-weeks button{height:28px;padding:0;font-size:12px;color:var(--soft)}.planif .an-weeks .is-now{background:var(--accent);color:#fff;border-radius:7px;font-weight:650}.an-match{justify-self:center;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--ink);color:var(--bg);font-size:12px;font-weight:650}.planif .an-bar{min-width:0;height:24px;margin:2px 1px;padding:0 7px;border-radius:5px;background:var(--c);color:#14201a;font-size:12px;font-weight:650;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.planif .an-bar.is-second{background:color-mix(in srgb,var(--c) 28%,var(--bg));color:var(--ink);font-weight:500;border:1px dashed var(--c)}.an-load .an-label{position:sticky}.an-scale{position:absolute;right:6px;bottom:9px;width:50px}.an-scale span{position:absolute;right:0;transform:translateY(50%);font-size:11px;color:var(--soft)}.an-chart-box{padding:14px 0 8px}.an-chart{display:block}.an-grid{stroke:var(--line);fill:none}.an-real{fill:var(--real)}.an-plan{stroke:var(--ink);stroke-width:2.5;fill:none}.an-target{stroke:var(--target);stroke-width:2;stroke-dasharray:5 4;fill:none}.an-hit{fill:transparent}.an-hit:hover{fill:var(--hover)}
    .an-legend{display:flex;flex-wrap:wrap;gap:8px 18px;margin:12px 0;font-size:13px;color:var(--ink)}.an-legend span{display:flex;align-items:center;gap:7px}.an-legend i{width:18px;height:0}.k-real{height:12px!important;border-radius:3px;background:var(--real)}.k-plan{border-top:3px solid var(--ink)}.k-target{border-top:2px dashed var(--target)}.an-legend output{flex:1 1 100%;color:var(--soft)}
    .pp-details{margin:8px 0;border:1px solid var(--line);border-radius:9px;padding:10px 14px}.pp-details summary{cursor:pointer;font-size:14px}.pp-table{overflow-x:auto}.pp-table table{width:100%;border-collapse:collapse;font-size:13px}.pp-table th,.pp-table td{padding:7px 10px 7px 0;border-bottom:1px solid var(--line);text-align:left}.pp-table th{font-weight:500;color:var(--soft)}.pp-table td{font-variant-numeric:tabular-nums}
    .pp-alerts{display:grid;gap:8px;margin:8px 0;padding:0;list-style:none}.pp-alerts li,.pp-ok{display:flex;gap:9px;align-items:flex-start;font-size:14px}.pp-alerts .line-ico,.pp-ok .line-ico{width:18px;height:18px;flex:none;margin-top:1px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.pp-alerts .line-ico{color:var(--warm)}
    .pp-cards,.pp-exos{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}.planif .pp-card{display:grid;gap:4px;align-content:start;padding:14px;border:1px solid var(--line);border-top:5px solid var(--c);border-radius:10px;background:var(--panel);text-align:left;font-size:13px;color:var(--soft)}.pp-card strong{font-size:15px;color:var(--ink)}.planif button.pp-card:hover{border-color:var(--c)}.pp-tags{display:flex;flex-wrap:wrap;gap:6px}.pp-tag{display:inline-block;padding:3px 10px;border-radius:999px;background:var(--c);color:#14201a;font-size:12px;font-weight:600;white-space:nowrap}
    .pp-weeks{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}.pp-week{display:flex;flex-direction:column;gap:9px;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}.pp-week>.pp-btn{align-self:flex-start}.pp-week header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 10px}.pp-week header span,.pp-week>p{margin:0;font-size:13px;color:var(--soft)}.pp-week dl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0}.pp-week dt{font-size:12px;color:var(--soft)}.pp-week dd{margin:0;font-weight:650;font-variant-numeric:tabular-nums}.pp-list{display:grid;gap:6px}.planif .pp-line{display:grid;grid-template-columns:auto 1fr;gap:1px 9px;width:100%;padding:8px 10px;border-radius:8px;background:var(--c);color:#14201a;text-align:left;font-size:13px}.pp-line small{grid-column:1/-1;font-size:12px}.planif .pp-line.is-draft{background:color-mix(in srgb,var(--c) 26%,var(--bg));color:var(--ink);border:1px dashed var(--c)}
    html.theme-dark .planif img,html.theme-dark dialog .pp-zoom,html.theme-dark dialog .field-sheet img{filter:none}.planif .pp-schema{display:block;width:100%;padding:0;margin:0 0 6px;border-radius:7px;overflow:hidden;background:#c4d79b}.pp-schema img,.pp-zoom{display:block;width:100%;height:auto}.pp-exo .pp-schema{height:170px}.pp-exo .pp-schema img{height:100%;object-fit:contain}.planif .pp-schema.is-small{width:200px;max-width:100%;margin:8px 0}.pp-notes,.secure-dialog .field-sheet .pp-notes{white-space:pre-line}.pp-tests{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;margin:6px 0 10px}.pp-tests p{margin:0;color:var(--ink);font-weight:600}.field-sheet .pp-schema{display:block;width:min(380px,100%);margin:6px 0;padding:0;border:0;background:none;cursor:default}.fs-tests td{height:30px}.fs-tests small{color:#58665d;font-size:11px}
    .pl-paint{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0}.pl-pop-box .pl-paint{margin:0;padding:4px 14px 12px}html body .pl-paint button[data-paint]:not(.is-text){width:28px;height:28px;min-height:0;padding:0;border:1px solid #0003;border-radius:50%;cursor:pointer}html body .pl-paint button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:2px}.pl-paint input[type=color]{width:34px;height:30px;padding:1px;border:1px solid #8a938d;border-radius:7px;background:none;cursor:pointer}html body .pl-paint .is-text{width:auto;min-height:28px;padding:0 6px;border:0;background:none;color:inherit;font-size:13px;text-decoration:underline;cursor:pointer}
    .fx{--fx:#8a938d;--fh:var(--drop,#f2f2f2);--fb:var(--bg,#fff);--fi:var(--ink,#1d2c26)}.field-sheet .fx{--fh:#f2f2f2;--fb:#fff;--fi:#1d2c26}.planif .fx{--fh:color-mix(in srgb,var(--ink) 8%,var(--bg))}.fx-page{min-width:0;container-type:inline-size}
    .fx-head{display:grid;grid-template-columns:92px minmax(0,1fr) minmax(0,1.9fr);border:1px solid var(--fx);background:var(--fb);color:var(--fi)}.fx-logo{grid-row:1/4;width:70px;height:70px;margin:auto;object-fit:contain}.fx-h{display:grid;grid-template-columns:112px minmax(0,1fr);border-left:1px solid var(--fx)}.fx-h:nth-of-type(n+3){border-top:1px solid var(--fx)}.fx-h span,.fx-cell h4,.fx-small span{display:flex;align-items:center;justify-content:center;margin:0;padding:5px 6px;background:var(--fh);color:var(--fi);font:italic 700 12.5px/1.25 'Inter','Segoe UI',system-ui,sans-serif;text-align:center}.fx-h b,.fx-small b,.fx-gear b{display:block;padding:5px 7px;font-weight:600;text-align:center;font-size:13px;overflow-wrap:anywhere}.fx-small b,.fx-gear b{font-weight:400;font-size:12px}.fx-small b{padding:5px 2px}
    .fx-gear{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));margin:12px 0;border:1px solid var(--fx);background:#fff;color:#1d2c26}.fx-gear>*{display:grid;justify-items:center;align-content:start;gap:2px;padding:5px 2px;font-size:11.5px;color:#1d2c26;text-align:center}.fx-gear>*+*{border-left:1px solid #c9cfca}.fx-gear svg{max-width:100%}
    .fx-grid{display:grid;grid-template-columns:32px minmax(0,28fr) minmax(0,28fr) minmax(0,41fr);border:1px solid var(--fx);background:var(--fb);color:var(--fi)}.fx-org{display:grid;place-items:center;background:color-mix(in srgb,var(--fi) 16%,var(--fb))}.fx-org span{writing-mode:vertical-rl;transform:rotate(180deg);font:700 13px 'Inter','Segoe UI',system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase}.fx-col{display:flex;flex-direction:column;min-width:0;border-left:1px solid var(--fx)}.fx-cell{display:flex;flex-direction:column}.fx-cell+.fx-cell h4{border-top:1px solid var(--fx)}.fx-cell h4{border-bottom:1px solid var(--fx);text-transform:uppercase}.fx-cell.is-grow{flex:1}.fx-text{min-height:30px;padding:6px 8px;font-size:13px;line-height:1.4;white-space:pre-line;overflow-wrap:anywhere}strong.fx-title{display:block;padding:6px 8px 0;font-size:14px}
    .fx-smalls{display:grid;grid-template-columns:1fr .8fr 1.35fr 1fr}.fx-small{display:block;min-width:0;border-bottom:1px solid var(--fx)}.fx-small+.fx-small{border-left:1px solid var(--fx)}.fx-small span{padding:5px 2px;border-bottom:1px solid var(--fx);font-size:11.5px;text-transform:uppercase}.fx-field{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:170px;padding:8px;background:#c4d79b}.fx-field .pp-schema,.planif .fx-field .pp-schema,.field-sheet .fx-field .pp-schema{width:100%;margin:0;background:none}.fx-field .pp-schema img{max-height:380px;object-fit:contain}
    .planif .fx input,.planif .fx textarea{display:block;width:100%;min-width:0;min-height:32px;margin:0;padding:6px 8px;border:0;border-radius:0;background:transparent;color:var(--fi);font:400 13.5px/1.4 'Inter','Segoe UI',system-ui,sans-serif}.planif .fx-h input,.planif .fx-h textarea,.planif .fx-small input,.planif .fx-gear input{text-align:center}.planif .fx-gear input{min-height:26px;padding:2px;color:#1d2c26;font-size:12.5px;border-top:1px solid #c9cfca}.planif .fx textarea{flex:1;resize:none;overflow:hidden}.planif .fx textarea.fx-title{flex:none;padding-bottom:0;font-weight:700;font-size:14px}.planif .fx-grid input:hover,.planif .fx-grid textarea:hover,.planif .fx-head input:hover{background:var(--hover)}.planif .fx input:focus,.planif .fx textarea:focus{outline:2px solid #3987e5;outline-offset:-2px}.planif .fx input::placeholder,.planif .fx textarea::placeholder{color:var(--soft)}.planif .fx-gear input::placeholder{color:#58665d}
    .pp-part.fx{margin-bottom:16px}.planif .pp-part-head button:disabled{opacity:.3}.planif .fx .pp-part-fields input,.planif .fx .pp-part-fields select{border:1px solid var(--line);border-radius:8px;background:var(--bg)}.fx-more{margin-top:8px;font-size:13px}.fx-more summary{padding:6px 0;color:var(--soft);cursor:pointer}.fx-more .pp-btn{margin-top:10px}.planif .fx .pp-link input{width:18px;min-height:18px;height:18px}.fx .pp-soft{margin:8px 0 0}
    .pp-switch{display:flex;gap:3px;margin-bottom:10px;padding:3px;border-radius:9px;background:var(--panel);border:1px solid var(--line)}.planif .pp-switch button{flex:1;min-height:34px;padding:4px 6px;border-radius:7px;font-size:13px;color:var(--soft)}.planif .pp-switch button[aria-pressed=true]{background:var(--ink);color:var(--bg);font-weight:600}.pp-pick.is-sessions{max-height:62vh}.pp-pick details{border:1px solid var(--line);border-radius:8px;background:var(--panel)}.pp-pick summary{padding:9px 12px;font-size:13px;cursor:pointer}.pp-pick details[open]{padding-bottom:8px}.planif .pp-pick details button{display:block;width:calc(100% - 16px);margin:6px 8px 0;border-left-width:1px;background:var(--bg)}.planif .pp-pick .is-all{font-weight:600;text-align:center}
    .fx-schemas{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;max-height:52vh;overflow:auto}.fx-schemas button{padding:6px;border:1px solid #d9dfda;border-radius:8px;background:#fff;color:#1d2c26;font:inherit;text-align:left;cursor:pointer}.fx-schemas img{display:block;width:100%;height:86px;object-fit:contain;background:#c4d79b}.fx-schemas small{display:block;margin-top:4px;font-size:12px}html.theme-dark dialog .fx-schemas img{filter:none}html body dialog.is-fiche{width:min(1100px,calc(100vw - 20px))}
    @container(max-width:720px){.fx-grid{grid-template-columns:minmax(0,1fr)}.fx-org{display:none}.fx-col{border-left:0}.fx-col+.fx-col{border-top:1px solid var(--fx)}.fx-head{grid-template-columns:minmax(0,1fr)}.fx-logo{display:none}.fx-h{border-left:0}.fx-h:nth-of-type(n+2){border-top:1px solid var(--fx)}.fx-gear{grid-template-columns:repeat(4,minmax(0,1fr))}.fx-gear>*{border-bottom:1px solid #c9cfca}}
    @media(max-width:760px){.planif .fx input,.planif .fx textarea,.planif .fx select{font-size:16px!important}dialog .fx-grid,dialog .fx-head{grid-template-columns:minmax(0,1fr)}dialog .fx-org,dialog .fx-logo{display:none}dialog .fx-col,dialog .fx-h{border-left:0}dialog .fx-col+.fx-col,dialog .fx-h:nth-of-type(n+2){border-top:1px solid var(--fx)}dialog .fx-gear{grid-template-columns:repeat(4,minmax(0,1fr))}html body .pl-paint button[data-paint]:not(.is-text){width:34px;height:34px}}
    @media print{.full-sheet .fx-small b{font-size:11px}.full-sheet .fx-gear>*{font-size:10px}.full-sheet .field-sheet>p,.full-sheet .fs-part>p{margin:4px 0;font-size:12px}.full-sheet strong.fx-title{font-size:12.5px}.full-sheet .fx-gear{margin:6px 0}.full-sheet .fx,.full-sheet .fx *{print-color-adjust:exact;-webkit-print-color-adjust:exact}.full-sheet .fx-field{min-height:120px}.full-sheet .fx-field .pp-schema{display:block!important}.full-sheet .fx-field .pp-schema img{max-height:230px}.full-sheet .fx-text{font-size:11px}.full-sheet .field-sheet h2{font-size:16px}}
    .planif .pp-card.is-open{border-color:var(--c);box-shadow:0 0 0 1px var(--c)}.pp-testgrid{max-height:70vh;overflow:auto;margin-bottom:12px}.pp-testgrid thead th{position:sticky;top:0;z-index:2;background:var(--bg)}.pp-table th[scope=row]{color:var(--ink);font-weight:500;white-space:nowrap}.pp-testgrid th:first-child{position:sticky;left:0;z-index:1;background:var(--bg)}.pp-testgrid thead th:first-child{z-index:3}.pp-testgrid input{width:88px;min-height:38px;padding:6px 9px;border:1px solid var(--line);border-radius:7px;background:var(--panel);color:var(--ink);font:500 15px 'Inter','Segoe UI',system-ui,sans-serif}.pp-table small{color:var(--soft);font-size:12px}.pp-testgrid small{display:block;white-space:nowrap}.pp-trend{max-width:720px;margin:0 0 14px}.pp-trend figcaption{font-size:13px;color:var(--soft)}.pp-trend svg{display:block;width:100%}.pp-trend text{font-size:13px;font-weight:600;fill:var(--ink);text-anchor:middle}.pp-trend .is-soft{fill:var(--soft);font-weight:400}.tr-line{fill:none;stroke:var(--real);stroke-width:2}.tr-dot{fill:var(--real);stroke:var(--bg);stroke-width:2}.planif .pp-part-head .is-text{width:auto;padding:0 8px;font-size:13px}.pp-part.is-linked{margin-top:-10px;border-top-style:dashed;border-top-left-radius:0;border-top-right-radius:0}.pp-link{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px}.is-load{margin-top:8px}.pp-replace{display:grid;gap:7px;max-height:50vh;overflow:auto}.pp-replace button{padding:10px 12px;border:1px solid #d9dfda;border-radius:8px;background:#fff;color:#1d2c26;font:inherit;text-align:left;cursor:pointer}.pp-replace small{display:block;color:#58665d}.pp-sets{display:flex;flex-wrap:wrap;gap:8px}
    .pp-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}.pp-field{display:grid;gap:5px;margin:12px 0;font-size:13px;color:var(--soft)}.planif .pp-field textarea,.planif .pp-field select,.pp-filters input,.pp-filters select,.pp-build-info select,.pp-part-fields input,.pp-part-fields select{width:100%;min-height:38px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:400 14px 'Inter','Segoe UI',system-ui,sans-serif}.pp-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}.pp-filters>*{flex:1 1 180px;max-width:360px}
    .pp-exo{display:flex;flex-direction:column;gap:5px;padding:14px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}.pp-exo header{display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between}.pp-exo p{margin:0;font-size:13px}.pp-exo .pp-dose{color:var(--ink);font-weight:600}.pp-exo .pp-actions{margin-top:auto;padding-top:6px}
    .pp-build-info{display:flex;flex-wrap:wrap;align-items:end;gap:14px;margin-bottom:18px}.pp-build-info label{display:grid;gap:4px;font-size:13px;color:var(--soft)}#build-total{margin:0;padding:8px 14px;border-radius:8px;background:var(--panel);color:var(--ink);font-weight:650}#build-total.is-over{background:#a32338;color:#fff}.pp-builder{display:grid;grid-template-columns:300px minmax(0,1fr);gap:24px;align-items:start}.pp-side{position:sticky;top:0}.pp-side .pp-filters{margin-top:12px}.pp-pick{display:grid;gap:6px;max-height:55vh;overflow:auto}.planif .pp-pick button{padding:9px 12px;border:1px solid var(--line);border-left:5px solid var(--c);border-radius:8px;background:var(--panel);text-align:left;font-size:13px}.planif .pp-pick button:hover{border-color:var(--c)}.pp-pick small{display:block;font-size:12px;color:var(--soft)}.pp-phase{padding-bottom:16px}.pp-phase h3{display:flex;justify-content:space-between;padding-bottom:6px;border-bottom:1px solid var(--line)}.pp-phase h3 span{font-size:13px;font-weight:400;color:var(--soft)}.pp-part{padding:12px;margin-bottom:10px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}.pp-part-head{display:flex;justify-content:space-between;gap:10px;align-items:start}.pp-part-head span{display:flex}.planif .pp-part-head button{width:34px;height:34px;font-size:17px;color:var(--soft)}.pp-part-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}.pp-part-fields label{display:grid;gap:3px;font-size:12px;color:var(--soft)}.pp-soft{font-size:13px;color:var(--soft)}
    .pp-players{display:grid;border-top:1px solid var(--line)}.pp-players article{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:14px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}.pp-players small,.pp-stages small{display:block;font-size:13px;color:var(--soft)}.pp-level{display:inline-block;padding:3px 10px;border-radius:999px;color:#14201a;font-size:13px;font-weight:600;background:#a5ecb8}.l-light{background:#f3d362}.l-adapted{background:#f49a52}.l-indiv{background:#f07f7d}.pp-stages{display:grid;gap:9px;margin:0;padding-left:20px;font-size:14px}.pp-stages li{color:var(--soft)}.pp-stages .is-done strong{text-decoration:line-through}.pp-stages .is-now,.pp-stages .is-now strong{color:var(--ink)}
    html body dialog.pp-wide{width:min(900px,calc(100vw - 20px));max-width:none}.pp-rows{display:grid;gap:8px;margin:10px 0}.pp-rows h3{margin:8px 0 0;font-size:14px}.pp-row{display:grid;grid-template-columns:2fr 1.5fr 80px 70px 1.7fr 34px;gap:8px;align-items:end}.pp-row.is-fill{grid-template-columns:26px 2fr 1.2fr 100px 80px 70px}.pp-row label,.pp-picks label{display:grid;gap:3px;min-width:0;font-size:12px;color:#58665d}.pp-row input:not([type=checkbox]),.pp-row select,.pp-picks select{width:100%;min-width:0;min-height:36px;padding:5px 8px;border:1px solid #d9dfda;border-radius:7px;background:#fff;font-size:13px}.pp-row .pp-on{padding-bottom:8px}.pp-row .pp-on input{width:20px;height:20px}.pp-row>button{height:36px;border:0;background:none;font-size:20px;cursor:pointer}.pp-picks{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
    .pp-checks,.pp-choices{display:flex;flex-wrap:wrap;gap:8px 16px;margin:12px 0;padding:0;border:0;font-size:13px}.pp-checks legend,.pp-choices legend{margin-bottom:6px;font-size:12px;color:#58665d}.pp-checks label{display:flex;gap:6px;align-items:center}.pp-choices{display:grid}.pp-choices label{display:flex;gap:10px;align-items:flex-start}.pp-choices small{display:block;color:#58665d}
    .field-sheet{font-size:15px;line-height:1.5;color:#1d2c26}.field-sheet h2{margin:0;font-size:21px}.secure-dialog .field-sheet p{margin:4px 0;font-size:15px;color:#1d2c26}.field-sheet h3{margin:16px 0 6px;padding-bottom:3px;border-bottom:2px solid #8e1b2c;font-size:16px}.fs-part{margin-bottom:10px;break-inside:avoid}.field-sheet table{width:100%;border-collapse:collapse;font-size:14px}.field-sheet th,.field-sheet td{padding:5px 8px;border:1px solid #d9dfda;text-align:left;vertical-align:top}.field-sheet ul{margin:0;padding-left:20px}
    .planif .pl-event.is-draft{background:color-mix(in srgb,var(--c) 28%,var(--bg));color:var(--ink);border:1px dashed var(--c)}.pl-event.is-draft small{color:var(--soft)}
    @media(max-width:760px){.pl-page{padding:14px 12px 24px}.pp-builder{grid-template-columns:minmax(0,1fr)}.pp-side{position:static}.pp-pick{max-height:230px}.pp-players article{grid-template-columns:1fr auto}.pp-players article>div:first-child{grid-column:1/-1}.planif .pp-btn{min-height:42px}.an-row{grid-template-columns:104px auto}.an-label{padding:7px;font-size:12px}.pp-row,.pp-row.is-fill{grid-template-columns:repeat(3,minmax(0,1fr));padding-bottom:10px;border-bottom:1px solid #e2e8e1}.pp-row label:nth-of-type(1),.pp-row.is-fill label:nth-of-type(2){grid-column:1/-1}.pp-row.is-fill .pp-on{grid-column:1/-1;padding:0}.pp-weeks{grid-template-columns:minmax(0,1fr)}}
  </style>`);

  // Calendrier mensuel des séances et des matchs (feuilles de match), navigation mois par mois.
  // matchesOnly : version de l’onglet Matchs (matchs seuls, couleur par équipe, filtre d’équipe respecté).
  function renderCalendar(matchesOnly = false) {
    const [year, month] = calendarMonth.split('-').map(Number);
    const first = new Date(year, month - 1, 1, 12);
    const daysInMonth = new Date(year, month, 0).getDate();
    const offset = (first.getDay() + 6) % 7; // lundi en premier
    const today = todayKey();
    const key = (day) => `${calendarMonth}-${String(day).padStart(2, '0')}`;
    const events = new Map();
    const push = (date, html) => { if (date.startsWith(calendarMonth)) (events.get(date) || events.set(date, []).get(date)).push(html); };
    const calendarMatches = (admin.matches || []).filter((match) => !matchesOnly || !matchTeamFilter || match.team === matchTeamFilter);
    if (!matchesOnly) admin.sessions.forEach((session) => push(session.session_date, `<button type="button" class="cal-event ${isMatch(session) ? 'cal-match-session' : 'cal-training'}" data-action="view-session" data-id="${html(session.id)}" title="${html(session.title)}">${isMatch(session) ? 'Match' : 'Entr.'}<span>${html(session.title)}</span></button>`));
    calendarMatches.forEach((match) => push(match.match_date, `<button type="button" class="cal-event ${matchesOnly ? `team-badge-cal team-${html(match.team)}` : 'cal-game'}" data-action="view-match" data-id="${html(match.id)}" title="${html(`${match.team} · ${matchTitle(match)}`)}">${matchesOnly && matchResult(match) ? `<b class="cal-result result-${matchResult(match)}">${matchResult(match)}</b>` : ''}${html(match.team)}<span>${html(match.opponent)}${matchResult(match) ? ` ${scoreText(match)}` : ''}</span></button>`));
    const cells = [];
    for (let index = 0; index < offset; index += 1) cells.push('<div class="cal-day cal-out"></div>');
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = key(day);
      const list = events.get(date) || [];
      cells.push(`<div class="cal-day ${date === today ? 'cal-today' : ''} ${list.length ? 'cal-busy' : ''}"><span class="cal-num">${day}</span>${list.join('')}</div>`);
    }
    while (cells.length % 7) cells.push('<div class="cal-day cal-out"></div>');
    const title = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(first);
    const count = admin.sessions.filter((session) => session.session_date.startsWith(calendarMonth)).length;
    const games = calendarMatches.filter((match) => match.match_date.startsWith(calendarMonth)).length;
    const summary = matchesOnly ? `${games} match${games === 1 ? '' : 's'}${matchTeamFilter ? ` ${matchTeamFilter}` : ''}` : `${count} séance${count === 1 ? '' : 's'} · ${games} match${games === 1 ? '' : 's'}`;
    const legend = matchesOnly
      ? TEAMS.filter((team) => !matchTeamFilter || team === matchTeamFilter).map((team) => `<i class="team-${team}"></i>${team}`).join(' ')
      : '<i class="cal-training"></i>Entraînement <i class="cal-match-session"></i>Séance match <i class="cal-game"></i>Feuille de match';
    return `<section class="secure-panel calendar"><div class="cal-head"><button class="btn button-secondary secure-small" data-action="cal-move" data-step="-1" aria-label="Mois précédent">‹</button><div><h2>${title.charAt(0).toUpperCase() + title.slice(1)}</h2><p>${summary}</p></div><button class="btn button-secondary secure-small" data-action="cal-move" data-step="1" aria-label="Mois suivant">›</button></div><div class="cal-actions"><button class="btn button-secondary secure-small" data-action="cal-today">Aujourd’hui</button><span class="cal-legend">${legend}</span></div><div class="cal-grid">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((name) => `<div class="cal-weekday">${name}</div>`).join('')}${cells.join('')}</div></section>`;
  }

  // Volet Séances : toutes les séances, regroupées par mois, avec recherche et filtres.
  function renderSessions() {
    const order = (session) => `${session.session_date}|${session.created_at}`;
    const sessions = [...admin.sessions].sort((a, b) => order(b).localeCompare(order(a)));
    const wellnessCount = new Map();
    admin.responses.forEach((item) => wellnessCount.set(item.session_id, (wellnessCount.get(item.session_id) || 0) + 1));
    const workloadCount = new Map();
    admin.workloadResponses.forEach((item) => workloadCount.set(item.session_id, (workloadCount.get(item.session_id) || 0) + 1));
    const months = [...new Set(sessions.map((session) => session.session_date.slice(0, 7)))];
    const count = (done, expected) => {
      const tone = !expected ? '' : done >= expected ? 'count-done' : done ? 'count-partial' : 'count-none';
      return `<span class="session-count ${tone}">${done} / ${expected}</span>`;
    };
    const rows = months.map((month) => {
      const inMonth = sessions.filter((session) => session.session_date.startsWith(month));
      return `<tr class="session-month" data-month="${month}"><td colspan="7">${monthLabel(month)}</td></tr>${inMonth.map((session) => {
        const expected = expectedPlayers(session);
        const type = isMatch(session) ? 'Match' : 'Entraînement';
        const search = `${session.title} ${dateText(session.session_date)} ${type}`.toLowerCase();
        const open = session.status === 'open';
        return `<tr class="secure-row-click session-row" data-action="view-session" data-id="${html(session.id)}" data-month="${month}" data-type="${isMatch(session) ? 'match' : 'training'}" data-status="${open ? 'open' : 'closed'}" data-search="${html(search)}"><td data-label="Date">${dateText(session.session_date)}</td><td data-label="Séance"><strong>${html(session.title)}</strong></td><td data-label="Type">${type}</td><td data-label="Wellness">${count(wellnessCount.get(session.id) || 0, expected)}</td><td data-label="Charge">${count(workloadCount.get(session.id) || 0, expected)}</td><td data-label="Statut"><span class="secure-tag ${open ? 'tag-open' : ''}">${open ? 'Ouverte' : 'Clôturée'}</span></td><td class="session-actions"><div class="secure-actions"><button class="btn button-secondary secure-small" data-action="edit-session" data-id="${html(session.id)}">Modifier</button>${session.shared_token ? `<button class="btn button-secondary secure-small" data-action="show-link" data-id="${html(session.id)}">Lien</button>` : ''}<button class="btn button-secondary secure-small" data-action="${open ? 'close-session' : 'reopen-session'}" data-id="${html(session.id)}">${open ? 'Clôturer' : 'Rouvrir'}</button><button class="btn button-secondary secure-small session-delete" data-action="delete-session" data-id="${html(session.id)}" aria-label="Supprimer ${html(session.title)}">Supprimer</button></div></td></tr>`;
      }).join('')}`;
    }).join('');
    const option = (value, label, current) => `<option value="${html(value)}" ${current === value ? 'selected' : ''}>${html(label)}</option>`;
    const filters = `<div class="session-filters"><input type="search" data-session-filter="q" placeholder="Rechercher une séance (tous les mois)" value="${html(sessionFilters.q)}" aria-label="Rechercher une séance dans tous les mois"><select data-session-filter="type" aria-label="Type">${option('', 'Tous les types', sessionFilters.type)}${option('training', 'Entraînements', sessionFilters.type)}${option('match', 'Matchs', sessionFilters.type)}</select><select data-session-filter="status" aria-label="Statut">${option('', 'Tous les statuts', sessionFilters.status)}${option('open', 'Ouvertes', sessionFilters.status)}${option('closed', 'Clôturées', sessionFilters.status)}</select></div>`;
    return `<div class="secure-title"><div><h1>Séances</h1><p><span id="session-visible-count">${sessions.length}</span> séance${sessions.length === 1 ? '' : 's'}</p></div><div class="secure-actions"><button class="btn button-secondary" data-action="export-period">Exporter</button><button class="btn" data-action="new-session">+ Nouvelle séance</button></div></div>${renderCalendar()}<section class="secure-panel"><div class="session-month-nav"><button class="btn button-secondary secure-small" type="button" data-action="cal-move" data-step="-1">‹ Mois précédent</button><div><strong>${html(monthLabel(calendarMonth))}</strong><span class="secure-muted" id="session-month-hint">${sessionFilters.q.trim() ? 'Recherche dans tous les mois' : 'Séances du mois'}</span></div><button class="btn button-secondary secure-small" type="button" data-action="cal-move" data-step="1">Mois suivant ›</button></div>${filters}<div class="tablewrap"><table class="secure-table sessions-table"><thead><tr><th>DATE</th><th>SÉANCE</th><th>TYPE</th><th>WELLNESS</th><th>CHARGE</th><th>STATUT</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="secure-muted">Aucune séance enregistrée.</td></tr>'}<tr class="session-empty" hidden><td colspan="7" class="secure-muted">Aucune séance ce mois-ci. Utilise les flèches pour voir les autres mois, ou la recherche.</td></tr></tbody></table></div></section>`;
  }

  // Filtre les lignes déjà affichées, sans re-rendre la page (le champ de recherche garde le focus).
  function applySessionFilters() {
    const query = sessionFilters.q.trim().toLowerCase();
    let visible = 0;
    const visibleMonths = new Set();
    many('.session-row').forEach((row) => {
      const show = (!query || row.dataset.search.includes(query))
        && (!sessionFilters.type || row.dataset.type === sessionFilters.type)
        && (query ? true : row.dataset.month === calendarMonth)
        && (!sessionFilters.status || row.dataset.status === sessionFilters.status);
      row.hidden = !show;
      if (show) {
        visible += 1;
        visibleMonths.add(row.dataset.month);
      }
    });
    many('.session-month').forEach((row) => { row.hidden = !visibleMonths.has(row.dataset.month); });
    const empty = one('.session-empty');
    if (empty) { empty.hidden = visible > 0; empty.firstElementChild.textContent = query ? 'Aucune séance ne correspond à la recherche.' : 'Aucune séance ce mois-ci. Utilise les flèches pour voir les autres mois, ou la recherche.'; }
    const hint = one('#session-month-hint');
    if (hint) hint.textContent = query ? 'Recherche dans tous les mois' : 'Séances du mois';
    const counter = one('#session-visible-count');
    if (counter) counter.textContent = visible;
  }


  function renderPlayers() {
    const players = admin.players.filter((player) => player.active !== showArchivedPlayers);
    // Tableau récapitulatif, comme la feuille « Effectif » de l’Excel.
    const percent = (value) => (value === null ? '—' : `${fr(value, 0)} %`);
    const rows = players.map((player) => {
      const metrics = latestMetrics(player.id);
      const stats = playerSeasonStats(player);
      const delta = metrics.vmiDelta === null ? '—' : `<span class="${metrics.vmiDelta > 0 ? 'delta-up' : metrics.vmiDelta < 0 ? 'delta-down' : ''}">${signed(metrics.vmiDelta)}</span>`;
      return `<tr><td>${playerLink(player)}</td><td>${html(player.shirt_number ?? '—')}</td><td>${html(player.position || '—')}</td><td><strong>${metrics.vmi === null ? '—' : fr(metrics.vmi)}</strong></td><td>${delta}</td><td>${stats.trainingPresent}</td><td>${stats.trainingAbsent}</td><td>${stats.trainingInjured}</td><td><strong>${percent(stats.trainingRate)}</strong></td>${admin.matchesSchemaReady ? (() => {
        const games = playerMatchStats(player.id);
        return `<td>${games.matches}</td><td>${games.byTeam.U14R1}</td><td>${games.byTeam.U15D2 + games.byTeam.U15R1}</td><td>${games.byTeam.Amical}</td><td><strong>${games.minutes}</strong></td><td>${games.goals}</td><td>${games.assists}</td>`;
      })() : `<td>${stats.matchCalled}</td><td>${stats.matchNotCalled}</td><td>${stats.u14Minutes}</td><td>${stats.u15Minutes}</td><td><strong>${stats.totalMinutes}</strong></td>`}<td><div class="secure-actions"><button class="btn button-secondary secure-small" data-action="edit-player" data-id="${html(player.id)}">Modifier</button><button class="btn button-secondary secure-small" data-action="${player.active ? 'archive-player' : 'restore-player'}" data-id="${html(player.id)}">${player.active ? 'Retirer' : 'Réintégrer'}</button></div></td></tr>`;
    }).join('');
    // Classement au choix : VMI, évolution de VMI, poids, taille, taux de présence aux entraînements, temps de jeu.
    const lastMeasure = (player, field) => {
      const row = measurementsFor(player.id).filter((item) => numberOrNull(item[field]) !== null).at(-1);
      return row ? { value: Number(row[field]), detail: dateText(row.measured_on) } : null;
    };
    const RANKINGS = {
      vmi: { label: 'VMI', unit: 'km/h', digits: 1, extra: 'VITESSE (M/S)', needs: 'profile', get: (player) => { const m = lastMeasure(player, 'vmi'); return m && { ...m, extra: fr(m.value / 3.6, 2) }; } },
      vmiDelta: { label: 'Évolution VMI', unit: 'km/h', digits: 1, signed: true, needs: 'profile', get: (player) => { const value = latestMetrics(player.id).vmiDelta; return value === null ? null : { value, detail: 'depuis le test précédent' }; } },
      weight: { label: 'Poids', unit: 'kg', digits: 1, needs: 'profile', get: (player) => lastMeasure(player, 'weight_kg') },
      height: { label: 'Taille', unit: 'cm', digits: 0, needs: 'profile', get: (player) => lastMeasure(player, 'height_cm') },
      presence: { label: 'Présence entraînements', unit: '%', digits: 0, get: (player) => { const stats = playerSeasonStats(player); return stats.trainingRate === null ? null : { value: stats.trainingRate, detail: `${stats.trainingPresent} / ${stats.trainingTotal} séances` }; } },
      minutes: { label: 'Temps de jeu', unit: 'min', digits: 0, needs: 'matches', get: (player) => { const stats = playerMatchStats(player.id); return { value: stats.minutes, detail: `${stats.matches} match${stats.matches <= 1 ? '' : 's'}` }; } },
    };
    const available = Object.entries(RANKINGS).filter(([, config]) => (config.needs === 'profile' ? admin.profileSchemaReady : config.needs === 'matches' ? admin.matchesSchemaReady : true));
    if (!available.some(([key]) => key === rankingMetric)) rankingMetric = available[0]?.[0] || 'presence';
    const metric = RANKINGS[rankingMetric];
    const ranking = players.map((player) => ({ player, result: metric.get(player) })).filter(({ result }) => result && Number.isFinite(result.value))
      .sort((a, b) => b.result.value - a.result.value || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const format = (value) => (metric.signed ? signed(value, metric.digits) : fr(value, metric.digits));
    const rankingRows = ranking.map(({ player, result }, index) => `<tr><td>${index + 1}</td><td>${playerLink(player)}</td><td><strong class="${metric.signed ? (result.value > 0 ? 'delta-up' : result.value < 0 ? 'delta-down' : '') : ''}">${format(result.value)} ${metric.unit}</strong></td><td class="secure-muted">${html(result.detail || '')}</td>${metric.extra ? `<td>${result.extra}</td>` : ''}</tr>`).join('');
    const picker = `<div class="team-filter" role="group" aria-label="Type de classement">${available.map(([key, config]) => `<button class="btn ${key === rankingMetric ? '' : 'button-secondary'} secure-small" data-action="ranking-metric" data-metric="${key}">${config.label}</button>`).join('')}</div>`;
    const rankingPanel = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">CLASSEMENT</p><h2>${metric.label}</h2></div></div>${picker}<div class="tablewrap"><table class="secure-table"><thead><tr><th>#</th><th>JOUEUR</th><th>${metric.label.toUpperCase()}</th><th>DÉTAIL</th>${metric.extra ? `<th>${metric.extra}</th>` : ''}</tr></thead><tbody>${rankingRows || `<tr><td colspan="5" class="secure-muted">Aucune donnée pour ce classement.</td></tr>`}</tbody></table></div></section>`;
    return `<div class="secure-title"><div><p class="eyebrow page-label">EFFECTIF DU GROUPE</p><h1>Joueurs U14</h1></div><div class="secure-actions"><button class="btn button-secondary" data-action="import-players">Importer une liste</button><button class="btn" data-action="new-player">+ Ajouter un joueur</button></div></div>${renderAccountsBanner()}<section class="secure-panel"><div class="secure-actions" style="margin-bottom:12px"><button class="btn ${!showArchivedPlayers?'':'button-secondary'} secure-small" data-action="show-active">Effectif actif</button><button class="btn ${showArchivedPlayers?'':'button-secondary'} secure-small" data-action="show-archived">Joueurs retirés</button></div><div class="tablewrap"><table class="secure-table roster-table"><thead><tr><th>JOUEUR</th><th>N°</th><th>POSTE</th><th>VMI</th><th>ÉVOL.</th><th>PRÉS.</th><th>ABS.</th><th>BLESS.</th><th>% PRÉS.</th>${admin.matchesSchemaReady ? '<th>MATCHS</th><th>MIN U14R1</th><th>MIN U15</th><th>MIN AMICAL</th><th>MIN TOTAL</th><th>BUTS</th><th>PASSES</th>' : '<th>CONVOQ.</th><th>NON CONV.</th><th>MIN U14R1</th><th>MIN U15D2</th><th>MIN TOTAL</th>'}<th></th></tr></thead><tbody>${rows || '<tr><td colspan="17" class="secure-muted">Aucun joueur dans cette liste.</td></tr>'}</tbody></table></div></section>${rankingPanel}${showArchivedPlayers ? "" : `${renderGrowthPanel()}${renderInjuryReport()}`}`;
  }

  function openManualResponseDialog(sessionId, playerId, kind) {
    const session = admin.sessions.find((item) => item.id === sessionId);
    const player = admin.players.find((item) => item.id === playerId);
    const questions = kind === 'workload'
      ? (session?.workload_snapshot || []).filter((question) => question.metricKey !== 'duration_minutes')
      : session?.form_snapshot || [];
    if (!session || !player || !questions.length) return;
    const title = kind === 'workload' ? 'Saisie manuelle · charge' : 'Saisie manuelle · wellness';
    const fields = questions.map((question, index) => {
      const required = question.required ? 'required' : '';
      let control = '';
      if (question.type === 'scale') {
        const values = Array.from({ length: question.scaleMax - question.scaleMin + 1 }, (_, offset) => question.scaleMin + offset);
        control = `<select data-entry-question="${html(question.id)}" ${required}><option value="">Choisir</option>${values.map((value) => `<option value="${value}">${value}</option>`).join('')}</select>`;
      } else if (question.type === 'number') {
        const duration = question.metricKey === 'duration_minutes';
        control = `<input data-entry-question="${html(question.id)}" type="number" min="${duration ? 1 : 0}" max="${duration ? 300 : 1000}" step="1" ${required}>`;
      } else if (question.type === 'single_choice') {
        control = `<select data-entry-question="${html(question.id)}" ${required}><option value="">Choisir</option>${question.options.map((option) => `<option value="${html(option)}">${html(option)}</option>`).join('')}</select>`;
      } else {
        control = `<textarea data-entry-question="${html(question.id)}" maxlength="500" rows="2" ${required}></textarea>`;
      }
      return `<label class="secure-field">${index + 1}. ${html(question.prompt)}${control}</label>`;
    }).join('');
    const matchEntry = kind === 'workload' && isMatch(session);
    const minutesField = matchEntry
      ? `<label class="secure-field">Temps de jeu (minutes)<input name="played_minutes" type="number" min="1" max="300" step="1" value="${html(session.duration_minutes ?? '')}" required></label>`
      : '';
    const dialog = openDialog(`<form id="manual-response-form"><h2>${title}</h2><p>${html(player.display_name)} · ${dateText(session.session_date)} · ${html(session.title)}</p>${minutesField}${fields}${kind === 'wellness' ? '<label class="secure-field">Note au staff<textarea name="note" maxlength="240" rows="2"></textarea></label>' : ''}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#manual-response-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const answers = {};
      for (const question of questions) {
        const field = one(`[data-entry-question="${question.id}"]`, dialog);
        const value = field.value;
        if (question.required && value === '') {
          one('#dialog-error', dialog).textContent = 'Complète les réponses requises avant l’enregistrement.';
          return;
        }
        if (value !== '') answers[question.id] = question.type === 'scale' || question.type === 'number' ? Number(value) : value;
      }
      let result;
      if (kind === 'workload') {
        const rpeQuestion = questions.find((question) => question.metricKey === 'rpe');
        const rpe = Number(rpeQuestion && answers[rpeQuestion.id]);
        if (!rpeQuestion || !Number.isFinite(rpe) || rpe < 0 || rpe > 10) {
          one('#dialog-error', dialog).textContent = 'Vérifie le RPE avant l’enregistrement.';
          return;
        }
        let durationMinutes = session.duration_minutes;
        if (matchEntry) {
          durationMinutes = Number(one('[name="played_minutes"]', dialog).value);
          if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
            one('#dialog-error', dialog).textContent = 'Le temps de jeu doit être compris entre 1 et 300 minutes.';
            return;
          }
        }
        result = await client.from('workload_responses').insert({ session_id: session.id, player_id: player.id, answers, duration_minutes: durationMinutes, rpe });
      } else {
        result = await client.from('wellness_responses').insert({ session_id: session.id, player_id: player.id, answers, note: one('[name="note"]', dialog)?.value.trim() || '' });
      }
      if (result.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Une réponse existe peut-être déjà.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
    };
  }

  // Saisie rapide du staff pour tout le groupe : présences ou RPE, sur un seul écran.
  function openQuickAttendanceDialog(sessionId) {
    const session = admin.sessions.find((item) => item.id === sessionId);
    if (!session) return;
    const statusOf = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
    const answered = new Set(admin.responses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    const players = admin.players.filter((player) => player.active || statusOf.has(player.id))
      .sort((a, b) => shortName(a.display_name).localeCompare(shortName(b.display_name), 'fr'));
    const choices = [['', 'À confirmer'], ...attendanceChoices(session)];
    const rows = players.map((player) => {
      const current = statusOf.get(player.id) || (answered.has(player.id) ? 'present' : '');
      return `<div class="quick-row" data-player-id="${html(player.id)}" data-current="${html(current)}" data-value="${html(current)}"><span class="quick-name">${html(player.display_name)}</span><div class="quick-choices" role="group" aria-label="${html(player.display_name)}">${choices.map(([value, label]) => `<button type="button" class="quick-choice q-${value || 'none'}" data-value="${value}" aria-pressed="${current === value}">${html(label)}</button>`).join('')}</div></div>`;
    }).join('');
    const dialog = openDialog(`<form id="quick-attendance-form" class="quick-form"><h2>${isMatch(session) ? 'Convocations' : 'Présences'} du groupe</h2><p class="secure-muted">${html(session.title)}, ${dateText(session.session_date)}</p><div class="quick-tools"><button class="btn button-secondary secure-small" type="button" data-quick-all="present">${isMatch(session) ? 'Tous convoqués' : 'Tous présents'}</button><span class="secure-muted">(seulement les joueurs « À confirmer »)</span></div><div class="quick-list">${rows}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const pick = (row, value) => {
      row.dataset.value = value;
      many('.quick-choice', row).forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.value === value)));
    };
    many('.quick-choice', dialog).forEach((button) => { button.onclick = () => pick(button.closest('.quick-row'), button.dataset.value); });
    one('[data-quick-all]', dialog).onclick = () => {
      many('.quick-row', dialog).forEach((row) => { if (!row.dataset.value) pick(row, 'present'); });
    };
    one('#quick-attendance-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const now = new Date().toISOString();
      const changes = many('.quick-row', dialog).map((row) => ({ session_id: session.id, player_id: row.dataset.playerId, status: row.dataset.value || null, updated_at: now, before: row.dataset.current }))
        .filter((item) => (item.status || '') !== item.before);
      if (!changes.length) { dialog.close(); return; }
      const button = one('button[type="submit"]', dialog);
      button.disabled = true;
      let queued = 0;
      for (const { before, ...item } of changes) {
        const result = navigator.onLine && !offlineMode ? await sendAttendance(item) : { error: { message: 'network' } };
        if (result.error && isNetworkError(result.error)) { queueAttendance(item); queued += 1; }
        else if (result.error) { one('#dialog-error', dialog).textContent = 'Certaines présences n’ont pas pu être enregistrées.'; button.disabled = false; return; }
      }
      dialog.close();
      if (!queued) await loadAdmin();
      renderAdmin();
      toast(queued ? 'Hors connexion : présences gardées sur le téléphone, envoi automatique au retour du réseau.' : `${changes.length} présence${changes.length > 1 ? 's' : ''} enregistrée${changes.length > 1 ? 's' : ''}.`);
    };
  }
  function openQuickRpeDialog(sessionId) {
    const session = admin.sessions.find((item) => item.id === sessionId);
    if (!session) return;
    const rpeQuestion = (session.workload_snapshot || []).find((question) => question.metricKey === 'rpe');
    if (!rpeQuestion) { toast('Cette séance n’a pas de question RPE.'); return; }
    const notExpected = new Set(['absent', 'not_called', 'injured', 'called_u15', 'called_u15r1']);
    const statusOf = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
    const done = new Set(admin.workloadResponses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    const players = admin.players.filter((player) => player.active && !done.has(player.id) && !notExpected.has(statusOf.get(player.id)))
      .sort((a, b) => shortName(a.display_name).localeCompare(shortName(b.display_name), 'fr'));
    if (!players.length) { toast('Tous les joueurs attendus ont déjà une charge.'); return; }
    const match = isMatch(session);
    const rpeOptions = (selected = '') => `<option value="">—</option>${Array.from({ length: 11 }, (_, value) => `<option value="${value}" ${String(value) === selected ? 'selected' : ''}>${value}</option>`).join('')}`;
    const rows = players.map((player) => `<div class="quick-row quick-rpe-row" data-player-id="${html(player.id)}"><span class="quick-name">${html(player.display_name)}</span><label class="quick-field">RPE<select data-quick-rpe>${rpeOptions()}</select></label>${match ? `<label class="quick-field">Minutes<input data-quick-minutes type="number" min="1" max="300" step="1" inputmode="numeric" value="${html(session.duration_minutes ?? '')}"></label>` : ''}</div>`).join('');
    const dialog = openDialog(`<form id="quick-rpe-form" class="quick-form"><h2>RPE du groupe</h2><p class="secure-muted">${html(session.title)}, ${dateText(session.session_date)} · joueurs attendus sans réponse${match ? '' : ` · durée ${session.duration_minutes ? `${session.duration_minutes} min` : 'non renseignée'}`}</p><div class="quick-tools"><label class="quick-field">Même RPE pour tous<select data-quick-rpe-all>${rpeOptions()}</select></label><span class="secure-muted">(remplit les cases vides)</span></div><div class="quick-list">${rows}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('[data-quick-rpe-all]', dialog).onchange = (event) => {
      many('[data-quick-rpe]', dialog).forEach((select) => { if (select.value === '') select.value = event.target.value; });
    };
    one('#quick-rpe-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const error = one('#dialog-error', dialog);
      const list = [];
      for (const row of many('.quick-rpe-row', dialog)) {
        const value = one('[data-quick-rpe]', row).value;
        if (value === '') continue;
        const rpe = Number(value);
        const minutes = match ? Number(one('[data-quick-minutes]', row).value) : session.duration_minutes;
        if (match && (!Number.isInteger(minutes) || minutes < 1 || minutes > 300)) { error.textContent = 'Le temps de jeu doit être compris entre 1 et 300 minutes.'; return; }
        list.push({ session_id: session.id, player_id: row.dataset.playerId, answers: { [rpeQuestion.id]: rpe }, duration_minutes: minutes, rpe });
      }
      if (!list.length) { error.textContent = 'Choisis au moins un RPE.'; return; }
      const { error: saveError } = await client.from('workload_responses').insert(list);
      if (saveError) { error.textContent = 'Enregistrement impossible. Une réponse existe peut-être déjà.'; return; }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast(`${list.length} RPE enregistré${list.length > 1 ? 's' : ''}.`);
    };
  }

  // ——— Mon profil (compte connecté) ———
  const ACCOUNT_ROLES = [['joueur', 'Joueur'], ['entraineur', 'Entraîneur'], ['preparateur_physique', 'Préparateur physique'], ['adjoint', 'Entraîneur adjoint'], ['parent', 'Parent']];

  // ——— Comptes joueurs et parents (validation par l’admin) ———
  const ACCOUNT_STATUS = { pending: 'En attente', approved: 'Validé', rejected: 'Refusé' };
  const ACCOUNT_ERRORS = {
    no_player: 'Choisis au moins une fiche joueur.',
    one_player_only: 'Un compte joueur ne peut être relié qu’à une seule fiche.',
    forbidden: 'Action réservée à l’administrateur.',
    profile_not_found: 'Ce compte n’existe plus.',
    self_delete: 'Tu ne peux pas supprimer ton propre compte.',
    staff_account: 'Seuls les comptes joueurs et parents peuvent être supprimés ici.',
    owner_only: 'Seul l’administrateur principal peut gérer les comptes staff.',
    owner_account: 'Le compte de l’administrateur principal ne peut pas être modifié ici.',
    self_review: 'Tu ne peux pas modifier ton propre accès.',
    missing_access: 'Choisis un niveau d’accès.',
  };
  // Message lisible pour une erreur levée par une fonction serveur (ex. « no_player »).
  const rpcMessage = (error, messages, fallback) => {
    const text = String(error?.message || '');
    const code = Object.keys(messages).find((key) => text.includes(key));
    return code ? messages[code] : fallback;
  };

  // Comptes joueurs/parents (le compte connecté et les comptes staff ne sont pas listés).
  const playerAccounts = () => (admin.accounts || []).filter((account) => account.user_id !== admin.account?.id && (account.role === 'joueur' || account.role === 'parent'));
  // Comptes staff (hors compte connecté et administrateur principal) : validés par l’administrateur principal.
  const staffAccounts = () => (admin.staffSchemaReady ? (admin.accounts || []).filter((account) => STAFF_ROLES.has(account.role) && account.user_id !== admin.account?.id && account.user_id !== admin.ownerId) : []);
  const accessOf = (userId) => (admin.teamMembers || []).find((member) => member.user_id === userId)?.access || '';
  const ACCESS_LABEL = { admin: 'Administrateur', staff: 'Staff · lecture seule' };
  // Demandes à traiter par le compte connecté (les comptes staff ne concernent que l’administrateur principal).
  const pendingAccounts = () => (admin.portalSchemaReady
    ? [...(admin.isOwner ? staffAccounts() : []), ...playerAccounts()].filter((account) => account.status === 'pending')
    : []);

  // Bandeau de l’onglet Effectif : signale les demandes de compte à traiter.
  function renderAccountsBanner() {
    const pending = pendingAccounts();
    if (!pending.length) return '';
    const names = pending.slice(0, 3).map((account) => html(account.full_name || account.email || 'Sans nom')).join(', ');
    return `<div class="account-banner" role="status"><span class="account-banner-dot" aria-hidden="true">${pending.length}</span><p><strong>${pending.length === 1 ? 'Nouvelle demande de compte' : `${pending.length} demandes de compte en attente`}</strong><span>${names}${pending.length > 3 ? '…' : ''}</span></p><button class="btn secure-small" data-action="open-accounts">Voir les demandes</button></div>`;
  }

  function renderAccountsPage() {
    if (!admin.portalSchemaReady) return '<div class="secure-title"><div><p class="eyebrow page-label">COMPTES</p><h1>Staff, joueurs et parents</h1></div></div><section class="secure-panel"><p class="secure-muted">Disponible après l’exécution du script Supabase « 2026-12-01_espace_joueurs.sql ».</p></section>';
    return `<div class="secure-title"><div><p class="eyebrow page-label">COMPTES</p><h1>Staff, joueurs et parents</h1><p class="help-text">Valide les demandes : niveau d’accès pour le staff, fiche joueur pour les joueurs et les parents (un parent peut suivre plusieurs enfants).</p></div></div>${renderStaffPanel()}${renderAccountsPanel()}`;
  }

  // Comptes staff : accès « Administrateur » (toutes les autorisations) ou « Staff » (lecture seule).
  function renderStaffPanel() {
    if (!admin.staffSchemaReady) return '';
    const accounts = staffAccounts();
    const order = { pending: 0, approved: 1, rejected: 2 };
    const sorted = [...accounts].sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || String(b.created_at).localeCompare(String(a.created_at)));
    const pending = accounts.filter((account) => account.status === 'pending').length;
    const rows = sorted.map((account) => {
      const access = account.status === 'approved' ? accessOf(account.user_id) : '';
      const id = html(account.user_id);
      const actions = !admin.isOwner
        ? '<span class="secure-muted">Réservé à l’administrateur principal</span>'
        : `${account.status === 'approved'
          ? `<button class="btn button-secondary secure-small" data-action="account-approve" data-id="${id}">Modifier l’accès</button><button class="btn button-secondary secure-small" data-action="account-reject" data-id="${id}">Retirer l’accès</button>`
          : `<button class="btn secure-small" data-action="account-approve" data-id="${id}">Valider</button>${account.status === 'pending' ? `<button class="btn button-secondary secure-small" data-action="account-reject" data-id="${id}">Refuser</button>` : ''}`}<button class="btn button-secondary secure-small" data-action="account-password" data-id="${id}">Mot de passe</button><button class="btn button-secondary secure-small account-delete" data-action="account-delete" data-id="${id}">Supprimer</button>`;
      return `<tr class="${account.status === 'pending' ? 'account-pending' : ''}"><td><strong>${html(account.full_name || 'Sans nom')}</strong><div class="secure-muted">${html(contactText(account.email))}</div></td><td>${html(roleLabel(account.role))}</td><td>${access ? `<span class="access-tag access-${access}">${ACCESS_LABEL[access]}</span>` : '<span class="secure-muted">—</span>'}</td><td><span class="account-status status-${html(account.status)}">${ACCOUNT_STATUS[account.status] || account.status}</span></td><td><div class="secure-actions">${actions}</div></td></tr>`;
    }).join('');
    const intro = admin.isOwner ? '' : '<p class="secure-muted">Seul l’administrateur principal (qui a créé l’équipe) peut valider les comptes staff et choisir leur accès.</p>';
    return `<section class="secure-panel accounts-panel"><div class="secure-title"><div><p class="eyebrow">STAFF</p><h2>Comptes staff${pending ? ` <span class="pending-count">${pending} en attente</span>` : ''}</h2></div></div>${intro}${rows ? `<div class="tablewrap"><table class="secure-table accounts-table"><thead><tr><th>COMPTE</th><th>STATUT</th><th>ACCÈS</th><th>ÉTAT</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="secure-muted">Aucun compte staff créé pour l’instant.</p>'}</section>`;
  }

  // Validation d’un compte staff par l’administrateur principal : choix du niveau d’accès.
  function openStaffAccountDialog(account) {
    const current = accessOf(account.user_id) || 'staff';
    const choice = (value, title, text) => `<label class="account-choice access-choice"><input type="radio" name="access" value="${value}" ${value === current ? 'checked' : ''}><span><strong>${title}</strong><small>${text}</small></span></label>`;
    const dialog = openDialog(`<form id="staff-review-form"><h2>${account.status === 'approved' ? 'Modifier l’accès' : 'Valider le compte staff'}</h2><p><strong>${html(account.full_name || 'Sans nom')}</strong> · ${html(roleLabel(account.role))}<br>${html(contactText(account.email))}</p><p class="picker-title">Niveau d’accès</p><div class="account-choices">${choice('admin', 'Administrateur', 'Toutes les autorisations : créer et modifier les séances, les joueurs, les matchs, les questionnaires et valider les comptes joueurs.')}${choice('staff', 'Staff', 'Consultation de toutes les données, sans pouvoir les modifier.')}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Valider l’accès</button></div></form>`);
    one('#staff-review-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const access = one('input[name="access"]:checked', dialog)?.value;
      if (!access) { one('#dialog-error', dialog).textContent = 'Choisis un niveau d’accès.'; return; }
      const { error } = await client.rpc('admin_review_account', { p_user_id: account.user_id, p_status: 'approved', p_player_ids: [], p_access: access });
      if (error) { one('#dialog-error', dialog).textContent = rpcMessage(error, ACCOUNT_ERRORS, 'Validation impossible. Réessaie.'); return; }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast(access === 'admin' ? 'Accès administrateur donné.' : 'Accès staff (lecture seule) donné.');
    };
  }

  function renderAccountsPanel() {
    if (!admin.portalSchemaReady) return '';
    const accounts = playerAccounts();
    const playerById = new Map(admin.players.map((player) => [player.id, player]));
    const order = { pending: 0, approved: 1, rejected: 2 };
    const sorted = [...accounts].sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || String(b.created_at).localeCompare(String(a.created_at)));
    const pending = accounts.filter((account) => account.status === 'pending').length;
    const rows = sorted.map((account) => {
      const linked = (admin.accountLinks || []).filter((link) => link.user_id === account.user_id).map((link) => playerById.get(link.player_id)).filter(Boolean);
      const actions = account.status === 'approved'
        ? `<button class="btn button-secondary secure-small" data-action="account-approve" data-id="${html(account.user_id)}">Modifier</button><button class="btn button-secondary secure-small" data-action="account-reject" data-id="${html(account.user_id)}">Retirer l’accès</button>`
        : `<button class="btn secure-small" data-action="account-approve" data-id="${html(account.user_id)}">Valider</button>${account.status === 'pending' ? `<button class="btn button-secondary secure-small" data-action="account-reject" data-id="${html(account.user_id)}">Refuser</button>` : ''}`;
      const remove = `<button class="btn button-secondary secure-small" data-action="account-password" data-id="${html(account.user_id)}">Mot de passe</button><button class="btn button-secondary secure-small account-delete" data-action="account-delete" data-id="${html(account.user_id)}">Supprimer</button>`;
      return `<tr class="${account.status === 'pending' ? 'account-pending' : ''}"><td><strong>${html(account.full_name || 'Sans nom')}</strong><div class="secure-muted">${html(contactText(account.email))}</div></td><td>${html(roleLabel(account.role))}</td><td class="cell-wrap">${html(account.requested_players || '—')}</td><td>${linked.length ? linked.map((player) => html(shortName(player.display_name))).join(', ') : '<span class="secure-muted">—</span>'}</td><td><span class="account-status status-${html(account.status)}">${ACCOUNT_STATUS[account.status] || account.status}</span></td><td><div class="secure-actions">${actions}${remove}</div></td></tr>`;
    }).join('');
    return `<section class="secure-panel accounts-panel"><div class="secure-title"><div><p class="eyebrow">DEMANDES ET ACCÈS</p><h2>Comptes${pending ? ` <span class="pending-count">${pending} en attente</span>` : ''}</h2></div></div>${rows ? `<div class="tablewrap"><table class="secure-table accounts-table"><thead><tr><th>COMPTE</th><th>STATUT</th><th>JOUEUR(S) INDIQUÉ(S)</th><th>FICHE(S) RELIÉE(S)</th><th>ÉTAT</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="secure-muted">Aucun compte créé pour l’instant.</p>'}</section>`;
  }

  // Validation : choix de la ou des fiches joueur (une seule pour un compte joueur, plusieurs pour un parent).
  function openAccountDialog(account) {
    const multiple = account.role === 'parent';
    const linked = new Set((admin.accountLinks || []).filter((link) => link.user_id === account.user_id).map((link) => link.player_id));
    const hint = String(account.requested_players || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const guess = (player) => player.display_name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).some((word) => word.length > 2 && hint.includes(word));
    const players = admin.players.filter((player) => player.active || linked.has(player.id)).sort((a, b) => shortName(a.display_name).localeCompare(shortName(b.display_name), 'fr'));
    const options = players.map((player) => {
      const checked = linked.size ? linked.has(player.id) : guess(player);
      return `<label class="account-choice"><input type="${multiple ? 'checkbox' : 'radio'}" name="player" value="${html(player.id)}" ${checked ? 'checked' : ''}><span>${html(player.display_name)}</span></label>`;
    }).join('');
    const dialog = openDialog(`<form id="account-review-form"><h2>Valider le compte</h2><p><strong>${html(account.full_name || 'Sans nom')}</strong> · ${html(roleLabel(account.role))}<br>${html(contactText(account.email))}${account.requested_players ? `<br>Joueur(s) indiqué(s) : « ${html(account.requested_players)} »` : ''}</p><p class="picker-title">${multiple ? 'Fiche(s) joueur à relier' : 'Fiche joueur à relier'}</p><div class="account-choices">${options}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Valider l’accès</button></div></form>`);
    one('#account-review-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const ids = many('input[name="player"]:checked', dialog).map((input) => input.value);
      if (!ids.length) { one('#dialog-error', dialog).textContent = ACCOUNT_ERRORS.no_player; return; }
      const { error } = await client.rpc('admin_review_account', { p_user_id: account.user_id, p_status: 'approved', p_player_ids: ids });
      if (error) { one('#dialog-error', dialog).textContent = rpcMessage(error, ACCOUNT_ERRORS, 'Validation impossible. Réessaie.'); return; }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast('Compte validé : la personne a maintenant accès à son espace.');
    };
  }

  function openRejectAccountDialog(account) {
    const approved = account.status === 'approved';
    const dialog = openDialog(`<form id="account-reject-form"><h2>${approved ? 'Retirer l’accès ?' : 'Refuser ce compte ?'}</h2><p><strong>${html(account.full_name || 'Sans nom')}</strong> (${html(contactText(account.email))}) ${STAFF_ROLES.has(account.role) ? (approved ? 'n’aura plus accès aux données de l’équipe.' : 'n’aura pas accès aux données de l’équipe.') : approved ? 'n’aura plus accès à son espace joueur.' : 'n’aura pas accès à l’espace joueur.'} Tu pourras le valider plus tard.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">${approved ? 'Retirer l’accès' : 'Refuser'}</button></div></form>`);
    one('#account-reject-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const { error } = await client.rpc('admin_review_account', { p_user_id: account.user_id, p_status: 'rejected', p_player_ids: [] });
      if (error) { one('#dialog-error', dialog).textContent = rpcMessage(error, ACCOUNT_ERRORS, 'Action impossible. Réessaie.'); return; }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast(approved ? 'Accès retiré.' : 'Compte refusé.');
    };
  }

  // Suppression définitive du compte de connexion : l’adresse e-mail peut ensuite servir à une nouvelle inscription.
  // Mot de passe oublié (comptes par téléphone notamment) : le staff définit un nouveau mot de passe
  // et le transmet à la personne. Passe par la fonction serveur « admin-set-password ».
  function openPasswordResetDialog(account) {
    const dialog = openDialog(`<form id="password-reset-form"><h2>Nouveau mot de passe</h2><p><strong>${html(account.full_name || 'Sans nom')}</strong> · ${html(roleLabel(account.role))}<br><span class="secure-muted">${html(contactText(account.email))}</span></p><label class="secure-field">Nouveau mot de passe<input name="password" type="password" minlength="10" required autocomplete="new-password"></label><label class="secure-field">Confirmer<input name="confirm" type="password" minlength="10" required autocomplete="new-password"></label><p class="secure-muted">Au moins 10 caractères, avec une lettre et un chiffre. Communique-le ensuite à la personne (en main propre ou par message) : elle pourra le changer depuis son profil.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#password-reset-form', dialog);
    addPasswordToggles(form);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const error = one('#dialog-error', dialog);
      const password = form.elements.password.value;
      if (password !== form.elements.confirm.value) { error.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
      if (password.length < 10 || !/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) { error.textContent = 'Au moins 10 caractères, avec une lettre et un chiffre.'; return; }
      const submit = one('button[type="submit"]', form);
      submit.disabled = true;
      const { data, error: invokeError } = await client.functions.invoke('admin-set-password', { body: { userId: account.user_id, password } });
      submit.disabled = false;
      if (invokeError || !data?.ok) {
        let message = data?.error || '';
        if (!message && invokeError?.context?.json) { try { message = (await invokeError.context.clone().json())?.error || ''; } catch { message = ''; } }
        error.textContent = message || 'Modification impossible. Réessaie dans un instant.';
        return;
      }
      dialog.close();
      toast('Mot de passe modifié. Transmets-le à la personne.');
    };
  }

  function openDeleteAccountDialog(account) {
    const dialog = openDialog(`<form id="account-delete-form"><h2>Supprimer ce compte ?</h2><p><strong>${html(account.full_name || 'Sans nom')}</strong> (${html(contactText(account.email))}) ne pourra plus se connecter. Son adresse e-mail est effacée de la base : elle pourra servir à créer un nouveau compte.</p><p class="secure-muted">${STAFF_ROLES.has(account.role) ? 'Les données de l’équipe ne sont pas touchées.' : 'La fiche joueur et les réponses aux questionnaires sont conservées.'} Cette suppression est définitive.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer le compte</button></div></form>`);
    one('#account-delete-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const submit = one('button[type="submit"]', dialog);
      submit.disabled = true;
      const { error } = await client.rpc('admin_delete_account', { p_user_id: account.user_id });
      if (error) {
        submit.disabled = false;
        one('#dialog-error', dialog).textContent = /admin_delete_account/.test(String(error.message || '')) && /function|schema cache/i.test(String(error.message || ''))
          ? 'Exécute d’abord le script Supabase « 2026-12-01_espace_joueurs_v2.sql ».'
          : rpcMessage(error, ACCOUNT_ERRORS, 'Suppression impossible. Réessaie.');
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast('Compte supprimé.');
    };
  }
  const roleLabel = (role) => ACCOUNT_ROLES.find(([value]) => value === role)?.[1] || '—';

  function renderAccount() {
    const account = admin.account || {};
    const profile = account.profile || {};
    const name = profile.full_name || '';
    const avatar = name ? initials(name) : (account.email || '?').slice(0, 2).toUpperCase();
    const lastSignIn = account.lastSignIn ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(account.lastSignIn)) : '';
    const form = account.schemaReady
      ? `<form id="account-form" class="account-form"><label class="secure-field">Nom et prénom<input name="full_name" maxlength="80" autocomplete="name" value="${html(name)}" placeholder="Ex. Prénom NOM"></label><label class="secure-field">Statut<select name="role">${ACCOUNT_ROLES.map(([value, label]) => `<option value="${value}" ${value === (profile.role || 'entraineur') ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="secure-field">Adresse e-mail<input type="email" value="${html(contactText(account.email))}" readonly aria-readonly="true"></label><p class="secure-error" id="account-error" role="alert"></p><div class="secure-actions"><button class="btn" type="submit">Enregistrer le profil</button></div></form>`
      : '<p class="secure-muted">Le nom et le statut seront disponibles après l’exécution du script Supabase « 2026-12-01_profils.sql ».</p>';
    return `<div class="secure-title"><div><p class="eyebrow page-label">MON PROFIL</p><h1>${html(name || 'Profil administrateur')}</h1></div></div><section class="secure-panel account-card"><div class="account-head"><span class="account-avatar">${html(avatar)}</span><div><strong>${html(name || 'Nom non renseigné')}</strong><span class="account-role">${html(account.schemaReady ? roleLabel(profile.role || 'entraineur') : '—')}</span><span class="secure-muted">${html(contactText(account.email))}</span></div><span class="secure-tag account-access">${baseReadOnly ? 'Accès staff · lecture seule' : admin.isOwner ? 'Administrateur principal' : 'Accès administrateur'}</span></div>${form}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SÉCURITÉ</p><h2>Connexion</h2>${lastSignIn ? `<p>Dernière connexion : ${html(lastSignIn)}</p>` : ''}</div></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-action="change-password">Changer le mot de passe</button></div></section>${notifSettings()}${isPortal() ? "" : renderSeasonSettings()}${isPortal() || baseReadOnly ? '' : '<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SAUVEGARDE</p><h2>Sauvegarde complète</h2><p>Télécharge toutes les données de l’équipe dans un fichier Excel (une feuille par tableau) : effectif, séances, présences, wellness, charge, matchs, convocations, blessures, mesures, comptes. À faire une fois par mois et à garder en lieu sûr : il contient des données personnelles de mineurs.</p></div><button class="btn" type="button" data-backup="full">Télécharger la sauvegarde</button></div><div id="auto-backups" class="auto-backups"></div></section><section class="secure-panel" id="error-log" hidden></section></section>'}<section class="secure-panel account-logout"><button class="btn" type="button" data-action="logout">Déconnexion</button></section>`;
  }

  // Mon profil (administrateurs) : sauvegardes automatiques (chaque dimanche, 8 dernières gardées) et journal des erreurs.
  async function fillAccountExtras() {
    if (isPortal() || baseReadOnly) return;
    try { await fillAccountExtrasNow(); } catch { /* stockage ou table indisponibles : sections masquées */ }
  }
  async function fillAccountExtrasNow() {
    const backups = one('#auto-backups');
    if (backups) {
      const { data, error } = await client.storage.from('sauvegardes').list('', { limit: 20, sortBy: { column: 'name', order: 'desc' } });
      const files = (data || []).filter((file) => file.name.endsWith('.json'));
      backups.innerHTML = error
        ? '<p class="secure-muted">Sauvegardes automatiques indisponibles.</p>'
        : `<p class="eyebrow">SAUVEGARDES AUTOMATIQUES · CHAQUE DIMANCHE</p>${files.length ? `<ul class="auto-backup-list">${files.map((file) => `<li><span>${html(file.name.replace(/^sauvegarde-|\.json$/g, '').replace(/^(\d{4})-(\d{2})-(\d{2})_?/, '$3/$2/$1 ').replace(/(\d{2})h(\d{2})$/, 'à $1h$2'))}</span><small>${fr((file.metadata?.size || 0) / 1024, 0)} Ko</small><button class="btn button-secondary secure-small" type="button" data-auto-backup="${html(file.name)}">Télécharger</button></li>`).join('')}</ul>` : '<p class="secure-muted">Aucune sauvegarde automatique pour le moment (la première sera faite dimanche).</p>'}<button class="btn button-secondary secure-small" type="button" data-auto-backup-now>Faire une sauvegarde maintenant</button>`;
    }
    const log = one('#error-log');
    if (log) {
      const { data, error } = await client.from('client_errors').select('created_at,message,source,line,page,app_version,user_agent').order('created_at', { ascending: false }).limit(30);
      if (error) { log.hidden = true; return; }
      const device = (agent) => (/iPhone|iPad/.test(agent) ? 'iPhone' : /Android/.test(agent) ? 'Android' : /Mac/.test(agent) ? 'Mac' : /Windows/.test(agent) ? 'Windows' : 'Autre');
      const rows = (data || []).map((row) => `<tr><td>${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(row.created_at))}</td><td class="cell-wrap">${html(row.message)}<div class="secure-muted">${html([row.source?.split('/').pop(), row.line].filter(Boolean).join(' · ligne '))}</div></td><td>${html(device(row.user_agent || ''))}</td><td>${html(row.app_version || '—')}</td></tr>`).join('');
      log.innerHTML = `<div class="secure-title"><div><p class="eyebrow">FIABILITÉ</p><h2>Journal des erreurs</h2><p>Erreurs rencontrées sur les téléphones (staff, joueurs, parents), gardées 60 jours. Aucune donnée saisie n’y figure.</p></div></div>${rows ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>DATE</th><th>ERREUR</th><th>APPAREIL</th><th>VERSION</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="watch-ok">✓ Aucune erreur enregistrée.</p>'}`;
      log.hidden = false;
    }
  }
  document.addEventListener('click', async (event) => {
    const download = event.target.closest('[data-auto-backup]');
    const now = event.target.closest('[data-auto-backup-now]');
    if (download) {
      const { data, error } = await client.storage.from('sauvegardes').createSignedUrl(download.dataset.autoBackup, 300, { download: true });
      if (error || !data?.signedUrl) { toast('Téléchargement impossible.'); return; }
      window.location.href = data.signedUrl;
    } else if (now) {
      now.disabled = true;
      now.textContent = 'Sauvegarde en cours…';
      const { data, error } = await client.functions.invoke('backup', { body: { action: 'run' } });
      toast(error || !data?.ok ? 'Sauvegarde impossible.' : 'Sauvegarde faite.');
      fillAccountExtras();
    }
  });

  // Sauvegarde complète : toutes les données lisibles par l’administrateur, une feuille Excel par tableau.
  async function exportFullBackup(button) {
    if (!window.SuiviExcel) { toast('Module Excel indisponible : recharge la page.'); return; }
    button.disabled = true;
    const label = button.textContent;
    button.textContent = 'Préparation…';
    try {
      await loadAdmin();
      const players = new Map(admin.players.map((player) => [player.id, player.display_name]));
      const sessions = new Map(admin.sessions.map((session) => [session.id, session]));
      const matches = new Map((admin.matches || []).map((match) => [match.id, match]));
      const withNames = (rows) => rows.map((row) => ({
        ...(row.session_id ? { date_seance: sessions.get(row.session_id)?.session_date || '', seance: sessions.get(row.session_id)?.title || '' } : {}),
        ...(row.match_id ? { date_match: matches.get(row.match_id)?.match_date || '', match: matches.get(row.match_id) ? `${matches.get(row.match_id).team} · ${matchTitle(matches.get(row.match_id))}` : '' } : {}),
        ...(row.player_id ? { joueur: players.get(row.player_id) || '' } : {}),
        ...row,
      }));
      const wellness = admin.responses.map((response) => ({ ...response, score_wellness: wellnessScore(sessions.get(response.session_id), response) }));
      const { buildXlsx, sheetFromObjects } = window.SuiviExcel;
      const sheets = [
        sheetFromObjects('Effectif', admin.players),
        sheetFromObjects('Séances', admin.sessions.map(({ form_snapshot, workload_snapshot, shared_token, ...session }) => session)),
        sheetFromObjects('Présences', withNames(admin.attendance)),
        sheetFromObjects('Wellness', withNames(wellness)),
        sheetFromObjects('Charge', withNames(admin.workloadResponses)),
        sheetFromObjects('Mesures', withNames(admin.measurements || [])),
        sheetFromObjects('Matchs', admin.matches || []),
        sheetFromObjects('Feuilles de match', withNames(admin.matchPlayers || [])),
        sheetFromObjects('Convocations', withNames(admin.convocations || [])),
        sheetFromObjects('Disponibilités', withNames(admin.availability || [])),
        sheetFromObjects('Blessures', withNames(admin.injuries || [])),
        sheetFromObjects('Questions wellness', admin.questions),
        sheetFromObjects('Questions charge', admin.workloadQuestions),
        sheetFromObjects('Comptes', (admin.accounts || []).map((account) => ({ ...account, email: contactText(account.email) }))),
        sheetFromObjects('Liens comptes-joueurs', (admin.accountLinks || []).map((link) => ({ ...link, joueur: players.get(link.player_id) || '' }))),
        sheetFromObjects('Documents', (admin.documents || []).map(({ file_path, ...document }) => document)),
      ];
      const bytes = buildXlsx(sheets);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `sauvegarde-suivi-u14-${todayKey()}.xlsx`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast(`Sauvegarde téléchargée (${sheets.length} feuilles).`);
    } catch {
      toast('Sauvegarde impossible. Vérifie ta connexion et réessaie.');
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-backup="full"]');
    if (button && !baseReadOnly) exportFullBackup(button);
  });

  async function saveAccountProfile(form) {
    const account = admin.account || {};
    const error = one('#account-error', form);
    const values = { user_id: account.id, full_name: form.elements.full_name.value.trim(), role: form.elements.role.value, updated_at: new Date().toISOString() };
    if (!values.user_id) { error.textContent = 'Session expirée : reconnecte-toi puis réessaie.'; return; }
    const submit = one('button[type="submit"]', form);
    submit.disabled = true;
    const { error: saveError } = await client.from('user_profiles').upsert(values, { onConflict: 'user_id' });
    submit.disabled = false;
    if (saveError) { error.textContent = 'Enregistrement impossible. Réessaie dans un instant.'; return; }
    admin.account.profile = values;
    renderAdmin();
    toast('Profil enregistré.');
  }

  // Changement du mot de passe admin : le mot de passe actuel est vérifié avant d’enregistrer le nouveau.
  function openPasswordDialog() {
    const dialog = openDialog(`<form id="password-form"><h2>Changer le mot de passe</h2><p>Compte administrateur de l’appli.</p><label class="secure-field">Mot de passe actuel<input name="current" type="password" autocomplete="current-password" required></label><label class="secure-field">Nouveau mot de passe<input name="next" type="password" autocomplete="new-password" minlength="10" required></label><label class="secure-field">Confirmer le nouveau mot de passe<input name="confirm" type="password" autocomplete="new-password" minlength="10" required></label><p class="secure-muted">10 caractères minimum, avec au moins une lettre et un chiffre.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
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

  function openDialog(markup) {
    const old = one('#secure-dialog');
    old?.remove();
    document.body.insertAdjacentHTML('beforeend', `<dialog id="secure-dialog" class="secure-dialog">${markup}</dialog>`);
    const dialog = one('#secure-dialog');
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
  const readQueue = () => { try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]'); } catch { return []; } };
  const writeQueue = (queue) => { try { if (queue.length) localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue)); else localStorage.removeItem(OFFLINE_QUEUE_KEY); } catch { /* stockage plein ou indisponible */ } };
  function clearOfflineData() {
    try { localStorage.removeItem(OFFLINE_SNAPSHOT_KEY); localStorage.removeItem(OFFLINE_QUEUE_KEY); } catch { /* rien */ }
  }
  // Applique localement un changement de présence (affichage immédiat, sans attendre le serveur).
  function applyAttendanceLocally(item) {
    admin.attendance = admin.attendance.filter((row) => !(row.session_id === item.session_id && row.player_id === item.player_id));
    if (item.status) admin.attendance.push({ session_id: item.session_id, player_id: item.player_id, status: item.status, source: 'admin', updated_at: item.updated_at });
  }
  function queueAttendance(item) {
    const queue = readQueue().filter((row) => !(row.session_id === item.session_id && row.player_id === item.player_id));
    queue.push(item);
    writeQueue(queue);
    applyAttendanceLocally(item);
    saveOfflineSnapshot();
  }
  const sendAttendance = (item) => (item.status
    ? client.from('session_attendance').upsert({ session_id: item.session_id, player_id: item.player_id, status: item.status, source: 'admin', updated_at: item.updated_at })
    : client.from('session_attendance').delete().eq('session_id', item.session_id).eq('player_id', item.player_id));
  let flushing = false;
  async function flushOfflineQueue() {
    if (flushing || !navigator.onLine || !readQueue().length) return;
    flushing = true;
    let sent = 0;
    let refused = 0;
    try {
      for (const item of readQueue()) {
        const { error } = await sendAttendance(item);
        if (error && isNetworkError(error)) break;
        if (error) refused += 1; else sent += 1;
        writeQueue(readQueue().filter((row) => !(row.session_id === item.session_id && row.player_id === item.player_id && row.updated_at === item.updated_at)));
      }
    } finally { flushing = false; }
    if (!sent && !refused) return;
    if (offlineMode) { location.reload(); return; }
    try { await loadAdmin(); } catch { /* nouvel essai au prochain rafraîchissement */ }
    if (one('#secure-admin')) renderAdmin();
    toast(`${sent} présence${sent > 1 ? 's' : ''} pointée${sent > 1 ? 's' : ''} hors connexion envoyée${sent > 1 ? 's' : ''}.${refused ? ` ${refused} refusée${refused > 1 ? 's' : ''} par le serveur.` : ''}`);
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
  window.addEventListener('unhandledrejection', (event) => reportUnexpectedError(event.reason));
  window.addEventListener('error', (event) => { if (!event.filename || /secure-app\.js/.test(event.filename)) reportUnexpectedError(event.error || event.message); });
  window.addEventListener('online', () => { if (offlineMode && !readQueue().length) location.reload(); else flushOfflineQueue(); });
  window.addEventListener('offline', () => { if (one('#secure-admin')) renderAdmin(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flushOfflineQueue(); });
  // Copie réduite : effectif, séances des 14 derniers jours et des 30 prochains, leurs présences.
  function saveOfflineSnapshot() {
    if (baseReadOnly || appMode !== 'admin' || !admin.account?.id) return;
    const from = shiftDays(todayKey(), -14);
    const to = shiftDays(todayKey(), 30);
    const sessions = admin.sessions.filter((session) => session.session_date >= from && session.session_date <= to);
    const ids = new Set(sessions.map((session) => session.id));
    const snapshot = {
      savedAt: new Date().toISOString(),
      userId: admin.account.id,
      players: admin.players.map(({ id, display_name, position, shirt_number, active }) => ({ id, display_name, position, shirt_number, active })),
      sessions,
      attendance: admin.attendance.filter((row) => ids.has(row.session_id)),
      account: admin.account,
    };
    try { localStorage.setItem(OFFLINE_SNAPSHOT_KEY, JSON.stringify(snapshot)); } catch { /* stockage plein : pas de copie */ }
  }
  function loadOfflineSnapshot() {
    try {
      const snapshot = JSON.parse(localStorage.getItem(OFFLINE_SNAPSHOT_KEY) || 'null');
      if (!snapshot?.sessions) return false;
      admin = {
        players: snapshot.players || [], questions: [], workloadQuestions: [], sessions: snapshot.sessions, responses: [], workloadResponses: [],
        attendance: snapshot.attendance || [], measurements: [], matches: [], matchPlayers: [], convocations: [], accounts: [], accountLinks: [],
        injuries: [], availability: [], documents: [], seasons: [], account: snapshot.account || {}, offlineSavedAt: snapshot.savedAt,
      };
      readQueue().forEach(applyAttendanceLocally);
      selectedSessionId = admin.sessions[0]?.id || '';
      return true;
    } catch { return false; }
  }
  function offlineBanner() {
    const pending = readQueue().length;
    if (offlineMode) return `<div class="offline-banner">${icon('wifi')} Hors connexion · données du ${html(dateText((admin.offlineSavedAt || '').slice(0, 10) || todayKey()))} : seules les présences des séances récentes sont disponibles.${pending ? ` ${pending} présence${pending > 1 ? 's' : ''} en attente d’envoi.` : ''}</div>`;
    if (pending) return `<div class="offline-banner">${icon('wifi')} ${pending} présence${pending > 1 ? 's' : ''} pointée${pending > 1 ? 's' : ''} hors connexion, envoi automatique au retour du réseau.</div>`;
    if (!navigator.onLine) return '<div class="offline-banner">' + icon('wifi') + ' Hors connexion : tu peux continuer à pointer les présences, elles seront envoyées au retour du réseau.</div>';
    return '';
  }

  async function handleAttendanceChange(event) {
    const select = event.target.closest('select[data-attendance]');
    if (!select) return;
    const item = { session_id: select.dataset.sessionId, player_id: select.dataset.playerId, status: select.value || null, updated_at: new Date().toISOString() };
    const result = navigator.onLine && !offlineMode ? await sendAttendance(item) : { error: { message: 'network' } };
    if (result.error && isNetworkError(result.error)) {
      queueAttendance(item);
      renderAdmin();
      toast('Hors connexion : présence gardée sur le téléphone, envoi automatique au retour du réseau.');
      return;
    }
    if (result.error) {
      toast('Impossible de modifier cette présence.');
      return;
    }
    await loadAdmin();
    renderAdmin();
    toast('Présence mise à jour.');
    // « Blessé » sans blessure en cours : on propose de la déclarer (date de la séance pré-remplie).
    if (select.value === 'injured' && admin.injuriesReady && !readOnly && !currentInjury(select.dataset.playerId)) {
      const session = admin.sessions.find((item) => item.id === select.dataset.sessionId);
      openInjuryDialog(select.dataset.playerId, null, { injury_date: session?.session_date || todayKey(), context: isMatch(session) ? 'Match' : 'Entraînement' });
    }
  }

  async function handleU15MinutesChange(event) {
    const field = event.target;
    const minutes = field.value === '' ? null : Number(field.value);
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0 || minutes > 300)) {
      toast('Le temps de jeu doit être compris entre 0 et 300 minutes.');
      return;
    }
    const { error } = await client.from('session_attendance').update({ minutes_played: minutes, updated_at: new Date().toISOString() })
      .eq('session_id', field.dataset.sessionId).eq('player_id', field.dataset.playerId);
    if (error) {
      toast('Impossible d’enregistrer le temps de jeu U15D2.');
      return;
    }
    await loadAdmin();
    renderAdmin();
    toast('Temps de jeu U15D2 enregistré.');
  }

  async function handleSessionDurationChange(event) {
    const field = event.target.closest('.secure-session-duration');
    if (!field) return;
    const duration = field.value === '' ? null : Number(field.value);
    if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 300)) {
      toast('La durée doit être comprise entre 1 et 300 minutes.');
      return;
    }
    const { error } = await client.from('sessions').update({ duration_minutes: duration }).eq('id', field.dataset.sessionId);
    if (error) {
      toast('Impossible d’enregistrer la durée de la séance.');
      return;
    }
    await loadAdmin();
    renderAdmin();
    toast(duration === null ? 'Durée retirée; charges en attente.' : 'Durée enregistrée; charges recalculées.');
  }

  async function handlePlayerDurationChange(event) {
    const field = event.target.closest('.secure-player-duration');
    if (!field) return;
    const response = admin.workloadResponses.find((item) => item.session_id === field.dataset.sessionId && item.player_id === field.dataset.playerId);
    if (!response) return;
    const minutes = field.value === '' ? null : Number(field.value);
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 300)) {
      toast('Le temps de jeu doit être compris entre 1 et 300 minutes.');
      return;
    }
    const { error } = await client.from('workload_responses').update({ duration_minutes: minutes }).eq('id', response.id);
    if (error) {
      toast('Impossible d’enregistrer le temps de jeu.');
      return;
    }
    await loadAdmin();
    renderAdmin();
    toast(minutes === null ? 'Temps de jeu retiré; charge en attente.' : 'Temps de jeu enregistré; charge recalculée.');
  }

  async function handleAnswerChange(event) {
    const field = event.target.closest('.secure-answer-edit');
    if (!field) return;
    const { answerKind, sessionId, playerId, questionId } = field.dataset;
    // Un champ vidé supprime la réponse au lieu d’enregistrer 0 (Number('') === 0).
    const empty = field.value.trim() === '';
    const numeric = field.type === 'number' || (field.tagName === 'SELECT' && !empty && !Number.isNaN(Number(field.value)));
    const value = empty ? null : numeric ? Number(field.value) : field.value;
    const withAnswer = (answers) => {
      const next = { ...answers };
      if (empty) delete next[questionId];
      else next[questionId] = value;
      return next;
    };
    let result;
    if (answerKind === 'wellness') {
      const response = admin.responses.find((item) => item.session_id === sessionId && item.player_id === playerId);
      if (!response) return;
      const values = field.dataset.answerNote
        ? { note: field.value }
        : { answers: withAnswer(response.answers) };
      result = await client.from('wellness_responses').update(values).eq('id', response.id);
    } else {
      const response = admin.workloadResponses.find((item) => item.session_id === sessionId && item.player_id === playerId);
      const session = admin.sessions.find((item) => item.id === sessionId);
      if (!response || !session) return;
      const question = session.workload_snapshot?.find((item) => item.id === questionId);
      if (question?.metricKey === 'rpe' && (empty || !Number.isFinite(value) || value < 0 || value > 10)) {
        toast('Le RPE doit être compris entre 0 et 10.');
        renderAdmin();
        return;
      }
      const answers = withAnswer(response.answers);
      const values = { answers };
      if (question?.metricKey === 'duration_minutes') {
        if (empty) {
          values.duration_minutes = null;
        } else if (Number.isInteger(value) && value >= 1 && value <= 300) {
          values.duration_minutes = value;
        } else {
          toast('La durée doit être comprise entre 1 et 300 minutes.');
          return;
        }
      }
      if (question?.metricKey === 'rpe') values.rpe = value;
      result = await client.from('workload_responses').update(values).eq('id', response.id);
    }
    if (result?.error) {
      toast('Impossible d’enregistrer cette réponse.');
      return;
    }
    await loadAdmin();
    renderAdmin();
    toast('Réponse mise à jour.');
  }

  // Charge prévue : durée × intensité prévue (RPE), ajoutée à la charge réelle de chaque joueur au jour de la séance.
  function plannedLoadPreview(date, minutes, rpe, ignoreSessionId = '') {
    if (!date || !minutes || !rpe) return '<p class="secure-muted">Indique la date et la durée pour estimer la charge.</p>';
    const planned = minutes * rpe;
    const rows = admin.players.filter((player) => player.active && !(currentInjury(player.id) && injuryStatus(currentInjury(player.id)) === 'out')).map((player) => {
      const daily = new Map(playerLoadMetrics(player).daily);
      if (ignoreSessionId) {
        const own = admin.workloadResponses.find((response) => response.player_id === player.id && response.session_id === ignoreSessionId && response.training_load != null);
        if (own) daily.set(date, Math.max(0, (daily.get(date) || 0) - Number(own.training_load)));
      }
      daily.set(date, (daily.get(date) || 0) + planned);
      const { weeklyLoad, ratio, loadState } = loadIndicators(daily, date);
      return { player, weeklyLoad, ratio, loadState };
    });
    const risky = rows.filter((row) => row.loadState === 'load-risk' || row.loadState === 'load-over' || weekLoadTone(row.weeklyLoad) === 'red')
      .sort((a, b) => (b.ratio || 0) - (a.ratio || 0));
    const mean = rows.length ? rows.reduce((sum, row) => sum + row.weeklyLoad, 0) / rows.length : 0;
    return `<p><strong>${fr(planned, 0)} UA</strong> prévues par joueur · charge moyenne sur 7 jours au ${html(dateText(date))} : <strong>${fr(mean, 0)} UA</strong></p>${risky.length
      ? `<p class="plan-alert">${icon('alert')} ${risky.length} joueur${risky.length > 1 ? 's' : ''} risque${risky.length > 1 ? 'nt' : ''} de dépasser la zone conseillée :</p><ul class="plan-list">${risky.map((row) => `<li><strong>${html(row.player.display_name)}</strong> · ${fr(row.weeklyLoad, 0)} UA sur 7 j${row.ratio === null ? '' : ` · ratio ${fr(row.ratio, 2)}`}</li>`).join('')}</ul>`
      : `<p class="plan-ok">${icon('check')} Tous les joueurs restent dans la zone conseillée.</p>`}<p class="secure-muted">Estimation : charge réelle déjà saisie + cette séance. Zone conseillée : ratio aigu/chronique ≤ 1,3 et moins de 2300 UA sur 7 jours. Les joueurs blessés ne sont pas comptés.</p>`;
  }
  function openSessionDialog(session, preset = null) {
    const editing = !!session;
    const meta = session ? sessionMeta(session.id) : null;
    const source = session ? { ...session, rpe: meta?.rpe } : preset;
    const dialog = openDialog(`<form id="session-form"><h2>${editing ? 'Modifier la séance' : 'Nouvel entraînement U14'}</h2><label class="secure-field">Nom de la séance<input name="title" required maxlength="80" value="${html(source?.title || '')}" placeholder="Ex. Entraînement collectif"></label><label class="secure-field">Date<input name="session_date" type="date" required value="${html(source?.session_date || new Date().toLocaleDateString('sv-SE'))}"></label><label class="secure-field">Durée commune à la séance (minutes)<input name="duration_minutes" type="number" min="1" max="300" step="1" value="${html(source?.duration_minutes ?? '')}" placeholder="Ex. 90"></label>${admin.portalSchemaReady ? `<div class="measure-fields"><label class="secure-field">Heure de début<input name="start_time" type="time" value="${html(timeText(source?.start_time))}"></label><label class="secure-field">Heure de fin<input name="end_time" type="time" value="${html(timeText(source?.end_time))}"></label></div><label class="secure-field">Lieu<input name="location" maxlength="120" value="${html(source?.location || '')}" placeholder="Ex. Stade de La Duchère, terrain synthétique"></label>` : ''}${admin.convocationSchemaReady ? `<label class="secure-field">Infos complémentaires <span class="secure-muted">(facultatif, visibles par les joueurs)</span><textarea name="details" maxlength="1000" rows="4" placeholder="Ex. Prévoir la tenue blanche, gourde obligatoire, séance vidéo après l’entraînement…">${html(source?.details || '')}</textarea></label>` : ''}<details class="plan-box" open><summary>Charge prévue</summary><label class="secure-field">Intensité prévue (RPE 1 à 10)<select name="planned_rpe">${[3, 4, 5, 6, 7, 8, 9].map((value) => `<option value="${value}" ${value === (source?.rpe || 6) ? 'selected' : ''}>${value} · ${html(window.SuiviCalc.RPE_LABELS[value]?.[0] || '')}</option>`).join('')}</select></label><div id="planned-load"></div></details><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">${editing ? 'Enregistrer' : 'Créer l’entraînement'}</button></div></form>`);
    const planForm = one('#session-form', dialog);
    const refreshPlan = () => { one('#planned-load', planForm).innerHTML = plannedLoadPreview(planForm.elements.session_date.value, Number(planForm.elements.duration_minutes.value) || 0, Number(planForm.elements.planned_rpe.value), session?.id || ''); };
    planForm.addEventListener('input', refreshPlan);
    planForm.addEventListener('change', refreshPlan);
    refreshPlan();
    one('#session-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      const durationValue = String(formData.get('duration_minutes') || '');
      const durationMinutes = durationValue === '' ? null : Number(durationValue);
      if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300)) {
        one('#dialog-error', dialog).textContent = 'La durée doit être comprise entre 1 et 300 minutes.';
        return;
      }
      // Horaires et lieu (après le script de l’espace joueurs) : ils fixent les créneaux des questionnaires joueurs.
      const schedule = {};
      if (admin.portalSchemaReady) {
        schedule.start_time = String(formData.get('start_time') || '') || null;
        schedule.end_time = String(formData.get('end_time') || '') || null;
        schedule.location = String(formData.get('location') || '').trim();
        if (schedule.start_time && schedule.end_time && schedule.end_time <= schedule.start_time) {
          one('#dialog-error', dialog).textContent = 'L’heure de fin doit être après l’heure de début.';
          return;
        }
      }
      if (admin.convocationSchemaReady) schedule.details = String(formData.get('details') || '').trim();
      if (editing) {
        const { error } = await client.from('sessions').update({
          title: String(formData.get('title')).trim(),
          session_date: formData.get('session_date'),
          duration_minutes: durationMinutes,
          ...schedule,
        }).eq('id', session.id);
        if (error) {
          one('#dialog-error', dialog).textContent = 'Impossible de modifier la séance.';
          return;
        }
        if (Number(formData.get('planned_rpe')) !== Number(meta?.rpe)) await savePlanRow(`plan_s_${planKey(session.id)}`, { quality: '', parts: [], ...meta, rpe: Number(formData.get('planned_rpe')) });
        dialog.close();
        await loadAdmin();
        renderAdmin();
        return;
      }
      const submitButton = one('button[type="submit"]', event.currentTarget);
      submitButton.disabled = true;
      const body = { title: formData.get('title'), sessionDate: formData.get('session_date'), sessionType: 'training', durationMinutes };
      let { data, error } = await client.functions.invoke('create-session-links', { body });
      // Connexion refusée : on renouvelle la session une fois puis on réessaie.
      if (error?.context?.status === 401) {
        const { error: refreshError } = await client.auth.refreshSession();
        if (!refreshError) ({ data, error } = await client.functions.invoke('create-session-links', { body }));
      }
      submitButton.disabled = false;
      if (error || !data?.sharedUrl) {
        let message = data?.error || '';
        if (!message && error?.context?.json) { try { message = (await error.context.clone().json())?.error || ''; } catch { message = ''; } }
        if (error?.context?.status === 401) {
          one('#dialog-error', dialog).innerHTML = 'Ta connexion a expiré (déconnexion depuis un autre appareil ?). <button class="btn secure-small" type="button" id="relogin-now">Se reconnecter</button>';
          one('#relogin-now', dialog).onclick = () => forceRelogin();
          return;
        }
        one('#dialog-error', dialog).textContent = message || 'Impossible de créer la séance. Vérifie ta connexion internet et réessaie.';
        return;
      }
      if (admin.portalSchemaReady && (schedule.start_time || schedule.end_time || schedule.location || schedule.details)) {
        // La fonction de création ne connaît pas encore les horaires : on les ajoute juste après.
        let sessionId = data.session?.id;
        if (!sessionId) {
          const latest = await client.from('sessions').select('id').order('created_at', { ascending: false }).limit(1);
          sessionId = latest.data?.[0]?.id;
        }
        if (sessionId) {
          const { error: scheduleError } = await client.from('sessions').update(schedule).eq('id', sessionId);
          if (scheduleError) toast('Séance créée, mais les horaires n’ont pas pu être enregistrés : modifie-la pour les ajouter.');
        }
      }
      if (data.session?.id && !await savePlanRow(`plan_s_${planKey(data.session.id)}`, { quality: preset?.plan?.quality || '', parts: preset?.plan?.parts || [], sheet: preset?.plan?.sheet, rpe: Number(formData.get('planned_rpe')) })) toast('Séance créée, mais sa charge prévue n’a pas été enregistrée.');
      await markInjuredInSession(data.session?.id);
      notifyPush('session', data.session?.id);
      dialog.close();
      await loadAdmin();
      if (activeTab === 'planning') planState.date = String(formData.get('session_date'));
      else activeTab = 'home';
      detailSessionId = '';
      profilePlayerId = '';
      renderAdmin();
      openInviteDialog(data.sharedUrl, data.session.title);
    };
  }

  function openDeleteSessionDialog(session) {
    const dialog = openDialog(`<form id="delete-session-form"><h2>Supprimer cette séance ?</h2><p>« ${html(session.title)} » et toutes les réponses associées seront supprimées définitivement.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer la séance</button></div></form>`);
    one('#delete-session-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const { error } = await client.from('sessions').delete().eq('id', session.id);
      if (error) {
        one('#dialog-error', dialog).textContent = 'Impossible de supprimer la séance.';
        return;
      }
      dialog.close();
      selectedSessionId = '';
      detailSessionId = '';
      await loadAdmin();
      renderAdmin();
    };
  }

  function openInviteDialog(sharedUrl, title) {
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>${html(title)} · lien joueurs</h2><p>Envoie ce lien unique à tout le groupe : chaque joueur choisit son prénom puis répond.</p><div class="invite-row"><strong>Lien commun</strong><input id="shared-invite-url" readonly aria-label="Lien commun du questionnaire"><button id="copy-shared-link" type="button">Copier</button></div><div class="secure-dialog-actions"><button class="btn" type="button" data-action="close-dialog">Terminé</button></div></div>`);
    one('#shared-invite-url', dialog).value = sharedUrl;
    one('#copy-shared-link', dialog).onclick = async () => {
      await navigator.clipboard.writeText(sharedUrl);
      one('#copy-shared-link', dialog).textContent = 'Copié';
    };
  }

  // Question telle qu’elle est figée dans une séance (même forme que la fonction create-session-links).
  const snapshotOf = (question) => ({
    id: question.id,
    type: question.question_type,
    prompt: question.prompt,
    options: question.options || [],
    helpText: question.help_text || '',
    maxLabel: question.max_label || '',
    minLabel: question.min_label || '',
    required: question.required,
    scaleMax: question.scale_max,
    scaleMin: question.scale_min,
    ...(question.metric_key !== undefined ? { metricKey: question.metric_key } : {}),
    sortOrder: question.sort_order,
  });

  // Éditeur « une phrase par note » dans les dialogues de question. Renvoie une fonction qui lit les libellés.
  function attachAnswerLabels(form, question, metricKey) {
    const fields = one('.scale-fields', form);
    [form.elements.min_label, form.elements.max_label].forEach((input) => { input.closest('label').hidden = true; });
    fields.insertAdjacentHTML('beforeend', '<div class="answer-labels-field"><strong>Réponses proposées aux joueurs</strong><p class="secure-muted">Une phrase par note, telle que les joueurs la verront. La précision (en petit dessous) est facultative.</p><div class="answer-labels"></div></div>');
    const list = one('.answer-labels', fields);
    const state = new Map();
    if (question) {
      for (const option of scaleOptions(snapshotOf(question))) state.set(option.value, { label: option.label, detail: option.detail });
    }
    const render = () => {
      const min = Number(form.elements.scale_min.value);
      const max = Number(form.elements.scale_max.value);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min >= max || max - min > 10) {
        list.innerHTML = '<p class="secure-muted">Choisis d’abord une échelle valide.</p>';
        return;
      }
      const colors = scaleOptions({ scaleMin: min, scaleMax: max, metricKey, options: [], prompt: '', id: '' });
      list.innerHTML = colors.map((option) => {
        const saved = state.get(option.value) || { label: '', detail: '' };
        return `<div class="answer-label-row"><span class="scale-dot" style="--dot:${option.color}">${option.value}</span><input data-answer-label="${option.value}" maxlength="90" placeholder="Phrase pour la note ${option.value}" value="${html(saved.label)}" aria-label="Phrase pour la note ${option.value}"><input data-answer-detail="${option.value}" maxlength="90" placeholder="Précision (facultatif)" value="${html(saved.detail)}" aria-label="Précision pour la note ${option.value}"></div>`;
      }).join('');
    };
    list.addEventListener('input', (event) => {
      const value = Number(event.target.dataset.answerLabel ?? event.target.dataset.answerDetail);
      const entry = state.get(value) || { label: '', detail: '' };
      if (event.target.dataset.answerLabel !== undefined) entry.label = event.target.value;
      else entry.detail = event.target.value;
      state.set(value, entry);
    });
    form.elements.scale_min.addEventListener('input', render);
    form.elements.scale_max.addEventListener('input', render);
    render();
    return () => {
      const rows = many('.answer-label-row', list).map((row) => {
        const label = one('[data-answer-label]', row).value.replace(/\|/g, '/').trim();
        const detail = one('[data-answer-detail]', row).value.replace(/\|/g, '/').trim();
        return detail ? `${label} | ${detail}` : label;
      });
      return rows.some(Boolean) ? rows : [];
    };
  }

  function openQuestionDialog(question) {
    const editing = !!question;
    const selectedType = question?.question_type || 'scale';
    const dialog = openDialog(`<form id="question-form"><h2>${editing ? 'Modifier la question' : 'Ajouter une question'}</h2><label class="secure-field">Question<input name="prompt" required maxlength="180" value="${html(question?.prompt || '')}" placeholder="Ex. Comment évalues-tu ton sommeil ?"></label><label class="secure-field">Aide ou précision<textarea name="help_text" maxlength="240" rows="2">${html(question?.help_text || '')}</textarea></label><label class="secure-field">Type de réponse<select name="question_type"><option value="scale" ${selectedType==='scale'?'selected':''}>Échelle chiffrée</option><option value="short_text" ${selectedType==='short_text'?'selected':''}>Texte court</option><option value="single_choice" ${selectedType==='single_choice'?'selected':''}>Choix unique</option></select></label><div class="scale-fields"><label class="secure-field">Minimum<input name="scale_min" type="number" min="1" max="9" value="${question?.scale_min ?? 1}"></label><label class="secure-field">Maximum<input name="scale_max" type="number" min="2" max="10" value="${question?.scale_max ?? 5}"></label><label class="secure-field">Libellé du minimum<input name="min_label" maxlength="40" value="${html(question?.min_label || '')}"></label><label class="secure-field">Libellé du maximum<input name="max_label" maxlength="40" value="${html(question?.max_label || '')}"></label></div><label class="secure-field choice-fields" hidden>Choix (un par ligne)<textarea name="options" rows="4">${html((question?.options || []).join('\n'))}</textarea></label><label class="secure-check"><input name="required" type="checkbox" ${question?.required !== false ? 'checked' : ''}> Réponse obligatoire</label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#question-form', dialog);
    const toggleType = () => {
      const type = form.elements.question_type.value;
      one('.scale-fields', form).hidden = type !== 'scale';
      one('.choice-fields', form).hidden = type !== 'single_choice';
    };
    form.elements.question_type.onchange = toggleType;
    // Les 6 questions pondérées alimentent le score wellness (échelle 1–5 obligatoire) :
    // seul leur texte reste modifiable, sinon le score disparaîtrait des séances suivantes.
    const scored = isScoredQuestion(question);
    if (scored) {
      form.elements.question_type.value = 'scale';
      form.elements.scale_min.value = 1;
      form.elements.scale_max.value = 5;
      form.elements.required.checked = true;
      [form.elements.question_type, form.elements.scale_min, form.elements.scale_max, form.elements.required].forEach((field) => { field.disabled = true; });
      one('h2', form).insertAdjacentHTML('afterend', '<p class="secure-tag">Question du score wellness : type, échelle 1–5 et caractère obligatoire protégés. Garde 5 = meilleur état.</p>');
    }
    toggleType();
    const readAnswerLabels = attachAnswerLabels(form, question, null);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const type = scored ? 'scale' : form.elements.question_type.value;
      const answerLabels = type === 'scale' ? readAnswerLabels() : [];
      if (type === 'scale' && answerLabels.length) {
        form.elements.min_label.value = answerLabels[0].split('|')[0].trim().slice(0, 40);
        form.elements.max_label.value = answerLabels.at(-1).split('|')[0].trim().slice(0, 40);
      }
      const options = type === 'single_choice' ? form.elements.options.value.split('\n').map((value) => value.trim()).filter(Boolean) : answerLabels;
      const values = {
        prompt: form.elements.prompt.value.trim(),
        help_text: form.elements.help_text.value.trim(),
        question_type: type,
        required: scored || form.elements.required.checked,
        scale_min: type === 'scale' ? (scored ? 1 : Number(form.elements.scale_min.value)) : null,
        scale_max: type === 'scale' ? (scored ? 5 : Number(form.elements.scale_max.value)) : null,
        min_label: type === 'scale' ? form.elements.min_label.value.trim() : '',
        max_label: type === 'scale' ? form.elements.max_label.value.trim() : '',
        options,
        active: question?.active ?? true,
        sort_order: question?.sort_order ?? admin.questions.length + 1,
      };
      if (type === 'scale' && (values.scale_min >= values.scale_max || values.scale_max > 10)) {
        one('#dialog-error', dialog).textContent = 'Choisis une échelle croissante entre 1 et 10.';
        return;
      }
      if (type === 'single_choice' && (options.length < 2 || options.length > 10)) {
        one('#dialog-error', dialog).textContent = 'Ajoute entre 2 et 10 choix.';
        return;
      }
      const result = editing
        ? await client.from('questionnaire_questions').update(values).eq('id', question.id)
        : await client.from('questionnaire_questions').insert(values);
      if (result.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie les champs.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
    };
  }

  function openWorkloadQuestionDialog(question) {
    const editing = !!question;
    const metricKey = question?.metric_key || null;
    const selectedType = question?.question_type || 'short_text';
    const dialog = openDialog(`<form id="workload-question-form"><h2>${editing ? 'Modifier la question charge' : 'Ajouter une question charge'}</h2><label class="secure-field">Question<input name="prompt" required maxlength="180" value="${html(question?.prompt || '')}"></label><label class="secure-field">Aide ou précision<textarea name="help_text" maxlength="240" rows="2">${html(question?.help_text || '')}</textarea></label>${metricKey ? `<p class="secure-tag">Champ de calcul protégé : ${metricKey === 'rpe' ? 'RPE' : 'durée'}</p>` : `<label class="secure-field">Type de réponse<select name="question_type"><option value="short_text" ${selectedType === 'short_text' ? 'selected' : ''}>Texte court</option><option value="number" ${selectedType === 'number' ? 'selected' : ''}>Nombre</option><option value="scale" ${selectedType === 'scale' ? 'selected' : ''}>Échelle chiffrée</option><option value="single_choice" ${selectedType === 'single_choice' ? 'selected' : ''}>Choix unique</option></select></label>`}<div class="scale-fields"><label class="secure-field">Minimum<input name="scale_min" type="number" min="0" max="9" value="${question?.scale_min ?? 1}"></label><label class="secure-field">Maximum<input name="scale_max" type="number" min="1" max="10" value="${question?.scale_max ?? 5}"></label><label class="secure-field">Libellé du minimum<input name="min_label" maxlength="40" value="${html(question?.min_label || '')}"></label><label class="secure-field">Libellé du maximum<input name="max_label" maxlength="40" value="${html(question?.max_label || '')}"></label></div><label class="secure-field choice-fields" hidden>Choix (un par ligne)<textarea name="options" rows="4">${html((question?.options || []).join('\n'))}</textarea></label><label class="secure-check"><input name="required" type="checkbox" ${question?.required !== false ? 'checked' : ''}> Réponse requise</label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#workload-question-form', dialog);
    const toggleType = () => {
      const type = metricKey === 'rpe' ? 'scale' : metricKey === 'duration_minutes' ? 'number' : form.elements.question_type.value;
      one('.scale-fields', form).hidden = type !== 'scale';
      one('.choice-fields', form).hidden = type !== 'single_choice';
    };
    if (!metricKey) form.elements.question_type.onchange = toggleType;
    toggleType();
    const readAnswerLabels = attachAnswerLabels(form, question, metricKey);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const type = metricKey === 'rpe' ? 'scale' : metricKey === 'duration_minutes' ? 'number' : form.elements.question_type.value;
      const answerLabels = type === 'scale' ? readAnswerLabels() : [];
      if (type === 'scale' && answerLabels.length) {
        form.elements.min_label.value = answerLabels[0].split('|')[0].trim().slice(0, 40);
        form.elements.max_label.value = answerLabels.at(-1).split('|')[0].trim().slice(0, 40);
      }
      const options = type === 'single_choice' ? form.elements.options.value.split('\n').map((value) => value.trim()).filter(Boolean) : answerLabels;
      const values = {
        prompt: form.elements.prompt.value.trim(),
        help_text: form.elements.help_text.value.trim(),
        question_type: type,
        metric_key: metricKey,
        required: metricKey ? true : form.elements.required.checked,
        scale_min: type === 'scale' ? Number(form.elements.scale_min.value) : null,
        scale_max: type === 'scale' ? Number(form.elements.scale_max.value) : null,
        min_label: type === 'scale' ? form.elements.min_label.value.trim() : '',
        max_label: type === 'scale' ? form.elements.max_label.value.trim() : '',
        options,
        active: question?.active ?? true,
        sort_order: question?.sort_order ?? admin.workloadQuestions.length + 1,
      };
      if (type === 'scale' && (values.scale_min >= values.scale_max || values.scale_min < 0 || values.scale_max > 10)) {
        one('#dialog-error', dialog).textContent = 'Choisis une échelle croissante entre 0 et 10.';
        return;
      }
      if (type === 'single_choice' && (options.length < 2 || options.length > 10)) {
        one('#dialog-error', dialog).textContent = 'Ajoute entre 2 et 10 choix.';
        return;
      }
      const result = editing
        ? await client.from('workload_questions').update(values).eq('id', question.id)
        : await client.from('workload_questions').insert(values);
      if (result.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie les champs.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
    };
  }

  function openPlayerDialog(player) {
    const editing = !!player;
    const dialog = openDialog(`<form id="player-edit-form"><h2>${editing ? 'Modifier la fiche joueur' : 'Ajouter un joueur U14'}</h2><label class="secure-field">Nom et prénom<input name="display_name" required maxlength="80" value="${html(player?.display_name || '')}"></label><label class="secure-field">Poste<input name="position" maxlength="40" value="${html(player?.position || '')}" placeholder="Ex. Milieu"></label><label class="secure-field">Numéro de maillot<input name="shirt_number" type="number" min="1" max="99" value="${player?.shirt_number ?? ''}"></label>${admin.growthReady ? `<label class="secure-field">Date de naissance <span class="secure-muted">(sert à estimer le pic de croissance ; visible du staff uniquement)</span><input name="birth_date" type="date" min="2005-01-01" max="${todayKey()}" value="${html(player?.birth_date || '')}"></label>` : ''}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('#player-edit-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const values = { display_name: form.elements.display_name.value.trim(), position: form.elements.position.value.trim(), shirt_number: form.elements.shirt_number.value ? Number(form.elements.shirt_number.value) : null };
      if (admin.growthReady) values.birth_date = form.elements.birth_date.value || null;
      const result = editing
        ? await client.from('players').update(values).eq('id', player.id)
        : await client.from('players').insert(values);
      if (result.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie le numéro ou le nom.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
    };
  }

  async function handleAction(event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    if (readOnly && WRITE_ACTIONS.includes(action)) { toast('Accès en lecture seule : tu peux consulter les données mais pas les modifier.'); return; }
    if (action === 'new-session') openSessionDialog();
    else if (action === 'edit-session') openSessionDialog(admin.sessions.find((item) => item.id === id));
    else if (action === 'delete-session') openDeleteSessionDialog(admin.sessions.find((item) => item.id === id));
    else if (action === 'new-question') openQuestionDialog();
    else if (action === 'edit-question') openQuestionDialog(admin.questions.find((item) => item.id === id));
    else if (action === 'new-workload-question') openWorkloadQuestionDialog();
    else if (action === 'edit-workload-question') openWorkloadQuestionDialog(admin.workloadQuestions.find((item) => item.id === id));
    else if (action === 'enter-wellness') openManualResponseDialog(button.dataset.sessionId, button.dataset.playerId, 'wellness');
    else if (action === 'enter-workload') openManualResponseDialog(button.dataset.sessionId, button.dataset.playerId, 'workload');
    else if (action === 'quick-attendance') openQuickAttendanceDialog(button.dataset.id);
    else if (action === 'quick-rpe') openQuickRpeDialog(button.dataset.id);
    else if (action === 'archive-workload-question' || action === 'restore-workload-question') {
      const { error } = await client.from('workload_questions').update({ active: action === 'restore-workload-question' }).eq('id', id);
      if (error) toast('Impossible de modifier la question charge.');
      else { await loadAdmin(); renderAdmin(); }
    }
    else if (action === 'profile-tab') { profileTab = button.dataset.tabKey; renderAdmin(); }
    else if (action === 'edit-player-profile') openPlayerProfileDialog(id);
    else if (action === 'print-profile') printPlayerProfile(id);
    else if (action === 'delete-photo') deletePlayerPhoto(id);
    else if (action === 'tests-view') { testsView = button.dataset.view; renderAdmin(); }
    else if (action === 'tests-cat') { testsCat = button.dataset.cat; renderAdmin(); }
    else if (action === 'tests-rank') { testsRankKey = button.dataset.key; renderAdmin(); }
    else if (action === 'profile-test-cat') { profileTestCat = button.dataset.cat; renderAdmin(); }
    else if (action === 'save-test-entry') await saveTestEntry();
    else if (action === 'run-test-import') { button.disabled = true; await runTestImport(); }
    else if (action === 'cancel-test-import') { importState = { ...importState, file: '', headers: [], rows: [], mapping: {} }; renderAdmin(); }
    else if (action === 'toggle-test') toggleTest(button.dataset.key);
    else if (action === 'add-custom-test') await addCustomTest();
    else if (action === 'delete-custom-test') deleteCustomTest(button.dataset.key);
    else if (action === 'new-test-value') openTestValueDialog(id, button.dataset.key);
    else if (action === 'delete-test-value') deleteTestValue(id);
    else if (action === 'new-fms') openFmsDialog(id);
    else if (action === 'delete-fms') deleteDatedValues(id, FMS_KEYS, button.dataset.date, 'l’évaluation FMS');
    else if (action === 'new-skinfold') openSkinfoldDialog(id);
    else if (action === 'delete-skinfold') deleteDatedValues(id, BODY_KEYS, button.dataset.date, 'la mesure de plis cutanés');
    else if (action === 'import-video') openVideoImportDialog(admin.matches.find((item) => item.id === id));
    else if (action === 'import-players') openPlayersImportDialog();
    else if (action === 'new-player') openPlayerDialog();
    else if (action === 'edit-player') openPlayerDialog(admin.players.find((item) => item.id === id));
    else if (action === 'copy-reminder') {
      const text = one('#reminder-message')?.value || '';
      try {
        await navigator.clipboard.writeText(text);
        toast('Message copié : colle-le dans le groupe.');
      } catch {
        one('#reminder-message')?.select();
        toast('Copie automatique impossible : le message est sélectionné, fais Ctrl+C.');
      }
    }
    else if (action === 'cal-move') {
      const [year, month] = calendarMonth.split('-').map(Number);
      const next = new Date(year, month - 1 + Number(button.dataset.step), 1, 12);
      calendarMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
      renderAdmin();
    }
    else if (action === 'cal-today') { calendarMonth = todayKey().slice(0, 7); renderAdmin(); }
    else if (action === 'change-password') openPasswordDialog();
    else if (action === 'account-password') { const account = admin.accounts.find((item) => item.user_id === id); if (account) openPasswordResetDialog(account); }
    else if (action === 'account-approve' || action === 'account-reject' || action === 'account-delete') {
      const account = (admin.accounts || []).find((item) => item.user_id === id);
      if (account && action === 'account-approve') (STAFF_ROLES.has(account.role) ? openStaffAccountDialog : openAccountDialog)(account);
      else if (account && action === 'account-delete') openDeleteAccountDialog(account);
      else if (account) openRejectAccountDialog(account);
    }
    else if (action === 'open-accounts') { activeTab = 'accounts'; profilePlayerId = ''; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'logout') {
      button.disabled = true;
      clearOfflineData();
      await client.auth.signOut({ scope: 'local' });
      location.reload();
    }
    else if (action === 'leader-scope') { leaderScope = button.dataset.scope; renderAdmin(); }
    else if (action === 'new-season') openSeasonDialog();
    else if (action === 'ranking-metric') { rankingMetric = button.dataset.metric; renderAdmin(); }
    else if (action === 'new-match') openMatchDialog();
    else if (action === 'week-shift') { weeklyReportStart = shiftDays(weeklyReportStart, Number(button.dataset.days)); renderAdmin(); }
    else if (action === 'print-week') printWeeklyReport();
    else if (action === 'open-weekly') { weeklyReportStart = ''; goTab('weekly'); }
    else if (action === 'edit-match') openMatchDialog(admin.matches.find((item) => item.id === id));
    else if (action === 'delete-match') { const match = admin.matches.find((item) => item.id === id); if (match) openDeleteMatchDialog(match); }
    else if (action === 'view-match') { activeTab = 'matches'; matchDetailId = id; profilePlayerId = ''; detailSessionId = ''; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'pick-slot' || action === 'remove-sub') {
      const match = admin.matches.find((item) => item.id === matchDetailId);
      if (match && action === 'pick-slot') openSlotPicker(match, Number(button.dataset.slot));
      else if (match) await removeSubstitution(match, Number(button.dataset.minute), button.dataset.out, button.dataset.in);
    }
    else if (action === 'edit-convocation') { const target = admin.matches.find((item) => item.id === id); if (target) openConvocationDialog(target); }
    else if (action === 'back-matches') { matchDetailId = ''; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'match-team-filter') { matchTeamFilter = button.dataset.team || ''; renderAdmin(); }
    else if (action === 'new-measurement') openMeasurementDialog(id);
    else if (action === 'new-injury') openInjuryDialog(id);
    else if (action === 'upload-document') openDocumentDialog();
    else if (action === 'delete-document') { const item = (admin.documents || []).find((doc) => doc.id === id); if (item) openDeleteDocumentDialog(item); }
    else if (action === 'edit-injury') { const injury = admin.injuries.find((item) => item.id === id); if (injury) openInjuryDialog(injury.player_id, injury); }
    else if (action === 'delete-injury') { const injury = admin.injuries.find((item) => item.id === id); if (injury) openDeleteInjuryDialog(injury); }
    else if (action === 'edit-measurement' || action === 'delete-measurement') {
      const measurement = (admin.measurements || []).find((item) => item.id === id);
      if (measurement && action === 'edit-measurement') openMeasurementDialog(measurement.player_id, measurement);
      else if (measurement) openDeleteMeasurementDialog(measurement);
    }
    else if (action === 'export-period') openExportDialog();
    else if (action === 'export-session') {
      const session = admin.sessions.find((item) => item.id === id);
      if (session) {
        const count = exportSessionsCsv([session], `${session.session_date}_${fileSafe(session.title) || 'seance'}.csv`);
        toast(`${count} ligne${count === 1 ? '' : 's'} exportée${count === 1 ? '' : 's'}.`);
      }
    }
    else if (action === 'open-whatsapp') {
      const text = one('#reminder-message')?.value || '';
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
    else if (action === 'view-player') { profilePlayerId = id; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'close-profile') { profilePlayerId = ''; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'view-session') { profilePlayerId = ''; selectedSessionId = id; detailSessionId = id; activeTab = 'sessions'; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'show-link') {
      const target = admin.sessions.find((item) => item.id === id);
      if (target?.shared_token) openInviteDialog(`${location.origin}${location.pathname}?token=s-${target.shared_token}`, target.title);
    }
    else if (action === 'back-sessions') { activeTab = 'sessions'; detailSessionId = ''; renderAdmin(); }
    else if (action === 'close-session' || action === 'reopen-session') {
      const reopen = action === 'reopen-session';
      const { error } = await client.from('sessions').update({ status: reopen ? 'open' : 'closed' }).eq('id', id);
      if (error) toast(reopen ? 'Impossible de rouvrir la séance.' : 'Impossible de clôturer la séance.');
      else { await loadAdmin(); renderAdmin(); toast(reopen ? 'Séance rouverte.' : 'Séance clôturée.'); }
    } else if (action === 'archive-question' || action === 'restore-question') {
      const { error } = await client.from('questionnaire_questions').update({ active: action === 'restore-question' }).eq('id', id);
      if (error) toast('Impossible de modifier la question.');
      else { await loadAdmin(); renderAdmin(); }
    } else if (action === 'preview-questionnaire') {
      openQuestionnairePreview(button.dataset.kind === 'workload' ? 'workload' : 'wellness');
    } else if (action === 'apply-questions') {
      button.disabled = true;
      await applyQuestionsToSessions();
    } else if (action === 'move-question') {
      const moveKind = button.dataset.kind === 'workload' ? 'workload' : 'wellness';
      const active = activeQuestions(moveKind);
      const index = active.findIndex((item) => item.id === id);
      const other = active[index + Number(button.dataset.direction)];
      if (!other) return;
      // Renumérote toute la liste : un simple échange ne fait rien si deux questions ont le même ordre.
      const reordered = [...active];
      [reordered[index], reordered[index + Number(button.dataset.direction)]] = [other, reordered[index]];
      const results = await Promise.all(reordered
        .map((item, position) => ({ item, position: position + 1 }))
        .filter(({ item, position }) => item.sort_order !== position)
        .map(({ item, position }) => client.from(QUESTION_KINDS[moveKind].table).update({ sort_order: position }).eq('id', item.id)));
      if (results.some((result) => result.error)) toast('Impossible de déplacer la question.');
      await loadAdmin(); renderAdmin();
    } else if (action === 'archive-player' || action === 'restore-player') {
      const { error } = await client.from('players').update({ active: action === 'restore-player' }).eq('id', id);
      if (error) toast('Impossible de modifier l’effectif.');
      else { await loadAdmin(); renderAdmin(); }
    } else if (action === 'show-active') { showArchivedPlayers = false; renderAdmin(); }
    else if (action === 'show-archived') { showArchivedPlayers = true; renderAdmin(); }
    else if (action === 'close-dialog') one('#secure-dialog')?.close();
  }

  // ═══════════════ Espace joueurs et parents ═══════════════
  // Les joueurs ne lisent ni n’écrivent aucune table : tout passe par les fonctions serveur player_portal,
  // player_set_attendance, player_submit_wellness et player_submit_workload, qui contrôlent l’accès et les créneaux.
  // ——— Documents partagés (espace de stockage privé « documents ») ———
  const DOCUMENT_CATEGORIES = ['Calendrier', 'Règlement', 'Autorisation', 'Exercices', 'Infos pratiques', 'Autre'];
  const DOCUMENT_ICONS = { Calendrier: 'calendar', Règlement: 'book', Autorisation: 'pen', Exercices: 'run', 'Infos pratiques': 'info', Autre: 'document' };
  const DOCUMENT_TYPES = 'application/pdf,image/jpeg,image/png,image/webp,image/heic,text/plain,.doc,.docx,.xls,.xlsx,.pptx';
  const fileSize = (bytes) => (bytes >= 1048576 ? `${fr(bytes / 1048576, 1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`);
  const slug = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9.]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 80) || 'document';

  function renderDocuments() {
    const ready = isPortal() ? Array.isArray(portal.documents) : admin.documentsReady;
    const list = (isPortal() ? portal.documents : admin.documents) || [];
    const canEdit = !isPortal() && !readOnly;
    const intro = isPortal() ? 'Les documents de l’équipe : calendrier, règlement, autorisations, exercices…' : 'Dépose ici les documents à partager avec les joueurs et les parents (ou réservés au staff).';
    if (!ready) return `<div class="secure-title"><div><p class="eyebrow page-label">DOCUMENTS</p><h1>Documents</h1><p>${intro}</p></div></div><section class="secure-panel"><p class="secure-muted">Les documents ne sont pas encore activés.</p></section>`;
    const grouped = DOCUMENT_CATEGORIES.map((category) => ({ category, items: list.filter((item) => item.category === category) })).filter((group) => group.items.length);
    const cards = grouped.map(({ category, items }) => `<section class="secure-panel doc-group"><h2>${icon(DOCUMENT_ICONS[category])} ${html(category)}</h2><ul class="doc-list">${items.map((item) => `<li class="doc-item"><button type="button" class="doc-open" data-doc-open="${html(item.id)}"><span class="doc-icon" aria-hidden="true">${/pdf/.test(item.mime_type) ? 'PDF' : /image/.test(item.mime_type) ? 'IMG' : /sheet|excel/.test(item.mime_type) ? 'XLS' : /word/.test(item.mime_type) ? 'DOC' : 'FICH'}</span><span class="doc-body"><strong>${html(item.title)}</strong>${item.description ? `<small>${html(item.description)}</small>` : ''}<small class="doc-meta">${html(dateText(item.created_at.slice(0, 10)))} · ${fileSize(item.size_bytes)}${item.audience === 'staff' ? ' · <b>réservé au staff</b>' : ''}</small></span><span class="doc-dl">Ouvrir ↗</span></button>${canEdit ? `<button type="button" class="btn button-secondary secure-small" data-action="delete-document" data-id="${html(item.id)}" aria-label="Supprimer ${html(item.title)}">Supprimer</button>` : ''}</li>`).join('')}</ul></section>`).join('');
    const upload = canEdit ? '<button class="btn" type="button" data-action="upload-document">+ Ajouter un document</button>' : '';
    return `<div class="secure-title"><div><p class="eyebrow page-label">DOCUMENTS</p><h1>Documents</h1><p class="help-text">${intro}</p></div>${upload}</div>${cards || '<section class="secure-panel"><p class="secure-muted">Aucun document pour le moment.</p></section>'}`;
  }

  function openDocumentDialog() {
    const dialog = openDialog(`<form id="document-form"><h2>Ajouter un document</h2><label class="secure-field">Fichier <span class="secure-muted">(PDF, image, Word, Excel… 10 Mo maximum)</span><input name="file" type="file" required accept="${DOCUMENT_TYPES}"></label><label class="secure-field">Titre<input name="title" required maxlength="120" placeholder="Ex. Calendrier des matchs – phase 2"></label><div class="measure-fields"><label class="secure-field">Catégorie<select name="category">${DOCUMENT_CATEGORIES.map((category) => `<option>${category}</option>`).join('')}</select></label><label class="secure-field">Visible par<select name="audience"><option value="all">Toute l’équipe (joueurs, parents, staff)</option><option value="staff">Staff uniquement</option></select></label></div><label class="secure-field">Description <span class="secure-muted">(facultatif)</span><textarea name="description" rows="2" maxlength="500"></textarea></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Envoyer</button></div></form>`);
    const form = one('#document-form', dialog);
    form.elements.file.addEventListener('change', () => {
      const file = form.elements.file.files[0];
      if (file && !form.elements.title.value) form.elements.title.value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120);
    });
    form.onsubmit = async (event) => {
      event.preventDefault();
      const error = one('#dialog-error', dialog);
      const file = form.elements.file.files[0];
      if (!file) { error.textContent = 'Choisis un fichier.'; return; }
      if (file.size > 10485760) { error.textContent = 'Fichier trop lourd (10 Mo maximum).'; return; }
      const submit = one('button[type="submit"]', form);
      submit.disabled = true;
      submit.textContent = 'Envoi…';
      const category = form.elements.category.value;
      const path = `${slug(category)}/${Date.now()}-${slug(file.name)}`;
      const { error: uploadError } = await client.storage.from('documents').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      if (uploadError) {
        submit.disabled = false;
        submit.textContent = 'Envoyer';
        error.textContent = /mime|type/i.test(uploadError.message || '') ? 'Type de fichier non accepté (PDF, image, Word, Excel, PowerPoint ou texte).' : /size|large/i.test(uploadError.message || '') ? 'Fichier trop lourd (10 Mo maximum).' : 'Envoi impossible. Réessaie.';
        return;
      }
      const { data: userData } = await client.auth.getUser();
      const { error: insertError } = await client.from('team_documents').insert({
        title: form.elements.title.value.trim(), category, description: form.elements.description.value.trim(), file_path: path,
        file_name: file.name.slice(0, 200), mime_type: (file.type || '').slice(0, 120), size_bytes: file.size, audience: form.elements.audience.value, created_by: userData?.user?.id || null,
      });
      if (insertError) {
        await client.storage.from('documents').remove([path]);
        submit.disabled = false;
        submit.textContent = 'Envoyer';
        error.textContent = 'Enregistrement impossible. Réessaie.';
        return;
      }
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast('Document ajouté.');
    };
  }

  function openDeleteDocumentDialog(item) {
    const dialog = openDialog(`<form id="delete-document-form"><h2>Supprimer ce document ?</h2><p>« ${html(item.title)} » ne sera plus visible. Cette suppression est définitive.</p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Supprimer</button></div></form>`);
    one('#delete-document-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const { error } = await client.from('team_documents').delete().eq('id', item.id);
      if (error) { one('#dialog-error', dialog).textContent = 'Suppression impossible.'; return; }
      await client.storage.from('documents').remove([item.file_path]);
      dialog.close();
      await loadAdmin();
      renderAdmin();
      toast('Document supprimé.');
    };
  }

  // Ouverture : lien temporaire (5 minutes) vers le fichier privé.
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-doc-open]');
    if (!button) return;
    const list = (isPortal() ? portal.documents : admin.documents) || [];
    const item = list.find((doc) => doc.id === button.dataset.docOpen);
    if (!item) return;
    const opened = window.open('', '_blank');
    const { data, error } = await client.storage.from('documents').createSignedUrl(item.file_path, 300);
    if (error || !data?.signedUrl) { opened?.close(); toast('Document indisponible pour le moment.'); return; }
    if (opened) opened.location.href = data.signedUrl;
    else location.href = data.signedUrl;
  });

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
    return `<div data-notif-block="settings"><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">NOTIFICATIONS</p><h2>Sur cet appareil</h2><p>${status}</p></div>${button}</div></section>${window.SuiviDisplay ? window.SuiviDisplay.panel() : ''}</div>`;
  }

  function refreshNotifBlocks() {
    many('[data-notif-block="banner"]').forEach((block) => { block.outerHTML = notifBanner(); });
    many('[data-notif-block="settings"]').forEach((block) => { block.outerHTML = notifSettings(); });
  }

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
    const unread = msgUnread();
    many('[data-tab="messages"], [data-portal-tab="messages"]').forEach((button) => {
      button.hidden = msg.ready === false;
      button.innerHTML = `${button.dataset.portalTab ? icon('message') : ''}Messagerie${unread ? ` <span class="nav-count" title="Messages non lus">${unread}</span>` : ''}`;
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
    return `<div class="msg-layout ${active ? 'has-active' : ''}"><aside class="msg-list">${list || '<p class="secure-muted msg-empty">Aucune discussion pour le moment.</p>'}</aside><section class="msg-main">${thread}</section></div>`;
  }

  function renderMessaging() {
    if (!msg.loadedAt || Date.now() - msg.loadedAt > 10000) refreshMessaging();
    return `<div class="secure-title"><div><p class="eyebrow page-label">MESSAGERIE</p><h1>Messagerie</h1><p>${isPortal() ? 'Écris au staff : à toute l’équipe d’encadrement ou à un seul membre.' : 'Écris à un joueur, à un parent, à plusieurs familles ou au staff.'}</p></div><button class="btn" type="button" data-msg-action="new">+ Nouvelle discussion</button></div><div id="msg-root">${renderMessagingInner()}</div>`;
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
    if (msg.timer) return;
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
    const dialog = openDialog(`<form id="msg-new-form" class="msg-new-form"><h2>Nouvelle discussion</h2>${contacts.length > 8 ? '<input class="msg-search" type="search" placeholder="Rechercher un nom…" aria-label="Rechercher un contact">' : ''}<div class="msg-contacts">${group(isPortal() ? 'Staff de l’équipe' : 'Staff', staff, 'staff')}${isPortal() ? '' : group('Joueurs et parents', families, 'family')}${contacts.length ? '' : '<p class="secure-muted">Aucun contact disponible pour le moment.</p>'}</div><label class="secure-field msg-title-field" hidden>Nom de la discussion <span class="secure-muted">(facultatif)</span><input name="title" maxlength="80" placeholder="Ex. Déplacement à Rive-de-Gier"></label><label class="secure-field">Message<textarea name="body" rows="4" maxlength="2000" required placeholder="Écris ton message…"></textarea></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Envoyer</button></div></form>`);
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
    // Documents de l’équipe (lecture directe, filtrée par les règles d’accès de Supabase).
    try {
      const documents = await client.from('team_documents').select('id,title,category,description,file_path,file_name,mime_type,size_bytes,audience,created_at').order('created_at', { ascending: false });
      portal.documents = documents.error ? null : (documents.data || []);
    } catch { portal.documents = null; }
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
  }

  // Écran d’accueil d’un compte pas encore validé (ou refusé), dans la carte de connexion.
  function showAccessMessage(title, message) {
    const card = one('.access-card');
    if (!card) return;
    card.innerHTML = `<div class="access-brand"><img src="logo.svg" alt=""><div><strong>LA DUCHÈRE · U14</strong><span>Suivi U14</span></div></div><h1>${html(title)}</h1><p>${message}</p><button class="btn" type="button" id="access-logout">Se déconnecter</button>`;
    one('#access-logout').onclick = async () => { await client.auth.signOut({ scope: 'local' }); location.reload(); };
  }

  async function openPortal() {
    try {
      await loadPortal();
    } catch {
      showAccessMessage('Espace joueurs indisponible', 'L’espace joueurs n’est pas encore ouvert. Réessaie plus tard ou contacte le staff.');
      return;
    }
    const profile = portal.data.profile;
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
    one('.shell').hidden = true;
    let root = one('#portal-app');
    if (!root) {
      document.body.insertAdjacentHTML('beforeend', '<div id="portal-app" class="portal-app"><header class="secure-header"><div class="secure-brand"><img src="logo.svg" alt=""><strong>LA DUCHÈRE · U14</strong></div><div class="secure-header-actions"><span id="portal-child"></span><button class="secure-account" type="button" data-action="portal-account" aria-label="Ouvrir mon profil"></button></div></header><nav class="secure-nav" aria-label="Espace joueur"><button data-portal-tab="dashboard">' + icon('home') + 'Tableau de bord</button><button data-portal-tab="fiche">' + icon('user') + 'Fiche joueur</button><button data-portal-tab="messages">' + icon('message') + 'Messagerie</button></nav><main class="secure-content" id="portal-content"></main></div>');
      root = one('#portal-app');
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
    one('#portal-child').innerHTML = players.length > 1
      ? `<select id="portal-player" class="portal-child-select" aria-label="Choisir l’enfant">${players.map((item) => `<option value="${html(item.id)}" ${item.id === portal.playerId ? 'selected' : ''}>${html(shortName(item.display_name))}</option>`).join('')}</select>`
      : '';
    const ficheLabel = profile.role === 'joueur' ? 'Ma fiche' : `Fiche de ${player ? shortName(player.display_name) : 'joueur'}`;
    many('[data-portal-tab]', root).forEach((button) => {
      if (button.dataset.portalTab === 'fiche') button.innerHTML = icon('user') + html(ficheLabel);
      if (button.dataset.portalTab === 'dashboard') { const unseen = unseenConvocations() + admin.players.reduce((sum, item) => sum + admin.sessions.filter((session) => needsAnswer(session, item.id)).length + missingAvailability(item.id), 0); button.innerHTML = `${icon('home')}Tableau de bord${unseen ? ` <span class="nav-count" title="Nouveautés : convocation ou séance à confirmer">${unseen}</span>` : ''}`; }
      button.classList.toggle('active', button.dataset.portalTab === portal.tab || ((portal.tab === 'session' || portal.tab === 'convocation') && button.dataset.portalTab === 'dashboard') || (portal.tab === 'match' && button.dataset.portalTab === (portal.matchFrom === 'dashboard' ? 'dashboard' : 'fiche')));
    });
    const content = one('#portal-content');
    if (portal.tab === 'fiche' && player) content.innerHTML = renderPlayerProfile(player.id);
    else if (portal.tab === 'account') content.innerHTML = renderPortalAccount();
    else if (portal.tab === 'session') content.innerHTML = renderPortalSession(portal.sessionId);
    else if (portal.tab === 'match') content.innerHTML = renderPortalMatch();
    else if (portal.tab === 'convocation') content.innerHTML = renderPortalConvocation(portal.convocationId);
    else if (portal.tab === 'messages') content.innerHTML = renderMessaging();
    else if (portal.tab === 'documents') content.innerHTML = renderDocuments();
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
    return `<div class="portal-match"><div class="secure-title"><div><p class="eyebrow">MATCH · ${html(match.team)}</p><h1>${html(matchTitle(match))}</h1><p>${details}</p></div><button class="btn button-secondary" data-action="portal-tab" data-tab="${portal.matchFrom === 'dashboard' ? 'dashboard' : 'fiche'}">${portal.matchFrom === 'dashboard' ? 'Retour au tableau de bord' : 'Retour à la fiche'}</button></div><div class="match-hero"><div>${teamBadge(match.team)}<span>La Duchère</span></div><strong>${scoreText(match)}</strong><div><span>${html(match.opponent)}</span>${resultBadge(match)}</div></div><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">COMPOSITION</p><h2>Équipe alignée</h2></div></div>${composition}</section></div>`;
  }

  // Séance à venir où le joueur convoqué n’a pas encore dit s’il vient : mise en avant jusqu’à sa réponse.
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
      return `<article class="avail-card ${answer ? '' : 'avail-ask'}"><p class="avail-head">${icon('calendar')} ${answer ? 'Disponibilité donnée' : 'Es-tu disponible ?'} · ${[...new Set([match.team, match.competition])].map(html).join(' · ')}</p><h3>${html(title)}</h3><p class="avail-when">${html(fullDateText(match.match_date))}${match.venue ? ` · ${html(match.venue)}` : ''}</p><div class="rsvp-group" role="group" aria-label="Disponibilité">${buttons}</div><input class="avail-comment" data-avail-comment="${html(match.id)}" maxlength="200" placeholder="Un mot pour le staff ? (facultatif, ex. retour de vacances le samedi)" value="${html(answer?.comment || '')}"></article>`;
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
    return `<article class="session-hero" data-action="portal-session" data-id="${html(session.id)}" tabindex="0" role="button" aria-label="Ouvrir la séance ${html(session.title)}"><div class="convoc-hero-top"><span class="convoc-hero-kicker">${icon('bell')} Nouvelle séance · ${isMatch(session) ? 'Match' : 'Entraînement'}</span><span class="convoc-hero-new">À confirmer</span></div><h3>${html(session.title)}</h3><ul class="convoc-hero-facts">${facts.map(([glyph, text]) => `<li>${icon(glyph)}${html(text)}</li>`).join('')}</ul>${session.details ? `<p class="session-hero-details">${icon('info')} ${html(session.details.length > 140 ? `${session.details.slice(0, 140)}…` : session.details)}</p>` : ''}<p class="session-hero-ask">Tu viens ?</p>${portalActions(session, playerId, true)}</article>`;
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
    return `${rsvp}${items ? `<div class="q-group">${items}</div>` : ''}`;
  }

  function renderPortalDashboard() {
    const playerId = portal.playerId;
    const player = admin.players.find((item) => item.id === playerId);
    const now = portalNow();
    const sessions = admin.sessions.filter((session) => isConvoked(attendanceOf(session.id, playerId)));
    const upcoming = sessions.filter((session) => new Date(session.ends_at).getTime() >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    // Nouvelles séances sans réponse : en bandeau tout en haut (comme une convocation) jusqu’à la réponse du joueur.
    const pending = upcoming.filter((session) => needsAnswer(session, playerId));
    const others = upcoming.filter((session) => !needsAnswer(session, playerId));
    const pendingBlock = pending.length ? `<section class="portal-section"><h2>Nouvelle${pending.length > 1 ? 's' : ''} séance${pending.length > 1 ? 's' : ''} à confirmer</h2>${pending.map((session) => portalSessionHero(session, playerId)).join('')}</section>` : '';
    const past = sessions.filter((session) => new Date(session.ends_at).getTime() < now).sort((a, b) => b.starts_at.localeCompare(a.starts_at)).slice(0, 5);
    const greeting = portal.data?.profile?.role === 'joueur' ? `Salut ${html(shortName(player?.display_name || ''))} !` : `Suivi de ${html(shortName(player?.display_name || ''))}`;
    return `<div class="secure-title"><div><p class="eyebrow page-label">TABLEAU DE BORD</p><h1>${greeting}</h1></div></div>${notifBanner()}${pendingBlock}${renderPortalConvocations(playerId)}${renderPortalAvailability(playerId)}${lastPlayedMatch() ? `<section class="portal-section"><h2>Dernier match</h2>${lastMatchCard(lastPlayedMatch(), 'portal-match')}</section>` : ''}<section class="portal-section"><h2>Prochaines séances</h2>${others.length ? others.map((session) => portalSessionCard(session, playerId)).join('') : `<p class="secure-muted portal-empty">${pending.length ? 'Aucune autre séance prévue.' : 'Aucune séance prévue pour le moment.'}</p>`}</section>${past.length ? `<section class="portal-section"><h2>Dernières séances</h2>${past.map((session) => portalSessionCard(session, playerId)).join('')}</section>` : ''}`;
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
        title: convocation.home_away === 'EXT' ? `${convocation.opponent} – La Duchère` : `La Duchère – ${convocation.opponent}`,
        date: convocation.match_date, kickoff: convocation.kickoff_time, meetingTime: convocation.meeting_time,
        meetingPlace: convocation.meeting_place, homeAway: convocation.home_away, venue: convocation.venue, note: convocation.convocation_note,
      };
    }
    const info = convocation[`${status}_info`] || {};
    const team = u15Team(status);
    return {
      title: info.opponent ? (info.home_away === 'EXT' ? `${info.opponent} – La Duchère ${team}` : `La Duchère ${team} – ${info.opponent}`) : `Match ${team}`,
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
      meeting ? ['pin', `RDV ${meeting}`] : null,
    ].filter(Boolean);
    const statusText = status === 'convoque' ? '✓ Convoqué' : status === 'non_convoque' ? 'Non convoqué' : `✓ Convoqué en ${u15Team(status)}`;
    const kicker = u15 ? `${icon('megaphone')} Convocation ${u15Team(status)}` : `${icon('megaphone')} Convocation · ${[...new Set([convocation.team, convocation.competition])].map(html).join(' · ')}`;
    return `<article class="convoc-hero ${called ? 'is-called' : 'is-not-called'} ${u15 ? 'is-u15' : ''} ${fresh ? 'is-new' : ''}" data-action="portal-convocation" data-id="${html(convocation.id)}" tabindex="0" role="button" aria-label="Ouvrir la convocation ${html(view.title)}"><div class="convoc-hero-top"><span class="convoc-hero-kicker">${kicker}</span>${fresh ? '<span class="convoc-hero-new">Nouveau</span>' : ''}</div>${u15 ? `<p class="convoc-u15-banner">Convoqué avec les ${u15Team(status)} (pas avec les U14)</p>` : ''}<h3>${html(view.title)}</h3>${!u15 && convocation.label ? `<p class="convoc-hero-label">${html(convocation.label)}</p>` : ''}<ul class="convoc-hero-facts">${facts.map(([glyph, text]) => `<li>${icon(glyph)}${html(text)}</li>`).join('')}</ul>${u15 && view.missing ? '<p class="convoc-hero-label">Les détails du match U15 seront précisés par le staff.</p>' : ''}<div class="convoc-hero-bottom"><span class="convoc-hero-status">${html(statusText)}</span><span class="convoc-hero-open">Voir la convocation →</span></div></article>`;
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
    const details = `<div class="portal-info">${info('Date', html(view.date ? fullDateText(view.date) : 'À confirmer'))}${info('Coup d’envoi', html(timeText(view.kickoff) || 'À venir'))}${info('Rendez-vous', html([timeText(view.meetingTime), view.meetingPlace].filter(Boolean).join(' · ') || 'À venir'))}${info('Match', html([HOME_AWAY[view.homeAway], view.venue].filter(Boolean).join(' · ') || 'À venir'))}</div>${view.note ? `<div class="portal-details"><span>Infos du staff</span><p>${html(view.note)}</p></div>` : ''}`;
    const head = u15
      ? `<section class="u15-hero"><p class="u15-hero-kicker">${icon('megaphone')} Convocation ${u15Team(status)}</p><h2>${name} est convoqué en ${u15Team(status)}</h2><p class="u15-hero-match">${html(view.title)}</p>${view.missing ? '<p>Les détails du match U15 seront précisés par le staff.</p>' : ''}</section><section class="secure-panel u15-panel"><div class="secure-title"><div><p class="eyebrow">MATCH ${u15Team(status)}</p><h2>Infos de la convocation</h2></div></div>${details}</section>`
      : `<section class="secure-panel convoc-status-panel convoc-status-${html(status)}"><p class="convoc-message">${convocationStatusChip(status)} <span>${message}</span></p></section><section class="secure-panel">${details}</section>`;
    const u14Reminder = u15 ? `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">POUR INFO · MATCH U14</p><h2>${html(matchTitle(convocation))}</h2><p>${html(fullDateText(convocation.match_date))}${convocation.kickoff_time ? ` · coup d’envoi ${html(timeText(convocation.kickoff_time))}` : ''}</p></div></div></section>` : '';
    return `<div class="secure-title"><div><p class="eyebrow">CONVOCATION · ${u15 ? u15Team(status) : html(convocation.team)}</p><h1>${html(view.title)}</h1></div><button class="btn button-secondary" data-action="portal-tab" data-tab="dashboard">Retour</button></div>${head}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">GROUPE</p><h2>Joueurs convoqués</h2></div></div>${group('convoque', 'Convoqués U14') || '<p class="secure-muted">La liste n’est pas encore connue.</p>'}${group('u15_d2', 'Convoqués en U15-D2')}${group('u15_r1', 'Convoqués en U15-R1')}</section>${u14Reminder}`;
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
    return `<div class="secure-title"><div><p class="eyebrow">${isMatch(session) ? 'MATCH' : 'ENTRAÎNEMENT'}</p><h1>${html(session.title)}</h1></div><button class="btn button-secondary" data-action="portal-tab" data-tab="dashboard">Retour</button></div><section class="secure-panel"><div class="portal-info">${info('Date', parisFormat(session.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${info('Horaires', html(scheduleText(session) || 'À venir'))}${info('Lieu', html(session.location || 'À venir'))}${info('Présence', `<span class="att-chip att-${state}">${label}</span>`)}</div>${session.details ? `<div class="portal-details"><span>Infos complémentaires</span><p>${html(session.details)}</p></div>` : ''}${portalActions(session, playerId)}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">AVANT LA SÉANCE</p><h2>Questionnaire wellness</h2></div></div>${wellnessRecap}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">APRÈS LA SÉANCE</p><h2>Questionnaire de charge</h2></div></div>${workloadRecap}</section>`;
  }

  function renderPortalAccount() {
    const profile = portal.data?.profile || {};
    const linked = admin.players.map((player) => html(player.display_name)).join(', ');
    return `<div class="secure-title"><div><p class="eyebrow page-label">MON PROFIL</p><h1>${html(profile.full_name || 'Mon profil')}</h1></div></div><section class="secure-panel account-card"><div class="account-head"><span class="account-avatar">${html(profile.full_name ? initials(profile.full_name) : (profile.email || '?').slice(0, 2).toUpperCase())}</span><div><strong>${html(profile.full_name || 'Nom non renseigné')}</strong><span class="account-role">${html(roleLabel(profile.role))}</span><span class="secure-muted">${html(contactText(profile.email))}</span></div></div><div class="portal-info">${linked ? `<div><span>${profile.role === 'parent' ? 'Enfant(s) suivi(s)' : 'Fiche joueur'}</span><strong>${linked}</strong></div>` : ''}</div></section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SÉCURITÉ</p><h2>Connexion</h2></div></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-action="change-password">Changer le mot de passe</button></div></section>${notifSettings()}${isPortal() || readOnly ? '' : '<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">SAUVEGARDE</p><h2>Sauvegarde complète</h2><p>Télécharge toutes les données de l’équipe dans un fichier Excel (une feuille par tableau) : effectif, séances, présences, wellness, charge, matchs, convocations, blessures, mesures, comptes. À faire une fois par mois et à garder en lieu sûr : il contient des données personnelles de mineurs.</p></div><button class="btn" type="button" data-backup="full">Télécharger la sauvegarde</button></div></section>'}<section class="secure-panel account-logout"><button class="btn" type="button" data-action="logout">Déconnexion</button></section>`;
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
    const fields = questions.map((question, index) => `<fieldset class="pq-question"><legend>${index + 1}. ${html(question.metricKey === 'rpe' ? 'Effort ressenti pendant la séance (RPE)' : question.prompt)}${question.required ? '' : ' <span class="secure-muted">(facultatif)</span>'}</legend>${question.helpText ? `<p class="secure-muted">${html(question.helpText)}</p>` : ''}${field(question)}</fieldset>`).join('');
    const title = kind === 'wellness' ? 'Questionnaire wellness' : 'Questionnaire de charge';
    const dialog = openDialog(`<form id="portal-questionnaire" class="portal-questionnaire"><h2>${title}</h2><p>${html(session.title)} · ${parisFormat(session.starts_at, { weekday: 'long', day: 'numeric', month: 'long' })}</p>${fields || '<p class="secure-muted">Aucune question.</p>'}${kind === 'wellness' ? '<label class="secure-field">Un mot pour le staff ? (facultatif)<textarea name="note" maxlength="240" rows="2"></textarea></label>' : ''}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Envoyer</button></div></form>`);
    const form = one('#portal-questionnaire', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const answers = {};
      for (const question of questions) {
        const value = question.type === 'scale'
          ? form.querySelector(`input[name="q-${CSS.escape(question.id)}"]:checked`)?.value
          : form.elements[`q-${question.id}`]?.value;
        if (value !== undefined && value !== '') answers[question.id] = question.type === 'scale' || question.type === 'number' ? Number(value) : value;
      }
      const submit = one('button[type="submit"]', form);
      submit.disabled = true;
      const params = { p_session_id: session.id, p_player_id: portal.playerId, p_answers: answers };
      const { error } = kind === 'wellness'
        ? await client.rpc('player_submit_wellness', { ...params, p_note: form.elements.note?.value || '' })
        : await client.rpc('player_submit_workload', params);
      submit.disabled = false;
      if (error) { one('#dialog-error', dialog).textContent = rpcMessage(error, PORTAL_ERRORS, 'Envoi impossible. Réessaie dans un instant.'); return; }
      dialog.close();
      await refreshPortal();
      toast('Réponses envoyées. Merci !');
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

  // Sans réseau : ouverture à partir de la copie gardée sur ce téléphone, si elle appartient au compte connecté.
  async function openOffline() {
    let snapshotUser = '';
    try { snapshotUser = JSON.parse(localStorage.getItem(OFFLINE_SNAPSHOT_KEY) || 'null')?.userId || ''; } catch { return false; }
    const { data } = await client.auth.getSession();
    if (!snapshotUser || data?.session?.user?.id !== snapshotUser || !loadOfflineSnapshot()) return false;
    offlineMode = true;
    baseReadOnly = false;
    readOnly = false;
    activeTab = 'sessions';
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
      baseReadOnly = false;
      readOnly = false;
      await loadAdmin();
      openAdmin();
      flushOfflineQueue();
      return;
    }
    // Compte staff validé avec l’accès « staff » : l’appli admin en lecture seule.
    const { data: staff, error: staffError } = await client.rpc('is_app_staff');
    if (!staffError && staff === true) {
      baseReadOnly = true;
      readOnly = true;
      await loadAdmin();
      openAdmin();
      return;
    }
    await openPortal();
  }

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
  // Session gardée sur l’appareil : on ouvre directement l’appli. Si le chargement échoue (réseau faible…),
  // on garde la connexion et on propose de réessayer au lieu de redemander e-mail et mot de passe.
  async function resumeSession() {
    const { data } = await client.auth.getSession();
    if (!data.session) return;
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
  resumeSession();
  window.WellnessAdminReady = true;
})();
