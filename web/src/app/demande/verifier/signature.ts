/**
 * Reconnaît une page officielle (scan, photo ou PDF), puis dit quels champs sont remplis. Rien n'est « lu » : on superpose la page
 * vierge, et on compte l'encre en trop dans chaque champ. Pur calcul, dans le navigateur.
 */

/** Une image en niveaux de gris, 0 (noir) à 255 (blanc). */
export interface Gris {
  largeur: number;
  hauteur: number;
  pixels: Uint8ClampedArray | Uint8Array;
}

/** Un rectangle de la page vierge, en points depuis le coin du haut à gauche. */
export interface Zone {
  x: number;
  y: number;
  l: number;
  h: number;
}

export interface Modele {
  /** La page vierge, format lettre. */
  image: Gris;
  /** Le bloc à signer : le calage final se fait sur lui. */
  bloc: Zone;
  champs: Readonly<Record<string, Zone>>;
  /** Un endroit du même fond où personne n'écrit : son grain sert de comparaison. */
  temoin: Zone;
}

/** Largeur d'une page lettre, en points. */
const PAGE = { l: 612, h: 792 };
/** Sous cette ressemblance avec la page vierge, on dit ne pas la reconnaître. */
export const SEUIL_PAGE = 0.5;
/** Au-dessus, la page est bien calée : inutile de chercher plus loin. */
const SEUIL_SUR = 0.7;
/** Encre en trop pour qu'un champ compte comme rempli, en points carrés : un trait de stylo de 8 points. */
const SEUIL_ENCRE = 8;
/** Pour une case : sur le banc d'essai, une case vide mesure 0 et une case cochée 3 ou plus. */
const SEUIL_CASE = 2.5;
/** Part du fond vide prise pour de l'encre au-delà de laquelle on ne peut rien dire. */
const GRAIN_MAX = 0.004;

interface Encre {
  l: number;
  h: number;
  /** 0 = papier, 1 = trait bien noir ; l'ombre et la couleur du fond sont retirées. */
  v: Float32Array;
}

/** Page vierge (points) → image (pixels) : la matrice 3 × 3 d'une feuille vue sous n'importe quel angle, ligne par ligne. */
type Pose = readonly number[];

const produit = (p: Pose, q: Pose): Pose =>
  p.map((_, i) => p[3 * Math.floor(i / 3)] * q[i % 3] + p[3 * Math.floor(i / 3) + 1] * q[(i % 3) + 3] + p[3 * Math.floor(i / 3) + 2] * q[(i % 3) + 6]);

function projeter(q: Pose, x: number, y: number): { x: number; y: number } {
  const w = q[6] * x + q[7] * y + q[8];
  return { x: (q[0] * x + q[1] * y + q[2]) / w, y: (q[3] * x + q[4] * y + q[5]) / w };
}

function reduire(g: Gris, l: number): Gris {
  if (l >= g.largeur) return g;
  const k = g.largeur / l;
  const h = Math.max(1, Math.round(g.hauteur / k));
  const pixels = new Uint8ClampedArray(l * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * k);
    const y1 = Math.min(g.hauteur, Math.max(y0 + 1, Math.floor((y + 1) * k)));
    for (let x = 0; x < l; x++) {
      const x0 = Math.floor(x * k);
      const x1 = Math.min(g.largeur, Math.max(x0 + 1, Math.floor((x + 1) * k)));
      let t = 0;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) t += g.pixels[j * g.largeur + i];
      pixels[y * l + x] = t / ((y1 - y0) * (x1 - x0));
    }
  }
  return { largeur: l, hauteur: h, pixels };
}

/** Moyenne sur un carré de côté 2r + 1, par somme cumulée. */
function moyenne(v: ArrayLike<number>, l: number, h: number, r: number): Float32Array {
  const s = new Float64Array((l + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let ligne = 0;
    for (let x = 0; x < l; x++) {
      ligne += v[y * l + x];
      s[(y + 1) * (l + 1) + x + 1] = s[y * (l + 1) + x + 1] + ligne;
    }
  }
  const sortie = new Float32Array(l * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < l; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(l, x + r + 1);
      const somme = s[y1 * (l + 1) + x1] - s[y0 * (l + 1) + x1] - s[y1 * (l + 1) + x0] + s[y0 * (l + 1) + x0];
      sortie[y * l + x] = somme / ((y1 - y0) * (x1 - x0));
    }
  }
  return sortie;
}

