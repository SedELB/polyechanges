import { useId, useState, type KeyboardEvent } from 'react';
import type { Provenance } from '../../../shared/types';
import { formatDay } from '../logic/format';
import { QuotedText } from './QuotedText';
import './FactSource.css';

/**
 * Source d'un fait : lien, date de consultation et extrait exact, dans un panneau qu'un bouton ouvre et referme.
 * Tout reste du contenu « en ligne » (button, span) : le composant peut donc se placer dans un paragraphe, ce que
 * `<details>` ne permet pas (HTML invalide, signalé par React).
 */
export function FactSource({ label, provenance }: { label: string; provenance: Provenance | undefined }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (!provenance) {
    return (
      <span className="fact-source fact-source--missing" role="group" aria-label={`Source : ${label}`}>
        source non disponible
      </span>
    );
  }
  // Échap referme le panneau et rend le focus au bouton.
  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    setOpen(false);
    (event.currentTarget.querySelector('button') as HTMLButtonElement | null)?.focus();
  };
  return (
    <span className="fact-source" role="group" aria-label={`Source : ${label}`} onKeyDown={onKeyDown}>
      <button
        type="button"
        className="fact-source__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        source
      </button>
      <span id={panelId} className="fact-source__panel" hidden={!open}>
        <a href={provenance.url} target="_blank" rel="noreferrer">
          {provenance.url}
        </a>
        <span>consulté le {formatDay(provenance.retrievedAt)}</span>
        <QuotedText className="fact-source__quote" text={provenance.quote} source={provenance.url} />
        {provenance.context?.map((c, i) => (
          <span key={i} className="fact-source__quote">{`Contexte : « ${c.quote} » (ligne ${c.locator.line})`}</span>
        ))}
        {provenance.stale && <span>extrait introuvable lors du dernier rafraîchissement</span>}
      </span>
    </span>
  );
}
