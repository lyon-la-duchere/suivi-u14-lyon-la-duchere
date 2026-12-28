# Fonctions Supabase (Edge Functions)

Copie exacte du code déployé sur le projet Supabase « Wellness U14 - Lyon La Duchère ».
Ce dossier sert de sauvegarde : en cas de problème, le code peut être recollé dans
Supabase → Edge Functions → (fonction) → Code, puis « Deploy ».

| Fonction | Rôle | Appelée par |
| --- | --- | --- |
| `create-session-links` | Crée une séance (questions figées, présences initiales, lien joueurs). Réservée aux administrateurs. | Staff, bouton « Nouvelle séance » |
| `get-questionnaire` | Renvoie les questions d'une séance à partir du lien partagé. | Lien de séance envoyé aux joueurs |
| `submit-wellness` | Enregistre une réponse wellness ou charge envoyée par le lien partagé. | Lien de séance envoyé aux joueurs |
| `push` | Notifications sur le téléphone : clé publique, nouvelle séance, convocation, message, rappels 1 h avant, rappel RPE, alerte staff « wellness rouge », relance d'un questionnaire demandée par le staff (tâche planifiée toutes les 10 min). Déployée sans vérification du JWT. | Appli + tâche planifiée `rappels-seances` |
| `backup` | Sauvegarde automatique JSON de toutes les tables dans le stockage « sauvegardes » (8 gardées). Déployée sans vérification du JWT. | Tâche planifiée `sauvegarde-hebdo` (dimanche 3 h UTC) + bouton « Faire une sauvegarde maintenant » (administrateurs) |
| `admin-set-password` | Définit un nouveau mot de passe pour un compte (staff uniquement). | Staff, page Comptes |
| `wellness-app` | Ancien hébergement de l'appli (avant GitHub Pages), retiré le 28/12/2026 : répond seulement « 410 ». | — |

Secrets utilisés (Supabase → Edge Functions → Secrets) : `APP_PUBLIC_URL` (adresse de l'appli).
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS` et `SUPABASE_SECRET_KEYS` sont fournis automatiquement par Supabase.

Après toute modification d'une fonction dans Supabase, recopier ici son nouveau code.
