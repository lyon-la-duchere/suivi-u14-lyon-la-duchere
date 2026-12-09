-- Tests physiques (historique daté de chaque test), FMS, plis cutanés, réglages des tests de la saison,
-- gravité et mécanisme des blessures, statistiques vidéo (Veo / Eyeball) des feuilles de match.
-- À exécuter après 2026-12-05_saisons_croissance.sql. Relançable sans risque.

-- 1. Une ligne = une mesure d'un test pour un joueur à une date (plusieurs dates possibles par saison).
create table if not exists public.player_tests (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  test_key text not null check (test_key ~ '^[a-z0-9_]{1,40}$'),
  measured_on date not null check (measured_on >= date '2000-01-01'),
  value numeric(10,3),
  text_value text not null default '' check (char_length(text_value) <= 500),
  source text not null default '' check (char_length(source) <= 40),
  created_at timestamptz not null default now(),
  unique (player_id, test_key, measured_on)
);
create index if not exists player_tests_player on public.player_tests (player_id, test_key, measured_on);
alter table public.player_tests enable row level security;
revoke all on public.player_tests from anon, authenticated;
grant select, insert, update, delete on public.player_tests to authenticated;
grant select, insert, update, delete on public.player_tests to service_role;
drop policy if exists "Admin gère les tests" on public.player_tests;
create policy "Admin gère les tests" on public.player_tests
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Staff lit les tests" on public.player_tests;
create policy "Staff lit les tests" on public.player_tests
  for select to authenticated using (public.is_app_staff());

-- 2. Réglages de l'appli (tests masqués, tests ajoutés…) : une clé, une valeur JSON.
create table if not exists public.app_settings (
  key text primary key check (key ~ '^[a-z0-9_]{1,40}$'),
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select, insert, update, delete on public.app_settings to authenticated;
grant select, insert, update, delete on public.app_settings to service_role;
drop policy if exists "Admin gère les réglages" on public.app_settings;
create policy "Admin gère les réglages" on public.app_settings
  for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
drop policy if exists "Staff lit les réglages" on public.app_settings;
create policy "Staff lit les réglages" on public.app_settings
  for select to authenticated using (public.is_app_staff());

-- 3. Blessures : gravité et mécanisme (facultatifs).
alter table public.player_injuries add column if not exists severity text not null default '';
alter table public.player_injuries drop constraint if exists player_injuries_severity_check;
alter table public.player_injuries add constraint player_injuries_severity_check
  check (severity in ('', 'Légère', 'Modérée', 'Sévère'));
alter table public.player_injuries add column if not exists mechanism text not null default '';
alter table public.player_injuries drop constraint if exists player_injuries_mechanism_check;
alter table public.player_injuries add constraint player_injuries_mechanism_check
  check (mechanism in ('', 'Contact', 'Sans contact', 'Surutilisation'));

-- 4. Feuille de match : statistiques de l'export vidéo (colonne → valeur numérique), staff uniquement.
alter table public.match_players add column if not exists video_stats jsonb;
alter table public.match_players drop constraint if exists match_players_video_stats_check;
alter table public.match_players add constraint match_players_video_stats_check
  check (video_stats is null or (jsonb_typeof(video_stats) = 'object' and pg_column_size(video_stats) < 20000));

-- Vérification
select 'player_tests' as element, exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'player_tests') as ok
union all select 'app_settings', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'app_settings')
union all select 'severity', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_injuries' and column_name = 'severity')
union all select 'mechanism', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_injuries' and column_name = 'mechanism')
union all select 'video_stats', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'match_players' and column_name = 'video_stats');
