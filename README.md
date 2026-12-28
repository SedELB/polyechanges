# Polyéchanges

Un planificateur d'échange qui montre ses preuves. Tu entres ton profil d'étudiant en génie logiciel à Polytechnique
Montréal, tu vois où partir et quels cours y faire, et chaque chiffre mène à sa source.

> **Projet étudiant non officiel.** Polytechnique Montréal ne l'a ni publié ni validé. Un avis ou une notion « trouvée » est
> une estimation, jamais une équivalence : c'est le Registrariat qui décide.

## Ce que fait l'outil

1. **Profil.** Programme, année d'admission, concentration.
2. **Grille.** Ta grille de cheminement officielle, dessinée avec ses préalables. Tu coches ce qui est fait et ce que tu
   veux faire en échange ; les règles de Poly s'appliquent pendant que tu coches.
3. **Université.** À partir de 12 crédits à faire en échange, le minimum de Poly : un globe, puis une fiche avec les places, la
   moyenne exigée, les tests de langue et le nombre de candidats.
4. **Correspondance.** Pour chaque cours, les cours d'accueil qui lui ressemblent, de l'équivalence élevée à la très faible, les
   notions couvertes, celles qui manquent, et le lien vers la description officielle. Tu retiens celui que tu veux.
5. **Bilan.** Ton plan d'échange : cours retenus, crédits, sources et prochaine démarche, à imprimer, à enregistrer
   en PDF ou à copier en texte.
6. **Dossier.** Le contrat d'études officiel de Poly et le tableau des descriptifs, déjà remplis. Tu ajoutes le reste (pages
   signées, relevé, CV, lettre, preuve de langue, photo) ; le site vérifie chaque fichier, réunit tout dans un ZIP, puis montre la
   suite. Tes fichiers restent dans ton navigateur ([preuves](data/preuves/contrat-etudes.md)).

**Un compte, si tu veux.** Il garde ton plan d'un appareil à l'autre, permet de préparer plusieurs demandes (jusqu'à trois universités
chacune, en ordre) et de noter où en est chacune, du dépôt au contrat approuvé. Sans compte, rien n'est envoyé.

**Couvert aujourd'hui :** génie logiciel, 5 cohortes (28 grilles), 136 universités partenaires sur le globe, dont 24
en Asie et 58 en Europe avec leurs cours. En Asie hors Corée du Sud, seuls les cours donnés en anglais sont repris ; en Europe,
ceux donnés en anglais ou en français ([Asie](data/preuves/langue-asie.md), [Europe](data/preuves/langue-europe.md)). Des 115 cours
de Poly comparés, 96 ont au moins une équivalence élevée ou moyenne. La page « Équivalences » les donne toutes, cours par cours, se
cherche par sujet (« arbres binaires »), par titre ou par sigle, et
la page « Comparer » met jusqu'à trois universités côte à côte. Quand une université n'a rien de proche, le site montre quand même
son cours le plus ressemblant, marqué « Équivalence très faible ».

## Comment ça marche

```mermaid
flowchart LR
  A[Pages et PDF officiels<br>Poly, MoveOn, universités] --> B[pipeline/<br>collecte, transcription, contrôle]
  B --> C[Calcul du %<br>modèle local, critère gelé]
  C --> D[Relecture à l'aveugle]
  D --> M[Moteur d'appariement<br>range les avis égaux,<br>trouve quoi lire ensuite]
  M --> E
  E[Fichiers JSON<br>web/public/data/]
  E --> F[web/<br>site Angular statique]
```

- **Aucun serveur à tenir.** Tout est calculé à l'avance et publié en JSON. Sans compte, les choix restent dans le navigateur ; avec un
  compte, ils vont chez Firebase, protégés par [`firestore.rules`](firestore.rules).
- **Un contrat commun.** Les types de `shared/mvp/` servent au calcul et au site.
- **Rien d'inventé.** Chaque donnée garde son adresse et sa date de consultation. Une donnée introuvable s'affiche
  « Non disponible », avec la preuve de la recherche dans [`data/preuves/`](data/preuves).
- **Reproductible.** Le modèle (all-MiniLM-L6-v2) tourne en local et le critère est gelé par empreinte.
- **Un moteur mesuré.** [`pipeline/appariement/`](pipeline/appariement) estime la chance que des juges voient une équivalence, et dit
  pourquoi. Il range les cours de même avis d'une même université ; il n'en publie aucun. Ses mesures :
  [`BANC.md`](data/appariement/BANC.md).

## Étude de cas : un résultat faux, trouvé et corrigé

**Le symptôme.** Le cours CSED232 de POSTECH (conception objet, tests unitaires) couvrait 90 % de LOG3420, un cours
d'ingénierie des exigences. Tous les tests passaient, mais le résultat n'avait pas de sens.

**La cause.** Le pourcentage compte les notions du cours de Poly retrouvées dans la description du cours d'accueil. Neuf
notions de LOG3420 sont presque synonymes (« software requirements analysis », « … elicitation »…). Une seule expression
vague, « software specification », les validait toutes.

