import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type PlayerRow = { id: string; display_name: string };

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

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Lien public, joueurs mineurs : seul le prénom sort du serveur, jamais le nom complet.
// Deux joueurs ont le même prénom : on ajoute l'initiale du nom, puis d'autres lettres si elle ne suffit pas.
function shortNames(rows: PlayerRow[]) {
  const same = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0;
  const people = rows.map((row) => {
    const words = String(row.display_name || '').trim().split(/\s+/);
    const first = words.find((word) => word !== word.toUpperCase()) || words[words.length - 1] || 'Joueur';
    return { id: row.id, first, last: words.filter((word) => word !== first).join(' ') };
  });
  return new Map(people.map((person): [string, string] => {
    const twins = people.filter((other) => other !== person && same(other.first, person.first));
    if (!twins.length || !person.last) return [person.id, person.first];
    let size = 1;
    while (size < person.last.length && twins.some((other) => same(other.last.slice(0, size), person.last.slice(0, size)))) size += 1;
    return [person.id, `${person.first} ${person.last.slice(0, size)}.`];
  }));
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return reply(405, { error: 'Méthode non autorisée.' });

  const url = Deno.env.get('SUPABASE_URL');
  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  const serviceRoleKey = secretKeys.default || Object.values(secretKeys)[0];
  if (!url || !serviceRoleKey) return reply(503, { error: 'Service non configuré.' });

  let payload: { token?: string; sharedToken?: string };
  try {
    payload = await request.json();
  } catch {
    return reply(400, { error: 'Lien invalide.' });
  }
  const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  if (payload.sharedToken) {
    if (!/^[a-f0-9]{64}$/.test(payload.sharedToken)) return reply(400, { error: 'Lien invalide.' });
    const { data: session, error: sessionError } = await adminClient
      .from('sessions')
      .select('id, title, session_date, status, form_snapshot, workload_snapshot')
      .eq('shared_token_hash', await hashToken(payload.sharedToken))
      .maybeSingle();
    if (sessionError || !session || session.status !== 'open') return reply(410, { error: 'Cette séance est clôturée ou indisponible.' });

    const [playersResult, wellnessResult, workloadResult] = await Promise.all([
      adminClient.from('players').select('id, display_name').eq('active', true).order('display_name'),
      adminClient.from('wellness_responses').select('player_id').eq('session_id', session.id),
      adminClient.from('workload_responses').select('player_id').eq('session_id', session.id),
    ]);
    if (playersResult.error || wellnessResult.error || workloadResult.error) return reply(500, { error: 'Impossible de charger l’effectif.' });
    const wellnessDone = new Set((wellnessResult.data || []).map((row: { player_id: string }) => row.player_id));
    const workloadDone = new Set((workloadResult.data || []).map((row: { player_id: string }) => row.player_id));
    const workloadQuestions = Array.isArray(session.workload_snapshot)
      ? session.workload_snapshot.filter((question: { metricKey?: string | null }) => question.metricKey !== 'duration_minutes')
      : [];
    const names = shortNames(playersResult.data || []);
    const players = (playersResult.data || []).map((player: PlayerRow) => ({
      id: player.id,
      display_name: names.get(player.id) || 'Joueur',
      wellnessDone: wellnessDone.has(player.id),
      workloadDone: workloadDone.has(player.id),
    })).filter((player: PlayerRow & { wellnessDone: boolean; workloadDone: boolean }) => !player.wellnessDone || !player.workloadDone)
      .sort((a: PlayerRow, b: PlayerRow) => a.display_name.localeCompare(b.display_name, 'fr'));
    if (!players.length) return reply(410, { error: 'Tous les joueurs ont rempli les deux questionnaires.' });
    return reply(200, {
      mode: 'shared',
      title: session.title,
      sessionDate: session.session_date,
      questions: session.form_snapshot,
      workloadQuestions,
      shortNames: true,
      players,
    });
  }

  const token = payload.token;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return reply(400, { error: 'Lien invalide.' });
  const { data: invite, error: inviteError } = await adminClient
    .from('session_invites')
    .select('session_id, expires_at, submitted_at')
    .eq('token_hash', await hashToken(token))
    .maybeSingle();
  if (inviteError || !invite || invite.submitted_at || new Date(invite.expires_at) < new Date()) {
    return reply(410, { error: 'Lien invalide, déjà utilisé ou expiré.' });
  }

  const { data: session, error: sessionError } = await adminClient
    .from('sessions')
    .select('title, session_date, status, form_snapshot')
    .eq('id', invite.session_id)
    .maybeSingle();
  if (sessionError || !session || session.status !== 'open') return reply(410, { error: 'Cette séance est clôturée.' });

  return reply(200, {
    title: session.title,
    sessionDate: session.session_date,
    questions: session.form_snapshot,
  });
});
