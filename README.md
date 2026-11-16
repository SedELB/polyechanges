# Polyéchanges

> **Projet étudiant non officiel.** Polyéchanges n’est ni publié ni validé par Polytechnique Montréal. Il ne remplace ni la personne coordonnatrice des échanges du département, ni le contrat d’études officiel.

Polyéchanges aide les étudiantes et étudiants en génie logiciel de Polytechnique Montréal à trouver des **équivalences probables de cours** dans les universités partenaires d’Asie (Chine, dont Hong Kong, Japon, Corée du Sud, Taïwan). Chaque information affichée garde **sa source, sa date et l’extrait exact**. Le parcours : choisir une destination, cocher ses cours de Poly, comparer les universités, garder jusqu’à 3 universités et copier l’ébauche du contrat d’études.

---

## English summary

*(You wrote to me in English, so here is the short version. The rest of this README is in French, like the code, the site and the people at Poly who will read it.)*

**What you asked for:** work on the repo all night, research how Polytechnique's international exchanges work, one branch per feature (never on `main`), a professional website that can be presented to Polytechnique, and this README explaining everything I added and why.

**What was done**
- **Local branches only** (table below). Nothing was pushed and `main` was never modified: a push to `main` publishes the site through `.github/workflows/pages.yml`.
- **Research on Poly's exchange process:** `polymtl.ca` sits behind an anti-bot wall (Imperva), and the project's own rule forbids getting around captchas and bot protection. So I read Poly's public pages through **Internet Archive copies**. Result: **180 facts**, each re-checked word for word by an independent agent (0 rejected), covering the exchange office, eligibility, the study contract, funding, partners and the software-engineering program.
- **A real error found in the existing tool:** Poly's official contract guide says that in « ING500x », « ING » must be replaced by the program's code. The tool prints `ING500x` literally (details below).
- **New design and site structure** (`feat/fondation-site`): sober, accessible design in light and dark (contrast checked by a test), a site header and footer, a router, and a page registry where adding a page means adding one file. The tool works exactly as before, now at `#/outil`.
- **Logic for 5 features, finished, tested and checked by a second agent that tried to break it:** coordinator view, course search, share link, university statistics, methodology figures. Three real bugs were found and fixed.
- **Checkpoint (10:42, your 30-minute deadline):** home page, course explorer, coordinator view and share link are in; the universities page did not compile and was set aside (git stash); methodology content is in but its page file was not written yet; guide, pitch and form-based draft were not started. **Everything merges without conflict into `integration/presentation`: 1,193 tests pass, typecheck and build are clean.**
- **Incident:** your PC went to sleep at about 02:47 and froze all work until 09:05 (Windows sleeps after 15 minutes idle on AC power). For a next overnight run: `powercfg /change standby-timeout-ac 0`.

**How to look at it:** see “Examiner le travail” at the end (one command per branch, or the integration branch that merges everything).

---

## Sommaire

