-- Compléments : maintien en activité, disponibilités avant convocation, documents partagés.
-- À exécuter après 2026-12-03_notifications.sql. Relançable sans risque.

-- 1. Maintien en activité : appelée tous les 2 jours par la tâche GitHub « Garder Supabase actif ».
--    Ne lit ni n'écrit aucune donnée.
create or replace function public.keepalive()
returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

-- 2. Disponibilités avant la convocation : chaque joueur (ou parent) indique s'il est disponible pour les
--    prochains matchs U14R1 / amicaux. Lecture : administrateurs et staff. Écriture des familles : fonction serveur.
create table if not exists public.match_availability (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  status text not null check (status in ('available', 'unavailable', 'uncertain')),
  comment text not null default '' check (char_length(comment) <= 200),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (match_id, player_id)
);
alter table public.match_availability enable row level security;
revoke all on public.match_availability from anon, authenticated;
grant select, insert, update, delete on public.match_availability to authenticated;
grant select, insert, update, delete on public.match_availability to service_role;
drop policy if exists "Admin gère les disponibilités" on public.match_availability;
create policy "Admin gère les disponibilités" on public.match_availability
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Staff lit les données" on public.match_availability;
create policy "Staff lit les données" on public.match_availability
  for select to authenticated using (public.is_app_staff());

create or replace function public.player_set_availability(p_match_id uuid, p_player_id uuid, p_status text, p_comment text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.my_player_ids() as id where id = p_player_id) then raise exception 'forbidden'; end if;
  if p_status not in ('available', 'unavailable', 'uncertain') then raise exception 'invalid_status'; end if;
  if not exists (
    select 1 from public.matches m
    where m.id = p_match_id and m.team in ('U14R1', 'Amical')
      and m.match_date >= (now() at time zone 'Europe/Paris')::date
  ) then raise exception 'match_closed'; end if;
  insert into public.match_availability (match_id, player_id, status, comment, updated_by, updated_at)
  values (p_match_id, p_player_id, p_status, left(btrim(coalesce(p_comment, '')), 200), auth.uid(), now())
  on conflict (match_id, player_id) do update
    set status = excluded.status, comment = excluded.comment, updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function public.player_set_availability(uuid, uuid, text, text) from public, anon;
grant execute on function public.player_set_availability(uuid, uuid, text, text) to authenticated;

-- 3. Espace joueur : ajout des disponibilités déjà données (joueurs reliés au compte).
create or replace function public.player_portal()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_profile public.user_profiles;
  v_ids uuid[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into v_profile from public.user_profiles where user_id = auth.uid();
  select coalesce(array_agg(id), '{}') into v_ids from public.my_player_ids() as id;
  return jsonb_build_object(
    'now', now(),
    'profile', case when v_profile.user_id is null then null else jsonb_build_object(
      'full_name', v_profile.full_name, 'role', v_profile.role, 'status', v_profile.status, 'email', v_profile.email) end,
    'players', (select coalesce(jsonb_agg(to_jsonb(t) order by t.display_name), '[]') from (
      select p.id, p.display_name, p.position, p.shirt_number, p.active, p.created_at
      from public.players p where p.id = any(v_ids)) t),
    'sessions', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select s.id, s.title, s.session_date, s.session_type, s.status, s.duration_minutes, s.start_time, s.end_time,
             s.location, s.details, s.form_snapshot, s.workload_snapshot, s.created_at, b.starts_at, b.ends_at
      from public.sessions s
      cross join lateral public.session_bounds(s) b
      where exists (select 1 from public.session_attendance a where a.session_id = s.id and a.player_id = any(v_ids))
         or exists (select 1 from public.wellness_responses r where r.session_id = s.id and r.player_id = any(v_ids))
         or exists (select 1 from public.workload_responses w where w.session_id = s.id and w.player_id = any(v_ids))) t),
    'attendance', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select session_id, player_id, status, source, updated_at from public.session_attendance where player_id = any(v_ids)) t),
    'wellness', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select id, session_id, player_id, answers, note, submitted_at from public.wellness_responses where player_id = any(v_ids)) t),
    'workload', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select id, session_id, player_id, answers, duration_minutes, rpe, training_load, submitted_at
      from public.workload_responses where player_id = any(v_ids)) t),
    'measurements', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select id, player_id, measured_on, weight_kg, height_cm, vma, vmi, note, created_at
      from public.player_measurements where player_id = any(v_ids)) t),
    'matches', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select m.id, m.match_date, m.team, m.competition, m.label, m.opponent, m.home_away, m.score_for, m.score_against,
             m.venue, m.duration_minutes, m.created_at
      from public.matches m
      where (cardinality(v_ids) > 0 and m.team in ('U14R1', 'Amical'))
         or exists (select 1 from public.match_players mp where mp.match_id = m.id and mp.player_id = any(v_ids))) t),
    'match_players', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select match_id, player_id, status, position, periods, minutes, goals, assists, yellow_cards, red_cards
      from public.match_players where player_id = any(v_ids)) t),
    'availability', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select match_id, player_id, status, comment, updated_at from public.match_availability where player_id = any(v_ids)) t),
    'convocations', (select coalesce(jsonb_agg(to_jsonb(t) order by t.match_date, t.kickoff_time), '[]') from (
      select m.id, m.match_date, m.team, m.competition, m.label, m.opponent, m.home_away, m.venue,
             m.kickoff_time, m.meeting_time, m.meeting_place, m.convocation_note, m.convocation_sent_at,
             m.u15_d2_info, m.u15_r1_info,
             (select coalesce(jsonb_agg(jsonb_build_object(
                       'player_id', c.player_id, 'status', c.status,
                       'seen', c.seen_at is not null and c.seen_at >= m.convocation_sent_at)), '[]')
                from public.match_convocations c where c.match_id = m.id and c.player_id = any(v_ids)) as mine,
             (select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'status', c.status) order by p.display_name), '[]')
                from public.match_convocations c join public.players p on p.id = c.player_id
                where c.match_id = m.id and c.status <> 'non_convoque') as squad
      from public.matches m
      where cardinality(v_ids) > 0 and m.convocation_sent_at is not null
        and m.match_date >= (now() at time zone 'Europe/Paris')::date - 7) t)
  );
