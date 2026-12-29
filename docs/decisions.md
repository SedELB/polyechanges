# Décisions

Ce qui a été décidé, pourquoi, et ce qui a été écarté. Du plus récent au plus ancien.

## Principes

- **Ne jamais inventer une donnée.** Si elle manque, le site affiche « Non disponible ».
- **Garder la source de chaque donnée** : adresse et date de consultation. Une donnée introuvable a sa preuve dans
  `data/preuves/` : adresses essayées et réponses obtenues.
- **Télécharger poliment** : `robots.txt`, délai par hôte, aucun contournement de captcha ou de mur anti-robot.
  `polymtl.ca` bloque les robots : ses pages sont enregistrées à la main depuis un navigateur.
- **Technologies gratuites**, site statique. Le compte est facultatif.
- **Rien de nominatif** : ni contact, ni courriel.
- **Les couleurs de Polytechnique, pas son identité** : ni logo, ni nom, ni police de Poly, sauf dans le contrat d'études, qui est son
  formulaire. Depuis que le site porte ses couleurs (26 décembre 2026), le bas de page dit que c'est un projet étudiant sans lien officiel.

## 28 décembre 2026 : chercher par sujet, et les cours d'autres départements

- **La recherche de la page « Équivalences » lit aussi les notions et les cours d'accueil**, en français et en anglais, dans `recherche.json`.
  Elle ne trouvait que le sigle et le titre : sur 55 recherches courantes, 16 donnaient quelque chose ; maintenant 47. Le fichier
  (51 Ko compressé) ne se charge que si on touche à la barre. L'ordre : sigle ou titre, puis notion, puis cours d'accueil ; une ligne dit
  ce qui a répondu. Le titre anglais des cours de Poly, traduit par une IA, sert à chercher et ne s'affiche jamais. Écarté : une recherche
  par le sens dans le navigateur, qui demanderait de télécharger le modèle.
- **126 cours ajoutés depuis les catalogues complets de 14 universités d'Asie.** Le moteur y proposait 641 paires jamais lues ; 547 visent un
  cours de l'offre officielle d'échange. Lues comme les autres (`methode` dans `relecture-LOG.json`) : 30 témoins sur 30 écartés, 176
  équivalences confirmées par deux juges. Seuls entrent les cours de ces paires, pas les catalogues entiers.
- **47 équivalences confirmées restent dehors.** 13 cours sont fermés aux échanges (les CT de NTU, Smart Mobility à Korea, gestion à
  NYCU) ; un ne se donne plus en anglais à l'automne 2026 (NYCU, EEEC20060) ; 32 n'ont pas de preuve qu'ils sont donnés en anglais (Chulalongkorn hors du programme international, trois cours d'Universiti
  Malaya) ; une est un tutorat d'un crédit.
- **Aucun « cours le plus proche » ne s'est vidé.** Un cours ajouté peut devenir le plus proche d'un cours de Poly sans équivalent, et le site
  ne le montre que s'il est lu : 197 paires de plus ont été lues, dont 6 équivalences.
- **Ces cours ne sont pas dans `data/catalogue`**, qui traduit et classe l'informatique, le génie électrique et les mathématiques
  (`pipeline/catalogue/horsCatalogue.ts`). Relancer `npm run cours-hotes`, `lire-asie` ou `cours-repris` les enlèverait : un test compte les cours.
- **POSTECH** : le texte des fiches reste hors de git, comme les autres ; il est relu dans `textes-hors-git.json`.
- **Le moteur n'a pas changé**, il a réappris avec les nouveaux avis : ses mesures restent les mêmes à un centième et demi près (`BANC.md`).

## 28 décembre 2026 : dire les obstacles avant le choix d'une université

Deux obstacles ne se voyaient qu'après le choix. L'utilisateur a choisi entre trois maquettes pour chacun.

- **La fiche dit les programmes de génie que Poly nomme** (« Programmes de génie offerts (à titre indicatif) », MoveOn) : 104 universités sur
  136 ont une liste, 49 nomment le génie logiciel. Sans liste, « Non disponible », et rien n'est demandé.
- **Si le programme de l'étudiant n'y est pas, le site pose la question avant de choisir**, sur la fiche. Il ne refuse pas : la liste est
  indicative, et Poly a le dernier mot. Écartés : une simple ligne dans la fiche, et des groupes dans la
  liste des universités. Depuis le comparateur, les équivalences ou une demande, « Choisir » ouvre la fiche avec la question
  (`GuideService.arreter`).
- **Une université sans cours sur le site ne se choisit plus** (`DossierService.sansCours`) : 55 sur 136. Avant, elle prenait une place, puis la
  page Correspondance disait « Non disponible ». Sa fiche dit pourquoi et mène aux trois plus proches où l'étudiant a ses 12 crédits, à vol
  d'oiseau. Si `couverture.json` ne se lit pas, rien n'est bloqué : on ne sait pas.
- **Celle qui était déjà choisie le reste** : la page Correspondance dit pourquoi elle est vide, et propose d'en changer.

## 26 décembre 2026 : l'interface aux couleurs de Poly

L'utilisateur voulait le thème de polymtl.ca, un ton professionnel et moins de charge mentale. Remplace la palette « Réseau ».

- **La couleur en grands aplats, comme sur le site de Poly.** Une première version ne la mettait qu'en traits : l'utilisateur l'a trouvée fade.
  Seulement les quatre de Poly : rouge, orange, vert, bleu, puis orange et rouge pour Bilan et Dossier, en symétrie. Écartés, à la demande de
  l'utilisateur : le bleu pétrole et l'ambre. Chaque étape a la sienne (`--teinte-1..4`, `data-etape`) : bannière du haut, pastille de l'en-tête, carré de l'accueil. Elle dit où l'on est.
- **Équivalences : une matière à la fois.** Les 115 cours faisaient une page de 9 500 px. On choisit INF, MTH ou une autre matière, ou on
  cherche ; la liste défile dans son cadre. Une université tient sur une ligne, avec son meilleur cours ; le reste s'ouvre à la demande.
  Les cases pour chercher plusieurs cours ensemble n'apparaissent que si on les demande.
  Les universités se tournent par pages de cinq (`commun/pages.ts`), comme les cours sur téléphone, par huit : la page garde la même
  hauteur. Avant, « Voir les 34 autres universités » l'allongeait d'un coup. Plusieurs cours ensemble : une ligne par université, avec ce qui manque.
  Les équivalences faibles sont dans un bloc gris à part, avec une phrase : en lignes pareilles aux bonnes, on les mélangeait.
- **Les étapes ne se montrent pas sur l'accueil** : ses six carrés les expliquent déjà, sans être des liens. Seul « Commencer », puis
  « Reprendre », ouvre le parcours ; l'en-tête et la barre du téléphone montrent les étapes une fois commencé (`GuideService.entame`).
- **Rien n'avance tout seul au profil ni à l'université** : après la concentration ou le choix d'une université, on reste, et « Suivant »
  mène à la suite.
- **Les étapes de l'en-tête sont une ligne de pastilles reliées**, le titre dessous : cochée quand c'est fait, cerclée là où l'on est.
  Les étapes sont au milieu de l'en-tête, et « Visite » n'est plus qu'une icône : son apparition ne les décale pas.
- **Le menu du profil s'ouvre d'un bloc**, en fondu : le changement de taille et l'arrivée en cascade de ses lignes le faisaient vibrer. Il
  garde l'essentiel ; le programme et les animations se changent dans « Mes informations ». Le rond prend une des quatre couleurs de Poly.
- **Chaque étape s'ouvre quand celle d'avant est finie** (`GuideService.fermees`) : un cadenas dit ce qu'elle attend, et un lien direct mène à
  l'étape à finir. Avant, les six s'ouvraient, vides, avec le même bouton « Compléter mon profil ». Revenir en arrière reste possible.
- **Le programme se choisit seulement à l'étape Profil** ; « Mes informations » le montre sans le changer.
- **Le favicon va du magma au ciel** (rouge, orange, vert, bleu), l'ordre des couleurs de Poly selon l'utilisateur, avec un avion en papier.
- **L'accueil est la scène du logo** : le champ rouge, une bande orange, une verte, puis le ciel. La ligne souligne le titre, traverse les bandes
  et se divise vers les pays, en blanc ; sur téléphone, elle longe la marge ; l'avion en papier suit la plus large, ou celle qu'on vise. Avant, le plan était posé sur un fond gris, sans titre.
