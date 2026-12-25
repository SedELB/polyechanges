import { inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

/** Les filtres d'une page, gardés dans son adresse : le bouton Retour du navigateur et un lien partagé les retrouvent. */
export function filtresAdresse(): { lire: (cle: string) => string | null; ecrire: (filtres: Record<string, string | null>) => void } {
  const route = inject(ActivatedRoute);
  const routeur = inject(Router);
  const adresse = toSignal(route.queryParamMap, { requireSync: true });
  return {
    lire: (cle) => adresse().get(cle),
    // `replaceUrl` : changer un filtre n'ajoute pas une étape au bouton Retour.
    ecrire: (filtres) => void routeur.navigate([], { relativeTo: route, queryParams: filtres, queryParamsHandling: 'merge', replaceUrl: true }),
  };
}
