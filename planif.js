// Planification et Composition (staff uniquement). Chargé par secure-app.js (loadPlanif) : les joueurs et les parents
// ne téléchargent jamais ce fichier. « app » donne accès à l'état commun (admin, activeTab, readOnly…).
window.SuiviPlanif = ((source) => (app) => {
  const {
    todayKey, shiftDays, dayDiff, mondayOf, timeToMinutes, minutesToTime, layoutEvents, blockFactors, placeWeek, usualTraining, planAlerts, blockProgress, adaptAdvice, isMatch, weekLoadTone, sessionLoadTone, wellnessTone,
    WELLNESS_WEIGHTS, wellnessScore, loadIndicators, injuryStatus, injuryDaysOut,
    scaleOptions, phoneDigits, phoneLogin, loginIdentifier, contactText, stableJson,
    teamStats, ageOn, maturityOffset, heightVelocity, growthStatus, currentSeason, inSeason, nextSeasonLabel,
    FMS_TESTS, FMS_CLEARING, FMS_KEYS, SKINFOLDS, BODY_KEYS, testCatalog, testIndex, customTestKey, fmsScore, bodyFat, squadScores, rankAmong, seasonProgress, itemTrend, vmiGroups,
    parseCsv, rowsToObjects, parseNumber, guessColumn, planImport, videoSummary, videoRow, isPercentHeader, nameKey,
  } = window.SuiviCalc;
  const {
    client, icon, html, one, many, dateText, toast, timeText, activeSeason, loadAdmin, searchKey, renderAdmin, fr, playerLoadMetrics, shortDate, measurementsFor, signed, playerGrowth, PROG_EXERCISES, PROG_MAX_GAP, metres, programmingPlan, renderProgramming, tv, testSettings, testInfo, plural, testHistory, lastTest, currentInjury, injuryLabel, markInjuredInSession, TEAMS, matchResult, matchTitle, scoreText, matchRowFor, sheetPlayers, FORMATIONS, DEFAULT_FORMATION, formationOf, formationSlots, shortName, lineupFor, openMatchDialog, openDialog, dressForm, openSessionDialog, openDeleteSessionDialog, loadTool, readTableFile, playerPain, playerGrowthAlert,
  } = app;

  // ═══════════════ Planification ═══════════════
  // Espace dédié : modèles à gauche (à glisser), calendrier à droite (mois, semaine, jour, agenda, saison).
  // Séances et matchs restent dans leurs tables. Réunions, rendez-vous, cycles et modèles (staff uniquement)
  // sont rangés dans app_settings, une ligne par élément : plan_tpl_…, plan_evt_…, plan_cyc_….
  const PLAN_COLORS = { vert: '#6fcf7c', menthe: '#a5ecb8', rouge: '#f07f7d', orange: '#f49a52', jaune: '#f3d362', bleu: '#7fb2fa', ciel: '#aee7fb', violet: '#b09af8', rose: '#dd96f3', turquoise: '#66d3bf' };
  const PLAN_TEAM_COLORS = { U14R1: 'rouge', U15D2: 'bleu', U15R1: 'violet', Amical: 'jaune' };
  const PLAN_VIEWS = [['week', 'Semaine'], ['month', 'Mois'], ['day', 'Jour'], ['agenda', 'Agenda'], ['season', 'Année']];
  // Au téléphone, une semaine ou une année entière serait illisible : l’agenda les remplace.
  const PLAN_PHONE_VIEWS = [['agenda', 'Agenda'], ['day', 'Jour'], ['month', 'Mois']];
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
  if (planPhone()) planState.view = 'agenda';
  const savePlanState = () => { try { localStorage.setItem('suivi-planif', JSON.stringify({ view: planState.view, side: planState.side, closed: planState.closed })); } catch { /* stockage indisponible */ } };
  // Couleur libre : éclaircie si besoin pour que le texte foncé reste lisible dessus.
  const planColor = (name) => {
    if (!/^#[0-9a-f]{6}$/i.test(name || '')) return PLAN_COLORS[name] || PLAN_COLORS.vert;
    let rgb = [1, 3, 5].map((at) => parseInt(name.slice(at, at + 2), 16));
    const light = () => rgb.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    while (light() < 0.27) rgb = rgb.map((value) => Math.min(255, Math.round(value + (255 - value) * 0.1) + 1));
    return `#${rgb.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  };
  const planRows = (prefix) => (app.admin.planRows || []).filter((row) => row.key.startsWith(prefix)).map((row) => ({ ...row.value, id: row.key.slice(prefix.length) }));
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
    const list = app.admin.sessions.map((session) => {
      const start = timeToMinutes(session.start_time);
      const end = timeToMinutes(session.end_time);
      const duration = start !== null && end > start ? end - start : session.duration_minutes || 90;
      const meta = sessionMeta(session.id);
      return { kind: 'session', id: session.id, title: session.title, date: session.session_date, start, duration, place: session.location || '', team: '', color: isMatch(session) ? 'rouge' : colors.get(`session|${nameKey(session.title)}`) || qualityColor(meta?.quality), raw: session };
    });
    (app.admin.matches || []).forEach((match) => list.push({ kind: 'match', id: match.id, title: `${match.team} · ${matchTitle(match)}`, date: match.match_date, start: timeToMinutes(match.kickoff_time), duration: match.duration_minutes || 80, place: match.venue || '', team: match.team, color: PLAN_TEAM_COLORS[match.team], raw: match }));
    planRows('plan_evt_').forEach((item) => {
      const player = item.player_id ? app.admin.players.find((entry) => entry.id === item.player_id) : null;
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
  const planEventButton = (item, extra = '', style = '') => `<button type="button" class="pl-event ${extra} ${item.kind === 'draft' ? 'is-draft' : ''}" style="--c:${planColor(item.color)};${style}" data-plan-open="${item.kind}" data-id="${html(item.id)}" ${app.readOnly ? '' : `data-plan-drag="${item.kind}"`} title="${html(item.title)}"><b>${icon(isMatch(item.raw) ? 'ball' : planKind(item.kind).glyph)}<span>${html(item.title)}</span></b><small>${item.start === null ? 'Sans horaire' : `${minutesToTime(item.start)} · ${planDuration(item.duration)}`}${extra === 'is-line' && item.place ? ` · ${html(item.place)}` : ''}</small></button>`;
  // Accès direct au contenu d’une séance (fiche terrain en lecture seule). Bouton voisin de la case : un bouton ne peut pas en contenir un autre.
  const planContentButton = (item, extra = '', style = '') => {
    if (!['session', 'draft'].includes(item.kind) || isMatch(item.raw)) return '';
    const label = app.readOnly ? 'Fiche' : 'Contenu';
    return `<button type="button" class="pl-content ${extra}" style="${style}" data-plan-content="${item.kind}" data-id="${html(item.id)}" aria-label="${label} : ${html(item.title)}" title="${label} de la séance">${icon('report')}<span>${label}</span></button>`;
  };
  const planEventRow = (item, extra) => { const content = planContentButton(item); return content ? `<div class="pl-item">${planEventButton(item, extra)}${content}</div>` : planEventButton(item, extra); };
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
    const allDay = days.map((day) => `<div class="pl-allday" data-plan-cell="${day}">${events.filter((item) => item.date === day && item.start === null).map((item) => planEventRow(item, 'is-chip')).join('')}</div>`).join('');
    const cycles = planCycleBars(days);
    const cols = days.map((day) => {
      const list = timed.filter((item) => item.date === day);
      const places = layoutEvents(list.map((item) => ({ start: item.start, end: item.start + Math.max(30, item.duration) })));
      const line = day === today && nowMinutes >= from * 60 && nowMinutes < to * 60 ? `<div class="pl-now" style="top:${((nowMinutes / 60 - from) / hours.length) * 100}%"></div>` : '';
      return `<div class="pl-col ${day === today ? 'is-today' : ''}" data-plan-cell="${day}" data-from="${from}" data-hours="${hours.length}">${line}${list.map((item, index) => {
        const { column, columns: count } = places[index];
        const [top, height] = [((item.start / 60 - from) / hours.length) * 100, (Math.max(30, item.duration) / 60 / hours.length) * 100];
        const small = item.duration < 75 || count > 1;
        const side = `left:${(column / count) * 100}%;width:${100 / count}%`;
        return planEventButton(item, item.duration < 45 ? 'is-block is-short' : 'is-block', `top:${top}%;height:${height}%;${side}`) + planContentButton(item, small ? 'on-block is-small' : 'on-block', `top:${top + height}%;right:calc(${100 - ((column + 1) / count) * 100}% + 5px);${small ? '' : 'left:5px'}`);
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
        return `<div class="pl-cell ${day.startsWith(month) ? '' : 'is-out'} ${day === today ? 'is-today' : ''}" data-plan-cell="${day}"><button type="button" class="pl-num" data-plan-day="${day}" aria-label="${html(planDay(day, { day: 'numeric', month: 'long' }))}">${Number(day.slice(8))}</button>${list.slice(0, limit).map((item) => planEventRow(item, 'is-chip')).join('')}${list.length > limit ? `<button type="button" class="pl-more" data-plan-day="${day}">+ ${list.length - limit}</button>` : ''}</div>`;
      }).join('')}</div></div>`;
    }).join('')}</div>`;
  }
  // Agenda : quatre semaines, avec pour chacune son nombre de séances, ses blocs et les séances à publier.
  function renderPlanAgenda(events) {
    const thisWeek = mondayOf(todayKey());
    const spans = [...planCycles(), ...planMarkers().map((item) => ({ ...item, marker: true }))];
    const end = shiftDays(planState.date, 27);
    const weeks = [];
    for (let monday = mondayOf(planState.date); monday <= end; monday = shiftDays(monday, 7)) {
      const from = monday < planState.date ? planState.date : monday;
      const to = shiftDays(monday, 6) > end ? end : shiftDays(monday, 6);
      const list = events.filter((item) => item.date >= from && item.date <= to);
      const trainings = list.filter((item) => ['session', 'draft'].includes(item.kind) && !isMatch(item.raw)).length;
      const games = new Set(list.filter((item) => item.kind === 'match' || isMatch(item.raw)).map((item) => item.date)).size;
      const drafts = list.filter((item) => item.kind === 'draft').length;
      const title = monday === thisWeek ? 'Cette semaine' : monday === shiftDays(thisWeek, 7) ? 'Semaine prochaine' : `Semaine du ${planDay(monday, { day: 'numeric', month: 'long' })}`;
      const count = [trainings ? plural(trainings, 'séance') : '', games ? `${plural(games, 'jour')} de match` : ''].filter(Boolean).join(' · ') || 'Rien de prévu';
      const tags = spans.filter((item) => item.from <= to && item.to >= from).map((item) => `<button type="button" class="pl-cycle" style="--c:${planColor(item.color)}" ${item.marker ? 'data-prep="marker"' : 'data-plan-open="cycle"'} data-id="${html(item.id)}"><span>${html(item.title)}</span></button>`).join('');
      weeks.push(`<section class="pl-agenda-week"><header><h3>${html(title)}</h3><span>${count}</span></header>${tags ? `<div class="pl-agenda-tags">${tags}</div>` : ''}${[...new Set(list.map((item) => item.date))].map((day) => `<div class="pl-agenda-day"><button type="button" class="pl-agenda-date ${day === todayKey() ? 'is-today' : ''}" data-plan-day="${day}" aria-label="${html(planDay(day, { weekday: 'long', day: 'numeric', month: 'long' }))}"><strong>${Number(day.slice(8))}</strong>${html(planDay(day, { weekday: 'short' }))}</button><div>${list.filter((item) => item.date === day).map((item) => planEventRow(item, 'is-line')).join('')}</div></div>`).join('')}${drafts && !app.readOnly ? `<button type="button" class="pl-pill pl-publish" data-prep="publish" data-from="${from}" data-to="${to}" data-w>Publier ${plural(drafts, 'séance')}</button>` : ''}</section>`);
    }
    return `<div class="pl-scroll pl-agenda">${weeks.join('')}</div>`;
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
    if (view === 'agenda') return `${planDay(date, { day: 'numeric', month: 'short' })} – ${planDay(shiftDays(date, 27), { day: 'numeric', month: 'short' })}`;
    if (view === 'week') {
      const [from, to] = [mondayOf(date), shiftDays(mondayOf(date), 6)];
      return from.slice(0, 7) === to.slice(0, 7) ? planDay(from, { month: 'long', year: 'numeric' }) : `${planDay(from, { month: 'short' })} – ${planDay(to, { month: 'short', year: 'numeric' })}`;
    }
    return planDay(date, { month: 'long', year: 'numeric' });
  }
  function renderPlanning() {
    if (!PLAN_VIEWS.some(([key]) => key === planState.view)) planState.view = 'week';
    const views = planPhone() ? PLAN_PHONE_VIEWS : PLAN_VIEWS;
    if (!views.some(([key]) => key === planState.view)) planState.view = 'agenda';
    const { view, date } = planState;
    const events = planEvents();
    const templates = planTemplates();
    const week = Array.from({ length: 7 }, (_, index) => shiftDays(mondayOf(date), index));
    const body = view === 'month' ? renderPlanMonth(events) : view === 'agenda' ? renderPlanAgenda(events) : view === 'season' ? renderPlanSeason(events) : renderPlanGrid(view === 'day' ? [date] : week, events);
    const strip = view === 'day' ? `<div class="pl-strip">${week.map((day) => `<button type="button" class="${day === date ? 'is-active' : ''} ${day === todayKey() ? 'is-today' : ''}" data-plan-day="${day}" data-plan-cell="${day}">${planDay(day, { weekday: 'narrow' })}<strong>${Number(day.slice(8))}</strong><i>${events.filter((item) => item.date === day).slice(0, 3).map((item) => `<u style="background:${planColor(item.color)}"></u>`).join('')}</i></button>`).join('')}</div>` : '';
    const sections = Object.entries(PLAN_KINDS).map(([kind, info]) => {
      const open = !planState.closed[kind];
      return `<section class="pl-section"><div class="pl-section-head"><button type="button" data-plan-toggle="${kind}" aria-expanded="${open}">${info.label}<small>${info.hint}</small></button>${kind === 'match' || app.readOnly ? '' : `<button type="button" class="pl-add" data-plan-template-new="${kind}" aria-label="Nouveau modèle : ${info.one}" title="Nouveau modèle">+</button>`}</div>${open ? `<div class="pl-chips">${templates.filter((item) => item.kind === kind).map((item) => `<button type="button" class="pl-chip" style="--c:${planColor(item.color)}" data-plan-template="${html(item.id)}" ${app.readOnly || planState.manage ? '' : 'data-plan-drag="template"'} data-id="${html(item.id)}" ${app.readOnly || (planState.manage && item.fixed) ? 'disabled' : ''}>${icon(planState.manage && !item.fixed ? 'edit' : info.glyph)}${html(item.title)}</button>`).join('') || '<p class="pl-empty">Aucun modèle.</p>'}</div>` : ''}</section>`;
    }).join('');
    const [spanFrom, spanTo] = view === 'week' ? [week[0], week[6]] : [date, date];
    const waiting = ['week', 'day'].includes(view) ? events.filter((item) => item.kind === 'draft' && item.date >= spanFrom && item.date <= spanTo).length : 0;
    const filters = [['', planPhone() ? 'Tout' : 'Tout le planning'], ['session', 'Séances'], ['match', 'Tous les matchs'], ...TEAMS.map((team) => [team, `Matchs ${team}`]), ['staff', 'Réunions et rendez-vous']];
    return `<div class="planif ${planState.side ? '' : 'side-closed'} ${planState.sheet ? 'sheet-open' : ''} ${planState.manage ? 'is-manage' : ''}"><h1 class="pl-sr">Planification</h1><aside class="pl-side"><div class="pl-side-top"><label class="pl-search">${icon('search')}<input type="search" data-plan-search placeholder="Rechercher" value="${html(planState.q)}" aria-label="Rechercher dans le planning"></label><button type="button" class="pl-icon pl-sheet-close" data-plan-sheet aria-label="Fermer les modèles">×</button></div><div class="pl-side-title"><span>Modèles d’événements</span>${app.readOnly ? '' : `<button type="button" data-plan-manage>${planState.manage ? 'Terminé' : 'Modifier'}</button>`}</div><div class="pl-side-body">${sections}</div><p class="pl-side-foot">${app.readOnly ? 'Consultation seule' : planState.manage ? 'Touche un modèle pour le modifier' : planPhone() ? 'Touche un modèle pour l’ajouter' : 'Glisse un modèle dans le calendrier'}</p></aside><div class="pl-main"><div class="pl-bar"><button type="button" class="pl-icon pl-side-toggle" data-plan-side aria-label="Afficher ou masquer les modèles" title="Modèles">${icon('menu')}</button><button type="button" class="pl-pill" data-plan-today>Aujourd’hui</button><button type="button" class="pl-icon" data-plan-step="-1" aria-label="Précédent">‹</button><button type="button" class="pl-icon" data-plan-step="1" aria-label="Suivant">›</button><h2>${html(planTitle())}</h2>${waiting ? `<button type="button" class="pl-pill pl-publish" data-prep="publish" data-from="${spanFrom}" data-to="${spanTo}" data-w>Publier ${waiting}</button>` : ''}<select data-plan-filter aria-label="Filtrer le planning">${filters.map(([value, label]) => `<option value="${value}" ${planState.filter === value ? 'selected' : ''}>${label}</option>`).join('')}</select><div class="pl-views" role="group" aria-label="Vue">${views.map(([key, label]) => `<button type="button" class="${key === view ? 'is-active' : ''}" aria-pressed="${key === view}" data-plan-view="${key}">${label}</button>`).join('')}</div>${app.readOnly ? '' : '<button type="button" class="pl-icon pl-new" data-plan-new aria-label="Ajouter un événement" title="Ajouter">+</button>'}</div>${strip}${body}${planState.undo ? `<div class="pl-undo" role="status"><span>${html(planState.undo.text)}</span><button type="button" data-plan-undo>Annuler</button></div>` : ''}</div></div>`;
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
  const paintOf = (kind, id, fallback) => (app.admin.planRows || []).find((row) => row.key === paintKey(kind, id))?.value?.color || fallback;
  const paintTools = (kind, id, current) => (app.readOnly ? '' : `<div class="pl-paint" role="group" aria-label="Couleur" data-kind="${html(kind)}" data-id="${html(id)}">${Object.entries(PLAN_COLORS).map(([name, value]) => `<button type="button" data-paint="${name}" style="background:${value}" aria-label="${name}" title="${name}" aria-pressed="${name === current}"></button>`).join('')}<label title="Autre couleur"><input type="color" data-paint-free value="${/^#[0-9a-f]{6}$/i.test(current) ? current : planColor(current)}" aria-label="Autre couleur"></label><button type="button" class="is-text" data-paint="">D’origine</button></div>`);
  async function paintItem(box, color) {
    if (app.readOnly) { toast('Accès en lecture seule.'); return; }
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
    app.admin.planRows = [...(app.admin.planRows || []).filter((row) => row.key !== key), { key, value }];
    return true;
  }
  async function deletePlanRow(key) {
    const { error } = await client.from('app_settings').delete().eq('key', key);
    if (error) return false;
    app.admin.planRows = (app.admin.planRows || []).filter((row) => row.key !== key);
    return true;
  }
  let planUndoTimer;
  function showPlanUndo(text, undo) {
    planState.undo = { text, undo };
    clearTimeout(planUndoTimer);
    planUndoTimer = setTimeout(() => { planState.undo = null; one('.pl-undo')?.remove(); }, 9000);
  }
  function planConfirm(title, text, label, action) {
    const [, small, name] = label === 'Supprimer' && /^Supprimer (cette|ce) ([^ ]+) \?$/.exec(title) || [];
    if (name) label = `Supprimer ${small === 'cette' ? 'la' : 'le'} ${name}`;
    const dialog = openDialog(`<form id="plan-confirm"><h2>${html(title)}</h2><p>${html(text)}</p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">${html(label)}</button></div></form>`);
    one('#plan-confirm', dialog).onsubmit = (event) => { event.preventDefault(); dialog.close(); action(); };
  }
  // Nouveaux champs pour un déplacement ; time = null : seule la date change.
  function planMoveValues(item, date, time) {
    const raw = item.raw;
    if (item.kind === 'session') {
      const values = { session_date: date };
      if (time !== null && app.admin.portalSchemaReady) Object.assign(values, { start_time: minutesToTime(time), end_time: minutesToTime(Math.min(1439, time + item.duration)) });
      return values;
    }
    if (item.kind === 'match') {
      const values = { match_date: date };
      if (time !== null && app.admin.convocationSchemaReady) {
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
    if (item.kind === 'session' || item.kind === 'match') Object.assign((item.kind === 'session' ? app.admin.sessions : app.admin.matches).find((row) => row.id === item.id) || {}, values);
    if (text) showPlanUndo(text, () => applyPlanMove({ ...item, raw: { ...item.raw, ...values } }, before, ''));
    else planState.undo = null;
    if (app.activeTab === 'planning') renderAdmin();
  }
  function movePlanItem(item, date, time) {
    if (app.readOnly) { toast('Accès en lecture seule.'); return; }
    if (item.date === date && (time === null || time === item.start)) return;
    if (['session', 'match'].includes(item.kind) && app.admin.seasonsReady && !inSeason(activeSeason(), date)) { toast('Cette date est en dehors de la saison affichée.'); return; }
    const values = planMoveValues(item, date, time);
    const when = `${planDay(date, { weekday: 'short', day: 'numeric', month: 'short' })}${time === null ? '' : ` à ${minutesToTime(time)}`}`;
    const go = () => applyPlanMove(item, values, `« ${item.title} » déplacé au ${when}.${['session', 'match'].includes(item.kind) ? ' Les joueurs ne sont pas prévenus.' : ''}`);
    const answers = item.kind === 'session' ? [...app.admin.responses, ...app.admin.workloadResponses].filter((row) => row.session_id === item.id).length : 0;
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
    const players = [...app.admin.players].filter((player) => player.active || player.id === source.player_id).sort((a, b) => a.display_name.localeCompare(b.display_name));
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
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>Ajouter au planning</h2><p>${html(planDay(date, { weekday: 'long', day: 'numeric', month: 'long' }))}${time === null ? '' : ` à ${minutesToTime(time)}`}</p><div class="pl-new-list">${Object.entries(PLAN_KINDS).map(([kind, info]) => `<button type="button" data-kind="${kind}">${icon(info.glyph)}<span><strong>${info.one}</strong><small>${info.hint}</small></span></button>`).join('')}<button type="button" data-kind="draft">${icon('pen')}<span><strong>Séance prévue</strong><small>Staff uniquement, à publier plus tard</small></span></button><button type="button" data-more="month">${icon('calendar')}<span><strong>Séances du mois</strong><small>Plusieurs entraînements d’un coup, sur vos jours habituels</small></span></button>${planPhone() ? `<button type="button" data-more="models">${icon('menu')}<span><strong>Partir d’un modèle</strong><small>Tes modèles, et la recherche dans le planning</small></span></button>` : ''}</div><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button></div></div>`);
    dialog.addEventListener('click', (event) => {
      const more = event.target.closest('[data-more]')?.dataset.more;
      if (more) { dialog.close(); if (more === 'month') openMonthDialog(); else { planState.sheet = true; renderAdmin(); } return; }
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
      const attendance = app.admin.attendance.filter((row) => row.session_id === id);
      const responses = app.admin.responses.filter((row) => row.session_id === id);
      const loads = app.admin.workloadResponses.filter((row) => row.session_id === id);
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
    const canDuplicate = !app.readOnly && !(kind === 'session' && isMatch(raw)) && kind !== 'match';
    const dialog = openDialog(`<div class="pl-pop-box" style="--c:${planColor(item.color)}"><header><strong>${icon(planKind(kind).glyph)}${html(item.title)}</strong><button type="button" data-action="close-dialog" aria-label="Fermer">×</button></header><ul>${lines.map(([glyph, text]) => `<li>${icon(glyph)}<span>${html(text)}</span></li>`).join('')}</ul>${paintTools(kind, id, item.color)}<footer>${own ? `<button type="button" class="is-main" data-pop="open">${kind === 'match' ? 'Feuille de match' : 'Ouvrir la séance'}</button>` : ''}${kind === 'draft' && !app.readOnly ? '<button type="button" class="is-main" data-pop="publish">Publier</button>' : ''}${training ? `${app.readOnly ? '' : '<button type="button" data-pop="build">Contenu</button>'}<button type="button" data-pop="sheet">Fiche terrain</button>` : ''}${app.readOnly ? '' : `<button type="button" data-pop="edit">Modifier</button><button type="button" data-pop="move">Déplacer</button>${canDuplicate ? '<button type="button" data-pop="copy">Dupliquer</button>' : ''}${kind === 'match' ? '' : '<button type="button" data-pop="delete">Supprimer</button>'}`}</footer></div>`);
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
        app.activeTab = kind === 'match' ? 'matches' : 'sessions';
        if (kind === 'match') app.matchDetailId = id; else { app.selectedSessionId = id; app.detailSessionId = id; }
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
    if (!source || app.readOnly || event.button !== 0 || planDrag) return;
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
    if (data.planContent) { const training = findTraining(data.planContent, data.id); if (training) (app.readOnly ? openSheet : openBuilder)(training); }
    else if (data.planOpen) openPlanPopover(data.planOpen, data.id, button);
    else if (data.planTemplate) {
      const template = planTemplates().find((item) => item.id === data.planTemplate);
      if (!template || app.readOnly) return;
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
    else if (!button && !app.readOnly) {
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
    html body .secure-content.is-planning{max-width:none;padding:0}.is-planning .season-banner,.is-planning .offline-banner{margin:8px 13px}
    .planif{--bg:#fff;--panel:var(--t-soft);--line:var(--t-line);--soft:var(--t-ink2);--ink:var(--t-ink);--accent:var(--t-acc);--hover:#1d2c260d;--drop:#1d2c261f;--warm:#a8500c;--real:#2a78d6;--target:#c9511f;position:relative;display:grid;grid-template-columns:290px minmax(0,1fr);height:max(540px,calc(100vh - var(--pl-top,120px)));background:var(--bg);color:var(--ink);overflow:hidden;font-family:var(--f),'Segoe UI',system-ui,sans-serif}
    html.theme-dark .planif{--bg:var(--d1);--panel:var(--d2);--line:var(--dl);--soft:var(--dmut);--ink:var(--dtx);--accent:#a81a30;--hover:#ffffff0d;--drop:#ffffff1f;--warm:#f49a52;--real:#3987e5;--target:#e8773f}
    .planif button{font-family:inherit;color:inherit;background:none;border:0;cursor:pointer;letter-spacing:0;text-transform:none}.planif button:focus-visible,.planif input:focus-visible,.planif select:focus-visible{outline:2px solid var(--ink);outline-offset:1px}.planif .line-ico{width:15px;height:15px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .pl-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .planif.side-closed{grid-template-columns:minmax(0,1fr)}.planif.side-closed .pl-side{display:none}
    .pl-side{display:flex;flex-direction:column;min-height:0;padding:0;color:var(--ink);background:var(--panel);border-right:1px solid var(--line)}.pl-side-top{display:flex;gap:8px;padding:13px}.pl-search{flex:1;display:flex;align-items:center;gap:8px;padding:0 13px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--soft)}.planif .pl-search input{flex:1;min-width:0;height:36px;border:0;background:transparent;color:var(--ink);font:400 14px inherit;font-family:inherit;outline:0;box-shadow:none;padding:0}.planif .pl-search input::placeholder{color:var(--soft)}.planif .pl-icon.pl-sheet-close{display:none}
    .pl-side-title{display:flex;align-items:center;justify-content:space-between;padding:5px 13px 8px;color:var(--soft);font-size:14px}.pl-side-title button{font-size:14px;color:var(--ink);text-decoration:underline;text-underline-offset:3px;padding:5px}
    .pl-side-body{flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.pl-section{border-top:1px solid var(--line);padding:8px 13px 13px}.pl-section-head{display:flex;align-items:center;gap:8px}.planif .pl-section-head>button:first-child{flex:1;display:flex;align-items:baseline;gap:8px;padding:5px 0;font-size:14px;font-weight:650;text-align:left}.pl-section-head small{font-size:14px;font-weight:400;color:var(--soft)}.planif .pl-add{width:26px;height:26px;border-radius:50%;background:var(--ink);color:var(--bg);font-size:16px;line-height:1;font-weight:600}
    .pl-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.planif .pl-chip{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:5px 13px 5px 8px;border-radius:999px;background:var(--c);color:var(--t-ink);font-size:14px;font-weight:650;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.planif .pl-chip:hover{filter:brightness(1.08)}.planif .pl-chip:disabled{opacity:.55;cursor:default}.is-manage .pl-chip{cursor:pointer}.pl-side-foot{margin:0;padding:13px;border-top:1px solid var(--line);color:var(--soft);font-size:14px;text-align:center}.pl-empty{margin:0;color:var(--soft);font-size:14px}
    .pl-main{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0}.pl-bar{display:flex;align-items:center;gap:8px;padding:13px;border-bottom:1px solid var(--line)}.pl-bar h2{min-width:0;margin:0 auto 0 5px;font-size:16px;font-weight:650;line-height:1.2;color:var(--ink)}.pl-bar h2::first-letter{text-transform:none}.planif .pl-pill{height:36px;padding:0 13px;border:1px solid var(--line);border-radius:999px;font-size:14px}.planif .pl-icon{display:grid;place-items:center;width:36px;height:36px;flex:none;border:1px solid var(--line);border-radius:9px;font-size:20px;line-height:1}.planif .pl-new{background:var(--accent);border-color:var(--accent);color:#fff;font-size:20px}
    .planif .pl-bar select{height:36px;max-width:190px;padding:0 8px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);font-size:14px;font-family:inherit}.pl-views{display:flex;padding:3px;border:1px solid var(--line);border-radius:999px}.planif .pl-views button{height:30px;padding:0 13px;border-radius:999px;font-size:14px;color:var(--soft)}.planif .pl-views .is-active{background:var(--ink);color:var(--bg);font-weight:650}
    .pl-scroll{flex:1;min-height:0;overflow:auto;position:relative;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.pl-top{position:sticky;top:0;z-index:4;background:var(--bg);border-bottom:1px solid var(--line)}.pl-row{display:grid;grid-template-columns:54px repeat(var(--days),minmax(0,1fr))}.pl-gutter{font-size:14px;color:var(--soft);padding:5px 5px;text-align:right}.planif .pl-head{padding:8px 5px;border-left:1px solid var(--line);font-size:14px;color:var(--soft)}.pl-head strong{font-size:16px;color:var(--ink)}.pl-head i{margin-left:5px;font-style:normal;font-size:14px;color:var(--warm)}.pl-head.is-today strong{display:inline-grid;place-items:center;min-width:26px;height:26px;border-radius:50%;background:var(--accent);color:#fff}
    .pl-row .pl-cycles{grid-column:2/-1}.pl-cycles{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px 0;padding:2px 0}[style*="--days:1"] .pl-cycles{grid-template-columns:minmax(0,1fr)}.planif .pl-cycle{min-height:22px;margin:0 2px;padding:2px 8px;border-radius:5px;background:var(--c);color:var(--t-ink);font-size:14px;font-weight:650;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.pl-allday{min-height:26px;padding:2px;border-left:1px solid var(--line);display:grid;gap:2px;align-content:start}
    .pl-hours{height:calc(var(--hours)*56px)}.pl-times{display:grid;grid-template-rows:repeat(var(--hours),1fr);padding:0 5px}.pl-times span{transform:translateY(-7px)}.pl-times span:first-child{transform:none}.pl-col{position:relative;border-left:1px solid var(--line);background-image:linear-gradient(var(--line) 1px,transparent 1px);background-size:100% 56px;cursor:cell}.pl-col.is-today{background-color:var(--hover)}.pl-now{position:absolute;left:0;right:0;border-top:2px solid #f07f7d;z-index:2;pointer-events:none}.is-drop{background-color:var(--drop)!important}
    .planif .pl-event{display:block;min-width:0;overflow:hidden;padding:5px 8px;border-radius:6px;background:var(--c);color:var(--t-ink);text-align:left;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.planif .pl-event[data-plan-drag]{cursor:grab}.pl-event b{display:flex;align-items:center;gap:5px;min-width:0;font-size:14px;font-weight:650;line-height:1.35}.pl-event b span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pl-event small{display:block;margin-top:2px;font-size:14px;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.planif .pl-event.is-block{position:absolute;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;border:1px solid var(--bg);z-index:1}.pl-event.is-short small,.pl-event.is-chip small{display:none}.planif .pl-event.is-chip{width:100%;padding:2px 5px}.planif .pl-event.is-line{display:flex;align-items:center;justify-content:space-between;gap:13px;width:100%;padding:8px 13px}.pl-event.is-line b{font-size:14px}.pl-event.is-line small{margin:0;font-size:14px;flex:none}.planif .is-dragging{opacity:.4}
    .planif .pl-content{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:26px;padding:2px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--ink);font-size:14px;font-weight:650;cursor:pointer}.planif .pl-content:hover{border-color:var(--ink)}.pl-content .line-ico{flex:none;width:15px;height:15px}.pl-item{display:flex;align-items:stretch;gap:3px;width:100%;min-width:0}.planif .pl-item .pl-event{flex:1;width:auto}.pl-cell .pl-content,.pl-allday .pl-content{flex:none;min-height:0;padding:0 5px}.pl-cell .pl-content span,.pl-allday .pl-content span,.pl-content.is-small span{display:none}.planif .pl-content.on-block{position:absolute;z-index:2;transform:translateY(calc(-100% - 5px));box-sizing:border-box}
    .pl-month{display:flex;flex-direction:column}.pl-month-head,.pl-week-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.pl-month-head{position:sticky;top:0;z-index:3;background:var(--bg);border-bottom:1px solid var(--line)}.pl-month-head span{padding:8px;font-size:14px;color:var(--soft)}.pl-week{flex:1 0 auto;display:flex;flex-direction:column;border-bottom:1px solid var(--line)}.pl-week-days{flex:1}.pl-cell{display:grid;gap:3px;align-content:start;min-width:0;min-height:104px;padding:5px;border-left:1px solid var(--line);cursor:cell}.pl-cell.is-out{opacity:.45}.planif .pl-num{justify-self:start;min-width:26px;height:26px;border-radius:50%;font-size:14px}.pl-cell.is-today .pl-num,.pl-agenda-date.is-today strong{background:var(--accent);color:#fff}.planif .pl-more{font-size:14px;color:var(--soft);text-align:left;padding:2px 5px}
    .pl-agenda{padding:13px;display:grid;gap:13px;align-content:start}.pl-agenda-day{display:grid;grid-template-columns:76px minmax(0,1fr);gap:8px;border-top:1px solid var(--line);padding-top:13px}.pl-agenda-day>div{display:grid;gap:5px}.planif .pl-agenda-date{display:grid;justify-items:center;align-content:start;font-size:14px;color:var(--soft)}.pl-agenda-date strong{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;font-size:20px;color:var(--ink)}
    .pl-season{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:21px 21px;padding:21px;align-content:start}.planif .pl-mini-title{padding:0;font-size:16px;font-weight:650;text-transform:capitalize}.pl-mini p{margin:3px 0 8px;font-size:14px;color:var(--soft)}.pl-mini-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.planif .pl-mini-grid button{height:28px;padding:0;border-radius:5px;font-size:14px;color:var(--soft)}.planif .pl-mini-grid .has-event{background:var(--c);color:var(--t-ink);font-weight:650}.planif .pl-mini-grid .is-today{outline:2px solid var(--ink)}
    .pl-strip{display:grid;grid-template-columns:repeat(7,1fr);border-bottom:1px solid var(--line);padding:5px}.planif .pl-strip button{display:grid;justify-items:center;gap:3px;padding:5px 0;border-radius:9px;font-size:14px;color:var(--soft)}.pl-strip strong{font-size:16px;color:var(--ink)}.planif .pl-strip .is-active{background:var(--ink)}.pl-strip .is-active,.pl-strip .is-active strong{color:var(--bg)}.pl-strip i{display:flex;gap:3px;height:5px}.pl-strip u{width:5px;height:5px;border-radius:50%}
    .pl-strip+.pl-scroll .pl-top>.pl-row:first-child{display:none}
    .pl-undo{position:absolute;left:50%;bottom:16px;z-index:8;transform:translateX(-50%);display:flex;align-items:center;gap:13px;width:max-content;max-width:calc(100% - 24px);padding:8px 13px 8px 21px;border-radius:10px;background:var(--ink);color:var(--bg);font-size:14px}.planif .pl-undo button{padding:8px 13px;border-radius:7px;background:var(--bg);color:var(--ink);font-weight:650;font-size:14px}
    .pl-ghost{position:fixed;left:0;top:0;z-index:9999;max-width:290px;padding:8px 13px;border-radius:8px;color:var(--t-ink);font:650 14px var(--f),'Segoe UI',system-ui,sans-serif;pointer-events:none;box-shadow:0 8px 24px #0006}.pl-dragging,.pl-dragging *{cursor:grabbing!important;user-select:none;-webkit-user-select:none}
    .pl-colors{display:flex;flex-wrap:wrap;gap:8px;margin:13px 0;padding:0;border:0}.pl-colors legend{margin-bottom:5px;color:var(--t-ink2);font-size:14px}.pl-colors label{position:relative;cursor:pointer}.pl-colors input{position:absolute;opacity:0;width:32px;height:32px;margin:0}.pl-colors i{display:block;width:32px;height:32px;border-radius:50%}.pl-colors input:checked+i{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--t-ink)}.pl-colors input:focus-visible+i{outline:2px solid #1760a8;outline-offset:4px}
    .pl-new-list{display:grid;gap:8px;margin-top:13px}.pl-new-list button{display:flex;align-items:center;gap:13px;min-height:52px;padding:8px 13px;border:1px solid var(--t-line);border-radius:10px;background:#fff;color:var(--t-ink);text-align:left;cursor:pointer}.pl-new-list button:hover{background:var(--t-bg)}.pl-new-list strong,.pl-new-list small{display:block}.pl-new-list strong{font-size:14px}.pl-new-list small{color:var(--t-mut);font-size:14px}.pl-new-list .line-ico{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8}
    html body dialog.pl-pop,html body dialog.pl-pop button{font-family:var(--f),'Segoe UI',system-ui,sans-serif}html body dialog.pl-pop{width:min(350px,calc(100vw - 20px));padding:0;border:1px solid var(--t-line);border-radius:12px;background:#fff;color:var(--t-ink);overflow:hidden}dialog.pl-pop::backdrop{background:#0003}.pl-pop header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 8px 8px 13px;background:var(--c);color:var(--t-ink)}.pl-pop header strong{display:flex;align-items:center;gap:8px;font-size:16px}.pl-pop header button{width:36px;height:36px;border:0;background:none;color:inherit;font-size:20px;cursor:pointer}.pl-pop .line-ico{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8}.pl-pop ul{display:grid;gap:13px;margin:0;padding:13px;list-style:none;max-height:45vh;overflow:auto}.pl-pop li{display:flex;gap:8px;font-size:14px;line-height:1.4}.pl-pop li span::first-letter{text-transform:none}.pl-pop li .line-ico{color:var(--t-ink2)}.pl-pop footer{display:flex;flex-wrap:wrap;gap:8px;padding:13px 13px;border-top:1px solid var(--t-line)}.pl-pop footer button{min-height:36px;padding:0 13px;border:1px solid var(--t-line);border-radius:8px;background:none;color:var(--t-ink);font-size:14px;cursor:pointer}.pl-pop footer .is-main{background:var(--t-ink);color:#fff;font-weight:650}
    @media(max-width:1080px){.pl-bar{flex-wrap:wrap}.planif{grid-template-columns:250px minmax(0,1fr)}}
    @media(max-width:760px){.planif,.planif.side-closed{display:block;height:max(460px,calc(100dvh - var(--pl-top,120px) - 62px - env(safe-area-inset-bottom)))}.pl-main{height:100%}.pl-side,.planif.side-closed .pl-side{display:none}.planif.sheet-open .pl-side{display:flex;position:absolute;inset:0;z-index:10;border:0}.planif .pl-icon.pl-sheet-close{display:grid;width:40px;height:40px}.planif .pl-chip{min-height:40px;font-size:14px;padding:8px 13px 8px 13px}.planif .pl-add{width:34px;height:34px}
      .pl-bar{gap:5px;padding:8px}.pl-bar h2{order:1;flex:1 0 100%;margin:0 2px;font-size:16px;white-space:normal}.planif .pl-bar select{flex:1;min-width:0;font-size:14px}.planif .pl-pill{padding:0 8px}.pl-views{order:2;width:100%}.planif .pl-views button{flex:1;padding:0;font-size:14px}.pl-row{grid-template-columns:44px repeat(var(--days),minmax(0,1fr))}.planif .pl-head{padding:8px 0;font-size:14px}.pl-head strong{display:block}.pl-head i{display:none}.pl-gutter{font-size:12px;padding:5px 3px}.pl-cell{min-height:86px;padding:2px}.planif .pl-event.is-chip{padding:2px 3px}.pl-event.is-chip .line-ico{display:none}[style*="--days:7"] .pl-event{padding:3px}[style*="--days:7"] .pl-event b{font-size:12px}[style*="--days:7"] .pl-event b span{white-space:normal}[style*="--days:7"] .pl-event .line-ico,[style*="--days:7"] .pl-event small,[style*="--days:7"] .pl-content span,.pl-month .pl-content{display:none}[style*="--days:7"] .pl-content{min-width:26px;padding:0}.pl-month .pl-event b{font-size:12px}.pl-agenda-day{grid-template-columns:52px minmax(0,1fr)}.pl-season{grid-template-columns:1fr 1fr;gap:21px 13px;padding:13px}.planif .pl-mini-grid button{height:24px;font-size:12px}.pl-undo{width:calc(100% - 20px);justify-content:space-between}
      html body dialog.pl-pop{width:100vw;max-width:100vw;margin:auto 0 0;border-radius:16px 16px 0 0}.pl-pop footer{padding-bottom:calc(13px + env(safe-area-inset-bottom))}.pl-pop footer button{min-height:44px;flex:1 1 40%}}
  </style>`);

  // ═══════════════ Préparation physique (onglets de la Planification) ═══════════════
  // Tout est réservé au staff et rangé dans app_settings, une ligne par élément : plan_cyc_ (blocs), plan_wk_ (base des propositions de séances),
  // plan_exo_ (exercices), plan_bt_ (modèles de bloc), plan_mrk_ (vacances, tests), plan_s_ (contenu et RPE prévu d’une séance),
  // plan_r_ (retour de blessure), plan_adapt (décisions par joueur). Une séance « prévue » (plan_evt_, kind = draft) n’est pas
  // visible des joueurs tant qu’elle n’est pas publiée.
  const PLAN_QUALITIES = {
    aerobie: ['Puissance aérobie', 'bleu', ['Endurance']], capacite: ['Capacité aérobie', 'ciel', ['Endurance']], vitesse: ['Vitesse / Vivacité', 'rouge', ['Vitesse']], explosivite: ['Explosivité', 'vert', ['Force bas']],
    force: ['Force', 'orange', ['Force haut', 'Force bas']], renfo: ['Renforcement musculaire', '#c9a27e', ['Force haut', 'Force bas']],
    appuis: ['Appuis et agilité', 'violet', ['Agilité']], coordination: ['Coordination', 'rose', []], mobilite: ['Mobilité et prévention', 'turquoise', []],
    recup: ['Récupération', 'menthe', []], technique: ['Technico-tactique', 'jaune', []],
  };
  const PLAN_QUALITY_TESTS = { aerobie: ['vmi'], capacite: ['vmi'], vitesse: ['t10', 't30'], explosivite: ['cmj_h'], force: ['cmj_h', 'pompes'], renfo: ['pompes'], appuis: ['a505'] };
  const PLAN_PHASES = [['warm', 'Échauffement'], ['speed', 'Vitesse et appuis'], ['strength', 'Force et prévention'], ['aerobic', 'Aérobie'], ['game', 'Jeu et technique'], ['cool', 'Retour au calme'], ['tests', 'Tests et mesures']];
  const PLAN_PHASE_OF = { aerobie: 'aerobic', capacite: 'aerobic', vitesse: 'speed', explosivite: 'speed', renfo: 'strength', appuis: 'speed', force: 'strength', mobilite: 'strength', coordination: 'warm', recup: 'cool', technique: 'game' };
  const PLAN_MODULES = [['cal', 'Calendrier'], ['annual', 'Blocs'], ['exos', 'Exercices'], ['players', 'Groupe']];
  const PLAN_GROUP = [['players', 'Suivi'], ['tests', 'Tests'], ['courses', 'Courses']]; // sous-pages de « Groupe »
  const PLAN_MATCH_RPE = 8;
  const PLAN_DEFAULT_RPE = 6;
  const PLAN_LEVELS = { normal: ['Comme le groupe', 'Séance complète.'], light: ['Volume réduit', 'Environ 20 % de répétitions en moins, même qualité.'], adapted: ['Séance adaptée', 'Moins de sauts, de sprints et de freinages. Garder technique, mobilité et gainage.'], indiv: ['Programme individuel', 'Hors du groupe, selon les étapes de reprise.'] };
  const PLAN_RETURN_STAGES = [['Soins et mobilité', 'Marche et mobilité sans douleur, accord du médical.'], ['Course en ligne', 'Course continue puis accélérations progressives, sans douleur pendant ni le lendemain.'], ['Appuis et intensité', 'Changements de direction, freinages, sauts, sprints à pleine vitesse.'], ['Retour partiel au groupe', 'Échauffement et jeu sans opposition, puis avec opposition réduite.'], ['Retour complet', 'Au moins une semaine complète d’entraînement avant un match.']];
  // Les consignes sont rangées dans les cases de la fiche : but(s), comportements attendus, variables, critères de réussite.
  const CLUB_OBJECTIVES = { warm: 'Préparer le corps à l’effort', aerobie: 'Développer la puissance aérobie', capacite: 'Développer la capacité aérobie', explosivite: 'Puissance et explosivité (pliométrie)', renfo: 'Renforcement musculaire et gainage', vitesse: 'Vivacité et vitesse', appuis: 'Vivacité et vitesse, avec changements de direction', force: 'Puissance et explosivité (pliométrie)', technique: 'Travail technique', d3: 'Préparer le corps à l’effort, notion de cadrage', d4: 'Préparer le corps à l’effort, notion de cadrage et couverture', d5: 'Préparer le corps à l’effort, ressortir de la pression adverse', d19: 'Préparer le corps à l’effort, appui-remise et contrôle orienté', d47: 'Travail aérobie associé à la technique', d48: 'Travail aérobie associé : jeu réduit et haute intensité', d49: 'Travail aérobie associé : jeu réduit et haute intensité', d50: 'Puissance aérobie intégrée au jeu', d51: 'Répéter des sprints (RSA)', d74: 'Renforcement musculaire et gainage', d80: 'Travail de finition', d81: 'Travail de finition', d82: 'Travail de finition', d83: 'Travail de finition', d84: 'Travail de finition', d85: 'Conserver dans un espace réduit', d86: 'Jouer dans les intervalles et entre les lignes', d87: 'Jouer dans les intervalles et entre les lignes', d88: 'Empêcher l’adversaire de ressortir le ballon d’une zone', d89: 'Créer de la densité autour du porteur adverse sur le côté', d90: 'Enfermer l’équipe adverse sur le côté', d99: 'Mesurer la VMI' };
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
  const EXO_IMAGES = new URL('assets/exos/', source || window.location.href).href;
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
  const planRow = (key) => (app.admin.planRows || []).find((row) => row.key === key)?.value || null;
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
  // Base des propositions de séances (1 match, 2 matchs, sans match), avec les réglages déjà enregistrés par le staff. Plus d’écran pour les modifier.
  const planWeeks = () => { const list = mergeDefaults(PLAN_DEFAULT_WEEKS, 'plan_wk_'); return list.length ? list : PLAN_DEFAULT_WEEKS; };
  const planMarkers = () => planRows('plan_mrk_').map((item) => ({ ...item, color: paintOf('marker', item.id, item.type === 'tests' ? 'ciel' : 'jaune') })).sort((a, b) => a.from.localeCompare(b.from));
  const planBlocs = () => planCycles().map((item) => ({ ...item, secondary: item.secondary || [], weeks: Math.max(1, Math.ceil((dayDiff(mondayOf(item.from), item.to) + 1) / 7)) }));
  const blocFactors = (bloc) => blockFactors(bloc.weeks, bloc.progress || 0, !!bloc.deload);
  const minutesOf = (parts) => (parts || []).reduce((sum, part) => sum + (Number(part.minutes) || 0), 0);
  const shortDay = (key) => planDay(key, { weekday: 'short', day: 'numeric', month: 'short' });
  const weekLabel = (monday) => `${planDay(monday, { day: 'numeric', month: 'short' })} – ${planDay(shiftDays(monday, 6), { day: 'numeric', month: 'short' })}`;

  // Séances (réelles et prévues) avec leur charge ; « known » : RPE enregistré, sinon estimation.
  function planTrainings() {
    const templates = new Map(planTemplates().filter((item) => item.kind === 'session').map((item) => [nameKey(item.title), item]));
    const real = app.admin.sessions.filter((session) => !isMatch(session)).map((session) => {
      const meta = sessionMeta(session.id) || {};
      return { kind: 'session', id: session.id, date: session.session_date, title: session.title, start: timeText(session.start_time), duration: session.duration_minutes || 90, rpe: Number(meta.rpe) || templates.get(nameKey(session.title))?.rpe || PLAN_DEFAULT_RPE, known: !!meta.rpe, quality: meta.quality || '', parts: meta.parts || [], sheet: meta.sheet, raw: session };
    });
    const drafts = planRows('plan_evt_').filter((item) => item.kind === 'draft' && item.date).map((item) => ({ kind: 'draft', id: item.id, date: item.date, title: item.title, start: item.start || '', duration: item.duration, rpe: item.rpe, known: true, quality: item.quality || '', parts: item.parts || [], sheet: item.sheet, bloc: item.bloc || '', location: item.location || '', raw: item }));
    return [...real, ...drafts].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  }
  const planMatchDays = () => new Set([...(app.admin.matches || []).map((match) => match.match_date), ...app.admin.sessions.filter(isMatch).map((session) => session.session_date)]);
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
    const dates = new Map(app.admin.sessions.map((session) => [session.id, session.session_date]));
    const bySession = new Map();
    app.admin.workloadResponses.forEach((row) => { if (row.training_load != null && dates.has(row.session_id)) (bySession.get(row.session_id) || bySession.set(row.session_id, []).get(row.session_id)).push(Number(row.training_load)); });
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
    const phone = planPhone();
    const today = todayKey();
    const order = blocs.filter(visible);
    const blocCard = (bloc) => {
      const now = bloc.from <= today && bloc.to >= today;
      const week = Math.floor(dayDiff(mondayOf(bloc.from), today) / 7) + 1;
      return `<button type="button" class="pp-card" style="--c:${planColor(bloc.color)}" data-prep="bloc" data-id="${html(bloc.id)}"><strong>${html(bloc.title)}</strong><span>${html(shortDay(bloc.from))} – ${html(shortDay(bloc.to))} · ${plural(bloc.weeks, 'semaine')}</span><span>${bloc.quality ? html(qualityName(bloc.quality)) : 'Qualité à choisir'}</span>${now ? `<span class="pp-now"><b>Semaine ${week} sur ${bloc.weeks}</b><i><u style="width:${Math.min(100, (week / bloc.weeks) * 100)}%"></u></i></span>` : ''}</button>`;
    };
    const blocGroup = (title, list) => (list.length ? `<h4 class="pp-group">${title}</h4><div class="pp-cards">${list.map(blocCard).join('')}</div>` : '');
    const done = order.filter((bloc) => bloc.to < today);
    const blocList = `<section class="pp-section"><h3>Blocs de la saison</h3>${order.length ? `${blocGroup('En cours', order.filter((bloc) => bloc.from <= today && bloc.to >= today))}${blocGroup('À venir', order.filter((bloc) => bloc.from > today))}${done.length ? `<details class="pp-details"><summary>Blocs terminés (${done.length})</summary><div class="pp-cards">${done.map(blocCard).join('')}</div></details>` : ''}` : '<p class="pl-empty">Aucun bloc pour l’instant.</p><button type="button" class="pp-btn is-main" data-prep="bloc-new" data-w>+ Nouveau bloc</button>'}</section>`;
    const watch = `<section class="pp-section"><h3>À surveiller</h3>${alertList(loads.alerts)}</section>`;
    const grid = `<div class="an-scroll"><div class="an-grid-box" style="--n:53"><div class="an-row an-months"><div class="an-label"></div><div class="an-track">${months.map((item) => `<span style="grid-column:span ${item.count}">${html(planDay(`${item.month}-15`, { month: item.count > 2 ? 'long' : 'short' }))}</span>`).join('')}</div></div><div class="an-row an-weeks"><div class="an-label">Semaine du</div><div class="an-track">${mondays.map((monday) => `<button type="button" class="${monday === thisWeek ? 'is-now' : ''}" data-prep="goto-week" data-id="${monday}" title="${html(weekLabel(monday))}">${Number(monday.slice(8))}</button>`).join('')}</div></div>${row('Matchs', games)}${row('Vacances, tests', [...markers, ...sessionTestDays()].filter(visible).map((item) => `<button type="button" class="an-bar an-marker" style="--c:${planColor(item.type === 'tests' ? 'ciel' : 'jaune')};${place(item.from, item.to)}" data-prep="marker" data-id="${html(item.id)}" title="${html(`${item.title} · ${shortDay(item.from)} – ${shortDay(item.to)}`)}">${html(item.title)}</button>`).join(''))}${qualities}<div class="an-row an-load"><div class="an-label"><strong>Charge</strong><small>UA / semaine</small>${scale}</div><div class="an-chart-box">${chart}</div></div></div></div>
<div class="an-legend"><span><i class="k-real"></i>Réelle (moyenne par joueur)</span><span><i class="k-plan"></i>Prévue</span><span><i class="k-target"></i>Visée par le bloc</span><output id="an-tip">Survole ou touche une semaine pour voir ses chiffres.</output></div>
<details class="pp-details"><summary>Voir les chiffres et la méthode</summary><p>Charge = durée × RPE. Une séance sans RPE enregistré compte ${PLAN_DEFAULT_RPE}/10, un jour de match 80 min à ${PLAN_MATCH_RPE}/10. Pour les semaines passées, la charge prévue n’apparaît que si un RPE avait été enregistré.</p>${table ? `<div class="pp-table"><table><thead><tr><th>Semaine</th><th>Visée</th><th>Prévue</th><th>Réelle</th></tr></thead><tbody>${table}</tbody></table></div>` : ''}</details>`;
    return `<div class="pp-head"><div><h2>${html(`Saison ${start.slice(0, 4)}-${Number(start.slice(0, 4)) + 1}`)}</h2>${phone ? '' : '<p>Une ligne par qualité, une colonne par semaine. Touche une ligne pour y poser un bloc.</p>'}</div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="bloc-new" data-w>+ Nouveau bloc</button><button type="button" class="pp-btn" data-prep="marker-new" data-w>+ Vacances</button><button type="button" class="pp-btn" data-prep="testday-new" data-w>+ Tests</button></div></div>
${phone ? `${blocList}${watch}<details class="pp-details an-fold"><summary>Voir la grille et la charge de la saison</summary>${grid}</details>` : `${grid}${watch}${blocList}`}
${models.length ? `<section class="pp-section"><h3>Modèles de bloc</h3><div class="pp-cards">${models.map((model) => `<div class="pp-card" style="--c:${planColor(qualityColor(model.quality))}"><strong>${html(model.title)}</strong><span>${plural(model.weeks, 'semaine')} · ${plural((model.sessions || []).length, 'séance')}</span><span class="pp-actions"><button type="button" class="pp-btn" data-prep="model-use" data-id="${html(model.id)}" data-w>Utiliser</button><button type="button" class="pp-btn" data-prep="model-delete" data-id="${html(model.id)}" data-w>Supprimer</button></span></div>`).join('')}</div></section>` : ''}`;
  }

  // ——— Page d’un bloc : semaines, publication, bilan ———
  const sessionDone = (item) => item.kind === 'session' && item.date <= todayKey() && (app.admin.attendance.some((row) => row.session_id === item.id && row.status === 'present') || app.admin.workloadResponses.some((row) => row.session_id === item.id));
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
    const tests = Object.values(testInfo()).filter((test) => cats.includes(test.cat)).map((test) => ({ test, rows: app.admin.players.filter((player) => player.active).map((player) => ({ player, result: blockProgress(testHistory(player.id, test.key), bloc.from, bloc.to, test.lower) })).filter((item) => item.result) })).filter((item) => item.rows.length);
    const signed = (number) => `${number > 0 ? '+' : ''}${tv(Math.round(number * 100) / 100)}`;
    const testBlocks = tests.map(({ test, rows }) => {
      const better = rows.filter((item) => item.result.better).length;
      return `<details class="pp-details"><summary><strong>${html(test.label)}</strong> : ${better} joueur${better > 1 ? 's' : ''} en progrès sur ${rows.length} · moyenne ${signed(rows.reduce((sum, item) => sum + item.result.delta, 0) / rows.length)} ${html(test.unit)}</summary><div class="pp-table"><table><thead><tr><th>Joueur</th><th>Avant</th><th>Après</th><th>Évolution</th></tr></thead><tbody>${rows.map(({ player, result }) => `<tr><td>${html(player.display_name)}</td><td>${tv(result.start.value)}</td><td>${tv(result.end.value)}</td><td>${signed(result.delta)}${result.better === null ? '' : result.better ? ' · mieux' : ' · moins bien'}</td></tr>`).join('')}</tbody></table></div></details>`;
    }).join('');
    return `<button type="button" class="pp-back" data-prep="back">‹ Blocs de la saison</button><div class="pp-head"><div><h2>${html(bloc.title)}</h2><p>${html(shortDay(bloc.from))} – ${html(shortDay(bloc.to))} · ${plural(bloc.weeks, 'semaine')}</p><p class="pp-tags">${planTag(bloc.quality)}${bloc.secondary.map(planTag).join('')}</p>${bloc.notes ? `<p>${html(bloc.notes)}</p>` : ''}${paintTools('cycle', bloc.id, bloc.color)}</div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="fill" data-w>+ Ajouter des séances</button><button type="button" class="pp-btn" data-prep="testday-new" data-w>Programmer les tests</button><button type="button" class="pp-btn" data-prep="bloc-edit" data-w>Modifier</button><button type="button" class="pp-btn" data-prep="model-save" data-w>Enregistrer comme modèle</button></div></div>
${drafts.length ? `<p class="pp-info">${plural(drafts.length, 'séance')} à publier : le staff les voit, pas les joueurs. Publie-les semaine par semaine.</p>` : ''}<div class="pp-weeks">${weeks}</div>
<section class="pp-section"><h3>Bilan du bloc</h3><div class="pp-two"><div><h4>Volume par qualité</h4><div class="pp-table"><table><thead><tr><th>Qualité</th><th>Prévues</th><th>Faites</th><th>Temps fait</th></tr></thead><tbody>${volumeRows || '<tr><td colspan="4">Aucune séance classée.</td></tr>'}</tbody></table></div>${unknown ? `<p class="pl-empty">${plural(unknown, 'séance')} sans qualité : précise-la dans son contenu.</p>` : ''}</div><div><h4>Tests avant et après</h4>${testBlocks || `<p class="pl-empty">${cats.length ? `Pas encore de joueur testé avant et après ce bloc (${html(cats.join(', '))}). Il faut un test dans les 6 semaines avant ou la première semaine, puis un autre jusqu’à 2 semaines après la fin.` : 'Pas de test lié à cette qualité.'}</p>`}</div></div><label class="pp-field">Conclusion du staff<textarea rows="3" maxlength="2000" id="bloc-review" ${app.readOnly ? 'disabled' : ''}>${html(bloc.review || '')}</textarea></label><button type="button" class="pp-btn" data-prep="review-save" data-w>Enregistrer la conclusion</button></section>`;
  }
  function openBlocDialog(bloc, preset = {}) {
    const source = bloc || preset;
    const from = source.from || source.date || mondayOf(planState.date);
    const weeks = source.weeks || Math.max(1, Math.round((source.duration || 28) / 7));
    const dialog = openDialog(`<form id="plan-cycle"><h2>${bloc ? 'Modifier le bloc' : 'Nouveau bloc'}</h2><p>Visible par le staff uniquement.</p><label class="secure-field">Nom<input name="title" required maxlength="60" value="${html(source.title || '')}" placeholder="Ex. Développement aérobie 1"></label><div class="measure-fields"><label class="secure-field">Qualité principale<select name="quality">${qualityOptions(source.quality || 'aerobie')}</select></label><label class="secure-field">Première semaine (date)<input type="date" name="from" required value="${html(from)}"></label><label class="secure-field">Nombre de semaines<input type="number" name="weeks" min="1" max="16" required value="${weeks}"></label><label class="secure-field">Charge visée, semaine 1 (UA)<input type="number" name="target" min="0" max="6000" step="50" value="${html(source.target ?? 1600)}"></label><label class="secure-field">Hausse par semaine (%)<input type="number" name="progress" min="0" max="20" value="${html(source.progress ?? 5)}"></label></div><label class="secure-check"><input type="checkbox" name="deload" ${source.deload ?? weeks > 2 ? 'checked' : ''}> Alléger la dernière semaine</label><fieldset class="pp-checks"><legend>Qualités secondaires (2 au plus)</legend>${Object.entries(PLAN_QUALITIES).map(([key, [label]]) => `<label><input type="checkbox" name="secondary" value="${key}" ${(source.secondary || []).includes(key) ? 'checked' : ''}> ${label}</label>`).join('')}</fieldset><label class="secure-field">Objectif<textarea name="notes" rows="2" maxlength="1000">${html(source.notes || '')}</textarea></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${bloc ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer le bloc</button></div></form>`);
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
    const dialog = openDialog(`<form id="plan-marker"><h2>${marker ? 'Modifier les vacances' : 'Vacances'}</h2>${marker ? paintTools('marker', marker.id, marker.color) : ''}<div class="measure-fields"><label class="secure-field">Type<select name="type"><option value="vacances">Vacances</option></select></label><label class="secure-field">Nom<input name="title" maxlength="40" value="${html(marker?.title || '')}" placeholder="Ex. Vacances d’hiver"></label><label class="secure-field">Du<input type="date" name="from" required value="${html(from)}"></label><label class="secure-field">Au<input type="date" name="to" required value="${html(marker?.to || from)}"></label></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${marker ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer les vacances</button></div></form>`);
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

  // Ajout de séances à un bloc : l’appli propose chaque semaine selon les matchs et les jours habituels (planWeeks), aperçu modifiable.
  // Séances du mois : même écran, sans bloc à créer. Un clic les crée pour de vrai ; « Garder en prévu » les réserve au staff.
  const monthName = (key) => planDay(`${key}-15`, { month: 'long', year: 'numeric' });
  function openMonthDialog(key = (todayKey().slice(8) > '20' ? shiftDays(`${todayKey().slice(0, 7)}-28`, 7) : todayKey()).slice(0, 7)) {
    const from = `${key}-01`;
    const to = shiftDays(`${shiftDays(`${key}-28`, 7).slice(0, 7)}-01`, -1);
    openFillDialog({ id: '', title: monthName(key), from, to, month: key, quality: '', secondary: [], weeks: Math.ceil((dayDiff(mondayOf(from), to) + 1) / 7) });
  }
  function openFillDialog(bloc) {
    const weeks = planWeeks();
    const usual = usualTraining(app.admin.sessions);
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
    let start = usual.start || '';
    let place = bloc.month ? app.admin.sessions.find((session) => !isMatch(session) && session.location)?.location || '' : '';
    let rows = [];
    const build = () => {
      rows = blocFactors(bloc).flatMap((factor, index) => {
        const monday = shiftDays(mondayOf(bloc.from), index * 7);
        const week = weeks.find((item) => item.id === chosen[index]);
        const games = matchDays.filter((date) => mondayOf(date) === monday);
        const dates = placeWeek(week.sessions, { monday, match: games.at(-1) || '', previous: matchDays.filter((date) => date < monday && dayDiff(date, monday) <= 7).at(-1) || '', matchDays: games, usualDays: snap ? usual.days : [] });
        return week.sessions.map((item, position) => {
          const date = dates[position];
          // Mois : la qualité et le rattachement viennent du bloc de la saison qui couvre ce jour, s’il y en a un.
          const owner = bloc.month ? planBlocs().find((entry) => entry.from <= date && entry.to >= date) || bloc : bloc;
          const quality = item.quality === 'main' ? owner.quality || '' : item.quality === 'second' ? owner.secondary[0] || owner.quality || '' : item.quality;
          const holiday = holidays.find((entry) => entry.from <= date && entry.to >= date);
          const busy = trainings.find((entry) => entry.date === date) || games.includes(date);
          return { week: index, title: item.title, date, bloc: owner.id, start: item.start || start, duration: Math.max(20, Math.min(180, Math.round((item.duration * factor.duration) / 5) * 5)), rpe: Math.max(2, item.rpe + factor.rpe), quality, parts: templates.find((entry) => nameKey(entry.title) === nameKey(item.title))?.parts || [], sheet: templates.find((entry) => nameKey(entry.title) === nameKey(item.title))?.sheet, on: !holiday && !busy && date >= todayKey(), why: holiday ? holiday.title : busy ? 'jour déjà pris' : date < todayKey() ? 'date passée' : '' };
        }).filter((row) => !bloc.month || row.date.startsWith(bloc.month));
      });
    };
    const dialog = openDialog('<form id="plan-fill"></form>');
    dialog.classList.add('pp-wide');
    const form = one('#plan-fill', dialog);
    const summary = () => {
      const active = rows.filter((row) => row.on);
      const button = one('button[type="submit"].is-create', form);
      button.textContent = `${bloc.month ? 'Créer' : 'Ajouter'} ${plural(active.length, 'séance')}`;
      many('button[type="submit"]', form).forEach((item) => { item.disabled = !active.length; });
      const games = new Set(matchDays);
      const others = trainings.filter((item) => item.date >= shiftDays(bloc.from, -28) && item.date <= bloc.to);
      const monday = mondayOf(bloc.from);
      const list = Array.from({ length: bloc.weeks + 4 }, (_, index) => shiftDays(monday, (index - 4) * 7)).map((key) => ({ monday: key, load: [...others, ...active].filter((item) => mondayOf(item.date) === key).reduce((sum, item) => sum + item.duration * item.rpe, 0) + [...games].filter((date) => mondayOf(date) === key).length * 80 * PLAN_MATCH_RPE }));
      const alerts = planAlerts(list, [...others, ...active, ...[...games].map((date) => ({ date, rpe: PLAN_MATCH_RPE }))]).filter((item) => item.date >= monday && item.date <= bloc.to);
      one('#fill-alerts', form).innerHTML = alertList(alerts).replace('sur les prochaines semaines', 'avec ce programme');
    };
    // Téléphone : une ligne par séance (jour, titre, durée), à toucher pour la modifier. Ordinateur : tous les champs sur la ligne.
    const fillLine = (row) => `<span>${row.date ? html(planDay(row.date, { weekday: 'short', day: 'numeric' })) : 'Sans date'}</span><strong>${html(row.title) || 'Sans nom'}${row.why ? `<small>${html(row.why)}</small>` : ''}</strong><span>${row.duration ? planDuration(row.duration) : '–'}</span>`;
    const openRow = (item, open = true) => { item.classList.toggle('is-open', open); one('.fill-line', item).setAttribute('aria-expanded', open); };
    form.addEventListener('click', (event) => {
      const item = event.target.closest('.fill-line')?.closest('.pp-row');
      if (item) openRow(item, !item.classList.contains('is-open'));
    });
    // Un champ refusé doit être visible pour être corrigé.
    form.addEventListener('invalid', (event) => { const item = event.target.closest('.pp-row'); if (item) openRow(item); }, true);
    const draw = () => {
      form.innerHTML = `${bloc.month ? `<h2>Séances du mois</h2><p>Coche les entraînements à garder et corrige ce qu’il faut. Les jours de match, de vacances ou déjà pris sont décochés.</p><div class="pp-picks"><label>Mois<select data-fill-month>${Array.from({ length: 7 }, (_, index) => { const date = new Date(`${todayKey().slice(0, 7)}-15T12:00:00`); date.setMonth(date.getMonth() + index); return date.toLocaleDateString('sv-SE').slice(0, 7); }).map((key) => `<option value="${key}" ${key === bloc.month ? 'selected' : ''}>${html(monthName(key))}</option>`).join('')}</select></label><label>Heure de début<input type="time" data-all-start value="${html(start)}"></label><label>Lieu<input data-place maxlength="120" value="${html(place)}"></label></div>` : `<h2>Remplir « ${html(bloc.title)} »</h2><p>Les séances seront visibles du staff seulement, jusqu’à leur publication.</p>`}${usual.days.length ? `<label class="secure-check"><input type="checkbox" data-snap ${snap ? 'checked' : ''}> Caler sur vos jours habituels (${usual.days.map((day) => ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][day]).join(', ')})</label>` : ''}<div class="pp-rows">${rows.map((row, index) => `${index === 0 || rows[index - 1].week !== row.week ? `<h3>Semaine ${row.week + 1} · ${html(weekLabel(shiftDays(mondayOf(bloc.from), row.week * 7)))}</h3>` : ''}<div class="pp-row is-fill ${row.on ? '' : 'is-off'}" data-index="${index}"><label class="pp-on"><input type="checkbox" data-f="on" ${row.on ? 'checked' : ''} aria-label="Garder ${html(row.title)}"></label><button type="button" class="fill-line" aria-expanded="false">${fillLine(row)}</button><div class="fill-edit"><label>Séance${row.why ? ` · ${html(row.why)}` : ''}<input data-f="title" maxlength="80" value="${html(row.title)}"></label><label>Date<input data-f="date" type="date" value="${row.date}"></label><label>Heure<input data-f="start" type="time" value="${html(row.start)}"></label><label>Minutes<input data-f="duration" type="number" min="10" max="240" value="${row.duration}"></label><label>RPE<select data-f="rpe">${rpeOptions(row.rpe)}</select></label></div></div>`).join('')}</div><div id="fill-alerts"></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button>${bloc.month ? '<button class="btn button-secondary" type="submit" value="draft">Garder en prévu</button>' : ''}<button class="btn is-create" type="submit" data-bottom value="create">Ajouter</button></div>${bloc.month ? '<p class="secure-muted">« Créer » : les joueurs voient les séances et pourront répondre. « Garder en prévu » : visibles du staff seulement, à publier plus tard. Aucune notification n’est envoyée maintenant.</p>' : ''}`;
      dressForm(dialog);
      summary();
    };
    build();
    draw();
    form.addEventListener('change', (event) => {
      const { target } = event;
      if ('fillMonth' in target.dataset) { dialog.close(); openMonthDialog(target.value); return; }
      if ('allStart' in target.dataset) { start = target.value; rows.forEach((row) => { row.start = start; }); draw(); return; }
      if ('place' in target.dataset) { place = target.value.trim(); return; }
      if ('snap' in target.dataset) { snap = target.checked; build(); draw(); return; }
      const row = rows[target.closest('[data-index]')?.dataset.index];
      const field = target.dataset.f;
      if (!row || !field) return;
      row[field] = field === 'on' ? target.checked : ['duration', 'rpe'].includes(field) ? Number(target.value) : target.value;
      const item = target.closest('.pp-row');
      item.classList.toggle('is-off', !row.on);
      one('.fill-line', item).innerHTML = fillLine(row);
      summary();
    });
    form.onsubmit = async (event) => {
      event.preventDefault();
      const active = rows.filter((row) => row.on);
      const wrong = active.filter((row) => !row.date || !row.title.trim() || !(row.duration >= 10));
      if (wrong.length) { wrong.forEach((row) => openRow(one(`.pp-row[data-index="${rows.indexOf(row)}"]`, form))); planError(dialog, 'Chaque séance a besoin d’un nom, d’une date et d’une durée.'); return; }
      const list = active.map((row) => ({ key: `plan_evt_${planId()}`, value: { kind: 'draft', title: row.title.trim(), date: row.date, start: row.start || null, duration: row.duration, rpe: row.rpe, quality: row.quality, parts: row.parts, sheet: row.sheet, bloc: row.bloc, location: place, color: qualityColor(row.quality) } }));
      const create = bloc.month && event.submitter?.value !== 'draft';
      many('button[type="submit"]', form).forEach((item) => { item.disabled = true; });
      if (!await savePlanRows(list)) { planError(dialog, PLAN_SAVE_ERROR); summary(); return; }
      dialog.close();
      // D’abord enregistrées comme prévues : si la connexion coupe, les séances restantes ne sont pas perdues.
      if (create) { await runPublish(list.map(({ key, value }) => ({ id: key.replace('plan_evt_', ''), ...value }))); return; }
      showPlanUndo(`${plural(list.length, 'séance')} ajoutée${list.length > 1 ? 's' : ''} ${bloc.month ? 'en prévu' : 'au bloc'}.`, async () => { if (await deletePlanRows(list.map((row) => row.key))) renderAdmin(); else toast('Annulation impossible.'); });
      renderAdmin();
    };
  }
  async function savePlanRows(list) {
    const now = new Date().toISOString();
    const { error } = await client.from('app_settings').upsert(list.map((row) => ({ ...row, updated_at: now })));
    if (error) return false;
    const keys = new Set(list.map((row) => row.key));
    app.admin.planRows = [...(app.admin.planRows || []).filter((row) => !keys.has(row.key)), ...list];
    return true;
  }
  async function deletePlanRows(keys) {
    const { error } = await client.from('app_settings').delete().in('key', keys);
    if (error) return false;
    app.admin.planRows = (app.admin.planRows || []).filter((row) => !keys.includes(row.key));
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
    const details = { ...(start === null ? {} : { start_time: minutesToTime(start), end_time: minutesToTime(Math.min(1439, start + item.duration)) }), ...(item.location ? { location: item.location } : {}) };
    if (Object.keys(details).length && app.admin.portalSchemaReady && (await client.from('sessions').update(details).eq('id', id)).error) complete = false;
    await markInjuredInSession(id);
    return complete ? 'ok' : 'partial';
  }
  function publishDrafts(list) {
    if (!list.length) return;
    planConfirm(`Publier ${plural(list.length, 'séance')} ?`, `${list.map((item) => `${shortDay(item.date)} : ${item.title}`).join(' ; ')}. Les joueurs les verront dans leur espace et pourront répondre aux questionnaires. Aucune notification n’est envoyée maintenant ; les rappels habituels partiront le jour de la séance.`, 'Publier', () => runPublish(list));
  }
  async function runPublish(list) {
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
  }
  function openDraftDialog(item, preset = {}) {
    const source = item || preset;
    const dialog = openDialog(`<form id="plan-draft"><h2>${item ? 'Modifier la séance prévue' : 'Séance prévue'}</h2><p>Visible par le staff uniquement, jusqu’à sa publication.</p><label class="secure-field">Nom<input name="title" required maxlength="80" value="${html(source.title || '')}"></label><div class="measure-fields"><label class="secure-field">Date<input type="date" name="date" required value="${html(source.date || planState.date)}"></label><label class="secure-field">Heure<input type="time" name="start" value="${html(source.start || '')}"></label><label class="secure-field">Durée (minutes)<input type="number" name="duration" min="10" max="240" required value="${html(source.duration || 90)}"></label><label class="secure-field">Intensité prévue (RPE)<select name="rpe">${rpeOptions(source.rpe || PLAN_DEFAULT_RPE)}</select></label><label class="secure-field">Qualité<select name="quality">${qualityOptions(source.quality || 'technique')}</select></label></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer la séance</button></div></form>`);
    const form = one('#plan-draft', dialog);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      if (!data.title.trim()) { planError(dialog, 'Donne un nom.'); return; }
      if (!await savePlanRow(`plan_evt_${item?.id || planId()}`, { kind: 'draft', title: data.title.trim(), date: data.date, start: data.start || null, duration: Number(data.duration), rpe: Number(data.rpe), quality: data.quality, color: qualityColor(data.quality), parts: source.parts || [], sheet: source.sheet, bloc: source.bloc || '', location: source.location || '' })) { planError(dialog, PLAN_SAVE_ERROR); return; }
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
  const exoPart = ({ title, sets, reps, rest, minutes, notes, equipment, video, quality, image, prog, tests, objective, goal, behaviors, variables, criteria, space, group, fmt }) => ({ fmt: fmt ? JSON.parse(JSON.stringify(fmt)) : undefined, objective, goal, behaviors, variables, criteria, space, group, sequence: undefined, title, sets, reps, rest, minutes, notes, equipment, video, quality, image, prog: prog ? { ...prog } : undefined, tests: tests ? [...tests] : undefined, load: undefined });
  const exoMatches = () => { const q = searchKey(planState.exoQ); return planExos().filter((item) => (!planState.exoQuality || item.quality === planState.exoQuality) && (!planState.exoPhase || exoPhase(item) === planState.exoPhase) && (!q || searchKey(`${item.title} ${item.equipment} ${item.notes} ${item.objective || ''}`).includes(q))); };
  const exoDose = (item) => [item.sets && item.reps ? `${item.sets} × ${item.reps}` : item.reps || '', item.rest ? `récup. ${item.rest}` : '', item.minutes ? `${item.minutes} min` : ''].filter(Boolean).join(' · ');
  const exoFilters = () => `<div class="pp-filters"><input type="search" data-exo-q placeholder="Rechercher un exercice" aria-label="Rechercher un exercice" value="${html(planState.exoQ)}"><select data-exo-quality aria-label="Qualité travaillée"><option value="">Toutes les qualités</option>${qualityOptions(planState.exoQuality)}</select><select data-exo-phase aria-label="Moment de la séance"><option value="">Toute la séance</option>${PLAN_PHASES.map(([key, label]) => `<option value="${key}" ${key === planState.exoPhase ? 'selected' : ''}>${label}</option>`).join('')}</select></div>`;
  const safeVideo = (url) => (/^https:\/\//i.test(url || '') ? url : '');
  function renderPlanExos() {
    const list = exoMatches();
    return `<div class="pp-head"><div><h2>Exercices</h2><p>${plural(list.length, 'exercice')}, avec tes ateliers et leurs schémas.</p></div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="exo-new" data-w>+ Nouvel exercice</button></div></div>${exoFilters()}<div class="pp-exos">${list.map((item) => `<article class="pp-exo"><button type="button" class="pp-exo-head" data-prep="exo-open" aria-expanded="false"><strong>${html(item.title)}</strong>${planTag(item.quality)}<small>${html(exoDose(item))}</small></button><div class="pp-exo-body">${exoImage(item)}<p class="pp-dose">${html(exoDose(item))}</p>${item.notes ? `<p class="pp-notes">${html(item.notes)}</p>` : ''}${[['goal', 'But'], ['behaviors', 'Attendu'], ['variables', 'Variables'], ['criteria', 'Réussite']].filter(([key]) => item[key]).map(([key, label]) => `<p class="pp-notes"><strong>${label} :</strong> ${html(item[key])}</p>`).join('')}${item.equipment ? `<p class="pp-soft">Matériel : ${html(item.equipment)}</p>` : ''}<div class="pp-actions">${safeVideo(item.video) ? `<a class="pp-btn" href="${html(item.video)}" target="_blank" rel="noopener noreferrer">Voir la vidéo</a>` : ''}<button type="button" class="pp-btn" data-prep="exo-edit" data-id="${html(item.id)}" data-w>Modifier</button><button type="button" class="pp-btn" data-prep="exo-schema" data-id="${html(item.id)}" data-w>Schéma</button></div></div></article>`).join('') || '<p class="pl-empty">Aucun exercice trouvé.</p>'}</div>`;
  }
  // base : exercice existant dont on part pour en créer un nouveau.
  function openExoDialog(original, base) {
    const item = original || base;
    const dialog = openDialog(`<form id="plan-exo"><h2>${original ? 'Modifier l’exercice' : 'Nouvel exercice'}</h2>${original ? '' : `<label class="secure-field">Partir d’un exercice existant<select data-exo-base><option value="">Non, exercice vide</option>${planExos().map((exo) => `<option value="${html(exo.id)}" ${exo.id === base?.id ? 'selected' : ''}>${html(exo.title)}</option>`).join('')}</select></label>`}<label class="secure-field">Nom<input name="title" required maxlength="80" value="${html(item?.title || '')}"></label><div class="measure-fields"><label class="secure-field">Qualité travaillée<select name="quality">${qualityOptions(item?.quality || planState.exoQuality || 'force')}</select></label><label class="secure-field">Moment de la séance<select name="phase">${PLAN_PHASES.map(([key, label]) => `<option value="${key}" ${key === (item ? exoPhase(item) : planState.exoPhase || 'strength') ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="secure-field">Durée totale (minutes)<input type="number" name="minutes" min="1" max="120" required value="${html(item?.minutes || 8)}"></label><label class="secure-field">Séries<input type="number" name="sets" min="1" max="30" value="${html(item?.sets || '')}"></label><label class="secure-field">Répétitions ou durée<input name="reps" maxlength="40" value="${html(item?.reps || '')}" placeholder="Ex. 8 par jambe"></label><label class="secure-field">Récupération<input name="rest" maxlength="40" value="${html(item?.rest || '')}" placeholder="Ex. 60 s"></label><label class="secure-field">Matériel<input name="equipment" maxlength="120" value="${html(item?.equipment || '')}"></label></div><label class="secure-field">Consignes<textarea name="notes" rows="3" maxlength="1000">${html(item?.notes || '')}</textarea></label><label class="secure-field">Lien vidéo (https)<input name="video" type="url" maxlength="400" value="${html(item?.video || '')}" placeholder="https://…"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${original ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer l’exercice</button></div></form>`);
    const form = one('#plan-exo', dialog);
    const pick = one('[data-exo-base]', dialog);
    if (pick) pick.onchange = () => openExoDialog(null, planExos().find((exo) => exo.id === pick.value));
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
      if (!data.title) { planError(dialog, 'Donne un nom.'); return; }
      if (data.video && !safeVideo(data.video)) { planError(dialog, 'Le lien vidéo doit commencer par https://'); return; }
      // Objectif, buts, critères, schéma… ne sont pas dans ce formulaire : ils sont gardés.
      const { id: _, fmt, ...kept } = item || {};
      if (!await savePlanRow(`plan_exo_${original?.id || planId()}`, { ...kept, ...(item?.fmt ? { fmt: Object.fromEntries(Object.entries(item.fmt).filter(([key]) => !(key in data) || data[key] === item[key])) } : {}), ...data, minutes: Number(data.minutes), sets: Number(data.sets) || null })) { planError(dialog, PLAN_SAVE_ERROR); return; }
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
    planState.build = { kind: item.kind, id: item.id, title: item.title, date: item.date, start: item.start, duration: item.duration, rpe: item.rpe, quality: item.quality, parts: orderedParts(item).map(copyPart), sheet: item.sheet ? copyPart(item.sheet) : last ? { number: String(Number(last.sheet.number) + 1) } : {}, dirty: false, back: planState.module };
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
  // ——— Mise en forme du texte des cases ———
  // Le texte reste du texte simple ; la mise en forme est rangée à côté (fmt) : [[longueur, { b, i, u, s, c }], …].
  // b, i, u : gras, italique, souligné ; s : taille (13 = normale) ; c : couleur.
  const cleanStyle = (style) => {
    const out = {};
    ['b', 'i', 'u'].forEach((key) => { if (style?.[key] !== undefined) out[key] = style[key] ? 1 : 0; });
    if (Number(style?.s) >= 6 && Number(style.s) <= 40) out.s = Number(style.s);
    if (/^#[0-9a-f]{6}$/i.test(style?.c || '')) out.c = style.c.toLowerCase();
    return out;
  };
  const cleanRuns = (runs) => (Array.isArray(runs) ? runs.filter((run) => Array.isArray(run) && Number(run[0]) > 0).map(([length, style]) => [Number(length), cleanStyle(style)]) : []);
  // Morceaux [texte, style] d'une case ; ce qui dépasse la mise en forme connue reste normal.
  function textPieces(text, runs) {
    const out = [];
    let at = 0;
    cleanRuns(runs).forEach(([length, style]) => { const part = text.slice(at, at + length); if (part) out.push([part, style]); at += length; });
    if (at < text.length) out.push([text.slice(at), {}]);
    return out;
  }
  function mergePieces(list) {
    const out = [];
    list.forEach(([text, style]) => { if (!text) return; const last = out.at(-1); if (last && JSON.stringify(last[1]) === JSON.stringify(cleanStyle(style))) last[0] += text; else out.push([text, cleanStyle(style)]); });
    return out;
  }
  const piecesRuns = (list) => (list.some(([, style]) => Object.keys(style).length) ? list.map(([text, style]) => [text.length, style]) : undefined);
  const styleCss = (style) => [style.b !== undefined ? `font-weight:${style.b ? 700 : 400}` : '', style.i !== undefined ? `font-style:${style.i ? 'italic' : 'normal'}` : '', style.u ? 'text-decoration:underline' : '', style.s ? `font-size:${style.s}px` : '', style.c ? `--c1:${style.c};--c2:${planColor(style.c)}` : ''].filter(Boolean).join(';');
  const styledSpan = ([text, style]) => (Object.keys(style).length ? `<span class="${style.c ? 'fx-ink' : ''}" style="${styleCss(style)}" data-y="${html(JSON.stringify(style))}">${html(text)}</span>` : html(text));
  const richHtml = (text, runs) => mergePieces(textPieces(String(text ?? ''), runs)).map(styledSpan).join('');
  const cellStyle = (runs) => { const style = cleanRuns(runs)[0]?.[1] || {}; return Object.keys(style).length ? `style="${styleCss(style)}"` : ''; };
  // Case de texte modifiable : on peut mettre en forme une partie du texte seulement.
  const richCell = (attrs, text, runs, label, extra = '') => `<div class="fx-edit ${extra}" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${label}" ${attrs}>${richHtml(text, runs)}${/\n$/.test(text || '') ? '<br>' : ''}</div>`;
  const RICH_MAX = { title: 80, principle: 240 };
  const cellKey = (cell) => cell.dataset.f || cell.dataset.sheet || (cell.matches('[data-sheet-date]') ? 'date' : '');
  function cellOwner(cell) {
    const { build } = planState;
    return build ? cell.dataset.f ? build.parts[Number(cell.dataset.part)] : build.sheet : null;
  }
  function setCellFormat(cell, runs) {
    const owner = cellOwner(cell);
    const fmt = { ...owner.fmt };
    if (runs) fmt[cellKey(cell)] = runs; else delete fmt[cellKey(cell)];
    if (Object.keys(fmt).length) owner.fmt = fmt; else delete owner.fmt;
    planState.build.dirty = true;
  }
  // Relit la case après une frappe : texte, retours à la ligne et mise en forme.
  function readCell(cell) {
    const list = [];
    const walk = (node, style) => {
      if (node.nodeType === 3) { list.push([node.data.replace(/\u00a0/g, ' '), style]); return; }
      if (node.nodeName === 'BR') { list.push(['\n', style]); return; }
      if (/^(DIV|P)$/.test(node.nodeName) && list.length && !/\n$/.test(list.at(-1)[0])) list.push(['\n', {}]);
      let own = style;
      if (node.dataset?.y) try { own = cleanStyle(JSON.parse(node.dataset.y)); } catch { /* style illisible : ignoré */ }
      node.childNodes.forEach((child) => walk(child, own));
    };
    cell.childNodes.forEach((node) => walk(node, {}));
    // Le dernier <br> ne sert qu'à afficher la ligne vide.
    if (cell.lastChild?.nodeName === 'BR') list.pop();
    return mergePieces(list);
  }
  function storeCell(cell, list) {
    const owner = cellOwner(cell);
    if (!owner) return;
    owner[cellKey(cell)] = list.map(([text]) => text).join('');
    setCellFormat(cell, piecesRuns(list));
  }
  function drawCell(cell, list, start, end) {
    const text = list.map(([part]) => part).join('');
    cell.innerHTML = `${list.map(styledSpan).join('')}${/\n$/.test(text) ? '<br>' : ''}`;
    if (start === undefined) return;
    const point = (offset) => {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      let left = offset;
      let node;
      while ((node = walker.nextNode())) { if (left < node.length || (left === node.length && !(text[offset - 1] === '\n' && walker.nextNode() && walker.previousNode()))) return [node, left]; left -= node.length; }
      return [cell, Math.max(0, cell.childNodes.length - (cell.lastChild?.nodeName === 'BR' ? 1 : 0))];
    };
    const range = document.createRange();
    range.setStart(...point(start));
    range.setEnd(...point(end));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
  function cellSelection(cell) {
    const selection = window.getSelection();
    if (!selection.rangeCount || !cell.contains(selection.anchorNode) || !cell.contains(selection.focusNode)) return null;
    const range = selection.getRangeAt(0);
    const length = (node, offset) => { const before = document.createRange(); before.selectNodeContents(cell); before.setEnd(node, offset); const box = document.createElement('div'); box.append(before.cloneContents()); return box.textContent.length + many('br', box).length; };
    return [length(range.startContainer, range.startOffset), length(range.endContainer, range.endOffset)];
  }
  const cutPieces = (list, start, end) => {
    const out = [[], [], []];
    let at = 0;
    list.forEach(([text, style]) => {
      const [a, b] = [Math.max(0, Math.min(text.length, start - at)), Math.max(0, Math.min(text.length, end - at))];
      out[0].push([text.slice(0, a), style]);
      out[1].push([text.slice(a, b), style]);
      out[2].push([text.slice(b), style]);
      at += text.length;
    });
    return out.map((part) => part.filter(([text]) => text));
  };
  function insertText(cell, text) {
    const list = readCell(cell);
    const [start, end] = cellSelection(cell) || [Infinity, Infinity];
    const [before, , after] = cutPieces(list, start, end);
    const size = (items) => items.reduce((sum, [part]) => sum + part.length, 0);
    const room = (RICH_MAX[cellKey(cell)] || 1500) - size(before) - size(after);
    const added = (cellKey(cell) === 'title' ? text.replace(/\s*\n\s*/g, ' ') : text).slice(0, Math.max(0, room));
    if (!added) return;
    const next = mergePieces([...before, [added, before.at(-1)?.[1] || after[0]?.[1] || {}], ...after]);
    storeCell(cell, next);
    drawCell(cell, next, size(before) + added.length, size(before) + added.length);
  }
  // Case en cours et texte sélectionné : gardés quand on touche la barre d'outils.
  const format = { cell: null, range: null };
  const formatCell = () => (format.cell?.isConnected ? format.cell : null);
  const FORMAT_CELLS = '.pl-space .fx-edit, .pl-space .fx input[data-f], .pl-space .fx input[data-sheet], .pl-space .fx input[data-sheet-date]';
  const inFiche = (cell) => cell?.matches?.(FORMAT_CELLS) && !cell.closest('.pp-part-fields,.pp-link');
  function currentStyle(cell) {
    const base = { b: cellKey(cell) === 'title' ? 1 : 0, i: 0, u: 0, s: 13, c: '' };
    if (!cell.matches('.fx-edit')) return { ...base, ...cleanRuns(cellOwner(cell)?.fmt?.[cellKey(cell)])[0]?.[1] };
    const list = readCell(cell);
    const [start, end] = format.range || [0, 0];
    const chosen = start < end ? cutPieces(list, start, end)[1] : list;
    return { ...base, ...chosen[0]?.[1] };
  }
  function applyFormat(change) {
    const cell = formatCell();
    if (!cell) { toast('Touche d’abord une case de la fiche.'); return; }
    const key = cellKey(cell);
    // « Gras » sur une case déjà en gras d'origine (nom de l'exercice) l'enlève vraiment.
    const mix = (style) => { const next = { ...(change ? style : {}), ...change }; ['b', 'i', 'u'].forEach((name) => { if (!next[name] && !(name === 'b' && key === 'title' && next.b === 0)) delete next[name]; }); if (next.s === 13) delete next.s; if (!next.c) delete next.c; return cleanStyle(next); };
    if (cell.matches('.fx-edit')) {
      const list = readCell(cell);
      const total = list.reduce((sum, [text]) => sum + text.length, 0);
      const range = format.range && format.range[0] < format.range[1] ? format.range : null;
      const [before, middle, after] = cutPieces(list, ...(range || [0, total]));
      const next = mergePieces([...before, ...middle.map(([text, style]) => [text, mix(style)]), ...after]);
      storeCell(cell, next);
      const caret = format.range || [total, total];
      cell.focus({ preventScroll: true });
      drawCell(cell, next, ...caret);
      format.range = caret;
    } else {
      const style = mix(currentStyle(cell));
      setCellFormat(cell, Object.keys(style).length ? [[Math.max(1, cell.value.length), style]] : undefined);
      cell.setAttribute('style', styleCss(style));
      cell.classList.toggle('fx-ink', !!style.c);
    }
    showFormat();
  }
  const FONT_SIZES = [9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28];
  const FONT_COLORS = [['#c8102e', 'rouge'], ['#1f5fbf', 'bleu'], ['#1b7f3b', 'vert'], ['#d9620b', 'orange'], ['#7b3fc9', 'violet'], ['#000000', 'noir']];
  const formatBar = () => `<div class="fx-bar" role="toolbar" aria-label="Mise en forme du texte"><button type="button" data-fmt="b" aria-pressed="false" aria-label="Gras" title="Gras (Ctrl+B)"><b>G</b></button><button type="button" data-fmt="i" aria-pressed="false" aria-label="Italique" title="Italique (Ctrl+I)"><i>I</i></button><button type="button" data-fmt="u" aria-pressed="false" aria-label="Souligné" title="Souligné (Ctrl+U)"><u>S</u></button><label>Taille <select data-fmt-size aria-label="Taille du texte">${FONT_SIZES.map((size) => `<option value="${size}" ${size === 13 ? 'selected' : ''}>${size}</option>`).join('')}</select></label><span class="fx-swatches" role="group" aria-label="Couleur du texte"><button type="button" data-fmt-color="" aria-label="Couleur normale" title="Couleur normale">A</button>${FONT_COLORS.map(([color, name]) => `<button type="button" data-fmt-color="${color}" aria-label="${name}" title="${name}" style="--c:${color}"></button>`).join('')}<input type="color" data-fmt-free value="#c8102e" aria-label="Autre couleur" title="Autre couleur"></span><button type="button" data-fmt="clear">Effacer la mise en forme</button><small>Sélectionne des mots, ou touche une case pour tout changer.</small></div>`;
  function showFormat() {
    const bar = one('.fx-bar');
    const cell = formatCell();
    if (!bar || !cell) return;
    const style = currentStyle(cell);
    ['b', 'i', 'u'].forEach((key) => one(`[data-fmt="${key}"]`, bar).setAttribute('aria-pressed', String(!!style[key])));
    const size = one('[data-fmt-size]', bar);
    if (FONT_SIZES.includes(style.s)) size.value = String(style.s);
    many('[data-fmt-color]', bar).forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.fmtColor === (style.c || ''))));
    many('.is-target').forEach((item) => item.classList.toggle('is-target', item === cell));
    cell.classList.add('is-target');
  }
  const targetCell = (event) => { const cell = event.target.closest?.('.fx-edit,input'); if (inFiche(cell) && cell !== formatCell()) { format.cell = cell; format.range = null; showFormat(); } };
  document.addEventListener('focusin', targetCell);
  document.addEventListener('click', targetCell);
  document.addEventListener('selectionchange', () => {
    const cell = formatCell();
    if (!cell || !cell.matches('.fx-edit')) return;
    const range = cellSelection(cell);
    if (range) { format.range = range; showFormat(); }
  });
  // Un appui sur la barre ne doit pas faire perdre la sélection.
  document.addEventListener('mousedown', (event) => { if (event.target.closest?.('.fx-bar button')) event.preventDefault(); });
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('.fx-bar button');
    if (!button) return;
    const cell = formatCell();
    if ('fmtColor' in button.dataset) applyFormat({ c: button.dataset.fmtColor });
    else if (button.dataset.fmt === 'clear') applyFormat(null);
    else applyFormat({ [button.dataset.fmt]: cell && currentStyle(cell)[button.dataset.fmt] ? 0 : 1 });
  });
  document.addEventListener('change', (event) => {
    if (event.target.matches?.('[data-fmt-size]')) applyFormat({ s: Number(event.target.value) });
    else if (event.target.matches?.('[data-fmt-free]')) applyFormat({ c: event.target.value });
  });
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || !/^[biu]$/i.test(event.key) || !inFiche(event.target)) return;
    event.preventDefault();
    const key = event.key.toLowerCase();
    applyFormat({ [key]: currentStyle(event.target)[key] ? 0 : 1 });
  });
  document.addEventListener('beforeinput', (event) => {
    const cell = event.target.closest?.('.fx-edit');
    if (!cell) return;
    if (/^insert(Paragraph|LineBreak)$/.test(event.inputType)) { event.preventDefault(); if (cellKey(cell) !== 'title') insertText(cell, '\n'); }
    else if (/^format/.test(event.inputType)) event.preventDefault();
    else if (event.inputType === 'insertText' && window.getSelection().isCollapsed && cell.textContent.length >= (RICH_MAX[cellKey(cell)] || 1500)) event.preventDefault();
  });
  document.addEventListener('paste', (event) => {
    const cell = event.target.closest?.('.fx-edit');
    if (!cell) return;
    event.preventDefault();
    insertText(cell, (event.clipboardData?.getData('text/plain') || '').replace(/\r\n?/g, '\n'));
  });
  document.addEventListener('drop', (event) => { if (event.target.closest?.('.fx-edit')) event.preventDefault(); });

  const cellPaint = (runs) => `${cellStyle(runs)}${cleanRuns(runs)[0]?.[1].c ? ' class="fx-ink"' : ''}`;
  function ficheHead(item, edit) {
    const sheet = ficheSheet(item);
    const paint = (key) => cellPaint(sheet.fmt?.[key]);
    const cells = FICHE_HEAD.map(([key, label, max]) => `<label class="fx-h is-${key}"><span>${label}</span>${key === 'date' ? (edit ? `<input type="date" data-sheet-date value="${html(item.date)}" ${paint(key)}>` : `<b ${paint(key)}>${html(planDay(item.date, { day: '2-digit', month: '2-digit', year: 'numeric' }))}</b>`) : edit && key === 'principle' ? `${richCell('data-sheet="principle"', sheet.principle, sheet.fmt?.principle, label)}` : edit ? `<input data-sheet="${key}" maxlength="${max}" value="${html(sheet[key] ?? '')}" ${paint(key)}>` : `<b ${key === 'principle' ? '' : paint(key)}>${key === 'principle' ? richHtml(sheet[key], sheet.fmt?.[key]) : html(sheet[key] ?? '')}</b>`}</label>`).join('');
    const gear = FICHE_GEAR.map(([key, label, drawing, width]) => `<label>${ficheIcon(drawing, width)}<span>${label}</span>${edit ? `<input data-sheet="g_${key}" maxlength="40" value="${html(sheet[`g_${key}`] ?? '')}" placeholder="–" ${paint(`g_${key}`)}>` : `<b ${paint(`g_${key}`)}>${html(sheet[`g_${key}`] ?? '')}</b>`}</label>`).join('');
    return `<header class="fx-head"><img class="fx-logo" src="${new URL('../../icon-192.png', EXO_IMAGES).href}" alt="Lyon-La Duchère">${cells}</header><div class="fx-gear">${gear}${FICHE_ARROWS.map(([label, drawing]) => `<div>${ficheIcon(drawing)}<span>${label}</span></div>`).join('')}</div>`;
  }
  function ficheBlock(part, index, edit) {
    const area = (key, label, rows, extra = '') => `<div class="fx-cell ${extra}"><h4>${label}</h4>${key === 'objective' ? (edit ? `${richCell(`data-part="${index}" data-f="title"`, part.title, part.fmt?.title, 'Nom de l’exercice', 'fx-title')}` : `<strong class="fx-title">${richHtml(part.title, part.fmt?.title)}</strong>`) : ''}${edit ? `${richCell(`data-part="${index}" data-f="${key}" style="min-height:${rows * 19 + 14}px"`, part[key], part.fmt?.[key], label)}` : `<div class="fx-text">${richHtml(part[key], part.fmt?.[key])}</div>`}</div>`;
    const small = (key, label, value, extra = '') => `<label class="fx-small"><span>${label}</span>${edit ? `<input data-part="${index}" data-f="${key}" value="${html(value ?? '')}" ${extra || 'maxlength="60"'} ${cellPaint(part.fmt?.[key])}>` : `<b ${cellPaint(part.fmt?.[key])}>${html(value ?? '')}${key === 'minutes' && value ? '’' : ''}</b>`}</label>`;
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
  function renderBuilder() {
    const { build } = planState;
    const live = findTraining(build.kind, build.id);
    if (live) Object.assign(build, { date: live.date, start: live.start, duration: live.duration });
    const total = minutesOf(build.parts);
    const field = (index, key, label, extra = '') => `<label>${label}<input data-part="${index}" data-f="${key}" value="${html(build.parts[index][key] ?? '')}" ${extra}></label>`;
    const select = (index, key, label, options) => `<label>${label}<select data-part="${index}" data-f="${key}">${options}</select></label>`;
    const blocks = build.parts.map((part, index) => `<article class="pp-part fx ${index && part.linked ? 'is-linked' : ''}"><div class="pp-part-head"><strong>Exercice ${index + 1}</strong><span>${part.prog || part.tests ? '' : `<button type="button" class="is-text" data-prep="part-replace" data-id="${index}">Remplacer</button>`}<button type="button" data-prep="part-up" data-id="${index}" aria-label="Monter" ${index ? '' : 'disabled'}>↑</button><button type="button" data-prep="part-down" data-id="${index}" aria-label="Descendre" ${index < build.parts.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="is-text" data-prep="part-remove" data-id="${index}">Retirer</button></span></div>${partIsEmpty(part) ? chooser(index) : ''}${ficheBlock(part, index, true)}${part.tests ? `<div class="pp-tests"><p>${html(part.tests.map((key) => metricName(metricInfo(key))).join(', '))}</p><div class="pp-actions"><button type="button" class="pp-btn" data-prep="part-tests" data-id="${index}">Choisir les tests</button><button type="button" class="pp-btn is-main" data-prep="part-results" data-w>Saisir les résultats</button></div></div>` : ''}${part.prog ? `<p class="pp-soft">Groupes : ${html(progSummary(part.prog))}</p>` : ''}${part.load ? `<div class="pp-soft">${loadSheet(part)}</div>` : ''}<details class="fx-more" data-index="${index}" ${openParts.has(part) ? 'open' : ''}><summary>Réglages : séries, récupération, dose</summary><div class="pp-part-fields">${field(index, 'sets', 'Séries', 'type="number" min="0" max="50"')}${field(index, 'reps', 'Répétitions', 'maxlength="40"')}${field(index, 'rest', 'Récupération', 'maxlength="40"')}${field(index, 'equipment', 'Matériel', 'maxlength="160"')}${select(index, 'phase', 'Moment', PLAN_PHASES.map(([value, name]) => `<option value="${value}" ${value === part.phase ? 'selected' : ''}>${name}</option>`).join(''))}${part.prog ? select(index, 'percent', '% de la VMI', [80, 85, 90, 95, 100, 105, 110, 115, 120].map((value) => `<option ${value === part.prog.percent ? 'selected' : ''}>${value}</option>`).join('')) : part.tests ? '' : select(index, 'loadKey', 'Dose d’après un test', `<option value="">Aucun</option>${loadTests().map((test) => `<option value="${html(test.key)}" ${part.load?.key === test.key ? 'selected' : ''}>${html(metricName(test))}</option>`).join('')}`)}${part.load ? field(index, 'loadPercent', '% du résultat', 'type="number" min="10" max="150" step="5"').replace(/value="[^"]*"/, `value="${Number(part.load.percent) || 70}"`) : ''}</div>${index ? `<label class="pp-link"><input type="checkbox" data-part="${index}" data-f="linked" ${part.linked ? 'checked' : ''}> Enchaîner avec l’exercice précédent</label>` : ''}<button type="button" class="pp-btn" data-prep="part-save" data-id="${index}" data-w>Garder dans la base d’exercices</button></details></article>`).join('');
    const sessions = planState.source === 'sessions';
    const side = `<div class="pp-side"><h3>Ajouter un exercice</h3><div class="pp-switch" role="group" aria-label="Où chercher"><button type="button" data-prep="source" data-id="exos" aria-pressed="${!sessions}">Base d’exercices</button><button type="button" data-prep="source" data-id="sessions" aria-pressed="${sessions}">Séances</button></div>${sessions ? renderSources() : `<div class="pp-actions"><button type="button" class="pp-btn" data-prep="part-empty">+ Vide</button>${app.admin.testsReady ? '<button type="button" class="pp-btn" data-prep="part-tests" data-id="">+ Tests</button>' : ''}${Object.entries(PROG_EXERCISES).map(([key, item]) => `<button type="button" class="pp-btn" data-prep="part-prog" data-id="${key}">${html(item.short)}</button>`).join('')}</div>${exoFilters()}<div class="pp-pick">${exoMatches().map((item) => `<button type="button" data-prep="part-add" data-id="${html(item.id)}" style="--c:${planColor(qualityColor(item.quality))}"><strong>${html(item.title)}</strong><small>${html(exoDose(item))}</small></button>`).join('') || '<p class="pl-empty">Aucun exercice trouvé.</p>'}</div>`}</div>`;
    return `<button type="button" class="pp-back" data-prep="build-close">‹ Retour</button><div class="pp-head"><div><h2>${html(build.title)}</h2><p>${html(shortDay(build.date))}${build.start ? ` à ${html(build.start)}` : ''} · ${build.duration} min prévues</p></div><div class="pp-actions"><button type="button" class="pp-btn is-main" data-prep="build-save" data-w>Enregistrer la séance</button><button type="button" class="pp-btn" data-prep="build-sheet">Fiche terrain</button><button type="button" class="pp-btn" data-prep="build-pdf">PDF</button><button type="button" class="pp-btn" data-prep="build-xlsx">Excel</button><button type="button" class="pp-btn" data-prep="build-template" data-w>En faire un modèle</button>${build.kind === 'session' && app.admin.workReady && !app.readOnly ? `<button type="button" class="pp-btn" data-work="share" data-session="${html(build.id)}">Montrer aux joueurs</button>` : ''}</div></div><div class="pp-build-info"><label>Qualité<select data-build="quality"><option value="">À choisir</option>${qualityOptions(build.quality)}</select></label><label>RPE prévu<select data-build="rpe">${rpeOptions(build.rpe)}</select></label><p id="build-total" class="${total > build.duration ? 'is-over' : ''}">${total} min sur ${build.duration}${total > build.duration ? ' : trop long' : ''}</p></div><div class="pp-builder">${side}<div class="fx-page">${formatBar()}<div class="fx">${ficheHead(build, true)}</div>${blocks || '<p class="pl-empty">Aucun exercice pour l’instant : choisis-en un dans la liste, ou ajoute un bloc vide.</p>'}<button type="button" class="pp-btn fx-add" data-prep="part-empty">+ Ajouter un exercice</button></div></div>`;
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
  const planBoards = new Map(); // dessins faits dans l’appli : on peut les rouvrir
  async function fetchSchemas(ids) {
    const { data } = await client.from('app_settings').select('key,value').in('key', ids.map((id) => `plan_img_${id}`));
    (data || []).filter((row) => row.key.startsWith('plan_img_') && /^data:image\/jpeg;base64,/.test(row.value?.data || '')).forEach((row) => {
      planImages.set(row.key.slice(9), row.value.data);
      if (Array.isArray(row.value.board?.items)) planBoards.set(row.key.slice(9), row.value.board);
    });
  }
  async function loadSchemas(root = document) {
    const waiting = many('img[data-img]:not([src])', root);
    const ids = [...new Set(waiting.map((image) => image.dataset.img))].filter((id) => !planImages.has(id));
    if (ids.length) await fetchSchemas(ids);
    waiting.forEach((image) => { const src = planImages.get(image.dataset.img); if (src) image.src = src; });
    // Schéma dessiné avec des étapes : bouton pour le lire en plein écran.
    many('.fx-field img[data-img]', root).forEach((image) => {
      if (planBoards.get(image.dataset.img)?.steps?.length > 1 && !one('.fx-play', image.parentElement)) image.insertAdjacentHTML('afterend', `<button type="button" class="pp-btn fx-play" data-play="${html(image.dataset.img)}">▶ Animer</button>`);
    });
  }
  async function playSchema(id, title) {
    try {
      await loadTool('tactique');
      const board = planBoards.get(id);
      const base = /^img:([a-z0-9]{1,30})$/.exec(board.base || '')?.[1];
      if (base && !planImages.has(base)) await fetchSchemas([base]);
      window.SuiviTactique.playBoard({ board, title, background: !board.base ? '' : base ? planImages.get(base) : new URL(`${board.base}.jpg`, EXO_IMAGES).href });
    } catch { toast('Animation indisponible. Vérifie ta connexion et réessaie.'); }
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-play]');
    if (!button) return;
    event.preventDefault();
    playSchema(button.dataset.play, one('.fx-title', button.closest('.fx-grid'))?.textContent || '');
  });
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
  // Planche tactique : le dessin est enregistré comme image (fiche, exports) et comme objets (pour le modifier plus tard).
  async function drawSchema(current, done) {
    const own = /^img:([a-z0-9]{1,30})$/.exec(current || '')?.[1];
    try {
      await loadTool('tactique');
      if (own && !planImages.has(own)) await fetchSchemas([own]);
      let board = own ? planBoards.get(own) : null;
      // Dessin posé sur un schéma existant : on repart de l'image d'origine.
      const base = board ? board.base || '' : current;
      const baseId = /^img:([a-z0-9]{1,30})$/.exec(base)?.[1];
      if (baseId && !planImages.has(baseId)) await fetchSchemas([baseId]);
      const background = !base ? '' : baseId ? planImages.get(baseId) : new URL(`${base}.jpg`, EXO_IMAGES).href;
      if (base && !background) throw new Error('fond');
      if (base && !board) board = { v: 1, field: 'half', grass: 'gazon', base, items: [] };
      window.SuiviTactique.openBoard({
        board,
        background,
        confirm: planConfirm,
        formations: Object.fromEntries(Object.keys(FORMATIONS).map((name) => [name, formationSlots(name)])),
        save: async ({ data, board: drawn }) => {
          const id = planId();
          const { error } = await client.from('app_settings').upsert({ key: `plan_img_${id}`, value: { data, board: drawn }, updated_at: new Date().toISOString() });
          if (error) return false;
          planImages.set(id, data);
          planBoards.set(id, drawn);
          done(`img:${id}`);
          return true;
        },
      });
    } catch { toast('Planche tactique indisponible. Vérifie ta connexion et réessaie.'); }
  }
  function openSchemaDialog(current, done) {
    const used = [...new Map([...planExos(), ...planTrainings().flatMap((item) => item.parts)].filter((item) => item.image).map((item) => [item.image, item])).values()];
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>Schéma de l’exercice</h2><div class="pp-actions"><button class="btn" type="button" data-draw="">Dessiner un schéma</button>${current ? `<button class="btn button-secondary" type="button" data-draw="edit">${planBoards.has(current.slice(4)) ? 'Modifier le dessin' : 'Dessiner sur le schéma actuel'}</button>` : ''}<label class="btn button-secondary">Importer une image<input type="file" accept="image/*" hidden></label>${current ? '<button class="btn button-secondary" type="button" data-pick="">Enlever le schéma</button>' : ''}</div><p>Photo, capture d’écran ou dessin. Évite les photos de joueurs. Tu peux aussi reprendre un schéma existant :</p><div class="fx-schemas">${used.map((item) => `<button type="button" data-pick="${html(item.image)}"><img ${schemaSrc(item.image)} alt="" loading="lazy"><small>${html(item.title)}</small></button>`).join('')}</div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button></div></div>`);
    dialog.classList.add('pp-wide');
    loadSchemas(dialog);
    many('[data-draw]', dialog).forEach((button) => { button.onclick = () => { dialog.close(); drawSchema(button.dataset.draw ? current : '', done); }; });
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
  const progPlanFor = (prog) => programmingPlan({ exercise: PROG_EXERCISES[prog.exercise] ? prog.exercise : 'n3030', percent: prog.percent, excluded: new Set(app.admin.players.filter((player) => playerDecision(player).level === 'indiv').map((player) => player.id)) });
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
  // Dose, groupes et relevé de tests, sous chaque exercice (fiche terrain et exports).
  function partExtras(part) {
    const plan = part.prog ? progPlanFor(part.prog) : null;
    const groups = plan ? `<table><thead><tr><th>Groupe</th><th>${plan.config.efforts.map((value) => `${value}"`).join(' / ')}</th><th>Joueurs</th></tr></thead><tbody>${plan.groups.filter((group) => group.members.length).map((group) => `<tr><td>G${group.index + 1}</td><td>${group.distances.map(metres).join(' / ')}</td><td>${group.members.map((member) => html(member.player.display_name)).join(', ')}</td></tr>`).join('')}</tbody></table>${plan.missing.length ? `<p>Sans VMI : ${plan.missing.map((player) => html(player.display_name)).join(', ')}</p>` : ''}` : '';
    const dose = [part.sets && part.reps ? `${part.sets} × ${part.reps}` : '', part.rest ? `récup. ${part.rest}` : '', part.prog ? `${part.prog.percent} % VMI` : ''].filter(Boolean).join(' · ');
    return `${dose && dose !== ficheSequence(part) ? `<p>${html(dose)}</p>` : ''}${part.load ? loadSheet(part) : ''}${groups}${part.tests ? testSheet(part) : ''}`;
  }
  // ——— Fichiers à télécharger ———
  function downloadFile(data, name, type) {
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  // Image convertie en JPEG sur fond blanc, prête à être placée dans un PDF ou un fichier Excel.
  async function exportImage(src, limit = 1000) {
    const image = await new Promise((resolve, reject) => { const item = new Image(); item.onload = () => resolve(item); item.onerror = reject; item.src = src; });
    const scale = Math.min(limit / image.naturalWidth, limit / image.naturalHeight, src.startsWith('data:image/svg') ? 99 : 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL('image/jpeg', 0.88), width: canvas.width, height: canvas.height };
  }
  // Compléments d'un exercice (dose, groupes, relevé) : paragraphes et tableaux.
  function sheetExtras(markup) {
    const box = document.createElement('template');
    box.innerHTML = markup;
    return [...box.content.children].map((node) => (node.matches('table') ? { rows: many('tr', node).map((row) => [...row.children].map((cell) => cell.textContent.trim())) } : { text: node.textContent.trim() })).filter((item) => item.rows?.length || item.text);
  }
  async function ficheData(item) {
    const sheet = ficheSheet(item);
    const cell = (text, runs) => ({ text: String(text ?? ''), runs: cleanRuns(runs) });
    const safe = (src, limit) => exportImage(src, limit).catch(() => null);
    const parts = orderedParts(item);
    const missing = parts.map((part) => /^img:([a-z0-9]{1,30})$/.exec(part.image || '')?.[1]).filter((id) => id && !planImages.has(id));
    if (missing.length) await fetchSchemas(missing);
    const sources = parts.map((part) => (/^img:/.test(part.image || '') ? planImages.get(part.image.slice(4)) : /^[a-z0-9-]{1,30}$/.test(part.image || '') ? new URL(`${part.image}.jpg`, EXO_IMAGES).href : ''));
    const icon64 = (drawing, width = 52) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ficheIcon(drawing, width).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
    const [logo, icons, pictures] = await Promise.all([
      safe(new URL('../../icon-192.png', EXO_IMAGES).href),
      Promise.all([...FICHE_GEAR.map(([, , drawing, width]) => icon64(drawing, width)), ...FICHE_ARROWS.map(([, drawing]) => icon64(drawing))].map((src) => safe(src, 240))),
      Promise.all(sources.map((src) => (src ? safe(src) : null))),
    ]);
    return {
      title: `${item.title} · ${item.date}`,
      lost: sources.filter((src, index) => parts[index].image && !pictures[index]).length,
      logo,
      head: FICHE_HEAD.map(([key, label]) => [label, cell(key === 'date' ? planDay(item.date, { day: '2-digit', month: '2-digit', year: 'numeric' }) : sheet[key], sheet.fmt?.[key])]),
      gear: [...FICHE_GEAR.map(([key, label], index) => [label, cell(sheet[`g_${key}`], sheet.fmt?.[`g_${key}`]), icons[index]]), ...FICHE_ARROWS.map(([label], index) => [label, null, icons[FICHE_GEAR.length + index]])],
      blocks: parts.map((part, index) => {
        const text = (key) => cell(part[key], part.fmt?.[key]);
        const area = (key, label, grow) => ({ label, grow, cells: key === 'objective' ? [{ ...text('title'), bold: true }, text(key)] : [text(key)] });
        return {
          linked: !!(index && part.linked),
          left: [area('objective', 'Objectif'), area('goal', 'But(s)'), area('notes', 'Consignes', true)],
          right: [area('behaviors', 'Comportements attendus', true), area('variables', 'Variables'), area('criteria', 'Critères de réussite')],
          smalls: [['Surface', text('space')], ['Durée', cell(part.minutes ? `${part.minutes}’` : '', part.fmt?.minutes)], ['Séquence', cell(ficheSequence(part), part.fmt?.sequence)], ['Effectif', cell(part.group ?? 'Global', part.fmt?.group)]],
          image: pictures[index],
          extras: sheetExtras(partExtras(part)),
        };
      }),
    };
  }
  async function exportFiche(item, kind, button) {
    if (button) button.disabled = true;
    toast(kind === 'pdf' ? 'Préparation du PDF…' : 'Préparation du fichier Excel…');
    try {
      await loadTool('fiche');
      const fiche = await ficheData(item);
      const number = String(ficheSheet(item).number || '').replace(/[^\w-]/g, '');
      const name = `fiche-seance${number ? `-${number}` : ''}-${item.date}`;
      if (kind === 'pdf') downloadFile(window.SuiviFiche.buildPdf(fiche), `${name}.pdf`, 'application/pdf');
      else downloadFile(window.SuiviFiche.buildExcel(fiche), `${name}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      toast(fiche.lost ? `Fichier téléchargé, mais ${plural(fiche.lost, 'schéma')} n’a pas pu être ajouté.` : 'Fiche téléchargée.');
    } catch (error) {
      console.error(error);
      toast('Export impossible. Vérifie ta connexion et réessaie.');
    } finally { if (button) button.disabled = false; }
  }
  // Fiche terrain : lisible sur téléphone et imprimable. Aucune raison médicale n’y figure.
  function sessionSheet(item) {
    const equipment = [...new Set(item.parts.flatMap((part) => (part.equipment || '').split(',').map((text) => text.trim())).filter((text) => text && text !== 'Aucun').map((text) => text[0].toUpperCase() + text.slice(1)))];
    const blocks = orderedParts(item).map((part, index) => `<div class="fs-part fx">${index && part.linked ? '<p>Enchaîner avec :</p>' : ''}${ficheBlock(part, index, false)}${partExtras(part)}</div>`).join('');
    const adapted = app.admin.players.filter((player) => player.active).map((player) => ({ player, ...playerDecision(player) })).filter((row) => row.level !== 'normal');
    return `<div class="field-sheet"><h2>${html(item.title)}</h2><p>${html(planDay(item.date, { weekday: 'long', day: 'numeric', month: 'long' }))}${item.start ? ` à ${html(item.start)}` : ''} · ${item.duration} min · RPE prévu ${item.rpe}/10${item.quality ? ` · ${html(qualityName(item.quality))}` : ''}</p><div class="fx">${ficheHead(item, false)}</div>${equipment.length ? `<p><strong>Matériel :</strong> ${html(equipment.join(', '))}</p>` : ''}${blocks || '<p>Aucun exercice : ajoute-les dans « Contenu ».</p>'}${adapted.length ? `<h3>Adaptations</h3><ul>${adapted.map((row) => `<li><strong>${html(row.player.display_name)}</strong> : ${PLAN_LEVELS[row.level][0].toLowerCase()}${row.decided ? '' : ' (proposé, à valider)'}${row.note ? ` · ${html(row.note)}` : ''}</li>`).join('')}</ul>` : ''}</div>`;
  }
  // Depuis l’accueil : fiche terrain si elle est remplie, sinon la page pour la préparer.
  function openSessionSheet(id) {
    const training = findTraining('session', id);
    if (!training) return;
    if (training.parts.length || app.readOnly) { openSheet({ ...training, parts: orderedParts(training) }); return; }
    app.activeTab = 'planning';
    planState.module = 'cal';
    planState.date = training.date;
    openBuilder(training);
    window.scrollTo(0, 0);
  }
  function openSheet(item) {
    const markup = sessionSheet(item);
    const dialog = openDialog(`<div class="secure-dialog-content">${markup}<div class="secure-dialog-actions"><button class="btn" type="button" data-export="pdf">PDF</button><button class="btn" type="button" data-export="xlsx">Excel</button><button class="btn button-secondary" type="button" data-print>Imprimer</button><button class="btn button-secondary" type="button" data-action="close-dialog">Fermer</button></div></div>`);
    dialog.classList.add('pp-wide', 'is-fiche');
    many('[data-export]', dialog).forEach((button) => { button.onclick = () => exportFiche(item, button.dataset.export, button); });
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

  // ——— Onglet Composition : créer un onze de départ ———
  const XI_FORMATIONS = {
    ...FORMATIONS,
    '4-4-2 losange': [['DG', 'DC', 'DC', 'DD'], ['MDC'], ['MC', 'MC'], ['MOC'], ['BU', 'BU']],
    '4-3-2-1': [['DG', 'DC', 'DC', 'DD'], ['MC', 'MDC', 'MC'], ['MOC', 'MOC'], ['BU']],
    '4-2-4': [['DG', 'DC', 'DC', 'DD'], ['MC', 'MC'], ['AG', 'BU', 'BU', 'AD']],
    '3-1-4-2': [['DC', 'DC', 'DC'], ['MDC'], ['MG', 'MC', 'MC', 'MD'], ['BU', 'BU']],
    '5-4-1': [['DG', 'DC', 'DC', 'DC', 'DD'], ['MG', 'MC', 'MC', 'MD'], ['BU']],
  };
  // Avec un meneur de jeu, les ailiers sont un peu plus haut que lui.
  const xiSlots = (name) => { const slots = formationSlots(name, XI_FORMATIONS); return slots.some((slot) => slot.code === 'MOC') ? slots.map((slot) => (/^A[GD]$/.test(slot.code) ? { ...slot, y: slot.y - 9 } : slot)) : slots; };
  const XI_KIT = { kit: { p: 'bands', c1: '#ffffff', c2: '#c8102e' }, gk: { p: 'bands', c1: '#ffffff', c2: '#c8102e' } };
  // Un poste peut avoir deux joueurs : « Nael / Anouar ».
  const XI_WHO = ['name', 'number', 'player_id', 'name2', 'player2_id'];
  const xiNobody = () => Object.fromEntries(XI_WHO.map((key) => [key, '']));
  const xiWho = (item) => Object.fromEntries(XI_WHO.map((key) => [key, item[key] || '']));
  const xiFull = (slot) => [slot.name, slot.name2].filter(Boolean).join(' / ');
  const xiState = { compo: null, id: '', dirty: false, selected: -1, q: '', drag: null };
  const newCompo = () => ({ title: 'Lyon-La Duchère U14', subtitle: '', formation: DEFAULT_FORMATION, slots: xiSlots(DEFAULT_FORMATION).map((slot) => ({ ...slot, ...xiNobody() })), subs: [], coach: '', captain: -1, pitch: 'gazon', mark: 'logo', kit: { ...XI_KIT.kit }, gk: { ...XI_KIT.gk } });
  const xiCompo = () => (xiState.compo ||= newCompo());
  const xiPerson = (player) => ({ name: shortName(player.display_name), number: '', player_id: player.id });
  const xiUsed = () => new Set([...xiCompo().slots, ...xiCompo().subs].flatMap((item) => [item.player_id, item.player2_id]).filter(Boolean));
  const xiFree = () => { const used = xiUsed(); const q = searchKey(xiState.q); return app.admin.players.filter((player) => player.active && !used.has(player.id) && (!q || searchKey(player.display_name).includes(q))).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr')); };
  const xiChips = () => xiFree().map((player) => `<button type="button" data-xi-player="${html(player.id)}"><strong>${html(shortName(player.display_name))}</strong><small>${html(player.position || '')}</small></button>`).join('') || '<p class="secure-muted">Tous les joueurs trouvés sont placés.</p>';
  // Nom écrit à la main : relié au joueur de l’effectif s’il est reconnu.
  function xiFind(text, current) {
    const key = searchKey(text).trim();
    if (!key) return null;
    const list = app.admin.players.filter((player) => player.active && [player.display_name, shortName(player.display_name)].some((name) => searchKey(name).trim() === key));
    const used = xiUsed();
    return list.find((player) => player.id === current) || list.find((player) => !used.has(player.id)) || null;
  }
  const xiLogo = () => new URL('../../icon-192.png', EXO_IMAGES).href;
  const xiField = (key, label, value, extra = '') => `<label class="secure-field">${label}<input data-xi="${key}" value="${html(value || '')}" ${extra}></label>`;
  function renderCompo() {
    xiState.left = one('#xi-board')?.scrollLeft || 0;
    const compo = xiCompo();
    const saved = planRows('plan_xi_').sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const matches = [...app.admin.matches].filter((match) => app.admin.matchPlayers.some((row) => row.match_id === match.id && row.status === 'Titulaire')).sort((a, b) => String(b.match_date).localeCompare(String(a.match_date)));
    const share = navigator.canShare ? '<button class="btn button-secondary" type="button" data-xi-do="share">Partager</button>' : '';
    const patterns = (key) => `<label class="secure-field">Motif<select data-xi-kit="${key}.p">${[['bands', 'Bandes en biais'], ['plain', 'Uni'], ['stripes', 'Rayures'], ['hoops', 'Cerceaux'], ['half', 'Moitié'], ['sash', 'Écharpe']].map(([value, label]) => `<option value="${value}" ${value === compo[key].p ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`;
    const kit = (key, label) => `<fieldset class="xi-kit"><legend>${label}</legend><label class="secure-field">Couleur<input type="color" data-xi-kit="${key}.c1" value="${html(compo[key].c1)}"></label><label class="secure-field">2e couleur<input type="color" data-xi-kit="${key}.c2" value="${html(compo[key].c2)}"></label>${patterns(key)}</fieldset>`;
    return `<div class="secure-title xi-head"><h1>Composition</h1><div class="secure-actions">${app.readOnly ? '' : '<button class="btn" type="button" data-xi-do="save">Enregistrer la composition</button>'}<button class="btn button-secondary" type="button" data-xi-do="image">Image</button><button class="btn button-secondary" type="button" data-xi-do="pdf">PDF</button>${app.readOnly ? share : '<button class="btn button-secondary" type="button" data-xi-do="new">Nouvelle</button>'}</div></div>
      <div class="xi-page"><div class="xi-board" id="xi-board"><p class="secure-muted">Chargement du terrain…</p></div><section class="xi-names"><h2>Joueurs</h2>${compo.slots.map((slot, index) => `<label><span>${html(slot.code)}</span><input data-xi-name="${index}" list="xi-roster" maxlength="40" autocomplete="off" aria-label="Joueur au poste ${html(slot.code)}" placeholder="Joueur" value="${html(xiFull(slot))}" ${app.readOnly ? 'disabled' : ''}></label>`).join('')}<datalist id="xi-roster">${xiFree().map((player) => `<option value="${html(shortName(player.display_name))}">`).join('')}</datalist></section></div>${app.readOnly ? '' : '<p class="secure-muted xi-tip">Écris les noms dans la liste, ou touche un maillot. « Nael / Anouar » met deux joueurs au même poste.</p>'}<div class="xi-side">
      <section class="secure-panel"><h2>Remplaçants</h2><div class="xi-chips is-bench" data-xi-bench>${compo.subs.map((item, index) => `<button type="button" data-xi-sub="${index}"><strong>${html(`${item.number ? `${item.number} ` : ''}${item.name}`)}</strong></button>`).join('')}${app.readOnly ? '' : '<button type="button" class="xi-add" data-xi-do="sub">+ Ajouter</button>'}</div>${app.readOnly ? '' : `<h3>Effectif</h3><input type="search" data-xi-q placeholder="Rechercher un joueur" aria-label="Rechercher un joueur" value="${html(xiState.q)}"><div class="xi-chips" data-xi-free>${xiChips()}</div>`}</section>
      ${app.readOnly ? '' : `<section class="secure-panel"><h2>Réglages</h2><div class="xi-fields">${xiField('title', 'Nom de la composition', compo.title, 'maxlength="34"')}${xiField('subtitle', 'Match, date ou lieu', compo.subtitle, 'maxlength="50"')}<label class="secure-field">Système<select data-xi-formation>${Object.keys(XI_FORMATIONS).map((name) => `<option ${name === compo.formation ? 'selected' : ''}>${name}</option>`).join('')}</select></label>${xiField('coach', 'Entraîneur', compo.coach, 'maxlength="40"')}<label class="secure-field">Terrain<select data-xi="pitch"><option value="gazon">Gazon</option><option value="simple" ${compo.pitch === 'simple' ? 'selected' : ''}>Simplifié</option></select></label>${matches.length ? `<label class="secure-field">Reprendre un match<select data-xi-match><option value="">Choisir</option>${matches.slice(0, 40).map((match) => `<option value="${html(match.id)}">${html(`${shortDay(match.match_date)} · ${matchTitle(match)}`)}</option>`).join('')}</select></label>` : ''}</div><label class="secure-field xi-mark">Sur le maillot<select data-xi="mark">${[['logo', 'Logo du club'], ['number', 'Numéro'], ['none', 'Rien']].map(([value, label]) => `<option value="${value}" ${value === compo.mark ? 'selected' : ''}>${label}</option>`).join('')}</select></label><div class="xi-kits">${kit('kit', 'Maillot des joueurs')}${kit('gk', 'Maillot du gardien')}</div><div class="secure-actions"><button class="btn button-secondary" type="button" data-xi-do="reset">Remettre les postes en place</button><button class="btn button-secondary" type="button" data-xi-do="copy">Dupliquer</button>${share}${xiState.id ? '<button class="btn button-secondary" type="button" data-xi-do="delete">Supprimer</button>' : ''}</div></section>`}</div>${saved.length ? `<div class="xi-saved" role="group" aria-label="Compositions enregistrées">${saved.map((item) => `<button type="button" data-xi-open="${html(item.id)}" aria-pressed="${item.id === xiState.id}"><strong>${html(item.title || 'Composition')}</strong><small>${html([item.subtitle, item.formation].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>` : ''}`;
  }
  async function drawCompo() {
    const box = one('#xi-board');
    if (!box) return;
    try { await loadTool('tactique'); } catch { box.innerHTML = '<p class="secure-muted">Terrain indisponible. Vérifie ta connexion et réessaie.</p>'; return; }
    if (!box.isConnected) return;
    // Sur téléphone, le terrain défile : il garde sa position après chaque changement.
    const left = one('svg', box) ? box.scrollLeft : xiState.left || 0;
    box.innerHTML = window.SuiviTactique.compoSvg(xiCompo(), { logo: xiLogo(), edit: !app.readOnly, zoom: box.clientWidth < 600 ? 1.3 : 1 });
    box.scrollLeft = left;
  }
  const xiChanged = () => { xiState.dirty = true; renderAdmin(); };
  // Lignes où placer un joueur dont on connaît seulement le secteur (Gardien, Défenseur, Milieu, Attaquant).
  const XI_LINES = [[/^(GB|gard)/i, /^GB$/], [/^d[ée]f/i, /^D/], [/^mil/i, /^M/], [/^(att|avant)/i, /^(AG|AD|BU)$/]];
  // Les deux joueurs d’un même poste deviennent deux remplaçants.
  const xiSplit = (slot) => [{ name: slot.name, number: slot.number, player_id: slot.player_id }, { name: slot.name2, number: '', player_id: slot.player2_id }].filter((item) => item.name);
  // Premier poste libre du joueur, sinon première place libre, sinon le banc.
  function xiAdd(player, index) {
    const compo = xiCompo();
    let at = index ?? compo.slots.findIndex((slot) => !slot.name && slot.code === player.position);
    const line = XI_LINES.find(([test]) => test.test(player.position || ''))?.[1];
    if (at < 0 && line) at = compo.slots.findIndex((slot) => !slot.name && line.test(slot.code));
    if (at < 0) at = compo.slots.findIndex((slot) => !slot.name && slot.code !== 'GB');
    if (at < 0) compo.subs.push(xiPerson(player));
    else {
      const old = compo.slots[at];
      if (old.name) compo.subs.push(...xiSplit(old));
      Object.assign(old, xiNobody(), xiPerson(player));
    }
    xiChanged();
  }
  function openXiDialog(target) {
    const compo = xiCompo();
    const sub = target === 'sub' || typeof target === 'string';
    const index = sub ? (target === 'sub' ? -1 : Number(target.slice(4))) : target;
    const current = sub ? compo.subs[index] : compo.slots[index];
    const used = xiUsed();
    const list = app.admin.players.filter((player) => player.active && (!used.has(player.id) || [current?.player_id, current?.player2_id].includes(player.id))).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
    const dialog = openDialog(`<form id="xi-player"><h2>${sub ? 'Remplaçant' : `Poste ${html(current.code)}`}</h2><label class="secure-field">Joueur de l’effectif<select name="player"><option value="">Nom libre</option>${list.map((player) => `<option value="${html(player.id)}" ${player.id === current?.player_id ? 'selected' : ''}>${html(player.display_name)}</option>`).join('')}</select></label><div class="measure-fields"><label class="secure-field">Nom affiché<input name="name" maxlength="20" value="${html(current?.name || '')}"></label><label class="secure-field">Numéro<input name="number" maxlength="3" inputmode="numeric" value="${html(current?.number || '')}"></label></div>${sub ? '' : `<label class="secure-field">Deuxième joueur au même poste<input name="name2" maxlength="20" list="xi-roster" autocomplete="off" placeholder="Facultatif, affiché en jaune" value="${html(current?.name2 || '')}"></label><label class="xi-check"><input type="checkbox" name="captain" ${compo.captain === index ? 'checked' : ''}> Capitaine</label>`}<div class="secure-dialog-actions">${current?.name ? `<button class="btn button-secondary" type="button" data-xi-remove>Retirer</button>${sub ? '' : '<button class="btn button-secondary" type="button" data-xi-bench-it>Mettre sur le banc</button>'}` : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Placer le joueur</button></div></form>`);
    const form = one('#xi-player', dialog);
    form.player.onchange = () => { const player = app.admin.players.find((item) => item.id === form.player.value); if (player) { const person = xiPerson(player); form.elements.name.value = person.name; form.number.value = person.number; } };
    const finish = () => { dialog.close(); xiChanged(); };
    const clear = () => { if (sub) compo.subs.splice(index, 1); else { Object.assign(current, xiNobody()); if (compo.captain === index) compo.captain = -1; } };
    form.onsubmit = (event) => {
      event.preventDefault();
      const person = { name: form.elements.name.value.trim(), number: form.number.value.trim(), player_id: form.player.value };
      if (!sub) { person.name2 = form.elements.name2.value.trim(); person.player2_id = xiFind(person.name2, current.player2_id)?.id || ''; if (!person.name && person.name2) Object.assign(person, { name: person.name2, player_id: person.player2_id, name2: '', player2_id: '' }); }
      if (!person.name) { if (current?.name) clear(); finish(); return; }
      if (index < 0) compo.subs.push(person);
      else Object.assign(current, person);
      if (!sub) { if (form.captain.checked) compo.captain = index; else if (compo.captain === index) compo.captain = -1; }
      finish();
    };
    const remove = one('[data-xi-remove]', dialog);
    if (remove) remove.onclick = () => { clear(); finish(); };
    const bench = one('[data-xi-bench-it]', dialog);
    if (bench) bench.onclick = () => { compo.subs.push(...xiSplit(current)); clear(); finish(); };
  }
  // Une composition en cours et pas enregistrée n'est jamais remplacée sans demander.
  const xiReplace = (compo, id = '') => {
    const go = () => { Object.assign(xiState, { compo: JSON.parse(JSON.stringify(compo)), id, dirty: false, q: '' }); renderAdmin(); };
    if (xiState.dirty) planConfirm('Quitter sans enregistrer ?', 'La composition en cours sera perdue.', 'Continuer', go); else go();
  };
  async function xiPicture(kind, button) {
    const share = kind === 'share';
    button.disabled = true;
    try {
      await loadTool('tactique');
      if (kind === 'pdf') {
        await loadTool('fiche');
        const image = await window.SuiviTactique.compoImage(xiCompo(), xiLogo(), 'image/jpeg');
        downloadFile(window.SuiviFiche.imagePdf(image, xiCompo().title || 'Composition'), 'composition.pdf', 'application/pdf');
        toast('PDF téléchargé.');
        return;
      }
      const blob = await window.SuiviTactique.compoImage(xiCompo(), xiLogo());
      const file = new File([blob], 'composition.png', { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { downloadFile(blob, 'composition.png'); toast('Image téléchargée.'); }
    } catch (error) { if (error?.name !== 'AbortError') toast('Fichier impossible à créer. Réessaie.'); } finally { button.disabled = false; }
  }
  document.addEventListener('click', async (event) => {
    const button = event.target.closest?.('#secure-content [data-xi-do],#secure-content [data-xi-open],#secure-content [data-xi-player],#secure-content [data-xi-sub]');
    if (!button || xiState.skipClick) return;
    const compo = xiCompo();
    const { xiDo, xiOpen, xiPlayer, xiSub } = button.dataset;
    if (xiOpen) { const { id, at, ...value } = planRows('plan_xi_').find((item) => item.id === xiOpen); xiReplace({ ...newCompo(), ...value }, id); }
    else if (['image', 'pdf', 'share'].includes(xiDo)) xiPicture(xiDo, button);
    else if (app.readOnly) toast('Accès en lecture seule.');
    else if (xiPlayer) xiAdd(app.admin.players.find((player) => player.id === xiPlayer));
    else if (xiSub) openXiDialog(`sub:${xiSub}`);
    else if (xiDo === 'sub') openXiDialog('sub');
    else if (xiDo === 'new') xiReplace(newCompo());
    else if (xiDo === 'reset') { xiSlots(compo.formation).forEach(({ x, y }, index) => Object.assign(compo.slots[index], { x, y })); xiChanged(); }
    else if (xiDo === 'copy') { Object.assign(xiState, { id: '', compo: { ...compo, title: `${compo.title} (copie)`.slice(0, 34) } }); xiChanged(); toast('Copie prête : modifie-la puis enregistre.'); }
    else if (xiDo === 'save') {
      button.disabled = true;
      const id = xiState.id || planId();
      const ok = await savePlanRow(`plan_xi_${id}`, { ...JSON.parse(JSON.stringify(compo)), at: new Date().toISOString() });
      if (ok) Object.assign(xiState, { id, dirty: false });
      toast(ok ? 'Composition enregistrée.' : PLAN_SAVE_ERROR);
      if (app.activeTab === 'compo') renderAdmin();
    } else if (xiDo === 'delete') planConfirm('Supprimer cette composition ?', `« ${compo.title} » sera supprimée définitivement.`, 'Supprimer', async () => {
      if (!await deletePlanRow(`plan_xi_${xiState.id}`)) { toast(PLAN_SAVE_ERROR); return; }
      Object.assign(xiState, { compo: null, id: '', dirty: false });
      renderAdmin();
      toast('Composition supprimée.');
    });
  });
  document.addEventListener('input', (event) => {
    const { target } = event;
    if (!target.closest?.('#secure-content')) return;
    const compo = xiState.compo;
    if (target.matches('[data-xi-q]')) { xiState.q = target.value; const at = target.selectionStart; renderAdmin(); const field = one('[data-xi-q]'); field.focus(); try { field.setSelectionRange(at, at); } catch { /* champ sans sélection */ } }
    else if (compo && target.dataset.xiName) {
      // « Nael / Anouar » : le deuxième nom s’affiche en jaune sous le premier.
      const slot = compo.slots[Number(target.dataset.xiName)];
      const [first, ...rest] = target.value.split('/').map((text) => text.trim());
      const old = xiWho(slot);
      Object.assign(slot, xiNobody());
      const one1 = xiFind(first, old.player_id);
      Object.assign(slot, { name: first, player_id: one1?.id || '', number: old.name === first ? old.number : '' });
      const second = rest.join(' ').trim();
      Object.assign(slot, { name2: second, player2_id: xiFind(second, old.player2_id)?.id || '' });
      if (!slot.name && compo.captain === Number(target.dataset.xiName)) compo.captain = -1;
      xiState.dirty = true;
      one('[data-xi-free]').innerHTML = xiChips();
      drawCompo();
    }
    else if (compo && target.dataset.xi) { compo[target.dataset.xi] = target.value; xiState.dirty = true; drawCompo(); }
    else if (compo && target.dataset.xiKit) { const [key, name] = target.dataset.xiKit.split('.'); compo[key][name] = target.value; xiState.dirty = true; drawCompo(); }
  });
  document.addEventListener('change', (event) => {
    const { target } = event;
    if (!target.closest?.('#secure-content')) return;
    const compo = xiState.compo;
    if (target.matches('[data-xi-formation]')) {
      // Changer de système garde les joueurs : même poste d'abord, puis les places restantes.
      const next = xiSlots(target.value).map((slot) => ({ ...slot, ...xiNobody() }));
      const left = compo.slots.map((slot, index) => ({ ...slot, captain: compo.captain === index }));
      const put = (test) => next.forEach((slot) => { if (slot.from) return; const at = left.findIndex((item) => test(item, slot)); if (at < 0) return; const [item] = left.splice(at, 1); Object.assign(slot, { from: true, ...xiWho(item), captain: item.captain }); });
      put((item, slot) => item.code === slot.code);
      put(() => true);
      compo.captain = next.findIndex((slot) => slot.captain);
      compo.slots = next.map(({ from, captain, ...slot }) => slot);
      compo.formation = target.value;
      xiChanged();
    } else if (target.matches('[data-xi-match]')) {
      const match = app.admin.matches.find((item) => item.id === target.value);
      if (!match) return;
      const { slots, assigned, extra } = lineupFor(match);
      const person = (entry) => ({ ...xiNobody(), ...(entry ? xiPerson(entry.player) : {}) });
      const bench = sheetPlayers(match).filter((player) => matchRowFor(match.id, player.id).status === 'Remplaçant').map((player) => ({ player }));
      const next = { ...compo, title: matchTitle(match).slice(0, 34), subtitle: planDay(match.match_date, { day: 'numeric', month: 'long', year: 'numeric' }), formation: formationOf(match), slots: slots.map((slot, index) => ({ ...slot, ...person(assigned[index]) })), subs: [...extra, ...bench].map(person), captain: -1 };
      target.value = '';
      xiReplace(next);
    }
  });
  // Glisser un joueur (liste ou terrain) : sur un autre maillot, les deux échangent leur place.
  document.addEventListener('pointerdown', (event) => {
    if (app.readOnly || event.button || app.activeTab !== 'compo') return;
    const slot = event.target.closest?.('#xi-board [data-slot]');
    const chip = event.target.closest?.('[data-xi-player],[data-xi-sub]');
    if (!slot && !chip) return;
    // Sur téléphone, un glissement dans la liste doit continuer à la faire défiler.
    if (chip && event.pointerType === 'touch') return;
    if (slot) event.preventDefault();
    xiState.skipClick = false;
    xiState.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, index: slot ? Number(slot.dataset.slot) : -1, chip, moved: false };
  });
  document.addEventListener('pointermove', (event) => {
    const { drag } = xiState;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
    if (!drag.moved) {
      drag.moved = true;
      if (drag.index >= 0) drag.start = { ...xiCompo().slots[drag.index] };
      else { document.body.insertAdjacentHTML('beforeend', `<div class="xi-ghost">${html(one('strong', drag.chip).textContent)}</div>`); drag.ghost = document.body.lastElementChild; }
    }
    event.preventDefault();
    if (drag.ghost) { drag.ghost.style.transform = `translate(${event.clientX + 10}px,${event.clientY + 10}px)`; return; }
    const board = one('#xi-board svg');
    if (!board) return;
    const [x, y] = window.SuiviTactique.compoPoint(board, event);
    Object.assign(xiCompo().slots[drag.index], { x, y });
    // Le maillot est déplacé sans tout redessiner : le doigt garde sa prise.
    one(`[data-slot="${drag.index}"]`, board).setAttribute('transform', window.SuiviTactique.compoPlace({ x, y }));
  });
  const xiDrop = (event) => {
    const { drag } = xiState;
    if (!drag || drag.id !== event.pointerId) return;
    xiState.drag = null;
    drag.ghost?.remove();
    const compo = xiCompo();
    if (!drag.moved) { if (drag.index >= 0 && event.type === 'pointerup') openXiDialog(drag.index); return; }
    if (event.type !== 'pointerup') { if (drag.start) Object.assign(compo.slots[drag.index], drag.start); xiChanged(); return; }
    // Le relâchement ne doit pas compter en plus comme un appui.
    xiState.skipClick = true;
    setTimeout(() => { xiState.skipClick = false; }, 0);
    const board = one('#xi-board svg');
    const box = board.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    const [x, y] = window.SuiviTactique.compoPoint(board, event);
    const near = compo.slots.map((slot, index) => ({ index, distance: Math.hypot((slot.x - x) * 7.52, (slot.y - y) * 9.8) })).filter((item) => item.index !== drag.index).sort((a, b) => a.distance - b.distance)[0];
    if (drag.index >= 0) {
      if (near.distance < 45) {
        const slot = compo.slots[drag.index];
        const other = compo.slots[near.index];
        Object.assign(slot, { x: drag.start.x, y: drag.start.y });
        XI_WHO.forEach((key) => { [slot[key], other[key]] = [other[key] || '', slot[key] || '']; });
        if (compo.captain === drag.index) compo.captain = near.index; else if (compo.captain === near.index) compo.captain = drag.index;
      }
      xiChanged();
    } else if (inside && drag.chip.dataset.xiPlayer) xiAdd(app.admin.players.find((player) => player.id === drag.chip.dataset.xiPlayer), near.index);
    else if (inside) {
      const at = Number(drag.chip.dataset.xiSub);
      const [entering] = compo.subs.splice(at, 1);
      const slot = compo.slots[near.index];
      if (slot.name) compo.subs.splice(at, 0, ...xiSplit(slot));
      Object.assign(slot, xiNobody(), entering);
      xiChanged();
    }
  };
  document.addEventListener('pointerup', xiDrop);
  document.addEventListener('pointercancel', xiDrop);
  document.addEventListener('keydown', (event) => { const slot = event.target.closest?.('#xi-board [data-slot]'); if (slot && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openXiDialog(Number(slot.dataset.slot)); } });

  // ——— Joueurs : adaptations et retour de blessure ———
  function playerDecision(player) {
    const load = playerLoadMetrics(player);
    const injury = app.admin.injuriesReady ? currentInjury(player.id) : null;
    const growth = app.admin.growthReady ? playerGrowth(player).status : null;
    const { pain } = playerPain(player);
    const alert = playerGrowthAlert(player);
    const advice = adaptAdvice({ injury: injury ? injuryStatus(injury) : '', growth: growth?.tone || '', loadState: load.loadState, weekTone: weekLoadTone(load.weeklyLoad), pain: (pain !== null && pain <= 2) || !!alert?.sore });
    const saved = planRow('plan_adapt')?.[player.id];
    const active = saved && saved.until >= todayKey() ? saved : null;
    return { level: active?.level || advice.level, note: active?.note || '', until: active?.until || '', decided: !!active, advice, injury, growth, load };
  }
  function renderPlanPlayers() {
    const rows = app.admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr')).map((player) => ({ player, ...playerDecision(player), vmi: lastTest(player.id, 'vmi')?.value || null }));
    const vmiSets = vmiGroups(rows.map((row) => row.vmi ?? NaN), PROG_MAX_GAP);
    const groups = planState.groupBy === 'vmi'
      ? [...vmiSets.map((set, index) => [`Groupe ${index + 1} · VMI ${fr(rows[set.at(-1)].vmi)} à ${fr(rows[set[0]].vmi)} km/h`, set.map((position) => rows[position])]), ['Sans VMI', rows.filter((row) => !row.vmi)]]
      : planState.groupBy === 'growth'
        ? [['pre', 'Avant le pic de croissance'], ['peak', 'Autour du pic'], ['post', 'Après le pic'], [null, 'Croissance non calculée']].map(([phase, label]) => [label, rows.filter((row) => (row.growth?.phase ?? null) === phase)])
        : Object.entries(PLAN_LEVELS).reverse().map(([level, [label]]) => [label, rows.filter((row) => row.level === level)]);
    const facts = (row) => [row.vmi ? `VMI ${fr(row.vmi)}` : 'VMI manquante', row.growth?.label || 'Croissance non calculée', `${fr(row.load.weeklyLoad, 0)} UA sur 7 j`].join(' · ');
    const injured = rows.filter((row) => row.injury);
    return `<div class="pp-head"><div><h2>Suivi des joueurs</h2><p>L’appli propose une adaptation, tu décides. Une décision vaut 14 jours.</p></div><label class="pp-field">Grouper par<select data-group-by>${[['state', 'Adaptation'], ['vmi', 'VMI'], ['growth', 'Croissance']].map(([value, label]) => `<option value="${value}" ${value === planState.groupBy ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div>
${injured.length ? `<section class="pp-section"><h3>Retour de blessure</h3><p class="pl-empty">L’avis du médecin ou du kiné passe toujours avant. Valide une étape seulement si elle se passe sans douleur.</p><div class="pp-weeks">${injured.map(({ player, injury }) => { const stages = planRow(`plan_r_${planKey(injury.id)}`)?.stages || []; const current = stages.length; return `<article class="pp-week"><header><strong>${html(player.display_name)}</strong><span>${html(injuryLabel(injury))}</span></header>${current < PLAN_RETURN_STAGES.length ? `<p class="pp-stage"><small>Étape ${current + 1} sur ${PLAN_RETURN_STAGES.length}</small><strong>${PLAN_RETURN_STAGES[current][0]}</strong><span>${PLAN_RETURN_STAGES[current][1]}</span></p>` : ''}<details class="pp-details"><summary>Toutes les étapes</summary><ol class="pp-stages">${PLAN_RETURN_STAGES.map(([title, detail], index) => `<li class="${index < current ? 'is-done' : index === current ? 'is-now' : ''}"><strong>${title}</strong><small>${index < current ? `Validée le ${html(shortDay(stages[index]))}` : detail}</small></li>`).join('')}</ol></details>${returnTests(player, injury)}<div class="pp-actions">${current < PLAN_RETURN_STAGES.length ? `<button type="button" class="pp-btn is-main" data-prep="stage" data-id="${html(injury.id)}" data-w>Valider l’étape ${current + 1}</button>` : '<p class="pl-empty">Parcours terminé : pense à clôturer la blessure dans sa fiche.</p>'}${current ? `<button type="button" class="pp-btn" data-prep="stage-back" data-id="${html(injury.id)}" data-w>Revenir en arrière</button>` : ''}</div></article>`; }).join('')}</div></section>` : ''}
${groups.filter(([, list]) => list.length).map(([label, list]) => `<section class="pp-section"><h3>${html(label)} <small>${plural(list.length, 'joueur')}</small></h3><div class="pp-players">${list.map((row) => `<article><div><strong>${html(row.player.display_name)}</strong><small>${html(facts(row))}</small></div><div><span class="pp-level l-${row.level}">${PLAN_LEVELS[row.level][0]}</span><small>${row.decided ? `Décidé jusqu’au ${html(shortDay(row.until))}${row.note ? ` · ${html(row.note)}` : ''}` : row.advice.reasons.length ? `Proposé : ${html(row.advice.reasons.join(', '))}` : 'Rien à signaler'}</small></div><button type="button" class="pp-btn" data-prep="decide" data-id="${html(row.player.id)}" data-w>Décider</button></article>`).join('')}</div></section>`).join('')}`;
  }
  const levelLabel = (level) => PLAN_LEVELS[level]?.[0] || '';
  // preset : proposition venue de l’alerte « croissance, charge et douleurs » de l’accueil ({ level, note, days, advice }).
  function openDecisionDialog(player, preset = null) {
    const current = playerDecision(player);
    if (preset && !current.decided) Object.assign(current, { level: current.level === 'indiv' ? 'indiv' : preset.level, note: preset.note, until: shiftDays(todayKey(), preset.days) });
    const dialog = openDialog(`<form id="plan-decide"><h2>${html(player.display_name)}</h2><p>${preset ? preset.advice.map(html).join(' ') : `Proposition : ${PLAN_LEVELS[current.advice.level][0].toLowerCase()}${current.advice.reasons.length ? ` (${html(current.advice.reasons.join(', ').toLowerCase())})` : ''}.`}</p><fieldset class="pp-choices"><legend>Ta décision</legend>${Object.entries(PLAN_LEVELS).map(([key, [label, detail]]) => `<label><input type="radio" name="level" value="${key}" ${key === current.level ? 'checked' : ''}><span><strong>${label}</strong><small>${detail}</small></span></label>`).join('')}</fieldset><label class="secure-field">Jusqu’au<input type="date" name="until" required min="${todayKey()}" value="${html(current.until || shiftDays(todayKey(), 14))}"></label><label class="secure-field">Consigne (affichée sur la fiche terrain)<input name="note" maxlength="120" value="${html(current.note)}" placeholder="Ex. pas de sauts"></label><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${current.decided ? '<button class="btn button-secondary" type="button" data-auto>Revenir à la proposition</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>`);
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

  // ——— Ce que les joueurs voient d’une séance (ligne « pub_… ») ———
  const shareKey = (sessionId) => `pub_${planKey(sessionId)}`;
  const shareOf = (sessionId) => { const value = planRow(shareKey(sessionId)); return value ? { key: shareKey(sessionId), work: [], ...value } : null; };
  const shareTargets = (item) => app.admin.players.filter((player) => player.active && (!item.players?.length || item.players.includes(player.id)));
  // Bloc de la page d’une séance (staff) : ce qui est montré et qui a fait son travail.
  function sharePanel(session) {
    if (!app.admin.workReady || isMatch(session)) return '';
    const share = shareOf(session.id);
    const button = app.readOnly ? '' : `<button class="btn ${share ? 'button-secondary' : ''}" type="button" data-work="share" data-session="${html(session.id)}">${share ? 'Modifier' : 'Montrer le programme'}</button>`;
    const lines = !share ? '' : `<ul class="share-lines">${share.theme ? `<li><strong>Thème :</strong> ${html(share.theme)}</li>` : ''}${share.gear ? `<li><strong>À apporter :</strong> ${html(share.gear)}</li>` : ''}${share.work.map((item) => {
      const targets = shareTargets(item);
      const done = targets.filter((player) => (app.admin.workDone || []).some((row) => row.player_id === player.id && row.item_key === `${share.key}:${item.id}`));
      const waiting = targets.filter((player) => !done.includes(player));
      const names = (list) => list.map((player) => html(shortName(player.display_name))).join(', ');
      return `<li><strong>${html(item.title)}</strong> · fait par ${done.length} sur ${targets.length}${item.due ? ` · pour le ${html(shortDay(item.due))}` : ''}${done.length ? `<small>Fait : ${names(done)}</small>` : ''}${done.length && waiting.length ? `<small>Pas encore : ${names(waiting)}</small>` : ''}</li>`;
    }).join('')}</ul>`;
    return `<section class="secure-panel"><div class="secure-title ${share ? 'share-head' : ''}"><div><p class="eyebrow">Côté joueurs</p><h2>Ce que les joueurs voient</h2>${share ? '' : '<p>Rien pour l’instant. Tu peux montrer le thème, le matériel à apporter et un travail à la maison.</p>'}</div>${button}</div>${lines}</section>`;
  }
  function openShareDialog(sessionId) {
    const session = app.admin.sessions.find((item) => item.id === sessionId);
    if (!session || app.readOnly) return;
    const share = shareOf(session.id);
    const draft = share?.draft || {};
    const sheet = sessionMeta(session.id)?.sheet || {};
    const theme = share?.theme || draft.theme || sheet.principle || '';
    const gear = share?.gear || draft.gear || '';
    let work = JSON.parse(JSON.stringify(share?.work || []));
    const players = app.admin.players.filter((player) => player.active);
    const card = (item, index) => `<fieldset class="share-item" data-index="${index}"><legend>Travail ${index + 1}</legend><label class="secure-field">Exercice ou consigne<input data-s="title" list="share-exos" maxlength="80" autocomplete="off" value="${html(item.title || '')}" placeholder="Choisis dans ta base ou écris"></label><label class="secure-field">Détail<textarea data-s="detail" rows="3" maxlength="600" placeholder="Séries, répétitions, récupération…">${html(item.detail || '')}</textarea></label><label class="secure-field">À faire pour le (facultatif)<input data-s="due" type="date" value="${html(item.due || '')}"></label><label class="share-check"><input type="checkbox" data-s="log" ${item.log ? 'checked' : ''}> Musculation : le joueur note ses charges</label><details ${item.players?.length ? 'open' : ''}><summary>${item.players?.length ? `Pour ${plural(item.players.length, 'joueur')}` : 'Pour toute l’équipe'}</summary><p class="secure-muted">Coche des joueurs pour un travail individuel. Aucune case cochée : toute l’équipe.</p><div class="share-players">${players.map((player) => `<label class="share-check"><input type="checkbox" data-player="${html(player.id)}" ${item.players?.includes(player.id) ? 'checked' : ''}> ${html(shortName(player.display_name))}</label>`).join('')}</div></details><button type="button" class="btn button-secondary secure-small" data-remove>Retirer ce travail</button></fieldset>`;
    const dialog = openDialog(`<form id="share-form"><h2>Montrer aux joueurs</h2><p>${html(session.title)}, ${dateText(session.session_date)}. Les joueurs convoqués et leurs parents ne voient que ce qui est coché. Aucune notification n’est envoyée.</p><label class="share-check"><input type="checkbox" name="show_theme" ${share?.theme ? 'checked' : ''}> Montrer le thème</label><label class="secure-field">Thème de la séance<input name="theme" maxlength="120" value="${html(theme)}" placeholder="Ex. Vitesse et duels"></label><label class="share-check"><input type="checkbox" name="show_gear" ${share?.gear ? 'checked' : ''}> Montrer ce qu’il faut apporter</label><label class="secure-field">À apporter<input name="gear" maxlength="200" value="${html(gear)}" placeholder="Ex. baskets, élastique, gourde"></label><h3>Travail à la maison</h3><div data-list></div><datalist id="share-exos">${planExos().map((item) => `<option value="${html(item.title)}">`).join('')}</datalist><button type="button" class="btn button-secondary" data-add>+ Ajouter un travail</button><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${share ? '<button class="btn button-secondary" type="button" data-hide>Ne plus rien montrer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Montrer aux joueurs</button></div></form>`);
    const form = one('#share-form', dialog);
    const list = one('[data-list]', dialog);
    const read = () => many('.share-item', list).map((box, index) => ({ id: work[index].id, title: one('[data-s=title]', box).value.trim(), detail: one('[data-s=detail]', box).value.trim(), due: one('[data-s=due]', box).value, log: one('[data-s=log]', box).checked, players: many('[data-player]:checked', box).map((input) => input.dataset.player) }));
    const draw = () => { list.innerHTML = work.map(card).join(''); };
    draw();
    // Écrire dans un champ coche la case correspondante.
    ['theme', 'gear'].forEach((key) => { form.elements[key].oninput = () => { form.elements[`show_${key}`].checked = !!form.elements[key].value.trim(); }; });
    one('[data-add]', dialog).onclick = () => { work = [...read(), { id: planId(), title: '', detail: '', players: [] }]; draw(); one('.share-item:last-child [data-s=title]', list).focus(); };
    list.onclick = (event) => { const button = event.target.closest('[data-remove]'); if (!button) return; const at = Number(button.closest('.share-item').dataset.index); work = read().filter((_, index) => index !== at); draw(); };
    list.onchange = (event) => {
      const box = event.target.closest('.share-item');
      if (event.target.matches('[data-player]')) { const count = many('[data-player]:checked', box).length; one('summary', box).textContent = count ? `Pour ${plural(count, 'joueur')}` : 'Pour toute l’équipe'; return; }
      // Exercice de la base : le détail se remplit tout seul.
      const exo = event.target.matches('[data-s=title]') && planExos().find((item) => item.title === event.target.value.trim());
      const detail = one('[data-s=detail]', box);
      if (exo && !detail.value.trim()) { detail.value = [exoDose(exo), exo.notes].filter(Boolean).join('\n').slice(0, 600); if (['force', 'renfo'].includes(exo.quality)) one('[data-s=log]', box).checked = true; }
    };
    const store = async (value, text) => {
      const ok = value ? await savePlanRow(shareKey(session.id), value) : await deletePlanRow(shareKey(session.id));
      if (!ok) { one('#dialog-error', dialog).textContent = PLAN_SAVE_ERROR; return; }
      dialog.close();
      renderAdmin();
      toast(text);
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      const items = read().filter((item) => item.title || item.detail).map((item) => ({ ...item, title: item.title || 'Travail à la maison' }));
      const text = (key) => form.elements[key].value.trim();
      const shown = (key) => (form.elements[`show_${key}`].checked ? text(key) : '');
      if (!shown('theme') && !shown('gear') && !items.length) { one('#dialog-error', dialog).textContent = 'Coche au moins une information, ou ajoute un travail.'; return; }
      store({ session_id: session.id, theme: shown('theme'), gear: shown('gear'), work: items, draft: { theme: text('theme'), gear: text('gear') } }, 'C’est visible par les joueurs.');
    };
    const hide = one('[data-hide]', dialog);
    if (hide) hide.onclick = () => store(null, 'Les joueurs ne voient plus rien de cette séance.');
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
  const planPlayers = () => app.admin.players.filter((player) => player.active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
  const signedValue = (number) => `${number > 0 ? '+' : ''}${tv(Math.round(number * 100) / 100)}`;
  const inputDirty = () => Object.keys(planState.testInput).length > 0;

  function renderPlanTests() {
    if (!app.admin.testsReady) return '<p class="pl-empty">Les tests ne sont pas disponibles pour ce compte.</p>';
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
    return `<div class="pp-head"><div><h2>Tests et mesures</h2><p>Saisis tout le groupe d’un coup. Les résultats vont aussi dans les fiches joueurs.</p></div><div class="pp-actions"><button type="button" class="pp-btn" data-prep="test-import" data-w>Importer un fichier</button><button type="button" class="pp-btn is-main" data-prep="testday-new" data-w>+ Programmer une journée</button></div></div>${cards ? `<div class="pp-cards">${cards}</div>` : '<p class="pl-empty">Aucune journée de tests programmée.</p><button type="button" class="pp-btn is-main" data-prep="testday-new" data-w>+ Programmer des tests</button>'}${grid}${renderTestTrend(players)}`;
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
      return `<td><input type="text" inputmode="decimal" autocomplete="off" data-metric="${html(key)}" data-player="${html(player.id)}" value="${html(value)}" aria-label="${html(`${info.label}, ${player.display_name}`)}" ${app.readOnly ? 'disabled' : ''}><small>${before ? `avant : ${tv(before.value)}${current ? ` · ${signedValue(current.value - before.value)}` : ''}` : 'premier test'}</small></td>`;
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
    const dialog = openDialog(`<form id="plan-testday"><h2>${day ? 'Modifier la journée' : 'Programmer des tests'}</h2>${day ? paintTools('marker', day.id, day.color) : ''}<p>Visible par le staff uniquement. Pense à créer aussi la séance si les joueurs doivent la voir.</p><div class="measure-fields"><label class="secure-field">Nom<input name="title" maxlength="40" value="${html(source.title || '')}" placeholder="Tests"></label><label class="secure-field">Date<input type="date" name="from" required value="${html(source.from || todayKey())}"></label>${day ? '' : `<label class="secure-field">Refaire les mêmes tests le (facultatif)<input type="date" name="again" value="${html(source.again || '')}"></label>`}</div>${testChoices(chosen)}<p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions">${day ? '<button class="btn button-secondary" type="button" data-plan-remove>Supprimer</button>' : ''}<button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit">Enregistrer la journée</button></div></form>`);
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
      if (value === null || value < 0 || (info.min && (value < info.min || value > info.max))) { problems.push(`${info.label} de ${app.admin.players.find((player) => player.id === playerId)?.display_name}`); return; }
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
  // ——— Import MySprint / MyJump / fichier CSV ou Excel ———
  const IMPORT_SOURCES = [['sprint', 'MySprint', 'Sprint et profil force-vitesse'], ['jump', 'MyJump', 'Sauts : CMJ, SJ, DJ, broad jump'], ['autre', 'Autre fichier', 'CSV ou Excel (.xlsx)']];
  const JUMP_TYPES = [['cmj', 'CMJ'], ['sj', 'Squat jump'], ['dj', 'Drop jump'], ['bj', 'Broad jump']];
  const JUMP_FIELDS = [['J:h', 'Hauteur'], ['J:tv', 'Temps de vol'], ['J:tc', 'Temps de contact'], ['J:rsi', 'RSI'], ['J:pm', 'Puissance max'], ['J:dist', 'Distance']];
  function openTestImport() {
    const state = { source: 'sprint', date: todayKey(), jump: 'cmj', file: '', headers: [], rows: [], mapping: {} };
    const dialog = openDialog(`<form id="test-import"><h2>Importer des résultats</h2><p>Exporte les données depuis MySprint ou MyJump (CSV ou Excel .xlsx), puis choisis le fichier. Les joueurs sont retrouvés par leur nom.</p><fieldset class="pp-choices"><legend>D’où vient le fichier ?</legend>${IMPORT_SOURCES.map(([key, label, detail]) => `<label><input type="radio" name="source" value="${key}" ${key === state.source ? 'checked' : ''}><span><strong>${label}</strong><small>${detail}</small></span></label>`).join('')}</fieldset><div class="measure-fields"><label class="secure-field">Fichier<input type="file" name="file" accept=".csv,.txt,.xlsx"></label><label class="secure-field">Date, si elle n’est pas dans le fichier<input type="date" name="date" required max="${todayKey()}" value="${state.date}"></label><label class="secure-field" data-jump hidden>Type de saut, s’il n’est pas dans le fichier<select name="jump">${JUMP_TYPES.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label></div><div data-check></div><p class="secure-error" id="dialog-error" role="alert"></p><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button><button class="btn" type="submit" data-bottom disabled>Importer</button></div></form>`);
    dialog.classList.add('pp-wide');
    const form = one('#test-import', dialog);
    const submit = one('[type="submit"]', form);
    const guess = () => { state.mapping = Object.fromEntries(state.headers.map((header) => [header, guessColumn(header, state.source, testInfo())])); };
    const plan = () => planImport({ rows: state.rows, headers: state.headers, mapping: state.mapping, players: app.admin.players, defaultDate: state.date || todayKey(), defaultJump: state.jump, index: testInfo() });
    const select = (header) => {
      const opt = (key, label) => `<option value="${html(key)}" ${state.mapping[header] === key ? 'selected' : ''}>${html(label)}</option>`;
      return `<select data-map="${html(header)}" aria-label="Donnée de la colonne ${html(header)}">${opt('ign', 'Ne pas importer')}<optgroup label="Joueur et date">${opt('name', 'Nom complet')}${opt('first', 'Prénom')}${opt('last', 'Nom')}${opt('date', 'Date')}${opt('type', 'Type de saut')}</optgroup><optgroup label="Saut (selon le type de la ligne)">${JUMP_FIELDS.map(([key, label]) => opt(key, label)).join('')}</optgroup>${opt('vmax@ms', 'V max en m/s (convertie en km/h)')}${testCatalog(testSettings()).map(([cat, tests]) => `<optgroup label="${html(cat)}">${tests.map(([key, label, unit]) => opt(key, `${label}${unit ? ` (${unit})` : ''}`)).join('')}</optgroup>`).join('')}</select>`;
    };
    const summary = () => {
      const ready = plan();
      submit.disabled = !ready.list.length;
      submit.textContent = ready.list.length ? `Importer ${plural(ready.list.length, 'mesure')}` : 'Importer';
      one('[data-sum]', dialog).innerHTML = `<strong>${plural(ready.list.length, 'mesure')} pour ${plural(ready.players, 'joueur')}.</strong>${ready.list.length ? ' Plusieurs essais le même jour : le meilleur est gardé.' : ' Vérifie les colonnes ci-dessus.'}${ready.unknown.length ? `<br><span class="delta-down">Noms non reconnus : ${html(ready.unknown.slice(0, 8).join(', '))}${ready.unknown.length > 8 ? '…' : ''}.</span> Écris-les comme dans l’effectif, puis recommence.` : ''}`;
    };
    const draw = () => {
      const example = (header) => { const value = state.rows.find((row) => row[header] !== null && row[header] !== undefined && row[header] !== '')?.[header]; return value === undefined ? '' : String(value).slice(0, 20); };
      one('[data-check]', dialog).innerHTML = state.headers.length ? `<h3>Vérifie les colonnes</h3><p>${html(state.file)} · ${plural(state.rows.length, 'ligne')}</p><div class="imp-cols">${state.headers.map((header) => `<label><span><strong>${html(header)}</strong><small>${html(example(header))}</small></span>${select(header)}</label>`).join('')}</div><p data-sum></p>` : '';
      if (state.headers.length) summary(); else submit.disabled = true;
    };
    form.onchange = async (event) => {
      const { target } = event;
      planError(dialog, '');
      if (target.dataset.map) { state.mapping[target.dataset.map] = target.value; summary(); return; }
      if (target.name === 'source') { state.source = target.value; one('[data-jump]', form).hidden = state.source !== 'jump'; guess(); draw(); return; }
      if (target.name === 'file') {
        Object.assign(state, { file: '', headers: [], rows: [] });
        const [file] = target.files;
        if (file) {
          try {
            const { headers, rows } = await readTableFile(file);
            if (!headers.length || !rows.length) throw new Error('vide');
            Object.assign(state, { file: file.name, headers, rows });
          } catch { planError(dialog, 'Fichier illisible. Enregistre-le en CSV ou en Excel (.xlsx).'); }
        }
        guess(); draw(); return;
      }
      if (target.name === 'date' || target.name === 'jump') { state[target.name] = target.value; if (state.headers.length) summary(); }
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      const ready = plan();
      if (!ready.list.length) return;
      submit.disabled = true;
      const source = { sprint: 'MySprint', jump: 'MyJump' }[state.source] || 'Import';
      const { error } = await client.from('player_tests').upsert(ready.list.map((item) => ({ ...item, source })), { onConflict: 'player_id,test_key,measured_on' });
      if (error) { submit.disabled = false; planError(dialog, 'Import impossible. Rien n’a été enregistré.'); return; }
      dialog.close();
      planState.testKey = ready.list[0].test_key;
      try { await loadAdmin(); } catch { /* affichage actualisé au prochain chargement */ }
      renderAdmin();
      toast(`${plural(ready.list.length, 'mesure')} importée${ready.list.length > 1 ? 's' : ''} pour ${plural(ready.players, 'joueur')}.`, 5000);
    };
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
  const loadTests = () => Object.values(testInfo()).filter((test) => !test.lower && (/^(kg|km\/h|rép\.|s|cm)$/.test(test.unit || '')) && app.admin.players.some((player) => player.active && lastTest(player.id, test.key)));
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
  // ——— Remplir un exercice avec un exercice existant (base ou séances déjà créées) ———
  const CHOICE_FIELDS = ['title', 'objective', 'goal', 'notes', 'behaviors', 'variables', 'criteria', 'space', 'image'];
  const partIsEmpty = (part) => !part.prog && !part.tests && !part.load && CHOICE_FIELDS.every((key) => !String(part[key] || '').trim());
  function exoChoices(query, near) {
    const words = searchKey(query).split(/\s+/).filter(Boolean);
    const seen = new Set();
    const list = [
      ...planExos().map((item) => ({ item, from: exoDose(item), make: () => ({ ...exoPart(item), phase: exoPhase(item) }) })),
      ...planSources().flatMap((source) => source.parts.map((item) => ({ item, from: `${source.title}${source.detail ? ` · ${source.detail}` : ''}`, make: () => { const { linked, ...copy } = copyPart(item); return { fmt: undefined, ...copy }; } }))),
    ].filter(({ item }) => {
      const key = searchKey(item.title).trim();
      if (!key || seen.has(key)) return false;
      const text = searchKey(`${item.title} ${item.equipment || ''} ${item.objective || ''} ${item.goal || ''} ${item.notes || ''}`);
      if (!words.every((word) => text.includes(word))) return false;
      seen.add(key);
      return true;
    });
    // D'abord les noms qui correspondent, puis (pour un remplacement) les exercices de la même famille.
    const rank = ({ item }) => (words.length && !words.every((word) => searchKey(item.title).includes(word)) ? 2 : 0) + (near && !(item.quality === near.quality && exoPhase(item) === near.phase) ? 1 : 0);
    return list.map((entry) => [rank(entry), entry]).sort((a, b) => a[0] - b[0]).map(([, entry]) => entry);
  }
  function showChoices(box, query, index, close) {
    const part = planState.build.parts[index];
    const list = exoChoices(query, partIsEmpty(part) ? null : part);
    box.innerHTML = list.slice(0, 60).map(({ item, from }, at) => `<button type="button" data-choice="${at}">${/^(img:)?[a-z0-9-]{1,30}$/.test(item.image || '') ? `<img ${schemaSrc(item.image)} alt="" loading="lazy">` : ''}<span><strong>${html(item.title)}</strong><small>${html(from)}</small></span></button>`).join('') || '<p>Aucun exercice trouvé.</p>';
    loadSchemas(box);
    many('[data-choice]', box).forEach((button) => { button.onclick = () => {
      const { linked } = part;
      Object.keys(part).forEach((key) => delete part[key]);
      Object.assign(part, list[Number(button.dataset.choice)].make(), linked ? { linked } : {});
      planState.build.dirty = true;
      close?.();
      renderAdmin();
      one(`[data-part="${index}"]`)?.closest('.pp-part')?.scrollIntoView({ block: 'nearest' });
    }; });
  }
  const chooser = (index) => `<div class="fx-choose" data-choose="${index}"><label>Choisir un exercice existant<input type="search" data-choose-q placeholder="Nom, matériel, objectif…"></label><div class="fx-found"></div><p>La fiche se remplit toute seule et reste modifiable. Pour un exercice nouveau, écris directement dans les cases.</p></div>`;
  function openReplaceDialog(index) {
    const part = planState.build.parts[index];
    const dialog = openDialog(`<div class="secure-dialog-content"><h2>Remplacer « ${html(part.title || 'cet exercice')} »</h2><p>Toutes les cases de cet exercice seront remplacées.</p><label class="secure-field">Chercher un exercice<input type="search" data-replace-q placeholder="Nom, matériel, objectif…"></label><div class="fx-found is-dialog"></div><div class="secure-dialog-actions"><button class="btn button-secondary" type="button" data-action="close-dialog">Annuler</button></div></div>`);
    const show = () => showChoices(one('.fx-found', dialog), one('[data-replace-q]', dialog).value, index, () => dialog.close());
    one('[data-replace-q]', dialog).oninput = show;
    show();
  }
  const feltText = (item) => { const felt = item.kind === 'session' ? feltRpe(item) : null; return felt ? ` · ressenti ${fr(felt.mean)}${felt.text ? ` (${felt.text})` : ''}` : ''; };
  // Ressenti des joueurs après la séance, comparé à l’intensité prévue.
  function feltRpe(item) {
    const values = app.admin.workloadResponses.filter((row) => row.session_id === item.id && row.rpe != null).map((row) => Number(row.rpe));
    if (!values.length) return null;
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    return { mean, count: values.length, text: !item.known || Math.abs(mean - item.rpe) < 1.5 ? '' : mean > item.rpe ? 'plus dur que prévu' : 'plus facile que prévu' };
  }

  // ——— Cadre et actions ———
  window.matchMedia('(max-width:760px)').addEventListener?.('change', () => { if (one('.planif:not(.is-page)') && !one('dialog[open]')) renderAdmin(); });
  function renderPlanSpace() {
    if (planState.build && planState.module === 'cal' && !findTraining(planState.build.kind, planState.build.id) && !planState.build.dirty) planState.build = null;
    const inGroup = PLAN_GROUP.some(([key]) => key === planState.module);
    const tabs = `<nav class="pl-modules" aria-label="Rubriques de la planification">${PLAN_MODULES.map(([key, label]) => `<button type="button" class="${key === planState.module || (key === 'players' && inGroup) ? 'is-active' : ''}" data-prep="module" data-id="${key}">${label}</button>`).join('')}</nav>`;
    const groupTabs = inGroup && !planState.build ? `<div class="pp-switch pl-group" role="group" aria-label="Pages du groupe">${PLAN_GROUP.map(([key, label]) => `<button type="button" aria-pressed="${key === planState.module}" data-prep="module" data-id="${key}">${label}</button>`).join('')}</div>` : '';
    const bloc = planState.module === 'annual' && planState.bloc ? planBlocs().find((item) => item.id === planState.bloc) : null;
    if (!planState.build && planState.module === 'cal') return `<div class="pl-space">${tabs}${renderPlanning()}</div>`;
    const page = planState.build ? renderBuilder() : bloc ? renderPlanBloc(bloc) : { annual: renderPlanAnnual, exos: renderPlanExos, tests: renderPlanTests, players: renderPlanPlayers, courses: renderProgramming }[planState.module]();
    const undo = planState.undo ? `<div class="pl-undo" role="status"><span>${html(planState.undo.text)}</span><button type="button" data-plan-undo>Annuler</button></div>` : '';
    return `<div class="pl-space">${tabs}<div class="planif is-page"><h1 class="pl-sr">Planification</h1><div class="pl-page">${groupTabs}${page}</div>${undo}</div></div>`;
  }
  function setupPlanSpace() {
    const modules = one('.pl-modules');
    const active = one('.is-active', modules || document);
    if (modules && active) modules.scrollLeft = active.offsetLeft - (modules.clientWidth - active.offsetWidth) / 2;
    if (one('.planif:not(.is-page)')) { setupPlanning(); return; }
    const box = one('.planif.is-page');
    if (!box) return;
    many('[data-choose]', box).forEach((item) => showChoices(one('.fx-found', item), '', Number(item.dataset.choose)));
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
    one('.an-fold', scroller)?.addEventListener('toggle', () => { if (annual.scrollLeft === 0) annual.scrollLeft = Math.max(0, (one('.an-weeks .is-now', annual)?.offsetLeft || 0) - 160); });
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
      if (track && !app.readOnly) {
        const box = track.getBoundingClientRect();
        const index = Math.max(0, Math.min(52, Math.floor(((event.clientX - box.left) / box.width) * 53)));
        openBlocDialog(null, { quality: track.dataset.prepTrack, from: shiftDays(mondayOf(`${planSeasonStart()}-01`), index * 7) });
      }
      return;
    }
    const { prep, id } = button.dataset;
    if ('w' in button.dataset && app.readOnly) { toast('Accès en lecture seule.'); return; }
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
      else if (!app.readOnly) openMarkerDialog(marker);
    } else if (prep === 'testday') {
      const go = () => { Object.assign(planState, { testDay: planState.testDay === id ? '' : id, testInput: {} }); renderAdmin(); };
      if (inputDirty()) planConfirm('Quitter sans enregistrer ?', 'Les résultats saisis et non enregistrés seront perdus.', 'Quitter', go); else go();
    } else if (prep === 'test-import') openTestImport();
    else if (prep === 'testday-new') openTestDayDialog(null, bloc ? { title: `Tests ${bloc.title}`.slice(0, 40), from: bloc.from, again: bloc.to, tests: [bloc.quality, ...bloc.secondary].flatMap((key) => PLAN_QUALITY_TESTS[key] || []) } : {});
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
      Object.entries(source.sheet || {}).forEach(([key, value]) => { if (['number', 'fmt'].includes(key) || !value || build.sheet[key]) return; build.sheet[key] = value; if (source.sheet.fmt?.[key]) build.sheet.fmt = { ...build.sheet.fmt, [key]: source.sheet.fmt[key] }; });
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
    else if (prep === 'month') openMonthDialog();
    else if (prep === 'publish') publishDrafts(planTrainings().filter((item) => item.kind === 'draft' && item.date >= button.dataset.from && item.date <= button.dataset.to));
    else if (prep === 'session') openPlanPopover(button.dataset.kind, id, button);
    else if (prep === 'review-save') { const { id: key, weeks, ...value } = bloc; toast(await savePlanRow(`plan_cyc_${key}`, { ...value, review: one('#bloc-review').value.trim() }) ? 'Conclusion enregistrée.' : PLAN_SAVE_ERROR); }
    else if (prep === 'model-save') saveBlocModel(bloc);
    else if (prep === 'model-use') useBlocModel(planRows('plan_bt_').find((item) => item.id === id));
    else if (prep === 'model-delete') removePlanRow(`plan_bt_${id}`, planRow(`plan_bt_${id}`).title);
    else if (prep === 'exo-open') { const card = button.closest('.pp-exo'); const open = card.classList.toggle('is-open'); button.setAttribute('aria-expanded', open); }
    else if (prep === 'exo-new') openExoDialog(null);
    else if (prep === 'exo-edit') openExoDialog(planExos().find((item) => item.id === id));
    else if (prep === 'decide') openDecisionDialog(app.admin.players.find((player) => player.id === id));
    else if (prep === 'stage' || prep === 'stage-back') {
      const key = `plan_r_${planKey(id)}`;
      const stages = planRow(key)?.stages || [];
      if (!await savePlanRow(key, { stages: prep === 'stage' ? [...stages, todayKey()] : stages.slice(0, -1) })) { toast(PLAN_SAVE_ERROR); return; }
      renderAdmin();
    } else if (prep === 'build-close') leaveBuilder(show);
    else if (prep === 'build-save') saveBuilder();
    else if (prep === 'build-sheet') openSheet(build);
    else if (prep === 'build-pdf' || prep === 'build-xlsx') exportFiche(build, prep.slice(6), button);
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
    if (build && target.matches('[data-choose-q]')) { const item = target.closest('[data-choose]'); showChoices(one('.fx-found', item), target.value, Number(item.dataset.choose)); return; }
    if (build && target.matches('.fx-edit')) {
      storeCell(target, readCell(target));
      // Le nom écrit dans la case propose aussi les exercices qui correspondent.
      const item = target.dataset.f === 'title' ? one('[data-choose]', target.closest('.pp-part')) : null;
      if (item) { one('[data-choose-q]', item).value = target.textContent; showChoices(one('.fx-found', item), target.textContent, Number(item.dataset.choose)); }
    }
    else if (build && target.dataset.sheet) { build.sheet[target.dataset.sheet] = target.value; build.dirty = true; }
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
    .pl-modules{display:flex;gap:5px;padding:8px 13px;overflow-x:auto;background:#fff;border-bottom:1px solid var(--t-line);scrollbar-width:none}.pl-modules button{flex:none;height:38px;padding:0 13px;border:0;border-radius:9px;background:none;color:var(--t-ink2);font:500 14px var(--f),'Segoe UI',system-ui,sans-serif;cursor:pointer}.pl-modules button:hover{background:var(--t-bg)}.pl-modules .is-active,.pl-modules .is-active:hover{background:var(--t-ink);color:#fff;font-weight:650}.pl-modules button:focus-visible{outline:2px solid #1760a8;outline-offset:1px}
    .planif.is-page{display:block}.pl-page{height:100%;overflow:auto;padding:21px;font-size:14px;line-height:1.45}.pl-page h2{margin:0;font-size:20px;color:var(--ink)}.pl-page h3{margin:0 0 8px;font-size:16px;color:var(--ink)}.pl-page h3 small{font-weight:400;color:var(--soft)}.pl-page h4{margin:0 0 8px;font-size:14px;color:var(--ink)}.pl-page p{margin:5px 0;color:var(--soft);max-width:72ch;font-size:14px}
    .pl-page input,.pl-page select,.pl-page textarea,.pp-wide input,.pp-wide select{box-sizing:border-box}
    .pp-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:13px;margin-bottom:13px}.pp-actions{display:flex;flex-wrap:wrap;gap:8px}.planif .pp-btn{display:inline-flex;align-items:center;min-height:38px;padding:0 13px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--ink);font-size:14px;text-decoration:none}.planif .pp-btn:hover{border-color:var(--soft)}.planif .pp-btn.is-main{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}.planif .pp-back{padding:0 0 8px;color:var(--soft);font-size:14px}.pp-section{margin-top:34px}.pp-info{padding:8px 13px;border-radius:9px;background:var(--panel)}
    .an-scroll{overflow-x:auto;border:1px solid var(--line);border-radius:12px;position:relative}.an-grid-box{width:max-content}.an-row{display:grid;grid-template-columns:168px auto;border-bottom:1px solid var(--line)}.an-row:last-child{border-bottom:0}.an-label{position:sticky;left:0;z-index:3;padding:8px 13px;background:var(--panel);border-right:1px solid var(--line);font-size:14px;color:var(--ink)}.an-label small{display:block;font-size:14px;color:var(--soft)}.an-track{display:grid;grid-template-columns:repeat(var(--n),30px);grid-auto-rows:minmax(28px,auto);align-items:center;min-height:36px;background-image:linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:30px 100%}.an-track[data-prep-track]{cursor:cell}.an-track[data-prep-track]:hover{background-color:var(--hover)}.an-months .an-track,.an-weeks .an-track{background-image:none;min-height:30px}.an-months span{padding-left:5px;border-left:1px solid var(--line);font-size:14px;font-weight:600;overflow:hidden;white-space:nowrap}.an-months span::first-letter{text-transform:none}.planif .an-weeks button{height:28px;padding:0;font-size:14px;color:var(--soft)}.planif .an-weeks .is-now{background:var(--accent);color:#fff;border-radius:7px;font-weight:650}.an-match{justify-self:center;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--ink);color:var(--bg);font-size:14px;font-weight:650}.planif .an-bar{min-width:0;height:24px;margin:2px 1px;padding:0 8px;border-radius:5px;background:var(--c);color:var(--t-ink);font-size:14px;font-weight:650;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.planif .an-bar.is-second{background:color-mix(in srgb,var(--c) 28%,var(--bg));color:var(--ink);font-weight:500;border:1px dashed var(--c)}.an-load .an-label{position:sticky}.an-scale{position:absolute;right:6px;bottom:9px;width:50px}.an-scale span{position:absolute;right:0;transform:translateY(50%);font-size:14px;color:var(--soft)}.an-chart-box{padding:13px 0 8px}.an-chart{display:block}.an-grid{stroke:var(--line);fill:none}.an-real{fill:var(--real)}.an-plan{stroke:var(--ink);stroke-width:2.5;fill:none}.an-target{stroke:var(--target);stroke-width:2;stroke-dasharray:5 4;fill:none}.an-hit{fill:transparent}.an-hit:hover{fill:var(--hover)}
    .an-legend{display:flex;flex-wrap:wrap;gap:8px 21px;margin:13px 0;font-size:14px;color:var(--ink)}.an-legend span{display:flex;align-items:center;gap:8px}.an-legend i{width:18px;height:0}.k-real{height:12px!important;border-radius:3px;background:var(--real)}.k-plan{border-top:3px solid var(--ink)}.k-target{border-top:2px dashed var(--target)}.an-legend output{flex:1 1 100%;color:var(--soft)}
    .pp-details{margin:8px 0;border:1px solid var(--line);border-radius:9px;padding:8px 13px}.pp-details summary{cursor:pointer;font-size:14px}.pp-table{overflow-x:auto}.pp-table table{width:100%;border-collapse:collapse;font-size:14px}.pp-table th,.pp-table td{padding:8px 13px 8px 0;border-bottom:1px solid var(--line);text-align:left}.pp-table th{font-weight:500;color:var(--soft)}.pp-table td{font-variant-numeric:tabular-nums}
    .pp-alerts{display:grid;gap:8px;margin:8px 0;padding:0;list-style:none}.pp-alerts li,.pp-ok{display:flex;gap:8px;align-items:flex-start;font-size:14px}.pp-alerts .line-ico,.pp-ok .line-ico{width:18px;height:18px;flex:none;margin-top:1px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.pp-alerts .line-ico{color:var(--warm)}
    .pp-cards,.pp-exos{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:13px}.planif .pp-card{display:grid;gap:5px;align-content:start;padding:13px;border:1px solid var(--line);border-top:5px solid var(--c);border-radius:10px;background:var(--panel);text-align:left;font-size:14px;color:var(--soft)}.pp-card strong{font-size:16px;color:var(--ink)}.planif button.pp-card:hover{border-color:var(--c)}.pp-tags{display:flex;flex-wrap:wrap;gap:5px}.pp-tag{display:inline-block;padding:3px 13px;border-radius:999px;background:var(--c);color:var(--t-ink);font-size:14px;font-weight:600;white-space:nowrap}
    .pp-weeks{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:13px}.pp-week{display:flex;flex-direction:column;gap:8px;padding:13px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}.pp-week>.pp-btn{align-self:flex-start}.pp-week header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px 8px}.pp-week header span,.pp-week>p{margin:0;font-size:14px;color:var(--soft)}.pp-week dl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0}.pp-week dt{font-size:14px;color:var(--soft)}.pp-week dd{margin:0;font-weight:650;font-variant-numeric:tabular-nums}.pp-list{display:grid;gap:5px}.planif .pp-line{display:grid;grid-template-columns:auto 1fr;gap:1px 8px;width:100%;padding:8px 13px;border-radius:8px;background:var(--c);color:var(--t-ink);text-align:left;font-size:14px}.pp-line small{grid-column:1/-1;font-size:14px}.planif .pp-line.is-draft{background:color-mix(in srgb,var(--c) 26%,var(--bg));color:var(--ink);border:1px dashed var(--c)}
    .planif .pp-schema{display:block;width:100%;padding:0;margin:0 0 5px;border-radius:7px;overflow:hidden;background:#c4d79b}.pp-schema img,.pp-zoom{display:block;width:100%;height:auto}.pp-exo .pp-schema{height:170px}.pp-exo .pp-schema img{height:100%;object-fit:contain}.planif .pp-schema.is-small{width:200px;max-width:100%;margin:8px 0}.pp-notes,.secure-dialog .field-sheet .pp-notes{white-space:pre-line}.pp-tests{display:flex;flex-wrap:wrap;gap:8px 13px;align-items:center;justify-content:space-between;margin:5px 0 8px}.pp-tests p{margin:0;color:var(--ink);font-weight:600}.field-sheet .pp-schema{display:block;width:min(380px,100%);margin:5px 0;padding:0;border:0;background:none;cursor:default}.fs-tests td{height:30px}.fs-tests small{color:var(--t-ink2);font-size:14px}
    .pl-paint{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:8px 0}.pl-pop-box .pl-paint{margin:0;padding:5px 13px 13px}html body .pl-paint button[data-paint]:not(.is-text){width:28px;height:28px;min-height:0;padding:0;border:1px solid #0003;border-radius:50%;cursor:pointer}html body .pl-paint button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:2px}.pl-paint input[type=color]{width:34px;height:30px;padding:1px;border:1px solid var(--t-mut);border-radius:7px;background:none;cursor:pointer}html body .pl-paint .is-text{width:auto;min-height:28px;padding:0 5px;border:0;background:none;color:inherit;font-size:14px;text-decoration:underline;cursor:pointer}
    .fx{--fx:var(--t-mut);--fh:var(--drop,#f2f2f2);--fb:var(--bg,#fff);--fi:var(--ink,var(--t-ink))}.field-sheet .fx{--fh:#f2f2f2;--fb:#fff;--fi:var(--t-ink)}.planif .fx{--fh:color-mix(in srgb,var(--ink) 8%,var(--bg))}.fx-page{min-width:0;container-type:inline-size}
    .fx-head{display:grid;grid-template-columns:92px minmax(0,1fr) minmax(0,1.9fr);border:1px solid var(--fx);background:var(--fb);color:var(--fi)}.fx-logo{grid-row:1/4;width:70px;height:70px;margin:auto;object-fit:contain}.fx-h{display:grid;grid-template-columns:112px minmax(0,1fr);border-left:1px solid var(--fx)}.fx-h:nth-of-type(n+3){border-top:1px solid var(--fx)}.fx-h span,.fx-cell h4,.fx-small span{display:flex;align-items:center;justify-content:center;margin:0;padding:5px 6px;background:var(--fh);color:var(--fi);font:italic 700 12.5px/1.25 var(--f),'Segoe UI',system-ui,sans-serif;text-align:center}.fx-h b,.fx-small b,.fx-gear b{display:block;padding:5px 7px;font-weight:600;text-align:center;font-size:14px;overflow-wrap:anywhere}.fx-small b,.fx-gear b{font-weight:400;font-size:13px}.fx-small b{padding:5px 2px}
    .fx-gear{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));margin:12px 0;border:1px solid var(--fx);background:#fff;color:var(--t-ink)}.fx-gear>*{display:grid;justify-items:center;align-content:start;gap:2px;padding:5px 2px;font-size:13px;color:var(--t-ink);text-align:center}.fx-gear>*+*{border-left:1px solid var(--t-line)}.fx-gear svg{max-width:100%}
    .fx-grid{display:grid;grid-template-columns:32px minmax(0,28fr) minmax(0,28fr) minmax(0,41fr);border:1px solid var(--fx);background:var(--fb);color:var(--fi)}.fx-org{display:grid;place-items:center;background:color-mix(in srgb,var(--fi) 16%,var(--fb))}.fx-org span{writing-mode:vertical-rl;transform:rotate(180deg);font:700 14px var(--f),'Segoe UI',system-ui,sans-serif;letter-spacing:0;text-transform:none}.fx-col{display:flex;flex-direction:column;min-width:0;border-left:1px solid var(--fx)}.fx-cell{display:flex;flex-direction:column}.fx-cell+.fx-cell h4{border-top:1px solid var(--fx)}.fx-cell h4{border-bottom:1px solid var(--fx);text-transform:none}.fx-cell.is-grow{flex:1}.fx-text{min-height:30px;padding:6px 8px;font-size:14px;line-height:1.4;white-space:pre-line;overflow-wrap:anywhere}strong.fx-title{display:block;padding:6px 8px 0;font-size:14px}
    .fx-smalls{display:grid;grid-template-columns:1fr .8fr 1.35fr 1fr}.fx-small{display:block;min-width:0;border-bottom:1px solid var(--fx)}.fx-small+.fx-small{border-left:1px solid var(--fx)}.fx-small span{padding:5px 2px;border-bottom:1px solid var(--fx);font-size:13px;text-transform:none}.fx-field{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:170px;padding:8px;background:#c4d79b}.fx-field .pp-schema,.planif .fx-field .pp-schema,.field-sheet .fx-field .pp-schema{width:100%;margin:0;background:none}.fx-field .pp-schema img{max-height:380px;object-fit:contain}
    .planif .fx input,.planif .fx .fx-edit{display:block;width:100%;min-width:0;min-height:32px;margin:0;padding:6px 8px;border:0;border-radius:0;background:transparent;color:var(--fi);font:400 14px/1.4 var(--f),'Segoe UI',system-ui,sans-serif}.planif .fx-h input,.planif .fx-h .fx-edit,.planif .fx-small input,.planif .fx-gear input{text-align:center}.planif .fx-gear input{min-height:26px;padding:2px;color:var(--t-ink);font-size:14px;border-top:1px solid var(--t-line)}.planif .fx .fx-edit{flex:1;box-sizing:border-box}.planif .fx .fx-edit.fx-title{flex:none;padding-bottom:0;font-weight:700;font-size:14px}.planif .fx-grid input:hover,.planif .fx-grid .fx-edit:hover,.planif .fx-head input:hover{background:var(--hover)}.planif .fx input:focus,.planif .fx .fx-edit:focus{outline:2px solid #3987e5;outline-offset:-2px}.planif .fx input::placeholder{color:var(--soft)}.planif .fx-gear input::placeholder{color:var(--t-ink2)}
    .pp-part.fx{margin-bottom:16px}.planif .pp-part-head button:disabled{opacity:.3}.planif .fx .pp-part-fields input,.planif .fx .pp-part-fields select{border:1px solid var(--line);border-radius:8px;background:var(--bg)}.fx-more{margin-top:8px;font-size:14px}.fx-more summary{padding:6px 0;color:var(--soft);cursor:pointer}.fx-more .pp-btn{margin-top:10px}.planif .fx .pp-link input{width:18px;min-height:18px;height:18px}.fx .pp-soft{margin:8px 0 0}
    .pp-switch{display:flex;gap:3px;margin-bottom:8px;padding:3px;border-radius:9px;background:var(--panel);border:1px solid var(--line)}.planif .pp-switch button{flex:1;min-height:34px;padding:5px 5px;border-radius:7px;font-size:14px;color:var(--soft)}.planif .pp-switch button[aria-pressed=true]{background:var(--ink);color:var(--bg);font-weight:600}.pp-pick.is-sessions{max-height:62vh}.pp-pick details{border:1px solid var(--line);border-radius:8px;background:var(--panel)}.pp-pick summary{padding:8px 13px;font-size:14px;cursor:pointer}.pp-pick details[open]{padding-bottom:8px}.planif .pp-pick details button{display:block;width:calc(100% - 16px);margin:5px 8px 0;border-left-width:1px;background:var(--bg)}.planif .pp-pick .is-all{font-weight:600;text-align:center}
    .fx-schemas{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;max-height:52vh;overflow:auto}.fx-schemas button{padding:6px;border:1px solid var(--t-line);border-radius:8px;background:#fff;color:var(--t-ink);font:inherit;text-align:left;cursor:pointer}.fx-schemas img{display:block;width:100%;height:86px;object-fit:contain;background:#c4d79b}.fx-schemas small{display:block;margin-top:4px;font-size:13px}html body dialog.is-fiche{width:min(1100px,calc(100vw - 20px))}
    .planif .fx-field .fx-play,.fx-field .fx-play{position:absolute;top:8px;right:8px;min-height:40px;padding:6px 14px;border:1px solid var(--t-acc);border-radius:8px;background:var(--t-acc);color:#fff;font:600 14px var(--f),system-ui,sans-serif;cursor:pointer}@media print{.fx-play{display:none!important}}
    .fx-choose{margin-bottom:12px;padding:12px;border:2px dashed var(--line);border-radius:9px;background:var(--bg)}.planif .fx-choose label{display:grid;gap:6px;font-size:14px;font-weight:600}.planif .fx .fx-choose input{min-height:42px;padding:0 12px;border:1px solid var(--soft);border-radius:8px}.fx-choose p{margin:8px 0 0;color:var(--soft);font-size:14px}.fx-found{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;max-height:236px;margin-top:10px;overflow:auto}.fx-found.is-dialog{max-height:50vh}.fx-found button,.planif .fx-found button{display:flex;align-items:center;gap:10px;min-height:54px;padding:5px 10px;border:1px solid var(--line,var(--t-line));border-radius:8px;background:var(--panel,#fff);color:var(--ink,var(--t-ink));font:inherit;font-size:14px;text-align:left;cursor:pointer}.fx-found button:hover{border-color:#c8102e}.fx-found img{flex:none;width:62px;height:44px;border-radius:5px;background:#c4d79b;object-fit:contain}.fx-found small{display:block;color:var(--soft,var(--t-ink2));font-size:13px}
    .fx-bar{position:sticky;top:-20px;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:12px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--ink);font-size:14px}.planif .fx-bar button,.planif .fx-bar select{min-width:36px;min-height:36px;padding:0 9px;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink);font-size:14px;cursor:pointer}.planif .fx-bar button:hover{border-color:var(--soft)}.planif .fx-bar button[aria-pressed=true]{outline:2px solid #3987e5;outline-offset:-1px}.fx-swatches{display:flex;gap:5px;align-items:center}.planif .fx-swatches button{width:28px;min-width:28px;min-height:28px;padding:0;border-radius:50%;font-weight:700}.planif .fx-swatches button[style]{background:var(--c);border-color:#0004}.planif .fx-swatches input{width:34px;height:30px;padding:1px;border:1px solid var(--line);border-radius:7px;background:none}.fx-bar small{color:var(--soft);font-size:13px}
    .planif .fx .fx-ink{color:var(--c1)}.fx-ink{color:var(--c1)}.planif .fx .fx-edit{white-space:pre-wrap;overflow-wrap:anywhere;cursor:text}.planif .fx .fx-edit.fx-title:empty::before{content:'Nom de l’exercice';color:var(--soft);font-weight:400}.planif .fx .is-target{background:var(--hover)}
    .xi-page{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:20px;align-items:start;margin-bottom:20px}.xi-names{padding-bottom:12px;border-radius:12px;background:#fff;overflow:hidden}.xi-names h2{margin:0 0 6px;padding:12px 18px;background:#c8102e;color:#fff;font-size:18px}.xi-names label{display:grid;grid-template-columns:40px minmax(0,1fr);align-items:center;padding:0 18px}.xi-names span{color:var(--t-ink2);font-size:13px;font-weight:600}.xi-names input{box-sizing:border-box;width:100%;min-height:40px;padding:4px 2px;border:0;border-bottom:1px solid var(--t-line);border-radius:0;background:none;color:var(--t-ink);font:inherit;font-size:15px}.xi-names input:focus{outline:0;border-bottom:2px solid #c8102e}.xi-mark{max-width:240px}.xi-board svg{display:block;width:100%;height:auto;border-radius:12px;touch-action:pan-y;user-select:none;-webkit-user-select:none}.xi-board [data-slot]{touch-action:none}.xi-board [data-slot]:focus-visible{outline:3px solid #fff}.xi-side{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:20px;align-items:start}.xi-side>section{margin:0;min-width:0}.xi-side h3{margin:16px 0 8px;font-size:15px}.xi-side input[type=search]{box-sizing:border-box;width:100%;min-height:40px;margin-bottom:10px;padding:0 12px;border:1px solid var(--t-line);border-radius:8px;font:inherit}.xi-chips{display:flex;flex-wrap:wrap;gap:6px;max-height:250px;overflow:auto}.xi-chips button{display:flex;align-items:center;gap:6px;min-height:38px;padding:6px 11px;border:1px solid var(--t-line);border-radius:8px;background:#fff;color:var(--t-ink);font:inherit;font-size:14px;cursor:pointer}.xi-chips button:hover,.xi-saved button:hover{border-color:var(--t-acc)}.xi-chips small,.xi-saved small{color:var(--t-ink2);font-size:13px}.xi-chips .xi-add{border-style:dashed}.xi-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0 12px}.xi-kits{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:12px 0}.xi-kit{display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:8px;min-width:0;margin:0;padding:8px 12px 12px;border:1px solid var(--t-line);border-radius:9px}.xi-kit input[type=color]{width:100%;height:42px;padding:3px}.xi-check{display:flex;align-items:center;gap:9px;margin:10px 0;font-size:14px}.xi-check input{width:18px;height:18px}.xi-saved{display:flex;gap:8px;margin-bottom:16px;padding-bottom:4px;overflow-x:auto}.xi-saved button{display:grid;flex:none;gap:2px;padding:9px 13px;border:1px solid var(--t-line);border-radius:9px;background:#fff;color:var(--t-ink);font:inherit;font-size:14px;text-align:left;cursor:pointer}.xi-saved button[aria-pressed=true]{border-color:var(--t-acc);background:var(--t-accsoft)}.xi-ghost{position:fixed;left:0;top:0;z-index:90;padding:7px 12px;border-radius:8px;background:var(--t-acc);color:#fff;font:600 14px var(--f),system-ui,sans-serif;pointer-events:none}@media(max-width:980px){.xi-page,.xi-side{grid-template-columns:minmax(0,1fr)}}@media(max-width:760px){.xi-head .secure-actions{display:flex;flex-wrap:nowrap}.xi-head .secure-actions .btn{flex:1 1 auto;justify-content:center;padding:0 8px;min-height:44px}.xi-names input{font-size:16px}}@media(max-width:760px){.fx-bar{top:-14px;flex-wrap:nowrap;overflow-x:auto;padding:6px 8px;scrollbar-width:none}.fx-bar>*{flex:none}.planif .fx-bar select{font-size:16px}.fx-bar small{display:none}.planif .fx-swatches button{width:32px;min-width:32px;min-height:32px}}
    @container(max-width:720px){.fx-grid{grid-template-columns:minmax(0,1fr)}.fx-org{display:none}.fx-col{border-left:0}.fx-col+.fx-col{border-top:1px solid var(--fx)}.fx-head{grid-template-columns:minmax(0,1fr)}.fx-logo{display:none}.fx-h{border-left:0}.fx-h:nth-of-type(n+2){border-top:1px solid var(--fx)}.fx-gear{grid-template-columns:repeat(4,minmax(0,1fr))}.fx-gear>*{border-bottom:1px solid var(--t-line)}}
    @media(max-width:760px){.planif .fx input,.planif .fx .fx-edit,.planif .fx select{font-size:16px!important}dialog .fx-grid,dialog .fx-head{grid-template-columns:minmax(0,1fr)}dialog .fx-org,dialog .fx-logo{display:none}dialog .fx-col,dialog .fx-h{border-left:0}dialog .fx-col+.fx-col,dialog .fx-h:nth-of-type(n+2){border-top:1px solid var(--fx)}dialog .fx-gear{grid-template-columns:repeat(4,minmax(0,1fr))}html body .pl-paint button[data-paint]:not(.is-text){width:34px;height:34px}}
    @media print{.full-sheet .fx-small b{font-size:13px}.full-sheet .fx-gear>*{font-size:12px}.full-sheet .field-sheet>p,.full-sheet .fs-part>p{margin:4px 0;font-size:13px}.full-sheet strong.fx-title{font-size:14px}.full-sheet .fx-gear{margin:6px 0}.full-sheet .fx,.full-sheet .fx *{print-color-adjust:exact;-webkit-print-color-adjust:exact}.full-sheet .fx-field{min-height:120px}.full-sheet .fx-field .pp-schema{display:block!important}.full-sheet .fx-field .pp-schema img{max-height:230px}.full-sheet .fx-text{font-size:13px}.full-sheet .field-sheet h2{font-size:16px}}
    .planif .pp-card.is-open{border-color:var(--c);box-shadow:0 0 0 1px var(--c)}.pp-testgrid{max-height:70vh;overflow:auto;margin-bottom:13px}.pp-testgrid thead th{position:sticky;top:0;z-index:2;background:var(--bg)}.pp-table th[scope=row]{color:var(--ink);font-weight:500;white-space:nowrap}.pp-testgrid th:first-child{position:sticky;left:0;z-index:1;background:var(--bg)}.pp-testgrid thead th:first-child{z-index:3}.pp-testgrid input{width:88px;min-height:38px;padding:5px 8px;border:1px solid var(--line);border-radius:7px;background:var(--panel);color:var(--ink);font:500 16px var(--f),'Segoe UI',system-ui,sans-serif}.pp-table small{color:var(--soft);font-size:14px}.pp-testgrid small{display:block;white-space:nowrap}.pp-trend{max-width:720px;margin:0 0 13px}.pp-trend figcaption{font-size:14px;color:var(--soft)}.pp-trend svg{display:block;width:100%}.pp-trend text{font-size:14px;font-weight:600;fill:var(--ink);text-anchor:middle}.pp-trend .is-soft{fill:var(--soft);font-weight:400}.tr-line{fill:none;stroke:var(--real);stroke-width:2}.tr-dot{fill:var(--real);stroke:var(--bg);stroke-width:2}.planif .pp-part-head .is-text{width:auto;padding:0 8px;font-size:14px}.pp-part.is-linked{margin-top:-8px;border-top-style:dashed;border-top-left-radius:0;border-top-right-radius:0}.pp-link{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:14px}.is-load{margin-top:8px}.pp-sets{display:flex;flex-wrap:wrap;gap:8px}
    .pp-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:21px}.pp-field{display:grid;gap:5px;margin:13px 0;font-size:14px;color:var(--soft)}.planif .pp-field textarea,.planif .pp-field select,.pp-filters input,.pp-filters select,.pp-build-info select,.pp-part-fields input,.pp-part-fields select{width:100%;min-height:38px;padding:8px 13px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:400 14px var(--f),'Segoe UI',system-ui,sans-serif}.pp-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:13px}.pp-filters>*{flex:1 1 180px;max-width:360px}
    .pp-exo{display:flex;flex-direction:column;gap:5px;padding:13px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}.pp-exo header{display:flex;flex-wrap:wrap;gap:5px;justify-content:space-between}.pp-exo p{margin:0;font-size:14px}.pp-exo .pp-dose{color:var(--ink);font-weight:600}.pp-exo .pp-actions{margin-top:auto;padding-top:5px}
    .pp-build-info{display:flex;flex-wrap:wrap;align-items:end;gap:13px;margin-bottom:21px}.pp-build-info label{display:grid;gap:5px;font-size:14px;color:var(--soft)}#build-total{margin:0;padding:8px 13px;border-radius:8px;background:var(--panel);color:var(--ink);font-weight:650}#build-total.is-over{background:#a32338;color:#fff}.pp-builder{display:grid;grid-template-columns:300px minmax(0,1fr);gap:21px;align-items:start}.pp-side{position:sticky;top:0}.pp-side .pp-filters{margin-top:13px}.pp-pick{display:grid;gap:5px;max-height:55vh;overflow:auto}.planif .pp-pick button{padding:8px 13px;border:1px solid var(--line);border-left:5px solid var(--c);border-radius:8px;background:var(--panel);text-align:left;font-size:14px}.planif .pp-pick button:hover{border-color:var(--c)}.pp-pick small{display:block;font-size:14px;color:var(--soft)}.pp-part{padding:13px;margin-bottom:8px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}.pp-part-head{display:flex;justify-content:space-between;gap:8px;align-items:start}.pp-part-head span{display:flex}.planif .pp-part-head button{width:34px;height:34px;font-size:16px;color:var(--soft)}.pp-part-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}.pp-part-fields label{display:grid;gap:3px;font-size:14px;color:var(--soft)}.pp-soft{font-size:14px;color:var(--soft)}
    .pp-players{display:grid;border-top:1px solid var(--line)}.pp-players article{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:13px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}.pp-players small,.pp-stages small{display:block;font-size:14px;color:var(--soft)}.pp-level{display:inline-block;padding:3px 13px;border-radius:999px;color:var(--t-ink);font-size:14px;font-weight:600;background:var(--t-mut)}.l-light{background:#f3d362}.l-adapted{background:#f49a52}.l-indiv{background:#f07f7d}.pp-stages{display:grid;gap:8px;margin:0;padding-left:21px;font-size:14px}.pp-stages li{color:var(--soft)}.pp-stages .is-done strong{text-decoration:line-through}.pp-stages .is-now,.pp-stages .is-now strong{color:var(--ink)}
    html body dialog.pp-wide{width:min(900px,calc(100vw - 20px));max-width:none}.pp-rows{display:grid;gap:8px;margin:8px 0}.pp-rows h3{margin:8px 0 0;font-size:14px}.pp-row{display:grid;grid-template-columns:2fr 1.5fr 80px 70px 1.7fr 34px;gap:8px;align-items:end}.pp-row.is-fill{grid-template-columns:26px 2fr 1.2fr 100px 80px 70px}.pp-row .fill-line{display:none}.fill-edit{display:contents}.pp-row label,.pp-picks label{display:grid;gap:3px;min-width:0;font-size:14px;color:var(--t-ink2)}.pp-row input:not([type=checkbox]),.pp-row select,.pp-picks select,.pp-picks input{box-sizing:border-box;width:100%;min-width:0;min-height:36px;padding:5px 8px;border:1px solid var(--t-line);border-radius:7px;background:#fff;font-size:14px}.pp-row .pp-on{padding-bottom:8px}.pp-row .pp-on input{width:20px;height:20px}.pp-row>button{height:36px;border:0;background:none;font-size:20px;cursor:pointer}.pp-picks{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
    #test-import [data-jump][hidden]{display:none}.imp-cols{display:grid;gap:8px}.imp-cols label{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:13px;align-items:center;padding:5px 0;border-top:1px solid var(--t-line)}.imp-cols strong,.imp-cols small{display:block;overflow-wrap:anywhere}.imp-cols small{color:var(--t-ink2);font-size:14px}.imp-cols select{box-sizing:border-box;width:100%;min-height:44px;padding:5px 8px;border:1px solid var(--t-line);border-radius:10px;background:#fff;font:inherit;font-size:16px}
    .pp-checks,.pp-choices{display:flex;flex-wrap:wrap;gap:8px 13px;margin:13px 0;padding:0;border:0;font-size:14px}.pp-checks legend,.pp-choices legend{margin-bottom:5px;font-size:14px;color:var(--t-ink2)}.pp-checks label{display:flex;gap:5px;align-items:center}.pp-choices{display:grid}.pp-choices label{display:flex;gap:8px;align-items:flex-start}.pp-choices small{display:block;color:var(--t-ink2)}
    .field-sheet{font-size:16px;line-height:1.5;color:var(--t-ink)}.field-sheet h2{margin:0;font-size:20px}.secure-dialog .field-sheet p{margin:5px 0;font-size:16px;color:var(--t-ink)}.field-sheet h3{margin:13px 0 5px;padding-bottom:3px;border-bottom:2px solid var(--t-acc);font-size:16px}.fs-part{margin-bottom:8px;break-inside:avoid}.field-sheet table{width:100%;border-collapse:collapse;font-size:14px}.field-sheet th,.field-sheet td{padding:5px 8px;border:1px solid var(--t-line);text-align:left;vertical-align:top}.field-sheet ul{margin:0;padding-left:21px}
    .planif .pl-event.is-draft{background:color-mix(in srgb,var(--c) 28%,var(--bg));color:var(--ink);border:1px dashed var(--c)}.pl-event.is-draft small{color:var(--soft)}
    @media(max-width:760px){.pl-page{padding:13px 13px 21px}.pp-builder{grid-template-columns:minmax(0,1fr)}.pp-side{position:static}.pp-pick{max-height:230px}.pp-players article{grid-template-columns:1fr auto}.pp-players article>div:first-child{grid-column:1/-1}.planif .pp-btn{min-height:42px}.an-row{grid-template-columns:104px auto}.an-label{padding:8px;font-size:14px}.pp-row{grid-template-columns:repeat(3,minmax(0,1fr));padding-bottom:8px;border-bottom:1px solid var(--t-line)}.pp-row label:nth-of-type(1){grid-column:1/-1}.pp-weeks{grid-template-columns:minmax(0,1fr)}}
    .planif .pl-group{max-width:520px;margin-bottom:21px}.planif .pl-group button{min-height:44px;font-size:14px}
    .pl-agenda-week{display:grid;gap:8px;max-width:820px;margin-bottom:8px}.pl-agenda-week header{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-bottom:5px;border-bottom:2px solid var(--line)}.pl-agenda-week h3{margin:0;font-size:16px;font-weight:700;color:var(--ink)}.pl-agenda-week header span{color:var(--soft);font-size:14px;text-align:right}.pl-agenda-tags{display:flex;flex-wrap:wrap;gap:5px}.planif .pl-agenda-tags .pl-cycle{max-width:100%;margin:0;padding:5px 13px;border-radius:999px;font-size:14px}.pl-agenda-week .pl-agenda-day{border-top:0;padding-top:0}.planif .pl-agenda-week .pl-publish{justify-self:start}
    .planif .pp-group{margin:13px 0 8px;font-size:14px;color:var(--soft)}.pp-now{display:grid;gap:5px;margin-top:5px;color:var(--ink)}.pp-now i{display:block;height:8px;border-radius:4px;background:var(--drop)}.pp-now u{display:block;height:100%;border-radius:4px;background:var(--c)}
    .planif .pp-exo-head{display:flex;flex-wrap:wrap;gap:5px;justify-content:space-between;width:100%;padding:0;font-size:16px;text-align:left;cursor:default}.pp-exo-head small{display:none}.pp-exo-body{display:flex;flex:1;flex-direction:column;gap:5px}
    .pp-stage{display:grid;gap:2px;margin:0}.pp-stage small,.pp-stage span{color:var(--soft);font-size:14px}.pp-stage strong{font-size:16px}
    @media(max-width:760px){
      .pl-modules{display:grid!important;grid-template-columns:repeat(4,auto);gap:5px!important;padding:8px!important;overflow:visible!important}html body .pl-modules button{min-height:44px;padding:0 5px!important;font-size:14px!important;text-align:center}
      .pl-bar{flex-wrap:wrap}.planif .pl-bar .pl-side-toggle{display:none}.pl-bar [data-plan-step="-1"]{order:1}.pl-bar h2{order:2;flex:1 1 0;margin:0;font-size:16px;text-align:center}.pl-bar [data-plan-step="1"]{order:3}.pl-bar [data-plan-today]{order:4}.pl-bar .pl-new{order:5}.pl-views{order:6;flex:1 1 60%;width:auto}.planif .pl-bar select{order:7;flex:1 1 30%;height:44px;max-width:none;font-size:16px}.pl-bar .pl-publish{order:8;flex:1 1 100%}
      .planif .pl-bar .pl-icon{width:44px;height:44px}.planif .pl-bar .pl-pill,.planif .pl-agenda-week .pl-publish{height:44px;font-size:14px}.planif .pl-views button{height:38px;font-size:14px}
      .pl-agenda{gap:13px}.planif .pl-agenda .pl-item{display:flex;gap:5px;align-items:stretch}.planif .pl-agenda .pl-event.is-line{display:flex;flex:1;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;min-height:56px;padding:8px 13px;border-radius:10px}.pl-agenda .is-line b{font-size:16px}.pl-agenda .is-line b span,.pl-agenda .is-line small{overflow:visible;white-space:normal}.pl-agenda .is-line small{margin:0;font-size:14px}.planif .pl-agenda .pl-content{min-height:56px;border-radius:10px}.planif .pl-agenda .pl-cycle{min-height:36px}
      .planif .pp-head{gap:8px;margin-bottom:13px}.pp-section{margin-top:21px}.pp-head h2{font-size:20px}.pp-filters input{flex:1 1 100%;max-width:none}.pp-filters select{flex:1 1 40%;min-width:0;max-width:none}.planif .pp-filters input,.planif .pp-filters select{min-height:44px;font-size:16px}
      .pp-exos{gap:8px}.pp-exo{padding:0}.planif .pp-exo-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px 8px;min-height:60px;padding:8px 13px;cursor:pointer}.pp-exo-head small{display:block;grid-column:1/-1;color:var(--soft);font-size:14px}.pp-exo-body{display:none;padding:0 13px 13px}.pp-exo.is-open .pp-exo-body{display:flex}.pp-exo-body .pp-dose{display:none}
      .pp-row.is-fill{grid-template-columns:40px minmax(0,1fr);gap:0;align-items:center;padding:0}.pp-row.is-fill .pp-on{grid-column:1;place-items:center start;align-content:center;min-height:48px;padding:0}.pp-row.is-fill .pp-on input{width:24px;height:24px}.pp-rows .pp-row.is-fill .fill-line{display:grid;grid-template-columns:58px minmax(0,1fr) auto 12px;gap:8px;align-items:center;width:100%;height:auto;min-height:48px;padding:5px 0;color:var(--t-ink);font:inherit;font-size:14px;text-align:left}.fill-line span{color:var(--t-ink2);font-size:14px;white-space:nowrap}.fill-line small{display:block;color:var(--t-acc);font-size:14px;font-weight:500}.fill-line::after{content:'';width:7px;height:7px;border:solid var(--t-ink2);border-width:0 2px 2px 0;transform:rotate(45deg) translateY(-3px)}.is-open .fill-line::after{transform:rotate(-135deg)}.is-off .fill-line{opacity:.6}
      .pp-row.is-fill .fill-edit{display:none;grid-column:1/-1;grid-template-columns:1.5fr 1fr;gap:8px;padding:5px 0 13px}.pp-row.is-fill.is-open .fill-edit{display:grid}.pp-row.is-fill .fill-edit label:first-child{grid-column:1/-1}.pp-row.is-fill .fill-edit input,.pp-row.is-fill .fill-edit select{min-height:44px;font-size:16px}
      .an-fold{padding:13px}.an-fold[open]>summary{margin-bottom:13px}
    }
  </style>`);

  return { playerDecision, openDecisionDialog, levelLabel, openMonthDialog, openSessionSheet, sharePanel, openShareDialog, planState, savePlanRow, planKey, sessionMeta, planRows, planExos, planTrainings, renderCompo, drawCompo, renderPlanSpace, setupPlanSpace };
})(document.currentScript?.src);
