# Correspondances LOG — résumé du calcul

Produit par `npm run donnees`. Méthode M, critère v2 gelé (modèle local all-MiniLM-L6-v2, notion couverte si
cosinus ≥ 0.55, ou ≥ 0.7 si une autre notion du cours lui ressemble à 0.7 ou plus). % = notions couvertes ÷ notions du cours de Poly.
Paires publiées : ≥ 25 %, ou jugées d'équivalence élevée, moyenne ou faible par la relecture. L'avis de la relecture décide de
l'ordre à l'écran, pas le %. Quand une université n'a rien pour un cours, même faible, son cours le plus proche est publié
aussi, s'il a été relu : « Équivalence très faible ». Une estimation, jamais une équivalence officielle.
Quand une des deux descriptions n'est pas publiée, seuls les titres sont comparés (data/mvp/titres-semblables.json) : « Équivalence faible », jamais plus.

- Cours de grille comparés : 29 (GCH2730, INF1007, INF1015, INF1040, INF1205, INF1500, INF1600, INF2010, INF2610, INF2705, INF3405, INF3710, INF8085, INF8480, LOG1810, LOG2400, LOG2420, LOG2440, LOG3000, LOG3210, LOG3420, LOG3430, LOG8371, MTH1008, MTH2304, MTH3302, PHS1101, SSH3101, SSH3201).
- Cours au choix comparés en plus (listes de la page du programme) : 78 (CIV8750, CIV8780, DDI8001, DDI8002, DDI8003, DDI8004, ELE8780, ELE8781, ENE8210, ENE8220, ENE8230, GBM1611, IND8107, IND8108, IND8110, IND8115, IND8116, IND8119, IND8120, IND8121, IND8127A, IND8137A, IND8138A, IND8144, IND8200, IND8211, IND8501, IND8710, IND8711, IND8774, IND8780, INF8102, INF8103, INF8107, INF8111, INF8175, INF8215, INF8225, INF8245AE, INF8250E, INF8402, INF8405, INF8430, INF8460, INF8602, INF8725, INF8770, INF8775, INF8801A, INF8808, LOG4715, LOG8100, LOG8235, LOG8415E, LOG8430, LOG8704, LOG8715, MEC1210, MEC8252, MEC8256, MEC8258, MEC8780, MTH3141, MTH3400, MTH8107, MTH8207, MTH8211, MTH8301, MTH8302, MTH8303, MTH8408, MTH8414, MTH8415, MTH8418, MTH8442, MTH8515, PHS4700, PHS8603).
- Cours de grille sans notions (non comparés) : 8 — voir data/preuves/notions-cours-poly.md.
- Cours de grille jamais comparés : INF1900 (projet ou stage : non comparé), LOG2990 (projet ou stage : non comparé), LOG2995 (projet ou stage : non comparé), LOG3005 (jamais admissible au contrat d’études), LOG3005A (aucun crédit : non comparé), LOG3005I (aucun crédit : non comparé), LOG3900 (projet ou stage : non comparé), SSH3501 (jamais admissible au contrat d’études), ST01-LOG (projet ou stage : non comparé), STG01-LOG (projet ou stage : non comparé).
- kaist-kr : cours de cycles supérieurs non comparés — MoveOn : « Students are not allowed to register for courses from different levels of degree program. » (https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php, 2026-11-25T23:52:31.150Z).
- korea-kr : cours de cycles supérieurs non comparés — MoveOn : « Les étudiants de premier cycle ne sont pas autorisés à prendre des cours de deuxième cycle. » (https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php, 2026-11-25T23:52:34.153Z).

