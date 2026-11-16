import type { CountryCode, HostTerm } from '../../../../shared/types';
import { facets, searchCourses, type Cycle, type ExplorerIndex, type ExplorerQuery } from '../../logic/explorer/search';

/**
 * Cours que donnerait chaque valeur de chaque filtre, les autres filtres et le texte restant ceux de la recherche :
 * comme les facettes de logic/explorer, chaque compte ignore son propre filtre.
 */
export interface FilterCounts {
  countries: Record<CountryCode, number>;
  universities: Record<string, number>;
  cycles: Record<'tous' | Cycle, number>;
  /** Un cours dont le trimestre n’est pas publié compte pour l’automne comme pour le printemps. */
  terms: Record<'tous' | HostTerm, number>;
  withDescription: number;
  withMatches: number;
}

/** Comptes de chaque filtre pour une recherche (quelques passages sur l’index, sans pagination). */
export function filterCounts(index: ExplorerIndex, query: ExplorerQuery): FilterCounts {
  const f = facets(index, query);
  const total = (patch: Partial<ExplorerQuery>) => searchCourses(index, { ...query, ...patch }, { limit: 0 }).total;
  return {
    countries: f.countryCode,
    universities: f.universityId,
    cycles: { tous: f.cycle.undergrad + f.cycle.grad, undergrad: f.cycle.undergrad, grad: f.cycle.grad },
    terms: { tous: total({ term: 'tous' }), fall: total({ term: 'fall' }), spring: total({ term: 'spring' }) },
    withDescription: total({ withDescription: true }),
    withMatches: total({ withMatches: true }),
  };
}
