import { useState } from 'react';
import type { PolyCourseOut, SiteData } from '../../../shared/siteData';
import { CYCLE_LABEL, LEVEL_LABEL } from '../logic/format';
import type { RankedUniversity } from '../logic/rank';
import { FactSource } from './FactSource';
import { PairDetail } from './PairDetail';
import { Restrictions } from './Restrictions';
import './UniversityCard.css';

/**
 * Contact des échanges : aucune adresse courriel n'est publiée (décision du 26 nov. 2026) ; la carte renvoie vers le
 * site de l'université quand il est connu.
 */
function ExchangeContact({ university }: { university: RankedUniversity['university'] }) {
  if (university.exchangeContact) {
    return (
      <p>
        Contact des échanges : {university.exchangeContact}{' '}
        <FactSource label="contact des échanges" provenance={university.provenance.exchangeContact} />
      </p>
    );
  }
  if (university.website) {
    return (
      <p>
        Contact des échanges : voir le{' '}
        <a href={university.website} target="_blank" rel="noreferrer">
          site de l’université<span className="visually-hidden"> (nouvel onglet)</span>
        </a>
      </p>
    );
  }
  return <p>Contact des échanges non publié</p>;
}

export function UniversityCard({
  ranked,
  data,
  chosen = false,
  onToggleChoice,
}: {
  ranked: RankedUniversity;
  data: SiteData;
  chosen?: boolean;
  onToggleChoice?: () => void;
}) {
  const { university, covered, total, pairs, status } = ranked;
  const [open, setOpen] = useState<Set<string>>(new Set());
  const titleId = `uni-${university.id}`;
  const polyBySigle = new Map<string, PolyCourseOut>(data.polyCourses.map((c) => [c.sigle, c]));

  const toggle = (sigle: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(sigle)) next.add(sigle);
      return next;
    });

  return (
    <article className="ucard card" aria-labelledby={titleId}>
      <header className="ucard__head">
        <h2 id={titleId} className="ucard__name">
          {university.name}
        </h2>
        <p className="small">{university.city}</p>
        <Restrictions university={university} />
        {status === 'ok' ? (
          <p className="badge" data-status={status}>{`${covered} cours sur ${total} ${covered > 1 ? 'couverts' : 'couvert'}`}</p>
        ) : (
          <p className="badge" data-status={status}>
            {status === 'catalogue_non_lu' ? 'Catalogue non lu cette année' : 'Catalogue non public'}
          </p>
        )}
        {onToggleChoice && (
          <button type="button" className={chosen ? "btn btn--ghost" : "btn"} onClick={onToggleChoice}>
            {chosen ? `Retirer ${university.name}` : `Garder ${university.name}`}
          </button>
        )}
      </header>

      {status === 'catalogue_non_lu' ? (
        <div className="ucard__body">
          <p className="small">
            Les pages du catalogue de cette université n’ont pas été lues cette année : la liste de ses cours n’est pas
            connue, ce qui ne veut pas dire qu’aucun cours ne correspond.
          </p>
          <ExchangeContact university={university} />
        </div>
      ) : status === 'catalogue_non_public' ? (
        <div className="ucard__body">
          <p className="small">
            Le catalogue des cours n’est pas public{' '}
            <FactSource label="catalogue public" provenance={university.provenance.catalogPublic} />
          </p>
          <ExchangeContact university={university} />
        </div>
      ) : (
        <ul className="ucard__pairs">
          {pairs.map((pair) => {
            const poly = polyBySigle.get(pair.polySigle)!;
            const isOpen = open.has(pair.polySigle);
            const panelId = `${titleId}-${pair.polySigle}`;
            return (
              <li key={pair.polySigle} className="ucard__pair" data-covered={pair.best ? 'true' : 'false'}>
                <button type="button" className="ucard__toggle" aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(pair.polySigle)}>
                  <span>
                    <strong>{poly.sigle}</strong> {poly.title}
                  </span>
                  <span className="ucard__summary small">
                    {pair.best ? (
                      <>
                        {`${pair.best.course.code} · niveau ${LEVEL_LABEL[pair.best.match.level]} · `}
                        <span className="cycle" data-cycle={pair.best.course.level}>
                          {CYCLE_LABEL[pair.best.course.level]}
                        </span>
                        {pair.best.termUnknown ? ' · trimestre non publié' : ''}
                      </>
                    ) : (
                      'Aucun équivalent trouvé'
                    )}
                  </span>
                </button>
                <div id={panelId} hidden={!isOpen}>
                  {isOpen && <PairDetail pair={pair} poly={poly} university={university} data={data} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}
