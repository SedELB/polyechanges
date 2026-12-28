/** Tohoku University : les cours en anglais du programme d'échange de bac (JYPE), lus dans le corpus. */
import { coursDuCorpus, enOffre } from '../corpus.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-1', '2026-3'];
const PAGE = 'https://www.insc.tohoku.ac.jp/english/jype-course-information-2026-fall/';

const lecteur: LecteurOffre = {
  universite: 'tohoku-jp',
  page: PAGE,
  sessions: SESSIONS,
  regle: {
    texte: "JYPE students are not required to submit the 'Registration Form for Specialized/General Education Subjects' or approval emails from the instructors when selecting subjects from the following list.",
    url: PAGE,
  },
  portee: 'Les listes du programme d’échange JYPE pour le printemps et l’automne 2026, sans les cours annoncés comme annulés.',
  manque: 'La liste de 2027 n’est pas encore publiée. Les autres cours de l’université demandent l’accord du professeur, et leur recherche interdit la lecture automatique (robots.txt). Un cours sans crédits publiés reste sans crédits.',
  collecter: async (acces) => coursDuCorpus(acces, 'tohoku-jp', SESSIONS).map((c) => enOffre(c)),
  ouvert: (c) => c.credits !== 0,
};
export default lecteur;
