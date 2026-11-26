import { countryName, inCountry } from '../logic/countries';
import { useMemo, useState } from 'react';
import type { CountryCode, University } from '../../../shared/types';
import { parseCountry } from '../content/universites/pays';
import { COUNTRY_ORDER, countrySummary, universityStats } from '../logic/universities/stats';
import { Link, navigate } from '../router';
import { PageHeader, Section } from '../ui';
import { countOf, formatCount } from './universites/format';
import { matchesSearch, searchTerms } from './universites/search';
import { ExchangeFilterChips } from '../components/ExchangeFilterChips';
import {
  anyExchangeFilter,
  exchangeFiltersPhrase,
  matchesExchangeFilters,
  NO_EXCHANGE_FILTERS,
  readExchangeFilters,
  writeExchangeFilters,
  type ExchangeFilters,
} from '../logic/universities/exchangeFilters';
import { UniversityTile } from './universites/UniversityTile';
import type { DataPageProps, PageDefinition } from './types';
import './universites/universites.css';

const SEARCH_ID = 'unis-recherche';
const COUNTRIES_LABEL_ID = 'unis-pays';

const byName = (a: University, b: University): number => a.name.localeCompare(b.name, 'fr');

/** Adresse du répertoire pour un pays (ou tous), une recherche (ou aucune) et les filtres de l’entente. */
function directoryPath(country: CountryCode | null, search: string, filters: ExchangeFilters): string {
  const params = new URLSearchParams();
  if (country) params.set('pays', country);
  if (search.trim() !== '') params.set('q', search);
  writeExchangeFilters(params, filters);
  const query = params.toString();
  return query === '' ? '/universites' : `/universites?${query}`;
}

/** Phrase lue après chaque changement de filtre : combien d’universités sont affichées, et pourquoi. */
function resultText(shown: number, country: CountryCode | null, search: string, filters: ExchangeFilters): string {
  const phrase = exchangeFiltersPhrase(filters);
  const where = `${phrase ? ` ${phrase}` : ''}${country ? ` ${inCountry(country)}` : ''}`;
  const query = search.trim();
  if (query === '') return `${countOf(shown, 'université', 'universités')}${where}`;
  if (shown === 0) return `Aucune université ne correspond à « ${query} »${where}.`;
  return `${countOf(shown, 'université correspond', 'universités correspondent')} à « ${query} »${where}`;
}

/**
 * Répertoire des universités partenaires : filtre par pays (synchronisé avec « ?pays= »), recherche par nom ou
 * par ville (« ?q= »), filtres de l’entente MoveOn (« ?programme=logiciel », « ?places=oui », « ?candidatures=peu »,
 * « ?moyenne=2.5 »), cartes regroupées par pays avec le résumé de chaque pays.
 */
