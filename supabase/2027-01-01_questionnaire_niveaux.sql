-- Questionnaire wellness (v76) : phrases plus simples, question « Envie de s'entraîner », questions cachées.
-- Aucune réponse déjà enregistrée n'est modifiée. Peut être relancé sans risque.
begin;

-- ——— 1. Textes, phrases des 5 niveaux et ordre ———
update public.questionnaire_questions q
set prompt = v.prompt, help_text = v.help, options = v.options, min_label = v.options ->> 0, max_label = v.options ->> 4, sort_order = v.rang, updated_at = now()
from (values
  ('a2', 1, 'Qualité du sommeil', 'Comment as-tu dormi ?', '["Je n’ai presque pas dormi","J’ai mal dormi, je me suis réveillé plusieurs fois","J’ai dormi moyennement, je suis encore un peu fatigué","J’ai bien dormi","J’ai très bien dormi, je suis bien reposé"]'::jsonb),
  ('a3', 2, 'Niveau d’énergie', 'Quel est ton niveau d’énergie ?', '["Je suis épuisé, je n’ai plus d’énergie","Je suis fatigué","Ça va, j’ai un peu d’énergie","Je suis en forme","J’ai plein d’énergie, je suis à fond"]'::jsonb),
  ('a4', 3, 'Douleurs', 'As-tu mal quelque part ?', '["J’ai très mal, j’ai du mal à bouger","J’ai mal, ça me gêne pour courir","J’ai des courbatures, mais je peux courir","Je sens une petite gêne","Je n’ai mal nulle part"]'::jsonb),
  ('a6', 4, 'Niveau de stress', 'Te sens-tu stressé ?', '["Je suis très stressé, je n’arrive pas à me calmer","Je suis stressé","Je suis un peu stressé","Je suis plutôt calme","Je suis très calme, rien ne me stresse"]'::jsonb),
  ('a1', 5, 'Humeur', 'Comment est ton humeur ?', '["Je suis très énervé ou très triste","Je suis de mauvaise humeur","Ça va, sans plus","Je suis de bonne humeur","Je suis de très bonne humeur"]'::jsonb),
  ('a5', 7, 'Repas du jour', 'As-tu bien mangé aujourd’hui ?', '["Je n’ai presque rien mangé","Je n’ai pas assez mangé","J’ai assez mangé, mais pas très équilibré","J’ai bien mangé","J’ai très bien mangé, de vrais repas complets"]'::jsonb)
) as v(code, rang, prompt, help, options)
where q.id = ('00000000-0000-4000-8000-0000000000' || v.code)::uuid;

-- ——— 2. Nouvelle question « Envie » (affichée à part, hors du score) ———
insert into public.questionnaire_questions (id, prompt, help_text, question_type, required, scale_min, scale_max, min_label, max_label, options, sort_order, active)
values ('00000000-0000-4000-8000-0000000000a7', 'Envie de s’entraîner', 'As-tu envie de t’entraîner ?', 'scale', true, 1, 5, 'Je n’ai pas du tout envie', 'J’ai très envie, j’ai hâte de commencer',
  '["Je n’ai pas du tout envie","Je n’ai pas très envie","J’ai un peu envie","J’ai envie","J’ai très envie, j’ai hâte de commencer"]'::jsonb, 6, true)
on conflict (id) do nothing;

-- Le message libre reste en dernier.
update public.questionnaire_questions set sort_order = 8 where question_type = 'short_text' and active and sort_order < 8;

-- ——— 3. Alerte « wellness rouge » : même score que l'appli quand une question est cachée ———
-- Score calculé sur les questions posées dans la séance, ramené à 100 %. Toutes doivent avoir une réponse.
create or replace function public.due_wellness_alerts()
returns table (response_id uuid, session_id uuid, title text, session_date date, player_name text, score numeric)
language sql stable security definer set search_path = '' as $$
  with weights(question_id, weight) as (
    values ('00000000-0000-4000-8000-0000000000a1', 14), ('00000000-0000-4000-8000-0000000000a2', 19),
           ('00000000-0000-4000-8000-0000000000a3', 20), ('00000000-0000-4000-8000-0000000000a4', 19),
           ('00000000-0000-4000-8000-0000000000a5', 14), ('00000000-0000-4000-8000-0000000000a6', 14)
  ),
  scored as (
    select r.id, r.session_id, s.title, s.session_date, p.display_name,
           sum((r.answers ->> w.question_id)::numeric * w.weight) filter (where (r.answers ->> w.question_id) ~ '^[0-9]+(\.[0-9]+)?$') as total,
           sum(w.weight) filter (where (r.answers ->> w.question_id) ~ '^[0-9]+(\.[0-9]+)?$') as weight,
           sum(w.weight) as asked
    from public.wellness_responses r
    join public.sessions s on s.id = r.session_id
    join public.players p on p.id = r.player_id
    join weights w on s.form_snapshot @> jsonb_build_array(jsonb_build_object('id', w.question_id))
    where r.submitted_at > now() - interval '3 hours'
      and s.session_date >= (now() at time zone 'Europe/Paris')::date
      and not exists (select 1 from public.notification_log n where n.kind = 'wellness' and n.ref_id = r.id)
    group by r.id, r.session_id, s.title, s.session_date, p.display_name
  )
  select id, session_id, title, session_date, display_name, round(total * 100 / weight / 5, 1)
  from scored
  where weight = asked and total * 100 / weight / 5 < 48;
$$;
revoke all on function public.due_wellness_alerts() from public, anon, authenticated;
grant execute on function public.due_wellness_alerts() to service_role;

commit;
