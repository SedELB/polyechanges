import type { SiteData } from '../../shared/siteData';
import { loadSiteData } from './data/loadSiteData';
import { useSiteData } from './data/useSiteData';
import { NAV_PAGES, PAGES } from './registry';
import { resolveRoute, useLocation } from './router';
import { NOT_FOUND_TITLE, NotFound } from './shell/NotFound';
import { PageView } from './shell/PageView';
import { SiteShell } from './shell/SiteShell';
import { ToolStateProvider } from './toolState';

const defaultLoad = () => loadSiteData(import.meta.env.BASE_URL);

export interface AppProps {
  /** Chargement des données du site (les tests passent des données fictives). */
  load?: () => Promise<SiteData>;
  /** Date du jour (les tests la fixent). */
  today?: Date;
}

/**
 * Le site : charge les données une fois, garde l’état de l’outil d’une page à l’autre et affiche, dans la coquille
 * (en-tête, pied de page), la page du registre qui correspond à l’adresse.
 */
export function App({ load = defaultLoad, today = new Date() }: AppProps) {
  const loaded = useSiteData(load);
  const location = useLocation();
  const match = resolveRoute(PAGES, location.path);
  const data = loaded.status === 'ready' ? loaded.data : null;

  return (
    <ToolStateProvider data={data}>
      <SiteShell meta={data?.meta ?? null} nav={NAV_PAGES} path={location.path} title={match?.route.title ?? NOT_FOUND_TITLE}>
        {match ? (
          <PageView
            key={location.path}
            page={match.route}
            params={match.params}
            query={location.query}
            loaded={loaded}
            today={today}
          />
        ) : (
          <NotFound />
        )}
      </SiteShell>
    </ToolStateProvider>
  );
}
