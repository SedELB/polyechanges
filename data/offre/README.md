# Offre complète d'une université

Tous les cours qu'une université annonce, de tous ses départements : de quoi choisir un cours libre. Le guide
[Ajouter tous les cours d'une université](../../pipeline/offre/README.md) explique comment en faire une autre.

<!-- tableau : écrit par npm run offre -->
| Université | Fichier | Cours | Proposés sur le site |
|---|---|---:|---:|
| KAIST | `kaist-kr.json` | 2 240 | 1 279 |
<!-- fin tableau -->

Les titres, les crédits, la langue et la saison sont ceux que l'université publie. Personne ne les a comparés aux cours de Poly.

## KAIST

### D'où viennent ces cours

La page publique [Academic Curricula](https://erp.kaist.ac.kr/com/lgin/SsoCtr/initExtPageWork.do?link=estblSubjt) de KAIST, pour
le printemps 2026, l'automne 2026 et le printemps 2027. `npm run offre-kaist` la relit poliment : 9 requêtes, 3 secondes entre
deux ; l'hôte ne publie pas de `robots.txt`. La réponse nomme les professeurs : elle reste dans `data/raw/`, hors du dépôt.

### Ce qui est proposé sur le site

Selon la fiche d'échange de KAIST (printemps 2026), un étudiant de bac suit des cours de bac, ou des cours de cycles supérieurs
marqués « Y ». Le site propose donc ceux-là, sauf :

- les mémoires, les projets de recherche avec un professeur et les stages ;
- les cours sans crédit ;
- la Graduate School of Medical Science and Engineering et l'école de commerce de Séoul (codes `MSE`, `BIZ` et `BME`), fermées aux
  étudiants en échange.

Un cours est réuni avec celui que le site compare déjà quand le code est le même, ou, pour un cours à sujet variable, quand le
sujet est le même.

### Ce qui manque

- **Les descriptions** : la liste n'en donne pas. Les plans de cours sont écrits par les professeurs : ils ne sont pas repris.
- **Les cours d'été et d'hiver**, et ceux qui ne sont pas donnés dans ces trois sessions.
- **Une équivalence** : `kaist-kr.semblables.json` dit seulement quels cours portent, d'après leur titre, sur le même sujet qu'un
  cours de Poly. Titres lus par une intelligence artificielle.

## Les autres universités

<!-- universites : écrit par npm run offre -->

<!-- fin universites -->

## Celles qui n'ont pas pu être lues

<!-- impossibles : écrit par npm run offre -->
Aucune pour l’instant.
<!-- fin impossibles -->
