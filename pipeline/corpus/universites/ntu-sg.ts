/**
 * Nanyang Technological University (Singapour) : « Content of Courses » (wis.ntu.edu.sg), programme par programme, avec la
 * description, les crédits (AU) et les préalables de chaque cours. Aucune connexion.
 */
import { complet, Contenus, offresDe, regrouper } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours } from '../modele.js';
import { enLigne, enTexte, nombre, socle } from '../page.js';

const SITE = 'https://wis.ntu.edu.sg/webexe/owa';
export const PAGE = `${SITE}/aus_subj_cont.main`;
/** Année universitaire et semestre : « 2026_2 » = janvier 2027. */
const SEMESTRES = ['2026_2', '2026_1', '2025_2', '2025_1'];

export const programmesDe = (html: string): string[] => [
  ...new Set([...(/<select[^>]*name="r_course_yr"[\s\S]*?<\/select>/i.exec(html)?.[0] ?? '').matchAll(/<option[^>]*value=["']?([^"'>]+)["']?/gi)].map((m) => m[1]!.trim()).filter((p) => p.includes(';'))),
];

export async function telechargerNtuSg(): Promise<void> {
  const copies = ouvrirCopies('nanyang-technological-university-sg');
  const visite = ouvrirVisite(copies, { delaiMs: 1200 });
  const formulaire = await visite.demander('formulaire', (f) => f.get(PAGE), (c) => c.includes('r_course_yr'));
  const programmes = programmesDe(formulaire.corps.toString('latin1'));
  for (const s of SEMESTRES)
    await avancer(`NTU Singapour ${s}`, programmes, async (p) => {
      const url = `${SITE}/AUS_SUBJ_CONT.main_display1?${new URLSearchParams({ acadsem: s, r_course_yr: p, r_subj_code: '', boption: 'CLoad', acad: s.slice(0, 4), semester: s.slice(5) }).toString()}`;
      await visite.demander(`page/${s}/${p}`, (f) => f.get(url), (c) => /<\/html>/i.test(c) || /AU<\/FONT>/i.test(c));
    });
  copies.fermer();
}

export interface FicheNtuSg {
  code: string;
  titre: string;
  credits: number | null;
  prealables: string;
  exclusions: string;
  notation: string;
  notes: string[];
  description: string;
}

/** « Not offered as Unrestricted Elective » : une règle d'inscription, pas la description. */
const NOTE = /^not (?:offered|available) as [^.\n]{0,80}$/i;

/** Un tableau par cours : code, titre et crédits, puis des rubriques « Prerequisite: », et la description en dernier. */
export function lireFicheNtuSg(tableau: string): FicheNtuSg | null {
  const rangees = tableau.split(/<tr\b[^>]*>/i).slice(1).map((r) => r.split(/<td\b[^>]*>/i).slice(1).map((c) => c));
  const [code = '', titre = '', charge = ''] = (rangees[0] ?? []).map(enLigne);
  if (!/^[A-Z]{2}[A-Z0-9]{3,6}$/.test(code) || !titre) return null;
  const rubriques: Record<string, string[]> = {};
  let courante = '';
  for (const r of rangees.slice(1)) {
    const [nom = '', valeur = ''] = r.map(enLigne);
    if (r.length === 1) continue;
    // Un préalable sur plusieurs lignes : les suivantes n'ont pas de nom.
    if (nom.endsWith(':')) courante = nom.slice(0, -1).toLowerCase();
    if (valeur) (rubriques[courante] ??= []).push(valeur);
  }
  const de = (nom: string): string => (rubriques[nom] ?? []).join(' ');
  const seules = rangees.filter((r) => r.length === 1).map((r) => enTexte(r[0]!)).filter(Boolean);
  return {
    code, titre, credits: nombre(/([\d.]+)\s*AU/i.exec(charge)?.[1]), prealables: de('prerequisite'), exclusions: de('mutually exclusive with'), notation: de('grade type'),
    notes: seules.filter((t) => NOTE.test(t)),
    description: seules.filter((t) => !NOTE.test(t)).join('\n'),
  };
}

