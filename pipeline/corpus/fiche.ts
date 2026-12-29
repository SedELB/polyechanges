/**
 * Une fiche de cours européenne : des rubriques nommées (« Content », « Learning outcomes », « Synopsis »…), chacune sur sa
 * ligne. Chaque université ne dit que ses étiquettes et où trouver le code, le titre et les crédits.
 */
import { complet, Contenus } from './assembler.js';
import type { Copie } from './copies.js';
import { langueEurope, languesDuPays } from './langue-europe.js';
import type { Cours, Langue, Nature } from './modele.js';
import { enTexte, signesRestes, socle } from './page.js';

/** Où va une rubrique : une nature de texte, les noms de personnes à retirer, une donnée à relire, ou rien. */
export type Champ = Nature | 'noms' | 'rien' | `=${string}`;
export type Etiquettes = ReadonlyMap<string, Champ>;

const cle = (t: string): string => t.toLowerCase().replace(/^[-•\s]+|[\s:*]+$/g, '').replace(/\s+/g, ' ');
/** « description: Content|Synopsis », une ligne par champ. */
export const etiquettes = (table: Partial<Record<Champ, string>>): Etiquettes =>
  new Map(Object.entries(table).flatMap(([champ, noms]) => noms!.split('|').map((n) => [cle(n), champ as Champ] as const)));

/** Coupe les lignes à chaque étiquette connue, seule sur sa ligne ou suivie de « : ». */
export function rubriques(lignes: readonly string[], noms: Etiquettes): Map<Champ, string> {
  const parts = new Map<Champ, string[]>();
  let courant: Champ = 'rien';
  for (const ligne of lignes) {
    const seule = noms.get(cle(ligne));
    const deux = seule ? null : /^[-•\s]*([^:]{2,60}):\s*(\S.*)$/.exec(ligne);
    const tete = deux ? noms.get(cle(deux[1]!)) : undefined;
    if (seule ?? tete) {
      courant = (seule ?? tete)!;
      if (!parts.has(courant)) parts.set(courant, []);
      if (tete) parts.get(courant)!.push(deux![2]!);
    } else parts.get(courant)?.push(ligne);
  }
  parts.delete('rien');
  return new Map([...parts].map(([c, l]) => [c, l.join('\n').trim()] as const).filter(([, t]) => t));
}

export const lignesDe = (html: string): string[] => enTexte(html).split('\n').map((l) => l.trim()).filter(Boolean);
/** La partie utile d'une page, entre deux motifs (le premier compris). */
export function entre(t: string, debut: RegExp, fin?: RegExp): string {
  const i = t.search(debut);
  const reste = i < 0 ? t : t.slice(i);
  const j = fin ? reste.slice(1).search(fin) : -1;
  return j < 0 ? reste : reste.slice(0, j + 1);
}
/** « Ada Exemple , Jean Modèle » : un nom par personne, titres retirés. */
export const nomsDe = (t: string | undefined): string[] =>
  (t ?? '').split(/[,;\n|/]| et | and | und /).map((n) => n.replace(/(?<!\p{L})(?:prof|dr|ing|mgr|doc|ph\.?d|phd|csc|rndr|m\.?sc|bc)(?!\p{L})\.?/giu, '').trim()).filter((n) => /^\p{Lu}[\p{L}\p{M}.'’-]+(?:\s+[\p{L}\p{M}.'’-]+){1,4}$/u.test(n));

const PARTICULE = /^(?:de[nrms]?|du|des|das|do|dos|d|da|del|della|di|la|le|les|lo|von|vom|van|zu[mr]?|te[nr]?|el|al|be?n|y|e|[dl]['’].*)$/u;
/** Une page mêle parfois une phrase ou une matière aux personnes : « Examen final », « Elements of physics », « En Physique ». */
export const sansPhrases = (noms: readonly string[]): string[] =>
  noms.filter((n) => {
    const mots = n.split(/\s+/);
    if (/^(?:d[ée]partement|[ée]cole|exemples?|cognition|d[ée]roulement|en|les|san|le monde)(?!\p{L})/iu.test(n)) return false;
    return mots.every((m) => !/^\p{Ll}/u.test(m) || PARTICULE.test(m)) || mots.some((m) => /^(?:De|Van)$/.test(m));
  });

const NATURES: readonly Nature[] = ['description', 'objectifs', 'prealables', 'methode', 'evaluation', 'manuels', 'horaire', 'competences', 'notes'];
export type Entete = Pick<Cours, 'universite' | 'code' | 'niveau'> & Partial<Omit<Cours, 'textes' | 'semaines' | 'evaluations' | 'manuels' | 'source' | 'consulteLe'>>;

/** Le cours complet : l'en-tête publié, et chaque rubrique posée avec sa langue. */
export function ficheDeCours(entete: Entete, parts: ReadonlyMap<Champ, string>, { url: source, consulteLe }: Pick<Copie, 'url' | 'consulteLe'>, langue: Langue = 'en'): Cours {
  const contenus = new Contenus([]);
  const parmi = languesDuPays(entete.universite);
  const p = { session: null, source, consulteLe };
  for (const n of NATURES) {
    const t = signesRestes(parts.get(n) ?? '');
    if (!t || /^[\s\-–—.]*(?:none|n\/?a|nil|néant|aucune?|keine?|non applicable|not applicable|no information inserted|žádné|nejsou)?[\s\-–—.]*$/i.test(t)) continue;
    if (n === 'evaluation') contenus.evaluationLibre(t, p);
    else contenus.texte(n, t, p, n === 'horaire' ? undefined : langueEurope(t, langue, parmi));
  }
  for (const t of contenus.textes) t.langue = langueEurope(t.texte, langue, parmi);
  const net = (t: string | null | undefined): string | null => signesRestes(t ?? '').replace(/\s+/g, ' ').trim() || null;
  return complet(socle({ ...entete, titreEn: net(entete.titreEn), titreOriginal: net(entete.titreOriginal), departement: net(entete.departement), cle: entete.cle ?? entete.code, source, consulteLe }), contenus);
}

/** Plusieurs pages d'un même code : la première qui décrit le cours. */
export function sansDoublon(cours: Iterable<Cours>): Cours[] {
  const parCle = new Map<string, Cours>();
  for (const c of cours) {
    const deja = parCle.get(c.cle);
    if (!deja || (!deja.textes.length && c.textes.length)) parCle.set(c.cle, c);
  }
  return [...parCle.values()];
}
