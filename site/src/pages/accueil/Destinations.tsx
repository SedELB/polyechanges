import { countryName } from '../../logic/countries';
import { useMemo } from 'react';
import type { SiteData } from '../../../../shared/siteData';
import { Link } from '../../router';
import { Section } from '../../ui';
import { destinations, universitiesLabel } from './figures';

export const DESTINATIONS_ID = 'destinations';

/** Cartes en attente des données : autant que de pays connus, sans texte. */
/** Cartes grises pendant le chargement. */
const PLACEHOLDER_CARDS = 4;

/**
 * Destinations : une carte par pays ou territoire, avec ses universités partenaires ; la carte entière mène à la
 * liste des universités de ce pays.
 */
export function Destinations({ data }: { data: SiteData | null }) {
  const list = useMemo(() => (data ? destinations(data) : null), [data]);
  return (
    <Section id={DESTINATIONS_ID} title="Destinations">
      <p className="lead accueil-section__lead">Les universités partenaires, par pays ou territoire.</p>
      {list === null ? (
        <div className="accueil-destinations" aria-busy="true">
          <p className="visually-hidden">Chargement des destinations…</p>
          {Array.from({ length: PLACEHOLDER_CARDS }, (_, i) => (
            <div key={i} className="accueil-destinations__item accueil-destinations__item--pending" aria-hidden="true">
              <span className="accueil-skeleton accueil-skeleton--code" />
              <span className="accueil-skeleton accueil-skeleton--label" />
              <span className="accueil-skeleton accueil-skeleton--text" />
              <span className="accueil-skeleton accueil-skeleton--text" />
            </div>
          ))}
        </div>
      ) : (
        <ul className="accueil-destinations" role="list">
          {list.map(({ countryCode, universities }) => (
            <li key={countryCode} className="accueil-destinations__item" data-country={countryCode}>
              <h3 className="accueil-destinations__title">
                <Link to={`/universites?pays=${countryCode}`} className="accueil-destinations__link">
                  {countryName(countryCode)}
                </Link>
              </h3>
              <p className="accueil-destinations__count">{universitiesLabel(universities.length)}</p>
              <ul className="accueil-destinations__names" role="list" lang="en">
                {universities.map((u) => (
                  <li key={u.id}>{u.name}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <p>
        <Link to="/universites" className="link-arrow">
          Voir toutes les universités partenaires
        </Link>
      </p>
    </Section>
  );
}
