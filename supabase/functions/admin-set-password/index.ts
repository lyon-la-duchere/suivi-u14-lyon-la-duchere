import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Nouveau mot de passe pour un compte (mot de passe oublié, comptes créés avec un numéro de téléphone…).
// Mêmes règles que la suppression d'un compte : joueurs et parents par un administrateur ; comptes staff
// uniquement par l'administrateur principal ; jamais son propre compte ni celui de l'administrateur principal.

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

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return reply(405, { error: 'Méthode non autorisée.' });

  const authorization = request.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const publishableKeys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}');
  const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  const anonKey = publishableKeys.default || Object.values(publishableKeys)[0];
  const serviceRoleKey = secretKeys.default || Object.values(secretKeys)[0];
  if (!authorization) return reply(401, { error: 'Connexion requise.' });
  if (!url || !anonKey || !serviceRoleKey) return reply(503, { error: 'Service non configuré.' });

  let payload: { userId?: string; password?: string };
  try {
    payload = await request.json();
  } catch {
    return reply(400, { error: 'Requête invalide.' });
  }
  const userId = String(payload.userId || '');
  const password = String(payload.password || '');
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return reply(400, { error: 'Compte invalide.' });
  if (password.length < 10 || password.length > 72 || !/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) {
    return reply(400, { error: 'Le mot de passe doit faire au moins 10 caractères, avec une lettre et un chiffre.' });
  }

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: userResult, error: userError } = await userClient.auth.getUser();
  if (userError || !userResult.user) return reply(401, { error: 'Connexion requise.' });
  const { data: isAdmin, error: roleError } = await userClient.rpc('is_app_admin');
  if (roleError || isAdmin !== true) return reply(403, { error: 'Accès réservé aux administrateurs.' });
  if (userResult.user.id === userId) return reply(400, { error: 'Change ton propre mot de passe depuis ton profil.' });

  const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: owner }, { data: profile, error: profileError }] = await Promise.all([
    adminClient.from('app_admins').select('user_id').eq('singleton', true).maybeSingle(),
    adminClient.from('user_profiles').select('role').eq('user_id', userId).maybeSingle(),
  ]);
  if (profileError || !profile) return reply(404, { error: 'Compte introuvable.' });
  if (owner?.user_id === userId) return reply(403, { error: 'Le mot de passe de l’administrateur principal ne peut pas être changé ici.' });
  if (!['joueur', 'parent'].includes(profile.role)) {
    const { data: isOwner } = await userClient.rpc('is_team_owner');
    if (isOwner !== true) return reply(403, { error: 'Seul l’administrateur principal peut changer le mot de passe d’un compte staff.' });
  }

  const { error: updateError } = await adminClient.auth.admin.updateUserById(userId, { password });
  if (updateError) return reply(500, { error: 'Modification impossible. Réessaie dans un instant.' });
  return reply(200, { ok: true });
});
