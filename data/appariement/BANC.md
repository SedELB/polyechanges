# Banc d’essai du moteur d’appariement

Écrit par `npm run banc`, jamais à la main. La « bonne réponse » est l’avis de juges IA qui ont lu les deux descriptions
(`data/mvp/relecture-LOG.json`, le plus sévère des deux). **Aucune décision de Poly n’est connue** : ces mesures disent si le
moteur prévoit ces juges, pas si Poly accepterait le cours.

- 107 cours de Poly, 6720 cours de 75 universités : 719 040 paires notées.
- 14928 paires lues, dont 1797 bonnes (équivalence élevée ou moyenne) ; 1831 autres écartées : un des deux cours n’est plus comparé, ou son texte a changé.
- Deux juges sur 2917 paires : d’accord sur « équivalent ou non » 88,5 % du temps (kappa pondéré 0,79). C’est le plafond.
- Chaque université est notée par un modèle qui n’a lu aucune de ses paires (5 plis).

## Avant et après

Classement des paires lues. AP : précision moyenne ; P@1, MRR, NDCG, MAP : par cours de Poly et par université, quand il existe une bonne paire.

| Méthode | AUC | AP | P@1 | MRR | NDCG@5 | MAP | Élevée ou moyenne ? (AUC) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Avant** : % du critère v2 | 0,883 | 0,519 | 0,789 | 0,879 | 0,896 | 0,872 | 0,692 |
| BM25 seul | 0,924 | 0,655 | 0,887 | 0,937 | 0,947 | 0,933 | 0,712 |
| Cours entiers seuls (MiniLM) | 0,909 | 0,604 | 0,839 | 0,913 | 0,927 | 0,908 | 0,663 |
| BM25 + sens, fusion de rangs (RRF) | 0,838 | 0,283 | 0,899 | 0,944 | 0,953 | 0,940 | 0,640 |
| **Moteur** (universités jamais vues) | 0,962 | 0,796 | 0,923 | 0,958 | 0,964 | 0,954 | 0,786 |
| **Moteur** (cours de Poly jamais vus) | 0,961 | 0,790 | 0,926 | 0,959 | 0,965 | 0,955 | 0,780 |

Gain du moteur sur la méthode d’avant, intervalle à 95 % (tirage d’universités entières) : AUC +0,080 [0,071 ; 0,091], AP +0,277 [0,252 ; 0,304].

## Retrouver les bons cours

Rappel parmi **tous** les cours de l’université, lus ou non : part des bonnes paires connues dans les k premiers. Un cours
jamais lu mieux classé compte comme une erreur : c’est un minimum. Les paires lues ayant été choisies en partie avec la
méthode d’avant, ce tableau la favorise.

| Méthode | R@1 | R@3 | R@5 | R@10 | R@20 |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Avant** : % du critère v2 | 0,556 | 0,801 | 0,876 | 0,937 | 0,964 |
| BM25 seul | 0,701 | 0,932 | 0,968 | 0,989 | 0,999 |
| Cours entiers seuls (MiniLM) | 0,709 | 0,941 | 0,974 | 0,991 | 0,998 |
| BM25 + sens, fusion de rangs (RRF) | 0,757 | 0,966 | 0,989 | 0,999 | 1,000 |
| **Moteur** (universités jamais vues) | 0,788 | 0,973 | 0,992 | 1,000 | 1,000 |

## Ce que chaque signal apporte

Le moteur, sans un signal à la fois.

| Signal retiré | Poids | AUC | AP | AP perdue |
| --- | ---: | ---: | ---: | ---: |
| (aucun) |  | 0,9622 | 0,7958 |  |
| Notions retrouvées par le sens (les notions rares comptent plus) | 0,46 | 0,9608 | 0,7918 | 0,0040 |
| Notions retrouvées par leurs mots (les mots rares comptent plus) | 0,57 | 0,9618 | 0,7925 | 0,0033 |
| Ressemblance des deux cours entiers | 1,09 | 0,9581 | 0,7774 | 0,0184 |
| Ressemblance des titres | 0,30 | 0,9618 | 0,7930 | 0,0027 |
| Recherche par mots BM25 | 0,25 | 0,9621 | 0,7958 | 0,0000 |
| Avance sur l’autre cours de Poly qui ressemble le plus à ce cours | 0,37 | 0,9614 | 0,7943 | 0,0015 |
| Nombre de cours de Poly qui ressemblent plus à ce cours | -0,94 | 0,9624 | 0,7941 | 0,0017 |
| Avance sur l’autre cours de cette université qui ressemble le plus | 0,36 | 0,9607 | 0,7865 | 0,0093 |

## La probabilité dit-elle vrai ?

Brier 0,0479 ; erreur de calibration 0,0054. Une paire annoncée à 70 % doit être bonne 7 fois sur 10.

