/** Les universités européennes qui publient une page par cours : où sont le code, le titre, la langue, et le nom de leurs rubriques. */
import { etats } from '../../mvp/partenaires/europe/lulea-tekniska-universitet-se.js';
import { avancer, type Copie, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import { lignesCvut, magasinKth } from '../europe-listes.js';
import { entre, etiquettes, ficheDeCours, lignesDe, nomsDe, rubriques, sansDoublon, sansPhrases, type Champ } from '../fiche.js';
import { langueEurope, languesDe, titreEnAnglais } from '../langue-europe.js';
import type { Cours, Langue, Niveau, Offre } from '../modele.js';
import { enLigne, enTexte, nombre, signesRestes } from '../page.js';

const pages = (copies: Copies): (Copie & { html: string })[] => copies.toutes('page/').map((c) => ({ ...c, html: c.corps.toString('utf8') }));
const un = (t: string, motif: RegExp): string | null => motif.exec(t)?.[1]?.trim() || null;
const niveauDe = (bac: boolean, maitrise: boolean): Niveau => (bac === maitrise ? 'mixte' : bac ? 'premier-cycle' : 'cycles-superieurs');
/** Une session de l'année 2026-2027, avec la langue annoncée. 3 = automne, 1 = printemps. */
const offre = (saison: 1 | 3, langues: readonly string[]): Offre => ({ session: saison === 3 ? '2026-3' : '2027-1', sections: 1, sectionsEnAnglais: langues.length ? Number(langues.includes('en')) : null });
/** Là où la fiche ne nomme pas de département, le premier programme qui offre le cours sert à le classer. */
const premier = (t: string | null | undefined): string | null => enLigne(t ?? '') || null;
const locale = (langues: readonly string[], sinon: Langue): Langue => (langues.includes('en') || !langues.length ? 'en' : ((langues[0] as Langue) ?? sinon));

// ---------------------------------------------------------------- Lausanne
const EPFL = 'ecole-polytechnique-federale-epf-lausanne-ch';
const ETIQUETTES_EPFL = etiquettes({
  description: 'Summary|Content|Keywords|Résumé|Contenu|Mots-clés',
  prealables: 'Learning Prerequisites|Required courses|Recommended courses|Important concepts to start the course|Compétences requises|Cours prérequis obligatoires|Cours prérequis indicatifs|Concepts importants à maîtriser',
  objectifs: 'Learning Outcomes|Acquis de formation',
  competences: 'Transversal skills|Compétences transversales',
  methode: "Teaching methods|Expected student activities|Méthode d'enseignement|Travail attendu",
  evaluation: "Assessment methods|Méthode d'évaluation",
  manuels: 'Bibliography|Bibliographie|Ressources en bibliothèque|References suggested by the library',
  noms: 'Teacher(s)|Enseignant(s)',
  rien: 'Supervision|Encadrement|Resources|Ressources|Notes/Handbook|Polycopiés|Websites|Sites web|Moodle Link|Liens Moodle|Videos|Vidéos|Virtual desktop infrastructure (VDI)|Informatique virtuelle (VDI)|Prerequisite for|Préparation pour|In the programs|Dans les plans d\'études|Show more|Reference week|Semaine de référence|Language|Langue',
});
export function lireEpfl(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).flatMap((c) => {
    const titre = un(c.html, /<h1[^>]*>([^<]+)/);
    const entete = /<p>\s*([A-Z][A-Z\d()., -]{2,20}?)\s*\/\s*<strong>\s*([\d.]+)?/.exec(c.html);
    if (!titre || !entete) return [];
    const texte = enTexte(c.html);
    const langues = languesDe(un(texte, /(?:Language|Langue):\s*([^\n]+)/));
    const bac = /Bachelor semester|\bBA\d|Propedeutic/i.test(texte);
    const maitrise = /Master semester|\bMA\d|Doctoral|edoc/i.test(texte);
    const heures = (n: string): number => Math.max(0, ...[...texte.matchAll(new RegExp(`${n}: (\\d+) Hour\\(s\\) per week`, 'g'))].map((m) => Number(m[1])));
    const offres = [/Semester: (?:Fall|Autumn)/.test(texte) && offre(3, langues), /Semester: Spring/.test(texte) && offre(1, langues)].filter((o) => o !== false);
    const parts = rubriques(lignesDe(entre(c.html, /<div class="course-summary/, /<div class="study-plans/)), ETIQUETTES_EPFL);
    return [ficheDeCours({ universite: EPFL, code: entete[1]!.trim(), titreEn: enLigne(titre), departement: premier(un(c.html, /<div class="study-plans[\s\S]*?<button[^>]*>([^<]+)<br/)), credits: nombre(entete[2]), niveau: niveauDe(bac, maitrise), langues, offres, heuresCours: heures('Courses') + heures('Exercises') || null, heuresLabo: heures('Project') + heures('Lab') + heures('TP') || null }, parts, c, locale(langues, 'fr'))];
  }));
}
export const professeursEpfl = (copies: Copies): string[] => pages(copies).flatMap((c) => [...c.html.matchAll(/people\.epfl\.ch\/[^>]*>([^<]+)/g)].flatMap((m) => nomsDe(m[1])));

// ---------------------------------------------------------------- Prague
const CVUT = 'ceske-vysoke-uceni-technicke-v-praze-cz';
const FACULTES_CVUT = ['Faculty of Civil Engineering', 'Faculty of Mechanical Engineering', 'Faculty of Electrical Engineering', 'Faculty of Nuclear Sciences and Physical Engineering', 'Faculty of Architecture', 'Faculty of Transportation Sciences', 'Faculty of Biomedical Engineering', 'Faculty of Information Technology'];
const ETIQUETTES_CVUT = etiquettes({
  description: 'Synopsis', prealables: 'Requirements', horaire: 'Syllabus of lectures', methode: 'Syllabus of tutorials', objectifs: 'Study Objective|Study Objectives', manuels: 'Study materials', noms: 'Course guarantor|Lecturer|Tutor',
  rien: 'Supervisor|Note|Further information|Time-table for winter semester 2026/2027|Time-table for summer semester 2026/2027|The course is a part of the following study plans',
});
/** « 2P+1C+1L » : cours, travaux dirigés (C) ou séminaire (S), laboratoire, par semaine. « 14KP » est un total de cours à temps partiel. */
export function chargeCvut(t: string): { heuresCours: number | null; heuresLabo: number | null } {
  const n = (motif: RegExp): number => [...t.matchAll(motif)].reduce((s, m) => s + Number(m[1]!.replace(',', '.')), 0);
  return { heuresCours: n(/(\d+(?:[.,]\d+)?)[PCS](?![A-Z])/g) || null, heuresLabo: n(/(\d+(?:[.,]\d+)?)L(?![A-Z])/g) || null };
}
/** Le code dit le cycle aux facultés d'électrotechnique (B1M, BE5B) et d'informatique (BIE, NIE) ; ailleurs il n'est pas publié. */
export const niveauCvut = (code: string): Niveau => {
  const m = /^(?:B[A-Z]?\d([BM])\d|([BN])I[EK]?[-.]|[BM]I[EK]?-)/.exec(code);
  return m ? (m[1] === 'M' || m[2] === 'N' || code.startsWith('MI') ? 'cycles-superieurs' : 'premier-cycle') : 'mixte';
};
/** Quelques fiches montrent leur liste de livres telle qu'elle est rangée : « <kniha><autor>…</autor><nazev>…</nazev></kniha> ». */
export const livresCvut = (t: string): string =>
  signesRestes(t).replace(/<kniha>([\s\S]*?)<\/kniha>/g, (_, l: string) => `- ${['autor', 'nazev', 'vydavatelstvi', 'rok'].map((k) => new RegExp(`<${k}>([\\s\\S]*?)</${k}>`).exec(l)?.[1]?.trim()).filter(Boolean).join(', ')}`).replace(/<\/?literatura>/g, '').trim();
export function lireCvut(copies: Copies): Cours[] {
  const cours: Cours[] = [];
  for (const { corps, cle, consulteLe } of copies.toutes('liste/')) {
    const faculte = FACULTES_CVUT[Number(/f(\d)-/.exec(cle)![1]) - 1]!;
    for (const { cellules, lien } of lignesCvut(corps.toString('utf8'))) {
      const [code, titre, , departement, langue, , credits, charge, semestre] = cellules.map(enLigne);
      if (!code || !titre) continue;
      const langues = languesDe(langue);
      const fiche = copies.lire(`page/${lien}`);
      const html = fiche?.corps.toString('utf8') ?? '';
      const parts: Map<Champ, string> = fiche ? rubriques(lignesDe(entre(html, /Course guarantor/)), ETIQUETTES_CVUT) : new Map<Champ, string>();
      if (parts.has('manuels')) parts.set('manuels', livresCvut(parts.get('manuels')!));
      const offres = langues.length ? [/Z/.test(semestre ?? '') && offre(3, langues), /L/.test(semestre ?? '') && offre(1, langues)].filter((o) => o !== false) : [];
      cours.push(ficheDeCours({ universite: CVUT, code, titreEn: titre, faculte, departement: departement || null, credits: nombre(credits), niveau: niveauCvut(code), langues, offres, ...chargeCvut(charge ?? '') }, parts, { url: lien, consulteLe: fiche?.consulteLe ?? consulteLe }));
    }
  }
  return sansDoublon(cours);
}
export const professeursCvut = (copies: Copies): string[] =>
  [...new Set([...copies.toutes('liste/').flatMap((c) => lignesCvut(c.corps.toString('utf8')).flatMap((l) => nomsDe(enTexte(l.cellules[2]!)))), ...pages(copies).flatMap((c) => nomsDe(rubriques(lignesDe(entre(c.html, /Course guarantor/, /Synopsis/)), ETIQUETTES_CVUT).get('noms')))])];

// ---------------------------------------------------------------- Chalmers
const CHALMERS = 'chalmers-tekniska-hogskola-se';
const ETIQUETTES_CHALMERS = etiquettes({
  objectifs: 'Aim|Learning outcomes (after completion of the course the student should be able to)', description: 'Content', prealables: 'Eligibility|Specific entry requirements|Course specific prerequisites', methode: 'Organisation', manuels: 'Literature', evaluation: 'Examination including compulsory elements', noms: 'Examiner',
  rien: 'The course syllabus contains changes|Course round 1|Course round 2|Course round 3|Credit distribution|In programmes|Content on this page',
});
export function lireChalmers(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).flatMap((c) => {
    const lignes = lignesDe(entre(c.html, /Swedish name/));
    const texte = lignes.join('\n');
    const apres = (nom: string): string | null => un(texte, new RegExp(`^(?:- )?${nom}:?\\s*\\n?([^\\n]+)`, 'm'));
    const code = apres('Code');
    if (!code) return [];
    const langues = [...new Set([...texte.matchAll(/^(?:- )?Teaching language\s*\n?([^\n]+)/gm)].flatMap((m) => languesDe(m[1])))];
    const cycle = apres('Education cycle') ?? '';
    const ouvert = /^(?:- )?Open for exchange students:?\s*Yes/m.test(texte);
    const parts = rubriques(lignes, ETIQUETTES_CHALMERS);
    return [ficheDeCours({ universite: CHALMERS, code, titreEn: enLigne(un(c.html, /<h1[^>]*>([\s\S]*?)<\/h1>/) ?? '').replace(/^Course syllabus for\s+/i, '') || null, titreOriginal: apres('Swedish name'), departement: apres('Department'), credits: nombre(apres('Credits')), niveau: niveauDe(/First/.test(cycle), /Second|Third/.test(cycle)), langues, ...(/Open for exchange students/.test(texte) && { ouvertEchange: ouvert }) }, parts, c)];
  }));
}
/** Chaque personne a sa carte ; son département y est écrit à côté, et ce n'est pas un nom. */
export const professeursChalmers = (copies: Copies): string[] => pages(copies).flatMap((c) => [...c.html.matchAll(/data-variant="person"[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>/g)].flatMap((m) => nomsDe(enLigne(m[1]!))));

// ---------------------------------------------------------------- Lund (LTH)
const LUND = 'lunds-universitet-se';
const ETIQUETTES_LTH = etiquettes({ objectifs: 'Aim|Learning outcomes', description: 'Contents', evaluation: 'Examination details', prealables: 'Admission', manuels: 'Reading list', noms: 'Course coordinator|Examinator|Teacher', rien: 'Contact|Modules|Parts|Contact and other information|Further information|Course homepage|General Information|Valid for|Faculty|Decided by|Effective' });
interface LigneLth { courseCode: string; name_sv: string; name_en: string; credits: string; cycle: string; language_en: string | null; department_en: string | null; suitableForeignStudents: boolean | null; timePlans?: { startSpNr: number }[] }
export function lireLund(copies: Copies): Cours[] {
  const fiches = new Map(pages(copies).map((c) => [/([A-Z\d]+)\.html$/.exec(c.url)?.[1] ?? '', c]));
  const cours: Cours[] = [];
  for (const { corps, cle, consulteLe } of copies.toutes('liste/')) {
    if (!cle.includes('courses?')) continue;
    for (const l of JSON.parse(corps.toString('utf8')) as LigneLth[]) {
      const fiche = fiches.get(l.courseCode);
      const langues = /English/.test(l.language_en ?? '') ? ['en'] : languesDe(l.language_en);
      const saisons = new Set((l.timePlans ?? []).map((t) => (t.startSpNr <= 2 ? 3 : 1) as 1 | 3));
      const parts: Map<Champ, string> = fiche ? rubriques(lignesDe(fiche.html), ETIQUETTES_LTH) : new Map<Champ, string>();
      if (l.language_en) parts.set('notes', l.language_en);
      cours.push(ficheDeCours({ universite: LUND, code: l.courseCode, titreEn: l.name_en || null, titreOriginal: l.name_sv || null, faculte: 'Faculty of Engineering LTH', departement: l.department_en, credits: nombre(l.credits), niveau: niveauDe(/^G/.test(l.cycle), /^A/.test(l.cycle)), langues, offres: [...saisons].map((s) => offre(s, langues)), ...(l.suitableForeignStudents !== null && { ouvertEchange: l.suitableForeignStudents }) }, parts, { url: fiche?.url ?? cle.slice(6), consulteLe: fiche?.consulteLe ?? consulteLe }));
    }
  }
  return sansDoublon(cours);
}
export const professeursLund = (copies: Copies): string[] => pages(copies).flatMap((c) => [...enTexte(c.html).matchAll(/(?:coordinator|Examinator|Examiner|Teacher)s?:\s*([^,\n]+)/g)].flatMap((m) => nomsDe(m[1])));

// ---------------------------------------------------------------- Liège
const LIEGE = 'universite-de-liege-be';
const ETIQUETTES_LIEGE = etiquettes({
  description: 'Learning unit contents', objectifs: 'Learning outcomes of the learning unit', prealables: 'Prerequisite knowledge and skills|Units courses prerequisite and corequisite', methode: 'Planned learning activities and teaching methods|Mode of delivery (face to face, distance learning, hybrid learning)|Mode of delivery (face to face, distance-learning, hybrid learning)',
  manuels: 'Recommended or required readings|Course materials and recommended or required readings', evaluation: 'Assessment methods and criteria|Exam(s) in session|Written work / report|Continuous assessment', noms: 'Lecturer|Coordinator|Contacts',
  rien: 'Duration|Number of credits|Language(s)|Language(s) of instruction|Organisation and examination|Schedule|Pre-co requisite|Work placement(s)|Organizational remarks|Organisational remarks and main changes to the course|Association of one or more MOOCs|Items online|Back to top',
});
export function lireLiege(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).flatMap((c) => {
    const lignes = lignesDe(c.html);
    const i = lignes.findIndex((l) => /^2026-2027 \/ /.test(l));
    if (i < 0) return [];
    const code = lignes[i]!.split('/')[1]!.trim();
    const corps = lignes.slice(i + 2);
    const texte = corps.join('\n');
    const credits = new Set([...texte.matchAll(/([\d.]+) cr[ée]dits?$/gm)].map((m) => Number(m[1])));
    const programmes = un(texte, /^Number of credits\n([\s\S]*?)\n(?:Lecturer|Coordinator)$/m) ?? '';
    const langues = languesDe(un(texte, /^Language\(s\) of instruction\n([^\n]+)/m));
    const charge = un(texte, /^Duration\n([^\n]+)/m) ?? '';
    const heures = (m: RegExp): number => [...charge.matchAll(m)].reduce((s, x) => s + Number(x[1]), 0);
    const saison = un(texte, /^Organisation and examination\n([^\n]+)/m) ?? '';
    const offres = langues.length ? [/first semester|full year|all year/i.test(saison) && offre(3, langues), /second semester|full year|all year/i.test(saison) && offre(1, langues)].filter((o) => o !== false) : [];
    // « 60h Th » est le total du semestre de quatorze semaines : il reste dans les notes, sans être divisé.
    const parts = rubriques(corps, ETIQUETTES_LIEGE);
    if (heures(/(\d+)h/g)) parts.set('notes', `Duration: ${charge}`);
    return [ficheDeCours({ universite: LIEGE, code, titreEn: lignes[i + 1] ?? null, departement: premier(programmes.split('\n')[0]?.replace(/\s*[\d.]+ cr[ée]dits?$/, '')), credits: credits.size === 1 ? [...credits][0]! : null, niveau: niveauDe(/Bachelor/i.test(programmes), /Master/i.test(programmes)), langues, offres }, parts, c, locale(langues, 'fr'))];
  }));
}
/** « Matière : Ada Exemple, Jean Modèle », une matière par ligne ; la plupart des personnes ont en plus un lien vers l'annuaire. */
export const nomsLiege = (html: string): string[] =>
  sansPhrases([
    ...[...html.matchAll(/annuaire\.uliege\.be\/[^>]*>([\s\S]*?)<\/a>/g)].flatMap((m) => nomsDe(enLigne(m[1]!))),
    ...(un(html, /id="rubm_ens"[^>]*>[^<]*<\/h3>([\s\S]*?)<\/section>/) ?? '').split(/<br\s*\/?>/i).flatMap((l) => nomsDe(enLigne(l).replace(/^.*\s:(?:\s|$)/, ''))),
  ]);
export const professeursLiege = (copies: Copies): string[] => pages(copies).flatMap((c) => nomsLiege(c.html));

// ---------------------------------------------------------------- Trondheim
const NTNU = 'norges-teknisk-naturvitenskapelige-universitet-no';
const ETIQUETTES_NTNU = etiquettes({
  description: 'Course content', objectifs: 'Learning outcome', methode: 'Learning methods and activities|Compulsory assignments', evaluation: 'Further on evaluation', prealables: 'Recommended previous knowledge|Required previous knowledge|Specific conditions', manuels: 'Course materials', noms: 'Contact information|Course coordinator|Lecturers|Lecturer(s)',
  rien: 'Credit reductions|Subject areas|Examination|Version|Syllabus|Department with academic responsibility|About|About the course|Timetable|Examination arrangement|Phone|Grading rule|Semester',
});
export function lireNtnu(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).flatMap((c) => {
    const tete = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(c.html);
    const lignes = lignesDe(entre(c.html, /course-details-portlet/));
    const texte = lignes.join('\n');
    const code = decodeURIComponent(/\/courses\/([^/?]+)$/.exec(c.url)?.[1] ?? '');
    const titre = un(texte, new RegExp(`^${code}\\s+(.+)$`, 'm')) ?? (tete ? enLigne(tete[1]!).replace(/^Course - /, '').replace(/ - [A-ZÆØÅ\d-]+$/, '') : null);
    if (!code || !titre) return [];
    const langues = languesDe(un(texte, /^Language of instruction:? ?([^\n]+)/m));
    const niveau = un(texte, /^Level:? ?([^\n]+)/m) ?? '';
    const debut = un(texte, /^Course start:? ?([^\n]+)/m) ?? '';
    const offres = langues.length ? [/Autumn/i.test(debut) && offre(3, langues), /Spring/i.test(debut) && offre(1, langues)].filter((o) => o !== false) : [];
    return [ficheDeCours({ universite: NTNU, code, titreEn: titre, departement: un(texte, /^Department with academic responsibility\n([^\n]+)/m), credits: nombre(un(texte, /^Credits:? ?([^\n]+)/m)), niveau: niveauDe(/Foundation|Intermediate|Introductory|Third-year/i.test(niveau), /Second degree|Doctoral|Further|Master/i.test(niveau)), langues, offres }, rubriques(lignes, ETIQUETTES_NTNU), c, locale(langues, 'no'))];
  }));
}
export const professeursNtnu = (copies: Copies): string[] => pages(copies).flatMap((c) => [...c.html.matchAll(/ntnu\.(?:edu|no)\/(?:employees|ansatte)\/[^>]*>([^<]+)/g)].flatMap((m) => nomsDe(enLigne(m[1]!))));