function UniversitesPage({ data, query }: DataPageProps) {
  const urlSearch = query.get('q') ?? '';
  // La recherche suit l’adresse (précédent, lien partagé) mais reste à elle si l’adresse ne peut être réécrite.
  const [search, setSearch] = useState(urlSearch);
  const [seenUrlSearch, setSeenUrlSearch] = useState(urlSearch);
  if (urlSearch !== seenUrlSearch) {
    setSeenUrlSearch(urlSearch);
    setSearch(urlSearch);
  }

  const stats = useMemo(() => universityStats(data), [data]);
  const summaries = useMemo(() => countrySummary(data), [data]);
  const country = parseCountry(query.get('pays'), summaries.map((s) => s.countryCode));
  const terms = useMemo(() => searchTerms(search), [search]);
  const filters = readExchangeFilters(query);
  const searched = useMemo(() => data.universities.filter((u) => matchesSearch(u, terms)), [data, terms]);
  const found = searched.filter((u) => matchesExchangeFilters(u, filters));

  const countries = summaries.filter((s) => s.universities > 0);
  const foundIn = (code: CountryCode | null) => found.filter((u) => code === null || u.countryCode === code).length;
  const groups = countries
    .filter((s) => country === null || s.countryCode === country)
    .map((summary) => ({ summary, universities: found.filter((u) => u.countryCode === summary.countryCode).sort(byName) }))
    .filter((group) => group.universities.length > 0);
  const shown = groups.reduce((n, group) => n + group.universities.length, 0);

  const go = (nextCountry: CountryCode | null, nextSearch: string, nextFilters = filters) => {
    try {
      navigate(directoryPath(nextCountry, nextSearch, nextFilters), { replace: true });
    } catch {
      // Navigateur qui limite les réécritures d’adresse : le filtre reste affiché, l’adresse suivra au prochain changement.
    }
  };
  const changeSearch = (value: string) => {
    setSearch(value);
    go(country, value);
  };

  const chips: { code: CountryCode | null; label: string }[] = [
    { code: null, label: 'Tous' },
    ...countries.map((s) => ({ code: s.countryCode, label: countryName(s.countryCode) })),
  ];

  return (
    <>
      <PageHeader
        eyebrow="Répertoire"
        title="Universités partenaires"
        lead="Les universités partenaires couvertes par Polyéchanges : leurs cours, leurs correspondances probables avec les cours de génie logiciel de Poly, leurs crédits et leurs trimestres, chaque fait avec sa source."
      >
        <dl className="unis-kpis">
          <div className="unis-kpi">
            <dt>Universités partenaires</dt>
            <dd>{formatCount(data.universities.length)}</dd>
          </div>
          <div className="unis-kpi">
            <dt>Pays</dt>
            <dd>{formatCount(countries.length)}</dd>
          </div>
          <div className="unis-kpi">
            <dt>Cours répertoriés</dt>
            <dd>{formatCount(data.hostCourses.length)}</dd>
          </div>
          <div className="unis-kpi">
            <dt>Correspondances probables</dt>
            <dd>{formatCount(data.matches.length)}</dd>
          </div>
        </dl>
      </PageHeader>

      <div className="container unis-page">
        <div className="unis-filters" role="search" aria-label="Filtrer les universités">
          <div className="unis-search">
            <label htmlFor={SEARCH_ID} className="unis-search__label">
              Chercher une université
            </label>
            <div className="unis-search__field">
              <svg className="unis-search__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <circle cx="8.5" cy="8.5" r="5.75" />
                <path d="m13 13 4.5 4.5" />
              </svg>
              <input
                id={SEARCH_ID}
                type="search"
                className="unis-search__input"
                placeholder="Nom ou ville"
                autoComplete="off"
                spellCheck={false}
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
              />
            </div>
          </div>
          <div className="unis-chips" role="group" aria-labelledby={COUNTRIES_LABEL_ID}>
            <span id={COUNTRIES_LABEL_ID} className="unis-chips__label">
              Pays
            </span>
            {chips.map(({ code, label }) => {
              const n = foundIn(code);
              return (
                <button
                  key={code ?? 'tous'}
                  type="button"
                  className="unis-chip"
                  aria-pressed={country === code}
                  onClick={() => go(code, search)}
                >
                  {label}
                  <span className="visually-hidden">, </span>
                  <span className="unis-chip__count">
                    {formatCount(n)}
                    <span className="visually-hidden">{n >= 2 ? ' universités' : ' université'}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <ExchangeFilterChips
            universities={searched}
            filters={filters}
            onToggle={(key) => go(country, search, { ...filters, [key]: !filters[key] })}
          />
        </div>

        <div className="unis-results">
          <p className="unis-results__count" aria-live="polite">
            {resultText(shown, country, search, filters)}
          </p>
          {shown === 0 && (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                setSearch('');
                go(country, '', NO_EXCHANGE_FILTERS);
              }}
            >
              {anyExchangeFilter(filters) ? 'Effacer la recherche et les filtres' : 'Effacer la recherche'}
            </button>
          )}
        </div>

        {groups.map(({ summary, universities }) => {
          const headingId = `unis-groupe-${summary.countryCode}`;
          return (
            <section key={summary.countryCode} className="unis-group" aria-labelledby={headingId}>
              <div className="unis-group__head">
                <h2 id={headingId} className="unis-group__title">
                  {countryName(summary.countryCode)}
                </h2>
                <p className="unis-group__summary">
                  {countOf(summary.universities, 'université', 'universités')} ·{' '}
                  {countOf(summary.courses, 'cours répertorié', 'cours répertoriés')} ·{' '}
                  {countOf(summary.matches, 'correspondance probable', 'correspondances probables')}
                </p>
              </div>
              <ul className="unis-grid" role="list">
                {universities.map((university) => (
                  <li key={university.id}>
                    <UniversityTile university={university} stats={stats.get(university.id)!} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <Section title="Comment lire ces fiches" tone="muted">
        <dl className="unis-legend">
          <div>
            <dt>Cours répertoriés</dt>
            <dd>
              Les cours relevés dans le catalogue public de chaque université, donnés en anglais ou de langue non précisée
              par la source. La liste peut être incomplète : le catalogue de l’université fait foi.
            </dd>
          </div>
          <div>
            <dt>Correspondances probables</dt>
            <dd>
              Un cours de Poly comparé et un cours de l’université qui en couvre une partie des notions. Le niveau, élevée,
              moyenne ou faible, est calculé automatiquement et n’est vérifié par personne.
            </dd>
          </div>
          <div>
            <dt>Qui décide</dt>
            <dd>
              La personne coordonnatrice des échanges du département décide des équivalences, au moment de ton contrat
              d’études.
            </dd>
          </div>
        </dl>
        <p>
          <Link to="/methode" className="link-arrow">
            Comment les cours sont comparés
          </Link>
        </p>
      </Section>
    </>
  );
}

export const page: PageDefinition = {
  path: '/universites',
  title: 'Universités partenaires',
  nav: { label: 'Universités', order: 30 },
  Component: UniversitesPage,
};
