-- Fiabilité : journal des erreurs de l'appli, sauvegarde automatique chaque dimanche, alerte staff « wellness rouge ».

-- ——— 1. Journal des erreurs (envoyées par les téléphones, lisibles par les administrateurs) ———
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  message text not null check (char_length(message) between 1 and 500),
  source text check (char_length(source) <= 300),
  line integer,
  col integer,
  stack text check (char_length(stack) <= 2000),
  page text check (char_length(page) <= 120),
  user_agent text check (char_length(user_agent) <= 300),
  app_version text check (char_length(app_version) <= 80)
);
create index if not exists client_errors_created_at_idx on public.client_errors (created_at desc);
create index if not exists client_errors_user_id_idx on public.client_errors (user_id);
alter table public.client_errors enable row level security;

drop policy if exists "Envoi des erreurs" on public.client_errors;
create policy "Envoi des erreurs" on public.client_errors for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
drop policy if exists "Erreurs lues par les administrateurs" on public.client_errors;
create policy "Erreurs lues par les administrateurs" on public.client_errors for select to authenticated
  using ((select public.is_app_admin()));
grant insert on public.client_errors to anon, authenticated;
grant select on public.client_errors to authenticated;

-- Erreurs gardées 60 jours.
select cron.unschedule('nettoyage-erreurs') where exists (select 1 from cron.job where jobname = 'nettoyage-erreurs');
select cron.schedule('nettoyage-erreurs', '30 2 * * *', $cron$
  delete from public.client_errors where created_at < now() - interval '60 days';
$cron$);

-- ——— 2. Sauvegarde automatique (fonction « backup », chaque dimanche à 3 h UTC, 8 dernières gardées) ———
insert into storage.buckets (id, name, public)
values ('sauvegardes', 'sauvegardes', false)
on conflict (id) do nothing;

drop policy if exists "Sauvegardes lues par les administrateurs" on storage.objects;
create policy "Sauvegardes lues par les administrateurs" on storage.objects for select to authenticated
  using (bucket_id = 'sauvegardes' and (select public.is_app_admin()));

-- Toutes les tables de l'équipe en JSON (sauf secrets, abonnements aux notifications et jetons de liens).
create or replace function public.backup_snapshot()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb := jsonb_build_object('created_at', now());
  t record;
  rows jsonb;
begin
  for t in
    select tablename from pg_tables
    where schemaname = 'public' and tablename not in ('app_secrets', 'push_subscriptions', 'session_invites', 'client_errors')
    order by tablename
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t.tablename) into rows;
    result := result || jsonb_build_object(t.tablename, rows);
  end loop;
  return result;
end;
$$;
revoke all on function public.backup_snapshot() from public, anon, authenticated;
grant execute on function public.backup_snapshot() to service_role;

select cron.unschedule('sauvegarde-hebdo') where exists (select 1 from cron.job where jobname = 'sauvegarde-hebdo');
select cron.schedule('sauvegarde-hebdo', '0 3 * * 0', $cron$
  select net.http_post(
    url := 'https://jymrilwfymkzqyfllaef.supabase.co/functions/v1/backup',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('action', 'scheduled', 'token', (select value from public.app_secrets where key = 'cron_token')),
    timeout_milliseconds := 60000
  );
$cron$);

-- ——— 3. Alerte staff « wellness rouge » (envoyée par la fonction « push », action reminders, toutes les 10 min) ———
-- Score wellness calculé comme dans l'appli (questions pondérées, 100 % = toutes les réponses au maximum).
-- Rouge = score < 48 %. Seulement les réponses des 3 dernières heures, pour une séance d'aujourd'hui ou à venir.
create or replace function public.due_wellness_alerts()
returns table (response_id uuid, session_id uuid, title text, session_date date, player_name text, score numeric)
language sql stable security definer set search_path = '' as $$
  with weights(question_id, weight) as (
    values ('00000000-0000-4000-8000-0000000000a1', 14), ('00000000-0000-4000-8000-0000000000a2', 19),
           ('00000000-0000-4000-8000-0000000000a3', 20), ('00000000-0000-4000-8000-0000000000a4', 19),
           ('00000000-0000-4000-8000-0000000000a5', 14), ('00000000-0000-4000-8000-0000000000a6', 14)
  ),
  scored as (
    select r.id, r.session_id, s.title, s.session_date, p.display_name,
           sum((r.answers ->> w.question_id)::numeric * w.weight) as total, sum(w.weight) as weight
    from public.wellness_responses r
    join public.sessions s on s.id = r.session_id
    join public.players p on p.id = r.player_id
    join weights w on (r.answers ->> w.question_id) ~ '^[0-9]+(\.[0-9]+)?$'
      and s.form_snapshot @> jsonb_build_array(jsonb_build_object('id', w.question_id))
    where r.submitted_at > now() - interval '3 hours'
      and s.session_date >= (now() at time zone 'Europe/Paris')::date
      and not exists (select 1 from public.notification_log n where n.kind = 'wellness' and n.ref_id = r.id)
    group by r.id, r.session_id, s.title, s.session_date, p.display_name
  )
  select id, session_id, title, session_date, display_name, round(total / 5, 1)
  from scored
  where weight = 100 and total / 5 < 48;
$$;
revoke all on function public.due_wellness_alerts() from public, anon, authenticated;
grant execute on function public.due_wellness_alerts() to service_role;
