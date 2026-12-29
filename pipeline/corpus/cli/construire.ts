/** `npm run corpus:construire` : refait `data/base/corpus.sqlite` à partir des copies déjà téléchargées. */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { ajouterPoly, ajouterUniversite, creerBase, finir } from '../construire.js';
import type { Cours } from '../modele.js';
import { indexer } from '../noms.js';
import { type IdUniversite, UNIVERSITES } from '../registre.js';

export const CHEMIN = process.env['CORPUS_BASE'] ?? 'data/base/corpus.sqlite';
const debut = Date.now();
mkdirSync(dirname(CHEMIN), { recursive: true });
const brouillon = `${CHEMIN}.nouveau`;
rmSync(brouillon, { force: true });
const db = creerBase(brouillon);
// Un brouillon : s'il est coupé, on le refait. Inutile d'attendre le disque à chaque écriture.
db.pragma('synchronous = OFF');
db.pragma('journal_mode = MEMORY');
db.pragma('cache_size = -400000');
const ids = Object.keys(UNIVERSITES) as IdUniversite[];
// Un processus par université, huit à la fois : elles sont lues en même temps, et ajoutées l'une après l'autre.
let places = 8;
const attente: (() => void)[] = [];
const executer = promisify(execFile);
interface Lecture {
  cours: Cours[];
  professeurs: string[];
}
const lire = async (id: IdUniversite): Promise<Lecture> => {
  if (places > 0) places--;
  else await new Promise<void>((suite) => attente.push(suite));
  try {
    const { stdout } = await executer(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('./lire.ts', import.meta.url)), id], { maxBuffer: 1 << 29 });
    return JSON.parse(stdout) as Lecture;
  } finally {
    const suivant = attente.shift();
    if (suivant) suivant();
    else places++;
  }
};
const lectures = new Map(ids.map((id) => [id, lire(id)]));
lectures.forEach((l) => l.catch(() => {}));
for (const id of ids) {
  try {
    const { cours, professeurs } = await lectures.get(id)!;
    console.log(`${id} : ${ajouterUniversite(db, id, cours, indexer(professeurs))} cours (${((Date.now() - debut) / 1000).toFixed(0)} s)`);
  } catch (e) {
    console.error(`${id} : pas ajoutée — ${(e as Error).message}`);
    process.exitCode = 1;
  }
}
const poly = ajouterPoly(db);
console.log(`Poly : ${poly.cours} cours, ${poly.paires} avis sur des paires, ${poly.reliees} paires reliées à un cours du corpus`);
finir(db);
console.table(db.prepare('SELECT * FROM couverture').all());
db.close();
// L'ancienne base reste utilisable jusqu'à ce que la nouvelle soit complète.
if (existsSync(CHEMIN)) rmSync(CHEMIN);
renameSync(brouillon, CHEMIN);
console.log(`${CHEMIN} : prête en ${((Date.now() - debut) / 1000).toFixed(0)} s`);
