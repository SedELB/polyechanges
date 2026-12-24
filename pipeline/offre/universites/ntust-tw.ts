/** Taiwan Tech (NTUST) : la recherche publique de cours, département par département, en chinois puis en anglais. */
import { type Acces, type CoursOffre, coursOffert, type LecteurOffre, net, nombre } from '../lecteur.js';

const PAGE = 'https://querycourse.ntust.edu.tw/querycourse/';
const API = 'https://querycourse.ntust.edu.tw/QueryCourse/api/';
const FICHE = 'https://www.oia.ntust.edu.tw/var/file/60/1060/img/TaiwanTechExchangeInfoSheet2026-2027(updatedApril1,2026).pdf';
/** « 1151 » : 1er semestre de l'année 115, l'automne 2026 ; « 1152 » : le printemps 2027. */
const SEMESTRES: Record<string, string> = { '2026-3': '1151', '2027-1': '1152' };

/** Un groupe, tel que rendu par la recherche ; le nom du professeur n'est pas lu. */
export interface Groupe {
  CourseNo: string;
  CourseName: string;
  CreditPoint: string;
  CourseTimes: string;
  PracticalTimes: string;
  Contents: string | null;
}
type Langue = 'zh' | 'en';

const recherche = (semestre: string, departement: string, langue: Langue, bac = false) => ({
  Semester: semestre,
  CourseNo: departement,
  CourseName: '',
  CourseTeacher: '',
  Dimension: '',
  CourseNotes: '',
  CampusNotes: '',
  ForeignLanguage: 0,
  OnlyIntensive: 0,
  OnlyGeneral: 0,
  OnleyNTUST: 0,
  OnlyMaster: 0,
  OnlyUnderGraduate: Number(bac),
  OnlyNode: 0,
  Language: langue,
});

/**
 * « CS1003302 » : cours CS1003, groupe 302. `bac` : les groupes que rend le filtre officiel « Under Graduate Program ».
 * « 英語授課 » : donné en anglais.
 */
export function lireDepartement(chinois: readonly Groupe[], anglais: readonly Groupe[], bac: readonly Groupe[], departement: string, session: string): CoursOffre[] {
  const titres = new Map(anglais.map((g) => [g.CourseNo, net(g.CourseName ?? '')]));
  const auBac = new Set(bac.map((g) => g.CourseNo));
  return chinois.map((g) => {
    const id = /^([A-Z]{2}[0-9A-Z]{4})[0-9A-Z]{3}$/.exec(g.CourseNo)?.[1];
    if (!id) throw new Error(`Taiwan Tech : code inconnu (${g.CourseNo})`);
    // Un stage donne ses heures pour tout le semestre (« 480 »), pas par semaine.
    const heures: [number, number] = [nombre(g.CourseTimes) ?? 0, nombre(g.PracticalTimes) ?? 0];
    return coursOffert({
      id,
      titre: titres.get(g.CourseNo) || g.CourseName,
      titreOriginal: g.CourseName,
      departement,
      niveau: auBac.has(g.CourseNo) ? 'premier-cycle' : 'cycles-superieurs',
      credits: nombre(g.CreditPoint),
      heures: heures[1] > 40 ? [0, 0] : heures,
      sessions: [session],
      anglais: /英語授課/.test(g.Contents ?? ''),
    });
  });
}

async function collecter(acces: Acces): Promise<CoursOffre[]> {
  const departements = JSON.parse((await acces.lire(`${API}departments`)).texte) as { DeptNo: string; EngDepartment: string }[];
  const lus: CoursOffre[] = [];
  for (const [session, semestre] of Object.entries(SEMESTRES)) {
    for (const [code, nom] of new Map(departements.map((d) => [d.DeptNo, d.EngDepartment]))) {
      const lire = async (langue: Langue, bac = false): Promise<Groupe[]> =>
        JSON.parse((await acces.demander(`${API}courses`, recherche(semestre, code, langue, bac))).texte) as Groupe[];
      // La recherche rend aussi les codes qui contiennent ces lettres plus loin.
      const [chinois, anglais, bac] = [await lire('zh'), await lire('en'), await lire('zh', true)].map((l) => l.filter((g) => g.CourseNo.startsWith(code)));
      lus.push(...lireDepartement(chinois!, anglais!, bac!, nom, session));
    }
  }
  return lus;
}

/** Mémoires, stages, projets et études individuelles : pas des cours libres. */
const HORS_COURS = /\b(internships?|thesis|dissertation|independent stud(y|ies)|special projects?|project stud(y|ies)|practical training)\b/i;

const lecteur: LecteurOffre = {
  universite: 'ntust-tw',
  page: PAGE,
  sessions: Object.keys(SEMESTRES),
  regle: {
    texte: 'Bachelor: 9 credits. Students in the last year of bachelor’s level are allowed to take courses at the Master’s level. Master: 1 course. Students could take courses in different departments.',
    url: FICHE,
  },
  portee: 'La recherche publique de cours, tous départements, pour l’automne 2026 et le printemps 2027. Les groupes d’un même cours sont réunis.',
  manque: 'Les cours de maîtrise sont ouverts à la dernière année du bac seulement : le site les propose et les marque « Cycles supérieurs ». Les numéros 7000 et plus, au-delà de la maîtrise, ne sont pas proposés.',
  collecter,
  // La règle ouvre la maîtrise (5000 et 6000), pas les numéros plus élevés.
  ouvert: (c) => c.credits !== 0 && !/^..[7-9]/.test(c.id) && !HORS_COURS.test(c.titre),
};
export default lecteur;
