/** IIT Guwahati et IIT Bombay : les programmes officiels en PDF et les pages de cours des départements. */
import { complet, Contenus } from '../assembler.js';
import type { Copies } from '../copies.js';
import { telechargerDocuments } from '../documents.js';
import { estPdf, fichesDe, pagesDe, paragraphe } from '../guides.js';
import type { Cours } from '../modele.js';
import { enTexte, nombre, socle } from '../page.js';
import { DOCUMENTS } from '../sources.js';

const GUWAHATI = 'indian-institute-of-technology-guwahati-iit-guwahati-in';
const BOMBAY = 'indian-institute-of-technology-bombay-iit-bombay-in';
export const telechargerGuwahati = (): Promise<void> => telechargerDocuments(GUWAHATI, DOCUMENTS[GUWAHATI]);
export const telechargerBombay = (): Promise<void> => telechargerDocuments(BOMBAY, DOCUMENTS[BOMBAY]);

export interface FicheInde { code: string; titre: string; credits: number | null; heures: [number, number, number] | null; description: string; objectifs: string; prealables: string; manuels: string[]; type?: string | null }

/** Le premier chiffre du code : 5 et plus aux cycles supérieurs, dans les deux instituts. */
const niveau = (code: string): Cours['niveau'] => (Number(/\d/.exec(code)?.[0]) >= 5 ? 'cycles-superieurs' : 'premier-cycle');
const LIVRE = /^(?:[-*•]|\[?\(?\d{1,2}[.)\]]?)\s*(?=\S)/;
/** Un livre par ligne numérotée ; une ligne sans numéro continue le livre d'avant. */
const livres = (lignes: readonly string[] = []): string[] => {
  const r: string[] = [];
  for (const l of lignes) {
    if (LIVRE.test(l) || !r.length) r.push(l.replace(LIVRE, ''));
    else r[r.length - 1] += ` ${l}`;
  }
  return r.map((x) => x.trim()).filter((x) => x.length > 12 && !/^(?:\(?Format: |“?References”?\.)/.test(x));
};

type Rubrique = 'code' | 'charge' | 'prealables' | 'objectifs' | 'description' | 'manuels' | 'autre';
const ETIQUETTES: readonly (readonly [Rubrique, RegExp])[] = [
  ['code', /^Course Number ?(?:&|and) ?Title\s*:/i],
  ['charge', /^\(?L-T-P(?:-C)?\)?\s*:/i],
  ['prealables', /^Pre-?\s?requisites?\b\s*:?/i],
  ['objectifs', /^(?:Preamble(?: ?\/ ?Objectives?)?(?: \(Optional\))?|Course (?:Objectives?|Outcomes?)|Learning Outcomes?|Objectives?)\s*:/i],
  ['description', /^(?:Course Contents?(?: ?\/ ?Syllabus)?|Course Description|Syllabus|Contents?)\s*(?::|(?=\(as a single)|$)/i],
  ['manuels', /^(?:Texts?(?: ?books?)?(?: ?(?:\/|and|&) ?References?(?: ?Books?)?)?|References?(?: ?books?)?|Books|Suggested (?:Readings?|Books?))\s*(?::?\s*\((?:Format|In case).*|:|$)/i],
  ['autre', /^(?:Type of Letter|Kind of Proposal|Offered (?:as|to|in|by)|SEMESTER[- ]?\w*$|Semester[- ]?(?:\d|[IVX]+)$)/i],
];
const IGNORER = /^(?:-+|\d{1,3}|DEPARTMENT OF .*|INDIAN INSTITUTE OF TECHNOLOGY.*|Department of (?:Mathematics|Chemical|Physics).*Guwahati.*|Indian Institute of Technology Guwahati.*|Head Email.*|Proposal for a New Course.*|Otherwise give it as.*|Firefox http.*)$/i;
const CHARGE = /[[(]?\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*[\])]?/;
/** La consigne du formulaire recopiée devant le contenu : elle finit par « …… ) ». */
const CONSIGNE = /^\s*\(?as a single paragraph[\s\S]*?(?:…|\.{3})[\s…. ]*\)\s*/i;

/** « CE101 Engineering Drawing 2-0-3-7 » suivi du contenu, ou le formulaire « Course Number & Title: … ». */
export function lireProgrammeInde(pages: readonly (readonly string[])[]): FicheInde[] {
  return fichesDe(pages, { code: /^([A-Z]{2} ?\d{3,4}[A-Z]?)\b(?!\s*[,;.)])\s*[:&–-]?\s*/, etiquettes: ETIQUETTES, ignorer: IGNORER, sansCode: ['prealables'], ouvre: 'code' }).flatMap((f) => {
    const r = f.rubriques;
    // Le titre va jusqu'à la charge « 3-0-0-6 », sur une à trois lignes.
    let titre = '';
    let corps: string[] = [];
    let charge = CHARGE.exec(r.charge?.join(' ') ?? '');
    const n = f.tete.slice(0, 3).findIndex((l) => CHARGE.test(l));
    if (charge) titre = f.tete.join(' ');
    else if (n >= 0) {
      charge = CHARGE.exec(f.tete[n]!)!;
      titre = [...f.tete.slice(0, n), f.tete[n]!.slice(0, charge.index)].join(' ');
      corps = [f.tete[n]!.slice(charge.index + charge[0].length), ...f.tete.slice(n + 1)].filter(Boolean);
    }
    // « Prerequisite: Nil », puis le contenu sans étiquette : la première ligne seule est le préalable.
    let prealables = r.prealables ?? [];
    if (!r.description?.length && !corps.length && prealables.length > 1) [prealables, corps] = [prealables.slice(0, 1), prealables.slice(1)];
    // Sans charge ni contenu, le code vient d'un tableau du programme.
    const description = paragraphe(r.description?.length ? r.description : corps).replace(CONSIGNE, '');
    const net = titre.replace(/^[\s&:–-]+|[\s:([-]+$/g, '').replace(/\s+/g, ' ').trim();
    if (!charge || !net || net.length > 140 || description.length < 40) return [];
    const [l, t, p, c] = charge.slice(1).map(Number) as [number, number, number, number];
    return [{ code: f.code, titre: net, credits: c, heures: [l, t, p], description, objectifs: paragraphe(r.objectifs ?? []), prealables: paragraphe(prealables).replace(/\s*\(if any\)\s*/gi, ' ').replace(/^(?:NIL\b\.?\s*)+$/i, ''), manuels: livres(r.manuels) }];
  });
}

/** IIT Bombay, livret de mathématiques : « Course Code MA 524 / Course Name … / Total Credits 6 / … / Description ». */
export function lireLivretBombay(pages: readonly (readonly string[])[]): FicheInde[] {
  const texte = pages.map((p) => p.filter((l) => !/CHAPTER \d+\.|^\d{1,3}$|^\d+\.\d+\. /.test(l)).join('\n')).join('\n');
  return texte.split(/(?=^Course Code )/m).flatMap((b) => {
    const champ = (nom: string): string => new RegExp(`^${nom}[ \\t]*(.*)$`, 'm').exec(b)?.[1]?.trim() ?? '';
    const bloc = (debut: string, fin: string): string[] => (new RegExp(`^${debut}\\s*$([\\s\\S]*?)(?=${fin})`, 'm').exec(b)?.[1] ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
    const code = champ('Course Code').replace(/\s+/g, '');
    const titre = (/^Course Name[ \t]*([\s\S]*?)^Total Credits/m.exec(b)?.[1] ?? '').replace(/\s+/g, ' ').trim();
    const description = paragraphe(bloc('Description', '^\\d+\\.\\d+ |$(?![\\s\\S])'));
    if (!/^[A-Z]{2}\d{3,4}$/.test(code) || !titre) return [];
    const h = ['Lecture', 'Tutorial', 'Practical'].map((x) => nombre(champ(x)));
    return [{ code, titre, credits: nombre(champ('Total Credits')), heures: h.every((x) => x !== null) ? (h as [number, number, number]) : null, description, objectifs: '', prealables: champ('Prerequisite'), manuels: livres(bloc('Text Reference', '^Description')) }];
  });
}

/** IIT Bombay, génie électrique : une page par cours, avec ses crédits, son type et son contenu. */
export function lirePageBombay(html: string): (FicheInde & { cycle: Cours['niveau'] }) | null {
  const t = enTexte(html);
  const m = /All Courses\s+([A-Z]{2,3}\d{3,4}[A-Z]?)\s*(Undergraduate|Postgraduate|Graduate)?[^\n]*\n([\s\S]*?)\n\s*Credits\s+(\S+)\s+Type\s+([^\n]+)/.exec(t);
  if (!m) return null;
  const partie = (nom: string, fin: string): string => new RegExp(`\\n${nom}\\n([\\s\\S]*?)\\n(?:${fin})`).exec(t)?.[1]?.trim() ?? '';
  return {
    code: m[1]!, titre: m[3]!.replace(/\s+/g, ' ').trim(), credits: nombre(m[4]), heures: null, type: m[5]!.trim(), cycle: m[2] ? (m[2] === 'Undergraduate' ? 'premier-cycle' : 'cycles-superieurs') : niveau(m[1]!),
    description: partie('Course Content', 'Text / References|Back to Course List'), objectifs: '', prealables: partie('Prerequisites?', 'Course Content'),
    manuels: partie('Text / References', 'Back to Course List').split(/\n|(?<=(?:19|20)\d{2}\.?)\s*(?=\d{1,2}[.)] ?[A-Z])/).map((l) => l.replace(LIVRE, '').trim()).filter((l) => l.length > 12),
  };
}

function ranger(cours: Map<string, Cours>, universite: string, f: FicheInde, source: string, consulteLe: string, cycle?: Cours['niveau']): void {
  if (cours.has(f.code)) return;
  const contenus = new Contenus([]);
  const p = { session: null, source, consulteLe };
  contenus.texte('description', f.description, p, 'en');
  contenus.texte('objectifs', f.objectifs, p, 'en');
  contenus.texte('prealables', f.prealables, p, 'en');
  for (const m of f.manuels) contenus.manuel('reference', { titre: m }, p);
  cours.set(f.code, complet(
    socle({ universite, cle: f.code, code: f.code, titreEn: f.titre, niveau: cycle ?? niveau(f.code), type: f.type ?? null, credits: f.credits, heuresCours: f.heures ? f.heures[0] + f.heures[1] : null, heuresLabo: f.heures?.[2] ?? null, source, consulteLe }),
    contenus,
  ));
}

export async function lireGuwahati(copies: Copies): Promise<Cours[]> {
  const cours = new Map<string, Cours>();
  for (const { corps, url, consulteLe } of [...copies.toutes('page/'), ...copies.toutes('document/')]) {
    const pages = estPdf(corps) ? await pagesDe(corps) : [enTexte(corps.toString('utf8')).split('\n').map((l) => l.trim())];
    for (const f of lireProgrammeInde(pages)) ranger(cours, GUWAHATI, f, url, consulteLe);
  }
  return [...cours.values()];
}

export async function lireBombay(copies: Copies): Promise<Cours[]> {
  const cours = new Map<string, Cours>();
  for (const { corps, url, consulteLe } of copies.toutes('page/')) {
    const f = lirePageBombay(corps.toString('utf8'));
    if (f) ranger(cours, BOMBAY, f, url, consulteLe, f.cycle);
  }
  for (const { corps, url, consulteLe } of copies.toutes('document/')) for (const f of lireLivretBombay(await pagesDe(corps))) ranger(cours, BOMBAY, f, url, consulteLe);
  return [...cours.values()];
}
