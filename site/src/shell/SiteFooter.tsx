import type { SiteMeta } from '../../../shared/siteData';
import { formatDay } from '../logic/format';
import type { NavPage } from '../pages/types';
import { Link } from '../router';
import { BrandMark } from './BrandMark';

/** Ce que Polyéchanges n’est pas : le site le redit en bas de chaque page. */
export const INDEPENDENCE_STATEMENT =
  'Polyéchanges est un projet étudiant indépendant : il n’est ni publié ni validé par Polytechnique Montréal. Il ne remplace ni la personne coordonnatrice des échanges du département, ni le contrat d’études officiel.';

/** Pied de page : description, mention d’indépendance, date des données et version du critère, liens des pages. */
export function SiteFooter({ meta, nav }: { meta: SiteMeta | null; nav: readonly NavPage[] }) {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__about">
          <p className="site-footer__brand">
            <BrandMark className="brand__mark" />
            Polyéchanges
          </p>
          <p>
            Polyéchanges aide les étudiantes et les étudiants en génie logiciel à repérer les cours probablement
            équivalents dans les universités partenaires d’Asie, avec la source de chaque information.
          </p>
        </div>
        {nav.length > 0 && (
          <nav className="site-footer__nav" aria-label="Pages du site">
            <ul className="site-footer__links">
              {nav.map((page) => (
                <li key={page.path}>
                  <Link to={page.path} className="site-footer__link">
                    {page.nav.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="site-footer__legal">
          <p className="site-footer__statement">{INDEPENDENCE_STATEMENT}</p>
          {meta && (
            <p className="site-footer__meta">
              Données exportées le {formatDay(meta.generatedAt)} · version du critère de comparaison : {meta.criterionVersion}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
