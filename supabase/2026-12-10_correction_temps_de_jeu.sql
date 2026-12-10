-- Correction des feuilles de match où les minutes enregistrées ne correspondent pas aux entrées/sorties
-- (minutes saisies à la main, ou titulaire passé remplaçant qui gardait son entrée à la 0e minute).
-- Les minutes enregistrées sont conservées (ce sont celles affichées dans l'onglet Temps de jeu) ; seules les
-- entrées/sorties incohérentes sont effacées, pour qu'une prochaine modification de la feuille ne les recalcule pas
-- (ex. tournoi : 40 min redevenaient 80 min). Ne touche que les lignes incohérentes. Relançable sans risque.
with incoherent as (
  select mp.match_id, mp.player_id
  from public.match_players mp join public.matches m on m.id = mp.match_id
  where mp.status in ('Titulaire', 'Remplaçant')
    and jsonb_typeof(mp.periods) = 'array'
    and exists (select 1 from jsonb_array_elements(mp.periods) x where x->>'in' is not null)
    and mp.minutes is distinct from (
      select coalesce(sum(greatest(0, coalesce((x->>'out')::numeric, coalesce(m.duration_minutes, 80)) - (x->>'in')::numeric)), 0)::int
      from jsonb_array_elements(mp.periods) x where x->>'in' is not null)
)
update public.match_players mp
set periods = '[{"in": null, "out": null}, {"in": null, "out": null}, {"in": null, "out": null}]'::jsonb, updated_at = now()
from incoherent i where mp.match_id = i.match_id and mp.player_id = i.player_id;

-- Vérification : doit renvoyer 0
select count(*) as lignes_incoherentes
from public.match_players mp join public.matches m on m.id = mp.match_id
where mp.status in ('Titulaire', 'Remplaçant') and jsonb_typeof(mp.periods) = 'array'
  and exists (select 1 from jsonb_array_elements(mp.periods) x where x->>'in' is not null)
  and mp.minutes is distinct from (
    select coalesce(sum(greatest(0, coalesce((x->>'out')::numeric, coalesce(m.duration_minutes, 80)) - (x->>'in')::numeric)), 0)::int
    from jsonb_array_elements(mp.periods) x where x->>'in' is not null);
