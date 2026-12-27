import { DOCUMENT } from '@angular/common';
import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { MouvementService } from './mouvement';

/**
 * Un bloc dont la hauteur glisse quand son contenu change, au lieu de sauter. La hauteur de départ est celle qu'on voit, même au
 * milieu d'un glissement : un deuxième choix rapide continue le mouvement.
 */
@Directive({ selector: '[appSouple]' })
export class Souple {
  constructor() {
    const bloc = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const mouvement = inject(MouvementService);
    const fenetre = inject(DOCUMENT).defaultView;
    const destruction = inject(DestroyRef);
    let vue = 0;
    let enCours: Animation | null = null;

    afterNextRender(() => {
      if (!fenetre?.MutationObserver || !fenetre.ResizeObserver) return;
      vue = bloc.offsetHeight;
      // La fenêtre change de taille : la hauteur suit, sans glisser.
      const taille = new fenetre.ResizeObserver(() => {
        if (!enCours) vue = bloc.offsetHeight;
      });
      const contenu = new fenetre.MutationObserver(() => {
        const avant = enCours ? bloc.getBoundingClientRect().height : vue;
        enCours?.cancel();
        enCours = null;
        const apres = (vue = bloc.offsetHeight);
        if (mouvement.reduit() || Math.abs(apres - avant) < 2 || !bloc.animate) return;
        const courbe = getComputedStyle(bloc).getPropertyValue('--arrivee').trim();
        const glisse = bloc.animate([{ height: `${avant}px`, overflow: 'clip' }, { height: `${apres}px`, overflow: 'clip' }], { duration: 500, easing: courbe || 'ease-out' });
        enCours = glisse;
        glisse.onfinish = () => (enCours = null);
      });
      taille.observe(bloc);
      contenu.observe(bloc, { childList: true, subtree: true });
      destruction.onDestroy(() => {
        taille.disconnect();
        contenu.disconnect();
      });
    });
  }
}
