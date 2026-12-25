import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

/** Ce que l'appareil accepte comme mouvement. Sans `matchMedia` (tests), rien ne bouge. */
@Injectable({ providedIn: 'root' })
export class MouvementService {
  private readonly fenetre = inject(DOCUMENT).defaultView;
  private readonly requete = this.fenetre?.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
  private readonly etat = signal(this.requete?.matches ?? true);
  /** L'utilisateur préfère moins de mouvement. */
  readonly reduit = this.etat.asReadonly();
  /** Une vraie souris : les effets qui suivent le curseur ont un sens. */
  readonly souris = this.fenetre?.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;

  /** Laisse voir ce qui vient de changer avant de passer à la suite ; aucun délai quand rien ne bouge. */
  async laisserVoir(ms: number): Promise<void> {
    if (!this.reduit()) await new Promise((fini) => setTimeout(fini, ms));
  }

  constructor() {
    this.requete?.addEventListener?.('change', (e) => this.etat.set(e.matches));
  }
}
