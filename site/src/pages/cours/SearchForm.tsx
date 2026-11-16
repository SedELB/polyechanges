import { useRef } from 'react';

export const SEARCH_INPUT_ID = 'cours-recherche';
const HINT_ID = 'cours-recherche-aide';
/** Règle de la recherche (logic/explorer) : champs cherchés, tous les mots exigés, accents et casse ignorés. */
export const SEARCH_HINT =
  'Code, mots du titre ou de la description, université : tous les mots doivent figurer dans le cours, accents et majuscules ignorés.';

/**
 * Champ de recherche, avec son libellé visible et sa règle : la recherche suit la frappe (la page attend une courte
 * pause) ; Entrée la lance tout de suite.
 */
export function SearchForm({ value, onChange, onSubmit }: { value: string; onChange: (value: string) => void; onSubmit: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <form
      role="search"
      aria-label="Cours d’accueil"
      className="cours-search"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label htmlFor={SEARCH_INPUT_ID} className="cours-search__label">
        Chercher un cours
      </label>
      <div className="cours-search__field">
        <svg className="cours-search__icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
          <circle cx="8.5" cy="8.5" r="5.75" />
          <path d="m13 13 4.5 4.5" />
        </svg>
        <input
          ref={inputRef}
          id={SEARCH_INPUT_ID}
          type="search"
          className="cours-search__input"
          value={value}
          placeholder="CS2810J, machine learning, operating system…"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-describedby={HINT_ID}
          onChange={(event) => onChange(event.target.value)}
        />
        {value !== '' && (
          <button
            type="button"
            className="cours-search__clear"
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
            }}
          >
            <span className="visually-hidden">Effacer la recherche</span>
          </button>
        )}
      </div>
      <p id={HINT_ID} className="cours-search__hint">
        {SEARCH_HINT}
      </p>
    </form>
  );
}
