-- Saisons, croissance et maturation, temps de jeu masqué aux familles.
-- À exécuter après 2026-12-04_complements.sql. Relançable sans risque.

-- 1. Croissance : date de naissance (fiche joueur, staff uniquement) et taille assise (mesures).
alter table public.players add column if not exists birth_date date;
alter table public.players drop constraint if exists players_birth_date_check;
alter table public.players add constraint players_birth_date_check check (birth_date is null or birth_date >= date '2000-01-01');
alter table public.player_measurements add column if not exists sitting_height_cm numeric(5,1);
alter table public.player_measurements drop constraint if exists player_measurements_sitting_height_check;
alter table public.player_measurements add constraint player_measurements_sitting_height_check
  check (sitting_height_cm is null or sitting_height_cm between 50 and 120);

-- 2. Saisons : rien n'est supprimé au changement de saison, l'appli affiche seulement les dates de la saison choisie.
create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(),
  label text not null unique check (char_length(btrim(label)) between 1 and 40),
  starts_on date not null,
  ends_on date check (ends_on is null or ends_on >= starts_on),
  created_at timestamptz not null default now()
);
create unique index if not exists seasons_one_current on public.seasons ((true)) where ends_on is null;
alter table public.seasons enable row level security;
revoke all on public.seasons from anon, authenticated;
grant select, insert, update, delete on public.seasons to authenticated;
grant select, insert, update, delete on public.seasons to service_role;
drop policy if exists "Admin gère les saisons" on public.seasons;
create policy "Admin gère les saisons" on public.seasons
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Staff lit les saisons" on public.seasons;
create policy "Staff lit les saisons" on public.seasons
  for select to authenticated using (public.is_app_staff());

-- Saison en cours au premier passage : elle couvre toutes les données déjà saisies.
insert into public.seasons (label, starts_on)
select '2026-2027', least(date '2026-07-01',
                          coalesce((select min(session_date) from public.sessions), date '2026-07-01'),
                          coalesce((select min(match_date) from public.matches), date '2026-07-01'))
where not exists (select 1 from public.seasons);

-- Passage à la saison suivante : clôture la saison en cours, ouvre la nouvelle, archive les joueurs qui partent.
create or replace function public.admin_start_season(p_label text, p_starts_on date, p_keep_player_ids uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_current_start date;
  v_id uuid;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  if p_label is null or char_length(btrim(p_label)) not between 1 and 40
     or exists (select 1 from public.seasons where lower(label) = lower(btrim(p_label))) then
    raise exception 'season_label';
  end if;
  select starts_on into v_current_start from public.seasons where ends_on is null order by starts_on desc limit 1;
  if p_starts_on is null or (v_current_start is not null and p_starts_on <= v_current_start) then raise exception 'season_date'; end if;
  update public.seasons set ends_on = p_starts_on - 1 where ends_on is null;
  insert into public.seasons (label, starts_on) values (btrim(p_label), p_starts_on) returning id into v_id;
  update public.players set active = false where active and not (id = any(coalesce(p_keep_player_ids, '{}')));
  return v_id;
end $$;
revoke all on function public.admin_start_season(text, date, uuid[]) from public, anon;
grant execute on function public.admin_start_season(text, date, uuid[]) to authenticated;

-- 3. Espace joueur : saison en cours ; plus de minutes jouées (seulement « a joué » oui / non), ni de durée de jeu
--    pour les matchs dans les questionnaires de charge.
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
    'season', (select to_jsonb(t) from (
      select label, starts_on from public.seasons where ends_on is null order by starts_on desc limit 1) t),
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
      select w.id, w.session_id, w.player_id, w.answers,
             case when s.session_type = 'match' then null else w.duration_minutes end as duration_minutes,
             w.rpe, w.training_load, w.submitted_at
      from public.workload_responses w join public.sessions s on s.id = w.session_id
      where w.player_id = any(v_ids)) t),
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
      select match_id, player_id, status, position, coalesce(minutes, 0) > 0 as played, goals, assists, yellow_cards, red_cards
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

-- 4. Feuille de match vue par un joueur ou un parent : composition, buts et cartons, sans minutes ni entrées / sorties.
create or replace function public.player_match(p_match_id uuid, p_player_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.my_player_ids() as id where id = p_player_id) then raise exception 'forbidden'; end if;
  if not exists (
    select 1 from public.matches m
    where m.id = p_match_id
      and (m.team in ('U14R1', 'Amical')
           or exists (select 1 from public.match_players mp where mp.match_id = m.id and mp.player_id = p_player_id))
  ) then raise exception 'not_played'; end if;
  return jsonb_build_object(
    'match', (select to_jsonb(t) from (
      select m.id, m.match_date, m.team, m.competition, m.label, m.opponent, m.home_away, m.score_for, m.score_against,
             m.venue, m.duration_minutes, m.formation
      from public.matches m where m.id = p_match_id) t),
    'rows', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select match_id, player_id, status, position, coalesce(minutes, 0) > 0 as played, goals, assists, yellow_cards, red_cards, slot
      from public.match_players
      where match_id = p_match_id and status in ('Titulaire', 'Remplaçant', 'U15-D2', 'U15-R1')) t),
    'players', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select p.id, p.display_name
      from public.players p
      where exists (select 1 from public.match_players mp
                    where mp.match_id = p_match_id and mp.player_id = p.id
                      and mp.status in ('Titulaire', 'Remplaçant', 'U15-D2', 'U15-R1'))) t)
  );
end $$;
revoke all on function public.player_match(uuid, uuid) from public, anon;
grant execute on function public.player_match(uuid, uuid) to authenticated;
