/**
 * `npm run corpus:moteur` : prépare les cours du corpus pour le moteur d'appariement, sans rien changer au site.
 *
 * - `data/base/moteur/<universite>.json` : les cours que le site n'a pas, dans le format de `data/mvp/cours-hotes` ;
 * - `data/base/candidats.json` : pour chaque cours de Poly, les cours nouveaux que le moteur croit bons, à faire lire par des
 *   juges. Le moteur range des cours, il n'en publie aucun.
 *
 * `-- --sans-notes` : seulement les fichiers de cours, sans faire tourner le modèle.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { cleRecherche } from '../../appariement/banc.js';
import { noterCorpus } from '../../appariement/corpus.js';
import { exemples } from '../../appariement/exemples.js';
import { lireMoteur, probabiliteDe } from '../../appariement/moteur.js';
import { lireCatalogue } from '../../catalogue/titres.js';
import { DOSSIER_COLLECTE_HOTES, RELECTURE } from '../../mvp/config.js';
import { type CollecteHotes, lireCollecte, schemaCollecte } from '../../mvp/partenaires/coursHotes.js';
import { lireRelecture } from '../../mvp/partenaires/relecture.js';
import { coursNouveaux } from '../moteur.js';

const BASE = process.env['CORPUS_BASE'] ?? 'data/base/corpus.sqlite';
const DOSSIER = 'data/base/moteur';
/** Le même minimum que `npm run candidats` : en dessous d'une chance sur cinq, une lecture coûte plus qu'elle ne rapporte. */
const MINIMUM = 0.2;

const db = new Database(BASE, { readonly: true });
mkdirSync(DOSSIER, { recursive: true });
const collectes: CollecteHotes[] = [];
for (const u of db.prepare('SELECT id FROM universites ORDER BY id').pluck().all() as string[]) {
  const site = join(DOSSIER_COLLECTE_HOTES, `${u}.json`);
  const connus = [...(existsSync(site) ? lireCollecte(site).cours.map((c) => c.code) : []), ...lireCatalogue(u).flatMap((c) => [c.code, ...c.autresCodes])];
  const cours = coursNouveaux(db, u, connus);
  if (!cours.length) continue;
  const collecte = { universite: u, cours };
  schemaCollecte.parse(collecte);
  writeFileSync(join(DOSSIER, `${u}.json`), `${JSON.stringify(collecte, null, 1)}\n`);
  collectes.push(collecte);
  console.log(`${u} : ${cours.length} cours nouveaux`);
}
db.close();
console.log(`${collectes.reduce((n, c) => n + c.cours.length, 0)} cours dans ${DOSSIER}`);

if (!process.argv.includes('--sans-notes')) {
  const moteur = lireMoteur();
  const c = await noterCorpus(collectes);
  const nouveaux = new Set(collectes.flatMap((x) => x.cours.map((y) => `${x.universite} ${y.code}`)));
  const universites = c.hotes.map((h) => h.universite);
  const { lus } = exemples(lireRelecture(RELECTURE), c.poly.map((p) => p.sigle), c.hotes, c.page);
  const pourvues = new Set(lus.filter((e) => e.bonne).map((e) => cleRecherche(e, universites)));
  const paires = c.poly.flatMap((x, p) =>
    c.hotes.flatMap((h, i) => {
      if (!nouveaux.has(`${h.universite} ${h.id}`)) return [];
      const probabilite = Math.round(probabiliteDe(moteur, c.tableau, p, i) * 100) / 100;
      return probabilite < MINIMUM ? [] : [{ sigle: x.sigle, universite: h.universite, cours: h.id, titre: h.titre, probabilite, premiere: !pourvues.has(cleRecherche({ p, h: i }, universites)) }];
    }),
  );
  paires.sort((a, b) => b.probabilite - a.probabilite || a.sigle.localeCompare(b.sigle) || a.universite.localeCompare(b.universite) || a.cours.localeCompare(b.cours));
  // Le modèle a été appris sur les cours du site : range-t-il encore aussi bien les paires déjà jugées, avec ces cours en plus ?
  const notes = lus.map((e) => ({ bonne: e.bonne, note: probabiliteDe(moteur, c.tableau, e.p, e.h) })).sort((a, b) => a.note - b.note);
  const bonnes = notes.filter((n) => n.bonne).length;
  const auc = (notes.reduce((s, n, i) => s + (n.bonne ? i + 1 : 0), 0) - (bonnes * (bonnes + 1)) / 2) / (bonnes * (notes.length - bonnes));
  const methode = 'Écrit par npm run corpus:moteur. Cours du corpus que le site n’a pas, avec la chance que le moteur leur donne d’être équivalents. « premiere » : ce cours de Poly n’a encore aucune équivalence dans cette université. Ce sont des pistes à faire lire, pas des équivalences.';
  writeFileSync('data/base/candidats.json', `{\n "methode": ${JSON.stringify(methode)},\n "calculeLe": "${new Date().toISOString().slice(0, 10)}",\n "paires": [\n${paires.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n ]\n}\n`);
  const attendues = paires.reduce((n, x) => n + x.probabilite, 0);
  console.log(`data/base/candidats.json : ${paires.length} paires à lire (environ ${Math.round(attendues)} bonnes attendues), dont ${paires.filter((x) => x.premiere).length} pour un cours sans équivalence là-bas`);
  console.log(`Paires déjà jugées, avec ces cours en plus : AUC ${auc.toFixed(3)} sur ${notes.length}`);
}
