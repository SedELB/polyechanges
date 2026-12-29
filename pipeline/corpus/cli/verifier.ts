/** `npm run corpus:verifier` : contrôle la base. Sort en erreur si quelque chose de personnel ou de cassé reste. */
import Database from 'better-sqlite3';
import { verifierBase, verifierNoms, verifierPersonnel } from '../verifier.js';

const chemin = process.env['CORPUS_BASE'] ?? 'data/base/corpus.sqlite';
const db = new Database(chemin, { readonly: true });
const ecarts = [...verifierBase(db), ...verifierPersonnel(db), ...(await verifierNoms(db))];
for (const { controle, nombre, exemples } of ecarts) {
  console.log(`${nombre === 0 ? '✓' : '✗'} ${controle} : ${nombre}`);
  for (const e of exemples) console.log(`    ${e}`);
}
db.close();
if (ecarts.some((e) => e.nombre > 0)) process.exitCode = 1;
