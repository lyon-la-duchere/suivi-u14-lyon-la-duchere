-- Suivi des matchs et feuilles de match (reprend « Statistiques U14R1 (Temps de jeu + Statistiques) »).
-- À exécuter une seule fois dans Supabase : SQL Editor > New query > coller > Run. Relançable sans risque.

-- 1. Un match : U14R1, U15D2, U15R1 ou amical.
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  match_date date not null,
  team text not null check (team in ('U14R1', 'U15D2', 'U15R1', 'Amical')),
  competition text not null default 'Championnat' check (competition in ('Championnat', 'Coupe', 'Amical', 'Tournoi', 'Autre')),
  label text not null default '' check (char_length(label) <= 40),
  opponent text not null check (char_length(opponent) between 1 and 80),
  home_away text not null default 'DOM' check (home_away in ('DOM', 'EXT', 'NEUTRE')),
  score_for integer check (score_for between 0 and 99),
  score_against integer check (score_against between 0 and 99),
  venue text not null default '' check (char_length(venue) <= 80),
  duration_minutes integer not null default 80 check (duration_minutes between 10 and 150),
  video_url text not null default '' check (char_length(video_url) <= 300),
  notes text not null default '' check (char_length(notes) <= 1000),
  import_key text unique,
  created_at timestamptz not null default now()
);
create index if not exists matches_date on public.matches (match_date);

-- 2. Une ligne de feuille de match par joueur : statut, poste, entrées/sorties, minutes et statistiques.
create table if not exists public.match_players (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  status text not null default 'Non convoqué' check (status in ('Titulaire', 'Remplaçant', 'Non convoqué', 'Blessé', 'Suspendu', 'Absent', 'Muté', 'U15-D2', 'U15-R1')),
  position text not null default '' check (position in ('', 'GB', 'DD', 'DC', 'DG', 'MDC', 'MC', 'MOC', 'AD', 'AG', 'BU')),
  periods jsonb not null default '[]'::jsonb,
  minutes integer not null default 0 check (minutes between 0 and 150),
  goals integer not null default 0 check (goals between 0 and 20),
  assists integer not null default 0 check (assists between 0 and 20),
  yellow_cards integer not null default 0 check (yellow_cards between 0 and 2),
  red_cards integer not null default 0 check (red_cards between 0 and 1),
  observation text not null default '' check (char_length(observation) <= 240),
  updated_at timestamptz not null default now(),
  primary key (match_id, player_id)
);
create index if not exists match_players_player on public.match_players (player_id);

-- Accès réservé au compte admin, comme les autres tables de suivi.
alter table public.matches enable row level security;
alter table public.match_players enable row level security;
revoke all on public.matches from anon;
revoke all on public.match_players from anon;
grant select, insert, update, delete on public.matches to authenticated;
grant select, insert, update, delete on public.match_players to authenticated;
drop policy if exists "Admin gère les matchs" on public.matches;
create policy "Admin gère les matchs" on public.matches
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Admin gère les feuilles de match" on public.match_players;
create policy "Admin gère les feuilles de match" on public.match_players
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
