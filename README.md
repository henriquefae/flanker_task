# Flanker mobile — HSS_51H05_EP

Expérience comportementale proposée en portugais, en français et en anglais, accompagnée d’une présentation et d’un rapport scientifiques en français. Elle est conçue pour un smartphone tenu à la verticale, avec des réponses tactiles.

**État actuel :** la collecte principale est en cours avec le protocole `flanker-touch-1.0`, figé le 6 décembre 2026 après le retour positif du pilote effectué sur le téléphone du responsable. Des données ont déjà été recueillies, selon le responsable ; aucun effectif ni résultat individuel n’est publié ici. L’analyse scientifique reste à réaliser sur les exports privés. La session humaine pilote a été reçue dans Google avec 108 essais et les valeurs `touch`, `pilot`, `completed` et `committed`. La réception technique et le renvoi sans duplication ont également été vérifiés. Les pilotes restent exclus de l’analyse principale.

Le code est publié dans le dépôt [henriquefae/flanker_task](https://github.com/henriquefae/flanker_task). Partagez [le lien de la collecte principale](https://henriquefae.github.io/flanker_task/) avec vos amis, **sans `?pilot`**. Le [pilote distinct](https://henriquefae.github.io/flanker_task/?pilot) reste accessible et exclu de l’analyse principale. La [présentation scientifique](https://henriquefae.github.io/flanker_task/project.html) est également publiée ; évitez de la montrer avant la tâche, car elle présente l’hypothèse.

## Ouvrir la prévisualisation

Depuis le dossier du projet, avec Python installé :

```powershell
python -m http.server 8001 --bind 127.0.0.1 --directory site
```

Ouvrez [le pilote local](http://127.0.0.1:8001/?pilot) ou [la présentation scientifique](http://127.0.0.1:8001/project.html). Cette adresse fonctionne uniquement sur l’ordinateur qui exécute le serveur. Pour partager l’expérience, utilisez le lien public de la collecte principale indiqué ci-dessus. Consultez [le guide de publication](docs/PUBLISHING.fr.md) pour les mises à jour ultérieures.

La prévisualisation sur ordinateur accepte la souris, identifiée par `mouse-preview` ; la collecte principale exige un smartphone et des réponses tactiles. Utilisez une identité fictive lors des vérifications techniques. Les pilotes n’entrent jamais dans l’analyse principale.

Le serveur doit desservir **uniquement `site/`**, comme dans la commande ci-dessus. Les données réelles et les résultats individuels doivent rester en dehors de ce dossier et du dépôt, dans des emplacements privés. `.gitignore` constitue seulement une protection supplémentaire.

## Protocole retenu

- 12 essais d’entraînement, avec trois présentations de chaque configuration et un retour de 400 ms.
- 96 essais expérimentaux répartis en quatre blocs de 24, sans retour après chaque essai.
- Dans chaque bloc : six présentations de `>>>>>`, `<<<<<`, `<<><<` et `>><>>`, dans un ordre aléatoire.
- Fixation d’environ 500 ms ; première réponse valide dans un délai de 1 500 ms ; intervalle de 300 ms.
- Téléphone à la verticale, deux boutons fixes, pouces gauche et droit. Dans les données, `f/j` sont les codes des boutons et ne désignent pas des touches physiques.
- Les interruptions sont enregistrées et la tâche est mise en pause avant l’essai suivant. L’essai concerné n’est pas répété silencieusement.
- L’hypothèse est expliquée uniquement à la fin. La participation est volontaire, sans visée diagnostique.

Version principale figée : [`flanker-touch-1.0`](docs/PROTOCOL-1.0.fr.md), avec les paramètres et l’analyse déjà approuvés. Le pilote conserve `flanker-touch-0.2-pilot` et les mêmes paramètres. La durée totale n’a pas été mesurée ; aucune estimation en minutes n’est donc validée. Toute modification ultérieure substantielle nécessite une nouvelle version et une mise à jour coordonnée du protocole, du récepteur, de l’analyse, des traductions et de la documentation.

## Recevoir automatiquement les données

Suivez les instructions de [backend/README.md](backend/README.md). Le récepteur est déployé et utilise deux classeurs Google Sheets privés et distincts : l’un pour l’identification, l’autre pour les essais. Les autorisations ont été contrôlées après le déploiement : accès réservé au propriétaire, sans partage. Le site ne reçoit que l’URL publique `/exec` ; les identifiants privés des classeurs ne figurent jamais dans le code public.

L’interface ne confirme l’envoi qu’après réception de l’accusé du serveur. Les téléchargements sont des sauvegardes facultatives et ne constituent pas un envoi. En l’absence de connexion ou d’accusé de réception, il est possible de réessayer tant que la page reste ouverte, sans dupliquer les enregistrements. Aucune récupération automatique n’est prévue après la fermeture ou le rechargement de l’onglet.

Les réponses `READY` et le premier `SAVED` ont été confirmés dans un navigateur réel. Une session technique `pilot` / `mouse-preview`, avec une identité fictive, a produit un enregistrement privé d’identification et 108 essais : 12 d’entraînement et 96 expérimentaux, répartis en quatre blocs équilibrés. Le renvoi a été effectué en Python par un POST HTTP direct, anonyme et sans cookies, avec le même contenu et un nouveau nonce : il a renvoyé `SAVED`, en conservant une seule session `committed` et les mêmes 108 essais. Le CSV reçu a été lu par l’analyse avec `--kind pilot`, dans un dossier privé hors de Git. Ce test ne compte pas comme un participant réel.

Le responsable a terminé le pilote humain sur smartphone et a indiqué qu’il fonctionnait, sans demander d’ajustements. L’enregistrement a été contrôlé : 12 essais d’entraînement et 96 essais expérimentaux, répartis en quatre blocs de 24, avec des réponses tactiles. Le protocole final est consigné et la configuration de la collecte principale utilise `protocolFinalized: true`, `collectionOpen: true` et `finalProtocolVersion: 'flanker-touch-1.0'`. La session humaine pilote reste de type `pilot` et exclue de l’analyse principale.

## Retour final individuel — feedback-1.1

L’évolution `feedback-1.1`, demandée après le début de la collecte, ajoute une note, un temps moyen et deux classements séparés, affichés uniquement à la fin d’une session complète. **Tous reposent seulement sur les 96 essais expérimentaux ; les 12 essais d’entraînement sont exclus.** La note est le nombre de bonnes réponses valides divisé par 96. Tout délai dépassé sans réponse compte comme incorrect et réduit la note, même en cas d’interruption ultérieure ; le compteur de délais dépassés est déjà inclus dans les réponses incorrectes. Les interruptions sont présentées à part et peuvent recouper ces délais dépassés : les cartes ne doivent pas être additionnées simplement.

Les classements expriment des pourcentages stricts par rapport aux autres sessions principales comparables ; les égalités sont annoncées séparément. Aucun effectif de référence n’est affiché. La rapidité utilise uniquement les bonnes réponses de 200 à 1 500 ms sans interruption, avec au moins 12 par condition pour être classée. Cette comparaison volontaire et provisoire n’est ni une norme de population ni une évaluation cognitive. Voir [la spécification du retour final](docs/FEEDBACK-1.1.fr.md).

Cette version du retour reste séparée du protocole 1.0, des 21 champs bruts et de l’analyse scientifique. La nouvelle feuille privée `Feedback` conserve un instantané sans noms ; les effectifs de référence restent privés. Le récepteur a été mis à jour sur le même déploiement et la même URL. Deux requêtes HTTP anonymes sur le pilote technique fictif déjà enregistré ont confirmé `FEEDBACK` et un instantané identique, sans créer de participant ; les anciennes cellules ont été conservées. L’interface `feedback-1.1` a été publiée sur Pages et vérifiée dans un navigateur d’ordinateur avec une session pilote fictive complète.

## Analyse reproductible

Règles approuvées avant la collecte : moyenne des temps de réaction (TR), par participant et par condition, en ne retenant que les réponses correctes avec un TR compris entre 200 et 1 500 ms ; exclusion de l’entraînement et des interruptions ; 96 essais planifiés et au moins 12 TR admissibles dans chaque condition ; test t apparié bilatéral et intervalle de confiance à 95 %. Les erreurs, les omissions et les anticipations sont décrites séparément. L’unité d’analyse est le participant.

```powershell
python -m pip install -r requirements.txt
python -m analysis.analyze --input 'CHEMIN_PRIVE_DES_CSV' --output 'CHEMIN_PRIVE_DE_L_ANALYSE' --kind main
```

Les chemins sont des exemples à remplacer par des emplacements privés en dehors du dépôt. Exportez uniquement l’onglet `Trials` de Google Sheets au format CSV. N’incluez pas le classeur d’identification dans cette entrée. Le programme refuse les fichiers d’identification, les colonnes inconnues, les doublons et les données dont le type diffère de `--kind`.

Consultez [le guide d’analyse](analysis/README.md), [le dictionnaire des données](docs/DATA_DICTIONARY.fr.md), [le rapport](docs/REPORT.fr.md) et [le registre des décisions](DECISIONS.md). Les résultats individuels et les graphiques produits restent privés ; ne publiez que des résultats agrégés après vérification.

## Vérification

```powershell
node --test tests/*.test.cjs backend/receiver.test.cjs
python -m unittest discover -s tests -p 'test_*.py'
python tools/verify_public.py --release
```

La validation locale actuelle comprend **77 tests JavaScript réussis, dont 27 pour le récepteur**, et les **24 tests Python** antérieurs, sans modification de l’analyse. Ils portent notamment sur l’équilibre, la direction centrale, la première réponse, le contact tactile maintenu, les omissions, les interruptions, les traductions, le CSV, l’analyse au niveau des participants et les deux classements. Un nouveau test vérifie le rendu réel dans les trois langues. L’intégration vérifie `SAVED`, puis la requête distincte `FEEDBACK`, les deux pourcentages et l’absence de modification des cellules brutes. La frontière publique conserve 14 fichiers, 141 contrôles réussis et aucun échec. Le récepteur Google mis à jour a aussi été vérifié par deux requêtes anonymes sur le pilote fictif existant ; cela ne constitue pas un nouveau test de l’interface sur smartphone réel. La nouvelle publication Pages et le résultat final du pilote fictif ont été vérifiés dans un navigateur d’ordinateur. Voir [le registre de vérification](docs/VERIFICATION.md).

## Organisation

| Dossier | Contenu |
| --- | --- |
| `site/` | Seul dossier transmis à GitHub Pages. HTML, CSS, JS et jsPsych 8.3.0 local. |
| `backend/` | Récepteur Apps Script et instructions de déploiement ; sans identifiants d’accès ni données. |
| `analysis/` | Analyse Python et générateur distinct de données synthétiques. |
| `docs/` | Rapport, dictionnaire, publication et vérifications. |
| `tests/` | Tests du protocole, de l’interface, du récepteur et de l’analyse. |
| `tools/` | Vérification structurelle du dossier public. |

## Référence

Eriksen, B. A., & Eriksen, C. W. (1974). *Effects of noise letters upon the identification of a target letter in a nonsearch task*. Perception & Psychophysics, 16, 143–149. [DOI](https://doi.org/10.3758/BF03203267). L’étude originale utilisait des lettres ; ce projet est une adaptation avec des flèches et des réponses tactiles.

Documentation technique : [plugins jsPsych v8](https://www.jspsych.org/v8/overview/plugins/), [Applications Web Apps Script](https://developers.google.com/apps-script/guides/web), [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site). La licence MIT de jsPsych se trouve dans `site/vendor/jspsych-LICENSE.txt`.
