-- Photo de profil des joueurs (staff uniquement : jamais envoyée à l'espace joueurs/parents).
-- Une ligne par joueur : image JPEG réduite par l'appli (320 × 400, ~20 Ko). Relançable sans risque.
create table if not exists public.player_photos (
  player_id uuid primary key references public.players(id) on delete cascade,
  image text not null check (image like 'data:image/jpeg;base64,%' and char_length(image) < 300000),
  updated_at timestamptz not null default now()
);
alter table public.player_photos enable row level security;
revoke all on public.player_photos from anon, authenticated;
grant select, insert, update, delete on public.player_photos to authenticated;
grant select, insert, update, delete on public.player_photos to service_role;
drop policy if exists "Admin gère les photos" on public.player_photos;
create policy "Admin gère les photos" on public.player_photos
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Staff voit les photos" on public.player_photos;
create policy "Staff voit les photos" on public.player_photos
  for select to authenticated using (public.is_app_staff());

-- Vérification
select 'player_photos' as element, exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'player_photos') as ok;
