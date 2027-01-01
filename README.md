readme: pas de phrase
# Suivi U14R1 - Lyon-La Duchere

Frontend statique de suivi wellness. Les donnees et les secrets restent dans Supabase; ce depot ne contient que les fichiers d interface.

## Organisation du code

| Fichier | Contenu |
| --- | --- |
| `index.html` | Page de départ : styles de base et chargement des scripts (la clé publique Supabase est dans `base.js`). |
| `demarrage.js`, `base.js`, `maj.js` | Scripts de la page (journal des erreurs, connexion, mises à jour). Aucun script dans `index.html` : la règle Content-Security-Policy les refuse. |
| `confidentialite.html` | Confidentialité et mentions légales. À mettre à jour dès qu'une donnée, un accès ou une durée change. |
| `guide.html` | Guide de démarrage pour les joueurs et les parents (lien à copier dans Mon profil → Comptes). |
| `excel.js` | Fabrication du fichier Excel de la sauvegarde complète (sans bibliothèque externe). |
| `calculs.js` | Règles de calcul sans affichage : seuils de couleur, score wellness, charge aiguë/chronique, monotonie, blessures, numéros de téléphone, réponses des questionnaires. |
| `secure-app.js` | Connexion, questionnaires, espace joueurs/parents et fonctions communes (utilise `calculs.js`). |
| `staff.js` | Écrans du staff. Téléchargé seulement après la connexion d'un compte staff (`loadStaff`) ; partage les noms de `secure-app.js` : ne jamais déclarer deux fois le même. |
| `planif.js` | Planification et Composition. Téléchargé seulement par le staff (`loadPlanif`) ; `app` lui donne l'état commun. |
| `bilans.js` | Page « Bilans » : semaine de l’équipe, bilan d’un joueur (fin de saison, mois, période) et bilan simple des familles. Téléchargé à la demande (`loadTool`). |
| `corps.js` | Schémas agrandis du corps pour le formulaire de blessure. Téléchargé à la demande. |
| `corps3d.js` | Corps en 3D à faire tourner (questionnaires, blessures, fiche joueur) et schémas agrandis de chaque zone. Les dessins à plat restent en secours (bouton « À plat », appareil sans 3D, impression). |
| `corps3d-modele.js` | Corps, zones et muscles, fabriqués : ouvrir `tests/modele3d.html` et copier la page (fichiers de base à remettre dans `tests/makehuman/`, voir le début de `tests/modele3d.js`). Corps de base : [MakeHuman](https://github.com/makehumancommunity/makehuman), libre de droits (CC0). Rangé par `tests/modele3d-ranger.js` pour peser peu ; téléchargé à la première silhouette ouverte, puis gardé d’une version à l’autre (cache `BODY` de sw.js, numéro à changer si ce fichier change). |
| `qr.js` | Générateur de QR codes (questionnaire de séance, affiche du vestiaire). Téléchargé à la première ouverture d'un QR code. |
| `tactique.js` | Planche tactique (schémas) et dessin des compositions. Chargé à la demande par `secure-app.js` (`loadTool`). |
| `fiche.js` | Export de la fiche de séance en PDF et en Excel, sans bibliothèque externe. Chargé à la demande. |
| `assets/clubs/` | Logos des clubs adverses (`CLUB_FILES` dans `secure-app.js` relie les noms aux fichiers). Un logo ajouté en touchant celui du club sur une feuille de match est rangé dans `app_settings` (`logo_…`) et passe avant. |
| `sw.js` | Fonctionnement hors ligne et notifications sur le téléphone. |
| `supabase/*.sql` | Scripts de la base, à exécuter dans l'ordre des dates. |
| `supabase/functions/` | Copie des fonctions serveur Supabase (voir le README du dossier). |
| `tests/` | Tests automatiques (données fictives uniquement). |

## Tests automatiques

Après chaque modification, ouvrir `tests/index.html` (en ligne : `…/suivi-u14-lyon-la-duchere/tests/`).
Les deux séries doivent être entièrement vertes avant la mise en ligne :

- **Calculs** (`tests/calculs.html`) : seuils, score wellness, ratio aigu/chronique, monotonie, blessures,
  identifiants par téléphone, phrases des questionnaires…
- **Parcours** (`tests/parcours.html`) : (`?partie=Staff1`, `Staff2`, `Joueur` ou `Lien` : une partie seulement, à lancer en parallèle) ouvre l'appli sur des données fictives (`tests/maquettes/`, sans
  connexion à Supabase) et vérifie les écrans principaux du staff et d'un joueur.

