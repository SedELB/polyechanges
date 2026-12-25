import { DOCUMENT } from '@angular/common';
import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { MouvementService } from './mouvement';

/** Au-delà, une liste se replace d'un coup : personne ne suit quarante lignes à la fois. */
const MAX = 40;

/**
 * Une liste dont les lignes glissent vers leur nouvelle place quand l'ordre change ou qu'une ligne part (technique FLIP).
 * Les places sont celles de la mise en page (`offsetTop`), donc le défilement ne compte pas comme un déplacement.
 */
@Directive({ selector: '[appFluide]' })
export class Fluide {
  constructor() {
    const liste = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const mouvement = inject(MouvementService);
    const Observateur = inject(DOCUMENT).defaultView?.MutationObserver;
    const destruction = inject(DestroyRef);
    let places = new Map<Element, [x: number, y: number]>();
    const mesurer = () => new Map([...liste.children].slice(0, MAX).map((e) => [e, [(e as HTMLElement).offsetLeft, (e as HTMLElement).offsetTop] as [number, number]]));

    afterNextRender(() => {
      places = mesurer();
      if (!Observateur) return;
      const observateur = new Observateur(() => {
        const avant = places;
        places = mesurer();
        // Pendant qu'une ligne est tenue à la main (`data-tenue`), c'est la main qui la place.
        if (mouvement.reduit() || 'tenue' in liste.dataset) return;
        const courbe = getComputedStyle(liste).getPropertyValue('--ressort-doux').trim();
        for (const [e, [x, y]] of places) {
          const ancienne = avant.get(e);
          if (!ancienne || (ancienne[0] === x && ancienne[1] === y)) continue;
          e.animate?.([{ transform: `translate(${ancienne[0] - x}px, ${ancienne[1] - y}px)` }, { transform: 'none' }], { duration: 500, easing: courbe || 'ease-out' });
        }
      });
      observateur.observe(liste, { childList: true });
      destruction.onDestroy(() => observateur.disconnect());
    });
  }
}