- **Le logo n'a pas de cadre dans le site** (`commun/logo.ts`) : le carré arrondi faisait application mobile. Une demi-planète en coupe est
  posée sur le bord de l'en-tête, et l'avion en part. Une version où tout le bas de l'en-tête devenait la planète a été essayée, puis retirée.
  Cliqué cinq fois de suite, il part en échange (`mouvement/envol.ts`) : quatre
  timbres (départ, arrivée dans le pays choisi, cours, crédits), puis des toques. Il se charge seulement à ce moment-là.
- **Le logo** est dans l'en-tête et le bas de page ; sur tablette et téléphone, il remplace le nom quand les étapes sont là.
- **Le mouvement a une signature, « L'envol »**, décrite dans [`mouvement.md`](mouvement.md) : une ligne se trace, ses stations s'allument, rien ne
  saute. La grille du profil se remplissait d'un coup, parce que la vide et la pleine partageaient les mêmes éléments sans rien animer.
- **Sans compte, chaque université choisie est gardée**, trois au plus (`ParcoursService.universitesChoisies`). Avant, une deuxième remplaçait la
  première tant qu'aucun cours n'y était retenu.
- **Un bas de page**, que le site n'avait pas : équivalences, comparateur, ses données, trois pages officielles de Poly, et la mention
  « projet étudiant, sans lien officiel », retirée de l'accueil puisqu'elle est maintenant partout.
- **Dans le contenu, noir sur blanc, et quatre couleurs qui ont chacune un sens** : rouge, l'action de l'écran et l'échange ; bleu, un lien ; vert, c'est bon ;
  orange, à vérifier. Elles sont relevées sur polymtl.ca, puis foncées ou éclaircies pour rester lisibles dans les deux thèmes.
- **Archivo**, libre, resserrée et grasse pour les titres. Écarté : Giorgio Sans, celle de Poly, qui n'est pas libre.
- **Le train ne roule plus entre deux étapes** : il retenait la page près de trois secondes. « Mon trajet » reste dans le menu du profil.
  `VOYAGE_ENTRE_ETAPES` (`voyage/voyage.ts`) le remet. Un écran se fond maintenant dans le suivant.
- **Le fil d'Ariane ne reste que pour passer d'une université à l'autre** : l'en-tête disait déjà le reste. « Visite » est dans l'en-tête.
- **Les préalables de la grille sont pâles** ; viser un cours montre les siens.
- **Un seul effet suit le curseur** : l'aimant du grand bouton de l'accueil (`mouvement/aimant.ts`). Ailleurs, un bouton reste en place.
- **La grille pose deux questions, l'une après l'autre** : « Qu'as-tu déjà complété ? », puis « Que feras-tu en échange ? ». Les deux onglets
  portent leur total et la couleur de la station qu'ils remplissent. Avant, le choix du mode et les totaux étaient deux blocs, et rien ne disait
  qu'il fallait changer de mode.
- **Un cours complété coche ses préalables** (`completer`), et les corequis des trimestres passés : s'il est fait, ils le sont. Remplace le
  refus du 14 décembre 2026. Seuls des crédits qui manquent refusent encore.
- **Au repos, la grille ne montre que les lignes de l'échange.** Viser un cours trace tout le chemin de ses préalables et pâlit le reste.
  Toutes les lignes à la fois ne se lisaient pas.
- **Pas de message à chaque clic dans la grille** : elle montre déjà le changement. « Annuler », dans la barre du bas, et Ctrl+Z remontent jusqu'à
  50 gestes (`grille/gestes.ts`) ; le message ne laissait que trois secondes.
- **Une case au choix entre cinq cours ou moins les nomme**, au lieu de se cocher sans dire lequel. Les listes sont celles de 2026-2027 : Poly y a
  remplacé GBM1610 par GBM1611.
- **Les trois choix d'université sont trois places toujours visibles** (`universite/mes-choix.ts`). Une quatrième université remplace l'un d'eux, ou
  se regarde sans entrer dans la demande ; avant, elle s'ajoutait sans qu'on sache ce qu'elle devenait. La comparaison en prend cinq.
- **Retenir un cours ne change plus d'écran.** Le bouton du bas nomme la suite. L'étape montre toute la grille en petit : fait, en échange, au retour.
- **Barre du bas : à gauche, partir ; à droite, avancer.** Le compte est collé au bouton qu'il explique.
- **Bilan : un choix ouvert, les autres repliés** ; à l'impression, tous s'ouvrent.
- **« Équivalences » et « Mon trajet »** sont dans l'en-tête de l'accueil ; pendant le parcours, la place va aux étapes et ils sont en tête du
  menu du profil. Essayé dans l'en-tête à chaque étape : il n'y avait plus la place du nom du site.
- **Les trois choix se montrent partout de la même façon** : les mêmes cartes à Université (gérer), Correspondance et Bilan (passer de l'une à
  l'autre), et au Dossier. La carte où l'on est est noire, et la seule qui bouge. Le profil et la grille valent pour les trois : rien n'y paraît.
- **Aucune liste ne se déplie d'un coup** : universités, cours libres et recommandations se tournent par pages, avec les flèches au-dessus.
- **« Relations entre les cours »** montre toutes les lignes de la grille, si on le demande ; le choix est gardé.
- **Retirés** : les autres effets qui suivent le curseur, les lueurs du fond, les rebonds, les points de la liste des universités.
- **La liste des cours montre l'avis du cours retenu.** Elle montrait le meilleur possible, à côté de « Retenu ».

## 25 décembre 2026 : un moteur d'appariement, mesuré

Le code est dans `pipeline/appariement/`, les nombres dans [`data/appariement/BANC.md`](../data/appariement/BANC.md), refaits par
`npm run banc`.

- **Le défaut.** Le % compte les notions qui dépassent un seuil. Il prend le silence d'une description pour une absence, compte une notion
  courante autant qu'une notion rare, et ne regarde ni le sujet du cours, ni les autres cours qui conviendraient mieux. Sur les 14 560
  paires lues par des juges, il met une bonne paire en premier dans 78 % des recherches.
- **Le choix.** Huit signaux (notions par le sens et par les mots, sujet, titre, BM25, et trois comparaisons avec les autres cours) dans une
  régression logistique. Elle donne la chance que des juges voient une équivalence. Dans des universités qu'elle n'a jamais vues, elle
  met une bonne paire en premier dans 92 % des recherches ; la précision moyenne passe de 0,50 à 0,78.
- **Elle ne décide de rien.** Une paire n'est publiée qu'une fois lue, et l'avis le plus sévère reste. Le moteur range seulement les
  cours de même avis d'une même université, à la place du %, et choisit lequel montrer quand elle n'a que des équivalences faibles. Le %
  ne change pas : le critère v2 reste gelé.
- **Pas d'ordre du moteur entre les universités** (choix de l'utilisateur). Pour un même cours de Poly et l'avis « moyenne », l'ordre suit
  l'autre juge dans 86 % des cas contre 69 % à l'intérieur d'une université, mais 70 % contre 66 % entre deux universités. Les universités
  gardent donc l'ordre du %, avec tous les filtres. Un cours faible en français n'est remplacé que par un autre en français : sinon,
  l'université disparaîtrait du filtre « en français ».
- **Une lecture directe passe devant le moteur.** Dans 10 des 66 cas où le premier cours d'une université changeait, les raisons des juges
  laissaient croire que le nouveau couvrait moins. Aucun réglage ne sépare ces cas des bons : un écart minimum ou plus de poids aux notions
  en annule aussi de bons. Les textes complets des deux cours ont donc été lus côte à côte
  ([`comparaisons.json`](../data/appariement/comparaisons.json)) : 7 reviennent au cours d'avant, 3 donnent raison au moteur. La comparaison
  ne vaut plus dès qu'un texte change, et ne passe jamais devant l'avis des juges.
