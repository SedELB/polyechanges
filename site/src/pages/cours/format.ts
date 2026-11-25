import type { HostCourseOut } from '../../../../shared/siteData';
import type { HostTerm, University } from '../../../../shared/types';
import { formatNumber } from '../../logic/format';

const COUNT_FORMAT = new Intl.NumberFormat('fr-CA');

/** Nombre entier avec l’espace des milliers : « 1 492 ». */
export function formatCount(n: number): string {
  return COUNT_FORMAT.format(n);
}

/**
 * Nombre de cours d’une recherche : « Aucun cours trouvé », « 1 cours trouvé », « 89 cours trouvés » ; sans texte
 * ni filtre (`searching` faux), le nombre seul : « 1 492 cours ».
 */
export function resultCountLabel(total: number, searching = true): string {
  if (!searching) return `${formatCount(total)} cours`;
  if (total === 0) return 'Aucun cours trouvé';
  return `${formatCount(total)} cours ${total > 1 ? 'trouvés' : 'trouvé'}`;
}

/** Valeurs affichées sous leur libellé (« Crédits », « Trimestre », « Langue ») : « Non publié » suffit. */

/** « 3 crédits locaux », « 1 crédit local », « 6 crédits ECTS », « 3 crédits » (système non publié), ou « Non publiés ». */
export function creditsLabel(credits: number | null, system: University['creditSystem']): string {
  if (credits === null) return 'Non publiés';
  const plural = Math.abs(credits) >= 2;
  if (system === 'ECTS') return `${formatNumber(credits)} ${plural ? 'crédits' : 'crédit'} ECTS`;
  if (system === null) return `${formatNumber(credits)} ${plural ? 'crédits' : 'crédit'}`;
  return `${formatNumber(credits)} ${plural ? 'crédits locaux' : 'crédit local'}`;
}

/** Trimestres de l’université d’accueil, dans l’ordre de l’année universitaire. */
const TERM_ORDER: readonly HostTerm[] = ['fall', 'spring'];
export const HOST_TERM_LABEL: Record<HostTerm, string> = { fall: 'automne', spring: 'printemps' };

/** « Automne », « Printemps », « Automne et printemps », ou « Non publié ». */
export function termsLabel(terms: readonly HostTerm[]): string {
  const known = TERM_ORDER.filter((term) => terms.includes(term));
  if (known.length === 0) return 'Non publié';
  const text = known.map((term) => HOST_TERM_LABEL[term]).join(' et ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Langue d’enseignement publiée : « Anglais » ou « Non publiée ». */
export function languageLabel(language: HostCourseOut['language']): string {
  return language === 'en' ? 'Anglais' : 'Non publiée';
}

/** Domaine d’une adresse, sans « www. » : « nol.ntu.edu.tw » ; null si l’adresse est illisible. */
export function sourceHost(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}
