# Protocole final — flanker-touch-1.0

**Version gelée le 6 décembre 2026, avant la collecte principale.** Ce document fixe les paramètres du protocole et les règles d'analyse approuvés par le responsable, conservés après son retour positif au pilote humain sur smartphone. Aucun ajustement n'a été demandé. La session humaine pilote a été reçue et vérifiée : 108 essais, dont 12 d'entraînement et 96 expérimentaux en quatre blocs de 24, modalité tactile, type `pilot`, session `completed`, registre `committed`. Sa durée totale n'a pas été mesurée.

La collecte principale utilise `session_kind: main`, `input_method: touch` et `protocol_version: flanker-touch-1.0`. À la date du gel, **aucune participation réelle à la collecte principale n'avait encore été reçue**. Les résultats restent en attente. Le test technique fictif et le pilote humain restent exclus de l'effectif et des résultats principaux.

## Question et plan

Question : les distracteurs incompatibles avec une flèche centrale augmentent-ils le temps de réaction et la fréquence d'erreurs ? Le plan est intra-individuel : chaque participant répond dans les conditions congruente et incongruente. L'objectif est de recueillir des données exploitables provenant d'au moins dix participants réels dans un échantillon de convenance, par lien partagé à des amis. La démographie sert à la description ; aucune comparaison entre professions, âges ou appareils n'est prévue.

Il s'agit d'une adaptation à flèches et réponses tactiles, pas d'une reproduction exacte de l'étude originale à lettres d'[Eriksen et Eriksen (1974)](https://doi.org/10.3758/BF03203267). La tâche n'a pas de finalité clinique. La direction attendue de l'effet est expliquée seulement à la fin de la participation.

## Appareil, langue et réponses

- Smartphone en portrait ; deux boutons fixes ; un pouce de chaque côté.
- Bouton gauche = flèche centrale vers la gauche, code logique `f`.
- Bouton droit = flèche centrale vers la droite, code logique `j`.
- `f` et `j` ne désignent pas des touches physiques dans ce protocole.
- Interface au choix en `pt-BR`, `fr` ou `en` ; mêmes stimuli et mêmes durées.
- Changement de langue possible avant l'expérience ; langue fixe pendant la phase expérimentale.
- Consigne : répondre rapidement en cherchant à être correct, en tenant compte uniquement de la flèche centrale.

## Nombre, équilibre et déroulement des essais

| Phase | Organisation | Équilibre |
| --- | --- | --- |
| Entraînement | 12 essais, bloc `0` | Trois exemplaires de chaque motif |
| Expérience | 96 essais, quatre blocs de 24 | Six exemplaires de chaque motif par bloc |

| Motif | Cible | Condition | Code correct |
| --- | --- | --- | --- |
| `>>>>>` | Droite | `congruent` | `j` |
| `<<<<<` | Gauche | `congruent` | `f` |
| `<<><<` | Droite | `incongruent` | `j` |
| `>><>>` | Gauche | `incongruent` | `f` |

Les essais sont mélangés aléatoirement à l'intérieur de chaque bloc. La phase expérimentale contient 48 essais par condition et autant de cibles gauche que droite dans chaque condition. Trois pauses libres séparent les blocs.

Chaque essai comprend une fixation prévue de **500 ms**, le motif jusqu'à la première réponse admissible ou au délai de **1 500 ms**, puis un intervalle vide de **300 ms**. Durant l'entraînement seulement, un retour d'information sur la réponse ou l'omission est affiché pendant **400 ms**, avant l'intervalle. Aucun retour d'information par essai n'est donné pendant l'expérience. La taille, la position, le contraste et l'espacement des flèches restent constants à l'intérieur d'une session ; aucune couleur ne signale la condition ou la réponse correcte.

Seule la première réponse admissible est conservée. Les contacts maintenus et les réponses supplémentaires ne créent pas de nouvelles réponses ; tous les contacts doivent être relâchés avant la fixation suivante. Les temps proviennent du logiciel du navigateur ; ils ne sont pas une mesure directe de l'apparition physique des pixels ou de la latence matérielle du toucher.

## Interruptions et sessions partielles

Une perte de focus, une sortie d'onglet, une orientation incompatible ou une pause volontaire marque la tentative et son étape, puis met l'expérience en pause. L'essai reste planifié et n'est pas remplacé silencieusement. La reprise nécessite une action explicite et le relâchement des contacts. Une omission est distinguée d'une interruption avant le délai. Une réponse ou une omission déjà enregistrée peut être conservée si l'interruption survient ensuite, mais l'essai interrompu est exclu des analyses principales.

Une session complète contient les 108 essais planifiés, même si certains ont été interrompus. L'analyse de la phase expérimentale vérifie ses 96 essais et leur équilibre. Les sessions partielles restent identifiées et ne deviennent pas des sessions complètes par suppression de lignes.

