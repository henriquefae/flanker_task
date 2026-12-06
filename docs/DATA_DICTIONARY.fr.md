# Dictionnaire des données — Flanker tactile

Version documentaire : 6 décembre 2026. Schéma canonique : **21 colonnes**, dans l'ordre défini par `FlankerCore.CSV_COLUMNS` dans [core.js](../site/js/core.js). Aucune donnée réelle n'est reproduite ici. Tous les exemples sont fictifs.

Les essais sont pseudonymisés, pas anonymes au sens d'une absence de lien : le responsable peut les relier au fichier privé d'identité à l'aide de `participant_id`. Les noms, âges et situations professionnelles ne figurent jamais dans ce CSV. Les fichiers d'essais, les identifiants et les sorties individuelles de l'analyse restent privés et hors du dépôt publié.

## Format et conventions

Le téléchargement d'essais est un CSV UTF-8, séparé par des virgules, avec une première ligne d'en-tête. Les chaînes contenant une virgule, un guillemet ou un saut de ligne sont échappées selon les conventions CSV. Les nombres décimaux utilisent un point. Le CSV produit par le site écrit les booléens `true` et `false` ; l'analyse accepte également `1` et `0`. Dans les données JavaScript/JSON, les indicateurs sont de vrais booléens et les valeurs absentes sont `null`. Dans le CSV, `null` devient une **cellule vide**, jamais la chaîne `"null"` ni un zéro de remplacement.

`correct` peut être absent lorsqu'un essai est interrompu avant toute réponse, sans omission. Le chargeur d'analyse utilise une valeur interne de filtrage pour ces cas, qui restent exclus : il ne les compte pas comme des réponses erronées.

Le schéma est strict : le chargeur refuse les colonnes manquantes, supplémentaires ou dupliquées avant de traiter les lignes. Un export d'identité ne doit jamais être utilisé comme entrée d'analyse. Il rejette aussi les mélanges de types de sessions, les doublons d'essais et les incohérences entre motif, cible, réponse correcte et exactitude de la réponse.

## Les 21 champs d'essais

