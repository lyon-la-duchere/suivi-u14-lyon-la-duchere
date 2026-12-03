# Suivi U14R1 - Lyon-La Duchere

Frontend statique de suivi wellness. Les donnees et les secrets restent dans Supabase; ce depot ne contient que les fichiers d interface.

## Organisation du code

| Fichier | Contenu |
| --- | --- |
| `index.html` | Page d'accueil, connexion, configuration Supabase (clé publique uniquement). |
| `excel.js` | Fabrication du fichier Excel de la sauvegarde complète (sans bibliothèque externe). |
| `calculs.js` | Règles de calcul sans affichage : seuils de couleur, score wellness, charge aiguë/chronique, monotonie, blessures, numéros de téléphone, réponses des questionnaires. |
| `secure-app.js` | Écrans du staff et de l'espace joueurs/parents (utilise `calculs.js`). |
| `sw.js` | Fonctionnement hors ligne et notifications sur le téléphone. |
| `supabase/*.sql` | Scripts de la base, à exécuter dans l'ordre des dates. |
| `supabase/functions/` | Copie des fonctions serveur Supabase (voir le README du dossier). |
| `tests/` | Tests automatiques (données fictives uniquement). |

## Tests automatiques

Après chaque modification, ouvrir `tests/index.html` (en ligne : `…/suivi-u14-lyon-la-duchere/tests/`).
Les deux séries doivent être entièrement vertes avant la mise en ligne :

- **Calculs** (`tests/calculs.html`) : seuils, score wellness, ratio aigu/chronique, monotonie, blessures,
  identifiants par téléphone, phrases des questionnaires…
- **Parcours** (`tests/parcours.html`) : ouvre l'appli sur des données fictives (`tests/maquettes/`, sans
  connexion à Supabase) et vérifie les écrans principaux du staff et d'un joueur.

Une règle de calcul se modifie dans `calculs.js` ; si elle change volontairement, mettre à jour le test correspondant.

## Maintien en activité de Supabase

La tâche GitHub `.github/workflows/garder-supabase-actif.yml` interroge la base tous les 2 jours pour éviter la
mise en pause du projet gratuit (pause après ~7 jours sans activité). Elle se lance aussi à la main depuis
l'onglet « Actions » du dépôt. GitHub désactive les tâches planifiées d'un dépôt resté 60 jours sans
modification : dans ce cas, la réactiver depuis l'onglet « Actions ».

## Sauvegarde

Staff (accès administrateur) → « Mon profil » → « Télécharger la sauvegarde » : un fichier Excel avec une
feuille par tableau. À faire une fois par mois et à conserver en lieu sûr (données personnelles de mineurs).
