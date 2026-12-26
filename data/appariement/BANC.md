# Banc d’essai du moteur d’appariement

Écrit par `npm run banc`, jamais à la main. La « bonne réponse » est l’avis de juges IA qui ont lu les deux descriptions
(`data/mvp/relecture-LOG.json`, le plus sévère des deux). **Aucune décision de Poly n’est connue** : ces mesures disent si le
moteur prévoit ces juges, pas si Poly accepterait le cours.

- 107 cours de Poly, 6594 cours de 75 universités : 705 558 paires notées.
- 14560 paires lues, dont 1662 bonnes (équivalence élevée ou moyenne) ; 1413 autres écartées : un des deux cours n’est plus comparé, ou son texte a changé.
- Deux juges sur 2763 paires : d’accord sur « équivalent ou non » 88,1 % du temps (kappa pondéré 0,80). C’est le plafond.
- Chaque université est notée par un modèle qui n’a lu aucune de ses paires (5 plis).

## Avant et après

Classement des paires lues. AP : précision moyenne ; P@1, MRR, NDCG, MAP : par cours de Poly et par université, quand il existe une bonne paire.

| Méthode | AUC | AP | P@1 | MRR | NDCG@5 | MAP | Élevée ou moyenne ? (AUC) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Avant** : % du critère v2 | 0,878 | 0,497 | 0,777 | 0,872 | 0,892 | 0,865 | 0,693 |
| BM25 seul | 0,921 | 0,634 | 0,882 | 0,935 | 0,945 | 0,930 | 0,717 |
| Cours entiers seuls (MiniLM) | 0,906 | 0,583 | 0,831 | 0,909 | 0,925 | 0,904 | 0,668 |
| BM25 + sens, fusion de rangs (RRF) | 0,836 | 0,269 | 0,894 | 0,942 | 0,951 | 0,938 | 0,652 |
| **Moteur** (universités jamais vues) | 0,961 | 0,783 | 0,922 | 0,957 | 0,963 | 0,953 | 0,790 |
| **Moteur** (cours de Poly jamais vus) | 0,960 | 0,776 | 0,921 | 0,957 | 0,963 | 0,952 | 0,785 |

Gain du moteur sur la méthode d’avant, intervalle à 95 % (tirage d’universités entières) : AUC +0,083 [0,073 ; 0,095], AP +0,286 [0,259 ; 0,313].

## Retrouver les bons cours

Rappel parmi **tous** les cours de l’université, lus ou non : part des bonnes paires connues dans les k premiers. Un cours
jamais lu mieux classé compte comme une erreur : c’est un minimum. Les paires lues ayant été choisies en partie avec la
méthode d’avant, ce tableau la favorise.

| Méthode | R@1 | R@3 | R@5 | R@10 | R@20 |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Avant** : % du critère v2 | 0,545 | 0,791 | 0,871 | 0,934 | 0,962 |
| BM25 seul | 0,700 | 0,929 | 0,967 | 0,989 | 0,998 |
| Cours entiers seuls (MiniLM) | 0,707 | 0,941 | 0,973 | 0,991 | 0,998 |
| BM25 + sens, fusion de rangs (RRF) | 0,759 | 0,965 | 0,988 | 0,999 | 1,000 |
| **Moteur** (universités jamais vues) | 0,792 | 0,973 | 0,992 | 1,000 | 1,000 |

## Ce que chaque signal apporte

Le moteur, sans un signal à la fois.

| Signal retiré | Poids | AUC | AP | AP perdue |
| --- | ---: | ---: | ---: | ---: |
| (aucun) |  | 0,9608 | 0,7830 |  |
| Notions retrouvées par le sens (les notions rares comptent plus) | 0,43 | 0,9594 | 0,7791 | 0,0039 |
| Notions retrouvées par leurs mots (les mots rares comptent plus) | 0,60 | 0,9602 | 0,7787 | 0,0043 |
| Ressemblance des deux cours entiers | 1,06 | 0,9567 | 0,7648 | 0,0182 |
| Ressemblance des titres | 0,34 | 0,9602 | 0,7787 | 0,0043 |
| Recherche par mots BM25 | 0,22 | 0,9607 | 0,7829 | 0,0001 |
| Avance sur l’autre cours de Poly qui ressemble le plus à ce cours | 0,32 | 0,9601 | 0,7819 | 0,0011 |
| Nombre de cours de Poly qui ressemblent plus à ce cours | -0,97 | 0,9610 | 0,7810 | 0,0020 |
| Avance sur l’autre cours de cette université qui ressemble le plus | 0,36 | 0,9593 | 0,7725 | 0,0106 |

## La probabilité dit-elle vrai ?

Brier 0,0472 ; erreur de calibration 0,0065. Une paire annoncée à 70 % doit être bonne 7 fois sur 10.

