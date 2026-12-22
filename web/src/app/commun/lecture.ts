import { effect, type Signal, signal, untracked } from '@angular/core';
import type { Resultat } from '../donnees/donnees';

/** Le résultat d'une lecture (`null` pendant le chargement), et de quoi la relancer après une erreur. */
export type Lecture<T> = Signal<Resultat<T> | null> & { recharger: () => void };

/**
 * Relit des données chaque fois que `cle` change (à appeler dans un contexte d'injection). Le signal vaut `null`
 * pendant le chargement et tant que `cle` vaut `null` ; une réponse arrivée après un changement de clé est ignorée.
 */
export function lecture<T>(cle: () => string | null, lire: (cle: string) => Promise<Resultat<T>>): Lecture<T> {
  const resultat = signal<Resultat<T> | null>(null);
  const essai = signal(0);
  let jeton = 0;
  effect(() => {
    const k = cle();
    essai();
    const mien = ++jeton;
    resultat.set(null);
    if (k === null) return;
    void untracked(() => lire(k)).then((r) => {
      if (mien === jeton) resultat.set(r);
    });
  });
  return Object.assign(resultat.asReadonly(), { recharger: () => essai.update((n) => n + 1) });
}

/** Les données d'un résultat, ou `null`. */
export function donneesDe<T>(r: Resultat<T> | null): T | null {
  return r?.etat === 'ok' ? r.donnees : null;
}