/** Le fond autour d'un pixel est la moyenne de son voisinage ; l'encre est ce qui est plus foncé que lui. */
function encre(g: Gris, rayon: number, flou: number): Encre {
  const { largeur: l, hauteur: h, pixels } = g;
  const fond = moyenne(pixels, l, h, Math.max(2, Math.round(rayon)));
  const v = new Float32Array(l * h);
  for (let i = 0; i < v.length; i++) v[i] = Math.min(1, Math.max(0, (fond[i] - pixels[i]) / Math.max(40, fond[i])));
  return { l, h, v: flou > 0 ? moyenne(v, l, h, flou) : v };
}

function lire(e: Encre, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 + 1 >= e.l || y0 + 1 >= e.h) return 0;
  const fx = x - x0;
  const fy = y - y0;
  const i = y0 * e.l + x0;
  return (e.v[i] * (1 - fx) + e.v[i + 1] * fx) * (1 - fy) + (e.v[i + e.l] * (1 - fx) + e.v[i + e.l + 1] * fx) * fy;
}

/** Des points de la page vierge et leur encre, à retrouver dans l'image. */
interface Points {
  x: Float32Array;
  y: Float32Array;
  v: Float32Array;
  /** Racine de la somme des carrés, après retrait de la moyenne. */
  norme: number;
}

function points(e: Encre, zone: Zone, pas: number): Points {
  const k = e.l / PAGE.l;
  const xs: number[] = [];
  const ys: number[] = [];
  const vs: number[] = [];
  for (let y = zone.y; y < zone.y + zone.h; y += pas)
    for (let x = zone.x; x < zone.x + zone.l; x += pas) {
      xs.push(x);
      ys.push(y);
      vs.push(lire(e, x * k, y * k));
    }
  const m = vs.reduce((t, v) => t + v, 0) / vs.length;
  const v = Float32Array.from(vs, (x) => x - m);
  return { x: Float32Array.from(xs), y: Float32Array.from(ys), v, norme: Math.sqrt(v.reduce((t, x) => t + x * x, 0)) };
}

/** Ressemblance entre -1 et 1 des points posés dans l'image (`k` : pixels de cette image réduite pour un pixel de la pose). */
function ressemblance(p: Points, e: Encre, q: Pose, k: number): number {
  let s = 0;
  let s2 = 0;
  let sv = 0;
  const n = p.x.length;
  for (let i = 0; i < n; i++) {
    const x = p.x[i];
    const y = p.y[i];
    const f = k / (q[6] * x + q[7] * y + q[8]);
    const w = lire(e, (q[0] * x + q[1] * y + q[2]) * f, (q[3] * x + q[4] * y + q[5]) * f);
    s += w;
    s2 += w * w;
    sv += w * p.v[i];
  }
  const norme = Math.sqrt(Math.max(1e-9, s2 - (s * s) / n));
  return sv / (norme * p.norme || 1);
}

/** Quelques points répartis au hasard (toujours le même) : assez pour écarter vite les mauvaises positions. */
function echantillon(p: Points, n: number): Points {
  let g = 7;
  const ordre = Array.from(p.v, (_, i) => ({ i, r: (g = (g * 16807) % 2147483647) })).sort((a, b) => a.r - b.r);
  const pris = ordre.slice(0, n).map(({ i }) => i);
  const m = pris.reduce((t, i) => t + p.v[i], 0) / pris.length;
  const v = Float32Array.from(pris, (i) => p.v[i] - m);
  return { x: Float32Array.from(pris, (i) => p.x[i]), y: Float32Array.from(pris, (i) => p.y[i]), v, norme: Math.sqrt(v.reduce((t, x) => t + x * x, 0)) };
}