| Annoncée | Paires | Moyenne annoncée | Bonnes |
| --- | ---: | ---: | ---: |
| 0 % à 10 % | 11510 | 1,2 % | 1,1 % |
| 10 % à 20 % | 811 | 14,4 % | 16,4 % |
| 20 % à 30 % | 480 | 24,8 % | 27,1 % |
| 30 % à 40 % | 358 | 34,7 % | 36,9 % |
| 40 % à 50 % | 283 | 45,1 % | 47,0 % |
| 50 % à 60 % | 250 | 55,0 % | 54,8 % |
| 60 % à 70 % | 235 | 64,9 % | 64,7 % |
| 70 % à 80 % | 239 | 75,1 % | 68,6 % |
| 80 % à 90 % | 300 | 85,4 % | 81,7 % |
| 90 % à 100 % | 462 | 95,6 % | 95,0 % |

Hors des paires déjà lues : 130 paires qu’aucun juge n’avait vues, lues ensuite à l’aveugle par une seule IA (`lecture-aveugle.json`).

| Annoncée | Paires jamais lues | Lues ici | Moyenne annoncée | Bonnes |
| --- | ---: | ---: | ---: | ---: |
| 50 % à 100 % | 60 | 60 | 68,6 % | 70,0 % |
| 30 % à 50 % | 96 | 29 | 40,1 % | 41,4 % |
| 10 % à 30 % | 487 | 25 | 15,2 % | 8,0 % |
| 2 % à 10 % | 2446 | 10 | 4,6 % | 0,0 % |
| 0 % à 2 % | 701023 | 6 | 0,0 % | 0,0 % |

## Seuils et catégories

Tirés des paires, pas choisis à l’œil : « forte » commence où le moteur se trompe aussi peu qu’un juge face à l’autre,
« probable » à une chance sur deux, « possible » garde 95 % des bonnes paires.

| Seuil | Probabilité | Paires au-dessus | Bonnes | Part de toutes les bonnes |
| --- | ---: | ---: | ---: | ---: |
| Forte | 0,781 | 810 | 88,5 % | 39,9 % |
| Probable | 0,500 | 1486 | 76,5 % | 63,3 % |
| Possible | 0,077 | 3760 | 45,4 % | 95,0 % |

Catégories données sans connaître l’avis des juges, et ce que les juges en ont dit :

| Catégorie | Paires | Bonnes | dont élevées |
| --- | ---: | ---: | ---: |
| Forte compatibilité de contenu | 812 | 88,4 % | 35,7 % |
| Bon potentiel | 674 | 62,2 % | 10,8 % |
| Compatibilité partielle | 2256 | 25,3 % | 1,9 % |
| Faible compatibilité | 10912 | 0,8 % | 0,0 % |
| Information insuffisante | 274 | 0,7 % | 0,0 % |

Textes de moins de 150 caractères : 284 paires, 5 bonnes (1,8 %, contre 12,2 % ailleurs) : on n’y conclut pas.

## La confiance

Mesurée sur les paires lues par deux juges : après le premier avis, le second dit-il la même chose (équivalent ou non) ?

| Premier juge et moteur | Paires | Second juge du même avis |
| --- | ---: | ---: |
| D’accord : confiance moyenne | 1931 | 95,6 % |
| En désaccord, ou texte trop court : confiance basse | 986 | 74,5 % |

488 paires (3,3 %) opposent les juges entre eux, ou les juges au moteur : à faire lire par une personne d’abord.

## Ordre à avis égal

Le site range les cours par avis. À avis retenu égal, le cours que l’autre juge a trouvé meilleur devrait passer devant.

| Avis retenu | Paires | AUC du % | AUC du moteur |
| --- | ---: | ---: | ---: |
| Moyenne | 1388 | 0,617 | 0,684 |
| Faible | 1008 | 0,574 | 0,699 |

Pour un même cours de Poly, deux cours de même avis que l’autre juge départage : part mise dans le bon ordre.

| Avis retenu | Duels | Par le % | Par le moteur |
| --- | ---: | ---: | ---: |
| Moyenne, dans une même université | 77 | 71,4 % | 85,1 % |
| Moyenne, entre deux universités | 4482 | 65,5 % | 70,0 % |
| Faible, dans une même université | 45 | 60,0 % | 77,8 % |
| Faible, entre deux universités | 3248 | 57,7 % | 72,3 % |

Le site suit le moteur dans une même université, et garde le % pour ranger les universités entre elles.

## Par langue, région et longueur de texte

Le moteur est-il aussi bon partout ? (Universités jamais vues.)

| Tranche | Paires | Bonnes | AUC avant | AUC moteur | AP avant | AP moteur | Annoncé − observé |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Description en anglais | 13190 | 1603 | 0,886 | 0,963 | 0,529 | 0,803 | -0,1 % |
| Description en français | 1369 | 141 | 0,850 | 0,957 | 0,393 | 0,726 | 0,1 % |
| Description en coréen | 4 | 0 | – | – | – | – | 3,5 % |
| Description en chinois | 21 | 2 | – | – | – | – | 1,6 % |
| Description en autre langue | 344 | 51 | 0,886 | 0,949 | 0,582 | 0,782 | 1,5 % |
| Asie | 5242 | 584 | 0,897 | 0,980 | 0,549 | 0,865 | -0,5 % |
| Europe | 9686 | 1213 | 0,876 | 0,951 | 0,507 | 0,761 | 0,3 % |
| Moins de 300 caractères | 1581 | 85 | 0,865 | 0,974 | 0,439 | 0,721 | 1,6 % |
| 300 à 800 | 5502 | 637 | 0,872 | 0,962 | 0,481 | 0,783 | 0,0 % |
| Plus de 800 | 7845 | 1075 | 0,885 | 0,960 | 0,548 | 0,812 | -0,3 % |
| Paires tirées au hasard (témoins) | 627 | 0 | – | – | – | – | 0,0 % |

