# Retour final individuel — feedback-1.1

Cette évolution a été demandée **après le début de la collecte principale**. Le responsable a indiqué que des données avaient déjà été recueillies ; aucun effectif, identifiant ou résultat individuel de cette collecte n’est publié ici. Le constat historique d’un effectif nul au moment du gel du 6 décembre 2026 reste conservé dans [le registre de vérification](VERIFICATION.md) et [le protocole gelé](PROTOCOL-1.0.fr.md).

`feedback-1.1` versionne uniquement le retour final. Le protocole expérimental reste `flanker-touch-1.0` : stimuli, séquence, durées, consignes, équilibre, 21 champs bruts et analyse scientifique restent identiques. Les informations nouvelles apparaissent **seulement après la fin d’une session complète**. Une session partielle ne reçoit ni note ni classement. Le récepteur Google a été mis à jour sur le même déploiement et la même URL. L’interface `feedback-1.1` a été publiée sur Pages et vérifiée dans un navigateur d’ordinateur avec une session pilote fictive complète.

## Périmètre du calcul

**La note, le temps moyen et les deux classements reposent exclusivement sur les 96 essais expérimentaux. Les 12 essais d’entraînement sont exclus de tous ces calculs.** Le fait que la réception complète contienne 108 essais ne change pas ce périmètre.

Un résultat valide suppose une session complète et équilibrée. Les comptages portent sur les essais expérimentaux :

- `O` : toute absence de réponse ayant atteint le délai, **y compris lorsqu’une interruption survient ensuite**, par exemple pendant l’intervalle ;
- `I` : tout essai interrompu, y compris un essai déjà compté dans `O` ;
- `A` : réponse avant 200 ms, sans interruption ni omission ;
- `C` ou `E` : réponse respectivement correcte ou incorrecte, avec stimulus présenté, sans interruption ni omission et avec **200 ≤ TR ≤ 1 500 ms**, bornes incluses.

La note correspond à `100 × C / 96`. **Tout délai dépassé sans réponse compte comme une réponse incorrecte et réduit la note**, même si une interruption est enregistrée ensuite. Le compteur affiché `errors` vaut `E + O`, et le compteur `omissions` vaut `O` : les omissions sont un sous-ensemble des réponses incorrectes affichées, pas un total à leur ajouter. L’interface indique « dont délai dépassé » et présente les interruptions à part.

Les compteurs ne sont donc pas tous exclusifs : une omission suivie d’une interruption figure dans `errors`, `omissions` et `interruptions`. Le champ interne `interrupted_omissions` compte l’intersection `O ∩ I`. Les invariants sont `C + errors + A + I - interrupted_omissions = 96` et `omissions ≤ errors`. Il ne faut pas additionner simplement les cartes de l’interface pour retrouver 96.

Les données brutes conservent leurs conventions : une omission reste `omission: true`, `correct: false` et un TR absent. Aucun délai dépassé n’est remplacé par un TR de 1 500 ms. Les anticipations et interruptions restent distinctes dans le retour final.

Le temps moyen est la moyenne des TR des seuls `C`, toutes conditions expérimentales réunies. Il est absent lorsqu’aucune bonne réponse valide ne permet de le calculer. Il est arrondi à la milliseconde **pour l’affichage et la comparaison de rapidité**. Les TR individuels ne sont pas arrondis avant le filtrage à 200 ms ; les données et l’analyse scientifique conservent leur précision.

## Deux classements distincts

Les deux comparaisons utilisent uniquement d’autres sessions **`main`, `flanker-touch-1.0`, `touch`, complètes, équilibrées et confirmées `committed`**. La session courante est exclue de son propre groupe de référence. Les pilotes, prévisualisations à la souris, données synthétiques et sessions partielles ne servent jamais de références.

| Comparaison | Éligibilité supplémentaire de la session et des références | Pourcentage annoncé comme meilleur |
| --- | --- | --- |
| Bonnes réponses | Aucune interruption ni anticipation : `I = A = 0`. Les omissions restent incorrectes dans la note `C/96`. | Proportion des autres sessions dont la note est **strictement inférieure**. |
| Rapidité | Au moins 12 bonnes réponses valides dans chacune des deux conditions. Les interruptions ou anticipations dans d’autres essais sont permises, mais exclues du TR. | Proportion des autres sessions dont le temps moyen arrondi à la milliseconde est **strictement supérieur**, donc plus lent. |

Chaque comparaison devient disponible dès qu’il existe au moins une autre session éligible pour cette mesure. Les deux groupes de référence peuvent différer. Si aucune référence n’est disponible, ou si la session n’est pas éligible, l’interface affiche cet état sans inventer de pourcentage.

Pour chaque mesure, le pourcentage d’égalité est fourni séparément. Les égalités ne sont ni comptées comme meilleures ni créditées pour moitié. Pour la rapidité, l’égalité porte sur les moyennes arrondies à la milliseconde. L’interface n’affiche **aucun effectif de référence, position ordinale, nom, identifiant d’autrui ou tableau nominatif**. Les effectifs restent privés dans le registre du serveur.

Ces pourcentages décrivent les sessions d’un groupe volontaire au moment de la préparation. Ils sont provisoires, sans échantillonnage représentatif ni étalonnage. Ils ne constituent ni une norme de population, ni une mesure générale des capacités cognitives, ni une évaluation clinique.

## Réception, instantané et confidentialité

