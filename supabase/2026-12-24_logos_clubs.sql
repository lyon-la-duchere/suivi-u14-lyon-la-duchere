-- Logos des clubs ajoutés par le staff (réglages « logo_… ») : lisibles aussi par les joueurs et les parents connectés.
-- Lecture seule, et seulement ces lignes : les autres réglages restent réservés au staff.
-- Relançable sans risque : aucune donnée n'est modifiée.
drop policy if exists "Comptes connectés lisent les logos des clubs" on public.app_settings;
create policy "Comptes connectés lisent les logos des clubs" on public.app_settings
  for select to authenticated using (starts_with(key, 'logo_'));
