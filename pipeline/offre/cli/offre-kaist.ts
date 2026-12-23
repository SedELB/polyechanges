// Offre de cours complète de KAIST : `npm run offre-kaist`. Ouvre la page publique « Academic Curricula », demande la liste
// de chaque session en coréen puis en anglais (robots.txt respecté, 3 s entre deux requêtes) et écrit data/offre/kaist-kr.json.
// Les réponses, qui nomment les professeurs, restent dans data/raw (hors git).
// `--hors-ligne` : relit les dernières réponses gardées sur ce poste, sans rien télécharger.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { demandeAnglais, demandeListe, lireOffreKaist, lireReponse, ouvertEchangeKaist, PAGE_KAIST, SESSIONS_KAIST } from '../kaist.js';
import { DOSSIER_OFFRE, fichierOffre, texteOffre } from '../modele.js';

const COPIES = 'data/raw/offre-kaist';
const DATE = 'consulte-le.txt';

async function telecharger(): Promise<string> {
  const consulteLe = new Date().toISOString();
  const dossier = join(COPIES, consulteLe.slice(0, 10));
  mkdirSync(dossier, { recursive: true });
  // La page donne la session (témoin) sans laquelle la liste est refusée.
  const fetcher = createPoliteFetcher({ timeoutMs: 120_000, temoins: true, entetes: { accept: 'application/json', referer: PAGE_KAIST } });
  await fetcher.get(PAGE_KAIST);
  for (const langue of ['ko', 'en']) {
    if (langue === 'en') await fetcher.post(...demandeAnglais());
    for (const session of SESSIONS_KAIST) {
      const { body } = await fetcher.post(...demandeListe(session));
      writeFileSync(join(dossier, `${langue}-${session}.json`), body);
      console.log(`${session} (${langue}) : ${lireReponse(body.toString('utf8')).length} sections`);
    }
  }
  writeFileSync(join(dossier, DATE), consulteLe);
  return dossier;
}

function derniereCopie(): string {
  const jour = existsSync(COPIES) ? readdirSync(COPIES).filter((j) => existsSync(join(COPIES, j, DATE))).sort().at(-1) : undefined;
  if (!jour) throw new Error(`Aucune copie dans ${COPIES} : lance d'abord la commande sans --hors-ligne`);
  return join(COPIES, jour);
}

const dossier = process.argv.includes('--hors-ligne') ? derniereCopie() : await telecharger();
const lire = (langue: string, session: string) => lireReponse(readFileSync(join(dossier, `${langue}-${session}.json`), 'utf8'));
const listes = SESSIONS_KAIST.map((session) => ({ session, ko: lire('ko', session), en: lire('en', session) }));
const offre = fichierOffre.parse(lireOffreKaist(listes, readFileSync(join(dossier, DATE), 'utf8')));
mkdirSync(DOSSIER_OFFRE, { recursive: true });
writeFileSync(join(DOSSIER_OFFRE, `${offre.universite}.json`), texteOffre(offre));
console.log(`${offre.cours.length} cours lus dans ${dossier}, dont ${offre.cours.filter(ouvertEchangeKaist).length} ouverts à un étudiant de bac en échange`);
