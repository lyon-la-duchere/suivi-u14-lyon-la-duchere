import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

// Notifications sur le téléphone (Web Push).
//   action « public-key »  : clé publique à donner au navigateur pour s'abonner (aucune connexion requise) ;
//   action « notify »      : nouvelle séance / convocation (administrateurs) ou nouveau message (membres) ;
//                            ou relance d'un questionnaire ouvert (« relance », administrateurs) ;
//   action « reminders »   : rappels 1 h avant la séance, rappel RPE 30 min après la fin et alerte staff « wellness rouge »,
//                            appelée toutes les 10 min par la tâche planifiée.
// À déployer SANS vérification du JWT (la tâche planifiée n'a pas de jeton) : chaque action fait ses contrôles.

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

const APP_URL = Deno.env.get('APP_PUBLIC_URL') || 'https://lyon-la-duchere.github.io/suivi-u14-lyon-la-duchere/';
const AWAY_STATUSES = ['not_called', 'injured', 'called_u15', 'called_u15r1'];
const dayText = (date: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(new Date(`${date}T12:00:00Z`));
const timeText = (value?: string | null) => (value ? String(value).slice(0, 5).replace(':', 'h') : '');

type Payload = { title: string; body: string; tag?: string; url?: string };

// Clés VAPID : créées au premier appel et rangées dans app_secrets (jamais visibles des comptes).
async function vapidKeys(admin: SupabaseClient): Promise<CryptoKeyPair> {
  const read = async () => (await admin.from('app_secrets').select('value').eq('key', 'vapid_keys').maybeSingle()).data?.value as string | undefined;
  const stored = await read();
  if (stored) return webpush.importVapidKeys(JSON.parse(stored));
  const keys = await webpush.generateVapidKeys({ extractable: true });
  const exported = await webpush.exportVapidKeys(keys);
  const { error } = await admin.from('app_secrets').insert({ key: 'vapid_keys', value: JSON.stringify(exported) });
  if (error) {
    const again = await read();
    if (again) return webpush.importVapidKeys(JSON.parse(again));
    throw error;
  }
  return keys;
}

async function sendToUsers(admin: SupabaseClient, userIds: string[], payload: Payload) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return 0;
  const { data: subscriptions } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', ids);
  if (!subscriptions?.length) return 0;
  const server = await webpush.ApplicationServer.new({ contactInformation: APP_URL, vapidKeys: await vapidKeys(admin) });
  const message = JSON.stringify({ ...payload, url: payload.url || APP_URL });
  let sent = 0;
  await Promise.all(subscriptions.map(async (subscription: { id: string; endpoint: string; p256dh: string; auth: string }) => {
    try {
      await server.subscribe({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } })
        .pushTextMessage(message, { ttl: 12 * 3600 } as webpush.PushMessageOptions);
      sent += 1;
      await admin.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).eq('id', subscription.id);
    } catch (error) {
      // Appareil désabonné ou application désinstallée : on oublie l'abonnement.
      if (error instanceof webpush.PushMessageError && error.isGone()) await admin.from('push_subscriptions').delete().eq('id', subscription.id);
    }
  }));
  return sent;
}

// Staff à prévenir : administrateur principal + membres validés « admin » ou « staff ».
async function staffUserIds(admin: SupabaseClient) {
  const [{ data: owners }, { data: members }] = await Promise.all([
    admin.from('app_admins').select('user_id'),
    admin.from('team_members').select('user_id, access').in('access', ['admin', 'staff']),
  ]);
  const memberIds = (members || []).map((row: { user_id: string }) => row.user_id);
  const { data: approved } = memberIds.length
    ? await admin.from('user_profiles').select('user_id').in('user_id', memberIds).eq('status', 'approved')
    : { data: [] };
  return [...new Set([...(owners || []).map((row: { user_id: string }) => row.user_id), ...(approved || []).map((row: { user_id: string }) => row.user_id)])];
}

