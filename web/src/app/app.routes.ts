import { Routes } from '@angular/router';
import { EtapeCorrespondance } from './etapes/correspondance';
import { EtapeGrille } from './etapes/grille';
import { EtapeProfil } from './etapes/profil';
import { EtapeUniversite } from './etapes/universite';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'profil' },
  { path: 'profil', component: EtapeProfil, title: 'Profil · Polyéchanges' },
  { path: 'grille', component: EtapeGrille, title: 'Grille · Polyéchanges' },
  { path: 'universite', component: EtapeUniversite, title: 'Université · Polyéchanges' },
  { path: 'correspondance', component: EtapeCorrespondance, title: 'Correspondance · Polyéchanges' },
  { path: '**', redirectTo: 'profil' },
];
