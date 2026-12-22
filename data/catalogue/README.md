# Catalogue de KAIST

Tous les cours publiés par les départements d'informatique et de génie électrique de KAIST, traduits et classés.

| Fichier | Contenu |
|---|---|
| `kaist-kr.json` | Le catalogue : un tableau, un objet par cours. Écrit par la commande, ne pas modifier à la main. |
| `kaist-kr.traductions.json` | Nos traductions et nos catégories. C'est ici qu'on corrige une traduction. |

## Mettre à jour

```
npm run catalogue:kaist
```

La commande lit les pages publiques de KAIST (26 pages, une toutes les 3 secondes, environ une minute et demie), puis
liste les cours nouveaux, disparus ou modifiés. Avec `-- --hors-ligne`, elle relit les dernières copies gardées sur le
poste. Si KAIST change un texte, l'ancienne traduction n'est plus utilisée : le cours est listé « à traduire et classer ».

## Ce que contient un cours

- `_id` : stable d'une mise à jour à l'autre, par exemple `kaist-kr:CS.30000`.
- `titre` et `description` : `original` (tel que publié), `langueOriginale`, `fr` et `en`. `description` est `null` quand
  KAIST n'en publie pas.
- `categories` : une ou deux clés, la principale d'abord. Liste dans `pipeline/catalogue/modele.ts`. Vide pour les
  « sujets spéciaux » dont le sujet n'est pas publié.
- `credits`, `type`, `prealables`, `recommandes`, `domainesPublies` : tels que publiés. `heures` et `sessions` ne sont
  publiées que par le département d'informatique, `recommandes` et `domainesPublies` que par le génie électrique.
- `source` : adresse, date de consultation et empreinte de la page.
- `traitement` : qui a traduit et classé, et quand. C'est une IA, pas KAIST. Un titre anglais dont l'original est en
  coréen est donc notre traduction, pas forcément le titre anglais officiel.

## Erreurs visibles chez KAIST

Gardées telles que publiées. Ces deux cours sont classés d'après leur titre :

- `EE.49904(053)`, « Introduction to Integrated Photonics » : la description parle d'apprentissage par renforcement.
- `EE.70073`, « Bio-Medical CMOS IC Design » : la description présente le génie électrique en général.

## Vers MongoDB

Le format est prêt pour un import direct. `--mode upsert` met à jour les cours existants au lieu de les dupliquer :

```
mongoimport --db polyechanges --collection cours --jsonArray --mode upsert --file data/catalogue/kaist-kr.json
```

Cette commande n'a pas encore été essayée : aucune base n'est installée pour l'instant.