| Université | Cours publiés | Comparés | Sans description (non comparés) | En coréen seulement (non comparés) | En chinois seulement (non comparés) | Cycles sup. exclus | Équivalences proposées | Autres paires publiées |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 160 | 156 | 4 | 0 | 0 | 0 | 34 | 167 |
| korea-kr | 145 | 107 | 38 | 0 | 0 | 0 | 26 | 152 |
| postech-kr | 170 | 170 | 0 | 0 | 0 | 0 | 48 | 159 |
| snu-kr | 112 | 99 | 13 | 0 | 0 | 0 | 17 | 157 |
| cityu-hk | 14 | 6 | 8 | 0 | 0 | 0 | 2 | 121 |
| doshisha-jp | 4 | 4 | 0 | 0 | 0 | 0 | 1 | 114 |
| nagoya-jp | 20 | 20 | 0 | 0 | 0 | 0 | 3 | 118 |
| ncku-tw | 15 | 15 | 0 | 0 | 0 | 0 | 3 | 121 |
| ntu-tw | 38 | 32 | 6 | 0 | 0 | 0 | 8 | 121 |
| ntust-tw | 95 | 95 | 0 | 0 | 0 | 0 | 38 | 160 |
| nycu-tw | 65 | 56 | 9 | 0 | 0 | 0 | 19 | 150 |
| sciencetokyo-jp | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sjtu-cn | 81 | 80 | 1 | 0 | 0 | 0 | 19 | 143 |
| tohoku-jp | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 115 |
| tongji-cn | 30 | 0 | 30 | 0 | 0 | 0 | 0 | 14 |
| nanyang-technological-university-sg | 227 | 227 | 0 | 0 | 0 | 0 | 45 | 241 |
| singapore-university-of-technology-and-design-sg | 66 | 66 | 0 | 0 | 0 | 0 | 41 | 183 |
| indian-institute-of-technology-delhi-iit-delhi-in | 62 | 62 | 0 | 0 | 0 | 0 | 33 | 127 |
| indian-institute-of-technology-guwahati-iit-guwahati-in | 111 | 106 | 5 | 0 | 0 | 0 | 54 | 283 |
| indian-institute-of-technology-bombay-iit-bombay-in | 166 | 149 | 17 | 0 | 0 | 0 | 63 | 284 |
| universiti-malaya-um-my | 103 | 103 | 0 | 0 | 0 | 0 | 48 | 143 |
| universiti-teknologi-malaysia-utm-my | 120 | 120 | 0 | 0 | 0 | 0 | 30 | 162 |
| chulalongkorn-university-th | 69 | 69 | 0 | 0 | 0 | 0 | 25 | 146 |
| vinuniversity-vn | 48 | 48 | 0 | 0 | 0 | 0 | 27 | 142 |
| aalto-university-fi | 122 | 121 | 1 | 0 | 0 | 0 | 19 | 134 |
| chalmers-tekniska-hogskola-se | 119 | 119 | 0 | 0 | 0 | 0 | 31 | 141 |
| ecole-polytechnique-federale-epf-lausanne-ch | 166 | 166 | 0 | 0 | 0 | 0 | 29 | 146 |
| kungliga-tekniska-hogskolan-kth-se | 311 | 311 | 0 | 0 | 0 | 0 | 59 | 200 |
| lunds-universitet-se | 108 | 108 | 0 | 0 | 0 | 0 | 34 | 127 |
| uppsala-universitet-se | 79 | 78 | 1 | 0 | 0 | 0 | 21 | 145 |
| centrale-mediterranee-ex-ecole-centrale-marseille-fr | 53 | 53 | 0 | 0 | 0 | 0 | 7 | 117 |
| centralesupelec-fr | 42 | 42 | 0 | 0 | 0 | 0 | 19 | 111 |
| ceske-vysoke-uceni-technicke-v-praze-cz | 183 | 171 | 12 | 0 | 0 | 0 | 51 | 170 |
| ecole-centrale-nantes-fr | 104 | 104 | 0 | 0 | 0 | 0 | 21 | 131 |
| ecole-nationale-superieure-de-techniques-avancees-fr | 68 | 62 | 6 | 0 | 0 | 0 | 15 | 135 |
| ecole-polytechnique-fr | 145 | 142 | 3 | 0 | 0 | 0 | 25 | 158 |
| eurecom-fr | 68 | 68 | 0 | 0 | 0 | 0 | 20 | 123 |
| ghent-university-be | 69 | 69 | 0 | 0 | 0 | 0 | 24 | 124 |
| grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr | 14 | 14 | 0 | 0 | 0 | 0 | 2 | 117 |
| grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr | 129 | 129 | 0 | 0 | 0 | 0 | 16 | 135 |
| grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr | 88 | 88 | 0 | 0 | 0 | 0 | 13 | 131 |
| grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr | 107 | 107 | 0 | 0 | 0 | 0 | 37 | 176 |
| grenoble-inp-polytech-grenoble-fr | 66 | 66 | 0 | 0 | 0 | 0 | 20 | 116 |
| imt-mines-albi-fr | 37 | 37 | 0 | 0 | 0 | 0 | 10 | 130 |
| imt-mines-ales-fr | 54 | 53 | 1 | 0 | 0 | 0 | 14 | 132 |
| inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr | 50 | 50 | 0 | 0 | 0 | 0 | 8 | 127 |
| institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr | 91 | 91 | 0 | 0 | 0 | 0 | 26 | 152 |
| johannes-kepler-universitat-linz-at | 170 | 168 | 2 | 0 | 0 | 0 | 33 | 150 |
| karlsruher-institut-fur-technologie-de | 86 | 86 | 0 | 0 | 0 | 0 | 16 | 135 |
| katholieke-universiteit-leuven-ku-leuven-be | 52 | 52 | 0 | 0 | 0 | 0 | 17 | 120 |
| lulea-tekniska-universitet-se | 53 | 53 | 0 | 0 | 0 | 0 | 10 | 123 |
| lut-university-fi | 156 | 156 | 0 | 0 | 0 | 0 | 43 | 170 |
| mines-saint-etienne-fr | 129 | 116 | 13 | 0 | 0 | 0 | 19 | 147 |
| norges-teknisk-naturvitenskapelige-universitet-no | 140 | 140 | 0 | 0 | 0 | 0 | 39 | 166 |
| politecnico-di-torino-it | 147 | 147 | 0 | 0 | 0 | 0 | 46 | 149 |
| technische-universitat-clausthal-de | 22 | 22 | 0 | 0 | 0 | 0 | 10 | 113 |
| technische-universitat-darmstadt-de | 42 | 42 | 0 | 0 | 0 | 0 | 8 | 124 |
| technische-universitat-dresden-de | 25 | 25 | 0 | 0 | 0 | 0 | 7 | 115 |
| technische-universitat-munchen-tum-de | 193 | 183 | 10 | 0 | 0 | 0 | 45 | 149 |
| technische-universiteit-eindhoven-nl | 82 | 80 | 2 | 0 | 0 | 0 | 18 | 152 |
| tecnico-lisboa-ist-pt | 164 | 163 | 1 | 0 | 0 | 0 | 43 | 150 |
| telecom-paris-fr | 157 | 147 | 10 | 0 | 0 | 0 | 22 | 181 |
| telecom-sudparis-fr | 80 | 0 | 80 | 0 | 0 | 0 | 0 | 41 |
| trinity-college-dublin-ie | 61 | 61 | 0 | 0 | 0 | 0 | 11 | 136 |
| universidad-de-malaga-es | 26 | 25 | 1 | 0 | 0 | 0 | 10 | 110 |
| universidad-de-sevilla-es | 20 | 20 | 0 | 0 | 0 | 0 | 4 | 112 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es | 63 | 59 | 4 | 0 | 0 | 0 | 7 | 123 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es | 29 | 26 | 3 | 0 | 0 | 0 | 3 | 122 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es | 20 | 20 | 0 | 0 | 0 | 0 | 9 | 111 |
| universidad-pontificia-comillas-madrid-icai-school-of-engineering-es | 42 | 15 | 27 | 0 | 0 | 0 | 7 | 129 |
| universita-di-bologna-it | 109 | 109 | 0 | 0 | 0 | 0 | 25 | 145 |
| universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es | 18 | 0 | 18 | 0 | 0 | 0 | 0 | 10 |
| universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es | 61 | 0 | 61 | 0 | 0 | 0 | 0 | 16 |
| universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es | 37 | 0 | 37 | 0 | 0 | 0 | 0 | 9 |
| universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es | 108 | 101 | 7 | 0 | 0 | 0 | 29 | 139 |
| universitat-politecnica-de-valencia-es | 68 | 0 | 68 | 0 | 0 | 0 | 0 | 33 |
| universite-catholique-de-louvain-be | 136 | 130 | 6 | 0 | 0 | 0 | 47 | 143 |
| universite-de-liege-be | 86 | 85 | 1 | 0 | 0 | 0 | 28 | 131 |
| universite-de-technologie-de-compiegne-fr | 83 | 83 | 0 | 0 | 0 | 0 | 16 | 135 |
| universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be | 144 | 76 | 68 | 0 | 0 | 0 | 22 | 163 |
| vilnius-gediminas-technical-university-lt | 211 | 209 | 2 | 0 | 0 | 0 | 63 | 196 |
| wroclaw-university-of-science-and-technology-pl | 77 | 77 | 0 | 0 | 0 | 0 | 35 | 135 |

