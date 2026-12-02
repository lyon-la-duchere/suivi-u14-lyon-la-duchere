-- Messagerie : discussions entre le staff et les comptes joueurs/parents.
--   * Joueurs et parents (comptes validés et reliés à un joueur) : discussion avec un ou plusieurs membres du staff.
--   * Staff (administrateur principal et membres validés, accès « admin » ou « staff ») : discussion avec
--     n'importe quel compte validé de l'équipe (joueurs, parents, staff).
-- Principe de sécurité : aucun accès direct aux tables ; tout passe par des fonctions serveur qui vérifient
-- que le compte est autorisé et membre de la discussion. À exécuter après 2026-12-02_convocations.sql.
-- Relançable sans risque.

-- 1. Tables.
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null default '' check (char_length(title) <= 80),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default '1970-01-01T00:00:00Z',
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user on public.conversation_members (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation on public.messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
revoke all on public.conversations from anon, authenticated;
revoke all on public.conversation_members from anon, authenticated;
revoke all on public.messages from anon, authenticated;

-- 2. Qui peut écrire à qui.
create or replace function public.is_staff_user(p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where singleton = true and user_id = p_uid)
      or exists (select 1 from public.team_members tm join public.user_profiles up on up.user_id = tm.user_id
                 where tm.user_id = p_uid and up.status = 'approved')
$$;

create or replace function public.is_family_user(p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_profiles up join public.account_players ap on ap.user_id = up.user_id
                 where up.user_id = p_uid and up.status = 'approved' and up.role in ('joueur', 'parent'))
$$;

-- Fiche affichée d'un compte : nom, rôle, staff ou famille, joueur(s) relié(s). Jamais l'adresse e-mail.
create or replace function public.messaging_person(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'user_id', p_uid,
    'name', coalesce(nullif(btrim(up.full_name), ''), case when public.is_staff_user(p_uid) then 'Membre du staff' else 'Compte supprimé' end),
    'role', coalesce(up.role, case when public.is_staff_user(p_uid) then 'entraineur' else '' end),
    'kind', case when public.is_staff_user(p_uid) then 'staff' else 'family' end,
    'players', (select coalesce(jsonb_agg(p.display_name order by p.display_name), '[]')
                from public.account_players ap join public.players p on p.id = ap.player_id where ap.user_id = p_uid))
  from (select 1) one
  left join public.user_profiles up on up.user_id = p_uid
$$;

-- 3. Contacts proposés pour une nouvelle discussion.
create or replace function public.messaging_contacts()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_staff boolean;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  v_staff := public.is_staff_user(v_me);
  if not v_staff and not public.is_family_user(v_me) then raise exception 'forbidden'; end if;
  return (select coalesce(jsonb_agg(public.messaging_person(u.id)), '[]')
          from auth.users u
          where u.id <> v_me and (public.is_staff_user(u.id) or (v_staff and public.is_family_user(u.id))));
end $$;

-- 4. Créer une discussion avec un premier message.
create or replace function public.create_conversation(p_member_ids uuid[], p_title text, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_staff boolean;
  v_member uuid;
  v_id uuid;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  v_staff := public.is_staff_user(v_me);
  if not v_staff and not public.is_family_user(v_me) then raise exception 'forbidden'; end if;
  if coalesce(cardinality(p_member_ids), 0) = 0 then raise exception 'no_member'; end if;
  if cardinality(p_member_ids) > 80 then raise exception 'too_many_members'; end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'invalid_body'; end if;
  foreach v_member in array p_member_ids loop
    if v_member = v_me then continue; end if;
    if not (public.is_staff_user(v_member) or (v_staff and public.is_family_user(v_member))) then
      raise exception 'invalid_member';
    end if;
  end loop;
  insert into public.conversations (title, created_by, last_message_at)
  values (left(btrim(coalesce(p_title, '')), 80), v_me, now()) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, last_read_at)
  select v_id, member, case when member = v_me then now() else '1970-01-01T00:00:00Z'::timestamptz end
  from (select distinct unnest(array_append(p_member_ids, v_me)) as member) s;
  insert into public.messages (conversation_id, sender_id, body) values (v_id, v_me, btrim(p_body));
  return v_id;
end $$;

-- 5. Envoyer un message dans une discussion dont on est membre.
create or replace function public.send_message(p_conversation_id uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if not public.is_staff_user(v_me) and not public.is_family_user(v_me) then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.conversation_members where conversation_id = p_conversation_id and user_id = v_me) then
    raise exception 'not_member';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'invalid_body'; end if;
  insert into public.messages (conversation_id, sender_id, body) values (p_conversation_id, v_me, btrim(p_body));
  update public.conversations set last_message_at = now() where id = p_conversation_id;
  update public.conversation_members set last_read_at = now() where conversation_id = p_conversation_id and user_id = v_me;
end $$;

-- 6. Mes discussions : membres, dernier message et nombre de messages non lus.
create or replace function public.my_conversations()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object('me', v_me, 'conversations', (select coalesce(jsonb_agg(to_jsonb(t) order by t.last_message_at desc), '[]') from (
    select c.id, c.title, c.created_by, c.created_at, c.last_message_at,
           (select coalesce(jsonb_agg(public.messaging_person(m.user_id)), '[]')
              from public.conversation_members m where m.conversation_id = c.id) as members,
           (select jsonb_build_object('body', left(x.body, 140), 'sender_id', x.sender_id, 'created_at', x.created_at)
              from public.messages x where x.conversation_id = c.id order by x.created_at desc limit 1) as last_message,
           (select count(*) from public.messages x
              where x.conversation_id = c.id and x.created_at > me.last_read_at and x.sender_id is distinct from v_me) as unread
    from public.conversations c
    join public.conversation_members me on me.conversation_id = c.id and me.user_id = v_me) t));
end $$;

-- 7. Messages d'une discussion (les 300 derniers) ; l'ouverture marque la discussion comme lue.
create or replace function public.conversation_messages(p_conversation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.conversation_members where conversation_id = p_conversation_id and user_id = v_me) then
    raise exception 'not_member';
  end if;
  update public.conversation_members set last_read_at = now() where conversation_id = p_conversation_id and user_id = v_me;
  return (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]') from (
    select id, sender_id, body, created_at from public.messages
    where conversation_id = p_conversation_id order by created_at desc limit 300) t);
end $$;

-- 8. Droits d'exécution : seules les fonctions de la messagerie sont appelables par les comptes connectés.
revoke all on function public.is_staff_user(uuid) from public, anon, authenticated;
revoke all on function public.is_family_user(uuid) from public, anon, authenticated;
revoke all on function public.messaging_person(uuid) from public, anon, authenticated;
revoke all on function public.messaging_contacts() from public, anon;
revoke all on function public.create_conversation(uuid[], text, text) from public, anon;
revoke all on function public.send_message(uuid, text) from public, anon;
revoke all on function public.my_conversations() from public, anon;
revoke all on function public.conversation_messages(uuid) from public, anon;
grant execute on function public.messaging_contacts() to authenticated;
grant execute on function public.create_conversation(uuid[], text, text) to authenticated;
grant execute on function public.send_message(uuid, text) to authenticated;
grant execute on function public.my_conversations() to authenticated;
grant execute on function public.conversation_messages(uuid) to authenticated;
