import { useId } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  /** Nom du groupe, lu avant chaque option. */
  legend: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Précision sous les options, reliée au groupe. */
  hint?: string;
}

/**
 * Choix exclusif présenté comme une barre de segments : des boutons radio natifs (Tab entre dans le groupe, les
 * flèches changent d’option), dans un fieldset nommé par sa légende. L’option choisie prend la couleur de marque.
 */
export function Segmented<T extends string>({ legend, options, value, onChange, hint }: SegmentedProps<T>) {
  const name = useId();
  const hintId = `${name}-aide`;
  return (
    <fieldset className="coord-seg" aria-describedby={hint ? hintId : undefined}>
      <legend className="coord-seg__legend">{legend}</legend>
      <div className="coord-seg__track">
        {options.map((option) => (
          <label key={option.value} className="coord-seg__option">
            <input
              type="radio"
              className="coord-seg__input"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="coord-seg__label">{option.label}</span>
          </label>
        ))}
      </div>
      {hint ? (
        <p id={hintId} className="coord-seg__hint small">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
