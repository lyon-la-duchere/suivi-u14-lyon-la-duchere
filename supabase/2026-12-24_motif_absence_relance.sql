-- Motif d'absence (facultatif) donné par le joueur, et relance par notification demandée par le staff.
-- Relançable sans risque : aucune donnée existante n'est modifiée.

-- 1. Motif rangé avec la présence. Lisible du staff seulement (règles d'accès de la table) et du joueur concerné.
alter table public.session_attendance add column if not exists absence_reason text;
alter table public.session_attendance drop constraint if exists session_attendance_absence_reason_check;
alter table public.session_attendance add constraint session_attendance_absence_reason_check
  check (absence_reason is null or absence_reason in ('ecole', 'famille', 'malade', 'transport', 'autre'));

-- Le motif disparaît tout seul si la présence n'est plus « Absent » (réponse du joueur ou correction du staff).
create or replace function public.clear_absence_reason() returns trigger
language plpgsql set search_path to '' as $$
begin
  if new.status is distinct from 'absent' then new.absence_reason := null; end if;
  return new;
end $$;
drop trigger if exists clear_absence_reason on public.session_attendance;
create trigger clear_absence_reason before insert or update on public.session_attendance
  for each row execute function public.clear_absence_reason();

-- 2. Le joueur (ou son parent) ajoute, change ou retire le motif, jusqu'à la fin de la séance.
create or replace function public.player_set_absence_reason(p_session_id uuid, p_player_id uuid, p_reason text) returns void
language plpgsql security definer set search_path to '' as $$
declare
  v_session public.sessions;
begin
  if p_reason is not null and p_reason not in ('ecole', 'famille', 'malade', 'transport', 'autre') then raise exception 'invalid_reason'; end if;
  v_session := public.player_check_access(p_session_id, p_player_id);
  if now() > (public.session_bounds(v_session)).ends_at then raise exception 'session_over'; end if;
  update public.session_attendance set absence_reason = p_reason
  where session_id = p_session_id and player_id = p_player_id and status = 'absent' and source <> 'initial';
  if not found then raise exception 'not_absent'; end if;
end $$;
revoke all on function public.player_set_absence_reason(uuid, uuid, text) from public, anon;
grant execute on function public.player_set_absence_reason(uuid, uuid, text) to authenticated;

-- 3. L'espace joueur renvoie aussi le motif (seule la liste des colonnes de présence change).
do $$
declare
  v_code text := pg_get_functiondef('public.player_portal()'::regprocedure);
  v_old constant text := 'select session_id, player_id, status, source, updated_at from public.session_attendance';
begin
  if position('absence_reason' in v_code) = 0 then
    if position(v_old in v_code) = 0 then raise exception 'player_portal a changé : à adapter à la main'; end if;
    execute replace(v_code, v_old, 'select session_id, player_id, status, source, updated_at, absence_reason from public.session_attendance');
  end if;
end $$;

-- 4. Qui relancer ? Le questionnaire ouvert en ce moment (wellness : de 1 h avant la séance à sa fin ; charge : 24 h
--    après la fin) et les comptes validés des joueurs attendus qui n'ont pas répondu. Appelée par la fonction « push ».
create or replace function public.session_relance_targets(p_session_id uuid) returns jsonb
language sql stable security definer set search_path to '' as $$
  with s as (
    select se.id, se.title,
           case when now() between b.starts_at - interval '1 hour' and b.ends_at then 'wellness'
                when now() > b.ends_at and now() <= b.ends_at + interval '24 hours' then 'workload' end as kind
    from public.sessions se cross join lateral public.session_bounds(se) b
    where se.id = p_session_id and se.status = 'open'
  )
  select jsonb_build_object('kind', s.kind, 'title', s.title, 'targets', coalesce((
    select jsonb_agg(jsonb_build_object('player_id', p.id, 'user_id', ap.user_id))
    from public.players p
    join public.account_players ap on ap.player_id = p.id
    join public.user_profiles up on up.user_id = ap.user_id and up.status = 'approved'
    left join public.session_attendance a on a.session_id = s.id and a.player_id = p.id
    where p.active and s.kind is not null
      and coalesce(a.status, '') not in ('absent', 'not_called', 'injured', 'called_u15', 'called_u15r1')
      and case s.kind
            when 'wellness' then not exists (select 1 from public.wellness_responses w where w.session_id = s.id and w.player_id = p.id)
            else not exists (select 1 from public.workload_responses w where w.session_id = s.id and w.player_id = p.id) end
  ), '[]'::jsonb))
  from s
$$;
revoke all on function public.session_relance_targets(uuid) from public, anon, authenticated;
grant execute on function public.session_relance_targets(uuid) to service_role;

-- Vérification : anon_exec doit être « false » partout, compte_exec « true » seulement pour player_set_absence_reason.
select proname, has_function_privilege('anon', oid, 'execute') as anon_exec, has_function_privilege('authenticated', oid, 'execute') as compte_exec
from pg_proc where proname in ('player_set_absence_reason', 'session_relance_targets');
