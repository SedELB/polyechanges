# Polyéchanges

> **Projet étudiant non officiel.** Polyéchanges n’est ni publié ni validé par Polytechnique Montréal. Il ne remplace ni la personne coordonnatrice des échanges du département, ni le contrat d’études officiel.

Polyéchanges aide les étudiantes et étudiants en génie logiciel de Polytechnique Montréal à trouver des **équivalences probables de cours** dans les universités partenaires d’Asie (Chine, dont Hong Kong, Japon, Corée du Sud, Taïwan), avec, pour chaque information, **sa source, sa date et l’extrait exact**. Le parcours : choisir une destination, cocher ses cours de Poly, comparer les universités, garder jusqu’à 3 universités et copier l’ébauche du contrat d’études.

---

## English summary

*(You wrote to me in English, so here is the short version. The rest of this README is in French, like the code, the site and the people at Poly who will read it.)*

- **Goal of the overnight work:** turn the student tool into a professional website that can be presented to Polytechnique Montréal, and document every change and the reasons behind it.
- **Branches:** each feature lives on its own branch. The two that only touch tooling start from `main`. Every website feature starts from `feat/fondation-site` (new design system, site header and footer, page router), because every page needs it. `main` was never modified and **nothing was pushed to GitHub**: a push to `main` publishes the site automatically (`.github/workflows/pages.yml`).
- **Research on Poly's exchange process:** `polymtl.ca` is protected by an anti-bot wall (Imperva). The project's own rule is to never get around a captcha or a bot wall, so its public pages were read through **Internet Archive copies**. Every fact used on the site keeps its archived URL, its capture date and the exact quote.
- **Incident:** the PC went to sleep at about 02:47 and froze all work until 09:05 (Windows puts it to sleep after 15 minutes idle on AC power). For the next long run: `powercfg /change standby-timeout-ac 0`.
- **Status:** see the table in “Ce qui a été ajouté”. It is kept up to date as branches are finished.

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

**Pourquoi `npm run setup` plutôt que `npm ci` sous Windows.** `npm ci` lit `better-sqlite3` depuis le fichier de verrouillage, où le champ `gypfile: false` du paquet est absent. npm en déduit qu’il faut compiler (`node-gyp rebuild`), ce qui échoue sans Visual Studio, alors que le paquet livre déjà ses binaires (`prebuilds/win32-x64.node`). `npm run setup` installe sans scripts, puis relance seulement ceux d’esbuild et d’onnxruntime-node (qui livre aussi ses binaires Windows ; son script ne télécharge que CUDA, sous Linux). Vérifié sur un clone neuf, sans Visual Studio : 16 secondes, 709 tests passés. Sous Linux (GitHub Actions), `npm ci` reste valable.

---

## Ce qui a été ajouté (nuit du 16 novembre 2026)

