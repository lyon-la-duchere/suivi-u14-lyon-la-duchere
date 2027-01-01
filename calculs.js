// Calculs du suivi U14 (sans affichage ni accès aux données) : utilisés par secure-app.js et vérifiés par
// les tests automatiques (tests/calculs.html). Toute règle de calcul se modifie ici, puis on relance les tests.
(function () {
  // ——— Dates ———
  const todayKey = () => new Date().toLocaleDateString('sv-SE');
  const shiftDays = (key, days) => {
    const date = new Date(`${key}T12:00:00`);
    date.setDate(date.getDate() + days);
    return date.toLocaleDateString('sv-SE');
  };
  const dayDiff = (from, to) => Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000);
  // Lundi de la semaine d’une date (« AAAA-MM-JJ »).
  const mondayOf = (key) => shiftDays(key, -((new Date(`${key}T12:00:00`).getDay() + 6) % 7));

  // Horaires du planning : « 18:30:00 » <-> 1110 minutes.
  const timeToMinutes = (value) => { const found = /^(\d{1,2}):(\d{2})/.exec(value || ''); return found ? Number(found[1]) * 60 + Number(found[2]) : null; };
  const minutesToTime = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  // Événements qui se chevauchent : colonne de chacun et nombre de colonnes de son groupe.
  function layoutEvents(events) {
    const places = [];
    let group = [];
    let ends = [];
    const close = () => { group.forEach((index) => { places[index].columns = ends.length; }); group = []; ends = []; };
    events.map((event, index) => ({ ...event, index })).sort((a, b) => a.start - b.start || b.end - a.end).forEach((event) => {
      if (ends.length && ends.every((end) => end <= event.start)) close();
      let column = ends.findIndex((end) => end <= event.start);
      if (column < 0) column = ends.length;
      ends[column] = event.end;
      places[event.index] = { column, columns: 1 };
      group.push(event.index);
    });
    close();
    return places;
  }

  // ——— Séances et seuils de couleur ———
  const isMatch = (session) => session?.session_type === 'match';
  const weekLoadTone = (value) => (value > 2300 ? 'red' : value >= 1900 ? 'orange' : value >= 1500 ? 'green' : 'blue');
  const sessionLoadTone = (value, session) => {
    const [low, mid, high] = isMatch(session) ? [400, 550, 700] : [200, 450, 700];
    return value > high ? 'red' : value > mid ? 'orange' : value >= low ? 'green' : 'blue';
  };
  const wellnessTone = (value) => (value >= 77 ? 'green' : value >= 62 ? 'lime' : value >= 48 ? 'yellow' : 'red');

  const WELLNESS_WEIGHTS = {
    '00000000-0000-4000-8000-0000000000a1': 14,
    '00000000-0000-4000-8000-0000000000a2': 19,
    '00000000-0000-4000-8000-0000000000a3': 20,
    '00000000-0000-4000-8000-0000000000a4': 19,
    '00000000-0000-4000-8000-0000000000a5': 14,
    '00000000-0000-4000-8000-0000000000a6': 14,
  };
  // Questions cachées par le staff : le score se calcule sur celles qui ont été posées, ramené à 100 %.
  function wellnessScore(session, response) {
    const questions = Array.isArray(session?.form_snapshot) ? session.form_snapshot : [];
    let total = 0;
    let weight = 0;
    let asked = 0;
    for (const question of questions) {
      const questionWeight = WELLNESS_WEIGHTS[question.id];
      const value = Number(response?.answers?.[question.id]);
      asked += questionWeight || 0;
      if (!questionWeight || !Number.isFinite(value)) continue;
      total += value * questionWeight;
      weight += questionWeight;
    }
    return asked && weight === asked ? Math.round(((total * 100) / weight / 5) * 10) / 10 : null;
  }

  // ——— Petite phrase après un questionnaire ———
  // Une seule phrase, bienveillante et sans chiffre. « history » = réponses précédentes du joueur (objets « answers »,
  // de la plus ancienne à la plus récente) ; vide quand il répond sans compte : on ne parle alors pas d’habitude.
  const WELLNESS_ADVICE = [
    { id: 'a4', less: 'Tu as plus mal que d’habitude : dis-le au coach avant de commencer.', low: 'Tu as signalé des douleurs : dis-le au coach avant de commencer.' },
    { id: 'a2', less: 'Tu as moins bien dormi que d’habitude : essaie de te coucher plus tôt ce soir.', low: 'Tu as peu dormi : essaie de te coucher plus tôt ce soir.' },
    { id: 'a3', less: 'Tu as moins d’énergie que d’habitude : échauffe-toi bien et repose-toi après.', low: 'Tu manques d’énergie : échauffe-toi bien et repose-toi après.' },
    { id: 'a5', less: 'Tu as moins bien mangé que d’habitude : prévois une collation et un vrai repas ce soir.', low: 'Tu as peu mangé : prévois une collation et un vrai repas ce soir.' },
    { id: 'a6', less: 'Tu es plus tendu que d’habitude : souffle un bon coup, et parles-en au staff si tu veux.', low: 'Journée tendue : souffle un bon coup, et parles-en au staff si tu veux.' },
    { id: 'a1', less: 'Moins en forme dans la tête que d’habitude ? Le staff est là si tu veux en parler.', low: 'Journée difficile ? Le staff est là si tu veux en parler.' },
  ];
  const averageOf = (list) => (list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null);
  function wellnessAdvice(questions, answers, history = []) {
    let best = null;
    let known = 0;
    let gain = 0;
    let sum = 0;
    let compared = 0;
    WELLNESS_ADVICE.forEach((advice) => {
      const preset = SCALE_PRESETS.find((item) => item.ids[0] === advice.id);
      const question = (questions || []).find((item) => String(item.id).endsWith(advice.id) || preset.match.test(item.prompt || ''));
      const value = Number(answers?.[question?.id]);
      if (!question || !(value >= 1 && value <= 5)) return;
      known += 1;
      sum += value;
      const before = history.map((item) => Number(item?.[question.id])).filter((item) => item >= 1 && item <= 5).slice(-10);
      const usual = before.length >= 3 ? averageOf(before) : null;
      const drop = usual === null ? 0 : usual - value;
      if (usual !== null) { compared += 1; gain -= drop; }
      // Une note basse compte toujours ; une note moyenne seulement si elle est nettement sous l’habitude du joueur.
      // Une douleur passe avant tout le reste.
      const weight = value <= 2 ? (advice.id === 'a4' ? 100 : 10 - value + Math.max(0, drop)) : value === 3 && drop >= 1 ? drop : 0;
      if (weight > (best?.weight || 0)) best = { weight, text: drop >= 1 ? advice.less : advice.low };
    });
    if (best) return best.text;
    if (!known) return '';
    if (compared >= 3 && gain / compared >= 0.5) return 'Tu es en meilleure forme que d’habitude : profites-en !';
    if (sum / known >= 4) return 'Tout est au vert : bonne séance !';
    return 'Rien à signaler : bonne séance !';
  }
  function effortAdvice(rpe, history = []) {
    const value = Number(rpe);
    if (rpe === null || rpe === undefined || rpe === '' || !Number.isFinite(value)) return '';
    const before = history.map(Number).filter(Number.isFinite).slice(-10);
    const usual = before.length >= 3 ? averageOf(before) : null;
    if (value >= 8) return 'Grosse séance ! Bois, mange bien et couche-toi tôt pour récupérer.';
    if (usual !== null && value - usual >= 2) return 'C’était plus dur que d’habitude : pense à bien récupérer ce soir.';
    if (value <= 3) return 'Séance tranquille : tu devrais être frais pour la prochaine.';
    return 'Bien joué ! Bois de l’eau et prends un vrai repas pour récupérer.';
  }
  // Évolution d’un test par rapport au joueur lui-même : dernière mesure contre la précédente. Moins de 1 % = stable.
  function ownProgress(history, lower = false) {
    if (!history.length) return null;
    const last = history[history.length - 1];
    if (history.length === 1) return { last, state: 'first', record: false };
    const previous = history[history.length - 2];
    const first = history[0];
    const delta = last.value - previous.value;
    const small = Math.abs(delta) < Math.abs(previous.value) * 0.01 || delta === 0;
    const earlier = history.slice(0, -1).map((item) => item.value);
    const record = lower ? last.value < Math.min(...earlier) : last.value > Math.max(...earlier);
    return { last, previous, first, delta, state: small ? 'stable' : (delta < 0) === lower ? 'better' : 'lower', record };
  }

  // ——— Indicateurs de charge (7 jours, 28 jours) ———
  // daily : Map « AAAA-MM-JJ » → charge du jour (UA), seulement les jours avec une charge mesurée.
  // Charge aiguë = 7 derniers jours ; chronique = moyenne hebdomadaire des 28 derniers jours (semaine en
  // cours comprise), valable si au moins 3 semaines sur 4 ont une charge ; monotonie = moyenne / écart-type
  // sur 7 jours (repos = 0) ; contrainte = charge aiguë × monotonie.
  function loadIndicators(daily, today) {
    const rollingDates = Array.from({ length: 35 }, (_, offset) => shiftDays(today, offset - 34));
    const rolling35 = rollingDates.map((date) => daily.get(date) || 0);
    const recent7 = rolling35.slice(-7);
    const weeklyLoad = recent7.reduce((sum, value) => sum + value, 0);
    const mean7 = weeklyLoad / 7;
    const deviation7 = Math.sqrt(recent7.reduce((sum, value) => sum + (value - mean7) ** 2, 0) / 7);
    const monotony = deviation7 > 0 ? mean7 / deviation7 : null;
    const chronicWeeks = [7, 14, 21, 28].filter((start) => rollingDates.slice(start, start + 7).some((date) => daily.has(date))).length;
    const chronic = rolling35.slice(7).reduce((sum, value) => sum + value, 0) / 4;
    const ratio = chronicWeeks >= 3 && chronic > 0 ? weeklyLoad / chronic : null;
    const strain = monotony === null ? null : weeklyLoad * monotony;
    // Fitness (Gazzano) = charge aiguë − contrainte.
    const fitness = strain === null ? null : weeklyLoad - strain;
    const loadState = ratio === null
      ? 'load-pending'
      : ratio < 0.8 ? 'load-under' : ratio > 1.5 ? 'load-risk' : ratio > 1.3 ? 'load-over' : 'load-normal';
    return { rollingDates, weeklyLoad, chronic, chronicWeeks, ratio, monotony, strain, fitness, loadState };
  }

  // ——— Blessures ———
  function injuryStatus(injury, today = todayKey()) {
    if (injury.return_date && injury.return_date <= today) return 'recovered';
    if (injury.progressive_from && injury.progressive_from <= today) return 'progressive';
    return 'out';
  }
  // Jours d’indisponibilité : de la blessure à la reprise (progressive ou complète), ou jusqu’à aujourd’hui.
  function injuryDaysOut(injury, today = todayKey()) {
    const end = [injury.progressive_from, injury.return_date].filter(Boolean).filter((date) => date <= today).sort()[0] || today;
    return Math.max(0, dayDiff(injury.injury_date, end));
  }

  // Réponses détaillées des échelles : chaque note a sa phrase et sa pastille de couleur (rouge = mauvais, vert = bien).
  // Les phrases sont choisies d'après l'identifiant de la question, sinon d'après des mots de l'intitulé.
  const SCALE_PRESETS = [
    { ids: ['a1'], match: /humeur/i, labels: ['Je suis très énervé ou très triste', 'Je suis de mauvaise humeur', 'Ça va, sans plus', 'Je suis de bonne humeur', 'Je suis de très bonne humeur'] },
    { ids: ['a2'], match: /sommeil|dormi/i, labels: ['Je n’ai presque pas dormi', 'J’ai mal dormi, je me suis réveillé plusieurs fois', 'J’ai dormi moyennement, je suis encore un peu fatigué', 'J’ai bien dormi', 'J’ai très bien dormi, je suis bien reposé'] },
    { ids: ['a3'], match: /[ée]nergie/i, labels: ['Je suis épuisé, je n’ai plus d’énergie', 'Je suis fatigué', 'Ça va, j’ai un peu d’énergie', 'Je suis en forme', 'J’ai plein d’énergie, je suis à fond'] },
    { ids: ['a4'], match: /douleur|courbature|g[êe]ne/i, labels: ['J’ai très mal, j’ai du mal à bouger', 'J’ai mal, ça me gêne pour courir', 'J’ai des courbatures, mais je peux courir', 'Je sens une petite gêne', 'Je n’ai mal nulle part'] },
    { ids: ['a5'], match: /aliment|mang|nutrition|repas/i, labels: ['Je n’ai presque rien mangé', 'Je n’ai pas assez mangé', 'J’ai assez mangé, mais pas très équilibré', 'J’ai bien mangé', 'J’ai très bien mangé, de vrais repas complets'] },
    { ids: ['a6'], match: /stress/i, labels: ['Je suis très stressé, je n’arrive pas à me calmer', 'Je suis stressé', 'Je suis un peu stressé', 'Je suis plutôt calme', 'Je suis très calme, rien ne me stresse'] },
    { ids: ['a7'], match: /envie/i, labels: ['Je n’ai pas du tout envie', 'Je n’ai pas très envie', 'J’ai un peu envie', 'J’ai envie', 'J’ai très envie, j’ai hâte de commencer'] },
  ];
  const RPE_LABELS = [
    ['Repos', 'Je n’ai fait aucune activité'],
    ['Aucun effort', 'Je suis en pleine détente'],
    ['Extrêmement facile', 'Je peux maintenir ce rythme très longtemps'],
    ['Très facile', 'Je suis dans ma zone de confort et tout va bien'],
    ['Facile', 'Je commence à être légèrement essoufflé'],
    ['Modéré', 'Légèrement fatigant, je respire plus rapidement'],
    ['Moyennement difficile', 'Je peux parler mais en prenant des pauses'],
    ['Difficile', 'Je suis essoufflé'],
    ['Très difficile', 'Je sors de ma zone de confort'],
    ['Extrêmement difficile', 'Je peux tenir ce rythme sur une très courte période'],
    ['Effort maximal', 'Je ne peux pas parler'],
  ];
  const WELLNESS_COLORS = ['#e5484d', '#f08c2e', '#f2c94c', '#9ccc3d', '#2fa84f'];
  const RPE_COLORS = ['#8fd3e8', '#8fd3e8', '#8fd3e8', '#b7e07a', '#b7e07a', '#f2d64b', '#f2d64b', '#f5b638', '#f08c2e', '#e5484d', '#d93535'];
  const mixColor = (from, to, ratio) => {
    const parse = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
    const [a, b] = [parse(from), parse(to)];
    return `#${a.map((value, index) => Math.round(value + (b[index] - value) * ratio).toString(16).padStart(2, '0')).join('')}`;
  };
  function scaleOptions(question) {
    const min = Number(question.scaleMin ?? 1);
    const max = Number(question.scaleMax ?? 5);
    const values = Array.from({ length: Math.max(0, max - min + 1) }, (_, offset) => min + offset);
    // Libellés saisis par le staff (page Questionnaires) : un par note, « Titre | précision ».
    const saved = Array.isArray(question.options) && question.options.length === values.length && question.options.some((item) => String(item || '').trim())
      ? question.options.map((item) => String(item || '').split('|').map((part) => part.trim()))
      : null;
    const isRpe = question.metricKey === 'rpe' && min >= 0 && max <= 10;
    if (saved) {
      return values.map((value, index) => {
        const ratio = values.length > 1 ? index / (values.length - 1) : 1;
        const color = isRpe ? RPE_COLORS[value] : values.length === 5 ? WELLNESS_COLORS[index] : ratio < 0.5 ? mixColor('#e5484d', '#f2c94c', ratio * 2) : mixColor('#f2c94c', '#2fa84f', (ratio - 0.5) * 2);
        return { value, label: saved[index][0] || '', detail: saved[index].slice(1).join(' | '), color };
      });
    }
    if (isRpe) {
      return values.map((value) => ({ value, label: RPE_LABELS[value][0], detail: RPE_LABELS[value][1], color: RPE_COLORS[value] }));
    }
    const suffix = String(question.id || '').slice(-2);
    const text = `${question.prompt || ''} ${question.helpText || ''}`;
    const preset = values.length === 5 && (SCALE_PRESETS.find((item) => item.ids.includes(suffix)) || SCALE_PRESETS.find((item) => item.match.test(text)));
    return values.map((value, index) => {
      const ratio = values.length > 1 ? index / (values.length - 1) : 1;
      const color = values.length === 5 ? WELLNESS_COLORS[index] : ratio < 0.5 ? mixColor('#e5484d', '#f2c94c', ratio * 2) : mixColor('#f2c94c', '#2fa84f', (ratio - 0.5) * 2);
      const label = preset ? preset.labels[index] : value === min ? question.minLabel || '' : value === max ? question.maxLabel || '' : '';
      return { value, label, detail: '', color };
    });
  }

  // Comptes créés avec un numéro de téléphone (sans SMS) : le numéro devient un identifiant technique
  // « tel.33612345678@lyon-la-duchere.github.io ». Aucun e-mail n’y est jamais envoyé.
  const PHONE_DOMAIN = 'lyon-la-duchere.github.io';
  const phoneDigits = (value) => {
    const compact = String(value || '').replace(/[\s.\-()/]/g, '');
    if (/^\+\d{8,15}$/.test(compact)) return compact.slice(1);
    if (/^00\d{8,15}$/.test(compact)) return compact.slice(2);
    if (/^0\d{9}$/.test(compact)) return `33${compact.slice(1)}`;
    return null;
  };
  const phoneLogin = (digits) => `tel.${digits}@${PHONE_DOMAIN}`;
  const loginIdentifier = (value) => {
    const text = String(value || '').trim();
    if (text.includes('@')) return text.toLowerCase();
    const digits = phoneDigits(text);
    return digits ? phoneLogin(digits) : null;
  };
  const contactText = (email) => {
    const match = /^tel\.(\d+)@lyon-la-duchere\.github\.io$/i.exec(email || '');
    if (!match) return email || '';
    const digits = match[1];
    return digits.startsWith('33') && digits.length === 11 ? `0${digits.slice(2)}`.replace(/(\d{2})(?=\d)/g, '$1 ') : `+${digits}`;
  };

  // ——— Comparaison de questionnaires (ordre des clés et valeurs vides ignorés) ———
  const stableJson = (value) => (Array.isArray(value)
    ? `[${value.map(stableJson).join(',')}]`
    : value && typeof value === 'object'
      ? `{${Object.keys(value).filter((key) => value[key] !== undefined && value[key] !== null && value[key] !== '').sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`
      : JSON.stringify(value ?? null));

  // ——— Statistiques d’équipe (matchs dont le score est saisi) ———
  const matchOutcome = (match) => (match.score_for == null || match.score_against == null ? null
    : match.score_for > match.score_against ? 'V' : match.score_for === match.score_against ? 'N' : 'D');
  const emptyRecord = () => ({ played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 });
  const addToRecord = (record, match, result) => {
    record.played += 1;
    if (result === 'V') record.wins += 1; else if (result === 'N') record.draws += 1; else record.losses += 1;
    record.goalsFor += Number(match.score_for);
    record.goalsAgainst += Number(match.score_against);
  };
  function teamStats(matches) {
    const played = (matches || []).filter((match) => matchOutcome(match))
      .sort((a, b) => a.match_date.localeCompare(b.match_date) || String(a.created_at || '').localeCompare(String(b.created_at || '')));
    const total = emptyRecord();
    const home = emptyRecord();
    const away = emptyRecord();
    const months = new Map();
    let cleanSheets = 0;
    let biggestWin = null;
    let biggestLoss = null;
    for (const match of played) {
      const result = matchOutcome(match);
      const gap = match.score_for - match.score_against;
      addToRecord(total, match, result);
      if (match.home_away === 'DOM') addToRecord(home, match, result);
      else if (match.home_away === 'EXT') addToRecord(away, match, result);
      const month = match.match_date.slice(0, 7);
      if (!months.has(month)) months.set(month, emptyRecord());
      addToRecord(months.get(month), match, result);
      if (Number(match.score_against) === 0) cleanSheets += 1;
      if (gap > 0 && (!biggestWin || gap > biggestWin.score_for - biggestWin.score_against)) biggestWin = match;
      if (gap < 0 && (!biggestLoss || gap < biggestLoss.score_for - biggestLoss.score_against)) biggestLoss = match;
    }
    const results = played.map(matchOutcome);
    let streak = null;
    if (results.length) {
      const last = results.at(-1);
      let count = 0;
      for (let index = results.length - 1; index >= 0 && results[index] === last; index -= 1) count += 1;
      streak = { result: last, count };
    }
    // Série sans défaite en cours (victoires et nuls).
    let unbeaten = 0;
    for (let index = results.length - 1; index >= 0 && results[index] !== 'D'; index -= 1) unbeaten += 1;
    return {
      ...total,
      points: total.wins * 3 + total.draws,
      diff: total.goalsFor - total.goalsAgainst,
      avgFor: total.played ? total.goalsFor / total.played : null,
      avgAgainst: total.played ? total.goalsAgainst / total.played : null,
      cleanSheets,
      form: played.slice(-5).reverse().map((match) => ({ match, result: matchOutcome(match) })),
      streak,
      unbeaten,
      home,
      away,
      months: [...months.entries()].map(([month, record]) => ({ month, ...record })),
      biggestWin,
      biggestLoss,
    };
  }

  // ——— Croissance et maturation ———
  // Âge en années décimales à une date donnée.
  const ageOn = (birthDate, date) => (birthDate && date ? dayDiff(birthDate, date) / 365.25 : null);
  // Équation de Mirwald et al. (2002) pour les garçons : années avant (–) ou après (+) le pic de croissance.
  function maturityOffset({ age, height, sitting, weight }) {
    if (![age, height, sitting, weight].every((value) => Number.isFinite(value) && value > 0)) return null;
    if (sitting >= height || sitting / height < 0.42 || sitting / height > 0.62 || age < 8 || age > 20) return null;
    const leg = height - sitting;
    return -9.236 + 0.0002708 * leg * sitting - 0.001663 * age * leg + 0.007216 * age * sitting + 0.02292 * (weight / height) * 100;
  }
  // Vitesse de croissance (cm/an) entre la dernière taille et une taille mesurée 3 à 15 mois avant (au plus près d’un an).
  function heightVelocity(measurements) {
    const list = (measurements || []).filter((item) => Number(item.height_cm) > 0)
      .sort((a, b) => a.measured_on.localeCompare(b.measured_on));
    const last = list.at(-1);
    if (!last) return null;
    const candidates = list.filter((item) => {
      const days = dayDiff(item.measured_on, last.measured_on);
      return days >= 90 && days <= 456;
    });
    if (!candidates.length) return null;
    const reference = candidates.reduce((best, item) => (Math.abs(dayDiff(item.measured_on, last.measured_on) - 365) < Math.abs(dayDiff(best.measured_on, last.measured_on) - 365) ? item : best));
    const days = dayDiff(reference.measured_on, last.measured_on);
    return { value: (Number(last.height_cm) - Number(reference.height_cm)) / (days / 365.25), from: reference.measured_on, to: last.measured_on, days };
  }
  // Phase de maturation et niveau d’alerte pour le staff.
  const GROWTH_FAST = 7; // cm/an : poussée de croissance
  function growthStatus(offset, velocity) {
    const speed = velocity && Number.isFinite(velocity.value) ? velocity.value : null;
    if (offset === null && speed === null) return null;
    const phase = offset === null ? null : offset < -1 ? 'pre' : offset <= 1 ? 'peak' : 'post';
    const fast = speed !== null && speed >= GROWTH_FAST;
    const nearPeak = offset !== null && Math.abs(offset) <= 0.5;
    const tone = fast || nearPeak ? 'red' : phase === 'peak' ? 'orange' : 'green';
    const label = fast ? 'En pleine poussée' : phase === 'peak' ? 'Autour du pic de croissance' : phase === 'pre' ? 'Avant le pic de croissance' : phase === 'post' ? 'Après le pic de croissance' : 'Croissance normale';
    return { phase, tone, label, alert: tone !== 'green', fast, speed };
  }

  // ——— Saisons ———
  // Saison en cours : celle sans date de fin (sinon la plus récente).
  const currentSeason = (seasons) => [...(seasons || [])].sort((a, b) => b.starts_on.localeCompare(a.starts_on)).find((season) => !season.ends_on)
    || [...(seasons || [])].sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] || null;
  const inSeason = (season, date) => !season || (!!date && date >= season.starts_on && (!season.ends_on || date <= season.ends_on));
  // Libellé de la saison suivante : « 2026-2027 » → « 2027-2028 ».
  const nextSeasonLabel = (label, today = todayKey()) => {
    const match = /^(\d{4})\s*[-/]\s*(\d{4})$/.exec(String(label || '').trim());
    if (match) return `${Number(match[1]) + 1}-${Number(match[2]) + 1}`;
    const year = Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 6 ? 0 : -1);
    return `${year}-${year + 1}`;
  };

  // ——— Tests physiques ———
  // Catalogue : [clé, libellé, unité, plus bas = meilleur]. Chaque test garde toutes ses mesures datées.
  // VMA et VMI viennent aussi des mesures (taille, poids…) déjà saisies : les deux sources sont fusionnées.
  const TEST_CATALOG = [
    ['Endurance', [['vma', 'VMA', 'km/h'], ['vmi', 'VMI (30-15 IFT)', 'km/h'], ['vo2', 'VO2max', 'ml/kg/min'], ['yoyo', 'Yo-Yo IR1', 'm']]],
    ['Vitesse', [['t5', '5 m', 's', true], ['t10', '10 m', 's', true], ['t15', '15 m', 's', true], ['t20', '20 m', 's', true], ['t25', '25 m', 's', true], ['t30', '30 m', 's', true], ['vmax', 'V max', 'km/h'], ['f0', 'F0', 'N'], ['f0kg', 'F0', 'N/kg'], ['v0', 'V0', 'm/s'], ['pmax', 'P max', 'W'], ['pmaxkg', 'P max', 'W/kg'], ['drf', 'DRF', '%'], ['rf10', 'RF 10 m', '%'], ['rfp', 'RF pic', '%']]],
    ['Agilité', [['a505', '505 Agility', 's', true], ['ill', 'Test de l’Illinois', 's', true]]],
    ['Force haut', [['shirado', 'Shirado-Ito (abdos)', 's'], ['sorensen', 'Sorensen (lombaires)', 's'], ['pompes', 'Pompes', 'rép.']]],
    ['Force bas', [['cmj_h', 'CMJ hauteur', 'cm'], ['cmj_tv', 'CMJ temps de vol', 'ms'], ['cmj_pm', 'CMJ P max', 'W'], ['sj_h', 'SJ hauteur', 'cm'], ['sj_tv', 'SJ temps de vol', 'ms'], ['sj_pm', 'SJ P max', 'W'], ['dj_h', 'DJ hauteur', 'cm'], ['dj_tc', 'DJ temps de contact', 'ms', true], ['dj_rsi', 'DJ RSI', ''], ['slh_g', 'Single leg hop gauche', 'cm'], ['slh_d', 'Single leg hop droit', 'cm'], ['bj', 'Broad jump', 'cm']]],
  ];
  // FMS (Cook) : 7 tests notés de 0 à 3 (côté le plus faible retenu) ; un test d’exclusion douloureux met 0 au test associé.
  const FMS_TESTS = [['ds', 'Deep squat', false], ['hs', 'Hurdle step', true], ['il', 'Inline lunge', true], ['sm', 'Shoulder mobility', true, 'cs'], ['aslr', 'Active straight leg raise', true], ['tspu', 'Trunk stability push-up', false, 'ce'], ['rs', 'Rotary stability', true, 'cf']];
  const FMS_CLEARING = [['cs_g', 'Clearing épaule gauche'], ['cs_d', 'Clearing épaule droite'], ['ce', 'Clearing extension (press-up)'], ['cf', 'Clearing flexion (rocking)']];
  const FMS_KEYS = [...FMS_TESTS.flatMap(([key, , both]) => (both ? [`fms_${key}_g`, `fms_${key}_d`] : [`fms_${key}`])), ...FMS_CLEARING.map(([key]) => `fms_${key}`)];
  // Plis cutanés (mm) et masse grasse manuelle (%).
  const SKINFOLDS = [['pli_bi', 'Bicipital'], ['pli_tri', 'Tricipital'], ['pli_sub', 'Sous-scapulaire'], ['pli_sup', 'Supra-iliaque']];
  const BODY_KEYS = [...SKINFOLDS.map(([key]) => key), 'mg_manual'];

  // Catalogue de la saison : tests masqués retirés, tests ajoutés par le staff dans leur catégorie.
  function testCatalog(settings = {}) {
    const hidden = new Set(settings.hidden || []);
    const cats = TEST_CATALOG.map(([name, tests]) => [name, tests.filter(([key]) => !hidden.has(key))]);
    (settings.custom || []).forEach((test) => {
      if (hidden.has(test.key)) return;
      let cat = cats.find(([name]) => name === test.cat);
      if (!cat) { cat = [test.cat, []]; cats.push(cat); }
      cat[1].push([test.key, test.label, test.unit || '', !!test.lower]);
    });
    return cats.filter(([, tests]) => tests.length);
  }
  const testIndex = (settings) => {
    const index = {};
    TEST_CATALOG.forEach(([cat, tests]) => tests.forEach(([key, label, unit, lower]) => { index[key] = { key, label, unit, lower: !!lower, cat }; }));
    (settings?.custom || []).forEach((test) => { index[test.key] = { key: test.key, label: test.label, unit: test.unit || '', lower: !!test.lower, cat: test.cat }; });
    return index;
  };
  // Clé d’un test ajouté : lettres et chiffres du nom, préfixe « x_ », unique.
  const customTestKey = (label, existing = []) => {
    const base = `x_${String(label || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'test'}`;
    let key = base;
    for (let n = 2; existing.includes(key); n += 1) key = `${base}_${n}`;
    return key;
  };

  // Évaluation FMS à une date : values = { fms_ds: 2, fms_hs_g: 3, …, fms_cs_g: 1 (douleur) }.
  function fmsScore(values) {
    const num = (key) => (values[key] === null || values[key] === undefined || values[key] === '' ? null : Number(values[key]));
    const pain = { cs: num('fms_cs_g') === 1 || num('fms_cs_d') === 1, ce: num('fms_ce') === 1, cf: num('fms_cf') === 1 };
    const rows = FMS_TESTS.map(([key, label, both, clearing]) => {
      const left = both ? num(`fms_${key}_g`) : num(`fms_${key}`);
      const right = both ? num(`fms_${key}_d`) : null;
      const raw = both ? (left === null || right === null ? (left ?? right) : Math.min(left, right)) : left;
      const painful = clearing ? pain[clearing] : false;
      return { key, label, both, left, right, raw, painful, score: raw === null ? null : painful ? 0 : raw, asymmetry: both && left !== null && right !== null && left !== right };
    });
    const scored = rows.filter((row) => row.score !== null);
    return {
      rows,
      total: scored.length === FMS_TESTS.length ? scored.reduce((sum, row) => sum + row.score, 0) : null,
      asymmetries: rows.filter((row) => row.asymmetry).length,
      painful: Object.values(pain).filter(Boolean).length,
    };
  }

  // Masse grasse chez l’enfant et l’adolescent (Slaughter, 1988, garçons) à partir des plis tricipital et
  // sous-scapulaire ; constante selon la maturation (avant, pendant, après le pic de croissance).
  function bodyFat(folds, offset = null) {
    const tri = Number(folds.pli_tri), sub = Number(folds.pli_sub);
    const sum4 = SKINFOLDS.reduce((total, [key]) => total + (Number(folds[key]) || 0), 0) || null;
    if (!(tri > 0 && sub > 0)) return { sum4, percent: null, stage: null };
    const sum = tri + sub;
    const stage = offset === null || offset === undefined ? 'pendant' : offset < -1 ? 'avant' : offset > 1 ? 'après' : 'pendant';
    const constant = { avant: 1.7, pendant: 3.4, après: 5.5 }[stage];
    const percent = sum > 35 ? 0.783 * sum + 1.6 : 1.21 * sum - 0.008 * sum * sum - constant;
    return { sum4, percent: Math.round(percent * 10) / 10, stage };
  }

  // Note de 0 (plus faible de l’effectif) à 100 (meilleur) ; null si pas de mesure.
  function squadScores(values, lower = false) {
    const known = values.filter((value) => value !== null && value !== undefined && Number.isFinite(value));
    if (!known.length) return values.map(() => null);
    const min = Math.min(...known), max = Math.max(...known);
    return values.map((value) => (value === null || value === undefined || !Number.isFinite(value) ? null
      : min === max ? 50 : Math.round(((lower ? max - value : value - min) / (max - min)) * 100)));
  }

  // Classement dans le groupe (1 = meilleur, ex æquo au même rang).
  function rankAmong(entries, lower = false) {
    const known = entries.filter((entry) => Number.isFinite(entry.value)).sort((a, b) => (lower ? a.value - b.value : b.value - a.value));
    const ranks = new Map();
    known.forEach((entry, index) => {
      const previous = known[index - 1];
      ranks.set(entry.id, previous && previous.value === entry.value ? ranks.get(previous.id) : index + 1);
    });
    return { ranks, total: known.length };
  }
  // Progression depuis le début de saison : première mesure de la saison → dernière.
  function seasonProgress(history, startsOn, lower = false) {
    const list = history.filter((item) => !startsOn || item.date >= startsOn);
    if (list.length < 2) return null;
    const first = list[0];
    const last = list[list.length - 1];
    const delta = last.value - first.value;
    return { first, last, delta, better: delta === 0 ? null : lower ? delta < 0 : delta > 0 };
  }
  // Groupes de niveau par VMI : le moins de groupes possible avec au plus `maxGap` km/h d’écart dans chaque groupe,
  // puis des groupes aussi équilibrés que possible. Renvoie des listes d’index, de la meilleure à la plus faible VMI.
  function vmiGroups(values, maxGap = 2) {
    const order = values.map((value, index) => ({ value, index })).filter((item) => Number.isFinite(item.value)).sort((a, b) => b.value - a.value);
    const n = order.length;
    const best = [{ cost: 0, from: -1 }];
    for (let end = 1; end <= n; end += 1) {
      best[end] = { cost: Infinity, from: -1 };
      for (let start = end - 1; start >= 0 && order[start].value - order[end - 1].value <= maxGap + 1e-9; start -= 1) {
        const cost = best[start].cost + 1e6 + (end - start) ** 2;
        if (cost < best[end].cost) best[end] = { cost, from: start };
      }
    }
    const groups = [];
    for (let end = n; end > 0; end = best[end].from) groups.unshift(order.slice(best[end].from, end).map((item) => item.index));
    return groups;
  }
  // Tendance d’un item wellness (1 = mauvais, 5 = bon) sur les 3 dernières réponses :
  // « baisse » si chaque réponse est plus basse que la précédente, « bas » si les trois sont à 2 ou moins.
  function itemTrend(values) {
    const last = values.filter((value) => Number.isFinite(value)).slice(-3);
    if (last.length < 3) return null;
    if (last[0] > last[1] && last[1] > last[2]) return 'baisse';
    if (last.every((value) => value <= 2)) return 'bas';
    return null;
  }

  // ——— Lecture de fichiers d’export (CSV) ———
  const normalizeText = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  const nameKey = (value) => normalizeText(value).replace(/[^a-z]/g, '');
  function parseCsv(text) {
    let source = String(text || '').replace(/^﻿/, '');
    let separator = null;
    const declared = /^sep=(.)\r?\n/i.exec(source);
    if (declared) { separator = declared[1]; source = source.slice(declared[0].length); }
    if (!separator) {
      const first = source.split(/\r?\n/)[0];
      separator = [';', ',', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    }
    const lines = [];
    let row = [], field = '', quoted = false;
    for (let k = 0; k < source.length; k += 1) {
      const ch = source[k];
      if (quoted) {
        if (ch === '"') { if (source[k + 1] === '"') { field += '"'; k += 1; } else quoted = false; } else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === separator) { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && source[k + 1] === '\n') k += 1; row.push(field); lines.push(row); row = []; field = ''; }
      else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); lines.push(row); }
    return rowsToObjects(lines);
  }
  // Tableau de lignes (la première = en-têtes) → objets ; lignes vides ignorées.
  function rowsToObjects(lines) {
    const filled = lines.filter((line) => line.some((cell) => String(cell ?? '').trim() !== ''));
    if (!filled.length) return { headers: [], rows: [] };
    const headers = filled[0].map((cell) => String(cell ?? '').trim());
    const rows = filled.slice(1).map((line) => {
      const object = {};
      headers.forEach((header, index) => {
        if (!header) return;
        const value = line[index];
        object[header] = value === undefined || value === null || String(value).trim() === '' ? null : typeof value === 'number' ? value : String(value).trim();
      });
      return object;
    });
    return { headers: headers.filter(Boolean), rows };
  }
  // « 12,5 », « 71% », 12.5 → nombre ; sinon null.
  const parseNumber = (value) => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    const text = String(value ?? '').replace(/\s/g, '').replace('%', '').replace(',', '.');
    if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(text)) return null;
    return Number(text);
  };
  // Date d’un fichier : AAAA-MM-JJ, JJ/MM/AAAA, numéro de série Excel.
  const toIsoDate = (value) => {
    if (typeof value === 'number' && value > 20000 && value < 80000) return new Date(Date.UTC(1899, 11, 30) + value * 86400000).toISOString().slice(0, 10);
    const text = String(value ?? '').trim();
    let match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
    if (match) return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
    match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(text);
    if (match) return `${match[3].length === 2 ? `20${match[3]}` : match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    return null;
  };
  // Type de saut écrit dans une ligne MyJump.
  const jumpType = (value) => {
    const text = normalizeText(value).replace(/\s/g, '');
    return /(cmj|counter|contramov|abalakov)/.test(text) ? 'cmj' : /(^sj|squat)/.test(text) ? 'sj' : /(dj|drop|reactive|bosco)/.test(text) ? 'dj'
      : /(broad|horizontal|longueur|standinglong)/.test(text) ? 'bj' : null;
  };
  // Colonne d’un export → donnée de l’appli : name, first, last, date, type, J:… (selon le type de saut), clé de test, ign.
  function guessColumn(header, source, index = testIndex()) {
    const y = normalizeText(header).replace(/[\s_\-().\/%]/g, '');
    if (/^(prenom|firstname)$/.test(y)) return 'first';
    if (/^(nomdefamille|lastname|surname)$/.test(y)) return 'last';
    if (/^(nom|name|athlete|player|joueur|sujet|subject|nomdujoueur|fullname|athletename)$/.test(y)) return 'name';
    if (/^(date|day|jour|datetime|dateheure)/.test(y)) return 'date';
    if (/^(type|jumptype|typedesaut|test|testtype|exercise|exercice|protocol|protocole|jump)$/.test(y)) return 'type';
    if (source === 'jump') {
      if (/(height|hauteur)/.test(y)) return 'J:h';
      if (/(flight|vol)/.test(y)) return 'J:tv';
      if (/contact/.test(y)) return 'J:tc';
      if (/rsi/.test(y)) return 'J:rsi';
      if (/(power|puissance|pmax)/.test(y)) return 'J:pm';
      if (/(distance|longueur|length)/.test(y)) return 'J:dist';
      return 'ign';
    }
    if (source === 'sprint') {
      const split = /^(?:t|time|temps|split|tps)?(5|10|15|20|25|30)m?(?:s|sec|time|temps)?$/.exec(y);
      if (split) return `t${split[1]}`;
      if (/(vmax|maxspeed|maxvelocity|vitessemax|topspeed)/.test(y)) return /(ms$|mps)/.test(y) && !/kmh/.test(y) ? 'vmax@ms' : 'vmax';
      if (/^f0/.test(y)) return /kg/.test(y) ? 'f0kg' : 'f0';
      if (/^v0/.test(y)) return 'v0';
      if (/^(pmax|maxpower|puissancemax)/.test(y)) return /kg/.test(y) ? 'pmaxkg' : 'pmax';
      if (/^drf/.test(y)) return 'drf';
      if (/(rf10|rfat10)/.test(y)) return 'rf10';
      if (/(rfmax|rfpeak|rfpic)/.test(y)) return 'rfp';
      return 'ign';
    }
    for (const key of Object.keys(index)) {
      const label = normalizeText(index[key].label).replace(/[\s_\-().\/%]/g, '');
      if (y === label || y === key.replace(/_/g, '')) return key;
    }
    return 'ign';
  }
  const JUMP_KEY = { cmj: { h: 'cmj_h', tv: 'cmj_tv', pm: 'cmj_pm' }, sj: { h: 'sj_h', tv: 'sj_tv', pm: 'sj_pm' }, dj: { h: 'dj_h', tc: 'dj_tc', rsi: 'dj_rsi' }, bj: { dist: 'bj', h: 'bj' } };
  // Retrouve un joueur par son nom dans un fichier : « Prénom Nom », « Nom Prénom », ou le prénom (ou le nom)
  // seul s’il n’appartient qu’à un joueur. Renvoie une fonction nom → identifiant (ou null).
  function playerMatcher(players) {
    const full = new Map();
    const single = new Map();
    players.forEach((player) => {
      const parts = String(player.display_name || '').trim().split(/\s+/).filter(Boolean);
      full.set(nameKey(parts.join(' ')), player.id);
      if (parts.length > 1) full.set(nameKey([...parts.slice(1), parts[0]].join(' ')), player.id);
      parts.forEach((part) => { const key = nameKey(part); if (key.length > 1) single.set(key, single.has(key) && single.get(key) !== player.id ? false : player.id); });
    });
    return (name) => full.get(nameKey(name)) || single.get(nameKey(name)) || null;
  }
  // Mesures prêtes à importer : un joueur reconnu par son nom ; plusieurs essais le même jour → le meilleur.
  function planImport({ rows, headers, mapping, players, defaultDate, defaultJump = 'cmj', index = testIndex() }) {
    const findPlayer = playerMatcher(players);
    const columns = (kind) => headers.filter((header) => mapping[header] === kind);
    const out = new Map();
    const unknown = new Set();
    rows.forEach((row) => {
      let name = columns('name').map((header) => row[header]).filter(Boolean).join(' ');
      if (!name) name = [...columns('first'), ...columns('last')].map((header) => row[header]).filter(Boolean).join(' ');
      if (!name) return;
      const playerId = findPlayer(name);
      if (!playerId) { unknown.add(String(name)); return; }
      const date = toIsoDate(columns('date').map((header) => row[header])[0]) || defaultDate;
      const jump = jumpType(columns('type').map((header) => row[header])[0]) || defaultJump;
      headers.forEach((header) => {
        let key = mapping[header];
        if (!key || ['ign', 'name', 'first', 'last', 'date', 'type'].includes(key)) return;
        if (key.startsWith('J:')) key = JUMP_KEY[jump]?.[key.slice(2)] || null;
        let value = parseNumber(row[header]);
        if (!key || value === null) return;
        if (key === 'vmax@ms') { key = 'vmax'; value = Math.round(value * 3.6 * 100) / 100; }
        if (!index[key]) return;
        const id = `${playerId}|${key}|${date}`;
        const lower = index[key].lower;
        const previous = out.get(id);
        if (!previous || (lower ? value < previous.value : value > previous.value)) out.set(id, { player_id: playerId, test_key: key, measured_on: date, value });
      });
    });
    const list = [...out.values()];
    return { list, players: new Set(list.map((item) => item.player_id)).size, unknown: [...unknown] };
  }

  // ——— Statistiques vidéo (Veo / Eyeball) ———
  // Colonnes « Success X » + « Total X » regroupées en taux ; notes et pourcentages en moyenne ; le reste en total.
  const VIDEO_SKIP = /^(equipe|team|numero|number|nom du joueur|poste|position|joueur|player|nom|name|prenom|minutes?|temps de jeu)$/i;
  const isPercentHeader = (header) => /%|taux|precision|ratio/i.test(normalizeText(header));
  const isAverageHeader = (header) => isPercentHeader(header) || /^note|moy\.|moyen|rating/i.test(normalizeText(header));
  function videoSummary(statsList, headerOrder = []) {
    const list = statsList.filter((stats) => stats && Object.keys(stats).length);
    const headers = [...new Set([...headerOrder, ...list.flatMap((stats) => Object.keys(stats))])];
    const done = new Set();
    const rows = [];
    headers.forEach((header) => {
      if (done.has(header)) return;
      const pair = /^success (.+)$/i.exec(header);
      if (pair) {
        const total = headers.find((other) => other.toLowerCase() === `total ${pair[1].toLowerCase()}`);
        if (total) {
          done.add(header); done.add(total);
          let success = 0, attempts = 0, matches = 0;
          list.forEach((stats) => { if (stats[header] !== undefined || stats[total] !== undefined) { success += Number(stats[header]) || 0; attempts += Number(stats[total]) || 0; matches += 1; } });
          if (matches && attempts) rows.push({ label: pair[1].charAt(0).toUpperCase() + pair[1].slice(1), kind: 'pair', success, attempts, rate: (success / attempts) * 100, matches });
          return;
        }
      }
      done.add(header);
      const values = list.map((stats) => stats[header]).filter((value) => value !== undefined && value !== null && Number.isFinite(Number(value))).map(Number);
      if (!values.length) return;
      const average = values.reduce((sum, value) => sum + value, 0) / values.length;
      if (isAverageHeader(header)) rows.push({ label: header, kind: 'avg', value: average, percent: isPercentHeader(header), matches: values.length });
      else rows.push({ label: header, kind: 'sum', value: values.reduce((sum, value) => sum + value, 0), perMatch: average, matches: values.length });
    });
    return { matches: list.length, rows };
  }
  // Ligne d’un export vidéo → { nom du joueur, statistiques numériques } (colonnes d’identification ignorées).
  function videoRow(row, headers, nameHeaders) {
    const stats = {};
    headers.forEach((header) => {
      if (nameHeaders.includes(header) || VIDEO_SKIP.test(normalizeText(header))) return;
      const raw = row[header];
      const value = typeof raw === 'string' && /^(true|vrai|oui|yes)$/i.test(raw.trim()) ? 1 : parseNumber(raw);
      if (value !== null) stats[header.slice(0, 60)] = Math.round(value * 1000) / 1000;
    });
    return stats;
  }

  // ——— Préparation physique : blocs, semaines types, alertes ———
  // Progression d’un bloc : la durée augmente de x % par semaine ; la dernière semaine peut être allégée (durée −25 %, RPE −1).
  function blockFactors(weeks, progress = 0, deload = false) {
    return Array.from({ length: Math.max(1, weeks) }, (_, index) => {
      if (deload && weeks > 1 && index === weeks - 1) return { duration: 0.75, rpe: -1, load: 0.62, light: true };
      const factor = (1 + progress / 100) ** index;
      return { duration: factor, rpe: 0, load: factor, light: false };
    });
  }
  // Dates d’une semaine type. Repère « match » : J−3 = 3 jours avant le match de la semaine, J+2 = 2 jours après le match précédent.
  // usualDays (0 = lundi) : si le club a assez de jours habituels, chaque séance prend le plus proche, dans l’ordre.
  function placeWeek(sessions, { monday, match = '', previous = '', matchDays = [], usualDays = [] }) {
    const last = shiftDays(monday, 6);
    const raw = sessions.map((item) => {
      const date = item.ref === 'day' ? shiftDays(monday, item.offset) : item.offset > 0 ? shiftDays(previous || shiftDays(monday, -2), item.offset) : shiftDays(match || shiftDays(monday, 5), item.offset);
      return date < monday ? monday : date > last ? last : date;
    });
    const free = [...new Set(usualDays)].sort((a, b) => a - b).map((day) => shiftDays(monday, day)).filter((date) => !matchDays.includes(date));
    if (free.length < sessions.length || !sessions.length) return raw;
    const order = raw.map((date, index) => ({ date, index })).sort((a, b) => a.date.localeCompare(b.date));
    let best = { cost: Infinity, picks: [] };
    const search = (position, from, cost, picks) => {
      if (cost >= best.cost) return;
      if (position === order.length) { best = { cost, picks }; return; }
      for (let next = from; next <= free.length - (order.length - position); next += 1) search(position + 1, next + 1, cost + Math.abs(dayDiff(order[position].date, free[next])), [...picks, free[next]]);
    };
    search(0, 0, 0, []);
    const dates = [];
    order.forEach((item, position) => { dates[item.index] = best.picks[position]; });
    return dates;
  }
  // Jours et heure d’entraînement habituels (60 derniers jours de séances).
  function usualTraining(sessions, today = todayKey()) {
    const recent = sessions.filter((item) => !isMatch(item) && item.session_date <= today && dayDiff(item.session_date, today) <= 60);
    const count = (list) => list.reduce((map, value) => map.set(value, (map.get(value) || 0) + 1), new Map());
    const days = count(recent.map((item) => dayDiff(mondayOf(item.session_date), item.session_date)));
    const most = Math.max(0, ...days.values());
    const starts = [...count(recent.map((item) => (item.start_time || '').slice(0, 5)).filter(Boolean))].sort((a, b) => b[1] - a[1]);
    return { days: [...days].filter(([, value]) => value >= 2 && value >= most * 0.4).map(([day]) => day).sort((a, b) => a - b), start: starts[0]?.[0] || '' };
  }
  // Alertes : semaine à plus de 1,3 fois la moyenne des 4 précédentes ; deux jours intenses (RPE ≥ 7) qui se suivent.
  function planAlerts(weeks, days) {
    const alerts = [];
    weeks.forEach((week, index) => {
      const before = weeks.slice(Math.max(0, index - 4), index).filter((item) => item.load > 0);
      if (before.length < 2 || !week.load) return;
      const mean = before.reduce((sum, item) => sum + item.load, 0) / before.length;
      if (week.load / mean > 1.3) alerts.push({ type: 'load', date: week.monday, ratio: week.load / mean });
    });
    const hard = [...new Set(days.filter((item) => item.rpe >= 7).map((item) => item.date))].sort();
    hard.forEach((date, index) => { if (index && dayDiff(hard[index - 1], date) === 1) alerts.push({ type: 'hard', date, previous: hard[index - 1] }); });
    return alerts.sort((a, b) => a.date.localeCompare(b.date));
  }
  // Progression sur un bloc : dernier test avant le bloc (6 semaines avant à 1 semaine après son début) → dernier test ensuite (2 semaines après la fin au plus).
  function blockProgress(history, from, to, lower = false) {
    const start = history.filter((item) => item.date >= shiftDays(from, -42) && item.date <= shiftDays(from, 7)).at(-1);
    const end = history.filter((item) => item.date > shiftDays(from, 7) && item.date <= shiftDays(to, 14)).at(-1);
    if (!start || !end) return null;
    const delta = end.value - start.value;
    return { start, end, delta, better: delta === 0 ? null : lower ? delta < 0 : delta > 0 };
  }
  // Adaptation proposée pour un joueur (le staff décide).
  function adaptAdvice({ injury = '', growth = '', loadState = '', weekTone = '', pain = false }) {
    if (injury === 'out') return { level: 'indiv', reasons: ['Blessure en cours'] };
    const reasons = [];
    let level = 'normal';
    if (injury === 'progressive') { level = 'adapted'; reasons.push('Reprise après blessure'); }
    if (growth === 'red') { level = 'adapted'; reasons.push('Pleine croissance ou pic tout proche'); }
    else if (growth === 'orange') { if (level === 'normal') level = 'light'; reasons.push('Autour du pic de croissance'); }
    if (['load-over', 'load-risk'].includes(loadState) || weekTone === 'red') { if (level === 'normal') level = 'light'; reasons.push('Charge récente élevée'); }
    return { level, reasons };
  }

  // Taux de réponse aux questionnaires, semaine par semaine (la plus récente d’abord). Séances terminées seulement :
  // celles du jour sont encore en cours. rows : { date, expected, wellness, rpe } (rpe à null si la séance n’en demande pas).
  function weeklyResponseRates(rows, today, weeks = 4) {
    const byWeek = new Map();
    rows.filter((row) => row.date < today && row.expected > 0).forEach((row) => {
      const key = mondayOf(row.date);
      const week = byWeek.get(key) || { start: key, sessions: 0, wellness: [0, 0], rpe: [0, 0] };
      week.sessions += 1;
      ['wellness', 'rpe'].forEach((kind) => {
        if (row[kind] === null || row[kind] === undefined) return;
        week[kind][0] += Math.min(row[kind], row.expected);
        week[kind][1] += row.expected;
      });
      byWeek.set(key, week);
    });
    const rate = ([done, total]) => (total ? Math.round(done / total * 100) : null);
    return [...byWeek.values()].sort((a, b) => b.start.localeCompare(a.start)).slice(0, weeks)
      .map((week) => ({ start: week.start, sessions: week.sessions, wellness: rate(week.wellness), rpe: rate(week.rpe), done: week.wellness[0] + week.rpe[0] }));
  }
  // Rappel de fin de saison (juin à septembre) : changer de saison, puis trier les fiches des joueurs partis.
  function seasonReminder(today, season, archived) {
    const month = Number(today.slice(5, 7));
    if (month < 6 || month > 9) return '';
    if (season && season.starts_on < `${today.slice(0, 4)}-05-01`) return 'saison';
    return archived > 0 ? 'tri' : '';
  }
  // Réponses anciennes chargées après l’ouverture : ajoutées aux récentes, sans doublon et sans séance inconnue.
  function mergeHistory(recent, older, sessionIds) {
    const known = new Set(recent.map((row) => row.id));
    const added = older.filter((row) => !known.has(row.id) && sessionIds.has(row.session_id));
    // Copies des lignes récentes : les états wellness, gardés en mémoire par ligne, sont recalculés avec tout l’historique.
    return added.length ? [...recent.map((row) => ({ ...row })), ...added] : recent;
  }
  const isIdle = (last, now, days) => last > 0 && now - last > days * 864e5;

  // ——— Anniversaires ———
  // Joueurs dont l’anniversaire tombe entre aujourd’hui et dans 6 jours. Né un 29 février : fêté le 28 les autres années.
  function birthdaysSoon(players, today, days = 7) {
    const leap = (year) => new Date(year, 1, 29).getMonth() === 1;
    return (players || []).flatMap((player) => {
      const [birthYear, month, day] = String(player.birth_date || '').split('-').map(Number);
      if (!birthYear || !month || !day) return [];
      const year = Number(today.slice(0, 4));
      const dates = [year, year + 1].map((value) => `${value}-${String(month).padStart(2, '0')}-${String(month === 2 && day === 29 && !leap(value) ? 28 : day).padStart(2, '0')}`);
      const date = dates.find((value) => value >= today);
      const left = dayDiff(today, date);
      return left < days ? [{ id: player.id, name: player.display_name, date, left, age: Number(date.slice(0, 4)) - birthYear }] : [];
    }).sort((a, b) => a.left - b.left || a.name.localeCompare(b.name, 'fr'));
  }

  // ——— Zones douloureuses ———
  // Choisies par le joueur sur la silhouette et enregistrées au début de sa remarque (240 caractères au plus) :
  // « Zones : genou droit, talon gauche. ». [clé, nom, féminin, sans côté, sensible pendant la croissance].
  const BODY_ZONES = [
    ['tete', 'tête', true, true], ['epaule', 'épaule', true], ['bras', 'bras', false], ['main', 'main', true], ['poitrine', 'poitrine', true], ['ventre', 'ventre', false],
    ['aine', 'aine', true, false, true], ['cuisse', 'cuisse', true], ['genou', 'genou', false, false, true], ['tibia', 'tibia', false, false, true],
    ['cheville', 'cheville', true], ['pied', 'pied', false, false, true], ['hautdos', 'haut du dos', false], ['basdos', 'bas du dos', false, false, true],
    ['fesse', 'fesse', true], ['ischio', 'arrière cuisse', true], ['mollet', 'mollet', false], ['talon', 'talon', false, false, true],
  ];
  const MAX_ZONES = 5;
  const ZONE_INDEX = new Map(BODY_ZONES.flatMap(([key, name, feminine, single, growth]) => (single
    ? [[key, { id: key, key, label: name, growth: !!growth }]]
    : [['g', 'gauche'], ['d', feminine ? 'droite' : 'droit']].map(([side, word]) => [`${key}_${side}`, { id: `${key}_${side}`, key, label: `${name} ${word}`, growth: !!growth }]))));
  // Jusqu’à la v69, le buste et le dos n’avaient pas de côté : ces réponses et blessures restent lisibles telles quelles.
  const OLD_ZONES = new Map(BODY_ZONES.filter(([key]) => ['poitrine', 'ventre', 'hautdos', 'basdos'].includes(key)).map(([key, name, , , growth]) => [key, { id: key, key, label: name, growth: !!growth }]));
  const zoneOf = (id) => ZONE_INDEX.get(id) || OLD_ZONES.get(id);
  const ZONE_BY_LABEL = new Map([...ZONE_INDEX.values(), ...OLD_ZONES.values()].map((zone) => [zone.label, zone.id]));
  const zonesText = (ids) => (ids || []).map(zoneOf).filter(Boolean).map((zone) => zone.label).join(', ');
  const zonesNote = (ids, text = '') => { const zones = zonesText((ids || []).slice(0, MAX_ZONES)); return [zones ? `Zones : ${zones}.` : '', String(text || '').trim()].filter(Boolean).join(' '); };
  // Remarque enregistrée → zones reconnues et texte libre du joueur.
  function parseZones(note) {
    const text = String(note || '');
    const found = /^Zones : ([^.]+)\.\s*/.exec(text);
    if (!found) return { zones: [], text: text.trim() };
    const zones = found[1].split(',').map((name) => ZONE_BY_LABEL.get(name.trim())).filter(Boolean);
    return zones.length ? { zones, text: text.slice(found[0].length).trim() } : { zones: [], text: text.trim() };
  }
  // Question sur les douleurs d’un questionnaire wellness.
  const isPainQuestion = (question) => !!question && (String(question.id).endsWith('a4') || /douleur|courbature/i.test(question.prompt || ''));
  // Combien de fois chaque zone a été signalée. notes : remarques des réponses ; renvoie [{ id, label, growth, count }].
  function zoneCounts(notes) {
    const counts = new Map();
    notes.forEach((note) => new Set(parseZones(note).zones).forEach((id) => counts.set(id, (counts.get(id) || 0) + 1)));
    return [...counts].map(([id, count]) => ({ ...zoneOf(id), count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr'));
  }

  // ——— Blessure : structure touchée, selon la zone choisie sur la silhouette ———
  // Pour chaque zone : muscles, ligaments, tendons, zones de croissance, puis os / articulation / autre.
  const INJURY_GROUPS = [['muscle', 'Muscle', 'Musculaire'], ['ligament', 'Ligament', 'Entorse / articulaire'], ['tendon', 'Tendon', 'Tendinite'], ['croissance', 'Maladie de croissance', 'Croissance'], ['autre', 'Os, articulation ou autre', 'Autre']];
  const INJURY_SPOTS = {
    tete: { autre: ['Commotion', 'Contusion', 'Fracture (nez, mâchoire)'] },
    epaule: { muscle: ['Deltoïde', 'Trapèze', 'Coiffe des rotateurs'], ligament: ['Acromio-claviculaire', 'Gléno-huméral'], tendon: ['Sus-épineux', 'Long biceps'], croissance: ['Cartilage de l’humérus'], autre: ['Luxation', 'Fracture de la clavicule', 'Contusion'] },
    bras: { muscle: ['Biceps', 'Triceps', 'Avant-bras'], ligament: ['Ligament interne du coude', 'Ligament externe du coude'], tendon: ['Coude, côté externe', 'Coude, côté interne'], croissance: ['Coude interne (épitrochlée)', 'Pointe du coude (olécrane)'], autre: ['Luxation du coude', 'Fracture', 'Contusion'] },
    main: { ligament: ['Poignet', 'Pouce', 'Doigt'], tendon: ['Fléchisseurs', 'Extenseurs'], croissance: ['Cartilage du poignet'], autre: ['Luxation d’un doigt', 'Fracture du poignet', 'Fracture d’un doigt', 'Contusion'] },
    poitrine: { muscle: ['Grand pectoral', 'Intercostaux'], ligament: ['Sterno-claviculaire'], tendon: ['Tendon du pectoral'], autre: ['Fracture d’une côte', 'Contusion'] },
    ventre: { muscle: ['Grand droit (abdominaux)', 'Obliques', 'Psoas'], tendon: ['Bas des abdominaux (pubis)'], croissance: ['Crête iliaque'], autre: ['Contusion'] },
    aine: { muscle: ['Long adducteur', 'Grand adducteur', 'Psoas-iliaque', 'Pectiné'], ligament: ['Ligaments de la hanche'], tendon: ['Tendon des adducteurs', 'Tendon du psoas'], croissance: ['Épine iliaque haute (EIAS)', 'Épine iliaque basse (EIAI)', 'Petit trochanter (psoas)', 'Épiphysiolyse de la hanche', 'Legg-Calvé-Perthes'], autre: ['Pubalgie', 'Conflit de hanche', 'Contusion'] },
    cuisse: { muscle: ['Droit fémoral', 'Vaste médial', 'Vaste latéral', 'Vaste intermédiaire', 'Adducteurs', 'Couturier', 'Tenseur du fascia lata'], tendon: ['Haut du droit fémoral', 'Tendon du quadriceps'], croissance: ['Épine iliaque basse (EIAI)'], autre: ['Contusion (béquille)', 'Fracture'] },
    genou: { muscle: ['Poplité'], ligament: ['LCA (croisé antérieur)', 'LCP (croisé postérieur)', 'LLI (latéral interne)', 'LLE (latéral externe)'], tendon: ['Tendon rotulien', 'Tendon du quadriceps', 'Patte d’oie', 'Bandelette ilio-tibiale', 'Bas des ischios'], croissance: ['Osgood-Schlatter', 'Sinding-Larsen-Johansson', 'Ostéochondrite'], autre: ['Ménisque interne', 'Ménisque externe', 'Luxation de la rotule', 'Syndrome rotulien', 'Contusion', 'Fracture'] },
    tibia: { muscle: ['Tibial antérieur', 'Fibulaires (péroniers)'], tendon: ['Tibial antérieur (tendon)'], croissance: ['Osgood-Schlatter'], autre: ['Périostite tibiale', 'Fracture de fatigue', 'Fracture', 'Contusion'] },
    cheville: { ligament: ['Ligament externe avant (LTFA)', 'Ligament externe milieu (LCF)', 'Ligament interne (deltoïde)', 'Entorse haute (syndesmose)'], tendon: ['Fibulaires (péroniers)', 'Tibial postérieur', 'Tibial antérieur', 'Tendon d’Achille'], croissance: ['Cartilage de la fibula', 'Ostéochondrite du talus'], autre: ['Fracture de la malléole', 'Contusion'] },
    pied: { muscle: ['Muscles de la plante'], ligament: ['Milieu du pied (Lisfranc)', 'Gros orteil'], tendon: ['Extenseurs des orteils', 'Fibulaires (péroniers)', 'Aponévrose plantaire'], croissance: ['Iselin (5e métatarsien)', 'Freiberg (2e métatarsien)'], autre: ['Fracture de fatigue', 'Fracture d’un métatarsien', 'Fracture d’un orteil', 'Contusion'] },
    hautdos: { muscle: ['Trapèze', 'Rhomboïdes', 'Grand dorsal', 'Muscles du cou'], ligament: ['Entorse du cou'], croissance: ['Scheuermann'], autre: ['Fracture d’une côte', 'Contusion'] },
    basdos: { muscle: ['Muscles lombaires', 'Carré des lombes'], ligament: ['Entorse lombaire', 'Sacro-iliaque'], croissance: ['Scheuermann', 'Crête iliaque'], autre: ['Lombalgie', 'Fracture de fatigue (spondylolyse)', 'Contusion'] },
    fesse: { muscle: ['Grand fessier', 'Moyen fessier', 'Piriforme'], tendon: ['Haut des ischios', 'Moyen fessier (tendon)'], croissance: ['Ischion (attache des ischios)'], autre: ['Contusion'] },
    ischio: { muscle: ['Biceps fémoral', 'Semi-tendineux', 'Semi-membraneux'], tendon: ['Haut des ischios', 'Bas des ischios'], croissance: ['Ischion (attache des ischios)'], autre: ['Contusion'] },
    mollet: { muscle: ['Jumeau interne', 'Jumeau externe', 'Soléaire'], tendon: ['Tendon d’Achille'], autre: ['Contusion', 'Crampe'] },
    talon: { tendon: ['Achille (attache au talon)', 'Aponévrose plantaire'], croissance: ['Sever'], autre: ['Contusion', 'Fracture de fatigue'] },
  };
  const INJURY_AREA_MAX = 60; // longueur acceptée par la base pour la zone d’une blessure
  // « Genou droit : Osgood-Schlatter » ↔ { zone: 'genou_d', spot: 'Osgood-Schlatter' }. Un ancien texte libre renvoie zone: ''.
  const injuryArea = (zone, spot = '') => { const label = zoneOf(zone)?.label || ''; return [label.replace(/^./, (letter) => letter.toUpperCase()), spot].filter(Boolean).join(' : ').slice(0, INJURY_AREA_MAX); };
  function parseInjuryArea(text) {
    const [name, ...rest] = String(text || '').split(' : ');
    const zone = ZONE_BY_LABEL.get(name.trim().toLowerCase());
    return zone ? { zone, spot: rest.join(' : ').trim() } : { zone: '', spot: '' };
  }
  // Endroit exact touché sur le schéma, gardé au début des notes : « Endroit : juste sous la rotule (à confirmer). ».
  // « à confirmer » : l’origine vient de l’appli, personne ne l’a encore choisie.
  const placeNote = (label, text = '', sure = false) => [label ? `Endroit : ${label}${sure ? '' : ' (à confirmer)'}.` : '', String(text || '').trim()].filter(Boolean).join(' ').slice(0, 1000);
  function parsePlace(notes) {
    const found = /^Endroit : ([^.]+?)( \(à confirmer\))?\.\s*/.exec(String(notes || ''));
    return found ? { label: found[1], sure: !found[2], text: notes.slice(found[0].length).trim() } : { label: '', sure: true, text: String(notes || '').trim() };
  }
  // Type de blessure déduit de la structure choisie.
  function injuryTypeOf(group, spot) {
    const [, special] = [[/^Commotion/, 'Commotion'], [/^Fracture/, 'Fracture'], [/^Contusion/, 'Contusion'], [/^(Luxation|Ménisque|Conflit|Syndrome)/, 'Entorse / articulaire'], [/^Crampe/, 'Musculaire']].find(([pattern]) => group === 'autre' && pattern.test(spot)) || [];
    return special || INJURY_GROUPS.find(([key]) => key === group)[2];
  }

  // ——— Croissance, charge et douleurs réunies ———
  // Une seule alerte pour un joueur autour de son pic de croissance dont la charge monte, ou qui a mal.
  //   growth : growthStatus ; load : loadIndicators ; pain : dernière note de douleur (1 = très mal, 5 = rien) ;
  //   zones : zones signalées récemment ([{ label, growth, count }]).
  // Zone sensible pendant la croissance (genou, talon, tibia, pied, aine, bas du dos) : compte dès la première fois.
  // Une remarque écrite parle-t-elle d’une douleur ? (« Douleur genou », « j’ai mal au talon » ; pas « pas mal dormi ».)
  const mentionsPain = (text) => {
    const written = String(text || '').replace(/(plus|pas|aucune|sans)( du tout)?( de)? (mal|douleurs?)(?=\W|$)/gi, '');
    return /douleur|douloureu|\bmal (au|aux|à|derri[èe]re)(?=\s)|\bg[êe]ne/i.test(written);
  };
  function growthAlert({ growth = null, load = null, pain = null, said = false, zones = [] }) {
    if (!growth?.alert) return null;
    const heavy = !!load && (['load-over', 'load-risk'].includes(load.loadState) || ['orange', 'red'].includes(weekLoadTone(load.weeklyLoad)));
    const rising = !!load && Number.isFinite(load.ratio) && load.ratio !== null && load.ratio > 1.3;
    const spots = zones.filter((zone) => zone.growth || zone.count >= 2);
    const sore = (pain !== null && pain <= 2) || spots.length > 0 || said;
    const loaded = heavy || rising;
    if (!sore && !loaded) return null;
    const reasons = [growth.fast ? 'pleine poussée de croissance' : 'autour du pic de croissance'];
    if (loaded) reasons.push(rising ? 'charge en hausse' : 'charge élevée');
    if (sore) reasons.push(spots.length ? `a mal : ${spots.slice(0, 3).map((zone) => `${zone.label}${zone.count > 1 ? ` (${zone.count} fois)` : ''}`).join(', ')}` : 'douleur signalée');
    const severe = pain === 1 || spots.some((zone) => zone.count >= 3);
    const level = sore || growth.fast ? 'adapted' : 'light';
    const advice = [];
    if (sore) advice.push('Pas de sauts, de sprints ni de frappes répétées tant que ça fait mal. Garder la technique, la mobilité et le gainage.');
    if (loaded) advice.push(sore ? 'Séances raccourcies d’environ un quart pendant 7 jours.' : level === 'adapted' ? 'Moins de sauts et de sprints, séances raccourcies d’environ un quart pendant 7 jours.' : 'Environ 20 % de répétitions en moins pendant 7 jours.');
    if (severe) advice.push('Conseiller à la famille de voir un médecin ou un kiné.');
    return { level, sore, loaded, severe, urgent: sore, reasons, advice, note: sore ? 'Pas de sauts, sprints ni frappes répétées' : level === 'adapted' ? 'Séance raccourcie, moins de sauts et de sprints' : '20 % de répétitions en moins' };
  }


  window.SuiviCalc = {

    todayKey, shiftDays, dayDiff, mondayOf, timeToMinutes, minutesToTime, layoutEvents,
    blockFactors, placeWeek, usualTraining, planAlerts, blockProgress, adaptAdvice,
    isMatch, weekLoadTone, sessionLoadTone, wellnessTone,
    WELLNESS_WEIGHTS, wellnessScore, wellnessAdvice, effortAdvice, ownProgress, loadIndicators,
    injuryStatus, injuryDaysOut,
    SCALE_PRESETS, RPE_LABELS, WELLNESS_COLORS, RPE_COLORS, mixColor, scaleOptions,
    PHONE_DOMAIN, phoneDigits, phoneLogin, loginIdentifier, contactText,
    stableJson,
    matchOutcome, teamStats,
    ageOn, maturityOffset, heightVelocity, growthStatus, GROWTH_FAST,
    currentSeason, inSeason, nextSeasonLabel,
    TEST_CATALOG, FMS_TESTS, FMS_CLEARING, FMS_KEYS, SKINFOLDS, BODY_KEYS, testCatalog, testIndex, customTestKey,
    fmsScore, bodyFat, squadScores, rankAmong, seasonProgress, itemTrend, vmiGroups,
    weeklyResponseRates, seasonReminder, mergeHistory, isIdle,
    birthdaysSoon, BODY_ZONES, MAX_ZONES, ZONE_INDEX, zoneOf, zonesText, zonesNote, parseZones, isPainQuestion, zoneCounts, mentionsPain, growthAlert,
    INJURY_GROUPS, INJURY_SPOTS, INJURY_AREA_MAX, injuryArea, parseInjuryArea, injuryTypeOf, placeNote, parsePlace,
    normalizeText, nameKey, parseCsv, rowsToObjects, parseNumber, toIsoDate, jumpType, guessColumn, planImport,
    playerMatcher, videoSummary, videoRow, isPercentHeader,
  };
})();