| Nº | Champ | Type et valeurs | Définition et exemple fictif |
| --- | --- | --- | --- |
| 1 | `participant_id` | Chaîne ; UUID aléatoire dans l'application | Identifiant privé de la session/du participant, sans nom. Exemple fictif : `00000000-0000-4000-8000-000000000001`. Un nouvel identifiant est créé pour une nouvelle session. Les jeux synthétiques utilisent un préfixe explicite tel que `synthetic_0001`. |
| 2 | `protocol_version` | Chaîne | Version des règles appliquées. Collecte principale : `flanker-touch-1.0`, gelée le 6 décembre 2026 après le pilote humain positif. Le mode `?pilot` conserve `flanker-touch-0.2-pilot` et reste exclu de l'analyse principale. Le générateur utilise une version marquée `synthetic`. |
| 3 | `language` | `pt-BR`, `fr`, `en` | Langue utilisée lors de l'essai. Elle peut différer entre entraînement et expérience ; elle reste constante pendant la phase expérimentale. Exemple : `fr`. |
| 4 | `session_kind` | `pilot`, `main`, `synthetic` | Statut de la session. Le pilote et les données synthétiques sont exclus de la collecte principale. L'interface en ligne de commande exige le même type pour tous les fichiers d'une analyse. |
| 5 | `input_method` | `touch` ; `mouse-preview` pour un pilote ; `keyboard` accepté uniquement comme modalité distincte par l'analyse | Modalité de réponse. La collecte principale approuvée exige `touch`. La prévisualisation ordinateur est `pilot` / `mouse-preview`. L'application actuelle n'utilise pas le clavier pour la collecte principale. Les modalités ne sont jamais regroupées automatiquement. |
| 6 | `phase` | `practice` ou `experiment` | Entraînement ou phase expérimentale. L'entraînement est conservé dans le CSV pour contrôle mais exclu des mesures principales. |
| 7 | `block` | Entier | `0` pour l'entraînement ; `1` à `4` pour l'expérience. Chaque bloc expérimental planifié contient 24 essais. |
| 8 | `trial_index` | Entier positif | Position planifiée à l'intérieur de la phase : `1` à `12` pour l'entraînement ; `1` à `96` pour l'expérience. L'indice expérimental continue d'un bloc au suivant. Une interruption ne renumérote pas les essais restants. |
| 9 | `stimulus` | `>>>>>`, `<<<<<`, `<<><<`, `>><>>` | Motif prévu pour l'essai, y compris lorsque l'interruption a empêché son apparition. Consulter `stimulus_presented` pour savoir s'il a été affiché. |
| 10 | `target_direction` | `left` ou `right` | Direction du troisième caractère, la cible centrale. Exemple : `right` pour `<<><<`. |
| 11 | `congruency` | `congruent` ou `incongruent` | Correspondance ou incompatibilité entre la direction des distracteurs et celle de la cible. Exemple : `incongruent` pour `<<><<`. |
| 12 | `correct_response` | `f` ou `j` | Code logique du bouton correct : `f` = gauche ; `j` = droite. Dans cette adaptation tactile, il ne s'agit pas de touches à presser. Exemple : `j` pour `<<><<`. |
| 13 | `response` | `f`, `j` ou valeur absente | Première réponse admissible retenue. Cellule vide en CSV si aucune réponse n'a été enregistrée. Les réponses anticipées restent enregistrées ici, puis filtrées par l'analyse. |
| 14 | `correct` | Booléen ou valeur absente dans les cas interrompus sans réponse | `true` si la réponse retenue correspond à `correct_response` ; `false` pour une réponse incorrecte ou une omission ; `null`/vide pour une interruption sans réponse avant le délai. Une réponse correcte avant 200 ms reste codée `true`, mais est exclue du TR principal. |
| 15 | `rt_ms` | Nombre non négatif, en millisecondes, ou valeur absente | Délai logiciel entre la présentation du motif et la première réponse admissible. Exemple fictif : `423.125`. Absent en cas d'omission ou d'interruption sans réponse ; jamais remplacé par 1 500. La collecte accepte la première réponse dans le délai de 1 500 ms ; l'analyse principale garde les réponses correctes entre 200 et 1 500 ms inclus. |
| 16 | `omission` | Booléen | `true` si le stimulus a été présenté et qu'aucune réponse n'a été reçue avant le délai, sans interruption préalable. `false` si l'essai a été interrompu avant le délai. Une omission déjà survenue peut rester `true` si une interruption se produit ensuite durant le retour ou l'intervalle ; l'essai reste exclu car interrompu. |
| 17 | `interrupted` | Booléen | Indique une interruption affectant l'essai, à n'importe quelle étape enregistrée. Tous ces essais sont exclus des calculs principaux de TR, d'erreur et d'omission, même si une réponse avait déjà été donnée. Ils restent dans le comptage des essais planifiés. |
| 18 | `interruption_reason` | Chaîne vide, ou code de motif | Motif logiciel de l'interruption. Codes actuels : `visibility_hidden`, `window_blur`, `orientation_landscape`, `viewport_resize`, `participant_pause`, `participant_stop`. Exemple : `window_blur`. Aucun texte libre nominatif. Le récepteur accepte aussi des alias documentés dans son guide. |
| 19 | `interruption_stage` | Chaîne vide ou étape | Étape où l'interruption est constatée : `fixation`, `response`, `feedback`, `iti` dans le plugin actuel. Le récepteur accepte aussi les alias `stimulus` et `interval`. Vide si aucune interruption. Exemple : `fixation`. |
| 20 | `stimulus_presented` | Booléen | `true` si le motif a été présenté par le logiciel ; `false` si une interruption l'a empêché. Un essai avec `false` conserve le motif planifié mais ne devient pas une omission. |
| 21 | `fixation_actual_ms` | Nombre non négatif, en millisecondes, ou valeur absente | Intervalle entre le début logiciel de la fixation et la présentation logicielle du motif. Exemple fictif : `516.667`. Absent si le motif n'a pas été présenté. Ce champ ne mesure pas directement l'apparition physique des pixels. |

## Correspondance des stimuli

| `stimulus` | `target_direction` | `congruency` | `correct_response` |
| --- | --- | --- | --- |
| `>>>>>` | `right` | `congruent` | `j` |
| `<<<<<` | `left` | `congruent` | `f` |
| `<<><<` | `right` | `incongruent` | `j` |
| `>><>>` | `left` | `incongruent` | `f` |

