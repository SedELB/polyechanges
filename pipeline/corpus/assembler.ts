/** Outils communs aux lecteurs : regrouper les sections en cours et poser les textes nettoyés. */
import type { Cours, Evaluation, Langue, Manuel, Nature, Niveau, Offre, Provenance, Semaine, Texte } from './modele.js';
import { champ, champLivre, evaluationDe, langueDe, natureEvaluation, parLangue, semainesDe } from './nettoyage.js';

/** Le titre sans ses variantes d'écriture, pour comparer deux sections. */
export const titreNu = (t: string): string => t.normalize('NFKC').toLowerCase().replace(/\((?:english|영강|영어강의|英文授課|英文班|英文開授)\)/g, '').replace(/[^\p{L}\p{N}]/gu, '');

/** Un sujet à la carte : le titre change selon le professeur. */
const SUJET = /특강|특론|세미나|專題|特論|特別講義|セミナー|ゼミ|<.+>|\bST\b|\bAT\b|topics?\b|seminar|special/i;

/**
 * Les sections d'un même code sont un seul cours, sauf quand le code sert à plusieurs sujets : des titres différents dans la
 * même session, ou un titre de sujet à la carte. Chaque sujet est alors un cours, « CODE [titre] ».
 */
export function regrouper<T>(sections: readonly T[], lire: (s: T) => { code: string; titre: string; session: string }): Map<string, T[]> {
  const lues = sections.map((s) => {
    const { code, titre, session } = lire(s);
    return { s, code, titre, session, nu: titreNu(titre) };
  });
  const codes = parCle(lues, (l) => l.code);
  const cours = new Map<string, T[]>();
  for (const [code, liste] of codes) {
    liste.sort((a, b) => (a.session < b.session ? 1 : a.session > b.session ? -1 : 0));
    const parSession = new Map<string, Set<string>>();
    for (const l of liste) parSession.set(l.session, (parSession.get(l.session) ?? new Set()).add(l.nu));
    const titres = new Set(liste.map((l) => l.nu));
    const plusieurs = titres.size > 1 && ([...parSession.values()].some((t) => t.size > 1) || liste.some((l) => SUJET.test(l.titre)));
    if (!plusieurs) {
      cours.set(code, liste.map((l) => l.s));
      continue;
    }
    for (const nu of titres) {
      const siens = liste.filter((l) => l.nu === nu);
      cours.set(`${code} [${siens[0]!.titre}]`, siens.map((l) => l.s));
    }
  }
  return cours;
}

export function offresDe<T>(sections: readonly T[], lire: (s: T) => { session: string; anglais: boolean }): Offre[] {
  const offres = new Map<string, Offre>();
  for (const s of sections) {
    const { session, anglais } = lire(s);
    const o = offres.get(session) ?? { session, sections: 0, sectionsEnAnglais: 0 };
    o.sections++;
    if (anglais) o.sectionsEnAnglais = (o.sectionsEnAnglais ?? 0) + 1;
    offres.set(session, o);
  }
  return [...offres.values()].sort((a, b) => (a.session < b.session ? 1 : -1));
}

export const niveauDe = (cycles: Iterable<boolean>): Niveau => {
  const c = new Set(cycles);
  return c.size > 1 ? 'mixte' : c.has(true) ? 'cycles-superieurs' : 'premier-cycle';
};

/** Les contenus d'un cours, sans doublon : deux sessions qui publient le même texte n'en gardent qu'un. */
export class Contenus {
  readonly textes: Texte[] = [];
  readonly semaines: Semaine[] = [];
  readonly evaluations: Evaluation[] = [];
  readonly manuels: Manuel[] = [];
  private readonly vus = new Set<string>();
  private plan = 0;
  private readonly retenus = new Map<string, number>();

  /** `han` : la langue d'un texte écrit seulement en caractères chinois, que le japonais utilise aussi. */
  constructor(private readonly noms: readonly RegExp[], private readonly han: 'zh' | 'ja' = 'zh') {}

