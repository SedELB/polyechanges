/** Une page web en texte : les retours viennent de la mise en page, pas du code de la page. */
import type { Cours } from './modele.js';
import { lisible } from './nettoyage.js';

export const enTexte = (html: string): string =>
  lisible(
    html
      .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '')
      .replace(/\s+/g, ' ')
      .replace(/ ?<li\b[^>]*> ?/gi, '\n- ')
      .replace(/<br\s*\/?>|<\/(?:p|div|tr|h\d|ul|ol|table|section|blockquote|dd|dt)>/gi, '\n')
      .replace(/<\/?[a-z][a-z\d]*\b[^>]*>/gi, ' '),
  );
export const enLigne = (html: string): string => enTexte(html).replace(/\s+/g, ' ').trim();

/** Un nombre publié, ou rien : jamais deviné. « .80 » vaut 0,8. */
export const nombre = (t: unknown): number | null => {
  const n = /\d+(?:\.\d+)?|\.\d+/.exec(String(t ?? ''))?.[0];
  return n === undefined ? null : Number(n);
};

/** Un cours sans rien d'autre que ce qui est donné : le reste est absent. */
export const socle = (c: Pick<Cours, 'universite' | 'cle' | 'code' | 'niveau' | 'source' | 'consulteLe'> & Partial<Cours>): Omit<Cours, 'textes' | 'semaines' | 'evaluations' | 'manuels'> => ({
  codeAncien: null, titreOriginal: null, titreEn: null, faculte: null, departement: null, departementOriginal: null, type: null,
  credits: null, heuresCours: null, heuresLabo: null, offres: [], planEnFichier: false, ...c,
});

/** « 교직팀 » ou « 1 » dans la case du nom anglais : ce n'en est pas un. Le nom d'origine garde sa place, un numéro disparaît. */
export const programmeDe = ({ departement: en, departementOriginal: origine }: Pick<Cours, 'departement' | 'departementOriginal'>): Pick<Cours, 'departement' | 'departementOriginal'> =>
  en && !/[a-z]{2}/i.test(en) ? { departement: null, departementOriginal: origine ?? (/\p{L}{2}/u.test(en) ? en : null) } : { departement: en, departementOriginal: origine };
