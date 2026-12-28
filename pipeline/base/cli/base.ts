/**
 * Refait la base SQL des liens entre les cours de Poly et ceux des universités, puis les fichiers de la page
 * « Équivalences » : `npm run base`, après `npm run donnees`. Aucun téléchargement.
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { FICHIERS, type Universite } from '../../../shared/mvp/index.js';
import { ecrireJsonCompact } from '../../mvp/commun.js';
import { DOSSIER_SORTIE, TITRES_POLY_EN, UNIVERSITES_NON_LUES } from '../../mvp/config.js';
import { construireBase } from '../construire.js';
import { apercu, couvertureUniversites, fichiersEquivalences, motsDeRecherche, resumeEquivalences } from '../equivalences.js';

export const FICHIER_BASE = 'data/base/polyechanges.sqlite';

mkdirSync(dirname(FICHIER_BASE), { recursive: true });
rmSync(FICHIER_BASE, { force: true });
const db = construireBase(FICHIER_BASE);
const resume = resumeEquivalences(db);
ecrireJsonCompact(join(DOSSIER_SORTIE, FICHIERS.equivalences()), resume);
const { raisons } = JSON.parse(readFileSync(UNIVERSITES_NON_LUES, 'utf8')) as { raisons: Record<string, string> };
const couverture = couvertureUniversites(db, raisons);
ecrireJsonCompact(join(DOSSIER_SORTIE, FICHIERS.couverture()), couverture);
const universites = JSON.parse(readFileSync(join(DOSSIER_SORTIE, FICHIERS.universites()), 'utf8')) as Universite[];
ecrireJsonCompact(join(DOSSIER_SORTIE, FICHIERS.apercu()), apercu(universites, couverture));
rmSync(join(DOSSIER_SORTIE, 'equivalences'), { recursive: true, force: true });
const fichiers = fichiersEquivalences(db);
for (const f of fichiers) ecrireJsonCompact(join(DOSSIER_SORTIE, FICHIERS.equivalencesDe(f.sigle)), f);
const { titres } = JSON.parse(readFileSync(TITRES_POLY_EN, 'utf8')) as { titres: Record<string, { en: string }> };
ecrireJsonCompact(join(DOSSIER_SORTIE, FICHIERS.recherche()), motsDeRecherche(db, fichiers, titres));

const n = (sql: string): number => db.prepare(sql).pluck().get() as number;
console.log(`${FICHIER_BASE} : ${n('SELECT count(*) FROM cours')} cours de ${n('SELECT count(DISTINCT universite) FROM cours')} universités, ${n('SELECT count(*) FROM liens')} liens, ${n('SELECT count(*) FROM equivalents')} équivalents`);
const compares = resume.filter((c) => c.raison === null);
console.log(`cours de Poly : ${compares.filter((c) => c.equivalents > 0).length} sur ${compares.length} comparés ont au moins un équivalent (${resume.length} au total)`);
console.log(`sans équivalent : ${compares.filter((c) => c.equivalents === 0).map((c) => c.sigle).join(', ') || 'aucun'}`);
db.close();
