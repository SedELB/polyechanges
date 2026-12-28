# « L'envol » : la signature d'animation du site

L'idée vient du logo et de la ligne de l'accueil : **une ligne se trace, ses stations s'allument sur son passage, et rien ne saute.**
Une animation répond à un geste ou suit un changement ; elle ne décore pas.

## Les gestes

| Geste | Quand | Comment |
|---|---|---|
| **Tracer** | Un lien, une progression, un résultat | `animation: trace` sur un tracé qui porte `pathLength="1"` ; `allonge` ou `descend` pour un trait en CSS |
| **La vague** | Plusieurs éléments arrivent ensemble | `.cascade` sur le parent, ou `.vague` avec `--rang` (0, 1, 2…) sur chacun |
| **Relever** | Un texte en remplace un autre, au même endroit | Parent `.releve`, texte `.mot` avec `animate.leave="mot-part"`, dans un `@for` suivi par le texte |
| **Glisser** | Un bloc change de hauteur | `appSouple` sur le bloc |
| **Replacer** | Une liste change d'ordre ou perd une ligne | `appFluide` sur la liste |
| **Poser** | Un choix est pris | `animation: pose` |
| **Lever** | Le titre d'un écran arrive | Rien à faire : `.intro h1` et `.banniere h1` |
| **Strates** | Des aplats côte à côte apparaissent au défilement | `.strates` sur le parent, `--i` sur chacun |
| **Compter** | Un nombre change | `<app-compteur [valeur]="n" />` |

Pour beaucoup de textes à la fois, garder l'ancien dans les données plutôt que `animate.leave` (voir `grille/apercu.ts`) : Angular retire
trop tôt ceux qui sont imbriqués.

Relever un texte :

```html
<h2 class="releve">
  @for (t of [titre()]; track t) {
    <span class="mot" animate.leave="mot-part">{{ t }}</span>
  }
</h2>
```

Une seule chose bouge sans geste : le trafic d'avions du ciel de l'accueil (`mouvement/reseau.css`, `--d-vol`). Il montre que chaque ligne mène
quelque part. N'en ajouter nulle part ailleurs : un écran où l'on travaille reste calme.

## Les temps et les courbes

- Les durées et les courbes sont des jetons de `web/src/styles.css` : `--d-court` (150 ms) pour un survol, `--d-long` (400 ms) et
  `--d-ressort` (450 ms) pour une arrivée, `--d-trace` (700 ms) pour une ligne. `--pas` (35 ms) sépare deux éléments d'une vague.
- `--arrivee` pour ce qui arrive, `--sortie` pour ce qui part, `--course` pour ce qui se trace. Pas de rebond.
- Une vague entière tient en une seconde environ, et n'empêche jamais de cliquer.

## Les règles

- Bouger `translate`, `scale`, `opacity`, `clip-path` ou `stroke-dashoffset`. La hauteur seulement par `appSouple`.
- Le contenu qui part reste visible jusqu'à ce que le nouveau arrive : jamais de trou.
- Avec « Animations : Jamais » (`data-mouvement='non'`), tout est là tout de suite. Une animation liée au défilement doit être coupée à la
  main, à la fin de `mouvement.css`.
