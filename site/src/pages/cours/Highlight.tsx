import { useMemo, type ReactNode } from 'react';
import { highlightRanges } from '../../logic/explorer/search';

/** Texte dont les mots cherchés sont marqués (`<mark>`), sans tenir compte des accents ni de la casse. */
export function Highlight({ text, tokens }: { text: string; tokens: readonly string[] }) {
  const parts = useMemo(() => {
    const ranges = highlightRanges(text, tokens);
    if (ranges.length === 0) return text;
    const out: ReactNode[] = [];
    let at = 0;
    for (const [start, end] of ranges) {
      if (start > at) out.push(text.slice(at, start));
      out.push(
        <mark key={start} className="cours-mark">
          {text.slice(start, end)}
        </mark>,
      );
      at = end;
    }
    if (at < text.length) out.push(text.slice(at));
    return out;
  }, [text, tokens]);
  return <>{parts}</>;
}