**La correction.** Trois règles essayées, contre trois conditions fixées d'avance. Une seule les a remplies : deux
notions presque synonymes d'un même cours exigent une ressemblance plus forte. CSED232 tombe à 30 %.

**La mesure.** Des juges ont relu chaque paire sans voir le pourcentage, après le gel de la règle :

| Paires de plus de 50 % | Ancien critère | Nouveau critère |
|---|---:|---:|
| Affichées | 15 | 13 |
| Jugées au moins moyennement équivalentes | 12 (80 %) | 11 (85 %) |

**Ce que ça ne prouve pas.** Sur les 120 paires déjà jugées, les deux critères ont le même accord (0,817) : le nouveau
corrige un défaut précis, il n'est pas plus juste partout. Il fait aussi descendre une bonne paire de 80 à 30 %. Les
juges sont une IA, pas Poly. Le détail, pertes comprises : [`data/criterion/v2/COMPARAISON.md`](data/criterion/v2/COMPARAISON.md).

**Le même critère sur d'autres cours.** Sur les 29 cours au choix ajoutés ensuite, 11 des 16 paires de plus de 50 % sont
jugées au moins moyennement équivalentes (69 %). C'est moins bon que pour les cours obligatoires. La pire erreur donne
78 % à un cours d'algèbre linéaire face à un cours de fouille de données : la relecture l'écarte.

**L'autre erreur : les bons cours cachés.** Mesurer les paires affichées ne dit rien de celles qui manquent. INF2705
(infographie) n'avait rien de proposé, alors que trois des quatre universités donnent un cours d'infographie : leurs
descriptions, trop courtes ou trop générales, sortaient entre 10 et 40 %. Les juges ont donc aussi lu, pour chaque cours
de Poly, les cours les plus proches de chaque université, même sous 25 %. Des 70 équivalences qu'ils confirment, 22
seulement dépassaient 50 %.

**Encore d'autres cours.** Les catalogues complets ont ajouté 351 cours à comparer. Sur ces cours, 9 des 21 paires de plus
de 50 % seulement sont jugées équivalentes (43 %) : sans la relecture, le calcul se tromperait plus d'une fois sur deux. La
relecture y trouve en tout 29 équivalences. Ces cours sont au catalogue, mais pas dans les listes de cours de 2026 : le site
le dit.

**Puis vingt autres universités.** En Asie hors Corée, 152 des 237 paires de plus de 50 % sont jugées équivalentes (64 %). Les
juges y trouvent en tout 382 équivalences.

**Puis les autres départements.** Le moteur a cherché dans les catalogues complets de 14 de ces universités (mécanique, biochimie, gestion…).
Deux juges confirment 176 des 547 paires qu'il proposait. Les 129 dont le cours est ouvert aux échanges et donné en anglais, preuve à
l'appui, sont sur le site, avec 6 autres trouvées en chemin. PHS1101 passe de 3 à 22 équivalences.

**Dans le site.** Le calcul trouve les candidats ; l'avis de la relecture décide de ce qui est proposé et dans quel ordre.
Chaque équivalence proposée a été lue par deux juges, et l'avis le plus sévère est gardé. Des 58 cours de Poly comparés
avant l'Europe, 46 en avaient au moins une dans les 24 universités d'Asie. Dans les quatre de Corée du Sud, c'est 31, contre 13 avec le seuil de 50 %.

**Ce qui peut encore manquer.** Les juges n'ont lu que les cours que le calcul trouve les plus proches et ceux dont le titre est
évocateur. Un bon cours très mal décrit peut rester caché.

## Limites

- Un seul programme. Les cours d'accueil couvrent 82 partenaires en Asie et en Europe ; les 54 autres n'ont que leur fiche.
- Cinq universités d'Europe listent leurs cours sans description lisible : aucun n'y est comparé, et la fiche le dit.
- 846 descriptions dans d'autres langues que l'anglais sont traduites par une IA pour le calcul seulement. Personne n'a relu ces
  traductions.
- En Europe, les cours d'autres départements (physique, mécanique…) ne sont pas encore comparés ; en Asie, seuls ceux que le moteur trouve
  proches l'ont été. Là où toute l'offre a été lue, les autres sont proposés pour un cours libre, avec leur titre seulement ([universités et
  détail](data/offre/README.md)). Pour en ajouter une, suis le guide [Ajouter tous les cours d'une
  université](pipeline/offre/README.md).
- Une paire de cours n'est lue que si les deux descriptions se ressemblent assez : quelques équivalences peuvent manquer.
- Le moteur d'appariement prévoit des juges IA. Aucune décision de Poly n'est connue : il ne dit pas si Poly accepterait un cours.
- Les catalogues officiels d'Universiti Malaya, d'UTM et de Chulalongkorn datent de 2020 à 2024 : un cours peut avoir changé.
- Les listes de cours au choix sont celles de 2026-2027 pour toutes les cohortes ; celle d'une autre année peut différer.
- Un cours sans description n'est comparé que par son titre : jamais mieux que « faible ».
- Les grilles PDF n'ont pas de texte lisible : elles ont été transcrites de l'image, puis contrôlées avec la page
  officielle des cours ([écarts relevés](data/mvp/controle-grilles-LOG.md)).
