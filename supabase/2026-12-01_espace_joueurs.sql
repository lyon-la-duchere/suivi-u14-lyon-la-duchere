-- Espace joueurs et parents : comptes validés par l'admin, tableau de bord, présence et questionnaires.
-- Principe de sécurité : les joueurs n'ont AUCUN accès direct aux tables. Tout passe par des fonctions
-- serveur qui vérifient que le compte est validé, relié au joueur, que le joueur est convoqué et que
-- l'heure est dans le créneau autorisé (heure de Paris). À exécuter une fois ; relançable sans risque.

-- 1. Séances : horaires et lieu.
alter table public.sessions
  add column if not exists start_time time,
  add column if not exists end_time time,
  add column if not exists location text not null default '' check (char_length(location) <= 120);

-- 2. Présence indiquée par le joueur lui-même.
alter table public.session_attendance drop constraint if exists session_attendance_source_check;
alter table public.session_attendance add constraint session_attendance_source_check
  check (source in ('initial', 'questionnaire', 'admin', 'player'));

-- 3. Profils : e-mail, joueur(s) indiqué(s) à l'inscription, statut de validation.
alter table public.user_profiles
  add column if not exists email text not null default '',
  add column if not exists requested_players text not null default '' check (char_length(requested_players) <= 200),
  add column if not exists status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  add column if not exists created_at timestamptz not null default now();

update public.user_profiles p set email = coalesce(u.email, '')
from auth.users u where u.id = p.user_id and p.email = '';
-- Les profils staff (créés avant l'espace joueurs) sont validés d'office.
update public.user_profiles set status = 'approved' where status = 'pending' and role not in ('joueur', 'parent');

-- L'admin lit tous les profils ; chacun lit le sien. Un profil créé par l'utilisateur reste « en attente » ;
-- seul l'admin modifie un profil directement (les autres changements passent par admin_review_account).
drop policy if exists "Chacun lit son profil" on public.user_profiles;
create policy "Chacun lit son profil" on public.user_profiles
  for select to authenticated using (user_id = auth.uid() or public.is_app_admin());
drop policy if exists "Chacun crée son profil" on public.user_profiles;
create policy "Chacun crée son profil" on public.user_profiles
  for insert to authenticated with check (user_id = auth.uid() and (status = 'pending' or public.is_app_admin()));
drop policy if exists "Chacun modifie son profil" on public.user_profiles;
create policy "Chacun modifie son profil" on public.user_profiles
  for update to authenticated using (user_id = auth.uid() and public.is_app_admin()) with check (user_id = auth.uid() and public.is_app_admin());

-- 4. Liaison compte → joueur(s) : écrite uniquement par l'admin (via admin_review_account).
create table if not exists public.account_players (
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, player_id)
);
alter table public.account_players enable row level security;
revoke all on public.account_players from anon;
revoke all on public.account_players from authenticated;
grant select on public.account_players to authenticated;
drop policy if exists "Liaisons visibles" on public.account_players;
create policy "Liaisons visibles" on public.account_players
  for select to authenticated using (user_id = auth.uid() or public.is_app_admin());

-- 5. Profil créé automatiquement à l'inscription (statut « en attente »).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_profiles (user_id, full_name, role, email, requested_players, status)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
    case when new.raw_user_meta_data ->> 'role' in ('joueur', 'parent') then new.raw_user_meta_data ->> 'role' else 'joueur' end,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'requested_players', ''), 200),
    'pending'
  )
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. Début et fin d'une séance (heure de Paris). Sans horaire : début 00:00 / fin 23:59 le jour de la séance,
--    ou déduits de la durée si une seule des deux heures est connue.
create or replace function public.session_bounds(p_session public.sessions, out starts_at timestamptz, out ends_at timestamptz)
language plpgsql stable set search_path = '' as $$
declare
  v_start time := p_session.start_time;
  v_end time := p_session.end_time;
begin
  if v_start is null and v_end is not null and p_session.duration_minutes is not null then
    v_start := v_end - make_interval(mins => p_session.duration_minutes);
  end if;
  if v_end is null and v_start is not null and p_session.duration_minutes is not null then
    v_end := v_start + make_interval(mins => p_session.duration_minutes);
  end if;
  starts_at := (p_session.session_date + coalesce(v_start, time '00:00')) at time zone 'Europe/Paris';
  ends_at := (p_session.session_date + coalesce(v_end, time '23:59')) at time zone 'Europe/Paris';
end $$;

-- 7. Joueurs reliés au compte connecté, seulement s'il est validé.
create or replace function public.my_player_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select ap.player_id
  from public.account_players ap
  join public.user_profiles up on up.user_id = ap.user_id
  where ap.user_id = auth.uid() and up.status = 'approved'