Ces tests se lancent aussi tout seuls à chaque envoi sur GitHub (`.github/workflows/tests.yml`, script `tests/lancer.mjs`) :
résultat dans l’onglet « Actions », e-mail en cas d’échec. Les pages sont publiées même si un test échoue.

Une règle de calcul se modifie dans `calculs.js` ; si elle change volontairement, mettre à jour le test correspondant.

## Maintien en activité de Supabase

La tâche GitHub `.github/workflows/garder-supabase-actif.yml` interroge la base tous les 2 jours pour éviter la
mise en pause du projet gratuit (pause après ~7 jours sans activité). Elle se lance aussi à la main depuis
l'onglet « Actions » du dépôt. GitHub désactive les tâches planifiées d'un dépôt resté 60 jours sans
modification : dans ce cas, la réactiver depuis l'onglet « Actions ».

## Sauvegarde

Staff (accès administrateur) → « Mon profil » → « Télécharger la sauvegarde » : un fichier Excel avec une
feuille par tableau. À faire une fois par mois et à conserver en lieu sûr (données personnelles de mineurs).

Sauvegarde automatique (script `supabase/2026-12-18_fiabilite_sauvegardes_alertes.sql`, fonction `backup`) : chaque dimanche à 3 h (UTC), toutes les tables de l'équipe sont copiées dans un fichier JSON du stockage privé « sauvegardes » (lisible des seuls administrateurs) ; les 8 plus récentes sont gardées. Liste, téléchargement et « Faire une sauvegarde maintenant » dans « Mon profil ».

## Saisons

Script `supabase/2026-12-05_saisons_croissance.sql`. Rien n'est supprimé au changement de saison : l'appli n'affiche que les dates de la saison choisie (compteurs à zéro). Passage à la saison suivante depuis « Mon profil » (administrateurs) : la saison en cours est clôturée, les joueurs décochés sont archivés. Les saisons passées se consultent en lecture seule (choix en haut de chaque page). Les mesures (taille, poids, tests) ne sont pas filtrées : elles servent au suivi de croissance sur plusieurs saisons.

## Croissance et maturation

Date de naissance (fiche joueur, visible du staff uniquement) + taille, taille assise et poids mesurés le même jour → position par rapport au pic de croissance (équation de Mirwald, garçons, ± 6 mois) ; vitesse de croissance entre deux tailles à 3–15 mois d'écart (≥ 7 cm/an = pleine poussée). Les joueurs en période sensible apparaissent dans « Joueurs à surveiller ». Page Charge : encadré « Croissance × charge » (joueurs autour du pic ou en pleine poussée, « Charge à réduire » si charge 7 j en zone orange / rouge ou ratio aigu / chronique en vigilance / risque). Fiche joueur : courbe de taille avec la vitesse entre deux mesures (vert < 5, orange 5–7, rouge ≥ 7 cm/an). Sur la fiche joueur (staff), le pic de croissance est en haut de l'onglet Morpho. Dans l'Effectif, le tableau regroupe les joueurs « Avant le pic » (bleu) et « Après le pic » (vert), puis « Non calculé », avec une frise de −3 à +3 ans autour du pic.

## Rester connecté

À la connexion, la case « Rester connecté sur cet appareil » est cochée par défaut : l'appli rouvre directement le compte sans redemander e-mail et mot de passe (jusqu'à « Déconnexion »). Décochée, la connexion s'arrête à la fermeture de l'appli ou du navigateur. Si les données ne se chargent pas à l'ouverture (réseau faible), le compte reste connecté : écran « Chargement impossible » avec « Réessayer » ou « Changer de compte ».

## Chargement et rappels

