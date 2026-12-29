# Données du site (`web/public/data/`)

Le site est **statique** : pas d'API. Le pipeline écrit ici des fichiers JSON, et le web les charge par HTTP
(`data/<fichier>` relatif au `base href`) avec son service d'accès aux données (`web/src/app/donnees/`).

- **Contrat** : les types sont dans `shared/mvp/contrat.ts`, les chemins dans `shared/mvp/fichiers.ts` (`FICHIERS`).
  Le pipeline et le web utilisent les mêmes : ne pas écrire un chemin à la main.
- **Aucune donnée inventée** : une valeur inconnue vaut `null`, et l'interface affiche « Non disponible ».
- **Chaque donnée garde sa source** : `Source = { url, consulteLe }`, date ISO 8601.
- **Fichier absent** : le web le signale proprement (état `absent`) au lieu de planter ; un fichier illisible donne
  l'état `erreur`.
- Les identifiants qui entrent dans un chemin (`programme`, `cohorte`, `concentration`, `universite`) ne contiennent
  que lettres, chiffres, `.`, `_` et `-`.
- Ce `README.md` n'est pas copié dans le site construit. Les données d'exemple des tests sont dans
  `web/src/testing/` : elles ne sont jamais servies.

## Fichiers attendus

| Fichier | Type (`shared/mvp/contrat.ts`) | Contenu |
| --- | --- | --- |
| `programmes.json` | `Programme[]` | Les programmes de bac de Poly ; `statut` vaut `actif` (Génie logiciel) ou `en-construction`. |
| `cohortes/<programme>.json` | `Cohorte[]` | Les cohortes d'un programme (les 5 dernières), chacune avec ses concentrations publiées. |
| `grilles/<programme>/<cohorte>/<concentration>.json` | `Grille` | La grille : URL du PDF source, cours (année, trimestre, crédits, heures, PRE, CO), sections vides avec leurs crédits. Les PDF n'ont pas de texte lisible : chaque grille est **transcrite de l'image du PDF** (`data/mvp/transcriptions/`, empreinte sha256 de la copie dans `data/mvp/grilles-LOG.json`), puis contrôlée avec la page officielle des cours (`data/mvp/controle-grilles-LOG.md`). Un cours qu'une grille reprend d'une autre (« consulter le cheminement de la filière classique ») garde la source de celle-ci. |
| `options/<programme>.json` | `FichierOptions` | Les cours au choix : listes officielles de la page du programme, fiche de chaque cours, et la ou les listes qui remplissent chaque section vide des grilles. Listes de 2026-2027 : une cohorte plus ancienne peut avoir la sienne, un peu différente. |
| `universites.json` | `Universite[]` | Toutes les universités partenaires retenues, tous pays confondus, avec les textes MoveOn tels quels. |
| `cours-hotes/<universite>.json` | `FichierCoursHotes` | Les cours publiés par une université, chacun avec le lien vers sa description et sa source. Tirés de `data/mvp/cours-hotes/` (`npm run cours-hotes`) : listes de la base locale (KAIST, Korea University, POSTECH) ou, pour SNU, « telles que publiées le 2026-11-12 » (export de la branche `nuit/partenaires`, pages enregistrées absentes de ce poste) ; descriptions lues sur les pages officielles (copies brutes, sha256). Les descriptions introuvables : `data/preuves/descriptions-cours-hotes.md`. S'y ajoutent les cours décrits des catalogues complets (`data/catalogue/`). |
| `cours-libres/<universite>.json` | `FichierCoursLibres` | Toute l'offre d'une université, par département, pour les cours libres : les cours ouverts à un étudiant de bac en échange, sans description. Avec `catalogue`, l'université ne dit pas lesquels : c'est tout son catalogue, et le site l'écrit. Existe si `cours-hotes/<universite>.json` porte `coursLibres: true` (KAIST). Tiré de `data/offre/`. |
| `correspondances/<universite>.json` | `FichierCorrespondances` | Le % calculé à l'avance pour chaque paire (cours de grille de Poly, cours de l'université), notions couvertes et manquantes, crédits et heures des deux cours. Notions : critère v2 gelé (`data/criterion/v2/notions.json`, les mêmes que le v1) ou, pour les cours de grille qui n'y sont pas, `data/mvp/notions-ajoutees.json` (tirées de la description officielle, citée) ; cours sans notions : `data/preuves/notions-cours-poly.md`. Répartition des % : `data/mvp/correspondances-LOG.md`. |
| `correspondances-choix/<universite>.json` | `FichierCorrespondances` | La même chose pour les cours au choix. Lu par `npm run base`, et par le parcours quand un cours au choix est en échange. |
| `recherche.json` | `Record<string, MotsDuCours>` | Par cours de Poly, de quoi le trouver dans la page « Équivalences » : titre anglais (jamais affiché), notions en français et en anglais, cours d'accueil équivalents. Écrit par `npm run base`, chargé seulement quand on cherche. |

## Ce que le web en tire

Ce qui était prévu comme points d'accès d'une API devient la lecture d'un fichier, puis un filtre fait dans le
navigateur :

| Besoin | Fichier lu | Traitement |
| --- | --- | --- |
| Programmes | `programmes.json` | — |
| Cohortes et concentrations d'un programme | `cohortes/<programme>.json` | — |
| Grille d'une cohorte et d'une concentration | `grilles/<programme>/<cohorte>/<concentration>.json` | — |
| Universités d'un pays | `universites.json` | filtre sur `pays` |
| Fiche d'une université | `universites.json` | recherche par `id` |
| Correspondances pour une université et des sigles « à faire en échange » | `correspondances/<universite>.json` | filtre sur `sigle` ; `placeDe` les sépare selon l'avis de la relecture (équivalentes, à part, écartées) ; `comparerPaires` les trie : meilleur avis, puis cours donné en 2026, puis % |
| Recommandations | `correspondances/<universite>.json` + la grille | équivalences élevées ou moyennes pour les cours de la grille ni « À faire en échange » ni « Déjà complétés » |

