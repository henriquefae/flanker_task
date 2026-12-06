# Effet de congruence dans une tâche de Flanker adaptée au smartphone

**HSS_51H05_EP — Approches expérimentales de la cognition, École Polytechnique**  
Responsable : Henrique Galizzi Faé  
Version du rapport : 6 décembre 2026

**État : protocole principal `flanker-touch-1.0` gelé le 6 décembre 2026 et collecte principale en cours après un pilote humain positif sur smartphone. Le responsable signale que des données ont déjà été recueillies ; l’effectif et les résultats scientifiques restent à consolider dans l’environnement privé.** Le responsable a confirmé le fonctionnement sans demander d'ajustement, et les 108 essais de sa session tactile ont été vérifiés dans Google avec les statuts `pilot`, `completed` et `committed`. Les pilotes restent exclus de l'analyse principale. Le [protocole final](PROTOCOL-1.0.fr.md) conserve les paramètres et l'analyse déjà approuvés. `collectionOpen` et `protocolFinalized` sont `true` ; le mode pilote séparé conserve `flanker-touch-0.2-pilot`. Le retour final `feedback-1.1`, demandé après le début de la collecte, est documenté séparément ci-dessous.

## Objectif et fondement scientifique

La question principale est la suivante : des distracteurs incompatibles avec la direction d'une flèche centrale augmentent-ils le temps de réaction et la fréquence des erreurs ? Le participant doit répondre à la direction du seul élément central, en ignorant les éléments voisins. La congruence est manipulée au sein de chaque participant.

L'étude d'Eriksen et Eriksen (1974) utilisait des **lettres** cibles entourées de lettres distractrices et examinait notamment la compatibilité des réponses associées. Le présent projet est une **adaptation avec des flèches**, présentées sur smartphone et associées à des boutons tactiles. Il ne constitue pas une reproduction exacte du matériel ou des conditions de l'étude originale. [Eriksen et Eriksen, 1974](https://doi.org/10.3758/BF03203267).

L'hypothèse est une différence moyenne positive de temps de réaction, incongruent moins congruent. Les taux d'erreur et d'omission sont des mesures secondaires décrites séparément. La direction attendue de l'effet n'est pas annoncée avant la tâche ; elle est expliquée à la fin. L'expérience étudie un comportement dans une situation définie et n'est pas une évaluation clinique.

## Participants et recrutement

L'objectif est de recueillir **au moins dix participations réelles exploitables** pour étudier l'effet de congruence dans un échantillon de convenance, avec un intérêt pour la population étudiante. Le lien est partagé à des amis du responsable. La collecte a commencé selon son signalement. L’effectif et la composition de l’échantillon seront décrits après contrôle privé des données ; aucun profil démographique n’est présumé ici.

La participation est volontaire, après information et accord explicite. Le formulaire demande le nom complet et l'âge en années ; la situation professionnelle est facultative, avec des catégories larges et une possibilité de ne pas répondre. Aucune date de naissance n'est demandée. Ces informations sont conservées dans un fichier privé séparé des essais. Un identifiant aléatoire relie les deux ensembles dans l'environnement privé du responsable.

La démographie servira à décrire l'échantillon. Une dizaine de personnes ne permet pas de soutenir de multiples comparaisons entre professions ou classes d'âge. Le script d'analyse des essais ne lit pas le fichier d'identité ; le responsable établira la description démographique dans son environnement privé et publiera seulement des agrégats qui ne permettent pas d'identifier les personnes.

| Élément à compléter après la collecte | État actuel |
| --- | --- |
| Nombre de participations principales reçues et vérifiées | Collecte en cours ; à consolider dans l’environnement privé, hors pilotes |
| Nombre de sessions complètes | En attente |
| Nombre de participants éligibles à l'analyse principale | En attente |
| Exclusions et motifs, selon les règles définies ci-dessous | En attente |
| Âge : effectif renseigné, moyenne, dispersion et étendue si publiables | En attente |
| Situation professionnelle : effectifs par catégorie si publiables | En attente |
| Répartition des langues de l'interface | En attente |
| Dates de collecte et durée observée | En attente |

## Matériel et procédure