| Branche | Part de | Contenu | État |
|---|---|---|---|
| `ci/verifications` | `main` | Flux GitHub Actions « Vérifications » : tests, types et construction sur toute branche autre que `main` et sur chaque demande de fusion, sous Linux et sous Windows. Dependabot mensuel, regroupé. | terminé |
| `fix/installation-windows` | `main` | `npm run setup` : installation sans compilation sous Windows. | terminé |
| `feat/fondation-site` | `main` | Système de design sobre et professionnel (clair et sombre, contraste AA vérifié par un test qui lit les jetons), en-tête avec navigation, pied de page, lien d’évitement, routeur par ancre sans dépendance, registre de pages (une page = un fichier), composants réutilisables. L’outil garde le même comportement et passe à l’adresse `#/outil`. | construite (761 tests), revue en cours |
| `feat/accueil` | `feat/fondation-site` | Page d’accueil : promesse, exemple réel tiré des données, chiffres clés, fonctionnement en 4 étapes, raisons de s’y fier, publics. | en construction |
| `feat/universites` | `feat/fondation-site` | Annuaire des 15 universités partenaires et fiche par université (faits sourcés, trimestres, restrictions, correspondances les plus fortes). | logique terminée et durcie, page en construction |
| `feat/explorer-cours` | `feat/fondation-site` | Recherche dans les 1 492 cours en anglais (filtres, surlignage, correspondances). | logique terminée, page en construction |
| `feat/guide-echange` | `feat/fondation-site` | Guide de l’échange à Poly, chaque phrase reliée à sa source archivée (180 faits vérifiés). | recherche terminée, page en construction |
| `feat/methode` | `feat/fondation-site` | Page « Méthode et fiabilité » : provenance, calcul des niveaux, calibration à l’aveugle, gel du critère, limites. | contenu terminé (chiffres vérifiés par test), page en construction |
| `feat/espace-coordination` | `feat/fondation-site` | Vue des personnes coordonnatrices : matrice de couverture cours × universités, tableau filtrable des correspondances, export CSV pour Excel. | logique terminée, page en construction |
| `feat/presentation-poly` | `feat/fondation-site` | Page de présentation à Polytechnique : constat (sourcé), apport, fiabilité, coûts, vie privée, feuille de route, proposition de pilote. Version imprimable. | en construction |
| `feat/ebauche-formulaire` | `feat/fondation-site` | L’ébauche de contrat suit la structure du formulaire officiel « Contrat d’études hors Québec » ; avertissement au-delà de 15 crédits ; règle du code ING500x expliquée avec sa source (correction). | en construction |
| `feat/lien-partage` | `feat/fondation-site` | Lien qui rouvre l’outil sur la sélection d’une étudiante ou d’un étudiant (pays, trimestre, cours, universités gardées), sans donnée personnelle. | logique terminée et durcie, intégration en construction |
| `docs/readme` | `main` | Ce fichier, et l’exception `!README.md` dans `.gitignore`. | en cours |

**Ordre de fusion conseillé :** `fix/installation-windows`, `ci/verifications`, `feat/fondation-site`, puis les branches de pages dans n’importe quel ordre (elles n’ajoutent que leurs propres fichiers), puis `docs/readme`.

---

## Décisions et raisons

### Branches locales, rien n’est envoyé
Un envoi sur `main` publie le site (`pages.yml`). Toutes les branches restent locales ; à toi de choisir ce que tu envoies et fusionnes.

### Une branche par fonctionnalité, empilées sur la fondation
Chaque page a besoin du nouveau design, de l’en-tête et du routeur. Plutôt que de recopier cette base dans chaque branche (et de créer des conflits partout), les branches de pages partent de `feat/fondation-site`. Le registre de pages (`import.meta.glob` sur `site/src/pages/*.page.tsx`) fait qu’une page s’ajoute **en créant un fichier**, sans modifier l’en-tête, le routeur ni `App.tsx` : les branches de pages ne se marchent pas dessus et se fusionnent sans conflit.

### Un routeur par ancre, maison
GitHub Pages ne sait pas rediriger les adresses inconnues vers `index.html`. Les adresses en `#/…` marchent partout, sans configuration du serveur, et quelques dizaines de lignes évitent une dépendance de plus.

### Un design sobre plutôt que « papier d’atelier »
L’ancien style (fond crème, gros contours, ombres décalées, cartes qui tournent au survol) était sympathique pour des étudiants, mais peu crédible devant un service institutionnel. Le nouveau style vise : fond neutre, surfaces blanches, filets fins, une couleur principale, typographie hiérarchisée, thème sombre, contraste AA (vérifié par calcul pour chaque couleur). Toujours **aucune police ni ressource externe** (règle d’origine du projet : rien ne sort du navigateur).

