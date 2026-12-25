import { DOCUMENT } from '@angular/common';
import { computed, Injectable, inject, signal } from '@angular/core';

export const CLE_MOUVEMENT = 'polyechanges.mouvement';
/** Le site a déjà dit, une fois, que l'appareil coupe les animations. */
export const CLE_MOUVEMENT_DIT = 'polyechanges.mouvement-dit';

/**
 * Ce que l'appareil accepte comme mouvement, sauf si la personne a choisi pour ce site. Le choix est écrit sur la page
 * (`data-mouvement`) : les feuilles de style le lisent là. Sans `matchMedia` (tests), rien ne bouge.
 */
@Injectable({ providedIn: 'root' })
export class MouvementService {
  private readonly document = inject(DOCUMENT);
  private readonly fenetre = this.document.defaultView;
  private readonly requete = this.fenetre?.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
  private readonly systeme = signal(this.requete?.matches ?? true);
  private readonly choix = signal<boolean | null>(this.lire());
  /** `true` : animations, `false` : aucune, `null` : comme l'appareil. */
  readonly prefere = this.choix.asReadonly();
  /** Moins de mouvement : rien ne bouge, tout est là tout de suite. */
  readonly reduit = computed(() => !(this.choix() ?? !this.systeme()));
  /** Une vraie souris : les effets qui suivent le curseur ont un sens. */
  readonly souris = this.fenetre?.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;

  constructor() {
    this.requete?.addEventListener?.('change', (e) => {
      this.systeme.set(e.matches);
      this.ecrire();
    });
    this.ecrire();
  }

  choisir(anime: boolean | null): void {
    this.choix.set(anime);
    this.ecrire();
    this.garder(CLE_MOUVEMENT, anime === null ? null : anime ? 'oui' : 'non');
  }

  /** Vrai une seule fois : l'appareil coupe les animations, et la personne n'a pas choisi pour ce site. */
  aSignaler(): boolean {
    if (!this.requete?.matches || this.choix() !== null) return false;
    try {
      if (this.fenetre?.localStorage.getItem(CLE_MOUVEMENT_DIT)) return false;
    } catch {
      return false;
    }
    this.garder(CLE_MOUVEMENT_DIT, 'oui');
    return true;
  }

  /** Laisse voir ce qui vient de changer avant de passer à la suite ; aucun délai quand rien ne bouge. */
  async laisserVoir(ms: number): Promise<void> {
    if (!this.reduit()) await new Promise((fini) => setTimeout(fini, ms));
  }

  /** Fait arriver un contenu qui vient de changer sur place, comme une nouvelle page. */
  arriver(selecteur: string): void {
    if (this.reduit()) return;
    for (const e of this.document.querySelectorAll<HTMLElement>(selecteur)) {
      e.animate?.([{ opacity: 0, transform: 'translateX(6rem)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
  }

  private ecrire(): void {
    this.document.documentElement.dataset['mouvement'] = this.reduit() ? 'non' : 'oui';
  }

  private garder(cle: string, valeur: string | null): void {
    try {
      if (valeur) this.fenetre?.localStorage.setItem(cle, valeur);
      else this.fenetre?.localStorage.removeItem(cle);
    } catch {
      // Stockage indisponible : le choix vaut pour cette visite.
    }
  }

  private lire(): boolean | null {
    try {
      const v = this.fenetre?.localStorage.getItem(CLE_MOUVEMENT);
      return v === 'oui' ? true : v === 'non' ? false : null;
    } catch {
      return null;
    }
  }
}