- **Logo** : `logo.svg` (logo du club) est stocké dans l'appli et gardé hors ligne.
- **Chargement** : à l'ouverture, l'appli lit d'abord la liste des saisons, puis charge toutes les données en même temps, limitées à la saison affichée (séances, réponses, présences, matchs, convocations, disponibilités). Une saison passée n'est chargée que lorsqu'on la choisit dans « Voir la saison ».
- **Questionnaire sans compte** : lien ou QR code d'une séance (`?token=s-…&h=1830-2000`) ; prénom, wellness avant en liste qui se replie (`foldQuestions` dans `secure-app.js`, aussi dans l'espace joueur et l'aperçu du staff) et RPE à partir des 10 dernières minutes. `?token=v-…` : affiche permanente du vestiaire, après `supabase/2026-12-22_qr_vestiaire.sql` (sans ce script, l'option est masquée).
- **Séances du mois** (Séances, ou Planification > Semaines types) : crée les entraînements d'un mois à partir des semaines types ; les familles ne sont relancées que pour les 7 prochains jours.
- **Rappels automatiques** (fonction `push`, tâche planifiée toutes les 10 min) : 1 h avant la séance, rappel présence / wellness à ceux qui n'ont pas répondu ; 30 min après la fin, rappel RPE à ceux qui étaient présents et n'ont pas rempli la charge (fenêtre de 6 h, une seule fois). Script `supabase/2026-12-13_optimisation_rappels_rpe.sql` (fonction `due_workload_reminders`, index et règles d'accès optimisés).
- **Alerte staff « wellness rouge »** (même tâche planifiée, fonction SQL `due_wellness_alerts`) : quand un joueur répond au wellness avec un score sous 48 % (zone rouge) pour une séance du jour ou à venir, le staff reçoit une notification (une seule fois par réponse, dans les 10 min).
- **Ouverture instantanée** (`sw.js`) : l'appli s'affiche depuis la version installée sur le téléphone (cache d'abord). Une nouvelle version (changement de `CACHE`) se télécharge en arrière-plan, puis le bandeau « Nouvelle version disponible » propose de la charger ; sinon elle s'applique à la prochaine ouverture complète. En local (localhost), pas de cache.
- **Bibliothèque Supabase** : `vendor/supabase-2.120.1.min.js`, version figée servie par le site (plus de dépendance au CDN jsdelivr). Pour la mettre à jour : télécharger la nouvelle version, changer le nom dans `index.html` et `sw.js`.
- **Journal des erreurs** : les plantages de l'appli (staff, joueurs, parents) sont enregistrés dans la table `client_errors` (5 au plus par ouverture, sans données saisies, gardés 60 jours) et visibles dans « Mon profil » (administrateurs).

## Présences sans réseau

Une présence pointée sans connexion est gardée sur le téléphone (identifiants uniquement) et envoyée au retour du réseau. Pour ouvrir l'appli sans réseau, il faut l'avoir ouverte une fois avec réseau sur ce téléphone (compte administrateur) : une copie réduite des séances récentes y est gardée et effacée à la déconnexion.

## Temps de jeu

Les joueurs et les parents ne voient pas le temps de jeu : le serveur ne leur envoie que « a joué / n'a pas joué » ; pas de minutes sur la fiche, la feuille de match (ni entrées / sorties) ou le bilan mensuel.

Page « Temps de jeu » (staff), de haut en bas :

- **Un seul graphique**, avec un menu « Matchs pris en compte » : total (U14R1 + U15D2 + U15R1 + amicaux), U14R1 seulement, U14R1 + U15D2 + U15R1, U15D2 seulement ou U15R1 seulement. Deux lignes en pointillés : la moyenne de l'effectif et la moitié du temps possible en U14R1 + amicaux (matchs U14R1 et amicaux joués × durée ÷ 2, ex. 10 matchs = 800 min → 400 min), la même quel que soit le choix. Pas d'encadré de moyenne. Joueurs en manque : sous 85 % de la ligne orange. Même règle (temps de jeu total de la saison sous 85 % de la ligne orange) pour l'aide à la convocation et le bilan de la semaine.
- **Minutes jouées** : joueurs classés du plus grand au plus petit temps total (barre, matchs joués, moyenne par match), puis une colonne par équipe (minutes et nombre de matchs, « — » si aucun match) et une ligne « Moyenne de l'effectif ».
- **Équité du temps de jeu**, tout en bas.

Fiche joueur (staff), onglet Stats, section « Statistiques de match » : case « % du temps possible » = minutes totales du joueur ÷ temps possible en U14R1 + amicaux (matchs U14R1 et amicaux joués × durée ; ex. 400 min sur 800 min = 50 %). Case « % du temps possible · championnat » = minutes U14R1 + U15D2 + U15R1 ÷ temps possible des seuls matchs U14R1 joués.

## Tests physiques

Script `supabase/2026-12-09_tests_physiques.sql`. Onglet « Tests » (staff) :

- **Résultats** par catégorie (endurance, vitesse, agilité, force haut et bas, FMS, plis cutanés), moyenne de l'effectif et classement par test. VMA et VMI déjà saisies dans les mesures sont reprises.
- **Saisie collective** d'un jour de tests ; chaque mesure est datée et s'ajoute à l'historique.
- **Import** d'un export MySprint, MyJump ou de tout fichier CSV / Excel (.xlsx) : colonnes reconnues automatiquement, à vérifier ; joueurs retrouvés par leur nom (prénom seul accepté s'il est unique) ; meilleur essai du jour gardé.
- **Gérer les tests** : masquer un test non fait cette saison, ajouter un test.

Fiche joueur : historique de chaque test, évaluation FMS (score /21, asymétries, tests d'exclusion), plis cutanés (masse grasse estimée par l'équation de Slaughter selon la maturation), toile d'araignée (joueur comparé à l'effectif, vue globale ou par catégorie) et statistiques vidéo. Rien de tout cela n'est visible des joueurs et des parents.

