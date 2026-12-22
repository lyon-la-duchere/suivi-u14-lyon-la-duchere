-- Séance visible par les joueurs, travail à la maison (case « fait ») et charges de musculation.
-- Le staff choisit ce qui est montré : une ligne « pub_… » par séance dans app_settings (thème, matériel, travail).
-- Les joueurs et les parents ne lisent aucune table : tout passe par les fonctions ci-dessous, limitées aux joueurs
-- reliés à leur compte approuvé (my_player_ids). Relançable sans risque.

-- 1. Travail fait : une ligne par travail et par joueur. item_key = clé de la ligne « pub_… », « : », numéro du travail.
create table if not exists public.player_work_done (
  item_key text not null check (char_length(item_key) between 3 and 80),
  player_id uuid not null references public.players(id) on delete cascade,
  done_at timestamptz not null default now(),
  primary key (item_key, player_id)
);
create index if not exists player_work_done_player_idx on public.player_work_done (player_id);

-- 2. Charges de musculation : une ligne par exercice et par jour. sets = [{"kg": 20, "reps": 10}, …].
create table if not exists public.player_strength (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  performed_on date not null,
  exercise text not null check (char_length(exercise) between 1 and 60),
  sets jsonb not null check (jsonb_typeof(sets) = 'array' and jsonb_array_length(sets) between 1 and 12),
  note text not null default '' check (char_length(note) <= 200),
  source text not null default 'staff' check (source in ('staff', 'joueur', 'parent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists player_strength_player_idx on public.player_strength (player_id, performed_on);

alter table public.player_work_done enable row level security;
alter table public.player_strength enable row level security;
revoke all on public.player_work_done, public.player_strength from anon, authenticated;
grant select, insert, update, delete on public.player_work_done, public.player_strength to authenticated;
grant select, insert, update, delete on public.player_work_done, public.player_strength to service_role;

drop policy if exists "Admin gère le travail fait" on public.player_work_done;
create policy "Admin gère le travail fait" on public.player_work_done
  for all to authenticated using ((select public.is_app_admin())) with check ((select public.is_app_admin()));
drop policy if exists "Staff lit le travail fait" on public.player_work_done;
create policy "Staff lit le travail fait" on public.player_work_done
  for select to authenticated using ((select public.is_app_staff()));
drop policy if exists "Admin gère les charges" on public.player_strength;
create policy "Admin gère les charges" on public.player_strength
  for all to authenticated using ((select public.is_app_admin())) with check ((select public.is_app_admin()));
drop policy if exists "Staff lit les charges" on public.player_strength;
create policy "Staff lit les charges" on public.player_strength
  for select to authenticated using ((select public.is_app_staff()));

-- 3. Lecture par le joueur ou le parent. « for » = ses joueurs concernés ; les autres joueurs visés ne sont jamais renvoyés.
create or replace function public.player_work()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_ids uuid[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select coalesce(array_agg(id), '{}') into v_ids from public.my_player_ids() as id;
  return jsonb_build_object(
    'shares', (select coalesce(jsonb_agg(jsonb_build_object(
        'key', s.key, 'session_id', se.id, 'date', se.session_date, 'theme', s.value->>'theme', 'gear', s.value->>'gear',
        'work', (select coalesce(jsonb_agg((w.item - 'players') || jsonb_build_object('for', w.mine) order by w.n), '[]')
          from (
            select e.item, e.n, (select coalesce(jsonb_agg(m.id), '[]') from unnest(v_ids) as m(id)
              where jsonb_array_length(coalesce(e.item->'players', '[]')) = 0 or (e.item->'players') ? m.id::text) as mine
            from jsonb_array_elements(coalesce(s.value->'work', '[]')) with ordinality as e(item, n)
          ) w where jsonb_array_length(w.mine) > 0)) order by se.session_date), '[]')
      from public.app_settings s
      join public.sessions se on se.id::text = s.value->>'session_id'
      where s.key like 'pub\_%' and se.session_date >= current_date - 120
        and exists (select 1 from public.session_attendance a where a.session_id = se.id and a.player_id = any(v_ids))),
    'done', (select coalesce(jsonb_agg(jsonb_build_object('item_key', d.item_key, 'player_id', d.player_id, 'done_at', d.done_at)), '[]')
      from public.player_work_done d where d.player_id = any(v_ids)),
    'strength', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'player_id', x.player_id, 'performed_on', x.performed_on,
        'exercise', x.exercise, 'sets', x.sets, 'note', x.note, 'source', x.source) order by x.performed_on, x.created_at), '[]')
      from public.player_strength x where x.player_id = any(v_ids))
  );
