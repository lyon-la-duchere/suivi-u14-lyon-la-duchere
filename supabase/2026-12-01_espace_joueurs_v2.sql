-- Espace joueurs (suite) : suppression d'un compte par l'admin et consultation d'un match joué.
-- À exécuter après 2026-12-01_espace_joueurs.sql. Relançable sans risque.

-- 1. Suppression d'un compte joueur ou parent : le compte de connexion est supprimé (avec son profil et
--    ses liaisons), ce qui libère l'adresse e-mail pour une nouvelle inscription. Les réponses aux
--    questionnaires, rattachées à la fiche joueur, sont conservées.
create or replace function public.admin_delete_account(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  if p_user_id = auth.uid() then raise exception 'self_delete'; end if;
  select role into v_role from public.user_profiles where user_id = p_user_id;
  if not found then raise exception 'profile_not_found'; end if;
  if v_role not in ('joueur', 'parent') then raise exception 'staff_account'; end if;
  delete from auth.users where id = p_user_id;
end $$;

-- 2. Match joué par un joueur relié au compte : résultat, composition et changements (sans la feuille de
--    match ni les observations du staff). Seulement si le joueur était titulaire ou remplaçant.
create or replace function public.player_match(p_match_id uuid, p_player_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.my_player_ids() as id where id = p_player_id) then raise exception 'forbidden'; end if;
  if not exists (
    select 1 from public.match_players
    where match_id = p_match_id and player_id = p_player_id and status in ('Titulaire', 'Remplaçant')
  ) then raise exception 'not_played'; end if;
  return jsonb_build_object(
    'match', (select to_jsonb(t) from (
      select m.id, m.match_date, m.team, m.competition, m.label, m.opponent, m.home_away, m.score_for, m.score_against,
             m.venue, m.duration_minutes, m.formation
      from public.matches m where m.id = p_match_id) t),
    'rows', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select match_id, player_id, status, position, periods, minutes, goals, assists, yellow_cards, red_cards, slot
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

revoke all on function public.admin_delete_account(uuid) from public, anon;
revoke all on function public.player_match(uuid, uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;
grant execute on function public.player_match(uuid, uuid) to authenticated;