$$;

-- 8. Données de l'espace joueur : uniquement celles des joueurs reliés au compte.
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
             s.location, s.form_snapshot, s.workload_snapshot, s.created_at, b.starts_at, b.ends_at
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
      from public.match_players where player_id = any(v_ids)) t)
  );
end $$;

-- Contrôles communs : compte relié au joueur et séance existante.
create or replace function public.player_check_access(p_session_id uuid, p_player_id uuid)
returns public.sessions language plpgsql stable security definer set search_path = '' as $$
declare v_session public.sessions;
begin
  if not exists (select 1 from public.my_player_ids() as id where id = p_player_id) then raise exception 'forbidden'; end if;
  select * into v_session from public.sessions where id = p_session_id;
  if not found then raise exception 'session_not_found'; end if;
  return v_session;
end $$;

-- 9. Présence : présent, absent ou blessé, jusqu'à la fin de la séance, si le joueur est convoqué.
create or replace function public.player_set_attendance(p_session_id uuid, p_player_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions;
  v_current text;
begin
  if p_status not in ('present', 'absent', 'injured') then raise exception 'invalid_status'; end if;
  v_session := public.player_check_access(p_session_id, p_player_id);
  select status into v_current from public.session_attendance where session_id = p_session_id and player_id = p_player_id;
  if v_current is null or v_current in ('not_called', 'called_u15', 'called_u15r1') then raise exception 'not_called'; end if;
  if now() > (public.session_bounds(v_session)).ends_at then raise exception 'session_over'; end if;
  update public.session_attendance set status = p_status, source = 'player', updated_at = now()
  where session_id = p_session_id and player_id = p_player_id;
end $$;

-- Réponses nettoyées et validées d'après les questions figées dans la séance.
create or replace function public.clean_answers(p_questions jsonb, p_answers jsonb, p_skip_metric text default null)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  v_question jsonb;
  v_value jsonb;
  v_text text;
  v_num numeric;
  v_clean jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) <> 'object' then raise exception 'invalid_answers'; end if;
  for v_question in select value from jsonb_array_elements(coalesce(p_questions, '[]'::jsonb)) loop
    if p_skip_metric is not null and v_question ->> 'metricKey' = p_skip_metric then continue; end if;
    v_value := p_answers -> (v_question ->> 'id');
    v_text := btrim(coalesce(v_value #>> '{}', ''));
    if v_value is null or jsonb_typeof(v_value) = 'null' or v_text = '' then
      if coalesce((v_question ->> 'required')::boolean, false) then raise exception 'missing_answer'; end if;
      continue;
    end if;
    case v_question ->> 'type'
      when 'scale' then
        v_num := v_text::numeric;
        if v_num <> trunc(v_num) or v_num < (v_question ->> 'scaleMin')::numeric or v_num > (v_question ->> 'scaleMax')::numeric then
          raise exception 'invalid_answer';
        end if;
        v_clean := v_clean || jsonb_build_object(v_question ->> 'id', v_num::int);
      when 'number' then
        v_num := v_text::numeric;
        if v_num < 0 or v_num > 1000 then raise exception 'invalid_answer'; end if;
        v_clean := v_clean || jsonb_build_object(v_question ->> 'id', v_num);
      when 'single_choice' then
        if not coalesce(v_question -> 'options', '[]'::jsonb) ? v_text then raise exception 'invalid_answer'; end if;
        v_clean := v_clean || jsonb_build_object(v_question ->> 'id', v_text);
      else
        v_clean := v_clean || jsonb_build_object(v_question ->> 'id', left(v_text, 500));
    end case;
  end loop;
  return v_clean;
end $$;

-- 10. Wellness : de 1 h avant le début jusqu'à la fin de la séance, une seule fois.
create or replace function public.player_submit_wellness(p_session_id uuid, p_player_id uuid, p_answers jsonb, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions;
  v_bounds record;
  v_status text;
  v_source text;
begin
  v_session := public.player_check_access(p_session_id, p_player_id);
  if v_session.status <> 'open' then raise exception 'session_closed'; end if;
  select status, source into v_status, v_source from public.session_attendance where session_id = p_session_id and player_id = p_player_id;
  if v_status is null or not (v_status = 'present' or v_source = 'initial') then raise exception 'not_present'; end if;
  select * into v_bounds from public.session_bounds(v_session);
  if now() < v_bounds.starts_at - interval '1 hour' or now() > v_bounds.ends_at then raise exception 'outside_window'; end if;
  if exists (select 1 from public.wellness_responses where session_id = p_session_id and player_id = p_player_id) then
    raise exception 'already_answered';
  end if;
  insert into public.wellness_responses (session_id, player_id, answers, note)
  values (p_session_id, p_player_id, public.clean_answers(v_session.form_snapshot, p_answers), left(btrim(coalesce(p_note, '')), 240));
end $$;

-- 11. Charge : de la fin de la séance jusqu'à 24 h après, une seule fois. Durée = durée de la séance (ou horaires).
create or replace function public.player_submit_workload(p_session_id uuid, p_player_id uuid, p_answers jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_session public.sessions;
  v_bounds record;
  v_status text;
  v_source text;
  v_clean jsonb;
  v_rpe numeric;
  v_rpe_id text;
  v_duration int;
begin
  v_session := public.player_check_access(p_session_id, p_player_id);
  if v_session.status <> 'open' then raise exception 'session_closed'; end if;
  select status, source into v_status, v_source from public.session_attendance where session_id = p_session_id and player_id = p_player_id;
  if v_status is null or not (v_status = 'present' or v_source = 'initial') then raise exception 'not_present'; end if;
  select * into v_bounds from public.session_bounds(v_session);
  if now() < v_bounds.ends_at or now() > v_bounds.ends_at + interval '24 hours' then raise exception 'outside_window'; end if;
  if exists (select 1 from public.workload_responses where session_id = p_session_id and player_id = p_player_id) then
    raise exception 'already_answered';
  end if;
  v_clean := public.clean_answers(v_session.workload_snapshot, p_answers, 'duration_minutes');
  select value ->> 'id' into v_rpe_id from jsonb_array_elements(coalesce(v_session.workload_snapshot, '[]'::jsonb)) where value ->> 'metricKey' = 'rpe' limit 1;
  v_rpe := (v_clean ->> v_rpe_id)::numeric;
  if v_rpe is null or v_rpe < 0 or v_rpe > 10 then raise exception 'missing_rpe'; end if;
  v_duration := v_session.duration_minutes;
  if v_duration is null and v_session.start_time is not null and v_session.end_time is not null then
    v_duration := round(extract(epoch from (v_bounds.ends_at - v_bounds.starts_at)) / 60);
  end if;
  if v_duration is not null and (v_duration < 1 or v_duration > 300) then v_duration := null; end if;
  insert into public.workload_responses (session_id, player_id, answers, duration_minutes, rpe)
  values (p_session_id, p_player_id, v_clean, v_duration, v_rpe);
end $$;

-- 12. Validation d'un compte par l'admin : statut et joueur(s) relié(s).
create or replace function public.admin_review_account(p_user_id uuid, p_status text, p_player_ids uuid[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('pending', 'approved', 'rejected') then raise exception 'invalid_status'; end if;
  select role into v_role from public.user_profiles where user_id = p_user_id;
  if not found then raise exception 'profile_not_found'; end if;
  if p_status = 'approved' and coalesce(cardinality(p_player_ids), 0) = 0 then raise exception 'no_player'; end if;
  if p_status = 'approved' and v_role = 'joueur' and cardinality(p_player_ids) > 1 then raise exception 'one_player_only'; end if;
  update public.user_profiles set status = p_status, updated_at = now() where user_id = p_user_id;
  delete from public.account_players where user_id = p_user_id;
  if p_status = 'approved' then
    -- La clé étrangère vers public.players refuse tout identifiant de joueur inexistant.
    insert into public.account_players (user_id, player_id)
    select distinct p_user_id, linked.player_id from unnest(p_player_ids) as linked(player_id)
    on conflict do nothing;
  end if;
end $$;

-- 13. Droits d'exécution : rien pour les visiteurs non connectés.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.session_bounds(public.sessions) from public, anon;
revoke all on function public.my_player_ids() from public, anon;
revoke all on function public.player_portal() from public, anon;
revoke all on function public.player_check_access(uuid, uuid) from public, anon, authenticated;
revoke all on function public.clean_answers(jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.player_set_attendance(uuid, uuid, text) from public, anon;
revoke all on function public.player_submit_wellness(uuid, uuid, jsonb, text) from public, anon;
revoke all on function public.player_submit_workload(uuid, uuid, jsonb) from public, anon;
revoke all on function public.admin_review_account(uuid, text, uuid[]) from public, anon;
grant execute on function public.session_bounds(public.sessions) to authenticated;
grant execute on function public.my_player_ids() to authenticated;
grant execute on function public.player_portal() to authenticated;
grant execute on function public.player_set_attendance(uuid, uuid, text) to authenticated;
grant execute on function public.player_submit_wellness(uuid, uuid, jsonb, text) to authenticated;
grant execute on function public.player_submit_workload(uuid, uuid, jsonb) to authenticated;
grant execute on function public.admin_review_account(uuid, text, uuid[]) to authenticated;
