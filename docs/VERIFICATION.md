# Vérification et ouverture de la collecte principale

Date : 6 décembre 2026. Vérifications techniques avec des données fictives et un pilote humain distinct ; aucune participation réelle à la collecte principale (`n_main = 0`).

## Vérifications locales réalisées

- Séquence équilibrée : 12 essais d’entraînement et quatre blocs de 24 ; six présentations de chaque configuration par bloc.
- Cohérence entre la direction centrale, le code de réponse et l’exactitude pour les quatre configurations.
- Traductions centralisées, avec les mêmes clés en portugais, en français et en anglais.
- Première réponse, contacts tactiles maintenus, omissions, interruptions aux différentes étapes et nettoyage des temporisateurs.
- CSV limité aux 21 champs autorisés, sans données d’identification ; séparation des données d’entraînement et de pilote.
- Pipeline Python avec dix participants synthétiques explicitement identifiés comme tels, statistiques sur les différences individuelles et résultats réels laissés en attente en l’absence de données.
- Récepteur simulé : séparation des deux classeurs, validation, accusé de réception après relecture de contrôle, renvoi sans duplication et récupération après un échec partiel.
- Intégration du plugin réel avec le contenu envoyé, le transport par formulaire, le récepteur et l’accusé de réception, exécutée dans un environnement simulé.
- Session complète dans la prévisualisation du navigateur : 12 essais d’entraînement + 96 essais expérimentaux, quatre blocs, pauses, une pause volontaire marquée comme interruption, passage fr→en avant les blocs et langue bloquée pendant la phase expérimentale. Une identité fictive et des réponses automatisées ont été utilisées ; il ne s’agit pas des données d’un participant réel.
- Inspection visuelle au format 390 × 844 et à une largeur d’écran d’ordinateur. L’environnement de prévisualisation reste un navigateur d’ordinateur et ne valide pas le matériel d’un smartphone réel.
- Code envoyé à `henriquefae/flanker_task` ; GitHub Pages activé par Actions. La publication s’est terminée avec succès et la page a été ouverte et contrôlée à l’adresse `https://henriquefae.github.io/flanker_task/`. L’échec initial dû à la désactivation de Pages a été résolu en activant ce service puis en relançant le workflow.
- Projet du récepteur créé dans le compte Apps Script du responsable. Code inséré puis vérifié par SHA-256 par comparaison avec le fichier du dépôt, manifeste V8 avec des périmètres d’autorisation explicites et origine `https://henriquefae.github.io` configurés. La fonction `setupStudy` s’est terminée avec succès.
- Deux classeurs Google Sheets natifs distincts contrôlés : autorisation réservée au propriétaire, `shared: false` ; onglets `Identity`, `Trials` et `Sessions` avec les en-têtes corrects, initialement vides. Les identifiants privés n’ont pas été enregistrés dans le dépôt.
- Récepteur publié après autorisation explicite de l’accès « Tout le monde ». La réponse de contrôle `READY` a été reçue sur le site publié.
- Le premier envoi complet de test au service déployé a été refusé avant tout enregistrement : jsPsych remplaçait `trial_index` par l’indice global de la séquence. L’exportation rétablit désormais l’indice planifié pour la phase. Le test de régression exécute les fonctions de rappel réelles de l’application et le traitement réel de jsPsych 8.3.0, y compris les écrans entre les blocs. Aucune donnée réelle n’a été perdue ni corrigée silencieusement.
- Après la correction, une nouvelle session complète sur le site publié a reçu `SAVED` et affiché la confirmation du serveur. La lecture privée des classeurs a confirmé exactement un enregistrement d’identification séparé, 108 essais (12 d’entraînement et 96 expérimentaux), l’équilibre des quatre blocs et un enregistrement `Sessions: committed/completed`. La réponse incorrecte, l’omission et l’interruption ont été conservées. Identité fictive, réponses automatisées et type `pilot/mouse-preview` : ce test ne constitue pas un participant réel.
- Renvoi effectif par POST HTTP anonyme en Python, sans cookies, du même contenu et du même `submission_id`, avec un nouveau nonce : nouvel accusé `SAVED`, avec toujours exactement une entrée dans le registre des sessions et 108 essais pour ce test. Aucune duplication.
- CSV expérimental lu à partir des cellules effectivement reçues et traité par le script Python avec `--kind pilot` ; fichiers de vérification et sorties conservés dans un dossier temporaire en dehors du dépôt. Aucune donnée d’identification n’a été incluse dans ce CSV.
- Autorisations des deux classeurs relues après l’envoi : accès réservé au propriétaire, sans partage public. Les enregistrements techniques restent identifiés comme pilotes et ne doivent pas être inclus dans la collecte principale.
- Le responsable a terminé le pilote sur son propre téléphone et a indiqué qu’il fonctionnait. La réception a été contrôlée : 108 essais, 12 d’entraînement et 96 expérimentaux, méthode `touch`, type `pilot`, session `completed/committed`. La durée totale n’a été ni communiquée ni mesurée. Aucun ajustement du protocole approuvé n’a été demandé.
- Protocole principal `flanker-touch-1.0` consigné après ce retour ; collecte principale ouverte dans `site/config.js`. L’URL sans `?pilot` est celle du recrutement. Le pilote technique et le pilote humain restent distincts et exclus de l’analyse principale.

