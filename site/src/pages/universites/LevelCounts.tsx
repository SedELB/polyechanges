import type { Level } from '../../../../shared/types';
import { LevelBadge } from '../../ui';
import { formatCount } from './format';

/** Niveaux d’une correspondance, du plus fort au plus faible. */
export const LEVELS: readonly Level[] = ['elevee', 'moyenne', 'faible'];

/** Total des correspondances, tous niveaux confondus. */
export const totalOf = (counts: Record<Level, number>): number => LEVELS.reduce((n, level) => n + counts[level], 0);

/**
 * Nombre de correspondances de chaque niveau, toujours les trois dans le même ordre pour comparer d’une université à
 * l’autre ; la pastille nomme chaque niveau (il n’est jamais dit par la seule couleur). `list` : une ligne par niveau,
 * le nombre à droite (cartes étroites) ; `row` : les trois côte à côte, le nombre au-dessus de sa pastille.
 */
export function LevelCounts({ counts, layout = 'row' }: { counts: Record<Level, number>; layout?: 'row' | 'list' }) {
  return (
    <dl className="unis-levels" data-layout={layout}>
      {LEVELS.map((level) => (
        <div key={level} className="unis-levels__item" data-zero={counts[level] === 0 ? 'true' : undefined}>
          <dt className="unis-levels__name">
            <LevelBadge level={level} />
          </dt>
          <dd className="unis-levels__count">{formatCount(counts[level])}</dd>
        </div>
      ))}
    </dl>
  );
}