Le bloc contient six lignes planifiées pour chaque motif, soit 24 essais. L'entraînement contient trois exemplaires de chaque motif, soit 12 essais. Ces nombres décrivent le plan, pas le nombre de réponses correctes effectivement recueillies.

## Exemples de valeurs absentes et d'interruptions

Ces exemples sont des combinaisons fictives de champs, sans données personnelles :

| Situation | `response` | `correct` | `rt_ms` | `omission` | `interrupted` | `stimulus_presented` |
| --- | --- | --- | --- | --- | --- | --- |
| Réponse droite correcte au motif `<<><<` | `j` | `true` | `423.125` | `false` | `false` | `true` |
| Motif présenté, aucune réponse avant le délai | Vide | `false` | Vide | `true` | `false` | `true` |
| Perte de focus pendant la fixation | Vide | Vide | Vide | `false` | `true` | `false` |
| Perte de focus pendant l'attente de réponse, avant le délai | Vide | Vide | Vide | `false` | `true` | `true` |
| Réponse déjà donnée, puis interruption dans l'intervalle | `j` | `true` si approprié | Valeur conservée | `false` | `true` | `true` |

Le dernier cas est exclu de l'analyse principale à cause de `interrupted=true`. Si le délai était déjà écoulé avant une interruption de l'intervalle, l'omission et `correct=false` sont conservés, mais l'essai interrompu est également exclu des taux principaux.

## Fichier d'identité et registre serveur, séparés des essais

Le récepteur déployé utilise **deux fichiers Google Sheets privés distincts**. Le premier contient une feuille d'identité avec `participant_id`, `full_name`, `age`, `occupation` et des métadonnées techniques de réception. Le nom complet et l'âge entier en années sont obligatoires dans le formulaire ; la situation professionnelle est facultative. Les catégories sont `student`, `professional`, `other`, `prefer_not_to_say` ou vide. Aucune date de naissance ni information professionnelle détaillée n'est demandée.

Le deuxième fichier contient la feuille `Trials`, limitée aux 21 colonnes ci-dessus, et un registre `Sessions` pour les identifiants de soumission, l'état de réception, les réservations de lignes et la vérification des réenvois. Ce registre est privé et n'est pas une table d'essais ; il ne doit pas être ajouté au CSV d'analyse. Un accusé ne doit être considéré comme une réception complète qu'après les vérifications documentées du serveur. L'export local d'identité est un fichier JSON distinct du CSV d'essais.

Le serveur est **déployé et les réceptions technique et humaine pilote vérifiées dans Google**. Les deux fichiers ont été contrôlés après déploiement : propriétaire uniquement, sans partage. Une session fictive `pilot` / `mouse-preview` a produit une identité, 108 essais et une session `committed` ; un renvoi du même contenu avec un nouveau nonce, par POST HTTP direct anonyme en Python sans cookies, a retourné `SAVED` sans doublon. L'envoi initial avait obtenu `SAVED` dans le navigateur. Le CSV reçu a été lu par l'analyse avec `--kind pilot`, dans un emplacement privé hors du Git. Une seconde session, pilote humaine sur smartphone, a été confirmée : 108 essais, `touch`, `pilot`, `completed` et `committed`. Après le retour positif du responsable, le [protocole 1.0](PROTOCOL-1.0.fr.md) a été gelé et la collecte principale ouverte. La collecte est désormais en cours ; aucun effectif ni résultat individuel n’est publié ici, et les deux pilotes restent exclus. Voir [le guide du backend](../backend/README.md). Ni les deux fichiers Sheets, ni leurs identifiants, ni les sauvegardes personnelles ne doivent être publiés ou ajoutés au Git. Conserver les pilotes avec leur marquage ; ne pas supprimer de lignes isolées, car le registre réserve des positions fixes.

Le responsable établira la démographie uniquement dans son environnement privé. Les choix de conservation prévoient la suppression des noms après vérification de la collecte, puis celle des données individuelles après l'évaluation du cours, y compris les copies privées. Cette suppression nécessite une action du responsable ; elle n'est pas automatisée. Les résultats publiés seront uniquement agrégés.

## Instantané privé de retour final — feedback-1.1