## Statistiques vidéo, blessures, liste de joueurs

- Feuille de match → « Statistiques vidéo » : import de l'export joueurs Veo / Eyeball ; totaux, moyennes et taux de réussite dans la fiche du joueur, encaissés et clean sheets pour un gardien.
- Blessures : gravité et mécanisme (contact, sans contact, surutilisation) ; bilan « Suivi traumatologique » de la saison dans l'Effectif.
- Effectif → « Importer une liste » : une ligne par joueur (Nom Prénom ; Poste ; N° ; date de naissance).
- Charge : la colonne « Fitness » (charge aiguë − contrainte) complète monotonie et contrainte.

## Fiche joueur détaillée (staff)

Le numéro de maillot n'est plus affiché ni demandé (pas de numéro fixe) ; la colonne `shirt_number` reste en base.
Script `supabase/2026-12-10_fiche_detaillee.sql`. La fiche joueur du staff commence par un en-tête (photo de profil, nom, date de naissance et âge, pied fort, poste) puis est rangée en onglets, Morpho et Stats en premier :

- **Forme** : dernier questionnaire item par item (avec la note au staff), évolution de chaque item, courbe wellness, charge de la semaine (aiguë, chronique, ratio A/C, monotonie, contrainte, fitness) et ratio A/C semaine par semaine.
- **Profil** : identité, pied fort, poste secondaire, club précédent, pratique depuis, poids de forme, antécédents, objectifs, observations du staff.
- **Morpho** : mesures, graphiques, plis cutanés. **Tests** : tests physiques et FMS. **Stats** : titularisation, actions décisives, minutes par compétition, matchs, vidéo.
- **Présences** : présences, détail par statut, disponibilité et taux mois par mois. **Toile**, **Blessures**, **Historique** des séances.
- **🖨 Fiche complète** : toutes les parties à la suite, à imprimer ou enregistrer en PDF.

L'espace joueurs et parents ne change pas : le profil détaillé n'y est jamais envoyé.

### Photo de profil et bilan sur une période au choix

- Script `supabase/2026-12-10_photos.sql`. Bouton 📷 sur la photo de la fiche : l'image est recadrée et allégée (320 × 400, ~20 Ko) avant l'envoi. Visible du staff uniquement, jamais envoyée à l'espace joueurs/parents.
- « 📄 Bilan » : voir « Bilans, douleurs et croissance (v66) » plus bas.

## Lisibilité

