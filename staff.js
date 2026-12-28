// Écrans du staff (séances, matchs, suivi, comptes, réglages). Chargé par secure-app.js (loadStaff) après la connexion
// d’un compte staff ; jamais téléchargé par les joueurs et les parents. Utilise les fonctions communes de secure-app.js.
  // Actions qui modifient des données (masquées et bloquées en lecture seule).
  const WRITE_ACTIONS = ['account-view', 'edit-player-profile', 'delete-photo', 'new-session', 'month-sessions', 'new-season', 'edit-session', 'delete-session', 'close-session', 'reopen-session', 'new-player', 'edit-player', 'archive-player', 'restore-player',
    'new-question', 'edit-question', 'archive-question', 'restore-question', 'move-question', 'new-workload-question', 'edit-workload-question', 'archive-workload-question',
    'restore-workload-question', 'new-measurement', 'edit-measurement', 'delete-measurement', 'new-match', 'edit-match', 'delete-match', 'club-logo', 'pick-slot', 'remove-sub',
    'enter-wellness', 'enter-workload', 'quick-attendance', 'quick-rpe', 'copy-reminder', 'open-whatsapp', 'push-reminder', 'show-link', 'account-approve', 'account-reject', 'account-delete', 'open-accounts', 'apply-questions', 'edit-convocation', 'new-injury', 'edit-injury', 'delete-injury', 'account-password', 'upload-document', 'delete-document',
    'save-test-entry', 'run-test-import', 'toggle-test', 'add-custom-test', 'delete-custom-test', 'new-test-value', 'delete-test-value', 'new-fms', 'delete-fms', 'new-skinfold', 'delete-skinfold', 'import-video', 'import-players'];
  // Champs modifiables directement dans les tableaux (désactivés en lecture seule).
  const EDIT_FIELDS = '.ms-input, select[data-attendance], .secure-answer-edit, .secure-session-duration, .secure-player-duration, .secure-u15-minutes, [data-formation], .sub-form input, .sub-form select, .sub-form button, #account-form input, #account-form select, #account-form button';
  let selectedSessionId = '';
  let detailSessionId = '';
  let selectedWorkloadPlayerId = '';
  let showArchivedPlayers = false;
  let matchDetailId = '';
  let matchTeamFilter = '';
  let matchesTab = 'list'; // page Matchs : « Matchs » ou « Statistiques »
  let matchesAll = false; // listes courtes (à venir et 3 derniers) ou complètes
  let sessionsAll = false;
  let calendarMonth = new Date().toLocaleDateString('sv-SE').slice(0, 7);
  let rankingMetric = 'vmi';
  let leaderScope = 'total';
  const sessionFilters = { q: '', type: '', month: '', status: '' };
  // Pondérations McGahan et al. (2019), identifiées par l’id des questions wellness.
  const isScoredQuestion = (question) => !!(question && WELLNESS_WEIGHTS[question.id]);
  const playerLink = (player) => `<button class="secure-player-link" type="button" data-action="view-player" data-id="${html(player.id)}" title="Ouvrir la fiche de ${html(player.display_name)}">${html(shortName(player.display_name))}</button>`;
  const MATCH_LOAD_LEGEND = [['red', '> 700 UA'], ['orange', '550 – 700 UA'], ['green', '400 – 550 UA'], ['blue', '< 400 UA']];
  const TRAINING_LOAD_LEGEND = [['red', '> 700 UA'], ['orange', '450 – 700 UA'], ['green', '200 – 450 UA'], ['blue', '< 200 UA']];
  const sessionLoadLegend = (session) => toneLegend(isMatch(session) ? MATCH_LOAD_LEGEND : TRAINING_LOAD_LEGEND);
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

  const SESSION_COLUMNS ='id,title,session_date,session_type,status,shared_token,duration_minutes,form_snapshot,workload_snapshot,created_at';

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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Saison</p><h2>${current ? `Saison ${html(current.label)}` : 'Saisons'}</h2><p>${current ? `En cours depuis le ${html(dateText(current.starts_on))}.` : ''}${past ? ` ${past} saison${past > 1 ? 's' : ''} archivée${past > 1 ? 's' : ''}, consultable${past > 1 ? 's' : ''} en haut de chaque page.` : ''} En fin de saison, passe à la suivante : les compteurs repartent à zéro, les joueurs qui partent sont archivés et tout l’historique reste consultable.</p></div><button class="btn button-secondary" type="button" data-action="new-season">Passer à la saison suivante</button></div></section>`;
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
      run('reasons', () => bySession('session_attendance', 'session_id,player_id,absence_reason')().not('absence_reason', 'is', null).order('session_id').order('player_id')),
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
      run('workDone', () => client.from('player_work_done').select('item_key,player_id,done_at').order('item_key').order('player_id')),
      run('strength', () => client.from('player_strength').select('id,player_id,performed_on,exercise,sets,note,source').order('performed_on').order('created_at').order('id')),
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
      workReady: !r.workDone.error && !r.strength.error,
      workDone: r.workDone.data || [],
      strength: (r.strength.data || []).filter((row) => Array.isArray(row.sets) && row.sets.length),
      videoReady: !r.matchPlayers.error,
      playerProfileReady: !r.players.error,
      photosReady: !r.photos.error,
      photoIds: new Set(r.photos.error ? [] : (r.photos.data || []).map((row) => row.player_id)),
      seasons: seasonList,
      seasonsReady: !seasons.error,
    };
    const reasons = new Map((r.reasons.data || []).filter((row) => row.absence_reason).map((row) => [`${row.session_id}|${row.player_id}`, row.absence_reason]));
    admin.attendance.forEach((row) => { row.absence_reason = row.status === 'absent' ? reasons.get(`${row.session_id}|${row.player_id}`) || null : null; });
    admin.players.forEach((player) => { player.profile = player.profile || {}; player.birth_date = player.birth_date || null; });
    admin.measurements.forEach((row) => { row.sitting_height_cm = row.sitting_height_cm ?? null; });
    admin.matchPlayers.forEach((row) => { row.video_stats = row.video_stats || null; });
    const savedTests = (r.settings.data || []).find((row) => row.key === 'tests')?.value;
    admin.lockerCode = (r.settings.data || []).find((row) => row.key === 'qr_vestiaire')?.value?.code || '';
    if (!r.settings.error) setClubLogos(r.settings.data);
    admin.planRows = (r.settings.data || []).filter((row) => /^(plan|pub)_/.test(row.key) && row.value);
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
      selectedSessionId = latestSession()?.id || '';
    }
  }

  function openAdmin() {
    one('.access-screen')?.remove();
    one('.shell').hidden = true;
    let root = one('#secure-admin');
    if (!root) {
      document.body.insertAdjacentHTML('beforeend', `<div id="secure-admin"><header class="secure-header"><div class="secure-brand"><img src="logo.svg" alt="Lyon-La Duchère"><strong>U14R1</strong></div><div class="secure-header-actions"><button class="secure-search-btn" id="secure-search" type="button" title="Chercher un joueur" aria-label="Chercher un joueur">${icon('search')}</button><button class="secure-search-btn" type="button" data-tab="messages" title="Messagerie" aria-label="Messagerie" hidden>${icon('message')}</button><button class="secure-account" id="secure-account" type="button" title="Mon profil" aria-label="Ouvrir mon profil"></button></div></header><nav class="secure-nav" aria-label="Menu principal">${NAV_GROUPS.map(([key, glyph, label]) => `<button type="button" data-group="${key}">${icon(glyph)}${label}</button>`).join('')}</nav><nav class="sub-nav" aria-label="Pages de la rubrique" hidden></nav><nav class="bottom-nav" aria-label="Menu principal">${NAV_GROUPS.map(([key, glyph, label, , short]) => `<button type="button" data-group="${key}"${short ? ` aria-label="${label}"` : ''}>${icon(glyph)}<span>${short || label}</span></button>`).join('')}</nav><main class="secure-content" id="secure-content"></main></div>`);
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
      // Rubrique : ouvre sa première page. Sous-menu, messagerie et liens entre pages : ouvrent la page indiquée.
      root.addEventListener('click', (event) => {
        const button = event.target.closest('.secure-nav [data-group], .bottom-nav [data-group], .sub-nav [data-tab], .secure-header [data-tab]');
        if (button) goTab(button.dataset.tab || navPages(button.dataset.group)[0][0]);
      });
      one('#secure-search', root).addEventListener('click', () => (window.SuiviBureau?.pret ? window.SuiviBureau.chercher() : openPlayerSearch()));
      if (window.SuiviBureau) window.SuiviBureau.staff = {
        goTab, icon,
        lecture: () => readOnly,
        accueil: () => { if (activeTab === 'home' && !profilePlayerId && !one('dialog[open]')) renderAdmin(); },
        pages: () => NAV_GROUPS.flatMap(([, glyph, group, pages]) => pages.map(([tab, label]) => [group === label ? '' : group, label, glyph, tab])),
        joueurs: () => admin.players.filter((player) => player.active).map((player) => ({ id: player.id, nom: player.display_name, poste: player.position, ini: initials(player.display_name) })),
        joueur: (id) => { goTab('players'); profilePlayerId = id; profileTab = 'morpho'; renderAdmin(); },
      };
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

  // Menu du staff : 6 rubriques, avec leurs pages. [clé, icône, nom, pages, nom court pour le téléphone].
  const NAV_GROUPS = [
    ['home', 'home', 'Accueil', [['home', 'Tableau de bord'], ['weekly', 'Bilan de la semaine']]],
    ['planning', 'report', 'Planification', [['planning', 'Planification']], 'Planning'],
    ['sessions', 'calendar', 'Séances', [['sessions', 'Séances'], ['attendance', 'Présences']]],
    ['matches', 'ball', 'Matchs', [['matches', 'Matchs'], ['championnat', 'Championnat'], ['compo', 'Composition'], ['playtime', 'Temps de jeu']]],
    ['players', 'team', 'Joueurs', [['players', 'Effectif']]],
    ['follow', 'chart', 'Suivi', [['workload', 'Charge'], ['wellness', 'Wellness'], ['questions', 'Questionnaires']]],
  ];
  // Mon profil (rond en haut à droite) : réglages, avec les comptes des familles.
  const ACCOUNT_PAGES = [['account', 'Mon profil'], ['accounts', 'Comptes des familles']];
  // Pages visibles d’une rubrique : les comptes ne concernent que les administrateurs.
  const navPages = (key) => (key === 'account' ? ACCOUNT_PAGES : NAV_GROUPS.find(([group]) => group === key)?.[3] || []).filter(([tab]) => tab !== 'accounts' || (admin.portalSchemaReady && !baseReadOnly));
  const navGroup = (tab) => (ACCOUNT_PAGES.some(([page]) => page === tab) ? 'account' : '') || NAV_GROUPS.find(([, , , pages]) => pages.some(([page]) => page === tab))?.[0] || '';
  // Rubrique active, sous-menu et demandes de compte en attente (pastille).
  function updateNav() {
    const group = navGroup(activeTab);
    const pending = navPages('account').length > 1 ? pendingAccounts().length : 0;
    const count = pending ? ` <span class="nav-count" aria-label="${pending} demande${pending > 1 ? 's' : ''} en attente">${pending}</span>` : '';
    many('.secure-nav [data-group], .bottom-nav [data-group]').forEach((button) => {
      const active = button.dataset.group === group;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
    });
    one('.secure-header [data-tab="messages"]')?.classList.toggle('active', activeTab === 'messages');
    const bar = one('.sub-nav');
    const pages = navPages(group);
    // La Planification a déjà son propre menu : « Groupes de course » y est ajouté.
    // L’accueil a un bouton « Bilan de la semaine » : pas besoin de le répéter.
    bar.hidden = pages.length < 2 || activeTab === 'home' || (activeTab === 'planning' && !!planif);
    bar.innerHTML = pages.map(([tab, label]) => `<button type="button" data-tab="${tab}"${tab === activeTab ? ' class="active" aria-current="page"' : ''}>${label}${tab === 'accounts' ? count : ''}</button>`).join('') + (activeTab !== 'sessions' || !detailSessionId ? '' : remindersId === detailSessionId ? `<button type="button" class="sub-back" data-action="view-session" data-id="${html(detailSessionId)}">Retour à la séance</button>` : '<button type="button" class="sub-back" data-action="back-sessions">Retour aux séances</button>');
  }
  // Changement de page (menu, sous-menu, liens entre pages).
  function goTab(tab) {
    activeTab = tab;
    if (activeTab === 'sessions') calendarMonth = todayKey().slice(0, 7);
    detailSessionId = '';
    profilePlayerId = '';
    matchDetailId = '';
    renderAdmin();
    window.scrollTo(0, 0);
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
        ? (list.length ? list.map((player) => `<button type="button" role="listitem" data-open-player="${html(player.id)}"><strong>${html(player.display_name)}</strong><span>${[player.position, player.active ? '' : 'retiré'].filter(Boolean).map(html).join(' · ')}</span></button>`).join('') : '<p class="secure-muted">Aucun joueur trouvé.</p>')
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
    badge.classList.toggle('active', activeTab === 'account' || activeTab === 'accounts');
    const pending = navPages('account').length > 1 ? pendingAccounts().length : 0;
    if (pending) badge.insertAdjacentHTML('beforeend', `<span class="nav-count" aria-label="${pending} demande${pending > 1 ? 's' : ''} de compte en attente">${pending}</span>`);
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
    updateNav();
    const content = one('#secure-content');
    const profile = profilePlayerId ? renderPlayerProfile(profilePlayerId) : '';
    if (profile) content.innerHTML = profile;
    else if (activeTab === 'messages') content.innerHTML = renderMessaging();
    else if (activeTab === 'documents') content.innerHTML = renderDocuments();
    else if (activeTab === 'questions') content.innerHTML = renderQuestions() + renderWorkloadQuestions();
    else if (activeTab === 'players') content.innerHTML = renderPlayers();
    else if (activeTab === 'tests') content.innerHTML = renderTests();
    else if (activeTab === 'planning') content.innerHTML = planif ? planif.renderPlanSpace() : PLANIF_MISSING;
    else if (activeTab === 'compo') { content.innerHTML = planif ? planif.renderCompo() : PLANIF_MISSING; planif?.drawCompo(); }
    else if (activeTab === 'accounts') content.innerHTML = renderAccountsPage();
    else if (activeTab === 'attendance') content.innerHTML = renderAttendance();
    else if (activeTab === 'wellness') content.innerHTML = renderWellness();
    else if (activeTab === 'workload') content.innerHTML = renderWorkload();
    else if (activeTab === 'weekly') content.innerHTML = renderWeeklyReport();
    else if (activeTab === 'home') content.innerHTML = renderHome();
    else if (activeTab === 'championnat') content.innerHTML = renderChampionnat(!readOnly);
    else if (activeTab === 'playtime') content.innerHTML = renderPlayingTime();
    else if (activeTab === 'account') { content.innerHTML = renderAccount(); fillAccountExtras(); }
    else if (activeTab === 'matches') content.innerHTML = matchDetailId ? renderMatchSheet(matchDetailId) : renderMatches();
    else {
      content.innerHTML = detailSessionId ? renderSessionDetail(detailSessionId) : renderSessions();
      if (!detailSessionId) applySessionFilters();
    }
    content.insertAdjacentHTML('afterbegin', `${offlineBanner()}${viewingArchive() ? seasonBanner() : ''}`);
    // Saison en cours : le choix de la saison est en bas de page.
    if (!viewingArchive()) content.insertAdjacentHTML('beforeend', seasonBanner());
    const planning = !profile && activeTab === 'planning' && !!planif;
    content.classList.toggle('is-planning', planning);
    if (planning) planif.setupPlanSpace();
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
    return `${renderWellnessAlert(session)}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Wellness</p><h2>Réponses et état de forme</h2></div></div><div class="tablewrap"><table class="secure-table secure-results-table"><thead><tr><th>Joueur</th><th>${isMatch(session) ? 'Convocation' : 'Présence'}</th><th>Questionnaire</th><th>Wellness</th><th>État</th>${headers}<th>Note au staff</th></tr></thead><tbody>${rows || `<tr><td colspan="${6 + questions.length}" class="secure-muted">Aucun joueur dans l’effectif.</td></tr>`}</tbody></table></div></section>${renderWorkloadResults(session)}`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Charge de travail</p><h2>${matchSession ? 'Temps de jeu, RPE et charge' : 'Durée, RPE et charge'}</h2><p>${summary}</p></div></div><div class="tablewrap"><table class="secure-table workload-table"><thead><tr><th>Joueur</th>${headers}<th>${matchSession ? 'Temps de jeu' : 'Durée'}</th><th>Charge</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="${4 + questions.length}" class="secure-muted">Aucun joueur dans l’effectif.</td></tr>`}</tbody></table></div></section>`;
  }

  const sharedLink = (session) => (session?.shared_token ? `${location.origin}${location.pathname}?token=s-${session.shared_token}` : '');

  // Joueurs attendus qui n’ont pas encore répondu, et message prêt à coller dans le groupe.
  // Relances : un bouton dans la séance, qui ouvre une page à part.
  let remindersId = '';
  function missingAnswers(session) {
    const notExpected = new Set(['absent', 'not_called', 'injured', 'called_u15', 'called_u15r1']);
    const statusByPlayer = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, item.status]));
    const wellnessDone = new Set(admin.responses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    const workloadDone = new Set(admin.workloadResponses.filter((item) => item.session_id === session.id).map((item) => item.player_id));
    const expected = admin.players.filter((player) => player.active && !notExpected.has(statusByPlayer.get(player.id)));
    const missingWellness = expected.filter((player) => !wellnessDone.has(player.id));
    const missingWorkload = expected.filter((player) => !workloadDone.has(player.id));
    return { missingWellness, missingWorkload, total: new Set([...missingWellness, ...missingWorkload]).size };
  }
  function remindersButton(session) {
    const { total } = missingAnswers(session);
    return `<button class="btn button-secondary reminders-open" type="button" data-action="open-reminders" data-id="${html(session.id)}"><span>Relances</span><small>${total ? `${total} joueur${total > 1 ? 's' : ''} à relancer` : 'tout le monde a répondu'}</small><b aria-hidden="true">›</b></button>`;
  }
  function renderReminders(session) {
    const { missingWellness, missingWorkload, total } = missingAnswers(session);
    if (!missingWellness.length && !missingWorkload.length) {
      return `<section class="secure-panel reminder-panel reminder-done"><p class="eyebrow">Relances</p><p>Tous les joueurs attendus ont rempli les deux questionnaires.</p></section>`;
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
    return `<section class="secure-panel reminder-panel"><div class="secure-title"><div><p class="eyebrow">Relances</p><h2>${total} joueur${total === 1 ? '' : 's'} à relancer</h2></div></div><div class="reminder-lists"><div><strong>Wellness · ${missingWellness.length}</strong><div>${chips(missingWellness)}</div></div><div><strong>Charge · ${missingWorkload.length}</strong><div>${chips(missingWorkload)}</div></div></div><div class="push-remind"><button class="btn" type="button" data-action="push-reminder" data-id="${html(session.id)}">${icon('bell')} Relancer par notification</button><p id="push-remind-result" role="status">Seuls ceux qui n’ont pas répondu et qui ont activé les notifications la reçoivent.</p></div><label class="secure-field">Message pour le groupe<textarea id="reminder-message" rows="${lines.length + 1}">${html(lines.join('\n'))}</textarea></label><div class="secure-actions"><button class="btn secure-small" type="button" data-action="copy-reminder">Copier le message</button><button class="btn button-secondary secure-small" type="button" data-action="open-whatsapp">Ouvrir dans WhatsApp</button></div></section>`;
  }

  // Relance sur le téléphone : le serveur choisit le questionnaire ouvert et les comptes à prévenir, puis dit qui a été joint.
  async function sendPushReminder(session, button) {
    if (!session) return;
    const note = one('#push-remind-result');
    const label = button.innerHTML;
    button.disabled = true;
    button.textContent = 'Envoi…';
    let result;
    try { result = await client.functions.invoke('push', { body: { action: 'notify', type: 'relance', id: session.id } }); } catch { result = { error: {} }; }
    button.innerHTML = label;
    button.disabled = false;
    const { data } = result;
    if (result.error || !data) { note.textContent = 'Envoi impossible pour le moment. Réessaie, ou utilise le message ci-dessous.'; return; }
    if (data.reason === 'closed') { note.textContent = 'Aucun questionnaire n’est ouvert : le wellness ouvre 1 h avant la séance, la charge à la fin et pendant 24 h.'; return; }
    if (data.reason === 'recent') { note.textContent = 'Une relance est déjà partie il y a moins de 30 minutes.'; return; }
    const missing = missingAnswers(session)[data.kind === 'wellness' ? 'missingWellness' : 'missingWorkload'];
    const reached = new Set(data.reached || []);
    const names = (list) => list.map((player) => shortName(player.display_name)).join(', ');
    const done = missing.filter((player) => reached.has(player.id));
    const left = missing.filter((player) => !reached.has(player.id));
    note.innerHTML = `${done.length ? `<strong>Notification envoyée à ${done.length} joueur${done.length > 1 ? 's' : ''}</strong> (${data.kind === 'wellness' ? 'wellness' : 'charge'}) : ${html(names(done))}.` : '<strong>Personne n’a pu être prévenu par notification.</strong>'}${left.length ? ` À relancer par message (notifications non activées) : ${html(names(left))}.` : ''}`;
    if (done.length) button.disabled = true;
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
    const reasonByPlayer = new Map(admin.attendance.filter((item) => item.session_id === session.id).map((item) => [item.player_id, absenceLabel(item.absence_reason)]));
    const chips = (statuses) => players.filter((player) => statuses.includes(statusOf(player))).map((player) => {
      const status = statusOf(player);
      const tag = status === 'called_u15' ? '<em>U15D2</em>' : status === 'called_u15r1' ? '<em>U15R1</em>' : status === 'absent' && reasonByPlayer.get(player.id) ? `<em>${reasonByPlayer.get(player.id)}</em>` : '';
      return `<button type="button" class="board-chip" data-action="view-player" data-id="${html(player.id)}" title="${html(player.display_name)}">${html(shortName(player.display_name))}${tag}</button>`;
    }).join('');
    const columns = GROUPS.map(([key, label, statuses]) => {
      const list = chips(statuses);
      const count = players.filter((player) => statuses.includes(statusOf(player))).length;
      if (!count && (key === 'injured' || key === 'pending')) return '';
      return `<div class="board-group board-${key}"><h3>${label}<span>${count}</span></h3><div>${list || '<span class="secure-muted">—</span>'}</div></div>`;
    }).join('');
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">${isMatch(session) ? 'Convocations' : 'Présences'}</p><h2>${isMatch(session) ? 'Joueurs convoqués' : 'Présences de la séance'}</h2></div></div><div class="attendance-board">${columns}</div></section>`;
  }

  // Page d’accueil : récapitulatif de la dernière séance créée (même contenu que son détail).
  // Séance mise en avant : aujourd’hui (celle qui n’est pas finie d’abord), sinon la prochaine, sinon la dernière.
  // Les séances du mois sont créées à l’avance : la première de la liste n’est donc pas forcément la bonne.
  // Dernière séance commencée (affichée par défaut dans les pages de suivi), sinon la plus proche à venir.
  const latestSession = () => admin.sessions.find((session) => session.session_date <= todayKey()) || admin.sessions.at(-1);
  function focusSession() {
    const today = todayKey();
    const order = [...admin.sessions].sort((a, b) => `${a.session_date}|${a.start_time || ''}`.localeCompare(`${b.session_date}|${b.start_time || ''}`));
    const clock = new Date().toTimeString().slice(0, 5);
    const todays = order.filter((session) => session.session_date === today);
    // Une heure de marge après la fin : c’est le moment du RPE.
    const current = todays.find((session) => !session.end_time || shiftTime(timeText(session.end_time), 60) >= clock) || todays.at(-1);
    return current || order.find((session) => session.session_date > today) || order.at(-1) || null;
  }
  const shiftTime = (time, minutes) => { const total = Math.min(1439, Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + minutes); return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; };
  // « Mercredi 16 décembre » : la date est déjà dans le titre, inutile de la répéter.
  const dayInTitle = (session) => session.title.toLowerCase().includes(parisFormat(`${session.session_date}T12:00:00`, { day: 'numeric', month: 'long' }).toLowerCase());
  function dayCard(session) {
    if (!session) return '<section class="secure-panel day-card"><p class="eyebrow">Séance du jour</p><h2>Aucune séance enregistrée</h2><p class="secure-muted">Crée ta première séance avec « + Nouvelle séance ».</p></section>';
    const today = session.session_date === todayKey();
    const upcoming = session.session_date > todayKey();
    const records = admin.attendance.filter((item) => item.session_id === session.id);
    const count = (test) => records.filter(test).length;
    const chips = [
      ['present', isMatch(session) ? 'convoqués' : 'présents', count((item) => item.status === 'present')],
      ['absent', 'absents', count((item) => item.status === 'absent' && item.source !== 'initial')],
      ['injured', 'blessés', count((item) => item.status === 'injured')],
      ['pending', 'sans réponse', count((item) => item.source === 'initial' && item.status !== 'not_called')],
    ].filter(([, , value], index) => value > 0 || index === 0);
    const expected = expectedPlayers(session);
    const wellness = admin.responses.filter((item) => item.session_id === session.id).length;
    const load = admin.workloadResponses.filter((item) => item.session_id === session.id).length;
    const meter = (label, value) => `<div class="day-meter"><span>${label}</span><strong>${value} / ${expected}</strong><i><b style="width:${expected ? Math.min(100, Math.round((value / expected) * 100)) : 0}%"></b></i></div>`;
    const id = html(session.id);
    const action = (name, glyph, label) => `<button type="button" class="day-action" data-action="${name}" data-id="${id}">${icon(glyph)}<span>${label}</span></button>`;
    const when = dayInTitle(session) ? '' : ` · ${parisFormat(`${session.session_date}T12:00:00`, { day: 'numeric', month: 'long' })}`;
    return `<section class="secure-panel day-card ${today ? 'is-today' : ''}"><div class="day-head"><div><p class="eyebrow">${today ? 'Aujourd’hui' : upcoming ? 'Prochaine séance' : 'Dernière séance'}<span class="one-line">${html(when)}</span></p><h2${dayInTitle(session) ? ' class="date-title"' : ''}>${html(session.title)}</h2></div><button type="button" class="btn button-secondary secure-small" data-action="view-session" data-id="${id}">Tout voir</button></div><ul class="last-session-facts">${scheduleText(session) ? `<li>${icon('clock')}${html(scheduleText(session))}</li>` : ''}${session.location ? `<li>${icon('pin')}${html(session.location)}</li>` : ''}</ul><div class="last-session-attendance">${chips.map(([tone, label, value]) => `<span class="att-chip att-${tone}"><strong>${value}</strong> ${value > 1 || tone === 'pending' ? label : label.replace(/s$/, '')}</span>`).join('')}</div>${upcoming ? '' : `<div class="day-meters">${meter('Wellness', wellness)}${meter('RPE', load)}</div>`}<div class="day-actions">${action('quick-attendance', 'check', isMatch(session) ? 'Convocations' : 'Présences')}${upcoming ? '' : action('quick-rpe', 'chart', 'RPE')}${isMatch(session) || !planif ? '' : action('session-sheet', 'report', 'Fiche de séance')}${session.shared_token && session.status === 'open' ? action('show-link', 'qr', 'QR code') : ''}</div></section>`;
  }
  // Accueil sur ordinateur (bureau.js) : bandeau de la séance, trois chiffres et leur courbe, puis les blocs habituels.
  function bureauSeries() {
    const jours = [...admin.sessions].filter((s) => s.session_date <= todayKey()).sort((a, b) => `${a.session_date}|${a.start_time || ''}`.localeCompare(`${b.session_date}|${b.start_time || ''}`));
    const moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    const faire = (titre, unite, pas, max, lire) => ({ titre, unite, pas, max, points: jours.map((s) => ({ s, l: lire(s) })).filter((p) => p.l.length).slice(-14).map(({ s, l }) => ({ v: Math.round(moy(l)), court: parisFormat(`${s.session_date}T12:00:00`, { day: 'numeric', month: 'short' }), long: parisFormat(`${s.session_date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' }), titre: s.title })) });
    return {
      wellness: faire('Wellness moyen du groupe', '%', 5, 100, (s) => admin.responses.filter((r) => r.session_id === s.id).map((r) => wellnessFor(s, r).score).filter((n) => Number.isFinite(n))),
      charge: faire('Charge moyenne par joueur', 'UA', 50, 0, (s) => admin.workloadResponses.filter((r) => r.session_id === s.id).map((r) => Number(r.training_load)).filter((n) => Number.isFinite(n))),
      presence: faire('Joueurs présents', '%', 10, 100, (s) => admin.attendance.filter((r) => r.session_id === s.id && r.status !== 'not_called').map((r) => (r.status === 'present' ? 100 : 0))),
    };
  }
  function renderBureauHome() {
    const focus = focusSession();
    const last = [...admin.sessions].filter((s) => s.session_date <= todayKey() && s !== focus).sort((a, b) => b.session_date.localeCompare(a.session_date))[0];
    const bureau = window.SuiviBureau;
    const series = bureauSeries();
    bureau.series = series;
    if (!(series[bureau.mesure].points.length > 1)) bureau.mesure = Object.keys(series).find((cle) => series[cle].points.length > 1) || 'wellness';
    const mini = (l) => { const lo = Math.min(...l), hi = Math.max(...l); return `<svg viewBox="0 0 110 38" preserveAspectRatio="none" aria-hidden="true"><polyline points="${l.map((n, i) => `${(i * 110 / (l.length - 1)).toFixed(1)},${(35 - (n - lo) / (hi - lo || 1) * 32).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--t-acc)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
    const kpi = (cle, nom) => {
      const { points, unite } = series[cle]; if (points.length < 2) return `<div class="halo-kpi is-vide"><span>${nom}</span><strong>—</strong><small>Courbe dès 2 séances avec des réponses</small></div>`;
      const v = points.at(-1).v, avant = points.slice(-6, -1), ref = Math.round(avant.reduce((a, p) => a + p.v, 0) / avant.length), ecart = v - ref;
      return `<button type="button" class="halo-kpi" data-kpi="${cle}" aria-pressed="${cle === bureau.mesure}"><span>${nom}</span><b>${ecart > 0 ? '+' : ecart < 0 ? '−' : '='}${ecart ? ` ${Math.abs(ecart)}` : ''}</b><strong>${v} <small>${unite}</small></strong>${mini(points.slice(-10).map((p) => p.v))}<small>${avant.length > 1 ? `${avant.length} séances d’avant` : 'Séance d’avant'} : ${ref} ${unite}</small></button>`;
    };
    let hero = focus ? '' : dayCard(null);
    if (focus) {
      const id = html(focus.id), presents = admin.attendance.filter((r) => r.session_id === focus.id && r.status !== 'not_called'), n = (t) => presents.filter((r) => r.status === t).length, attendus = expectedPlayers(focus);
      const act = (a, g, l) => `<button type="button" data-action="${a}" data-id="${id}">${icon(g)}${l}</button>`;
      const jour = focus.session_date === todayKey() ? 'Aujourd’hui' : focus.session_date > todayKey() ? 'Prochaine séance' : 'Dernière séance';
      hero = `<section class="halo-bandeau"><svg class="halo-terrain" viewBox="0 0 400 400" fill="none" stroke="#fff" stroke-width="4" aria-hidden="true"><circle cx="250" cy="200" r="90"/><path d="M250-20v440M20 20h460v360H20zM20 110h90v180H20z"/></svg><p class="halo-quand"><span>${jour} · ${parisFormat(`${focus.session_date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' })}</span>${scheduleText(focus) ? `<span>${icon('clock')}${html(scheduleText(focus))}</span>` : ''}${focus.location ? `<span>${icon('pin')}${html(focus.location)}</span>` : ''}</p><h2>${html(focus.title)}</h2><ul class="halo-trio"><li><strong>${n('present')} <small>/ ${presents.length}</small></strong><span>${isMatch(focus) ? 'convoqués' : 'présents'}</span></li><li><strong>${admin.responses.filter((r) => r.session_id === focus.id).length} <small>/ ${attendus}</small></strong><span>wellness reçus</span></li><li><strong>${admin.workloadResponses.filter((r) => r.session_id === focus.id).length} <small>/ ${attendus}</small></strong><span>RPE reçus</span></li><li><strong>${n('injured')}</strong><span>blessé${n('injured') > 1 ? 's' : ''}</span></li></ul><div class="halo-actions">${act('quick-attendance', 'check', 'Faire les présences')}${act('quick-rpe', 'chart', 'RPE')}${act('session-sheet', 'report', 'Fiche de séance')}${act('show-link', 'qr', 'QR code')}${act('view-session', 'calendar', 'Tout voir')}</div></section>`;
    }
    const cote = [lastMatchCard(lastPlayedMatch(), 'view-match'), last ? lastSessionCard(last) : ''].filter(Boolean);
    return `<div class="secure-title halo-outils"><h1>Tableau de bord</h1><div class="secure-actions home-tools"><button class="btn button-secondary" data-action="new-session">+ Nouvelle séance</button><button class="btn button-secondary" type="button" data-action="open-weekly">${icon('report')} Bilan de la semaine</button></div></div>${notifBanner()}${hero}<div class="halo-kpis">${kpi('wellness', 'Wellness')}${kpi('charge', 'Charge')}${kpi('presence', 'Présence')}</div><div class="halo-duo"><section class="secure-panel"><h2 data-courbe-titre>${series[bureau.mesure].titre}</h2><div class="halo-courbe" data-courbe></div></section><div class="halo-cote-droit">${cote.join('')}</div></div>${renderWatchlist()}${renderInfirmary()}${staffConvocationCard() || ''}`;
  }
  function renderHome() {
    if (window.SuiviBureau?.pret) return renderBureauHome();
    const focus = focusSession();
    const last = [...admin.sessions].filter((session) => session.session_date <= todayKey()).sort((a, b) => `${b.session_date}|${b.start_time || ''}`.localeCompare(`${a.session_date}|${a.start_time || ''}`))[0];
    // Séance du jour, puis alertes, puis convocation envoyée, dernière séance et dernier résultat.
    const highlights = [staffConvocationCard(), last && last !== focus ? lastSessionCard(last) : '', lastMatchCard(lastPlayedMatch(), 'view-match')].filter(Boolean);
    return `<div class="secure-title"><div><p class="eyebrow page-label">Tableau de bord</p><h1>Tableau de bord</h1></div><div class="secure-actions home-tools"><button class="btn button-secondary" data-action="new-session">+ Nouvelle séance</button><button class="btn button-secondary" type="button" data-action="open-weekly">${icon('report')} Bilan de la semaine</button></div></div>${notifBanner()}${dayCard(focus)}${renderWatchlist()}${renderInfirmary()}${highlights.length ? `<div class="home-highlights">${highlights.join('')}</div>` : ''}`;
  }

  // « Joueurs à surveiller » : signaux des 7 derniers jours croisés pour chaque joueur actif.
  //   forte alerte (rouge) : wellness très bas ou en forte baisse, ratio aigu/chronique > 1,5, douleurs fortes ;
  //   vigilance (orange)   : wellness en baisse, monotonie > 2, douleurs modérées, remarque douleur/blessure.
  // Sommeil et douleurs : alerte quand l'item baisse 3 réponses de suite, ou reste à 2 ou moins 3 fois (14 derniers jours).
  const TREND_ITEMS = [
    { suffix: 'a2', match: /sommeil|dormi/i, worse: 'Sommeil en baisse 3 fois de suite', low: 'Sommeil mauvais 3 fois de suite', level: 'medium' },
    { suffix: 'a4', match: /douleur|courbature/i, worse: 'Douleurs en hausse 3 fois de suite', low: 'Douleurs importantes 3 fois de suite', level: 'high', urgent: true },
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
      return [[trend === 'bas' ? item.level : 'medium', `${trend === 'bas' ? item.low : item.worse} (${last} sur 5)`, '', !!item.urgent]];
    });
  }
  // Listes longues : seules les 3 premières lignes sont visibles, le bouton « Voir plus » affiche le reste.
  const limitRows = (rows, keep = 3) => rows.map((row, index) => (index < keep ? row : row.replace(/^<tr(?: class="([^"]*)")?/, (match, cls) => `<tr class="${cls ? `${cls} ` : ''}more-row"`))).join('');
  const moreButton = (count, keep = 3) => (count > keep ? `<button class="btn button-secondary secure-small more-toggle" type="button" data-toggle-more data-more="${count - keep}">Voir plus (${count - keep})</button>` : '');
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
      else if (pain === 2) signals.push(['medium', 'Douleurs signalées', '', true]);
      if (latest.response.note && /douleur|mal |bless|genou|cheville|dos|cuisse|mollet|tendon|entorse/i.test(latest.response.note)) signals.push(['medium', `Note : « ${latest.response.note.slice(0, 60)}${latest.response.note.length > 60 ? '…' : ''} »`, '', true]);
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
          if (text && !/^(rien|non|ras|r\.a\.s\.?|aucune?|0|-)$/i.test(text)) signals.push(['medium', `Signalé : « ${text.slice(0, 60)}${text.length > 60 ? '…' : ''} »`, '', true]);
        });
      });
    // Pic de croissance : période sensible (vigilance sur la charge).
    if (admin.growthReady) {
      const growth = playerGrowth(player).status;
      if (growth?.alert) signals.push(['medium', growth.label, growth.speed !== null ? `Vitesse : ${fr(growth.speed, 1)} cm/an` : '', false, 'growth']);
    }
    return signals;
  }

  // « À voir aujourd’hui » : alerte rouge, ou douleur signalée (4e valeur du signal). Le reste est listé dessous, dans « À garder en tête ».
  function renderWatchlist() {
    const rows = admin.players.filter((player) => player.active && !(admin.injuriesReady && currentInjury(player.id) && injuryStatus(currentInjury(player.id)) === 'out'))
      .map((player) => ({ player, signals: watchlistSignals(player) }))
      .filter((row) => row.signals.length)
      .map((row) => ({ ...row, weight: row.signals.reduce((sum, [level]) => sum + (level === 'high' ? 3 : 1), 0), high: row.signals.some(([level]) => level === 'high') }))
      .sort((a, b) => b.weight - a.weight || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    // Joueurs signalés seulement pour leur croissance : leurs noms sont regroupés sous le rappel, sans une ligne chacun.
    const growing = rows.filter(({ signals }) => signals.every((signal) => signal[4] === 'growth'));
    const urgent = rows.filter(({ signals }) => signals.some(([level, , , now]) => level === 'high' || now));
    const later = rows.filter((row) => !urgent.includes(row) && !growing.includes(row));
    const reminder = growthReminder();
    const laterCount = later.length + growing.length;
    const list = (items) => `<ul class="watch-list">${items.map(({ player, signals, high }) => `<li class="watch-row ${high ? 'watch-high' : 'watch-medium'}"><span class="watch-dot" aria-hidden="true"></span><div class="watch-name">${playerLink(player)}</div><div class="watch-signals">${signals.map(([level, text, more = '']) => `<span class="watch-chip watch-chip-${level}"${more ? ` title="${html(more)}"` : ''}>${html(text)}</span>`).join('')}</div></li>`).join('')}</ul>`;
    const now = urgent.length
      ? `<h3 class="watch-group">À voir aujourd’hui</h3>${list(urgent)}`
      : `<p class="watch-ok">✓ ${laterCount ? 'Personne à voir en priorité aujourd’hui.' : 'Aucun signal d’alerte sur les 7 derniers jours.'}</p>`;
    const keep = later.length || reminder ? `<div class="watch-later"><h3 class="watch-group">À garder en tête${laterCount ? ` <span>${laterCount}</span>` : ''}</h3>${later.length ? list(later) : ''}${reminder}${growthNames()}</div>` : '';
    return `<section class="secure-panel watch-panel"><div class="secure-title"><div><p class="eyebrow">7 derniers jours</p><h2>Joueurs à surveiller${urgent.length ? ` <span class="watch-count">${urgent.length}</span>` : ''}</h2></div></div>${now}${keep}<details class="help-tip watch-help"><summary>ⓘ Comment les joueurs sont-ils classés ?</summary><p><strong>À voir aujourd’hui</strong> : wellness très bas ou en forte baisse, ratio aigu/chronique &gt; 1,5, douleurs ou remarque signalées. <strong>À garder en tête</strong> : wellness un peu en baisse, sommeil, monotonie &gt; 2, reprise progressive, pic de croissance. Rouge : alerte forte. Orange : vigilance.</p></details></section>`;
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
    return `<article class="last-match last-session" data-action="view-session" data-id="${html(session.id)}" tabindex="0" role="button" aria-label="Voir le détail de la séance ${html(session.title)}"><div class="last-match-head"><span>${sessionUpcoming(session) ? 'Prochaine séance' : 'Dernière séance'} · ${isMatch(session) ? 'Match' : 'Entraînement'}</span><span class="secure-tag ${open ? 'tag-open' : ''}">${open ? 'Ouverte' : 'Clôturée'}</span></div><h3 class="last-session-title">${html(session.title)}</h3><ul class="last-session-facts">${dayInTitle(session) ? '' : `<li>${icon('calendar')}${html(date)}</li>`}${scheduleText(session) ? `<li>${icon('clock')}${html(scheduleText(session))}</li>` : ''}${session.location ? `<li>${icon('pin')}${html(session.location)}</li>` : ''}</ul><div class="last-session-attendance">${chips.map(([tone, label, value]) => `<span class="att-chip att-${tone}"><strong>${value}</strong> ${value > 1 || tone === 'u15' || tone === 'pending' ? label : label.replace(/s$/, '')}</span>`).join('')}</div><div class="last-match-foot"><span>${records.length} joueur${records.length > 1 ? 's' : ''} sur la séance</span><span class="last-match-open">Voir wellness, charge et détail →</span></div></article>`;
  }

  function renderSessionDetail(sessionId) {
    const session = admin.sessions.find((item) => item.id === sessionId);
    if (!session) {
      detailSessionId = '';
      return renderSessions();
    }
    if (remindersId === session.id) return `<div class="secure-title"><div><h1>Relances</h1><p class="session-where">${html(session.title)}</p></div></div>${renderReminders(session)}`;
    const responses = admin.responses.filter((item) => item.session_id === session.id);
    const counts = {};
    admin.attendance.filter((item) => item.session_id === session.id).forEach((item) => {
      counts[item.status] = (counts[item.status] || 0) + 1;
    });
    const scores = responses.map((item) => wellnessScore(session, item)).filter((value) => value !== null);
    const average = scores.length ? `${fr(scores.reduce((sum, value) => sum + value, 0) / scores.length)} %` : '—';
    const link = session.shared_token ? `<button class="btn session-link" data-action="show-link" data-id="${html(session.id)}">QR code et lien</button>` : '';
    const day = dayInTitle(session) ? '' : parisFormat(`${session.session_date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' });
    const where = [day, scheduleText(session), session.location].filter(Boolean).map((part) => `<span class="one-line">${html(part)}</span>`).join(' · ');
    return `<div class="secure-title session-head"><div><h1${dayInTitle(session) ? ' class="date-title"' : ''}>${html(session.title)}</h1>${where ? `<p class="session-where">${where}</p>` : ''}</div>${link}</div>${session.details ? `<p class="session-details">${html(session.details)}</p>` : ''}<div class="secure-actions session-tools"><button class="btn button-secondary secure-small" data-action="quick-attendance" data-id="${html(session.id)}">${isMatch(session) ? 'Convocations rapides' : 'Présences rapides'}</button><button class="btn button-secondary secure-small" data-action="quick-rpe" data-id="${html(session.id)}">RPE rapide</button><button class="btn button-secondary secure-small" data-action="export-session" data-id="${html(session.id)}">Exporter</button></div><div class="secure-stat-grid"><article class="secure-stat"><span>Réponses</span><strong>${responses.length} / ${expectedPlayers(session)}</strong></article><article class="secure-stat"><span>Wellness moyen</span><strong>${scores.length ? toneBadge(wellnessTone(scores.reduce((sum, value) => sum + value, 0) / scores.length), average) : average}</strong></article><article class="secure-stat"><span>${isMatch(session) ? 'Convoqués' : 'Présents'}</span><strong>${isMatch(session) ? counts.present || 0 : (counts.present || 0) + (counts.called_u15 || 0) + (counts.called_u15r1 || 0)}</strong></article></div>${planif?.sharePanel(session) || ''}${remindersButton(session)}${renderAttendanceBoard(session)}${renderSessionLoadCharts(session)}${renderResults(session)}`;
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
    return `${renderRankedSessionChart('Charge par joueur', 'Charge de la séance', workloadEntries, 'UA', '#8e1b2c', null, 0, (value) => sessionLoadTone(value, session), sessionLoadLegend(session))}${renderRankedSessionChart('Score wellness par joueur', 'Wellness de la séance', wellnessEntries, '%', '#4f8d5d', 100, 1, wellnessTone, toneLegend(WELLNESS_LEGEND))}`;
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
    const chart = renderRankedSessionChart('Score wellness par joueur', 'Dernière réponse · wellness', chartEntries, '%', '#4f8d5d', 100, 1, wellnessTone, toneLegend(WELLNESS_LEGEND));
    const questionHeaders = questions.map((question) => `<th>${html(question.prompt)}</th>`).join('');
    return `<div class="secure-title"><div><p class="eyebrow page-label">Bien-être · suivi U14</p><h1>Wellness</h1></div></div>${chart}<section class="secure-panel more-rows"><div class="secure-title"><div><p class="eyebrow">Suivi séance par séance</p><h2>Wellness par séance</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Séance</th><th>Type</th><th>Réponses</th><th>Wellness moyen</th><th>Alertes</th><th></th></tr></thead><tbody>${limitRows(sessionRows) || '<tr><td colspan="6" class="secure-muted">Aucune séance créée.</td></tr>'}</tbody></table></div>${moreButton(sessionRows.length)}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Indicateurs athlète</p><h2>Dernières réponses des joueurs</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Joueur</th><th>Dernier wellness</th><th>État</th><th>Moyenne · 7 j</th>${questionHeaders}<th>Date</th><th>Réponses</th></tr></thead><tbody>${playerRows || `<tr><td colspan="${6 + questions.length}" class="secure-muted">Aucun joueur actif dans l’effectif.</td></tr>`}</tbody></table></div></section>`;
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
    return `<div class="playtime-chart">${renderRankedSessionChart(`Temps de jeu · ${label}`, 'Minutes jouées par joueur', entries, 'min', color, null, 0, null, key2 + shortage, average, possible, { toolbar, hideTile: true, reference })}</div>`;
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
    return `<section class="secure-panel playtime-table"><div class="secure-title"><div><p class="eyebrow">Détail par équipe</p><h2>Minutes jouées</h2><p class="help-text">Classement du plus grand au plus petit temps de jeu total. Dans chaque équipe : minutes jouées en gras, nombre de matchs joués en dessous. « — » = aucun match dans cette équipe.</p></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Joueur</th><th>Total</th>${columns.map(([, name]) => `<th class="pt-cell">${name}</th>`).join('')}</tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div></section>`;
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
    admin.players.filter((player) => player.active).forEach((player) => {
      const training = admin.attendance.filter((item) => {
        const session = sessionById.get(item.session_id);
        return item.player_id === player.id && session && session.session_date <= today && !isMatch(session) && countsInTotal(item.status);
      });
      const trainingPresent = training.filter((item) => isPresentStatus(item.status)).length;
      const trainingInjured = training.filter((item) => item.status === 'injured').length;
      const games = playerConvocations(player.id);
      ranking.push({ player, present: trainingPresent, total: training.length, rate: training.length ? trainingPresent / training.length * 100 : null });
      Object.assign(ranking[ranking.length - 1], { injured: trainingInjured, games, absences: training.filter((item) => item.status === 'absent') });
    });
    // Une seule liste, du plus présent au moins présent ; toucher un joueur affiche ses matchs et ses absences.
    const measured = ranking.filter((entry) => entry.rate !== null);
    const average = measured.length ? measured.reduce((sum, entry) => sum + entry.rate, 0) / measured.length : null;
    ranking.sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || b.present - a.present || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const fact = (label, value) => `<div><span>${label}</span><strong>${value}</strong></div>`;
    const list = ranking.map(({ player, present, total, rate, injured, games, absences }) => `<details class="prz-row"><summary><strong class="prz-name">${html(shortName(player.display_name))}</strong><span class="prz-bar" aria-hidden="true"><i style="width:${rate ?? 0}%"></i>${average === null ? '' : `<u style="left:${average}%"></u>`}</span><strong class="prz-rate">${percent(present, total)}</strong><small>${total ? `${present} / ${total}` : 'aucune'}</small></summary><div class="prz-body"><div class="prz-facts">${fact('Écart à la moyenne', rate === null || average === null ? '—' : `<span class="${rate >= average ? 'delta-up' : 'delta-down'}">${signed(rate - average, 0)} pt</span>`)}${fact('Absences', absences.length)}${reasonSummary(absences) ? fact('Motifs donnés', reasonSummary(absences)) : ''}${fact('Blessé (entraînements)', injured)}${fact('Convoqué en match', `${games.called} / ${games.total} · ${percent(games.called, games.total)}`)}${fact('Matchs : absent', games.absent)}${fact('Matchs : non convoqué', games.notCalled)}${fact('Matchs : blessé', games.injured)}${fact('Matchs : en U15', games.u15)}</div><button type="button" class="ms-link" data-action="view-player" data-id="${html(player.id)}">Ouvrir sa fiche joueur ›</button></div></details>`).join('');
    const teamReasons = reasonSummary(ranking.flatMap((entry) => entry.absences));
    return `<div class="secure-title"><div><p class="eyebrow page-label">Suivi de la présence</p><h1>Taux de présence</h1><p>Entraînements · moyenne du groupe : <strong>${average === null ? '—' : `${fr(average, 0)} %`}</strong></p>${teamReasons ? `<p>Motifs d’absence donnés : <strong>${teamReasons}</strong></p>` : ''}</div></div><section class="secure-panel prz-list">${list ? `<p class="secure-muted ms-tip">Le trait noir marque la moyenne. Touche un joueur pour voir ses matchs et ses absences.</p>${list}` : '<p class="secure-muted">Aucun joueur actif dans l’effectif.</p>'}</section>`;
  }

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
    const tiles = `<div class="metric-grid growth-grid">${tile('Âge', growth.age === null ? '—' : `${fr(growth.age, 1)} ans`)}${tile('Position', offsetText(growth.offset), growth.measuredOn ? `mesure du ${dateText(growth.measuredOn)}` : '')}${tile('Pic estimé vers', growth.aphv === null ? '—' : `${fr(growth.aphv, 1)} ans`)}${growth.velocity ? tile('Vitesse de croissance', velocityText(growth.velocity), `sur ${Math.round(growth.velocity.days / 30.4)} mois`) : ''}</div>`;
    const advice = growth.status?.alert ? `<p class="growth-advice"><strong>${icon('alert')} ${html(growth.status.label)}.</strong> ${GROWTH_ADVICE}</p>` : '';
    const missing = growth.missing.length ? `<p class="secure-muted">Pour estimer le pic de croissance, il manque ${growth.missing.join(' et ')}.</p>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Croissance et maturation</p><h2>Pic de croissance</h2>${growth.status ? `<p class="growth-state">${growthChip(growth.status)}</p>` : ''}</div></div>${tiles}${advice}${missing}${renderHeightCurve(player)}<p class="growth-note">${GROWTH_METHOD}</p></section>`;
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
    return `<div class="height-curve"><p class="eyebrow">Courbe de taille (cm)</p><div class="workload-chart-wrap"><svg class="workload-chart" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Courbe de taille"><title>Courbe de taille</title>${grid}${segments}${dots}</svg></div><p class="height-legend"><span class="hl-green"></span>moins de 5 cm/an<span class="hl-orange"></span>5 à 7 cm/an<span class="hl-red"></span>7 cm/an et plus (pleine poussée)</p></div>`;
  }

  // Page Charge : joueurs en période sensible de croissance (autour du pic ou en pleine poussée) croisés avec leur charge.
  // « Charge à réduire » si la charge des 7 derniers jours est en zone orange / rouge ou si le ratio aigu / chronique est en vigilance / risque.
  // Charge élevée pendant la période sensible : signalée dans le tableau de l’effectif et dans le rappel de la page Charge.
  const heavyLoad = (load) => ['orange', 'red'].includes(weekLoadTone(load.weeklyLoad)) || ['load-over', 'load-risk'].includes(load.loadState);
  // Rappel d’une ligne (accueil, page Charge) : le détail est dans la page Joueurs.
  function growthReminder(withLoad = false) {
    if (!admin.growthReady) return '';
    const players = admin.players.filter((player) => player.active && playerGrowth(player).status?.alert);
    if (!players.length) return '';
    const heavy = withLoad ? players.filter((player) => heavyLoad(playerLoadMetrics(player))) : [];
    return `<button type="button" class="growth-reminder" data-action="open-growth"><span><strong>${plural(players.length, 'joueur')} en pic de croissance</strong>${heavy.length ? `<small>${icon('alert')} Charge à réduire : ${heavy.map((player) => html(shortName(player.display_name))).join(', ')}</small>` : ''}</span><span>Détail ›</span></button>`;
  }

  // Accueil : noms des joueurs en pic de croissance, visibles sans clic, ceux qui grandissent le plus vite en premier.
  function growthNames() {
    if (!admin.growthReady) return '';
    const rows = admin.players.filter((player) => player.active).map((player) => ({ player, status: playerGrowth(player).status })).filter(({ status }) => status?.alert)
      .sort((a, b) => (b.status.speed ?? -1) - (a.status.speed ?? -1) || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    return rows.length ? `<ul class="growth-names">${rows.map(({ player, status }) => `<li>${playerLink(player)}<small>${status.speed === null || status.speed === undefined ? '' : `${fr(status.speed, 1)} cm/an`}</small></li>`).join('')}</ul>` : '';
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
    const growthLoad = (player, growth) => {
      const load = playerLoadMetrics(player);
      return `${toneBadge(weekLoadTone(load.weeklyLoad), `${fr(load.weeklyLoad, 0)} UA`)}${growth.status?.alert && heavyLoad(load) ? ` <strong class="growth-load-flag">${icon('alert')} À réduire</strong>` : ''}`;
    };
    const line = ({ player, growth }, phase) => `<tr class="phv-row phv-${phase}"><td>${playerLink(player)}</td><td><strong class="phv-offset">${offsetText(growth.offset)}</strong></td><td>${growth.offset === null ? '' : frise(growth.offset)}</td><td>${growth.age === null ? '—' : `${fr(growth.age, 1)} ans`}</td><td>${growth.aphv === null ? '—' : `${fr(growth.aphv, 1)} ans`}</td><td>${velocityText(growth.velocity)}</td><td>${growthChip(growth.status)}</td><td>${growthLoad(player, growth)}</td></tr>`;
    const group = (list, phase, title, help) => (list.length ? `<tr class="phv-group phv-${phase}"><td colspan="8"><strong>${title} · ${list.length} joueur${list.length > 1 ? 's' : ''}</strong><span>${help}</span></td></tr>${list.map((item) => line(item, phase)).join('')}` : '');
    const body = `${group(before, 'before', 'Avant le pic', 'du plus proche au plus éloigné du pic')}${group(after, 'after', 'Après le pic', 'du pic le plus récent au plus ancien')}${group(unknown, 'unknown', 'Non calculé', 'date de naissance ou mesure complète manquante')}`;
    const count = (phase, label, value) => `<div class="phv-count phv-${phase}"><span>${label}</span><strong>${value}</strong></div>`;
    return `<section class="secure-panel phv-panel"><div class="secure-title"><div><p class="eyebrow">Croissance et maturation</p><h2>Pic de croissance${alerts ? ` <span class="watch-count">${alerts}</span>` : ''}</h2><p>${alerts ? `${alerts} joueur${alerts > 1 ? 's' : ''} en période sensible : ${GROWTH_TIPS}` : 'Aucun joueur en période sensible pour le moment.'}</p></div></div><div class="phv-counts">${count('before', 'Avant le pic', before.length)}${count('after', 'Après le pic', after.length)}${count('unknown', 'Non calculé', unknown.length)}</div><div class="tablewrap"><table class="secure-table phv-table"><thead><tr><th>Joueur</th><th>Position</th><th>−3 ans · pic · +3 ans</th><th>Âge</th><th>Pic estimé vers</th><th>Vitesse</th><th>Statut</th><th>Charge · 7 j</th></tr></thead><tbody>${body || '<tr><td colspan="8" class="secure-muted">Aucun joueur.</td></tr>'}</tbody></table></div><p class="growth-note">${GROWTH_METHOD} Renseigne la date de naissance dans la fiche joueur et la taille assise lors des mesures (tous les 2–3 mois).</p></section>`;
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
    const chips = Object.entries(PROG_EXERCISES).map(([key, item]) => `<button type="button" class="btn ${key === progState.exercise ? '' : 'button-secondary'} secure-small" aria-pressed="${key === progState.exercise}" data-prog-exercise="${key}">${html(item.short)}</button>`).join('');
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
    return `<div class="secure-title"><div><p class="eyebrow page-label">Travail athlétique · puissance aérobie</p><h1>Groupes de course</h1><p>Groupes et distances calculés à partir de la dernière VMI (test 30-15 IFT) de chaque joueur.</p></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-prog-print>Imprimer</button></div></div>
<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Exercice</p><h2>${html(config.label)}</h2></div></div><div class="prog-chips">${chips}</div><div class="prog-settings"><label class="secure-field">Pourcentage de travail (% de la VMI)<select data-prog-percent>${percents}</select></label></div>${settings}</section>
<section class="secure-panel prog-print"><div class="secure-title"><div><p class="eyebrow">Groupes de travail · ${progState.percent} % VMI</p><h2>${html(config.label)}</h2><p>${plan.ranked.length} joueur${plan.ranked.length > 1 ? 's' : ''} · distance d’une longueur de navette, à placer entre les plots.</p></div></div><div class="prog-groups">${plan.groups.map(groupCard).join('')}</div>${missing}</section>
<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Détail par joueur</p><h2>Distances individuelles</h2><p>Décoche un joueur absent ou blessé : les groupes se recalculent.</p></div></div><div class="tablewrap"><table class="secure-table prog-table"><thead><tr><th>Joueur</th><th>VMI (km/h)</th><th>M/S</th>${effortHead.map((label) => `<th>${label}</th>`).join('')}<th>Groupe</th><th>Test du</th></tr></thead><tbody>${rows || `<tr><td colspan="${5 + config.efforts.length}" class="secure-muted">Aucune VMI enregistrée.</td></tr>`}</tbody></table></div><p class="secure-muted prog-help">Calcul : VMI ÷ 3,6 × durée de l’effort × % de travail, moins 10 % pour les demi-tours, divisé par 2 (aller-retour)${progState.exercise === 'pyramide' ? ', ou par 3 pour les efforts de 30" et plus' : ''}. Chaque groupe court la distance de son meilleur joueur. Distances arrondies au demi-mètre.</p></section>`;
  }
  function printProgramming() {
    one('#print-report')?.remove();
    const body = one('.prog-print')?.outerHTML || '';
    document.body.insertAdjacentHTML('beforeend', `<div id="print-report"><div class="full-sheet prog-sheet">${body}</div></div>`);
    document.body.classList.add('printing-report');
    const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    const previousTitle = document.title;
    document.title = `Groupes de course · ${PROG_EXERCISES[progState.exercise].short} · ${progState.percent} %`;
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
  let radarView = 'global';
  let testEntryKey = 'vma';
  let testEntryDate = '';
  let importState = { source: 'sprint', date: '', jump: 'cmj', file: '', headers: [], rows: [], mapping: {} };
  const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
  // ——— Onglet « Tests » ———
  function renderTests() {
    if (!admin.testsReady) {
      return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Préparation physique</p><h2>Tests physiques</h2><p>Le script « 2026-12-09_tests_physiques.sql » doit d’abord être exécuté dans Supabase.</p></div></div></section>`;
    }
    const views = [['results', 'Résultats'], ...(readOnly ? [] : [['entry', 'Saisie collective'], ['import', 'Import'], ['manage', 'Gérer les tests']])];
    if (!views.some(([key]) => key === testsView)) testsView = 'results';
    const body = testsView === 'entry' ? renderTestEntry() : testsView === 'import' ? renderTestImport() : testsView === 'manage' ? renderTestManage() : renderTestResults();
    return `<div class="secure-title"><div><p class="eyebrow page-label">Préparation physique</p><h1>Tests physiques</h1><p class="help-text">Toutes les mesures sont gardées et datées : plusieurs passages par saison sont possibles.</p></div></div>${chipGroup(views, testsView, 'tests-view', 'view', 'Affichage')}${body}`;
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
      table = `<thead><tr><th>Joueur</th><th>Score FMS</th><th>Asymétries G/D</th><th>Douleurs</th><th>Date</th></tr></thead><tbody>${rows}</tbody>`;
      note = `${FMS_METHOD} Saisie dans la fiche du joueur.`;
    } else if (testsCat === BODY_CAT) {
      const rows = players.map((player) => {
        const last = bodyHistory(player).at(-1);
        if (!last) return `<tr><td>${playerLink(player)}</td><td colspan="${SKINFOLDS.length + 3}" class="secure-muted">Aucune mesure</td></tr>`;
        return `<tr><td>${playerLink(player)}</td>${SKINFOLDS.map(([key]) => `<td>${tv(last.values[key])}</td>`).join('')}<td>${last.sum4 ? tv(last.sum4) : '—'}</td><td><strong>${last.fat != null ? `${tv(last.fat)} %` : '—'}</strong></td><td>${dateText(last.date)}</td></tr>`;
      }).join('');
      table = `<thead><tr><th>Joueur</th>${SKINFOLDS.map(([, label]) => `<th>${label}<br><small>mm</small></th>`).join('')}<th>Somme</th><th>Masse grasse</th><th>Date</th></tr></thead><tbody>${rows}</tbody>`;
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
      if (tests.length) table = `<thead><tr><th>Joueur</th>${tests.map(([, label, unit, lower]) => `<th title="${lower ? 'Plus bas = meilleur' : 'Plus haut = meilleur'}">${html(label)}${unit ? `<br><small>${html(unit)}</small>` : ''}</th>`).join('')}</tr></thead><tbody>${rows}${mean}</tbody>`;
    }
    return `${catChips(testsCat, 'tests-cat')}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Dernières mesures</p><h2>${html(testsCat)}</h2></div></div><div class="tablewrap"><table class="secure-table test-table">${table}</table></div><p class="growth-note">${note}</p></section>${renderTestRanking()}`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Classement</p><h2>${html(label)}${unit ? ` (${html(unit)})` : ''}</h2><p>${lower ? 'Plus bas = meilleur.' : 'Plus haut = meilleur.'} Moyenne de l’effectif : ${tv(mean)}</p></div></div>${chipGroup(withData.map(([k, l]) => [k, l]), key, 'tests-rank', 'key', 'Test classé')}<div class="tablewrap"><table class="secure-table"><thead><tr><th>#</th><th>Joueur</th><th>Résultat</th><th>Écart à la moyenne</th><th>Date</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Jour de tests</p><h2>Saisie collective</h2><p>Choisis le test et la date, puis note le résultat de chaque joueur. Une nouvelle date s’ajoute à l’historique sans effacer les précédentes ; une case vide n’enregistre rien.</p></div></div><div class="measure-fields"><label class="secure-field">Test<select data-test-entry-key>${testOptions(testEntryKey)}</select></label><label class="secure-field">Date<input type="date" data-test-entry-date value="${html(testEntryDate)}"></label></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Joueur</th><th>Résultat${unit ? ` (${html(unit)})` : ''}</th><th>Dernière mesure</th></tr></thead><tbody>${rows}</tbody></table></div><div class="secure-actions"><button class="btn" data-action="save-test-entry">Enregistrer les résultats</button></div></section>`;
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
      mapping = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Correspondance des colonnes</p><h2>${html(importState.file)}</h2><p>${plural(importState.rows.length, 'ligne')} dans le fichier. Vérifie chaque colonne avant d’importer.</p></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Colonne du fichier</th><th>Exemple</th><th>Donnée de l’appli</th></tr></thead><tbody>${importState.headers.map((header) => `<tr><td>${html(header)}</td><td class="secure-muted">${html(example(header))}</td><td>${select(header)}</td></tr>`).join('')}</tbody></table></div><p>${plural(plan.list.length, 'mesure')} prête${plan.list.length > 1 ? 's' : ''} pour ${plural(plan.players, 'joueur')}.${plan.unknown.length ? ` <span class="delta-down">Noms non reconnus : ${html(plan.unknown.slice(0, 8).join(', '))}${plan.unknown.length > 8 ? '…' : ''}</span> (ils doivent être écrits comme dans l’effectif).` : ''} Plusieurs essais le même jour : le meilleur est gardé.</p><div class="secure-actions"><button class="btn button-secondary" data-action="cancel-test-import">Annuler</button><button class="btn" data-action="run-test-import" ${plan.list.length ? '' : 'disabled'}>Importer ${plural(plan.list.length, 'mesure')}</button></div></section>`;
    }
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Import</p><h2>Importer des résultats</h2><p>Exporte les données depuis l’application (CSV ou Excel .xlsx), puis choisis le fichier. Les colonnes sont reconnues automatiquement ; les joueurs sont retrouvés par leur nom.</p></div></div><div class="measure-fields"><label class="secure-field">Source<select data-import-field="source">${option(IMPORT_SOURCES, importState.source)}</select></label><label class="secure-field">Date si absente du fichier<input type="date" data-import-field="date" value="${html(importState.date)}"></label><label class="secure-field">Type de saut si absent du fichier<select data-import-field="jump">${option(JUMP_TYPES, importState.jump)}</select></label><label class="secure-field">Fichier<input type="file" accept=".csv,.txt,.xlsx" data-import-file></label></div></section>${mapping}`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Saison</p><h2>Tests prévus</h2><p>Touche un test pour le masquer s’il n’est pas fait cette saison (ses mesures sont gardées).</p></div></div>${builtIn}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Ajout</p><h2>Ajouter un test</h2><p>Pour un test qui n’est pas dans la liste (ex. Yo-Yo IR2, gainage, souplesse…).</p></div></div>${custom ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>Test</th><th>Catégorie</th><th>Meilleur score</th><th></th></tr></thead><tbody>${custom}</tbody></table></div>` : ''}<form id="custom-test-form" class="measure-fields"><label class="secure-field">Nom du test<input name="label" required maxlength="40" placeholder="Ex. Yo-Yo IR2"></label><label class="secure-field">Unité<input name="unit" maxlength="12" placeholder="Ex. m, s, cm"></label><label class="secure-field">Catégorie<input name="cat" required maxlength="30" list="test-cats" value="Endurance"><datalist id="test-cats">${cats.map((cat) => `<option value="${html(cat)}">`).join('')}</datalist></label><label class="secure-field">Meilleur score<select name="lower"><option value="0">Plus haut = meilleur</option><option value="1">Plus bas = meilleur (chrono)</option></select></label></form><div class="secure-actions"><button class="btn" data-action="add-custom-test">Ajouter le test</button></div></section>`;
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

  function openFmsDialog(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const select = (name, label) => `<select name="${name}" aria-label="${html(label)}"><option value="">—</option>${[0, 1, 2, 3].map((score) => `<option>${score}</option>`).join('')}</select>`;
    const rows = FMS_TESTS.map(([key, label, both]) => `<tr><td>${html(label)}</td><td>${select(both ? `fms_${key}_g` : `fms_${key}`, `${label}${both ? ' gauche' : ''}`)}</td><td>${both ? select(`fms_${key}_d`, `${label} droite`) : ''}</td></tr>`).join('');
    const clearing = FMS_CLEARING.map(([key, label]) => `<label class="season-player"><input type="checkbox" name="fms_${key}"> ${html(label)}</label>`).join('');
    const dialog = openDialog(`<form id="fms-form"><h2>Évaluation FMS</h2><p>${html(player.display_name)}</p><label class="secure-field">Date<input name="date" type="date" required value="${todayKey()}"></label><div class="tablewrap"><table class="secure-table"><thead><tr><th>Test</th><th>Gauche / score</th><th>Droite</th></tr></thead><tbody>${rows}</tbody></table></div><h3>Tests d’exclusion (cocher en cas de douleur)</h3><div class="season-players">${clearing}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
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
    const table = shown.length ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>Axe</th><th>Joueur</th><th>Équipe</th></tr></thead><tbody>${shown.map((axis, k) => `<tr><td>${html(axis.label)}</td><td><strong>${values[k] ?? '—'}</strong></td><td>${means[k] ?? '—'}</td></tr>`).join('')}</tbody></table></div>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Profil athlétique</p><h2>Toile d’araignée</h2><p class="help-text">Chaque axe va de 0 (plus faible de l’effectif) à 100 (meilleur). Wellness, charge et présence sont notés sur une échelle absolue ; un axe sans donnée pour le joueur est à 0.</p></div>${picker}</div><div class="radar-layout"><div class="radar-chart">${chart}</div>${table}</div></section>`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Santé · saison</p><h2>Suivi traumatologique</h2><p>${plural(list.length, 'blessure')} · ${plural(new Set(list.map((injury) => injury.player_id)).size, 'joueur')} touché${new Set(list.map((injury) => injury.player_id)).size > 1 ? 's' : ''} · ${plural(days, 'jour')} d’indisponibilité au total</p></div></div><div class="injury-splits">${split}</div><details class="injury-details"><summary>Toutes les blessures</summary><div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Joueur</th><th>Blessure</th><th>Gravité</th><th>Mécanisme</th><th>Contexte</th><th>Indisponibilité</th><th>État</th></tr></thead><tbody>${rows}</tbody></table></div></details></section>`;
  }

  // ——— Import d’une liste de joueurs (copier-coller depuis un tableur) ———
  function openPlayersImportDialog() {
    const dialog = openDialog(`<form id="players-import-form"><h2>Importer une liste de joueurs</h2><p>Une ligne par joueur : <strong>Nom Prénom ; Poste ; date de naissance</strong>. Seul le nom est obligatoire. Les colonnes copiées depuis Excel (tabulations) fonctionnent aussi.</p><label class="secure-field">Liste<textarea name="list" rows="8" required placeholder="DUPONT Léo ; MDC ; 14/03/2013"></textarea></label><p class="secure-muted" id="players-import-preview"></p><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Importer</button></div></form>`);
    const form = one('#players-import-form', dialog);
    const known = new Set(admin.players.map((player) => nameKey(player.display_name)));
    const parse = () => form.elements.list.value.split(/\r?\n/).map((line) => line.split(/\t|;/).map((cell) => cell.trim())).filter((cells) => cells[0])
      .map(([name, position = '', ...rest]) => {
        // Une ancienne colonne de numéro, entre le poste et la date, est simplement ignorée.
        const date = rest.map((cell) => window.SuiviCalc.toIsoDate(cell)).find((value) => value);
        return { display_name: name.slice(0, 80), position: position.slice(0, 20), birth_date: date && date >= '2000-01-01' ? date : null };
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
      const rows = list.map((row) => (admin.growthReady ? row : { display_name: row.display_name, position: row.position }));
      const { error } = await client.from('players').insert(rows);
      if (error) { one('#dialog-error', dialog).textContent = 'Import impossible : vérifie les noms et les dates de naissance.'; return; }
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
    const table = summary.matches ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>Statistique</th><th>Total / moyenne</th><th>Par match</th></tr></thead><tbody>${summary.rows.map((row) => `<tr><td>${html(row.label)}</td><td><strong>${value(row)}</strong></td><td>${row.kind === 'sum' ? tv(Math.round(row.perMatch * 10) / 10) : '—'}</td></tr>`).join('')}</tbody></table></div>` : '';
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Vidéo · Veo / Eyeball</p><h2>Statistiques vidéo</h2><p>${summary.matches ? `${plural(summary.matches, 'match')} importé${summary.matches > 1 ? 's' : ''} (bouton « Statistiques vidéo » de la feuille de match).` : 'Aucun export vidéo importé pour ce joueur.'}</p></div></div>${keeperBlock}${table}</section>`;
  }

  const currentInjury = (playerId) => (admin.injuries || []).find((injury) => injury.player_id === playerId && injuryStatus(injury) !== 'recovered') || null;
  function renderInfirmary() {
    if (!admin.injuriesReady) return '';
    const today = todayKey();
    const rows = admin.players.filter((player) => player.active)
      .map((player) => ({ player, injury: currentInjury(player.id) }))
      .filter((row) => row.injury)
      .sort((a, b) => (injuryStatus(a.injury, today) === 'out' ? 0 : 1) - (injuryStatus(b.injury, today) === 'out' ? 0 : 1) || a.injury.injury_date.localeCompare(b.injury.injury_date));
    if (!rows.length) return '';
    return `<section class="secure-panel infirmary"><div class="secure-title"><div><p class="eyebrow">Infirmerie</p><h2>Joueurs blessés ou en reprise <span class="watch-count infirmary-count">${rows.length}</span></h2></div></div><ul class="watch-list">${rows.map(({ player, injury }) => {
      const status = injuryStatus(injury, today);
      const [label, tone] = INJURY_STATUS[status];
      const expected = injury.expected_return ? (injury.expected_return < today ? `retour prévu dépassé (${shortDate(injury.expected_return)})` : `retour prévu le ${shortDate(injury.expected_return)}`) : 'retour à définir';
      return `<li class="watch-row ${status === 'out' ? 'watch-high' : 'watch-medium'}"><span class="watch-dot" aria-hidden="true"></span><div class="watch-name">${playerLink(player)}<small>${label}</small></div><div class="watch-signals"><span class="watch-chip watch-chip-${tone === 'red' ? 'high' : 'medium'}">${html(injuryLabel(injury))}</span><span class="watch-chip injury-chip">${injuryDaysOut(injury, today)} j depuis le ${shortDate(injury.injury_date)}</span><span class="watch-chip injury-chip">${html(expected)}</span></div></li>`;
    }).join('')}</ul></section>`;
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

  const COMPETITIONS = ['Championnat', 'Coupe', 'Amical', 'Tournoi', 'Autre'];
  const MATCH_STATUSES = ['Titulaire', 'Remplaçant', 'Non convoqué', 'Blessé', 'Suspendu', 'Absent', 'Muté', 'U15-D2', 'U15-R1'];
  const POSITIONS = ['GB', 'DD', 'DC', 'DG', 'MDC', 'MC', 'MOC', 'MG', 'MD', 'AD', 'AG', 'BU'];
  // MG et MD ne sont acceptés par la base qu’après le script « 2026-12-01_composition.sql ».
  const positionOptions = () => (admin.lineupSchemaReady ? POSITIONS : POSITIONS.filter((position) => position !== 'MG' && position !== 'MD'));
  // Même calcul que l’Excel : pour chaque entrée, (sortie ou fin du match) − entrée.
  const periodMinutes = (periods, duration) => normalizePeriods(periods)
    .reduce((sum, period) => (period.in === null ? sum : sum + Math.max(0, (period.out === null ? duration : period.out) - period.in)), 0);
  // Prochain match : même carte que le dernier match, avec l’heure à la place du score.
  function nextMatchCard(match) {
    if (!match) return '';
    const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${match.match_date}T12:00:00`));
    const details = [day, HOME_AWAY[match.home_away], match.venue].filter(Boolean).map(html).join(' · ');
    const convocation = admin.convocationSchemaReady && ['U14R1', 'Amical'].includes(match.team) ? `<span class="secure-tag ${match.convocation_sent_at ? 'tag-open' : ''}">${match.convocation_sent_at ? 'Convocation envoyée' : 'Convocation à envoyer'}</span>` : '';
    return `<article class="last-match next-match" data-action="view-match" data-id="${html(match.id)}" tabindex="0" role="button" aria-label="Ouvrir le match contre ${html(match.opponent)}"><div class="last-match-head"><span>Prochain match · ${[...new Set([match.team, match.competition])].map(html).join(' · ')}${match.label ? ` · ${html(match.label)}` : ''}</span>${convocation}</div><div class="last-match-score"><span>${homeLogo()}La Duchère</span><strong>${match.kickoff_time ? timeText(match.kickoff_time).replace(':', 'h') : '–'}</strong><span>${clubBadge(match.opponent)}${html(match.opponent)}</span></div><div class="last-match-foot"><span>${details}</span><span class="last-match-open">Voir le match →</span></div></article>`;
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
    return `<article class="convoc-hero is-called" data-action="view-match" data-id="${html(match.id)}" tabindex="0" role="button" aria-label="Ouvrir la convocation"><div class="convoc-hero-top"><span class="convoc-hero-kicker">${icon('megaphone')} Convocation envoyée · ${[...new Set([match.team, match.competition])].map(html).join(' · ')}</span></div>${matchLogos(match.opponent, match.home_away)}<h3>${html(match.home_away === 'EXT' ? `${match.opponent} – La Duchère` : `La Duchère – ${match.opponent}`)}</h3><ul class="convoc-hero-facts">${facts.map(([glyph, text]) => `<li>${icon(glyph)}${html(text)}</li>`).join('')}</ul><div class="convoc-hero-bottom"><span class="convoc-hero-status">${called} convoqué${called > 1 ? 's' : ''}${u15 ? ` · ${u15} en U15` : ''}</span><span class="convoc-hero-open">Vue par ${seen} / ${notified.length} · Voir →</span></div></article>`;
  }

  // Statistiques collectives : bilan, forme, séries, domicile / extérieur, mois par mois (équipe filtrée, U14R1 par défaut).
  function renderTeamStats() {
    const team = matchTeamFilter || 'U14R1';
    const stats = teamStats((admin.matches || []).filter((match) => match.team === team));
    const head = `<div class="secure-title"><div><p class="eyebrow">Statistiques d’équipe · ${html(team)}</p><h2>Bilan de l’équipe</h2></div></div>${stats.played ? `<div class="equity-summary team-facts"><div><span>Matchs joués</span><strong>${stats.played}</strong></div><div><span>Points</span><strong>${stats.points}</strong></div><div><span>Différence de buts</span><strong>${stats.diff > 0 ? '+' : ''}${stats.diff}</strong></div></div>` : ''}`;
    if (!stats.played) return `<section class="secure-panel team-stats">${head}<p class="secure-muted">Aucun match avec un score saisi pour ${html(team)}.</p></section>`;
    const word = { V: ['victoire', 'victoires'], N: ['nul', 'nuls'], D: ['défaite', 'défaites'] };
    const form = `<div class="team-form"><span>Forme · 5 derniers</span>${stats.form.map(({ match, result }) => `<span class="form-chip form-${result}" title="${html(`${shortDate(match.match_date)} · ${matchTitle(match)} · ${scoreText(match)}`)}">${result}</span>`).join('')}</div>`;
    const big = (match) => (match ? `${scoreText(match)} <small>${html(match.opponent)}</small>` : '—');
    const tile = (label, value) => `<div><span>${label}</span><strong>${value}</strong></div>`;
    const tiles = `<div class="equity-summary">${tile('Buts marqués / match', fr(stats.avgFor, 1))}${tile('Buts encaissés / match', fr(stats.avgAgainst, 1))}${tile('Série en cours', `${stats.streak.count} ${word[stats.streak.result][stats.streak.count > 1 ? 1 : 0]}`)}${tile('Sans défaite depuis', `${stats.unbeaten} match${stats.unbeaten > 1 ? 's' : ''}`)}${tile('Plus large victoire', big(stats.biggestWin))}${tile('Plus lourde défaite', big(stats.biggestLoss))}${tile('Matchs sans encaisser', stats.cleanSheets)}${tile('Points par match', fr(stats.points / stats.played, 2))}</div>`;
    const line = (label, record) => `<tr><td><strong>${label}</strong></td><td>${record.played}</td><td>${record.wins}</td><td>${record.draws}</td><td>${record.losses}</td><td>${record.goalsFor}</td><td>${record.goalsAgainst}</td><td>${record.goalsFor - record.goalsAgainst > 0 ? '+' : ''}${record.goalsFor - record.goalsAgainst}</td></tr>`;
    const table = (title, rows) => `<div><h3>${title}</h3><div class="tablewrap"><table class="secure-table"><thead><tr><th></th><th>J</th><th>V</th><th>N</th><th>D</th><th>BP</th><th>BC</th><th>Diff.</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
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
    const filters = `<div class="team-filter team-row" role="group" aria-label="Équipe">${['', ...TEAMS].map((team) => `<button class="btn ${matchTeamFilter === team ? '' : 'button-secondary'} secure-small" data-action="match-team-filter" data-team="${team}">${team || 'Toutes'}</button>`).join('')}</div>`;
    const tiles = `<div class="secure-stat-grid match-stats"><article class="secure-stat"><span>Matchs joués</span><strong>${played.length}</strong></article><article class="secure-stat"><span>V / N / D</span><strong>${count('V')} / ${count('N')} / ${count('D')}</strong></article><article class="secure-stat"><span>Buts pour / contre</span><strong>${goalsFor} / ${goalsAgainst}</strong></article><article class="secure-stat"><span>Clean sheets</span><strong>${cleanSheets}</strong></article></div>`;
    const matchLine = (match) => {
      const sheetCount = admin.matchPlayers.filter((row) => row.match_id === match.id && (PLAYED_STATUSES.has(row.status) || rowPlayed(row))).length;
      return `<tr class="secure-row-click match-row mrow-${html(match.team)}" data-action="view-match" data-id="${html(match.id)}"><td>${dateText(match.match_date)}</td><td>${teamBadge(match.team)}</td><td><div class="match-club">${clubBadge(match.opponent)}<div><strong>${html(matchTitle(match))}</strong><div class="secure-muted">${html(match.competition)} · ${HOME_AWAY[match.home_away] || ''}</div></div></div></td><td><strong class="match-score">${scoreText(match)}</strong></td><td>${resultBadge(match)}</td><td>${sheetCount ? `${sheetCount} joueur${sheetCount === 1 ? '' : 's'}` : '<span class="secure-muted">Feuille vide</span>'}</td><td class="session-actions"><div class="secure-actions"><button class="btn button-secondary secure-small" data-action="edit-match" data-id="${html(match.id)}">Modifier</button></div></td></tr>`;
    };
    const groupLine = (title, items) => (items.length ? `<tr class="session-month"><td colspan="7">${title}</td></tr>${items.map(matchLine).join('')}` : '');
    // À venir : pas encore de score, à partir d’aujourd’hui (le plus proche en premier).
    const coming = matches.filter((match) => match.match_date >= todayKey() && !matchResult(match)).reverse();
    const past = matches.filter((match) => !coming.includes(match));
    const rows = matchesAll
      ? [...new Set(matches.map((match) => match.match_date.slice(0, 7)))].map((month) => groupLine(monthLabel(month), matches.filter((match) => match.match_date.startsWith(month)))).join('')
      : `${groupLine('À venir', coming.slice(0, 5))}${groupLine('Derniers matchs', past.slice(0, 3))}`;
    const allButton = matchesAll || matches.length > Math.min(5, coming.length) + Math.min(3, past.length)
      ? `<button class="btn button-secondary list-all" type="button" data-action="matches-all">${matchesAll ? 'Réduire la liste' : `Voir tout (${matches.length})`}</button>` : '';

    // Statistiques individuelles (feuille « Stats joueurs ») pour le filtre choisi.
    const players = admin.players.filter((player) => player.active || admin.matchPlayers.some((row) => row.player_id === player.id));
    const statRows = players.map((player) => ({ player, stats: playerMatchStats(player.id, matchTeamFilter) }))
      .sort((a, b) => b.stats.minutes - a.stats.minutes || a.player.display_name.localeCompare(b.player.display_name, 'fr'));
    const teamColumns = matchTeamFilter ? '' : TEAMS.map((team) => `<th>Min ${team.toUpperCase()}</th>`).join('');
    const statTable = statRows.map(({ player, stats }) => `<tr><td>${playerLink(player)}</td><td>${stats.matches}</td><td>${stats.starts}</td><td>${stats.subs}</td><td><strong>${stats.minutes}</strong></td><td>${stats.matches ? fr(stats.minutes / stats.matches, 0) : '—'}</td><td>${stats.available ? `${fr(stats.minutes / stats.available * 100, 0)} %` : '—'}</td>${matchTeamFilter ? '' : TEAMS.map((team) => `<td>${stats.byTeam[team] || 0}</td>`).join('')}<td>${stats.goals}</td><td>${stats.assists}</td><td>${stats.yellow}</td><td>${stats.red}</td></tr>`).join('');

    // Tableau de bord : meilleurs buteurs, passeurs, joueurs les plus et les moins utilisés,
    // au choix sur tous les matchs, sur U14R1 seul ou sur U14R1 + U15D2.
    const LEADER_SCOPES = { total: ['Total', null], u14: ['U14R1', ['U14R1']], u14u15: ['U14R1 + U15D2', ['U14R1', 'U15D2']] };
    const [scopeLabel, scopeTeams] = LEADER_SCOPES[leaderScope] || LEADER_SCOPES.total;
    const activeStats = admin.players.filter((player) => player.active).map((player) => ({ player, stats: playerMatchStats(player.id, scopeTeams || '') }));
    const scopePicker = `<div class="team-filter" role="group" aria-label="Statistiques du classement">${Object.entries(LEADER_SCOPES).map(([key, [label]]) => `<button class="btn ${key === leaderScope ? '' : 'button-secondary'} secure-small" data-action="leader-scope" data-scope="${key}">${label}</button>`).join('')}</div>`;
    const top = (key, direction = -1, all = false) => [...activeStats]
      .filter(({ stats }) => direction > 0 || stats[key] > 0)
      .sort((a, b) => (direction < 0 ? b.stats[key] - a.stats[key] : a.stats[key] - b.stats[key]) || a.player.display_name.localeCompare(b.player.display_name, 'fr'))
      .slice(0, all ? undefined : 3);
    // Buteurs et passeurs : les 3 premiers, puis tous les autres avec « Voir plus ».
    const leader = (title, list, key, unit) => `<div class="leader-card more-rows"><h3>${title}</h3>${list.length ? `<ol>${list.map(({ player, stats }, index) => `<li${index < 3 ? '' : ' class="more-row"'}>${playerLink(player)}<strong>${stats[key]}${unit}</strong></li>`).join('')}</ol>${moreButton(list.length)}` : '<p class="secure-muted">—</p>'}</div>`;
    const leaders = `<div class="leader-grid">${leader('Buteurs', top('goals', -1, true), 'goals', '')}${leader('Passeurs', top('assists', -1, true), 'assists', '')}${leader('Plus utilisés', top('minutes'), 'minutes', ' min')}${leader('Moins utilisés', top('minutes', 1), 'minutes', ' min')}</div>`;

    // En haut de page : uniquement les matchs U14R1, quel que soit le filtre d’équipe de la liste.
    const own = admin.matches.filter((match) => match.team === 'U14R1')
      .sort((a, b) => a.match_date.localeCompare(b.match_date) || String(a.kickoff_time || '').localeCompare(String(b.kickoff_time || '')));
    const next = own.find((match) => match.match_date >= todayKey() && !matchResult(match));
    const last = own.filter((match) => match.match_date <= todayKey() && matchResult(match)).at(-1);
    const cards = [nextMatchCard(next), last ? lastMatchCard(last, 'view-match') : ''].filter(Boolean);

    const head = `<div class="secure-title"><div><h1>Matchs</h1><p>${matches.length} match${matches.length === 1 ? '' : 's'}${matchTeamFilter ? ` · ${matchTeamFilter}` : ''}</p></div><button class="btn" data-action="new-match">+ Nouveau match</button></div>${cards.length ? `<div class="match-cards">${cards.join('')}</div>` : ''}<div class="seg" role="group" aria-label="Partie affichée">${[['list', 'Matchs'], ['stats', 'Statistiques']].map(([key, label]) => `<button type="button" data-action="matches-tab" data-key="${key}" aria-pressed="${matchesTab === key}">${label}</button>`).join('')}</div>${filters}`;
    if (matchesTab !== 'stats') return `${head}<section class="secure-panel"><div class="tablewrap"><table class="secure-table matches-table"><thead><tr><th>Date</th><th>Équipe</th><th>Match</th><th>Score</th><th>Résultat</th><th>Feuille</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="secure-muted">Aucun match enregistré.</td></tr>'}</tbody></table></div>${allButton}</section>${renderCalendar(true)}`;
    return `${head}${tiles}${renderTeamStats()}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Tableau de bord · ${scopeLabel}</p><h2>Classements</h2></div></div>${scopePicker}${leaders}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Statistiques individuelles${matchTeamFilter ? ` · ${matchTeamFilter}` : ''}</p><h2>Temps de jeu et statistiques</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Joueur</th><th>Matchs</th><th>Titul.</th><th>Entrées</th><th>Minutes</th><th>Moy./match</th><th>% Temps</th>${teamColumns}<th>Buts</th><th>Passes</th><th>Jaunes</th><th>Rouges</th></tr></thead><tbody>${statTable || '<tr><td colspan="11" class="secure-muted">Aucun joueur.</td></tr>'}</tbody></table></div></section>`;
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
    const outOptions = rows.filter(({ row }) => PLAYED_STATUSES.has(row.status) && (row.status === 'Titulaire' || row.periods.some((period) => period.in !== null)))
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
    // Titulaire dont les minutes ont été tapées à la main : il était sur le terrain au coup d’envoi.
    if (outRow.status === 'Titulaire' && outRow.periods.every((period) => period.in === null)) outRow.periods[0].in = 0;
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

  const convocationRowsOf = (matchId) => admin.convocations.filter((row) => row.match_id === matchId);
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
    return `<section class="secure-panel avail-panel"><div class="secure-title"><div><p class="eyebrow">Disponibilités</p><h2>Réponses des joueurs</h2><p>${groups.available.length} disponible${groups.available.length > 1 ? 's' : ''} · ${groups.unavailable.length} pas disponible${groups.unavailable.length > 1 ? 's' : ''} · ${groups.uncertain.length} incertain${groups.uncertain.length > 1 ? 's' : ''} · ${groups.none.length} sans réponse</p></div></div>${list('unavailable', 'Pas disponibles')}${list('uncertain', 'Incertains')}${list('available', 'Disponibles')}${list('none', 'Sans réponse')}</section>`;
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
    return `<section class="secure-panel convoc-panel"><div class="secure-title"><div><p class="eyebrow">Convocation</p><h2>Convocation des joueurs</h2>${state}</div><button class="btn" data-action="edit-convocation" data-id="${html(match.id)}">${rows.length ? 'Modifier la convocation' : 'Préparer la convocation'}</button></div>${body}</section>`;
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

  let matchPart = { id: '', key: '' };
  // Feuille de match : une ligne par joueur (statut, minutes, buts, passes, cartons) ; toucher le nom ouvre le reste.
  const SHEET_GROUPS = [['start', 'Titulaires'], ['bench', 'Remplaçants'], ['out', 'Non convoqués et absents']];
  const sheetGroup = (status) => (status === 'Titulaire' ? 'start' : status === 'Remplaçant' ? 'bench' : 'out');
  let sheetView = { id: '', players: new Set(), out: null }; // lignes ouvertes et partie repliée du match affiché
  // Rappel sous le nom : ce qui est saisi dans la partie repliée de la ligne.
  const sheetExtras = (row) => [row.position, row.observation ? 'note' : ''].filter(Boolean).join(' · ');
  function sheetRow(player, row, duration) {
    const id = html(player.id);
    const who = html(player.display_name);
    const open = sheetView.players.has(player.id);
    const option = (value, current, label = value) => `<option value="${html(value)}" ${value === current ? 'selected' : ''}>${html(label)}</option>`;
    const num = (field, value, max, label, more = '') => `<input class="ms-input ms-num ${more}" type="number" inputmode="numeric" min="0" max="${max}" step="1" data-player="${id}" data-field="${field}" value="${value ?? ''}" aria-label="${label} de ${who}">`;
    const field = (label, control) => `<label><span>${label}</span>${control}</label>`;
    const cell = (label, control) => `<label class="ms-cell"><span>${label}</span>${control}</label>`; // intitulé visible seulement sur écran étroit
    const periods = row.periods.map((period, index) => `${field(`Entrée ${index + 1}`, num(`in${index + 1}`, period.in, duration, `Entrée ${index + 1}`))}${field(`Sortie ${index + 1}`, num(`out${index + 1}`, period.out, duration, `Sortie ${index + 1}`))}`).join('');
    return `<div class="ms-row ${PLAYED_STATUSES.has(row.status) ? 'ms-played' : 'ms-idle'}" data-player-row="${id}" data-name="${who}"><button type="button" class="ms-name" data-action="sheet-row" data-id="${id}" aria-expanded="${open}" title="${who}"><strong>${html(shortName(player.display_name))}</strong><small>${html(sheetExtras(row))}</small></button><select class="ms-input ms-status" data-player="${id}" data-field="status" aria-label="Statut de ${who}">${MATCH_STATUSES.map((status) => option(status, row.status)).join('')}</select>${cell('Min.', num('minutes', row.minutes, 150, 'Minutes', 'ms-minutes'))}${cell('Buts', num('goals', row.goals, 20, 'Buts'))}${cell('Passes', num('assists', row.assists, 20, 'Passes décisives'))}${cell('Jaune', num('yellow_cards', row.yellow_cards, 2, 'Cartons jaunes'))}${cell('Rouge', num('red_cards', row.red_cards, 1, 'Carton rouge'))}<div class="ms-rest" ${open ? '' : 'hidden'}><div class="ms-fields">${field('Poste', `<select class="ms-input ms-position" data-player="${id}" data-field="position" aria-label="Poste de ${who}">${option('', row.position, '—')}${positionOptions().map((position) => option(position, row.position)).join('')}</select>`)}</div><div class="ms-fields ms-periods">${periods}</div><label class="ms-note"><span>Observation</span><input class="ms-input ms-text" type="text" maxlength="240" data-player="${id}" data-field="observation" value="${html(row.observation)}" aria-label="Observation sur ${who}"></label><button type="button" class="ms-link" data-action="view-player" data-id="${id}">Ouvrir sa fiche joueur ›</button></div></div>`;
  }
  function renderMatchSheet(matchId) {
    const match = admin.matches.find((item) => item.id === matchId);
    if (!match) {
      matchDetailId = '';
      return renderMatches();
    }
    const duration = Number(match.duration_minutes) || 80;
    const option = (value, current, label = value) => `<option value="${html(value)}" ${value === current ? 'selected' : ''}>${html(label)}</option>`;
    if (sheetView.id !== match.id) sheetView = { id: match.id, players: new Set(), out: null };
    const list = sheetPlayers(match).map((player) => ({ player, row: matchRowFor(match.id, player.id) }));
    const inGroup = (key) => list.filter(({ row }) => sheetGroup(row.status) === key);
    // Aucun joueur sur la feuille : la partie repliée est ouverte, pour choisir les statuts.
    const called = list.length - inGroup('out').length;
    const outOpen = sheetView.out === null ? !called : sheetView.out;
    const rows = SHEET_GROUPS.map(([key, label]) => {
      const items = inGroup(key);
      const body = `<div data-sheet-group="${key}" ${key === 'out' && !outOpen ? 'hidden' : ''}>${items.map(({ player, row }) => sheetRow(player, row, duration)).join('')}</div>`;
      const count = `<b data-group-count="${key}">${items.length}</b>`;
      return key === 'out'
        ? `<button type="button" class="ms-group ms-fold" data-action="sheet-out" aria-expanded="${outOpen}">${label} ${count}</button>${body}`
        : `<h3 class="ms-group" ${items.length ? '' : 'hidden'}>${label} ${count}</h3>${body}`;
    }).join('');
    const totals = matchTotals(match);
    const about = [match.competition, HOME_AWAY[match.home_away], `${duration} min`].filter(Boolean).map(html).join(' · ');
    const facts = [
      ['Date', `${fullDateText(match.match_date)} ${match.match_date.slice(0, 4)}`],
      ['Heure', match.kickoff_time ? timeText(match.kickoff_time).replace(':', 'h') : ''],
      ['Lieu', match.venue || ''],
    ].filter(([, value]) => value);
    // Convocation et disponibilités : deux boutons, une seule partie ouverte à la fois.
    const parts = [
      admin.convocationSchemaReady ? ['convocation', 'Convocation', renderConvocationPanel(match)] : null,
      admin.availabilityReady && ['U14R1', 'Amical'].includes(match.team) ? ['avail', 'Disponibilités', renderAvailabilityPanel(match) || '<section class="secure-panel avail-panel"><p class="secure-muted">Aucune réponse des joueurs pour ce match.</p></section>'] : null,
    ].filter(Boolean);
    const openPart = matchPart.id === match.id ? matchPart.key : '';
    const partButtons = parts.length ? `<div class="match-parts">${parts.map(([key, label]) => `<button class="btn button-secondary" type="button" data-action="match-part" data-key="${key}" aria-expanded="${key === openPart}" aria-controls="match-part-${key}">${label}</button>`).join('')}</div>${parts.map(([key, , body]) => `<div id="match-part-${key}" ${key === openPart ? '' : 'hidden'}>${body}</div>`).join('')}` : '';
    return `<div class="secure-title match-top"><div><p class="eyebrow">Feuille de match · ${html(match.team)}</p><h1 class="match-name" style="--n:${matchTitle(match).length}">${html(matchTitle(match))}</h1><dl class="match-info">${facts.map(([label, value]) => `<div><dt>${label}</dt><dd ${value.length > 44 ? 'class="is-long"' : ''} style="--n:${value.length}">${html(value)}</dd></div>`).join('')}</dl></div><div class="secure-actions match-tools">${admin.videoReady ? `<button class="btn button-secondary" data-action="import-video" data-id="${html(match.id)}">Statistiques vidéo</button>` : ''}<button class="btn button-secondary" data-action="edit-match" data-id="${html(match.id)}">Modifier le match</button><button class="btn button-secondary" data-action="delete-match" data-id="${html(match.id)}">Supprimer</button><button class="btn" data-action="back-matches">Retour aux matchs</button></div></div><div class="match-hero"><div class="hero-club">${homeLogo()}<span>La Duchère</span></div><div>${teamBadge(match.team)}<strong>${scoreText(match)}</strong>${resultBadge(match)}</div><div class="hero-club">${logoButton(match)}<span>${html(match.opponent)}</span></div></div>${partButtons}${match.video_url ? `<p class="match-link"><a href="${html(match.video_url)}" target="_blank" rel="noopener">Voir la vidéo du match</a></p>` : ''}${match.notes ? `<section class="secure-panel"><p class="eyebrow">Notes</p><p class="match-notes">${html(match.notes)}</p></section>` : ''}<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">${about}</p><h2>Joueurs</h2></div></div><div class="ms-list"><div class="ms-head" aria-hidden="true"><span>Joueur</span><span>Statut</span><span>Min.</span><span>Buts</span><span>Passes déc.</span><span class="ms-yellow">Jaunes</span><span class="ms-red">Rouges</span></div>${rows}</div><p class="ms-total">${[['players', 'joueurs utilisés'], ['minutes', 'min'], ['goals', 'buts'], ['assists', 'passes'], ['yellow', 'jaunes'], ['red', 'rouges']].map(([key, label]) => `<span><b data-total="${key}">${totals[key]}</b> ${label}</span>`).join('')}</p></section><div class="match-columns"><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Composition</p><h2>Équipe alignée</h2></div></div><div id="match-composition">${renderComposition(match)}</div></section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Changements</p><h2>Entrées et sorties</h2></div></div><div id="match-substitutions">${renderSubstitutions(match)}</div></section></div>`;
  }

  // Met à jour les valeurs calculées sans re-rendre la feuille (le focus et la saisie au clavier sont préservés).
  function refreshMatchSheet(match, playerId) {
    const row = matchRowFor(match.id, playerId);
    const tr = one(`[data-player-row="${CSS.escape(playerId)}"]`);
    if (tr) {
      const set = (name, value) => { const field = one(`[data-field="${name}"]`, tr); if (field && (name === 'minutes' || document.activeElement !== field)) field.value = value ?? ''; };
      row.periods.forEach((period, index) => { set(`in${index + 1}`, period.in); set(`out${index + 1}`, period.out); });
      ['minutes', 'position', 'goals', 'assists', 'yellow_cards', 'red_cards'].forEach((name) => set(name, row[name]));
      const extras = one('.ms-name small', tr);
      if (extras) extras.textContent = sheetExtras(row);
      tr.classList.toggle('ms-played', PLAYED_STATUSES.has(row.status));
      tr.classList.toggle('ms-idle', !PLAYED_STATUSES.has(row.status));
      // Statut changé : la ligne rejoint son groupe, à sa place alphabétique, sans perdre la saisie en cours.
      const group = one(`[data-sheet-group="${sheetGroup(row.status)}"]`);
      if (group && tr.parentElement !== group) {
        const active = tr.contains(document.activeElement) ? document.activeElement : null;
        group.insertBefore(tr, [...group.children].find((item) => item.dataset.name.localeCompare(tr.dataset.name, 'fr') > 0) || null);
        active?.focus({ preventScroll: true });
        many('[data-group-count]').forEach((badge) => {
          const count = one(`[data-sheet-group="${badge.dataset.groupCount}"]`).children.length;
          badge.textContent = count;
          if (badge.dataset.groupCount !== 'out') badge.parentElement.hidden = !count;
        });
      }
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

  // Logo d’un club adverse : image réduite à 160 px, rangée dans les réglages, reprise sur tous ses matchs.
  const hasClubLogo = (name) => !!(clubLogos[clubKey(name)] || clubFile(name));
  // Toucher le logo ouvre la fenêtre pour l’ajouter ou le changer ; en lecture seule, le logo est affiché sans bouton.
  const logoButton = (match) => {
    const label = `${hasClubLogo(match.opponent) ? 'Changer' : 'Ajouter'} le logo de ${match.opponent}`;
    return readOnly ? clubBadge(match.opponent) : `<button class="club-logo-btn" type="button" data-action="club-logo" data-id="${html(match.id)}" aria-label="${html(label)}" title="${html(label)}">${clubBadge(match.opponent)}</button>`;
  };
  // Fond blanc : effacé depuis les bords seulement, le blanc à l’intérieur de l’écusson est gardé. Marges coupées.
  function clearLogoBackground(canvas) {
    const { width, height } = canvas;
    const context = canvas.getContext('2d');
    const image = context.getImageData(0, 0, width, height);
    const pixels = image.data;
    const seen = new Uint8Array(width * height);
    const queue = [];
    const visit = (x, y) => {
      if (x < 0 || y < 0 || x >= width || y >= height || seen[y * width + x]) return;
      const at = (y * width + x) * 4;
      if (pixels[at + 3] >= 40 && Math.min(pixels[at], pixels[at + 1], pixels[at + 2]) < 205) return;
      seen[y * width + x] = 1;
      queue.push(x, y);
    };
    for (let x = 0; x < width; x += 1) { visit(x, 0); visit(x, height - 1); }
    for (let y = 0; y < height; y += 1) { visit(0, y); visit(width - 1, y); }
    while (queue.length) {
      const y = queue.pop();
      const x = queue.pop();
      pixels[(y * width + x) * 4 + 3] = 0;
      visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
    }
    let [left, top, right, bottom] = [width, height, -1, -1];
    for (let i = 0; i < seen.length; i += 1) {
      if (seen[i]) continue;
      const x = i % width;
      const y = (i - x) / width;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    if (right < 0) return canvas; // image entièrement blanche : laissée telle quelle
    context.putImageData(image, 0, 0);
    const cut = document.createElement('canvas');
    cut.width = right - left + 1;
    cut.height = bottom - top + 1;
    cut.getContext('2d').drawImage(canvas, -left, -top);
    return cut;
  }
  async function readClubLogo(file, clear) {
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => { const item = new Image(); item.onload = () => resolve(item); item.onerror = reject; item.src = url; });
      const [width, height] = [image.naturalWidth || 120, image.naturalHeight || 120];
      const fit = (source, w, h, size) => {
        const scale = size / Math.max(w, h);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        return canvas;
      };
      const large = fit(image, width, height, 600);
      const ready = clear ? clearLogoBackground(large) : large;
      return fit(ready, ready.width, ready.height, 160).toDataURL('image/png');
    } finally { URL.revokeObjectURL(url); }
  }
  function openClubLogoDialog(name) {
    const key = clubKey(name);
    let data = '';
    const dialog = openDialog(`<form id="club-logo-form" class="club-logo-form"><h2>Logo de ${html(name)}</h2><p class="secure-muted">Il s’affichera sur tous les matchs contre ce club.</p><div class="club-logo-preview">${clubBadge(name)}</div><label class="secure-field">Image du logo<input name="logo" type="file" accept="image/*"></label><label class="club-logo-check"><input name="clear" type="checkbox" checked>Enlever le fond blanc</label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${clubLogos[key] ? '<button class="btn button-secondary" type="button" id="club-logo-remove">Retirer ce logo</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    const form = one('#club-logo-form', dialog);
    const error = one('#dialog-error', dialog);
    const finish = (message) => { dialog.close(); renderAdmin(); toast(message); };
    form.elements.clear.onchange = form.elements.logo.onchange = async () => {
      const file = form.elements.logo.files?.[0];
      data = '';
      error.textContent = '';
      if (!file) return;
      try {
        data = await readClubLogo(file, form.elements.clear.checked);
        one('.club-logo-preview', dialog).innerHTML = `<img class="club-logo" src="${html(data)}" alt="Aperçu du logo">`;
      } catch { error.textContent = 'Image illisible. Choisis un fichier PNG ou JPEG.'; }
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!data) { error.textContent = 'Choisis d’abord une image.'; return; }
      const result = await client.from('app_settings').upsert({ key, value: { data, name }, updated_at: new Date().toISOString() });
      if (result.error) { error.textContent = 'Enregistrement impossible. Réessaie dans un instant.'; return; }
      clubLogos[key] = data;
      finish('Logo enregistré.');
    };
    const remove = one('#club-logo-remove', dialog);
    if (remove) remove.onclick = async () => {
      const result = await client.from('app_settings').delete().eq('key', key);
      if (result.error) { error.textContent = 'Suppression impossible. Réessaie dans un instant.'; return; }
      delete clubLogos[key];
      finish('Logo retiré.');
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
    const dialog = openDialog(`<form id="player-profile-form"><h2>Profil du joueur</h2><p>${html(player.display_name)} · nom, poste et date de naissance : bouton « Modifier la fiche ».</p><div class="measure-fields">${PROFILE_FIELDS.map(field).join('')}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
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
      section('Séances', `${trainings.length} entraînement${trainings.length > 1 ? 's' : ''} · ${matches.length} match${matches.length > 1 ? 's' : ''}`, `<div class="metric-grid">${tile('Présence aux entraînements', att.length ? `${Math.round(present / att.length * 100)} %` : '—', att.length ? `${present} présences sur ${att.length}` : '')}${tile('Charge moyenne', meanLoad === null ? '—' : `${fr(meanLoad, 0)} UA`, meanLoad === null ? '' : `${loads.length} joueurs`)}${tile('Wellness moyen', meanWellness === null ? '—' : `${fr(meanWellness)} %`, wellness.length ? `${wellness.length} réponses` : '')}${tile('Blessés / en reprise', stillOut.length, newInjuries.length ? `${newInjuries.length} nouvelle${newInjuries.length > 1 ? 's' : ''} blessure${newInjuries.length > 1 ? 's' : ''}` : '')}</div>${sessions.length ? `<ul class="week-sessions">${sessions.map((session) => `<li><span>${html(fullDateText(session.session_date))}</span><strong>${html(session.title)}</strong></li>`).join('')}</ul>` : '<p class="secure-muted">Aucune séance cette semaine.</p>'}`),
      section('Charge', 'Charge élevée (zone orange ou rouge)', chips(highLoads.map((row) => chip(row.player, `${fr(row.total, 0)} UA`, `tone-${weekLoadTone(row.total)}`)))),
      section('Wellness', 'Wellness en baisse', chips(lowWellness.map(({ response, info }) => chip(admin.players.find((player) => player.id === response.player_id) || { id: response.player_id, display_name: nameOf(response.player_id) }, `${fr(info.score)} %`, `tone-${info.state === 'red' ? 'red' : 'orange'}`)))),
      section('Santé', 'Blessés et reprises', chips(stillOut.map(({ player, injury }) => chip(player, `${html(injuryLabel(injury))}${injury.reported_by ? ' · déclarée par la famille' : ''}`, injuryStatus(injury) === 'out' ? 'tone-red' : 'tone-orange')))),
      section('Temps de jeu', `${matches.length ? matches.map((match) => `${html(matchTitle(match))} ${scoreText(match)}`).join(' · ') : 'Pas de match cette semaine'}`, `<p class="secure-muted">En manque sur la saison (sous ${fr(rule.threshold, 0)} min, 85 % de la ligne orange à ${fr(rule.reference, 0)} min = moitié du temps possible U14R1 + amicaux) :</p>${chips(shortage.map((row) => chip(row.player, `${row.minutes} min`, 'tone-orange')))}`),
      section('Présences', 'Absences aux entraînements', chips(absences.map((row) => chip(row.player, `${row.missed} / ${row.total} absent${row.missed > 1 ? 's' : ''}`, row.missed === row.total ? 'tone-red' : 'tone-orange')))),
    ];
    const header = `<div class="secure-title"><div><p class="eyebrow">Bilan de la semaine</p><h1>${title}</h1></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-action="week-shift" data-days="-7" aria-label="Semaine précédente">‹ Précédente</button>${start < mondayOfKey(today) ? '<button class="btn button-secondary" type="button" data-action="week-shift" data-days="7" aria-label="Semaine suivante">Suivante ›</button>' : ''}<button class="btn" type="button" data-action="print-week">${icon('print')} Imprimer</button></div></div>`;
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
    const tableHtml = `<div class="tablewrap"><table class="secure-table weekly-load-table"><thead><tr><th>Joueur</th>${head}</tr></thead><tbody>${players.length ? averageRow + rows : `<tr><td colspan="${weeks.length + 1}" class="secure-muted">Aucun joueur actif dans l’effectif.</td></tr>`}</tbody></table></div>`;
    return `<section class="secure-panel" id="weekly-load-panel"><div class="secure-title"><div><p class="eyebrow">Charge d’entraînement · semaine par semaine</p><h2>Charge hebdomadaire</h2><p class="help-text">Total des charges (RPE × durée) de chaque joueur du lundi au dimanche, en UA. Le graphique montre la moyenne par joueur ayant une charge dans la semaine.</p></div>${toolbar}</div>${chart}<p class="secure-muted" style="margin:14px 0 6px">Détail par joueur (semaine la plus récente à gauche)</p>${tableHtml}${toneLegend(WEEK_LOAD_LEGEND)}</section>`;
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
    const indicatorsSection = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Indicateurs athlète · 7 derniers jours</p><h2>Ratio aigu / chronique et monotonie</h2><p class="help-text">Joueurs à surveiller en premier, puis du ratio le plus élevé au plus faible.</p></div></div>${summary}<div class="tablewrap"><table class="secure-table acwr-table"><thead><tr><th>Joueur</th><th title="Somme des charges des 7 derniers jours">Charge aiguë · 7 j</th><th title="Moyenne hebdomadaire des 28 derniers jours">Charge chronique · 28 j</th><th>Ratio A/C</th><th>Zone</th><th title="Moyenne journalière ÷ écart-type sur 7 jours">Monotonie</th><th title="Charge aiguë × monotonie">Contrainte</th><th title="Charge aiguë − contrainte (Gazzano) : plus la valeur est négative, plus la semaine est répétitive et pénible">Fitness</th><th>Dernier RPE</th></tr></thead><tbody>${playerRows || '<tr><td colspan="9" class="secure-muted">Aucun joueur actif dans l’effectif.</td></tr>'}</tbody></table></div><p class="secure-muted" style="margin:12px 0 0">Ratio aigu / chronique</p>${toneLegend([['blue', '< 0,8 · sous-charge'], ['green', '0,8 – 1,3 · zone optimale'], ['orange', '1,3 – 1,5 · vigilance'], ['red', '> 1,5 · risque élevé']])}<p class="secure-muted" style="margin:10px 0 0">Monotonie</p>${toneLegend([['green', '< 1,5 · charge variée'], ['orange', '1,5 – 2 · à surveiller'], ['red', '> 2 · trop répétitive']])}<details class="acwr-help"><summary>Comment lire ces indicateurs ?</summary><p><strong>Charge aiguë :</strong> total des charges (RPE × durée) des 7 derniers jours. C’est la fatigue récente.</p><p><strong>Charge chronique :</strong> moyenne par semaine des 28 derniers jours. C’est ce à quoi le joueur est habitué.</p><p><strong>Ratio aigu / chronique :</strong> charge aiguë ÷ charge chronique. Entre 0,8 et 1,3, la charge augmente sans à-coup. Au-dessus de 1,5, la semaine est beaucoup plus dure que d’habitude et le risque de blessure augmente.</p><p><strong>Monotonie :</strong> charge moyenne par jour ÷ écart-type sur 7 jours (repos comptés à 0). Au-dessus de 2, les séances se ressemblent trop, sans vraie journée légère.</p><p><strong>Contrainte :</strong> charge aiguë × monotonie. Plus elle est haute, plus la semaine est lourde et répétitive.</p><p><strong>Fitness :</strong> charge aiguë − contrainte (Gazzano). Une valeur qui baisse, voire négative, signale une semaine lourde sans récupération suffisante.</p></details></section>`;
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
    const chartSection = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Charge d’entraînement · 7 jours</p><h2>Classement des joueurs</h2></div></div><div class="workload-chart-wrap">${chart}</div>${toneLegend(WEEK_LOAD_LEGEND)}</section>`;
    return `<div class="secure-title"><div><p class="eyebrow page-label">Charge interne · suivi U14</p><h1>Charge & RPE</h1></div></div>${growthReminder(true)}${chartSection}${renderWeeklyTeamLoad()}${indicatorsSection}<section class="secure-panel more-rows"><div class="secure-title"><div><p class="eyebrow">Suivi séance par séance</p><h2>Charge et RPE par séance</h2></div></div><div class="tablewrap"><table class="secure-table"><thead><tr><th>Séance</th><th>Type</th><th>Durée · staff</th><th>Réponses</th><th>RPE moyen</th><th>Charge moyenne</th><th></th></tr></thead><tbody>${limitRows(sessionRows) || '<tr><td colspan="7" class="secure-muted">Aucune séance créée.</td></tr>'}</tbody></table></div>${moreButton(sessionRows.length)}<p class="secure-muted" style="margin:10px 0 0">Entraînement</p>${toneLegend(TRAINING_LOAD_LEGEND)}<p class="secure-muted" style="margin:10px 0 0">Match</p>${toneLegend(MATCH_LOAD_LEGEND)}</section>`;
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
    return `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">${kind === 'wellness' ? 'Avant la séance' : 'Après la séance'}</p><h2>${config.title}</h2><p class="help-text">${intro}</p></div><div class="secure-actions"><button class="btn button-secondary" data-action="preview-questionnaire" data-kind="${kind}">Aperçu joueur</button><button class="btn" data-action="${kind === 'wellness' ? 'new-question' : 'new-workload-question'}">+ Ajouter une question</button></div></div><div class="question-cards">${active.map(card).join('') || '<p class="secure-muted">Ajoute au moins une question pour créer une séance.</p>'}</div>${retiredBlock}</section>`;
  }

  function renderQuestions() {
    const pending = [...new Set([...outdatedSessions('wellness'), ...outdatedSessions('workload')].map((session) => session.id))];
    const banner = pending.length
      ? `<div class="questions-banner"><div><strong>${pending.length} séance${pending.length > 1 ? 's' : ''} à venir ${pending.length > 1 ? 'utilisent' : 'utilise'} encore l’ancienne version.</strong><span>${pending.length > 1 ? "Mets-les" : "Mets-la"} à jour pour que les joueurs reçoivent ces questions. Les séances qui ont déjà des réponses ne sont pas modifiées.</span></div><button class="btn" data-action="apply-questions">Mettre à jour ${pending.length > 1 ? 'ces séances' : 'cette séance'}</button></div>`
      : '<p class="secure-muted questions-uptodate">✓ Toutes les séances à venir utilisent cette version des questionnaires.</p>';
    return `<div class="secure-title"><div><p class="eyebrow page-label">Questions envoyées aux joueurs</p><h1>Questionnaires</h1><p class="help-text">Modifie le texte, les réponses proposées et l’ordre des questions. Chaque nouvelle séance reprend automatiquement cette version.</p></div></div>${banner}${renderQuestionList('wellness')}${renderQuestionList('workload')}`;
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

  const monthLabel = (key) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${key}-15T12:00:00`)).replace(/^./, (letter) => letter.toUpperCase());

  async function loadPlanif() {
    if (planif) return;
    try {
      await loadTool('planif');
      planif = window.SuiviPlanif({
        client, icon, html, one, many, dateText, toast, timeText, activeSeason, loadAdmin, searchKey, renderAdmin, fr, playerLoadMetrics, shortDate, measurementsFor, signed, playerGrowth, PROG_EXERCISES, PROG_MAX_GAP, metres, programmingPlan, renderProgramming, tv, testSettings, testInfo, plural, testHistory, lastTest, currentInjury, injuryLabel, markInjuredInSession, TEAMS, matchResult, matchTitle, scoreText, matchRowFor, sheetPlayers, FORMATIONS, DEFAULT_FORMATION, formationOf, formationSlots, shortName, lineupFor, openMatchDialog, openDialog, openSessionDialog, openDeleteSessionDialog, loadTool,
        get admin() { return admin; },
        set admin(value) { admin = value; },
        get activeTab() { return activeTab; },
        set activeTab(value) { activeTab = value; },
        get readOnly() { return readOnly; },
        set readOnly(value) { readOnly = value; },
        get selectedSessionId() { return selectedSessionId; },
        set selectedSessionId(value) { selectedSessionId = value; },
        get detailSessionId() { return detailSessionId; },
        set detailSessionId(value) { detailSessionId = value; },
        get matchDetailId() { return matchDetailId; },
        set matchDetailId(value) { matchDetailId = value; },
      });
      // Planche et exports : gardés sur l’appareil du staff pour servir aussi sans réseau.
      if (navigator.serviceWorker?.controller) setTimeout(() => ['tactique', 'fiche', 'qr'].forEach((name) => fetch(toolUrl(name)).catch(() => {})), 4000);
    } catch (error) { console.error(error); }
  }
  const PLANIF_MISSING = '<section class="secure-panel"><h2>Page indisponible</h2><p>Vérifie ta connexion, puis réessaie.</p><button class="btn" type="button" data-planif-retry>Réessayer</button></section>';
  document.addEventListener('click', async (event) => { if (event.target.closest?.('[data-planif-retry]')) { await loadPlanif(); renderAdmin(); } });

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
    const sessionLine = (session) => {
        const month = session.session_date.slice(0, 7);
        const expected = expectedPlayers(session);
        const type = isMatch(session) ? 'Match' : 'Entraînement';
        const search = `${session.title} ${dateText(session.session_date)} ${type}`.toLowerCase();
        const open = session.status === 'open';
        return `<tr class="secure-row-click session-row" data-action="view-session" data-id="${html(session.id)}" data-month="${month}" data-type="${isMatch(session) ? 'match' : 'training'}" data-status="${open ? 'open' : 'closed'}" data-search="${html(search)}"><td data-label="Date">${dateText(session.session_date)}</td><td data-label="Séance"><strong>${html(session.title)}</strong></td><td data-label="Type">${type}</td><td data-label="Wellness">${count(wellnessCount.get(session.id) || 0, expected)}</td><td data-label="Charge">${count(workloadCount.get(session.id) || 0, expected)}</td><td data-label="Statut"><span class="secure-tag ${open ? 'tag-open' : ''}">${open ? 'Ouverte' : 'Clôturée'}</span></td><td class="session-actions"><div class="secure-actions"><button class="btn button-secondary secure-small" data-action="edit-session" data-id="${html(session.id)}">Modifier</button>${session.shared_token ? `<button class="btn button-secondary secure-small" data-action="show-link" data-id="${html(session.id)}">Lien</button>` : ''}<button class="btn button-secondary secure-small" data-action="${open ? 'close-session' : 'reopen-session'}" data-id="${html(session.id)}">${open ? 'Clôturer' : 'Rouvrir'}</button><button class="btn button-secondary secure-small session-delete" data-action="delete-session" data-id="${html(session.id)}" aria-label="Supprimer ${html(session.title)}">Supprimer</button></div></td></tr>`;
    };
    const groupLine = (title, items, month = '') => (items.length ? `<tr class="session-month" ${month ? `data-month="${month}"` : ''}><td colspan="7">${title}</td></tr>${items.map(sessionLine).join('')}` : '');
    // Liste courte : les 5 prochaines (la plus proche en premier) et les 3 dernières ; « Voir tout » affiche les mois, la recherche et les filtres.
    const coming = sessions.filter(sessionUpcoming).reverse();
    const past = sessions.filter((session) => !sessionUpcoming(session));
    const rows = sessionsAll
      ? months.map((month) => groupLine(monthLabel(month), sessions.filter((session) => session.session_date.startsWith(month)), month)).join('')
      : `${groupLine('Prochaines séances', coming.slice(0, 5))}${groupLine('3 dernières séances', past.slice(0, 3))}`;
    const allButton = sessionsAll || sessions.length > Math.min(5, coming.length) + Math.min(3, past.length)
      ? `<button class="btn button-secondary list-all" type="button" data-action="sessions-all">${sessionsAll ? 'Réduire la liste' : `Voir tout (${sessions.length})`}</button>` : '';
    const option = (value, label, current) => `<option value="${html(value)}" ${current === value ? 'selected' : ''}>${html(label)}</option>`;
    const filters = `<div class="session-filters"><input type="search" data-session-filter="q" placeholder="Rechercher une séance (tous les mois)" value="${html(sessionFilters.q)}" aria-label="Rechercher une séance dans tous les mois"><select data-session-filter="type" aria-label="Type">${option('', 'Tous les types', sessionFilters.type)}${option('training', 'Entraînements', sessionFilters.type)}${option('match', 'Matchs', sessionFilters.type)}</select><select data-session-filter="status" aria-label="Statut">${option('', 'Tous les statuts', sessionFilters.status)}${option('open', 'Ouvertes', sessionFilters.status)}${option('closed', 'Clôturées', sessionFilters.status)}</select></div>`;
    return `<div class="secure-title"><div><h1>Séances</h1><p><span id="session-visible-count">${sessions.length}</span> séance${sessions.length === 1 ? '' : 's'}</p></div><div class="secure-actions"><button class="btn button-secondary" data-action="export-period">Exporter</button><button class="btn button-secondary" data-action="month-sessions">Séances du mois</button><button class="btn" data-action="new-session">+ Nouvelle séance</button></div></div>${renderCalendar()}<section class="secure-panel">${sessionsAll ? `<div class="session-month-nav"><button class="btn button-secondary secure-small" type="button" data-action="cal-move" data-step="-1">‹ Mois précédent</button><div><strong>${html(monthLabel(calendarMonth))}</strong><span class="secure-muted" id="session-month-hint">${sessionFilters.q.trim() ? 'Recherche dans tous les mois' : 'Séances du mois'}</span></div><button class="btn button-secondary secure-small" type="button" data-action="cal-move" data-step="1">Mois suivant ›</button></div>${filters}` : ''}<div class="tablewrap"><table class="secure-table sessions-table"><thead><tr><th>Date</th><th>Séance</th><th>Type</th><th>Wellness</th><th>Charge</th><th>Statut</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="secure-muted">Aucune séance enregistrée.</td></tr>'}<tr class="session-empty" hidden><td colspan="7" class="secure-muted">Aucune séance ce mois-ci. Utilise les flèches pour voir les autres mois, ou la recherche.</td></tr></tbody></table></div>${allButton}</section>`;
  }

  // Filtre les lignes déjà affichées, sans re-rendre la page (le champ de recherche garde le focus).
  function applySessionFilters() {
    if (!sessionsAll) return;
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
      return `<tr><td>${playerLink(player)}</td><td>${html(player.position || '—')}</td><td><strong>${metrics.vmi === null ? '—' : fr(metrics.vmi)}</strong></td><td>${delta}</td><td>${stats.trainingPresent}</td><td>${stats.trainingAbsent}</td><td>${stats.trainingInjured}</td><td><strong>${percent(stats.trainingRate)}</strong></td>${admin.matchesSchemaReady ? (() => {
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
      vmi: { label: 'VMI', unit: 'km/h', digits: 1, extra: 'Vitesse (m/s)', needs: 'profile', get: (player) => { const m = lastMeasure(player, 'vmi'); return m && { ...m, extra: fr(m.value / 3.6, 2) }; } },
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
    const rankingPanel = `<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Classement</p><h2>${metric.label}</h2></div></div>${picker}<div class="tablewrap"><table class="secure-table"><thead><tr><th>#</th><th>Joueur</th><th>${metric.label}</th><th>Détail</th>${metric.extra ? `<th>${metric.extra}</th>` : ''}</tr></thead><tbody>${rankingRows || `<tr><td colspan="5" class="secure-muted">Aucune donnée pour ce classement.</td></tr>`}</tbody></table></div></section>`;
    return `<div class="secure-title"><div><p class="eyebrow page-label">Effectif du groupe</p><h1>Joueurs U14</h1></div><div class="secure-actions"><button class="btn button-secondary" data-action="import-players">Importer une liste</button><button class="btn" data-action="new-player">+ Ajouter un joueur</button></div></div>${renderAccountsBanner()}<section class="secure-panel"><div class="secure-actions" style="margin-bottom:12px"><button class="btn ${!showArchivedPlayers?'':'button-secondary'} secure-small" data-action="show-active">Effectif actif</button><button class="btn ${showArchivedPlayers?'':'button-secondary'} secure-small" data-action="show-archived">Joueurs retirés</button></div><div class="tablewrap"><table class="secure-table roster-table"><thead><tr><th>Joueur</th><th>Poste</th><th>VMI</th><th>Évol.</th><th>Prés.</th><th>Abs.</th><th>Bless.</th><th>% Prés.</th>${admin.matchesSchemaReady ? '<th>Matchs</th><th>Min U14R1</th><th>Min U15</th><th>Min amical</th><th>Min total</th><th>Buts</th><th>Passes</th>' : '<th>Convoq.</th><th>Non conv.</th><th>Min U14R1</th><th>Min U15D2</th><th>Min total</th>'}<th></th></tr></thead><tbody>${rows || '<tr><td colspan="16" class="secure-muted">Aucun joueur dans cette liste.</td></tr>'}</tbody></table></div></section>${rankingPanel}${showArchivedPlayers ? "" : `${renderGrowthPanel()}${renderInjuryReport()}`}`;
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
    // Ordinateur : échelle de 0 à 10 à toucher directement (bureau.css) ; téléphone : liste déroulante. La liste garde la valeur dans les deux cas.
    const rpeScale = (label) => `<span class="rpe-scale" role="group" aria-label="${html(label)}">${Array.from({ length: 11 }, (_, value) => `<button type="button" data-rpe="${value}" aria-pressed="false">${value}</button>`).join('')}</span>`;
    const rows = players.map((player) => `<div class="quick-row quick-rpe-row" data-player-id="${html(player.id)}"><span class="quick-name">${html(player.display_name)}</span><label class="quick-field rpe-list">RPE<select data-quick-rpe>${rpeOptions()}</select></label>${rpeScale(`RPE de ${player.display_name}`)}${match ? `<label class="quick-field">Minutes<input data-quick-minutes type="number" min="1" max="300" step="1" inputmode="numeric" value="${html(session.duration_minutes ?? '')}"></label>` : ''}</div>`).join('');
    const dialog = openDialog(`<form id="quick-rpe-form" class="quick-form"><h2>RPE du groupe</h2><p class="secure-muted">${html(session.title)}, ${dateText(session.session_date)} · joueurs attendus sans réponse${match ? '' : ` · durée ${session.duration_minutes ? `${session.duration_minutes} min` : 'non renseignée'}`}</p><div class="quick-tools"><span class="rpe-all"><label class="quick-field">Même RPE pour tous<select data-quick-rpe-all>${rpeOptions()}</select></label>${rpeScale('Même RPE pour tous')}</span><span class="secure-muted">(remplit les cases vides)</span></div><div class="quick-list">${rows}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
    one('[data-quick-rpe-all]', dialog).onchange = (event) => {
      // Seules les cases vides, ou déjà remplies par ce même choix, sont modifiées.
      many('[data-quick-rpe]', dialog).forEach((select) => { if (select.value === '' || select.dataset.common) { select.value = event.target.value; select.dataset.common = '1'; } });
      showScales();
    };
    const showScales = () => many('.rpe-scale', dialog).forEach((scale) => {
      const { value } = one('select', scale.parentElement);
      many('button', scale).forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.rpe === value)));
    });
    many('[data-quick-rpe]', dialog).forEach((select) => { select.onchange = () => { delete select.dataset.common; showScales(); }; });
    one('#quick-rpe-form', dialog).addEventListener('click', (event) => {
      const button = event.target.closest('[data-rpe]');
      if (!button) return;
      const select = one('select', button.parentElement.parentElement);
      select.value = select.value === button.dataset.rpe ? '' : button.dataset.rpe;
      select.dispatchEvent(new Event('change'));
    });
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
    if (!admin.portalSchemaReady) return '<div class="secure-title"><div><p class="eyebrow page-label">Comptes</p><h1>Staff, joueurs et parents</h1></div></div><section class="secure-panel"><p class="secure-muted">Disponible après l’exécution du script Supabase « 2026-12-01_espace_joueurs.sql ».</p></section>';
    return `<div class="secure-title"><div><p class="eyebrow page-label">Comptes</p><h1>Staff, joueurs et parents</h1><p class="help-text">Valide les demandes : niveau d’accès pour le staff, fiche joueur pour les joueurs et les parents (un parent peut suivre plusieurs enfants).</p></div></div>${renderStaffPanel()}${renderAccountsPanel()}`;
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
    return `<section class="secure-panel accounts-panel"><div class="secure-title"><div><p class="eyebrow">Staff</p><h2>Comptes staff${pending ? ` <span class="pending-count">${pending} en attente</span>` : ''}</h2></div></div>${intro}${rows ? `<div class="tablewrap"><table class="secure-table accounts-table"><thead><tr><th>Compte</th><th>Statut</th><th>Accès</th><th>État</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="secure-muted">Aucun compte staff créé pour l’instant.</p>'}</section>`;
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
        ? `<button class="btn button-secondary secure-small" data-action="account-view" data-id="${html(account.user_id)}">Voir son espace</button><button class="btn button-secondary secure-small" data-action="account-approve" data-id="${html(account.user_id)}">Modifier</button><button class="btn button-secondary secure-small" data-action="account-reject" data-id="${html(account.user_id)}">Retirer l’accès</button>`
        : `<button class="btn secure-small" data-action="account-approve" data-id="${html(account.user_id)}">Valider</button>${account.status === 'pending' ? `<button class="btn button-secondary secure-small" data-action="account-reject" data-id="${html(account.user_id)}">Refuser</button>` : ''}`;
      const remove = `<button class="btn button-secondary secure-small" data-action="account-password" data-id="${html(account.user_id)}">Mot de passe</button><button class="btn button-secondary secure-small account-delete" data-action="account-delete" data-id="${html(account.user_id)}">Supprimer</button>`;
      return `<tr class="${account.status === 'pending' ? 'account-pending' : ''}"><td><strong>${html(account.full_name || 'Sans nom')}</strong><div class="secure-muted">${html(contactText(account.email))}</div></td><td>${html(roleLabel(account.role))}</td><td class="cell-wrap">${html(account.requested_players || '—')}</td><td>${linked.length ? linked.map((player) => html(shortName(player.display_name))).join(', ') : '<span class="secure-muted">—</span>'}</td><td><span class="account-status status-${html(account.status)}">${ACCOUNT_STATUS[account.status] || account.status}</span></td><td><div class="secure-actions">${actions}${remove}</div></td></tr>`;
    }).join('');
    return `<section class="secure-panel accounts-panel"><div class="secure-title"><div><p class="eyebrow">Demandes et accès</p><h2>Comptes${pending ? ` <span class="pending-count">${pending} en attente</span>` : ''}</h2></div></div>${rows ? `<div class="tablewrap"><table class="secure-table accounts-table"><thead><tr><th>Compte</th><th>Statut</th><th>Joueur(s) indiqué(s)</th><th>Fiche(s) reliée(s)</th><th>État</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="secure-muted">Aucun compte créé pour l’instant.</p>'}</section>`;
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
  function renderAccount() {
    const account = admin.account || {};
    const profile = account.profile || {};
    const name = profile.full_name || '';
    const avatar = name ? initials(name) : (account.email || '?').slice(0, 2).toUpperCase();
    const lastSignIn = account.lastSignIn ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(account.lastSignIn)) : '';
    const form = account.schemaReady
      ? `<form id="account-form" class="account-form"><label class="secure-field">Nom et prénom<input name="full_name" maxlength="80" autocomplete="name" value="${html(name)}" placeholder="Ex. Prénom NOM"></label><label class="secure-field">Statut<select name="role">${ACCOUNT_ROLES.map(([value, label]) => `<option value="${value}" ${value === (profile.role || 'entraineur') ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="secure-field">Adresse e-mail<input type="email" value="${html(contactText(account.email))}" readonly aria-readonly="true"></label><p class="secure-error" id="account-error" role="alert"></p><div class="secure-actions"><button class="btn" type="submit">Enregistrer le profil</button></div></form>`
      : '<p class="secure-muted">Le nom et le statut seront disponibles après l’exécution du script Supabase « 2026-12-01_profils.sql ».</p>';
    return `<div class="secure-title"><div><p class="eyebrow page-label">Mon profil</p><h1>${html(name || 'Profil administrateur')}</h1></div></div><section class="secure-panel account-card"><div class="account-head"><span class="account-avatar">${html(avatar)}</span><div><strong>${html(name || 'Nom non renseigné')}</strong><span class="account-role">${html(account.schemaReady ? roleLabel(profile.role || 'entraineur') : '—')}</span><span class="secure-muted">${html(contactText(account.email))}</span></div><span class="secure-tag account-access">${baseReadOnly ? 'Accès staff · lecture seule' : admin.isOwner ? 'Administrateur principal' : 'Accès administrateur'}</span></div>${form}</section><section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Sécurité</p><h2>Connexion</h2>${lastSignIn ? `<p>Dernière connexion : ${html(lastSignIn)}</p>` : ''}</div></div><div class="secure-actions"><button class="btn button-secondary" type="button" data-action="change-password">Changer le mot de passe</button></div></section>${notifSettings()}${isPortal() ? "" : renderSeasonSettings()}${isPortal() || baseReadOnly ? '' : '<section class="secure-panel"><div class="secure-title"><div><p class="eyebrow">Sauvegarde</p><h2>Sauvegarde complète</h2><p>Télécharge toutes les données de l’équipe dans un fichier Excel (une feuille par tableau) : effectif, séances, présences, wellness, charge, matchs, convocations, blessures, mesures, comptes. À faire une fois par mois et à garder en lieu sûr : il contient des données personnelles de mineurs.</p></div><button class="btn" type="button" data-backup="full">Télécharger la sauvegarde</button></div><div id="auto-backups" class="auto-backups"></div></section><section class="secure-panel" id="error-log" hidden></section></section>'}<section class="secure-panel account-logout"><button class="btn" type="button" data-action="logout">Déconnexion</button></section>`;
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
        : `<p class="eyebrow">Sauvegardes automatiques · chaque dimanche</p>${files.length ? `<ul class="auto-backup-list">${files.map((file) => `<li><span>${html(file.name.replace(/^sauvegarde-|\.json$/g, '').replace(/^(\d{4})-(\d{2})-(\d{2})_?/, '$3/$2/$1 ').replace(/(\d{2})h(\d{2})$/, 'à $1h$2'))}</span><small>${fr((file.metadata?.size || 0) / 1024, 0)} Ko</small><button class="btn button-secondary secure-small" type="button" data-auto-backup="${html(file.name)}">Télécharger</button></li>`).join('')}</ul>` : '<p class="secure-muted">Aucune sauvegarde automatique pour le moment (la première sera faite dimanche).</p>'}<button class="btn button-secondary secure-small" type="button" data-auto-backup-now>Faire une sauvegarde maintenant</button>`;
    }
    const log = one('#error-log');
    if (log) {
      const { data, error } = await client.from('client_errors').select('created_at,message,source,line,page,app_version,user_agent').order('created_at', { ascending: false }).limit(30);
      if (error) { log.hidden = true; return; }
      const device = (agent) => (/iPhone|iPad/.test(agent) ? 'iPhone' : /Android/.test(agent) ? 'Android' : /Mac/.test(agent) ? 'Mac' : /Windows/.test(agent) ? 'Windows' : 'Autre');
      const rows = (data || []).map((row) => `<tr><td>${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(row.created_at))}</td><td class="cell-wrap">${html(row.message)}<div class="secure-muted">${html([row.source?.split('/').pop(), row.line].filter(Boolean).join(' · ligne '))}</div></td><td>${html(device(row.user_agent || ''))}</td><td>${html(row.app_version || '—')}</td></tr>`).join('');
      log.innerHTML = `<div class="secure-title"><div><p class="eyebrow">Fiabilité</p><h2>Journal des erreurs</h2><p>Erreurs rencontrées sur les téléphones (staff, joueurs, parents), gardées 60 jours. Aucune donnée saisie n’y figure.</p></div></div>${rows ? `<div class="tablewrap"><table class="secure-table"><thead><tr><th>Date</th><th>Erreur</th><th>Appareil</th><th>Version</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="watch-ok">✓ Aucune erreur enregistrée.</p>'}`;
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
        sheetFromObjects('Musculation', withNames((admin.strength || []).map((row) => ({ ...row, sets: setsText(row.sets) })))),
        sheetFromObjects('Travail fait', withNames(admin.workDone || [])),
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

  const readQueue = () => { try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]'); } catch { return []; } };
  const writeQueue = (queue) => { try { if (queue.length) localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue)); else localStorage.removeItem(OFFLINE_QUEUE_KEY); } catch { /* stockage plein ou indisponible */ } };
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
      selectedSessionId = latestSession()?.id || '';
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
    const meta = session ? planif?.sessionMeta(session.id) : null;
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
        if (Number(formData.get('planned_rpe')) !== Number(meta?.rpe)) await planif?.savePlanRow(`plan_s_${planif.planKey(session.id)}`, { quality: '', parts: [], ...meta, rpe: Number(formData.get('planned_rpe')) });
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
      if (data.session?.id && !await planif?.savePlanRow(`plan_s_${planif.planKey(data.session.id)}`, { quality: preset?.plan?.quality || '', parts: preset?.plan?.parts || [], sheet: preset?.plan?.sheet, rpe: Number(formData.get('planned_rpe')) })) toast('Séance créée, mais sa charge prévue n’a pas été enregistrée.');
      await markInjuredInSession(data.session?.id);
      notifyPush('session', data.session?.id);
      dialog.close();
      await loadAdmin();
      if (activeTab === 'planning' && planif) planif.planState.date = String(formData.get('session_date'));
      else activeTab = 'home';
      detailSessionId = '';
      profilePlayerId = '';
      renderAdmin();
      const created = admin.sessions.find((item) => item.id === data.session?.id);
      if (created) openQrDialog(created);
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

  // ——— QR code du questionnaire : celui de la séance (tout de suite) et l’affiche permanente du vestiaire ———
  // L’affiche demande la fonction « vestiaire_session » (script 2026-12-22_qr_vestiaire.sql) : sans elle, elle n’est pas proposée.
  const appUrl = () => `${location.origin}${location.pathname}`;
  const sessionUrl = (session) => { const part = (time) => timeText(time).replace(':', ''); return `${appUrl()}?token=s-${session.shared_token}${session.start_time && session.end_time ? `&h=${part(session.start_time)}-${part(session.end_time)}` : ''}`; };
  function printQr(title, text, url) {
    one('#print-report')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="print-report"><div class="qr-poster"><img src="logo.svg" alt=""><h1>${html(title)}</h1><p>${html(text)}</p>${window.SuiviQr.svg(url)}<ol><li><strong>En arrivant</strong> : ta forme du jour</li><li><strong>En partant</strong> : ton effort</li></ol><small>Appareil photo du téléphone, puis touche le lien. Moins de 30 secondes.</small></div></div>`);
    document.body.classList.add('printing-report');
    const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 150);
  }
  async function openQrDialog(session, view = 'session') {
    try { await loadTool('qr'); } catch { toast('QR code indisponible. Vérifie ta connexion.'); return; }
    let code = admin.lockerCode || '';
    // Fonction présente ? Un code inconnu répond « invalid » ; une fonction absente répond par une erreur.
    if (admin.lockerReady === undefined) { try { admin.lockerReady = !(await client.rpc('vestiaire_session', { p_code: code || 'essai' })).error; } catch { admin.lockerReady = undefined; } }
    const usable = session?.shared_token && session.status === 'open';
    const dialog = openDialog('<div class="secure-dialog-content qr-dialog"></div>');
    const box = one('.qr-dialog', dialog);
    const draw = () => {
      const locker = view === 'locker';
      const url = locker ? (code ? `${appUrl()}?token=v-${code}` : '') : usable ? sessionUrl(session) : '';
      const title = locker ? 'Affiche du vestiaire' : session?.title || 'Questionnaire';
      const text = locker ? 'Toujours le même QR code : il ouvre la séance du jour.' : `${dateText(session.session_date)}. Valable pour cette séance seulement.`;
      const tabs = admin.lockerReady && session ? `<div class="qr-tabs" role="group" aria-label="QR code affiché"><button type="button" class="btn secure-small ${locker ? 'button-secondary' : ''}" aria-pressed="${!locker}" data-qr="session">Cette séance</button><button type="button" class="btn secure-small ${locker ? '' : 'button-secondary'}" aria-pressed="${locker}" data-qr="locker">Affiche permanente</button></div>` : '';
      const empty = locker ? `<p>Une seule affiche à imprimer pour toute la saison. ${readOnly ? 'Seul un administrateur peut la créer.' : ''}</p>${readOnly ? '' : '<button type="button" class="btn" data-qr="create">Créer l’affiche</button>'}` : '<p>Cette séance est clôturée : son questionnaire n’accepte plus de réponse.</p>';
      box.innerHTML = `<h2>${html(title)}</h2>${tabs}${url ? `<p>${html(text)}</p><div class="qr-box">${window.SuiviQr.svg(url)}</div><p class="qr-steps"><strong>En arrivant</strong> : wellness. <strong>En partant</strong> : effort (RPE).</p><div class="invite-row"><strong>Lien</strong><input id="shared-invite-url" readonly aria-label="Lien du questionnaire" value="${html(url)}"><button id="copy-shared-link" type="button">Copier</button></div>` : empty}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${url && locker && !readOnly ? '<button class="btn button-secondary" type="button" data-qr="renew">Changer le code</button>' : ''}${url ? '<button class="btn button-secondary" type="button" data-qr="print">Imprimer</button>' : ''}<button class="btn" type="button" data-action="close-dialog">Fermer</button></div>`;
    };
    const create = async () => {
      const next = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      const { error } = await client.from('app_settings').upsert({ key: 'qr_vestiaire', value: { code: next }, updated_at: new Date().toISOString() });
      if (error) { one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie ta connexion et réessaie.'; return; }
      code = next;
      admin.lockerCode = next;
      draw();
    };
    box.addEventListener('click', async (event) => {
      if (event.target.id === 'copy-shared-link') { try { await navigator.clipboard.writeText(one('#shared-invite-url', box).value); event.target.textContent = 'Copié'; } catch { one('#shared-invite-url', box).select(); } return; }
      const action = event.target.closest('[data-qr]')?.dataset.qr;
      if (!action) return;
      if (action === 'session' || action === 'locker') { view = action; draw(); }
      else if (action === 'create') { event.target.disabled = true; await create(); if (event.target.isConnected) event.target.disabled = false; }
      else if (action === 'renew') { event.target.textContent = 'Confirmer : l’ancienne affiche ne marchera plus'; event.target.dataset.qr = 'renew-yes'; }
      else if (action === 'renew-yes') await create();
      else if (action === 'print') { const url = one('#shared-invite-url', box).value; printQr(view === 'locker' ? 'Ta forme en 30 secondes' : session.title, view === 'locker' ? 'Scanne ce QR code à chaque entraînement.' : dateText(session.session_date), url); }
    });
    draw();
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

  // ——— Droits des familles : copie complète et effacement d’un joueur ———
  const EXPORT_LABELS = {
    date: 'Date', seance: 'Séance', match: 'Match', status: 'Statut', absence_reason: 'Motif d’absence', minutes_played: 'Minutes jouées', source: 'Origine', updated_at: 'Modifié le', created_at: 'Créé le', submitted_at: 'Envoyé le',
    rpe: 'Effort ressenti (RPE)', duration_minutes: 'Durée (min)', training_load: 'Charge', note: 'Note', notes: 'Notes', measured_on: 'Date de mesure', weight_kg: 'Poids (kg)', height_cm: 'Taille (cm)', sitting_height_cm: 'Taille assise (cm)', vma: 'VMA', vmi: 'VMI',
    test_key: 'Test', value: 'Valeur', text_value: 'Remarque', injury_date: 'Date de blessure', injury_type: 'Type', body_area: 'Zone', context: 'Contexte', mechanism: 'Mécanisme', severity: 'Gravité', expected_return: 'Retour prévu', progressive_from: 'Reprise progressive', return_date: 'Date de retour', reported_by: 'Déclarée par',
    position: 'Poste', slot: 'Place sur le terrain', periods: 'Périodes jouées', minutes: 'Minutes', goals: 'Buts', assists: 'Passes décisives', yellow_cards: 'Cartons jaunes', red_cards: 'Cartons rouges', observation: 'Observation', video_stats: 'Statistiques vidéo', seen_at: 'Vu le', comment: 'Commentaire',
    performed_on: 'Date', exercise: 'Exercice', sets: 'Séries', item_key: 'Travail', done_at: 'Fait le', changed_at: 'Date', changed_by_name: 'Par', role: 'Rôle', kind: 'Type', summary: 'Changement',
  };
  const EXPORT_TABLES = [
    ['Présences', 'session_attendance'], ['Wellness', 'wellness_responses'], ['Charge', 'workload_responses'], ['Mesures', 'player_measurements'], ['Tests', 'player_tests'], ['Blessures', 'player_injuries'],
    ['Matchs', 'match_players'], ['Convocations', 'match_convocations'], ['Disponibilités', 'match_availability'], ['Musculation', 'player_strength'], ['Travail fait', 'player_work_done'], ['Historique', 'player_change_log'], ['Photo', 'player_photos'],
  ];
  // Lu directement en base : toutes les saisons, y compris un joueur archivé.
  async function exportPlayerData(player, button) {
    if (!window.SuiviExcel) { toast('Module Excel indisponible : recharge la page.'); return; }
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Préparation…';
    try {
      const [sessionList, matchList, ...tables] = await Promise.all([
        client.from('sessions').select('id, title, session_date, form_snapshot, workload_snapshot'),
        client.from('matches').select('id, team, opponent, match_date'),
        ...EXPORT_TABLES.map(([, table]) => client.from(table).select('*').eq('player_id', player.id)),
      ]);
      if ([sessionList, matchList, ...tables].some((result) => result.error)) throw new Error('lecture');
      const sessions = new Map(sessionList.data.map((row) => [row.id, row]));
      const matches = new Map(matchList.data.map((row) => [row.id, row]));
      const line = (row, table) => {
        const session = sessions.get(row.session_id);
        const match = matches.get(row.match_id);
        const out = {};
        const prompts = new Map((table === 'wellness_responses' ? session?.form_snapshot : table === 'workload_responses' ? session?.workload_snapshot : [])?.map((question) => [String(question.id), question.prompt]) || []);
        if (row.session_id) { out[EXPORT_LABELS.date] = session?.session_date || ''; out[EXPORT_LABELS.seance] = session?.title || ''; }
        if (row.match_id) { out[EXPORT_LABELS.date] = match?.match_date || ''; out[EXPORT_LABELS.match] = match ? `${match.team} · ${match.opponent || ''}` : ''; }
        Object.entries(row).forEach(([key, value]) => {
          if (key === 'id' || /_(id|by)$/.test(key) && key !== 'reported_by') return;
          if (key === 'answers') Object.entries(value || {}).forEach(([id, answer]) => { out[prompts.get(id) || 'Autre réponse'] = answer; });
          else if (key === 'sets') out[EXPORT_LABELS.sets] = Array.isArray(value) ? setsText(value) : '';
          else if (key === 'test_key') out[EXPORT_LABELS.test_key] = testInfo()[value]?.label || value;
          else out[EXPORT_LABELS[key] || key] = value;
        });
        return out;
      };
      const rows = tables.map((result) => (result.data || []).filter((row) => row.player_id === player.id));
      const photo = rows[EXPORT_TABLES.findIndex(([, table]) => table === 'player_photos')][0]?.image || '';
      const accounts = (admin.accountLinks || []).filter((link) => link.player_id === player.id).map((link) => (admin.accounts || []).find((account) => account.user_id === link.user_id)).filter(Boolean);
      const { buildXlsx, sheetFromObjects } = window.SuiviExcel;
      const identity = [['Nom et prénom', player.display_name], ['Date de naissance', player.birth_date || ''], ['Poste', player.position || ''], ...Object.entries(player.profile || {}).map(([key, value]) => [{ foot: 'Pied fort', second_position: 'Second poste', previous_club: 'Club précédent', playing_since: 'Joue depuis' }[key] || key, value]),
        ...accounts.map((account) => ['Compte relié', `${account.full_name || ''} · ${roleLabel(account.role)} · ${contactText(account.email)}`]), ['Photo', photo ? 'Oui, dans un fichier séparé' : 'Non'], ['Copie faite le', dateText(todayKey())]];
      const sheets = [{ name: 'Fiche', headers: ['Information', 'Valeur'], rows: identity },
        ...EXPORT_TABLES.flatMap(([name, table], index) => (table === 'player_photos' || !rows[index].length ? [] : [sheetFromObjects(name, rows[index].map((row) => line(row, table)))]))];
      const file = `donnees-${player.display_name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${todayKey()}`;
      const save = (href, name) => { const link = document.createElement('a'); link.href = href; link.download = name; document.body.append(link); link.click(); link.remove(); };
      const url = URL.createObjectURL(new Blob([buildXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      save(url, `${file}.xlsx`);
      if (/^data:image\/jpeg;base64,/.test(photo)) save(photo, `${file}.jpg`);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('Copie téléchargée. Remets-la seulement au joueur ou à son parent.');
    } catch {
      toast('Export impossible. Vérifie ta connexion et réessaie.');
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  function openErasePlayerDialog(player) {
    const linked = (admin.accountLinks || []).filter((link) => link.player_id === player.id).map((link) => (admin.accounts || []).find((account) => account.user_id === link.user_id)?.full_name).filter(Boolean);
    const dialog = openDialog(`<form id="player-erase-form"><h2>Effacer ce joueur ?</h2><p><strong>${html(player.display_name)}</strong> et toutes ses données disparaissent : réponses, présences, blessures, mesures, tests, photo, matchs et historique, pour toutes les saisons.</p><p><strong>C’est définitif.</strong> Si le joueur quitte seulement le groupe, choisis plutôt « Archiver ».</p><p class="secure-muted">Les sauvegardes automatiques le gardent encore 8 semaines environ.${linked.length ? ` Compte relié à supprimer ensuite dans « Comptes » : ${html(linked.join(', '))}.` : ''} Pense aussi à son nom dans les compositions enregistrées et les notes.</p><label class="secure-field">Pour confirmer, écris son nom : ${html(player.display_name)}<input name="confirm" autocomplete="off" required></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit" disabled>Effacer définitivement</button></div></form>`);
    const form = one('#player-erase-form', dialog);
    const submit = one('button[type="submit"]', form);
    const same = () => form.elements.confirm.value.trim().toLowerCase() === player.display_name.trim().toLowerCase();
    form.elements.confirm.oninput = () => { submit.disabled = !same(); };
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!same()) return;
      submit.disabled = true;
      const { error } = await client.rpc('admin_delete_player', { p_player_id: player.id, p_name: form.elements.confirm.value });
      if (error) {
        submit.disabled = false;
        one('#dialog-error', dialog).textContent = rpcMessage(error, { forbidden: 'Réservé aux administrateurs.', player_not_found: 'Ce joueur est déjà effacé.', name_mismatch: 'Le nom ne correspond pas.' }, 'Effacement impossible. Réessaie.');
        return;
      }
      dialog.close();
      profilePlayerId = '';
      await loadAdmin();
      renderAdmin();
      toast('Joueur effacé définitivement.');
    };
  }

  function openPlayerDialog(player) {
    const editing = !!player;
    const dialog = openDialog(`<form id="player-edit-form"><h2>${editing ? 'Modifier la fiche joueur' : 'Ajouter un joueur U14'}</h2><label class="secure-field">Nom et prénom<input name="display_name" required maxlength="80" value="${html(player?.display_name || '')}"></label><label class="secure-field">Poste<input name="position" maxlength="40" value="${html(player?.position || '')}" placeholder="Ex. Milieu"></label>${admin.growthReady ? `<label class="secure-field">Date de naissance <span class="secure-muted">(sert à estimer le pic de croissance ; visible du staff uniquement)</span><input name="birth_date" type="date" min="2005-01-01" max="${todayKey()}" value="${html(player?.birth_date || '')}"></label>` : ''}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div>${editing ? `<div class="player-data"><h3>Données du joueur</h3><p class="secure-muted">Pour répondre à une famille qui demande une copie ou l’effacement.</p><div class="secure-actions"><button class="btn button-secondary" type="button" data-player-export>Exporter ses données</button><button class="btn button-secondary is-danger" type="button" data-player-erase>Effacer ce joueur</button></div></div>` : ''}</form>`);
    if (editing) {
      one('[data-player-export]', dialog).onclick = (event) => exportPlayerData(player, event.currentTarget);
      one('[data-player-erase]', dialog).onclick = () => { dialog.close(); openErasePlayerDialog(player); };
    }
    one('#player-edit-form', dialog).onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const values = { display_name: form.elements.display_name.value.trim(), position: form.elements.position.value.trim() };
      if (admin.growthReady) values.birth_date = form.elements.birth_date.value || null;
      const result = editing
        ? await client.from('players').update(values).eq('id', player.id)
        : await client.from('players').insert(values);
      if (result.error) {
        one('#dialog-error', dialog).textContent = 'Enregistrement impossible. Vérifie le nom.';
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
    else if (action === 'month-sessions') { if (planif) planif.openMonthDialog(); else toast('Page indisponible. Vérifie ta connexion.'); }
    else if (action === 'session-sheet') planif?.openSessionSheet(button.dataset.id);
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
    else if (action === 'account-view') {
      try { sessionStorage.setItem(VIEW_KEY, id); } catch { toast('Impossible sur ce navigateur (stockage bloqué).'); return; }
      location.reload();
    }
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
    else if (action === 'club-logo') { const match = admin.matches.find((item) => item.id === id); if (match) openClubLogoDialog(match.opponent); }
    else if (action === 'delete-match') { const match = admin.matches.find((item) => item.id === id); if (match) openDeleteMatchDialog(match); }
    else if (action === 'view-match') { activeTab = 'matches'; matchDetailId = id; profilePlayerId = ''; detailSessionId = ''; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'pick-slot' || action === 'remove-sub') {
      const match = admin.matches.find((item) => item.id === matchDetailId);
      if (match && action === 'pick-slot') openSlotPicker(match, Number(button.dataset.slot));
      else if (match) await removeSubstitution(match, Number(button.dataset.minute), button.dataset.out, button.dataset.in);
    }
    else if (action === 'edit-convocation') { const target = admin.matches.find((item) => item.id === id); if (target) openConvocationDialog(target); }
    else if (action === 'match-part') { matchPart = { id: matchDetailId, key: button.getAttribute('aria-expanded') === 'true' ? '' : button.dataset.key }; renderAdmin(); }
    // Lignes de la feuille de match : ouvertes sur place, sans re-rendre la page (la saisie en cours est gardée).
    else if (action === 'sheet-row') {
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', open);
      one('.ms-rest', button.closest('.ms-row')).hidden = !open;
      sheetView.players[open ? 'add' : 'delete'](id);
    }
    else if (action === 'sheet-out') {
      sheetView.out = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', sheetView.out);
      one('[data-sheet-group="out"]').hidden = !sheetView.out;
    }
    else if (action === 'matches-tab') { matchesTab = button.dataset.key; renderAdmin(); }
    else if (action === 'matches-all') { matchesAll = !matchesAll; renderAdmin(); }
    else if (action === 'sessions-all') { sessionsAll = !sessionsAll; if (!sessionsAll) sessionFilters.q = ''; renderAdmin(); }
    else if (action === 'open-growth') { profilePlayerId = ''; goTab('players'); one('.phv-panel')?.scrollIntoView({ block: 'start' }); }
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
    else if (action === 'push-reminder') await sendPushReminder(admin.sessions.find((item) => item.id === id), button);
    else if (action === 'open-reminders') { remindersId = id; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'view-session') { remindersId = ''; profilePlayerId = ''; selectedSessionId = id; detailSessionId = id; activeTab = 'sessions'; renderAdmin(); window.scrollTo(0, 0); }
    else if (action === 'show-link') {
      const target = admin.sessions.find((item) => item.id === id);
      if (target) openQrDialog(target);
    }
    else if (action === 'back-sessions') { remindersId = ''; activeTab = 'sessions'; detailSessionId = ''; renderAdmin(); }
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

  const DOCUMENT_TYPES = 'application/pdf,image/jpeg,image/png,image/webp,image/heic,text/plain,.doc,.docx,.xls,.xlsx,.pptx';
  const slug = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9.]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 80) || 'document';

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

  // ——— Programme montré aux joueurs, travail à la maison et charges de musculation ———
  // Après « 2026-12-22_travail_joueurs.sql ». Sans ce script, rien ne s’affiche (admin.workReady reste faux).
