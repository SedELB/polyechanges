import { useId } from 'react';
import type { University } from '../../../shared/types';
import { EXCHANGE_FILTERS, EXCHANGE_FILTERS_NOTE, type ExchangeFilterKey, type ExchangeFilters } from '../logic/universities/exchangeFilters';
import { formatCount } from '../pages/universites/format';
import '../pages/universites/universites.css';

/**
 * Boutons des filtres de l'entente MoveOn (génie logiciel, places, candidatures, moyenne), avec les classes des
 * filtres du répertoire. Chaque bouton compte les universités de `universities` qui passent ce filtre ; un filtre
 * dont aucune université ne publie le fait n'est pas proposé.
 */
export function ExchangeFilterChips({
  universities,
  filters,
  onToggle,
}: {
  universities: readonly University[];
  filters: ExchangeFilters;
  onToggle: (key: ExchangeFilterKey) => void;
}) {
  const labelId = useId();
  const offered = EXCHANGE_FILTERS.map((f) => ({ ...f, count: universities.filter(f.test).length })).filter(
    (f) => f.count > 0 || filters[f.key],
  );
  if (offered.length === 0) return null;
  return (
    <div className="unis-chips unis-chips--programme" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="unis-chips__label">
        Entente
      </span>
      {offered.map((f) => (
        <button key={f.key} type="button" className="unis-chip" aria-pressed={filters[f.key]} onClick={() => onToggle(f.key)}>
          {f.label}
          <span className="visually-hidden">, </span>
          <span className="unis-chip__count">
            {formatCount(f.count)}
            <span className="visually-hidden">{f.count >= 2 ? ' universités' : ' université'}</span>
          </span>
        </button>
      ))}
      <span className="unis-chips__note">{EXCHANGE_FILTERS_NOTE}</span>
    </div>
  );
}