/** Comme `ressemblance`, au pixel le plus proche, pour une page tournée et mise à l'échelle une fois puis glissée partout. */
function glisser(p: Points, e: Encre, q: Pose, k: number, x0: number, x1: number, y0: number, y1: number): { tx: number; ty: number; note: number } {
  const n = p.x.length;
  const dx = new Int32Array(n);
  const dy = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    dx[i] = Math.round((q[0] * p.x[i] + q[1] * p.y[i]) * k);
    dy[i] = Math.round((q[3] * p.x[i] + q[4] * p.y[i]) * k);
  }
  let mieux = { tx: 0, ty: 0, note: -1 };
  for (let ty = Math.round(y0 * k); ty <= y1 * k; ty++)
    for (let tx = Math.round(x0 * k); tx <= x1 * k; tx++) {
      let s = 0;
      let s2 = 0;
      let sv = 0;
      for (let i = 0; i < n; i++) {
        const x = dx[i] + tx;
        const y = dy[i] + ty;
        if (x < 0 || y < 0 || x >= e.l || y >= e.h) continue;
        const w = e.v[y * e.l + x];
        s += w;
        s2 += w * w;
        sv += w * p.v[i];
      }
      const note = sv / (Math.sqrt(Math.max(1e-9, s2 - (s * s) / n)) * p.norme || 1);
      if (note > mieux.note) mieux = { tx: tx / k, ty: ty / k, note };
    }
  return mieux;
}

const estCase = (z: Zone): boolean => z.l < 20;
const DECALAGES = [-2, -1, 0, 1, 2].flatMap((dx) => [-2, -1, 0, 1, 2].map((dy) => [dx, dy] as const));

interface Calage {
  pose: Pose;
  note: number;
}

/** Les petits mouvements de la feuille autour d'un point : glisser, tourner, agrandir, étirer, et s'il s'agit d'une photo, basculer. */
function mouvements(c: { x: number; y: number }, t: number, m: number, bascule: boolean): Pose[] {
  const autour = (p: Pose): Pose => produit(produit([1, 0, c.x, 0, 1, c.y, 0, 0, 1], p), [1, 0, -c.x, 0, 1, -c.y, 0, 0, 1]);
  return [-1, 1].flatMap((s) => {
    const n = s * m;
    const g = n / 300;
    const liste: Pose[] = [
      [1, 0, s * t, 0, 1, 0, 0, 0, 1],
      [1, 0, 0, 0, 1, s * t, 0, 0, 1],
      [1 + n, 0, 0, 0, 1 + n, 0, 0, 0, 1],
      [1, -n, 0, n, 1, 0, 0, 0, 1],
      [1 + n, 0, 0, 0, 1, 0, 0, 0, 1],
      [1, n, 0, 0, 1, 0, 0, 0, 1],
    ];
    if (bascule) liste.push([1, 0, 0, 0, 1, 0, g, 0, 1], [1, 0, 0, 0, 1, 0, 0, g, 1]);
    return liste.map(autour);
  });
}

/** Garde chaque petit mouvement qui améliore la ressemblance ; quand aucun n'aide, en essaie de plus petits. `t` : en points. */
function affiner(p: Points, e: Encre, k: number, depart: Pose, centre: { x: number; y: number }, t: number, m: number, bascule: boolean, fin: number): Calage {
  let pose = depart;
  let note = ressemblance(p, e, pose, k);
  while (t > fin) {
    let mieux = false;
    for (const mouvement of mouvements(centre, t, m, bascule)) {
      const q = produit(pose, mouvement);
      const n = ressemblance(p, e, q, k);
      if (n > note + 1e-4) {
        note = n;
        pose = q;
        mieux = true;
      }
    }
    if (!mieux) {
      t /= 2;
      m /= 2;
    }
  }
  return { pose, note };
}

const CENTRE = { x: PAGE.l / 2, y: PAGE.h / 2 };
const TOUTE: Zone = { x: 24, y: 24, l: PAGE.l - 48, h: PAGE.h - 48 };
const degres = (d: number) => (d * Math.PI) / 180;