### La recherche sur Poly passe par l’Internet Archive
`polymtl.ca` renvoie un défi JavaScript d’Imperva à tout programme. Le projet s’interdit de contourner un captcha ou une protection anti-robot. Les pages publiques ont donc été lues dans leurs copies de l’Internet Archive (forme `id_` pour le HTML brut). Chaque fait garde l’adresse officielle, l’adresse archivée, la date de capture et l’extrait exact ; un second agent, indépendant, revérifie chaque citation mot pour mot avant qu’elle soit utilisée.

### Aucune nouvelle collecte de données
La base SQLite, les copies brutes et les pages enregistrées à la main ne sont pas versionnées : les données publiées (`site/public/data`) ne peuvent pas être recalculées ici. Tout ce qui est nouveau est calculé **dans le navigateur** à partir de ces fichiers. Les chiffres de la calibration (qui ne sont pas dans l’export) vivent dans des fichiers de contenu, **vérifiés par un test** contre `data/calibration/report.txt`.

### Pas d’autres programmes ni d’autres régions cette nuit
Ajouter un programme demande des grilles de notions pour chacun de ses cours, donc une nouvelle version du critère et de nouveaux jugements humains à l’aveugle. Ajouter des universités demande de nouvelles collectes (et souvent des pages enregistrées à la main). Les deux sont décrits dans la feuille de route de la page Présentation.

### Outils de capture d’écran hors du dépôt
Les captures utilisent `playwright-core` (Microsoft) avec le Chrome déjà installé, depuis un dossier temporaire : aucune dépendance ajoutée au projet pour cela.

---

## Comment fonctionnent les échanges à Poly (ce que la recherche a établi)

Résumé non officiel des pages publiques de Polytechnique Montréal, lues dans leurs copies de l’Internet Archive (captures de 2025 et 2026). **180 faits** ont été relevés par 6 agents de recherche (accueil international, admissibilité, contrat d’études, financement, partenaires, programme), puis **revérifiés un par un** par 6 agents indépendants : 164 confirmés tels quels, 9 affirmations resserrées, 7 citations corrigées, aucun rejet. Ce sont ces faits, et eux seuls, qui alimentent le guide et la présentation du site. Les pages et le personnel de Poly font foi.

