import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type SnapshotQuestion = {
  id: string;
  required: boolean;
  type: string;
  metricKey?: string | null;
  scaleMin?: number;
  scaleMax?: number;
  options?: string[];
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

// Échec d'enregistrement : doublon identique = réponse déjà bien reçue (envoi répété après une coupure) ;
// doublon différent = déjà rempli ; toute autre erreur = à réessayer, jamais « déjà rempli ».
const sorted = (value: Record<string, unknown> | null) => JSON.stringify(Object.entries(value || {}).map(([key, item]) => [key, String(item)]).sort());
function failure(code: string | undefined, saved: Record<string, unknown> | null, sent: Record<string, unknown>, message: string) {
  if (code !== '23505') return reply(503, { error: 'Enregistrement impossible pour le moment. Tes réponses restent à l’écran, réessaie.' });
  if (saved && sorted(saved) === sorted(sent)) return reply(200, { ok: true, already: true, message: 'Réponse déjà enregistrée.' });
  return reply(409, { error: message });
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return reply(405, { error: 'Méthode non autorisée.' });

  const url = Deno.env.get('SUPABASE_URL');
  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  const serviceRoleKey = secretKeys.default || Object.values(secretKeys)[0];
  if (!url || !serviceRoleKey) return reply(503, { error: 'Service non configuré.' });

  let payload: {
    token?: string;
    sharedToken?: string;
    playerId?: string;
    questionnaire?: string;
    answers?: Record<string, unknown>;
    note?: string;
  };
  try {
    payload = await request.json();
  } catch {
    return reply(400, { error: 'Réponses invalides.' });
  }

  const { token, sharedToken, playerId, answers } = payload;
  const questionnaire = payload.questionnaire || 'wellness';
  const note = typeof payload.note === 'string' ? payload.note.trim() : '';
  if ((!sharedToken && (!token || !/^[a-f0-9]{64}$/.test(token)))
    || (sharedToken && (!/^[a-f0-9]{64}$/.test(sharedToken) || !playerId || !/^[0-9a-f-]{36}$/i.test(playerId)))
    || !['wellness', 'workload'].includes(questionnaire)
    || !answers || typeof answers !== 'object' || Array.isArray(answers)
    || (payload.note != null && typeof payload.note !== 'string')
    || note.length > 240) {
    return reply(400, { error: 'Réponses invalides.' });
  }

  const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let invite: { id?: string; session_id: string; player_id: string };
  if (sharedToken && playerId) {
    const { data: session, error: sessionError } = await adminClient
      .from('sessions')
      .select('id, status')
      .eq('shared_token_hash', await hashToken(sharedToken))
      .maybeSingle();
    if (sessionError || !session || session.status !== 'open') return reply(410, { error: 'Cette séance est clôturée ou indisponible.' });
    const { data: player, error: playerError } = await adminClient
      .from('players')
      .select('id')
      .eq('id', playerId)
      .eq('active', true)
      .maybeSingle();
    if (playerError || !player) return reply(400, { error: 'Joueur introuvable.' });
    invite = { session_id: session.id, player_id: player.id };
  } else {
    const tokenHash = await hashToken(token!);
    const { data: playerInvite, error: inviteError } = await adminClient
      .from('session_invites')
      .select('id, session_id, player_id, expires_at, submitted_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();
    if (inviteError || !playerInvite || playerInvite.submitted_at || new Date(playerInvite.expires_at) < new Date()) {
      return reply(410, { error: 'Lien invalide, déjà utilisé ou expiré.' });
    }
    invite = playerInvite;
  }

  const { data: session, error: sessionError } = await adminClient
    .from('sessions')
    .select('status, duration_minutes, form_snapshot, workload_snapshot')
    .eq('id', invite.session_id)
    .maybeSingle();
  if (sessionError || !session || session.status !== 'open') {
    return reply(410, { error: 'Cette séance est clôturée.' });
  }

  const workloadSnapshot: SnapshotQuestion[] = Array.isArray(session.workload_snapshot) ? session.workload_snapshot : [];
  const durationQuestionId = questionnaire === 'workload'
    ? workloadSnapshot.find((question) => question.metricKey === 'duration_minutes')?.id
    : undefined;
  const questions: SnapshotQuestion[] = questionnaire === 'workload'
    ? workloadSnapshot.filter((question) => question.metricKey !== 'duration_minutes')
    : (Array.isArray(session.form_snapshot) ? session.form_snapshot : []);
  const responseAnswers = { ...answers };
  if (durationQuestionId) delete responseAnswers[durationQuestionId];
  const questionIds = new Set(questions.map((question) => String(question.id)));
  if (!questions.length || Object.keys(answers).some((key) => !questionIds.has(key) && key !== durationQuestionId)) {
    return reply(400, { error: 'Réponses invalides.' });
  }
  for (const question of questions) {
    const value = answers[question.id];
    if (value === undefined || value === null || value === '') {
      if (question.required) return reply(400, { error: 'Réponds aux questions obligatoires.' });
      continue;
    }
    if (question.type === 'scale') {
      const number = Number(value);
      if (!Number.isInteger(number) || number < question.scaleMin || number > question.scaleMax) {
        return reply(400, { error: 'Échelle de réponse invalide.' });
      }
    } else if (question.type === 'short_text') {
      if (typeof value !== 'string' || value.length > 500) return reply(400, { error: 'Texte trop long.' });
    } else if (question.type === 'number') {
      const number = Number(value);
      const valid = question.metricKey === 'duration_minutes'
        ? Number.isInteger(number) && number >= 1 && number <= 300
        : Number.isFinite(number);
      if (!valid) return reply(400, { error: 'Valeur numérique invalide.' });
    } else if (question.type === 'single_choice') {
      if (typeof value !== 'string' || !question.options.includes(value)) return reply(400, { error: 'Choix invalide.' });
    } else {
      return reply(400, { error: 'Type de question invalide.' });
    }
  }

  if (questionnaire === 'workload') {
    const rpeQuestion = questions.find((question) => question.metricKey === 'rpe');
    const rpe = Number(rpeQuestion && answers[rpeQuestion.id]);
    if (!rpeQuestion || !Number.isFinite(rpe) || rpe < 0 || rpe > 10) {
      return reply(400, { error: 'Le RPE est nécessaire pour enregistrer la réponse.' });
    }
    const { error: responseError } = await adminClient.from('workload_responses').insert({
      session_id: invite.session_id,
      player_id: invite.player_id,
      answers: responseAnswers,
      duration_minutes: session.duration_minutes,
      rpe,
    });
    if (responseError) {
      const { data: saved } = await adminClient.from('workload_responses').select('answers').eq('session_id', invite.session_id).eq('player_id', invite.player_id).maybeSingle();
      return failure(responseError.code, saved?.answers ?? null, responseAnswers, 'Le questionnaire charge a déjà été rempli pour cette séance.');
    }
  } else {
    const { error: responseError } = await adminClient.from('wellness_responses').insert({
      session_id: invite.session_id,
      player_id: invite.player_id,
      answers,
      note,
    });
    if (responseError) {
      const { data: saved } = await adminClient.from('wellness_responses').select('answers').eq('session_id', invite.session_id).eq('player_id', invite.player_id).maybeSingle();
      return failure(responseError.code, saved?.answers ?? null, answers, 'Une réponse wellness a déjà été enregistrée pour cette séance.');
    }
  }

  if (invite.id) {
    await adminClient.from('session_invites').update({ submitted_at: new Date().toISOString() }).eq('id', invite.id);
  }
  return reply(201, { ok: true, questionnaire, message: 'Réponse enregistrée.' });
});
