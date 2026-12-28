/** Taiwan Tech (NTUST) : la recherche publique de cours et la fiche de chaque cours. Aucune connexion. */
import { complet, Contenus, niveauDe, offresDe, regrouper } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours } from '../modele.js';
import { motifsDesNoms, separerNoms } from '../nettoyage.js';
import { nombre, socle } from '../page.js';

const API = 'https://querycourse.ntust.edu.tw/QueryCourse/api';
/** « 1151 » : 1er semestre de l'année 115, l'automne 2026 ; du plus récent au plus ancien. */
export const SEMESTRES: Record<string, string> = { '1152': '2027-1', '1151': '2026-3', '1142': '2026-1', '1141': '2025-3' };

export interface Groupe {
  Semester: string;
  CourseNo: string;
  CourseName: string;
  CourseTeacher: string;
  CreditPoint: string;
  RequireOption: string;
  CourseTimes: string;
  PracticalTimes: string;
  Contents: string | null;
}

const recherche = (semestre: string, departement: string, langue: 'zh' | 'en', bac = false) => ({
  Semester: semestre, CourseNo: departement, CourseName: '', CourseTeacher: '', Dimension: '', CourseNotes: '', CampusNotes: '', ForeignLanguage: 0,
  OnlyIntensive: 0, OnlyGeneral: 0, OnleyNTUST: 0, OnlyMaster: 0, OnlyUnderGraduate: Number(bac), OnlyNode: 0, Language: langue,
});
export const codeDe = (g: Groupe): string => g.CourseNo.slice(0, 6);

