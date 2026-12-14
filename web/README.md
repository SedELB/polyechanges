# web — site Angular statique du MVP

Site **statique**, sans serveur ni API : il charge les fichiers JSON que le pipeline écrit dans `public/data/`
(format : [`public/data/README.md`](public/data/README.md), contrat : `shared/mvp/`).

## Versions

- **Angular 21.2** (dernière LTS compatible avec Node 22.19.0, décision du 14 déc. 2026) : `@angular/core` 21.2.27,
  `@angular/cli` et `@angular/build` 21.2.33. Angular 22 demande Node 22.22.3 ou plus récent.
- TypeScript 5.9.3, Vitest 4.1.12 et jsdom 28.1.0 pour les tests (versions installées par `package-lock.json`).
- Police Source Sans 3 auto-hébergée (`@fontsource/source-sans-3`).

## Commandes (depuis la racine du dépôt)

- `npm run dev` : serveur de développement Angular (http://localhost:4200).
- `npm test` : tests du pipeline et du contrat, puis tests du web (`ng test`).
- `npm run build` : types du pipeline et du contrat, puis construction du web dans `web/dist/web/browser`.

## GitHub Pages

- Routage par hash (`withHashLocation`) : un rechargement de page marche sans réécriture d'adresse.
- `base href` configurable à la construction : `npm run build -w web -- --base-href /polyechanges/`
  (`.github/workflows/pages.yml` le fait avec le nom du dépôt). Par défaut : `/`.
- Les données sont lues à `data/<fichier>`, relatif au `base href`.

## Organisation

- `src/app/etapes/` : les quatre étapes du scénario (Profil, Grille, Université, Correspondance), vides pour l'instant.
- `src/app/donnees/` : service d'accès aux données (`absent` si un fichier manque, `erreur` s'il est illisible) et
  filtres des correspondances (seuil de 50 %, recommandations).
- `src/app/theme/` : thème « Graphite » clair ou sombre ; suit le système par défaut, choix mémorisé.
- `src/testing/` : données d'exemple réservées aux tests, jamais servies.
