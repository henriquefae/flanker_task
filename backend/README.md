# Réception privée avec Google Apps Script

Ce serveur reçoit les données par POST et les enregistre dans deux fichiers de calcul distincts du compte Google du responsable de l'étude. Le fichier contenant la feuille `Identity` conserve le nom complet, l'âge et la situation professionnelle ; la feuille `Trials`, dans le second fichier, contient uniquement les 21 colonnes expérimentales. Une feuille `Sessions`, dans ce second fichier, assure le suivi de la réception. Aucun de ces fichiers ne doit être publié, partagé par lien ou ajouté au dépôt.

**État :** récepteur déployé comme application Web, exécuté sous le compte du propriétaire et accessible à « Tout le monde », conformément à l'autorisation explicite du responsable. `READY` et le premier `SAVED` ont été vérifiés dans un navigateur réel ; le renvoi sans duplication a été vérifié par POST HTTP anonyme en Python, sans cookies. Les enregistrements ont été contrôlés dans Google. Les deux fichiers sont accessibles uniquement au propriétaire, sans partage. Le pilote humain sur smartphone a été achevé, avec un retour positif et un enregistrement confirmé. Le protocole principal `flanker-touch-1.0` a été gelé le 6 décembre 2026 et la collecte principale a été ouverte.

## Vérification de la réception effectuée

Une session technique fictive, marquée `pilot` / `mouse-preview`, a été reçue et contrôlée : une ligne d'identité, 108 essais (12 d'entraînement et 96 expérimentaux), quatre blocs équilibrés de 24 et une session `committed`. Le test comprenait une réponse incorrecte, une omission et une interruption. Le renvoi du même identifiant et du même contenu avec un nouveau nonce, par POST HTTP direct anonyme en Python et sans cookies, a retourné `SAVED`, sans créer une autre identité, une autre session ou des essais supplémentaires. Le CSV effectivement reçu a été exporté vers un dossier privé hors du Git et lu par l'analyse Python avec `--kind pilot`.

Le premier envoi technique a été rejeté à cause d'une collision entre le `trial_index` de jsPsych et l'indice planifié de la tâche. La fonction de rappel restaure désormais l'indice planifié ; un test de régression exerce la fonction de rappel réelle de la version locale de jsPsych. Le rejet concernait une vérification fictive, sans perte de données d'un participant réel. L'envoi corrigé et le renvoi ont été confirmés dans Google.

Une seconde session, correspondant au pilote humain du responsable sur smartphone, a également été confirmée : 108 essais, 12 d'entraînement, 96 expérimentaux en quatre blocs de 24, `input_method: touch`, `session_kind: pilot`, `session_status: completed` et registre `committed`. Le responsable a indiqué que l'expérience fonctionnait, sans demander d'ajustement ; la durée totale n'a pas été mesurée.

Les deux pilotes restent exclus de la collecte principale et peuvent être conservés avec ce marquage. Ne pas supprimer de lignes isolées pour les retirer : le registre des sessions réserve des positions fixes. La collecte principale est en cours et le responsable signale que des données ont déjà été reçues ; aucun effectif ni résultat individuel n’est publié ici. Le pilote conserve `flanker-touch-0.2-pilot` ; la collecte principale utilise la version finale [`flanker-touch-1.0`](../docs/PROTOCOL-1.0.fr.md).

## Configuration par le propriétaire — reproduction ou nouveau déploiement

