/**
 * `npm run corpus:partager` : contrôle la base, puis la compresse dans `data/base/partage`. Rien ne sort de la machine.
 * `npm run corpus:partager -- --envoyer` : la dépose aussi dans le dépôt GitHub privé, avec le compte de `gh`. Refuse un dépôt public.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { DEPOT, DOSSIER_PARTAGE, emballer, ETIQUETTE, FICHE, PAQUET, resume } from '../partage.js';
import { verifierBase, verifierNoms, verifierPersonnel } from '../verifier.js';

const BASE = process.env['CORPUS_BASE'] ?? 'data/base/corpus.sqlite';
const gh = (...args: string[]): string => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

const db = new Database(BASE, { readonly: true });
const ecarts = [...verifierBase(db), ...verifierPersonnel(db), ...(await verifierNoms(db))].filter((e) => e.nombre > 0);
db.close();
if (ecarts.length) throw new Error(`La base n'est pas propre, elle n'est pas partagée : ${ecarts.map((e) => `${e.controle} (${e.nombre})`).join(', ')}. Détail : npm run corpus:verifier`);

const envoyer = process.argv.includes('--envoyer');
if (envoyer && gh('repo', 'view', DEPOT, '--json', 'visibility', '--jq', '.visibility') !== 'PRIVATE') throw new Error(`${DEPOT} n'est pas privé : les textes des universités n'y vont pas`);
const f = await emballer(BASE);
console.log(`${join(DOSSIER_PARTAGE, PAQUET)} : ${resume(f)}`);
if (envoyer) {
  const notes = `Base du corpus : ${resume(f)}.\n\nPour l'avoir : \`npm run corpus:recuperer\` dans le projet Polyéchanges.`;
  const existe = gh('release', 'list', '--repo', DEPOT, '--json', 'tagName', '--jq', '.[].tagName').split('\n').includes(ETIQUETTE);
  if (!existe) gh('release', 'create', ETIQUETTE, '--repo', DEPOT, '--title', 'Base du corpus', '--notes', notes);
  gh('release', 'upload', ETIQUETTE, join(DOSSIER_PARTAGE, PAQUET), join(DOSSIER_PARTAGE, FICHE), '--repo', DEPOT, '--clobber');
  gh('release', 'edit', ETIQUETTE, '--repo', DEPOT, '--notes', notes);
  console.log(`Déposée dans ${DEPOT}, version « ${ETIQUETTE} »`);
}
