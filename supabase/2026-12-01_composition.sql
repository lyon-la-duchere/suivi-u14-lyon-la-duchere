-- Composition sur le terrain : schéma de jeu du match et place de chaque titulaire.
-- À exécuter après 2026-11-30_feuilles_de_match.sql. Relançable sans risque.

alter table public.matches
  add column if not exists formation text not null default '4-3-3' check (char_length(formation) <= 12);

alter table public.match_players
  add column if not exists slot integer check (slot between 0 and 10);

-- Postes milieu gauche (MG) et milieu droit (MD) pour les schémas à 4 ou 5 milieux.
alter table public.match_players drop constraint if exists match_players_position_check;
alter table public.match_players add constraint match_players_position_check
  check (position in ('', 'GB', 'DD', 'DC', 'DG', 'MDC', 'MC', 'MOC', 'MG', 'MD', 'AD', 'AG', 'BU'));