| Annoncée | Paires | Moyenne annoncée | Bonnes |
| --- | ---: | ---: | ---: |
| 0 % à 10 % | 11326 | 1,2 % | 1,1 % |
| 10 % à 20 % | 808 | 14,3 % | 16,6 % |
| 20 % à 30 % | 476 | 24,7 % | 25,6 % |
| 30 % à 40 % | 333 | 34,7 % | 40,2 % |
| 40 % à 50 % | 275 | 45,0 % | 42,2 % |
| 50 % à 60 % | 251 | 55,3 % | 57,8 % |
| 60 % à 70 % | 200 | 65,0 % | 62,5 % |
| 70 % à 80 % | 220 | 75,1 % | 70,5 % |
| 80 % à 90 % | 279 | 85,3 % | 81,0 % |
| 90 % à 100 % | 392 | 95,5 % | 95,7 % |

Hors des paires déjà lues : 130 paires qu’aucun juge n’avait vues, lues ensuite à l’aveugle par une seule IA (`lecture-aveugle.json`).

| Annoncée | Paires jamais lues | Lues ici | Moyenne annoncée | Bonnes |
| --- | ---: | ---: | ---: | ---: |
| 50 % à 100 % | 59 | 59 | 67,8 % | 69,5 % |
| 30 % à 50 % | 87 | 29 | 39,5 % | 44,8 % |
| 10 % à 30 % | 471 | 26 | 15,4 % | 7,7 % |
| 2 % à 10 % | 2372 | 10 | 4,4 % | 0,0 % |
| 0 % à 2 % | 688009 | 6 | 0,0 % | 0,0 % |

## Seuils et catégories

Tirés des paires, pas choisis à l’œil : « forte » commence où le moteur se trompe aussi peu qu’un juge face à l’autre,
« probable » à une chance sur deux, « possible » garde 95 % des bonnes paires.

| Seuil | Probabilité | Paires au-dessus | Bonnes | Part de toutes les bonnes |
| --- | ---: | ---: | ---: | ---: |
| Forte | 0,767 | 748 | 88,1 % | 39,7 % |
| Probable | 0,500 | 1342 | 76,5 % | 61,7 % |
| Possible | 0,072 | 3658 | 43,2 % | 95,0 % |

Catégories données sans connaître l’avis des juges, et ce que les juges en ont dit :

| Catégorie | Paires | Bonnes | dont élevées |
| --- | ---: | ---: | ---: |
| Forte compatibilité de contenu | 748 | 88,1 % | 37,2 % |
| Bon potentiel | 594 | 61,8 % | 12,1 % |
| Compatibilité partielle | 2289 | 24,0 % | 1,7 % |
| Faible compatibilité | 10655 | 0,8 % | 0,0 % |
| Information insuffisante | 274 | 0,7 % | 0,0 % |

Textes de moins de 150 caractères : 284 paires, 5 bonnes (1,8 %, contre 11,6 % ailleurs) : on n’y conclut pas.

## La confiance

Mesurée sur les paires lues par deux juges : après le premier avis, le second dit-il la même chose (équivalent ou non) ?

| Premier juge et moteur | Paires | Second juge du même avis |
| --- | ---: | ---: |
| D’accord : confiance moyenne | 1804 | 95,7 % |
| En désaccord, ou texte trop court : confiance basse | 959 | 73,6 % |

474 paires (3,3 %) opposent les juges entre eux, ou les juges au moteur : à faire lire par une personne d’abord.

## Ordre à avis égal

Le site range les cours par avis. À avis retenu égal, le cours que l’autre juge a trouvé meilleur devrait passer devant.

| Avis retenu | Paires | AUC du % | AUC du moteur |
| --- | ---: | ---: | ---: |
| Moyenne | 1269 | 0,599 | 0,670 |
| Faible | 989 | 0,568 | 0,695 |

Pour un même cours de Poly, deux cours de même avis que l’autre juge départage : part mise dans le bon ordre.

| Avis retenu | Duels | Par le % | Par le moteur |
| --- | ---: | ---: | ---: |
| Moyenne, dans une même université | 67 | 68,7 % | 85,8 % |
| Moyenne, entre deux universités | 3803 | 65,6 % | 69,9 % |
| Faible, dans une même université | 45 | 60,0 % | 77,8 % |
| Faible, entre deux universités | 3178 | 57,9 % | 72,6 % |

Le site suit le moteur dans une même université, et garde le % pour ranger les universités entre elles.

## Par langue, région et longueur de texte

Le moteur est-il aussi bon partout ? (Universités jamais vues.)