Le retour comparatif est demandé uniquement **après `SAVED`**, par un nouveau POST `action: 'feedback'` utilisant le même contenu complet et les mêmes identifiants que la soumission acceptée. Le serveur vérifie la session enregistrée et son empreinte avant de répondre `FEEDBACK`. Une absence ou une panne de ce retour ne remet pas en cause un enregistrement déjà confirmé `SAVED` ; le résultat local reste distinct de la comparaison serveur.

Une nouvelle feuille privée **`Feedback`**, dans le fichier des essais, conserve le premier instantané préparé. Elle est créée lors de la première demande de retour vérifiée. Aucune ligne ni colonne des feuilles existantes `Identity`, `Trials` et `Sessions` n’est réécrite pour ajouter cette fonctionnalité. Les sessions principales antérieures peuvent servir de références si elles sont éligibles, sans modifier leurs données brutes ni les présenter comme de nouveaux envois.

Les colonnes privées de `Feedback` sont :

```text
submission_id, participant_id, payload_hash, feedback_version, prepared_at,
accuracy_reference_n, accuracy_lower, accuracy_ties,
speed_reference_n, speed_slower, speed_ties, feedback_json
```

Les identifiants sont aléatoires ; les effectifs et comptages de référence restent privés. `feedback_json` contient les résultats propres de la session et les comparaisons agrégées, sans nom ni essai brut. La réponse destinée au participant n’expose pas les effectifs de référence. Cette feuille demeure une donnée individuelle privée : elle reste hors de Git et de GitHub Pages et relève de la même suppression après l’évaluation du cours que les autres données individuelles.

La première préparation fixe la version `feedback-1.1`, l’horodatage et les comparaisons. Une nouvelle demande identique renvoie ce même instantané, même si d’autres sessions ont été reçues entre-temps. Le groupe de référence ne constitue donc pas un classement recalculé en permanence. Les renvois ne doivent créer ni doublon de soumission ni nouvel instantané pour la même préparation.

## Distinction avec l’analyse scientifique gelée

Le compteur final `errors = E + O` répond au choix de compter tous les délais dépassés comme incorrects dans la note, y compris en cas d’interruption ultérieure. Il **ne redéfinit pas** le taux d’erreur scientifique du protocole 1.0 : celui-ci reste `E / (C + E)` parmi les réponses sans interruption dans les bornes de TR, tandis que le taux d’omission conserve son dénominateur propre et exclut les essais interrompus. Les omissions ne sont jamais introduites dans le TR moyen.

La comparaison de rapidité porte sur une moyenne descriptive globale. Elle ne remplace ni les moyennes par condition, ni la différence intra-individuelle incongruent moins congruent, ni le test t apparié et son intervalle de confiance. Aucun seuil d’exclusion ou choix de test n’est modifié pour améliorer les classements.

L’ajout de ce retour après le début de la collecte doit être mentionné dans le rapport. Il ne modifie aucun essai déjà réalisé et n’intervient pas avant la dernière réponse de la session courante. Des échanges entre volontaires peuvent toutefois modifier les attentes de personnes recrutées ultérieurement ; cette évolution de l’expérience de participation doit rester documentée. Elle n’introduit pas de nouvelle comparaison statistique après coup.

## Validation et mise en service

Les vérifications doivent couvrir les trois langues, les 96 essais expérimentaux sans entraînement, tous les délais dépassés comptés dans `errors`, leur éventuelle superposition avec une interruption ultérieure, les égalités, l’absence de référence, l’éligibilité propre à chaque mesure, les sessions partielles et pilotes, ainsi que l’absence d’effectifs de référence dans les réponses publiques. Le serveur doit aussi préserver les données existantes et renvoyer le même instantané lors des nouvelles tentatives.

La validation locale actuelle comprend 77 tests JavaScript réussis, dont 27 pour le récepteur et un nouveau test du rendu réel dans les trois langues, ainsi que les 24 tests Python antérieurs, sans changement de l’analyse. L’intégration vérifie `SAVED`, la requête distincte `FEEDBACK`, les deux pourcentages et l’identité des cellules brutes avant et après. La vérification publique indique 14 fichiers, 141 contrôles réussis et aucun échec.

Le récepteur a été mis à jour en version 2 le 6 décembre 2026 à 19 h 15, heure de Paris, sur le même déploiement et la même URL. Ses 657 lignes ont été contrôlées dans l’éditeur avec l’empreinte SHA-256 `cc68502d03b83bf86f3129ffffea620bd8d6fd78dee19528866d9a95b6171e93`. Deux requêtes HTTP anonymes visant le pilote technique fictif déjà enregistré ont retourné `FEEDBACK` et le même instantané, sans créer de participant. Toutes les anciennes cellules de `Identity`, `Trials` et `Sessions` ont été comparées à la copie en mémoire antérieure et trouvées identiques ; la nouvelle feuille privée `Feedback` existe.

La publication Pages a abouti après la réexécution d’un échec de déploiement. Une session pilote fictive complète sur le site publié a permis de vérifier la note, les compteurs d’erreur et de délai dépassé, le temps moyen et les deux encadrés de classement réservés aux sessions principales. L’interface a confirmé `SAVED` après un renvoi. Cette vérification sur ordinateur ne constitue pas un nouveau pilote humain sur smartphone réel. Aucun effectif ni résultat individuel de la collecte principale n’est attesté par ce document.
