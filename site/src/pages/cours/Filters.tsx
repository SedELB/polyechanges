import { useMemo, useRef, useState } from 'react';
import type { CountryCode, HostTerm, University } from '../../../../shared/types';
import type { Cycle, ExplorerIndex } from '../../logic/explorer/search';
import { CYCLE_LABEL } from '../../logic/format';
import { COUNTRY_NAMES_FR } from '../../screens/WorldMap';
import type { FilterCounts } from './counts';
import { formatCount } from './format';
import { COUNTRY_CODES, type ExplorerState } from './state';

export const FILTERS_PANEL_ID = 'cours-filtres-panneau';
const TITLE_ID = 'cours-filtres-titre';
const collator = new Intl.Collator('fr');

const CYCLE_OPTIONS: readonly { value: 'tous' | Cycle; label: string }[] = [
  { value: 'tous', label: 'Tous les cycles' },
  { value: 'undergrad', label: CYCLE_LABEL.undergrad },
  { value: 'grad', label: CYCLE_LABEL.grad },
];

/** La règle du filtre de trimestre (logic/explorer) et la correspondance des trimestres (TERM_MAP). */
export const TERM_HINT =
  'Un cours dont le trimestre n’est pas publié reste dans la liste : vérifie-le auprès de l’université. Un départ à l’hiver correspond au trimestre de printemps de l’université d’accueil.';

const TERM_OPTIONS: readonly { value: 'tous' | HostTerm; label: string }[] = [
  { value: 'tous', label: 'Tous les trimestres' },
  { value: 'fall', label: 'Automne' },
  { value: 'spring', label: 'Printemps' },
];

/** Nombre de cours, lu « 745 cours » par un lecteur d’écran. */
function Count({ n }: { n: number }) {
  return (
    <span className="cours-count">
      {formatCount(n)}
      <span className="visually-hidden"> cours</span>
    </span>
  );
}

/** Pays qui ont au moins une université dans les données, dans l’ordre de leur nom. */
function countriesOf(universities: readonly University[]): CountryCode[] {
  const present = new Set(universities.map((u) => u.countryCode));
  return COUNTRY_CODES.filter((code) => present.has(code)).sort((a, b) => collator.compare(COUNTRY_NAMES_FR[a], COUNTRY_NAMES_FR[b]));
}

