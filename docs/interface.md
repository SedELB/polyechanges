# L'interface : les 37 critères et leur preuve

Aux couleurs de Polytechnique, en grands aplats : chaque étape a la sienne. Dans le contenu, le rouge est l'action de l'écran et l'échange, le bleu un lien, le vert ce qui est bon,
l'orange ce qui est à vérifier. Dans la grille, un cours est un rond et un préalable une ligne. Ce document dit, critère par critère, ce qui est fait et comment c'est vérifié.

**Lecture :** ✔ vérifié par une mesure ou un test ; ◐ appliqué, mais jugé à l'œil ou seulement en partie prouvé.

Mesures du 22 décembre 2026, site en local, données réelles (génie logiciel, POSTECH) :

- `axe-core` 4.14.1 sur les 6 écrans, en clair et en sombre, à 375 et 1440 px : aucun problème sur 24 combinaisons.
  Selon l'endroit où la page est défilée, il peut signaler une cible en partie sous la barre du bas ;
- aucun défilement horizontal de la page à 320, 375, 640, 768, 1024, 1280 et 1440 px (640 px équivaut à un écran de
  1280 px agrandi à 200 %) ;
- parcours complet au clavier seul, d'Accueil à Bilan, à 1280 px. Chaque contrôle des 6 écrans reste visible quand il
  reçoit le focus, à 375 et 1440 px ;
- animations relevées à l'ouverture d'un cours : 150, 300 et 400 ms, tout est posé après 0,4 s. En mouvement réduit :
  0,01 ms partout.

Mesures du 23 décembre 2026, après l'essai du site par l'utilisateur, avec les données de KAIST :