L'application statique utilise HTML, CSS, JavaScript et une copie locale de **jsPsych 8.3.0**, avec un plugin tactile propre au projet. jsPsych organise les étapes ; le plugin présente les stimuli, recueille la première réponse admissible et enregistre les interruptions. Les trois interfaces `pt-BR`, `fr` et `en` partagent les mêmes stimuli, durées et règles de réponse. Les traductions sont centralisées. [Documentation des plugins jsPsych 8](https://www.jspsych.org/v8/overview/plugins/).

La collecte principale est prévue **exclusivement sur smartphone, en orientation portrait**, avec un pouce de chaque côté et deux boutons fixes. Le bouton gauche signifie « flèche centrale vers la gauche » ; le bouton droit signifie « flèche centrale vers la droite ». Dans les fichiers, `f` et `j` sont les codes logiques de ces réponses tactiles, respectivement gauche et droite : ils ne désignent pas des frappes au clavier. Une prévisualisation à la souris sur ordinateur est marquée `pilot` / `mouse-preview` et exclue de la collecte principale.

Le parcours comprend le choix de la langue, la présentation, l'information sur les données, l'accord volontaire, le formulaire, les consignes avec exemples, l'entraînement, les blocs expérimentaux avec pauses, puis l'explication de l'objectif et l'enregistrement. Le participant reçoit la consigne de répondre rapidement en cherchant à être correct. La langue peut être changée avant la phase expérimentale ; elle reste fixe pendant celle-ci.

Le protocole final `flanker-touch-1.0`, conservant les paramètres validés au pilote, comporte **12 essais d'entraînement**, trois de chacun des quatre motifs, puis **96 essais expérimentaux**, répartis en quatre blocs de 24. Chaque bloc contient six exemplaires de chaque motif, dans un ordre aléatoire à l'intérieur du bloc. Il y a donc 48 essais congruents et 48 incongruents, avec autant de cibles gauche que droite dans chaque condition.

| Motif | Direction de la cible centrale | Congruence | Bouton correct | Code |
| --- | --- | --- | --- | --- |
| `>>>>>` | Droite | Congruente | Droite | `j` |
| `<<<<<` | Gauche | Congruente | Gauche | `f` |
| `<<><<` | Droite | Incongruente | Droite | `j` |
| `>><>>` | Gauche | Incongruente | Gauche | `f` |

Chaque essai commence par une fixation centrale d'environ **500 ms**. Le motif reste affiché jusqu'à la première réponse admissible ou jusqu'au délai de **1 500 ms**. Un intervalle vide de **300 ms** précède l'essai suivant. Durant l'entraînement, un retour d'information sur la réponse ou l'omission est affiché pendant **400 ms**, avant l'intervalle. La phase expérimentale n'a pas de retour d'information par essai. Trois pauses libres séparent les quatre blocs.

La taille, la position, le contraste et l'espacement des flèches restent constants à l'intérieur d'une session. Aucun indice de couleur ne signale la condition ou la bonne réponse. La première pression admissible sur un bouton est retenue ; un contact déjà maintenu ou une réponse supplémentaire ne crée pas une nouvelle réponse. Les contacts doivent être relâchés pour commencer la fixation suivante.

Une sortie d'onglet, une perte de focus, un changement d'orientation incompatible ou une interruption volontaire marque l'essai concerné et déclenche une pause. L'essai planifié reste dans le fichier, avec son motif et l'étape de l'interruption ; il n'est pas remplacé silencieusement. La reprise se fait après une action explicite et le relâchement des contacts. Un abandon conserve une session partielle, distincte d'une session complète. Le pilote humain sur smartphone a reçu un retour positif. La durée totale n'a pas été mesurée ; aucun nombre de minutes n'est présenté comme validé. Ce pilote ne démontre pas à lui seul la compréhension de chaque traduction par tous les participants.

## Enregistrement et confidentialité

