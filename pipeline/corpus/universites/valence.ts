/**
 * Université polytechnique de Valence : la liste officielle des cours en anglais pour les étudiants en échange, un PDF en deux
 * colonnes. Les guides de cours sont sous `/pls/`, que le robots.txt interdit : il n'y a pas de description.
 */
import type { Copies } from '../copies.js';
import { ficheDeCours, sansDoublon } from '../fiche.js';
import type { Cours } from '../modele.js';
import { nombre } from '../page.js';
import { pagesPdf, type Mot } from '../pdf.js';

const VALENCE = 'universitat-politecnica-de-valencia-es';
/** Le code, les crédits et le semestre d'un cours sont à la même hauteur, à trois points près. */
const MEME_LIGNE = 3;
/** La suite d'un titre est en dessous, une ou deux lignes plus bas. */
const SUITE = 24;

/** « A » : l'automne ; « B » : le printemps ; « Full year » ou « All year » : les deux. */
const SEMESTRE = /^(?:A|B|(?:Full|All) year)$/i;
const ENTETE = /^(?:CODE|COURSES|CRED|SEMESTER)$/;
/** « 10248/13261/14085 » : le même cours sous trois codes. */
const CODE = /^\d{5}(?:\/\d{5})*$/;

export interface LigneValence { code: string; titre: string; credits: number | null; semestre: string; diplome: string; ecole: string }
/** Les cours d'une colonne, chacun sous son école et son diplôme. */
export function colonneValence(mots: readonly Mot[]): LigneValence[] {
  const codes = mots.filter((m) => CODE.test(m.t.trim()));
  const semestres = mots.filter((m) => SEMESTRE.test(m.t.trim()));
  const bord = Math.min(...codes.map((m) => m.x));
  const titres = mots.filter((m) => m.x < bord - 5 && /\p{L}{3}/u.test(m.t)).sort((a, b) => b.y - a.y);
  const lignes: LigneValence[] = [];
  let [diplome, ecole, dernier] = ['', '', Infinity];
  const tout = [...titres.map((m) => ({ m, code: false })), ...codes.map((m) => ({ m, code: true }))].sort((a, b) => b.m.y - a.m.y);
  for (const { m, code } of tout) {
    const t = m.t.trim();
    if (!code) {
      const suite = dernier - m.y < 32;
      if (/^(?:SCHOOL|FACULTY|HIGHER)\b/.test(t)) [ecole, diplome] = [t, ''];
      else if (/^(?:Bachelor|Master|Double|University)/.test(t)) diplome = t;
      else if (suite && diplome) diplome += ` ${t}`;
      else if (suite && ecole) ecole += ` ${t}`;
      dernier = m.y;
      continue;
    }
    dernier = Infinity;
    const rang = mots.filter((x) => x !== m && x.x > m.x && Math.abs(x.y - m.y) <= MEME_LIGNE);
    const suivant = Math.max(-Infinity, ...codes.filter((c) => c.y < m.y - MEME_LIGNE).map((c) => c.y + MEME_LIGNE));
    const suites = mots.filter((x) => x.x > m.x && x.y < m.y - MEME_LIGNE && x.y > Math.max(m.y - SUITE, suivant) && !ENTETE.test(x.t.trim()) && !semestres.some((s) => Math.abs(s.y - x.y) <= MEME_LIGNE));
    const semestre = rang.find((x) => SEMESTRE.test(x.t.trim()))?.t.trim() ?? '';
    const credits = rang.find((x) => /^\d{1,2}(?:,\d+)?$/.test(x.t.trim()) && x.x > m.x + 250)?.t ?? null;
    const titre = [...rang, ...suites].filter((x) => /\p{L}/u.test(x.t) && !SEMESTRE.test(x.t.trim()) && !ENTETE.test(x.t.trim())).sort((a, b) => b.y - a.y || a.x - b.x).map((x) => x.t.trim()).join(' ');
    if (titre) lignes.push({ code: t.split('/')[0]!, titre, credits: nombre(credits?.replace(',', '.')), semestre, diplome, ecole });
  }
  return lignes;
}
/** « FACULTY OF BUSINESS ADMINISTRATION AND MANAGEMENT (FADE) » → « Faculty of Business Administration and Management (FADE) ». */
const enMinuscules = (t: string): string => t.replace(/\p{L}+/gu, (m, i: number) => (t[i - 1] === '(' ? m : /^(?:OF|AND|THE|IN)$/.test(m) && i ? m.toLowerCase() : m.charAt(0) + m.slice(1).toLowerCase()));

export async function lireValence(copies: Copies): Promise<Cours[]> {
  const c = copies.lire('document/liste.pdf');
  if (!c) return [];
  const cours: Cours[] = [];
  let [ecole, diplome] = ['', ''];
  for (const { largeur, mots } of await pagesPdf(c.corps)) {
    const entete = mots.map((m) => m.t.trim()).join(' ');
    if (!/\bCODE\b/.test(entete)) continue;
    // « English friendly » : le cours est en espagnol, avec de l'aide en anglais.
    if (/\bFRIENDLY\b/.test(entete)) continue;
    for (const colonne of [mots.filter((m) => m.x < largeur / 2), mots.filter((m) => m.x >= largeur / 2)]) {
      for (const l of colonneValence(colonne)) {
        // Une colonne qui commence par des cours continue le diplôme d'avant.
        if (l.ecole) ecole = l.ecole;
        if (l.ecole || l.diplome) diplome = l.diplome;
        const sessions = [l.semestre !== 'B' && l.semestre && '2026-3', l.semestre !== 'A' && l.semestre && '2027-1'].filter((s): s is string => !!s);
        cours.push(ficheDeCours({
          universite: VALENCE, code: l.code, titreEn: l.titre, departement: ecole ? enMinuscules(ecole) : null, credits: l.credits,
          niveau: /^Master/.test(diplome) ? 'cycles-superieurs' : /^Bachelor/.test(diplome) ? 'premier-cycle' : 'mixte',
          langues: ['en'], ouvertEchange: true, offres: sessions.map((session) => ({ session, sections: 1, sectionsEnAnglais: 1 })),
        }, new Map(), { url: c.url, consulteLe: c.consulteLe }));
      }
    }
  }
  return sansDoublon(cours);
}
