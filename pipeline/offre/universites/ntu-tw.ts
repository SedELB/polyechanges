/** National Taiwan University : la recherche publique « NTU Online Course Information », tous les cours d'un semestre. */
import * as cheerio from 'cheerio';
import { type Acces, type CoursOffre, coursOffert, type LecteurOffre, net, nombre } from '../lecteur.js';

const PAGE = 'https://nol.ntu.edu.tw/nol/guest/index.php?lang=EN';
const RECHERCHE = 'https://nol.ntu.edu.tw/nol/coursesearch/search_result.php?lang=EN&cstype=1&csname=&alltime=yes&allproced=yes&page_cnt=150';
/** « 114-2 » : 2e semestre de l'année 114, le printemps 2026 ; « 115-1 » : l'automne 2026. */
const SEMESTRES: Record<string, string> = { '2026-1': '114-2', '2026-3': '115-1' };
/** Les colonnes lues ; celle du professeur ne l'est pas. */
const [DEPARTEMENT, CODE, TITRE, CREDITS, IDENTITE, REMARQUES] = [1, 2, 4, 6, 7, 15];

/** « DEPARTMENT OF PHYSICS » : « Department of Physics » ; « BACHELOR'S » garde son « s ». */
const enTitre = (t: string): string =>
  t
    .toLowerCase()
    .replace(/^(department of )+/, 'department of ')
    .replace(/(?<!['’"])\b[a-z]+/g, (mot, i: number) => (i > 0 && /^(of|and|in|for|the|on|with)$/.test(mot) ? mot : mot[0]!.toUpperCase() + mot.slice(1)))
    .replace(/\b(Mba|Emba|Gmba|Ntu)\b/g, (sigle) => sigle.toUpperCase());

export function lirePage(html: string, session: string): { total: number; lignes: number; cours: CoursOffre[] } {
  const $ = cheerio.load(html);
  const total = Number(/(\d+) courses found/.exec(net($('body').text()))?.[1] ?? Number.NaN);
  const lignes = $('tr').toArray().map((tr) => $(tr).children('td').toArray().map((td) => net($(td).text())))
    // La rangée des titres de colonnes, et celles de la mise en page, ne sont pas des cours.
    .filter((c) => c.length >= 17 && c[0] !== 'serial number');
  const cours = lignes.flatMap((c) => {
    // Sans numéro de 1000 à 8999, le règlement ne dit pas le cycle : activités étudiantes (« StuAct0005 »), « Undefined Curriculum Number ».
    if (!/(?<!\d)[1-8]\d{3}[A-Z]?$/.test(c[CODE]!)) return [];
    const cycle = cycleDe(c[CODE]!, c[IDENTITE]!);
    return [
      coursOffert({
        id: c[CODE] || c[IDENTITE]!,
        titre: c[TITRE]!,
        departement: /^Common\d/.test(c[CODE]!) ? 'Common Courses' : enTitre(c[DEPARTEMENT]!) || 'Common Courses',
        ...cycle,
        credits: nombre(c[CREDITS]),
        sessions: [session],
        anglais: /conducted in English/i.test(c[REMARQUES]!),
      }),
    ];
  });
  return { total, lignes: lignes.length, cours };
}

/**
 * Annexe II du règlement du choix de cours (aca.ntu.edu.tw, CourseSelectionRegulations.pdf) : 1000 à 6999 au bac (5000 : « upper
 * division undergraduate students »), 7000 et plus aux cycles supérieurs. « U » dans le numéro d'identité : ouvert aux deux.
 */
export function cycleDe(code: string, identite: string): Pick<CoursOffre, 'niveau' | 'deuxCycles'> {
  const milliers = Number(/(\d)\d{3}[A-Z]?$/.exec(code)?.[1]);
  if (!(milliers >= 1)) throw new Error(`NTU : numéro de cours inconnu (${code}, ${identite})`);
  return { niveau: milliers <= 6 ? 'premier-cycle' : 'cycles-superieurs', deuxCycles: milliers <= 6 && /\sU/.test(identite) };
}

async function collecter(acces: Acces): Promise<CoursOffre[]> {
  const lus: CoursOffre[] = [];
  for (const [session, semestre] of Object.entries(SEMESTRES)) {
    let total = 1;
    for (let debut = 0; debut < total; debut += 150) {
      const page = lirePage((await acces.lire(`${RECHERCHE}&current_sem=${semestre}&startrec=${debut}`)).texte, session);
      if (!(page.total > 0) || page.lignes === 0) throw new Error(`NTU ${semestre} : page vide à partir de ${debut}`);
      total = page.total;
      lus.push(...page.cours);
    }
  }
  return lus;
}

/** Unités que la règle ferme. Le nom d'un « Academic Program » se termine par « Program ». */
const FERMES = /dentistry|\b(GMBA|EMBA|EiMBA)\b|teacher education|teaching education|\bprograms?$|international college|d-school|political science and economics|general education|professional education/i;
/** Stages (« practicum »), mémoires et travaux individuels : pas des cours libres. */
const HORS_COURS = /\b(practicum|internships?|thesis|dissertation|independent stud(y|ies)|special (problems|studies)|practice teaching)\b/i;
const TP = /\b(laboratory|lab|experiments?|practice)\b/i;

const lecteur: LecteurOffre = {
  universite: 'ntu-tw',
  page: PAGE,
  sessions: Object.keys(SEMESTRES),
  regle: {
    texte:
      'exchange students cannot enroll in the Department of Dentistry. […] The following courses are not open to exchange/visiting students: - Practicum courses offered by all departments - Practice courses offered by the Department of Chemistry - All GMBA required/core courses - All EMBA and EIMBA courses - Courses offered by Center for Teaching Education and all Academic Programs […] International College, D-School, School of Political Science and Economics and Center for General Education are not open for the exchange students to apply.',
    url: 'https://isss.ntu.edu.tw/wp-content/uploads/2025/12/Fact-Sheet-2025-2026_1119.pdf',
  },
  portee: 'Toute la recherche publique de cours, tous départements, pour le printemps et l’automne 2026. Les groupes d’un même cours sont réunis.',
  manque: 'Le printemps 2027 n’est pas encore publié. Les titres chinois ne sont pas lus, ni les lignes sans numéro de cours reconnu (activités étudiantes, « Undefined Curriculum Number »). Un cours peut avoir une limite de places ou d’année, écrite dans sa colonne « Limits ».',
  collecter,
  ouvert: (c) => c.niveau === 'premier-cycle' && c.credits !== 0 && !FERMES.test(c.departement) && !HORS_COURS.test(c.titre) && !(c.departement === 'Department of Chemistry' && TP.test(c.titre)),
};
export default lecteur;