- Les places et les exigences datent de leur consultation, gardée dans les données.

## Essayer en local

Il faut Node 22.

```sh
npm ci
npm run dev        # http://localhost:4200
```

| Commande | Effet |
|---|---|
| `npm test` | Tests du calcul, des données et du site |
| `npm run typecheck` | Vérification des types |
| `npm run build` | Site statique dans `web/dist/web/browser` |
| `npm run accord` | Mesure l'accord du critère avec les paires jugées |
| `npm run donnees` | Recalcule les données (demande le modèle et les copies brutes, non versionnés) |
| `npm run base` | Refait la base SQL des liens entre les cours (`data/base/polyechanges.sqlite`) et la page « Équivalences » |
| `npm run banc` | Apprend le moteur d'appariement et le mesure contre l'ancienne méthode (30 s ; à lancer avant `donnees` après de nouvelles relectures) |
| `npm run expliquer -- <sigle> <universite> [cours]` | Explique une paire : probabilité, vérifications, notions et phrases qui les prouvent |
| `npm run candidats` | Liste les paires prometteuses que personne n'a lues, dans `data/appariement/candidats.json` |
| `npm run corpus:recuperer` | Télécharge la base des cours d'Asie (descriptions, plans, évaluations), partagée en privé entre développeurs : voir [`pipeline/corpus`](pipeline/corpus/README.md). Le site n'en a pas besoin |
| `npm run corpus:moteur` | Passe au moteur d'appariement les cours de cette base que le site n'a pas, et liste les paires à lire |
| `npm run lire-offre -- <universite>` | Relit toute l'offre de cours d'une université, poliment (KAIST : `npm run offre-kaist`) |
| `npm run offre` | Publie sur le site les offres complètes de `data/offre/` et met leur documentation à jour, sans rien télécharger |
| `npm run lire-europe -- <universite>` | Relit le catalogue officiel d'une université d'Europe, poliment |
| `npm run regles` | Attaque les règles de sécurité des comptes dans l'émulateur de Firebase (demande Java 25 ou plus) |

## Ouvrir les comptes

Les comptes sont fermés tant que [`web/src/app/compte/config.ts`](web/src/app/compte/config.ts) dit `null` : le bouton « Se connecter »
n'apparaît pas. Pour les ouvrir, une seule fois, dans la [console Firebase](https://console.firebase.google.com) (formule Spark, sans carte) :

1. Crée un projet, sans Google Analytics. L'adresse de contact du projet se voit dans la fenêtre de Google : prends-en une du projet.
2. **Authentication** : active « Adresse e-mail/Mot de passe » et « Google ». Dans les paramètres, règle le mot de passe comme dans
   `web/src/app/compte/mot-de-passe.ts` (10 caractères, majuscule, minuscule, chiffre et symbole), et ajoute l'adresse du site
   (`sedelb.github.io`) aux domaines autorisés.
3. **Firestore** : crée la base à Montréal (`northamerica-northeast1`, définitif), en mode production. Colle le contenu de `firestore.rules`
   dans l'onglet « Règles », puis publie-le.
4. Ajoute une application Web, et copie sa configuration dans `config.ts` : `{ projet: { apiKey: '…', authDomain: '…', projectId: '…', appId: '…' } }`.
   Elle est publique par nature ; ce sont les règles qui protègent les données.

Pour essayer les comptes sans projet, sur ton ordinateur seulement (demande Java 25 ou plus) :

```sh
npx firebase-tools@16.0.1 emulators:start --project demo-polyechanges
npm run start -w web -- --configuration emulateur
```

## Où regarder

| Dossier | Contenu |
|---|---|
| [`web/`](web) | Le site Angular |
| [`pipeline/`](pipeline) | Collecte, lecture des catalogues, calcul, relecture |
| [`shared/mvp/`](shared/mvp) | Contrat de données et règles officielles de Poly, avec leur source |
| [`data/`](data) | Critères gelés, paires jugées, transcriptions, preuves |
| [`docs/decisions.md`](docs/decisions.md) | Les décisions et leurs raisons |
| [`docs/interface.md`](docs/interface.md) | L'interface : 37 critères, leur preuve et ce qui n'est pas garanti |

## Qui a fait quoi

- **SedELB** a écrit la première version (novembre 2026) : la collecte polie, les lecteurs de catalogues, la base de
  données, le premier critère et sa calibration, et le premier site.
- **Rayenskill** a poursuivi : l'élargissement à d'autres partenaires, puis le MVP actuel (grilles interactives, méthode
  des notions couvertes, critère v2, relecture, règles officielles, site Angular).
- Une partie du code a été écrite avec Claude ; les commits concernés le portent en co-auteur.

Aucune licence n'est encore choisie : par défaut, tous droits réservés.