La [collecte principale est publiée sur GitHub Pages](https://henriquefae.github.io/flanker_task/), qui héberge les fichiers statiques sans recevoir, à lui seul, les réponses. Le lien de recrutement est l'URL de base sans `?pilot` ; le [mode pilote](https://henriquefae.github.io/flanker_task/?pilot) reste séparé. L'application envoie les données des deux modes par POST à un Web App Google Apps Script déployé avec l'autorisation explicite du responsable, exécuté sous son compte et accessible sans connexion des répondants. Deux fichiers Google Sheets distincts sont utilisés : le premier contient l'identité et la démographie ; le second contient les 21 champs d'essais et un registre technique de sessions. Après déploiement, l'accès aux deux fichiers a été vérifié : propriétaire uniquement, sans partage. Leurs identifiants restent dans les propriétés privées du script, jamais dans le site.

Le navigateur ne doit annoncer la réception qu'après un accusé serveur valide. Une vérification de disponibilité ne prouve pas qu'une session a été écrite. Une génération de CSV local ne signifie pas « données envoyées ». Des sauvegardes locales séparées des essais et de l'identité sont proposées ; elles doivent être conservées et transmises par un canal privé. Les mécanismes de validation, de reprise et de prévention des doublons sont documentés dans [le guide du récepteur](../backend/README.md).

**Le déploiement et une réception technique ont été vérifiés dans Google.** Un navigateur réel a reçu `READY`, puis `SAVED` pour une session fictive marquée `pilot` / `mouse-preview`. La vérification privée a confirmé une identité, 108 essais (12 d'entraînement, 96 expérimentaux en quatre blocs équilibrés), une erreur, une omission, une interruption et une session `committed`. Le renvoi du même identifiant et contenu avec un nouveau nonce, par POST HTTP direct anonyme en Python et sans cookies, a de nouveau obtenu `SAVED`, en conservant exactement une session et 108 essais. Le CSV reçu a été lu par l'analyse Python avec `--kind pilot`, hors du dépôt. Ces événements techniques ne fournissent aucun résultat de la collecte principale.

Le pilote humain ultérieur du responsable a également été vérifié : 108 essais, dont 12 d'entraînement et 96 expérimentaux en quatre blocs de 24, par toucher, avec `session_kind: pilot`, `session_status: completed` et registre `committed`. Le responsable a confirmé que l'expérience fonctionnait, sans demander d'ajustement. Ni ce pilote humain ni la session technique ne comptent parmi les participants principaux. Ces enregistrements peuvent rester dans les fichiers privés sous le statut pilote ; il ne faut pas supprimer des lignes isolées, car le registre de réception réserve des positions fixes.

Selon les choix consignés dans [le registre des décisions](../DECISIONS.md), le responsable supprimera les noms après vérification de la collecte, puis les données individuelles après l'évaluation du cours, y compris les copies privées exportées. Cette suppression nécessite son intervention ; elle n'est pas automatisée par le récepteur. Seuls des résultats agrégés seront publiés. Les CSV, fichiers d'identité, identifiants participants et figures individuelles ne doivent entrer ni dans Git ni dans GitHub Pages.

## Retour individuel ajouté après le début de la collecte

Le responsable a demandé un retour final `feedback-1.1` alors que des données avaient déjà été recueillies. Cette version est distincte du protocole expérimental gelé : elle ne change ni les stimuli, ni les durées, ni les réponses, ni les 21 champs bruts, ni le plan d’analyse principal. Le récepteur Google a été mis à jour en version 2 le 6 décembre 2026 à 19 h 15, heure de Paris, sur le même déploiement et la même URL. L’interface `feedback-1.1` a été publiée sur Pages et vérifiée dans un navigateur d’ordinateur avec une session pilote fictive complète. Voir [la spécification complète](FEEDBACK-1.1.fr.md).

La note, la moyenne descriptive et les deux classements portent **exclusivement sur les 96 essais expérimentaux**, jamais sur les 12 essais d’entraînement. La note est le nombre de bonnes réponses valides divisé par 96. Tout délai dépassé sans réponse est incorrect dans cette note, même en cas d’interruption ultérieure ; le total affiché des réponses incorrectes comprend donc les omissions, indiquées comme sous-ensemble. Les anticipations et interruptions sont présentées à part ; une omission peut aussi être une interruption, et les cartes ne constituent pas une partition exclusive. Le temps moyen utilise uniquement les bonnes réponses sans interruption, entre 200 et 1 500 ms ; aucune omission ne reçoit un TR de remplacement.

La comparaison d’exactitude exige une session sans anticipation ni interruption. La comparaison de rapidité exige au moins 12 bonnes réponses valides par condition et compare les moyennes arrondies à la milliseconde. Les références sont d’autres sessions principales 1.0 tactiles, complètes, équilibrées et confirmées. Chaque comparaison devient disponible dès qu’une autre référence éligible existe. Les proportions strictement meilleures et les égalités sont annoncées séparément ; les effectifs de référence ne sont pas affichés. Ces comparaisons volontaires et provisoires ne constituent ni des normes de population ni des évaluations cognitives.

Le premier instantané est conservé sans noms dans la nouvelle feuille privée `Feedback`, avec ses effectifs privés. Ce retour descriptif ne remplace ni l’effet de congruence intra-individuel ni son analyse inférentielle. En particulier, le compteur final d’incorrectes incluant les omissions ne redéfinit pas le taux d’erreur scientifique ci-dessous, qui conserve les seuls essais avec réponse admissible dans son dénominateur. La validation locale actuelle comprend 77 tests JavaScript réussis, dont 27 pour le récepteur et un nouveau test du rendu réel dans les trois langues, ainsi que les 24 tests Python antérieurs, sans changement de l’analyse. Deux requêtes HTTP anonymes sur le pilote technique fictif déjà existant ont également reçu `FEEDBACK` et le même instantané. Aucun nouveau participant n’a été créé. La lecture ultérieure a confirmé que toutes les anciennes cellules de `Identity`, `Trials` et `Sessions` étaient identiques à leur copie en mémoire antérieure. Ces contrôles ne constituent pas une nouvelle validation de l’interface sur smartphone réel.

## Plan d'analyse défini avant la collecte

Les règles ont été approuvées le 6 décembre 2026, conservées sans changement après le pilote positif et figées dans [le protocole final 1.0](PROTOCOL-1.0.fr.md). Elles sont enregistrées dans [la configuration de l'analyse](../analysis/config.json). Aucun filtre ou test ne sera choisi pour obtenir une valeur p favorable.

L'unité d'analyse est **le participant**. Le pilote et les données synthétiques sont analysés séparément et exclus de la collecte principale. Le script exige un choix explicite `--kind main`, `pilot` ou `synthetic`, refuse leur mélange et sépare toujours les versions du protocole et les modalités de réponse. Il n'effectue aucune comparaison entre appareils.

Pour le temps de réaction principal, les essais d'entraînement, les essais interrompus, les erreurs, les omissions et les anticipations sont exclus. Une réponse correcte est admissible si son TR est compris entre **200 et 1 500 ms, bornes incluses**, avec stimulus présenté et sans interruption. Une réponse avant 200 ms est conservée dans les données brutes comme anticipation, mais exclue du TR principal. Une omission garde un TR absent ; elle n'est jamais convertie en 1 500 ms. Aucun autre filtre de valeurs extrêmes n'est ajouté d'après les résultats.

Un participant est éligible au TR principal si sa session comporte les **96 essais expérimentaux planifiés**, y compris les essais interrompus, si chaque bloc respecte l'équilibre prévu et s'il dispose d'au moins **12 réponses correctes admissibles par condition**. Ce minimum est un critère opérationnel, pas une norme universelle. Une session incomplète ou insuffisante reste dans le tableau de qualité avec son motif d'exclusion. Les interruptions sont décrites même lorsque le participant reste éligible. Aucun seuil supplémentaire d'exclusion fondé sur l'exactitude des réponses n'est prévu.

Pour chaque participant \(i\), on calcule la moyenne des TR corrects admissibles de chaque condition, puis :

\[
\Delta_i = \overline{TR}_{i,\,incongruent} - \overline{TR}_{i,\,congruent}.
\]

L'estimation principale est la moyenne des \(\Delta_i\), avec le même poids pour chaque participant. Le test t apparié bilatéral contre une différence nulle, au seuil de 0,05, est équivalent au test t à un échantillon sur ces différences. L'IC à 95 % est construit avec l'erreur standard des différences et la loi t à \(n-1\) degrés de liberté. Les essais ne sont donc pas traités comme des participants indépendants. [Documentation SciPy du test t apparié et de son IC](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_rel.html).

L'inférence suppose notamment l'indépendance entre participants et une distribution des différences compatible avec l'approximation normale ; elle ne suppose pas que tous les TR bruts soient normaux. Avec un petit effectif, asymétrie et observations extrêmes peuvent peser sur le test et l'IC. Les différences individuelles seront inspectées graphiquement et ces limites discutées, sans choisir ensuite un autre test selon sa significativité. Avec moins de deux participants admissibles, ou un test dégénéré par des différences toutes identiques, le programme indique son état et ne fabrique pas une valeur p. Dix personnes ne garantissent pas la détection de l'effet.

Les mesures secondaires utilisent les dénominateurs suivants, pour chaque participant et chaque condition :

| Mesure | Numérateur | Dénominateur |
| --- | --- | --- |
| Taux d'erreur parmi les réponses admissibles | Réponses incorrectes, sans interruption, avec TR entre 200 et 1 500 ms | Toutes les réponses, correctes ou incorrectes, sans interruption et dans ces mêmes bornes |
| Taux d'omission | Absence de réponse avant le délai, sans interruption | Tous les essais expérimentaux dont le stimulus a été présenté sans interruption |
| Taux d'anticipation | Réponses avant 200 ms, sans interruption | Tous les essais expérimentaux dont le stimulus a été présenté sans interruption |
| Interruptions | Essais marqués `interrupted` | Comptages séparés ; ne pas les confondre avec des omissions |

Les moyennes de groupe des taux donnent le même poids à chaque participant éligible au TR principal. Les différences incongruent moins congruent sont aussi décrites en proportions ou en points de pourcentage. Les tableaux conservent les numérateurs et dénominateurs, y compris pour les cas exclus de l'inférence. Ces mesures secondaires sont descriptives, sans tests supplémentaires de significativité.

Les figures privées prévues montrent les moyennes congruente et incongruente reliées pour chaque participant, les différences individuelles avec la moyenne et son IC, et les taux d'erreur et d'omission. Elles servent à la vérification et à l'interprétation ; seules des présentations agrégées seront sélectionnées pour la publication.

## Résultats réels

**Collecte en cours, résultats principaux en attente : aucune estimation de l’effet principal n’est présentée ici.** Le responsable indique que des données ont déjà été recueillies ; elles restent à consolider et à analyser selon les règles figées. Aucun effectif ni résultat individuel n’est publié dans cet état du rapport. Les données synthétiques et les deux pilotes servent aux vérifications ; ils ne remplissent aucune case d’estimation de ce tableau.

| Résultat de la collecte principale | Valeur |
| --- | --- |
| Effectif analysé après exclusions | En attente |
| TR moyen congruent, moyenne des moyennes individuelles | En attente |
| TR moyen incongruent, moyenne des moyennes individuelles | En attente |
| Différence moyenne incongruent − congruent, en ms | En attente |
| IC à 95 % de cette différence | En attente |
| Test t apparié : t, degrés de liberté, p bilatérale | En attente |
| Taux d'erreur moyens, congruent et incongruent | En attente |
| Différence des taux d'erreur, en points de pourcentage | En attente |
| Taux d'omission moyens, congruent et incongruent | En attente |
| Anticipations, interruptions et exclusions | En attente |

Après la collecte, la discussion distinguera l'ampleur estimée, son incertitude et les informations apportées par les erreurs et omissions. Une valeur p élevée ne démontrera pas l'absence d'effet ; une valeur faible ne supprimera pas les limites d'échantillonnage et de mesure. Aucune conclusion empirique n'est formulée dans cette version.

## Limites prévues

L'échantillon sera petit et recruté par convenance. La participation d'amis, l'absence de sélection aléatoire et les éventuelles exclusions limiteront la généralisation. La tâche courte et le nombre de TR admissibles par personne limitent la précision. Les paramètres approuvés ont été conservés après le retour positif du pilote ; sa durée totale n'a pas été mesurée.

La collecte distante ne contrôle pas complètement le bruit, les notifications, la posture ou les distractions. Les smartphones peuvent différer par l'écran, le navigateur, le système et la détection tactile. La taille physique des flèches et la distance de vision ne sont pas mesurées. Le protocole est constant dans l'application, mais les conditions physiques ne sont pas identiques entre appareils. L'équilibrage des cibles gauche et droite ne supprime pas toutes les différences motrices entre pouces.

Les horodatages du navigateur et `requestAnimationFrame` renseignent l'exécution logicielle. Ils ne mesurent pas directement l'apparition physique des pixels ni le délai matériel entre le contact du doigt et l'événement reçu. `fixation_actual_ms` sert à décrire l'intervalle observé par le logiciel, sans constituer une mesure photométrique de l'affichage. Aucune précision physique en millisecondes n'est revendiquée.

Le matériel à flèches, les réponses tactiles et l'environnement distant diffèrent de l'étude originale. Les trois langues utilisent un protocole identique, mais leur compréhension doit être vérifiée. L’ajout d’un retour comparatif après le début de la collecte est une évolution de l’expérience de participation : même affiché après la dernière réponse, il peut être évoqué entre volontaires et modifier les attentes de personnes recrutées ultérieurement. Cette évolution doit rester documentée sans modifier les filtres ni ajouter de tests après examen des résultats.

## Reproduction et état de validation

Depuis la racine du projet, installer les dépendances Python et servir le site localement :

```powershell
python -m pip install -r requirements.txt
python -m http.server 8001 --bind 127.0.0.1 --directory site
```

La prévisualisation locale sur ordinateur est accessible à `http://127.0.0.1:8001/?pilot`. Le site initial 1.0, la réception Google et le pilote humain antérieur sur smartphone ont été vérifiés. La nouvelle interface de retour n’a pas encore cette validation sur smartphone réel. La collecte principale 1.0 utilise l'URL de base sans `?pilot`. Le déploiement publie uniquement `site/` ; les autres dossiers, les données privées et les sorties individuelles ne doivent pas être copiés sur GitHub Pages.

Pour analyser des exports réels, préparer hors du dépôt une copie des 21 colonnes de la feuille d'essais, contenant uniquement la collecte principale validée dans le registre serveur. Ne pas modifier l'ordre ou les lignes des feuilles de stockage en cours de collecte pour préparer l'analyse. Adapter les chemins privés suivants :

```powershell
python -m analysis.analyze --input 'C:\donnees-privees\flanker\main' --output 'C:\donnees-privees\flanker\analyse-main' --kind main
```

Le script produit `quality.csv`, `participant_conditions.csv`, `paired_differences.csv`, `summary.json`, des figures et un compte rendu en français. Ces sorties restent privées. Un dossier d'entrée existant mais vide produit un compte rendu indiquant que les résultats sont en attente, sans estimation inventée. Voir [le guide d'analyse](../analysis/README.md) et [le dictionnaire des données](DATA_DICTIONARY.fr.md).

Pour vérifier le fonctionnement avec des données explicitement synthétiques et séparées des données réelles :

```powershell
python -m analysis.generate_synthetic --output 'C:\donnees-privees\flanker\synthetic-input' --participants 10
python -m analysis.analyze --input 'C:\donnees-privees\flanker\synthetic-input' --output 'C:\donnees-privees\flanker\synthetic-analysis' --kind synthetic
python -m unittest discover -s tests -p 'test_*.py' -v
node --test tests/*.test.cjs backend/receiver.test.cjs
```

Les tests vérifient notamment l'équilibre, la correspondance cible/réponse, les traductions, les interruptions, les exportations, les calculs appariés et le récepteur simulé. La validation antérieure à `feedback-1.1` comptait 55 tests JavaScript et 24 tests Python approuvés ; elle ne suffit pas à valider le nouveau retour comparatif. Le premier envoi technique vers Google a été refusé à cause d'une collision entre l'indice d'essai de jsPsych et l'indice planifié de la tâche ; la fonction de rappel restaure désormais ce dernier. Un test de régression utilise la fonction de rappel réelle de jsPsych. Aucune donnée de participant réel n'était concernée. L'envoi corrigé a été confirmé dans le navigateur et dans Google ; le renvoi HTTP anonyme a confirmé l'absence de doublon. Le pilote humain sur téléphone a ensuite été terminé, reçu et confirmé positivement par le responsable.

Restent à effectuer : consolider l’effectif réel, poursuivre la collecte vers l’objectif d’au moins dix participations exploitables, décrire l’échantillon et analyser les données selon le protocole figé. Le site et le récepteur sont publiés, le pilote humain est conclu et la collecte est en cours. Aucun résultat scientifique principal n’est présenté ici. Le récepteur mis à jour pour `feedback-1.1` a été contrôlé ; la nouvelle publication Pages a été vérifiée sur ordinateur ; une vérification complémentaire sur smartphone réel reste à effectuer.

## Références

Eriksen, B. A., & Eriksen, C. W. (1974). *Effects of noise letters upon the identification of a target letter in a nonsearch task*. Perception & Psychophysics, 16, 143–149. [https://doi.org/10.3758/BF03203267](https://doi.org/10.3758/BF03203267).

jsPsych. *Plugins, documentation de la version 8*. [Documentation technique](https://www.jspsych.org/v8/overview/plugins/).

SciPy. *scipy.stats.ttest_rel : test t pour échantillons liés*. [Documentation de la méthode et de l'intervalle de confiance](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_rel.html).