- **Ce qui se vérifie à part.** Crédits, niveau, langue, préalables et laboratoires ne changent pas la probabilité, et une bonne
  ressemblance ne les rachète pas. Ce qui n'est pas publié est dit manquant. Hors de l'ECTS et de la règle publiée par trois universités
  de Corée, les crédits sont « non comparables ».
- **Le site montre les notions trouvées, plus le %** (choix de l'utilisateur). Fermé, un cours a une bande de points, un par notion, les
  trouvées d'abord, celles à vérifier à la fin ; ouvert, les points deviennent une ligne avec leurs noms. Le % range encore les universités, sans s'afficher.
  - **Un point vide dit « à vérifier », jamais « absente »** : sur 142 notions ainsi marquées dans de bonnes paires étiquetées, 44 % étaient
    au moins en partie dans la description.
  - **La phrase des juges passe devant le calcul**, dans les deux sens. Sans cette règle, les points contredisaient la phrase affichée dans
    228 correspondances sur 1 636.
  - **« Moins sûr »** quand les juges disent « élevée » ou « moyenne » et que le calcul donne moins d'une chance sur deux, ou que la
    description est trop courte. Le deuxième juge confirme le premier dans 94 % des cas quand le calcul est d'accord, 72 % sinon. C'est 644 des
    1 662 équivalences publiées. L'avis, lui, ne change pas.
  - **Comparé par le titre seulement** : aucun point. Ces nombres ont été mesurés à part, `npm run banc` ne les refait pas.
- **Trois états pour une notion** : écrite, évoquée, non mentionnée. « Non mentionnée » ne veut pas dire « absente du cours ».
- **Des seuils tirés des paires**, jamais choisis à l'œil : « forte » commence où le moteur se trompe aussi peu qu'un juge face à l'autre.
- **Vérifié hors des paires qui l'ont instruit** : 130 paires jamais lues, relues sans voir la probabilité. Les 59 plus probables
  étaient annoncées bonnes à 68 % : 69 % le sont.
- **Essayés et écartés, faute de gain mesurable** : multilingual-e5-small, gte-multilingual-base et bge-m3 (vecteurs), ms-marco-MiniLM,
  mmarco-mMiniLMv2 et bge-reranker-base (relecture par paires). Le meilleur, bge-m3, ajoute 0,005 d'AUC, un gain qui n'exclut pas zéro,
  à 0,3 s par texte. Écartés sans essai : une base de vecteurs (les ressemblances des 705 558 paires se calculent en 6 s) et un grand modèle
  de langue appelé pour chaque paire.
- **Laissé tel quel** : le partage des cours entre plusieurs cours de Poly (« Équivalences »). Mesuré sur 66 444 cas, il ne perd jamais un
  cours, et perd une équivalence élevée dans 0,2 % d'entre eux.
- **Limites.** Les juges sont des IA : aucune décision de Poly n'est connue. Leurs paires ont été choisies avec l'ancienne méthode. Les
  notions étiquetées et la lecture à l'aveugle viennent d'une seule IA, qui a aussi écrit le moteur.
- **`npm run donnees` passe de 154 à 25 s environ** : chaque notion n'est comparée qu'une fois à chaque passage, par le produit de matrices
  d'ONNX Runtime, déjà installé. Les fichiers sont restés identiques avant l'ajout du moteur.

## 25 décembre 2026 : un dossier complet par choix, l'un après l'autre

- **Le dossier d'un choix se finit avant d'ouvrir le suivant** : les sept pièces du 1er choix, puis celles du 2e, puis celles du 3e. Un dossier
  qui attend montre un cadenas et « Après le 1er choix ». Les pièces communes (relevé, CV, photo…) ne se redonnent pas.
- **Chaque dossier est jugé de la même façon, ouvert ou non.** Le contrat d'un dossier fermé était relu sans ses cours : il redevenait
  « à vérifier », et le site renvoyait d'un contrat à l'autre sans fin.
- **Le trajet finit par trois branches**, une par dossier. Le train passe de l'une à l'autre quand un dossier est complet.
- **La fin se voit.** Quand le dernier dossier est complet, la page le dit, puis l'accueil s'ouvre après 2,6 s : « C'est fini, ton dossier est
  prêt », une station par université, le ZIP et la date du dépôt. Changer d'avis sur le dernier fichier annule ce départ. L'accueil reste sur
  cette fin tant que rien n'est déposé ni changé.
- **Une nouvelle demande part de l'écran de fin.** Sans compte, le navigateur n'en garde qu'une : une fenêtre le dit, et laisse
  garder le profil, les cours faits et les pièces communes (seuls les universités, leurs cours et leurs contrats partent). Avec un
  compte, la nouvelle s'ajoute dans « Mes demandes », et chaque demande a ses propres contrats signés, même pour la même université.
- **Plusieurs cours à la fois dans « Équivalences »**, à la demande de l'utilisateur, pour choisir avant de commencer. Les cours
  cochés sont dans l'adresse (`?avec=A,B`) ; les universités qui en couvrent le plus viennent d'abord. Un même cours d'accueil ne
  compte que pour un seul cours de Poly : sinon « 3 sur 3 » serait faux.
- **« Commencer avec ces cours »** les met « À faire en échange » dans la grille, sans les recocher ; sans profil, l'étape Profil d'abord. Un
  cours hors de la grille prend la première case libre qui l'accepte, et l'orientation personnalisée seulement si rien d'autre ne va. Un
  cours déjà fait le reste. Le message dit ce qui n'a pas trouvé de place, et tout s'annule.
- **Les animations jouent dès l'arrivée**, à la demande de l'utilisateur, même sur un appareil qui les coupe. Le site le dit une fois, avec un
  bouton pour les couper ; le menu du profil propose Toujours, Jamais ou Comme mon appareil. Cette décision remplace celle du même jour.
- **Le globe tourne sans arrêt.** Il s'arrête sous la main, pour un pays ou une fiche à découvrir, puis repart. L'université choisie montre sa
  ligne cinq secondes ; avant, sa fiche ouverte d'office retenait le globe pour toujours.
- **Le côté du bilan défile avec la page** : il n'a plus sa propre barre de défilement.

## 25 décembre 2026 : après l'essai du site

- **Un voyage entre deux étapes.** Trois maquettes comparées : A, le réseau ; B, la ligne sous l'en-tête ; C, le voyage. C est choisie, à
  vitesse moyenne et vue d'un peu plus loin. Quand une étape est finie, un train roule jusqu'à la suivante sur le plan du trajet, un étage
  par choix, puis la page s'ouvre dessous (2,9 s). Un clic, Échap, Entrée ou Espace le passe.
- **Seulement en avançant d'un arrêt** : ni pour un lien de l'en-tête, ni pour « Retour », ni pour « Revenir au dossier ». Sans animations,
  la page change tout de suite. « Mon trajet » montre le même plan en entier, avec un lien vers chaque étape atteinte.
- **Les animations se règlent dans le site.** Un ordinateur Windows sans « effets d'animation » les coupait toutes, sans que rien ne le
  dise. Le site le dit une fois et propose de les activer ; le choix se change dans le menu du profil. Sans choix, l'appareil décide.
- **Douze crédits par choix, avant le dossier.** L'alerte arrivait au dossier, sans moyen d'ajouter un cours. Les cours d'une université
  disent maintenant ce qui manque, et le dossier d'un choix incomplet ne montre que « Ajouter un cours ».
- **Corriger ne fait pas refaire le chemin** : venu du bilan ou du dossier, « Suivant » y retourne, à la même pièce.
- **Le bilan montre tous les choix**, et la copie aussi. Il ne montrait que le dernier.
- **Un contrat par choix, sur une ligne.** Le contrat de l'université suivante s'ouvrait tout seul et semblait vider la page : il s'ouvre
  maintenant au clic. « Garder quand même » ne change jamais d'écran.
- **La barre de lecture dit le vrai** : page lue, signature cherchée, texte reconnu. Elle reste au moins 0,9 s à l'écran.
- **Cours libre, cours au choix et projet se cochent comme les autres** ; seule la concentration ouvre une liste. En échange, un cours au
  choix ou un projet doit être nommé, car il se compare ; un cours libre se choisit avec les cours de l'université.
- **Les cours libres se filtrent par sujet**, tiré du département publié, et se trient.
- **Le menu de tri des universités est retiré** : il ne changeait que l'ordre d'une liste déjà classée. Chaque université montre un point
  par cours à faire, plein s'il y a un équivalent.
- **« Voir où il y a un équivalent » est provisoire** : à enlever quand les cours de toutes les universités seront dans la base.
- **Crédits non publiés** : l'API de TUM donne `null` pour IN2117. La case du contrat reste facultative, et le site dit pourquoi.

## 24 décembre 2026 : le parcours guidé et le menu du profil

- **Chaque étape finie ouvre la suivante** : profil, grille, université, un cours après l'autre, puis le 2e et le 3e choix, le bilan et
  le dossier. « Retour » et « Suivant » restent en bas, et « Enregistrer et quitter » ramène à l'accueil, où « Reprendre » rouvre la
  dernière étape.
- **Le 2e choix vient après les cours du 1er** : Poly demande un contrat par université choisie. « Passer au bilan » permet de s'arrêter avant trois.
- **Avancer tout seul ne surprend pas** : seulement après un choix qui termine l'étape, jamais en changeant un cours déjà retenu, et
  un message « Annuler » suit chaque choix. Au clavier, le profil attend « Suivant », car les flèches changent la réponse.
- **Le rond du profil ouvre un menu** : l'identité, les études, les réglages et la connexion. La page « Mes informations » a les mêmes
  coordonnées que le contrat : on ne les écrit qu'une fois.
- **Tout ce qui s'ouvre par-dessus la page a la couleur du thème** : infobulles, messages, listes, aides, étiquettes du globe. Les
  infobulles du navigateur sont remplacées, car leur couleur ne se change pas ; elles s'ouvrent aussi au clavier.
- **Moins de texte** : une phrase par idée. Restent les sources, les dates limites et ce que la loi demande sur les données.

## 24 décembre 2026 : le réseau vivant

L'utilisateur voulait un site plus beau et animé partout. L'identité « Réseau » reste : le mouvement vient d'elle.

- **Un seul vocabulaire** : une ligne se trace quand on avance, une station se pose quand on choisit, un écran arrive du côté d'où l'on vient.
  Écartés : les apparitions sans raison et les boucles décoratives.
- **Pas de bibliothèque d'animation** : le navigateur sait tout faire, et la première visite reste légère.
- **L'en-tête est la ligne du parcours** : elle se remplit d'une étape à l'autre, et la marque de l'étape ouverte y roule.
- **La visite se demande** : un bouton appelle trois fois, puis se tait. Rien ne s'ouvre tout seul par-dessus la page.
- **Choisir une université montre son trajet** : la ligne part de Montréal pendant 1,5 s avant d'ouvrir ses cours ; aucune attente en mouvement réduit.
  Ce que la personne fait pendant ce temps passe avant : on ne la ramène jamais d'un écran où elle est allée.

## 24 décembre 2026 : les comptes et le suivi des demandes

Un étudiant prépare souvent plus d'une demande, sur plus d'un appareil. Un compte les garde ; sans compte, le site marche comme avant.
- **Firebase, formule gratuite** : le site reste statique, et Google tient la connexion et la base. Écartés : MongoDB (il faut un serveur),
  Supabase (la base gratuite s'arrête après 7 jours sans visite).
- **Les fichiers ne vont jamais dans le compte** (relevé, CV, photo…) : ils restent dans le navigateur.
- **Une demande = un dépôt à Poly** : un trimestre et jusqu'à trois universités en ordre, comme le formulaire de MoveON.
- **Le site ne lit pas MoveON** : l'étudiant note lui-même qu'il a déposé, reçu une place ou fait approuver son contrat. Tout s'annule.
- **La demande ouverte est le plan des six étapes** : rien d'autre n'a changé dans ces étapes. Les cours déjà faits et les coordonnées
  servent à toutes les demandes.
- **Le navigateur garde une copie** : le site s'ouvre sans attendre la base, et un changement fait hors ligne part plus tard. Entre deux
  appareils, le dernier changement d'une demande gagne.
- **Un compte par courriel n'envoie rien avant d'avoir confirmé son adresse** : on ne peut pas ouvrir un compte au nom d'un autre.
- **Les règles de `firestore.rules` sont la seule protection de la base** : chacun chez soi, champs et tailles limités, dix demandes.
  Elles ont leurs tests, avec l'émulateur de Firebase (`npm run regles`) ; GitHub ne les lance pas encore.
- **Les demandes sont à Montréal, la connexion est traitée aux États-Unis** : Google n'offre pas d'autre lieu pour elle. La page « Ce qui
  est gardé » le dit.
- **Firebase (57 ko compressés) ne se télécharge que sur la page de connexion, ou pour quelqu'un qui est connecté.**

## 23 décembre 2026 : le dossier d'échange

L'étudiant recopiait son plan à la main dans le contrat d'études. L'étape « Dossier » l'écrit pour lui.
- **Le vrai formulaire de Poly** (ECP.02F), avec les réponses par-dessus, et non un document qui lui ressemble.
- **La liste des pièces**, avec le contrat ouvert à côté. Gardé pour plus tard : un parcours guidé, une question à la fois.
- **Tout se fait dans le navigateur** : les coordonnées n'en sortent pas. La bibliothèque PDF (164 ko compressés) n'est lue
  qu'au téléchargement.
- **L'unité de mesure du contrat vient du pays d'accueil** (ECTS ou crédit) : l'étudiant ne la choisit pas, donc le site ne la demande plus.
- **Ce que le site ne sait pas reste vide** : crédits non publiés, sigle du programme pour « ING500x », nature d'un cours libre.
- **Le lien de partage** porte le plan, jamais les coordonnées ni les cours déjà faits.
- Le contrat prend le titre anglais publié par l'université, et le titre complet de Poly quand la grille l'abrège.

- **L'étudiant ajoute ses fichiers** (contrat signé, page 2 du guide, relevé, CV, lettre, preuve de langue, photo) ; ils restent
  dans son navigateur (IndexedDB). Quand tout est prêt, le site en fait un seul ZIP et montre la suite.
- **Chaque case a sa propre vérification, sans jamais bloquer** (24 décembre 2026) : le site reconnaît d'abord la nature du
  document, puis cherche ce que Poly demande. Un CV dans la case du relevé est refusé, et le site dit que c'est un CV.
  Le relevé se reconnaît à son tableau de cours avec des notes, le CV à ses sections, la lettre à ses salutations, le test
  de langue à au moins deux mentions officielles, et les trois formulaires de Poly à leur mise en page. « Vérifié » ne
  s'affiche que si au moins une chose est confirmée ; sinon l'étudiant garde le fichier lui-même (« Gardé par toi »).
  Ce que le site ne peut pas savoir : si le document est authentique, et si le texte est bon.
  - Signature (contrat, page 2 du guide, projet) : la page vierge est superposée au scan ou à la photo, et l'encre en trop est
    comptée dans chaque champ. Le site ne juge pas si c'est la bonne signature. Une photo très penchée n'est pas reconnue, et il
    le dit. Sur le contrat, il cherche aussi les sigles des cours du plan.
  - Relevé : le trimestre attendu suit la date du jour et la période de dépôt. Le bulletin de Poly, imprimé en PDF, est une image :
    le site lit donc le texte des images. Poly y met sous « Choix de cours » les cours qui n'ont pas encore de note. Une lettre mal
    lue sur une photo donne un avis, pas une alerte.
  - CV et lettre : le bon genre de document, le nom de l'étudiant, la langue si celle des cours est publiée, et pour la lettre
    l'université du premier choix.
  - Langue : les trois preuves que Poly accepte ; la note est comparée au texte de MoveOn seulement quand les deux se lisent sans
    ambiguïté.
  - Photo : un seul visage de face, format et taille. Aucune reconnaissance de personne.
- **Bibliothèques ajoutées** : `pdfjs-dist` (lire les PDF) et `fflate` (ZIP), chargées au premier usage. Le modèle de visage vient de
  pico (Nenad Markuš, licence MIT, dans `web/public/modeles/`). Écarté : un service de reconnaissance en ligne, qui aurait reçu
  les documents personnels.
- **Lecture des images** : `tesseract.js` et son modèle français (licences Apache 2.0 et MIT), servis par le site et copiés de
  `node_modules` par `web/copier-lecture.mjs`. Environ 2 Mo compressés, au premier scan seulement. Écarté : `scribe.js` (AGPL).
- **La preuve de langue s'affiche seulement si elle est demandée**, sans rien demander à l'étudiant. Poly la veut dès que les cours
  ne sont pas donnés en français ; la carte disparaît donc quand tous les cours retenus sont publiés comme donnés en français et que
  l'université n'exige rien. Une université qui n'en demande pas ne suffit pas : la règle de Poly reste (choix de l'utilisateur).
- **Signature faite à l'ordinateur** : les pages de Poly n'en parlent pas ; le site conseille de signer à la main et de scanner.

Sources : `data/preuves/contrat-etudes.md`.

## 23 décembre 2026 : tous les cours de KAIST

Un cours libre se prend « dans n'importe quel domaine », mais le site ne connaissait que l'informatique et le génie électrique.
KAIST publie toute son offre : elle est maintenant dans la base (2 240 cours) et, pour les 1 279 qu'un étudiant de bac en échange
peut suivre, sur le site. KAIST seulement, pour commencer : ailleurs, la liste reste celle des cours lus, et l'écran le dit.
- **Ordre** : les cours annoncés en anglais, puis les autres, puis ceux que la liste officielle n'a plus. En dernier, ceux du même
  sujet qu'un cours de la grille.
- **Même sujet, d'après le titre seulement** : cela range un cours en dernier, mais ne crée jamais une équivalence.
- Les titres restent en anglais, tels que publiés. Écarté : traduire 1 200 titres pour un écran où l'on cherche par mot ou par
  département.
- Écarté : copier les plans de cours, écrits par les professeurs.
- Ce fichier (23 ko une fois compressé) n'est lu qu'avec un cours libre dans l'échange.

Détail et règles : `data/offre/README.md`.

## 24 décembre 2026 : tous les cours des autres universités

Ce que KAIST avait déjà se fait partenaire par partenaire, dans l'ordre du guide : Corée, reste de l'Asie, Europe.
- **Un petit lecteur par université**, une seule commande et les mêmes contrôles pour toutes. La règle d'échange et sa phrase officielle sont
  dans le lecteur ; la commande refuse une phrase qui n'est pas dans sa page.
- **Le français s'ajoute à l'anglais** : une bonne partie de l'Europe enseigne en français.
- **Une année entière quand l'université ne dit pas le semestre** : le site écrit alors « Saison : Non disponible » au lieu d'en deviner une.
- Écarté : deviner la langue d'après le titre du cours, ou le cycle d'après un numéro sans règle publiée.
- Une université impossible à lire reste comme avant, avec les adresses essayées et la raison dans `data/offre/README.md`.

## 23 décembre 2026 : deuxième essai du site

### LOG8371E est LOG8371
Les grilles de 2023 et de 2024 écrivent « LOG8371E OU LOG8371 » : c'est le même cours, en anglais. Seul LOG8371 est publié, et
ces grilles passent de 123 à 120 crédits. Les transcriptions gardent les deux, comme le PDF. Un choix déjà fait suit LOG8371.

### Les cours libres
La case « Cours au choix (6 crédits) » d'une concentration accepte aussi, selon Poly, des « cours hors établissement » : elle peut
recevoir un ou deux cours libres, à prendre dans n'importe quel domaine à l'université d'accueil.
- En mode « À faire en échange », un clic coche la case. Dans l'autre mode, le panneau propose le cours libre en premier.
- Un cours libre n'existe qu'en échange : sorti de l'échange, sa case redevient vide. Il compte ses 3 crédits, mais ni l'étape
  Université ni la comparaison ne lui cherchent un équivalent.
- À l'étape Correspondance, il se choisit parmi tous les cours de l'université, sauf ceux qui ont une équivalence élevée ou moyenne
  avec un cours de la grille. Ceux d'équivalence faible restent, en dernier, avec le cours de la grille du même domaine.
- La case de 3 crédits (GBM1611, MEC1210, PHS1101 ou PHS4700) garde sa liste fermée : Poly n'y accepte rien d'autre.

### Des cours recommandés
« Recommandés ici » remplace « À envisager aussi ». Il part des cours de l'université : ceux qui ont une équivalence élevée ou
moyenne avec un cours de Poly encore à faire, dans la grille ou pour une case vide. Retenir un cours au choix lui donne sa case. Une
orientation pas encore commencée n'est jamais choisie à la place de l'étudiant.

### Sous 12 crédits, des cases à remplir
Dans Correspondance, une case « Choisir un autre cours » par tranche de 3 crédits qui manque mène à la grille, déjà en mode
« À faire en échange ».

## 23 décembre 2026 : après l'essai du site

L'utilisateur a essayé le site en local, écran par écran. Ces choix viennent de ses remarques et remplacent, quand ils les
contredisent, ceux des sections plus bas.

### Le profil dessine la grille
À gauche les choix, à droite la grille qui se dessine avec eux. Le bouton « Voir ma grille » suit le dernier choix, sous le
curseur. Les concentrations « Orientations thématiques », « Axes de spécialité » et « Orientations de spécialité » ne sont plus
proposées ; leurs données restent publiées.

### La grille tient sur un écran
- Les mesures du plan suivent la place disponible : tout se voit sans défiler dès 1280 px de large et 690 px de haut, panneau
  ouvert compris. Les avertissements « À vérifier » s'ouvrent depuis la barre du bas, au lieu d'allonger la page.
- **Les lignes ne touchent aucun texte.** Une rangée n'a que la hauteur de son texte ; tout ce qui reste va aux espaces entre les
  rangées, où passent les lignes. Un test le vérifie sur une grille très chargée, à quatre tailles. L'avertissement et le cadenas
  se posent sur la station, parce qu'à droite du sigle ils débordaient sur les lignes.
- Écran bas : les titres passent sur une ligne pour garder cet espace. Le titre complet est au survol.
- **Un cours choisi prend la place de sa case**, au même endroit, avec un cadre et « Changer ». Rien d'autre ne bouge (testé sur
  les 28 grilles).
