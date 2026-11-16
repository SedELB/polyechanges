import type { SiteMeta } from '../../../shared/siteData';
import { formatDay } from '../logic/format';

/**
 * Mention non officielle, version du critère et date des données : une rangée discrète en tête de l’en-tête du
 * site (shell/SiteHeader), donc toujours visible.
 */
export function Banner({ meta }: { meta: SiteMeta | null }) {
  return (
    <div className="banner">
      <p className="banner__inner container">
        <span className="banner__tag">
          Projet étudiant non officiel{meta ? ` · critère ${meta.criterionVersion}` : ''}
        </span>
        {meta && <span className="banner__date">Données du {formatDay(meta.generatedAt)}</span>}
      </p>
    </div>
  );
}
