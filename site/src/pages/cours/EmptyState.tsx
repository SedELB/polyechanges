import { useMemo } from 'react';
import { englishSuggestions, EXAMPLE_SEARCHES } from '../../content/cours/recherche';
import { searchCourses, type ExplorerIndex } from '../../logic/explorer/search';
import { Link } from '../../router';
import { formatCount } from './format';
import { activeFilterCount, canonicalText, toExplorerQuery, withoutFilters, type ExplorerState } from './state';

/** Cours de Poly dont le sigle est la recherche (« inf2010 », « INF 2010 »), s’il y en a un. */
function polyCourseOf(text: string, index: ExplorerIndex) {
  const sigle = canonicalText(text).replace(/\s+/gu, '').toUpperCase();
  return sigle ? (index.polyCourseBySigle.get(sigle) ?? null) : null;
}

/** Recherche proposée : un bouton qui la lance, avec le nombre de cours qu’elle trouve. */
function SuggestionButton({ text, total, onClick }: { text: string; total: number; onClick: () => void }) {
  return (
    <button type="button" className="cours-suggestion" onClick={onClick}>
      <span className="cours-suggestion__text">{text}</span>
      <span className="cours-count">
        {formatCount(total)}
        <span className="visually-hidden"> cours</span>
      </span>
    </button>
  );
}

/**
 * Aucun cours trouvé : ce qui l’explique (filtres, sigle de Poly, recherche en français) et des recherches qui
 * trouvent quelque chose avec les filtres choisis.
 */
export function EmptyState({ state, index, onApply }: { state: ExplorerState; index: ExplorerIndex; onApply: (next: ExplorerState) => void }) {
  const filters = activeFilterCount(state);
  const tips = useMemo(() => {
    const totalFor = (next: ExplorerState) => searchCourses(index, toExplorerQuery(next), { limit: 0 }).total;
    const withText = (text: string) => ({ text, total: totalFor({ ...state, text }) });
    const english = englishSuggestions(state.text)
      .map(withText)
      .filter((s) => s.total > 0);
    const examples = EXAMPLE_SEARCHES.filter((text) => !english.some((s) => s.text === text))
      .map(withText)
      .filter((s) => s.total > 0);
    return {
      unfiltered: filters > 0 && state.text !== '' ? totalFor(withoutFilters(state)) : 0,
      poly: polyCourseOf(state.text, index),
      english,
      examples,
    };
  }, [state, index, filters]);

  return (
    <div className="cours-empty">
      <h3 className="cours-empty__title">Aucun cours ne correspond à ta recherche</h3>
      <ul className="cours-empty__tips">
        {tips.unfiltered > 0 && (
          <li>
            <p>{`Sans les filtres, ta recherche trouve ${formatCount(tips.unfiltered)} cours.`}</p>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => onApply(withoutFilters(state))}>
              Effacer les filtres
            </button>
          </li>
        )}
        {filters > 0 && state.text === '' && (
          <li>
            <p>{'Retire un filtre : chacun réduit la liste.'}</p>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => onApply(withoutFilters(state))}>
              Effacer les filtres
            </button>
          </li>
        )}
        {tips.poly && (
          <li>
            <p>
              {`« ${tips.poly.sigle} » est le sigle d’un cours de Poly (${tips.poly.title}) : cette page cherche parmi les cours des universités d’accueil. Pour les correspondances d’un cours de Poly, passe par `}
              <Link to="/outil">l’outil Équivalences</Link>.
            </p>
          </li>
        )}
        {tips.english.length > 0 && (
          <li>
            <p>{'Les catalogues sont rédigés en anglais. Essaie plutôt :'}</p>
            <div className="cours-suggestions">
              {tips.english.map((s) => (
                <SuggestionButton key={s.text} text={s.text} total={s.total} onClick={() => onApply({ ...state, text: s.text })} />
              ))}
            </div>
          </li>
        )}
        {state.text !== '' && (
          <li>
            <p>
              {
                'Vérifie l’orthographe ou raccourcis un mot : « network » trouve aussi « networking ». Tous les mots doivent se trouver dans le cours ; retire ceux qui ne sont pas essentiels.'
              }
            </p>
          </li>
        )}
      </ul>
      {tips.examples.length > 0 && (
        <div className="cours-empty__examples">
          <p className="cours-empty__label">Exemples de recherches</p>
          <div className="cours-suggestions">
            {tips.examples.map((s) => (
              <SuggestionButton key={s.text} text={s.text} total={s.total} onClick={() => onApply({ ...state, text: s.text })} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
