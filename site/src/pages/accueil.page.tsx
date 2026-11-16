import { AccueilPage } from './accueil/AccueilPage';
import type { PageDefinition } from './types';

/**
 * Accueil, à la racine du site, hors du menu (la marque de l’en-tête y mène). Il s’affiche sans attendre les données
 * (`needsData: false`) : le titre, l’introduction et les actions sont là au premier affichage, et ce qui vient des
 * données remplace ses silhouettes dès leur arrivée.
 */
export const page: PageDefinition = {
  path: '/',
  title: 'Accueil',
  needsData: false,
  Component: AccueilPage,
};
