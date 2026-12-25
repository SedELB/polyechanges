import type { PoliteFetcher } from '../fetch/politeFetch.js';
import { normalizeText } from '../provenance/snapshotText.js';

/**
 * Liste des ententes de Poly publiée par son tableau de bord MoveOn (réponse JSON).
 * Le chemin `admin-ajax.php` est hors des Disallow du robots.txt de l'hôte.
 */
export const MOVEON_DASHBOARD_URL = 'https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php';

/** Types d'entente (`framework_name_ids`) : 10 = échange étudiant, 15 = double diplôme, 16 = orientation. */
export const MOVEON_FRAMEWORKS = { exchange: 10, doubleDegree: 15, orientation: 16 } as const;

/** Corps du formulaire POST qui demande la liste d'un type d'entente. */
export function dashboardForm(frameworkId: number): Record<string, string> {
  return {
    action: 'load_report_data_on_ajax_load',
    'searched_data[publisher_id]': '10',
    'searched_data[framework_name_ids]': String(frameworkId),
    ajaxload: '0',
  };
}

/**
 * Corps du formulaire POST qui demande la fiche détaillée d'une entente (même action que la liste). La réponse a
 * la forme de la liste, avec une seule entrée et plus de champs (essai du 25 nov. 2026 sur Stellenbosch :
 * exigences linguistiques, résidences, dates des sessions, contact, commentaires, documents, adresse, téléphone).
 */
export function detailForm(coreId: string, relationId: string): Record<string, string> {
  return {
    action: 'load_report_data_on_ajax_load',
    'searched_data[publisher_id]': '10',
    'searched_data[core_id]': coreId,
    'searched_data[relation_id]': relationId,
    ajaxload: '0',
  };
}

/** Libellés MoveOn (entités HTML décodées) → nom du champ. Les six derniers ne paraissent que dans la fiche détaillée. */
const FIELD_LABELS: Readonly<Record<string, DashboardFieldName>> = {
  'Type de mobilité': 'mobility',
  'Programmes de génie offerts (à titre indicatif)': 'programs',
  'Nombre de places disponibles': 'places',
  "Nombre de candidatures reçues l'année précédente": 'applications',
  'Moyenne requise': 'gpa',
  "Langue d'enseignement": 'languages',
  Ville: 'city',
  'Exigences linguistiques': 'languageRequirements',
  'Résidences disponibles': 'housing',
  'Date approx. session automne': 'fallTerm',
  'Date approx session hiver': 'winterTerm',
  Contact: 'contact',
  'Commentaires supplémentaires': 'comments',
};

export type DashboardFieldName =
  | 'mobility'
  | 'programs'
  | 'places'
  | 'applications'
  | 'gpa'
  | 'languages'
  | 'city'
  | 'languageRequirements'
  | 'housing'
  | 'fallTerm'
  | 'winterTerm'
  | 'contact'
  | 'comments';

/** Valeur publiée telle quelle, et la ligne exacte de la copie JSON qui la porte (« chemin = valeur »). */
export interface DashboardField {
  value: string;
  quote: string;
}

export interface DashboardPartner {
  relationId: string;
  coreId: string;
  /** Code ISO 3166-1 alpha-2 tel que publié (ex. `ZA`). */
  countryCode: string;
  countryName: string;
  name: string;
  /** `null` quand MoveOn ne publie pas de coordonnées (13 universités sur 136 en novembre 2026). */
  lat: number | null;
  lng: number | null;
  /** Ligne citable du nom de l'université. */
  nameQuote: string;
  fields: Partial<Record<DashboardFieldName, DashboardField>>;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function quoteOf(path: string, value: string): string {
  return `${path} = ${normalizeText(value)}`;
}

interface RawLabel {
  shortname?: unknown;
  fullname?: unknown;
}

interface RawEntry {
  relation_id?: unknown;
  core_id?: unknown;
  country?: unknown;
  country_fullname?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  universityname?: unknown;
  informatics?: { relations?: RawLabel[]; institutions?: RawLabel[] }[];
}

function text(e: RawEntry, key: keyof RawEntry, i: number): string {
  const v = e[key];
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`Liste MoveOn illisible : ${String(key)} manquant (labelvalue[${i}])`);
  return v;
}

/** Coordonnée absente ou vide : `null` (non publiée ; `Number('')` vaudrait 0, l'équateur). Non numérique : erreur. */
function coordinate(v: unknown, name: string): number | null {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Liste MoveOn illisible : coordonnées invalides pour ${name}`);
  return n;
}

/** Lit la réponse JSON du tableau de bord ; les champs absents ou vides restent absents (« non publié »). */
export function parseMoveOnDashboard(json: string): DashboardPartner[] {
  const data = JSON.parse(json) as { labelvalue?: RawEntry[] };
  if (!Array.isArray(data.labelvalue)) throw new Error('Liste MoveOn illisible : labelvalue est absent');
  return data.labelvalue.map((e, i) => {
    const name = text(e, 'universityname', i);
    const lat = coordinate(e.latitude, name);
    const lng = coordinate(e.longitude, name);
    if ((lat === null) !== (lng === null)) throw new Error(`Liste MoveOn illisible : coordonnée incomplète pour ${name}`);
    const fields: Partial<Record<DashboardFieldName, DashboardField>> = {};
    (e.informatics ?? []).forEach((info, k) => {
      for (const group of ['relations', 'institutions'] as const) {
        (info[group] ?? []).forEach((label, j) => {
          if (typeof label.shortname !== 'string' || typeof label.fullname !== 'string') return;
          const field = FIELD_LABELS[decodeEntities(label.shortname)];
          const value = normalizeText(label.fullname);
          if (!field || value === '' || fields[field]) return;
          fields[field] = { value, quote: quoteOf(`labelvalue[${i}].informatics[${k}].${group}[${j}].fullname`, label.fullname) };
        });
      }
    });
    return {
      relationId: text(e, 'relation_id', i),
      coreId: text(e, 'core_id', i),
      countryCode: text(e, 'country', i).toUpperCase(),
      countryName: text(e, 'country_fullname', i),
      name: normalizeText(name),
      lat,
      lng,
      nameQuote: quoteOf(`labelvalue[${i}].universityname`, name),
      fields,
    };
  });
}

/** Programmes de génie : la valeur publiée sépare les éléments par « || ». */
export function splitPrograms(value: string): string[] {
  return value
    .split('||')
    .map((s) => s.trim())
    .filter((s) => s !== '');
}

/** Télécharge la liste des échanges étudiants du tableau de bord, sans copie brute (vérification du registre). */
export async function fetchDashboardPartners(fetcher: PoliteFetcher, url: string = MOVEON_DASHBOARD_URL): Promise<DashboardPartner[]> {
  const res = await fetcher.post(url, dashboardForm(MOVEON_FRAMEWORKS.exchange));
  return parseMoveOnDashboard(res.body.toString('utf8'));
}