const PENCHEES: Pose[] = [
  [3e-4, 0],
  [-3e-4, 0],
  [0, 3e-4],
  [0, -3e-4],
].map(([g, h]) => produit(produit([1, 0, CENTRE.x, 0, 1, CENTRE.y, 0, 0, 1], [1, 0, 0, 0, 1, 0, g, h, 1]), [1, 0, -CENTRE.x, 0, 1, -CENTRE.y, 0, 0, 1]));

/** Pose la page vierge sur l'image, du plus grossier au plus fin. `large` : page de loin, de biais, ou tournée d'un quart de tour. */
function caler(page: Gris, modele: Modele, large: boolean): Calage | null {
  // Pixels de l'image pour un point, si la page la remplit.
  const plein = Math.sqrt((page.largeur * page.hauteur) / (PAGE.l * PAGE.h));
  const a = (points_: number, rayon: number, flou: number) => {
    const e = encre(reduire(page, Math.max(40, Math.round(page.largeur / (points_ * plein)))), rayon, flou);
    return { e, k: e.l / page.largeur };
  };
  // 1. 6 points par pixel : partout, à plusieurs tailles et angles.
  const six = a(6, 8, 1);
  const vierge6 = encre(reduire(modele.image, 102), 8, 1);
  const quelques = echantillon(points(vierge6, TOUTE, 8), 450);
  const echelles = large ? [1.05, 0.97, 0.9, 0.83, 0.77, 0.71, 0.65, 0.6, 0.55] : [1.05, 1, 0.95];
  const angles = large ? [-6, -2, 2, 6] : [-3, 0, 3];
  const pistes: Calage[] = [];
  for (const quart of large ? [0, 90, 180, 270] : [0]) {
    const couche = quart % 180 !== 0;
    const base = couche ? Math.min(page.largeur / PAGE.h, page.hauteur / PAGE.l) : Math.min(page.largeur / PAGE.l, page.hauteur / PAGE.h);
    for (const f of echelles)
      for (const angle of angles) {
        const s = base * f;
        const c = Math.cos(degres(quart + angle)) * s;
        const n = Math.sin(degres(quart + angle)) * s;
        // Le centre de la page reste dans l'image, à une demi-page du bord moins une marge.
        const dl = ((couche ? PAGE.h : PAGE.l) * s) / 2 - 0.1 * page.largeur;
        const dh = ((couche ? PAGE.l : PAGE.h) * s) / 2 - 0.1 * page.hauteur;
        const ox = c * CENTRE.x - n * CENTRE.y;
        const oy = n * CENTRE.x + c * CENTRE.y;
        const { tx, ty, note } = glisser(quelques, six.e, [c, -n, 0, n, c, 0, 0, 0, 1], six.k, dl - ox, page.largeur - dl - ox, dh - oy, page.hauteur - dh - oy);
        pistes.push({ pose: [c, -n, tx, n, c, ty, 0, 0, 1], note });
      }
  }
  pistes.sort((x, y) => y.note - x.note);
  const meilleures = (l: Calage[]) => l.sort((x, y) => y.note - x.note);
  const tout6 = points(vierge6, TOUTE, 8);
  // Une photo de biais ne ressemble à aucune page droite : chaque piste part aussi penchée de chaque côté.
  const departs = large ? pistes.slice(0, 10).flatMap((q) => [q.pose, ...PENCHEES.map((p) => produit(q.pose, p))]) : pistes.slice(0, 4).map((q) => q.pose);
  const grossieres = meilleures(departs.map((q) => affiner(tout6, six.e, six.k, q, CENTRE, 6, 0.03, large, 0.7)));

  // 2. 2 points par pixel, toute la page.
  const deux = a(2, 8, 1);
  const tout2 = points(encre(reduire(modele.image, 306), 8, 1), TOUTE, 6);
  const calees = meilleures(grossieres.slice(0, 2).map((q) => affiner(tout2, deux.e, deux.k, q.pose, CENTRE, 3, 0.01, large, 0.2)));
  if (!calees[0]) return null;

  // 3. 1 point par pixel, le bloc à signer seulement : une feuille n'est jamais bien plate.
  const un = a(1, 10, 1);
  const { bloc } = modele;
  return affiner(points(encre(reduire(modele.image, 612), 10, 1), bloc, 2), un.e, un.k, calees[0].pose, { x: bloc.x + bloc.l / 2, y: bloc.y + bloc.h / 2 }, 2, 0.01, large, 0.1);
}

