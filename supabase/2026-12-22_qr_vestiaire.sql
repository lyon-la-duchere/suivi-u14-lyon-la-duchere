-- Affiche permanente du vestiaire : un seul QR code, qui ouvre le questionnaire de la séance du jour.
-- Le code est rangé dans app_settings (clé « qr_vestiaire »), créé et renouvelé par un administrateur depuis l'appli.
-- Appelable sans compte (c'est le but) : la fonction ne renvoie ni nom ni réponse, seulement le lien de la séance
-- ouverte aujourd'hui, et seulement si le code est le bon. Relançable sans risque.
create or replace function public.vestiaire_session(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'Europe/Paris';
  v_session record;
begin
  if p_code is null or p_code !~ '^[a-f0-9]{32}$' or not exists (
    select 1 from public.app_settings where key = 'qr_vestiaire' and value->>'code' = p_code
  ) then return jsonb_build_object('invalid', true); end if;
  -- Deux séances le même jour : la dernière qui commence dans moins de 90 minutes ou a déjà commencé, sinon la première.
  select s.shared_token, s.start_time, s.end_time into v_session
  from public.sessions s
  where s.session_date = v_now::date and s.status = 'open' and s.shared_token is not null
  order by (s.session_date + coalesce(s.start_time, time '00:00') - interval '90 minutes' <= v_now) desc,
    case when s.session_date + coalesce(s.start_time, time '00:00') - interval '90 minutes' <= v_now then s.start_time end desc nulls last,
    s.start_time asc nulls last
  limit 1;
  if v_session.shared_token is null then return jsonb_build_object('token', null); end if;
  return jsonb_build_object('token', v_session.shared_token, 'start', to_char(v_session.start_time, 'HH24:MI'), 'end', to_char(v_session.end_time, 'HH24:MI'));
end $$;

revoke all on function public.vestiaire_session(text) from public;
grant execute on function public.vestiaire_session(text) to anon, authenticated;
