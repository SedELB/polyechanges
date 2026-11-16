import { useEffect, useState } from 'react';

/** Délai après lequel l’accueil dit que les données tardent. */
export const LATE_DATA_MS = 10_000;

/**
 * Vrai quand les données ne sont toujours pas là après `delay` millisecondes. L’accueil s’affiche sans les attendre
 * et ne sait pas si leur chargement est lent ou a échoué : il invite alors à recharger la page plutôt que de
 * laisser ses silhouettes sans explication.
 */
export function useLateData(ready: boolean, delay = LATE_DATA_MS): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setLate(true), delay);
    return () => window.clearTimeout(timer);
  }, [ready, delay]);
  return !ready && late;
}
