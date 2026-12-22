import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

/** Largeur en dessous de laquelle la grille s'affiche un trimestre à la fois (même seuil que les feuilles de style). */
export const SEUIL_TELEPHONE = '(max-width: 767.98px)';

/** La taille de l'écran, pour ne construire que la vue affichée. */
@Injectable({ providedIn: 'root' })
export class EcranService {
  private readonly requete = inject(DOCUMENT).defaultView?.matchMedia?.(SEUIL_TELEPHONE) ?? null;
  private readonly etat = signal(this.requete?.matches ?? false);
  readonly telephone = this.etat.asReadonly();

  constructor() {
    this.requete?.addEventListener?.('change', (e) => this.etat.set(e.matches));
  }
}
