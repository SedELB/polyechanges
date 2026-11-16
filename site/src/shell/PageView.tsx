import type { Loaded } from '../data/useSiteData';
import type { PageDefinition } from '../pages/types';

export const LOADING_TEXT = 'Chargement…';
export const LOAD_ERROR_TEXT = 'Impossible de charger les données. Recharge la page.';

/**
 * Affiche une page du registre. Une page qui a besoin des données (`needsData`, par défaut) attend leur chargement
 * et montre « Chargement… » ou l’erreur à sa place ; les autres s’affichent tout de suite.
 */
export function PageView({
  page,
  params,
  query,
  loaded,
  today,
}: {
  page: PageDefinition;
  params: Record<string, string>;
  query: URLSearchParams;
  loaded: Loaded;
  today: Date;
}) {
  if (page.needsData === false) {
    const Static = page.Component;
    return <Static data={loaded.status === 'ready' ? loaded.data : null} today={today} params={params} query={query} />;
  }
  if (loaded.status === 'loading') {
    return (
      <div className="page">
        <p role="status" className="lead loading">
          {LOADING_TEXT}
        </p>
      </div>
    );
  }
  if (loaded.status === 'error') {
    return (
      <div className="page">
        <p role="alert" className="notice">
          {LOAD_ERROR_TEXT}
        </p>
      </div>
    );
  }
  const WithData = page.Component;
  return <WithData data={loaded.data} today={today} params={params} query={query} />;
}
