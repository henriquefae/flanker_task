# Décisions du projet

Les choix ci-dessous ont été faits par Henrique Galizzi Faé le 6 décembre 2026.

| Sujet | Décision |
| --- | --- |
| Apparence | Académique sobre ; écrans expérimentaux neutres. |
| Recrutement | Lien partagé à des amis ; échantillon de convenance, objectif d'au moins dix participations réelles exploitables. |
| Appareil | Collecte principale exclusivement sur smartphone, en portrait, par toucher. Le protocole initial au clavier est remplacé. |
| Réponses | Deux boutons fixes, gauche et droite ; un pouce sur chaque côté. Les codes `f` et `j` désignent ces boutons dans les données. |
| Identification | Nom complet et âge en années obligatoires ; situation professionnelle facultative, catégories larges. |
| Confidentialité | Identification et essais dans deux fichiers Google Sheets privés distincts ; aucun nom dans les essais, fichiers publics ou graphiques. |
| Enregistrement | Envoi automatique avec Google Apps Script ; confirmation seulement après réception vérifiée par le serveur. |
| Protocole final 1.0 | Gelé le 6 décembre 2026 après le retour positif du pilote humain : 12 essais d'entraînement ; 96 essais expérimentaux en quatre blocs de 24 ; six exemplaires de chacun des quatre motifs par bloc. |
| Temps fixés | Fixation 500 ms ; réponse au plus 1 500 ms ; intervalle 300 ms ; retour d'information de 400 ms uniquement pendant l'entraînement. Durée totale non mesurée. |
| Analyse approuvée | Moyenne des TR corrects de 200 à 1 500 ms ; entraînement et interruptions exclus ; session complète et au moins 12 TR admissibles par condition ; comparaison intra-individuelle, test t apparié bilatéral et IC à 95 %. Erreurs et omissions décrites séparément. |
| Pilote | Pilote humain tactile terminé avec retour positif et réception vérifiée ; aucun ajustement demandé. Les pilotes restent séparés et exclus de la collecte principale. |
| Rapport et présentation | Français ; interface participante en `pt-BR`, `fr` et `en`. |
| Publication choisie | Dépôt public `henriquefae/flanker_task` ; collecte principale sur `https://henriquefae.github.io/flanker_task/` et pilote séparé avec `?pilot`. |
| Configuration Google | Récepteur Apps Script déployé ; `READY` et premier `SAVED` vérifiés dans le navigateur ; renvoi HTTP anonyme en Python sans cookies et sans doublon ; pilote humain reçu dans Google Sheets. Les deux fichiers sont accessibles uniquement au propriétaire, sans partage. |
| Accès au récepteur confirmé | Après discussion du quota et des alternatives, le responsable a explicitement autorisé l'accès « Tout le monde » (« Anyone »), exécuté sous son compte, pour recevoir automatiquement les participations sans connexion Google des répondants. Les fichiers restent privés ; le risque résiduel d'abus de l'URL est accepté pour ce petit groupe connu. |
| Responsable et contact public | Henrique Galizzi Faé ; henrique.fae@polytechnique.edu. |
| Conservation choisie | Supprimer les noms après vérification de la collecte ; supprimer les données individuelles après l'évaluation du cours ; ne conserver publiquement que des résultats agrégés. |

## Changement de destination de publication

Le 6 décembre 2026, le responsable a confirmé le dépôt existant et vide `henriquefae/flanker_task`, en remplacement du nom précédemment envisagé `flanker-cognition`. Le code et le pilote sont publiés sur Pages. Le récepteur Apps Script a été déployé après autorisation explicite ; la réception et le renvoi d'une session technique fictive ont été vérifiés.

## État vérifié après déploiement

