import { inject } from '@angular/core';
import { type CanActivateFn, Router, Routes } from '@angular/router';
import { CompteService } from './compte/compte';
import { EtapeAccueil } from './etapes/accueil';
import { ouvrirUnChoix } from './parcours/guide';
import { voyager } from './voyage/voyage';

/** Sans projet Firebase, le site n'a pas de comptes. */
const avecComptes: CanActivateFn = () => inject(CompteService).possible || inject(Router).parseUrl('/');

// Chaque écran est un fichier à part, téléchargé quand on l'ouvre : l'accueil reste léger.
export const routes: Routes = [
  { path: '', pathMatch: 'full', component: EtapeAccueil, title: 'Polyéchanges' },
  { path: 'profil', loadComponent: () => import('./etapes/profil').then((m) => m.EtapeProfil), title: 'Profil · Polyéchanges' },
  { path: 'grille', canActivate: [voyager], loadComponent: () => import('./etapes/grille').then((m) => m.EtapeGrille), title: 'Grille · Polyéchanges' },
  { path: 'universite', canActivate: [voyager], loadComponent: () => import('./etapes/universite').then((m) => m.EtapeUniversite), title: 'Université · Polyéchanges' },
  { path: 'correspondance', canActivate: [ouvrirUnChoix, voyager], loadComponent: () => import('./etapes/correspondance').then((m) => m.EtapeCorrespondance), title: 'Correspondance · Polyéchanges' },
  { path: 'bilan', canActivate: [ouvrirUnChoix, voyager], loadComponent: () => import('./etapes/bilan').then((m) => m.EtapeBilan), title: 'Bilan · Polyéchanges' },
  { path: 'dossier', canActivate: [ouvrirUnChoix, voyager], loadComponent: () => import('./etapes/dossier').then((m) => m.EtapeDossier), title: 'Dossier · Polyéchanges' },
  { path: 'partage', loadComponent: () => import('./etapes/partage').then((m) => m.EtapePartage), title: 'Plan partagé · Polyéchanges' },
  { path: 'equivalences', loadComponent: () => import('./equivalences/equivalences').then((m) => m.Equivalences), title: 'Équivalences · Polyéchanges' },
  { path: 'comparer', loadComponent: () => import('./comparer/comparer').then((m) => m.Comparer), title: 'Comparer · Polyéchanges' },
  { path: 'connexion', canActivate: [avecComptes], loadComponent: () => import('./compte/connexion').then((m) => m.Connexion), title: 'Connexion · Polyéchanges' },
  { path: 'demandes', canActivate: [avecComptes], loadComponent: () => import('./compte/demandes').then((m) => m.Demandes), title: 'Mes demandes · Polyéchanges' },
  { path: 'moi', loadComponent: () => import('./compte/moi').then((m) => m.Moi), title: 'Mes informations · Polyéchanges' },
  { path: 'confidentialite', canActivate: [avecComptes], loadComponent: () => import('./compte/confidentialite').then((m) => m.Confidentialite), title: 'Ce qui est gardé · Polyéchanges' },
  { path: '**', redirectTo: '' },
];