## Relecture à l’aveugle

| Université | Équivalence élevée | Moyenne | Faible | Écartées | Non relues |
| --- | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 4 | 30 | 113 | 54 | 0 |
| korea-kr | 5 | 21 | 108 | 44 | 0 |
| postech-kr | 16 | 32 | 90 | 69 | 0 |
| snu-kr | 5 | 12 | 83 | 74 | 0 |
| cityu-hk | 0 | 2 | 27 | 94 | 0 |
| doshisha-jp | 0 | 1 | 5 | 109 | 0 |
| nagoya-jp | 0 | 3 | 21 | 97 | 0 |
| ncku-tw | 1 | 2 | 29 | 92 | 0 |
| ntu-tw | 2 | 6 | 25 | 96 | 0 |
| ntust-tw | 8 | 30 | 79 | 81 | 0 |
| nycu-tw | 6 | 13 | 58 | 92 | 0 |
| sciencetokyo-jp | 0 | 0 | 0 | 0 | 0 |
| sjtu-cn | 6 | 13 | 75 | 68 | 0 |
| tohoku-jp | 0 | 0 | 10 | 105 | 0 |
| tongji-cn | 0 | 0 | 14 | 0 | 0 |
| nanyang-technological-university-sg | 5 | 40 | 171 | 70 | 0 |
| singapore-university-of-technology-and-design-sg | 8 | 33 | 128 | 55 | 0 |
| indian-institute-of-technology-delhi-iit-delhi-in | 11 | 22 | 54 | 73 | 0 |
| indian-institute-of-technology-guwahati-iit-guwahati-in | 21 | 33 | 117 | 166 | 0 |
| indian-institute-of-technology-bombay-iit-bombay-in | 16 | 47 | 157 | 127 | 0 |
| universiti-malaya-um-my | 4 | 44 | 93 | 50 | 0 |
| universiti-teknologi-malaysia-utm-my | 3 | 27 | 95 | 67 | 0 |
| chulalongkorn-university-th | 7 | 18 | 93 | 53 | 0 |
| vinuniversity-vn | 8 | 19 | 64 | 78 | 0 |
| aalto-university-fi | 2 | 17 | 80 | 54 | 0 |
| chalmers-tekniska-hogskola-se | 6 | 25 | 103 | 38 | 0 |
| ecole-polytechnique-federale-epf-lausanne-ch | 6 | 23 | 94 | 52 | 0 |
| kungliga-tekniska-hogskolan-kth-se | 15 | 44 | 177 | 23 | 0 |
| lunds-universitet-se | 7 | 27 | 87 | 40 | 0 |
| uppsala-universitet-se | 7 | 14 | 90 | 55 | 0 |
| centrale-mediterranee-ex-ecole-centrale-marseille-fr | 0 | 7 | 52 | 65 | 0 |
| centralesupelec-fr | 9 | 10 | 53 | 58 | 0 |
| ceske-vysoke-uceni-technicke-v-praze-cz | 12 | 39 | 122 | 48 | 0 |
| ecole-centrale-nantes-fr | 3 | 18 | 79 | 52 | 0 |
| ecole-nationale-superieure-de-techniques-avancees-fr | 5 | 10 | 74 | 61 | 0 |
| ecole-polytechnique-fr | 6 | 19 | 105 | 53 | 0 |
| eurecom-fr | 4 | 16 | 67 | 56 | 0 |
| ghent-university-be | 6 | 18 | 75 | 49 | 0 |
| grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr | 0 | 2 | 32 | 85 | 0 |
| grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr | 3 | 13 | 78 | 57 | 0 |
| grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr | 2 | 11 | 78 | 53 | 0 |
| grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr | 10 | 27 | 104 | 72 | 0 |
| grenoble-inp-polytech-grenoble-fr | 0 | 20 | 69 | 47 | 0 |
| imt-mines-albi-fr | 3 | 7 | 69 | 61 | 0 |
| imt-mines-ales-fr | 2 | 12 | 72 | 60 | 0 |
| inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr | 0 | 8 | 58 | 69 | 0 |
| institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr | 8 | 18 | 103 | 49 | 0 |
| johannes-kepler-universitat-linz-at | 9 | 24 | 103 | 47 | 0 |
| karlsruher-institut-fur-technologie-de | 2 | 14 | 73 | 62 | 0 |
| katholieke-universiteit-leuven-ku-leuven-be | 2 | 15 | 66 | 54 | 0 |
| lulea-tekniska-universitet-se | 4 | 6 | 67 | 56 | 0 |
| lut-university-fi | 9 | 34 | 139 | 31 | 0 |
| mines-saint-etienne-fr | 3 | 16 | 89 | 58 | 0 |
| norges-teknisk-naturvitenskapelige-universitet-no | 6 | 33 | 140 | 26 | 0 |
| politecnico-di-torino-it | 14 | 32 | 100 | 49 | 0 |
| technische-universitat-clausthal-de | 2 | 8 | 33 | 80 | 0 |
| technische-universitat-darmstadt-de | 0 | 8 | 56 | 68 | 0 |
| technische-universitat-dresden-de | 0 | 7 | 33 | 82 | 0 |
| technische-universitat-munchen-tum-de | 6 | 39 | 112 | 37 | 0 |
| technische-universiteit-eindhoven-nl | 6 | 12 | 101 | 51 | 0 |
| tecnico-lisboa-ist-pt | 11 | 32 | 102 | 48 | 0 |
| telecom-paris-fr | 8 | 14 | 130 | 51 | 0 |
| telecom-sudparis-fr | 0 | 0 | 41 | 0 | 0 |
| trinity-college-dublin-ie | 1 | 10 | 73 | 63 | 0 |
| universidad-de-malaga-es | 3 | 7 | 35 | 75 | 0 |
| universidad-de-sevilla-es | 2 | 2 | 22 | 90 | 0 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es | 4 | 3 | 47 | 76 | 0 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es | 0 | 3 | 32 | 90 | 0 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es | 3 | 6 | 39 | 72 | 0 |
| universidad-pontificia-comillas-madrid-icai-school-of-engineering-es | 2 | 5 | 49 | 80 | 0 |
| universita-di-bologna-it | 4 | 21 | 101 | 44 | 0 |
| universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es | 0 | 0 | 10 | 0 | 0 |
| universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es | 0 | 0 | 16 | 0 | 0 |
| universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es | 0 | 0 | 9 | 0 | 0 |
| universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es | 7 | 22 | 84 | 55 | 0 |
| universitat-politecnica-de-valencia-es | 0 | 0 | 33 | 0 | 0 |
| universite-catholique-de-louvain-be | 18 | 29 | 106 | 37 | 0 |
| universite-de-liege-be | 6 | 22 | 80 | 51 | 0 |
| universite-de-technologie-de-compiegne-fr | 1 | 15 | 83 | 52 | 0 |
| universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be | 4 | 18 | 106 | 57 | 0 |
| vilnius-gediminas-technical-university-lt | 11 | 52 | 171 | 25 | 0 |
| wroclaw-university-of-science-and-technology-pl | 9 | 26 | 87 | 48 | 0 |

