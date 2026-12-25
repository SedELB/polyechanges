import type { Modele } from './signature';

/** Où sont les champs à remplir sur les trois pages que l'étudiant signe, en points. */
type Page = Omit<Modele, 'image'> & { fichier: string };

/** Page 2 du guide des contrats (ECP.02P, révision 09-2026). */
export const GUIDE: Page = {
  fichier: 'documents/guide-contrats-page-2.webp',
  bloc: { x: 48, y: 624, l: 516, h: 118 },
  champs: {
    signature: { x: 63, y: 696, l: 245, h: 22 },
    date: { x: 328, y: 696, l: 220, h: 22 },
    moins15: { x: 60, y: 665, l: 14, h: 14 },
    plus15: { x: 253, y: 665, l: 14, h: 14 },
  },
  temoin: { x: 312, y: 697, l: 12, h: 20 },
};

/** Le contrat d'études (ECP.02F, révision 12-2018) : seulement la partie de l'étudiant. */
export const CONTRAT: Page = {
  fichier: 'documents/contrat-etudes-hors-quebec.webp',
  bloc: { x: 24, y: 590, l: 566, h: 140 },
  champs: {
    signature: { x: 34, y: 652, l: 263, h: 22 },
    date: { x: 324, y: 652, l: 250, h: 22 },
  },
  temoin: { x: 302, y: 653, l: 18, h: 20 },
};

/** Le formulaire de projet intégrateur (ECP.03F, révision 11-2016) : la partie à remplir avant le départ. */
export const PROJET: Page = {
  fichier: 'documents/projet-integrateur.webp',
  bloc: { x: 42, y: 438, l: 532, h: 142 },
  champs: {
    signature: { x: 52, y: 442, l: 252, h: 20 },
    date: { x: 326, y: 442, l: 236, h: 20 },
    professeur: { x: 52, y: 542, l: 252, h: 20 },
    dateProfesseur: { x: 326, y: 542, l: 236, h: 20 },
  },
  temoin: { x: 308, y: 443, l: 14, h: 19 },
};