## Données, consentement et enregistrement

Le parcours conserve l'information préalable, l'accord volontaire, le formulaire, les consignes, l'entraînement, les blocs, l'explication finale et l'enregistrement. Le nom complet et l'âge en années sont obligatoires ; la situation professionnelle est facultative et utilise des catégories larges. Un UUID aléatoire remplace le nom dans les essais. L'identité et la démographie sont stockées dans un fichier Google Sheets privé distinct de celui des essais. Le schéma d'essais comporte exactement les [21 champs du dictionnaire](DATA_DICTIONARY.fr.md).

L'envoi automatique utilise le récepteur Apps Script déployé. L'interface confirme la réception seulement après un accusé valide ; un téléchargement local n'est pas un envoi. Les fichiers sont accessibles uniquement au propriétaire, sans partage. Les noms seront supprimés après vérification de la collecte et les données individuelles après l'évaluation du cours, y compris les copies privées. Cette suppression nécessite une action du responsable. Seuls des résultats agrégés sont destinés à la publication.

## Analyse principale figée

L'unité d'analyse est le participant, avec un poids égal pour chaque personne. Utiliser uniquement `session_kind: main`, `input_method: touch` et la version `flanker-touch-1.0`. Exclure les entraînements, les pilotes, les données synthétiques et les essais interrompus. Ne pas traiter les essais comme des personnes indépendantes.

Le TR principal est la moyenne des réponses correctes présentées sans interruption et avec **200 ≤ TR ≤ 1 500 ms**, bornes incluses. Les anticipations avant 200 ms restent dans les données brutes mais sont exclues du TR. Les erreurs et omissions sont exclues du TR. Une omission conserve un TR absent, jamais remplacé par 1 500 ms. Aucun autre filtre de valeurs extrêmes n'est prévu.

Éligibilité au TR principal : session expérimentale de **96 essais planifiés**, quatre blocs équilibrés avec six exemplaires de chaque motif et au moins **12 TR corrects admissibles par condition**. Les interruptions restent dans le comptage des essais planifiés. Le minimum de 12 est un critère opérationnel, pas une norme universelle. Les sessions exclues et leurs motifs restent décrits ; aucun seuil supplémentaire d'exclusion par exactitude n'est ajouté.

Calculer pour chaque personne la différence moyenne **incongruent moins congruent**, puis la moyenne non pondérée de ces différences. Utiliser un **test t apparié bilatéral**, seuil 0,05, et un **IC t à 95 %**, avec `n − 1` degrés de liberté. Les hypothèses concernent notamment l'indépendance entre participants et la distribution des différences individuelles ; un petit effectif limite la précision. Dix personnes ne garantissent pas la détection d'un effet. Ne pas choisir un autre filtre ou test selon sa significativité.

Les erreurs, omissions et anticipations sont décrites séparément, sans tests supplémentaires :

- Erreur : réponses incorrectes sans interruption et dans les bornes de TR, divisées par toutes les réponses sans interruption dans ces bornes.
- Omission : omissions divisées par tous les essais expérimentaux dont le motif a été présenté sans interruption.
- Anticipation : réponses avant 200 ms sans interruption, divisées par tous les essais expérimentaux dont le motif a été présenté sans interruption.

Un dénominateur nul produit une valeur absente. Les taux de groupe donnent un poids égal aux participants éligibles au TR principal. Les tableaux conservent les numérateurs et dénominateurs et décrivent aussi les cas exclus. Les figures individuelles et fichiers de calcul restent privés ; les résultats publics seront agrégés. Voir [le rapport](REPORT.fr.md), [la configuration](../analysis/config.json) et [la reproduction](../analysis/README.md).

## Versions et lien de recrutement

[L'URL de base sans `?pilot`](https://henriquefae.github.io/flanker_task/) lance la collecte principale. La configuration finale utilise `collectionOpen: true`, `protocolFinalized: true` et `finalProtocolVersion: 'flanker-touch-1.0'`.

Le [mode `?pilot`](https://henriquefae.github.io/flanker_task/?pilot) reste séparé avec `flanker-touch-0.2-pilot`, afin de préserver les sessions de vérification. La valeur de version pilote et l'indicateur de brouillon conservés dans le module de base concernent ce mode ; l'application attribue la version principale 1.0 depuis la configuration finale. Les paramètres sont identiques et les deux modes utilisent l'envoi automatique. La prévisualisation `mouse-preview` n'est autorisée qu'en pilote.

Ne pas modifier cette version après le début de la collecte pour rechercher la significativité. Une modification scientifique future doit être documentée sous une nouvelle version et analysée séparément. Ne pas supprimer de lignes isolées dans les feuilles pour enlever les pilotes, car le registre de réception réserve des positions fixes.