/** L'encre de la page dans une zone, sans celle de la page vierge : en points carrés, et en part de la zone. `dx`, `dy` : décalage essayé, en points. */
function encreEnTrop(page: Encre, kp: number, vierge: Encre, pose: Pose, z: Zone, dx = 0, dy = 0): { aire: number; part: number } {
  const kv = vierge.l / PAGE.l;
  const pas = 0.5;
  let n = 0;
  let total = 0;
  for (let y = z.y; y < z.y + z.h; y += pas)
    for (let x = z.x; x < z.x + z.l; x += pas) {
      total++;
      if (lire(vierge, x * kv, y * kv) > 0.06) continue;
      const p = projeter(pose, x + dx, y + dy);
      if (lire(page, p.x * kp, p.y * kp) > 0.2) n++;
    }
  return { aire: n * pas * pas, part: n / total };
}

export interface ChampsLus {
  /** Ressemblance avec la page vierge, de 0 à 1. */
  note: number;
  /** `null` : l'image est trop brouillée pour le dire. */
  remplis: Record<string, boolean> | null;
  /** Encre comptée dans chaque champ : sert aux essais. */
  aires: Record<string, number>;
}

/** Les champs remplis d'une page signée, ou `null` si ce n'est pas la page attendue. `photo` : cherche aussi une page de travers ou loin. */
export function champsRemplis(page: Gris, modele: Modele, photo: boolean): ChampsLus | null {
  let cale = caler(page, modele, false);
  if (photo && (!cale || cale.note < SEUIL_SUR)) {
    const large = caler(page, modele, true);
    if (large && (!cale || large.note > cale.note)) cale = large;
  }
  if (!cale || cale.note < SEUIL_PAGE) return null;
  const { pose, note } = cale;

  // 2 pixels par point autour du bloc à signer.
  const { bloc } = modele;
  const gauche = projeter(pose, bloc.x, bloc.y + bloc.h / 2);
  const droite = projeter(pose, bloc.x + bloc.l, bloc.y + bloc.h / 2);
  const s = Math.hypot(droite.x - gauche.x, droite.y - gauche.y) / bloc.l;
  const reduite = reduire(page, Math.min(page.largeur, Math.round((page.largeur / s) * 2)));
  const vierge = encre(reduire(modele.image, 1224), 28, 3);
  // Un scan tramé a des points partout : on les fond, et s'il en reste trop on ne se prononce pas.
  for (const flou of [0, 1, 2]) {
    const nette = encre(reduite, 28, flou);
    const mesurer = (z: Zone) => encreEnTrop(nette, nette.l / page.largeur, vierge, pose, z);
    const grain = mesurer(modele.temoin).part;
    if (grain > GRAIN_MAX) continue;
    const aires = Object.fromEntries(
      Object.entries(modele.champs).map(([nom, z]) => {
        // Une case mal calée d'un point montre son propre contour : on garde le décalage où il en dépasse le moins.
        const aire = estCase(z) ? Math.min(...DECALAGES.map(([dx, dy]) => encreEnTrop(nette, nette.l / page.largeur, vierge, pose, z, dx, dy).aire)) : mesurer(z).aire;
        return [nom, Math.max(0, aire - grain * z.l * z.h)];
      }),
    );
    return { note, aires, remplis: Object.fromEntries(Object.entries(aires).map(([nom, a]) => [nom, a >= (estCase(modele.champs[nom]) ? SEUIL_CASE : SEUIL_ENCRE)])) };
  }
  return { note, aires: {}, remplis: null };
}
