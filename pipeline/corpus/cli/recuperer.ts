/**
 * `npm run corpus:recuperer` : télécharge la base partagée par l'équipe et la met dans `data/base/corpus.sqlite`. Il faut `gh`
 * (https://cli.github.com), connecté à un compte invité dans le dépôt privé. `-- --hors-ligne` : ouvre le paquet déjà reçu.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { deballer, DEPOT, DOSSIER_PARTAGE, ETIQUETTE, resume } from '../partage.js';

const BASE = process.env['CORPUS_BASE'] ?? 'data/base/corpus.sqlite';
mkdirSync(dirname(BASE), { recursive: true });
if (!process.argv.includes('--hors-ligne')) execFileSync('gh', ['release', 'download', ETIQUETTE, '--repo', DEPOT, '--dir', DOSSIER_PARTAGE, '--clobber'], { stdio: 'inherit' });
console.log(`${BASE} : ${resume(await deballer(BASE))}`);
