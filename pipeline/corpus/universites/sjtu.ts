/** Shanghai Jiao Tong University : les écoles qui publient leurs cours. */
import { complet, Contenus, offresDe, parCle, type Socle, titreNu } from '../assembler.js';
import type { Copie, Copies } from '../copies.js';
import { telechargerDocuments } from '../documents.js';
import { pagesDe, paragraphe } from '../guides.js';
import type { Cours, Niveau } from '../modele.js';
import { motifsDesNoms } from '../nettoyage.js';
import { enLigne, enTexte, nombre, socle } from '../page.js';
import { DOCUMENTS } from '../sources.js';
import { tableauDeplie } from './listes-echange.js';

export const telechargerSjtu = (): Promise<void> => telechargerDocuments('sjtu-cn', DOCUMENTS['sjtu-cn']);

const GLOBAL_COLLEGE = 'SJTU Global College';
/** Le Global College range ses cours par les lettres de leur code. */
const DISCIPLINE: Readonly<Record<string, string>> = {
  ART: 'Art', BUS: 'Business', CHEM: 'Chemistry', CHN: 'Chinese', CS: 'Computer Science', CUL: 'Culture', DS: 'Data Science', ECE: 'Electrical and Computer Engineering', ECON: 'Economics', ENGL: 'English',
  ENGR: 'Engineering', GEOS: 'Geosciences', GER: 'German', HIS: 'History', JAPN: 'Japanese', LIN: 'Linguistics', MATH: 'Mathematics', ME: 'Mechanical Engineering', MSE: 'Materials Science and Engineering',
  MUSI: 'Music', PHIL: 'Philosophy', PHYS: 'Physics', POL: 'Political Science', PSY: 'Psychology', SDG: 'Sustainable Development', SOC: 'Sociology', STAT: 'Statistics', TC: 'Technical Communication',
};

/** Une fiche du Global College : « CODE - Titre », puis des rubriques « Credits: », « Pre-requisites: », « Description: », « Course Topics: ». */
export function lireFicheSjtu(html: string): { code: string; titre: string; rubriques: Map<string, string>; professeurs: string[] } | null {
  const fiche = /<div class="course-info">([\s\S]*?)<\/article>/.exec(html)?.[1] ?? '';
  const [, code, titre] = /^([A-Z]+\d+[A-Z]*)(?:\(\d+\))?\s*-\s*(.+)$/.exec(enLigne(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(fiche)?.[1] ?? '')) ?? [];
  if (!code || !titre) return null;
  const parties = fiche.split(/<p>\s*<strong>([^<:]+):\s*<\/strong>\s*<\/p>/);
  const rubriques = new Map<string, string>();
  for (let i = 1; i < parties.length; i += 2) rubriques.set(parties[i]!.trim().toLowerCase(), enTexte(parties[i + 1]!));
  const professeurs = (rubriques.get('instructors') ?? '').split(/[;,\n]/).map((n) => n.trim()).filter((n) => /\S \S/.test(n));
  return { code, titre, rubriques, professeurs };
}

const SAISON: Readonly<Record<string, number>> = { Spring: 1, Summer: 2, Fall: 3 };

interface SessionSjtu { session: string; code: string; titreZh: string; titre: string; credits: number | null }
/** « Courses Offered in Fall 2026 », puis le tableau de la session ; un cours a une rangée par section. */
export const lireSessionsSjtu = (html: string): SessionSjtu[] =>
  html.split(/Courses Offered in\s+/).slice(1).flatMap((partie) => {
    const [, saison, annee] = /^(Spring|Summer|Fall)\s+(\d{4})/.exec(partie) ?? [];
    if (!saison) return [];
    // Un même cours peut avoir deux codes : « SDG1109/S023 ».
    return tableauDeplie(partie).flatMap(([codes = '', titreZh = '', titre = '', credits]) =>
      /^[A-Z]+\d+[A-Z]*(?:\/|$)/.test(codes) ? [{ session: `${annee}-${SAISON[saison]}`, code: codes.split('/')[0]!, titreZh, titre, credits: nombre(credits) }] : [],
    );
  });

/** « ECE2150J », « VE512 » : 5 et plus, un cours de cycles supérieurs. */
const niveauDuCode = (code: string): Niveau => (Number(/\d/.exec(code)?.[0]) >= 5 ? 'cycles-superieurs' : 'premier-cycle');

