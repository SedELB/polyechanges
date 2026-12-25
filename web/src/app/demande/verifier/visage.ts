import type { Gris } from './signature';

/**
 * Cherche des visages de face. Porté de pico (Nenad Markuš, licence MIT : `public/modeles/LICENCE-visages.txt`), avec son modèle
 * `visages.bin`. Il dit seulement « il y a un visage ici », jamais à qui il est.
 */
type Trieur = (ligne: number, colonne: number, taille: number, g: Gris) => number;

function lireModele(tampon: ArrayBuffer): Trieur {
  const vue = new DataView(tampon);
  const profondeur = vue.getInt32(8, true);
  const arbres = vue.getInt32(12, true);
  const feuilles = 2 ** profondeur;
  const noeuds = 4 * (feuilles - 1);
  const pas = noeuds + 4 * feuilles + 4;
  const tests = new Int8Array(tampon);
  return (r, c, s, g) => {
    const ligne = 256 * r;
    const colonne = 256 * c;
    let note = 0;
    let seuil = 0;
    for (let a = 0; a < arbres; a++) {
      const debut = 16 + a * pas;
      let i = 1;
      for (let d = 0; d < profondeur; d++) {
        const o = debut + 4 * (i - 1);
        const un = g.pixels[((ligne + tests[o] * s) >> 8) * g.largeur + ((colonne + tests[o + 1] * s) >> 8)];
        const deux = g.pixels[((ligne + tests[o + 2] * s) >> 8) * g.largeur + ((colonne + tests[o + 3] * s) >> 8)];
        i = 2 * i + (un <= deux ? 1 : 0);
      }
      note += vue.getFloat32(debut + noeuds + 4 * (i - feuilles), true);
      seuil = vue.getFloat32(debut + noeuds + 4 * feuilles, true);
      if (note <= seuil) return -1;
    }
    return note - seuil;
  };
}

interface Trouve {
  r: number;
  c: number;
  s: number;
  q: number;
}

const recouvre = (a: Trouve, b: Trouve): boolean => {
  const h = Math.max(0, Math.min(a.r + a.s / 2, b.r + b.s / 2) - Math.max(a.r - a.s / 2, b.r - b.s / 2));
  const l = Math.max(0, Math.min(a.c + a.s / 2, b.c + b.s / 2) - Math.max(a.c - a.s / 2, b.c - b.s / 2));
  return (h * l) / (a.s * a.s + b.s * b.s - h * l) > 0.2 || (h * l) / Math.min(a.s, b.s) ** 2 > 0.6;
};

/** Somme des notes à partir de laquelle c'est un visage : sur nos images d'essai, 40 et plus pour un visage net, 3 au plus ailleurs. */
const SUR = 25;

/** La hauteur de chaque visage trouvé, en part de la hauteur de la photo. `g` : quelques centaines de pixels de côté. */
export const visages = (g: Gris, modele: ArrayBuffer): number[] => chercher(g, modele).filter((x) => x.q > SUR).map((x) => x.tete.s / g.hauteur);

/** Les endroits qui ressemblent à un visage, et leur note. */
export function chercher(g: Gris, modele: ArrayBuffer): { tete: Trouve; q: number }[] {
  const trier = lireModele(modele);
  const trouves: Trouve[] = [];
  const court = Math.min(g.largeur, g.hauteur);
  for (let s = Math.max(24, court * 0.12); s <= court; s *= 1.1) {
    const pas = Math.max(1, Math.floor(0.08 * s));
    const bord = Math.floor(s / 2 + 1);
    for (let r = bord; r <= g.hauteur - bord; r += pas)
      for (let c = bord; c <= g.largeur - bord; c += pas) {
        const q = trier(r, c, Math.floor(s), g);
        if (q > 0) trouves.push({ r, c, s, q });
      }
  }
  trouves.sort((a, b) => b.q - a.q);
  const groupes: { tete: Trouve; q: number }[] = [];
  for (const t of trouves) {
    const groupe = groupes.find((x) => recouvre(x.tete, t));
    if (groupe) groupe.q += t.q;
    else groupes.push({ tete: t, q: t.q });
  }
  return groupes;
}
