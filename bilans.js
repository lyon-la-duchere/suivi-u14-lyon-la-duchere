// Bilans : semaine de l’équipe, et bilan d’un joueur (fin de saison, mois ou période au choix) à enregistrer en PDF.
// Chargé à la demande par secure-app.js (loadTool). Utilise les fonctions communes de secure-app.js et de staff.js ;
// côté familles, seul openPortalReport sert (sans temps de jeu, sans blessures, sans texte du staff).
window.SuiviBilans = (() => {
  const count = (value, word, many = `${word}s`) => `${value} ${value > 1 ? many : word}`;
  const upper = (text) => text.replace(/^./, (letter) => letter.toUpperCase());
  const long = (key) => dateText(key).replace(/^1 /, '1er ');
  const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
  const between = (date, range) => !!date && String(date).slice(0, 10) >= range.start && String(date).slice(0, 10) <= range.end;

  // ——— Période ———
  const monthRange = (month) => ({ start: `${month}-01`, end: shiftDays(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1, 12).toLocaleDateString('sv-SE'), -1) });
  const isWholeMonth = (range) => range.start.endsWith('-01') && range.end === monthRange(range.start.slice(0, 7)).end;
  function seasonRange() {
    const today = todayKey();
    const season = activeSeason();
    const start = season?.starts_on && season.starts_on <= today ? season.starts_on : `${Number(today.slice(0, 4)) - (today.slice(5, 7) < '08' ? 1 : 0)}-08-01`;
    return { start, end: season?.ends_on && season.ends_on < today ? season.ends_on : today, label: season?.label || '' };
  }
  function titleOf(kind, range) {
    if (kind === 'saison') return `Bilan de fin de saison${range.label ? ` ${range.label}` : ''}`;
    if (isWholeMonth(range)) return `Bilan mensuel · ${upper(new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${range.start.slice(0, 7)}-15T12:00:00`)))}`;
    if (range.start === range.end) return `Bilan du ${long(range.start)}`;
    return `Bilan du ${range.start.slice(0, 4) === range.end.slice(0, 4) ? long(range.start).replace(/ \d{4}$/, '') : long(range.start)} au ${long(range.end)}`;
  }

  // ——— Parties du bilan ———
  // [clé, nom, réservé au staff]. Les familles n’ont ni temps de jeu ni blessures dans le bilan qu’elles créent elles-mêmes.
  const PARTS = [['mot', 'Mot du coach', true], ['presences', 'Présences'], ['temps', 'Temps de jeu', true], ['matchs', 'Liste des matchs'], ['croissance', 'Croissance'], ['progres', 'Progrès aux tests'], ['forme', 'Forme et charge'], ['blessures', 'Blessures', true], ['entretien', 'Cadre pour l’entretien', true]];
  const DEFAULT_PARTS = { saison: ['mot', 'presences', 'temps', 'croissance', 'progres', 'forme', 'entretien'], mois: ['mot', 'presences', 'matchs', 'forme', 'blessures'], periode: ['mot', 'presences', 'matchs', 'forme', 'blessures'] };
  const WORDS = { saison: [['strengths', 'Points forts', 300, 'Ex. Première touche, état d’esprit'], ['work', 'À travailler', 300, 'Ex. Pied faible, prise d’information'], ['goals', 'Objectif pour la saison prochaine', 300, 'Ex. Gagner en vitesse sur 10 m'], ['word', 'Mot du coach', 900, 'Quelques phrases pour le joueur et sa famille']], mois: [['word', 'Mot du coach', 900, 'Ex. Très bon mois, bel investissement à l’entraînement']] };
  WORDS.periode = WORDS.mois;

  // ——— Données d’un joueur sur la période ———
  function reportData(player, kind, range) {
    const today = todayKey();
    const sessionById = new Map(admin.sessions.map((session) => [session.id, session]));
    const dateOf = (row) => sessionById.get(row.session_id)?.session_date;
    const attendance = admin.attendance.filter((row) => row.player_id === player.id && between(dateOf(row), range) && dateOf(row) <= today && !isMatch(sessionById.get(row.session_id)) && countsInTotal(row.status));
    const presence = (rows) => ({ total: rows.length, present: rows.filter((row) => isPresentStatus(row.status)).length, absent: rows.filter((row) => row.status === 'absent').length, injured: rows.filter((row) => row.status === 'injured').length, u15: rows.filter((row) => /^called_u15/.test(row.status)).length });
    const months = [...new Set(attendance.map((row) => dateOf(row).slice(0, 7)))].sort().map((month) => ({ month, ...presence(attendance.filter((row) => dateOf(row).startsWith(month))) }));

    const matchById = new Map((admin.matches || []).map((match) => [match.id, match]));
    const games = (admin.matchPlayers || []).filter((row) => row.player_id === player.id && between(matchById.get(row.match_id)?.match_date, range))
      .filter((row) => row.status === 'Titulaire' || rowPlayed(row)).map((row) => ({ row, match: matchById.get(row.match_id) })).sort((a, b) => a.match.match_date.localeCompare(b.match.match_date));
    const sum = (rows, key) => rows.reduce((total, { row }) => total + (Number(row[key]) || 0), 0);
    const teams = [...new Set(games.map(({ match }) => match.team))].map((team) => { const rows = games.filter(({ match }) => match.team === team); return { team, played: rows.length, starts: rows.filter(({ row }) => row.status === 'Titulaire').length, minutes: sum(rows, 'minutes'), goals: sum(rows, 'goals'), assists: sum(rows, 'assists') }; }).sort((a, b) => b.played - a.played);
    // Temps possible : durée des matchs U14R1 et amicaux joués par l’équipe sur la période.
    const playedIds = new Set((admin.matchPlayers || []).filter(rowPlayed).map((row) => row.match_id));
    const possible = isPortal() ? 0 : (admin.matches || []).filter((match) => ['U14R1', 'Amical'].includes(match.team) && playedIds.has(match.id) && between(match.match_date, range)).reduce((total, match) => total + (Number(match.duration_minutes) || 80), 0);
    const ownMinutes = teams.filter(({ team }) => ['U14R1', 'Amical'].includes(team)).reduce((total, team) => total + team.minutes, 0);

    const scores = (span) => admin.responses.filter((row) => row.player_id === player.id && between(dateOf(row), span)).map((row) => wellnessScore(sessionById.get(row.session_id), row)).filter((value) => value !== null);
    const loads = admin.workloadResponses.filter((row) => row.player_id === player.id && between(dateOf(row), range));
    const weeks = new Map();
    loads.forEach((row) => { const monday = mondayOf(dateOf(row)); weeks.set(monday, (weeks.get(monday) || 0) + (Number(row.training_load) || 0)); });
    const previous = isWholeMonth(range) ? monthRange(shiftDays(range.start, -1).slice(0, 7)) : { start: shiftDays(range.start, -(dayDiff(range.start, range.end) + 1)), end: shiftDays(range.start, -1) };

    // Croissance : première et dernière mesure de la période (une mesure faite jusqu’à 2 mois avant sert de départ).
    const measures = measurementsFor(player.id).filter((row) => row.measured_on >= shiftDays(range.start, -60) && row.measured_on <= range.end);
    const evolution = (key) => { const list = measures.filter((row) => Number(row[key]) > 0).map((row) => ({ date: row.measured_on, value: Number(row[key]) })); return list.length ? { list, first: list[0], last: list.at(-1), delta: list.at(-1).value - list[0].value } : null; };
    const tests = testCatalog(testSettings()).flatMap(([, items]) => items).map(([key, label, unit]) => {
      const history = testHistory(player.id, key).filter((item) => item.date >= shiftDays(range.start, -30) && item.date <= range.end);
      if (!history.length) return null;
      const lower = !!testInfo()[key]?.lower;
      const first = history[0];
      const last = history.at(-1);
      const delta = last.value - first.value;
      return { key, label, unit, first, last, delta, state: history.length < 2 ? 'first' : Math.abs(delta) < Math.abs(first.value) * 0.01 ? 'stable' : (delta < 0) === lower ? 'better' : 'lower' };
    }).filter(Boolean);
    return {
      attendance: presence(attendance), months, games, teams, possible, ownMinutes, minutes: sum(games, 'minutes'), goals: sum(games, 'goals'), assists: sum(games, 'assists'),
      wellness: scores(range), before: kind === 'saison' ? [] : scores(previous), rpe: loads.map((row) => Number(row.rpe)).filter(Number.isFinite), load: [...weeks.values()].reduce((a, b) => a + b, 0), weeks: [...weeks].sort((a, b) => a[0].localeCompare(b[0])),
      height: evolution('height_cm'), weight: evolution('weight_kg'), growth: isPortal() || !admin.growthReady ? null : playerGrowth(player).status, tests,
      injuries: (admin.injuries || []).filter((injury) => injury.player_id === player.id && injury.injury_date <= range.end && (!injury.return_date || injury.return_date >= range.start)),
    };
  }

  // ——— Mise en page ———
  const tile = (label, value, sub = '') => `<div class="rp-tile"><span>${label}</span><strong>${value}</strong>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const section = (title, body, extra = '') => `<section class="rp-part ${extra}"><h3>${title}</h3>${body}</section>`;
  const none = (text) => `<p class="rp-muted">${text}</p>`;
  const plus = (value, digits = 1) => `${value > 0 ? '+' : ''}${fr(value, digits)}`;
  // Courbe de taille : un point par mesure, première et dernière valeurs écrites.
  function heightCurve(list) {
    if (list.length < 3) return '';
    const [W, H] = [320, 110];
    const low = Math.min(...list.map((item) => item.value));
    const span = Math.max(...list.map((item) => item.value)) - low || 1;
    const days = dayDiff(list[0].date, list.at(-1).date) || 1;
    const x = (item) => 24 + dayDiff(list[0].date, item.date) / days * (W - 48);
    const y = (item) => 82 - (item.value - low) / span * 54;
    return `<svg class="rp-curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution de la taille"><path class="rp-axis" d="M16 92H${W - 16}"/><path class="rp-line" d="M${list.map((item) => `${x(item).toFixed(1)} ${y(item).toFixed(1)}`).join('L')}"/>${list.map((item, index) => { const end = index === 0 || index === list.length - 1; return `<circle cx="${x(item).toFixed(1)}" cy="${y(item).toFixed(1)}" r="4"/>${end ? `<text x="${x(item).toFixed(1)}" y="${(y(item) - 10).toFixed(1)}" text-anchor="${index ? 'end' : 'start'}">${fr(item.value, 0)} cm</text><text class="is-date" x="${x(item).toFixed(1)}" y="106" text-anchor="${index ? 'end' : 'start'}">${shortDate(item.date)}</text>` : ''}`; }).join('')}</svg>`;
  }
  const GROWTH_TEXT = { pre: 'Sa grande poussée de croissance est encore à venir.', peak: 'Il est dans sa période de forte croissance : la coordination et la vitesse peuvent baisser quelque temps, c’est normal.', post: 'Le plus fort de sa poussée de croissance est passé.' };

  function renderReport(player, kind, range, parts, words = {}) {
    const has = (key) => parts.includes(key) && !(isPortal() && PARTS.find(([part]) => part === key)[2]);
    const data = reportData(player, kind, range);
    const season = kind === 'saison';
    const { attendance } = data;
    const rate = attendance.total ? Math.round(attendance.present / attendance.total * 100) : null;
    const photo = isPortal() ? '' : photoCache.get(player.id);
    const image = photo && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) ? `<img class="rp-photo" src="${photo}" alt="">` : '';
    const age = player.birth_date ? Math.floor(ageOn(player.birth_date, range.end)) : null;
    const facts = [player.position && html(player.position), age ? `${age} ans` : '', season ? `du ${long(range.start)} au ${long(range.end)}` : ''].filter(Boolean).join(' · ');
    const text = (key) => String(words[key] || '').trim();
    const block = (title, value, extra = '') => (value ? `<div class="rp-say ${extra}"><h4>${title}</h4><p>${html(value)}</p></div>` : '');

    const brief = season ? `<div class="rp-tiles rp-brief">${tile('Présence', rate === null ? '—' : `${rate} %`, attendance.total ? `${attendance.present} séances sur ${attendance.total}` : '')}${tile('Matchs joués', data.games.length, data.teams.length > 1 ? data.teams.map((team) => `${team.played} ${html(team.team)}`).join(' · ') : '')}${has('temps') ? tile('Temps de jeu', `${fr(data.minutes, 0)} min`, data.possible ? `${Math.round(data.ownMinutes / data.possible * 100)} % du temps possible` : '') : ''}${tile('Buts · passes', `${data.goals} · ${data.assists}`)}</div>` : '';
    const says = has('mot') ? `${block('Mot du coach', text('word'), 'is-word')}${season && (text('strengths') || text('work') || text('goals')) ? `<div class="rp-says">${block('Points forts', text('strengths'))}${block('À travailler', text('work'))}${block('Objectif pour la saison prochaine', text('goals'))}</div>` : ''}` : '';
    const pages = [];
    if (has('presences')) {
      const bars = season && data.months.length > 1 ? `<div class="rp-months">${data.months.map((month) => { const value = Math.round(month.present / month.total * 100); return `<div><span>${upper(new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(new Date(`${month.month}-15T12:00:00`)))}</span><i><b style="width:${value}%"></b></i><strong>${value} %</strong><small>${month.present} / ${month.total}</small></div>`; }).join('')}</div>` : '';
      const tiles = season ? '' : tile('Présence', rate === null ? '—' : `${rate} %`, `${attendance.present} séances sur ${attendance.total}`);
      pages.push(section('Présences aux entraînements', `${attendance.total ? `<div class="rp-tiles">${tiles}${tile('Absences', attendance.absent)}${tile('Blessé', attendance.injured)}${tile('Avec les U15', attendance.u15)}</div>${bars}` : none('Aucune séance sur la période.')}`));
    }
    if (has('temps')) {
      pages.push(section('Temps de jeu', data.games.length
        ? `<table class="rp-table"><thead><tr><th>Équipe</th><th>Matchs</th><th>Titulaire</th><th>Minutes</th><th>Par match</th><th>Buts</th><th>Passes</th></tr></thead><tbody>${data.teams.map((team) => `<tr><td>${html(team.team === 'Amical' ? 'Matchs amicaux' : team.team)}</td><td>${team.played}</td><td>${team.starts}</td><td>${fr(team.minutes, 0)}</td><td>${fr(team.minutes / team.played, 0)}</td><td>${team.goals}</td><td>${team.assists}</td></tr>`).join('')}${data.teams.length > 1 ? `<tr class="is-total"><td>Total</td><td>${data.games.length}</td><td>${data.teams.reduce((sum, team) => sum + team.starts, 0)}</td><td>${fr(data.minutes, 0)}</td><td>${fr(data.minutes / data.games.length, 0)}</td><td>${data.goals}</td><td>${data.assists}</td></tr>` : ''}</tbody></table>`
        : none('Aucun match joué sur la période.')));
    }
    if (has('matchs')) {
      pages.push(section('Matchs', data.games.length
        ? `${season ? '' : `<div class="rp-tiles">${tile('Matchs joués', data.games.length)}${tile('Buts', data.goals)}${tile('Passes décisives', data.assists)}</div>`}<table class="rp-table"><thead><tr><th>Date</th><th>Match</th><th>Statut</th><th>Buts</th><th>Passes</th></tr></thead><tbody>${data.games.map(({ row, match }) => `<tr><td>${shortDate(match.match_date)}</td><td>${html(match.team)} · ${html(matchTitle(match))}${matchResult(match) ? ` (${scoreText(match)})` : ''}</td><td>${html(row.status)}</td><td>${Number(row.goals) || 0}</td><td>${Number(row.assists) || 0}</td></tr>`).join('')}</tbody></table>`
        : none('Aucun match joué sur la période.'), data.games.length > 14 ? 'can-break' : ''));
    }
    if (has('croissance')) {
      const line = (label, item, unit, digits) => (item ? tile(label, `${fr(item.last.value, digits)} ${unit}`, item.list.length > 1 ? `${plus(item.delta)} ${unit} depuis le ${shortDate(item.first.date)}` : `mesuré le ${shortDate(item.last.date)}`) : '');
      const comment = data.growth?.phase ? `<p>${data.growth.fast && data.growth.phase !== 'peak' ? 'Il grandit vite en ce moment : la coordination peut baisser quelque temps, c’est normal.' : GROWTH_TEXT[data.growth.phase]} <span class="rp-muted">Estimation, à 6 mois près.</span></p>` : '';
      pages.push(section('Croissance', data.height || data.weight ? `<div class="rp-duo"><div><div class="rp-tiles is-two">${line('Taille', data.height, 'cm', 0)}${line('Poids', data.weight, 'kg', 1)}</div>${comment}</div>${data.height ? heightCurve(data.height.list) : ''}</div>` : none('Aucune mesure sur la période.')));
    }
    if (has('progres')) {
      const STATES = { better: ['▲ En progrès', 'is-better'], stable: ['= Stable', ''], lower: ['▼ En baisse', 'is-lower'], first: ['1re mesure', ''] };
      pages.push(section('Progrès aux tests', data.tests.length
        ? `<table class="rp-table"><thead><tr><th>Test</th><th>Début</th><th>Fin</th><th>Écart</th><th></th></tr></thead><tbody>${data.tests.map((test) => `<tr><td>${html(test.label)}${test.unit ? ` <small>(${html(test.unit)})</small>` : ''}</td><td>${test.state === 'first' ? '—' : `${tv(test.first.value)} <small>${shortDate(test.first.date)}</small>`}</td><td><strong>${tv(test.last.value)}</strong> <small>${shortDate(test.last.date)}</small></td><td>${test.state === 'first' ? '—' : `${test.delta > 0 ? '+' : ''}${tv(test.delta)}`}</td><td class="rp-state ${STATES[test.state][1]}">${STATES[test.state][0]}</td></tr>`).join('')}</tbody></table>${data.tests.some((test) => test.state === 'lower') ? '<p class="rp-muted">Pendant la croissance, un résultat peut baisser quelque temps : c’est normal. Le joueur est comparé à lui-même, jamais aux autres.</p>' : '<p class="rp-muted">Le joueur est comparé à lui-même, jamais aux autres.</p>'}`
        : none('Aucun test sur la période.'), data.tests.length > 14 ? 'can-break' : ''));
    }
    if (has('forme')) {
      const score = mean(data.wellness);
      const before = mean(data.before);
      const trend = score !== null && before !== null ? `${score >= before ? '▲' : '▼'} ${fr(Math.abs(score - before), 0)} pts sur ${isWholeMonth(range) ? 'le mois' : 'la période'} d’avant` : count(data.wellness.length, 'réponse');
      const top = Math.max(1, ...data.weeks.map(([, value]) => value));
      const bars = !season && data.weeks.length ? `<div class="rp-months is-load">${data.weeks.map(([monday, value]) => `<div><span>Sem. du ${shortDate(monday)}</span><i><b style="width:${Math.round(value / top * 100)}%"></b></i><strong>${fr(value, 0)} UA</strong></div>`).join('')}</div>` : '';
      pages.push(section('Forme et charge', data.wellness.length || data.rpe.length ? `<div class="rp-tiles">${tile('Forme ressentie', score === null ? '—' : `${fr(score, 0)} %`, score === null ? '' : trend)}${tile('Effort moyen', data.rpe.length ? `${fr(mean(data.rpe), 1)} / 10` : '—', data.rpe.length ? count(data.rpe.length, 'séance notée', 'séances notées') : '')}${tile('Charge par semaine', data.weeks.length ? `${fr(data.load / data.weeks.length, 0)} UA` : '—', 'effort × durée')}</div>${bars}` : none('Aucun questionnaire rempli sur la période.')));
    }
    if (has('blessures') && data.injuries.length) pages.push(section('Blessures', `<ul class="rp-list">${data.injuries.map((injury) => `<li>${dateText(injury.injury_date)} · ${html(injuryLabel(injury))} · ${INJURY_STATUS[injuryStatus(injury)][0]}${injury.return_date ? ` (retour le ${dateText(injury.return_date)})` : ''}</li>`).join('')}</ul>`));
    if (has('entretien')) pages.push(section('Notes de l’entretien', `<div class="rp-notes">${['Ce que dit le joueur', 'Ce que dit la famille', 'Ce qu’on décide ensemble'].map((title) => `<div><h4>${title}</h4></div>`).join('')}</div>`));
    return `<article class="rp-sheet"><header class="rp-head"><img class="rp-logo" src="logo.svg" alt=""><div><p>Lyon-La Duchère · U14</p><h1>${html(player.display_name)}</h1><h2>${html(titleOf(kind, range))}</h2>${facts ? `<p class="rp-facts">${facts}</p>` : ''}</div>${image}</header>${brief}${says}${pages.join('')}<footer class="rp-foot">Document créé le ${dateText(todayKey())}. Données personnelles : réservé au joueur, à sa famille et au staff.</footer></article>`;
  }

  // ——— Impression ———
  function printReport(markup, title) {
    one('#print-report')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="print-report">${markup}</div>`);
    document.body.classList.add('printing-report');
    const done = () => { document.body.classList.remove('printing-report'); one('#print-report')?.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    const previous = document.title;
    document.title = title.replace(/ · /g, ' ');
    setTimeout(() => { window.print(); document.title = previous; }, 150);
  }

  // ——— Page « Bilans » du staff ———
  const state = { tab: 'equipe', kind: 'saison', month: '', start: '', end: '', playerId: '', parts: {} };
  const drafts = new Map(); // textes tapés, pas encore enregistrés
  let timer = 0;
  const kindRange = () => (state.kind === 'saison' ? seasonRange() : state.kind === 'mois' ? monthRange(state.month) : { start: state.start, end: state.end });
  const partsOf = () => state.parts[state.kind] || (state.parts[state.kind] = [...DEFAULT_PARTS[state.kind]]);
  const people = () => admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
  // Une ligne de réglage par joueur et par période : lue et écrite par le staff seulement.
  const rowKey = (playerId, kind = state.kind) => { const range = kindRange(); return `plan_bilan_${kind === 'saison' ? `s${range.start}` : `${range.start}_${range.end}`}_${playerId}`; };
  const savedWords = (key) => (admin.planRows || []).find((row) => row.key === key)?.value || {};
  const wordsOf = (key) => ({ ...savedWords(key), ...drafts.get(key) });
  const isWritten = (player) => { const words = wordsOf(rowKey(player.id)); return WORDS[state.kind].some(([key]) => String(words[key] || '').trim()); };
  async function saveWords(key) {
    const draft = drafts.get(key);
    if (!draft || readOnly) return true;
    const value = Object.fromEntries(Object.entries({ ...savedWords(key), ...draft }).map(([name, text]) => [name, String(text).trim()]).filter(([, text]) => text));
    const empty = !Object.keys(value).length;
    const say = (text) => { const element = one('[data-bilan-etat]'); if (element && element.dataset.bilanEtat === key) element.textContent = text; };
    say('Enregistrement…');
    let error;
    try { ({ error } = empty ? await client.from('app_settings').delete().eq('key', key) : await client.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() })); } catch (failure) { error = failure; }
    if (error) { say('Pas enregistré : vérifie ta connexion. Ton texte reste affiché.'); return false; }
    admin.planRows = [...(admin.planRows || []).filter((row) => row.key !== key), ...(empty ? [] : [{ key, value }])];
    if (drafts.get(key) === draft) drafts.delete(key);
    say('Enregistré');
    return true;
  }

  function prepare() {
    const today = todayKey();
    if (!state.month) state.month = Number(today.slice(8)) <= 7 ? shiftDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7) : today.slice(0, 7);
    if (!state.start) Object.assign(state, { start: shiftDays(today, -29), end: today });
    const list = people();
    if (!admin.players.some((player) => player.id === state.playerId)) state.playerId = list[0]?.id || '';
  }
  function renderPlayers() {
    prepare();
    const list = people();
    const player = admin.players.find((item) => item.id === state.playerId);
    if (!player) return '<section class="secure-panel"><p class="secure-muted">Aucun joueur dans l’effectif.</p></section>';
    if (!list.includes(player)) list.push(player); // joueur archivé, ouvert depuis sa fiche
    const key = rowKey(player.id);
    const words = wordsOf(key);
    const written = list.filter(isWritten).length;
    const parts = partsOf();
    const months = [];
    for (let month = todayKey().slice(0, 7); months.length < 12 && (!months.length || `${month}-31` >= seasonRange().start); month = shiftDays(`${month}-01`, -1).slice(0, 7)) months.push(month);
    if (!months.includes(state.month)) [state.month] = months;
    const when = state.kind === 'mois' ? `<label class="secure-field">Mois<select data-bilan="month">${months.map((month) => `<option value="${month}" ${month === state.month ? 'selected' : ''}>${upper(new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${month}-15T12:00:00`)))}</option>`).join('')}</select></label>`
      : state.kind === 'periode' ? `<div class="measure-fields"><label class="secure-field">Du<input type="date" data-bilan="start" max="${todayKey()}" value="${state.start}"></label><label class="secure-field">Au<input type="date" data-bilan="end" max="${todayKey()}" value="${state.end}"></label></div>` : '';
    const kinds = [['saison', 'Fin de saison'], ['mois', 'Un mois'], ['periode', 'Autre période']];
    return `<div class="bl-grid"><div class="bl-edit"><section class="secure-panel">
<div class="bl-seg" role="group" aria-label="Type de bilan">${kinds.map(([id, label]) => `<button type="button" data-bilan-kind="${id}" aria-pressed="${id === state.kind}">${label}</button>`).join('')}</div>${when}
<div class="bl-who"><button type="button" class="btn button-secondary" data-bilan-step="-1" aria-label="Joueur précédent">‹</button><label class="secure-field">Joueur<select data-bilan="playerId">${list.map((item) => `<option value="${html(item.id)}" ${item.id === player.id ? 'selected' : ''}>${html(item.display_name)}${isWritten(item) ? ' ✓' : ''}</option>`).join('')}</select></label><button type="button" class="btn button-secondary" data-bilan-step="1" aria-label="Joueur suivant">›</button></div>
<p class="secure-muted">${written ? `${count(written, 'mot écrit', 'mots écrits')} sur ${list.length} joueurs (✓ dans la liste).` : 'Aucun mot écrit pour l’instant.'}</p></section>
<section class="secure-panel"><h2>Ce que tu veux lui dire</h2>${WORDS[state.kind].map(([name, label, max, hint]) => `<label class="secure-field">${label}<textarea data-bilan-mot="${name}" maxlength="${max}" rows="${name === 'word' ? 5 : 2}" placeholder="${html(hint)}" ${readOnly ? 'disabled' : ''}>${html(words[name] || '')}</textarea></label>`).join('')}<p class="secure-muted" data-bilan-etat="${html(key)}" role="status">${readOnly ? 'Lecture seule.' : 'Enregistré tout seul. Visible du staff ; la famille le lit sur le PDF que tu lui donnes.'}</p></section>
<section class="secure-panel"><h2>Contenu du bilan</h2><div class="bl-parts">${PARTS.map(([id, label]) => `<label><input type="checkbox" data-bilan-part="${id}" ${parts.includes(id) ? 'checked' : ''}> ${label}</label>`).join('')}</div></section></div>
<div class="bl-view"><div class="secure-actions"><button type="button" class="btn" data-bilan-print="one">${icon('print')} Créer le PDF</button><button type="button" class="btn button-secondary" data-bilan-print="all">Tous les joueurs</button></div><p class="secure-muted">Dans la fenêtre d’impression, choisis « Enregistrer en PDF ».</p><div class="bl-paper" data-bilan-apercu>${preview(player)}</div></div></div>`;
  }
  function preview(player) {
    const range = kindRange();
    if (!range.start || !range.end || range.start > range.end) return '<p class="rp-empty">La date de début doit être avant la date de fin.</p>';
    const waiting = admin.historyLoading ? '<p class="rp-empty">Les réponses de plus de 3 mois se chargent encore…</p>' : admin.historyMissing ? '<p class="rp-empty">Attention : les réponses de plus de 3 mois manquent dans « Forme et charge ». Recharge la page avant de créer le PDF.</p>' : '';
    return waiting + renderReport(player, state.kind, range, partsOf(), wordsOf(rowKey(player.id)));
  }
  const refresh = () => { const box = one('[data-bilan-apercu]'); const player = admin.players.find((item) => item.id === state.playerId); if (box && player) box.innerHTML = preview(player); };
  const loadPhotos = (players) => Promise.all(players.filter((player) => admin.photosReady && admin.photoIds.has(player.id) && !photoCache.has(player.id)).map((player) => loadPlayerPhoto(player.id).catch(() => photoCache.delete(player.id))));
  function renderPage() {
    const tabs = `<div class="bl-seg bl-tabs" role="group" aria-label="Bilans">${[['equipe', 'Semaine de l’équipe'], ['joueurs', 'Par joueur']].map(([id, label]) => `<button type="button" data-bilan-tab="${id}" aria-pressed="${id === state.tab}">${label}</button>`).join('')}</div>`;
    if (state.tab === 'equipe') return tabs + renderWeeklyReport();
    const body = renderPlayers();
    const player = admin.players.find((item) => item.id === state.playerId);
    if (player && !photoCache.has(player.id)) loadPhotos([player]).then(refresh);
    return `${tabs}<div class="secure-title"><div><h1>Bilan d’un joueur</h1></div></div>${body}`;
  }
  async function print(all) {
    const range = kindRange();
    if (!range.start || !range.end || range.start > range.end) { toast('La date de début doit être avant la date de fin.'); return; }
    if (admin.historyLoading) { toast('Les réponses de plus de 3 mois se chargent encore. Réessaie dans quelques secondes.'); return; }
    const list = all ? people() : admin.players.filter((player) => player.id === state.playerId);
    if (!list.length) return;
    await loadPhotos(list);
    const markup = list.map((player) => renderReport(player, state.kind, range, partsOf(), wordsOf(rowKey(player.id)))).join('');
    printReport(markup, `${titleOf(state.kind, range)} - ${all ? 'Tous les joueurs' : list[0].display_name}`);
  }
  const flush = () => { clearTimeout(timer); [...drafts.keys()].forEach(saveWords); };
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-bilan-tab],[data-bilan-kind],[data-bilan-step],[data-bilan-print]');
    if (!button) return;
    const { bilanTab, bilanKind, bilanStep, bilanPrint } = button.dataset;
    if (bilanPrint) { flush(); print(bilanPrint === 'all'); return; }
    flush();
    if (bilanTab) state.tab = bilanTab;
    if (bilanKind) state.kind = bilanKind;
    if (bilanStep) { const list = people(); const at = list.findIndex((player) => player.id === state.playerId); state.playerId = list[(at + Number(bilanStep) + list.length) % list.length].id; }
    renderAdmin();
    one(bilanTab ? `[data-bilan-tab="${bilanTab}"]` : bilanKind ? `[data-bilan-kind="${bilanKind}"]` : `[data-bilan-step="${bilanStep}"]`)?.focus({ preventScroll: true });
  });
  document.addEventListener('input', (event) => {
    const name = event.target.dataset?.bilanMot;
    if (!name) return;
    const key = rowKey(state.playerId);
    drafts.set(key, { ...drafts.get(key), [name]: event.target.value });
    clearTimeout(timer);
    timer = setTimeout(() => { refresh(); saveWords(key); }, 900);
  });
  document.addEventListener('change', (event) => {
    const { bilan, bilanPart, bilanMot } = event.target.dataset || {};
    if (bilanMot) { flush(); refresh(); return; }
    if (bilanPart) { const parts = partsOf().filter((part) => part !== bilanPart); state.parts[state.kind] = event.target.checked ? PARTS.map(([id]) => id).filter((id) => id === bilanPart || parts.includes(id)) : parts; refresh(); return; }
    if (!bilan) return;
    flush();
    state[bilan] = event.target.value;
    if ((bilan === 'start' || bilan === 'end') && !event.target.value) { refresh(); return; }
    renderAdmin();
    one(`[data-bilan="${bilan}"]`)?.focus({ preventScroll: true });
  });
  window.addEventListener('pagehide', flush);

  // Depuis la fiche d’un joueur : la page « Bilans » s’ouvre sur lui.
  function openStaffReport(playerId) {
    Object.assign(state, { tab: 'joueurs', playerId });
    goTab('weekly');
  }
  const openTeam = () => { state.tab = 'equipe'; };

  // ——— Espace joueurs et parents : période au choix ———
  function openPortalReport(playerId) {
    const player = admin.players.find((item) => item.id === playerId);
    if (!player) return;
    const today = todayKey();
    const lastMonth = monthRange(shiftDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7));
    const thisMonth = { start: `${today.slice(0, 7)}-01`, end: today };
    const presets = { month: thisMonth, last: lastMonth, days30: { start: shiftDays(today, -29), end: today }, season: seasonRange() };
    const initial = Number(today.slice(8)) <= 7 ? lastMonth : thisMonth;
    const dialog = openDialog(`<form id="report-form"><h2>Bilan</h2><p>${html(player.display_name)} · choisis la période.</p><div class="report-presets">${[['month', 'Ce mois-ci'], ['last', 'Mois dernier'], ['days30', '30 derniers jours'], ['season', 'Depuis le début de la saison']].map(([key, label]) => `<button type="button" class="test-chip report-preset" data-report-preset="${key}">${label}</button>`).join('')}</div><div class="measure-fields"><label class="secure-field">Du<input type="date" name="start" required value="${initial.start}" max="${today}"></label><label class="secure-field">Au<input type="date" name="end" required value="${initial.end}" max="${today}"></label></div><p class="secure-error" id="dialog-error" role="alert"></p><p class="secure-muted">Dans la fenêtre d’impression, choisis « Enregistrer en PDF ».</p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Créer le PDF</button></div></form>`);
    const form = one('#report-form', dialog);
    many('[data-report-preset]', dialog).forEach((button) => { button.onclick = () => { const range = presets[button.dataset.reportPreset]; form.elements.start.value = range.start; form.elements.end.value = range.end; }; });
    form.onsubmit = (event) => {
      event.preventDefault();
      const range = { start: form.elements.start.value, end: form.elements.end.value };
      if (range.start > range.end) { one('#dialog-error', dialog).textContent = 'La date de début doit être avant la date de fin.'; return; }
      dialog.close();
      printReport(renderReport(player, 'periode', range, ['presences', 'matchs', 'croissance', 'progres', 'forme']), `${titleOf('periode', range)} - ${player.display_name}`);
    };
  }

  document.head.insertAdjacentHTML('beforeend', `<style>
    .bl-seg{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 13px}.bl-seg button{flex:1 1 auto;min-height:44px;padding:5px 13px;border:1px solid var(--t-line);border-radius:12px;background:#fff;color:var(--t-ink);font:600 14px var(--f),system-ui,sans-serif;cursor:pointer}.bl-seg button[aria-pressed="true"]{border-color:var(--t-acc);background:var(--t-acc);color:#fff}.bl-tabs{max-width:420px}
    .bl-grid{display:grid;grid-template-columns:minmax(300px,380px) minmax(0,1fr);gap:21px;align-items:start}.bl-edit{display:grid;gap:13px}.bl-edit .secure-panel{margin:0}.bl-edit h2{margin:0 0 8px;font-size:20px}.bl-edit textarea,.bl-edit select{box-sizing:border-box;width:100%;font-size:16px}.bl-edit textarea{padding:8px 13px;border:1px solid var(--t-line);border-radius:10px;font-family:inherit;line-height:1.4;resize:vertical}.bl-who{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:8px;align-items:end}.bl-who .btn{min-height:44px;padding:0;font-size:20px}.bl-who .secure-field{margin:0}.bl-edit .secure-muted{margin:8px 0 0}
    .bl-parts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 13px}.bl-parts label{display:flex;align-items:center;gap:8px;min-height:40px;font-size:14px;cursor:pointer}.bl-parts input{width:20px;height:20px;flex:none;accent-color:var(--t-acc)}
    .bl-view .secure-actions{display:flex;flex-wrap:wrap;gap:8px}.bl-paper{margin-top:13px;border-radius:5px;background:#fff;box-shadow:0 8px 34px rgba(0,0,0,.16);overflow:hidden}.rp-empty{margin:0;padding:13px 21px;color:var(--t-ink2)}
    @media(max-width:1100px){.bl-grid{grid-template-columns:minmax(0,1fr)}}
    .rp-sheet{box-sizing:border-box;max-width:820px;margin:0 auto;padding:34px;background:#fff;color:#201a18;font:14px/1.45 var(--f),system-ui,sans-serif}.rp-sheet p{margin:0}.rp-sheet small{font-size:12px;color:#6a605c}
    .rp-head{display:flex;align-items:center;gap:21px;margin:0 0 21px;padding:0 0 13px;border-bottom:3px solid #a60f24}.rp-head>div{flex:1;min-width:0}.rp-logo{width:70px;height:auto}.rp-head p{color:#a60f24;font-size:14px;font-weight:700}.rp-head h1{margin:0;color:#201a18;font-size:28px;line-height:1.2;letter-spacing:-.4px;overflow-wrap:anywhere}.rp-head h2{margin:3px 0 0;color:#201a18;font-size:16px;font-weight:600}.rp-head .rp-facts{margin-top:3px;color:#6a605c;font-weight:500}.rp-photo{width:72px;height:90px;object-fit:cover;border-radius:10px}
    .rp-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.rp-tiles.is-two{grid-template-columns:repeat(2,minmax(0,1fr))}.rp-tile{padding:8px 13px;border-radius:10px;background:#f6f1ed}.rp-tile span,.rp-tile small{display:block}.rp-tile span{color:#6a605c;font-size:12px;font-weight:600}.rp-tile strong{display:block;font-size:20px;line-height:1.3;font-variant-numeric:tabular-nums}.rp-brief{margin-bottom:21px}.rp-brief .rp-tile{background:#fbeceb}.rp-brief .rp-tile strong{color:#a60f24}
    .rp-part{margin:21px 0 0;break-inside:avoid}.rp-part.can-break{break-inside:auto}.rp-part h3{margin:0 0 8px;padding-bottom:5px;border-bottom:1px solid #e6dcd6;color:#a60f24;font-size:16px;break-after:avoid}.rp-part .rp-tiles+*{margin-top:13px}.rp-muted{color:#6a605c;font-size:12px}.rp-part>.rp-muted{margin-top:8px}
    .rp-say h4,.rp-notes h4{margin:0 0 3px;color:#201a18;font-size:14px}.rp-say p{white-space:pre-wrap;overflow-wrap:anywhere}.rp-say.is-word{margin:0 0 13px;padding:13px 21px;border-left:4px solid #a60f24;border-radius:0 10px 10px 0;background:#fbf7f2;break-inside:avoid}.rp-says{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:13px;break-inside:avoid}.rp-says .rp-say{padding:13px;border:1px solid #e6dcd6;border-radius:10px}
    .rp-months{display:grid;gap:5px}.rp-months>div{display:grid;grid-template-columns:90px minmax(0,1fr) 48px 52px;align-items:center;gap:8px}.rp-months.is-load>div{grid-template-columns:104px minmax(0,1fr) 72px}.rp-months i{height:10px;border-radius:5px;background:#efe6e0;overflow:hidden}.rp-months b{display:block;height:100%;border-radius:5px;background:#a60f24}.rp-months strong{text-align:right;font-variant-numeric:tabular-nums}.rp-months small{text-align:right}
    .rp-table{width:100%;border-collapse:collapse}.rp-table th,.rp-table td{padding:5px 5px;border-bottom:1px solid #efe6e0;text-align:right;font-variant-numeric:tabular-nums}.rp-table th{color:#6a605c;font-size:12px;font-weight:600}.rp-table th:first-child,.rp-table td:first-child{text-align:left}.rp-table tr{break-inside:avoid}.rp-table .is-total td{font-weight:700}.rp-state{white-space:nowrap}.rp-state.is-better{color:#1f7a45;font-weight:700}.rp-state.is-lower{color:#8a4b00}
    .rp-duo{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:21px;align-items:center}.rp-duo p{margin-top:8px}.rp-curve{width:100%;height:auto}.rp-curve .rp-axis{stroke:#e6dcd6}.rp-curve .rp-line{fill:none;stroke:#a60f24;stroke-width:2}.rp-curve circle{fill:#a60f24}.rp-curve text{fill:#201a18;font:700 12px var(--f),system-ui,sans-serif}.rp-curve .is-date{fill:#6a605c;font-weight:500}
    .rp-list{margin:0;padding-left:21px}.rp-notes{display:grid;gap:8px}.rp-notes>div{min-height:80px;padding:8px 13px;border:1px solid #e6dcd6;border-radius:10px}.rp-foot{margin-top:21px;padding-top:8px;border-top:1px solid #e6dcd6;color:#6a605c;font-size:12px}
    @media screen and (max-width:700px){.rp-sheet{padding:21px 13px}.rp-head{flex-wrap:wrap;gap:13px}.rp-logo{width:48px}.rp-head h1{font-size:20px}.rp-photo{width:48px;height:60px}.rp-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.rp-duo{grid-template-columns:minmax(0,1fr)}.rp-part{overflow-x:auto}.rp-sheet .rp-table th,.rp-sheet .rp-table td{padding:5px 2px!important;font-size:12px!important}.rp-table th{letter-spacing:-.2px}}
    @media print{.rp-sheet,.rp-sheet *{-webkit-print-color-adjust:exact;print-color-adjust:exact}.rp-sheet{max-width:none;padding:0}.rp-sheet+.rp-sheet{break-before:page}}
  </style>`);

  return { renderPage, openTeam, openStaffReport, openPortalReport, renderReport, reportData, state };
})();