- **Recliquer un cours choisi le retire**, dans les deux modes ; « Annuler » le remet. « Changer » ouvre ses cours pour le
  remplacer, ou pour dire qu'il est déjà complété.
- Le stage d'été se met au bas de l'hiver qui le précède, au lieu de prendre une colonne.
- Les grilles de 2022 à 2024 ne disent pas dans quel trimestre va chaque case. Elles suivent la répartition que Poly publie en
  2025 et 2026 pour les mêmes crédits.
- Avant 2025, le PDF d'une concentration n'en montre qu'une partie et renvoie à la filière classique : les deux PDF sont liés.
- Le titre d'un trimestre coche tous ses cours.
- Une case « Cours au choix » ne propose plus les cours de la concentration.

### Pas d'université avant 12 crédits en échange
C'est le minimum que Poly demande. L'étape reste visible, avec un cadenas ; elle dit combien il manque. La page Équivalences
reste ouverte à tous, mais n'y laisse pas choisir une université.

### Un globe dessiné sur un canevas
Le globe en SVG ne suivait pas : les nombres bougeaient avant les pays. Il est dessiné sur un `canvas`, tout dans la même image.
- Les universités sont regroupées sur la sphère, et non à l'écran : tourner ne change plus les groupes, seul le zoom les sépare.
- De près, le nom remplace le point quand il y a la place. Un nom ne cache jamais un repère ni un autre nom.
- De près, un traceur maison (`contours.ts`) remplace d3 et saute ce qui est hors de l'écran ; un test vérifie qu'il place chaque
  point au même endroit que d3.