// Comptes validés reliés à des joueurs.
async function accountsOf(admin: SupabaseClient, playerIds: string[]) {
  if (!playerIds.length) return [];
  const { data: links } = await admin.from('account_players').select('user_id, player_id').in('player_id', playerIds);
  const userIds = [...new Set((links || []).map((link: { user_id: string }) => link.user_id))];
  if (!userIds.length) return [];
  const { data: approved } = await admin.from('user_profiles').select('user_id').in('user_id', userIds).eq('status', 'approved');
  const ok = new Set((approved || []).map((row: { user_id: string }) => row.user_id));
  return ((links || []) as { user_id: string; player_id: string }[]).filter((link) => ok.has(link.user_id));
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

  let payload: { action?: string; type?: string; id?: string; token?: string };
  try {
    payload = await request.json();
  } catch {
    return reply(400, { error: 'Requête invalide.' });
  }

  try {
    if (payload.action === 'public-key') {
      return reply(200, { publicKey: await webpush.exportApplicationServerKey(await vapidKeys(admin)) });
    }

    if (payload.action === 'reminders') {
      const { data: token } = await admin.from('app_secrets').select('value').eq('key', 'cron_token').maybeSingle();
      if (!token?.value || payload.token !== token.value) return reply(403, { error: 'Accès refusé.' });
      const { data: rows, error } = await admin.rpc('due_session_reminders');
      if (error) return reply(500, { error: 'Rappels indisponibles.' });
      const groups = new Map<string, { session_id: string; user_id: string; title: string; starts_at: string; players: string[]; presence: boolean; wellness: boolean }>();
      for (const row of rows || []) {
        const key = `${row.session_id}|${row.user_id}`;
        const group = groups.get(key) || { session_id: row.session_id, user_id: row.user_id, title: row.title, starts_at: row.starts_at, players: [], presence: false, wellness: false };
        group.players.push(String(row.player_name || '').split(/\s+/).slice(-1)[0]);
        group.presence ||= row.needs_presence;
        group.wellness ||= row.needs_wellness;
        groups.set(key, group);
      }
      let sent = 0;
      for (const group of groups.values()) {
        const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(group.starts_at)).replace(':', 'h');
        const todo = [group.presence ? 'confirme ta présence' : '', group.wellness ? 'remplis le wellness' : ''].filter(Boolean).join(' et ');
        sent += await sendToUsers(admin, [group.user_id], {
          title: `${group.title} à ${time}`,
          body: `Séance dans moins d’une heure : ${todo}.`,
          tag: `reminder-${group.session_id}`,
        });
        await admin.from('notification_log').upsert({ kind: 'reminder', ref_id: group.session_id, user_id: group.user_id });
      }
      // Rappel RPE : 30 min après la fin de la séance, à ceux qui n'ont pas rempli la charge.
      const { data: rpeRows, error: rpeError } = await admin.rpc('due_workload_reminders');
      const rpeGroups = new Map<string, { session_id: string; user_id: string; title: string }>();
      if (!rpeError) for (const row of rpeRows || []) rpeGroups.set(`${row.session_id}|${row.user_id}`, { session_id: row.session_id, user_id: row.user_id, title: row.title });
      for (const group of rpeGroups.values()) {
        sent += await sendToUsers(admin, [group.user_id], {
          title: 'Comment s’est passée la séance ?',
          body: `${group.title} est terminée : remplis ta charge (RPE) dans l’appli, ça prend 30 secondes.`,
          tag: `rpe-${group.session_id}`,
        });
        await admin.from('notification_log').upsert({ kind: 'rpe', ref_id: group.session_id, user_id: group.user_id });
      }
      // Alerte staff : wellness rouge (score < 48 %) avant une séance du jour ou à venir, une seule fois par réponse.
      const { data: alerts, error: alertError } = await admin.rpc('due_wellness_alerts');
      let wellness = 0;
      if (!alertError && alerts?.length) {
        const staff = await staffUserIds(admin);
        for (const alert of alerts) {
          wellness += 1;
          sent += await sendToUsers(admin, staff, {
            title: `Wellness rouge · ${alert.player_name}`,
            body: `${String(alert.score).replace('.', ',')} % avant « ${alert.title} » (${dayText(alert.session_date)}). Regarde ses réponses et adapte la séance si besoin.`,
            tag: `wellness-${alert.response_id}`,
          });
          if (staff.length) await admin.from('notification_log').upsert(staff.map((userId) => ({ kind: 'wellness', ref_id: alert.response_id, user_id: userId })));
        }
      }
      return reply(200, { ok: true, reminders: groups.size, rpe: rpeGroups.size, wellness, sent });
    }

    if (payload.action !== 'notify') return reply(400, { error: 'Action inconnue.' });
    const authorization = request.headers.get('Authorization');
    if (!authorization) return reply(401, { error: 'Connexion requise.' });
    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: userResult, error: userError } = await userClient.auth.getUser();
    if (userError || !userResult.user) return reply(401, { error: 'Connexion requise.' });
    const me = userResult.user.id;
    const id = String(payload.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(400, { error: 'Identifiant invalide.' });

    if (payload.type === 'message') {
      const { data: members } = await admin.from('conversation_members').select('user_id').eq('conversation_id', id);
      if (!members?.some((member: { user_id: string }) => member.user_id === me)) return reply(403, { error: 'Accès refusé.' });
      const [{ data: last }, { data: profile }] = await Promise.all([
        admin.from('messages').select('body, sender_id').eq('conversation_id', id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        admin.from('user_profiles').select('full_name').eq('user_id', me).maybeSingle(),
      ]);
      if (!last || last.sender_id !== me) return reply(200, { ok: true, sent: 0 });
      const text = String(last.body || '');
      const sent = await sendToUsers(admin, members.map((member: { user_id: string }) => member.user_id).filter((userId: string) => userId !== me), {
        title: `${profile?.full_name || 'Nouveau message'}`,
        body: text.length > 140 ? `${text.slice(0, 140)}…` : text,
        tag: `conversation-${id}`,
      });
      return reply(200, { ok: true, sent });
    }

    if (payload.type === 'injury') {
      // Blessure déclarée par une famille : on prévient le staff (une seule fois par blessure).
      const { data: injury } = await admin.from('player_injuries').select('id, player_id, injury_type, body_area, injury_date, reported_by, created_at').eq('id', id).maybeSingle();
      if (!injury || !injury.reported_by) return reply(404, { error: 'Blessure introuvable.' });
      if (Date.now() - new Date(injury.created_at).getTime() > 15 * 60 * 1000) return reply(200, { ok: true, sent: 0 });
      const links = await accountsOf(admin, [injury.player_id]);
      if (!links.some((link) => link.user_id === me)) return reply(403, { error: 'Accès refusé.' });
      const { data: already } = await admin.from('notification_log').select('ref_id').eq('kind', 'injury').eq('ref_id', id).limit(1);
      if (already?.length) return reply(200, { ok: true, sent: 0 });
      const [staffIds, { data: player }] = await Promise.all([
        staffUserIds(admin),
        admin.from('players').select('display_name').eq('id', injury.player_id).maybeSingle(),
      ]);
      await admin.from('notification_log').upsert({ kind: 'injury', ref_id: id, user_id: me });
      const what = [injury.injury_type, injury.body_area].filter(Boolean).join(' · ');
      const sent = await sendToUsers(admin, staffIds, {
        title: `Blessure déclarée · ${player?.display_name || 'un joueur'}`,
        body: `${what || 'Blessure'} (le ${dayText(injury.injury_date)}), déclarée par ${injury.reported_by === 'parent' ? 'un parent' : 'le joueur'}. Ouvre la fiche dans l’appli.`,
        tag: `injury-${id}`,
      });
      return reply(200, { ok: true, sent });
    }

    const { data: isAdmin } = await userClient.rpc('is_app_admin');
    if (isAdmin !== true) return reply(403, { error: 'Accès réservé aux administrateurs.' });

    if (payload.type === 'session') {
      const { data: session } = await admin.from('sessions').select('id, title, session_date, start_time, location, status').eq('id', id).maybeSingle();
      if (!session || session.status !== 'open') return reply(404, { error: 'Séance introuvable.' });
      const { data: attendance } = await admin.from('session_attendance').select('player_id, status').eq('session_id', id);
      const playerIds = (attendance || []).filter((row: { status: string }) => !AWAY_STATUSES.includes(row.status)).map((row: { player_id: string }) => row.player_id);
      const accounts = await accountsOf(admin, playerIds);
      const when = [dayText(session.session_date), timeText(session.start_time)].filter(Boolean).join(' à ');
      const sent = await sendToUsers(admin, accounts.map((account) => account.user_id), {
        title: 'Nouvelle séance',
        body: `${session.title} · ${when}${session.location ? ` · ${session.location}` : ''}. Indique ta présence dans l’appli.`,
        tag: `session-${id}`,
      });
      return reply(200, { ok: true, sent });
    }

    if (payload.type === 'relance') {
      // Relance demandée par le staff : uniquement les joueurs qui n'ont pas rempli le questionnaire ouvert en ce moment.
      const { data: due, error } = await admin.rpc('session_relance_targets', { p_session_id: id });
      if (error) return reply(500, { error: 'Relance indisponible.' });
      if (!due?.kind) return reply(200, { ok: false, reason: 'closed' });
      const kind = `relance-${due.kind}`;
      const { data: last } = await admin.from('notification_log').select('sent_at').eq('kind', kind).eq('ref_id', id)
        .gt('sent_at', new Date(Date.now() - 30 * 60 * 1000).toISOString()).limit(1);
      if (last?.length) return reply(200, { ok: false, reason: 'recent' });
      const targets = (due.targets || []) as { player_id: string; user_id: string }[];
      const userIds = [...new Set(targets.map((target) => target.user_id))];
      const reachedUsers = new Set<string>();
      let sent = 0;
      await Promise.all(userIds.map(async (userId) => {
        const count = await sendToUsers(admin, [userId], due.kind === 'wellness'
          ? { title: 'Ton wellness n’est pas rempli', body: `${due.title} : réponds avant la séance, ça prend 30 secondes.`, tag: `relance-${id}` }
          : { title: 'Comment s’est passée la séance ?', body: `${due.title} : note ton effort dans l’appli, ça prend 30 secondes.`, tag: `relance-${id}` });
        if (count) { sent += count; reachedUsers.add(userId); }
      }));
      if (reachedUsers.size) await admin.from('notification_log').upsert([...reachedUsers].map((userId) => ({ kind, ref_id: id, user_id: userId, sent_at: new Date().toISOString() })));
      const reached = [...new Set(targets.filter((target) => reachedUsers.has(target.user_id)).map((target) => target.player_id))];
      return reply(200, { ok: true, kind: due.kind, sent, reached });
    }

    if (payload.type === 'match') {
      // Nouveau match : on demande aux joueurs (et parents) leurs disponibilités.
      const { data: match } = await admin.from('matches').select('id, team, opponent, home_away, match_date').eq('id', id).maybeSingle();
      if (!match || !['U14R1', 'Amical'].includes(match.team)) return reply(404, { error: 'Match introuvable.' });
      const { data: players } = await admin.from('players').select('id').eq('active', true);
      const accounts = await accountsOf(admin, (players || []).map((player: { id: string }) => player.id));
      const title = match.home_away === 'EXT' ? `${match.opponent} – La Duchère` : `La Duchère – ${match.opponent}`;
      const sent = await sendToUsers(admin, accounts.map((account) => account.user_id), {
        title: 'Es-tu disponible ?',
        body: `${title} · ${dayText(match.match_date)}. Indique ta disponibilité dans l’appli.`,
        tag: `match-${id}`,
      });
      return reply(200, { ok: true, sent });
    }

    if (payload.type === 'convocation') {
      const { data: match } = await admin.from('matches').select('id, team, opponent, home_away, match_date, kickoff_time, meeting_time, meeting_place, convocation_sent_at, u15_d2_info, u15_r1_info').eq('id', id).maybeSingle();
      if (!match?.convocation_sent_at) return reply(404, { error: 'Convocation introuvable.' });
      const { data: rows } = await admin.from('match_convocations').select('player_id, status').eq('match_id', id).neq('status', 'non_convoque');
      const statusByPlayer = new Map((rows || []).map((row: { player_id: string; status: string }) => [row.player_id, row.status]));
      const accounts = await accountsOf(admin, [...statusByPlayer.keys()]);
      const byUser = new Map<string, string>();
      accounts.forEach((account) => byUser.set(account.user_id, statusByPlayer.get(account.player_id) || 'convoque'));
      let sent = 0;
      for (const [userId, status] of byUser) {
        const u15 = status === 'u15_d2' ? 'U15-D2' : status === 'u15_r1' ? 'U15-R1' : '';
        const info = (u15 ? (status === 'u15_d2' ? match.u15_d2_info : match.u15_r1_info) : null) || {};
        const date = u15 ? info.match_date || match.match_date : match.match_date;
        const meeting = u15 ? [timeText(info.meeting_time), info.meeting_place].filter(Boolean).join(' · ') : [timeText(match.meeting_time), match.meeting_place].filter(Boolean).join(' · ');
        const opponent = u15 ? info.opponent : match.opponent;
        sent += await sendToUsers(admin, [userId], {
          title: u15 ? `Convoqué en ${u15}` : 'Convocation',
          body: `${opponent ? `${u15 ? `La Duchère ${u15}` : 'La Duchère'} – ${opponent} · ` : ''}${dayText(date)}${meeting ? ` · RDV ${meeting}` : ''}`,
          tag: `convocation-${id}`,
        });
      }
      return reply(200, { ok: true, sent });
    }

    return reply(400, { error: 'Type de notification inconnu.' });
  } catch (_error) {
    return reply(500, { error: 'Envoi des notifications impossible.' });
  }
});
