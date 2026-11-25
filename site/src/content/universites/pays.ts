import type { CountryCode } from '../../../../shared/types';
import { COUNTRY_ORDER } from '../../logic/universities/stats';

/**
 * Pays des universités partenaires, tels qu’écrits dans le répertoire et sur les fiches. Hong Kong fait partie de la
 * Chine dans les données (code CN), comme dans la liste des partenaires.
 */
export const COUNTRY_NAME: Record<CountryCode, string> = {
  CN: 'Chine',
  JP: 'Japon',
  KR: 'Corée du Sud',
  TW: 'Taïwan',
};

/** Le pays avec sa préposition, pour une phrase : « en Chine », « au Japon », « en Corée du Sud », « à Taïwan ». */
export const IN_COUNTRY: Record<CountryCode, string> = {
  CN: 'en Chine',
  JP: 'au Japon',
  KR: 'en Corée du Sud',
  TW: 'à Taïwan',
};

/** Code de pays lu dans l’adresse (« ?pays=jp ») ; null s’il est absent ou ne désigne aucun pays couvert. */
export function parseCountry(value: string | null): CountryCode | null {
  const code = value?.trim().toUpperCase() ?? '';
  return COUNTRY_ORDER.find((c) => c === code) ?? null;
}
