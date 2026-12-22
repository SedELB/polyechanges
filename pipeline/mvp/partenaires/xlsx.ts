import { inflateRawSync } from 'node:zlib';
import * as cheerio from 'cheerio';

/** Fichiers d'une archive zip, par nom (assez pour un .xlsx : méthodes « stocké » et « deflate »). */
function dezipper(b: Buffer): Map<string, Buffer> {
  const fin = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (fin < 0) throw new Error('xlsx : archive illisible');
  const fichiers = new Map<string, Buffer>();
  let p = b.readUInt32LE(fin + 16);
  for (let n = b.readUInt16LE(fin + 10); n > 0; n--) {
    const [methode, taille] = [b.readUInt16LE(p + 10), b.readUInt32LE(p + 20)];
    const [lNom, lExtra, lNote, local] = [b.readUInt16LE(p + 28), b.readUInt16LE(p + 30), b.readUInt16LE(p + 32), b.readUInt32LE(p + 42)];
    const debut = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
    const brut = b.subarray(debut, debut + taille);
    fichiers.set(b.toString('utf8', p + 46, p + 46 + lNom), methode === 0 ? brut : inflateRawSync(brut));
    p += 46 + lNom + lExtra + lNote;
  }
  return fichiers;
}

const colonne = (ref: string): number => [.../^[A-Z]+/.exec(ref)![0]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Rangées de texte d'une feuille d'un classeur Excel ; une cellule vide donne une chaîne vide. */
export function lireFeuille(classeur: Buffer, nom: string): string[][] {
  const zip = dezipper(classeur);
  const xml = (chemin: string) => cheerio.load(zip.get(chemin)?.toString('utf8') ?? '', { xml: true });
  const rid = xml('xl/workbook.xml')(`sheet[name="${nom}"]`).attr('r:id');
  const cible = rid && xml('xl/_rels/workbook.xml.rels')(`Relationship[Id="${rid}"]`).attr('Target');
  if (!cible) throw new Error(`xlsx : feuille ${nom} absente`);
  const $textes = xml('xl/sharedStrings.xml');
  const textes = $textes('si').toArray().map((s) => $textes(s).find('t').text());
  const $ = xml(`xl/${cible.replace(/^\/?(xl\/)?/, '')}`);
  return $('row').toArray().map((r) => {
    const rangee: string[] = [];
    for (const c of $(r).children('c').toArray()) {
      const v = $(c).children('v').text();
      rangee[colonne($(c).attr('r')!)] = $(c).attr('t') === 's' ? (textes[Number(v)] ?? '') : v || $(c).find('is t').text();
    }
    return Array.from(rangee, (c) => c ?? '');
  });
}
