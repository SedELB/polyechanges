import { DOCUMENT } from '@angular/common';
import { computed, Injectable, inject, signal } from '@angular/core';
import { ParcoursService } from '../parcours/parcours';

export const CLE_COULEUR = 'polyechanges.couleur';
/** Les quatre couleurs de Poly (`data-couleur`, dans `styles.css`). Les identifiants restent ceux déjà gardés dans les navigateurs. */
export const COULEURS = [
  { id: 'magenta', nom: 'Rouge' },
  { id: 'ambre', nom: 'Orange' },
  { id: 'vert', nom: 'Vert' },
  { id: 'bleu', nom: 'Bleu' },
] as const;
export type Couleur = (typeof COULEURS)[number]['id'];

/** Comment le site nomme l'étudiant : son prénom, ses initiales et la couleur de son rond. */
@Injectable({ providedIn: 'root' })
export class IdentiteService {
  private readonly demande = inject(ParcoursService).demande;
  private readonly stockage = inject(DOCUMENT).defaultView?.localStorage ?? null;

  readonly prenom = computed(() => this.demande().prenom.trim());
  readonly nomComplet = computed(() => `${this.prenom()} ${this.demande().nom.trim()}`.trim());
  readonly initiales = computed(() => [this.prenom(), this.demande().nom.trim()].map((m) => [...m][0] ?? '').join('').toUpperCase());

  private readonly couleurEtat = signal<Couleur>(this.lire());
  readonly couleur = this.couleurEtat.asReadonly();

  colorer(couleur: Couleur): void {
    this.couleurEtat.set(couleur);
    try {
      this.stockage?.setItem(CLE_COULEUR, couleur);
    } catch {
      // Stockage indisponible : la couleur vaut pour cette visite seulement.
    }
  }

  private lire(): Couleur {
    try {
      const gardee = this.stockage?.getItem(CLE_COULEUR);
      return COULEURS.find((c) => c.id === gardee)?.id ?? 'bleu';
    } catch {
      return 'bleu';
    }
  }
}
