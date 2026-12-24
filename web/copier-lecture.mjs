// Copie le lecteur de texte des images (Tesseract) et son modèle français dans `public/lecture`, pour que le site les serve
// lui-même : l'image d'un relevé ne part jamais chez un tiers. Angular refuse les fichiers hors de `web/`, d'où cette copie,
// faite avant chaque `npm run start` et `npm run build` ; elle n'est pas versionnée.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { resolve } = createRequire(import.meta.url);
const paquet = (nom) => dirname(resolve(`${nom}/package.json`));
const sortie = join(dirname(fileURLToPath(import.meta.url)), 'public', 'lecture');

const coeur = paquet('tesseract.js-core');
const fichiers = [
  join(paquet('tesseract.js'), 'dist', 'worker.min.js'),
  // Le navigateur n'en charge qu'un, le plus rapide qu'il sait lire.
  ...['', '-simd', '-relaxedsimd'].map((genre) => join(coeur, `tesseract-core${genre}-lstm.wasm.js`)),
  join(paquet('@tesseract.js-data/fra'), '4.0.0_best_int', 'fra.traineddata.gz'),
];

mkdirSync(sortie, { recursive: true });
for (const fichier of fichiers) copyFileSync(fichier, join(sortie, basename(fichier)));
copyFileSync(join(coeur, 'LICENSE'), join(sortie, 'LICENCE-tesseract.txt'));
