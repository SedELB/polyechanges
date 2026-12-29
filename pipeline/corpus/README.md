# Le corpus des cours

Tout ce que les universités partenaires publient sur leurs cours, nettoyé et rangé dans une base SQLite : `data/base/corpus.sqlite`.
Elle couvre les partenaires d'Asie et d'Europe : tous les départements et tous les cycles, là où l'université les publie. Ce qui a été lu, et ce qui
manque, est écrit pour chacune dans [registre.ts](registre.ts) et dans la table `universites` (`couverture`).

**Le site n'a pas besoin de cette base** : il ne lit que des fichiers JSON versionnés. Elle sert à entraîner et à mesurer le moteur
d'appariement, et à préparer les données du site.

## L'avoir

```bash
npm run corpus:recuperer
```

La commande télécharge la dernière base partagée par l'équipe et vérifie son empreinte. Il faut [`gh`](https://cli.github.com), connecté à un
compte GitHub invité dans le dépôt privé. La refaire soi-même est possible (plus bas), mais prend plusieurs heures.

Les textes appartiennent aux universités : **la base ne va jamais dans ce dépôt public**. `data/base/` et `data/raw/` sont ignorés par git.

## S'en servir

```js
import Database from 'better-sqlite3';
const db = new Database('data/base/corpus.sqlite', { readonly: true });
```

En Python : `sqlite3.connect('data/base/corpus.sqlite')`. Le détail des tables est dans [schema.sql](schema.sql).

| Table | Contenu |
|---|---|
| `cours` | un rang par cours : code, titres, département, cycle, crédits, heures, langues, ouverture aux échanges si l'université la dit, source |
| `documents` | **le texte prêt pour l'IA** : un par cours et par langue (`en`, `fr`, `ko`, `ja`, `zh`, `de`, `fi`…), avec `richesse` de 1 (titre seul) à 3 (description et plan) |
| `textes` | description, objectifs, préalables, méthode, évaluation… un par session et par langue ; `traduit = 1` si la traduction vient de ce projet |
| `semaines` | le plan de cours, semaine par semaine |
| `evaluations`, `manuels`, `offres` | poids des examens, livres, sessions où le cours se donne |
| `poly_cours`, `poly_notions` | les cours de Polytechnique et ce qu'ils enseignent |
| `paires_jugees` | les paires Poly ↔ hôte déjà jugées, avec la raison |
| `couverture` | ce qui est rempli, par université |

```sql
-- Les cours les mieux décrits, en anglais
SELECT c.universite, c.code, d.texte FROM documents d JOIN cours c ON c.id = d.cours_id WHERE d.langue = 'en' AND d.richesse = 3;

-- Les exemples d'entraînement : un cours de Poly, un cours hôte, un jugement
SELECT p.sigle, pc.description, d.texte, p.jugement
FROM paires_jugees p JOIN poly_cours pc USING (sigle) JOIN documents d ON d.cours_id = p.cours_id AND d.langue = 'en';

-- Chercher un mot partout
SELECT c.universite, c.code, c.titre_en FROM recherche r JOIN documents d ON d.rowid = r.rowid JOIN cours c ON c.id = d.cours_id
WHERE recherche MATCH 'scheduling';
```

Avant d'entraîner : garder à part les paires d'une même université ou d'un même cours de Poly pour mesurer, sinon le modèle est noté sur ce qu'il a déjà vu.

## La passer au moteur d'appariement

```bash
npm run corpus:moteur                  # quelques minutes, la première fois une heure ; -- --sans-notes pour les seuls fichiers de cours
```

La commande prend les cours que le site n'a pas, ouverts au bac, donnés et décrits en anglais ; en Europe, aussi ceux donnés en français et
ceux de maîtrise. Un cours que l'université ferme aux échanges ne passe pas. Elle écrit :

- `data/base/moteur/<université>.json` : ces cours, dans le format de `data/mvp/cours-hotes` ;
- `data/base/candidats.json` : les paires que [le moteur](../appariement) croit bonnes, de la plus sûre à la moins sûre.

Le moteur range des cours, il n'en publie aucun : une paire va sur le site seulement après la lecture des juges. La commande mesure aussi si le
moteur range toujours aussi bien les paires déjà jugées avec ces cours en plus. Quand des cours entrent sur le site, relancer `npm run banc`.

## La passer au site

Les cours libres du site viennent de `data/offre`. Pour une université du corpus, son lecteur de `pipeline/offre/universites/` lit la base au lieu
de télécharger : `coursDuCorpus` ([offre/corpus.ts](../offre/corpus.ts)). Les pages qui disent **qui a le droit** de prendre ces cours sont
toujours relues sur le site officiel.

```bash
npm run lire-offre -- nagoya-jp        # écrit data/offre/nagoya-jp.json, à relire
npm run offre                          # le publie sur le site
```

## La partager

```bash
npm run corpus:partager                # contrôle la base et la compresse dans data/base/partage ; rien ne sort de la machine
npm run corpus:partager -- --envoyer   # la dépose dans le dépôt GitHub privé
```

L'envoi est refusé si la base ne passe pas ses contrôles ou si le dépôt est public. `CORPUS_DEPOT` choisit un autre dépôt. Les copies brutes
de `data/raw/` nomment des professeurs : elles ne se partagent pas.

## La refaire

```bash
npm run corpus:telecharger -- kaist-kr    # un identifiant de registre.ts
npm run corpus:construire
npm run corpus:verifier
```

- **Télécharger** garde chaque réponse officielle dans `data/raw/corpus/<université>.sqlite`, une page à la fois. On peut l'arrêter et le relancer : il reprend où il était. Les plus grandes prennent plusieurs heures.
- **Construire** relit ces copies sans internet et remplace la base seulement quand la nouvelle est complète.
- **Vérifier** sort en erreur s'il reste un lien cassé, une valeur impossible ou une donnée personnelle.

### La liste de Korea University

La recherche de cours de `sugang.korea.ac.kr` ne marche que dans un navigateur, avec un seul onglet ouvert. Les listes viennent de là :
une recherche par département, au printemps et à l'automne, puis `data/raw/corpus/korea-bac.json` (page « Major / General Studies ») et
`korea-cycles-superieurs.json` (page « Graduate Course »). Chaque rang s'écrit

```
"ANNÉE|TRIMESTRE|CYCLE|DÉPARTEMENT|CODE|SECTION": [département, titre, crédits, heures, type, anglais, échange, campus, école]
```

`npx tsx pipeline/corpus/cli/korea-classeur.ts` ajoute ensuite les cours de 1re année que seul le classeur officiel nomme.

## Ajouter une université

1. Un lecteur dans `universites/` qui rend des `Cours` ([modele.ts](modele.ts)), à partir de copies faites avec `ouvrirVisite`.
2. Une entrée dans `UNIVERSITES` ([registre.ts](registre.ts)) : ce qui a été lu, ce qui manque, et la fonction qui donne les noms de ses
   professeurs, pour les retirer des textes.
3. Si son site ne se lit pas (robots.txt, connexion, mur anti-robot), `duSite` garde les cours que notre site connaît déjà, et dit pourquoi.

## Ce qui est retiré

Les noms de professeurs, d'assistants et d'invités deviennent `[nom]`. Courriels, téléphones, bureaux, liens de réunion et lignes de contact disparaissent.
Les auteurs des livres restent : ce sont des références publiques. Un renseignement absent reste vide (`NULL`), il n'est jamais deviné.
