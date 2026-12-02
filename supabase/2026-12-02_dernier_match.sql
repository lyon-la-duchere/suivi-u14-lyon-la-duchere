-- Espace joueurs : le dernier match (résultat, composition, changements) est consultable depuis le tableau de bord,
-- y compris par un joueur qui n'a pas joué. Accès autorisé si le joueur relié au compte figure sur la feuille
-- de match (quel que soit son statut) ou si le match est un match U14R1 / amical (ceux affichés dans l'espace).
-- Toujours sans la feuille de match détaillée ni les observations du staff. Relançable sans risque.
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

revoke all on function public.player_match(uuid, uuid) from public, anon;
grant execute on function public.player_match(uuid, uuid) to authenticated;
