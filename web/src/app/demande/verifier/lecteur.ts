import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { IdFichier } from '@shared/mvp';
import type { PDFPageProxy } from 'pdfjs-dist';
import { firstValueFrom } from 'rxjs';
import type { Lu } from './lu';
import { CONTRAT, GUIDE, PROJET } from './modeles';
import type { LecteurImages } from './ocr';
import type { ChampsLus, Gris, Modele } from './signature';

const VISAGES = 'modeles/visages.bin';
/** Côté le plus long d'une image étudiée : assez pour voir une signature, assez peu pour un téléphone. */
const COTE_MAX = 2200;
/** Côté le plus long d'une page à lire : 200 points par pouce sur une feuille, assez pour un relevé. */
const COTE_TEXTE = 2200;
/** Les sigles d'un contrat sont écrits en petit. */
const COTE_CONTRAT = 3000;
/** Une page qui a moins de lettres que ça est une image. */
const TEXTE_MIN = 40;
/** Pages d'un PDF où chercher la page signée, ou lire du texte. */
const PAGES_MAX = 12;

/** Où en est une lecture : la part faite, de 0 à 1, et ce que le site regarde. */
export type Suivi = (part: number, quoi: string) => void;
const RIEN: Suivi = () => undefined;
/** Le même suivi, pour un bout seulement du travail. */
const entre = (suivi: Suivi, debut: number, fin: number, quoi: string) => (part: number) => suivi(debut + (fin - debut) * part, quoi);

const estPdf = (f: Blob): Promise<boolean> => f.slice(0, 1024).text().then((t) => t.includes('%PDF-'));

/** Lit un fichier ajouté, dans le navigateur : rien n'est envoyé. Tout ce qui sert à lire ne se charge qu'au premier fichier. */
@Injectable({ providedIn: 'root' })
export class LecteurFichiers {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  async lire(id: IdFichier, fichier: Blob, suivi: Suivi = RIEN): Promise<Lu> {
    try {
      suivi(0.05, 'Ouverture du fichier');
      const pdf = await estPdf(fichier);
      if (id === 'contrat' || id === 'guide' || id === 'projet') return await this.signature(id, fichier, pdf, suivi);
      if (id === 'photo') return await this.photo(fichier, suivi);
      if (id === 'cv' || id === 'lettre') {
        if (!pdf) return { genre: 'texte', texte: await texteWord(fichier) };
      }
      return await this.texte(fichier, pdf, suivi);
    } catch {
      return { genre: 'illisible' };
    }
  }

  private async signature(id: 'contrat' | 'guide' | 'projet', fichier: Blob, pdf: boolean, suivi: Suivi): Promise<Lu> {
    const page = { contrat: CONTRAT, guide: GUIDE, projet: PROJET }[id];
    const [pages, vierge] = await Promise.all([
      pdf ? pagesEnGris(fichier, entre(suivi, 0.05, 0.3, 'Lecture des pages')) : dessiner(fichier, COTE_MAX).then((t) => [enGris(t)]),
      firstValueFrom(this.http.get(page.fichier, { responseType: 'blob' })).then((b) => dessiner(b, COTE_MAX)),
    ]);
    suivi(id === 'contrat' ? 0.35 : 0.5, 'Recherche de ta signature');
    const lu = await caler(pages, { ...page, image: enGris(vierge) }, !pdf || pages.some((p) => p.largeur > p.hauteur));
    const texte = id === 'contrat' && lu ? await this.texteDessine(fichier, pdf, entre(suivi, 0.6, 0.98, 'Lecture des cours')) : undefined;
    return { genre: 'signature', reconnue: lu !== null, champs: lu?.remplis ?? null, ...(texte && { texte }) };
  }

  private async photo(fichier: Blob, suivi: Suivi): Promise<Lu> {
    suivi(0.4, 'Recherche de ton visage');
    const { width: largeur, height: hauteur, toile } = await dessiner(fichier, 480);
    let trouves: number[] | null = null;
    try {
      const [{ visages }, modele] = await Promise.all([import('./visage'), firstValueFrom(this.http.get(VISAGES, { responseType: 'arraybuffer' }))]);
      trouves = visages(enGris({ toile }), modele);
    } catch {
      // Sans le modèle, l'étudiant regarde lui-même.
    }
    return { genre: 'photo', largeur, hauteur, visages: trouves };
  }

