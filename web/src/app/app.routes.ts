import { Routes } from '@angular/router';
import { EtapeAccueil } from './etapes/accueil';

// Chaque écran est un fichier à part, téléchargé quand on l'ouvre : l'accueil reste léger.
export const routes: Routes = [
  { path: '', pathMatch: 'full', component: EtapeAccueil, title: 'Polyéchanges' },
  { path: 'profil', loadComponent: () => import('./etapes/profil').then((m) => m.EtapeProfil), title: 'Profil · Polyéchanges' },
  { path: 'grille', loadComponent: () => import('./etapes/grille').then((m) => m.EtapeGrille), title: 'Grille · Polyéchanges' },
  { path: 'universite', loadComponent: () => import('./etapes/universite').then((m) => m.EtapeUniversite), title: 'Université · Polyéchanges' },
  { path: 'correspondance', loadComponent: () => import('./etapes/correspondance').then((m) => m.EtapeCorrespondance), title: 'Correspondance · Polyéchanges' },
  { path: 'correspondance/au-choix', loadComponent: () => import('./correspondance/au-choix').then((m) => m.AuChoix), title: 'Cours au choix · Polyéchanges' },
  { path: 'bilan', loadComponent: () => import('./etapes/bilan').then((m) => m.EtapeBilan), title: 'Bilan · Polyéchanges' },
  { path: 'equivalences', loadComponent: () => import('./equivalences/equivalences').then((m) => m.Equivalences), title: 'Équivalences · Polyéchanges' },
  { path: 'comparer', loadComponent: () => import('./comparer/comparer').then((m) => m.Comparer), title: 'Comparer · Polyéchanges' },
  { path: '**', redirectTo: '' },
];