« – » : moins de dix bonnes paires, trop peu pour mesurer.

## Repérer une notion

448 notions de 44 paires, étiquetées par une IA qui ne voyait ni ressemblance ni avis (`notions-verite.json`).

| Règle | Repérées | Précision | Rappel | F1 |
| --- | ---: | ---: | ---: | ---: |
| Avant : « couverte » = écrite | 107 | 64,5 % | 65,1 % | 0,65 |
| Moteur : écrite | 81 | 84,0 % | 64,2 % | 0,73 |
| Avant : « couverte » = écrite ou évoquée | 107 | 74,8 % | 46,5 % | 0,57 |
| Moteur : écrite ou évoquée | 146 | 72,6 % | 61,6 % | 0,67 |

Accord avec l’étiquette à trois états (kappa pondéré) : 0,65, contre 0,51 avant.

## Plus grandes erreurs

Où regarder d’abord : ce que le moteur croit bon et que les juges refusent, puis l’inverse.

| Cours de Poly | Université | Cours | Moteur | Juges |
| --- | ---: | ---: | ---: | ---: |
| LOG3420 | indian-institute-of-technology-guwahati-iit-guwahati-in | CS3105H Software Engineering | 99 % | faible |
| INF8725 | centralesupelec-fr | SPM-SIC-001 Signals and Systems | 99 % | moyenne, faible |
| LOG8704 | lunds-universitet-se | MAMN65 Extended Reality (XR) - Continuation Course | 97 % | faible, faible |
| LOG3420 | uppsala-universitet-se | 1DL251 Software Engineering and Project Management | 96 % | faible |
| MTH2304 | ntust-tw | CS2008 Probability and Statistics | 96 % | faible |
| MTH2304 | ecole-centrale-nantes-fr | PROBA APN Probability | 96 % | faible, moyenne |
| INF2610 | ceske-vysoke-uceni-technicke-v-praze-cz | NIE-AOS Advanced Operating Systems | 95 % | moyenne, faible |
| INF8480 | grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr | 4AMNE442 Distributed programming | 94 % | faible |
| INF8250E | ecole-polytechnique-federale-epf-lausanne-ch | CS-303 Principles of online decision-making | 94 % | moyenne, faible |
| LOG8704 | kungliga-tekniska-hogskolan-kth-se | DH2309 Introduction to Extended Reality in a Business-Oriented Context | 94 % | faible |
| MTH8302 | politecnico-di-torino-it | 01VSEWS Mathematical and statistical methods for Artificial Intelligen | 0 % | moyenne, moyenne |
| SSH3201 | vilnius-gediminas-technical-university-lt | VVFRB21501 Financial Management of Business | 0 % | moyenne, moyenne |
| IND8711 | vinuniversity-vn | MANA3150 Designing New Ventures | 1 % | moyenne, moyenne |
| LOG2440 | universite-catholique-de-louvain-be | LINFO1002 IT projects 2 | 1 % | moyenne, moyenne |
| LOG3000 | technische-universitat-munchen-tum-de | IN0006 Introduction to Software Engineering | 1 % | moyenne, moyenne |
| MTH3302 | lunds-universitet-se | FMSN30 Linear and Logistic Regression | 1 % | moyenne, moyenne |
| INF8103 | johannes-kepler-universitat-linz-at | 921NESEISMK21 Information Security Management | 1 % | moyenne, moyenne |
| INF2705 | tecnico-lisboa-ist-pt | AVT Mobile Three-Dimensional Visualization and Animation | 1 % | moyenne, moyenne |
| INF8111 | technische-universitat-munchen-tum-de | IN2351 Business Analytics (Graduate Program) | 1 % | moyenne, moyenne |
| LOG2440 | grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr | 4PUIARTW EU Distributed applications over web technologies | 1 % | moyenne, moyenne |

## Temps de calcul

Sur la machine qui a écrit ce rapport, vecteurs déjà gardés dans `data/raw/vecteurs` ; 17 s en tout. Aucun appel payant.

| Étape | Secondes |
| --- | ---: |
| Corpus et signaux de toutes les paires | 10,9 |
| Validation croisée | 1,0 |
| Modèle final | 0,1 |
| Avant et après | 3,7 |
| Rappel | 0,2 |
| Ablations | 1,2 |
| Hors des paires lues | 0,2 |
| Tranches et erreurs | 0,1 |