## Règles par fichier

- `Grille.cours[].prealables` et `corequis` : liste d'exigences toutes requises (« et ») ; une exigence
  `{ type: 'cours', sigles }` est respectée par l'un de ses sigles (« ou ») ; `{ type: 'credits', credits }` est un
  préalable en crédits (« PRE : 55 crédits »).
- `Grille.sectionsVides[].credits` : le nombre que donne le PDF, `null` s'il n'en donne pas.
- `Universite.moveOn.programmes` : `{ noms, source }`, les programmes de génie que Poly nomme pour cette université, « à titre
  indicatif », dans son ordre ; `null` si MoveOn n'a pas de liste. Une absence n'est pas un refus.
- `Universite.moveOn` : `places`, `gpa`, `tests` (exigences linguistiques), `candidats`, chacun
  `{ texte, source }` repris tel quel (avec ses années), ou `null` si MoveOn ne le publie pas. Rien de nominatif.
- `Correspondance.pourcentage` = notions couvertes ÷ notions du cours de Poly × 100, non arrondi ; c'est une
  estimation, jamais une équivalence officielle. `coursHote` renvoie à `CoursHote.id` du même établissement.
- `Correspondance.relecture` : l'avis rendu à l'aveugle sur la paire et sa raison (`data/mvp/relecture-LOG.json`), ou
  `null` si elle n'est pas relue. Les juges sont une IA, pas Poly. Une paire jugée non équivalente sort des listes et
  des recommandations ; elle reste dans le fichier, affichée à part.
- `Grille.cours[].sansDescription` : présent quand la page du programme ne publie plus la description du cours. Il n'est
  alors comparé que par son titre.
- `Correspondance.titreSeul` : présent quand une des deux descriptions n'est pas publiée. Seuls les titres ont été lus
  (`data/mvp/titres-semblables.json`) : pas de notions, 0 %, et l'avis est « faible » au mieux.
- `correspondances/<universite>.json` et `correspondances-choix/<universite>.json` ne gardent que les paires à 25 % ou plus,
  celles à qui la relecture trouve une équivalence, même faible, et le cours le plus proche quand il n'y en a aucune (`estPubliee`). Un cours hôte sans
  description n'est comparé que par son titre (`titreSeul`), et l'interface affiche « Description non disponible ».
- `CoursHote.titre` : le titre publié, ou sa traduction française quand il est publié en coréen. Dans ce cas,
  `CoursHote.titreOriginal` garde le titre coréen. Traductions : `data/catalogue/` (faites par une IA).
- `Correspondance.horsListe` : présent quand le cours vient du catalogue de l'université sans être dans les listes de
  cours donnés en 2026. Afficher « vérifie qu'il se donne pendant ton échange ». Jamais pour KAIST, dont les listes n'ont pas
  de session.
- `CoursHote.sourceHeures` : présent quand les heures par semaine ont été prises dans le catalogue de l'université, faute
  d'être dans la liste de cours (KAIST, POSTECH). Afficher ce lien avec les heures.
- Asie hors Corée : seulement les cours donnés en anglais (`npm run cours-repris` pour les listes du premier site,
  `npm run lire-asie` pour les catalogues lus le 22 déc. 2026). Preuve de la langue, université par université, et ce qui n'a
  pas pu être lu : `data/preuves/langue-asie.md`.
- `CoursHote.niveau` : `premier-cycle`, `cycles-superieurs`, ou `null` si l'université ne le publie pas. Les cours de cycles
  supérieurs d'Asie ne sont pas publiés : un étudiant de bac n'y a pas droit.
- Universités dont la fiche MoveOn ferme elle-même les cycles supérieurs au bac (phrase vérifiée à chaque calcul) : KAIST (« Students are not
  allowed to register for courses from different levels of degree program. ») et Korea University (« Les étudiants de
  premier cycle ne sont pas autorisés à prendre des cours de deuxième cycle. »).
- `CoursHote.lienDescription` : la page officielle d'où vient la description (pour POSTECH, la fiche de cours de la
  section listée, ou le guide officiel 2026 quand cette fiche n'est qu'en coréen ; pour SNU, la page du département ou son
  catalogue PDF 2020), `null` si aucune page lue ne la publie.
- `CoursHote.comparaison` : `'comparee'`, ou la raison pour laquelle le cours n'est pas comparé :
  `'description-absente'`, `'description-coreen-seulement'` ou `'description-chinois-seulement'` (texte sans traduction :
  le modèle du critère ne lit que l'anglais ; aucun cours publié n'est plus dans ce cas),
  `'cycles-superieurs-fermes'` (KAIST, Korea University et les cours
  5000 et 6000 d'IIT Delhi, selon son règlement).
- `CoursHote.descriptionGenerale` : `true` quand la description est celle du cours-cadre d'un cours à sujet variable
  (« 특강 », « Special Topics », « Topics in », séminaire, titre « Cours : sujet ») ; le cours reste comparé, afficher
  « Description générale du cours : le sujet de cette session peut différer ». Les fiches de section POSTECH et les
  descriptions KAIST données avec leur sujet « 〈…〉 » sont propres à la session.