| Tranche | Paires | Bonnes | AUC avant | AUC moteur | AP avant | AP moteur | Annoncé − observé |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Description en anglais | 12822 | 1468 | 0,881 | 0,962 | 0,505 | 0,789 | -0,0 % |
| Description en français | 1369 | 141 | 0,850 | 0,957 | 0,393 | 0,724 | -0,2 % |
| Description en coréen | 4 | 0 | – | – | – | – | 3,2 % |
| Description en chinois | 21 | 2 | – | – | – | – | 1,7 % |
| Description en autre langue | 344 | 51 | 0,886 | 0,950 | 0,582 | 0,788 | 1,0 % |
| Asie | 4874 | 449 | 0,884 | 0,979 | 0,481 | 0,837 | -0,0 % |
| Europe | 9686 | 1213 | 0,876 | 0,951 | 0,507 | 0,762 | 0,0 % |
| Moins de 300 caractères | 1568 | 79 | 0,866 | 0,973 | 0,438 | 0,708 | 1,6 % |
| 300 à 800 | 5355 | 583 | 0,867 | 0,960 | 0,464 | 0,769 | 0,1 % |
| Plus de 800 | 7637 | 1000 | 0,879 | 0,958 | 0,522 | 0,801 | -0,4 % |
| Paires tirées au hasard (témoins) | 604 | 0 | – | – | – | – | 0,0 % |

« – » : moins de dix bonnes paires, trop peu pour mesurer.

## Repérer une notion

448 notions de 44 paires, étiquetées par une IA qui ne voyait ni ressemblance ni avis (`notions-verite.json`).

| Règle | Repérées | Précision | Rappel | F1 |
| --- | ---: | ---: | ---: | ---: |
| Avant : « couverte » = écrite | 107 | 64,5 % | 65,1 % | 0,65 |
| Moteur : écrite | 81 | 84,0 % | 64,2 % | 0,73 |
| Avant : « couverte » = écrite ou évoquée | 107 | 74,8 % | 46,5 % | 0,57 |
| Moteur : écrite ou évoquée | 145 | 73,1 % | 61,6 % | 0,67 |

Accord avec l’étiquette à trois états (kappa pondéré) : 0,65, contre 0,51 avant.

## Plus grandes erreurs

Où regarder d’abord : ce que le moteur croit bon et que les juges refusent, puis l’inverse.

| Cours de Poly | Université | Cours | Moteur | Juges |
| --- | ---: | ---: | ---: | ---: |
| INF8725 | centralesupelec-fr | SPM-SIC-001 Signals and Systems | 98 % | moyenne, faible |
| LOG3420 | indian-institute-of-technology-guwahati-iit-guwahati-in | CS3105H Software Engineering | 98 % | faible |
| LOG8704 | lunds-universitet-se | MAMN65 Extended Reality (XR) - Continuation Course | 97 % | faible, faible |
| LOG3420 | uppsala-universitet-se | 1DL251 Software Engineering and Project Management | 96 % | faible |
| MTH2304 | ecole-centrale-nantes-fr | PROBA APN Probability | 95 % | faible, moyenne |
| MTH2304 | ntust-tw | CS2008 Probability and Statistics | 95 % | faible |
| INF2610 | ceske-vysoke-uceni-technicke-v-praze-cz | NIE-AOS Advanced Operating Systems | 95 % | moyenne, faible |
| INF8111 | lulea-tekniska-universitet-se | D0025E Data Mining | 94 % | faible, moyenne |
| INF8725 | grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr | 3AMAC360 Signal processing | 93 % | moyenne, faible |
| INF8480 | grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr | 4AMNE442 Distributed programming | 93 % | faible |
| MTH8302 | politecnico-di-torino-it | 01VSEWS Mathematical and statistical methods for Artificial Intelligen | 0 % | moyenne, moyenne |
| SSH3201 | vilnius-gediminas-technical-university-lt | VVFRB21501 Financial Management of Business | 0 % | moyenne, moyenne |
| LOG2440 | universite-catholique-de-louvain-be | LINFO1002 IT projects 2 | 1 % | moyenne, moyenne |
| LOG3000 | technische-universitat-munchen-tum-de | IN0006 Introduction to Software Engineering | 1 % | moyenne, moyenne |
| INF8111 | technische-universitat-munchen-tum-de | IN2351 Business Analytics (Graduate Program) | 1 % | moyenne, moyenne |
| INF8103 | johannes-kepler-universitat-linz-at | 921NESEISMK21 Information Security Management | 1 % | moyenne, moyenne |
| MTH3302 | lunds-universitet-se | FMSN30 Linear and Logistic Regression | 1 % | moyenne, moyenne |
| LOG2440 | grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr | 4PUIARTW EU Distributed applications over web technologies | 1 % | moyenne, moyenne |
| INF2705 | tecnico-lisboa-ist-pt | AVT Mobile Three-Dimensional Visualization and Animation | 1 % | moyenne, moyenne |
| INF8085 | singapore-university-of-technology-and-design-sg | 50.044 System Security | 1 % | moyenne, moyenne |

## Temps de calcul

Sur la machine qui a écrit ce rapport, vecteurs déjà gardés dans `data/raw/vecteurs` ; 18 s en tout. Aucun appel payant.

| Étape | Secondes |
| --- | ---: |
| Corpus et signaux de toutes les paires | 11,4 |
| Validation croisée | 1,1 |
| Modèle final | 0,1 |
| Avant et après | 3,8 |
| Rappel | 0,2 |
| Ablations | 1,0 |
| Hors des paires lues | 0,1 |
| Tranches et erreurs | 0,1 |
