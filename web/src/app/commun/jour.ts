/** Aujourd'hui à l'heure de l'étudiant, AAAA-MM-JJ. */
export function aujourdhui(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

const jourMois = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** « 31 mai 2027 », « 1er novembre 2027 ». */
export const enClair = (jour: string): string => jourMois.format(new Date(jour)).replace(/^1 /, '1er ');