// ---------------------------------------------------------------- Munich
const TUM = 'technische-universitat-munchen-tum-de';
type Double = string | null;
type TextesTum = Partial<Record<`module_${'content' | 'outcome' | 'precondition' | 'literature' | 'methods' | 'exam'}${'' | '_en'}`, Double>>;
interface ModuleTum extends TextesTum {
  module_code: string; module_title: string; module_title_en: Double; module_credits: Double; module_responsible: { firstname: Double; lastname: Double } | null;
  module_levels: { title: string }[] | null; language_tags: string[] | null; module_cycle: { title_en: Double } | null; org: { org_name_en?: Double; org_name?: Double } | null;
}
export function lireTum(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).map((c) => {
    const m = JSON.parse(c.html) as ModuleTum;
    const langues = m.language_tags ?? [];
    const niveaux = (m.module_levels ?? []).map((n) => n.title).join(' ');
    const cycle = m.module_cycle?.title_en ?? '';
    const parts = new Map<Champ, string>();
    for (const [champ, cle] of [['description', 'content'], ['objectifs', 'outcome'], ['prealables', 'precondition'], ['methode', 'methods'], ['evaluation', 'exam'], ['manuels', 'literature']] as const) {
      // La version anglaise d'abord ; l'allemande seulement si elle est la seule.
      const t = enTexte(m[`module_${cle}_en`] ?? '') || enTexte(m[`module_${cle}`] ?? '');
      if (t) parts.set(champ, t);
    }
    const offres = langues.length ? [/winter|every semester/i.test(cycle) && offre(3, langues), /summer|every semester/i.test(cycle) && offre(1, langues)].filter((o) => o !== false) : [];
    return ficheDeCours({ universite: TUM, code: m.module_code, titreEn: enLigne(m.module_title_en ?? '') || null, titreOriginal: enLigne(m.module_title) || null, departement: (m.org?.org_name_en ?? m.org?.org_name)?.replace(/ *\([^)]*\b(?:Prof|Dr)\b[^)]*\)/, '') ?? null, credits: nombre(m.module_credits), niveau: niveauDe(/Bachelor/.test(niveaux), /Master|Dok|Prom/.test(niveaux)), langues, offres }, parts, c, locale(langues, 'de'));
  }));
}
export const professeursTum = (copies: Copies): string[] => pages(copies).flatMap((c) => {
  const r = (JSON.parse(c.html) as ModuleTum).module_responsible;
  return r?.firstname && r.lastname ? nomsDe(`${r.firstname} ${r.lastname}`) : [];
});