Cette évolution demandée après le début de la collecte ne change **aucune des 21 colonnes brutes**. Elle utilise la nouvelle feuille privée `Feedback`, séparée de `Trials` et du CSV d’analyse. Elle conserve les identifiants aléatoires de la soumission et du participant, l’empreinte du contenu, la version `feedback-1.1`, l’horodatage, les effectifs et comptages privés des références d’exactitude et de rapidité, ainsi qu’un `feedback_json` sans noms ni essais bruts. Le schéma détaillé et les règles figurent dans [la spécification du retour final](FEEDBACK-1.1.fr.md).

Dans ce retour, `score.errors` comprend les réponses incorrectes admissibles et **toutes les omissions**, y compris une omission suivie d’une interruption. `score.omissions` est donc un sous-ensemble de `score.errors` et peut recouper `score.interruptions` ; le compteur interne `interrupted_omissions` décrit cette superposition. Aucun TR de 1 500 ms n’est imputé. Ce choix d’affichage ne modifie pas le taux d’erreur scientifique ni l’exclusion scientifique des essais interrompus décrits ci-dessous.

La note et les deux classements excluent les 12 essais d’entraînement et utilisent seulement les 96 essais expérimentaux. La première préparation fige un instantané ; les nouvelles tentatives renvoient le même résultat. Les effectifs de référence ne sont pas transmis à l’interface et la feuille reste privée, avec la même règle de suppression des données individuelles. Le récepteur a été mis à jour sur le même déploiement et la même URL ; deux requêtes HTTP anonymes sur le pilote technique fictif existant ont reçu `FEEDBACK` et un instantané identique, sans créer de participant. La feuille privée `Feedback` existe et toutes les anciennes cellules de `Identity`, `Trials` et `Sessions` ont été comparées à la copie en mémoire antérieure et trouvées identiques. L’interface `feedback-1.1` a été publiée sur Pages et vérifiée avec un pilote fictif sur ordinateur.

## Tables dérivées par l'analyse

Les sorties suivantes sont **privées**, même lorsqu'elles ne contiennent pas le nom :

| Fichier | Principaux champs et interprétation |
| --- | --- |
| `quality.csv` | Identifiant, version, modalité et type de session ; nombres d'essais ; `complete` = 96 essais expérimentaux planifiés ; `balanced` = six occurrences de chacun des quatre motifs par bloc ; nombres de TR corrects admissibles ; `eligible_primary` et `exclusion_reasons`. |
| `participant_conditions.csv` | Une ligne par participant et condition ; `mean_correct_rt_ms`, `correct_rt_n`, `clean_presented_n`, `eligible_responses_n`, `errors_n`, `error_rate_responded`, `omissions_n`, `omission_rate`, `anticipations_n`, `anticipation_rate`. Les taux sont des proportions, pas des pourcentages. |
| `paired_differences.csv` | Une ligne par participant éligible ; `rt_difference_ms` = incongruent moins congruent ; différences de taux dans le même sens, exprimées en proportions. Multiplier par 100 pour des points de pourcentage. |
| `summary.json` | Règles exactes, groupes séparés par version/modalité/type, effectifs, moyennes à poids égal par participant, différences, IC, statistique t, degrés de liberté, valeur p et état de calcul. Contient aussi des identifiants individuels : ne pas publier le fichier entier. |
| `group_XX_figures.png` | Figures individuelles pour l'inspection privée ; préfixe visible si pilote ou données synthétiques. |
| `analysis_report.md` | Compte rendu de l'analyse en français ; indique explicitement les données synthétiques, le pilote ou l'attente de données. |

`clean_presented_n` compte les essais expérimentaux présentés sans interruption, omissions et anticipations comprises. `eligible_responses_n` compte les réponses sans interruption dans les bornes 200–1 500 ms, qu'elles soient correctes ou incorrectes. Ainsi :

- `error_rate_responded = errors_n / eligible_responses_n` ;
- `omission_rate = omissions_n / clean_presented_n` ;
- `anticipation_rate = anticipations_n / clean_presented_n`.

Un dénominateur nul produit une valeur absente, pas un taux nul. Les résumés de groupe des taux utilisent le même ensemble de participants éligibles que le TR principal. Les cas exclus restent dans les tableaux individuels pour inspection. Les essais d'entraînement, les pilotes, les données synthétiques et les essais interrompus ne sont pas fusionnés avec les observations de la collecte principale. Voir [le rapport](REPORT.fr.md) et [les instructions de reproduction](../analysis/README.md).
