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
| `feat/fondation-site` | `main` | Système de design sobre et professionnel (clair et sombre, contraste AA), en-tête avec navigation, pied de page, lien d’évitement, routeur par ancre sans dépendance et registre de pages (une page = un fichier). L’outil garde exactement le même comportement. | en cours |
| `feat/accueil` | `feat/fondation-site` | Page d’accueil : promesse, exemple réel tiré des données, chiffres clés, fonctionnement en 4 étapes, raisons de s’y fier, publics. | à venir |
| `feat/universites` | `feat/fondation-site` | Annuaire des 15 universités partenaires et fiche par université (faits sourcés, trimestres, restrictions, correspondances les plus fortes). | logique terminée, page à venir |
| `feat/explorer-cours` | `feat/fondation-site` | Recherche dans les 1 492 cours en anglais (filtres, surlignage, correspondances). | logique en cours |
| `feat/guide-echange` | `feat/fondation-site` | Guide de l’échange à Poly, chaque phrase reliée à sa source archivée. | recherche en cours |
| `feat/methode` | `feat/fondation-site` | Page « Méthode et fiabilité » : provenance, calcul des niveaux, calibration à l’aveugle, gel du critère, limites. | logique en cours |
| `feat/espace-coordination` | `feat/fondation-site` | Vue des personnes coordonnatrices : matrice de couverture cours × universités, tableau filtrable des correspondances, export CSV pour Excel. | logique terminée, page à venir |
| `feat/presentation-poly` | `feat/fondation-site` | Page de présentation à Polytechnique : constat, apport, fiabilité, coûts, vie privée, feuille de route, proposition de pilote. Version imprimable. | à venir |
| `feat/lien-partage` | `feat/fondation-site` | Lien qui rouvre l’outil sur la sélection d’une étudiante ou d’un étudiant (pays, trimestre, cours, universités gardées), sans donnée personnelle. | logique terminée, intégration à venir |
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

## Incidents et leçons

- **Veille du PC (02 h 47 → 09 h 05).** Windows a mis l’ordinateur en veille après 15 minutes sans activité (sur secteur) : tout le travail s’est arrêté, puis a repris au réveil. Pour une prochaine nuit : `powercfg /change standby-timeout-ac 0` (et `standby-timeout-dc` sur batterie).
- **`node_modules` partagé.** Les arbres de travail (`git worktree`) partagent le `node_modules` principal par une jonction. Un `git worktree remove --force` a suivi la jonction et effacé une partie de `node_modules` (réinstallé aussitôt, aucun fichier du projet touché). Règle depuis : retirer la jonction (`cmd /c rmdir`) avant de retirer l’arbre de travail.

---

## Vérifications

État de départ sur `main` : 709 tests passés (1 ignoré : le test du vrai modèle, lancé à part par `npm run test:model`), types et construction sans erreur. Chaque branche est vérifiée de la même façon avant chaque commit (`npm test`, `npm run typecheck`, `npm run build`), et le flux « Vérifications » le refera sur GitHub.
