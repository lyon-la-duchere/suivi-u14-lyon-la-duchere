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
  function wellnessScore(session, response) {
    const questions = Array.isArray(session?.form_snapshot) ? session.form_snapshot : [];
    let total = 0;
    let weight = 0;
    for (const question of questions) {
      const questionWeight = WELLNESS_WEIGHTS[question.id];
      const value = Number(response?.answers?.[question.id]);
      if (!questionWeight || !Number.isFinite(value)) continue;
      total += value * questionWeight;
      weight += questionWeight;
    }
    return weight === 100 ? Math.round((total / 5) * 10) / 10 : null;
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
    const loadState = ratio === null
      ? 'load-pending'
      : ratio < 0.8 ? 'load-under' : ratio > 1.5 ? 'load-risk' : ratio > 1.3 ? 'load-over' : 'load-normal';
    return { rollingDates, weeklyLoad, chronic, chronicWeeks, ratio, monotony, strain, loadState };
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
    { ids: ['a1'], match: /humeur/i, labels: ['Très agacé, irritable, découragé', 'Rancœur envers les coéquipiers, la famille ou les amis', 'Moins intéressé par les autres et les activités que d’habitude', 'Bonne humeur', 'Très positif'] },
    { ids: ['a2'], match: /sommeil|dormi/i, labels: ['Très peu dormi', 'Agité', 'Raisonnable, juste ok', 'Bon sommeil, je me sens reposé', 'Sommeil excellent, je me sens très reposé'] },
    { ids: ['a3'], match: /[ée]nergie/i, labels: ['Épuisé, aucune énergie', 'Fatigué, peu d’énergie', 'Normal', 'En forme', 'Plein d’énergie'] },
    { ids: ['a4'], match: /douleur|courbature|g[êe]ne/i, labels: ['Très douloureux, j’ai du mal à bouger', 'Douleurs importantes', 'Quelques courbatures', 'Légère gêne', 'Aucune douleur'] },
    { ids: ['a5'], match: /aliment|mang|nutrition|repas/i, labels: ['Très mal mangé ou repas sautés', 'Pas assez ou peu équilibré', 'Correct, sans plus', 'Bien mangé', 'Très bien mangé, repas équilibrés'] },
    { ids: ['a6'], match: /stress/i, labels: ['Très stressé, je n’arrive pas à me détendre', 'Stressé, nerveux', 'Un peu tendu', 'Plutôt détendu', 'Très détendu, aucun stress'] },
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

  window.SuiviCalc = {
    todayKey, shiftDays, dayDiff, mondayOf,
    isMatch, weekLoadTone, sessionLoadTone, wellnessTone,
    WELLNESS_WEIGHTS, wellnessScore, loadIndicators,
    injuryStatus, injuryDaysOut,
    SCALE_PRESETS, RPE_LABELS, WELLNESS_COLORS, RPE_COLORS, mixColor, scaleOptions,
    PHONE_DOMAIN, phoneDigits, phoneLogin, loginIdentifier, contactText,
    stableJson,
    matchOutcome, teamStats,
    ageOn, maturityOffset, heightVelocity, growthStatus, GROWTH_FAST,
    currentSeason, inSeason, nextSeasonLabel,
  };
})();