1. [Démarrer](#démarrer)
2. [Ce qui a été ajouté : les branches](#ce-qui-a-été-ajouté--les-branches)
3. [Le détail de chaque branche](#le-détail-de-chaque-branche)
4. [Décisions et raisons](#décisions-et-raisons)
5. [Comment fonctionnent les échanges à Poly](#comment-fonctionnent-les-échanges-à-poly-ce-que-la-recherche-a-établi)
6. [Méthode de travail](#méthode-de-travail)
7. [Incidents et leçons](#incidents-et-leçons)
8. [Ce qui reste à faire](#ce-qui-reste-à-faire)
9. [Vérifications](#vérifications)
10. [Examiner le travail](#examiner-le-travail)

---

## Démarrer

Node.js 22. Aucune clé d’API, aucun coût.

```bash
npm run setup        # installation (recommandée sous Windows, voir plus bas)
npm run dev          # site en local
npm test             # tests (environ 15 s, sans base ni pages enregistrées)
npm run typecheck    # vérification des types
npm run build        # construction du site (site/dist)
```

**Pourquoi `npm run setup` plutôt que `npm ci` sous Windows.** `npm ci` lit `better-sqlite3` depuis le fichier de verrouillage, où le champ `gypfile: false` du paquet est absent. npm en déduit qu’il faut compiler (`node-gyp rebuild`), ce qui échoue sans Visual Studio, alors que le paquet livre déjà ses binaires (`prebuilds/win32-x64.node`). `npm run setup` installe sans scripts, puis relance seulement ceux d’esbuild et d’onnxruntime-node (qui livre aussi ses binaires Windows ; son script ne télécharge que CUDA, sous Linux). Vérifié sur un clone neuf, sans Visual Studio : 16 secondes, 709 tests passés. Sous Linux (GitHub Actions), `npm ci` reste valable. *(Le script `setup` est sur la branche `fix/installation-windows`.)*

---

## Ce qui a été ajouté : les branches

| Branche | Part de | Contenu | État |
|---|---|---|---|
| `fix/installation-windows` | `main` | `npm run setup` : installation sans compilation sous Windows. | terminé, vérifié sur clone neuf |
| `ci/verifications` | `main` | Flux GitHub Actions « Vérifications » : tests, types et construction sur toute branche autre que `main` et sur chaque demande de fusion, sous Linux et Windows. Dependabot mensuel, regroupé, sans `@huggingface/transformers`. | terminé |
| `docs/readme` | `main` | Ce fichier, et l’exception `!README.md` dans `.gitignore`. | terminé |
| `feat/fondation-site` | `main` | Système de design, en-tête, pied de page, lien d’évitement, routeur, registre de pages, composants réutilisables ; l’outil passe à `#/outil`. | terminé (8 commits, 761 tests), revue de correction : aucun bloquant |
| `feat/espace-coordination` | fondation | Logique de la vue des personnes coordonnatrices : matrice de couverture, tableau des paires, export CSV. | logique terminée et durcie ; page : voir le point de contrôle |
| `feat/universites` | fondation | Logique de l’annuaire et des fiches d’université : chiffres, faits mis en forme avec leur source, trimestres. | logique terminée et durcie ; page : voir le point de contrôle |
| `feat/explorer-cours` | fondation | Logique de la recherche dans les 1 492 cours : index, pertinence, facettes, surlignage. | logique terminée et durcie ; page : voir le point de contrôle |
| `feat/lien-partage` | fondation | Codage et décodage du lien qui rouvre l’outil sur une sélection. | logique terminée et durcie ; intégration à l’outil : voir le point de contrôle |
| `feat/methode` | fondation | Contenu de la page « Méthode et fiabilité » : concours des modèles, calibration, critère gelé, règles des niveaux, chaîne de provenance. | contenu terminé (vérifié par test contre les sources) ; page : voir le point de contrôle |
| `feat/accueil` | fondation | Page d’accueil : chiffres et exemple réel tirés des données ; tests de l’outil passés à `#/outil`. | en partie : voir le point de contrôle |
| `feat/guide-echange` | fondation | Guide de l’échange à Poly, chaque phrase reliée à sa source archivée. | commencé : voir le point de contrôle |
| `feat/presentation-poly` | fondation | Page de présentation à Polytechnique. | commencé : voir le point de contrôle |
| `feat/ebauche-formulaire` | fondation | Ébauche calquée sur le formulaire officiel, avertissement au-delà de 15 crédits, règle du code ING500x expliquée. | commencé : voir le point de contrôle |
| `integration/presentation` | `main` | Fusion de toutes les branches ci-dessus, pour voir le site complet d’un coup. | voir le point de contrôle |

« fondation » = `feat/fondation-site`.

**Ordre de fusion conseillé :** `fix/installation-windows`, `ci/verifications`, `feat/fondation-site`, puis les branches de pages dans n’importe quel ordre (elles ajoutent surtout leurs propres fichiers), puis `docs/readme`.

### État au point de contrôle

*16 novembre, 10 h 42 : arrêt des agents pour respecter le délai de 30 minutes demandé.* Règle appliquée à chaque branche : le travail en cours n’est gardé que s’il passe les tests **et** la vérification des types ; sinon il est mis de côté dans une remise git nommée (`git stash list`), rien n’est perdu.

| Branche | Résultat au point de contrôle |
|---|---|
| `feat/accueil` | **Page d’accueil gardée** (3 commits) : promesse, boutons « Trouver mes équivalences » et « Comment ça marche », exemple réel calculé à partir des données (INF3710 Fichiers et bases de données ↔ IC3011 Database Systems de Taiwan Tech, niveau élevée, 9 notions sur 10, charge conforme, avec sa source). Tests de l’outil passés à `#/outil`. |
| `feat/espace-coordination` | **Page gardée** (5 commits) : présentation pour les personnes coordonnatrices, encadré « Niveaux non vérifiés par un humain », matrice et tableau des correspondances (première version, non relue). |
| `feat/explorer-cours` | **Page gardée** (3 commits) : recherche dans les 1 492 cours, filtres à facettes (pays, université, cycle…), fiches de cours avec leur source (première version, non relue). |
| `feat/lien-partage` | **Intégration à l’outil gardée** (5 commits), 308 tests du site. |
| `feat/methode` | **Contenu et composants gardés** (4 commits), mais le fichier de page (`methode.page.tsx`) n’existait pas encore : `#/methode` affiche « Page introuvable ». |
| `feat/universites` | **Logique gardée** (4 commits). La page en cours ne compilait pas : mise de côté dans la remise « point de contrôle universites : non vérifié ». |
| `feat/guide-echange`, `feat/presentation-poly`, `feat/ebauche-formulaire` | Agents lancés à 10 h 20, arrêtés avant d’avoir écrit un fichier : branches identiques à la fondation. Les 180 faits vérifiés de la recherche sont prêts pour les construire. |
| `integration/presentation` | **Toutes les branches fusionnées sans conflit : 1 193 tests passés (106 fichiers), types et construction sans erreur.** |

**Visible dans le site intégré :** l’accueil, l’outil (`#/outil`), « Cours » et « Coordination » dans le menu. **Liens encore sans page :** Méthode, Guide, Universités, Présentation (ils affichent « Page introuvable »).

**Défauts connus à corriger :** les pages gardées au point de contrôle n’ont pas eu leur revue (les relecteurs ont été arrêtés) ; dans « Cours », la case « Taïwan » des filtres passe sur deux lignes ; le lien « Comment le niveau est calculé » de l’accueil mène à la page Méthode, pas encore créée.

### Captures (1440 px, thème clair)

Avant (l’outil sur `main`) :

![Avant : l’outil sur main](.github/readme/avant-outil.png)

Après, accueil :

![Accueil](.github/readme/accueil.png)

L’outil, même parcours, nouveau design :

![Outil](.github/readme/outil.png)

Explorer les cours :

![Explorer les cours](.github/readme/cours.png)

Espace coordination :

![Espace coordination](.github/readme/coordination.png)

---

## Le détail de chaque branche

### `fix/installation-windows`
Un seul changement : le script `setup` dans `package.json`. La cause a été trouvée dans le code de npm lui-même (`@npmcli/arborist`, `rebuild.js`) : le paquet est construit à partir du fichier de verrouillage, qui ne contient pas `gypfile`, donc la détection automatique de `binding.gyp` lance `node-gyp rebuild`.

### `ci/verifications`
- `.github/workflows/verifications.yml` : sur toute branche sauf `main` et sur les demandes de fusion, `npm ci`, `npm test`, `npm run typecheck`, `npm run build`, sous `ubuntu-latest` et `windows-latest` (le projet se développe sous Windows, GitHub Pages construit sous Linux). Un nouvel envoi annule la vérification précédente de la même branche.
- `.github/dependabot.yml` : mises à jour mensuelles regroupées (outils de développement d’un côté, dépendances du site de l’autre) et des actions GitHub. `@huggingface/transformers` est exclu : sa version fait partie du critère gelé (`data/criterion/v1/criterion.json`) ; une mise à jour ne doit jamais changer les niveaux en silence.

### `feat/fondation-site` (8 commits)
- **Routeur par fragment d’adresse** (`site/src/router/`) : `#/chemin?requête`, paramètres (`/universites/:id`), page introuvable, `Link` avec `aria-current`, `navigate()`. À chaque changement de page : retour en haut, titre de l’onglet, focus sur le contenu (jamais à l’ouverture).
- **Système de design** (`site/src/styles.css` réécrit, CSS de chaque écran refaites) : fond neutre, surfaces blanches, filets fins, une couleur principale (bleu), niveaux élevée / moyenne / faible en vert, ambre et rouge, thème sombre complet, typographie système (aucune police externe). Primitives pour les pages : `.container`, `.section`, `.eyebrow`, `.callout`, `.stat`, `.table`, grilles. **Un test (`site/src/test/contrast.test.ts`) lit les couleurs dans `styles.css` et échoue si un contraste passe sous le seuil WCAG AA.**
- **Composants réutilisables** (`site/src/ui/`) : `PageHeader` (le seul `h1` de la page), `Section`, `Stat`, `Callout`, `LevelBadge`.
- **Coquille** (`site/src/shell/`) : en-tête collant avec le bandeau « Projet étudiant non officiel · critère v1 · Données du … » toujours visible, marque (logo original en SVG, pas celui de Poly), menu généré par le registre, bouton « Menu » sur téléphone (Échap ou toucher en dehors le referme), lien d’évitement « Aller au contenu », pied de page avec la mention d’indépendance.
- **Registre de pages** (`site/src/registry.ts`) : chaque fichier `site/src/pages/*.page.tsx` est découvert à la construction. Le registre refuse un chemin en double ou une page de menu avec paramètre : la publication échoue plutôt que de livrer un site cassé. Le mode d’emploi est en tête de `site/src/pages/types.ts`.
- **État de l’outil** (`site/src/toolState.tsx`) : l’étape, les cours cochés et les universités gardées survivent au passage par une autre page.
- **En-tête HTML** : description, Open Graph, couleur de thème claire et sombre, icône SVG compatible avec le préfixe d’adresse de GitHub Pages, message sans JavaScript.
- **Outil à `#/outil`** : adresse stable pour les liens de partage et les autres pages. En attendant l’accueil, la racine affiche le même outil, sans redirection.

### `feat/espace-coordination` (4 commits)
`site/src/logic/coordination/` : `buildCoverage` (matrice cours de Poly comparés × 15 universités, tous les candidats de chaque case, filtres trimestre et cycle), `coverageSummary`, `pairRows` et `sortRows` (tableau filtrable et triable, tri français), `toCsv` / `pairsCsv` (CSV pour Excel : séparateur `;`, virgule décimale, UTF-8 avec BOM, fins de ligne CRLF, mention non officielle en première ligne, protection facultative contre les formules). Tests sur les vraies données : les 489 paires apparaissent chacune exactement une fois.

### `feat/universites` (4 commits)
`site/src/logic/universities/stats.ts` : chiffres par université (cours, cycles, descriptions, trimestres, correspondances par niveau, meilleures paires, dates de collecte, état du catalogue), résumé par pays, faits mis en forme avec leur provenance pour la fiche, fenêtre de trimestre. Bogue trouvé et corrigé par la revue : une date de trimestre vide s’affichait comme publiée.

### `feat/explorer-cours` (2 commits)
`site/src/logic/explorer/search.ts` : index des 1 492 cours, recherche sans accents, tous les mots doivent être trouvés, pertinence (code, titre, université, description), filtres (pays, université, cycle, trimestre, description, correspondance), facettes à la manière des sites de recherche (chaque facette ignore son propre filtre), plages à surligner dans le texte d’origine.

### `feat/lien-partage` (4 commits)
`site/src/logic/share/selection.ts` : `#/outil?pays=TW&trimestre=hiver&cours=INF3710,LOG3430&choix=ntu-tw&etape=resultats`. Le décodage vérifie tout contre les données (pays existant, cours admissibles, 3 universités au plus, étape cohérente, sinon ramenée à la plus avancée qui peut s’ouvrir) et liste ce qui a été écarté. Le lien ne contient aucune donnée personnelle. Deux bogues trouvés et corrigés par la revue.

### `feat/methode` (3 commits)
`site/src/content/methode/` : les six modèles du concours, l’accord sur 120 paires jugées à l’aveugle, le critère trivial (0,708), la cible du gel (0,858), la matrice de confusion de MiniLM, le choix de MiniLM contre Qwen3 (3 paires sur 120 d’écart, 91 Mo contre 2,4 Go, moins d’une minute contre 34), les modèles écartés, le critère v1 gelé, la table des règles de niveau et la chaîne de provenance. **Un test relit `data/calibration/report.txt`, `data/criterion/CHANGELOG.txt` et `data/calibration/excluded.json` et vérifie chaque chiffre**, et un autre compare la table des niveaux au code du pipeline : la page ne peut pas dériver de ses sources.

### Branches de pages
Voir « État au point de contrôle » : ce qui passait tests et types au point de contrôle est gardé dans un commit « première version au point de contrôle » ; le reste est conservé dans une remise git nommée (`git stash list`) : rien n’est perdu.

---

## Décisions et raisons

### Branches locales, rien n’est envoyé
Un envoi sur `main` publie le site (`pages.yml`). Toutes les branches restent locales ; à toi de choisir ce que tu envoies et fusionnes.

### Une branche par fonctionnalité, empilées sur la fondation
Chaque page a besoin du nouveau design, de l’en-tête et du routeur. Plutôt que de recopier cette base dans chaque branche (et de créer des conflits partout), les branches de pages partent de `feat/fondation-site`, qui part de `main`. Le registre de pages fait qu’une page s’ajoute **en créant un fichier**, sans modifier l’en-tête, le routeur ni `App.tsx` : les branches de pages ne se marchent pas dessus.

### Un routeur par ancre, maison
GitHub Pages ne sait pas renvoyer une adresse inconnue vers `index.html`. Les adresses en `#/…` marchent partout sans configuration du serveur, et quelques dizaines de lignes évitent une dépendance de plus.

### Un design sobre plutôt que « papier d’atelier »
L’ancien style (fond crème, gros contours, ombres décalées, cartes qui tournent au survol) était sympathique pour des étudiants, mais peu crédible devant un service institutionnel. Le nouveau : fond neutre, surfaces blanches, filets fins, une couleur principale, hiérarchie typographique claire, thème sombre, contraste AA vérifié par un test. Toujours **aucune police ni ressource externe** (règle d’origine du projet : rien ne sort du navigateur). Pas de logo de Polytechnique : le site ne doit jamais passer pour un site officiel.

### La recherche sur Poly passe par l’Internet Archive
`polymtl.ca` renvoie un défi JavaScript d’Imperva à tout programme, et le projet s’interdit de contourner un captcha ou une protection anti-robot. Les pages publiques ont donc été lues dans leurs copies de l’Internet Archive (forme `id_` pour le HTML brut). Chaque fait garde l’adresse officielle, l’adresse archivée, la date de capture et l’extrait exact, et un second agent, indépendant, a revérifié chaque citation mot pour mot.

### On ne devine pas un code officiel
Le Guide dit que « ING » est à remplacer par le sigle du programme, mais aucun exemple archivé ne donne le code exact du génie logiciel. Plutôt que d’écrire « LOG500x » au hasard, l’outil doit garder le code et expliquer la règle avec sa source, en renvoyant à la personne coordonnatrice.

### Aucune nouvelle collecte de données
La base SQLite, les copies brutes et les pages enregistrées à la main ne sont pas versionnées : les données publiées (`site/public/data`) ne peuvent pas être recalculées ici. Tout ce qui est nouveau se calcule **dans le navigateur** à partir de ces fichiers. Les chiffres de la calibration (absents de l’export) vivent dans des fichiers de contenu **vérifiés par un test** contre `data/calibration/report.txt`.

### Pas d’autres programmes ni d’autres régions
Ajouter un programme demande des grilles de notions pour chacun de ses cours, donc une nouvelle version du critère et de nouveaux jugements humains à l’aveugle. Ajouter des universités demande de nouvelles collectes (souvent avec des pages enregistrées à la main). Les deux font partie de la feuille de route à proposer à Poly.

### Le vocabulaire interdit reste interdit
Le site a un test qui refuse « approuvé » et « équivalent officiel » dans tout texte affiché. Les textes officiels disent que la personne coordonnatrice « approuve » le contrat : les citations sont choisies ou coupées avec « […] » pour respecter la règle, et le site écrit « vérifie » ou « décide ».

### Outils de capture d’écran hors du dépôt
Pour regarder le site et pas seulement faire passer des tests, les captures utilisent `playwright-core` (Microsoft) avec le Chrome déjà installé, depuis un dossier temporaire : aucune dépendance ajoutée au projet pour cela.

---

## Comment fonctionnent les échanges à Poly (ce que la recherche a établi)

Résumé non officiel des pages publiques de Polytechnique Montréal, lues dans leurs copies de l’Internet Archive (captures de 2025 et 2026). **180 faits** ont été relevés par 6 agents de recherche (accueil international, admissibilité, contrat d’études, financement, partenaires, programme), puis **revérifiés un par un** par 6 agents indépendants : 164 confirmés tels quels, 9 affirmations resserrées, 7 citations corrigées, aucun rejet. Les pages et le personnel de Poly font foi.

- **Qui :** le Programme d’échanges internationaux (PEI), au Service aux étudiants de Polytechnique (SEP), sous la Direction des affaires académiques et de l’expérience étudiante ; la personne responsable des échanges du département pour les équivalences ; le Registrariat, qui publie le *Guide pour les contrats d’études hors Québec* (ECP.02P, rév. 01-2021) et reçoit les contrats.
- **La demande** se fait sur MoveON, l’année qui précède le départ (en 2026 : du 5 au 19 janvier pour l’automne 2026 ou l’hiver 2027 ; du 1er au 17 mai pour l’hiver 2027). On y **classe trois destinations** ([source](https://web.archive.org/web/20260416232240/https://etudiant.polymtl.ca/echanges-internationaux/3-preparer-la-demande-de-participation)).
- **Un contrat d’études par choix**, dès la demande : c’est à l’étudiant de *« chercher dans les répertoires de cours des universités d’accueil des cours équivalents »* à ceux qui lui restent (même source). C’est exactement l’étape que Polyéchanges outille.
- **Aucun précédent pour le génie logiciel :** le seul document des cours déjà acceptés chez des partenaires couvre *« pour l’instant […] seulement »* le génie mécanique et aérospatial (même source). Le département de génie informatique et génie logiciel écrit lui-même que peu d’universités offrent un cursus complet de génie logiciel, mais qu’elles offrent des cours semblables qui pourraient être crédités ([source](https://web.archive.org/web/20250216123551/https://www.polymtl.ca/gigl/programmes-d%C3%A9tudes/baccalaur%C3%A9at/volet-international)).
- **La sélection** (février ou mai) : moyenne cumulative 30 % ; motivation académique et professionnelle (dont l’intérêt pour les cours offerts), motivation personnelle, intégration et préparation (dont *« un choix de cours cohérent »*) 17,5 % chacune.
- **Après la sélection**, la personne responsable des échanges du département vérifie le contrat (descriptifs de cours et charges de travail à l’appui), le modifie au besoin et le signe ; c’est elle qui juge de la pertinence et de la charge.
- **Les règles de charge** que l’outil applique sont confirmées : temps plein = 12 crédits Poly par trimestre (12 à 15 recommandés) ; ECTS = 2 × crédits Poly sur l’ensemble des cours, tolérance de 15 % ; sinon, heures de contact comparées aux deux premiers chiffres du triplet horaire ; au plus 6 crédits hors génie (SSH500x) ; SSH3501 et les cours de communication de 1 crédit jamais au contrat.
- **Argent :** inscription à temps plein et droits de scolarité payés à Poly, aucun droit de scolarité à l’université d’accueil (d’autres frais peuvent s’y appliquer) ; bourse de mobilité si le financement du ministère est renouvelé (2 500 $ par trimestre en 2025-2026).
- **Au retour :** les cours réussis du contrat apparaissent avec la mention « Y » (crédits comptés, moyenne inchangée) ; un rapport de séjour est obligatoire.

### Ce que la recherche a changé dans le produit
- **Une erreur de l’outil actuel :** le Guide écrit que dans « ING500x », *« le « ING » sera remplacé par le sigle du programme »* ; l’outil affiche « ING500x » tel quel (le code était « LOG500x » avant le commit `154d1d1` du 12 novembre). Correction prévue dans `feat/ebauche-formulaire` : garder le code, expliquer la règle avec sa source, renvoyer à la personne coordonnatrice.
- **Nouvel avertissement prévu :** plus de 15 crédits Poly dépasse la charge à temps plein indiquée (12 à 15).
- **L’ébauche doit suivre le formulaire officiel** « Contrat d’études hors Québec » (établissement, pays, trimestre, unité de mesure, cours d’accueil en regard des cours de Poly), sans lignes de signature : elle ne doit jamais passer pour le formulaire.
- **Arguments pour la présentation à Poly :** un contrat par choix à préparer avant toute réponse du département ; aucune base de précédents pour le génie logiciel ; les consultations sans rendez-vous durent 5 à 10 minutes par étudiant ; proposition d’une base de précédents alimentée par les décisions du département, et d’une section « cours suivis et équivalences obtenues » dans le rapport de séjour.
- **Incohérences relevées dans les pages publiques** (à signaler au PEI comme un relevé utile, pas comme une critique) : poste téléphonique 2404 ou 5821 ; fin de la période de mai le 15 ou le 17 ; délais de modification du contrat différents entre le Guide de 2021 (1er novembre / 1er mars) et les Règlements 2025-2026 (15 décembre / 15 mars).

---

## Méthode de travail

- **Agents en parallèle, un arbre de travail par branche** (`git worktree`), chacun avec son port pour le serveur de prévisualisation. Les arbres partagent le `node_modules` principal par une jonction ; aucun agent n’avait le droit d’installer, de supprimer ou d’envoyer quoi que ce soit.
- **Chaque livraison passe par trois étapes :** construction, puis relecture par un autre agent chargé de **casser** le travail (cas limites, données réelles, accessibilité, captures d’écran claires et sombres, bureau et téléphone), puis correction, avec un test qui échoue avant chaque correction.
- **Avant chaque commit :** `npm test`, `npm run typecheck`, `npm run build`. Messages de commit en français, au format du dépôt (`feat:`, `fix:`, `style:`, `test:`, `chore:`, `docs:`).
- **Recherche :** 6 chercheurs, 6 vérificateurs indépendants, 1 synthèse ; 3,8 millions de jetons et 1 442 appels d’outils pour la recherche seule.
- **Captures :** script `playwright-core` + Chrome installé, hors du dépôt.

---

## Incidents et leçons

- **Veille du PC (02 h 47 → 09 h 05).** Windows a mis l’ordinateur en veille après 15 minutes sans activité (sur secteur) : tout le travail s’est arrêté, puis a repris au réveil en recommençant les tâches en cours. Pour une prochaine nuit : `powercfg /change standby-timeout-ac 0` (et `standby-timeout-dc` sur batterie).
- **`node_modules` partagé.** Un `git worktree remove --force` a suivi la jonction d’un arbre d’essai et effacé une partie du `node_modules` principal (réinstallé aussitôt, aucun fichier du projet touché). Règle depuis : retirer la jonction (`cmd /c rmdir`, qui n’efface jamais un vrai dossier non vide) avant de retirer l’arbre de travail.
- **Le temps des agents.** Au niveau de réflexion maximal, un agent met de 20 à 60 minutes par livraison. Avec la veille, cela explique pourquoi les pages n’étaient pas finies au point de contrôle.

---

## Ce qui reste à faire

- Finir et relire les pages : accueil, universités, cours, guide, méthode, coordination, présentation, ébauche calquée sur le formulaire, lien de partage dans l’outil (la logique de chacune est prête et testée).
- Corrections mineures relevées par la revue de la fondation : refermer le menu mobile quand on change de page par Précédent / Suivant ; `position: static !important` pour l’en-tête à l’impression ; décoder les segments accentués du chemin pour `aria-current` ; documenter qu’un lien interne `#id` ne doit pas remplacer la route.
- Confirmer avec le département le code d’orientation personnalisée du génie logiciel (« ING500x » où « ING » = sigle du programme).
- Ajouter le contact de l’équipe à la page de présentation avant de la montrer.

---

## Vérifications

- `main` au départ : 709 tests passés (1 ignoré : le test du vrai modèle, lancé à part par `npm run test:model`), types et construction sans erreur.
- `feat/fondation-site` : 761 tests passés, types et construction sans erreur ; revue de correction : aucun bloquant.
- Branches de logique, après rebasage sur la fondation (tests du site seulement) : coordination 272, cours 238, partage 250, universités 220, méthode 240 ; types sans erreur.
- Le flux « Vérifications » (`ci/verifications`) refera tout cela sur GitHub dès l’envoi d’une branche.

---

## Examiner le travail

```bash
git branch                                   # toutes les branches
git log --oneline main..feat/fondation-site  # le détail d'une branche
git diff main...feat/fondation-site --stat   # les fichiers touchés
git checkout integration/presentation        # tout le travail fusionné
npm run setup && npm run dev                 # puis ouvrir l'adresse affichée
git stash list                               # le travail mis de côté au point de contrôle
```

Pour fusionner une branche dans `main` : `git checkout main && git merge --no-ff <branche>` (en suivant l’ordre conseillé), puis `git push` quand tu veux publier.