function lireGlobalCollege(copies: Copies): Cours[] {
  const annonce = copies.lire('document/global-college-sessions');
  const sessions = parCle(annonce ? lireSessionsSjtu(annonce.corps.toString('utf8')) : [], (s) => s.code);
  const fiches = new Map<string, NonNullable<ReturnType<typeof lireFicheSjtu>> & Pick<Copie, 'url' | 'consulteLe'>>();
  for (const { corps, url, consulteLe } of copies.toutes('page/')) {
    const f = lireFicheSjtu(corps.toString('utf8'));
    // Deux fiches d'un même code disent la même chose.
    if (f && !fiches.has(f.code)) fiches.set(f.code, { ...f, url, consulteLe });
  }
  // Un cours d'informatique a deux codes : « CS2810J » sur sa fiche, « ECE2810J » dans la liste de la session.
  const numeroEtTitre = (code: string, titre: string): string => `${code.replace(/^[A-Z]+/, '')} ${titreNu(titre)}`;
  const parNumero = new Map([...fiches.values()].map((f) => [numeroEtTitre(f.code, f.titre), f.code]));
  const autreCode = new Map<string, string>();
  for (const [code, [s]] of sessions) {
    const fiche = fiches.has(code) ? undefined : parNumero.get(numeroEtTitre(code, s!.titre));
    if (fiche && !sessions.has(fiche)) autreCode.set(fiche, code);
  }
  const commun = (code: string, siennes: readonly SessionSjtu[]) => ({
    universite: 'sjtu-cn', cle: code, code, titreOriginal: siennes[0]?.titreZh || null, faculte: GLOBAL_COLLEGE, departement: DISCIPLINE[code.replace(/\d.*/, '')] ?? null, niveau: niveauDuCode(code),
    // Les codes du Global College finissent par J ; les autres sont de la formation générale de l'université, en chinois.
    offres: offresDe(siennes, (s) => ({ session: s.session, anglais: code.endsWith('J') })),
  });
  const cours = [...fiches.values()].map((f) => {
    const contenus = new Contenus(motifsDesNoms(f.professeurs));
    const p = { session: null, source: f.url, consulteLe: f.consulteLe };
    const sujets = f.rubriques.get('course topics');
    contenus.texte('description', [f.rubriques.get('description'), sujets && `Course topics:\n${sujets}`].filter(Boolean).join('\n'), p);
    contenus.texte('prealables', f.rubriques.get('pre-requisites'), p);
    const siennes = sessions.get(f.code) ?? sessions.get(autreCode.get(f.code) ?? '') ?? [];
    return complet(socle({
      ...commun(f.code, siennes), codeAncien: autreCode.get(f.code) ?? null, titreEn: f.titre, credits: nombre(/^\d+(?:\.\d+)?/.exec(f.rubriques.get('credits') ?? '')?.[0]) ?? siennes[0]?.credits ?? null, source: f.url, consulteLe: f.consulteLe,
    }), contenus);
  });
  const joints = new Set(autreCode.values());
  const sansFiche = [...sessions].filter(([code]) => !fiches.has(code) && !joints.has(code)).map(([code, siennes]) =>
    complet(socle({ ...commun(code, siennes), titreEn: siennes[0]!.titre || null, credits: siennes[0]!.credits, source: annonce!.url, consulteLe: annonce!.consulteLe }), new Contenus([])),
  );
  return [...cours, ...sansFiche];
}

