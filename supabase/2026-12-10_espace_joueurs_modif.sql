-- Espace joueurs et parents : modifier sa photo, sa date de naissance, son poste, son numéro, son profil
-- (pied fort, poste secondaire, club précédent, pratique depuis) et déclarer ses blessures.
-- Uniquement pour les joueurs reliés au compte approuvé (my_player_ids). Le nom, les antécédents, objectifs et
-- observations du staff restent réservés au staff. Une blessure déclarée par la famille est marquée (reported_by) :
-- la famille ne peut modifier ou supprimer que ses propres déclarations. Relançable sans risque.

alter table public.player_injuries add column if not exists reported_by text not null default '';
do $$ begin
  alter table public.player_injuries add constraint player_injuries_reported_by_check check (reported_by in ('', 'joueur', 'parent'));
exception when duplicate_object then null; end $$;

create or replace function public.portal_check_player(p_player uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_role text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.my_player_ids() as id where id = p_player) then raise exception 'not_allowed'; end if;
  select case when up.role = 'parent' then 'parent' else 'joueur' end into v_role from public.user_profiles up where up.user_id = auth.uid();
  return coalesce(v_role, 'joueur');
end $$;
revoke all on function public.portal_check_player(uuid) from public, anon, authenticated;

-- Identité et profil (les autres clés du profil, réservées au staff, sont conservées).
create or replace function public.portal_update_player(p_player uuid, p_birth_date date, p_position text, p_shirt_number int,
  p_foot text, p_second_position text, p_previous_club text, p_playing_since int)
returns void language plpgsql security definer set search_path = '' as $$
declare v_profile jsonb;
begin
  perform public.portal_check_player(p_player);
  if p_birth_date is not null and (p_birth_date < date '2005-01-01' or p_birth_date > current_date) then raise exception 'invalid_birth_date'; end if;
  if p_shirt_number is not null and (p_shirt_number < 1 or p_shirt_number > 99) then raise exception 'invalid_number'; end if;
  if coalesce(p_foot, '') not in ('', 'Droit', 'Gauche', 'Les deux') then raise exception 'invalid_foot'; end if;
  if p_playing_since is not null and (p_playing_since < 2005 or p_playing_since > extract(year from current_date)::int) then raise exception 'invalid_year'; end if;
  if char_length(coalesce(p_position, '')) > 40 or char_length(coalesce(p_second_position, '')) > 80 or char_length(coalesce(p_previous_club, '')) > 80 then raise exception 'too_long'; end if;
  select profile - 'foot' - 'second_position' - 'previous_club' - 'playing_since' into v_profile from public.players where id = p_player;
  v_profile := v_profile || jsonb_strip_nulls(jsonb_build_object(
    'foot', nullif(trim(coalesce(p_foot, '')), ''), 'second_position', nullif(trim(coalesce(p_second_position, '')), ''),
    'previous_club', nullif(trim(coalesce(p_previous_club, '')), ''), 'playing_since', p_playing_since));
  update public.players set birth_date = p_birth_date, position = trim(coalesce(p_position, '')), shirt_number = p_shirt_number, profile = v_profile
  where id = p_player;
end $$;