// ---------------------------------------------------------------- Stockholm (KTH)
const KTH = 'kungliga-tekniska-hogskolan-kth-se';
type SyllabusKth = Record<`course_${'goals' | 'content' | 'eligibility' | 'literature' | 'examination'}`, string | undefined>;
interface CoursKth { courseInfo: Record<string, unknown>; syllabusList: SyllabusKth[]; roundsBySemester: Record<string, Record<string, unknown>[]> }
export const donneesKth = (html: string): CoursKth | null => {
  const m = /__compressedData__DATA\s*=\s*"([^"]*)"/.exec(html);
  return m ? ((JSON.parse(decodeURIComponent(m[1]!)) as { courseData?: CoursKth }).courseData ?? null) : null;
};
export function lireKth(copies: Copies): Cours[] {
  const fiches = new Map(pages(copies).map((c) => [/kurs\/([^?]+)/.exec(c.url)?.[1] ?? '', c]));
  const cours: Cours[] = [];
  for (const { corps, cle, consulteLe } of copies.toutes('liste/')) {
    const liste = magasinKth<{ departmentName: string; departmentCourses: { kod: string; benamning: string; omfattning: string; utbildningstyp: string }[] }>(corps.toString('utf8'));
    for (const l of liste?.departmentCourses ?? []) {
      const fiche = fiches.get(l.kod);
      const d = fiche ? donneesKth(fiche.html) : null;
      const s = d?.syllabusList?.[0];
      const parts = new Map<Champ, string>();
      for (const [champ, t] of [['description', s?.course_content], ['objectifs', s?.course_goals], ['prealables', s?.course_eligibility], ['evaluation', s?.course_examination], ['manuels', s?.course_literature]] as const) if (t && enTexte(t)) parts.set(champ, enTexte(t));
      const rondes = Object.entries(d?.roundsBySemester ?? {}).flatMap(([semestre, r]) => r.map((x) => ({ semestre, langue: String(x['round_tutoring_language'] ?? x['tutoringLanguage'] ?? x['language'] ?? '') })));
      const langues = [...new Set(rondes.flatMap((r) => languesDe(r.langue)))];
      const offres = new Map<string, Offre>();
      for (const r of rondes) {
        const [, an, n] = /^(\d{4})([12])$/.exec(r.semestre) ?? [];
        if (!an) continue;
        const session = `${an}-${n === '1' ? 1 : 3}`;
        const o = offres.get(session) ?? { session, sections: 0, sectionsEnAnglais: 0 };
        o.sections++;
        o.sectionsEnAnglais = (o.sectionsEnAnglais ?? 0) + Number(languesDe(r.langue).includes('en'));
        offres.set(session, o);
      }
      cours.push(ficheDeCours({ universite: KTH, code: l.kod, titreEn: l.benamning || null, departement: liste!.departmentName || null, credits: nombre(l.omfattning), niveau: niveauDe(/First|Pre-/i.test(l.utbildningstyp), /Second|Third/i.test(l.utbildningstyp)), langues, offres: [...offres.values()] }, parts, { url: fiche?.url ?? cle.slice(6), consulteLe: fiche?.consulteLe ?? consulteLe }));
    }
  }
  return sansDoublon(cours);
}
export const professeursKth = (copies: Copies): string[] => pages(copies).flatMap((c) => [...decodeURIComponent(/__compressedData__DATA\s*=\s*"([^"]*)"/.exec(c.html)?.[1] ?? '').matchAll(/\/profile\/[^>]*>([^<]+)/g)].flatMap((m) => nomsDe(enLigne(m[1]!.replace(/\\n/g, ' ')))));

/** Un titre n'est anglais que s'il se lit comme tel : KTH ou Trondheim publient parfois le titre d'origine dans la page anglaise. */

// ---------------------------------------------------------------- Synapses : Polytechnique, ENSTA, Télécom Paris, Mines Albi
const ETIQUETTES_SYNAPSES = etiquettes({
  description: 'Descriptif|Mots clés|Mots-clés|Description|Keywords', objectifs: 'Objectifs pédagogiques|Acquis d\'apprentissage|Learning objectives', horaire: 'Programme détaillé|Detailed syllabus', prealables: 'Pré-requis|Prerequisites',
  competences: 'Compétences de rattachement (et justification)', methode: 'Méthodes pédagogiques|Pédagogie', evaluation: 'Modalités d\'évaluation|Format des notes', manuels: 'Support pédagogique multimédia|Bibliographie|Références',
  noms: "responsables|responsable|gestionnaires de scolarité|Equipe d'intervenants|Équipe d'intervenants|Correspondant|intervenants|Enseignants",
  rien: 'Informations générales|Acquisition de l\'UE|Acquisition|Descriptif & programme|Programme & méthode|effectifs minimal / maximal|Diplôme(s) concerné(s)|UE de rattachement|Parcours de rattachement|programmation|Domaine|Langues|Crédits ECTS|Séjour|Pour les étudiants du diplôme|Contact',
});
export const lireSynapses = (universite: string) => (copies: Copies): Cours[] =>
  sansDoublon(pages(copies).flatMap((c) => {
    const utile = entre(c.html, /<h1|<main/i);
    const texte = enTexte(utile);
    const m = /UE\s+([^|<]+?)\s*\|/.exec(un(c.html, /<title>([^<]*)/) ?? '');
    const titre = un(c.html, /<h1[^>]*>([\s\S]*?)<\/h1>/);
    if (!m || !titre) return [];
    const code = m[1]!;
    const langues = languesDe(un(texte, /Langues?\s*(?:du cours)?\s*:\s*([^\n]+)/));
    const ects = [...texte.matchAll(/(?:Crédits ECTS acquis|Crédits ECTS|crédits)\s*:?\s*([\d.]+)\s*(?:ECTS)?/gi)].map((x) => Number(x[1]));
    const diplomes = un(texte, /Diplôme\(s\) concerné\(s\)\n([\s\S]*?)(?:\nParcours de rattachement|\nUE de rattachement|\nPour les|\nFormat des notes|$)/) ?? '';
    const presence = nombre(un(texte, /([\d.]+) heures en présentiel/));
    const parts = rubriques(lignesDe(utile), ETIQUETTES_SYNAPSES);
    if (presence) parts.set('notes', `Volume horaire : ${presence} heures en présentiel`);
    // « Cours scientifiques - ECO_2F001_EP : Microeconomics » : le domaine, le code, le titre.
    const h1 = enLigne(titre);
    const place = h1.indexOf(code);
    const intitule = (place < 0 ? h1 : h1.slice(place + code.length)).replace(/^\s*[-:–]\s*/, '') || h1;
    const domaine = place > 0 ? h1.slice(0, place).replace(/^UE\s+|\s*[-:–]\s*$/g, '').trim() || null : null;
    // Un cours du cycle d'ingénieur compte comme un cours de bac et de maîtrise : l'école ne tranche pas.
    return [ficheDeCours({ universite, code, ...(titreEnAnglais(intitule, langues.includes('en')) ? { titreEn: intitule } : { titreEn: null, titreOriginal: intitule }), departement: domaine, credits: new Set(ects).size === 1 ? ects[0]! : null, niveau: niveauDe(/Bachelor/i.test(diplomes), /\bM[12]\b|Master|MSc|Mast[èe]re|Doctorat/i.test(diplomes)), langues }, parts, c, locale(langues, 'fr'))];
  }));
export const professeursSynapses = (copies: Copies): string[] => sansPhrases(pages(copies).flatMap((c) => nomsDe(rubriques(lignesDe(entre(c.html, /<h1|<main/i)), ETIQUETTES_SYNAPSES).get('noms')?.replace(/\n/g, ' , '))));

// ---------------------------------------------------------------- Turin
const TURIN = 'politecnico-di-torino-it';
/** La page donne chaque rubrique deux fois, en italien sous l'étiquette italienne puis en anglais sous l'anglaise ; l'anglais vient en second. */
const ETIQUETTES_TURIN = etiquettes({ description: 'Course description', objectifs: 'Expected Learning Outcomes', prealables: 'Pre-requirements', horaire: 'Course topics', methode: 'Course structure', manuels: 'Reading materials|Study materials', evaluation: 'Assessment and grading criteria', notes: 'Additional information', rien: 'Presentazione|Risultati attesi|Prerequisiti|Programma|Note|Organizzazione dell\'insegnamento|Bibliografia|Materiale di supporto allo studio|Criteri, regole e procedure per l\'esame|Sustainable development goals|Caricamento in corso...|Lecturers|Context' });
/** De deux versions d'un même texte, celle en anglais. */
export function versionAnglaise(t: string): string {
  const lignes = t.split('\n');
  const anglaises = lignes.filter((l) => langueEurope(l, 'en', ['en', 'it']) === 'en');
  return (anglaises.length ? anglaises : lignes).join('\n');
}
/** Le tableau « SSD, CFU, Activities » : une valeur par secteur, l'une sous l'autre dans la même case. Leur somme est le nombre de crédits. */
export function creditsTurin(html: string): number | null {
  const parModule = [...html.matchAll(/<th>CFU<\/th>[\s\S]*?<tbody>\s*(?:<tr[^>]*>)?\s*<td>[\s\S]*?<\/td>\s*<td>([\s\S]*?)<\/td>/g)]
    .map((m) => m[1]!.split(/<br\s*\/?>/).reduce((s, t) => s + (nombre(t.replace(',', '.')) ?? 0), 0));
  const [premierModule = 0] = parModule;
  // Un cours en deux modules répète en général son total à chaque module (12 et 12), mais donne parfois la part de chacun (5 et 5) : à dix heures par crédit, les heures tranchent.
  const heures = [...enTexte(html).replace(/\s+/g, ' ').matchAll(/Teaching Hours (.*?) Lecturers/g)].reduce((s, [, t]) => s + [...t!.replace(/Tutoraggio \d+/g, '').matchAll(/\d+/g)].reduce((n, x) => n + Number(x[0]), 0), 0);
  const repete = parModule.every((c) => c === premierModule) && heures < 15 * premierModule;
  return (repete ? premierModule : parModule.reduce((s, c) => s + c, 0)) || null;
}
export function lireTurin(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).flatMap((c) => {
    const texte = enTexte(entre(c.html, /<\/nav>|Caricamento in corso/));
    const i = texte.search(/\nA\.A\. \d{4}\/\d\d\n/);
    if (i < 0) return [];
    const [codes, titre] = texte.slice(0, i).trim().split('\n').reverse();
    const code = /p_cod_ins=([A-Z\d]+)/.exec(c.url)?.[1] ?? codes!.split(',')[0]!.trim();
    const langues = languesDe(un(texte, /\nCourse Language\n([^\n]+)/));
    const diplomes = un(texte, /\nDegree programme\(s\)\n([\s\S]*?)\nCourse structure\n/) ?? '';
    const parts = new Map([...rubriques(texte.slice(texte.indexOf('Presentazione')).split('\n'), ETIQUETTES_TURIN)].map(([k, t]) => [k, versionAnglaise(t)] as const));
    // Un ancien code ouvre la fiche du cours qui le remplace, dont les crédits diffèrent parfois.
    const credits = codes!.includes(code) ? creditsTurin(c.html) : null;
    return [ficheDeCours({ universite: TURIN, code, titreEn: titre ?? null, departement: premier(/\bin ([^\n]+)/.exec(diplomes)?.[1]), credits, niveau: niveauDe(/1st degree|Bachelor/i.test(diplomes), /Master of science|2nd|Master-level/i.test(diplomes)), langues }, parts, c, 'en')];
  }));
}
export const professeursTurin = (copies: Copies): string[] => pages(copies).flatMap((c) => [...enTexte(c.html).matchAll(/^([^\n]+?) (?:Professore|Ricercatore|Docente|Personale|Dottorand|Collaborazione|Assegnist)/gm)].flatMap((m) => {
  const mots = m[1]!.trim().split(' ');
  // « Exemple Ada Maria » : le nom d'abord.
  return mots.length >= 2 ? sansPhrases(nomsDe(`${mots.slice(1).join(' ')} ${mots[0]}`)) : [];
}));

