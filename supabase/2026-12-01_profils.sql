-- Profils des personnes qui se connectent à l'appli (pour l'instant : le compte administrateur).
-- Chaque personne ne voit et ne modifie que son propre profil. L'e-mail vient du compte de connexion Supabase.
-- Relançable sans risque.

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  role text not null default 'entraineur' check (role in ('joueur', 'entraineur', 'preparateur_physique', 'adjoint', 'parent')),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from anon;
grant select, insert, update on public.user_profiles to authenticated;

drop policy if exists "Chacun lit son profil" on public.user_profiles;
create policy "Chacun lit son profil" on public.user_profiles
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Chacun crée son profil" on public.user_profiles;
create policy "Chacun crée son profil" on public.user_profiles
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Chacun modifie son profil" on public.user_profiles;
create policy "Chacun modifie son profil" on public.user_profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
