import { readFileSync } from 'node:fs';
import { getDocumentProxy } from 'unpdf';
import { describe, expect, it } from 'vitest';

const PDF = new URL('../../web/public/documents/contrat-etudes-hors-quebec.pdf', import.meta.url);

/**
 * Le site écrit par-dessus le formulaire de Poly, à des endroits fixes (`web/src/app/demande/formulaire.ts`). Si Poly change
 * son formulaire, ce test échoue tant que les endroits n'ont pas été revus.
 */
describe('le formulaire vierge du contrat d’études', async () => {
  const pdf = await getDocumentProxy(new Uint8Array(readFileSync(PDF)));
  const page = await pdf.getPage(1);
  const textes = (await page.getTextContent()).items.flatMap((i) =>
    'str' in i && i.str.trim() ? [{ texte: i.str.trim(), x: Math.round(i.transform[4]), y: Math.round(792 - i.transform[5]) }] : [],
  );

  it('est une page de format lettre, sans nom de personne', async () => {
    expect(pdf.numPages).toBe(1);
    expect(page.view).toEqual([0, 0, 612, 792]);
    const { info } = await pdf.getMetadata();
    expect(info).not.toHaveProperty('Author');
    expect(info).not.toHaveProperty('Creator');
  });

  it('a ses étiquettes là où le site les attend', () => {
    const places: [string, number, number][] = [
      ['Nom :', 33, 156],
      ['Prénom', 262, 156],
      ['Matricule', 463, 156],
      ['Programme', 33, 171],
      ['Établissement d’accueil', 33, 225],
      ['Pays', 33, 240],
      ['Trimestre d’échange', 370, 240],
      ['Titre du cours', 136, 297],
      ['Titre du cours', 412, 297],
      ['Total', 228, 605],
      ['Total', 493, 605],
    ];
    for (const [texte, x, y] of places) expect(textes).toContainEqual({ texte, x, y });
  });
});
