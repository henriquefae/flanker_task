# Analyse reproductible — fichiers privés

Les règles ont été approuvées avant la collecte : 12 essais d'entraînement, 96 essais expérimentaux en quatre blocs de 24 (six présentations de chacun des quatre motifs par bloc). La collecte principale se fait au toucher sur téléphone et est en cours. Les résultats scientifiques restent à établir à partir des exports privés ; aucun effectif ni résultat individuel n’est publié ici.

Python 3.13 a été utilisé pour la vérification. Depuis la racine du projet :

```powershell
python -m pip install -r requirements.txt
python -m analysis.analyze --input 'C:\donnees-privees\flanker\main' --output 'C:\donnees-privees\flanker\analyse-main' --kind main
```

Les chemins sont des exemples à remplacer par vos emplacements privés. Aucun dossier de données n'est créé automatiquement dans le dépôt. Conserver les fichiers individuels, les résultats de l'analyse et les exports d'identité hors du dépôt et hors du dossier public `site/`. Le programme refuse toute entrée ou sortie située dans `site/`. Cette vérification ne remplace pas le choix d'un emplacement réellement privé.

Le CSV doit contenir exactement les 21 colonnes canoniques de tentatives définies par `COLUMNS` dans `analyze.py`. Les fichiers d'identité/démographie, les champs inconnus, les incohérences de codage, les fichiers dupliqués et les tentatives dupliquées sont rejetés. Les champs privés ne sont pas joints à l'analyse. `f` et `j` désignent les réponses gauche/droite ; avec `input_method=touch`, ce sont les boutons tactiles, pas des frappes au clavier.

`--kind main`, `--kind pilot` et `--kind synthetic` sont obligatoirement explicites. Un fichier d'un autre type provoque une erreur. Pilote, données synthétiques et collecte principale restent séparés. Les versions du protocole et les modalités produisent toujours des groupes distincts ; aucune comparaison entre appareils n'est effectuée. La collecte principale exige `touch`. La prévisualisation `mouse-preview` est acceptée uniquement avec `pilot` ; d'éventuels pilotes au clavier restent également séparés. Un identifiant ne doit pas être réutilisé entre deux protocoles ou modalités. La langue peut changer entre entraînement et expérience, mais pas pendant la phase expérimentale.

Le programme crée :

- `quality.csv` : comptages, session complète, équilibre et motifs d'exclusion ;
- `participant_conditions.csv` : TR moyens, erreurs, omissions, anticipations et dénominateurs ;
- `paired_differences.csv` : différences individuelles incongruent moins congruent ;
- `summary.json` : règles exactes, tailles des groupes, estimations, IC et test ;
- `group_XX_figures.png` : graphiques individuels privés ;
- `analysis_report.md` : compte rendu en français, explicitement marqué pour un pilote ou des données synthétiques.

Un dossier d'entrée existant mais vide produit un compte rendu « résultats réels en attente », sans nombres inventés.

## Règles statistiques

L'unité d'analyse est le participant. Entraînement et essais interrompus sont exclus. Le TR principal est la moyenne des réponses correctes entre 200 et 1 500 ms, bornes incluses. Une omission conserve un TR absent. Les réponses anticipées sont comptées séparément. La phase expérimentale doit comporter 96 essais planifiés, même si certains ont été interrompus, un équilibre exact des blocs et au moins 12 TR corrects valides par condition.

Pour chaque participant, on soustrait la moyenne congruente de la moyenne incongruente. L'effet de groupe est la moyenne non pondérée de ces différences, avec un IC t à 95 % et un test t apparié bilatéral contre zéro. Aucune sélection de filtre ou de test selon la significativité. Si une différence ne peut pas être estimée ou si le test est dégénéré, son statut est explicite et aucune valeur p n'est inventée.

Le taux d'erreur utilise comme dénominateur les réponses présentées sans interruption et dans les bornes de TR. Le taux d'omission utilise tous les essais présentés sans interruption. Les résumés secondaires de groupe concernent le même ensemble de participants éligibles que le TR principal ; le tableau individuel conserve aussi les cas exclus. Ces taux sont descriptifs et ne donnent pas lieu à des tests supplémentaires. Les tailles de groupe et les dénominateurs sont toujours exportés.

Les critères sont enregistrés dans `config.json` et copiés intégralement dans chaque sortie JSON. Après le début de la collecte principale, toute modification exige une justification explicite et une nouvelle version ; ne pas ajuster les seuils pour obtenir un résultat significatif. Dix participants ne garantissent pas la détection d'un effet.

## Distinction avec le retour final feedback-1.1

Le retour individuel demandé après le début de la collecte est documenté [séparément](../docs/FEEDBACK-1.1.fr.md). Sa note et ses deux classements utilisent seulement les 96 essais expérimentaux, jamais l’entraînement. Son compteur d’incorrectes inclut tous les délais dépassés, avec une superposition possible avec une interruption ultérieure. Cela ne modifie pas les règles scientifiques : le taux d’erreur reste fondé sur les réponses admissibles, les omissions gardent leur propre dénominateur, les essais interrompus sont exclus et aucune omission ne reçoit un TR de remplacement.

L’arrondi à la milliseconde concerne uniquement l’affichage et la comparaison de rapidité de cette nouvelle interface ; il ne s’applique ni aux TR bruts ni à cette analyse. La feuille privée `Feedback` et ses instantanés ne sont pas des entrées du script. Continuer à exporter exclusivement les 21 colonnes de `Trials`, avec les mêmes versions, filtres et tests. La comparaison provisoire avec d’autres sessions n’est ni l’effet de congruence ni une norme cognitive.

## Vérification synthétique

Utiliser deux nouveaux dossiers privés dédiés, séparés de la collecte réelle :

```powershell
python -m analysis.generate_synthetic --output 'C:\donnees-privees\flanker\synthetic-input' --participants 10
python -m analysis.analyze --input 'C:\donnees-privees\flanker\synthetic-input' --output 'C:\donnees-privees\flanker\synthetic-analysis' --kind synthetic
python -m unittest discover -s tests -p test_analysis.py -v
```

Le générateur est déterministe avec une graine fixée. Les noms de fichiers, les identifiants, la version du protocole et `session_kind` indiquent tous le caractère synthétique. Il refuse un dossier de destination non vide. Les résultats synthétiques servent uniquement à vérifier les calculs et les exports ; ils ne constituent jamais des résultats scientifiques du projet.

Documentation de la méthode : [SciPy, test t pour échantillons liés](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_rel.html).
