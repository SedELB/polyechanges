import { countryShortName } from '../../logic/countries';
import { useId, type Ref } from 'react';
import { shortName } from '../../content/coordination/universites';
import type { Coverage } from '../../logic/coordination/coverage';
import { WORKLOAD_LABEL, termsLabel } from '../../logic/coordination/labels';
import { CYCLE_LABEL, formatCredits, formatDay } from '../../logic/format';
import { Link } from '../../router';
import { LevelBadge } from '../../ui';
import { LEVEL_COUNT, LEVELS, capitalize, count, formatPercent } from './text';
import type { CellRef } from './view';

export interface CellDetailProps {
  cell: CellRef;
  coverage: Coverage;
  /** Résumé des réglages : « Départ à l’automne, tous les cycles ». */
  settings: string;
  /** Titre du panneau, qui reçoit le focus à l’ouverture. */
  headingRef: Ref<HTMLHeadingElement>;
  onClose: () => void;
  /** Filtre le tableau des correspondances sur ce cours et cette université. */
  onShowPairs: () => void;
}

/**
 * Détail d’une case de la matrice : tous les candidats du cours de Poly dans l’université, du meilleur au moins bon,
 * avec leur niveau, le contenu couvert, la charge, le cycle, les trimestres et la page source. Échap ou « Fermer »
 * referme le panneau.
 */
export function CellDetail({ cell, coverage, settings, headingRef, onClose, onShowPairs }: CellDetailProps) {
  const headingId = useId();
  const poly = coverage.rows.find((row) => row.sigle === cell.sigle);
  const column = coverage.columns.find((c) => c.university.id === cell.universityId);
  if (!poly || !column) return null;
  const { university } = column;
  const short = shortName(university);
  const content = coverage.cells[poly.sigle]![university.id]!;
  const levels = LEVELS.filter((level) => content.counts[level] > 0).map((level) => LEVEL_COUNT(level, content.counts[level]));

  return (
    <section
      className="coord-detail card"
      aria-labelledby={headingId}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="coord-detail__head">
        <div className="coord-detail__titles">
          <p className="eyebrow">Détail de la case</p>
          <h3 id={headingId} ref={headingRef} tabIndex={-1} className="coord-detail__title">
            {`${poly.sigle} · ${short}`}
          </h3>
          <p className="coord-detail__pair">
            <span>{`${poly.title} (${formatCredits(poly.credits, ' Poly')})`}</span>
            <span>{`${university.name} · ${university.city}, ${countryShortName(university.countryCode)}`}</span>
          </p>
          <p className="small">
            {content.candidates.length > 0
              ? `${count(content.candidates.length, 'candidat')} : ${levels.join(', ')} · ${settings}`
              : settings}
          </p>
        </div>
        <button type="button" className="btn btn--ghost btn--sm coord-detail__close" onClick={onClose}>
          Fermer<span className="visually-hidden"> le détail</span>
        </button>
      </div>

      {content.candidates.length === 0 ? (
        <p className="notice">Aucun candidat avec ces réglages : changez le trimestre ou le cycle pour en voir.</p>
      ) : (
        <div className="table-wrap">
          <table className="table coord-detail__table">
            <caption className="visually-hidden">{`Candidats de ${poly.sigle} à ${short}, du niveau le plus élevé au plus faible`}</caption>
            <thead>
              <tr>
                <th scope="col">Cours d’accueil</th>
                <th scope="col">Niveau</th>
                <th scope="col" className="num">
                  Contenu couvert
                </th>
                <th scope="col">Charge</th>
                <th scope="col">Cycle</th>
                <th scope="col">Trimestres</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {content.candidates.map(({ match, course }) => (
                <tr key={course.id}>
                  <td>
                    <span className="coord-code">{course.code}</span>
                    <span className="coord-sub coord-sub--ink">{course.title}</span>
                    {match.textUsed === 'titre' && <span className="coord-sub">comparé sur le titre seul</span>}
                  </td>
                  <td>
                    <LevelBadge level={match.level} />
                  </td>
                  <td className="num">
                    {formatPercent(match.contentScore)}
                    <span className="coord-sub">{`${match.notionsFound.length} notions sur ${match.notionsFound.length + match.notionsMissing.length}`}</span>
                  </td>
                  <td>
                    {capitalize(WORKLOAD_LABEL[match.workload])}
                    <span className="coord-sub">{course.credits === null ? 'crédits non publiés' : formatCredits(course.credits)}</span>
                  </td>
                  <td>
                    <span className="cycle" data-cycle={course.level}>
                      {CYCLE_LABEL[course.level]}
                    </span>
                  </td>
                  <td>{capitalize(termsLabel(course.terms))}</td>
                  <td>
                    <a href={course.sourceUrl} target="_blank" rel="noreferrer">
                      Page du cours<span className="visually-hidden">{` ${course.code} (nouvel onglet)`}</span>
                    </a>
                    <span className="coord-sub">{`collecté le ${formatDay(course.collectedAt)}`}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="coord-detail__actions">
        <button type="button" className="btn btn--secondary btn--sm" onClick={onShowPairs}>
          Voir ces paires dans le tableau
        </button>
        <Link to={`/universites/${encodeURIComponent(university.id)}`} className="link-arrow">
          {`Fiche de ${short}`}
        </Link>
      </div>
    </section>
  );
}
