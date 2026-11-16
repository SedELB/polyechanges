import type { MatchOut } from '../../../../shared/siteData';
import type { CountryCode, HostTerm, Level, Workload } from '../../../../shared/types';

/** Pays, comme sur la carte. */
export const COUNTRY_LABEL: Record<CountryCode, string> = { CN: 'Chine', JP: 'Japon', KR: 'Corée', TW: 'Taïwan' };

export const LEVEL_LABEL: Record<Level, string> = { elevee: 'élevée', moyenne: 'moyenne', faible: 'faible' };

export const WORKLOAD_LABEL: Record<Workload, string> = {
  conforme: 'conforme',
  trop_legere: 'trop légère',
  trop_lourde: 'trop lourde',
  inconnue: 'inconnue',
};

export const HOST_TERM_LABEL: Record<HostTerm, string> = { fall: 'automne', spring: 'printemps' };

export const TEXT_USED_LABEL: Record<MatchOut['textUsed'], string> = {
  description: 'description',
  'description+plan': 'description et plan de cours',
  titre: 'titre seulement',
};

const TERM_ORDER: readonly HostTerm[] = ['fall', 'spring'];

/** Trimestres d'un cours d'accueil dans l'ordre de l'année (« automne, printemps ») ; « non publié » sans trimestre. */
export function termsLabel(terms: readonly HostTerm[]): string {
  const known = TERM_ORDER.filter((t) => terms.includes(t));
  return known.length === 0 ? 'non publié' : known.map((t) => HOST_TERM_LABEL[t]).join(', ');
}