  /** Ce qui est écrit sur le contrat, lu comme une image : les réponses d'un formulaire PDF ne sont pas dans son texte. */
  private async texteDessine(fichier: Blob, pdf: boolean, suivi: (part: number) => void): Promise<string> {
    try {
      const lecteur = await (await import('./ocr')).ouvrirLecteur(this.document.baseURI);
      try {
        const pages = pdf ? await pagesDessinees(fichier, COTE_CONTRAT) : [(await dessiner(fichier, COTE_CONTRAT)).toile];
        let texte = '';
        const lues = pages.slice(0, 2);
        for (const [i, page] of lues.entries()) texte += `${await lecteur.lire(page, (part) => suivi((i + part) / lues.length))}\f`;
        return texte;
      } finally {
        lecteur.fermer();
      }
    } catch {
      return '';
    }
  }

  /** Le texte de chaque page. Une page sans texte est une image, comme le bulletin de Poly une fois imprimé en PDF : on la lit. */
  private async texte(fichier: Blob, pdf: boolean, suivi: Suivi): Promise<Lu> {
    let lecteur: LecteurImages | null = null;
    const lireImage = async (page: HTMLCanvasElement, avance: (part: number) => void): Promise<string> => {
      try {
        lecteur ??= await (await import('./ocr')).ouvrirLecteur(this.document.baseURI);
        return await lecteur.lire(page, avance);
      } catch {
        // Le lecteur ne s'est pas chargé : l'étudiant regarde lui-même.
        return '';
      }
    };
    try {
      if (!pdf) return { genre: 'texte', texte: await lireImage((await dessiner(fichier, COTE_TEXTE)).toile, entre(suivi, 0.1, 0.98, 'Lecture du texte')), image: true };
      const document = await ouvrir(fichier);
      try {
        const pages: string[] = [];
        let image = false;
        const total = Math.min(document.numPages, PAGES_MAX);
        for (let n = 1; n <= total; n++) {
          const avance = entre(suivi, 0.1 + (0.88 * (n - 1)) / total, 0.1 + (0.88 * n) / total, total > 1 ? `Lecture de la page ${n} sur ${total}` : 'Lecture du texte');
          avance(0);
          const page = await document.getPage(n);
          const texte = lignes((await page.getTextContent()).items);
          if (texte.length >= TEXTE_MIN) pages.push(texte);
          else {
            image = true;
            pages.push(await lireImage(await dessinerPage(page, COTE_TEXTE), avance));
          }
        }
        return { genre: 'texte', texte: pages.join('\f'), image };
      } finally {
        void document.destroy();
      }
    } finally {
      // Sans annotation, TypeScript croit que la fermeture n'a rien changé.
      (lecteur as LecteurImages | null)?.fermer();
    }
  }
}

/** Le texte d'une page, une ligne par ligne imprimée : un relevé est un tableau, et ses colonnes n'arrivent pas dans l'ordre. */
export function lignes(morceaux: readonly unknown[]): string {
  const mots = morceaux.flatMap((m) => {
    const { str, transform } = m as { str?: string; transform?: number[] };
    return str?.trim() && transform ? [{ texte: str.trim(), x: transform[4], y: transform[5] }] : [];
  });
  mots.sort((a, b) => b.y - a.y);
  const rangs: { y: number; mots: typeof mots }[] = [];
  for (const mot of mots) {
    const rang = rangs.at(-1);
    if (rang && Math.abs(rang.y - mot.y) < 3) rang.mots.push(mot);
    else rangs.push({ y: mot.y, mots: [mot] });
  }
  return rangs.map((r) => r.mots.sort((a, b) => a.x - b.x).map((m) => m.texte).join(' ')).join('\n');
}

async function ouvrir(fichier: Blob) {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
  GlobalWorkerOptions.workerPort ??= new Worker(new URL('./pdf.worker', import.meta.url), { type: 'module' });
  return getDocument({ data: await fichier.arrayBuffer(), isEvalSupported: false }).promise;
}