/** Les plans des cours de bac en anglais des matériaux, l'un après l'autre dans un seul PDF. Une étiquette trop large pour sa case est coupée (« Descripti » / « on »). */
export function lirePlansMateriaux(lignes: readonly string[]): { code: string; titre: string; credits: number | null; prealables: string; description: string; objectifs: string; professeurs: string[] }[] {
  const debuts = lignes.flatMap((l, i) => (/^Syllabus of/.test(l) && !/\.{4}|\d$/.test(l) ? [i] : []));
  return debuts.flatMap((debut, k) => {
    const plan = lignes.slice(debut, debuts[k + 1]).filter((l) => !/^\d+ \/ \d+$/.test(l));
    const description = plan.findIndex((l) => /^Descripti(?:on)?\b/.test(l));
    const objectifs = plan.findIndex((l) => /^Course objectives and contents/i.test(l));
    if (description < 0 || objectifs < description) return [];
    const entete = plan.slice(0, description).join(' ');
    const [, code] = /\b((?:MSE|MT) ?\d{3,4})/.exec(entete) ?? [];
    const [, titre] = /Course Name）? (.+?) Course Type/.exec(entete) ?? [];
    if (!code || !titre) return [];
    // Les objectifs numérotés s'arrêtent au tableau des séances.
    const suite = plan.slice(objectifs + 1);
    const fin = suite.findIndex((l) => /^(?:Correspondence|Class\b|Chapter\b|Contents Objectives|Schedule)/.test(l));
    return [{
      code: code.replace(' ', ''), titre: titre.trim(), credits: nombre(/Credi ?t? ?s ([\d.]+)/.exec(entete)?.[1]),
      prealables: /Prerequisi ?te (.*?) ?(?:post|Instructors?)\b/.exec(entete)?.[1] ?? '',
      description: paragraphe(plan.slice(description, objectifs)).replace(/^Descripti ?on\s*/, ''),
      objectifs: paragraphe(suite.slice(0, fin < 0 ? 0 : fin)).replace(/^Course Object(?:ive)?(?: ?s\b)?\s*/i, ''),
      professeurs: [...(/Instructors? (.+?) (?:\(?Cours|$)/.exec(entete)?.[1] ?? '').split(/,|Prof\./)].map((n) => n.trim()).filter((n) => /\S \S/.test(n)),
    }];
  });
}

interface CoursAeronautique { course_code?: string; course_name: string; credit?: number; description?: string; course_description?: string; course_level?: string; instruction_language?: string; specialty_of_course?: string }

export async function lireSjtu(copies: Copies): Promise<Cours[]> {
  const cours = lireGlobalCollege(copies);
  const ajouter = (copie: Copie, c: Pick<Socle, 'code' | 'niveau'> & Partial<Socle>, noms: readonly string[] = [], description?: string, objectifs?: string, prealables?: string): void => {
    const contenus = new Contenus(motifsDesNoms(noms));
    const p = { session: null, source: copie.url, consulteLe: copie.consulteLe };
    contenus.texte('description', description, p);
    contenus.texte('objectifs', objectifs, p);
    contenus.texte('prealables', prealables, p);
    cours.push(complet(socle({ universite: 'sjtu-cn', cle: c.code, source: copie.url, consulteLe: copie.consulteLe, ...c }), contenus));
  };
  const materiaux = copies.lire('document/materiaux-2024');
  if (materiaux) {
    for (const c of lirePlansMateriaux((await pagesDe(materiaux.corps)).flat())) {
      ajouter(materiaux, { code: c.code, titreEn: c.titre, credits: c.credits, niveau: 'premier-cycle', departement: 'School of Materials Science and Engineering' }, c.professeurs, c.description, c.objectifs, c.prealables);
    }
  }
  const mecanique = copies.lire('document/mecanique-superieur');
  for (const [, code = '', titre = '', credits] of mecanique ? tableauDeplie(mecanique.corps.toString('utf8')) : []) {
    if (/^[A-Z]+\d+/.test(code)) ajouter(mecanique!, { code, titreOriginal: titre, credits: nombre(credits), niveau: 'cycles-superieurs', departement: 'School of Mechanical Engineering' });
  }
  for (const copie of copies.toutes('document/aeronautique-')) {
    const { data } = JSON.parse(copie.corps.toString('utf8')) as { data: { list: CoursAeronautique[] } };
    for (const c of data.list) {
      const titre = c.course_name.trim();
      // Les cours de bac sont publiés sans code : leur titre sert de clé.
      ajouter(copie, { code: c.course_code?.trim() || '—', ...(!c.course_code && { cle: `sans-code ${titre}` }), titreEn: titre, credits: c.credit ?? null, type: c.specialty_of_course?.trim() || null, niveau: copie.cle.endsWith('-bac') ? 'premier-cycle' : 'cycles-superieurs', departement: 'School of Aeronautics and Astronautics' }, [], c.course_description ?? c.description);
    }
  }
  return [...new Map(cours.map((c) => [c.cle, c])).values()];
}
