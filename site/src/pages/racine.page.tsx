import { page as outil } from './outil.page';
import type { DataPageDefinition, PageDefinition } from './types';

/** L’outil a besoin des données : c’est une page « avec données », que la racine reprend telle quelle. */
const tool = outil as DataPageDefinition;

/**
 * Racine du site, provisoire : elle affiche l’outil (même composant, même état que « /outil ») tant qu’aucune page
 * d’accueil n’existe. La branche de l’accueil remplace ce fichier par `accueil.page.tsx`. Pas de redirection : la
 * racine ne déplace pas le focus à l’ouverture et l’adresse reste celle que la personne a tapée.
 */
export const page: PageDefinition = {
  path: '/',
  title: tool.title,
  Component: tool.Component,
};
