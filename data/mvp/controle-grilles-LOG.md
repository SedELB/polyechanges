# Contrôle des grilles LOG transcrites

Produit par `npm run donnees`. Chaque grille est transcrite de l’image du PDF (data/mvp/transcriptions/), puis
chaque cours est comparé à la page officielle des cours (https://www.polymtl.ca/programmes/programmes/bc-logiciel, enregistrée le 2026-11-26) :
PRE, CO, crédits et heures. La page décrit l’offre 2026-2027 : un écart sur une cohorte plus ancienne est attendu
et n’est pas corrigé ; la grille fait foi pour sa cohorte. « total du trimestre » : la somme des crédits de la
colonne (cours et sections) ne donne pas le total de l’en-tête. Un cours qu’une grille reprend d’une autre (elle y
renvoie : « consulter le cheminement de la filière classique ») est contrôlé une seule fois, dans sa grille d’origine.

## Grilles contrôlées

| Cohorte | Concentration | Cours | Écarts |
| --- | --- | --- | --- |
| A2026-H2027 | classique | 33 | 13 |
| A2026-H2027 | multimedia | 34 | 14 |
| A2026-H2027 | i-a-et-science-des-donnees | 34 | 14 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | 33 | 13 |
| A2026-H2027 | orientations-thematiques | 33 | 19 |
| A2025-H2026 | classique | 33 | 13 |
| A2025-H2026 | multimedia | 34 | 14 |
| A2025-H2026 | i-a-et-science-des-donnees | 34 | 14 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | 33 | 13 |
| A2025-H2026 | orientations-thematiques | 33 | 19 |
| A2024-H2025 | classique | 34 | 20 |
| A2024-H2025 | multimedia | 35 | 1 |
| A2024-H2025 | i-a-et-science-des-donnees | 35 | 1 |
| A2024-H2025 | securite-et-mobilite-en-logiciel | 35 | 0 |
| A2024-H2025 | orientations-axes-de-specialite | 34 | 0 |
| A2024-H2025 | orientations-thematiques | 34 | 0 |
| A2023-H2024 | classique | 34 | 22 |
| A2023-H2024 | multimedia | 35 | 2 |
| A2023-H2024 | i-a-et-science-des-donnees | 35 | 1 |
| A2023-H2024 | securite-et-mobilite-en-logiciel | 35 | 1 |
| A2023-H2024 | orientations-axes-de-specialite | 34 | 0 |
| A2023-H2024 | orientations-thematiques | 34 | 0 |
| A2022-H2023 | classique | 34 | 28 |
| A2022-H2023 | multimedia | 35 | 16 |
| A2022-H2023 | i-a-et-science-des-donnees | 33 | 2 |
| A2022-H2023 | securite-et-mobilite-en-logiciel | 35 | 1 |
| A2022-H2023 | orientations-de-specialite | 34 | 0 |
| A2022-H2023 | orientations-thematiques | 34 | 0 |

## Écarts

| Cohorte | Concentration | Cours | Champ | Grille | Page officielle |
| --- | --- | --- | --- | --- | --- |
| A2026-H2027 | classique | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2026-H2027 | classique | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2026-H2027 | classique | LOG3005A | PRE | LOG3005I | (vide) |
| A2026-H2027 | classique | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2026-H2027 | classique | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2026-H2027 | classique | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2026-H2027 | classique | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2026-H2027 | classique | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2026-H2027 | classique | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2026-H2027 | classique | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2026-H2027 | classique | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2026-H2027 | classique | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2026-H2027 | classique | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | multimedia | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2026-H2027 | multimedia | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2026-H2027 | multimedia | LOG3005A | PRE | LOG3005I | (vide) |
| A2026-H2027 | multimedia | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2026-H2027 | multimedia | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2026-H2027 | multimedia | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2026-H2027 | multimedia | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2026-H2027 | multimedia | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2026-H2027 | multimedia | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2026-H2027 | multimedia | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2026-H2027 | multimedia | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2026-H2027 | multimedia | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2026-H2027 | multimedia | INF2705 | PRE | INF2010 et MTH1008 | INF2010, MTH1007 ou MTH1008 |
| A2026-H2027 | multimedia | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | i-a-et-science-des-donnees | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2026-H2027 | i-a-et-science-des-donnees | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2026-H2027 | i-a-et-science-des-donnees | LOG3005A | PRE | LOG3005I | (vide) |
| A2026-H2027 | i-a-et-science-des-donnees | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2026-H2027 | i-a-et-science-des-donnees | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2026-H2027 | i-a-et-science-des-donnees | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2026-H2027 | i-a-et-science-des-donnees | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2026-H2027 | i-a-et-science-des-donnees | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2026-H2027 | i-a-et-science-des-donnees | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2026-H2027 | i-a-et-science-des-donnees | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2026-H2027 | i-a-et-science-des-donnees | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2026-H2027 | i-a-et-science-des-donnees | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2026-H2027 | i-a-et-science-des-donnees | MTH3302 | PRE | MTH2304 | MTH2302/A/B/C/D ou MTH2303 ou MTH2304 |
| A2026-H2027 | i-a-et-science-des-donnees | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | securite-et-mobilite-en-logiciel | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2026-H2027 | securite-et-mobilite-en-logiciel | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | LOG3005A | PRE | LOG3005I | (vide) |
| A2026-H2027 | securite-et-mobilite-en-logiciel | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2026-H2027 | securite-et-mobilite-en-logiciel | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2026-H2027 | securite-et-mobilite-en-logiciel | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2026-H2027 | securite-et-mobilite-en-logiciel | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2026-H2027 | securite-et-mobilite-en-logiciel | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | orientations-thematiques | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2026-H2027 | orientations-thematiques | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2026-H2027 | orientations-thematiques | LOG3005A | PRE | LOG3005I | (vide) |
| A2026-H2027 | orientations-thematiques | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2026-H2027 | orientations-thematiques | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2026-H2027 | orientations-thematiques | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2026-H2027 | orientations-thematiques | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2026-H2027 | orientations-thematiques | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2026-H2027 | orientations-thematiques | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2026-H2027 | orientations-thematiques | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2026-H2027 | orientations-thematiques | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2026-H2027 | orientations-thematiques | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2026-H2027 | orientations-thematiques | Développement durable : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | orientations-thematiques | Génie énergétique : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | orientations-thematiques | Génie transport collectif ferroviaire : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | orientations-thematiques | Innovation et entrepreneuriat technologique : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | orientations-thematiques | Mathématiques de l'ingénieur : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | orientations-thematiques | Outils de gestion : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2026-H2027 | orientations-thematiques | Projets internationaux : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | classique | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2025-H2026 | classique | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2025-H2026 | classique | LOG3005A | PRE | LOG3005I | (vide) |
| A2025-H2026 | classique | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2025-H2026 | classique | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2025-H2026 | classique | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2025-H2026 | classique | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2025-H2026 | classique | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2025-H2026 | classique | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2025-H2026 | classique | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2025-H2026 | classique | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2025-H2026 | classique | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2025-H2026 | classique | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | multimedia | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2025-H2026 | multimedia | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2025-H2026 | multimedia | LOG3005A | PRE | LOG3005I | (vide) |
| A2025-H2026 | multimedia | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2025-H2026 | multimedia | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2025-H2026 | multimedia | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2025-H2026 | multimedia | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2025-H2026 | multimedia | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2025-H2026 | multimedia | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2025-H2026 | multimedia | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2025-H2026 | multimedia | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2025-H2026 | multimedia | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2025-H2026 | multimedia | INF2705 | PRE | INF2010 et MTH1008 | INF2010, MTH1007 ou MTH1008 |
| A2025-H2026 | multimedia | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | i-a-et-science-des-donnees | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2025-H2026 | i-a-et-science-des-donnees | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2025-H2026 | i-a-et-science-des-donnees | LOG3005A | PRE | LOG3005I | (vide) |
| A2025-H2026 | i-a-et-science-des-donnees | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2025-H2026 | i-a-et-science-des-donnees | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2025-H2026 | i-a-et-science-des-donnees | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2025-H2026 | i-a-et-science-des-donnees | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2025-H2026 | i-a-et-science-des-donnees | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2025-H2026 | i-a-et-science-des-donnees | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2025-H2026 | i-a-et-science-des-donnees | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2025-H2026 | i-a-et-science-des-donnees | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2025-H2026 | i-a-et-science-des-donnees | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2025-H2026 | i-a-et-science-des-donnees | MTH3302 | PRE | MTH2304 | MTH2302/A/B/C/D ou MTH2303 ou MTH2304 |
| A2025-H2026 | i-a-et-science-des-donnees | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | securite-et-mobilite-en-logiciel | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2025-H2026 | securite-et-mobilite-en-logiciel | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | LOG3005A | PRE | LOG3005I | (vide) |
| A2025-H2026 | securite-et-mobilite-en-logiciel | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2025-H2026 | securite-et-mobilite-en-logiciel | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2025-H2026 | securite-et-mobilite-en-logiciel | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2025-H2026 | securite-et-mobilite-en-logiciel | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2025-H2026 | securite-et-mobilite-en-logiciel | ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | orientations-thematiques | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2025-H2026 | orientations-thematiques | INF1900 | CO | INF1015 et INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2025-H2026 | orientations-thematiques | LOG3005A | PRE | LOG3005I | (vide) |
| A2025-H2026 | orientations-thematiques | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2025-H2026 | orientations-thematiques | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2025-H2026 | orientations-thematiques | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2025-H2026 | orientations-thematiques | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2025-H2026 | orientations-thematiques | LOG2995 | absent de la page | Projet de logiciel d'application Web | (cours absent de la page du programme) |
| A2025-H2026 | orientations-thematiques | STG01-LOG | absent de la page | Stage I en génie logiciel | (cours absent de la page du programme) |
| A2025-H2026 | orientations-thematiques | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2025-H2026 | orientations-thematiques | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2025-H2026 | orientations-thematiques | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2025-H2026 | orientations-thematiques | Développement durable : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | orientations-thematiques | Génie énergétique : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | orientations-thematiques | Génie transport collectif ferroviaire : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | orientations-thematiques | Innovation et entrepreneuriat technologique : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | orientations-thematiques | Mathématiques de l'ingénieur : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | orientations-thematiques | Outils de gestion : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2025-H2026 | orientations-thematiques | Projets internationaux : ETE | total du trimestre | somme 9 cr. | en-tête 0 cr. |
| A2024-H2025 | classique | LOG3005I | heures | (aucun) | 0-0-0 |
| A2024-H2025 | classique | LOG3005A | PRE | LOG3005I | (vide) |
| A2024-H2025 | classique | LOG3005A | heures | (aucun) | 0-0-0 |
| A2024-H2025 | classique | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2024-H2025 | classique | INF1900 | PRE | INF1040 | (vide) |
| A2024-H2025 | classique | INF1900 | CO | INF1205 et INF1600 | INF1015, INF1205 ou INF2205, INF1600 |
| A2024-H2025 | classique | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2024-H2025 | classique | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2024-H2025 | classique | LOG2400 | heures | 3-1,5-4,5 | 3-2.5-3.5 |
| A2024-H2025 | classique | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2024-H2025 | classique | MTH2304 | PRE | (aucun) | MTH1007 ou MTH1008 |
| A2024-H2025 | classique | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2024-H2025 | classique | LOG2995 | absent de la page | Projet logiciel applic. web | (cours absent de la page du programme) |
| A2024-H2025 | classique | STG01-LOG | absent de la page | Stage | (cours absent de la page du programme) |
| A2024-H2025 | classique | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2024-H2025 | classique | LOG3000 | PRE | LOG2995 | LOG2990 ou LOG2995 |
| A2024-H2025 | classique | LOG3900 | PRE | LOG2995 | LOG2995 ou LOG2990 |
| A2024-H2025 | classique | LOG3900 | heures | 1-6-5 | 1.5-6-4.5 |
| A2024-H2025 | classique | INF8480 | PRE | 70 crédits et INF3405 | INF3405 et 60 crédits pour les étudiants du baccalauréat. |
| A2024-H2025 | classique | LOG8371E | absent de la page | Soft. Quality Engineering | (cours absent de la page du programme) |
| A2024-H2025 | multimedia | INF2705 | PRE | INF2010 et MTH1008 | INF2010, MTH1007 ou MTH1008 |
| A2024-H2025 | i-a-et-science-des-donnees | MTH3302 | PRE | MTH2304 | MTH2302/A/B/C/D ou MTH2303 ou MTH2304 |
| A2023-H2024 | classique | LOG3005I | heures | (aucun) | 0-0-0 |
| A2023-H2024 | classique | LOG3005A | PRE | LOG3005I | (vide) |
| A2023-H2024 | classique | LOG3005A | heures | (aucun) | 0-0-0 |
| A2023-H2024 | classique | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2023-H2024 | classique | INF1900 | PRE | INF1040 | (vide) |
| A2023-H2024 | classique | INF1900 | CO | INF1600 et INF2205 | INF1015, INF1205 ou INF2205, INF1600 |
| A2023-H2024 | classique | INF2205 | absent de la page | Hab. trav. équipe collaboratif | (cours absent de la page du programme) |
| A2023-H2024 | classique | INF2010 | CO | LOG1810 | LOG1810 ou LOG2810 |
| A2023-H2024 | classique | LOG2440 | CO | LOG2400 | LOG2400 ou LOG1410 |
| A2023-H2024 | classique | LOG2400 | heures | 3-1,5-4,5 | 3-2.5-3.5 |
| A2023-H2024 | classique | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2023-H2024 | classique | MTH2304 | PRE | (aucun) | MTH1007 ou MTH1008 |
| A2023-H2024 | classique | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2023-H2024 | classique | LOG2990 | heures | 1-6-5 | 1.5-6-4.5 |
| A2023-H2024 | classique | STG01-LOG | absent de la page | Stage | (cours absent de la page du programme) |
| A2023-H2024 | classique | LOG3430 | PRE | LOG1810 et LOG2400 et MTH2304 | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2023-H2024 | classique | SSH3100 | absent de la page | Sociologie de la technologie ( version A, B ou C) | (cours absent de la page du programme) |
| A2023-H2024 | classique | LOG3000 | PRE | LOG2990 | LOG2990 ou LOG2995 |
| A2023-H2024 | classique | LOG3900 | PRE | LOG2990 | LOG2995 ou LOG2990 |
| A2023-H2024 | classique | LOG3900 | heures | 1-6-5 | 1.5-6-4.5 |
| A2023-H2024 | classique | INF8480 | PRE | 70 crédits et INF3405 | INF3405 et 60 crédits pour les étudiants du baccalauréat. |
| A2023-H2024 | classique | LOG8371E | absent de la page | Soft. Quality Engineering | (cours absent de la page du programme) |
| A2023-H2024 | multimedia | INF2705 | PRE | INF2010 et MTH1008 | INF2010, MTH1007 ou MTH1008 |
| A2023-H2024 | multimedia | INF2705 | heures | 3-1,5-4,5 | 3-3-3 |
| A2023-H2024 | i-a-et-science-des-donnees | MTH3302 | PRE | MTH2304 | MTH2302/A/B/C/D ou MTH2303 ou MTH2304 |
| A2023-H2024 | securite-et-mobilite-en-logiciel | INF4420A | absent de la page | Sécurité informatique | (cours absent de la page du programme) |
| A2022-H2023 | classique | LOG3005I | heures | (aucun) | 0-0-0 |
| A2022-H2023 | classique | MTH1101 | absent de la page | Calcul I | (cours absent de la page du programme) |
| A2022-H2023 | classique | MTH1007 | absent de la page | Algèbre linéaire pour ing. | (cours absent de la page du programme) |
| A2022-H2023 | classique | LOG3005A | PRE | LOG3005I | (vide) |
| A2022-H2023 | classique | LOG3005A | heures | (aucun) | 0-0-0 |
| A2022-H2023 | classique | LOG1410 | absent de la page | Analyse conception logiciels | (cours absent de la page du programme) |
| A2022-H2023 | classique | INF1600 | PRE | INF1007 et INF1500 | INF1500 et (INF1005C ou INF1007) |
| A2022-H2023 | classique | INF2205 | absent de la page | Hab. trav. équipe collaboratif | (cours absent de la page du programme) |
| A2022-H2023 | classique | INF1900 | PRE | INF1040 | (vide) |
| A2022-H2023 | classique | INF1900 | CO | INF1600 et INF2205 et LOG1410 | INF1015, INF1205 ou INF2205, INF1600 |
| A2022-H2023 | classique | INF2010 | CO | LOG2810 | LOG1810 ou LOG2810 |
| A2022-H2023 | classique | LOG2440 | PRE | LOG1410 | (vide) |
| A2022-H2023 | classique | LOG2440 | CO | (aucun) | LOG2400 ou LOG1410 |
| A2022-H2023 | classique | LOG2810 | absent de la page | Structures discrètes | (cours absent de la page du programme) |
| A2022-H2023 | classique | MTH2302D | absent de la page | Probabilités et statistique | (cours absent de la page du programme) |
| A2022-H2023 | classique | LOG2420 | CO | INF2010 | LOG2440 |
| A2022-H2023 | classique | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2022-H2023 | classique | LOG2990 | CO | LOG2420 | (vide) |
| A2022-H2023 | classique | LOG2990 | heures | 1-6-5 | 1.5-6-4.5 |
| A2022-H2023 | classique | STG01-LOG | absent de la page | Stage | (cours absent de la page du programme) |
| A2022-H2023 | classique | INF2610 | PRE | INF1015 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2022-H2023 | classique | LOG3430 | PRE | LOG1410 et LOG2810 et MTH2302D | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2022-H2023 | classique | SSH3100 | absent de la page | Sociologie de la technologie ( version A, B ou C) | (cours absent de la page du programme) |
| A2022-H2023 | classique | LOG3210 | PRE | INF2010 et LOG1410 et LOG2810 | LOG1810, LOG2400, INF2010 |
| A2022-H2023 | classique | LOG3000 | PRE | LOG2990 | LOG2990 ou LOG2995 |
| A2022-H2023 | classique | LOG3900 | PRE | LOG2990 | LOG2995 ou LOG2990 |
| A2022-H2023 | classique | LOG3900 | heures | 1-6-5 | 1.5-6-4.5 |
| A2022-H2023 | classique | INF8480 | PRE | 70 crédits et INF3405 | INF3405 et 60 crédits pour les étudiants du baccalauréat. |
| A2022-H2023 | multimedia | INF2705 | PRE | INF2010 et MTH1007 | INF2010, MTH1007 ou MTH1008 |
| A2022-H2023 | multimedia | INF2705 | CO | LOG2990 | (vide) |
| A2022-H2023 | multimedia | INF2705 | heures | 3-1,5-4,5 | 3-3-3 |
| A2022-H2023 | multimedia | INF3405 | PRE | INF1015 | INF1005C OU INF1005D OU INF1010 OU INF1015 |
| A2022-H2023 | multimedia | LOG2990 | PRE | INF1995 et INF2010 et LOG2410 | INF1900, INF2010, LOG2440 |
| A2022-H2023 | multimedia | LOG2990 | CO | LOG2420 | (vide) |
| A2022-H2023 | multimedia | LOG2990 | heures | 1-6-5 | 1.5-6-4.5 |
| A2022-H2023 | multimedia | ST01-LOG | absent de la page | Stage | (cours absent de la page du programme) |
| A2022-H2023 | multimedia | LOG3430 | PRE | LOG1410 et LOG2810 et MTH2302D | LOG1810, LOG2400, MTH2302D ou MTH2304 |
| A2022-H2023 | multimedia | INF2610 | PRE | INF1010 et INF1600 | INF1010 ou INF1015, (INF1600 ou ELE3312) |
| A2022-H2023 | multimedia | SSH3100 | absent de la page | Sociologie de la technologie (version A, B ou C) | (cours absent de la page du programme) |
| A2022-H2023 | multimedia | LOG3210 | PRE | INF2010 et LOG1410 et LOG2810 | LOG1810, LOG2400, INF2010 |
| A2022-H2023 | multimedia | LOG3000 | PRE | INF2990 | LOG2990 ou LOG2995 |
| A2022-H2023 | multimedia | LOG3900 | PRE | LOG2990 | LOG2995 ou LOG2990 |
| A2022-H2023 | multimedia | LOG3900 | heures | 1-6-5 | 1.5-6-4.5 |
| A2022-H2023 | multimedia | INF8480 | PRE | 70 crédits et INF3405 | INF3405 et 60 crédits pour les étudiants du baccalauréat. |
| A2022-H2023 | i-a-et-science-des-donnees | MTH3302 | PRE | MTH2302 ou MTH2303 | MTH2302/A/B/C/D ou MTH2303 ou MTH2304 |
| A2022-H2023 | i-a-et-science-des-donnees | SSH3100 | absent de la page | Sociologie de la technologie ( version A, B ou C) | (cours absent de la page du programme) |
| A2022-H2023 | securite-et-mobilite-en-logiciel | INF4420A | absent de la page | Sécurité informatique | (cours absent de la page du programme) |