- `axe-core` sur 12 états (accueil, profil vide et rempli, grille, case ouverte, université, fiche, comparaison, correspondance,
  bilan, équivalences, équivalences d'un cours), à 1920 px (clair), 1366 px (sombre) et 390 px (clair et sombre) : aucun
  problème, sauf une ligne de liste en partie sous la barre du bas à 390 px ;
- aucun défilement horizontal de la page dans ces 48 cas, aucune erreur dans la console ;
- la grille entière se voit sans défiler à 1920 × 945 et à 1536 × 730 ;
- parcours complet avec de vrais clics, de la grille au bilan : trimestre coché d'un clic, case remplie, pays écrit, cours retenu,
  cours retiré.

Mesures du 24 décembre 2026, après la refonte visuelle, avec les données de KAIST, dans Edge :

- `axe-core` 4.14.1 sur 62 états (14 écrans en clair et en sombre, à 390 et 1365 px, plus « Mes informations », le menu du profil et la
  visite) : un seul signalement, un lien en partie sous la barre du bas selon le défilement ;
- passage vers la grille et vers le profil, de 390 × 844 à 1920 × 1080 (16 tailles, barres de défilement visibles) : 64 passages joués sur 64,
  aucune erreur dans la console ;
- aucun défilement horizontal à 320, 390, 820, 1100 et 1365 px ;
- tabulation sur 11 écrans, à 390 et 1365 px : chaque contrôle montre son focus, aucun n'est caché sous une barre ;
- mouvement réduit : aucune animation en cours sur 12 écrans, 0,5 s après l'ouverture ;
- passage d'un écran à l'autre dans la version de production : 16,7 ms par image, 33 ms au pire. Premier chargement : 126 ko compressés.

Mesures du 25 décembre 2026, voyage entre deux étapes et « Mon trajet », dans Edge :

- `axe-core` sur « Mon trajet », à 1440 px (clair) et 375 px (sombre) : aucun problème ; ses textes font au moins 13 px sur un ordinateur ;
- aucun défilement horizontal de 320 à 1440 px. Le plan entre en entier dans 1440 × 900 et 375 × 812 ; plus bas, il défile ;
- 244 images en 3,6 s pendant un voyage ; 118 avec un processeur quatre fois plus lent ;
- trois dossiers de suite (contrat téléchargé, remis, gardé, puis le suivant), à 1440 px et 375 px : un seul sens, puis le ZIP. `axe-core` sur
  le bilan, le dossier, le trajet et les réglages, à 375, 820 et 1440 px : une seule remarque, un lien à moitié sous la barre du bas ;
- le globe tourne encore après 50 s, avec ou sans université choisie ; immobile quand les animations sont coupées ;
- passé au clic, à Entrée et à Échap ; bouton Précédent pendant le train, puis pendant le titre : la bonne page s'ouvre, rien ne reste dessus.

Mesures du 26 décembre 2026, après le passage aux couleurs de Poly, dans le navigateur de Claude (les mesures plus haut datent d'avant) :

- `axe-core` 4.10.3 sur 56 états (14 pages en clair et en sombre, à 390 et 1365 px) : un bouton du dossier en partie sous la barre du bas à
  390 px, déjà connu ; l'aperçu du profil manque de contraste pendant son apparition, pas après ;
- aucun défilement horizontal sur 14 pages, de 320 à 1440 px ;
- de la grille à l'université : 36 ms. Le parcours au clavier n'a pas été refait.

Puis, après les aplats de couleur et le bas de page : 12 pages à 320, 390, 768, 1024, 1280 et 1440 px sans défilement horizontal, une fois le fondu
fini ; contrastes de chaque couleur d'étape dans `jetons.test.ts`. `axe-core` n'a pas été repassé.

| Critère | Ce qui est fait | Preuve | |
|---|---|---|---|
| **Structure** | | | |
| Hiérarchie visuelle | Un titre, un chiffre clé et un bouton plein par écran | Captures des 6 écrans | ◐ |
| Espace blanc | 48 ou 64 px entre sections, 8 à 16 px dans un groupe | Jetons `--e1` à `--e8` | ◐ |
| Lecture en F et en Z | Accueil en Z ; ailleurs, l'essentiel en haut à gauche | Choix de composition, non mesuré avec des lecteurs | ◐ |
| Proximité | La source suit sa donnée ; un refus s'affiche sur le cours concerné | `grille.spec.ts` | ✔ |
| Alignement | Colonnes et marges communes ; 90rem au plus, sauf la grille et le globe, qui prennent la largeur | Captures | ◐ |
| Divulgation progressive | Avis, raison et bouton d'abord ; notions, crédits, heures et équivalences très faibles sur demande | `correspondance.spec.ts`, `equivalences.spec.ts` | ✔ |
| **Retour et interactions** | | | |
| Affordance | Boutons, liens et cartes distincts ; contours à 3:1 | `jetons.test.ts` | ✔ |
| Chargement | Squelette à la forme du contenu, après 150 ms ; en-tête présent avant Angular ; un fichier ajouté montre où en est sa lecture | Lecture ralentie de 3,5 s ; `dossier.spec.ts` | ✔ |
| Micro-interactions | Survol, appui et focus sur chaque contrôle | Essai à la souris et au clavier | ◐ |
| Erreurs | Ce qui s'est passé, « Réessayer », détail technique replié | Panne simulée ; `correspondance.spec.ts` | ✔ |
| Confirmation et annulation | « Annuler » (et Ctrl+Z) après chaque changement ; confirmation avant de tout effacer | `messages.spec.ts`, `accueil.spec.ts` | ✔ |
| Infobulles et panneaux | Couleur du thème, à la souris et au clavier, fermés par Échap | `bulle.spec.ts`, `jetons.test.ts` | ✔ |
| États vides | Une phrase et le bouton qui débloque | `grille`, `correspondance` et `bilan.spec.ts` | ✔ |
| **Typographie et jetons** | | | |
| Échelle typographique | 13, 16, 20, 25, 31, 39 px (rapport 1,25) | `jetons.test.ts` | ✔ |
| Interligne et longueur de ligne | 1,5 pour le texte, 1,2 pour les titres, 75 caractères au plus | `styles.css` | ✔ |
| Espacement | 4 à 64 px, aucune autre valeur dans les écrans | `jetons.test.ts` | ✔ |
| Couleurs | Primaire, échange, succès, alerte, erreur, fond et surface distincts | `jetons.test.ts` | ✔ |
| Rayons et ombres | Trois rôles chacun | `jetons.test.ts` | ✔ |
| Mode sombre | Palette propre, vérifiée séparément | `jetons.test.ts` | ✔ |
| **Accessibilité** | | | |
| Contraste | 4,5:1 pour le texte, 3:1 pour les contours et repères | `jetons.test.ts` et `axe-core` | ✔ |
| Cibles | 44 px, y compris les liens de source (zone élargie) et les repères du globe vu de loin ; de près, 26 px entre deux repères | Mesure de chaque contrôle | ✔ |
| Clavier | Tout le parcours ; focus jamais caché | Essai avec de vraies touches et mesure automatique | ✔ |
| ARIA | HTML natif d'abord ; focus sur le titre à chaque étape ; changements annoncés | `app.spec.ts`, `axe-core` | ✔ |
| Mouvement réduit | Animations actives à l'arrivée, à la demande de l'utilisateur ; un message propose de les couper, et le menu du profil offre Toujours, Jamais ou Comme mon appareil. Coupées, elles le sont toutes | Durée maximale mesurée : 0,01 ms ; `mouvement.spec.ts` | ✔ |
| Textes alternatifs | Globe et plan décrits, doublés d'une liste ou de texte | `axe-core` | ✔ |
| **Navigation** | | | |
| Fil d'Ariane | Avec plusieurs universités, passe de l'une à l'autre ; le reste se change par les étapes | `app.spec.ts` | ✔ |
| En-tête fixe et barre du bas | En-tête sur ordinateur, barre des 6 étapes sur téléphone | Captures à 375 et 1440 px | ✔ |
| Parcours guidé | Une étape finie ouvre la suivante ; Retour, Suivant et « Enregistrer et quitter » en bas ; « Reprendre » à l'accueil | `guide.spec.ts` | ✔ |
| Patrons nommés | Étapes, liste et détail, cartes | Captures | ◐ |
| Seuils d'écran | 320 d'abord, puis 768, 1024 et 1280 px, en `em` | Mesure de débordement | ✔ |
| Loi de Jakob | Contrôles natifs, liens soulignés, bouton Retour du navigateur respecté | L'adresse garde le cours et la fiche ouverts | ✔ |
| **Lois cognitives** | | | |
| Fitts | Suite large et toujours visible ; au Profil, elle suit le dernier choix ; un trimestre se coche d'un clic | Captures | ◐ |
| Hick | Un choix ouvre le suivant ; 5 universités d'abord, les autres sur demande ; longues listes à filtrer en écrivant | `profil`, `universite` et `combo.spec.ts` | ✔ |
| Peak-End | La ligne se trace entre les deux cours ; le Bilan conclut | Choix de conception, non mesuré avec des utilisateurs | ◐ |
| Charge mentale | Un objectif par écran, écrit dans le titre | Titres des 6 écrans | ◐ |
| Reconnaître plutôt que se rappeler | Nom à côté de chaque sigle ; choix toujours visibles | Captures | ✔ |
| **Mouvement** | | | |
| Courbes | Ralentissement à l'entrée, accélération à la sortie | `jetons.test.ts` | ✔ |
| Durées | 150, 300 et 400 ms pour répondre ; 450 ms pour un choix, 700 ms pour une ligne qui se trace | `jetons.test.ts` | ✔ |
| Vocabulaire | Une ligne se trace, un choix se pose sans rebond, un écran se fond dans le suivant | `mouvement.spec.ts`, captures | ✔ |
| Animation utile | Rien ne boucle, sauf un chargement et le globe, qui s'arrête sous la main ; un appel (« Visite », prochain arrêt) s'arrête après trois fois | Revue du code | ◐ |
| Voyage | « Mon trajet » montre le plan à la demande ; le train entre deux étapes est coupé (`VOYAGE_ENTRE_ETAPES`) | `plan.spec.ts`, `voyage.spec.ts` | ✔ |
| **Aide** | | | |
| Visite guidée | « Visite » sur Grille, Université, Correspondance et Dossier ; 2 à 5 arrêts, une phrase chacun ; Échap la ferme | `visite.spec.ts`, essai au clavier | ✔ |

## Le mouvement, en pratique

- `web/src/app/mouvement/mouvement.css` : les gestes partagés (`trace`, `pose`, `monte`, `arrive`…), les classes `cascade` et `s-en-va`,
  les fenêtres, les panneaux et le passage d'un écran à l'autre. Un nouveau composant s'en sert ; il n'invente pas sa courbe.
- `styles.css` : les durées (`--d-*`), les courbes et les ressorts (`--ressort`). `jetons.test.ts` refuse toute autre valeur.
- Aucune bibliothèque d'animation : CSS, transitions de vue du navigateur et `animate.leave` d'Angular. Là où le navigateur ne sait
  pas faire, l'écran change d'un coup et tout marche.
- `MouvementService.reduit` dit au code si le mouvement est réduit : pas d'attente, pas de transition.
  Il l'écrit aussi sur la page (`<html data-mouvement>`) : les feuilles de style lisent ce mot, jamais `prefers-reduced-motion`.
- `GuideService.laisserVoir` laisse voir un choix avant d'ouvrir la suite. Si la personne part ailleurs, change ses choix ou ouvre une
  fenêtre pendant ce temps, la suite ne s'ouvre pas.
- `web/src/app/voyage/` : `plan.ts` (les douze arrêts, dont un dossier par choix ; ce qui est fait, qui mène où), `geometrie.ts` (le tracé, large ou étroit),
  `dessin.ts` (le plan), `carte.ts` (la caméra et « Mon trajet »), `voyage.ts` (quand partir). Une navigation qui finit une étape porte
  `info: AVANCE` ; la garde `voyager` retient la page le temps du trajet. Pendant ce temps, `<html data-voyage>` arrête les animations de
  la page qui arrive : elles jouent quand on la voit. Un message à dire ensuite attend `VoyageService.fini()`.
- `web/src/app/demande/dossiers.ts` : `DossiersService` juge les sept pièces de chaque choix, ouvert ou non. La page Dossier, le bilan et le
  trajet lisent la même réponse : lequel est complet, lequel attend, lequel vient ensuite. L'accueil ne le charge que si tous les contrats
  sont ajoutés (`GuideService.fini`). `telechargement.ts` fait le contrat, le tableau et le ZIP pour ces écrans.
- Un `view-transition-name` ne va qu'à un seul élément : porté deux fois, le navigateur annule tout le passage.
- Une zone qui défile et dont le code mesure la taille coupe ce qui bouge (`overflow: clip`). Sinon, une barre de défilement va et vient,
  et la mesure recommence sans fin. À essayer avec de vraies barres : un navigateur sans fenêtre peut les cacher.

## Ce qui n'est pas garanti

- Le rendu sur un vrai téléphone et l'écoute avec un vrai lecteur d'écran n'ont pas été essayés.
- Un outil automatique ne prouve pas à lui seul la conformité WCAG 2.2 AA.
- Sur un téléphone dont le texte est réglé à 200 %, la page défile de côté : de 72 à 160 px selon l'écran, à 375 px.
- Aucun étudiant n'a encore essayé l'interface : les critères marqués ◐ restent des choix de conception.
