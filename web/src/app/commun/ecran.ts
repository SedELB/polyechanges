import { DOCUMENT } from '@angular/common';
import { Injectable, inject, type Signal, signal } from '@angular/core';

/** Largeur en dessous de laquelle la grille s'affiche un trimestre à la fois (même seuil que les feuilles de style). */
export const SEUIL_TELEPHONE = '(max-width: 47.99em)';

/** Un petit ordinateur : deux colonnes, mais serrées. */
const SEUIL_PORTABLE = '(min-width: 64em) and (not (min-width: 80em))';

/** La taille de l'écran, pour ne construire que la vue affichée. */
@Injectable({ providedIn: 'root' })
export class EcranService {
  private readonly fenetre = inject(DOCUMENT).defaultView;
  readonly telephone = this.suivre(SEUIL_TELEPHONE);
  readonly portable = this.suivre(SEUIL_PORTABLE);

  private suivre(seuil: string): Signal<boolean> {
    const requete = this.fenetre?.matchMedia?.(seuil) ?? null;
    const etat = signal(requete?.matches ?? false);
    requete?.addEventListener?.('change', (e) => etat.set(e.matches));
    return etat.asReadonly();
  }
}