function nouvelleToile(largeur: number, hauteur: number) {
  const toile = document.createElement('canvas');
  toile.width = Math.max(1, Math.round(largeur));
  toile.height = Math.max(1, Math.round(hauteur));
  const dessin = toile.getContext('2d', { willReadFrequently: true });
  if (!dessin) throw new Error('canvas indisponible');
  dessin.fillStyle = '#fff';
  dessin.fillRect(0, 0, toile.width, toile.height);
  return { toile, dessin };
}

async function dessinerPage(page: PDFPageProxy, cote: number, agrandir = Infinity): Promise<HTMLCanvasElement> {
  const nature = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(agrandir, cote / Math.max(nature.width, nature.height)) });
  const { toile, dessin } = nouvelleToile(viewport.width, viewport.height);
  await page.render({ canvasContext: dessin, viewport }).promise;
  return toile;
}

async function pagesDessinees(fichier: Blob, cote: number): Promise<HTMLCanvasElement[]> {
  const pdf = await ouvrir(fichier);
  try {
    const pages: HTMLCanvasElement[] = [];
    for (let n = 1; n <= Math.min(pdf.numPages, 2); n++) pages.push(await dessinerPage(await pdf.getPage(n), cote));
    return pages;
  } finally {
    void pdf.destroy();
  }
}

/** Le texte d'un document Word (.docx) : une archive ZIP, avec un paragraphe par ligne. Un vieux .doc ne se lit pas ici : le texte reste vide. */
export async function texteWord(fichier: Blob): Promise<string> {
  const octets = new Uint8Array(await fichier.arrayBuffer());
  if (octets[0] !== 0x50 || octets[1] !== 0x4b) return '';
  const { unzipSync, strFromU8 } = await import('fflate');
  const parties = unzipSync(octets, { filter: (f) => /^word\/(?:document|header\d*|footer\d*)\.xml$/.test(f.name) });
  const lire = (xml: string): string =>
    xml
      // Une zone de texte est écrite deux fois : la deuxième sert aux vieux Word.
      .replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '')
      .replace(/<w:(?:tab|br)\b[^>]*>/g, ' ')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&(?:lt|gt|quot|apos|amp);/g, (e) => ({ '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' })[e]!);
  return Object.values(parties).map((p) => lire(strFromU8(p))).join('\n');
}

async function pagesEnGris(fichier: Blob, suivi: (part: number) => void): Promise<Gris[]> {
  const pdf = await ouvrir(fichier);
  try {
    const pages: Gris[] = [];
    const total = Math.min(pdf.numPages, PAGES_MAX);
    for (let n = 1; n <= total; n++) {
      pages.push(enGris({ toile: await dessinerPage(await pdf.getPage(n), COTE_MAX, 2.2) }));
      suivi(n / total);
    }
    return pages;
  } finally {
    void pdf.destroy();
  }
}

/** Dessine une image, réduite à `cote` pixels au plus ; `width` et `height` restent ceux de l'original, dans le sens où il se lit. */
async function dessiner(fichier: Blob, cote: number) {
  const image = await createImageBitmap(fichier);
  const { width, height } = image;
  const k = Math.min(1, cote / Math.max(width, height));
  const { toile, dessin } = nouvelleToile(width * k, height * k);
  dessin.imageSmoothingQuality = 'high';
  dessin.drawImage(image, 0, 0, toile.width, toile.height);
  image.close();
  return { width, height, toile };
}

function enGris({ toile }: { toile: HTMLCanvasElement }): Gris {
  const { width: largeur, height: hauteur } = toile;
  const { data } = toile.getContext('2d')!.getImageData(0, 0, largeur, hauteur);
  const pixels = new Uint8ClampedArray(largeur * hauteur);
  for (let i = 0; i < pixels.length; i++) pixels[i] = 0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2];
  return { largeur, hauteur, pixels };
}

function caler(pages: Gris[], modele: Modele, photo: boolean): Promise<ChampsLus | null> {
  return new Promise((resolve, reject) => {
    const ouvrier = new Worker(new URL('./signature.worker', import.meta.url), { type: 'module' });
    const finir = (suite: () => void) => (ouvrier.terminate(), suite());
    ouvrier.onmessage = ({ data }: MessageEvent<ChampsLus | null>) => finir(() => resolve(data));
    ouvrier.onerror = (e) => finir(() => reject(new Error(e.message)));
    ouvrier.postMessage({ pages, modele, photo });
  });
}