## Répartition des % (paires publiées)

| Université | 0-25 % | 25-30 % | 30-40 % | 40-50 % | 50-60 % | 60-70 % | 70-80 % | 80-90 % | 90-100 % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| kaist-kr | 133 | 7 | 27 | 13 | 15 | 6 | 0 | 0 | 0 |
| korea-kr | 136 | 7 | 12 | 6 | 3 | 4 | 5 | 5 | 0 |
| postech-kr | 95 | 19 | 38 | 18 | 18 | 9 | 6 | 3 | 1 |
| snu-kr | 114 | 18 | 18 | 5 | 9 | 5 | 3 | 2 | 0 |
| cityu-hk | 121 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| doshisha-jp | 115 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| nagoya-jp | 111 | 1 | 7 | 0 | 2 | 0 | 0 | 0 | 0 |
| ncku-tw | 112 | 2 | 2 | 4 | 4 | 0 | 0 | 0 | 0 |
| ntu-tw | 112 | 4 | 5 | 5 | 0 | 2 | 1 | 0 | 0 |
| ntust-tw | 113 | 18 | 24 | 14 | 12 | 7 | 7 | 3 | 0 |
| nycu-tw | 104 | 7 | 29 | 9 | 9 | 9 | 1 | 1 | 0 |
| sciencetokyo-jp | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sjtu-cn | 108 | 9 | 21 | 9 | 6 | 5 | 3 | 0 | 1 |
| tohoku-jp | 115 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| tongji-cn | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| nanyang-technological-university-sg | 131 | 22 | 71 | 28 | 20 | 12 | 1 | 1 | 0 |
| singapore-university-of-technology-and-design-sg | 90 | 9 | 48 | 31 | 22 | 12 | 6 | 2 | 4 |
| indian-institute-of-technology-delhi-iit-delhi-in | 78 | 6 | 24 | 13 | 13 | 13 | 9 | 4 | 0 |
| indian-institute-of-technology-guwahati-iit-guwahati-in | 92 | 34 | 82 | 40 | 43 | 20 | 7 | 13 | 6 |
| indian-institute-of-technology-bombay-iit-bombay-in | 118 | 33 | 83 | 36 | 35 | 15 | 18 | 4 | 5 |
| universiti-malaya-um-my | 97 | 12 | 34 | 17 | 17 | 7 | 3 | 4 | 0 |
| universiti-teknologi-malaysia-utm-my | 126 | 4 | 33 | 12 | 9 | 6 | 2 | 0 | 0 |
| chulalongkorn-university-th | 107 | 6 | 24 | 18 | 10 | 4 | 1 | 0 | 1 |
| vinuniversity-vn | 88 | 15 | 28 | 23 | 3 | 4 | 6 | 1 | 1 |
| aalto-university-fi | 111 | 3 | 12 | 11 | 5 | 7 | 1 | 2 | 1 |
| chalmers-tekniska-hogskola-se | 92 | 10 | 25 | 18 | 11 | 11 | 5 | 0 | 0 |
| ecole-polytechnique-federale-epf-lausanne-ch | 99 | 14 | 22 | 13 | 13 | 6 | 5 | 2 | 1 |
| kungliga-tekniska-hogskolan-kth-se | 109 | 18 | 43 | 36 | 32 | 12 | 7 | 2 | 0 |
| lunds-universitet-se | 93 | 6 | 20 | 10 | 15 | 8 | 7 | 1 | 1 |
| uppsala-universitet-se | 109 | 14 | 15 | 8 | 8 | 6 | 3 | 2 | 1 |
| centrale-mediterranee-ex-ecole-centrale-marseille-fr | 104 | 6 | 4 | 4 | 3 | 1 | 2 | 0 | 0 |
| centralesupelec-fr | 102 | 2 | 8 | 5 | 5 | 5 | 2 | 1 | 0 |
| ceske-vysoke-uceni-technicke-v-praze-cz | 103 | 9 | 28 | 25 | 24 | 15 | 10 | 4 | 3 |
| ecole-centrale-nantes-fr | 111 | 8 | 17 | 5 | 9 | 0 | 1 | 1 | 0 |
| ecole-nationale-superieure-de-techniques-avancees-fr | 118 | 1 | 15 | 9 | 3 | 1 | 3 | 0 | 0 |
| ecole-polytechnique-fr | 141 | 8 | 15 | 11 | 5 | 0 | 2 | 1 | 0 |
| eurecom-fr | 94 | 4 | 16 | 11 | 9 | 8 | 0 | 1 | 0 |
| ghent-university-be | 85 | 1 | 21 | 10 | 17 | 7 | 4 | 3 | 0 |
| grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr | 111 | 2 | 5 | 1 | 0 | 0 | 0 | 0 | 0 |
| grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr | 121 | 6 | 9 | 5 | 3 | 3 | 4 | 0 | 0 |
| grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr | 113 | 3 | 10 | 8 | 4 | 5 | 0 | 1 | 0 |
| grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr | 92 | 19 | 43 | 18 | 18 | 15 | 6 | 1 | 1 |
| grenoble-inp-polytech-grenoble-fr | 122 | 1 | 7 | 2 | 2 | 1 | 0 | 0 | 1 |
| imt-mines-albi-fr | 119 | 0 | 14 | 3 | 3 | 1 | 0 | 0 | 0 |
| imt-mines-ales-fr | 93 | 5 | 18 | 8 | 12 | 6 | 2 | 2 | 0 |
| inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr | 118 | 4 | 7 | 3 | 3 | 0 | 0 | 0 | 0 |
| institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr | 122 | 9 | 20 | 10 | 12 | 3 | 2 | 0 | 0 |
| johannes-kepler-universitat-linz-at | 117 | 7 | 21 | 11 | 15 | 9 | 3 | 0 | 0 |
| karlsruher-institut-fur-technologie-de | 120 | 4 | 10 | 10 | 2 | 5 | 0 | 0 | 0 |
| katholieke-universiteit-leuven-ku-leuven-be | 85 | 3 | 15 | 7 | 9 | 8 | 8 | 0 | 2 |
| lulea-tekniska-universitet-se | 91 | 6 | 13 | 7 | 8 | 4 | 3 | 1 | 0 |
| lut-university-fi | 105 | 12 | 44 | 18 | 20 | 9 | 5 | 0 | 0 |
| mines-saint-etienne-fr | 126 | 5 | 15 | 12 | 8 | 0 | 0 | 0 | 0 |
| norges-teknisk-naturvitenskapelige-universitet-no | 92 | 19 | 27 | 26 | 20 | 10 | 7 | 2 | 2 |
| politecnico-di-torino-it | 89 | 7 | 30 | 23 | 22 | 10 | 9 | 4 | 1 |
| technische-universitat-clausthal-de | 105 | 0 | 8 | 3 | 6 | 1 | 0 | 0 | 0 |
| technische-universitat-darmstadt-de | 116 | 1 | 9 | 3 | 3 | 0 | 0 | 0 | 0 |
| technische-universitat-dresden-de | 107 | 1 | 6 | 3 | 3 | 2 | 0 | 0 | 0 |
| technische-universitat-munchen-tum-de | 112 | 7 | 28 | 20 | 13 | 12 | 2 | 0 | 0 |
| technische-universiteit-eindhoven-nl | 104 | 8 | 19 | 13 | 7 | 9 | 8 | 2 | 0 |
| tecnico-lisboa-ist-pt | 99 | 6 | 21 | 20 | 24 | 12 | 4 | 4 | 3 |
| telecom-paris-fr | 152 | 8 | 16 | 11 | 10 | 4 | 1 | 1 | 0 |
| telecom-sudparis-fr | 41 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| trinity-college-dublin-ie | 126 | 3 | 10 | 5 | 2 | 0 | 1 | 0 | 0 |
| universidad-de-malaga-es | 105 | 3 | 3 | 3 | 3 | 0 | 2 | 1 | 0 |
| universidad-de-sevilla-es | 101 | 2 | 7 | 0 | 2 | 2 | 2 | 0 | 0 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es | 109 | 1 | 9 | 2 | 2 | 2 | 1 | 2 | 2 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es | 102 | 3 | 9 | 4 | 4 | 2 | 0 | 1 | 0 |
| universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es | 89 | 1 | 11 | 7 | 6 | 2 | 2 | 2 | 0 |
| universidad-pontificia-comillas-madrid-icai-school-of-engineering-es | 105 | 2 | 8 | 6 | 4 | 4 | 4 | 1 | 2 |
| universita-di-bologna-it | 116 | 7 | 14 | 16 | 6 | 5 | 5 | 1 | 0 |
| universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es | 93 | 5 | 21 | 10 | 17 | 13 | 4 | 5 | 0 |
| universitat-politecnica-de-valencia-es | 33 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| universite-catholique-de-louvain-be | 78 | 14 | 23 | 19 | 26 | 9 | 9 | 7 | 5 |
| universite-de-liege-be | 93 | 8 | 20 | 12 | 10 | 9 | 3 | 3 | 1 |
| universite-de-technologie-de-compiegne-fr | 92 | 7 | 22 | 11 | 8 | 5 | 4 | 2 | 0 |
| universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be | 127 | 5 | 18 | 6 | 13 | 4 | 9 | 2 | 1 |
| vilnius-gediminas-technical-university-lt | 142 | 23 | 29 | 27 | 28 | 6 | 2 | 2 | 0 |
| wroclaw-university-of-science-and-technology-pl | 91 | 5 | 19 | 20 | 13 | 10 | 9 | 2 | 1 |

