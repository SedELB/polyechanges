import type { CountryCode } from '../../../shared/types';

/*
 * Noms des pays en français, pour tout code ISO 2. Les 36 pays de la liste des échanges (MoveOn) ont un nom et une
 * préposition écrits ici ; un autre code prend le nom donné par le navigateur (`Intl.DisplayNames`), ou le code
 * lui-même si le navigateur n'en donne pas. Hong Kong fait partie de la Chine dans les données (code CN).
 */

/** Nom et pays avec sa préposition (« en Chine », « au Japon », « aux Pays-Bas », « à Taïwan »). */
const KNOWN: Readonly<Record<string, readonly [name: string, inPhrase: string]>> = {
  AR: ['Argentine', 'en Argentine'],
  AT: ['Autriche', 'en Autriche'],
  AU: ['Australie', 'en Australie'],
  BE: ['Belgique', 'en Belgique'],
  BR: ['Brésil', 'au Brésil'],
  CA: ['Canada', 'au Canada'],
  CH: ['Suisse', 'en Suisse'],
  CL: ['Chili', 'au Chili'],
  CN: ['Chine', 'en Chine'],
  CO: ['Colombie', 'en Colombie'],
  CZ: ['Tchéquie', 'en Tchéquie'],
  DE: ['Allemagne', 'en Allemagne'],
  ES: ['Espagne', 'en Espagne'],
  FI: ['Finlande', 'en Finlande'],
  FR: ['France', 'en France'],
  GB: ['Royaume-Uni', 'au Royaume-Uni'],
  IE: ['Irlande', 'en Irlande'],
  IN: ['Inde', 'en Inde'],
  IT: ['Italie', 'en Italie'],
  JP: ['Japon', 'au Japon'],
  KR: ['Corée du Sud', 'en Corée du Sud'],
  LT: ['Lituanie', 'en Lituanie'],
  LU: ['Luxembourg', 'au Luxembourg'],
  MX: ['Mexique', 'au Mexique'],
  MY: ['Malaisie', 'en Malaisie'],
  NL: ['Pays-Bas', 'aux Pays-Bas'],
  NO: ['Norvège', 'en Norvège'],
  PL: ['Pologne', 'en Pologne'],
  PT: ['Portugal', 'au Portugal'],
  SE: ['Suède', 'en Suède'],
  SG: ['Singapour', 'à Singapour'],
  TH: ['Thaïlande', 'en Thaïlande'],
  TW: ['Taïwan', 'à Taïwan'],
  US: ['États-Unis', 'aux États-Unis'],
  VN: ['Viêt Nam', 'au Viêt Nam'],
  ZA: ['Afrique du Sud', 'en Afrique du Sud'],
};

/** Noms courts, là où la place manque (carte, filtres, tableau de coordination). */
const SHORT: Readonly<Record<string, string>> = { KR: 'Corée' };

let displayNames: Intl.DisplayNames | null | undefined;

function browserName(code: string): string | null {
  if (displayNames === undefined) {
    try {
      displayNames = new Intl.DisplayNames(['fr'], { type: 'region' });
    } catch {
      displayNames = null;
    }
  }
  try {
    const name = displayNames?.of(code);
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}

/**
 * « Tous les pays » : l'outil classe alors les universités du monde entier pour les cours choisis (cours d'abord).
 * Valeur du paramètre `pays` d'un lien de partage.
 */
export const ALL_COUNTRIES = 'tous';

export const isAllCountries = (code: CountryCode | null): boolean => code === ALL_COUNTRIES;

/** Codes dont le nom et la préposition sont écrits ici (les pays de la liste des échanges). */
export const KNOWN_COUNTRY_CODES: readonly CountryCode[] = Object.keys(KNOWN);

/** Nom du pays en français (« Corée du Sud ») ; le code lui-même s'il est inconnu partout. */
export function countryName(code: CountryCode): string {
  if (code === ALL_COUNTRIES) return 'Tous les pays';
  return KNOWN[code]?.[0] ?? browserName(code) ?? code;
}

/** Nom court du pays (« Corée »), pour la carte, les filtres et la coordination. */
export function countryShortName(code: CountryCode): string {
  return SHORT[code] ?? countryName(code);
}

/**
 * Le pays avec sa préposition, pour une phrase (« au Japon ») ; pour un pays hors de la liste, le nom entre
 * parenthèses (« (Égypte) »), faute de connaître son genre.
 */
export function inCountry(code: CountryCode): string {
  if (code === ALL_COUNTRIES) return 'dans tous les pays';
  return KNOWN[code]?.[1] ?? `(${countryName(code)})`;
}
