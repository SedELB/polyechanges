import type { University } from '../../../../shared/types';
import { CATALOG_STATUS_LABEL, CATALOG_STATUS_NOTE } from '../../content/universites/catalogue';
import { COUNTRY_NAME } from '../../content/universites/pays';
import type { UniversityStats } from '../../logic/universities/stats';
import { Link } from '../../router';
import { creditParts, languageNote } from './facts';
import { formatCount } from './format';
import { LevelCounts, totalOf } from './LevelCounts';

/** Adresse de la fiche d’une université. */
export const universityPath = (id: string): string => `/universites/${encodeURIComponent(id)}`;

/**
 * Carte d’une université du répertoire : nom, ville et pays, cours répertoriés par cycle, correspondances par niveau,
 * système de crédits et état du catalogue. Toute la carte mène à la fiche ; le lien « Voir la fiche » la nomme.
 */
export function UniversityTile({ university, stats }: { university: University; stats: UniversityStats }) {
  const titleId = `unis-carte-${university.id}`;
  const missing = stats.status === 'ok' ? null : stats.status;
  const credits = creditParts(university);
  return (
    <article className="card card--interactive unis-card" aria-labelledby={titleId}>
      <header className="unis-card__head">
        <h3 id={titleId} className="unis-card__name">
          {university.name}
        </h3>
        <p className="unis-card__place">
          {university.city}, {COUNTRY_NAME[university.countryCode]}
        </p>
      </header>

      <dl className="unis-card__facts">
        {missing ? (
          <div className="unis-card__fact unis-card__fact--status">
            <dt>Cours répertoriés</dt>
            <dd>
              <span className="badge unis-card__status">{CATALOG_STATUS_LABEL[missing]}</span>
              <span className="unis-card__note">{CATALOG_STATUS_NOTE[missing]}</span>
            </dd>
          </div>
        ) : (
          <>
            <div className="unis-card__fact">
              <dt>Cours répertoriés</dt>
              <dd>
                <span className="unis-card__value">
                  <span className="unis-card__figure">{formatCount(stats.courses)}</span> {languageNote(stats)}
                </span>
                <span className="unis-card__detail">{formatCount(stats.undergrad)} de 1er cycle</span>
                <span className="unis-card__detail">{formatCount(stats.grad)} de cycles supérieurs</span>
              </dd>
            </div>
            <div className="unis-card__fact">
              <dt>Correspondances probables</dt>
              <dd>
                {totalOf(stats.matches) === 0 ? (
                  <span className="unis-card__note">Aucune avec les cours de Poly comparés</span>
                ) : (
                  <LevelCounts counts={stats.matches} layout="list" />
                )}
              </dd>
            </div>
          </>
        )}
        <div className="unis-card__fact unis-card__fact--credits">
          <dt>Système de crédits</dt>
          <dd>
            <span className="unis-card__value">{credits.system}</span>
            {credits.hours && <span className="unis-card__detail">{credits.hours}</span>}
          </dd>
        </div>
      </dl>

      <p className="unis-card__more">
        <Link to={universityPath(university.id)} className="link-arrow unis-card__link">
          Voir la fiche<span className="visually-hidden"> de {university.name}</span>
        </Link>
      </p>
    </article>
  );
}