end $$;
revoke all on function public.player_portal() from public, anon;
grant execute on function public.player_portal() to authenticated;

-- 4. Documents partagés (calendrier, règlement, autorisations, exercices…) : fichiers dans un espace de
--    stockage privé « documents », visibles des comptes validés de l'équipe ; dépôt et suppression par les
--    administrateurs. Un document peut être réservé au staff (audience = 'staff').
create table if not exists public.team_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  category text not null default 'Autre' check (category in ('Calendrier', 'Règlement', 'Autorisation', 'Exercices', 'Infos pratiques', 'Autre')),
  description text not null default '' check (char_length(description) <= 500),
  file_path text not null unique check (char_length(file_path) <= 300),
  file_name text not null default '' check (char_length(file_name) <= 200),
  mime_type text not null default '' check (char_length(mime_type) <= 120),
  size_bytes integer not null default 0 check (size_bytes between 0 and 10485760),
  audience text not null default 'all' check (audience in ('all', 'staff')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.team_documents enable row level security;
revoke all on public.team_documents from anon, authenticated;
grant select, insert, update, delete on public.team_documents to authenticated;
grant select, insert, update, delete on public.team_documents to service_role;

-- Compte joueur/parent validé et relié à un joueur (utilisable dans les règles d'accès).
create or replace function public.is_team_family()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_family_user(auth.uid())
$$;
revoke all on function public.is_team_family() from public, anon;
grant execute on function public.is_team_family() to authenticated;

drop policy if exists "Admin gère les documents" on public.team_documents;
create policy "Admin gère les documents" on public.team_documents
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Équipe lit les documents" on public.team_documents;
create policy "Équipe lit les documents" on public.team_documents
  for select to authenticated using (public.is_app_staff() or (audience = 'all' and public.is_team_family()));

-- Espace de stockage privé (10 Mo maximum par fichier ; PDF, images, Word, Excel, PowerPoint, texte).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword', 'application/vnd.ms-excel'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Documents : dépôt par les administrateurs" on storage.objects;
create policy "Documents : dépôt par les administrateurs" on storage.objects
  for insert to authenticated with check (bucket_id = 'documents' and public.is_app_admin());
drop policy if exists "Documents : suppression par les administrateurs" on storage.objects;
create policy "Documents : suppression par les administrateurs" on storage.objects
  for delete to authenticated using (bucket_id = 'documents' and public.is_app_admin());
drop policy if exists "Documents : lecture par l'équipe" on storage.objects;
create policy "Documents : lecture par l'équipe" on storage.objects
  for select to authenticated using (
    bucket_id = 'documents' and (
      public.is_app_staff()
      or (public.is_team_family() and exists (
        select 1 from public.team_documents d where d.file_path = storage.objects.name and d.audience = 'all'))
    ));
