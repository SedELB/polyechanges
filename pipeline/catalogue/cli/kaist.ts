// Catalogue complet de KAIST (informatique et génie électrique) : `npm run catalogue:kaist`.
// Télécharge poliment les pages publiques des deux départements (robots.txt respecté, 3 s entre deux pages), lit tous
// les cours, y joint nos traductions et nos catégories, puis écrit data/catalogue/kaist-kr.json.
// `-- --hors-ligne` : relit les dernières copies gardées sur ce poste, sans rien télécharger.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { copieDe } from '../../mvp/partenaires/copies.js';
import { COMPUTING_URLS, ELECTRICAL_LISTS, electricalUrls, listPageUrl } from '../../readers/kaist-kr.discover.js';
import { electricalPageCount } from '../../readers/kaist-kr.js';
import { assembler, comparer } from '../assembler.js';
import { lireKaist, type PageKaist } from '../kaist.js';
import { type CoursCatalogue, coursCatalogue, fichierTraductions } from '../modele.js';

const COPIES = 'data/raw/catalogue-kaist';
const TRADUCTIONS = 'data/catalogue/kaist-kr.traductions.json';
const SORTIE = 'data/catalogue/kaist-kr.json';

const horsLigne = process.argv.includes('--hors-ligne');
// Un dossier par jour : relancer le même jour ne redemande pas les pages déjà reçues.
const jour = horsLigne ? readdirSync(COPIES).sort().at(-1) : new Date().toISOString().slice(0, 10);
if (!jour) throw new Error(`Aucune copie dans ${COPIES} : lance d'abord la commande sans --hors-ligne`);
const dossier = join(COPIES, jour);
const fetcher = horsLigne ? null : createPoliteFetcher();

const pages: PageKaist[] = [];
async function lire(url: string): Promise<string> {
  const { copie, corps } = await copieDe(url, dossier, fetcher);
  pages.push({ url, corps, consulteLe: copie.consulteLe, sha256: copie.sha256 });
  return corps.toString('utf8');
}
for (const url of COMPUTING_URLS) await lire(url);
for (const liste of ELECTRICAL_LISTS) {
  const total = electricalPageCount(await lire(listPageUrl(liste, 1)));
  for (const url of electricalUrls(liste, total).slice(1)) await lire(url);
}

const traductions = fichierTraductions.parse(JSON.parse(readFileSync(TRADUCTIONS, 'utf8')));
const catalogue = assembler(lireKaist(pages), traductions).map((c) => coursCatalogue.parse(c));
const avant: CoursCatalogue[] = existsSync(SORTIE) ? JSON.parse(readFileSync(SORTIE, 'utf8')) : [];
writeFileSync(SORTIE, `${JSON.stringify(catalogue, null, 2)}\n`);

console.log(`${catalogue.length} cours lus dans ${pages.length} pages du ${jour} → ${SORTIE}`);
const { nouveaux, disparus, modifies, aTraduire } = comparer(avant, catalogue);
for (const [nom, ids] of Object.entries({ nouveaux, disparus, modifiés: modifies, 'à traduire et classer': aTraduire })) {
  if (ids.length) console.log(`  ${nom} : ${ids.length} (${ids.slice(0, 8).join(', ')}${ids.length > 8 ? '…' : ''})`);
}
