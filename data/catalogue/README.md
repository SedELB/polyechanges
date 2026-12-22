# Catalogues des universités coréennes

Tous les cours publiés par les départements d'informatique et de génie électrique des quatre partenaires coréens de Poly,
traduits et classés. Un fichier par université, au même format.

| Université | Fichier | Cours | Sans description publiée |
|---|---|---:|---:|
| KAIST | `kaist-kr.json` | 379 | 13 |
| Korea University | `korea-kr.json` | 359 | 284 |
| POSTECH | `postech-kr.json` | 274 | 41 |
| SNU | `snu-kr.json` | 272 | 45 |

`<universite>.json` est écrit par la commande : ne pas le modifier à la main. `<universite>.traductions.json` contient nos
traductions et nos catégories : c'est là qu'on corrige une traduction.

## Mettre à jour

```
npm run catalogue -- snu-kr
```

La commande lit les pages publiques de l'université (`kaist-kr`, `korea-kr`, `postech-kr` ou `snu-kr`), une toutes les
3 secondes, puis liste les cours nouveaux, disparus ou modifiés. Avec `--hors-ligne`, elle relit les dernières copies
gardées sur le poste. Si l'université change un texte, l'ancienne traduction n'est plus utilisée : le cours est listé
« à traduire et classer ».

## D'où viennent les cours

| Université | Pages lues |
|---|---|
| KAIST | Les listes des deux départements (26 pages). |
| Korea University | Informatique : listes du premier cycle et des cycles supérieurs. Génie électrique : liste du premier cycle. |
| POSTECH | Les deux guides officiels 2026 en PDF, premier cycle et cycles supérieurs. |
| SNU | Les pages de cours des deux départements, premier cycle et cycles supérieurs. |

S'y ajoutent les cours que le site compare déjà (`data/mvp/cours-hotes/`) et que ces pages ne nomment pas : sujets d'une
session, listes d'échange. Leur `source.sha256` est `null`.

## Ce qui manque, et pourquoi

- **Korea University, informatique et IA** : aucune description, le département n'en publie pas. Son site en
  coréen ne répondait pas le 22 décembre 2026.
- **Korea University, génie électrique, cycles supérieurs** : le département ne publie pas la liste. Seuls les 27 cours des
  listes d'échange sont là.
- **POSTECH, sujets de session** (« ST: … ») : leur description est dans la fiche de l'enseignant, gardée hors du dépôt.
- **SNU, génie électrique** : le tableau du premier cycle contient aussi un lien au code incomplet (« 430.47 »), non repris.
- **Maths** : ajoutées à SNU seulement, parce que le site affiche leurs titres coréens.

## Ce que contient un cours

- `_id` : stable d'une mise à jour à l'autre, par exemple `kaist-kr:CS.30000`.
- `departement` : celui dont la page liste le cours. `autresCodes` : le même cours chez un autre département.
- `titre` et `description` : `original` (tel que publié), `langueOriginale`, `fr`, `en`, et `enPublie` : `true` quand
  l'anglais vient de l'université, `false` quand c'est notre traduction. `description` est `null` si rien n'est publié.
- `categories` : une ou deux clés, la principale d'abord. Liste dans `pipeline/catalogue/modele.ts`. Vide quand le sujet
  du cours n'est pas publié, ou qu'aucune des 16 ne convient (génie biomédical, par exemple).
- `credits`, `heures`, `type`, `sessions`, `prealables`, `recommandes`, `domainesPublies` : tels que publiés, `null` ou vide
  sinon.
- `source` : adresse, date de consultation et empreinte de la page. `sourceDescription` : seulement si la description vient
  d'une autre page.
- `traitement` : qui a traduit et classé, et quand. C'est une IA, pas l'université.

## Erreurs visibles chez les universités

Le texte original est gardé tel que publié.

- KAIST `EE.49904(053)`, « Introduction to Integrated Photonics » : la description parle d'apprentissage par renforcement.
  Classé d'après le titre.
- KAIST `EE.70073`, « Bio-Medical CMOS IC Design » : la description présente le génie électrique en général. Classé d'après
  le titre.
- Korea University `KECE323`, « Electromagnetic Fields and Waves » : la description parle de nanoélectronique. `KECE411` : la
  description s'arrête au milieu d'une phrase.
- POSTECH `EECE306` : la description commence par une phrase d'outil de réécriture oubliée. Elle n'est pas traduite.
- POSTECH `EECE750A-Z` : le guide y place la phrase du mémoire de maîtrise. Description laissée vide.
- SNU `4190.676`, « Artificial Neural Networks » : la description est celle du cours de langage naturel (`4190.678`). Classé
  d'après le titre.
- SNU `M2177.004300` : la fiche anglaise décrit un autre cours que la fiche coréenne. Seul le coréen est gardé.

## Vers MongoDB

Le format est prêt pour un import direct. `--mode upsert` met à jour les cours existants au lieu de les dupliquer :

```
mongoimport --db polyechanges --collection cours --jsonArray --mode upsert --file data/catalogue/kaist-kr.json
```

Cette commande n'a pas encore été essayée : aucune base n'est installée pour l'instant.
