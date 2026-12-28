/**
 * Universiti Malaya : pas de recherche de cours publique, mais des guides officiels par faculté (génie, sciences, bâti,
 * gestion). Le malais et l'anglais y disent la même chose : seul l'anglais est gardé.
 */
import { complet, Contenus } from '../assembler.js';
import type { Copies } from '../copies.js';
import { telechargerDocuments } from '../documents.js';
import { estPdf, type Fiche, fichesDe, pagesDe, paragraphe, separateurAnglais } from '../guides.js';
import type { Cours } from '../modele.js';
import { nombre, socle } from '../page.js';
import { DOCUMENTS } from '../sources.js';

const ID = 'universiti-malaya-um-my';
export const telechargerMalaya = (): Promise<void> => telechargerDocuments(ID, DOCUMENTS[ID]);

type Rubrique = 'code' | 'titre' | 'credits' | 'langue' | 'prealables' | 'objectifs' | 'description' | 'evaluation' | 'manuels' | 'semaines' | 'autre';
const ETIQUETTES: readonly (readonly [Rubrique, RegExp])[] = [
  ['code', /^(?:Kod Kursus|Course Code)\*?(?=\s|$)/i],
  ['titre', /^(?:Tajuk Kursus|Course Title|Nama Kursus|Course Name)\*?(?=\s|$)/i],
  ['credits', /^(?:Kredit|Credits?)\*?(?=\W|$)/i],
  ['autre', /^(?:Masa Pembelajaran Pelajar|Student Learning Time|Kaedah Maklum ?Balas|Methodologies for Feedback|Kriteria Dalam Penilaian|Criteria in |Kemahiran Insaniah|Soft[- ]?Skills?\b|Transferable Skills|Akademi\/|Academy\/|Jabatan$|Department$|Nama Program|Name of Academic|Nota|Kaedah Penyampaian|Teaching Methodology|Pensyarah|Lecturers?\b)/i],
  ['langue', /^(?:Bahasa Pengantar|Medium of(?: Instruction)?)(?=\W|$)|^Instruction$/i],
  ['prealables', /^(?:Prasyarat ?\/ ?Keperluan(?: Minimum Kursus)?|Minimum Kursus|(?:Course )?Pre-?requisites?(?:\(s\))?(?:\s*\/\s*Minimum(?: Requirement\(s\))?| ?\/)?|\/? ?Minimum(?: Requirement\(s\))?|Requirement\(s\))(?=\W|$)/i],
  ['objectifs', /^(?:Hasil Pembelajaran(?: Kursus)?|(?:Course )?Learning Outcomes?|Course Learning$|Learning$|Outcomes)\*?(?=\W|$)/i],
  ['description', /^(?:Sinopsis(?: Kandungan(?: Kursus)?)?|Synopsis(?: of Course(?: Contents?)?)?|Contents?$|Course Contents?$)(?=\W|$)/i],
  ['evaluation', /^(?:Pemberatan Penilaian|Assessment (?:Weightage|Methods?)|Assessment$|Weightage$|Kaedah Penilaian)\*?(?=\W|$)/i],
  ['manuels', /^(?:Rujukan(?: Utama)?|(?:Main )?References?)\s*:?$/i],
  ['semaines', /^(?:Minggu|Week)$|^(?:Minggu|Week) (?:Topik|Topic)/i],
];
const IGNORER = /^(?:=+|\d{1,3}|-{5,}|PRO FORMA KURSUS|COURSE PRO FORMA|UM-[A-Z\d]+-.*|DEPARTMENT OF\b.*|COURSE INFORMATION|(?:Malay|English) Version|Versi Bahasa .*|PENTING ?\/ ?IMPORTANT:?|Topi[kc]|.*Faculty of Science Handbook, Academic.*|.*Academic Programme Handbook.*Session.*)$/i;
const CODE = /^([A-Z]{3} ?\d{4}[A-Z]{0,2})\b(?!\s*,)\s*[:–-]?/;

/** Un code du guide : son troisième caractère, puis le premier chiffre, disent le cycle (KQX7002 : 7 = maîtrise). */
const niveau = (code: string): Cours['niveau'] => (Number(/\d/.exec(code)?.[0]) >= 5 ? 'cycles-superieurs' : 'premier-cycle');

export interface FicheMalaya { code: string; titre: string; credits: number | null; description: string; objectifs: string; prealables: string; evaluation: string; manuels: string[]; semaines: { numero: number; texte: string }[] }