// ---------------------------------------------------------------- Louvain-la-Neuve
const LOUVAIN = 'universite-catholique-de-louvain-be';
const ETIQUETTES_LOUVAIN = etiquettes({
  prealables: 'Prerequisites|Préalables', description: 'Content|Contenu|Main themes|Thèmes abordés', objectifs: "Learning outcomes|Acquis d'apprentissage|Aims|Objectifs", methode: "Teaching methods|Méthodes d'enseignement", evaluation: "Evaluation methods|Modes d'évaluation des acquis des étudiants", manuels: 'Bibliography|Bibliographie|Teaching materials|Support de cours', notes: 'Other information|Autres infos',
  noms: 'Teacher(s)|Enseignants', rien: 'Online resources|Ressources en ligne|Language|Langue d\'enseignement|Faculty or entity|Faculté ou entité en charge|Programmes / formations proposant cette unité d\'enseignement (UE)|Title of the programme|Intitulé du programme|> Schedule|> Horaire',
});
/** Les pages de programme disent, cours par cours, « Open to incoming exchange students » ou « Not open… ». */
export function ouvertureLouvain(copies: Copies): Map<string, boolean> {
  const dit = new Map<string, boolean>();
  for (const { corps } of copies.toutes('liste/')) {
    for (const bloc of corps.toString('utf8').split(/href="(?:\/|https:\/\/uclouvain\.be\/)?en-cours-2026-/).slice(1)) {
      const code = /^[a-z\d]+/i.exec(bloc)?.[0].toUpperCase();
      const m = /title=["'](Not open|Open) to incoming exchange students/.exec(bloc);
      if (!code || !m) continue;
      dit.set(code, (dit.get(code) ?? true) && m[1] === 'Open');
    }
  }
  return dit;
}
export function lireLouvain(copies: Copies): Cours[] {
  const ouverture = ouvertureLouvain(copies);
  return sansDoublon(pages(copies).flatMap((c) => {
    const lignes = lignesDe(c.html);
    const i = lignes.findIndex((l) => /^[a-z]+\d+[a-z]? +2026-2027\b/i.test(l));
    if (i < 1) return [];
    const [code] = lignes[i]!.split(' ');
    const texte = lignes.slice(i).join('\n');
    const langues = languesDe(un(texte, /\nLanguage\n([^\n]+)/)?.replace(/>.*/, ''));
    // Le tableau de la fin : « Master [120] in … / BBMC2M / 3 » par programme.
    const programmes = [...(un(texte, /\nTitle of the programme\n([\s\S]*)$/) ?? '').matchAll(/^([^\n]+)\n[A-Z\d]{3,10}\n(\d+(?:\.\d+)?)$/gm)];
    const credits = new Set(programmes.map((m) => Number(m[2])));
    const noms = programmes.map((m) => m[1]).join(' ');
    const quadri = un(texte, /\n(Q[12](?: (?:and|et|or|ou) Q[12])?)\n/) ?? '';
    const heures = un(texte, /\n(\d+(?:\.\d+)? h(?: \+ \d+(?:\.\d+)? h)*)\n/);
    const offres = [/Q1/.test(quadri) && offre(3, langues), /Q2/.test(quadri) && offre(1, langues)].filter((o) => o !== false);
    const fin = lignes.findIndex((l, n) => n > i && /^(?:Faculty or entity|Programmes \/ formations proposant)/.test(l));
    const parts = rubriques(lignes.slice(i + 1, fin < 0 ? undefined : fin), ETIQUETTES_LOUVAIN);
    const titre = lignes[i - 1]!;
    const ouvert = ouverture.get(code!.toUpperCase());
    if (heures) parts.set('notes', [`Duration: ${heures}`, parts.get('notes')].filter(Boolean).join('\n'));
    return [ficheDeCours({ universite: LOUVAIN, code: code!.toUpperCase(), departement: premier(programmes[0]?.[1] ?? un(texte, /Faculty or entity\n>?\s*([^\n]+)/)), ...(titreEnAnglais(titre, true) ? { titreEn: titre } : { titreEn: null, titreOriginal: titre }), credits: credits.size === 1 ? [...credits][0]! : null, niveau: niveauDe(/Bachelor|Minor|Bachelier|Mineure/i.test(noms), /Master|Certificat/i.test(noms)), langues, offres, ...(ouvert !== undefined && { ouvertEchange: ouvert }) }, parts, c, locale(langues, 'fr'))];
  }));
}
export const professeursLouvain = (copies: Copies): string[] => pages(copies).flatMap((c) => nomsDe(un(enTexte(c.html), /\nTeacher\(s\)\n([\s\S]*?)\nLanguage\n/)?.replace(/\((?:coordinator|compensates[^)]*)\)/g, ' ').replace(/[;\n]/g, ' , ')));

// ---------------------------------------------------------------- Linz
const LINZ = 'johannes-kepler-universitat-linz-at';
/** Les matières et les modules regroupent des cours : seuls les cours eux-mêmes sont gardés. */
const REGROUPE = /^(?:Subject|Module|Fach|Modul|Bachelor|Master|Diplom|Study|Studium|Curriculum|Studienfach)/;
const ETIQUETTES_LINZ = etiquettes({ description: 'Subject|Contents|Lehrinhalte', objectifs: 'Learning Outcomes|Objectives|Skills|Knowledge|Competences|Ziele', prealables: 'Pre-requisites|Recommended prerequisites|Anmeldevoraussetzungen', evaluation: 'Criteria for evaluation|Beurteilungskriterien', methode: 'Methods|Lehrmethoden', manuels: 'Study material|Literatur', notes: 'Further information|Hinweise', rien: 'Detailed information|Corresponding lecture|Language of instruction|Changing subject?|On-site course|Maximum number of participants|Assignment procedure|Original study plan|Subordinated subjects, modules and lectures|Version v1.1.7|Earlier variants' });
export function lireLinz(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).flatMap((c) => {
    const lignes = lignesDe(c.html);
    const i = lignes.findIndex((l) => /^Inhalt \[ \S+ \] /.test(l));
    if (i < 0 || /\(discontinued\)/.test(lignes.slice(0, i).join(' '))) return [];
    const [, code, titre] = /^Inhalt \[ (\S+) \] (.+)$/.exec(lignes[i]!)!;
    if (REGROUPE.test(titre!)) return [];
    // « (*) » marque un texte sans version anglaise.
    const texte = lignes.slice(i).join('\n');
    // « 3 ECTS B3 - Bachelor's programme 3. year Computer Science … 2 hpw Johannes Kepler University Linz »
    const ligne = un(texte, /^([\d.,]+ ECTS .+)$/m) ?? '';
    const langues = languesDe(un(texte, /^Language ((?:English|German|French|Spanish|Italian)[^\n]*)/m));
    const [, type, nom] = /^([A-ZÄÖÜ]{1,3}) (.+)$/.exec(titre!) ?? [null, null, titre!];
    const debut = lignes.findIndex((l, n) => n > i && /^(?:Detailed information|Original study plan)/.test(l));
    const parts = rubriques(lignes.slice(debut < 0 ? i : debut).map((l) => (/^Language [A-Z]/.test(l) ? 'Language of instruction' : l).replace(/^\(\*\)$/, '').replace(/ ?\(\*\) /, ' ').replace(/^(Learning Outcomes) Competences .*/, '$1').replace(/^(Skills|Knowledge|Competences) (?:Skills|Knowledge|Competences) .*/, '$1')).flatMap((l) => {
      const m = /^(Criteria for evaluation|Methods|Study material|Pre-requisites|Recommended prerequisites|Objectives|Subject|Contents|Further information|Corresponding lecture|Original study plan|Language of instruction|Changing subject\?|On-site course|Maximum number of participants|Assignment procedure|Earlier variants|Expected prior knowledge) (.+)$/.exec(l);
      return m ? [m[1]!, m[2]!] : [l];
    }), ETIQUETTES_LINZ);
    return [ficheDeCours({ universite: LINZ, code: code!, titreEn: nom!, type, departement: premier(lignes.slice(lignes.indexOf('Positionsanzeige') + 1, i)[0]?.replace(/^-\s*/, '')), credits: nombre(/^[\d.,]+/.exec(ligne)?.[0].replace(',', '.')), heuresCours: nombre(un(ligne, /([\d.,]+) hpw/)?.replace(',', '.')), niveau: niveauDe(/Bachelor|\bB[123]\b/.test(ligne), /Master|\bM[12]\b|Doc/.test(ligne)), langues }, parts, c, locale(langues, 'de'))];
  }));
}
/** La case avant « 2 hpw » : « Univ.-Prof. Mag. Ada Maria Exemple ». Un texte écrit aussi bien « Ada Exemple » que « Maria Exemple ». */
export function nomsLinz(html: string): string[] {
  const cases = [...html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => enLigne(m[1]!));
  return cases.flatMap((t, i) => {
    if (!/^[\d.,]+ hpw$/.test(t) || !i) return [];
    const mots = cases[i - 1]!.replace(/\bN\.? ?N\b\.?/g, ' ').split(/\s+/).filter((m) => /^\p{L}/u.test(m) && !/\p{Ll}\.|^(?:Univ|Ass|O\.Univ|A\.Univ|LL\.M|MBA|MA|BA|MSc|BSc|DI|Dr|in$|Prof|Institut|f[üu]r$)/u.test(m));
    return [mots, mots.slice(-2), [mots[0], mots.at(-1)]].flatMap((l) => nomsDe(l.join(' ')));
  });
}
export const professeursLinz = (copies: Copies): string[] => [...new Set(pages(copies).flatMap((c) => nomsLinz(c.html)))];

