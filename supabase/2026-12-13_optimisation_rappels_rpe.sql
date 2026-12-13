-- 2026-12-13 · Optimisation de la base (contrôle Supabase) + rappel RPE après la séance.
-- À exécuter une fois dans l'éditeur SQL de Supabase. Ne supprime aucune donnée.

-- ═══ 1. Index sur les liens entre tables (recherches plus rapides) ═══
create index if not exists account_players_player_id_idx on public.account_players (player_id);
create index if not exists conversations_created_by_idx on public.conversations (created_by);
create index if not exists match_availability_player_id_idx on public.match_availability (player_id);
create index if not exists match_availability_updated_by_idx on public.match_availability (updated_by);
create index if not exists match_convocations_player_id_idx on public.match_convocations (player_id);
create index if not exists messages_sender_id_idx on public.messages (sender_id);
create index if not exists notification_log_user_id_idx on public.notification_log (user_id);
create index if not exists session_attendance_player_id_idx on public.session_attendance (player_id);
create index if not exists session_invites_player_id_idx on public.session_invites (player_id);
create index if not exists team_documents_created_by_idx on public.team_documents (created_by);
create index if not exists wellness_responses_player_id_idx on public.wellness_responses (player_id);
create index if not exists workload_responses_player_id_idx on public.workload_responses (player_id);

-- ═══ 2. Règles d'accès : l'identité du compte est lue une fois par requête, plus à chaque ligne ═══
-- (mêmes règles qu'avant, seule l'écriture change : auth.uid() → (select auth.uid())).
alter policy "Chacun lit son profil" on public.user_profiles
  using ((user_id = (select auth.uid())) or public.is_app_admin());
alter policy "Chacun crée son profil" on public.user_profiles
  with check ((user_id = (select auth.uid())) and ((status = 'pending') or public.is_app_admin()));
alter policy "Chacun modifie son profil" on public.user_profiles
  using ((user_id = (select auth.uid())) and public.is_app_admin())
  with check ((user_id = (select auth.uid())) and public.is_app_admin());
alter policy "Liaisons visibles" on public.account_players
  using ((user_id = (select auth.uid())) or public.is_app_admin());
alter policy "Membres visibles" on public.team_members
  using ((user_id = (select auth.uid())) or public.is_app_admin());
alter policy "Chacun gère ses appareils" on public.push_subscriptions
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ═══ 3. Fonctions internes (déclencheurs) : plus appelables directement depuis l'appli ═══
-- Les déclencheurs continuent de fonctionner (ils ne dépendent pas de ce droit).
revoke execute on function public.trg_log_injury_change() from public, anon, authenticated;
revoke execute on function public.trg_log_photo_change() from public, anon, authenticated;
revoke execute on function public.trg_log_player_change() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- ═══ 4. Rappel RPE : 30 min après la fin de la séance ═══
-- Joueurs présents (ou pas encore pointés) qui n'ont pas rempli la charge ; une seule fois par séance et par compte.
-- Fenêtre : de 30 min à 6 h après la fin (pas de rappel tardif). Séances sans heure de fin connue : pas de rappel.
create or replace function public.due_workload_reminders()
returns table(session_id uuid, user_id uuid, title text, ends_at timestamptz, player_name text)
language sql
stable
security definer
set search_path to ''
as $$
  select s.id, ap.user_id, s.title, b.ends_at, p.display_name
  from public.sessions s
  cross join lateral public.session_bounds(s) b
  join public.session_attendance a on a.session_id = s.id
  join public.players p on p.id = a.player_id and p.active
  join public.account_players ap on ap.player_id = a.player_id
  join public.user_profiles up on up.user_id = ap.user_id and up.status = 'approved'
  where s.status = 'open'
    and (s.end_time is not null or (s.start_time is not null and s.duration_minutes is not null))
    and b.ends_at + interval '30 minutes' <= now()
    and b.ends_at > now() - interval '6 hours'
    and (a.status = 'present'
         or (a.source = 'initial' and a.status not in ('absent', 'not_called', 'injured', 'called_u15', 'called_u15r1')))
    and not exists (select 1 from public.workload_responses w where w.session_id = s.id and w.player_id = a.player_id)
    and not exists (select 1 from public.notification_log l where l.kind = 'rpe' and l.ref_id = s.id and l.user_id = ap.user_id)
$$;
revoke execute on function public.due_workload_reminders() from public, anon, authenticated;
grant execute on function public.due_workload_reminders() to service_role;
