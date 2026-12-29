/** Lit une université et écrit ses cours nettoyés en JSON : `construire` lance un processus par université. */
import { indexer, professeursDe, sansNomsConnus } from '../noms.js';
import { lireUniversite } from '../registre.js';

const id = process.argv[2] ?? '';
const [cours, professeurs] = [await lireUniversite(id), await professeursDe(id)];
const noms = indexer(professeurs);
process.stdout.write(JSON.stringify({ cours: cours.map((c) => sansNomsConnus(c, noms)), professeurs }));