## Résultats des commandes

`node --test tests/*.test.cjs backend/receiver.test.cjs` : 55 tests réussis.

Analyse Python : 15 tests réussis. Périmètre public : neuf tests réussis. La branche de rejet des liens symboliques a été vérifiée par simulation du type de chemin, car le processus ne pouvait pas créer de liens symboliques sous Windows.

Vérification structurelle par `tools/verify_public.py` : 14 fichiers, 141 contrôles réussis et aucun échec. Elle contrôle la liste des fichiers publics et les références locales. Elle ne détecte pas les noms de personnes dans le code autorisé ; la révision du contenu et la séparation physique des données restent nécessaires.

## Vérifications encore en attente

- Le bouton de sauvegarde facultative a été actionné dans le navigateur et l’interface a confirmé la demande. L’outil de capture du téléchargement s’est bloqué et n’a pas permis de confirmer la présence du fichier sur le disque. Le contenu du CSV et sa lecture en Python ont été vérifiés dans les tests ; le téléchargement effectif reste non confirmé. La réception automatique principale a été confirmée et ne dépend pas de cette sauvegarde.
- Collecte d’au moins dix participants réels pour la phase principale et analyse des résultats. Aucune session principale n’avait été reçue au moment de l’ouverture.

`site/config.js` identifie la collecte principale par `main` / `flanker-touch-1.0` ; l’URL avec `?pilot` conserve des sessions de test séparées. Aucun résultat synthétique ou de pilote n’a été présenté comme résultat principal dans le rapport scientifique ou la présentation publique.

## Mise à jour postérieure au début de la collecte — feedback-1.1

Le constat `n_main = 0` en tête de ce document est **historique, au moment du gel et de l’ouverture du 6 décembre 2026**. Il ne décrit pas l’effectif actuel : le responsable a ensuite signalé que des données principales avaient été recueillies. Aucun effectif, identifiant ni résultat individuel nouveau n’est reproduit ici.

Le retour final `feedback-1.1` a été demandé après ce début de collecte. La note, le temps moyen et les deux classements portent seulement sur les 96 essais expérimentaux ; les 12 essais d’entraînement sont exclus. Tout délai dépassé compte comme incorrect, y compris en cas d’interruption ultérieure. Les omissions sont incluses dans les incorrectes et peuvent recouper les interruptions. La nouvelle feuille privée `Feedback` conserve un instantané sans noms ; les données existantes ne sont pas réécrites. Le protocole expérimental, les 21 champs bruts et l’analyse scientifique restent inchangés. Voir [la spécification](FEEDBACK-1.1.fr.md).

La validation locale actuelle a réussi **77 tests JavaScript, dont 27 pour le récepteur**, avec un nouveau test du rendu réel dans les trois langues, ainsi que les **24 tests Python** antérieurs dont l’analyse n’a pas changé. L’intégration vérifie `SAVED`, puis une requête distincte `FEEDBACK`, les deux pourcentages et l’identité des cellules brutes avant et après. La frontière publique conserve 14 fichiers, 141 contrôles réussis et aucun échec. Les 55 tests JavaScript mentionnés plus haut sont le relevé historique antérieur à cette évolution.

Le **6 décembre 2026 à 19 h 15, heure de Paris**, le récepteur Google a été mis à jour en **version 2 sur le même déploiement et la même URL**. Les 657 lignes de code ont été contrôlées dans l’éditeur ; leur empreinte SHA-256 est `cc68502d03b83bf86f3129ffffea620bd8d6fd78dee19528866d9a95b6171e93`.

Deux requêtes HTTP anonymes `action: 'feedback'`, visant uniquement le **pilote technique fictif déjà existant**, ont retourné `FEEDBACK` avec un instantané identique. Aucun nouveau participant n’a été créé. La lecture ultérieure a comparé **toutes les anciennes cellules de `Identity`, `Trials` et `Sessions`** à la copie en mémoire antérieure : elles sont identiques. La nouvelle feuille privée `Feedback` existe. Aucun effectif de collecte ou de référence, identifiant ni résultat individuel n’est reproduit dans ce document.

La publication Pages a abouti après la réexécution d’un échec de déploiement. Une nouvelle session pilote technique fictive complète sur le site publié a vérifié la note sur 96 essais, un délai dépassé compté dans les incorrectes, le temps moyen et les deux encadrés de classement. Le serveur a confirmé `SAVED` après un renvoi dans le navigateur. Les pilotes restent exclus des références des classements. Ce contrôle sur ordinateur ne constitue pas un nouveau pilote humain sur smartphone réel.