- Menu : les écrans du quotidien (Accueil, Effectif, Séances, Matchs, Temps de jeu, Présences, Charge, Wellness, Tests, Messagerie) ; les réglages (Espace joueurs, Documents, Questionnaires) sont dans « Plus ».
- Les explications (méthodes de calcul, légendes, mode d'emploi) sont repliées derrière « ⓘ Explications ».
- Bandeau de saison réduit à un sélecteur quand la saison en cours est affichée (il reste visible et explicite pour une saison archivée).
- Fiche joueur : wellness et charge en grand, bouton « Retour » discret, compteurs de réponses retirés.

## Fiche des joueurs et parents, temps de jeu

- Script `supabase/2026-12-10_espace_joueurs_fiche.sql` (fonction `player_portal_extra`). « Ma fiche » a le même format que la fiche staff (en-tête photo, naissance, pied fort ; onglets Morpho, Stats, Forme, Profil, Tests, Présences, Blessures, Historique), sans temps de jeu, sans toile (elle compare aux autres joueurs), sans moyenne de l'équipe, sans antécédents, objectifs ni observations du staff, et sans les notes des blessures.
- Feuille de match : un titulaire passé remplaçant perd son entrée à la 0e minute (il gardait le match entier) ; des minutes saisies à la main font foi et ne sont plus recalculées à la modification suivante. Script `supabase/2026-12-10_correction_temps_de_jeu.sql` pour les lignes déjà concernées (minutes conservées).
- Graphiques du temps de jeu : moyenne de l'effectif affichée en haut de chaque graphique et des deux côtés de la ligne pointillée.
- Moyenne des graphiques du temps de jeu exprimée aussi par rapport au temps de jeu total possible (durée cumulée des matchs joués des équipes du graphique) : ex. « 160 min · 50 % sur 320 min possibles ».
- Script `supabase/2026-12-10_espace_joueurs_modif.sql` : dans « Ma fiche », joueurs et parents peuvent ajouter, changer ou supprimer la photo, modifier date de naissance, poste, pied fort, poste secondaire, club précédent et année de début (pas le nom), et déclarer une blessure. Fonctions `portal_*` limitées aux joueurs reliés au compte ; une blessure déclarée par la famille est marquée « Déclarée par le joueur / un parent » et seule la famille qui l'a déclarée (ou le staff) peut la modifier ou la supprimer.
- Téléphone : plus aucune page ne déborde à droite ; liste des matchs en cartes (date, équipe, adversaire, score, résultat) ; bilan d'équipe (domicile/extérieur, mois par mois) tenant dans l'écran ; « Plus large victoire » sur deux lignes ; petits boutons, jours du calendrier et étiquettes du terrain agrandis ; menu de l'espace joueurs sur deux lignes (plus d'onglet caché).