### Une équivalence faible est une équivalence
« Aucun équivalent » n'existe plus : les cours faibles sont dans la liste des équivalences, et ce qui était « Le plus proche, pas
un équivalent » s'appelle « Équivalence très faible ». Le nom change, pas l'avis des juges : les nombres affichés pour une
université ne comptent toujours que les équivalences élevées et moyennes, sinon elles auraient toutes le même score.

### Sans description, le titre seul
Quand une des deux descriptions n'est pas publiée, les titres ont été lus un à un (`data/mvp/titres-semblables.json`). Les cours du
même sujet sont donnés comme « Équivalence faible », jamais plus : 980 paires. Le site n'affiche alors ni notions ni pourcentage,
et écrit « Description non disponible ». Sept cours de Poly de 2022 à 2024 que la page du programme ne décrit plus reprennent les
paires du cours décrit de même titre, ramenées à « faible ».

### Les cours de cycles supérieurs d'Asie sortent du site
Un étudiant de bac n'y a pas droit : 1 230 cours retirés. L'Europe garde les siens (choix de l'utilisateur). INF8801A y perd son
seul équivalent : 95 cours de Poly sur 115 en ont un, élevé ou moyen.

### Les descriptions en coréen, en chinois et en allemand, traduites
Comme celles en français, elles sont traduites pour le calcul et comparées. Les 38 bonnes équivalences nouvelles ont eu un second
juge : 34 confirmées, 4 ramenées à « faible ». Les traductions des fiches de POSTECH restent hors de git, comme les fiches.

### Moins de textes, moins d'écrans
- Ne sont plus affichés : « Avis d'une IA », les dates de consultation (gardées dans les données), « Retenir les 2 meilleurs », la
  liste des cours non comparés. La méthode, elle, reste expliquée dans l'aide « Comment ces cours sont-ils choisis ? ».
- La page des cours au choix faisables à une université est retirée avec son code (voir le commit `aeb1f03`).
- Un cours se retire de l'échange avec une croix, dans Correspondance.
- Le Bilan ne compte que les cours retenus.
- Les pays, les cours et les universités se cherchent en écrivant (`commun/combo.ts`).
- Le lien MoveOn des données ouvrait une page « 0 » : le site mène au répertoire public.
- La notification est petite, en haut à droite, pendant 3 secondes.

### Laissé pour plus tard
Les cours des autres départements (physique, mécanique…) : PHS1101 n'a donc presque rien dans la plupart des universités.

## 23 décembre 2026 : l'Europe et les liens entre les cours

### Une réponse dans chaque université, sans faux équivalent
Demande : un équivalent pour chaque cours de Poly dans chaque université. Certaines n'enseignent pas le sujet : écrire
« équivalent » serait inventer une donnée. Chaque case (un des 107 cours comparés × une des 76 universités comparées, soit 8 132)
montre donc un équivalent, ou un cours faible, ou « Le plus proche, pas un équivalent » avec ce qui lui manque.

- **Le seuil de lecture de 0,50 était trop sévère** : il cachait « Operating systems » à EURECOM (INF2610), « Computer graphics » à
  Turin (INF2705) ou « Database Design » à Comillas (INF3710). Les juges ont lu 7 654 paires de plus, choisies par
  ressemblance, sans minimum, et par titre évocateur. Aucun des 280 témoins n'a été jugé équivalent.
- **Résultat.** Le second juge a refusé 129 des 347 cours retenus par le premier.

  | Cases | Équivalent | Cours faible | Le plus proche |
  | --- | --- | --- | --- |
  | 29 cours des grilles | 697 (609 avant) | 736 | 771 |
  | 78 cours au choix | 641 (533 avant) | 2 012 | 3 275 |

- **Le plus proche** est le cours dont la description entière ressemble le plus à celle de Poly. Il n'est montré que si les juges
  l'ont lu (`pipeline/mvp/partenaires/plusProche.ts`). Son bouton « Retenir » n'est pas mis en avant.
- **Le parcours ne télécharge que les cours de grille.** Les paires des cours au choix sont dans
  `correspondances-choix/<universite>.json`, que seule la base lit : sans cela, le fichier d'une université aurait doublé.

### Un avis ne se perd plus en silence
Cinq paires jugées avaient disparu du site : la description du cours avait été nettoyée après la lecture, et l'empreinte ne
correspondait plus. Elles ont été relues, et un test échoue maintenant si cela se reproduit.

### Partir d'un cours de Poly, pas d'une université
La page « Équivalences » répond à une question que le parcours en cinq étapes ne posait pas : où ce cours a-t-il un
équivalent ? Elle ne crée aucun nouvel avis : elle range autrement les paires déjà relues.

- **Une base SQL** (`npm run base`, SQLite) relie les cours, les universités et les avis. Elle sert à préparer les fichiers et
  à poser des questions à la main ; le site reste statique et ne la télécharge pas. Un test vérifie que les fichiers publiés
  disent la même chose qu'elle.
- **49 cours d'orientation** de Poly entrent dans la comparaison : ceux que la page officielle des cours décrit.

### L'Europe, en anglais ou en français
Les étudiants de Poly parlent français : les cours donnés en français comptent, contrairement à l'Asie. Une description
écrite seulement dans une autre langue n'est pas comparée. La preuve de langue et ce qui n'a pas pu être lu sont dans
`data/preuves/langue-europe.md`.

### Les descriptions en français, en portugais ou en espagnol, traduites pour le calcul
Le modèle du critère gelé ne lit que l'anglais : 770 fiches (Télécom Paris, École polytechnique, INSA Toulouse, Compiègne,
Lisbonne, Madrid…) étaient listées sans être comparées. Une IA les a traduites en anglais, et la traduction est versionnée dans
`data/mvp/traductions-descriptions.json`.

