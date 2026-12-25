import type { Worker as Ouvrier } from 'tesseract.js';

/** Le lecteur de texte et son modèle français, servis par le site : une image ne part jamais ailleurs. */
const DOSSIER = 'lecture';
/** En dessous, Tesseract n'a rien lu d'utile : la page est de côté, à l'envers, ou n'est pas du texte. */
const CONFIANCE_MIN = 60;
/** Tout ce qui est plus clair que cette part du papier autour devient blanc. Plus bas, les lettres fines d'un scan s'effacent avec le filigrane. */
const BLANC = 0.93;
/** Et tout ce qui est plus foncé devient noir. */
const NOIR = 0.25;
/** Un endroit plus sombre que cette part du papier est la table autour de la feuille : il devient blanc aussi. */
const TABLE = 0.62;

export interface LecteurImages {
  /** Le texte d'une page, une ligne par ligne imprimée ; vide si elle ne se lit dans aucun sens. */
  lire(page: HTMLCanvasElement, suivi?: (part: number) => void): Promise<string>;
  fermer(): void;
}

/** Ouvre le lecteur de texte des images. Environ 2 Mo, au premier scan seulement. */
export async function ouvrirLecteur(base: string): Promise<LecteurImages> {
  // Une fois le site construit, ce paquet CommonJS n'a plus que son export par défaut.
  const { default: tesseract } = await import('tesseract.js');
  const { createWorker, OEM, PSM } = tesseract;
  const dossier = new URL(DOSSIER, base).href;
  let suivre: ((part: number) => void) | undefined;
  const ouvrier: Ouvrier = await createWorker('fra', OEM.LSTM_ONLY, {
    workerPath: `${dossier}/worker.min.js`,
    corePath: dossier,
    langPath: dossier,
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: (m) => {
      if (m.status === 'recognizing text') suivre?.(m.progress);
    },
    // L'erreur arrive déjà par la promesse.
    errorHandler: () => undefined,
  });
  // Un relevé est un tableau : lu comme un seul bloc, chaque cours garde ses crédits et sa note sur sa ligne.
  await ouvrier.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
  /** Le sens de la dernière page lue : les suivantes sont presque toujours tournées pareil. */
  let sens = 0;

  return {
    async lire(page, suivi) {
      suivre = suivi;
      const nette = nettoyer(page);
      for (const angle of [sens, ...[0, 90, 270, 180].filter((a) => a !== sens)]) {
        const { data } = await ouvrier.recognize(tourner(nette, angle), { rotateAuto: true });
        if (data.confidence < CONFIANCE_MIN) continue;
        sens = angle;
        return data.text;
      }
      return '';
    },
    fermer: () => void ouvrier.terminate(),
  };
}

function tourner(page: HTMLCanvasElement, angle: number): HTMLCanvasElement {
  if (angle === 0) return page;
  const toile = document.createElement('canvas');
  const couche = angle !== 180;
  toile.width = couche ? page.height : page.width;
  toile.height = couche ? page.width : page.height;
  const dessin = toile.getContext('2d')!;
  dessin.translate(toile.width / 2, toile.height / 2);
  dessin.rotate((angle * Math.PI) / 180);
  dessin.drawImage(page, -page.width / 2, -page.height / 2);
  return toile;
}

/** Met la page en noir sur blanc : enlève l'ombre d'une photo et pâlit le filigrane. */
function nettoyer(page: HTMLCanvasElement): HTMLCanvasElement {
  const { width: l, height: h } = page;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const dessin = toile.getContext('2d')!;
  dessin.drawImage(page, 0, 0);
  const image = dessin.getImageData(0, 0, l, h);
  const d = image.data;
  const gris = new Uint8ClampedArray(l * h);
  for (let i = 0; i < gris.length; i++) gris[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];

  const papier = fond(gris, l, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < l; x++) {
      const i = y * l + x;
      const clair = papier(x, y);
      const v = clair === 0 ? 255 : 255 * Math.min(1, Math.max(0, (gris[i] / clair - NOIR) / (BLANC - NOIR)));
      d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v;
      d[4 * i + 3] = 255;
    }
  dessin.putImageData(image, 0, 0);
  return toile;
}

const BLOC = 24;
/** La clarté du papier autour de chaque point : la plus claire de chaque carreau, adoucie avec ses voisins. `0` hors de la feuille. */
function fond(gris: Uint8ClampedArray, l: number, h: number): (x: number, y: number) => number {
  const cl = Math.ceil(l / BLOC);
  const ch = Math.ceil(h / BLOC);
  const clairs = new Float32Array(cl * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const c = Math.floor(y / BLOC) * cl + Math.floor(x / BLOC);
    if (gris[y * l + x] > clairs[c]) clairs[c] = gris[y * l + x];
  }
  const doux = new Float32Array(cl * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cl; x++) {
    let somme = 0;
    let n = 0;
    for (let j = Math.max(0, y - 1); j <= Math.min(ch - 1, y + 1); j++)
      for (let i = Math.max(0, x - 1); i <= Math.min(cl - 1, x + 1); i++) (somme += clairs[j * cl + i]), n++;
    doux[y * cl + x] = somme / n;
  }
  const feuille = doux.slice().sort()[Math.floor(doux.length * 0.8)];
  const bas = Math.max(40, feuille * TABLE);
  for (let c = 0; c < doux.length; c++) if (doux[c] < bas) doux[c] = 0;
  return (x, y) => doux[Math.floor(y / BLOC) * cl + Math.floor(x / BLOC)];
}