function RadioList<T extends string>({
  name,
  legend,
  options,
  value,
  counts,
  onChange,
  hint,
}: {
  name: string;
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  counts: Record<T, number>;
  onChange: (value: T) => void;
  /** Précision sous les choix, liée au groupe. */
  hint?: string;
}) {
  const hintId = `${name}-aide`;
  return (
    <fieldset className="cours-filter" aria-describedby={hint ? hintId : undefined}>
      <legend className="cours-filter__legend">{legend}</legend>
      <div className="cours-options">
        {options.map((option) => (
          <label key={option.value} className="cours-option">
            <input
              type="radio"
              className="cours-option__input"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span className="cours-option__label">{option.label}</span>
            <Count n={counts[option.value]} />
          </label>
        ))}
      </div>
      {hint && (
        <p id={hintId} className="cours-filter__hint">
          {hint}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Filtres de la recherche, chacun avec le nombre de cours qu’il donnerait : pays (puces), université (liste),
 * cycle, trimestre et contenu. Sur grand écran, une colonne toujours visible ; sur petit écran, un panneau que
 * l’on ouvre au besoin.
 */
export function Filters({
  state,
  counts,
  index,
  activeCount,
  onChange,
  onReset,
}: {
  state: ExplorerState;
  counts: FilterCounts;
  index: ExplorerIndex;
  /** Nombre de filtres choisis. */
  activeCount: number;
  onChange: (patch: Partial<ExplorerState>) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const countries = useMemo(() => countriesOf(index.universities), [index]);
  // Universités des pays cochés (toutes sans pays coché), groupées par pays.
  const groups = useMemo(
    () =>
      countries
        .filter((code) => state.countryCodes.length === 0 || state.countryCodes.includes(code))
        .map((code) => ({ code, universities: index.universities.filter((u) => u.countryCode === code) })),
    [countries, index, state.countryCodes],
  );
  const allUniversities = Object.values(counts.universities).reduce((sum, n) => sum + n, 0);

  const toggleCountry = (code: CountryCode) =>
    onChange({
      countryCodes: state.countryCodes.includes(code) ? state.countryCodes.filter((c) => c !== code) : [...state.countryCodes, code],
    });

  const reset = () => {
    onReset();
    // Le bouton disparaît : le focus revient au titre du panneau.
    titleRef.current?.focus();
  };

  return (
    <section className="cours-filters card" aria-labelledby={TITLE_ID}>
      <div className="cours-filters__head">
        <h2 id={TITLE_ID} ref={titleRef} tabIndex={-1} className="cours-filters__title">
          Filtres
          {activeCount > 0 && (
            <span className="cours-filters__active">
              {activeCount}
              <span className="visually-hidden">{activeCount > 1 ? ' filtres choisis' : ' filtre choisi'}</span>
            </span>
          )}
        </h2>
        {activeCount > 0 && (
          <button type="button" className="btn btn--ghost btn--sm cours-filters__reset" onClick={reset}>
            Effacer<span className="visually-hidden"> les filtres</span>
          </button>
        )}
        <button
          type="button"
          className="btn btn--secondary btn--sm cours-filters__toggle"
          aria-expanded={open}
          aria-controls={FILTERS_PANEL_ID}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Masquer' : 'Afficher'}
          <span className="visually-hidden"> les filtres</span>
        </button>
      </div>

      <div id={FILTERS_PANEL_ID} className="cours-filters__panel" data-open={open ? 'true' : undefined}>
        <fieldset className="cours-filter">
          <legend className="cours-filter__legend">Pays</legend>
          <div className="cours-chips">
            {countries.map((code) => (
              <label key={code} className="cours-chip" data-empty={counts.countries[code] === 0 ? 'true' : undefined}>
                <input
                  type="checkbox"
                  className="cours-chip__input"
                  checked={state.countryCodes.includes(code)}
                  onChange={() => toggleCountry(code)}
                />
                <span className="cours-chip__box" aria-hidden="true" />
                <span className="cours-chip__name">{COUNTRY_NAMES_FR[code]}</span>
                <Count n={counts.countries[code]} />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="cours-filter">
          <label htmlFor="cours-universite" className="cours-filter__legend">
            Université
          </label>
          <div className="cours-select">
            <select
              id="cours-universite"
              className="cours-select__input"
              value={state.universityId ?? ''}
              onChange={(event) => onChange({ universityId: event.target.value || null })}
            >
              <option value="">{`Toutes les universités (${formatCount(allUniversities)})`}</option>
              {groups.map((group) => (
                <optgroup key={group.code} label={COUNTRY_NAMES_FR[group.code]}>
                  {group.universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {`${u.name} (${formatCount(counts.universities[u.id] ?? 0)})`}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        <RadioList
          name="cours-cycle"
          legend="Cycle d’études"
          options={CYCLE_OPTIONS}
          value={state.cycle}
          counts={counts.cycles}
          onChange={(cycle) => onChange({ cycle })}
        />

        <RadioList
          name="cours-trimestre"
          legend="Trimestre"
          options={TERM_OPTIONS}
          value={state.term}
          counts={counts.terms}
          onChange={(term) => onChange({ term })}
          hint={TERM_HINT}
        />

        <fieldset className="cours-filter">
          <legend className="cours-filter__legend">Contenu</legend>
          <div className="cours-options">
            <label className="cours-option">
              <input
                type="checkbox"
                className="cours-option__input"
                checked={state.withDescription}
                aria-describedby="cours-desc-aide"
                onChange={(event) => onChange({ withDescription: event.target.checked })}
              />
              <span className="cours-option__label">Avec une description</span>
              <Count n={counts.withDescription} />
            </label>
            <p id="cours-desc-aide" className="cours-filter__hint cours-filter__hint--option">
              Sans description, seul le titre a pu être comparé aux cours de Poly.
            </p>
            <label className="cours-option">
              <input
                type="checkbox"
                className="cours-option__input"
                checked={state.withMatches}
                aria-describedby="cours-corr-aide"
                onChange={(event) => onChange({ withMatches: event.target.checked })}
              />
              <span className="cours-option__label">Avec une correspondance probable</span>
              <Count n={counts.withMatches} />
            </label>
            <p id="cours-corr-aide" className="cours-filter__hint cours-filter__hint--option">
              Au moins un cours de Poly correspond, quel que soit le niveau.
            </p>
          </div>
        </fieldset>
      </div>
    </section>
  );
}