export function lireGuideMalaya(pages: readonly (readonly string[])[]): FicheMalaya[] {
  const bilingue = pages.flat().filter((l) => /^(?:Kod|Tajuk) Kursus/.test(l)).length > 5;
  const sep = separateurAnglais(pages);
  const anglais = (l: readonly string[] | undefined): string[] => (!l ? [] : bilingue ? sep.lignes(l) : [...l]);
  // Un même cours revient quand un guide contient deux programmes : sa fiche la plus complète est gardée.
  const taille = (f: Fiche<Rubrique>): number => Object.values(f.rubriques).flat().join('').length + f.tete.join('').length;
  const parCode = new Map<string, Fiche<Rubrique>>();
  for (const f of fichesDe(pages, { code: CODE, etiquettes: ETIQUETTES, ignorer: IGNORER, sansCode: ['prealables'], ouvre: 'code' })) {
    const deja = parCode.get(f.code);
    if (!deja) parCode.set(f.code, f);
    else if (deja.rubriques.description?.length && f.rubriques.semaines?.length && !f.rubriques.description?.length) deja.rubriques.semaines ??= f.rubriques.semaines;
    else if (taille(f) > taille(deja)) parCode.set(f.code, f);
  }
  // Les tableaux du programme donnent les crédits que la fiche ne dit pas : « SIM1003 Calculus II SIM1002 4 ».
  const auTableau = new Map(pages.flat().flatMap((l) => {
    const m = /^([A-Z]{3}) ?(\d{4})\b.*\s(\d{1,2})$/.exec(l);
    return m && Number(m[3]) <= 12 ? [[m[1]! + m[2]!, Number(m[3])] as const] : [];
  }));
  return [...parCode.values()].flatMap((f) => {
    const r = f.rubriques;
    if (!r.evaluation && !r.description && !r.objectifs) return [];
    let tete = f.tete.join(' ').replace(new RegExp(`^${f.code}\\b[: ]*`), '');
    let corps: string[] = [];
    if (!r.description && !r.titre) {
      // Sciences : le titre en capitales, puis la description sans étiquette.
      const n = f.tete.findIndex((l, i) => i > 0 && /[a-z]{3}/.test(l));
      tete = f.tete.slice(0, n < 0 ? undefined : n).join(' ');
      corps = n < 0 ? [] : f.tete.slice(n);
    }
    const credits = nombre(r.credits?.join(' ')) ?? nombre(/(\d{1,2})\s*CREDITS?|\bCredits?\s*:?\s*(\d{1,2})/i.exec(`${tete} ${corps.slice(0, 2).join(' ')}`)?.[0]) ?? auTableau.get(f.code) ?? null;
    const net = (t: string): string => t.replace(/\(?\d{1,2}\s*CREDITS?\)?|\bCredits?\s*:?\s*\d{1,2}/gi, '').replace(/\s+/g, ' ').trim();
    // « KIL1001: Termodinamik I / Thermodynamics I » en haut de page est plus net que la case du tableau.
    const cases = [/ ?\/ ?/.test(tete) ? tete : '', r.titre?.length ? (bilingue ? sep.lignes(r.titre) : r.titre).join(' ') : '', r.titre?.join(' ') ?? '', tete];
    const titres = cases.map((t) => net(bilingue ? sep.titre(net(t)) : t)).filter(Boolean);
    // Un « titre » de plusieurs lignes est un tableau du programme, pas une fiche de cours.
    if (!titres[0] || titres[0].length > 160) return [];
    const semaines = new Map<number, string[]>();
    let [courante, attendu] = [0, 1];
    for (const l of r.semaines ?? []) {
      const m = /^(\d{1,2})(?:\s*[-–&]\s*\d{1,2})?(?:\s+(.*))?$/.exec(l);
      if (m && Number(m[1]) >= attendu && Number(m[1]) <= Math.max(attendu + 2, 16)) [courante, attendu] = [Number(m[1]), Number(m[1]) + 1];
      const suite = m && courante === Number(m[1]) ? (m[2] ?? '') : l;
      if (courante && suite) semaines.set(courante, [...(semaines.get(courante) ?? []), suite]);
    }
    return [{
      code: f.code, titre: titres[0], credits,
      description: paragraphe(anglais(r.description ?? corps)),
      objectifs: paragraphe(anglais(r.objectifs)).replace(/^At the end of (?:the|this) course,? (?:the )?students (?:are|will be|should be) able to:?\s*/i, ''),
      prealables: paragraphe(anglais(r.prealables)).replace(/^Tiada\b\s*(?:None|No)?$/i, ''),
      evaluation: paragraphe(anglais(r.evaluation).filter((l) => /%/.test(l)).map((l) => l.replace(/.*\/\s*(?=Continuous|Final)/, ''))),
      manuels: paragraphe(r.manuels ?? []).split('\n').map((l) => l.replace(/^\(?\d{1,2}[.)]\s*/, '')).filter((l) => l.length > 12),
      semaines: [...semaines].map(([numero, l]) => ({ numero, texte: paragraphe(anglais(l)) })).filter((s) => s.texte),
    }];
  });
}

export async function lireMalaya(copies: Copies): Promise<Cours[]> {
  const cours = new Map<string, Cours>();
  for (const { corps, url, consulteLe } of copies.toutes('document/')) {
    if (!estPdf(corps)) continue;
    for (const f of lireGuideMalaya(await pagesDe(corps))) {
      if (cours.has(f.code)) continue;
      const contenus = new Contenus([]);
      const p = { session: null, source: url, consulteLe };
      contenus.texte('description', f.description, p, 'en');
      contenus.texte('objectifs', f.objectifs, p, 'en');
      contenus.texte('prealables', f.prealables, p, 'en');
      contenus.evaluationLibre(f.evaluation, p);
      for (const s of f.semaines) contenus.semaine(s.numero, s.texte, p);
      for (const m of f.manuels) contenus.manuel('reference', { titre: m }, p);
      cours.set(f.code, complet(socle({ universite: ID, cle: f.code, code: f.code, titreEn: f.titre, niveau: niveau(f.code), credits: f.credits, source: url, consulteLe }), contenus));
    }
  }
  return [...cours.values()];
}
