-- Convocations : quand un joueur U14 est convoqué en U15-D2 ou en U15-R1, le staff précise le match U15
-- concerné (date, adversaire, lieu, coup d'envoi, rendez-vous, infos). Ces informations sont affichées au joueur
-- à la place de celles du match U14. À exécuter après 2026-12-02_convocations.sql. Relançable sans risque.

-- 1. Informations des matchs U15 liés à la convocation (objet JSON, vide si non renseigné).
alter table public.matches
  add column if not exists u15_d2_info jsonb not null default '{}'::jsonb check (jsonb_typeof(u15_d2_info) = 'object'),
  add column if not exists u15_r1_info jsonb not null default '{}'::jsonb check (jsonb_typeof(u15_r1_info) = 'object');

-- 2. Espace joueur : les convocations envoyées incluent ces informations.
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
