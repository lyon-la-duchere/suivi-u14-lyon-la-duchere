-- Règles d'accès regroupées : une seule règle de lecture par table au lieu de deux ou plus (Supabase les vérifiait toutes,
-- ligne par ligne). Les droits ne changent pas : le staff lit (is_app_staff() contient déjà les administrateurs),
-- les administrateurs écrivent. « (select …) » : le droit est vérifié une fois par requête. Relançable sans risque.
begin;
do $$
declare p record;
begin
  -- Règle « tout faire » des administrateurs → ajouter, modifier, effacer (la lecture passe par la règle du staff).
  for p in
    select a.tablename, a.policyname from pg_policies a
    where a.schemaname = 'public' and a.cmd = 'ALL' and a.qual ~ 'is_app_admin\(\)' and a.qual !~ ' (OR|AND) ' and a.with_check = a.qual
      and exists (select 1 from pg_policies s where s.schemaname = 'public' and s.tablename = a.tablename and s.cmd = 'SELECT' and s.qual ~ 'is_app_staff\(\)')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
    execute format('create policy "Admin ajoute" on public.%I for insert to authenticated with check ((select public.is_app_admin()))', p.tablename);
    execute format('create policy "Admin modifie" on public.%I for update to authenticated using ((select public.is_app_admin())) with check ((select public.is_app_admin()))', p.tablename);
    execute format('create policy "Admin efface" on public.%I for delete to authenticated using ((select public.is_app_admin()))', p.tablename);
  end loop;
  -- Lecture par le staff : même règle, vérifiée une fois par requête.
  for p in select tablename, policyname from pg_policies where schemaname = 'public' and cmd = 'SELECT' and qual = 'is_app_staff()'
  loop
    execute format('alter policy %I on public.%I using ((select public.is_app_staff()))', p.policyname, p.tablename);
  end loop;
end $$;
-- Réponses wellness : la lecture des administrateurs est déjà dans celle du staff.
drop policy if exists "responses_admin_read" on public.wellness_responses;
alter policy "responses_admin_update" on public.wellness_responses using ((select public.is_app_admin())) with check ((select public.is_app_admin()));
-- Réglages : trois règles de lecture en une (staff : tout ; autres comptes : championnat et logos des clubs).
drop policy if exists "Comptes connectés lisent le championnat" on public.app_settings;
drop policy if exists "Comptes connectés lisent les logos des clubs" on public.app_settings;
alter policy "Staff lit les réglages" on public.app_settings
  using (key = 'championnat' or starts_with(key, 'logo_') or (select public.is_app_staff()));
commit;