- Elle ne sert qu'au **calcul des notions**. Les juges lisent le texte publié, et le lien mène à la page officielle.
- Le site l'écrit sur la paire : « La description n'est pas publiée en anglais : une IA l'a traduite ».
- Une empreinte du texte publié accompagne chaque traduction : si la page change, le cours n'est plus comparé avec
  l'ancien texte (testé).
- La traduction n'a pas été relue par une personne. Un script vérifie seulement qu'aucune fiche ne manque et que les longueurs
  se ressemblent.

### Des listes sans description
Télécom SudParis, Valence et trois écoles de l'UPC publient leurs cours sans description lisible. Ils sont listés, et la fiche
dit pourquoi aucun n'est comparé, au lieu de « 0 équivalent ». Les autres partenaires d'Europe non lus ont chacun leur raison dans
`data/mvp/universites-non-lues.json` : catalogue fermé aux robots, site en panne ou école sans rapport avec le logiciel.

### Comparer des universités, copier son plan
- La page « Comparer » met jusqu'à trois universités côte à côte : tes cours, les places, le GPA, les tests. Tout est dans
  l'adresse, donc la page se partage et le bouton Retour défait un ajout. Aucune note globale : ce serait inventer un classement.
- Le Bilan se copie en texte simple, avec les liens, pour le coller dans un courriel ou une demande.

### Aller plus loin que le logiciel
Les cours d'orientation de Poly touchent la gestion, l'énergie et le transport, que les catalogues d'informatique ignorent. Les
lecteurs de LUT, NTNU et Vilnius ont été élargis à ces domaines, puis 22 cours ont été cherchés un à un à KTH, Luleå, TUM et
Eindhoven : 93 cours de Poly sur 107 ont un équivalent, contre 76 avant (96 après la relecture des cours au choix).

### Dire quand une autre université couvre mieux tes cours
L'étape Correspondance écrit « 1 sur 5 ici, 5 sur 5 à … » et mène à la comparaison des deux. Le compte ne regarde que les cours
cochés « À faire en échange » ; à égalité, l'université qui a le plus d'équivalents pour toute la grille passe devant.

### Des filtres dans l'adresse
Le pays, la langue et le tri restent dans l'adresse des pages Équivalences et Université : le bouton Retour et un lien partagé
les retrouvent. Changer un filtre n'ajoute pas d'étape au bouton Retour.

### L'accueil ne télécharge plus les 136 fiches
Il ne montre que trois nombres, lus dans `apercu.json` (71 octets compressés au lieu de 23 ko). Les fiches et la couverture se
chargent au premier écran qui montre des universités.

### Un cours publié sans code
L'INSA Toulouse ne donne pas de code à ses cours. Le site écrit « Sans code » plutôt que la fin de l'adresse de la page, gardée
seulement comme identifiant.

### Moins de paires lues, aucune paire publiée sans lecture
(Cette règle de lecture est remplacée le même jour : voir « Une réponse dans chaque université ».)

