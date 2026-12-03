import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type PlayerRow = { id: string; display_name: string };
type QuestionRow = {
  id: string; prompt: string; help_text: string; question_type: string; required: boolean;
  scale_min: number | null; scale_max: number | null; min_label: string; max_label: string;
  options: string[]; sort_order: number;
};
type WorkloadQuestionRow = QuestionRow & { metric_key: string | null };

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

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return reply(405, { error: 'Méthode non autorisée.' });

  const authorization = request.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const publishableKeys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}');
  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  const anonKey = publishableKeys.default || Object.values(publishableKeys)[0];
  const serviceRoleKey = secretKeys.default || Object.values(secretKeys)[0];
  const publicAppUrl = Deno.env.get('APP_PUBLIC_URL');
  if (!authorization) return reply(401, { error: 'Connexion requise.' });
  if (!url || !anonKey || !serviceRoleKey || !publicAppUrl) return reply(503, { error: 'Service non configuré.' });

  let payload: { title?: string; sessionDate?: string; sessionType?: string; durationMinutes?: number | null };
  try {
    payload = await request.json();
  } catch {
    return reply(400, { error: 'Requête invalide.' });
  }
  const title = payload.title?.trim();
  const sessionDate = payload.sessionDate;
  const sessionType = payload.sessionType;
  const durationMinutes = payload.durationMinutes ?? null;
  if (!title || title.length > 80 || !sessionDate || !/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)
    || !['training', 'match'].includes(sessionType || '')
    || (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300))) {
    return reply(400, { error: 'Nom ou date de séance invalide.' });
  }

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: userResult, error: userError } = await userClient.auth.getUser();
  if (userError || !userResult.user) return reply(401, { error: 'Connexion requise.' });
  const { data: isAdmin, error: roleError } = await userClient.rpc('is_app_admin');
  if (roleError || isAdmin !== true) return reply(403, { error: 'Accès réservé à l’administrateur.' });

  const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: players, error: playersError } = await adminClient
    .from('players')
    .select('id, display_name')
    .eq('active', true)
    .order('display_name');
  if (playersError) return reply(500, { error: 'Impossible de charger l’effectif.' });
  if (!players?.length) return reply(400, { error: 'Ajoute les joueurs avant de créer une séance.' });

  const { data: questions, error: questionsError } = await adminClient
    .from('questionnaire_questions')
    .select('id, prompt, help_text, question_type, required, scale_min, scale_max, min_label, max_label, options, sort_order')
    .eq('active', true)
    .order('sort_order');
  if (questionsError) return reply(500, { error: 'Impossible de charger le questionnaire.' });
  if (!questions?.length) return reply(400, { error: 'Ajoute au moins une question avant de créer une séance.' });

  const { data: workloadQuestions, error: workloadError } = await adminClient
    .from('workload_questions')
    .select('id, prompt, help_text, question_type, metric_key, required, scale_min, scale_max, min_label, max_label, options, sort_order')
    .eq('active', true)
    .order('sort_order');
  if (workloadError) return reply(500, { error: 'Impossible de charger le questionnaire de charge.' });
  if (!workloadQuestions?.some((question: WorkloadQuestionRow) => question.metric_key === 'duration_minutes')
    || !workloadQuestions.some((question: WorkloadQuestionRow) => question.metric_key === 'rpe')) {
    return reply(400, { error: 'Le questionnaire de charge doit conserver la durée et le RPE.' });
  }

  const formSnapshot = questions.map((question: QuestionRow) => ({
    id: question.id,
    prompt: question.prompt,
    helpText: question.help_text,
    type: question.question_type,
    required: question.required,
    scaleMin: question.scale_min,
    scaleMax: question.scale_max,
    minLabel: question.min_label,
    maxLabel: question.max_label,
    options: question.options,
    sortOrder: question.sort_order,
  }));
  const workloadSnapshot = workloadQuestions.map((question: WorkloadQuestionRow) => ({
    id: question.id,
    prompt: question.prompt,
    helpText: question.help_text,
    type: question.question_type,
    metricKey: question.metric_key,
    required: question.required,
    scaleMin: question.scale_min,
    scaleMax: question.scale_max,
    minLabel: question.min_label,
    maxLabel: question.max_label,
    options: question.options,
    sortOrder: question.sort_order,
  }));

  const sharedToken = randomToken();
  const { data: session, error: sessionError } = await adminClient
    .from('sessions')
    .insert({ title, session_date: sessionDate, session_type: sessionType, duration_minutes: durationMinutes, shared_token: sharedToken, shared_token_hash: await hashToken(sharedToken), form_snapshot: formSnapshot, workload_snapshot: workloadSnapshot })
    .select('id, title, session_date, duration_minutes')
    .single();
  if (sessionError || !session) return reply(500, { error: 'Impossible de créer la séance.' });

  const { error: attendanceError } = await adminClient.from('session_attendance').insert(players.map((player: PlayerRow) => ({
    session_id: session.id,
    player_id: player.id,
    status: 'absent',
    source: 'initial',
  })));
  if (attendanceError) {
    await adminClient.from('sessions').delete().eq('id', session.id);
    return reply(500, { error: 'Impossible de préparer les présences de la séance.' });
  }

  const baseUrl = publicAppUrl.endsWith('/') ? publicAppUrl : `${publicAppUrl}/`;
  return reply(201, { session, sharedUrl: `${baseUrl}?token=s-${sharedToken}` });
});
