import { countryShortName } from '../countries';
import type { SiteMeta } from '../../../../shared/siteData';
import { round3 } from '../../../../shared/workload';
import { CYCLE_LABEL, formatDay } from '../format';
import { LEVEL_LABEL, TEXT_USED_LABEL, WORKLOAD_LABEL, termsLabel } from './labels';
import type { PairRow } from './pairs';

export type CsvValue = string | number | null;

export interface CsvOptions {
  /** Séparateur de champs, un seul caractère : `;` par défaut (Excel en français). */
  separator?: string;
  /** Avertissement écrit seul sur la première ligne, avant les en-têtes. */
  notice?: string;
  /**
   * Préfixe d'une apostrophe les textes qu'un tableur prendrait pour une formule (début `=`, `+`, `-`, `@`,
   * tabulation ou retour chariot) : utile pour des textes venus de pages externes.
   */
  escapeFormulas?: boolean;
}

const BOM = '\uFEFF';
const CRLF = '\r\n';
/** Débuts de texte lus comme une formule, y compris en pleine chasse (U+FF1D, U+FF0B, U+FF0D, U+FF20). */
const FORMULA_START = /^[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20]/;
const NEEDS_QUOTES = /["\r\n]/;

/** Nombre à virgule décimale, au millième au plus : « 3 », « 1,5 », « 0,429 ». NaN ou infini : champ vide. */
export function formatCsvNumber(n: number): string {
  return Number.isFinite(n) ? String(round3(n)).replace('.', ',') : '';
}

function quote(field: string, separator: string): string {
  return field.includes(separator) || NEEDS_QUOTES.test(field) ? `"${field.replace(/"/g, '""')}"` : field;
}

function record(fields: readonly string[], separator: string): string {
  // Une ligne faite d'un seul champ vide serait lue comme une ligne vide.
  if (fields.length === 1 && fields[0] === '') return '""';
  return fields.map((f) => quote(f, separator)).join(separator);
}

/**
 * Texte CSV (RFC 4180) : BOM UTF-8 en tête (pour Excel), chaque ligne terminée par CRLF, champ entre guillemets s'il
 * contient le séparateur, un guillemet, CR ou LF (guillemets doublés). Nombres à virgule décimale, null vide.
 * L'avertissement éventuel occupe seul la première ligne. Lève une erreur si le séparateur n'est pas un caractère
 * utilisable ou si une ligne n'a pas autant de champs que les en-têtes.
 */
export function toCsv(header: readonly string[], rows: readonly (readonly CsvValue[])[], options: CsvOptions = {}): string {
  const separator = options.separator ?? ';';
  if (separator.length !== 1 || NEEDS_QUOTES.test(separator)) {
    throw new Error(`Séparateur CSV invalide : ${JSON.stringify(separator)}`);
  }
  const text = (value: string): string => (options.escapeFormulas && FORMULA_START.test(value) ? `'${value}` : value);
  const field = (value: CsvValue): string =>
    value === null ? '' : typeof value === 'number' ? formatCsvNumber(value) : text(value);

  const lines: string[] = [];
  if (options.notice) lines.push(record([text(options.notice)], separator));
  lines.push(record(header.map(text), separator));
  rows.forEach((row, i) => {
    if (row.length !== header.length) {
      throw new Error(`Ligne ${i + 1} du CSV : ${row.length} champs pour ${header.length} colonnes`);
    }
    lines.push(record(row.map(field), separator));
  });
  return BOM + lines.map((l) => l + CRLF).join('');
}

/** En-têtes de l'export des paires, dans l'ordre des colonnes. */
export const PAIRS_CSV_HEADER: readonly string[] = [
  'Cours Poly',
  'Titre Poly',
  'Crédits Poly',
  'Université',
  'Pays',
  'Cours d’accueil',
  'Titre d’accueil',
  'Crédits d’accueil',
  'Cycle',
  'Trimestres',
  'Niveau',
  'Contenu couvert (%)',
  'Charge',
  'Texte comparé',
  'Notions trouvées',
  'Source',
  'Collecté le',
];

/** Avertissement en tête des exports : projet non officiel, version du critère, niveaux non vérifiés. */
export function exportNotice(meta: SiteMeta): string {
  return `Projet étudiant non officiel · critère ${meta.criterionVersion} · niveaux non vérifiés par un humain`;
}

/** Champs d'une paire, dans l'ordre de `PAIRS_CSV_HEADER`, valeurs en français. */
function pairFields(row: PairRow): CsvValue[] {
  return [
    row.polySigle,
    row.polyTitle,
    row.polyCredits,
    row.universityName,
    countryShortName(row.countryCode),
    row.hostCode,
    row.hostTitle,
    row.hostCredits,
    CYCLE_LABEL[row.hostCycle],
    termsLabel(row.hostTerms),
    LEVEL_LABEL[row.level],
    row.contentScore * 100,
    WORKLOAD_LABEL[row.workload],
    TEXT_USED_LABEL[row.textUsed],
    `${row.notionsFound} sur ${row.notionsTotal}`,
    row.sourceUrl,
    formatDay(row.collectedAt),
  ];
}

/**
 * Export CSV des paires : avertissement, en-têtes français, une ligne par paire dans l'ordre reçu. Les textes venus des
 * catalogues qui commencent comme une formule sont neutralisés.
 */
export function pairsCsv(rows: readonly PairRow[], meta: SiteMeta): string {
  return toCsv(PAIRS_CSV_HEADER, rows.map(pairFields), { notice: exportNotice(meta), escapeFormulas: true });
}