export function lireNtuSg(copies: Copies): Cours[] {
  const formulaire = copies.lire('formulaire')?.corps.toString('latin1') ?? '';
  const programmes = new Map([...formulaire.matchAll(/<option[^>]*value=["']?([^"'>]+)["']?[^>]*>([^<]*)/gi)].map((m) => [m[1]!.trim(), enLigne(m[2]!)]));
  const vus = new Map<string, { f: FicheNtuSg; session: string; consulteLe: string; url: string; programmes: Set<string> }>();
  const decodeur = new TextDecoder('windows-1252');
  const lues = new Map<string, FicheNtuSg | null>();
  for (const { cle, corps, consulteLe, url } of copies.toutes('page/')) {
    const [, s, programme] = cle.split('/') as [string, string, string];
    // « 2026_1 » : août 2026 ; « 2026_2 » : janvier 2027.
    const session = s.endsWith('_1') ? `${s.slice(0, 4)}-3` : `${Number(s.slice(0, 4)) + 1}-1`;
    for (const [tableau] of decodeur.decode(corps).matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
      let f = lues.get(tableau);
      if (f === undefined) lues.set(tableau, (f = lireFicheNtuSg(tableau)));
      if (!f) continue;
      const deja = vus.get(`${f.code} ${session}`) ?? { f, session, consulteLe, url, programmes: new Set() };
      deja.programmes.add(programme);
      vus.set(`${f.code} ${session}`, deja);
    }
  }
  // Le programme où l'université range un cours. Un cours partagé en a plusieurs : on garde celui qui a le plus de cours du même sigle
  // (« SC… » : Computer Science), et un programme simple plutôt qu'une mineure ou un double diplôme.
  // « Business (BAF) Year 3 » : l'année et le sigle de la filière ne comptent pas.
  const nomDe = (p: string): string => (programmes.get(p) ?? '').replace(/\s+Year\s+\d.*$/i, '').replace(/(?:\s*\([A-Z]{2,5}\))+$/, '');
  const parSigle = new Map<string, Map<string, Set<string>>>();
  for (const { f, programmes: siens } of vus.values()) {
    const sigle = f.code.slice(0, 2);
    const noms = parSigle.get(sigle) ?? new Map<string, Set<string>>();
    parSigle.set(sigle, noms);
    for (const nom of new Set([...siens].map(nomDe))) if (nom) noms.set(nom, (noms.get(nom) ?? new Set()).add(f.code));
  }
  const programmeDe = (code: string, noms: ReadonlySet<string>): string | null => {
    const poids = (nom: string): number => (/^Minor |^General |\bAnd\b/i.test(nom) ? 0 : 10_000) + (parSigle.get(code.slice(0, 2))?.get(nom)?.size ?? 0);
    return [...noms].filter(Boolean).sort((a, b) => poids(b) - poids(a) || a.localeCompare(b, 'en'))[0] ?? null;
  };
  return [...regrouper([...vus.values()], ({ f, session }) => ({ code: f.code, titre: f.titre, session }))].map(([cle, fiches]) => {
    const { f, consulteLe } = fiches[0]!;
    const contenus = new Contenus([]);
    for (const x of fiches) {
      const p = { session: x.session, source: PAGE, consulteLe: x.consulteLe };
      contenus.nouveauPlan();
      contenus.texte('description', x.f.description, p, 'en');
      contenus.texte('prealables', x.f.prealables, p, 'en');
      for (const n of x.f.notes) contenus.texte('notes', n, p, 'en');
      if (x.f.exclusions) contenus.texte('notes', `Mutually exclusive with: ${x.f.exclusions}`, p, 'en');
      if (/pass\s*\/\s*fail/i.test(x.f.notation)) contenus.texte('evaluation', 'Pass/Fail', p, 'en');
    }
    const noms = new Set(fiches.flatMap((x) => [...x.programmes].map(nomDe)));
    return complet(
      socle({
        universite: 'nanyang-technological-university-sg', cle, code: f.code, titreEn: f.titre, niveau: 'premier-cycle', credits: f.credits,
        departement: programmeDe(f.code, noms), offres: offresDe(fiches, (x) => ({ session: x.session, anglais: true })), source: PAGE, consulteLe,
      }),
      contenus,
    );
  });
}
