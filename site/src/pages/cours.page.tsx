import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { SiteData } from '../../../shared/siteData';
import { buildIndex, searchCourses, tokenize, type ExplorerIndex } from '../logic/explorer/search';
import { Link, navigate } from '../router';
import { Callout, PageHeader } from '../ui';
import { filterCounts } from './cours/counts';
import { CourseResult } from './cours/CourseResult';
import { EmptyState } from './cours/EmptyState';
import { Filters } from './cours/Filters';
import { formatCount, resultCountLabel } from './cours/format';
import { SearchForm } from './cours/SearchForm';
import {
  activeFilterCount,
  canonicalText,
  COURS_PATH,
  hrefOf,
  INITIAL_STATE,
  normalizeState,
  parseState,
  serializeState,
  toExplorerQuery,
  type ExplorerState,
} from './cours/state';
import type { DataPageProps, PageDefinition } from './types';
import './cours/cours.css';

/** Pause de frappe après laquelle la recherche suit le champ. */
export const SEARCH_DELAY_MS = 150;
/** Cours affichés d’abord, puis à chaque « Afficher plus ». */
export const PAGE_SIZE = 50;

/** Index de recherche, construit une fois pour des données chargées. */
const indexes = new WeakMap<SiteData, ExplorerIndex>();
function indexOf(data: SiteData): ExplorerIndex {
  let index = indexes.get(data);
  if (!index) {
    index = buildIndex(data);
    indexes.set(data, index);
  }
  return index;
}

/** « Afficher 50 cours de plus », « Afficher les 12 derniers cours », « Afficher le dernier cours ». */
function moreLabel(remaining: number): string {
  if (remaining > PAGE_SIZE) return `Afficher ${PAGE_SIZE} cours de plus`;
  return remaining > 1 ? `Afficher les ${remaining} derniers cours` : 'Afficher le dernier cours';
}

/**
 * Recherche parmi les cours d’accueil. La recherche vit dans l’adresse (« #/cours?q=…&pays=… ») : elle se partage,
 * se recharge et suit les boutons précédent et suivant ; le champ de texte la rejoint après une courte pause.
 */
