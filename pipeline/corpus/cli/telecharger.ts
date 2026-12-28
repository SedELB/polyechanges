// Télécharge les réponses officielles d'une université, poliment et une seule fois : `npm run corpus:telecharger -- kaist-kr`.
import { universite } from '../registre.js';

const id = process.argv[2] ?? '';
await universite(id).telecharger();
console.log(`${id} : téléchargement terminé`);
