-- Espace joueurs et parents : fiche au même format que le staff, toujours sans temps de jeu.
-- Données supplémentaires des SEULS joueurs reliés au compte (my_player_ids) : date de naissance, pied fort,
-- poste secondaire, club précédent, pratique depuis, photo, tests physiques, blessures (sans les notes du staff).
-- Jamais renvoyés : minutes, antécédents, objectifs, observations du staff, statistiques vidéo, données des autres joueurs.
-- À exécuter après 2026-12-10_photos.sql. Relançable sans risque.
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
        'created_at', i.created_at) order by i.injury_date desc), '[]')
      from public.player_injuries i where i.player_id = any(v_ids))
  );
end $$;
revoke all on function public.player_portal_extra() from public, anon;
grant execute on function public.player_portal_extra() to authenticated;

-- Vérification
select 'player_portal_extra' as element, exists (select 1 from pg_proc where proname = 'player_portal_extra') as ok;
