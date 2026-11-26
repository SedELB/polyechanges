import type { SiteData } from '../../../../shared/siteData';
import type { CountryCode, PolyTerm } from '../../../../shared/types';
import type { Step } from '../../state';
import { MAX_CHOICES } from '../choices';
import { ALL_COUNTRIES } from '../countries';
import { TERM_MAP } from '../rank';

/** Ce qu'un lien de partage rouvre : pays, trimestre, cours de Poly cochés, universités gardées et étape. */
export interface SharedSelection {
  countryCode: CountryCode | null;
  term: PolyTerm;
  sigles: string[];
  choices: string[];
  step: Step;
}

/** Sélection relue d'un lien, et chaque valeur du lien qu'elle n'a pas reprise (pour un avis discret). */
export interface DecodedSelection {
  selection: SharedSelection;
  dropped: string[];
}

type Content = Omit<SharedSelection, 'step'>;
type Key = 'pays' | 'trimestre' | 'cours' | 'choix' | 'etape';

/** Étapes dans l'ordre du parcours. */
const STEPS: readonly Step[] = ['pays', 'cours', 'resultats', 'choix'];
const LAST_STEP = STEPS[STEPS.length - 1];

/** Ce qu'il faut pour ouvrir chaque étape. */
const OPENS: Record<Step, (c: Content) => boolean> = {
  pays: () => true,
  cours: (c) => c.countryCode !== null,
  resultats: (c) => c.countryCode !== null && c.sigles.length > 0,
  choix: (c) => c.choices.length > 0,
};

// Fixé par le format, pas par l'état initial de l'application : un lien sans `trimestre` reste en automne.
const DEFAULT_TERM: PolyTerm = 'automne';

const isTerm = (v: string): v is PolyTerm => Object.hasOwn(TERM_MAP, v);
const isStep = (v: string): v is Step => Object.hasOwn(OPENS, v);

/** Étape d'ouverture d'un lien qui n'en donne pas : la carte sans pays, sinon le choix des cours. */
const defaultStep = (countryCode: CountryCode | null): Step => (countryCode === null ? 'pays' : 'cours');

/** Étape la plus avancée qui peut s'ouvrir avec `c`, sans dépasser `wanted`. */
function reachableStep(wanted: Step, c: Content): Step {
  return STEPS.slice(0, STEPS.indexOf(wanted) + 1).reverse().find((s) => OPENS[s](c)) ?? 'pays';
}

/** Valeurs rognées, sans les vides. */
const clean = (values: string[]): string[] => values.map((v) => v.trim()).filter((v) => v !== '');

/**
 * Une virgule sépare les éléments d'une liste : celles d'un élément, et ses « % », sont échappées une première fois
 * avant l'encodage de l'adresse. Une fois le lien décodé, la liste se coupe aux virgules et `decodeItem` rétablit
 * chaque élément. Les sigles et identifiants ordinaires s'écrivent tels quels.
 */
const encodeItem = (item: string): string => encodeURIComponent(item.replaceAll('%', '%25').replaceAll(',', '%2C'));

function decodeItem(piece: string): string {
  try {
    return decodeURIComponent(piece);
  } catch {
    return piece; // « % » isolé d'un lien retapé à la main : gardé tel quel
  }
}

/**
 * Sélection telle qu'un lien la rouvre : valeurs rognées, sans doublon ni vide, 3 universités au plus, étape ramenée
 * à la plus avancée qui peut s'ouvrir.
 */
function settle(sel: SharedSelection): SharedSelection {
  const content: Content = {
    countryCode: sel.countryCode,
    term: sel.term,
    sigles: [...new Set(clean(sel.sigles))],
    choices: [...new Set(clean(sel.choices))].slice(0, MAX_CHOICES),
  };
  return { ...content, step: reachableStep(sel.step, content) };
}

/**
 * Paramètres du lien de partage (sans « ? » de tête), dans cet ordre fixe, chacun omis quand il n'apporte rien :
 * - `pays` : code du pays (`TW`), ou `tous` pour les universités du monde entier ;
 * - `trimestre` : `hiver` ; omis en automne, le trimestre par défaut ;
 * - `cours` : sigles cochés, séparés par des virgules, dans l'ordre de la sélection ;
 * - `choix` : identifiants des universités gardées (3 au plus), séparés par des virgules, dans l'ordre ;
 * - `etape` : étape d'ouverture (`pays`, `cours`, `resultats`, `choix`) ; omise quand c'est l'étape par défaut, la
 *   carte sans pays ou le choix des cours avec un pays mais sans cours. Avec un pays et des cours, elle est toujours
 *   écrite : le lien dit lui-même s'il ouvre les cours ou les résultats.
 *
 * Exemple : `pays=TW&trimestre=hiver&cours=INF3710,LOG3430&choix=ntu-tw&etape=resultats`.
 *
 * La sélection est d'abord mise au propre (doublons et vides retirés, étape ramenée à la plus avancée qui peut
 * s'ouvrir, comme au décodage) : une même sélection donne toujours le même texte.
 */
