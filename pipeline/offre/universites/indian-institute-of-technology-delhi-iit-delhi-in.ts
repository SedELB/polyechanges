/** IIT Delhi : « Curriculum Information », les cours de chaque unité (départements, centres, écoles). */
import * as cheerio from 'cheerio';
import { type CoursOffre, coursOffert, type LecteurOffre, net, nombre } from '../lecteur.js';

const PAGE = 'https://curriculum.iitd.ac.in/';
const REGLES = 'https://home.iitd.ac.in/uploads/General%20Information/CoS-02025-56__General-Rules__03-02-2026.pdf';
const ANNEE = '2025-2026';
/** Règles générales, tableau 2 : la troisième lettre du code dit la nature du cours. */
const NATURES: Record<string, string> = {
  D: 'Project based',
  L: 'Lecture',
  N: 'Non-graded',
  P: 'Practical',
  Q: 'Seminar',
  R: 'Professional Practices',
  S: 'Independent Study',
  T: 'Practical Training',
  V: 'Special Topics',
};
const HORS_COURS = new Set(['Project based', 'Non-graded', 'Professional Practices', 'Independent Study', 'Practical Training']);

/** Les unités du premier formulaire de l'accueil. */
export function lireUnites(html: string): { code: string; nom: string }[] {
  const $ = cheerio.load(html);
  const unites = $('select[name="au"] option').toArray().map((o) => ({ code: $(o).attr('value') ?? '', nom: net($(o).text()) })).filter((u) => u.code);
  if (unites.length === 0) throw new Error('IIT Delhi : liste des unités introuvable');
  return unites;
}

/** Une unité : « COL1000: Titre », puis « 3 credits (3-0-0) ». Le premier chiffre donne le cycle (règle 2.1) : 1 à 4 au bac. */
export function lireUnite(html: string, departement: string): CoursOffre[] {
  const $ = cheerio.load(html);
  return $('h4.ct').toArray().map((h) => {
    const m = /^([A-Z]{2}([A-Z])(\d)\d{3}):\s*(.+)$/.exec(net($(h).text()));
    const nature = NATURES[m?.[2] ?? ''];
    if (!m || !nature) throw new Error(`IIT Delhi, ${departement} : cours illisible (${net($(h).text())})`);
    const charge = /([\d.]+)\s*credits?\s*\(([\d.]+)-([\d.]+)-([\d.]+)\)/.exec(net($(h).nextUntil('h4.ct').filter('.csub').text()));
    return coursOffert({
      id: m[1]!,
      titre: m[4]!,
      departement,
      niveau: Number(m[3]) <= 4 ? 'premier-cycle' : 'cycles-superieurs',
      type: nature,
      credits: nombre(charge?.[1]),
      heures: [Number(charge?.[2] ?? 0), Number(charge?.[4] ?? 0)],
      sessions: [ANNEE],
      anglais: true,
    });
  });
}

const lecteur: LecteurOffre = {
  universite: 'indian-institute-of-technology-delhi-iit-delhi-in',
  page: PAGE,
  sessions: [ANNEE],
  regle: {
    texte:
      '1000 – 4000 level courses: Core and elective courses for UG programmes. These courses are not open to any PG student. […] 5000 and 6000 level courses are normally not open to UG students. […] 7000 - 8000 level courses : Core and elective courses for M.Tech., M.Des., M.B.A., M.P.P, M.S.(Research) and Ph.D. programmes.',
    url: REGLES,
  },
  langue: { texte: 'The medium of instruction in the Institute is English', url: REGLES },
  portee: 'Les cours de tous les départements, centres et écoles, dans le catalogue « 2025 onwards ». Le cycle et la nature d’un cours viennent des règles générales 2025-2026.',
  manque: 'Le catalogue ne dit pas à quel semestre un cours se donne, ni s’il se donne chaque année. La règle vaut pour tous les étudiants de bac ; aucune règle propre aux étudiants en échange n’a été trouvée.',
  collecter: async (acces) => {
    const lus: CoursOffre[] = [];
    for (const { code, nom } of lireUnites((await acces.lire(PAGE)).texte)) lus.push(...lireUnite((await acces.lire(`${PAGE}coursesbyau.php?au=${code}`)).texte, nom));
    return lus;
  },
  ouvert: (c) => c.niveau === 'premier-cycle' && c.credits !== 0 && !HORS_COURS.has(c.type ?? ''),
};
export default lecteur;
