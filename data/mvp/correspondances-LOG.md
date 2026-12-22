# Correspondances LOG — résumé du calcul

Produit par `npm run donnees`. Méthode M, critère v2 gelé (modèle local all-MiniLM-L6-v2, notion couverte si
cosinus ≥ 0.55, ou ≥ 0.7 si une autre notion du cours lui ressemble à 0.7 ou plus). % = notions couvertes ÷ notions du cours de Poly. Paires gardées : ≥ 25 % ; affichées en
premier au-dessus de 50 %. Une estimation calculée, jamais une équivalence officielle.

- Cours de grille comparés : 29 (GCH2730, INF1007, INF1015, INF1040, INF1205, INF1500, INF1600, INF2010, INF2610, INF2705, INF3405, INF3710, INF8085, INF8480, LOG1810, LOG2400, LOG2420, LOG2440, LOG3000, LOG3210, LOG3420, LOG3430, LOG8371, MTH1008, MTH2304, MTH3302, PHS1101, SSH3101, SSH3201).
- Cours au choix comparés en plus (listes de la page du programme) : 29 (GBM1611, INF8102, INF8103, INF8107, INF8111, INF8175, INF8215, INF8225, INF8245AE, INF8250E, INF8402, INF8405, INF8430, INF8460, INF8602, INF8725, INF8770, INF8775, INF8801A, INF8808, LOG4715, LOG8100, LOG8235, LOG8415E, LOG8430, LOG8704, LOG8715, MEC1210, PHS4700).
- Cours de grille sans notions (non comparés) : 9 — voir data/preuves/notions-cours-poly.md.
- Cours de grille jamais comparés : INF1900 (projet ou stage : non comparé), LOG2990 (projet ou stage : non comparé), LOG2995 (projet ou stage : non comparé), LOG3005 (jamais admissible au contrat d’études), LOG3005A (aucun crédit : non comparé), LOG3005I (aucun crédit : non comparé), LOG3900 (projet ou stage : non comparé), SSH3501 (jamais admissible au contrat d’études), ST01-LOG (projet ou stage : non comparé), STG01-LOG (projet ou stage : non comparé).
- kaist-kr : cours de cycles supérieurs non comparés — MoveOn : « Students are not allowed to register for courses from different levels of degree program. » (https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php, 2026-11-25T23:52:31.150Z).
- korea-kr : cours de cycles supérieurs non comparés — MoveOn : « Les étudiants de premier cycle ne sont pas autorisés à prendre des cours de deuxième cycle. » (https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php, 2026-11-25T23:52:34.153Z).

| Université | Cours publiés | Comparés | Sans description (non comparés) | En coréen seulement (non comparés) | Cycles sup. exclus | Paires > 50 % | Paires 25–50 % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 366 | 141 | 4 | 1 | 220 | 5 | 45 |
| korea-kr | 165 | 39 | 38 | 0 | 88 | 3 | 10 |
| postech-kr | 179 | 138 | 0 | 41 | 0 | 14 | 80 |
| snu-kr | 94 | 71 | 22 | 1 | 0 | 6 | 36 |

## Relecture à l’aveugle

| Université | Équivalence élevée | Moyenne | Faible | Écartées | Non relues |
| --- | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 4 | 9 | 21 | 16 | 0 |
| korea-kr | 2 | 3 | 5 | 3 | 0 |
| postech-kr | 12 | 14 | 37 | 31 | 0 |
| snu-kr | 5 | 8 | 12 | 17 | 0 |

## Répartition des % (paires gardées)

| Université | 25-30 % | 30-40 % | 40-50 % | 50-60 % | 60-70 % | 70-80 % | 80-90 % | 90-100 % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 5 | 22 | 11 | 8 | 4 | 0 | 0 | 0 |
| korea-kr | 4 | 3 | 2 | 1 | 1 | 1 | 1 | 0 |
| postech-kr | 11 | 42 | 18 | 10 | 8 | 4 | 1 | 0 |
| snu-kr | 10 | 15 | 6 | 6 | 3 | 0 | 2 | 0 |

## Meilleur % par cours

| Sigle | kaist-kr | korea-kr | postech-kr | snu-kr |
| --- | ---: | ---: | ---: | ---: |
| GCH2730 | — | — | — | — |
| INF1007 | 25 | 25 | 25 | — |
| INF1015 | 33 | — | 25 | 25 |
| INF1040 | 30 | — | — | — |
| INF1205 | — | — | 27 | — |
| INF1500 | 45 | 36 | — | 45 |
| INF1600 | 55 | 82 | 45 | 45 |
| INF2010 | 60 | 70 | 80 | 30 |
| INF2610 | 63 | 25 | 75 | 25 |
| INF2705 | — | — | 30 | 40 |
| INF3405 | — | — | — | — |
| INF3710 | 50 | — | — | — |
| INF8085 | 40 | — | 60 | — |
| INF8480 | — | — | — | — |
| LOG1810 | 50 | 25 | 33 | 58 |
| LOG2400 | 44 | — | 33 | 33 |
| LOG2420 | — | — | 30 | 40 |
| LOG2440 | — | — | 30 | — |
| LOG3000 | — | — | — | 40 |
| LOG3210 | 30 | — | — | — |
| LOG3420 | 30 | — | 30 | — |
| LOG3430 | — | — | 56 | — |
| LOG8371 | — | — | — | — |
| MTH1008 | — | 25 | 50 | 50 |
| MTH2304 | 40 | 40 | 60 | — |
| MTH3302 | 40 | — | 40 | 30 |
| PHS1101 | — | — | — | — |
| SSH3101 | — | — | — | — |
| SSH3201 | — | — | — | — |
| GBM1611 | — | — | — | — |
| INF8102 | — | — | — | — |
| INF8103 | — | — | — | — |
| INF8107 | — | — | 30 | 40 |
| INF8111 | 33 | — | 78 | 89 |
| INF8175 | 40 | — | 60 | 60 |
| INF8215 | 40 | — | 60 | 60 |
| INF8225 | 50 | 60 | 70 | 80 |
| INF8245AE | 60 | 50 | 70 | 50 |
| INF8250E | 50 | — | 60 | 30 |
| INF8402 | 30 | — | 60 | 30 |
| INF8405 | 30 | — | 40 | 30 |
| INF8430 | — | — | — | — |
| INF8460 | 30 | — | 60 | 30 |
| INF8602 | 33 | — | 33 | — |
| INF8725 | 40 | 40 | 50 | — |
| INF8770 | — | — | — | — |
| INF8775 | — | — | 40 | — |
| INF8801A | — | — | — | — |
| INF8808 | 60 | — | 50 | 50 |
| LOG4715 | — | — | 30 | — |
| LOG8100 | 50 | — | 50 | — |
| LOG8235 | — | — | 30 | — |
| LOG8415E | 30 | — | — | 50 |
| LOG8430 | 30 | 30 | 30 | 30 |
| LOG8704 | 29 | — | 29 | 29 |
| LOG8715 | — | — | — | — |
| MEC1210 | — | — | — | — |
| PHS4700 | — | — | 30 | — |