## Équivalences proposées par cours

Nombre de cours d’accueil jugés d’équivalence élevée ou moyenne.

| Sigle | kaist-kr | korea-kr | postech-kr | snu-kr | cityu-hk | doshisha-jp | nagoya-jp | ncku-tw | ntu-tw | ntust-tw | nycu-tw | sciencetokyo-jp | sjtu-cn | tohoku-jp | tongji-cn | nanyang-technological-university-sg | singapore-university-of-technology-and-design-sg | indian-institute-of-technology-delhi-iit-delhi-in | indian-institute-of-technology-guwahati-iit-guwahati-in | indian-institute-of-technology-bombay-iit-bombay-in | universiti-malaya-um-my | universiti-teknologi-malaysia-utm-my | chulalongkorn-university-th | vinuniversity-vn | aalto-university-fi | chalmers-tekniska-hogskola-se | ecole-polytechnique-federale-epf-lausanne-ch | kungliga-tekniska-hogskolan-kth-se | lunds-universitet-se | uppsala-universitet-se | centrale-mediterranee-ex-ecole-centrale-marseille-fr | centralesupelec-fr | ceske-vysoke-uceni-technicke-v-praze-cz | ecole-centrale-nantes-fr | ecole-nationale-superieure-de-techniques-avancees-fr | ecole-polytechnique-fr | eurecom-fr | ghent-university-be | grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr | grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr | grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr | grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr | grenoble-inp-polytech-grenoble-fr | imt-mines-albi-fr | imt-mines-ales-fr | inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr | institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr | johannes-kepler-universitat-linz-at | karlsruher-institut-fur-technologie-de | katholieke-universiteit-leuven-ku-leuven-be | lulea-tekniska-universitet-se | lut-university-fi | mines-saint-etienne-fr | norges-teknisk-naturvitenskapelige-universitet-no | politecnico-di-torino-it | technische-universitat-clausthal-de | technische-universitat-darmstadt-de | technische-universitat-dresden-de | technische-universitat-munchen-tum-de | technische-universiteit-eindhoven-nl | tecnico-lisboa-ist-pt | telecom-paris-fr | telecom-sudparis-fr | trinity-college-dublin-ie | universidad-de-malaga-es | universidad-de-sevilla-es | universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es | universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es | universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es | universidad-pontificia-comillas-madrid-icai-school-of-engineering-es | universita-di-bologna-it | universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es | universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es | universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es | universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es | universitat-politecnica-de-valencia-es | universite-catholique-de-louvain-be | universite-de-liege-be | universite-de-technologie-de-compiegne-fr | universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be | vilnius-gediminas-technical-university-lt | wroclaw-university-of-science-and-technology-pl |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| GCH2730 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF1007 | 1 | — | 2 | — | — | — | 1 | — | — | 4 | 1 | — | 1 | — | — | 1 | — | 1 | 4 | 1 | 1 | 1 | 1 | 2 | 1 | 1 | — | 3 | — | 1 | — | — | 2 | 1 | — | 1 | 1 | — | 1 | 1 | — | — | — | 2 | — | — | — | 1 | — | — | 1 | 1 | — | 1 | — | — | — | — | 2 | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 2 | 1 | — | 1 | 2 | 1 |
| INF1015 | — | — | 1 | — | — | — | — | — | — | — | 1 | — | 1 | — | — | 1 | 1 | — | 1 | 1 | 2 | 1 | — | 1 | — | — | — | 1 | — | — | — | 1 | 2 | 2 | 2 | 2 | — | — | — | 1 | — | 2 | — | — | — | — | — | — | — | — | — | 2 | 1 | — | 1 | — | 1 | — | 2 | — | — | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | 1 | 1 | 1 |
| INF1040 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF1205 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF1500 | 1 | 1 | 2 | 2 | — | — | — | — | — | 4 | — | — | 1 | — | — | 1 | 2 | 2 | 2 | 3 | 3 | — | — | 1 | — | — | 1 | 1 | — | — | 1 | 1 | 3 | — | — | — | — | 1 | — | 1 | 1 | — | — | — | — | — | 2 | — | — | — | — | 1 | 2 | — | 2 | — | — | 1 | — | 1 | — | — | — | 1 | 1 | — | 1 | — | — | — | — | — | — | — | — | — | 1 | 1 | — | 1 | 3 | 1 |
| INF1600 | 1 | 1 | 4 | 2 | — | — | — | — | 1 | — | 1 | — | 2 | — | — | 3 | 1 | 1 | 3 | 3 | 1 | 1 | 1 | 1 | — | — | 1 | — | 1 | 1 | — | 1 | 2 | — | — | 2 | 2 | — | — | 2 | 1 | — | 1 | — | — | — | — | — | — | — | — | 1 | 1 | 1 | 2 | — | — | — | — | 1 | 1 | — | — | 2 | 1 | 1 | — | — | — | — | — | — | — | — | — | — | 2 | 1 | — | 1 | 2 | 1 |
| INF2010 | 1 | 2 | 2 | 1 | 1 | — | — | 1 | — | 2 | 1 | — | 1 | — | — | 2 | 1 | 1 | 3 | 2 | 3 | 1 | 1 | 1 | — | 1 | 1 | 1 | — | 2 | 1 | 1 | 3 | 1 | — | — | — | — | — | 1 | 1 | — | 2 | — | — | — | — | 1 | — | — | — | 1 | 1 | 1 | 2 | — | — | — | 1 | 2 | — | — | — | 1 | 1 | — | — | — | — | — | — | — | — | — | 2 | — | 2 | 1 | — | 2 | 3 | 1 |
| INF2610 | 1 | 1 | 1 | — | 1 | — | — | — | 1 | 1 | 3 | — | 1 | — | — | — | 1 | 1 | 3 | 6 | 1 | 1 | — | 1 | 1 | 1 | 1 | 2 | — | 1 | — | 1 | 3 | — | 1 | — | 1 | — | — | 1 | — | 2 | 1 | — | — | — | 1 | 1 | — | — | — | 1 | 1 | 1 | 2 | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | — | 1 | — | 1 | 1 | 1 | 1 | 3 | 1 |
| INF2705 | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | 1 | — | — | 1 | 1 | — | — | 1 | 1 | 1 | — | — | 1 | 1 | 1 | 1 | 1 | — | — | — | — | 1 | — | 1 | — | 1 | — | — | — | 2 | 1 | — | — | 1 | — | 1 | — | — | 1 | — | — | — | 1 | — | — | — | 1 | — | 2 | 2 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 |
| INF3405 | 1 | 1 | 2 | — | — | — | — | — | 1 | 2 | — | — | 1 | — | — | 2 | 1 | — | 2 | 4 | 2 | — | 2 | 2 | — | 1 | 1 | 3 | 1 | 1 | — | 1 | 1 | — | — | — | 1 | — | — | 2 | — | 1 | 1 | — | — | — | 3 | 1 | 1 | — | 1 | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | 1 | — | — | — | 2 | — | 1 | — | — | — | — | 1 | — | 2 | 1 | 1 | 1 | 1 | 1 |
| INF3710 | 1 | — | — | 1 | — | — | — | — | — | 1 | — | — | 1 | — | — | 1 | 1 | 1 | 3 | 1 | 1 | 2 | 1 | 1 | 1 | 1 | 1 | — | — | 2 | — | 1 | 1 | 1 | 3 | 1 | 1 | — | — | — | 1 | 2 | 1 | 2 | — | 1 | 2 | — | — | — | — | 2 | 1 | — | 1 | — | — | — | 1 | 2 | 1 | 2 | — | 1 | 1 | — | — | — | — | 1 | — | — | — | — | 1 | — | 1 | 1 | 1 | 1 | 2 | 3 |
| INF8085 | 1 | — | 1 | 1 | — | — | — | — | — | — | 1 | — | — | — | — | 1 | 2 | 1 | 2 | 2 | 1 | — | 1 | 1 | 1 | 1 | 1 | 3 | 1 | 1 | — | 1 | — | 1 | 1 | — | 1 | 1 | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | 1 | 1 | 2 | 1 | 1 | — | — | 2 | 1 | 1 | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | 2 | 1 | 1 | — | 1 | 2 |
| INF8480 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | — | 1 | — | — | 1 | — | 1 | 1 | — | — | 1 | 2 | — | — | — | 1 | 2 | — | — | — | 1 | 1 | — | — | — | — | — | 1 | — | 1 | 1 | — | — | 1 | — | — | — | 2 | — | 2 | — | — | — | — | — | — | — | — | — | 3 | — | — | — | 1 | — | 1 | 1 | — | — | — | 1 |
| LOG1810 | 1 | — | 2 | 1 | — | — | — | 1 | 1 | 1 | 1 | — | — | — | — | 2 | 2 | 2 | 2 | 2 | 1 | 1 | 1 | 1 | — | — | 1 | 2 | 3 | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | 2 | — | — | — | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | 1 | 7 | 2 |
| LOG2400 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | 2 | 2 | 3 | 3 | 1 | — | 1 | — | — | — | — | 1 | — | 1 | 2 | 2 | — | — | 1 | — | — | — | 2 | 1 | 1 | — | 1 | — | 1 | 1 | 1 | — | — | 1 | 1 | — | 2 | — | 1 | — | 1 | — | — | 1 | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | — | 1 | 2 |
| LOG2420 | 3 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | 1 | — | 2 | 1 | 1 | — | 1 | 1 | 2 | 1 | 1 | 2 | — | — | 1 | — | — | — | 1 | — | — | — | — | 2 | 1 | — | 1 | — | — | 1 | 1 | — | 1 | 2 | — | 1 | 1 | — | — | — | — | 1 | 1 | 1 | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | 1 | — | 1 | — | 1 | 2 |
| LOG2440 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | 1 | 4 | — | — | 1 | — | — | 1 | — | — | 1 | 1 | — | 1 | 1 | 1 | — | — | — | 1 | — | 2 | 1 | 1 | 2 | — | — | 1 | — | — | — | 2 | 1 | — | 2 | — | — | — | 2 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | 2 | 2 |
| LOG3000 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | 1 | 1 | — | — | 2 | 1 | 1 | — | — | 1 | — | 1 | 1 | 1 | — | — | — | — | — | — | 2 | — | 1 | — | 1 | — | — | 2 | 2 | — | — | 1 | — | — | 3 | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | 1 | 1 | 1 |
| LOG3210 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 2 | 1 | — | — | — | — | — | — | — | 1 | 1 | — | — | — | 1 | — | — | 2 | — | 1 | — | — | — | 1 | — | — | — | — | — | — | 2 | — | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| LOG3420 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | — | 1 | 1 | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — | — | — | 1 | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| LOG3430 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | 1 | 1 | — | 1 | 2 | — | 1 | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | 1 | — | 1 | — | — | 1 | — | — | — | 1 | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — |
| LOG8371 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — |
| MTH1008 | — | 1 | 1 | 2 | — | — | 1 | — | 2 | 6 | 2 | — | 1 | — | — | 1 | 1 | 2 | 1 | 4 | — | — | — | 1 | — | — | — | 1 | 1 | — | — | — | 2 | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | 3 | — | — | — | — | — | — | — | 2 | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | 2 | 1 | 1 | — | 1 | — |
| MTH2304 | 1 | 3 | 3 | — | — | — | 1 | 1 | 1 | 1 | 2 | — | — | — | — | 3 | 3 | 3 | 4 | 2 | 1 | 1 | 2 | 2 | — | — | — | 2 | — | — | 1 | 1 | 1 | — | — | 2 | 1 | — | — | 1 | 1 | — | 1 | 2 | — | — | 4 | 1 | — | 1 | — | 1 | 2 | 1 | 1 | — | — | — | 2 | — | — | — | — | — | 1 | 1 | 1 | — | — | — | 2 | — | — | — | 1 | — | 2 | 2 | 2 | 1 | 13 | 1 |
| MTH3302 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | 1 | 1 | 2 | — | — | 1 | 1 | — | 1 | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | 1 | 1 | — | — | — | 1 | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | 1 | 1 | — | — | — | — |
| PHS1101 | 2 | 2 | — | — | — | — | — | — | — | 6 | 1 | — | 1 | — | — | 1 | 1 | 2 | 1 | — | 2 | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SSH3101 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SSH3201 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| CIV8750 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| CIV8780 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| DDI8001 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — |
| DDI8002 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — |
| DDI8003 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — |
| DDI8004 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| ELE8780 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| ELE8781 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| ENE8210 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| ENE8220 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| ENE8230 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| GBM1611 | 1 | 3 | 1 | — | — | — | — | — | — | 1 | 1 | — | — | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8107 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8108 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8110 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8115 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8116 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8119 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8120 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| IND8121 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8127A | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| IND8137A | — | 1 | 2 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | — | — | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 2 | — | — | — | 1 | — | 1 | — | — | — | — | 1 |
| IND8138A | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8144 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8200 | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8211 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | 1 | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8501 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| IND8710 | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| IND8711 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| IND8774 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| IND8780 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF8102 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| INF8103 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | 1 | — | — | 1 | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF8107 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF8111 | — | — | 1 | 1 | — | — | — | — | — | 1 | — | — | 1 | — | — | 1 | — | — | — | 1 | 1 | 1 | 1 | — | 1 | 1 | 1 | 1 | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 2 | — | — | — | 1 | 1 | 1 | — | — | 2 | 1 | 2 | — | — | — | — | 1 | 1 | — | 1 | — | — | — | — | — | 2 | — | — | — | — | 1 | — | 2 |
| INF8175 | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | 1 | — | — | 1 | 1 | 1 | 1 | 4 | — | 1 | — | 1 | 1 | — | — | 1 | 1 | — | — | — | 1 | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 2 | 1 | 1 | — | 1 | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | 1 | — | 2 | — | — |
| INF8215 | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | 1 | — | — | 2 | 1 | 1 | 1 | 4 | — | 1 | — | 1 | 1 | — | — | 2 | 1 | — | — | — | 1 | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 2 | — | — | — | 1 | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | 1 | — | 2 | — | — |
| INF8225 | — | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | 2 | — | 1 | 3 | — | — | — | — | 1 | 2 | 1 | 2 | — | — | — | — | 1 | — | — | — | 1 | 2 | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | 1 | 1 | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF8245AE | 3 | — | — | — | — | — | — | — | — | 1 | 2 | — | — | — | — | — | 2 | 1 | 1 | 2 | 1 | — | — | 1 | 1 | 1 | 5 | 3 | 1 | — | — | 1 | 2 | 1 | 1 | — | 1 | — | — | 1 | — | 4 | — | — | — | 1 | 1 | 2 | — | 1 | — | 1 | — | 2 | 1 | 1 | 1 | — | 5 | — | 1 | 1 | — | — | — | — | 1 | — | — | 1 | 1 | — | — | — | 1 | — | 1 | 1 | — | 1 | — | 1 |
| INF8250E | 2 | 1 | 1 | — | — | — | — | — | — | — | — | — | 2 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | 1 | — | 1 | 1 | 1 | — | — | — | — | 1 | — | 1 | — | — | 1 | 1 | — | — | — | — | — | 1 | — | — | — | 1 | — | 2 | 1 | — | — | — | — | 1 | — | — | 2 | 1 | — | — | — | — | — | 1 | 1 | — | — | — | — |
| INF8402 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — | 1 | — | — | 1 | 1 | — | 2 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | 1 | 1 | 1 | — | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | 1 |
| INF8405 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 2 | — | — | 1 | — | — | — | 1 | 1 | 1 | — | — | — | 1 | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | 1 | 1 | 1 | — | 1 | — | — | 1 | 1 | — | 1 | — | — | — | 1 | 1 | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | 1 | — | — |
| INF8430 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — |
| INF8460 | — | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | 2 | 1 | 1 | — | — | 1 | — | — | 2 | — | 1 | — | — | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | — | — | — | 1 | 2 | 1 | — | — | 1 | — | — | — | — | 1 | — | 1 | 2 | — | — | — | — | — | — | — | — | 1 | — | — | — | 3 | — | 1 | 1 | — | — | — | — |
| INF8602 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF8725 | 1 | 2 | 1 | 1 | — | — | — | — | — | 1 | — | — | — | — | — | 2 | — | — | — | 1 | 1 | — | 1 | 1 | — | 1 | 1 | 1 | 1 | 1 | — | — | 1 | 1 | — | 1 | 1 | 1 | — | 1 | — | 3 | 1 | — | 1 | — | — | 1 | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | 1 | 1 | — | 1 | 1 | — |
| INF8770 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 |
| INF8775 | 1 | — | 1 | — | — | — | — | — | 1 | 2 | 1 | — | — | — | — | 3 | 1 | 2 | 2 | 3 | — | — | — | 1 | 1 | 1 | 2 | 2 | — | — | — | 1 | 2 | 1 | — | 1 | 1 | — | — | — | 1 | — | 1 | — | — | — | 1 | — | — | — | 1 | 1 | — | 1 | 1 | — | — | — | 1 | 2 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | 1 | — | — | 2 | — |
| INF8801A | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| INF8808 | 1 | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — | 1 | — | — | 1 | — | — | 1 | 1 | — | 1 | — | — | — | — | — | 1 | — | 1 | — | — | — | 1 | — | — | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | 2 | — | 1 | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 3 | — | — | — | — | — | — | — |
| LOG4715 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | 1 | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 3 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 |
| LOG8100 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| LOG8235 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — |
| LOG8415E | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | — | — | — | — | — | — | — | 1 | 1 | — | — | 1 | — | — | — | 1 | 1 | — | — | 1 | 1 | — | — | 1 | — | — | 1 | 1 | — | — | 1 | 1 | — | 1 | — | — | — | 1 | — | 3 | 1 | — | — | — | — | — | — | — | 1 | 1 | — | — | — | 1 | — | 1 | — | — | 1 | — | 1 |
| LOG8430 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | 1 | 1 | — | — | — | 1 | 1 | — | 1 | — | 1 | — | 1 | — | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — |
| LOG8704 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | — | — |
| LOG8715 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MEC1210 | — | 1 | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — | 2 | — | — | 1 | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| MEC8252 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MEC8256 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MEC8258 | — | 2 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| MEC8780 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — |
| MTH3141 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MTH3400 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MTH8107 | — | — | 3 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MTH8207 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | 1 | — | — | 1 | 1 | — | — | — | — | — | — | 1 | — | — | — | 1 | 2 | — | — | — | — | 1 | 1 | 1 | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MTH8211 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | 1 | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — |
| MTH8301 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — |
| MTH8302 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | 1 | — | — | — | 1 | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | 1 | 1 | — | 1 | — | — | — | 1 | 1 | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | 1 | — | — | — | — | — |
| MTH8303 | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | — | 1 | 1 | — | — | — | — | 2 | — | 1 | 1 | — | — | — | 1 | 1 | — | — | — | — | — | — | 1 | 1 | 1 | — | — | — | — | 1 | — | — | — | — | — | 1 | — | 1 | — | 1 | 1 | — | 2 | 1 | — | — | — | — | — | — | — | — | 1 | — | — | — | 1 | — | 1 | 1 | 1 | — | — | — |
| MTH8408 | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | 1 | 1 | — | — | — | — | — | 1 | 1 | 1 | 1 | 1 | — | — | — | 1 | — | 3 | — | — | — | — | 1 | — | — | 2 | — | — | 1 | 1 | 2 | — | — | — | — | 2 | 1 | 1 | — | — | 1 | — | 2 | 2 | — | — | — | — | 1 | — | — | — | 1 | — | — | — | 1 | — | 1 | 1 | — | — | — | 1 |
| MTH8414 | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | 1 | 1 | 1 | — | — | — | — | — | — | 1 | — | — | 1 | — | — | — | 1 | — | 1 | — | — | 3 | — | — | — | 2 | 1 | 1 | — | — | 1 | — | — | — | — | — | 1 | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | 3 | — | 2 | — | 1 | — | — | 1 |
| MTH8415 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | 1 | 2 | — | — | — | — | — | — | 2 | — | 1 | 1 | — | — | — | 1 | — | 1 | 1 | — | 3 | — | — | — | 2 | 1 | — | — | — | — | — | — | — | — | — | 2 | — | 2 | — | — | — | 2 | — | — | — | — | 1 | — | — | — | — | — | — | 1 | — | — | — | 1 | — | 1 | 1 | 1 | — | — | 1 |
| MTH8418 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MTH8442 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MTH8515 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | 2 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| PHS4700 | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| PHS8603 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | 1 | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