- Une paire est lue si les deux descriptions entières se ressemblent à 0,50 ou plus, et si le calcul lui donne 25 % ou plus ou
  la place parmi les deux plus proches de l'université. Cette règle garde 441 des 491 équivalences trouvées avant, et divise
  la lecture par plus de deux. **Quelques équivalences peuvent donc manquer.**
- Une paire à 25 % ou plus que personne n'a lue n'est plus affichée : avant, elle portait la mention « non relu ».
- Les juges sont des modèles Claude Sonnet. Sur 90 paires déjà jugées, ils prennent la même décision « équivalent ou non »
  87 fois.

### Des fichiers et des écrans plus légers
- Les fichiers de correspondances ne répètent plus les notions de chaque paire (`shared/mvp/compact.ts`) : 4,2 Mo deviennent
  1,4 Mo, sans perte (un test refait l'aller-retour).
- Chaque écran ne se charge qu'à son ouverture : le premier téléchargement passe de 439 à 314 ko (116 à 86 ko compressés).
- `npm run donnees` garde les vecteurs sur le disque : une minute et demie, au lieu de 6 minutes pour bien moins de paires, avec les
  mêmes fichiers à la fin.
- Dans la comparaison de deux cours, les notions sont repliées : on voit d'abord l'avis, sa raison et le cours d'accueil.

### Les adresses courriel
Quelques descriptions donnent un courriel de service. La phrase entière est retirée, et un test le vérifie.

## 22 décembre 2026 : fiabilité et interface

### L'Asie, avec les cours donnés en anglais seulement
Vingt universités d'Asie s'ajoutent aux quatre de Corée du Sud, qui ne changent pas. Seuls les cours donnés en anglais
entrent, et le globe montre maintenant les 136 partenaires.

- **Deux sources.** Onze listes venaient du premier site (`npm run cours-repris`). Neuf catalogues officiels ont été lus le
  22 décembre (`npm run lire-asie`) : Singapour, Inde, Malaisie, Thaïlande et Vietnam.
- **La langue est prouvée** université par université dans `data/preuves/langue-asie.md`, avec les deux preuves moins sûres
  (CityU et SJTU) et ce qui n'a pas pu être lu : HCMUT, dont le site ne répond pas, et les descriptions de Tongji.
- **Les heures** ne sont reprises que si l'université les publie. Celles d'IIT Bombay se contredisent : écartées.
- **Les paires à relire.** Toutes celles à 25 % ou plus, et pour chaque cours de Poly les deux plus proches de chaque
  université, si les deux descriptions entières se ressemblent à 0,40 ou plus. Ce dernier seuil est nouveau : il aurait gardé
  181 des 183 équivalences trouvées avant, et les 2 autres étaient déjà hors de la règle.
- **Cours fermés.** Le règlement d'IIT Delhi ferme les cours 5000 et 6000 au bac : listés, pas comparés.
- **Résultat.** 1 865 cours de plus, dont 1 684 comparés ; 382 équivalences de plus (101 avant, 483 maintenant) ; 46 cours de
  Poly sur 58 en ont au moins une (31 avant). Des 237 paires de plus de 50 % en Asie hors Corée, 152 sont jugées
  équivalentes (64 %). Aucune ancienne paire n'a changé.

### Les cours des catalogues entrent dans la comparaison
Le site comparait les cours des listes de session (printemps et automne 2026 à POSTECH, SNU et Korea University). Les
catalogues en décrivent 361 de plus : ils sont ajoutés, et leurs paires relues à l'aveugle comme les autres.

- `npm run donnees` lit `data/catalogue/` ; rien n'est recopié dans `data/mvp/cours-hotes/`.
- Un cours du catalogue ne se donne pas forcément à chaque session. Le site le dit sur la paire et dans le bilan, et à avis
  égal, un cours vu dans les listes de 2026 passe devant.
- KAIST n'a pas cette mention : ses listes sont celles des départements, sans session.
- Neuf des 361 cours, aux cycles supérieurs de KAIST, sont fermés aux étudiants de bac : listés, pas comparés.
- SNU 4190.676 (réseaux de neurones) est publié avec la description du cours de langage naturel : listé, pas comparé. Un
  test échouera si SNU corrige sa page.
- Résultat : 29 équivalences de plus (70 avant, 99 maintenant), et 31 cours de Poly sur 58 en ont au moins une (28 avant).
  Aucune ancienne paire n'a changé.

### La description anglaise du guide quand la fiche est en coréen
26 cours donnés à POSTECH en 2026 n'étaient pas comparés, car leur fiche n'est qu'en coréen. Le guide officiel de 2026 les
décrit en anglais : c'est ce texte qui est comparé, et le lien mène au guide. Notre traduction d'un texte coréen ne sert
jamais au calcul.

- Le code, les crédits et le sujet ont été vérifiés un par un entre la fiche et le guide.
- Résultat : 2 équivalences de plus (MTH1008 et INF1600), 101 en tout. 15 cours restent en coréen seulement.

### Les heures par semaine viennent du catalogue quand la liste ne les donne pas
242 cours (151 à KAIST, 91 à POSTECH) affichaient « Non disponible » alors que le catalogue officiel publie leurs heures.
Elles sont reprises, avec un lien « Source des heures » et sa date. Des heures déjà connues ne sont jamais remplacées. Aucun
avis, pourcentage ni crédit n'a changé.

### Critère v2 à la place du v1
Le v1 donnait 90 % à une paire sans rapport, parce qu'une expression vague validait neuf notions presque synonymes. Le v2
exige une ressemblance de 0,70 au lieu de 0,55 quand deux notions d'un même cours se ressemblent autant. Écartés : un
plafond de notions par passage (perd 2 bonnes paires sur 5) et une marge par rapport au vocabulaire du cours (laisse la
paire à 80 %). Mesures et pertes : `data/criterion/v2/COMPARAISON.md`. Le v1 reste gelé dans `data/criterion/v1/`.

### L'avis de la relecture décide, pas le pourcentage
Le pourcentage cachait de bons cours : INF2705 (infographie) n'avait rien au-dessus de 50 %, alors que KAIST, POSTECH et
Seoul National University donnent un cours d'infographie. La règle « plus de 50 % d'abord, 25 à 50 % à part » est donc
remplacée :

- équivalence élevée ou moyenne : proposée en premier, quel que soit le pourcentage ;
- faible, ou pas encore relue : à part ; non équivalente : écartée, dans un bloc replié ;
- sous 25 %, une paire n'est publiée que si les juges lui trouvent une équivalence, même faible : l'étudiant voit que le
  cours existe, et pourquoi il ne suffit pas.

Pour chaque cours de Poly et chaque université, les juges lisent les deux cours les plus proches selon les notions et les
deux plus proches selon la description entière, et tous ceux à 25 % ou plus. Toute équivalence proposée a deux avis ; le
plus sévère est gardé (neuf équivalences « moyennes » sont devenues « faibles » au second avis). Écartés : baisser le
seuil de 50 %, qui ferait entrer surtout des paires fausses, et régler le critère sur ces avis, qui ne seraient alors plus
une mesure indépendante.

### Un cours sans description n'est pas « sans équivalent »
Neuf cours des grilles de 2022 à 2024 ne sont plus sur la page du programme. Sans description, ils ne sont comparés à
rien : le site affiche « non comparé » au lieu de laisser croire qu'on a cherché.

### Relecture à l'aveugle de chaque paire affichée
Les juges lisent les deux descriptions sans voir le pourcentage. L'avis s'affiche avec sa raison, et le site précise
qu'il vient d'une IA, pas de Poly. Une paire jugée non équivalente quitte les listes, mais reste visible dans un bloc
replié. Ces avis n'ont pas servi à régler le critère : ils donnent une mesure indépendante.

### Cours au choix : les listes officielles de 2026-2027
Chaque section vide des grilles est reliée à la liste que publie la page du programme. Les PDF des cohortes plus
anciennes en nomment parfois d'autres : la liste de 2026-2027 sert pour toutes, et son année est gardée avec elle pour
être affichée. Sur les 89 cours de ces listes, 82 sont comparés ; les 6 projets et SSH3402 ne le sont pas. L'orientation
« Technologies de l'information » n'y est pas : la page l'interdit aux étudiants de génie logiciel.

### Remplir les cases de la grille
Une case vide ouvre ses cours à côté de la grille, les mieux couverts à l'étranger d'abord. Le cours choisi devient un
cours comme les autres, et entre tout de suite dans l'échange ; un projet, jamais comparé, est seulement placé.
- Une case pleine refuse un cours de plus. Pas encore pleine, elle accepte un cours trop gros et le dit : INF8245AE vaut
  4 crédits et ne se combine à aucun autre sans dépasser.
- Une seule orientation à la fois. En changer retire ses cours, et le bouton dit combien.
- Sans liste publiée, la case montre les 89 cours connus et dit que Poly en accepte d'autres.
- Le site ne vérifie pas les règles fines d'une orientation (minimum par axe, par exemple).

### Remplir les cases depuis l'université
Dans Correspondance, un bouton annonce combien de cours au choix ont un équivalent à l'université choisie. Il ouvre une page
qui ne montre que ceux-là, rangés par case. « Ajouter » pose le cours dans la première case qui a de la place, le met en
échange et retient le cours d'accueil affiché ; « Annuler » défait les trois.
- Le nombre vient de `couverture.json`, déjà lu. Un test vérifie, pour les 82 universités, qu'il annonce exactement les
  équivalents publiés. Les comparaisons des cours au choix ne se téléchargent qu'à l'ouverture de la page.
- Les orientations les mieux couvertes sont en premier. L'orientation personnalisée, qui accepte tout, est en dernier.
- Un cours d'accueil n'est pas retenu deux fois tout seul : la page propose le suivant, ou dit pour quel cours il l'est déjà.
- L'ordre des cours ne dépend pas de ce qui est déjà retenu : une ligne ne bouge pas après un clic.

### Règles officielles de l'échange
- LOG3005 et SSH3501 ne peuvent pas être cochés en échange : le guide du Registrariat les exclut du contrat d'études.
- L'avertissement de charge suit Poly, « entre 12 et 15 crédits au baccalauréat ». Il remplace un seuil de 18 crédits
  qui n'avait pas de source.
- Les projets, les stages et les cours sans crédit ne sont pas comparés.

Textes et sources : `shared/mvp/regles.ts`.

### Direction visuelle « Réseau »
Trois maquettes ont été comparées avec de vraies données : Graphite abouti, Réseau, Embarquement. Réseau a été retenue :
un cours est une station, un préalable est une ligne, l'échange a sa propre ligne magenta.

### Tests sans la page enregistrée
La page du programme n'est pas versionnée, et trois fichiers de test la lisaient : ils auraient échoué partout ailleurs.
Ils lisent un extrait versionné ; quand la vraie page est là, un test vérifie que l'extrait en est la copie.

### Catalogues complets des quatre universités coréennes
Première étape d'une base de cours : tous les cours d'informatique et de génie électrique de KAIST, de Korea University,
de POSTECH et de SNU, un fichier par université (`data/catalogue/`), prêts pour MongoDB plus tard.

- Le site en tire les titres français des cours dont le titre publié est en coréen (KAIST, SNU). Le titre original reste
  dans les détails. Un titre anglais officiel n'est pas traduit à l'écran. Le calcul lit toujours les titres publiés.
- POSTECH : les guides officiels 2026, pas les fiches d'enseignants, dont le texte reste hors du dépôt.
- Maths : hors catalogue, sauf à SNU, dont le site affiche des titres coréens de maths.

Choix faits d'abord pour KAIST, puis appliqués aux trois autres :

- Tout est gardé, recherche et séminaires compris : l'ancien lecteur en retirait 12.
- Titres et descriptions en français et en anglais, texte original toujours à côté. KAIST n'a plus de version anglaise de
  sa page d'informatique. Quand l'université publie l'anglais, c'est lui qui est gardé.
- 16 catégories à nous. Écarté : les 8 domaines officiels de KAIST, qui ne couvrent que 59 des 154 cours d'informatique
  et utilisent les anciens codes.
- Traduction par une IA, enregistrée dans un fichier à part et liée au texte exact : si l'université change un
  texte, la traduction est à refaire. Écarté : un service de traduction payant.

### Catalogues des 20 autres universités d'Asie
Même format et mêmes 16 catégories que pour la Corée : 1 865 cours, un fichier par université (`data/catalogue/`).

- Seuls les cours donnés en anglais que le site a déjà lus y sont. Ce ne sont pas les catalogues complets.
- Le site ne change pas : ces titres sont déjà publiés en anglais, et un titre anglais officiel reste tel quel à l'écran.
- Traduits et classés par Claude Sonnet 5.6, pour ménager la limite d'utilisation. Chaque lot a passé un contrôle automatique
  (cours manquants, texte coupé, chiffres perdus, numéros de titre) ; un échantillon seulement a été relu en entier.
- 44 cours n'ont aucune catégorie : biologie, mécanique, gestion, survols, sujets libres. Ils ont été relus un par un.

## 15 décembre 2026 : données et écrans

- **Orientations 2022-2024** : grille Classique, plus une section par orientation. Les coquilles du PDF sont gardées
  (« ST01-LOG »).
- **Descriptions en coréen seulement** : exclues du calcul, car le modèle ne lit que l'anglais. Le site le dit.
  Depuis le 22 décembre, la description anglaise du guide officiel est prise quand elle existe.
- **Plans de cours de POSTECH** : hors de git, car certains nomment des personnes. Le dépôt garde l'adresse, la date et
  l'empreinte de chacun.
- **Cours à sujet variable** : comparés, avec la mention « le sujet de cette session peut différer ».
- **Déjà complété, avec un corequis seulement en échange** : avertissement, sans blocage.

## 14 décembre 2026 : le MVP

### Site statique plutôt qu'un serveur
Un serveur NestJS était prévu. GitHub Pages ne peut pas l'exécuter : le pipeline écrit donc des fichiers JSON, et le site
les lit. Le pourcentage est calculé à l'avance.

### Angular 21.2
Dernière version à support long compatible avec Node 22.19 ; Angular 22 demande une version plus récente. Routage par
ancre, pour qu'un rechargement marche sur GitHub Pages.

### Méthode des notions couvertes
Chaque cours de Poly a une liste d'environ 8 à 12 notions tirées de sa description officielle. Le pourcentage est la part
de ces notions que traite la description du cours d'accueil. Écarté : comparer sur le titre seul, qui ne permet pas de
vérifier le contenu.

- Plus de 50 % : affiché. De 25 à 50 % : affiché à part. Moins de 25 % : non affiché.
- Recommandations : les paires de plus de 50 % pour des cours de la grille qui ne sont pas cochés.

Ces deux règles sont remplacées depuis le 22 décembre : l'avis de la relecture décide.

### Grilles transcrites de l'image
Les PDF n'ont pas de texte lisible. Chaque grille est transcrite en regardant l'image, puis chaque préalable est
contrôlé avec la page officielle des cours. Les écarts sont notés dans `data/mvp/controle-grilles-LOG.md`, sans corriger
la grille. Écarté : la reconnaissance automatique de caractères.

### Préalables et corequis
- Un préalable non respecté bloque « Déjà complété » et avertit en « À faire en échange ».
- Un corequis ne bloque jamais ; il avertit.
- Un préalable absent de la grille ne bloque pas : il s'affiche en texte.
- Un cours coché dans l'autre mode passe au mode actuel en un clic.

### Périmètre
- Génie logiciel seulement ; les 5 dernières cohortes ; Corée du Sud (4 universités).
- Les autres programmes s'afficheront « En construction » quand leur liste officielle sera obtenue
  (`data/preuves/programmes-poly.md`).
- Cours de cycles supérieurs : exclus quand l'université les ferme aux étudiants de bac (KAIST, Korea University), avec
  la phrase qui le dit.
- Textes de MoveOn affichés tels quels, avec leurs années.

## Avant le MVP

La première version comparait plusieurs pays d'Asie avec un autre site, en React. Le choix du modèle et la calibration
sur 120 paires jugées viennent de là : `data/criterion/CHANGELOG.txt` et `data/calibration/report.txt`.