Le navigateur a reçu `READY`, puis `SAVED` pour une session fictive `pilot` / `mouse-preview`. Pour ce test, Google Sheets contient une identité, 108 essais (12 d'entraînement et 96 expérimentaux, quatre blocs équilibrés) et une session `committed`. Le test comprend une erreur, une omission et une interruption. Le renvoi du même identifiant et contenu avec un nouveau nonce, par POST HTTP direct anonyme en Python et sans cookies, a retourné `SAVED` en conservant exactement une session et 108 essais. L'export reçu a été lu par l'analyse Python avec `--kind pilot`, dans un emplacement privé hors du Git.

Un premier envoi technique a été refusé à cause d'une collision de `trial_index` avec jsPsych ; le rétablissement de l'indice planifié est corrigé et couvert par un test de régression utilisant la fonction de rappel réelle. Aucune donnée de participant réel n'a été perdue. La validation antérieure à `feedback-1.1` comptait 55 tests JavaScript et 24 tests Python approuvés.

## Gel du protocole et ouverture de la collecte principale

Le 6 décembre 2026, le responsable a terminé le pilote sur son smartphone et a indiqué que l'expérience avait fonctionné, sans demander d'ajustement. Sa session a été vérifiée dans Google : 108 essais, dont 12 d'entraînement et 96 expérimentaux en quatre blocs de 24, `input_method: touch`, `session_kind: pilot`, `session_status: completed` et registre `committed`. Aucun nom, identifiant ou profil démographique de ce pilote n'est publié. La durée totale n'a pas été mesurée.

Les paramètres du protocole et les règles d'analyse déjà approuvés sont figés dans [le protocole final `flanker-touch-1.0`](docs/PROTOCOL-1.0.fr.md). La configuration principale utilise `collectionOpen: true`, `protocolFinalized: true` et `finalProtocolVersion: 'flanker-touch-1.0'`. Le lien de recrutement est [l'URL de base sans `?pilot`](https://henriquefae.github.io/flanker_task/). Le mode `?pilot` conserve `flanker-touch-0.2-pilot` et reste exclu de la collecte principale ; les deux modes utilisent l'envoi automatique.

Le test technique et le pilote humain ne comptent pas parmi les participations principales. La collecte principale est désormais en cours et le responsable signale que des données ont déjà été recueillies ; aucun effectif ni résultat individuel n’est publié ici. Les résultats scientifiques restent à établir. Ne pas supprimer des lignes isolées des feuilles pour retirer les pilotes : le registre réserve des positions fixes. Toute modification scientifique ultérieure exige une nouvelle version explicite.

## Retour final demandé après le début de la collecte

Le responsable a demandé deux classements finaux : bonnes réponses et temps moyen des bonnes réponses valides, exprimés en pourcentages par rapport aux autres sessions complètes comparables. Les 12 essais d’entraînement sont exclus de la note, du temps moyen et des deux classements ; seuls les 96 essais expérimentaux comptent. Les comparaisons sont disponibles dès qu’il existe une autre référence éligible, sans afficher son effectif. Les égalités restent séparées et ne comptent pas comme meilleures.

Le responsable a également précisé que tout délai dépassé sans réponse doit compter comme incorrect dans la note `C/96`, même en cas d’interruption ultérieure. Le total affiché des réponses incorrectes comprend donc les omissions ; la ligne « dont délai dépassé » en indique le sous-ensemble. Les anticipations et interruptions sont présentées à part, avec une superposition possible entre omission et interruption. Cette règle d’affichage ne modifie pas les taux scientifiques d’erreur et d’omission du protocole gelé, ni les TR bruts.

Cette évolution est versionnée `feedback-1.1`, distinctement de `flanker-touch-1.0`. Elle intervient uniquement après une session complète, sans changer les stimuli, la collecte ni l’analyse déjà approuvée. Le classement d’exactitude exige l’absence d’interruption et d’anticipation ; celui de rapidité exige au moins 12 bonnes réponses valides par condition et utilise la moyenne arrondie à la milliseconde. La nouvelle feuille privée `Feedback` conserve le premier instantané sans noms et les effectifs privés ; les feuilles brutes existantes ne sont pas réécrites. Les détails et limites figurent dans [la spécification du retour final](docs/FEEDBACK-1.1.fr.md).

Le 6 décembre 2026 à 19 h 15, heure de Paris, le récepteur a été mis à jour en version 2 sur le même déploiement et la même URL. Deux requêtes HTTP anonymes `feedback` sur le pilote technique fictif déjà enregistré ont reçu `FEEDBACK` et le même instantané. Aucun nouveau participant n’a été créé ; la lecture de contrôle a confirmé l’identité de toutes les anciennes cellules de `Identity`, `Trials` et `Sessions` avec la copie en mémoire antérieure. La feuille `Feedback` existe dans le fichier privé. L’interface `feedback-1.1` a été publiée sur Pages et vérifiée dans un navigateur d’ordinateur avec une session pilote fictive complète. Aucun nouveau test de cette interface sur smartphone réel n’est attesté.

## Travail restant

- Recueillir au moins dix participations réelles principales exploitables, avec le lien sans `?pilot`.
- Décrire l'échantillon et analyser les données principales selon les règles figées ; tous les résultats restent en attente.
- Après l'évaluation, exécuter les suppressions prévues et ne conserver publiquement que des agrégats.
