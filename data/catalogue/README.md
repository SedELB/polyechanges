# Catalogues des universités d'Asie

Des cours d'informatique, de génie électrique et de mathématiques, traduits en français et classés. Un fichier par
université, au même format.

## Corée du Sud

Tous les cours publiés par les départements d'informatique et de génie électrique des quatre partenaires de Poly.

| Université | Fichier | Cours | Sans description publiée |
|---|---|---:|---:|
| KAIST | `kaist-kr.json` | 379 | 13 |
| Korea University | `korea-kr.json` | 359 | 284 |
| POSTECH | `postech-kr.json` | 274 | 41 |
| SNU | `snu-kr.json` | 272 | 45 |

## Ailleurs en Asie

Seulement les cours donnés en anglais que le site a déjà lus (preuves de la langue : `data/preuves/langue-asie.md`). Les 126 cours
d'autres départements ajoutés le 28 déc. 2026 n'y sont pas (`pipeline/catalogue/horsCatalogue.ts`).

| Université | Fichier | Cours | Sans description |
|---|---|---:|---:|
| Chulalongkorn University | `chulalongkorn-university-th.json` | 63 | 0 |
| City University of Hong Kong | `cityu-hk.json` | 14 | 8 |
| Doshisha University | `doshisha-jp.json` | 23 | 0 |
| Indian Institute of Technology Bombay (IIT Bombay) | `indian-institute-of-technology-bombay-iit-bombay-in.json` | 158 | 17 |
| Indian Institute of Technology Delhi (IIT Delhi) | `indian-institute-of-technology-delhi-iit-delhi-in.json` | 323 | 0 |
| Indian Institute of Technology Guwahati (IIT Guwahati) | `indian-institute-of-technology-guwahati-iit-guwahati-in.json` | 103 | 5 |
| Institute of Science Tokyo | `sciencetokyo-jp.json` | 53 | 9 |
| Nagoya University | `nagoya-jp.json` | 36 | 0 |
| Nanyang Technological University | `nanyang-technological-university-sg.json` | 220 | 0 |
| National Cheng Kung University | `ncku-tw.json` | 16 | 0 |
| National Taiwan University | `ntu-tw.json` | 96 | 19 |
| National Taiwan University of Science and Technology (Taiwan Tech) | `ntust-tw.json` | 129 | 0 |
| National Yang Ming Chiao Tung University | `nycu-tw.json` | 130 | 17 |
| Shanghai Jiao Tong University | `sjtu-cn.json` | 121 | 4 |
| Singapore University of Technology and Design | `singapore-university-of-technology-and-design-sg.json` | 57 | 0 |
| Tohoku University | `tohoku-jp.json` | 5 | 0 |
| Tongji University | `tongji-cn.json` | 65 | 65 |
| Universiti Malaya (UM) | `universiti-malaya-um-my.json` | 91 | 0 |
| Universiti Teknologi Malaysia (UTM) | `universiti-teknologi-malaysia-utm-my.json` | 120 | 0 |
| VinUniversity | `vinuniversity-vn.json` | 42 | 0 |

## Les deux fichiers d'une université

`<universite>.json` est écrit par la commande : ne pas le modifier à la main. `<universite>.traductions.json` contient nos
traductions et nos catégories : c'est là qu'on corrige une traduction.

## Mettre à jour

```
npm run catalogue -- snu-kr
```

Pour la Corée du Sud (`kaist-kr`, `korea-kr`, `postech-kr`, `snu-kr`), la commande lit les pages publiques, une toutes les
3 secondes. Pour les autres, elle reprend `data/mvp/cours-hotes/` : lance d'abord `npm run lire-asie` (Singapour,
Inde, Malaisie, Thaïlande, Vietnam) ou `npm run cours-repris` (les 11 listes du premier site, sans téléchargement). Elle liste ensuite les cours nouveaux, disparus ou modifiés. Avec `--hors-ligne`, elle relit les dernières copies
gardées sur le poste (Corée seulement). Si l'université change un texte, l'ancienne traduction n'est plus utilisée : le cours est listé
« à traduire et classer ».

## D'où viennent les cours coréens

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
- **Maths de Corée** : ajoutées à SNU seulement, parce que le site affiche leurs titres coréens.
- **Ailleurs en Asie** : le type de cours, les sessions, les préalables et le plan détaillé (32 cours de SUTD) ne sont pas
  repris : `type` et `sessions` sont `null`, `prealables` est vide, même quand l'université les publie.
- **8 descriptions** (4 à NTU Taïwan, 3 à NYCU, 1 à Science Tokyo) nomment une personne : gardées hors du dépôt.
- **2 descriptions de NYCU** (`CSIC30062`, `EEBM30034`) donnaient le lien Google Meet du cours : le lien est retiré, le reste
  du texte est tel que publié.
- **Tongji** : aucune description publiée. Ses cours sont classés d'après leur titre.

## Ce que contient un cours

- `_id` : stable d'une mise à jour à l'autre, par exemple `kaist-kr:CS.30000`.
- `departement` : celui dont la page liste le cours, ou que son code désigne ; `autre` quand rien ne le dit (173 cours
  d'Asie, dont tous ceux de Doshisha, de Nagoya et de Tohoku). `autresCodes` : le même cours chez un autre département.
- `titre` et `description` : `original` (tel que publié), `langueOriginale`, `fr`, `en`, et `enPublie` : `true` quand
  l'anglais vient de l'université, `false` quand c'est notre traduction. Langues : `en`, `ko` ou `zh` (26 cours de Taïwan). `description` est `null` si rien n'est publié.
- `categories` : une ou deux clés, la principale d'abord. Liste dans `pipeline/catalogue/modele.ts`. Vide quand le sujet
  du cours n'est pas publié, ou qu'aucune des 16 ne convient (génie biomédical, par exemple).
- `heures` : heures de cours et de laboratoire par semaine, et de travaux dirigés quand il y en a.
- `credits`, `type`, `sessions`, `prealables`, `recommandes`, `domainesPublies` : tels que publiés, `null` ou vide
  sinon.
- `source` : adresse, date de consultation et empreinte de la page. `sourceDescription` : seulement si la description vient
  d'une autre page.
- `traitement` : qui a traduit et classé, et quand. C'est une IA, pas l'université : Claude Opus 5.6 pour la Corée, Claude
  Sonnet 5.6 pour le reste de l'Asie.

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
- Universiti Malaya `WIX3001`, « Soft computing » : la description porte sur les structures de données. Classé d'après la
  description.
- SNU `M2177.004300` : la fiche anglaise décrit un autre cours que la fiche coréenne. Seul le coréen est gardé.

## Vers MongoDB

Le format est prêt pour un import direct. `--mode upsert` met à jour les cours existants au lieu de les dupliquer :

```
mongoimport --db polyechanges --collection cours --jsonArray --mode upsert --file data/catalogue/kaist-kr.json
```

Cette commande n'a pas encore été essayée : aucune base n'est installée pour l'instant.