export async function telechargerNtust(): Promise<void> {
  const copies = ouvrirCopies('ntust-tw');
  const visite = ouvrirVisite(copies, { delaiMs: 1200 });
  const json = (c: string): boolean => /^\s*\[/.test(c);
  const departements = JSON.parse((await visite.demander('departements', (f) => f.get(`${API}/departments`), json)).corps.toString('utf8')) as { DeptNo: string }[];
  const codes = [...new Set(departements.map((d) => d.DeptNo))];
  const cours = new Map<string, Groupe[]>();
  for (const s of Object.keys(SEMESTRES))
    await avancer(`Taiwan Tech ${s}`, codes, async (d) => {
      const lire = (nom: string, langue: 'zh' | 'en', bac = false): ReturnType<typeof visite.demander> => visite.demander(`liste/${nom}/${s}/${d}`, (f) => f.postJson(`${API}/courses`, recherche(s, d, langue, bac)), json);
      await lire('en', 'en');
      await lire('bac', 'zh', true);
      // La recherche rend aussi les codes qui contiennent ces lettres plus loin.
      const groupes = (JSON.parse((await lire('zh', 'zh')).corps.toString('utf8')) as Groupe[]).filter((g) => g.CourseNo.startsWith(d));
      for (const g of groupes) cours.set(`${codeDe(g)} ${g.CourseName}`, [...(cours.get(`${codeDe(g)} ${g.CourseName}`) ?? []), g]);
    });
  const rang = (g: Groupe[]): number => (/^(CS|EE|ET|MI)/.test(g[0]!.CourseNo) ? 0 : 1);
  await avancer('Taiwan Tech fiches', [...cours.values()].sort((a, b) => rang(a) - rang(b)), async (groupes) => {
    // La fiche du premier groupe qui décrit le cours.
    for (const g of groupes.slice(0, 3)) {
      const r = await visite.demander(`fiche/${g.Semester}/${g.CourseNo}`, (f) => f.get(`${API}/coursedetials?semester=${g.Semester}&course_no=${g.CourseNo}&language=en`), json);
      const [fiche] = JSON.parse(r.corps.toString('utf8')) as Record<string, string | null>[];
      if ((fiche?.['CourseContent'] ?? '').length + (fiche?.['CourseObject'] ?? '').length >= 60) return;
    }
  });
  copies.fermer();
}

const PAGE = 'https://querycourse.ntust.edu.tw/querycourse/#/';
const json = <T>(c: { corps: Buffer }): T => JSON.parse(c.corps.toString('utf8')) as T;

export function lireNtust(copies: Copies): Cours[] {
  const departements = new Map((json<{ DeptNo: string; EngDepartment: string; ChiDepartment?: string }[]>(copies.lire('departements')!)).map((d) => [d.DeptNo, d]));
  const groupes = (nom: string): Groupe[] => copies.toutes(`liste/${nom}/`).flatMap((c) => json<Groupe[]>(c).filter((g) => g.CourseNo.startsWith(c.cle.split('/')[3]!)));
  const cle = (g: Groupe): string => `${g.Semester} ${g.CourseNo}`;
  const anglais = new Map(groupes('en').map((g) => [cle(g), g]));
  const auBac = new Set(groupes('bac').map(cle));
  const listes = copies.toutes('liste/zh/').flatMap((c) => json<Groupe[]>(c).filter((g) => g.CourseNo.startsWith(c.cle.split('/')[3]!)).map((g) => ({ g, consulteLe: c.consulteLe })));
  const fiches = new Map(copies.toutes('fiche/').map((c) => [c.cle.slice(6).replace('/', ' '), c]));
  return [...regrouper(listes, ({ g }) => ({ code: codeDe(g), titre: g.CourseName, session: SEMESTRES[g.Semester]! }))].map(([cleCours, siens]) => {
    const { g, consulteLe } = siens[0]!;
    const departement = departements.get(g.CourseNo.slice(0, 2));
    const contenus = new Contenus(motifsDesNoms(siens.flatMap((x) => [x.g.CourseTeacher, anglais.get(cle(x.g))?.CourseTeacher ?? '']).flatMap(separerNoms)));
    for (const { g: x } of siens) {
      const copie = fiches.get(cle(x));
      const [f] = copie ? json<Record<string, string | null>[]>(copie) : [];
      if (!copie || !f) continue;
      const p = { session: SEMESTRES[x.Semester]!, source: PAGE, consulteLe: copie.consulteLe };
      contenus.nouveauPlan();
      contenus.texte('objectifs', f['CourseObject'], p);
      // Le contenu est souvent la liste des chapitres : il décrit le cours, et ses semaines quand elles sont écrites.
      const contenu = f['CourseContent'];
      if (/第\s*\d+\s*[週周]|\bweeks?\s*\d/i.test(contenu ?? '')) contenus.horaire(contenu, p);
      else contenus.texte('description', contenu, p);
      contenus.texte('manuels', f['CourseTextbook'], p);
      contenus.texte('manuels', f['CourseRefbook'], p);
      contenus.evaluationLibre(f['CourseGrading'], p);
      contenus.texte('prealables', f['PreCourse'], p);
      contenus.texte('competences', f['CoreAbility'], p);
      contenus.texte('notes', f['CourseNote'], p);
    }
    // Un stage donne ses heures pour tout le semestre (« 480 »), pas par semaine.
    const heures = [nombre(g.CourseTimes), nombre(g.PracticalTimes)].map((h) => (h !== null && h <= 40 ? h : null));
    return complet(
      socle({
        universite: 'ntust-tw', cle: cleCours, code: codeDe(g), titreOriginal: g.CourseName, titreEn: siens.map((x) => anglais.get(cle(x.g))?.CourseName?.trim()).find(Boolean) ?? null,
        departement: departement?.EngDepartment ?? null, departementOriginal: departement?.ChiDepartment ?? null, niveau: niveauDe(siens.map((x) => !auBac.has(cle(x.g)))),
        type: { R: 'Required', E: 'Elective' }[g.RequireOption] ?? null, credits: nombre(g.CreditPoint), heuresCours: heures[0]!, heuresLabo: heures[1]!,
        offres: offresDe(siens, (x) => ({ session: SEMESTRES[x.g.Semester]!, anglais: /英語授課/.test(x.g.Contents ?? '') })), source: PAGE, consulteLe,
      }),
      contenus,
    );
  });
}
export const professeursNtust = (copies: Copies): string[] => ['zh', 'en'].flatMap((l) => copies.toutes(`liste/${l}/`)).flatMap((c) => json<Groupe[]>(c).flatMap((g) => separerNoms(g.CourseTeacher ?? '')));
