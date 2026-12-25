import { type Contrat, LIGNES_MAX, nombre } from './contrat';
import { couper, largeur, lettres, limiter } from './lettres';

/**
 * Où écrire chaque réponse sur le formulaire ECP.02F, en points (1/72 po) depuis le coin du haut à gauche. L'aperçu et le
 * PDF suivent tous deux cette liste : ils ne peuvent pas différer.
 */
export interface TexteForm {
  x: number;
  /** Le milieu de la ligne, en hauteur. */
  y: number;
  texte: string;
  taille: number;
  centre: boolean;
}

export const PAGE = { largeur: 612, hauteur: 792 } as const;
/** Du milieu d'une ligne à son pied, en parts du corps. */
export const PIED = 0.35;

const PREMIERE_LIGNE = 322;
const PAS = 25.97;
const CORPS = 9;

/** Une réponse sur une seule ligne : le corps diminue jusqu'à ce qu'elle tienne. */
function uneLigne(x: number, y: number, brut: string, max: number, centre = false, corps = CORPS): TexteForm[] {
  const texte = lettres(brut);
  if (texte === '') return [];
  let taille = corps;
  while (taille > 5 && largeur(texte, taille) > max) taille -= 0.5;
  return [{ x, y, texte: limiter(couper(texte, taille, max), 1, taille, max)[0], taille, centre }];
}

/** Un titre de cours : une ligne, puis deux ou trois plus petites. */
function titre(x: number, y: number, brut: string, max: number): TexteForm[] {
  const texte = lettres(brut);
  if (texte === '') return [];
  const [taille, nombreMax] = ([[CORPS, 1], [7.5, 2], [6.2, 3]] as const).find(([t, n]) => couper(texte, t, max).length <= n) ?? [6.2, 3];
  const lignes = limiter(couper(texte, taille, max), nombreMax, taille, max);
  return lignes.map((l, i) => ({ x, y: y + (i - (lignes.length - 1) / 2) * (taille + 1.2), texte: l, taille, centre: false }));
}

export function textesDuContrat(c: Contrat): TexteForm[] {
  const automne = c.trimestre.saison === 'automne';
  const colonneCredits = automne ? 528.8 : 545.8;
  const total = PREMIERE_LIGNE + PAS * LIGNES_MAX - 5.3;
  return [
    ...uneLigne(297, 108, c.date, 110),
    ...uneLigne(484, 108, c.version, 90),
    ...uneLigne(61, 152.4, c.nom, 192),
    ...uneLigne(301, 152.4, c.prenom, 152),
    ...uneLigne(508, 152.4, c.matricule, 72),
    ...uneLigne(114.5, 167.4, c.programme, 90),
    ...uneLigne(252, 167.4, c.courriel, 325),
    ...uneLigne(136.5, 221.8, c.universite, 440),
    ...uneLigne(61, 236.6, c.pays, 300),
    ...uneLigne(automne ? 498 : 551.6, 235.2, c.trimestre.annee, 26, true),
    ...uneLigne(220, 271.3, c.unite, 88),
    ...c.lignes.slice(0, LIGNES_MAX).flatMap((l, i) => {
      const y = PREMIERE_LIGNE + PAS * i;
      return [
        ...uneLigne(51.4, y, l.hote.sigle, 45, true, 8),
        ...titre(79.7, y, l.hote.titre, 170),
        ...uneLigne(267.4, y, l.dejaCompte ? '—' : nombre(l.hote.unites), 24, true),
        ...uneLigne(337.5, y, l.poly.sigle, 45, true, 8),
        ...titre(365, y, l.poly.titre, 151),
        ...uneLigne(colonneCredits, y, nombre(l.poly.credits), 15, true),
      ];
    }),
    ...uneLigne(267.4, total, nombre(c.totalUnites), 24, true),
    ...uneLigne(colonneCredits, total, c.lignes.length > 0 ? nombre(c.totalCredits) : '', 15, true),
  ];
}

/** Ce que dit un contrat, sans le jour où il est imprimé : s'il change, un contrat déjà signé n'est plus le bon. */
export const empreinte = (c: Contrat): string => textesDuContrat({ ...c, date: '' }).map((t) => t.texte).join('\n');
