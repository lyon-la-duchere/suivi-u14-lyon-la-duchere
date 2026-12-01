-- Comptes staff (entraîneur, préparateur physique, adjoint) : inscription libre, validation par
-- l'administrateur principal (celui qui a créé l'équipe, table app_admins) avec deux niveaux d'accès :
--   « admin » : toutes les autorisations ; « staff » : lecture seule de toutes les données.
-- À exécuter après 2026-12-01_espace_joueurs_v2.sql. Relançable sans risque.

-- 1. Membres du staff validés et leur niveau d'accès (écrit uniquement par admin_review_account).
create table if not exists public.team_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access text not null check (access in ('admin', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.team_members enable row level security;
revoke all on public.team_members from anon;
revoke all on public.team_members from authenticated;
grant select on public.team_members to authenticated;

-- 2. Qui est qui. L'administrateur principal reste l'unique ligne de app_admins.
create or replace function public.is_team_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where singleton = true and user_id = auth.uid())
$$;

-- Accès administrateur : l'administrateur principal ou un membre validé avec l'accès « admin ».
-- (Toutes les règles d'accès existantes et la fonction de création de séance passent par cette fonction.)
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where singleton = true and user_id = auth.uid())
      or exists (
        select 1 from public.team_members tm
        join public.user_profiles up on up.user_id = tm.user_id
        where tm.user_id = auth.uid() and tm.access = 'admin' and up.status = 'approved'
      )
$$;

-- Accès en lecture : administrateurs + membres validés avec l'accès « staff ».
create or replace function public.is_app_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_app_admin() or exists (
    select 1 from public.team_members tm
    join public.user_profiles up on up.user_id = tm.user_id
    where tm.user_id = auth.uid() and tm.access = 'staff' and up.status = 'approved'
  )
$$;

-- Identifiant de l'administrateur principal (visible des administrateurs seulement).
create or replace function public.team_owner_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select case when public.is_app_admin() then (select user_id from public.app_admins where singleton = true limit 1) end
$$;

drop policy if exists "Membres visibles" on public.team_members;
create policy "Membres visibles" on public.team_members
  for select to authenticated using (user_id = auth.uid() or public.is_app_admin());

-- 3. Lecture seule pour le staff sur toutes les données de suivi (les écritures restent réservées à is_app_admin).
do $$
declare t text;
begin
  foreach t in array array['players', 'questionnaire_questions', 'workload_questions', 'sessions', 'session_attendance',
                           'wellness_responses', 'workload_responses', 'player_measurements', 'matches', 'match_players'] loop
    execute format('drop policy if exists "Staff lit les données" on public.%I', t);
    execute format('create policy "Staff lit les données" on public.%I for select to authenticated using (public.is_app_staff())', t);
  end loop;
end $$;

-- 4. Inscription : les statuts staff sont acceptés (le compte reste « en attente »).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_profiles (user_id, full_name, role, email, requested_players, status)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
    case when new.raw_user_meta_data ->> 'role' in ('joueur', 'parent', 'entraineur', 'preparateur_physique', 'adjoint')
         then new.raw_user_meta_data ->> 'role' else 'joueur' end,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'requested_players', ''), 200),
    'pending'
  )
  on conflict (user_id) do nothing;
  return new;
end $$;

-- 5. Validation d'un compte. Joueur/parent : fiche(s) reliée(s), par un administrateur.
--    Staff : niveau d'accès (« admin » ou « staff »), uniquement par l'administrateur principal.
drop function if exists public.admin_review_account(uuid, text, uuid[]);
create or replace function public.admin_review_account(p_user_id uuid, p_status text, p_player_ids uuid[] default '{}', p_access text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('pending', 'approved', 'rejected') then raise exception 'invalid_status'; end if;
  if p_user_id = auth.uid() then raise exception 'self_review'; end if;
  if exists (select 1 from public.app_admins where user_id = p_user_id) then raise exception 'owner_account'; end if;
  select role into v_role from public.user_profiles where user_id = p_user_id;
  if not found then raise exception 'profile_not_found'; end if;

  if v_role in ('entraineur', 'preparateur_physique', 'adjoint') then
    if not public.is_team_owner() then raise exception 'owner_only'; end if;
    if p_status = 'approved' and coalesce(p_access, '') not in ('admin', 'staff') then raise exception 'missing_access'; end if;
    update public.user_profiles set status = p_status, updated_at = now() where user_id = p_user_id;
    delete from public.account_players where user_id = p_user_id;
    if p_status = 'approved' then
      insert into public.team_members (user_id, access) values (p_user_id, p_access)
      on conflict (user_id) do update set access = excluded.access, updated_at = now();
    else
      delete from public.team_members where user_id = p_user_id;
    end if;
    return;
  end if;

  if p_status = 'approved' and coalesce(cardinality(p_player_ids), 0) = 0 then raise exception 'no_player'; end if;
  if p_status = 'approved' and v_role = 'joueur' and cardinality(p_player_ids) > 1 then raise exception 'one_player_only'; end if;
  update public.user_profiles set status = p_status, updated_at = now() where user_id = p_user_id;
  delete from public.team_members where user_id = p_user_id;
  delete from public.account_players where user_id = p_user_id;
  if p_status = 'approved' then
    insert into public.account_players (user_id, player_id)
    select distinct p_user_id, linked.player_id from unnest(p_player_ids) as linked(player_id)
    on conflict do nothing;
  end if;
end $$;

-- 6. Suppression : joueurs/parents par un administrateur, comptes staff par l'administrateur principal.
create or replace function public.admin_delete_account(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  if p_user_id = auth.uid() then raise exception 'self_delete'; end if;
  if exists (select 1 from public.app_admins where user_id = p_user_id) then raise exception 'owner_account'; end if;
  select role into v_role from public.user_profiles where user_id = p_user_id;
  if not found then raise exception 'profile_not_found'; end if;
  if v_role not in ('joueur', 'parent') and not public.is_team_owner() then raise exception 'owner_only'; end if;
  delete from auth.users where id = p_user_id;
end $$;

-- 7. Droits d'exécution.
revoke all on function public.is_team_owner() from public, anon;
revoke all on function public.is_app_staff() from public, anon;
revoke all on function public.team_owner_id() from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.admin_review_account(uuid, text, uuid[], text) from public, anon;
revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.is_team_owner() to authenticated;
grant execute on function public.is_app_staff() to authenticated;
grant execute on function public.team_owner_id() to authenticated;
grant execute on function public.admin_review_account(uuid, text, uuid[], text) to authenticated;
grant execute on function public.admin_delete_account(uuid) to authenticated;
