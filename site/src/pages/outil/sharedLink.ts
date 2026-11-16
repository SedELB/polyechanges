import type { SiteData } from '../../../../shared/siteData';
import type { CountryCode } from '../../../../shared/types';
import { decodeSelection, isEmptySelection, type SharedSelection } from '../../logic/share/selection';
import { COUNTRY_NAMES_FR } from '../../screens/WorldMap';
import { isStep, STEP_LABELS } from './steps';

/** Clés du lien de partage (voir `encodeSelection`). */
const SHARE_KEYS = ['pays', 'trimestre', 'cours', 'choix', 'etape'] as const;

/** Ce que demande la requête de l’adresse de l’outil. */
export type SharedLink =
  /** Un pays seul, comme le lien d’une page d’université : l’outil passe à ses cours, sans rien changer d’autre. */
  | { kind: 'pays'; countryCode: CountryCode }
  /** Une sélection partagée, qui remplace celle de l’outil. */
  | { kind: 'selection'; selection: SharedSelection; dropped: string[] }
  /** Aucune valeur que les données reconnaissent : la sélection de l’outil ne change pas. */
  | { kind: 'rien'; dropped: string[] };

/** Vrai si la clé porte au moins une valeur non vide (une liste de virgules ou d’espaces compte pour vide). */
const carries = (query: URLSearchParams, key: string): boolean =>
  query.getAll(key).some((value) => value.replaceAll(',', '').trim() !== '');

/**
 * Lit la requête de l’adresse de l’outil ; `null` quand elle ne porte aucune clé du lien de partage (rien à faire).
 *
 * Un lien qui ne donne qu’un pays connu (`pays=JP`, celui des pages d’universités) ouvre les cours de ce pays et
 * garde le reste : cours cochés, trimestre, universités gardées. Tout autre lien est une sélection partagée, relue
 * par `decodeSelection` ; il ne change rien quand aucune de ses valeurs n’existe dans les données.
 */
export function readSharedLink(query: URLSearchParams, data: SiteData): SharedLink | null {
  const keys = SHARE_KEYS.filter((key) => carries(query, key));
  if (keys.length === 0) return null;
  const { selection, dropped } = decodeSelection(query, data);
  if (isEmptySelection(selection)) return { kind: 'rien', dropped };
  if (keys.length === 1 && keys[0] === 'pays' && selection.countryCode !== null) {
    return { kind: 'pays', countryCode: selection.countryCode };
  }
  return { kind: 'selection', selection, dropped };
}

/**
 * Valeurs écartées d’un lien, telles que l’avis les montre : une étape par son nom dans les étapes de l’outil
 * (« étape « Universités » »), une université connue (en trop) par son nom, le reste tel quel.
 */
export function droppedLabels(dropped: readonly string[], query: URLSearchParams, data: SiteData): string[] {
  const steps = new Set(query.getAll('etape').map((value) => value.trim()));
  const names = new Map(data.universities.map((u) => [u.id, u.name]));
  return dropped.map((value) => {
    if (steps.has(value)) return `étape « ${isStep(value) ? STEP_LABELS[value] : value} »`;
    return names.get(value) ?? value;
  });
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

/** Résumé d’une sélection rouverte : « Taïwan · départ en hiver · 2 cours de Poly · 1 université gardée ». */
export function selectionSummary(selection: SharedSelection): string {
  const { countryCode, term, sigles, choices } = selection;
  return [
    countryCode === null ? null : COUNTRY_NAMES_FR[countryCode],
    `départ en ${term}`,
    sigles.length > 0 ? `${sigles.length} cours de Poly` : null,
    choices.length > 0 ? plural(choices.length, 'université gardée', 'universités gardées') : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');
}

/** Noms des universités, dans l’ordre donné (identifiant tel quel s’il est inconnu). */
export function universityNames(ids: readonly string[], data: SiteData): string[] {
  return ids.map((id) => data.universities.find((u) => u.id === id)?.name ?? id);
}
