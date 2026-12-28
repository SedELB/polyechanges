import { computed, Injectable, inject, signal } from '@angular/core';
import { type ChoixGrille, ParcoursService } from '../parcours/parcours';

/** Un changement de la grille, avec de quoi le défaire. */
interface Geste {
  /** « 8 cours cochés » : lu à voix haute, et au survol d'« Annuler ». */
  texte: string;
  avant: ChoixGrille;
  apres: ChoixGrille;
}

/** On ne défait pas plus loin. */
const MEMOIRE = 50;

/**
 * Ce qu'on a coché, geste par geste. La grille montre déjà chaque changement : au lieu d'un message à chaque clic, un seul bouton
 * « Annuler » (ou Ctrl+Z) remonte le temps, sans se presser.
 */
@Injectable({ providedIn: 'root' })
export class GestesService {
  private readonly parcours = inject(ParcoursService);
  private readonly pile = signal<readonly Geste[]>([]);

  /** Le dernier geste ; `null` dès que les choix ont changé autrement (autre grille, autre demande) : l'annuler les effacerait. */
  readonly dernier = computed(() => {
    const g = this.pile().at(-1);
    return g && g.apres === this.parcours.choix() ? g : null;
  });

  faire(texte: string, choix: ChoixGrille): void {
    const avant = this.parcours.choix();
    const pile = this.dernier() ? this.pile() : [];
    this.parcours.majChoix(choix);
    this.pile.set([...pile, { texte, avant, apres: this.parcours.choix() }].slice(-MEMOIRE));
  }

  annuler(): void {
    const g = this.dernier();
    if (!g) return;
    this.parcours.majChoix(g.avant);
    this.pile.update((p) => p.slice(0, -1));
  }

  oublier(): void {
    this.pile.set([]);
  }
}
