import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import type { ActivatedRouteSnapshot, ViewTransitionsFeatureOptions } from '@angular/router';
import { ETAPES } from '../etapes/etapes';
import { VoyageService } from '../voyage/voyage';
import { MouvementService } from './mouvement';

/** L'ordre des écrans sur la ligne. « Comparer » est entre Université et Correspondance. */
const ORDRE = ['', ...ETAPES.flatMap((e) => (e.chemin === 'universite' ? [e.chemin, 'comparer'] : [e.chemin]))];

const chemin = (racine: ActivatedRouteSnapshot): string => racine.firstChild?.routeConfig?.path ?? '';

/** On avance dans le trajet (l'écran arrive par la droite), ou on recule (par la gauche). Un écran hors du trajet : on avance. */
export function sensDe(de: string, vers: string): 'avant' | 'arriere' {
  const [a, b] = [ORDRE.indexOf(de), ORDRE.indexOf(vers)];
  return a >= 0 && b >= 0 && b < a ? 'arriere' : 'avant';
}

/** Le passage d'un écran à l'autre. Un filtre ou une fiche dans la même page ne le déclenche pas : la page l'anime elle-même. */
export const PASSAGE: ViewTransitionsFeatureOptions = {
  skipInitialTransition: true,
  onViewTransitionCreated: ({ transition, from, to }) => {
    const [de, vers] = [chemin(from), chemin(to)];
    // Le voyage couvre l'écran : la page change dessous.
    if (de === vers || inject(MouvementService).reduit() || inject(VoyageService).actif()) {
      transition.skipTransition();
      return;
    }
    inject(DOCUMENT).documentElement.dataset['sens'] = sensDe(de, vers);
  },
};

/** Change le thème en l'étendant en cercle depuis le bouton touché ; d'un coup là où ce n'est pas possible. */
export function etendreDepuis(document: Document, reduit: boolean, changer: () => void): void {
  const fenetre = document.defaultView;
  if (reduit || !fenetre || typeof document.startViewTransition !== 'function') {
    changer();
    return;
  }
  const racine = document.documentElement;
  const r = document.activeElement?.getBoundingClientRect();
  const [x, y] = r && r.width > 0 && r.width < fenetre.innerWidth ? [r.left + r.width / 2, r.top + r.height / 2] : [fenetre.innerWidth, 0];
  racine.style.setProperty('--bx', `${x}px`);
  racine.style.setProperty('--by', `${y}px`);
  racine.style.setProperty('--br', `${Math.hypot(Math.max(x, fenetre.innerWidth - x), Math.max(y, fenetre.innerHeight - y))}px`);
  racine.dataset['bascule'] = '';
  const fini = () => delete racine.dataset['bascule'];
  document.startViewTransition(changer).finished.then(fini, fini);
}