export function encodeSelection(sel: SharedSelection): string {
  const s = settle(sel);
  const params: string[] = [];
  if (s.countryCode !== null) params.push(`pays=${encodeURIComponent(s.countryCode)}`);
  if (s.term !== DEFAULT_TERM) params.push(`trimestre=${encodeURIComponent(s.term)}`);
  if (s.sigles.length > 0) params.push(`cours=${s.sigles.map(encodeItem).join(',')}`);
  if (s.choices.length > 0) params.push(`choix=${s.choices.map(encodeItem).join(',')}`);
  const implied = s.step === defaultStep(s.countryCode) && (s.countryCode === null || s.sigles.length === 0);
  if (!implied) params.push(`etape=${s.step}`);
  return params.join('&');
}

/** Valeurs d'une clé, toutes occurrences confondues. */
const readValues = (params: URLSearchParams, key: Key): string[] => clean(params.getAll(key));

/** Éléments d'une clé de liste, toutes occurrences confondues, coupés aux virgules. */
const readItems = (params: URLSearchParams, key: Key): string[] =>
  clean(params.getAll(key).flatMap((v) => v.split(',').map(decodeItem)));

/**
 * Valeurs reconnues par `parse` (qui rend la valeur elle-même, typée), sans doublon, `max` au plus, dans l'ordre du
 * lien ; les autres vont dans `dropped`, une fois chacune.
 */
function keep<T extends string>(
  values: string[],
  parse: (v: string) => T | undefined,
  max: number,
  dropped: Set<string>,
): T[] {
  const kept: T[] = [];
  for (const v of new Set(values)) {
    const value = parse(v);
    if (value !== undefined && kept.length < max) kept.push(value);
    else dropped.add(v);
  }
  return kept;
}

/**
 * Relit un lien de `encodeSelection` (« ? » de tête permis) et n'en garde que ce qui existe dans `data` : le pays d'au
 * moins une université, les cours de Poly admissibles et les universités connues (sans doublon, dans l'ordre, 3
 * universités au plus), le trimestre `automne` ou `hiver` (automne sinon). Pour une clé répétée, la première valeur
 * reconnue l'emporte ; les espaces autour d'une valeur sont ignorés.
 *
 * L'étape demandée est ramenée à la plus avancée qui peut s'ouvrir : `cours` veut un pays, `resultats` un pays et un
 * cours, `choix` une université. Une étape inconnue est ramenée de même depuis la dernière (`choix`). Sans `etape`,
 * l'outil s'ouvre sur la carte sans pays, sinon sur le choix des cours.
 *
 * `dropped` donne une fois chaque valeur du lien écartée (inconnue, non admissible, en trop, étape inconnue ou
 * ramenée), par clé dans l'ordre du format ; les doublons d'une valeur gardée, les valeurs vides et les clés inconnues
 * sont ignorés sans être signalés.
 */
export function decodeSelection(query: string | URLSearchParams, data: SiteData): DecodedSelection {
  const params = typeof query === 'string' ? new URLSearchParams(query) : query;
  const countries = new Map<string, CountryCode>(data.universities.map((u) => [u.countryCode, u.countryCode]));
  countries.set(ALL_COUNTRIES, ALL_COUNTRIES);
  const eligible = new Set(data.polyCourses.filter((c) => c.eligible).map((c) => c.sigle));
  const universityIds = new Set(data.universities.map((u) => u.id));
  const dropped = new Set<string>();

  const content: Content = {
    countryCode: keep(readValues(params, 'pays'), (v) => countries.get(v), 1, dropped).at(0) ?? null,
    term: keep(readValues(params, 'trimestre'), (v) => (isTerm(v) ? v : undefined), 1, dropped).at(0) ?? DEFAULT_TERM,
    sigles: keep(readItems(params, 'cours'), (v) => (eligible.has(v) ? v : undefined), Infinity, dropped),
    choices: keep(readItems(params, 'choix'), (v) => (universityIds.has(v) ? v : undefined), MAX_CHOICES, dropped),
  };
  const requested = readValues(params, 'etape');
  const wanted = keep(requested, (v) => (isStep(v) ? v : undefined), 1, dropped).at(0);
  // Étape inconnue : ramenée depuis la dernière, comme une étape qui ne peut pas s'ouvrir.
  const from = wanted ?? (requested.length > 0 ? LAST_STEP : defaultStep(content.countryCode));
  const step = reachableStep(from, content);
  if (wanted !== undefined && step !== wanted) dropped.add(wanted);
  return { selection: { ...content, step }, dropped: [...dropped] };
}

/**
 * Adresse à copier : la page (`origin` + `pathname`, sans sa recherche ni son ancre), puis la route de l'outil après
 * le « # » (`toolPath`, par exemple `/outil`) et la sélection.
 */
export function shareUrl(
  location: { origin: string; pathname: string },
  toolPath: string,
  sel: SharedSelection,
): string {
  const query = encodeSelection(sel);
  return `${location.origin}${location.pathname}#${toolPath}${query ? `?${query}` : ''}`;
}

/** Vrai quand le lien n'aurait aucun paramètre : il rouvrirait l'outil au départ (carte, automne, rien de choisi). */
export function isEmptySelection(sel: SharedSelection): boolean {
  return encodeSelection(sel) === '';
}
