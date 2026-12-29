import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Embedder } from './embedder.js';

/**
 * Vecteurs gardés sur le disque (`data/raw/vecteurs`, hors git) : un texte déjà lu par le modèle n'est plus recalculé,
 * d'une commande à l'autre. Un vecteur est fait de nombres `float32` : l'écrire puis le relire redonne exactement les
 * mêmes valeurs, donc les mêmes pourcentages.
 *
 * Un fichier par réglage du modèle (`Embedder.key`) : la taille des vecteurs, puis, pour chaque texte, son empreinte
 * SHA-256 et ses nombres. Le supprimer ne perd rien : il se refait au calcul suivant.
 */
const EMPREINTE = 32;
/** Gardés au fur et à mesure : un long calcul interrompu reprend où il était. */
const LOT = 1000;

export const fichierVecteurs = (dossier: string, cle: string): string =>
  join(dossier, `${createHash('sha256').update(cle).digest('hex').slice(0, 16)}.bin`);

const empreinte = (texte: string, genre: string): string => createHash('sha256').update(`${genre}\u0000${texte}`).digest('hex');

export function avecDisque(embedder: Embedder, dossier: string): Embedder {
  const fichier = fichierVecteurs(dossier, embedder.key);
  const vus = new Map<string, number[]>();
  let taille = 0;
  if (existsSync(fichier)) {
    const octets = readFileSync(fichier);
    taille = octets.length >= 4 ? octets.readUInt32LE(0) : 0;
    const pas = EMPREINTE + taille * 4;
    const nombre = taille > 0 ? Math.floor((octets.length - 4) / pas) : 0;
    for (let i = 0; i < nombre; i++) {
      const debut = 4 + i * pas;
      const vecteur = Array.from({ length: taille }, (_, k) => octets.readFloatLE(debut + EMPREINTE + k * 4));
      vus.set(octets.toString('hex', debut, debut + EMPREINTE), vecteur);
    }
    // Un calcul interrompu peut laisser un dernier vecteur coupé : il est retiré.
    if (taille > 0) truncateSync(fichier, 4 + nombre * pas);
  }

  const garder = (nouveaux: [string, number[]][]): void => {
    if (nouveaux.length === 0) return;
    if (taille === 0) {
      taille = nouveaux[0][1].length;
      mkdirSync(dirname(fichier), { recursive: true });
      const entete = Buffer.alloc(4);
      entete.writeUInt32LE(taille);
      writeFileSync(fichier, entete);
    }
    const pas = EMPREINTE + taille * 4;
    const octets = Buffer.alloc(nouveaux.length * pas);
    nouveaux.forEach(([cle, vecteur], i) => {
      if (vecteur.length !== taille || vecteur.some((x) => Math.fround(x) !== x)) throw new Error('Vecteur impossible à garder tel quel');
      octets.write(cle, i * pas, 'hex');
      vecteur.forEach((x, k) => octets.writeFloatLE(x, i * pas + EMPREINTE + k * 4));
    });
    appendFileSync(fichier, octets);
  };

  return {
    key: embedder.key,
    async embed(textes, genre) {
      const cles = textes.map((t) => empreinte(t, genre));
      const manquants = new Map(textes.map((t, i) => [cles[i], t] as const).filter(([cle]) => !vus.has(cle)));
      if (manquants.size > 0) {
        const restants = [...manquants];
        for (let debut = 0; debut < restants.length; debut += LOT) {
          const lot = restants.slice(debut, debut + LOT);
          const vecteurs = await embedder.embed(lot.map(([, texte]) => texte), genre);
          const nouveaux = lot.map(([cle], i): [string, number[]] => [cle, vecteurs[i]]);
          garder(nouveaux);
          for (const [cle, vecteur] of nouveaux) vus.set(cle, vecteur);
        }
      }
      return cles.map((cle) => vus.get(cle)!);
    },
  };
}
