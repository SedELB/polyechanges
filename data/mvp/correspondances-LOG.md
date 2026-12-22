# Correspondances LOG — résumé du calcul

Produit par `npm run donnees`. Méthode M, critère v2 gelé (modèle local all-MiniLM-L6-v2, notion couverte si
cosinus ≥ 0.55, ou ≥ 0.7 si une autre notion du cours lui ressemble à 0.7 ou plus). % = notions couvertes ÷ notions du cours de Poly.
Paires publiées : ≥ 25 %, ou jugées d'équivalence élevée, moyenne ou faible par la relecture. L'avis de la relecture décide de
l'ordre à l'écran, pas le %. Une estimation, jamais une équivalence officielle.

- Cours de grille comparés : 29 (GCH2730, INF1007, INF1015, INF1040, INF1205, INF1500, INF1600, INF2010, INF2610, INF2705, INF3405, INF3710, INF8085, INF8480, LOG1810, LOG2400, LOG2420, LOG2440, LOG3000, LOG3210, LOG3420, LOG3430, LOG8371, MTH1008, MTH2304, MTH3302, PHS1101, SSH3101, SSH3201).
- Cours au choix comparés en plus (listes de la page du programme) : 29 (GBM1611, INF8102, INF8103, INF8107, INF8111, INF8175, INF8215, INF8225, INF8245AE, INF8250E, INF8402, INF8405, INF8430, INF8460, INF8602, INF8725, INF8770, INF8775, INF8801A, INF8808, LOG4715, LOG8100, LOG8235, LOG8415E, LOG8430, LOG8704, LOG8715, MEC1210, PHS4700).
- Cours de grille sans notions (non comparés) : 9 — voir data/preuves/notions-cours-poly.md.
- Cours de grille jamais comparés : INF1900 (projet ou stage : non comparé), LOG2990 (projet ou stage : non comparé), LOG2995 (projet ou stage : non comparé), LOG3005 (jamais admissible au contrat d’études), LOG3005A (aucun crédit : non comparé), LOG3005I (aucun crédit : non comparé), LOG3900 (projet ou stage : non comparé), SSH3501 (jamais admissible au contrat d’études), ST01-LOG (projet ou stage : non comparé), STG01-LOG (projet ou stage : non comparé).
- kaist-kr : cours de cycles supérieurs non comparés — MoveOn : « Students are not allowed to register for courses from different levels of degree program. » (https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php, 2026-11-25T23:52:31.150Z).
- korea-kr : cours de cycles supérieurs non comparés — MoveOn : « Les étudiants de premier cycle ne sont pas autorisés à prendre des cours de deuxième cycle. » (https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php, 2026-11-25T23:52:34.153Z).

| Université | Cours publiés | Comparés | Sans description (non comparés) | En coréen seulement (non comparés) | Cycles sup. exclus | Équivalences proposées | Autres paires publiées |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 378 | 144 | 4 | 1 | 229 | 19 | 93 |
| korea-kr | 217 | 91 | 38 | 0 | 88 | 10 | 39 |
| postech-kr | 321 | 306 | 0 | 15 | 0 | 43 | 165 |
| snu-kr | 249 | 225 | 23 | 1 | 0 | 29 | 147 |

## Relecture à l’aveugle

| Université | Équivalence élevée | Moyenne | Faible | Écartées | Non relues |
| --- | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 4 | 15 | 77 | 16 | 0 |
| korea-kr | 3 | 7 | 34 | 5 | 0 |
| postech-kr | 15 | 28 | 115 | 50 | 0 |
| snu-kr | 8 | 21 | 101 | 46 | 0 |

## Répartition des % (paires publiées)

| Université | 0-25 % | 25-30 % | 30-40 % | 40-50 % | 50-60 % | 60-70 % | 70-80 % | 80-90 % | 90-100 % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 62 | 5 | 22 | 11 | 8 | 4 | 0 | 0 | 0 |
| korea-kr | 30 | 5 | 6 | 3 | 1 | 1 | 2 | 1 | 0 |
| postech-kr | 56 | 17 | 67 | 32 | 17 | 10 | 8 | 1 | 0 |
| snu-kr | 58 | 18 | 48 | 17 | 18 | 11 | 3 | 3 | 0 |

## Équivalences proposées par cours

Nombre de cours d’accueil jugés d’équivalence élevée ou moyenne.

| Sigle | kaist-kr | korea-kr | postech-kr | snu-kr |
| --- | ---: | ---: | ---: | ---: |
| GCH2730 | — | — | — | — |
| INF1007 | — | — | 2 | — |
| INF1015 | — | — | 1 | — |
| INF1040 | — | — | — | — |
| INF1205 | — | — | — | — |
| INF1500 | 1 | 1 | 2 | 2 |
| INF1600 | 1 | 1 | 4 | 2 |
| INF2010 | 1 | 1 | 1 | 1 |
| INF2610 | 1 | 1 | 2 | — |
| INF2705 | 1 | — | 1 | 1 |
| INF3405 | 1 | 1 | 2 | 1 |
| INF3710 | 1 | — | — | 1 |
| INF8085 | 1 | — | 1 | 1 |
| INF8480 | — | — | 1 | — |
| LOG1810 | 1 | — | 2 | 1 |
| LOG2400 | — | — | — | — |
| LOG2420 | 1 | — | 2 | — |
| LOG2440 | — | 1 | — | — |
| LOG3000 | 1 | — | 1 | — |
| LOG3210 | — | — | 1 | 1 |
| LOG3420 | 1 | — | — | — |
| LOG3430 | — | — | — | — |
| LOG8371 | — | — | — | — |
| MTH1008 | — | 1 | 3 | 2 |
| MTH2304 | — | 1 | 3 | — |
| MTH3302 | — | — | — | — |
| PHS1101 | — | — | — | — |
| SSH3101 | — | — | — | — |
| SSH3201 | — | — | — | — |
| GBM1611 | — | — | — | — |
| INF8102 | — | — | — | — |
| INF8103 | — | — | — | — |
| INF8107 | — | — | — | — |
| INF8111 | — | — | 2 | 2 |
| INF8175 | — | — | 1 | 2 |
| INF8215 | — | — | 1 | 2 |
| INF8225 | — | — | 2 | 3 |
| INF8245AE | 1 | — | 2 | 1 |
| INF8250E | 2 | — | — | 1 |
| INF8402 | — | — | — | 1 |
| INF8405 | 1 | — | — | — |
| INF8430 | — | — | — | — |
| INF8460 | — | — | 2 | 1 |
| INF8602 | — | — | — | — |
| INF8725 | 1 | 2 | 2 | 1 |
| INF8770 | — | — | — | — |
| INF8775 | 1 | — | 1 | 1 |
| INF8801A | — | — | — | — |
| INF8808 | 1 | — | 1 | 1 |
| LOG4715 | — | — | — | — |
| LOG8100 | — | — | — | — |
| LOG8235 | — | — | — | — |
| LOG8415E | — | — | — | — |
| LOG8430 | — | — | — | — |
| LOG8704 | — | — | — | — |
| LOG8715 | — | — | — | — |
| MEC1210 | — | — | — | — |
| PHS4700 | — | — | — | — |