-- Photo : p_image null = suppression.
create or replace function public.portal_set_photo(p_player uuid, p_image text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.portal_check_player(p_player);
  if p_image is null then delete from public.player_photos where player_id = p_player; return; end if;
  insert into public.player_photos (player_id, image, updated_at) values (p_player, p_image, now())
  on conflict (player_id) do update set image = excluded.image, updated_at = now();
end $$;

-- Blessure : création (p_id null) ou modification d'une blessure déclarée par la famille.
create or replace function public.portal_save_injury(p_player uuid, p_id uuid, p_injury_date date, p_injury_type text, p_body_area text,
  p_context text, p_mechanism text, p_severity text, p_expected_return date, p_return_date date, p_notes text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_role text; v_id uuid;
begin
  v_role := public.portal_check_player(p_player);
  if p_injury_date is null or p_injury_date > current_date then raise exception 'invalid_date'; end if;
  if p_id is null then
    insert into public.player_injuries (player_id, injury_date, injury_type, body_area, context, mechanism, severity, expected_return, return_date, notes, reported_by)
    values (p_player, p_injury_date, p_injury_type, trim(coalesce(p_body_area, '')), p_context, coalesce(p_mechanism, ''), coalesce(p_severity, ''),
      p_expected_return, p_return_date, trim(coalesce(p_notes, '')), v_role)
    returning id into v_id;
  else
    update public.player_injuries set injury_date = p_injury_date, injury_type = p_injury_type, body_area = trim(coalesce(p_body_area, '')),
      context = p_context, mechanism = coalesce(p_mechanism, ''), severity = coalesce(p_severity, ''), expected_return = p_expected_return,
      return_date = p_return_date, notes = trim(coalesce(p_notes, '')), updated_at = now()
    where id = p_id and player_id = p_player and reported_by <> ''
    returning id into v_id;
    if v_id is null then raise exception 'not_allowed'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.portal_delete_injury(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_player uuid;
begin
  select player_id into v_player from public.player_injuries where id = p_id and reported_by <> '';
  if v_player is null then raise exception 'not_allowed'; end if;
  perform public.portal_check_player(v_player);
  delete from public.player_injuries where id = p_id;
end $$;

-- Lecture : les blessures renvoient aussi reported_by, et les précisions des seules déclarations de la famille.
create or replace function public.player_portal_extra()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_ids uuid[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select coalesce(array_agg(id), '{}') into v_ids from public.my_player_ids() as id;
  return jsonb_build_object(
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'birth_date', p.birth_date,
        'foot', p.profile->>'foot', 'second_position', p.profile->>'second_position',
        'previous_club', p.profile->>'previous_club', 'playing_since', p.profile->'playing_since')), '[]')
      from public.players p where p.id = any(v_ids)),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('player_id', ph.player_id, 'image', ph.image)), '[]')
      from public.player_photos ph where ph.player_id = any(v_ids)),
    'tests', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'player_id', t.player_id, 'test_key', t.test_key,
        'measured_on', t.measured_on, 'value', t.value, 'source', t.source) order by t.measured_on), '[]')
      from public.player_tests t where t.player_id = any(v_ids)),
    'test_settings', (select s.value from public.app_settings s where s.key = 'tests'),
    'injuries', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'player_id', i.player_id, 'injury_date', i.injury_date,
        'injury_type', i.injury_type, 'body_area', i.body_area, 'context', i.context, 'expected_return', i.expected_return,
        'progressive_from', i.progressive_from, 'return_date', i.return_date, 'severity', i.severity, 'mechanism', i.mechanism,
        'reported_by', i.reported_by, 'notes', case when i.reported_by <> '' then i.notes else '' end,
        'created_at', i.created_at) order by i.injury_date desc), '[]')
      from public.player_injuries i where i.player_id = any(v_ids)),
    'can_edit', true
  );
end $$;

revoke all on function public.portal_update_player(uuid, date, text, int, text, text, text, int) from public, anon;
revoke all on function public.portal_set_photo(uuid, text) from public, anon;
revoke all on function public.portal_save_injury(uuid, uuid, date, text, text, text, text, text, date, date, text) from public, anon;
revoke all on function public.portal_delete_injury(uuid) from public, anon;
revoke all on function public.player_portal_extra() from public, anon;
grant execute on function public.portal_update_player(uuid, date, text, int, text, text, text, int) to authenticated;
grant execute on function public.portal_set_photo(uuid, text) to authenticated;
grant execute on function public.portal_save_injury(uuid, uuid, date, text, text, text, text, text, date, date, text) to authenticated;
grant execute on function public.portal_delete_injury(uuid) to authenticated;
grant execute on function public.player_portal_extra() to authenticated;

-- Vérification
select proname, has_function_privilege('anon', oid, 'execute') as anon_exec from pg_proc
where proname in ('portal_update_player', 'portal_set_photo', 'portal_save_injury', 'portal_delete_injury', 'portal_check_player', 'player_portal_extra');