end $$;

-- 4. Case « fait » : le travail doit exister et concerner ce joueur.
create or replace function public.player_set_done(p_player uuid, p_key text, p_done boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.portal_check_player(p_player);
  if not coalesce(p_done, false) then
    delete from public.player_work_done where item_key = p_key and player_id = p_player;
    return;
  end if;
  if not exists (
    select 1 from public.app_settings s
    join public.session_attendance a on a.session_id::text = s.value->>'session_id' and a.player_id = p_player
    cross join lateral jsonb_array_elements(coalesce(s.value->'work', '[]')) as e(item)
    where s.key like 'pub\_%' and s.key || ':' || (e.item->>'id') = p_key
      and (jsonb_array_length(coalesce(e.item->'players', '[]')) = 0 or (e.item->'players') ? p_player::text)
  ) then raise exception 'work_not_found'; end if;
  insert into public.player_work_done (item_key, player_id) values (p_key, p_player) on conflict do nothing;
end $$;

-- 5. Charges : création (p_id null) ou modification. La famille ne touche pas aux lignes saisies par le staff.
create or replace function public.player_save_strength(p_player uuid, p_id uuid, p_date date, p_exercise text, p_sets jsonb, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
  v_sets jsonb;
  v_id uuid;
begin
  v_role := public.portal_check_player(p_player);
  if p_date is null or p_date > (now() at time zone 'Europe/Paris')::date or p_date < current_date - 400 then raise exception 'invalid_date'; end if;
  if char_length(trim(coalesce(p_exercise, ''))) not between 1 and 60 then raise exception 'invalid_exercise'; end if;
  if jsonb_typeof(p_sets) is distinct from 'array' or jsonb_array_length(p_sets) not between 1 and 12 then raise exception 'invalid_sets'; end if;
  -- Seuls le poids et les répétitions sont gardés, dans des limites plausibles.
  begin
    select jsonb_agg(jsonb_build_object('kg', round((e.item->>'kg')::numeric, 1), 'reps', (e.item->>'reps')::int) order by e.n) into v_sets
    from jsonb_array_elements(p_sets) with ordinality as e(item, n)
    where (e.item->>'kg')::numeric between 0 and 300 and (e.item->>'reps')::int between 1 and 100;
  exception when others then raise exception 'invalid_sets';
  end;
  if v_sets is null or jsonb_array_length(v_sets) <> jsonb_array_length(p_sets) then raise exception 'invalid_sets'; end if;
  if p_id is null then
    if (select count(*) from public.player_strength where player_id = p_player and performed_on = p_date) >= 30 then raise exception 'too_many'; end if;
    insert into public.player_strength (player_id, performed_on, exercise, sets, note, source)
    values (p_player, p_date, trim(p_exercise), v_sets, left(trim(coalesce(p_note, '')), 200), v_role) returning id into v_id;
  else
    update public.player_strength set performed_on = p_date, exercise = trim(p_exercise), sets = v_sets,
      note = left(trim(coalesce(p_note, '')), 200), updated_at = now()
    where id = p_id and player_id = p_player and source <> 'staff' returning id into v_id;
    if v_id is null then raise exception 'not_allowed'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.player_delete_strength(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_player uuid;
begin
  select player_id into v_player from public.player_strength where id = p_id and source <> 'staff';
  if v_player is null then raise exception 'not_allowed'; end if;
  perform public.portal_check_player(v_player);
  delete from public.player_strength where id = p_id;
end $$;

revoke all on function public.player_work() from public, anon;
revoke all on function public.player_set_done(uuid, text, boolean) from public, anon;
revoke all on function public.player_save_strength(uuid, uuid, date, text, jsonb, text) from public, anon;
revoke all on function public.player_delete_strength(uuid) from public, anon;
grant execute on function public.player_work() to authenticated;
grant execute on function public.player_set_done(uuid, text, boolean) to authenticated;
grant execute on function public.player_save_strength(uuid, uuid, date, text, jsonb, text) to authenticated;
grant execute on function public.player_delete_strength(uuid) to authenticated;

-- Vérification : anon_exec doit être « false » partout.
select proname, has_function_privilege('anon', oid, 'execute') as anon_exec from pg_proc
where proname in ('player_work', 'player_set_done', 'player_save_strength', 'player_delete_strength');