// ---------------------------------------------------------------- Luleå
const LULEA = 'lulea-tekniska-universitet-se';
const PLAN_LULEA = 'https://www.ltu.se/appresource/4.7db5fec418c808c2ff6492c/12.da5e5f018bfadade6a4d24c/course/syllabus';
interface OccasionLulea { language?: string; semester?: string; period?: string }
function pageLulea(html: string): { code: string; credits: number | null; niveau: string; occasions: OccasionLulea[] } | null {
  const tous = etats(html);
  const cours = tous.find((e) => e['type'] === 'course') as { id: string; level?: string; credits?: string } | undefined;
  if (!cours) return null;
  const occasions = tous.flatMap((e) => Object.values((e['opportunityItems'] ?? {}) as Record<string, OccasionLulea[]>).flatMap((l) => (Array.isArray(l) ? l : [])));
  return { code: cours.id, credits: nombre(/[\d,.]+/.exec(cours.credits ?? '')?.[0]?.replace(',', '.')), niveau: cours.level ?? '', occasions };
}
const saisonLulea = (o: OccasionLulea): { an: string; automne: boolean } | null => {
  const m = /^(Autumn|Spring) (\d{4})/.exec(o.semester ?? '');
  return m ? { an: m[2]!, automne: m[1] === 'Autumn' } : null;
};
/** Le plan vient du service que la page « syllabus » appelle elle-même, pour l'occasion la plus récente. */
export async function telechargerLulea(): Promise<void> {
  const demandes: [string, string][] = [];
  const copies = ouvrirCopies(LULEA);
  for (const c of pages(copies)) {
    const p = pageLulea(c.html);
    const o = p?.occasions.map((x) => ({ x, s: saisonLulea(x) })).filter((y) => y.s).sort((a, b) => b.s!.an.localeCompare(a.s!.an))[0];
    if (p && o) demandes.push([p.code, `${PLAN_LULEA}?id=${p.code}&semester=${o.s!.automne ? 'HT' : 'VT'}%20${o.s!.an}&period=${/Period (\d)/.exec(o.x.period ?? '')?.[1] ?? '1'}&svAjaxReqParam=ajax`]);
  }
  const visite = ouvrirVisite(copies, { delaiMs: 1000 });
  await avancer('Luleå plans', demandes, async ([code, url]) => {
    await visite.demander(`plan/${code}`, (f) => f.get(url), (t) => /^\s*\{[\s\S]*\}\s*$/.test(t));
  });
  copies.fermer();
}
export function lireLulea(copies: Copies): Cours[] {
  return sansDoublon(pages(copies).flatMap((c) => {
    const p = pageLulea(c.html);
    const titre = enLigne(un(c.html, /<h1[^>]*>([\s\S]*?)<\/h1>/) ?? '');
    if (!p || !titre) return [];
    const plan = copies.lire(`plan/${p.code}`);
    const d = plan ? ((JSON.parse(plan.corps.toString('utf8')) as { data?: Record<string, { content?: string | null } | string | null> }).data ?? {}) : {};
    const bloc = (k: string) => { const x = d[k]; return typeof x === 'string' ? x : x?.content; };
    const nom = (k: string) => enLigne(bloc(k) ?? '') || null;
    const parts = new Map<Champ, string>();
    for (const [champ, cles] of [['description', ['courseContent']], ['objectifs', ['coruseAim', 'courseAim']], ['prealables', ['requirements']], ['methode', ['realization', 'courseRealization']], ['evaluation', ['examination', 'courseExamination']], ['notes', ['remarks']]] as const) {
      const t = enTexte(cles.map(bloc).find(Boolean) ?? '').replace(/\\"/g, '"');
      if (t) parts.set(champ, t);
    }
    const annee = p.occasions.map((o) => ({ s: saisonLulea(o), l: languesDe(o.language) })).filter((o) => o.s && ((o.s.automne && o.s.an === '2026') || (!o.s.automne && o.s.an === '2027')));
    const langues = [...new Set((annee.length ? annee.flatMap((o) => o.l) : p.occasions.flatMap((o) => languesDe(o.language))))];
    const offres = ([3, 1] as const).flatMap((s) => { const les = annee.filter((o) => o.s!.automne === (s === 3)); return les.length ? [{ session: s === 3 ? '2026-3' : '2027-1', sections: les.length, sectionsEnAnglais: les.filter((o) => o.l.includes('en')).length }] : []; });
    return [ficheDeCours({ universite: LULEA, code: p.code, titreEn: titre, faculte: nom('courseProvider'), departement: nom('subject'), credits: p.credits, niveau: niveauDe(/first|bachelor|basic|undergraduate/i.test(p.niveau), /master|second|third/i.test(p.niveau)), langues, offres }, parts, c, 'en')];
  }));
}

// ---------------------------------------------------------------- Vilnius
const VILNIUS = 'vilnius-gediminas-technical-university-lt';
const ETIQUETTES_VILNIUS = etiquettes({ description: 'Annotation of Course', prealables: 'Prerequisites|Prerequisites of Course', objectifs: 'Aim of Course|Learning outcomes', evaluation: 'Assessment|Evaluation', manuels: 'Literature|References', rien: 'Distribution of course hours by study forms and ways|More|Course information|More Course information' });
/** Les listes officielles de l'échange, une par faculté et par saison ; la fiche du cours est dans la dernière colonne. */
export function lireVilnius(copies: Copies): Cours[] {
  const parCode = new Map<string, Cours>();
  for (const c of copies.toutes('page/')) {
    const html = c.corps.toString('utf8');
    const saison = /spring/i.test(c.cle) ? 1 : /autumn|fall/i.test(c.cle) ? 3 : null;
    const faculte = un(enTexte(html), /^((?:[A-Z][\p{L}]+ ){0,4}(?:Faculty of [^\n]{3,60}|Institute[^\n]{0,60}))$/mu);
    for (const tr of html.split(/<tr\b/i).slice(1)) {
      const cellules = tr.split(/<td\b[^>]*>/i).slice(1);
      if (cellules.length < 6) continue;
      const [departement, code, titre, niveau, credits] = cellules.map((x) => enLigne(x));
      if (!/^[A-Z]{3,6}\d{4,6}$/.test(code ?? '') || !titre) continue;
      const o = saison ? [offre(saison, ['en'])] : [];
      const deja = parCode.get(code!);
      if (deja) {
        for (const x of o) if (!deja.offres.some((y) => y.session === x.session)) deja.offres.push(x);
        continue;
      }
      parCode.set(code!, ficheDeCours({ universite: VILNIUS, code: code!, titreEn: titre, faculte, departement: departement || null, credits: nombre(credits), niveau: niveauDe(/bachelor|first|undergrad/i.test(niveau ?? ''), /master|second/i.test(niveau ?? '')), langues: ['en'], offres: o, ouvertEchange: true }, rubriques(lignesDe(cellules.slice(5).join(' ')), ETIQUETTES_VILNIUS), { url: c.url, consulteLe: c.consulteLe }));
    }
  }
  return [...parCode.values()];
}
