import { useEffect, useState } from 'react';
import type { SiteData } from '../../../shared/siteData';

/** État du chargement des données du site. */
export type Loaded = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: SiteData };

/** Charge les données une fois (et de nouveau seulement si `load` change). */
export function useSiteData(load: () => Promise<SiteData>): Loaded {
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    load().then(
      (data) => !cancelled && setLoaded({ status: 'ready', data }),
      () => !cancelled && setLoaded({ status: 'error' }),
    );
    return () => {
      cancelled = true;
    };
  }, [load]);

  return loaded;
}
