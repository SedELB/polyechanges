/** Une page web en texte : les retours viennent de la mise en page, pas du code de la page. */
import { load } from 'cheerio';
import type { Cours } from './modele.js';
import { lisible } from './nettoyage.js';

const ACCENTS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327', ring: '\u030a', caron: '\u030c' };
const LETTRES: Record<string, string> = { szlig: 'ß', oslash: 'ø', Oslash: 'Ø', aelig: 'æ', AElig: 'Æ', oelig: 'œ', OElig: 'Œ' };
const SIGNES: Record<string, string> = { laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: '—', bull: '•', middot: '·', deg: '°', times: '×', euro: '€', ordm: 'º', ordf: 'ª', sect: '§', iquest: '¿', iexcl: '¡', acute: '´', cedil: '¸', plusmn: '±', minus: '−', sup2: '²', sup3: '³', micro: 'µ', reg: '®', trade: '™', copy: '©', frac12: '½', frac14: '¼', frac34: '¾', alpha: 'α', beta: 'β', pi: 'π', infin: '∞', rarr: '→', le: '≤', ge: '≥' };
/** « &#8734; » → « ∞ » ; les chevrons et l'esperluette restent écrits, et un signe d'une police privée est retiré. */
const signe = (tout: string, n: string): string => { const c = Number(n); return c === 60 || c === 62 || c === 38 || c < 32 || c > 0x10ffff ? tout : c >= 0xe000 && c <= 0xf8ff ? ' ' : String.fromCodePoint(c); };
/** « cr&eacute;dits » → « crédits » : les lettres accentuées écrites par leur nom. */
export const lettresNommees = (t: string): string =>
  t
    // « &#226;&#128;&#162; » : les octets d'une puce, écrits un par un.
    .replace(/(?:&#(?:19[4-9]|2[0-3]\d|24[0-4]);)(?:&#1(?:2[89]|[3-8]\d|9[01]);)+/g, (m) => Buffer.from([...m.matchAll(/\d+/g)].map(Number)).toString('utf8'))
    .replace(/&([A-Za-z])(acute|grave|circ|uml|tilde|cedil|ring|caron);/g, (_, l: string, a: string) => (l + ACCENTS[a]!).normalize('NFC')).replace(/&(szlig|[oO]slash|aelig|AElig|oelig|OElig);/g, (_, l: string) => LETTRES[l]!)
    .replace(/&([a-z]+\d*);/g, (tout, nom: string) => SIGNES[nom] ?? tout)
    .replace(/&#(\d{2,7});/g, signe);

export const enTexte = (html: string): string =>
  lisible(
    lettresNommees(html)
      .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '')
      .replace(/\s+/g, ' ')
      .replace(/ ?<li\b[^>]*> ?/gi, '\n- ')
      .replace(/<br\s*\/?>|<\/(?:p|div|tr|h\d|ul|ol|table|section|blockquote|dd|dt)>/gi, '\n')
      .replace(/<(?:\/\s*)?[a-z][a-z\d]*\b[^>]*>/gi, ' '),
  );
/** « &amp;lambda;-calcul » : un signe codé deux fois par l'université. À appeler sur un texte déjà sans balise ; « I&II; » n'est pas un signe. */
export function signesRestes(t: string): string {
  let lu = t;
  for (let avant = ''; avant !== lu; ) {
    avant = lu;
    lu = lu.replace(/&[A-Za-z][a-z]{1,9}\d{0,2};/g, (m) => { const s = load(m, null, false).text(); return s.endsWith(';') ? m : s === '\u00ad' ? '' : s.replace(/\s/, ' '); });
  }
  return lu;
}
export const enLigne = (html: string): string => enTexte(html).replace(/\s+/g, ' ').trim();

/** Un nombre publié, ou rien : jamais deviné. « .80 » vaut 0,8. */
export const nombre = (t: unknown): number | null => {
  const n = /\d+(?:\.\d+)?|\.\d+/.exec(String(t ?? ''))?.[0];
  return n === undefined ? null : Number(n);
};

/** Un cours sans rien d'autre que ce qui est donné : le reste est absent. */
export const socle = (c: Pick<Cours, 'universite' | 'cle' | 'code' | 'niveau' | 'source' | 'consulteLe'> & Partial<Cours>): Omit<Cours, 'textes' | 'semaines' | 'evaluations' | 'manuels'> => ({
  codeAncien: null, titreOriginal: null, titreEn: null, faculte: null, departement: null, departementOriginal: null, type: null,
  credits: null, heuresCours: null, heuresLabo: null, offres: [], langues: null, planEnFichier: false, ...c,
});

/** « 교직팀 » ou « 1 » dans la case du nom anglais : ce n'en est pas un. Le nom d'origine garde sa place, un numéro disparaît. */
export const programmeDe = ({ departement: en, departementOriginal: origine }: Pick<Cours, 'departement' | 'departementOriginal'>): Pick<Cours, 'departement' | 'departementOriginal'> =>
  en && !/[a-z]{2}/i.test(en) ? { departement: null, departementOriginal: origine ?? (/\p{L}{2}/u.test(en) ? en : null) } : { departement: en, departementOriginal: origine };
