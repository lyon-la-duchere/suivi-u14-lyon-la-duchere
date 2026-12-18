import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Sauvegarde automatique : toutes les tables de l'équipe (fonction SQL backup_snapshot) dans un fichier JSON
// du stockage privé « sauvegardes », lisible des seuls administrateurs. Les 8 plus récentes sont gardées.
//   action « scheduled » : tâche planifiée du dimanche (jeton cron_token) ;
//   action « run »       : bouton « Faire une sauvegarde maintenant » de Mon profil (administrateurs).
// À déployer SANS vérification du JWT (la tâche planifiée n'a pas de jeton) : chaque action fait ses contrôles.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const KEEP = 8;

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return reply(405, { error: 'Méthode non autorisée.' });

  const url = Deno.env.get('SUPABASE_URL');
  const publishableKeys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}');
  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  const anonKey = publishableKeys.default || Object.values(publishableKeys)[0];
  const serviceRoleKey = secretKeys.default || Object.values(secretKeys)[0];
  if (!url || !anonKey || !serviceRoleKey) return reply(503, { error: 'Service non configuré.' });
  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let payload: { action?: string; token?: string };
  try {
    payload = await request.json();
  } catch {
    return reply(400, { error: 'Requête invalide.' });
  }

  if (payload.action === 'scheduled') {
    const { data: token } = await admin.from('app_secrets').select('value').eq('key', 'cron_token').maybeSingle();
    if (!token?.value || payload.token !== token.value) return reply(403, { error: 'Accès refusé.' });
  } else if (payload.action === 'run') {
    const authorization = request.headers.get('Authorization');
    if (!authorization) return reply(401, { error: 'Connexion requise.' });
    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: isAdmin } = await userClient.rpc('is_app_admin');
    if (isAdmin !== true) return reply(403, { error: 'Accès réservé aux administrateurs.' });
  } else {
    return reply(400, { error: 'Action inconnue.' });
  }

  try {
    const { data: snapshot, error } = await admin.rpc('backup_snapshot');
    if (error || !snapshot) return reply(500, { error: 'Lecture des données impossible.' });
    const stamp = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .format(new Date()).replace(' ', '_').replace(':', 'h');
    const name = `sauvegarde-${stamp}.json`;
    const body = new Blob([JSON.stringify(snapshot)], { type: 'application/json' });
    const { error: uploadError } = await admin.storage.from('sauvegardes').upload(name, body, { contentType: 'application/json', upsert: true });
    if (uploadError) return reply(500, { error: 'Enregistrement de la sauvegarde impossible.' });

    // On ne garde que les 8 plus récentes (les noms commencent par la date : l'ordre alphabétique suffit).
    const { data: files } = await admin.storage.from('sauvegardes').list('', { limit: 100, sortBy: { column: 'name', order: 'desc' } });
    const old = (files || []).filter((file: { name: string }) => file.name.startsWith('sauvegarde-')).slice(KEEP).map((file: { name: string }) => file.name);
    if (old.length) await admin.storage.from('sauvegardes').remove(old);
    return reply(200, { ok: true, file: name, size: body.size, removed: old.length });
  } catch (_error) {
    return reply(500, { error: 'Sauvegarde impossible.' });
  }
});
