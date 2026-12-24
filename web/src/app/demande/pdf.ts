import { PDFDocument, type PDFFont, type PDFPage, PDFName, PDFString, rgb, StandardFonts } from 'pdf-lib';
import { type Contrat, nombre } from './contrat';
import { PAGE, PIED, textesDuContrat } from './formulaire';
import { couper, largeur, lettres } from './lettres';

/** Ce fichier et la bibliothèque PDF ne se téléchargent qu'au moment de faire un document (`import()`). */

const ENCRE = rgb(0.05, 0.2, 0.5);

/** Le formulaire vierge de Poly, avec les réponses écrites par-dessus. */
export async function remplirContrat(vierge: ArrayBuffer, c: Contrat): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.load(vierge);
  const page = pdf.getPage(0);
  const police = await pdf.embedFont(StandardFonts.Helvetica);
  for (const t of textesDuContrat(c)) {
    page.drawText(t.texte, {
      x: t.x - (t.centre ? largeur(t.texte, t.taille) / 2 : 0),
      y: PAGE.hauteur - t.y - t.taille * PIED,
      size: t.taille,
      font: police,
      color: ENCRE,
    });
  }
  pdf.setTitle(`Contrat d’études hors Québec, ${c.universite}, ${c.trimestre.libelle}`);
  return new Uint8Array(await pdf.save());
}

/** Les colonnes du tableau : celles du gabarit de Poly, plus les heures que le guide demande. */
const COLONNES = [
  { titre: 'Sigle', largeur: 66 },
  { titre: 'Titre du cours', largeur: 138 },
  { titre: 'Unités', largeur: 36 },
  { titre: 'Charge publiée', largeur: 96 },
  { titre: 'Page', largeur: 50 },
  { titre: 'Sigle', largeur: 54 },
  { titre: 'Titre du cours', largeur: 138 },
  { titre: 'Crédits', largeur: 38 },
  { titre: 'Heures', largeur: 52 },
  { titre: 'Page', largeur: 52 },
] as const;
const COLONNES_HOTE = 5;
const MARGE = 36;
const CORPS = 8;
const INTERLIGNE = 10;
const RETRAIT = 3;
const LETTRE_COUCHEE: [number, number] = [792, 612];

interface Cellule {
  lignes: string[];
  lien: string | null;
}

/** Le tableau descriptif des cours : ce que la personne responsable des échanges doit pouvoir vérifier. */
export async function tableauDescriptif(c: Contrat): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.create();
  const normale = await pdf.embedFont(StandardFonts.Helvetica);
  const grasse = await pdf.embedFont(StandardFonts.HelveticaBold);
  const noir = rgb(0, 0, 0);
  const gris = rgb(0.6, 0.6, 0.6);
  let page!: PDFPage;
  let y = 0;

  const ecrire = (texte: string, x: number, haut: number, taille: number, police: PDFFont, couleur = noir) =>
    page.drawText(lettres(texte), { x, y: haut - taille, size: taille, font: police, color: couleur });
  const gauche = (i: number) => MARGE + COLONNES.slice(0, i).reduce((t, k) => t + k.largeur, 0);
  const droite = gauche(COLONNES.length);

  const entete = () => {
    page = pdf.addPage(LETTRE_COUCHEE);
    y = LETTRE_COUCHEE[1] - MARGE;
    ecrire('Tableau descriptif des cours', MARGE, y, 14, grasse);
    const qui = [`${c.prenom} ${c.nom}`.trim(), c.matricule && `matricule ${c.matricule}`, c.programme && `génie ${c.programme}`].filter(Boolean).join(', ');
    ecrire(qui, MARGE, y - 20, 9, normale);
    ecrire(`${c.universite}, ${c.pays}. ${c.trimestre.libelle}. Unité de mesure : ${c.unite}.`, MARGE, y - 33, 9, normale);
    y -= 52;
    ecrire('Université d’accueil', MARGE + RETRAIT, y, 9, grasse);
    ecrire('Polytechnique Montréal', gauche(COLONNES_HOTE) + RETRAIT, y, 9, grasse);
    y -= 14;
    COLONNES.forEach((k, i) => ecrire(k.titre, gauche(i) + RETRAIT, y - 2, 7, grasse));
    y -= 14;
    page.drawLine({ start: { x: MARGE, y }, end: { x: droite, y }, thickness: 1, color: noir });
  };

  entete();
  for (const l of c.lignes) {
    const texte = (t: string | null, i: number): Cellule => ({
      lignes: couper(lettres(t || (i === 4 || i === 9 ? '' : 'Non disponible')), CORPS, COLONNES[i].largeur - 2 * RETRAIT),
      lien: null,
    });
    const lien = (url: string | null): Cellule => ({ lignes: url ? ['Ouvrir'] : [], lien: url });
    const cellules: Cellule[] = [
      texte(l.hote.sigle, 0),
      texte(l.hote.titre, 1),
      texte(nombre(l.hote.unites), 2),
      texte(l.hote.heures, 3),
      lien(l.hote.lien),
      texte(l.poly.sigle, 5),
      texte(l.poly.titre, 6),
      texte(nombre(l.poly.credits), 7),
      l.libre ? { lignes: [], lien: null } : texte(l.poly.heures, 8),
      lien(l.poly.lien),
    ];
    const hauteur = Math.max(...cellules.map((k) => k.lignes.length)) * INTERLIGNE + 2 * RETRAIT;
    if (y - hauteur < MARGE) entete();
    cellules.forEach((k, i) => {
      const x = gauche(i) + RETRAIT;
      k.lignes.forEach((t, n) => ecrire(t, x, y - RETRAIT - n * INTERLIGNE, CORPS, normale, k.lien ? ENCRE : noir));
      if (k.lien) lier(pdf, page, k.lien, [x, y - RETRAIT - INTERLIGNE, x + largeur('Ouvrir', CORPS), y - RETRAIT]);
    });
    y -= hauteur;
    page.drawLine({ start: { x: MARGE, y }, end: { x: droite, y }, thickness: 0.5, color: gris });
  }
  const milieu = gauche(COLONNES_HOTE);
  ecrire(`Total : ${nombre(c.totalUnites) || 'Non disponible'}`, gauche(1) + RETRAIT, y - 6, 9, grasse);
  ecrire(`Total : ${nombre(c.totalCredits)} crédits`, milieu + RETRAIT, y - 6, 9, grasse);
  pdf.setTitle(`Tableau descriptif des cours, ${c.universite}`);
  pdf.setLanguage('fr-CA');
  return new Uint8Array(await pdf.save());
}

function lier(pdf: PDFDocument, page: PDFPage, url: string, zone: [number, number, number, number]): void {
  const note = pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: zone, Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) } });
  const notes = page.node.Annots() ?? pdf.context.obj([]);
  notes.push(pdf.context.register(note));
  page.node.set(PDFName.of('Annots'), notes);
}
