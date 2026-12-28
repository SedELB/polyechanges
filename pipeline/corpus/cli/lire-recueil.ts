/** Lit un recueil PDF de SNU et écrit ses fiches en JSON : lancé dans son propre processus, un par recueil. */
import { ouvrirCopies } from '../copies.js';
import { pagesPdf } from '../pdf.js';
import { lireListeOfficielle, lireRecueil } from '../universites/snu.js';

const copies = ouvrirCopies('snu-kr');
const copie = copies.lire(process.argv[2]!);
if (!copie) throw new Error(`${process.argv[2]} : pas encore téléchargé`);
const pages = await pagesPdf(copie.corps);
const lues = copie.cle.includes('liste') ? lireListeOfficielle(pages) : lireRecueil(pages);
process.stdout.write(JSON.stringify(lues.map((f) => ({ ...f, consulteLe: copie.consulteLe }))));
copies.fermer();
