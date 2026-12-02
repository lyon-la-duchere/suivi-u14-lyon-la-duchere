-- Séances : infos complémentaires. Matchs : convocation envoyée aux joueurs (convoqué, non convoqué,
-- convoqué en U15-D2 ou en U15-R1), visible par tous les comptes joueurs/parents validés.
-- À exécuter après 2026-12-01_comptes_staff.sql. Relançable sans risque.

-- 1. Infos complémentaires d'une séance (affichées aux joueurs).
alter table public.sessions
  add column if not exists details text not null default '' check (char_length(details) <= 1000);

-- 2. Informations de convocation d'un match. convocation_sent_at vide = brouillon (invisible des joueurs).
alter table public.matches
  add column if not exists kickoff_time time,
  add column if not exists meeting_time time,
  add column if not exists meeting_place text not null default '' check (char_length(meeting_place) <= 120),
  add column if not exists convocation_note text not null default '' check (char_length(convocation_note) <= 1000),
  add column if not exists convocation_sent_at timestamptz;

-- 3. Statut de chaque joueur dans la convocation, et date à laquelle il l'a vue (notification).
create table if not exists public.match_convocations (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  status text not null default 'non_convoque' check (status in ('convoque', 'non_convoque', 'u15_d2', 'u15_r1')),
  seen_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (match_id, player_id)
);
alter table public.match_convocations enable row level security;
revoke all on public.match_convocations from anon;
revoke all on public.match_convocations from authenticated;
grant select, insert, update, delete on public.match_convocations to authenticated;
drop policy if exists "Admin gère les convocations" on public.match_convocations;
create policy "Admin gère les convocations" on public.match_convocations
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Staff lit les données" on public.match_convocations;
create policy "Staff lit les données" on public.match_convocations
  for select to authenticated using (public.is_app_staff());

-- 4. Données de l'espace joueur : ajout des infos de séance et des convocations envoyées.
--    Chaque compte voit sa ligne (statut, vue ou non) et la liste des joueurs convoqués (prénom et nom affichés).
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
    'convocations', (select coalesce(jsonb_agg(to_jsonb(t) order by t.match_date, t.kickoff_time), '[]') from (
      select m.id, m.match_date, m.team, m.competition, m.label, m.opponent, m.home_away, m.venue,
             m.kickoff_time, m.meeting_time, m.meeting_place, m.convocation_note, m.convocation_sent_at,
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

-- 5. Le joueur (ou le parent) a ouvert la convocation : la notification disparaît.
create or replace function public.player_seen_convocation(p_match_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.match_convocations set seen_at = now()
  where match_id = p_match_id and player_id in (select id from public.my_player_ids() as id);
end $$;

revoke all on function public.player_portal() from public, anon;
revoke all on function public.player_seen_convocation(uuid) from public, anon;
grant execute on function public.player_portal() to authenticated;
grant execute on function public.player_seen_convocation(uuid) to authenticated;
