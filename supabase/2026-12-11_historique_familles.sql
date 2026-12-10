-- Historique des modifications faites par les familles (comptes joueur ou parent) sur la fiche joueur :
-- qui a modifié quoi et quand. Rempli automatiquement par des déclencheurs : seules les modifications faites
-- par un compte qui n'est pas staff sont notées. Lecture réservée au staff. Relançable sans risque.

create table if not exists public.player_change_log (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  changed_at timestamptz not null default now(),
  changed_by uuid,
  changed_by_name text not null default '',
  role text not null default '',
  kind text not null,
  summary text not null default '',
  ref_id uuid
);
create index if not exists player_change_log_player_idx on public.player_change_log (player_id, changed_at desc);
alter table public.player_change_log enable row level security;
drop policy if exists "Staff lit l'historique" on public.player_change_log;
create policy "Staff lit l'historique" on public.player_change_log for select to authenticated using (public.is_app_staff());
revoke all on public.player_change_log from anon;
revoke insert, update, delete on public.player_change_log from authenticated;
grant select on public.player_change_log to authenticated;

-- Écrit une ligne si l'auteur est une famille (connecté et pas staff).
create or replace function public.log_family_change(p_player uuid, p_kind text, p_summary text, p_ref uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text; v_role text;
begin
  if auth.uid() is null or public.is_app_staff() then return; end if;
  if coalesce(p_summary, '') = '' then return; end if;
  select coalesce(up.full_name, ''), case when up.role = 'parent' then 'parent' else 'joueur' end
    into v_name, v_role from public.user_profiles up where up.user_id = auth.uid();
  insert into public.player_change_log (player_id, changed_by, changed_by_name, role, kind, summary, ref_id)
  values (p_player, auth.uid(), coalesce(v_name, ''), coalesce(v_role, 'joueur'), p_kind, p_summary, p_ref);
end $$;
revoke all on function public.log_family_change(uuid, text, text, uuid) from public, anon, authenticated;

-- Fiche : liste des champs modifiés, avec l'ancienne et la nouvelle valeur.
create or replace function public.trg_log_player_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_parts text[] := '{}';
  v_old text; v_new text; v_key text; v_label text;
begin
  if old.birth_date is distinct from new.birth_date then
    v_parts := v_parts || format('date de naissance : %s → %s', coalesce(to_char(old.birth_date, 'DD/MM/YYYY'), '—'), coalesce(to_char(new.birth_date, 'DD/MM/YYYY'), '—'));
  end if;
  if old.position is distinct from new.position then
    v_parts := v_parts || format('poste : %s → %s', coalesce(nullif(old.position, ''), '—'), coalesce(nullif(new.position, ''), '—'));
  end if;
  if old.shirt_number is distinct from new.shirt_number then
    v_parts := v_parts || format('numéro : %s → %s', coalesce(old.shirt_number::text, '—'), coalesce(new.shirt_number::text, '—'));
  end if;
  foreach v_key in array array['foot', 'second_position', 'previous_club', 'playing_since'] loop
    v_old := old.profile->>v_key; v_new := new.profile->>v_key;
    if v_old is distinct from v_new then
      v_label := case v_key when 'foot' then 'pied fort' when 'second_position' then 'poste secondaire'
        when 'previous_club' then 'club précédent' else 'pratique depuis' end;
      v_parts := v_parts || format('%s : %s → %s', v_label, coalesce(nullif(v_old, ''), '—'), coalesce(nullif(v_new, ''), '—'));
    end if;
  end loop;
  perform public.log_family_change(new.id, 'fiche', array_to_string(v_parts, ' · '));
  return new;
end $$;
drop trigger if exists log_family_player_change on public.players;
create trigger log_family_player_change after update on public.players
  for each row execute function public.trg_log_player_change();

create or replace function public.trg_log_photo_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform public.log_family_change(old.player_id, 'photo', 'photo supprimée');
    return old;
  end if;
  perform public.log_family_change(new.player_id, 'photo', case when tg_op = 'INSERT' then 'photo ajoutée' else 'photo changée' end);
  return new;
end $$;
drop trigger if exists log_family_photo_change on public.player_photos;
create trigger log_family_photo_change after insert or update or delete on public.player_photos
  for each row execute function public.trg_log_photo_change();

create or replace function public.trg_log_injury_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_row public.player_injuries;
begin
  v_row := case when tg_op = 'DELETE' then old else new end;
  perform public.log_family_change(v_row.player_id, 'blessure',
    format('blessure %s : %s%s (%s)',
      case tg_op when 'INSERT' then 'déclarée' when 'UPDATE' then 'modifiée' else 'supprimée' end,
      coalesce(nullif(v_row.injury_type, ''), 'blessure'),
      case when coalesce(v_row.body_area, '') <> '' then ' · ' || v_row.body_area else '' end,
      to_char(v_row.injury_date, 'DD/MM/YYYY')),
    case when tg_op = 'DELETE' then null else v_row.id end);
  return v_row;
end $$;
drop trigger if exists log_family_injury_change on public.player_injuries;
create trigger log_family_injury_change after insert or update or delete on public.player_injuries
  for each row execute function public.trg_log_injury_change();

-- Vérification
select tgname from pg_trigger where tgname like 'log_family_%' order by 1;
