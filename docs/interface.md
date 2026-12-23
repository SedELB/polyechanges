# Interface « Réseau » : les 37 critères et leur preuve

Le cheminement est dessiné comme un plan de métro : un cours est une station, un préalable est une ligne, l'échange a sa
propre ligne magenta. Ce document dit, critère par critère, ce qui est fait et comment c'est vérifié.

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

Mesures du 23 décembre 2026, panneau des cours au choix ouvert : `axe-core` sans problème à 1280 px (clair et sombre) et à
375 px (sombre) ; aucun défilement horizontal à 375, 768, 1024 et 1280 px ; ouverture, choix et fermeture au clavier, avec
retour du focus à la case. Mêmes mesures, même résultat, pour la page des cours au choix faisables à une université.

| Critère | Ce qui est fait | Preuve | |
|---|---|---|---|
| **Structure** | | | |
| Hiérarchie visuelle | Un titre, un chiffre clé et un bouton plein par écran | Captures des 6 écrans | ◐ |
| Espace blanc | 48 ou 64 px entre sections, 8 à 16 px dans un groupe | Jetons `--e1` à `--e8` | ◐ |
| Lecture en F et en Z | Accueil en Z ; ailleurs, l'essentiel en haut à gauche | Choix de composition, non mesuré avec des lecteurs | ◐ |
| Proximité | La source suit sa donnée ; un refus s'affiche sur le cours concerné | `grille.spec.ts` | ✔ |
| Alignement | Colonnes et marges communes ; 90rem au plus | Captures | ◐ |
| Divulgation progressive | Avis, raison et bouton d'abord ; crédits, heures, cours faibles et écartés sur demande ; sans équivalent, le cours le plus proche, marqué « pas un équivalent » | `correspondance.spec.ts`, `equivalences.spec.ts` | ✔ |
| **Retour et interactions** | | | |
| Affordance | Boutons, liens et cartes distincts ; contours à 3:1 | `jetons.test.ts` | ✔ |
| Chargement | Squelette à la forme du contenu, après 150 ms ; en-tête présent avant Angular | Lecture ralentie de 3,5 s | ✔ |
| Micro-interactions | Survol, appui et focus sur chaque contrôle | Essai à la souris et au clavier | ◐ |
| Erreurs | Ce qui s'est passé, « Réessayer », détail technique replié | Panne simulée ; `correspondance.spec.ts` | ✔ |
| Confirmation et annulation | « Annuler » (et Ctrl+Z) après chaque changement ; confirmation avant de tout effacer | `messages.spec.ts`, `accueil.spec.ts` | ✔ |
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
| Cibles | 44 px, y compris les points du globe et les liens de source (zone élargie) | Mesure de chaque contrôle | ✔ |
| Clavier | Tout le parcours ; focus jamais caché | Essai avec de vraies touches et mesure automatique | ✔ |
| ARIA | HTML natif d'abord ; focus sur le titre à chaque étape ; changements annoncés | `app.spec.ts`, `axe-core` | ✔ |
| Mouvement réduit | Toutes les animations coupées | Durée maximale mesurée : 0,01 ms | ✔ |
| Textes alternatifs | Globe et plan décrits, doublés d'une liste ou de texte | `axe-core` | ✔ |
| **Navigation** | | | |
| Fil d'Ariane | Programme, cohorte et université, chacun mène où le changer | `app.spec.ts` | ✔ |
| En-tête fixe et barre du bas | En-tête sur ordinateur, barre des 5 étapes sur téléphone | Captures à 375 et 1440 px | ✔ |
| Patrons nommés | Étapes, liste et détail, cartes | Captures | ◐ |
| Seuils d'écran | 320 d'abord, puis 768, 1024 et 1280 px, en `em` | Mesure de débordement | ✔ |
| Loi de Jakob | Contrôles natifs, liens soulignés, bouton Retour du navigateur respecté | L'adresse garde le cours et la fiche ouverts | ✔ |
| **Lois cognitives** | | | |
| Fitts | Suite large et toujours visible ; « Retenir » placé avant le détail | Captures | ◐ |
| Hick | Un choix ouvre le suivant ; programmes en construction à part | `profil.spec.ts` | ✔ |
| Peak-End | La ligne se trace entre les deux cours ; le Bilan conclut | Choix de conception, non mesuré avec des utilisateurs | ◐ |
| Charge mentale | Un objectif par écran, écrit dans le titre | Titres des 6 écrans | ◐ |
| Reconnaître plutôt que se rappeler | Nom à côté de chaque sigle ; choix toujours visibles | Captures | ✔ |
| **Mouvement** | | | |
| Courbes | Ralentissement à l'entrée, accélération à la sortie | `jetons.test.ts` | ✔ |
| Durées | 150, 300 et 400 ms | `jetons.test.ts` et relevé dans le navigateur | ✔ |
| Animation utile | Seulement pour un changement d'état ou de place | Revue du code | ◐ |

## Ce qui n'est pas garanti

- Le rendu sur un vrai téléphone et l'écoute avec un vrai lecteur d'écran n'ont pas été essayés.
- Un outil automatique ne prouve pas à lui seul la conformité WCAG 2.2 AA.
- Sur un téléphone dont le texte est réglé à 200 %, la page défile de côté : de 72 à 160 px selon l'écran, à 375 px.
- Aucun étudiant n'a encore essayé l'interface : les critères marqués ◐ restent des choix de conception.