function CoursPage({ data, query }: DataPageProps) {
  const index = useMemo(() => indexOf(data), [data]);
  const queryKey = query.toString();
  const state = useMemo(() => parseState(new URLSearchParams(queryKey), index), [queryKey, index]);
  const serialized = serializeState(state);
  const explorerQuery = useMemo(() => toExplorerQuery(state), [state]);
  const tokens = useMemo(() => tokenize(state.text), [state.text]);

  // Texte du champ, en avance sur l’adresse pendant la frappe ; `sent` : dernier texte écrit dans l’adresse.
  const [draft, setDraft] = useState(state.text);
  const sent = useRef(state.text);
  const resultsHeadRef = useRef<HTMLDivElement>(null);

  /** Écrit la recherche dans l’adresse (sans nouvelle entrée d’historique) ; le champ suit si le texte change. */
  const commit = (next: ExplorerState) => {
    const normalized = normalizeState(next, index);
    sent.current = normalized.text;
    if (normalized.text !== canonicalText(draft)) setDraft(normalized.text);
    navigate(hrefOf(normalized), { replace: true });
  };

  // L’adresse a changé sans le champ (lien, précédent, suivant) : le champ prend son texte.
  useEffect(() => {
    if (state.text === sent.current) return;
    sent.current = state.text;
    setDraft(state.text);
  }, [state.text]);

  // Le texte tapé rejoint l’adresse après une pause de frappe.
  const commitDraft = useEffectEvent(() => commit({ ...state, text: draft }));
  useEffect(() => {
    if (canonicalText(draft) === sent.current) return;
    const timer = window.setTimeout(commitDraft, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft]);

  /** Change des filtres en gardant le texte tapé, même s’il n’a pas encore rejoint l’adresse. */
  const update = (patch: Partial<ExplorerState>) => commit({ ...state, text: draft, ...patch });

  /** Lance une autre recherche (suggestion, filtres effacés) ; le focus ira ensuite au nombre de résultats. */
  const focusResults = useRef(false);
  const apply = (next: ExplorerState) => {
    focusResults.current = true;
    commit(next);
  };
  useEffect(() => {
    if (!focusResults.current) return;
    focusResults.current = false;
    resultsHeadRef.current?.focus();
  }, [serialized]);

  // Pagination : remise à 50 cours dès que la recherche change.
  const [paging, setPaging] = useState({ key: serialized, shown: PAGE_SIZE });
  const shown = paging.key === serialized ? paging.shown : PAGE_SIZE;
  const { total, results } = useMemo(() => searchCourses(index, explorerQuery, { limit: shown }), [index, explorerQuery, shown]);
  const counts = useMemo(() => filterCounts(index, explorerQuery), [index, explorerQuery]);
  const activeCount = activeFilterCount(state);
  const listRef = useRef<HTMLOListElement>(null);
  const focusAt = useRef<number | null>(null);

  // Après « Afficher plus », le focus va au premier cours ajouté.
  useEffect(() => {
    const at = focusAt.current;
    if (at === null) return;
    focusAt.current = null;
    listRef.current?.querySelectorAll<HTMLElement>('.cours-result')[at]?.focus();
  }, [shown]);

  const showMore = () => {
    focusAt.current = results.length;
    setPaging({ key: serialized, shown: shown + PAGE_SIZE });
  };

  const universityCount = useMemo(() => new Set(index.courses.map((c) => c.university.id)).size, [index]);
  const remaining = total - results.length;

  return (
    <div className="cours">
      <PageHeader
        eyebrow="Cours d’accueil"
        title="Explorer les cours"
        lead={`Les ${formatCount(index.courses.length)} cours relevés dans les catalogues de ${formatCount(universityCount)} universités partenaires, avec leur source et leurs correspondances probables avec les cours de Poly.`}
      >
        <SearchForm value={draft} onChange={setDraft} onSubmit={() => commit({ ...state, text: draft })} />
      </PageHeader>

      <div className="container cours-layout">
        <Filters state={state} counts={counts} index={index} activeCount={activeCount} onChange={update} onReset={() => commit({ ...INITIAL_STATE, text: draft })} />

        <section className="cours-results" aria-labelledby="cours-resultats-titre">
          <h2 id="cours-resultats-titre" className="visually-hidden">
            Résultats
          </h2>
          <div ref={resultsHeadRef} tabIndex={-1} className="cours-results__head">
            <p className="cours-results__count" role="status">
              {resultCountLabel(total, state.text !== '' || activeCount > 0)}
            </p>
            {total > 1 && (
              <p className="cours-results__order">{state.text ? 'Classés par pertinence' : 'Classés par université, puis par code'}</p>
            )}
          </div>

          <Callout tone="info" title="Correspondances probables, à confirmer">
            <p>
              {'Niveaux calculés automatiquement, sans vérification humaine : la personne coordonnatrice des échanges du département décide des équivalences de ton contrat d’études. '}
              <Link to="/methode">Méthode de calcul</Link>
            </p>
          </Callout>

          {total === 0 ? (
            <EmptyState state={state} index={index} onApply={apply} />
          ) : (
            <>
              <ol ref={listRef} className="cours-list">
                {results.map((hit) => (
                  <li key={hit.course.id} className="cours-list__item">
                    <CourseResult hit={hit} tokens={tokens} polyCourseBySigle={index.polyCourseBySigle} />
                  </li>
                ))}
              </ol>
              <div className="cours-more">
                <p className="cours-more__count">
                  {remaining > 0
                    ? `${formatCount(results.length)} cours affichés sur ${formatCount(total)}`
                    : total > 1
                      ? `Les ${formatCount(total)} cours sont affichés.`
                      : 'Le cours trouvé est affiché.'}
                </p>
                {remaining > 0 && (
                  <button type="button" className="btn btn--secondary" onClick={showMore}>
                    {moreLabel(remaining)}
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export const page: PageDefinition = {
  path: COURS_PATH,
  title: 'Explorer les cours',
  nav: { label: 'Cours', order: 35 },
  Component: CoursPage,
};
