-- Fiche joueur enrichie (reprend le fichier « Suivi individuel U14R1.xlsx »)
-- À exécuter une seule fois dans Supabase : SQL Editor > New query > coller > Run.
-- Le script peut être relancé sans risque (IF NOT EXISTS / DROP POLICY IF EXISTS).

-- 1. Suivi anthropométrique et tests : une ligne par date de mesure et par joueur.
create table if not exists public.player_measurements (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,1) check (weight_kg between 20 and 150),
  height_cm numeric(5,1) check (height_cm between 100 and 220),
  vma numeric(4,1) check (vma between 5 and 30),
  vmi numeric(4,1) check (vmi between 5 and 30),
  note text not null default '' check (char_length(note) <= 240),
  created_at timestamptz not null default now()
);
create index if not exists player_measurements_player_date on public.player_measurements (player_id, measured_on);

-- Accès réservé au compte admin, comme les autres tables de suivi.
alter table public.player_measurements enable row level security;
revoke all on public.player_measurements from anon;
grant select, insert, update, delete on public.player_measurements to authenticated;
drop policy if exists "Admin gère les mesures" on public.player_measurements;
create policy "Admin gère les mesures" on public.player_measurements
  for all to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

-- 2. Temps de jeu quand le joueur est convoqué en U15D2 (le temps U14R1 vient déjà du questionnaire de charge).
alter table public.session_attendance
  add column if not exists minutes_played integer check (minutes_played between 0 and 300);
