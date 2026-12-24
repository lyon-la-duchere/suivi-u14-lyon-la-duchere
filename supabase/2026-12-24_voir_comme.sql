-- Un administrateur regarde l'espace d'un joueur ou d'un parent, sans son mot de passe et sans pouvoir rien modifier.
-- La fonction appelle les fonctions de l'espace joueur au nom du compte choisi, le temps de la lecture seulement :
-- l'écran est donc toujours celui que voit ce compte. Les messages privés n'en font pas partie.
create or replace function public.admin_portal_view(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare
  v_before constant text := coalesce(current_setting('request.jwt.claim.sub', true), '');
  v_result jsonb;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.user_profiles where user_id = p_user_id and status = 'approved' and role in ('joueur', 'parent')) then
    raise exception 'account_not_found';
  end if;
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  v_result := jsonb_build_object('portal', public.player_portal(), 'extra', public.player_portal_extra(), 'work', public.player_work());
  perform set_config('request.jwt.claim.sub', v_before, true);
  return v_result;
end $$;

create or replace function public.admin_portal_match(p_user_id uuid, p_match_id uuid, p_player_id uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare
  v_before constant text := coalesce(current_setting('request.jwt.claim.sub', true), '');
  v_result jsonb;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.user_profiles where user_id = p_user_id and status = 'approved' and role in ('joueur', 'parent')) then
    raise exception 'account_not_found';
  end if;
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  v_result := public.player_match(p_match_id, p_player_id);
  perform set_config('request.jwt.claim.sub', v_before, true);
  return v_result;
end $$;

revoke all on function public.admin_portal_view(uuid) from public, anon;
revoke all on function public.admin_portal_match(uuid, uuid, uuid) from public, anon;
grant execute on function public.admin_portal_view(uuid) to authenticated;
grant execute on function public.admin_portal_match(uuid, uuid, uuid) to authenticated;