- **Qui :** le Programme d’échanges internationaux (PEI), au Service aux étudiants de Polytechnique (SEP), sous la Direction des affaires académiques et de l’expérience étudiante ; la personne responsable des échanges du département pour les équivalences ; le Registrariat, qui publie le *Guide pour les contrats d’études hors Québec* (ECP.02P, rév. 01-2021) et reçoit les contrats.
- **La demande** se fait sur MoveON, l’année qui précède le départ (en 2026 : du 5 au 19 janvier pour l’automne 2026 ou l’hiver 2027 ; du 1er au 17 mai pour l’hiver 2027). On y **classe trois destinations** ([source](https://web.archive.org/web/20260416232240/https://etudiant.polymtl.ca/echanges-internationaux/3-preparer-la-demande-de-participation)).
- **Un contrat d’études par choix**, dès la demande : c’est à l’étudiant de *« chercher dans les répertoires de cours des universités d’accueil des cours équivalents »* à ceux qui lui restent ([même source](https://web.archive.org/web/20260416232240/https://etudiant.polymtl.ca/echanges-internationaux/3-preparer-la-demande-de-participation)). C’est exactement l’étape que Polyéchanges outille.
- **Aucun précédent pour le génie logiciel :** le seul document des cours déjà acceptés chez des partenaires couvre *« pour l’instant […] seulement »* le génie mécanique et aérospatial (même source). Le département de génie informatique et génie logiciel écrit lui-même que peu d’universités offrent un cursus complet de génie logiciel, mais qu’elles offrent des cours semblables qui pourraient être crédités ([source](https://web.archive.org/web/20250216123551/https://www.polymtl.ca/gigl/programmes-d%C3%A9tudes/baccalaur%C3%A9at/volet-international)).
- **La sélection** (février ou mai) : moyenne cumulative 30 % ; motivation académique et professionnelle (dont l’intérêt pour les cours offerts), motivation personnelle, intégration et préparation (dont *« un choix de cours cohérent »*) 17,5 % chacune.
- **Après la sélection**, la personne responsable des échanges du département vérifie le contrat (descriptifs de cours et charges de travail à l’appui), le modifie au besoin et le signe ; c’est elle qui juge de la pertinence et de la charge.
- **Les règles de charge** que l’outil applique sont confirmées : temps plein = 12 crédits Poly par trimestre (12 à 15 recommandés) ; ECTS = 2 × crédits Poly sur l’ensemble des cours, tolérance de 15 % ; sinon, heures de contact comparées aux deux premiers chiffres du triplet horaire ; au plus 6 crédits hors génie (SSH500x) ; SSH3501 et les cours de communication de 1 crédit jamais au contrat.
- **Argent :** inscription à temps plein et droits de scolarité payés à Poly, aucun droit de scolarité à l’université d’accueil (d’autres frais peuvent s’y appliquer) ; bourse de mobilité si le financement du ministère est renouvelé (2 500 $ par trimestre en 2025-2026).
- **Au retour :** les cours réussis du contrat apparaissent avec la mention « Y » (crédits comptés, moyenne inchangée) ; un rapport de séjour est obligatoire.

### Ce que la recherche a changé dans le produit
- **Une erreur de l’outil actuel :** le Guide écrit que dans « ING500x », *« le « ING » sera remplacé par le sigle du programme »* ; l’outil affiche « ING500x » tel quel. Aucun exemple archivé ne donne le code exact pour le génie logiciel (LOG500x est seulement probable) : la branche `feat/ebauche-formulaire` garde le code mais explique la règle, avec sa source, et renvoie à la personne coordonnatrice. On ne devine pas un code officiel.
- **Nouvel avertissement :** plus de 15 crédits Poly dépasse la charge à temps plein indiquée (12 à 15).
- **L’ébauche suit le formulaire officiel** « Contrat d’études hors Québec » (établissement, pays, trimestre, unité de mesure, cours d’accueil en regard des cours de Poly), sans lignes de signature : elle ne doit jamais passer pour le formulaire.
- **Piège de vocabulaire :** les textes officiels disent que la personne coordonnatrice *« approuve »* le contrat ; le site s’interdit ce mot (test `forbiddenWords`), donc les citations affichées sont coupées avec « […] » ou choisies ailleurs dans la même page.
- **Incohérences relevées dans les pages publiques** (à signaler au PEI comme un relevé utile, pas comme une critique) : poste téléphonique 2404 ou 5821 ; fin de la période de mai le 15 ou le 17 ; délais de modification du contrat différents entre le Guide de 2021 (1er novembre / 1er mars) et les Règlements 2025-2026 (15 décembre / 15 mars).

---

## Incidents et leçons

- **Veille du PC (02 h 47 → 09 h 05).** Windows a mis l’ordinateur en veille après 15 minutes sans activité (sur secteur) : tout le travail s’est arrêté, puis a repris au réveil. Pour une prochaine nuit : `powercfg /change standby-timeout-ac 0` (et `standby-timeout-dc` sur batterie).
- **`node_modules` partagé.** Les arbres de travail (`git worktree`) partagent le `node_modules` principal par une jonction. Un `git worktree remove --force` a suivi la jonction et effacé une partie de `node_modules` (réinstallé aussitôt, aucun fichier du projet touché). Règle depuis : retirer la jonction (`cmd /c rmdir`) avant de retirer l’arbre de travail.

---

## Vérifications

État de départ sur `main` : 709 tests passés (1 ignoré : le test du vrai modèle, lancé à part par `npm run test:model`), types et construction sans erreur. Chaque branche est vérifiée de la même façon avant chaque commit (`npm test`, `npm run typecheck`, `npm run build`), et le flux « Vérifications » le refera sur GitHub.
