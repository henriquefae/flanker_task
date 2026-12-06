# Publication sur GitHub Pages et déploiement sur Google

Dépôt publié : [henriquefae/flanker_task](https://github.com/henriquefae/flanker_task). La [collecte principale](https://henriquefae.github.io/flanker_task/), le [pilote séparé](https://henriquefae.github.io/flanker_task/?pilot) et la [présentation](https://henriquefae.github.io/flanker_task/project.html) sont en ligne. Le récepteur Google Apps Script est déployé ; `READY` et le premier `SAVED` ont été vérifiés dans le navigateur. Le renvoi a été confirmé par une requête HTTP directe anonyme en Python, sans cookies, et par l'absence de doublons dans les feuilles privées. Le pilote humain sur smartphone a été terminé avec un retour positif et un enregistrement confirmé. La version principale 1.0 a été gelée le 6 décembre 2026 ; la collecte est désormais en cours, sans effectif ni résultat individuel publié ici. Le récepteur `feedback-1.1` a été mis à jour sur le même déploiement et la même URL ; la nouvelle publication Pages a été vérifiée avec un pilote fictif sur ordinateur.

## Publier la prévisualisation du pilote — procédure de reproduction

1. La publication initiale a été réalisée dans le dépôt public `flanker_task` du compte `henriquefae`. Pour le mettre à jour, utiliser le clone existant et vérifier que seuls les fichiers de code et de documentation destinés à être publics seront envoyés.
2. Les commandes ci-dessous décrivent le premier envoi, déjà effectué. Dans un clone existant, ne pas répéter `git init` ou `git remote add` ; enregistrer les modifications vérifiées dans un commit, puis les envoyer :

   ```powershell
   git init -b main
   git add README.md DECISIONS.md .gitignore .github site backend analysis docs tests tools requirements.txt
   git commit -m "Prepare mobile Flanker pilot and reproducible analysis"
   git remote add origin https://github.com/henriquefae/flanker_task.git
   git push -u origin main
   ```

   Si nécessaire, s'authentifier par le parcours habituel de GitHub. Ne placer aucun jeton dans le code, l'URL du dépôt distant ou les fichiers du projet.

3. Dans GitHub, ouvrir **Settings → Pages → Build and deployment → Source → GitHub Actions**. Ces libellés correspondent à l'interface anglaise. Lancer le processus de publication s'il n'a pas encore été exécuté.
4. Vérifier la réussite de la publication et ouvrir l'URL indiquée par GitHub. `project.html` contient la présentation scientifique ; `index.html` lance l'expérience. Partager la page de l'expérience avec les participants, sans leur présenter au préalable l'hypothèse exposée dans la présentation.

Le processus de publication inclut uniquement `site/`. Le rapport et le code d'analyse sont accessibles dans le dépôt public, sans données réelles. Ne jamais y déposer d'exports, de résultats individuels ou de données d'identification, y compris dans un dépôt privé utilisé pour publier sur Pages.

## Déployer le récepteur privé

La procédure détaillée figure dans le [guide du récepteur](../backend/README.md). Le déploiement a déjà été réalisé avec l'autorisation explicite d'accorder l'accès à « Tout le monde », en exécutant l'application sous le compte du propriétaire. Les deux fichiers Google Sheets ont été vérifiés : accès limité au propriétaire, sans partage. Les étapes suivantes permettent de reproduire la configuration ou de créer un nouveau déploiement :

1. Ouvrir [Apps Script](https://script.google.com/), créer un projet et y copier le code de [Code.gs](../backend/Code.gs).
2. Dans **Paramètres du projet → Propriétés du script**, ajouter `ALLOWED_ORIGIN = https://henriquefae.github.io` (sans le chemin du dépôt).
3. Exécuter `setupStudy` avec son compte, puis examiner et autoriser les accès demandés par Google. La fonction crée deux fichiers distincts ; vérifier dans Drive que leur accès est **Limité**.
4. Déployer comme **Application Web**, exécutée sous son propre compte et accessible à **Tout le monde**. L'accès au récepteur ne rend pas les feuilles publiques. Si le compte institutionnel interdit cette option, signaler la restriction avant d'ouvrir l'étude.
5. Copier l'URL `/exec` dans `endpoint` du fichier `site/config.js`. Pour un nouveau déploiement qui n'a pas encore été vérifié, conserver `collectionOpen: false` et `protocolFinalized: false` jusqu'à la fin des tests et du pilote. Dans le déploiement actuel, ces étapes sont terminées et les deux indicateurs valent `true` pour le protocole final 1.0.
6. Ouvrir le lien publié avec `?pilot` et terminer une session de test. Vérifier la présence d'une identité privée, de 108 lignes dans l'onglet `Trials` et d'une entrée dans `Sessions` avec le statut `committed`. L'interface doit afficher la confirmation du serveur. Le chargement de l'iframe ou l'absence de message d'erreur ne suffit pas.
7. Tester le renvoi du même contenu et vérifier l'absence de doublons. Contrôler également les omissions et les interruptions. Utiliser des données fictives explicitement marquées comme pilotes pour cette vérification technique.

Après une modification du code dans l'éditeur, publier une nouvelle version depuis **Gérer les déploiements**. Ne partager aucun identifiant de feuille, jeton OAuth ou mot de passe dans le chat ou le dépôt.

Lors de la vérification technique, une session fictive `pilot` / `mouse-preview` a produit une identité, 108 essais et une session `committed`. Le renvoi HTTP direct, sans cookies, avec le même contenu et un nouveau nonce, a conservé les mêmes totaux et retourné `SAVED`. Le CSV reçu a été analysé avec `--kind pilot` hors du dépôt Git. Le pilote humain ultérieur a également été confirmé : 108 essais, `touch`, `pilot`, `completed` et `committed`. Les deux sessions sont exclues de l'analyse principale. Ne pas supprimer de lignes isolées dans les onglets, car cela déplacerait les positions réservées par le registre des sessions. Aucun pilote ne compte comme participation réelle à la collecte principale.

## Collecte principale 1.0 ouverte

Le responsable a terminé le pilote sur smartphone et confirmé son bon fonctionnement, sans demander d'ajustement. Le [protocole final 1.0](PROTOCOL-1.0.fr.md) consigne les paramètres et les règles d'analyse déjà approuvés. La configuration principale utilise `protocolFinalized: true`, `collectionOpen: true` et `finalProtocolVersion: 'flanker-touch-1.0'`. Partager avec les amis l'URL de base **sans `?pilot`**. L'URL avec `?pilot` conserve `flanker-touch-0.2-pilot` et reste exclue de l'analyse principale. Les deux parcours envoient les données automatiquement. La durée totale n'a pas été mesurée ; aucune durée en minutes n'est présentée comme validée.

Recruter au moins dix participants réels éligibles selon les règles approuvées, sans promettre de résultat significatif. Les données pilotes et les tests synthétiques restent exclus de l'analyse principale. Le responsable doit supprimer les noms et les données individuelles conformément à la politique choisie, y compris les copies privées exportées. Après la fin de la collecte, la fermer sur le site et désactiver le récepteur.

## Récepteur feedback-1.1 mis à jour — publication de l’interface à suivre

Les deux classements finaux ont été demandés après le début de la collecte. Le récepteur a été mis à jour en version 2 le 6 décembre 2026 à 19 h 15, heure de Paris, sans changer son déploiement ni son URL. Il accepte le POST `feedback` après `SAVED` et utilise la nouvelle feuille privée `Feedback`, sans modifier le protocole 1.0 ni les 21 champs bruts. Deux requêtes HTTP anonymes sur le pilote technique fictif déjà existant ont confirmé `FEEDBACK` et le même instantané, sans créer de participant. Les anciennes cellules des trois feuilles de stockage sont restées identiques à la copie en mémoire antérieure. Les détails figurent dans [la spécification](FEEDBACK-1.1.fr.md) et [le guide du récepteur](../backend/README.md).

Le site du dépôt inclut cette interface ; la publication Pages suit le workflow habituel. Après son exécution, vérifier la nouvelle interface et le parcours `SAVED` → `FEEDBACK`, avec deux comparaisons sans effectif affiché. Les requêtes HTTP valident le chemin serveur et l’instantané. La page publiée a ensuite été vérifiée avec un pilote fictif complet sur ordinateur ; une vérification complémentaire sur smartphone réel reste à effectuer. La feuille `Feedback` reste privée. Le registre historique de l’ouverture et la mise à jour du récepteur figurent dans [VERIFICATION.md](VERIFICATION.md).
