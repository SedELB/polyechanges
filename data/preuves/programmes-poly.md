# Preuve : la liste des programmes de baccalauréat de Poly n'est pas dans la page enregistrée

Écrite le 14 déc. 2026 par le pipeline de données du MVP.

## Ce qui a été lu
- Fichier : `data/manual/poly/Programmes d'études offerts _ Programmes d'études.html` (copie du
  dossier des téléchargements), enregistré par l'utilisateur le 26 nov. 2026 (date de modification du fichier,
  05:37 UTC), 50 536 octets, sha256 `48b2426ec04c63a2d0ea7c47108cc79ff8b2b7b1fa8904871fc878a60140e47c`.
- Titre de la page : « Programmes d'études offerts | Programmes d'études ». Ses balises `<link rel="canonical">`, `<link rel="shortlink">` et
  `og:url` pointent vers `https://www.polymtl.ca/programmes/programmes/baccalaureat-en-genie-logiciel` (la page a été
  enregistrée après une navigation dans le site).

## Ce que la page contient
- Le menu du site, la boîte de recherche et deux listes de filtres :
  - « Spécialités » : Bâtiment, Biomédical, Cours pluridisciplinaires, Cybersécurité, Développement durable,
    Écodesign stratégique, Entrepreneuriat, Ergonomie et ergonomie du logiciel, Étudiants en échange, Génie aérospatial,
    Génie biomédical, Génie chimique, Génie civil, Génie des matériaux, Génie des mines, Génie électrique, Génie
    énergétique et nucléaire, Génie géologique, Génie industriel, Génie informatique et génie logiciel, Génie logiciel,
    Génie mécanique, Génie minéral, Génie physique, Industrie manufacturière, Informatique, International Thematic
    Clusters in Engineering, Mathématiques, Perfectionnement pour les diplômés en génie de l'étranger, Service à la
    collectivité, Technologie ;
  - « Niveaux de formation » : Premier cycle (Baccalauréat (formation d'ingénieur), Certificats, Microprogrammes de
    1er cycle), Deuxième cycle, Troisième cycle.
- **Aucune liste de résultats** : le seul lien `/programmes/programmes` est celui de l'accueil ; aucun lien vers la page d'un programme. La
  liste est chargée par le navigateur après coup et n'a pas été enregistrée.
- Les « Spécialités » sont des filtres de recherche, pas la liste des baccalauréats : elles mêlent des domaines
  (Bâtiment, Cybersécurité…) et des programmes de cycles supérieurs (Génie énergétique et nucléaire…). Elles ne
  sont donc pas reprises.

## Autres sources tentées
- `https://www.polymtl.ca/programmes/programmes` : non téléchargée. polymtl.ca bloque les robots (cahier du MVP) ;
  seules les copies enregistrées par l'utilisateur sont lues.
- La liste « Programmes de génie offerts (à titre indicatif) » des fiches MoveOn décrit ce qu'accepte chaque
  partenaire, pas les programmes de Poly : non reprise.

## Conséquence
`programmes.json` ne contient que Génie logiciel, lu sur la page de son programme
(`https://www.polymtl.ca/programmes/programmes/bc-logiciel`, enregistrée le 26 nov. 2026). Décision de l'utilisateur
(14 déc. 2026) : il enregistrera la page avec le filtre « Baccalauréat » ; la liste sera reprise de cette copie.