1. Ouvrir [Google Apps Script](https://script.google.com/), créer un projet indépendant et remplacer `Code.gs` par le fichier de ce dossier. Utiliser l'environnement d'exécution V8.
2. Dans **Paramètres du projet → Propriétés du script**, créer `ALLOWED_ORIGIN` avec l'origine exacte du site, sans chemin ni barre oblique finale. Pour GitHub Pages, utiliser `https://VOTRE-COMPTE.github.io` en remplaçant `VOTRE-COMPTE` par le nom du compte ; le nom du dépôt ne fait pas partie de l'origine. Pour un test local, utiliser l'origine exacte, par exemple `http://localhost:8000`.
3. Exécuter `setupStudy` dans l'éditeur et autoriser l'accès demandé à Google Sheets. La fonction crée deux fichiers de calcul et conserve leurs identifiants exclusivement dans les propriétés `IDENTITY_SPREADSHEET_ID` et `TRIALS_SPREADSHEET_ID`. Elle peut être exécutée à nouveau sans créer de copies lorsque les identifiants existent déjà. Si une exécution est interrompue pendant la création, vérifier les fichiers dans Drive avant de recommencer.
4. Dans Drive, ouvrir les deux fichiers créés et vérifier que l'accès général est **Limité**, avec un accès réservé au compte responsable. Utiliser un compte et un dossier privés ; les politiques institutionnelles peuvent modifier les paramètres de partage par défaut. Ne pas déplacer les fichiers dans un dossier partagé.
5. Sélectionner **Déployer → Nouveau déploiement → Application Web**, exécuter en tant que **Vous/propriétaire**, avec un accès pour **Tout le monde**. Le compte ou l'administrateur institutionnel peut empêcher l'accès anonyme ; dans ce cas, ce déploiement n'est pas prêt pour une collecte par lien.
6. Copier l'URL se terminant par `/exec` dans la configuration publique de l'expérience. Seule cette URL doit figurer dans le site. Ne jamais copier les identifiants des fichiers de calcul, les jetons OAuth ou les propriétés privées. L'adresse `/dev` fonctionne uniquement pour les éditeurs et ne convient pas au recrutement.
7. Après une modification de `Code.gs`, publier une nouvelle version dans **Gérer les déploiements**. Une modification dans l'éditeur ne met pas automatiquement à jour un déploiement versionné.

Les autorisations d'exécution correspondent au compte propriétaire du script. Le point de réception accepte les données anonymement ; les fichiers de calcul restent privés. Consulter la [documentation de déploiement des applications Web](https://developers.google.com/apps-script/guides/web).

## Contrat d'envoi

Le navigateur crée un formulaire `method="POST"` avec un seul champ masqué `payload`, contenant le JSON. La destination est un iframe masqué et l'URL `/exec`. Les données personnelles ne doivent jamais apparaître dans les paramètres de requête des URL, les fragments, les noms de fichiers, les accusés de réception ou les journaux.

```js
{
  action: 'submit',
  reply_origin: location.origin,
  reply_nonce: crypto.randomUUID(), // nouveau à chaque tentative d'envoi
  submission_id: 'UUID-DE-LA-SOUMISSION', // même UUID pour tous les renvois
  participant_id: 'UUID-DU-PARTICIPANT',
  protocol_version: 'flanker-touch-0.2-pilot',
  language: 'pt-BR', // ou fr, en
  session_kind: 'pilot', // main utilise protocol_version: flanker-touch-1.0
  input_method: 'touch', // mouse-preview : uniquement une prévisualisation pilote sur ordinateur
  session_status: 'completed', // ou partial, en cas d'abandon volontaire
  identity: { full_name: 'NOM PRIVÉ', age: 20, occupation: 'student' },
  trials: [/* objets contenant exactement les colonnes de FlankerCore.CSV_COLUMNS */]
}
```

Le nom et l'âge sont obligatoires. L'âge est un entier compris entre 1 et 120 ans, sans date de naissance ; cette limite technique ne définit pas l'éligibilité. La situation professionnelle prend l'une des valeurs `''`, `student`, `professional`, `other` ou `prefer_not_to_say`. Les exemples ci-dessus sont illustratifs et ne représentent pas des participants réels.

Le protocole pilote est `flanker-touch-0.2-pilot` ; la version principale gelée le 6 décembre 2026 est `flanker-touch-1.0`. Les deux comprennent 12 essais d'entraînement, dans le bloc 0, avec trois exemplaires de chaque motif ; puis 96 essais expérimentaux en quatre blocs de 24, avec six exemplaires de chaque motif par bloc. Le chemin sans `?pilot` utilise `main` et la version 1.0 ; `?pilot` conserve la version 0.2 et le type `pilot`. Les deux parcours utilisent l'envoi automatique. Toute modification future exige une nouvelle version et la mise à jour de la validation du serveur. Le serveur rejette les versions qui ne correspondent pas à `session_kind`.

Les phases sont `practice` et `experiment`, avec `trial_index` commençant à 1 dans chaque phase. `f/j` sont les codes logiques des boutons gauche et droit. Ils ne représentent pas des touches physiques dans cette variante. La modalité `mouse-preview` est acceptée exclusivement pour `session_kind: 'pilot'` ; les sessions `main` exigent `touch`. L'analyse doit maintenir les prévisualisations à la souris séparées des sessions tactiles.

Une session `completed` exige les 108 essais, y compris ceux marqués comme interrompus. `partial` accepte un préfixe séquentiel du même protocole, éventuellement sans essai si l'abandon survient avant l'entraînement. L'essai interrompu n'est pas répété automatiquement. Si le participant abandonne sans autoriser l'envoi partiel, le site ne doit pas transmettre ces données. Le contenu d'un envoi ne peut plus être modifié après le début de sa transmission ; un renvoi doit conserver les mêmes identifiants et le même contenu.

Les champs inconnus sont rejetés. Chaque essai doit contenir les 21 colonnes de `FlankerCore.CSV_COLUMNS`, avec `null` pour une réponse ou un TR absent. Les indicateurs sont de véritables booléens. Le serveur vérifie les motifs, la direction centrale, la congruence, le code de réponse, l'exactitude, les indices, l'équilibre, un TR compris entre 0 et 1 500 ms et la cohérence des omissions et interruptions. Les anticipations sont conservées pour le filtrage de l'analyse. La langue peut différer entre l'entraînement et la phase expérimentale lorsque le choix change avant l'expérience ; tous les essais expérimentaux doivent utiliser la langue finale déclarée dans les données envoyées. Chaque requête est limitée, par précaution, à 180 lignes et 240 000 caractères.

Le plugin utilise `interruption_reason` : vide ou `visibility_hidden`, `window_blur`, `orientation_landscape`, `viewport_resize`, `participant_pause`, `participant_stop`. Le serveur accepte également les alias `blur`, `hidden`, `visibilitychange`, `orientationchange`, `resize`, `focus_lost`, `tab_hidden` ; les combinaisons utilisent `|`. `interruption_stage` : vide ou `fixation`, `stimulus`, `response`, `iti`, `interval`, `feedback`. Un essai interrompu exige un motif et une étape. Une omission survenue avant une interruption pendant le retour d'information ou l'intervalle conserve `omission:true`, `correct:false` ; une interruption avant la fin du délai reste sans omission et avec `correct:null` lorsqu'aucune réponse n'a été donnée.

## Confirmation de réception

La réponse HTML utilise `window.top.postMessage` avec l'origine exacte configurée :

```js
{
  source: 'flanker-receipt',
  nonce: 'LE-MEME-REPLY_NONCE',
  id: 'UUID-DE-LA-SOUMISSION',
  ok: true,
  code: 'SAVED'
}
```

L'interface ne doit afficher une confirmation qu'après réception de `ok: true` avec le nonce et l'identifiant attendus, provenant d'un domaine d'exécution Google préalablement vérifié lors du test du déploiement. Le service HTML peut créer un iframe interne ; `event.source` ne correspond donc pas toujours à l'iframe externe. Utiliser un nonce imprévisible et vérifier l'origine exacte observée lors du déploiement, sans accepter un domaine sur la seule présence d'une sous-chaîne. L'accusé `SAVED` contient uniquement des identifiants aléatoires et des codes statiques. Le retour distinct `FEEDBACK` décrit plus bas ajoute des résultats propres et des comparaisons agrégées. Aucun nom, âge, essai brut, identifiant d’autrui ou identifiant de fichier de calcul n'est renvoyé.

Une vérification préalable envoie `{action:'health', reply_origin:location.origin, reply_nonce:crypto.randomUUID()}` par le même formulaire et doit recevoir `ok:true`, `code:'READY'`, `id:''`. Elle ouvre les fichiers de calcul et vérifie les en-têtes, mais ne lit ni ne renvoie les enregistrements des participants. **READY ne prouve pas qu'une session a été enregistrée.**

Ne pas utiliser `fetch(..., {mode:'no-cors'})` comme preuve de réussite : une réponse opaque ne confirme pas l'enregistrement. En cas de panne réseau ou de dépassement du délai d'attente, les données restent dans le navigateur tant que la page est ouverte, et l'utilisateur peut réessayer sans dupliquer les enregistrements. Le site ne doit pas quitter la page pendant une tentative d'envoi.

Le [service HTML utilise un environnement isolé en iframe](https://developers.google.com/apps-script/guides/html/restrictions). `ALLOWALL` permet d'intégrer la réponse ; il ne rend pas le fichier de calcul public. Voir [HtmlOutput](https://developers.google.com/apps-script/reference/html/html-output#setxframeoptionsmodemode) et [postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).

## Retour final distinct — feedback-1.1

Cette évolution a été demandée après le début de la collecte. Le récepteur a été mis à jour en version 2 sur le même déploiement et la même URL le 6 décembre 2026 à 19 h 15, heure de Paris. Après un `SAVED` vérifié, le navigateur peut transmettre une seconde requête avec le même contenu complet et les mêmes identifiants, mais `action: 'feedback'` et un nouveau nonce. Le serveur vérifie la soumission enregistrée et son empreinte avant de répondre `code: 'FEEDBACK'` avec l’objet `feedback`. L’échec de cette comparaison ne transforme pas un `SAVED` antérieur en échec d’enregistrement.

Seules les sessions `completed` reçoivent ce retour ; une session partielle produit `FEEDBACK_UNAVAILABLE` sans créer la feuille de retour. La note et les deux classements utilisent exclusivement les 96 essais expérimentaux, jamais les 12 essais d’entraînement. Tout délai dépassé sans réponse compte dans `score.errors` et `score.omissions`, y compris si une interruption survient ensuite ; il peut donc aussi figurer dans `score.interruptions`. Les omissions sont un sous-ensemble des incorrectes, et les compteurs ne doivent pas être additionnés comme des catégories exclusives. Les règles d’analyse scientifique des omissions et interruptions restent inchangées.

Le retour comporte `version: 'feedback-1.1'`, `prepared_at`, `score` et deux comparaisons `accuracy` et `speed`. Une comparaison utilise `status: 'ready'`, `'no_reference'`, `'ineligible'` ou `'pilot'`, avec `percentile` et `tie_pct` ou des valeurs absentes. Le pourcentage principal est strict : notes d’autrui plus faibles pour l’exactitude, temps moyens d’autrui plus longs pour la rapidité. Les égalités sont annoncées à part. Aucun effectif de référence n’est renvoyé au navigateur. Les références sont seulement d’autres sessions principales 1.0 tactiles, complètes, équilibrées et confirmées ; la rapidité exige au moins 12 bonnes réponses valides par condition, l’exactitude aucune anticipation ni interruption.

La première demande vérifiée crée au besoin une **nouvelle feuille privée `Feedback`** dans le fichier des essais. Son en-tête est :

```text
submission_id, participant_id, payload_hash, feedback_version, prepared_at,
accuracy_reference_n, accuracy_lower, accuracy_ties,
speed_reference_n, speed_slower, speed_ties, feedback_json
```

Cette feuille conserve le premier instantané, sans noms ni essais bruts ; les effectifs et comptages de référence restent privés. Les nouvelles tentatives identiques renvoient le même instantané. Les feuilles existantes `Identity`, `Trials` et `Sessions` restent intactes. Les anciennes sessions principales éligibles peuvent servir de références sans réécriture de leurs cellules. `Feedback` ne doit pas être exportée dans le CSV d’analyse ni publiée et relève de la même suppression des données individuelles après l’évaluation du cours. Voir [la spécification complète](../docs/FEEDBACK-1.1.fr.md).

Le code déployé comporte 657 lignes et son empreinte SHA-256, vérifiée dans l’éditeur, est `cc68502d03b83bf86f3129ffffea620bd8d6fd78dee19528866d9a95b6171e93`. Deux requêtes HTTP anonymes `action: 'feedback'` sur le **pilote technique fictif déjà enregistré** ont reçu `FEEDBACK` et le même instantané. Aucun nouveau participant n’a été créé. La lecture ultérieure de toutes les anciennes cellules de `Identity`, `Trials` et `Sessions` les a trouvées identiques à la copie en mémoire antérieure. La nouvelle feuille `Feedback` existe dans le fichier privé. Aucun effectif ni résultat individuel n’est publié ici. L’interface `feedback-1.1` a été publiée sur Pages et vérifiée avec un pilote fictif sur ordinateur. Une vérification complémentaire sur smartphone réel reste à effectuer.

## Renvois et échecs partiels

Un verrou du script sérialise les envois. Avant toute écriture de données, `Sessions` réserve les lignes d'identité et d'essais et conserve une empreinte SHA-256 du contenu normalisé. Cette empreinte exclut le nonce et l'origine de l'accusé de réception. Les réservations en attente sont prises en compte lors de la réservation des lignes suivantes.

Les deux fichiers de calcul ne permettent pas une transaction unique. En cas d'échec partiel, l'état reste `pending` et une nouvelle tentative avec le même identifiant et la même empreinte complète uniquement les mêmes positions. Une session `committed` est vérifiée et reçoit le même accusé sans ajout de lignes. Un contenu différent pour un identifiant déjà utilisé, ou un second identifiant d'envoi pour le même participant, produit `ID_CONFLICT`. Des cellules inattendues ou des formules produisent `needs_review` et `STORAGE_CONFLICT` ; le serveur ne les écrase pas. Aucun retour arrière ne supprime les données déjà reçues.

Ne pas trier, supprimer ou insérer de lignes dans les feuilles de stockage pendant la collecte : les réservations utilisent des positions fixes. Pour l'analyse, exporter une copie de la feuille `Trials`. Vérifier que `Sessions` est `committed` et que toutes les sessions attendues sont présentes avant l'analyse ; une session partielle reste identifiée comme telle dans le registre. En présence de `pending` ou `needs_review`, examiner la situation dans l'environnement privé avant de considérer la réception comme achevée.

Les noms commençant par `=`, `+`, `-` ou `@`, y compris après des espaces, sont forcés au format texte afin d'empêcher leur interprétation comme formules. Le serveur vérifie également que les plages enregistrées ne contiennent aucune formule. Cette protection ne remplace pas le contrôle d'accès aux fichiers de calcul.

## Limites et vérifications avant la collecte

`ALLOWED_ORIGIN` limite la destination des accusés et vérifie l'origine déclarée par le client. Elle **n'authentifie pas les participants** : toute personne connaissant l'URL peut construire un POST, et l'événement Apps Script ne fournit pas au code les en-têtes HTTP d'origine. Ce point de réception public peut subir des envois indésirables ou un épuisement des quotas ; ne pas placer de jetons privés dans le site pour tenter d'y remédier. Les quotas d'Apps Script et les politiques du compte peuvent provoquer une indisponibilité. Révoquer le déploiement à la fin de la collecte.

Vérifications permettant de reproduire le déploiement ou de revoir son fonctionnement avant l'ouverture de la collecte principale :

- Tester `health` depuis l'origine publiée et vérifier le retour dans le navigateur mobile.
- Envoyer une session synthétique identifiée comme pilote ; vérifier une identité dans le fichier privé et exactement 108 lignes d'essais dans l'autre, sans nom ni âge dans les essais.
- Renvoyer le même contenu en modifiant uniquement `reply_nonce` et vérifier l'absence de duplication.
- Simuler une panne réseau ; l'interface doit indiquer l'absence de confirmation jusqu'à la réception d'un accusé valide.
- Tester une omission, un changement d'onglet et une pause volontaire ; vérifier leurs indicateurs ainsi qu'un envoi `partial` autorisé.
- Vérifier l'accès **Limité**, l'absence de publication des fichiers de calcul et l'absence de données personnelles dans Git et GitHub Pages.
- Utiliser un projet et des fichiers de calcul distincts pour la validation synthétique, en conservant les fichiers réels hors du dépôt. Ne pas supprimer de lignes isolées des feuilles de stockage : cela déplace les positions réservées dans le registre. Si des tests sont conservés dans le déploiement réel, maintenir leur marquage comme pilotes et les exclure de l'analyse principale.

Le contact du responsable, les conditions de participation, les règles de conservation et le contenu de la notice doivent correspondre aux décisions documentées du projet. Ce serveur ne définit pas ces informations et n'effectue aucune suppression automatique. La suppression convenue des noms et des enregistrements individuels doit être effectuée par le responsable, y compris dans les copies privées exportées.

## Vérification locale du code

À la racine du projet, exécuter `node --test tests/*.test.cjs backend/receiver.test.cjs`. Ces tests utilisent des objets simulés en mémoire : ils vérifient la séparation des fichiers de calcul, le schéma, la validation, la prévention des doublons, les échecs partiels, les renvois, les formules, les accusés de réception et le retour final. La validation locale actuelle comprend **77 tests JavaScript réussis, dont 27 pour le récepteur**, et les **24 tests Python** antérieurs, sans modification de l’analyse. Le nouveau test supplémentaire vérifie le rendu réel dans les trois langues. L’intégration vérifie `SAVED`, puis la requête distincte `FEEDBACK`, les deux pourcentages et l’absence de modification des cellules brutes. Les tests locaux n'accèdent à aucun compte Google ; les vérifications HTTP réelles du récepteur mis à jour ont été effectuées séparément sur le pilote fictif existant. Aucun pilote n'est compté comme observation de la collecte principale. La nouvelle interface Pages et sa validation sur smartphone réel restent à vérifier.
