-- Effacement définitif d'un joueur (droit à l'effacement) : la fiche et tout ce qui s'y rattache
-- (réponses, présences, blessures, mesures, tests, photo, matchs, historique) partent avec elle.
-- Réservé aux administrateurs ; le nom exact doit être recopié.
create or replace function public.admin_delete_player(p_player_id uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  select display_name into v_name from public.players where id = p_player_id for update;
  if not found then raise exception 'player_not_found'; end if;
  if lower(btrim(coalesce(p_name, ''))) <> lower(btrim(v_name)) then raise exception 'name_mismatch'; end if;
  delete from public.players where id = p_player_id;
end;
$$;
revoke all on function public.admin_delete_player(uuid, text) from public, anon;
grant execute on function public.admin_delete_player(uuid, text) to authenticated;