## Outils du staff (décembre 2026)
- **Téléphone** : menu en bas (les 6 rubriques) pour le staff, et menu en bas de l'espace joueurs. Icônes au trait, sans couleur (fonction `icon()` dans `secure-app.js`).
- **Recherche rapide** (loupe en haut) : taper quelques lettres ouvre la fiche du joueur.
- **Aide à la convocation** : sous chaque nom, temps de jeu de la saison, part du temps possible, « en manque » (sous 85 % de la moyenne) et les 3 derniers matchs.
- **Bilan de la semaine** (bouton de l'accueil) : séances, présences, charge, wellness, blessés, joueurs en manque de temps de jeu ; imprimable.
- **Charge prévue** à la création d'une séance : durée × intensité prévue ajoutée à la charge réelle ; alerte si un joueur sort de la zone conseillée (ratio > 1,3 ou plus de 2300 UA sur 7 jours).
- **Accueil** : « Prochaine séance » tant que la séance n'a pas commencé, « Dernière séance » ensuite.
- **Modifications des familles** (script `supabase/2026-12-11_historique_familles.sql`) : table `player_change_log` remplie par déclencheurs, lecture staff. Badge « Modifié par la famille » sur la fiche, historique dans l'onglet Profil (pas de carte sur le tableau de bord). Une blessure déclarée par une famille envoie une notification au staff (fonction `push`, type `injury`).
- **Erreurs** : tout échec inattendu affiche « rien n'a été enregistré » au lieu d'échouer en silence. Les tests de parcours vérifient aussi la mise en page à 375 px.

- **Motif d'absence et relance** (script `supabase/2026-12-24_motif_absence_relance.sql`) : après « Absent », le joueur peut donner un motif (facultatif), vu par le staff dans la séance, Présences et la fiche. « Relancer par notification » dans Relances : envoi aux seuls joueurs sans réponse au questionnaire ouvert (fonction `push`, type `relance`, 30 min entre deux envois).
- **Présentation** (`bureau.css`, `telephone.css`, `bureau.js`, `SuiviBureau` dans `secure-app.js`) : décor de stade, menu flottant, recherche rapide (Ctrl K), ambiances de couleurs (`suivi-ambiance` ; « Nuit » = mode sombre), accueil `renderBureauHome`. Sur téléphone (700 px et moins), `telephone.css` l’adapte : menu en bas, fenêtres qui montent du bas, un seul graphique de mesures sur la fiche. Les liens de questionnaire (`?token=`) gardent la présentation simple.
- **Mode sombre** (`SuiviDark`, début de `secure-app.js`) : les couleurs sombres sont calculées à partir des styles clairs, selon leur rôle (fond < cartes < fenêtres) ; impressions toujours en clair. Contrôle : `tests/parcours.html?partie=Staff1&contraste=1`, puis `lowContrast` dans la console.
- **Demandes des familles** (script `supabase/2026-12-28_effacer_joueur.sql`, fonction `admin_delete_player`) : dans « Modifier la fiche », « Exporter ses données » (Excel, toutes saisons, photo à part) et « Effacer ce joueur » (administrateurs, nom à recopier).
- **Envoi du questionnaire** : 3 essais automatiques si le réseau ou le serveur ne répond pas (`withRetry`) ; une réponse renvoyée à l'identique est confirmée, pas refusée.
- **Sécurité** (script `supabase/2026-12-28_securite.sql`) : séances fermées 2 jours après leur date (tâche `fermeture-seances`, chaque nuit) ; journal des erreurs limité à 60 lignes par heure et 300 par jour.
- **Voir l'espace d'un compte** (script `supabase/2026-12-24_voir_comme.sql`) : page Comptes, « Voir son espace » (administrateurs). Le serveur renvoie ce que ce compte reçoit ; lecture seule, messages privés non affichés, aucun mot de passe utilisé.
- **Espace joueurs** : messagerie en haut à côté du profil, « Mes progrès » (tests comparés à ses propres résultats, `ownProgress`), une phrase après chaque questionnaire (`wellnessAdvice`, `effortAdvice`).

## Suivi du groupe (décembre 2026, suite)
- **Tendances sommeil et douleurs** : dans « Joueurs à surveiller », alerte quand l'item baisse sur les 3 dernières réponses, ou reste à 2 sur 5 ou moins 3 fois de suite (14 derniers jours). Calcul `itemTrend` dans `calculs.js`.
- **Tests physiques comparés** : en haut de l'onglet Tests de la fiche, tableau de tous les tests avec dernière valeur, rang dans le groupe (staff seulement) et progression depuis le début de la saison active (`rankAmong`, `seasonProgress`).
- **Saisie rapide** sur la page d'une séance : « Présences rapides » (« Convocations rapides » pour un match) pour tout le groupe, avec « Tous présents » ; « RPE rapide » pour les joueurs attendus sans réponse (minutes demandées pour un match). Hors réseau, les présences sont gardées sur le téléphone.
- **Affichage** (Mon profil, « Affichage sur cet appareil ») : thème clair, sombre ou comme le téléphone, et texte normal ou grand. Réglage enregistré sur l'appareil (`localStorage`, clé `suivi-affichage`).
- **Maquette interactive** : `tests/maquettes/apercu.html` affiche la maquette staff en vue téléphone et ordinateur.
- **Affichage simplifié** : Matchs sur téléphone en 2 lignes avec barre et étiquette de couleur par équipe. Section « Équité du temps de jeu » retirée. Charge et Wellness : « Suivi séance par séance » limité aux 3 dernières séances avec « Voir plus ». Présences rapides : vrais boutons (plus de saut d'affichage sur iPhone).
- **Groupes de course** (Planification › Groupes de course, ancien onglet « Programmation ») : travail de puissance aérobie repris du fichier « Organisation - Travail Puissance Aérobie ». Fractionné navette 30"/30", 15"/15" et pyramide (50"-10" à 10"-50"). Distance = VMI ÷ 3,6 × durée × % de travail, moins 10 % pour les demi-tours, divisée par 2 (ou 3 pour les efforts de 30" et plus de la pyramide). Groupes automatiques (fonction `vmiGroups`) : au plus 2 km/h d’écart de VMI dans un groupe, le moins de groupes possible, tailles équilibrées ; chaque groupe court la distance de son meilleur joueur (VMI la plus haute, à ± 1 m). Joueurs décochables, impression, réglages gardés sur l'appareil. Les pages Documents et Tests restent dans le code mais ne sont plus dans les menus.
- **Planification** (menu) : espace dédié en plein écran, blanc ou noir selon le thème de l’appli. À gauche, modèles à glisser (séances, matchs, réunions, rendez-vous, cycles) ; à droite, calendrier mois / semaine / jour / agenda / saison, avec recherche et filtre. Glisser un modèle ouvre la création à la date et à l'heure visées ; glisser un événement le déplace (pas de 15 min, bouton « Annuler »), avec confirmation pour un match, une séance passée ou une séance qui a déjà des réponses. Sur téléphone : appui long pour glisser, ou bouton « Déplacer ». Séances et matchs restent dans leurs tables. Réunions, rendez-vous, cycles et modèles sont réservés au staff et rangés dans `app_settings`, une ligne par élément (`plan_evt_…`, `plan_cyc_…`, `plan_tpl_…`) : pas de script SQL à exécuter. Déplacer une séance n'envoie pas de notification aux joueurs.
- **Planification · préparation physique** : *Programmation annuelle* (blocs par qualité, vacances, tests, charge visée / prévue / réelle, alertes), *Semaines types* (placées par rapport au match, appliquées à tout un bloc), *Exercices* (bibliothèque et contenu des séances, dose d’après un test, fiche terrain à imprimer), *Tests et mesures* (journée programmée, saisie collective, évolution ; écrit dans `player_tests` et `player_measurements`), *Joueurs* (adaptation proposée puis décidée par le staff, étapes de retour de blessure). Une séance « prévue » reste invisible des joueurs jusqu’à « Publier », qui crée la vraie séance sans envoyer de notification. Données staff dans `app_settings` : `plan_cyc_`, `plan_wk_`, `plan_exo_`, `plan_bt_`, `plan_mrk_`, `plan_s_`, `plan_r_`, `plan_adapt`, et `plan_evt_` avec `kind: draft`.
- **Planification · ateliers du club** : les ateliers des séances U14R1 sont dans `CLUB_EXOS` (secure-app.js), leurs schémas dans `assets/exos`. Le contenu d’une séance se remplit dans une fiche au format Excel du club (`ficheHead`, `ficheBlock`), avec reprise des fiches n° 3 à 44 (`CLUB_SESSIONS`). Images importées : lignes `plan_img_`, chargées à la demande. Couleurs choisies : lignes `plan_c_`. Une séance peut contenir des tests et mesures (« + Tests ») : relevé sur la fiche terrain, saisie du groupe à la date de la séance dans *Tests et mesures*.
- **Planification · mise en forme et exports** : dans la fiche, gras, italique, souligné, taille et couleur s’appliquent aux mots sélectionnés, ou à toute la case sans sélection. Le texte reste du texte simple ; la mise en forme est à côté, dans `fmt` (`[[longueur, { b, i, u, s, c }], …]`). « PDF » et « Excel » créent la fiche au format du club, schémas compris ; les adaptations individuelles n’y figurent pas.
- **Planche tactique** : bouton « Schéma » d’un exercice, puis « Dessiner ». Le dessin est enregistré en image et en objets (`board` dans la ligne `plan_img_`), donc modifiable plus tard. Plusieurs éléments se choisissent (les entourer, outil « Sélectionner plusieurs », « Tout sélectionner », Maj + clic) puis se dupliquent, se réduisent, se retournent ou se copient dans le schéma d’un autre exercice. « Grouper » (champ `g` des objets) les lie pour de bon : un appui choisit tout le groupe. Couleurs : cinq de base, plus celles du cercle chromatique gardées dans le dessin (`board.colors`) ; flèches noires et zones blanches par défaut. Le zoom change seulement le cadre (`viewBox`) du schéma. Chaque enregistrement crée une nouvelle ligne : les séances déjà faites gardent leur schéma.
- **Nouvel exercice** : une recherche propose les exercices de la base et des séances déjà créées ; en choisir un remplit toute la fiche, qui reste modifiable. Même principe dans la page Exercices (« Partir d’un exercice existant »).
- **Composition** (Matchs › Composition) : onze de départ à créer librement ou à partir d’un match (sans modifier la feuille de match), terrain couché, noms dans la liste (« Nael / Anouar » : deux joueurs au même poste, `name2`), système, maillots, remplaçants, capitaine, terrain seul en image ou en PDF. Lignes `plan_xi_` de `app_settings`.
- **Schémas animés** : dans la planche, « + Étape » puis déplacer les joueurs et le ballon ; une flèche donne la trajectoire. « ▶ Animer » dans la fiche lit le schéma en plein écran. Étapes rangées dans `board.steps` ; l'image de la fiche montre la première.
- **Programme montré aux joueurs** (script `supabase/2026-12-22_travail_joueurs.sql`) : page d'une séance, « Montrer le programme » : thème, matériel, travail à la maison (équipe ou joueurs choisis) avec case « fait ». Lignes `pub_` de `app_settings` ; les joueurs passent par la fonction `player_work`, qui ne renvoie que ce qui les concerne.
- **Musculation** (même script, table `player_strength`) : charges et répétitions notées par le joueur, sa famille ou le staff, progression par exercice dans l'onglet Tests de la fiche. La famille ne modifie pas les lignes du staff. Sans le script, ces écrans restent cachés.
- **Menu du staff en 6 rubriques** (`NAV_GROUPS` dans `secure-app.js`) : Accueil, Planification, Séances (+ Présences), Matchs (+ Composition, Temps de jeu), Joueurs (Effectif, Comptes des familles), Suivi (Charge, Wellness, Questionnaires). Messagerie : icône en haut à droite. Sur téléphone : boutons de 44 px et textes d'au moins 12 px, sauf dans les graphiques et les calendriers.

### Bilans, douleurs et croissance (v66)

- **Bilans** (menu Accueil → Bilans, ou bouton « Bilan » d’une fiche joueur) : semaine de l’équipe, ou un joueur à la fois. Fin de saison, un mois ou une autre période ; parties au choix ; PDF d’un joueur ou de tous. Le bilan compare le joueur à lui-même, jamais aux autres. Le mot du coach, les points forts, l’axe de travail et l’objectif s’enregistrent tout seuls dans `app_settings` (`plan_bilan_<période>_<joueur>`, lignes lues par le staff seulement) ; ils sont dans la copie des données du joueur et partent avec lui. Dans l’espace famille, le bilan reste sans temps de jeu, sans blessures et sans texte du staff.
- **Silhouette des douleurs** : dès « légère gêne », le joueur peut toucher jusqu’à 5 zones. Elles sont écrites au début de la remarque (« Zones : genou droit, talon gauche. »), sans changement dans Supabase. Le staff les retrouve sur la fiche, onglet Forme (60 jours).
- **Croissance, charge et douleurs** (`growthAlert`, calculs.js) : une seule alerte par joueur, avec une proposition et le bouton « Alléger » (décision préparée pour 7 jours, visible dans la planification).
- **Itinéraire** : toucher un lieu propose Google Maps, Waze ou Plans (Apple). **Anniversaires** des 7 prochains jours sur l’accueil du staff. **Import MySprint / MyJump** : Planification → Tests et mesures → « Importer un fichier ».
- **Blessures** (v70) : corps en 3D, puis schéma agrandi en 3D de la zone où l’on touche l’endroit exact (`SPOTS_3D` dans corps.js relie chaque endroit à son muscle). Poitrine, ventre et dos ont un côté gauche et un côté droit ; les anciennes réponses sans côté restent lisibles. L’appli en déduit l’origine probable (`VIEWS` dans corps.js, noms dans `INJURY_SPOTS`, calculs.js), modifiable ensuite. Le type et la zone (« Genou droit : Osgood-Schlatter ») se remplissent seuls ; l’endroit est gardé au début des notes (« Endroit : juste sous la rotule (à confirmer). »). Aucun changement dans Supabase.
- **Formulaires** (v71) : toutes les fenêtres à remplir ont la même présentation, posée par `dressForm` (secure-app.js, appelée par `openDialog`) et bureau.css. Annuler, titre et Enregistrer restent en haut ; les champs deviennent des lignes regroupées en blocs ; un `<h3>` donne un titre de bloc. `data-seg` sur une liste affiche ses choix en boutons ; `data-bottom` sur le bouton d’envoi le garde en bas. Séance : la durée suit les horaires.
- **Cacher une question du wellness** (v76) : interrupteur dans Questionnaires (`questionnaire_questions.active`). Les séances à venir sans réponse suivent tout de suite. Le score se calcule sur les questions posées, ramené à 100 % (`wellnessScore`, et `due_wellness_alerts` après `supabase/2027-01-01_questionnaire_niveaux.sql`). « Envie » (`…a7`) ne compte pas dans le score.
