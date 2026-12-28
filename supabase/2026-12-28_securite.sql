-- Sécurité : fermeture automatique des séances passées et plafond du journal des erreurs.

-- ——— 1. Séances fermées 2 jours après leur date ———
-- Une séance ouverte laisse son lien actif (prénoms visibles, réponses possibles sans compte).
-- Les réponses déjà données ne changent pas ; les joueurs ont 24 h après la séance pour le RPE.
create or replace function public.close_past_sessions()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  update public.sessions set status = 'closed'
  where status = 'open' and session_date < (now() at time zone 'Europe/Paris')::date - 2;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.close_past_sessions() from public, anon, authenticated;

select cron.unschedule('fermeture-seances') where exists (select 1 from cron.job where jobname = 'fermeture-seances');
select cron.schedule('fermeture-seances', '15 2 * * *', 'select public.close_past_sessions()');
select public.close_past_sessions();

-- ——— 2. Journal des erreurs : 60 lignes par heure et 300 par jour au plus, tous appareils confondus ———
-- Au-delà, l'envoi est ignoré sans message. Date et compte sont fixés par le serveur, jamais par le téléphone.
create or replace function public.limit_client_errors()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  new.user_id := auth.uid();
  if (select count(*) from public.client_errors where created_at > now() - interval '1 hour') >= 60
     or (select count(*) from public.client_errors where created_at > now() - interval '1 day') >= 300 then
    return null;
  end if;
  return new;
end;
$$;
revoke all on function public.limit_client_errors() from public, anon, authenticated;
drop trigger if exists client_errors_limit on public.client_errors;
create trigger client_errors_limit before insert on public.client_errors
  for each row execute function public.limit_client_errors();
