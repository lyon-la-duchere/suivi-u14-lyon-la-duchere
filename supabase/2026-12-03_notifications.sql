-- Notifications sur le téléphone (Web Push) : nouvelle séance, convocation, message, rappel 1 h avant.
-- Les envois passent par la fonction Supabase « push ». Les clés d'envoi (VAPID) sont générées par la
-- fonction elle-même et rangées dans app_secrets, inaccessible aux comptes connectés.
-- À exécuter après 2026-12-02_messagerie.sql. Relançable sans risque.

-- 1. Abonnements : un par appareil (téléphone, ordinateur) qui a accepté les notifications.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
drop policy if exists "Chacun gère ses appareils" on public.push_subscriptions;
create policy "Chacun gère ses appareils" on public.push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2. Secrets du serveur (clés VAPID, jeton de la tâche planifiée) : aucun accès hors fonctions serveur.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets (key, value) values ('cron_token', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- 3. Journal des rappels déjà envoyés (un seul rappel par séance et par compte).
create table if not exists public.notification_log (
  kind text not null,
  ref_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (kind, ref_id, user_id)
);
alter table public.notification_log enable row level security;
revoke all on public.notification_log from anon, authenticated;

-- 4. Rappels à envoyer : séances ouvertes qui commencent dans l'heure, pour chaque compte relié à un joueur
--    convoqué (ni blessé, ni non convoqué, ni avec les U15) qui n'a pas confirmé sa présence ou pas rempli
--    le wellness, et qui n'a pas encore reçu ce rappel.
create or replace function public.due_session_reminders()
returns table (session_id uuid, user_id uuid, title text, starts_at timestamptz, player_name text, needs_presence boolean, needs_wellness boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, ap.user_id, s.title, b.starts_at, p.display_name,
         a.source = 'initial' as needs_presence,
         not exists (select 1 from public.wellness_responses w where w.session_id = s.id and w.player_id = a.player_id) as needs_wellness
  from public.sessions s
  cross join lateral public.session_bounds(s) b
  join public.session_attendance a on a.session_id = s.id
  join public.players p on p.id = a.player_id and p.active
  join public.account_players ap on ap.player_id = a.player_id
  join public.user_profiles up on up.user_id = ap.user_id and up.status = 'approved'
  where s.status = 'open'
    and s.start_time is not null
    and b.starts_at > now() and b.starts_at <= now() + interval '60 minutes'
    and a.status not in ('not_called', 'injured', 'called_u15', 'called_u15r1')
    and (a.source = 'initial'
         or not exists (select 1 from public.wellness_responses w where w.session_id = s.id and w.player_id = a.player_id))
    and not exists (select 1 from public.notification_log l where l.kind = 'reminder' and l.ref_id = s.id and l.user_id = ap.user_id)
$$;
revoke all on function public.due_session_reminders() from public, anon, authenticated;
grant execute on function public.due_session_reminders() to service_role;

-- 5. Tâche planifiée : toutes les 10 minutes, la fonction « push » envoie les rappels dus.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.unschedule(jobid) from cron.job where jobname = 'rappels-seances';
select cron.schedule('rappels-seances', '*/10 * * * *', $cron$
  select net.http_post(
    url := 'https://jymrilwfymkzqyfllaef.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('action', 'reminders', 'token', (select value from public.app_secrets where key = 'cron_token'))
  );
$cron$);

-- 6. Droits du rôle serveur (fonction « push ») : dans ce projet, les nouvelles tables ne lui sont pas
--    ouvertes automatiquement.
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.app_secrets to service_role;
grant select, insert, update, delete on public.notification_log to service_role;
