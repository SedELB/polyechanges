# Ajouter tous les cours d'une université

## Le plus rapide : donne ce guide à une IA

Ouvre une IA de code (Claude Code, Cursor, Copilot…) et écris-lui **une seule phrase** :

> Clone https://github.com/SedELB/polyechanges, passe sur la branche `mvp/site`, lis `pipeline/offre/README.md` en entier et fais-le pour
> Seoul National University.

Change seulement le nom de l'université. Pour la laisser choisir la suivante, écris « et fais-le pour la prochaine université ». Si le projet est
déjà sur ton ordinateur, « Lis `pipeline/offre/README.md` et fais-le pour la prochaine université » suffit.

À la fin, il te reste **deux choses à faire toi-même** : vérifier les cinq cours qu'elle te donne contre la page officielle, puis lui dire si elle
peut envoyer la branche. Une IA peut mal lire une colonne sans qu'aucun test ne le voie.

### Instructions pour l'IA

Si tu es une IA et qu'on t'a demandé de suivre ce guide, voici ta mission. Fais-la au complet, sans t'arrêter pour demander la permission à chaque
étape.

1. **Prépare le projet** ([section 1](#1-installer-le-projet)). Si `pipeline/offre/README.md` n'est pas sur `main`, travaille à partir de `mvp/site`. Crée
   une branche `offre/<nom-court>`. Vérifie que `npm test` passe **avant** de commencer.
2. **Choisis l'université.** Celle qu'on t'a nommée ; sinon, la première de la [section 8](#8-les-universités-à-faire) qui n'a pas de fichier
   `data/offre/<identifiant>.json` et qui n'est pas notée comme impossible dans `data/offre/README.md`. **Une seule à la fois.**
3. **Lis avant d'écrire :** `pipeline/offre/kaist.ts`, `pipeline/offre/cli/offre-kaist.ts`, `pipeline/offre/modele.ts` et `pipeline/offre/offre.test.ts`.
4. **Suis les étapes 1 à 8** de la [section 4](#4-ajouter-une-université-pas-à-pas), dans l'ordre. Les règles de la
   [section 2](#2-les-règles-à-respecter) passent avant tout, même avant la réussite de la mission.
5. **Ouvre vraiment les pages.** N'écris jamais de mémoire une adresse, un code de cours, un nombre de crédits ou une règle d'échange : chaque valeur
   vient d'une page que tu as lue pendant cette mission.
6. **Vérifie** toute la [section 7](#7-avant-denvoyer-ton-travail), corrige ce qui échoue, puis fais un commit local. **N'envoie rien** (`git push`,
   demande de fusion) sans le oui de la personne.
7. **Termine par un compte rendu court**, dans la langue de la personne :
   - la page officielle lue, avec son lien, et les sessions ;
   - la phrase exacte de la règle d'échange, avec son lien ;
   - le nombre de cours lus, proposés, et retrouvés parmi ceux du site ;
   - cinq cours pris au hasard (code, titre, crédits, langue, session), avec le lien pour les vérifier ;
   - ce qui manque ou reste incertain ;
   - la question : « Est-ce que j'envoie la branche et j'ouvre la demande de fusion ? »

**Arrête-toi et demande** seulement si : la page est bloquée et tu n'as trouvé aucune autre source officielle ; la règle d'échange est
introuvable ou contradictoire ; il faudrait changer le format des données (`modele.ts`, `shared/`) ou le site (`web/`) ; ou l'université
est en Europe (voir la note de la section 8).

**Ne fais jamais :** inventer ou deviner une donnée, contourner un blocage, écrire un nom de professeur dans git, modifier à la main
`data/offre/*.json` ou `web/public/data/`, affaiblir un test pour qu'il passe, ou toucher à une autre université.

---

Le reste de ce guide sert à l'IA comme à une personne qui préfère tout faire elle-même. Pas besoin de connaître le projet.

**Le but.** Un étudiant de Poly en échange a souvent 6 crédits de cours libres : il peut prendre n'importe quel cours de son
université d'accueil. Aujourd'hui, seule **KAIST** propose tous ses cours sur le site (1 279 cours, du calcul au yoga). Les
autres n'ont que les cours proches du génie logiciel. Il faut faire pour elles ce qui est déjà fait pour KAIST.

**Ce que tu n'as pas à faire.** Comparer ces cours à ceux de Poly, traduire les titres ou chercher les descriptions.

## Sommaire

1. [Installer le projet](#1-installer-le-projet)
2. [Les règles à respecter](#2-les-règles-à-respecter)
3. [Comment ça marche](#3-comment-ça-marche)
4. [Ajouter une université, pas à pas](#4-ajouter-une-université-pas-à-pas)
5. [Le format d'un cours](#5-le-format-dun-cours)
6. [Quand ça bloque](#6-quand-ça-bloque)
7. [Avant d'envoyer ton travail](#7-avant-denvoyer-ton-travail)
8. [Les universités à faire](#8-les-universités-à-faire)

## 1. Installer le projet

Il faut [Node 22](https://nodejs.org) et Git. Si tu n'as pas le droit d'écrire dans le dépôt, fais d'abord un *fork* sur GitHub et
clone le tien.

```sh
git clone https://github.com/SedELB/polyechanges.git
cd polyechanges
git switch mvp/site        # seulement si la demande de fusion nº 2 n'est pas encore fusionnée ; sinon, reste sur main
git switch -c offre/snu    # ta branche : une par université
npm ci
npm test                   # tout doit passer ; environ 28 tests sautés, c'est normal
npm run dev                # le site, sur http://localhost:4200
```

Pour voir le résultat attendu, fais le parcours avec KAIST : remplis le profil, mets au moins 12 crédits « À faire en échange »,
**dont un cours libre**, choisis KAIST, puis ouvre l'étape Correspondance et clique sur « Cours libre ».

## 2. Les règles à respecter

Elles valent pour toutes les données du projet. Un ajout qui en brise une sera refusé.

1. **Ne rien inventer.** Une donnée que l'université ne publie pas reste vide (`null`). Ne devine ni les crédits, ni la langue, ni la
   session.
2. **Une source officielle seulement.** Le site de l'université, jamais un blogue, un forum ou un site d'étudiants. Garde l'adresse
   et la date de lecture.
3. **Lire poliment.** Passe toujours par `createPoliteFetcher` : il respecte `robots.txt` et attend entre deux pages. N'utilise ni
   `fetch` ni `curl` dans une boucle.
4. **Ne contourner aucun blocage.** Captcha, mur anti-robot, page réservée aux étudiants, `robots.txt` qui refuse : on s'arrête, et on
   l'écrit ([section 6](#6-quand-ça-bloque)).
5. **Aucun nom de personne.** Les listes nomment souvent les professeurs : ces noms, leurs courriels et leurs téléphones n'entrent
   jamais dans git. Les pages brutes vont dans `data/raw/`, que git ignore déjà.
6. **Rien de payant.** Ni service, ni clé, ni abonnement.

## 3. Comment ça marche

```mermaid
flowchart LR
  A[Liste officielle<br>de l'université] -->|ton lecteur| B[data/offre/ID.json<br>tous les cours]
  B -->|npm run offre| C[web/public/data/<br>cours-libres/ID.json]
  C --> D[Le site]
  B -->|npm run base| E[Base SQL]
```

`ID` est l'identifiant de l'université, par exemple `snu-kr`. Ils sont tous dans la [section 8](#8-les-universités-à-faire).

| Fichier | Rôle | Tu y touches ? |
|---|---|---|
| `pipeline/offre/kaist.ts` | Le lecteur de KAIST : **ton modèle** | Non |
| `pipeline/offre/cli/offre-kaist.ts` | La commande qui le lance | Non |
| `pipeline/offre/ma-fac.ts` | Ton lecteur | **À créer** |
| `pipeline/offre/cli/offre-ma-fac.ts` | Ta commande | **À créer** |
| `pipeline/offre/ma-fac.test.ts` | Le test de ton lecteur | **À créer** |
| `pipeline/offre/publier.ts` | La règle « qui a le droit de prendre ce cours » | **Une ligne à ajouter** |
| `package.json` et `pipeline/package.json` | Le nom de ta commande | **Une ligne chacun** |
| `data/offre/README.md` | Ce qui a été lu, et ce qui manque | **Une ligne et un paragraphe** |
| `pipeline/offre/modele.ts` | Le format des données | Non |
| `data/offre/`, `web/public/data/` | Les données | Jamais à la main : les commandes les écrivent |

Le site et la base trouvent ta liste tout seuls : il n'y a rien à changer dans `web/`.

## 4. Ajouter une université, pas à pas

### Étape 1. Trouver la liste officielle

Cherche la page qui liste **tous les cours, de tous les départements, pour une session précise**. Elle s'appelle souvent *course
search*, *course catalogue*, *timetable*, *academic curricula* ou *syllabus search*. Pars du « site déjà lu » de la
[section 8](#8-les-universités-à-faire) : c'est parfois la bonne page, qui n'a été lue que pour l'informatique.

Une bonne liste donne au moins le **code**, le **titre** et le **département** de chaque cours. Les crédits, la langue et le cycle sont
très utiles.

Pour savoir comment la page charge ses cours, ouvre les outils du navigateur (F12), onglet **Réseau**, puis lance une recherche :

- une requête renvoie du **JSON** : c'est le plus simple, comme KAIST ;
- la page contient un **tableau HTML** : lis-le avec `cheerio`, comme dans l'étape 3 ;
- c'est un **fichier Excel ou PDF** : voir `pipeline/mvp/partenaires/xlsx.ts` et `snapshotText` dans `pipeline/provenance/snapshotText.ts`.

Prends les deux ou trois sessions les plus récentes : au moins une d'automne et une de printemps.

### Étape 2. Trouver qui a le droit de prendre ces cours

Cherche la fiche d'échange de l'université (*incoming exchange students*, *fact sheet*, *course registration*). Note l'adresse et la
phrase exacte qui répond à ces questions :

- Un étudiant de bac en échange peut-il prendre des cours de cycles supérieurs ?
- Des facultés sont-elles fermées aux étudiants en échange ? (Souvent la médecine, le droit ou la gestion.)

Sans règle publiée, propose seulement les cours de bac, et écris-le dans `data/offre/README.md`.

### Étape 3. Écrire le lecteur

Crée `pipeline/offre/ma-fac.ts` (remplace `ma-fac` par un nom court, comme `snu`). Voici un point de départ pour un tableau HTML ; pour du
JSON, pars plutôt de `kaist.ts`. Adapte les colonnes et les adresses.

<!-- pipeline/offre/ma-fac.ts -->
```ts
/** Offre de cours de <université> : <nom de la page officielle>, tous départements. */
import * as cheerio from 'cheerio';
import type { CoursOffre, FichierOffre } from './modele.js';

const UNIVERSITE = 'identifiant-de-la-section-8';
/** La page qu'un étudiant peut ouvrir : le site en donne le lien. */
const PAGE = 'https://www.exemple.edu/courses';
/** Une adresse par session : « -1 » pour le printemps, « -3 » pour l'automne. */
export const SESSIONS: Record<string, string> = {
  '2026-3': 'https://www.exemple.edu/courses?term=fall-2026',
  '2027-1': 'https://www.exemple.edu/courses?term=spring-2027',
};

const NIVEAUX: Record<string, CoursOffre['niveau']> = { Undergraduate: 'premier-cycle', Graduate: 'cycles-superieurs' };

/** Les cours d'une session. Colonnes : code, titre, département, cycle, crédits, langue. */
export function lireListe(html: string, session: string): CoursOffre[] {
  const $ = cheerio.load(html);
  const cours = $('table tbody tr').get().map((tr): CoursOffre => {
    const cases = $(tr).find('td').get().map((td) => $(td).text().replace(/\s+/g, ' ').trim());
    const [code = '', titre = '', departement = '', cycle = '', credits = '', langue = ''] = cases;
    const niveau = NIVEAUX[cycle];
    // Une valeur inconnue arrête tout : mieux vaut une erreur qu'une donnée fausse.
    if (!niveau) throw new Error(`${session}, ${code} : cycle inconnu (${cycle})`);
    return {
      id: code,
      titre,
      titreOriginal: titre,
      departement,
      niveau,
      deuxCycles: false,
      type: null,
      credits: credits === '' ? null : Number(credits),
      heures: [0, 0],
      sessions: [session],
      anglais: langue === 'English',
    };
  });
  if (cours.length === 0) throw new Error(`${session} : aucun cours lu, la page a peut-être changé`);
  return cours;
}

/** Réunit les groupes et les sessions d'un même cours. */
export function lireOffreMaFac(listes: readonly CoursOffre[][], consulteLe: string): FichierOffre {
  const parId = new Map<string, CoursOffre>();
  for (const c of listes.flat()) {
    const avant = parId.get(c.id);
    parId.set(c.id, {
      ...c,
      sessions: [...new Set([...(avant?.sessions ?? []), ...c.sessions])].sort(),
      anglais: c.anglais || (avant?.anglais ?? false),
    });
  }
  const cours = [...parId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  return { universite: UNIVERSITE, source: { url: PAGE, consulteLe }, sessions: Object.keys(SESSIONS).sort(), cours };
}

/** « <la phrase exacte de la fiche d'échange> » (<adresse>, lue le <date>). */
export const ouvertEchangeMaFac = (c: CoursOffre): boolean => c.niveau === 'premier-cycle' && c.credits !== 0;
```

### Étape 4. Écrire la commande

Crée `pipeline/offre/cli/offre-ma-fac.ts` :

<!-- pipeline/offre/cli/offre-ma-fac.ts -->
```ts
// Offre de cours complète de <université> : `npm run offre-ma-fac`. Les pages brutes, qui peuvent nommer des professeurs, restent
// dans data/raw (hors git) ; une page déjà rangée n'est pas téléchargée de nouveau.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { copieDe } from '../../mvp/partenaires/copies.js';
import { lireListe, lireOffreMaFac, ouvertEchangeMaFac, SESSIONS } from '../ma-fac.js';
import { type CoursOffre, DOSSIER_OFFRE, fichierOffre, texteOffre } from '../modele.js';

const fetcher = createPoliteFetcher({ minDelayMs: 3000 });
const listes: CoursOffre[][] = [];
let consulteLe = '';
for (const [session, url] of Object.entries(SESSIONS)) {
  const { copie, corps } = await copieDe(url, 'data/raw/offre-ma-fac', fetcher);
  listes.push(lireListe(corps.toString('utf8'), session));
  consulteLe = copie.consulteLe;
  console.log(`${session} : ${listes.at(-1)!.length} cours`);
}
const offre = fichierOffre.parse(lireOffreMaFac(listes, consulteLe));
writeFileSync(join(DOSSIER_OFFRE, `${offre.universite}.json`), texteOffre(offre));
console.log(`${offre.cours.length} cours, dont ${offre.cours.filter(ouvertEchangeMaFac).length} ouverts à un étudiant de bac en échange`);
```

Ajoute son nom à côté de `offre-kaist`, dans les deux fichiers :

```jsonc
// package.json
"offre-ma-fac": "npm run offre-ma-fac -w pipeline --",
// pipeline/package.json
"offre-ma-fac": "cd .. && tsx pipeline/offre/cli/offre-ma-fac.ts",
```

### Étape 5. Déclarer la règle

Dans `pipeline/offre/publier.ts`, importe ta règle et ajoute ton université à `OUVERTS`. **Sans cette ligne, aucun cours n'est proposé.**

```ts
import { ouvertEchangeMaFac } from './ma-fac.js';

const OUVERTS: Readonly<Record<string, (c: CoursOffre) => boolean>> = {
  'kaist-kr': ouvertEchangeKaist,
  'identifiant-de-la-section-8': ouvertEchangeMaFac,
};
```

### Étape 6. Tester le lecteur

Crée `pipeline/offre/ma-fac.test.ts` avec un petit extrait de la page, **dont tu as remplacé les noms de personnes** :

<!-- pipeline/offre/ma-fac.test.ts -->
```ts
import { describe, expect, it } from 'vitest';
import { lireListe, lireOffreMaFac, ouvertEchangeMaFac } from './ma-fac.js';

const page = (...lignes: string[][]): string =>
  `<table><tbody>${lignes.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

describe('lecture de l’offre de <université>', () => {
  it('réunit les sessions d’un cours', () => {
    const optique = ['PH101', ' Optics\n I', 'Physics', 'Undergraduate', '3', 'English'];
    const offre = lireOffreMaFac([lireListe(page(optique), '2026-3'), lireListe(page(optique), '2027-1')], '2026-12-23T00:00:00.000Z');
    expect(offre.cours).toHaveLength(1);
    expect(offre.cours[0]).toMatchObject({ id: 'PH101', titre: 'Optics I', credits: 3, anglais: true, sessions: ['2026-3', '2027-1'] });
  });

  it('laisse vides les crédits non publiés, et refuse un cycle inconnu', () => {
    const [cours] = lireListe(page(['PH1', 'Optics', 'Physics', 'Graduate', '', 'Korean']), '2026-3');
    expect(cours).toMatchObject({ credits: null, anglais: false });
    expect(ouvertEchangeMaFac(cours!)).toBe(false);
    expect(() => lireListe(page(['PH1', 'Optics', 'Physics', 'Other', '3', '']), '2026-3')).toThrow('cycle inconnu');
  });
});
```

Les données enregistrées, elles, sont vérifiées automatiquement par `offre.test.ts` : codes en double, sessions inconnues, courriels,
règle oubliée.

### Étape 7. Lancer, publier, regarder

```sh
npm run offre-ma-fac       # lit l'université et écrit data/offre/ID.json
npm run offre              # publie toutes les listes sur le site
npm run base               # refait la base SQL (facultatif : elle n'est pas dans git)
```

`npm run offre` dit combien de cours déjà sur le site sont retrouvés dans ta liste :

```
kaist-kr : 2240 cours, 1279 proposés dans 50 départements
  89 des 149 cours déjà sur le site retrouvés par leur code
```

**Regarde bien ce chiffre.** S'il est proche de zéro, tes codes ne s'écrivent pas comme ceux du site (`CS 101` au lieu de `CS101`, par
exemple) : le même cours apparaîtrait deux fois. Corrige `id` dans ton lecteur. Quelques absents sont normaux : un cours peut ne pas se
donner dans ces sessions. À KAIST, 60 manquent.

Ouvre ensuite le site, choisis ton université et vérifie **cinq cours au hasard** contre la page officielle : code, titre, crédits,
langue, saison.

### Étape 8. Documenter

Dans [`data/offre/README.md`](../../data/offre/README.md), ajoute une ligne au tableau et un paragraphe : la page lue, les sessions, la règle
d'échange avec son adresse, et ce qui manque. Ajoute aussi ta commande au tableau du [`README.md`](../../README.md) principal.

## 5. Le format d'un cours

Le format exact est dans [`modele.ts`](modele.ts). Une donnée mal formée arrête la commande avec un message.

| Champ | Contenu | Si ce n'est pas publié |
|---|---|---|
| `id` | Le code officiel, écrit **comme sur le site**. Il doit être unique | Le cours ne peut pas entrer |
| `titre` | Le titre anglais publié, sans espaces en double | Le titre original |
| `titreOriginal` | Le titre dans la langue du pays | Le même que `titre` |
| `departement` | Le nom publié, en anglais si possible | Le nom de la faculté |
| `niveau` | `premier-cycle` ou `cycles-superieurs` | Déduis-le seulement d'une règle publiée, comme « 5000+ : Graduate » |
| `deuxCycles` | `true` si le cours est officiellement ouvert aux deux cycles | `false` |
| `type` | Le type publié (« Elective », « Thesis »…) | `null` |
| `credits` | Les crédits **de là-bas**, sans conversion | `null`, jamais 0 |
| `heures` | `[cours, laboratoire]` par semaine | `[0, 0]` : le site n'affiche rien |
| `sessions` | `['2026-3', '2027-1']` | Le cours ne peut pas entrer |
| `anglais` | `true` seulement si la page le dit | `false` : le site écrit « Pas annoncé en anglais » |

**Les sessions.** `AAAA-1` commence entre janvier et avril (printemps), `AAAA-3` entre juillet et octobre (automne). Les sessions d'été et
d'hiver ne sont pas prises en charge.

**Un cours à sujet variable** (« Special Topics ») a un code par sujet, avec le sujet entre `〈 〉` : `CS.49900(144)`, « Special Topics
〈Graph Theory〉 ».

**Mets tous les cours dans `data/offre/`**, même ceux qu'un étudiant en échange ne peut pas prendre et ceux qui ne sont pas en anglais.
C'est la règle de l'étape 5 qui choisit ce que le site propose.

**Le fichier `ID.semblables.json`** existe pour KAIST seulement. Il dit quels cours portent sur le même sujet qu'un cours de Poly, pour
les placer à la fin de la liste. Il est facultatif : n'en crée pas.

## 6. Quand ça bloque

| Problème | Quoi faire |
|---|---|
| `robots.txt interdit l'accès` | Cherche une autre page officielle (PDF, Excel, fiche pour les étudiants en échange). Sinon, arrête-toi |
| Captcha, erreur 403 ou connexion demandée | Même chose. Ne change pas l'identité du lecteur pour passer |
| La liste est vide avec le lecteur, mais pleine dans le navigateur | La page charge ses cours avec une autre requête : regarde l'onglet Réseau (F12) |
| La page demande d'abord une session (cookie) | `createPoliteFetcher({ temoins: true })`, comme dans `offre-kaist.ts` |
| La liste existe, mais seulement par département | Lis d'abord la liste des départements, puis une page par département |
| Aucune liste complète n'existe | Prends celle des cours ouverts aux étudiants en échange, et écris-le |
| `npm run donnees` échoue (`programme-LOG.html`) | Normal : cette commande demande des fichiers qui ne sont pas dans git. **Utilise `npm run offre`** |
| Un test dit « aucun cours proposé » | Il manque la ligne de l'étape 5 |
| Un test compare `cours-libres` et échoue | Tu as changé `data/offre/` sans relancer `npm run offre` |

Si une université est impossible à lire, **c'est un résultat valable** : ajoute dans `data/offre/README.md` son nom, l'adresse essayée,
la date et la raison. La personne suivante ne perdra pas son temps.

## 7. Avant d'envoyer ton travail

- [ ] Les cinq cours vérifiés à la main sont exacts.
- [ ] `git status` ne montre rien de `data/raw/`.
- [ ] Aucun nom de professeur ni courriel dans les fichiers ajoutés, tests compris.
- [ ] `data/offre/README.md` donne la source, la règle d'échange et ce qui manque.
- [ ] Ces trois commandes passent :

```sh
npm test
npm run typecheck
npm run build
```

Envoie ensuite ta branche :

```sh
git add -A
git commit -m "SNU : toute l'offre de cours, au choix pour un cours libre"
git push -u origin offre/snu
```

Ouvre une demande de fusion **vers la branche d'où tu es parti** (`mvp/site` ou `main`), une par université : c'est plus facile à relire. GitHub
refait les tests sous Linux et sous Windows. Ne fusionne pas toi-même dans `main` : chaque fusion met le site en ligne.

Ton courriel est visible dans chaque commit. Pour le cacher, utilise l'adresse `noreply` que donne GitHub (*Settings → Emails*).

## 8. Les universités à faire

Il en reste **81**. Commence par la Corée, puis le reste de l'Asie, puis l'Europe.

La colonne « Site déjà lu » donne le site d'où viennent les cours actuels. Pour l'Asie,
[`langue-asie.md`](../../data/preuves/langue-asie.md) donne les adresses ; pour l'Europe, [`langue-europe.md`](../../data/preuves/langue-europe.md) dit
aussi ce qui a été lu et ce qui manque. Des lecteurs existent déjà dans `pipeline/mvp/partenaires/lecteursAsie.ts` et
`pipeline/mvp/partenaires/europe/` : ils sont limités à l'informatique, mais montrent comment lire chaque site.

### Corée du Sud

| Université | Identifiant | Cours déjà sur le site | Site déjà lu |
|---|---|---:|---|
| **Corée du Sud** | | | |
| Korea University College of Engineering | `korea-kr` | 129 | `gsc.korea.ac.kr` |
| Pohang University of Science and Technology | `postech-kr` | 159 | `plms.postech.ac.kr` |
| Seoul National University | `snu-kr` | 112 | `sugang.snu.ac.kr` |

### Reste de l'Asie

| Université | Identifiant | Cours déjà sur le site | Site déjà lu |
|---|---|---:|---|
| **Japon** | | | |
| Doshisha University | `doshisha-jp` | 4 | `syllabus.doshisha.ac.jp` |
| Institute of Science Tokyo | `sciencetokyo-jp` | 0 | `syllabus.s.isct.ac.jp` |
| Nagoya University | `nagoya-jp` | 20 | `syllabus.adm.nagoya-u.ac.jp` |
| Tohoku University | `tohoku-jp` | 5 | `www.insc.tohoku.ac.jp` |
| **Taïwan** | | | |
| National Cheng Kung University | `ncku-tw` | 15 | `class-qry.acad.ncku.edu.tw` |
| National Taiwan University | `ntu-tw` | 38 | `nol.ntu.edu.tw` |
| National Taiwan University of Science and Technology (Taiwan Tech) | `ntust-tw` | 79 | `querycourse.ntust.edu.tw` |
| National Yang Ming Chiao Tung University | `nycu-tw` | 61 | `timetable.nycu.edu.tw` |
| **Chine et Hong Kong** | | | |
| City University of Hong Kong | `cityu-hk` | 14 | `www.cs.cityu.edu.hk` |
| Shanghai Jiao Tong University | `sjtu-cn` | 78 | `gc.sjtu.edu.cn` |
| Tongji University | `tongji-cn` | 30 | `see-en.tongji.edu.cn` |
| **Singapour** | | | |
| Nanyang Technological University | `nanyang-technological-university-sg` | 220 | `wis.ntu.edu.sg` |
| Singapore University of Technology and Design | `singapore-university-of-technology-and-design-sg` | 57 | `www.sutd.edu.sg` |
| **Inde** | | | |
| Indian Institute of Technology Bombay (IIT Bombay) | `indian-institute-of-technology-bombay-iit-bombay-in` | 158 | `www.cse.iitb.ac.in` |
| Indian Institute of Technology Delhi (IIT Delhi) | `indian-institute-of-technology-delhi-iit-delhi-in` | 53 | `curriculum.iitd.ac.in` |
| Indian Institute of Technology Guwahati (IIT Guwahati) | `indian-institute-of-technology-guwahati-iit-guwahati-in` | 103 | `www.iitg.ac.in` |
| **Malaisie** | | | |
| Universiti Malaya (UM) | `universiti-malaya-um-my` | 91 | `fsktm.um.edu.my` |
| Universiti Teknologi Malaysia (UTM) | `universiti-teknologi-malaysia-utm-my` | 120 | `comp.utm.my` |
| **Thaïlande** | | | |
| Chulalongkorn University | `chulalongkorn-university-th` | 63 | `ee.eng.chula.ac.th` |
| **Vietnam** | | | |
| VinUniversity | `vinuniversity-vn` | 42 | `vinuni.edu.vn` |

### Europe

En Europe, beaucoup de cours se donnent en français, et le site ne sait dire que « en anglais » ou « pas annoncé en anglais » pour un cours
libre. **Demande avant de commencer l'Europe** : il faudra d'abord ajouter le français au format.

| Université | Identifiant | Cours déjà sur le site | Site déjà lu |
|---|---|---:|---|
| **Allemagne** | | | |
| Karlsruher Institut für Technologie | `karlsruher-institut-fur-technologie-de` | 86 | `www.informatik.kit.edu` |
| Technische Universität Clausthal | `technische-universitat-clausthal-de` | 22 | `www.studiengaenge.tu-clausthal.de` |
| Technische Universität Darmstadt | `technische-universitat-darmstadt-de` | 42 | `www.informatik.tu-darmstadt.de` |
| Technische Universität Dresden | `technische-universitat-dresden-de` | 25 | `tu-dresden.de` |
| Technische Universität München (TUM) | `technische-universitat-munchen-tum-de` | 193 | `api.srv.nat.tum.de` |
| **Autriche** | | | |
| Johannes Kepler Universität Linz | `johannes-kepler-universitat-linz-at` | 170 | `studienhandbuch.jku.at` |
| **Belgique** | | | |
| Ghent University | `ghent-university-be` | 69 | `studiekiezer.ugent.be` |
| Katholieke Universiteit Leuven (KU Leuven) | `katholieke-universiteit-leuven-ku-leuven-be` | 52 | `onderwijsaanbod.kuleuven.be` |
| Université Catholique de Louvain | `universite-catholique-de-louvain-be` | 136 | `uclouvain.be` |
| Université de Liège | `universite-de-liege-be` | 86 | `www.programmes.uliege.be` |
| Université Libre de Bruxelles- École Polytechnique de Bruxelles | `universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be` | 144 | `www.ulb.be` |
| **Espagne** | | | |
| Universidad de Malaga | `universidad-de-malaga-es` | 26 | `www.uma.es` |
| Universidad de Sevilla | `universidad-de-sevilla-es` | 20 | `etsi.us.es` |
| Universidad Politécnica de Madrid- Escuela Tecnica Superior de Ingenieros de Telecomunicacion- ETSIT | `universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es` | 63 | `www.etsit.upm.es` |
| Universidad Politécnica de Madrid- Escuela Tecnica Superior de Ingenieros Industriales- ETSII | `universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es` | 29 | `www.upm.es` |
| Universidad Politécnica de Madrid- Escuela Tecnica Superior de Ingenieros Informaticos- ETSIINF | `universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es` | 20 | `www.upm.es` |
| Universidad Pontificia Comillas, Madrid- ICAI School of Engineering | `universidad-pontificia-comillas-madrid-icai-school-of-engineering-es` | 42 | `intranet.comillas.edu` |
| Universitat Politècnica de Catalunya- Escola d'Enginyeria de Barcelona Est - EEBE | `universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es` | 18 | `eebe.upc.edu` |
| Universitat Politècnica de Catalunya- Escola d'Enginyeria de Telecomunicació i Aeroespacial de Castelldefels- EETAC | `universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es` | 61 | `mitra.upc.es` |
| Universitat Politècnica de Catalunya- Escola Tècnica Superior d'Enginyeria de Telecomunicació de Barcelona- ETSETB | `universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es` | 37 | `www.upc.edu` |
| Universitat Politècnica de Catalunya-Facultat d'Informatica de Barcelona- FIB | `universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es` | 108 | `www.fib.upc.edu` |
| Universitat Politècnica de València | `universitat-politecnica-de-valencia-es` | 68 | `www.upv.es` |
| **Finlande** | | | |
| Aalto University | `aalto-university-fi` | 122 | `sisu.aalto.fi` |
| LUT University | `lut-university-fi` | 156 | `sis-lut.funidata.fi` |
| **France** | | | |
| Centrale Méditerranée (ex École Centrale Marseille) | `centrale-mediterranee-ex-ecole-centrale-marseille-fr` | 53 | `syllabus.centrale-med.fr` |
| CentraleSupélec | `centralesupelec-fr` | 42 | `spe-info.metz.centralesupelec.fr` |
| Ecole Centrale Nantes | `ecole-centrale-nantes-fr` | 104 | `www.ec-nantes.fr` |
| Ecole Nationale Supérieure de Techniques Avancées | `ecole-nationale-superieure-de-techniques-avancees-fr` | 68 | `synapses.ensta-paris.fr` |
| Ecole Polytechnique | `ecole-polytechnique-fr` | 145 | `synapses.polytechnique.fr` |
| Eurecom | `eurecom-fr` | 68 | `www.eurecom.fr` |
| Grenoble INP - École Nationale Supérieure d'Informatique et de Mathématiques Appliquées - ENSIMAG | `grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr` | 107 | `ensimag.grenoble-inp.fr` |
| Grenoble INP- École d ingénieurs de la physique, électronique, matériaux- PHELMA | `grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr` | 129 | `phelma.grenoble-inp.fr` |
| Grenoble INP- École d'ingénieurs de la conception de produits et de services, de la gestion de production à la logistique- Génie industriel | `grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr` | 14 | `genie-industriel.grenoble-inp.fr` |
| Grenoble INP- École d'ingénieurs des systèmes avancés et des réseaux- ESISAR | `grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr` | 88 | `esisar.grenoble-inp.fr` |
| Grenoble INP- Polytech Grenoble | `grenoble-inp-polytech-grenoble-fr` | 66 | `polytech.grenoble-inp.fr` |
| IMT Mines Albi | `imt-mines-albi-fr` | 37 | `synapses.mines-albi.fr` |
| IMT Mines Alès | `imt-mines-ales-fr` | 54 | `www.imt-mines-ales.fr` |
| INP Toulouse- École Nationale Supérieure d’Électrotechnique, d’Électronique, d’Informatique, d’Hydraulique et des Télécommunications (ENSEEIHT) | `inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr` | 50 | `formations.enseeiht.fr` |
| Institut National des Sciences Appliquees de Toulouse- Groupe des INSA | `institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr` | 91 | `www.insa-toulouse.fr` |
| Mines Saint-Etienne | `mines-saint-etienne-fr` | 129 | `syllabus.emse.fr` |
| Télécom Paris | `telecom-paris-fr` | 157 | `synapses.telecom-paris.fr` |
| Télécom SudParis | `telecom-sudparis-fr` | 80 | `www.telecom-sudparis.eu` |
| Université de Technologie de Compiègne | `universite-de-technologie-de-compiegne-fr` | 83 | `www.utc.fr` |
| **Irlande** | | | |
| Trinity College Dublin | `trinity-college-dublin-ie` | 61 | `www.tcd.ie` |
| **Italie** | | | |
| Politecnico di Torino | `politecnico-di-torino-it` | 147 | `didattica.polito.it` |
| Universita di Bologna | `universita-di-bologna-it` | 109 | `www.unibo.it` |
| **Lituanie** | | | |
| Vilnius Gediminas Technical University | `vilnius-gediminas-technical-university-lt` | 211 | `vilniustech.lt` |
| **Norvège** | | | |
| Norges Teknisk-Naturvitenskapelige Universitet | `norges-teknisk-naturvitenskapelige-universitet-no` | 140 | `www.ntnu.edu` |
| **Pays-Bas** | | | |
| Technische Universiteit Eindhoven | `technische-universiteit-eindhoven-nl` | 82 | `tue.osiris-student.nl` |
| **Pologne** | | | |
| Wroclaw University of Science and Technology | `wroclaw-university-of-science-and-technology-pl` | 77 | `wit.pwr.edu.pl` |
| **Portugal** | | | |
| Técnico Lisboa (IST) | `tecnico-lisboa-ist-pt` | 164 | `fenix.tecnico.ulisboa.pt` |
| **Suède** | | | |
| Chalmers tekniska högskola | `chalmers-tekniska-hogskola-se` | 119 | `www.chalmers.se` |
| Kungliga Tekniska högskolan (KTH) | `kungliga-tekniska-hogskolan-kth-se` | 311 | `www.kth.se` |
| Luleå tekniska universitet | `lulea-tekniska-universitet-se` | 53 | `www.ltu.se` |
| Lunds universitet | `lunds-universitet-se` | 108 | `kurser.lth.se` |
| Uppsala universitet | `uppsala-universitet-se` | 79 | `www.uu.se` |
| **Suisse** | | | |
| École Polytechnique Fédérale (EPF) Lausanne | `ecole-polytechnique-federale-epf-lausanne-ch` | 166 | `edu.epfl.ch` |
| **Tchéquie** | | | |
| Ceské Vysoké Uceni Technické v Praze | `ceske-vysoke-uceni-technicke-v-praze-cz` | 183 | `bilakniha.cvut.cz` |
