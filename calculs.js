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

  window.SuiviCalc = {
    todayKey, shiftDays, dayDiff, mondayOf,
    isMatch, weekLoadTone, sessionLoadTone, wellnessTone,
    WELLNESS_WEIGHTS, wellnessScore, loadIndicators,
    injuryStatus, injuryDaysOut,
    SCALE_PRESETS, RPE_LABELS, WELLNESS_COLORS, RPE_COLORS, mixColor, scaleOptions,
    PHONE_DOMAIN, phoneDigits, phoneLogin, loginIdentifier, contactText,
    stableJson,
  };
})();
