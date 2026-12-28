/** Nagoya University : les cours en anglais ouverts aux étudiants en échange (programme NUPACE), avec le détail lu dans le corpus. */
import { coursNupace, NUPACE } from '../../corpus/universites/nagoya.js';
import { type CoursDuCorpus, coursDuCorpus, enOffre } from '../corpus.js';
import type { CoursOffre, LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-1', '2026-3'];
/** La légende de la page : « <G>=Graduate Students Only ». */
export const RESERVE = 'Graduate Students Only';

/** Les cours de la liste officielle, avec le titre, les crédits et la session de leur plan. Un plan qui manque n'est pas inventé. */
export function reunirNupace(html: string, corpus: readonly CoursDuCorpus[]): CoursOffre[] {
  const parPlan = new Map(corpus.map((c) => [c.cle, c]));
  return coursNupace(html).flatMap(({ fichier, reserve, japonais }) => {
    const c = parPlan.get(fichier);
    if (!c) return [];
    // « [remote][G30]Fluid Mechanics » : ces étiquettes ne sont pas dans le titre du cours.
    const titre = c.titre.replace(/[[(【]\s*(?:G30|remote)\s*[\])】]/gi, ' ').trim() || c.titre;
    // Les plans écrivent le même programme de plusieurs façons ; la faculté n'a qu'un nom.
    return [enOffre(c, { titre, departement: c.faculte ?? c.departement, anglais: !japonais, ...(reserve && { type: RESERVE }) })];
  });
}

const lecteur: LecteurOffre = {
  universite: 'nagoya-jp',
  page: NUPACE,
  sessions: SESSIONS,
  regle: {
    texte: 'The courses below were offered to NUPACE students in the academic year 2026. Please note that it is a tentative list, and that not all courses can be expected to be offered in 2027. Graduate courses marked with <G> are restricted to graduate students',
    url: NUPACE,
  },
  langue: { texte: "Courses in the Student's Major (English-taught)", url: NUPACE },
  portee: 'La liste officielle des cours en anglais du programme d’échange NUPACE, toutes facultés, pour le printemps et l’automne 2026. Le titre, les crédits et la session viennent du plan de chaque cours.',
  manque: 'La liste de 2027 n’est pas encore publiée. Les cours donnés en japonais demandent le niveau N1 et ne sont pas dans la liste. Les heures par semaine ne sont pas publiées.',
  collecter: async (acces) => reunirNupace((await acces.lire(NUPACE)).texte, coursDuCorpus(acces, 'nagoya-jp', SESSIONS)),
  ouvert: (c) => c.type !== RESERVE && c.credits !== 0,
};
export default lecteur;
