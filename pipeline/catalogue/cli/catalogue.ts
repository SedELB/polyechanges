// Catalogue d'une université : `npm run catalogue -- kaist-kr` (ou une autre : la commande sans nom en donne la liste).
// Corée du Sud : télécharge poliment les pages publiques des départements (robots.txt respecté, 3 s entre deux pages), lit tous les
// cours, y joint nos traductions et nos catégories, puis écrit data/catalogue/<universite>.json.
// Ailleurs en Asie : reprend les cours déjà lus dans data/mvp/cours-hotes, sans rien télécharger.
// `--hors-ligne` : relit les dernières copies gardées sur ce poste, sans rien télécharger.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { copieDe } from '../../mvp/partenaires/copies.js';
import { assembler, comparer } from '../assembler.js';
import { collecterAsie, UNIVERSITES_ASIE } from '../asie.js';
import type { Collecteur } from '../commun.js';
import { collecterKaist } from '../kaist.js';
import { collecterKorea } from '../korea.js';
import { type CoursCatalogue, coursCatalogue, fichierTraductions } from '../modele.js';
import { collecterPostech } from '../postech.js';
import { collecterSnu } from '../snu.js';

const COLLECTEURS: Readonly<Record<string, Collecteur>> = {
  'kaist-kr': collecterKaist,
  'korea-kr': collecterKorea,
  'postech-kr': collecterPostech,
  'snu-kr': collecterSnu,
  ...Object.fromEntries(UNIVERSITES_ASIE.map((u) => [u, collecterAsie(u)])),
};

const universite = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '';
const collecter = COLLECTEURS[universite];
if (!collecter) throw new Error(`Indique une université : ${Object.keys(COLLECTEURS).join(', ')}`);

const COPIES = `data/raw/catalogue-${universite.replace(/-kr$/, '')}`;
const TRADUCTIONS = `data/catalogue/${universite}.traductions.json`;
const SORTIE = `data/catalogue/${universite}.json`;

const horsLigne = process.argv.includes('--hors-ligne');
// Un dossier par jour : relancer le même jour ne redemande pas les pages déjà reçues.
const jour = horsLigne ? (existsSync(COPIES) ? readdirSync(COPIES).sort().at(-1) : undefined) : new Date().toISOString().slice(0, 10);
if (!jour) throw new Error(`Aucune copie dans ${COPIES} : lance d'abord la commande sans --hors-ligne`);
const dossier = join(COPIES, jour);
const fetcher = horsLigne ? null : createPoliteFetcher();

let pages = 0;
const lus = await collecter(async (url) => {
  const { copie, corps } = await copieDe(url, dossier, fetcher);
  pages += 1;
  return { url, corps, contentType: copie.contentType, consulteLe: copie.consulteLe, sha256: copie.sha256 };
});

const traductions = fichierTraductions.parse(
  existsSync(TRADUCTIONS) ? JSON.parse(readFileSync(TRADUCTIONS, 'utf8')) : { par: 'aucune', le: jour, cours: {} },
);
const catalogue = assembler(lus, traductions).map((c) => coursCatalogue.parse(c));
const avant: CoursCatalogue[] = existsSync(SORTIE) ? JSON.parse(readFileSync(SORTIE, 'utf8')) : [];
writeFileSync(SORTIE, `${JSON.stringify(catalogue, null, 2)}\n`);

console.log(`${catalogue.length} cours lus dans ${pages ? `${pages} pages du ${jour}` : 'data/mvp/cours-hotes'} → ${SORTIE}`);
const { nouveaux, disparus, modifies, aTraduire } = comparer(avant, catalogue);
for (const [nom, ids] of Object.entries({ nouveaux, disparus, modifiés: modifies, 'à traduire et classer': aTraduire })) {
  if (ids.length) console.log(`  ${nom} : ${ids.length} (${ids.slice(0, 8).join(', ')}${ids.length > 8 ? '…' : ''})`);
}
