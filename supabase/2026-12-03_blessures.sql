-- Suivi des blessures : date, type, zone, contexte, indisponibilité, reprise progressive et retour complet.
-- Données de santé : lecture et écriture réservées au staff (administrateurs : écriture ; staff : lecture).
-- À exécuter après 2026-12-01_comptes_staff.sql. Relançable sans risque.

create table if not exists public.player_injuries (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  injury_date date not null,
  injury_type text not null default 'Autre' check (injury_type in (
    'Musculaire', 'Entorse / articulaire', 'Contusion', 'Tendinite', 'Fracture', 'Croissance', 'Commotion', 'Autre')),
  body_area text not null default '' check (char_length(body_area) <= 60),
  context text not null default 'Entraînement' check (context in ('Entraînement', 'Match', 'Hors football')),
  expected_return date,
  progressive_from date,
  return_date date,
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (return_date is null or return_date >= injury_date),
  check (progressive_from is null or progressive_from >= injury_date)
);
create index if not exists player_injuries_player on public.player_injuries (player_id, injury_date);

alter table public.player_injuries enable row level security;
revoke all on public.player_injuries from anon;
revoke all on public.player_injuries from authenticated;
grant select, insert, update, delete on public.player_injuries to authenticated;
drop policy if exists "Admin gère les blessures" on public.player_injuries;
create policy "Admin gère les blessures" on public.player_injuries
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Staff lit les données" on public.player_injuries;
create policy "Staff lit les données" on public.player_injuries
  for select to authenticated using (public.is_app_staff());