  /** À appeler avant chaque plan : deux sections d'une même session ne mélangent ni leurs semaines ni leurs barèmes. */
  nouveauPlan(): void {
    this.plan++;
  }
  /** Le premier plan qui remplit une session la garde. */
  private retient(partie: string, session: string | null): boolean {
    const cle = `${partie}|${session}`;
    if (!this.retenus.has(cle)) this.retenus.set(cle, this.plan);
    return this.retenus.get(cle) === this.plan;
  }

  private nouveau(...cle: string[]): boolean {
    const c = cle.join('|').toLowerCase().replace(/\s+/g, ' ');
    return !this.vus.has(c) && !!this.vus.add(c);
  }

  /** Un même texte recopié dans plusieurs rubriques d'un plan ne reste que dans la première. */
  texte(nature: Nature, brut: unknown, p: Provenance, langue?: Langue): string | null {
    const propre = champ(brut, this.noms);
    // Une description de quelques lettres (« Exhibition ») ne décrit rien.
    if (!propre || (nature === 'description' && propre.length < 12)) return null;
    const blocs = langue || nature === 'horaire' ? [{ langue: langue ?? langueDe(propre, this.han), texte: propre }] : parLangue(propre, this.han);
    for (const b of blocs) if (this.nouveau(nature, b.texte) && (b.texte.length < 60 || this.nouveau('plan', String(this.plan), b.texte))) this.textes.push({ nature, langue: b.langue, texte: b.texte, ...p });
    return propre;
  }

  /** L'horaire en texte libre : gardé tel quel, et découpé par semaine quand c'est net. */
  horaire(brut: unknown, p: Provenance): void {
    const t = this.texte('horaire', brut, p);
    if (t) for (const s of semainesDe(t)) this.semaine(s.numero, s.texte, p);
  }
  semaine(numero: number, brut: unknown, p: Provenance): void {
    const texte = champ(brut, this.noms);
    if (texte && numero >= 1 && numero <= 20 && this.retient('semaines', p.session)) this.semaines.push({ numero, texte, ...p });
  }

  /** L'évaluation en texte libre : gardée telle quelle, et découpée en poids quand c'est net. */
  evaluationLibre(brut: unknown, p: Provenance): void {
    const t = this.texte('evaluation', brut, p);
    // Le même barème publié en deux langues ne compte qu'une fois.
    if (this.evaluations.some((e) => e.session === p.session)) return;
    if (t) for (const e of evaluationDe(t)) if (this.retient('evaluations', p.session)) this.evaluations.push({ ...e, ...p });
  }
  evaluation(element: unknown, poids: unknown, p: Provenance): void {
    const e = champ(element, this.noms);
    const n = Number(String(poids ?? '').replace(/[^\d.]/g, ''));
    if (e && n > 0 && n <= 100 && this.retient('evaluations', p.session)) this.evaluations.push({ element: e, nature: natureEvaluation(e), poids: n, ...p });
  }

  manuel(role: Manuel['role'], livre: { titre: unknown; auteur?: unknown; editeur?: unknown; annee?: unknown; isbn?: unknown }, p: Provenance): void {
    const titre = champLivre(livre.titre);
    if (!titre || !/\p{L}{2}/u.test(titre)) return;
    const auteur = champLivre(livre.auteur);
    if (!this.nouveau('manuel', titre, auteur ?? '')) return;
    const isbn = /[\dxX-]{10,17}/.exec(lisible17(livre.isbn))?.[0] ?? null;
    this.manuels.push({ role, titre, auteur, editeur: champLivre(livre.editeur), annee: /(?:19|20)\d\d/.exec(String(livre.annee ?? ''))?.[0] ?? null, isbn, ...p });
  }
}
const lisible17 = (v: unknown): string => String(v ?? '').replace(/\s/g, '');

export type Socle = Omit<Cours, 'textes' | 'semaines' | 'evaluations' | 'manuels'>;
export const complet = (socle: Socle, c: Contenus): Cours => ({ ...socle, textes: c.textes, semaines: c.semaines, evaluations: c.evaluations, manuels: c.manuels });

export function parCle<T>(liste: Iterable<T>, cle: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of liste) {
    const l = m.get(cle(x));
    if (l) l.push(x);
    else m.set(cle(x), [x]);
  }
  return m;
}
