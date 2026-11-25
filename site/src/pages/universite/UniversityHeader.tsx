import { countryName } from '../../logic/countries';
import type { University } from '../../../../shared/types';
import type { UniversityStats } from '../../logic/universities/stats';
import { Link } from '../../router';
import { PageHeader } from '../../ui';
import { creditParts, languageNote } from '../universites/facts';
import { countOf, formatCount } from '../universites/format';
import { totalOf } from '../universites/LevelCounts';
import { ExternalLink } from './ExternalLink';

/** Adresse de l’outil, son pays déjà choisi. */
export const toolPath = (university: University): string => `/outil?pays=${university.countryCode}`;

/** Adresse du répertoire filtré sur le pays de l’université. */
export const countryPath = (university: University): string => `/universites?pays=${university.countryCode}`;

export const COMPARE_LABEL = 'Comparer mes cours avec cette université';

/** Fil d’Ariane : répertoire, pays de l’université (répertoire filtré), puis la fiche. */
export function Breadcrumbs({ university }: { university: University }) {
  return (
    <nav className="uni-crumbs" aria-label="Fil d’Ariane">
      <ol className="container uni-crumbs__list">
        <li>
          <Link to="/universites">Universités</Link>
        </li>
        <li>
          <Link to={countryPath(university)}>{countryName(university.countryCode)}</Link>
        </li>
        <li>
          <span aria-current="page">{university.name}</span>
        </li>
      </ol>
    </nav>
  );
}

/**
 * En-tête de la fiche : nom (seul h1), ville et pays, nom dans MoveON s’il diffère, liens vers l’outil, le site et le
 * catalogue de l’université, puis ses chiffres clés.
 */
export function UniversityHeader({ university, stats, compared }: { university: University; stats: UniversityStats; compared: number }) {
  const moveOn = university.moveOnName.trim();
  const otherMoveOnName = moveOn !== '' && moveOn !== university.name.trim();
  const listed = stats.status === 'ok';
  const credits = creditParts(university);
  return (
    <>
      <Breadcrumbs university={university} />
      <PageHeader eyebrow="Université partenaire" title={university.name} lead={[university.city.trim(), countryName(university.countryCode)].filter(Boolean).join(', ')}>
        {otherMoveOnName && (
          <p className="uni-header__moveon">
            Nom dans MoveON : <span lang="en">{moveOn}</span>
          </p>
        )}
        <div className="uni-header__actions">
          <Link to={toolPath(university)} className="btn">
            {COMPARE_LABEL}
          </Link>
          {university.website.trim() !== '' && (
            <ExternalLink href={university.website} className="btn btn--secondary">
              Site web de l’université
            </ExternalLink>
          )}
          {university.catalogUrl && (
            <ExternalLink href={university.catalogUrl} className="btn btn--secondary">
              Catalogue des cours
            </ExternalLink>
          )}
        </div>
        <dl className="unis-kpis">
          <div className="unis-kpi">
            <dt>Cours répertoriés</dt>
            <dd>{listed ? formatCount(stats.courses) : 'Aucun'}</dd>
            {listed && stats.courses > 0 && <dd className="unis-kpi__hint">{languageNote(stats)}</dd>}
          </div>
          <div className="unis-kpi">
            <dt>Correspondances probables</dt>
            <dd>{formatCount(totalOf(stats.matches))}</dd>
          </div>
          <div className="unis-kpi">
            <dt>Cours de Poly concernés</dt>
            <dd>{formatCount(stats.coverage.length)}</dd>
            <dd className="unis-kpi__hint">sur {countOf(compared, 'cours comparé', 'cours comparés')}</dd>
          </div>
          <div className="unis-kpi">
            <dt>Système de crédits</dt>
            <dd>{credits.system}</dd>
            {credits.hours !== null && <dd className="unis-kpi__hint">{credits.hours}</dd>}
          </div>
        </dl>
      </PageHeader>
    </>
  );
}
