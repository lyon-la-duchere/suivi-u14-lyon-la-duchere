-- Fiche joueur détaillée : profil (pied fort, poste secondaire, club précédent, antécédents, objectifs, observations).
-- Réservé au staff : l'espace joueurs/parents liste ses colonnes une à une et ne renvoie pas ce champ.
-- À exécuter après 2026-12-09_tests_physiques.sql. Relançable sans risque.
alter table public.players add column if not exists profile jsonb not null default '{}'::jsonb;
alter table public.players drop constraint if exists players_profile_check;
alter table public.players add constraint players_profile_check
  check (jsonb_typeof(profile) = 'object' and pg_column_size(profile) < 20000);

-- Vérification
select 'profile' as element, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'players' and column_name = 'profile') as ok;
