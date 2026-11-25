import type { CountryCode } from '../../../../shared/types';
import { COUNTRY_ORDER } from '../../logic/universities/stats';

/*
 * Noms des pays et prépositions : voir `logic/countries.ts` (`countryName`, `inCountry`), valables pour tout code
 * ISO 2. Hong Kong fait partie de la Chine dans les données (code CN), comme dans la liste des partenaires.
 */

/** Code de pays lu dans l’adresse (« ?pays=jp ») ; null s’il est absent ou ne désigne aucun pays de `known`. */
export function parseCountry(value: string | null, known: readonly CountryCode[] = COUNTRY_ORDER): CountryCode | null {
  const code = value?.trim().toUpperCase() ?? '';
  return known.find((c) => c === code) ?? null;
}
