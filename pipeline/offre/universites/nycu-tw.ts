/** National Yang Ming Chiao Tung University : l'horaire public, tous départements, lu dans le corpus. */
import { coursDuCorpus, enOffre } from '../corpus.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];
/** Pas des cours libres : mémoires, projets individuels, stages, formation militaire. */
const HORS_COURS = /\b(internships?|thesis|dissertation|independent stud(y|ies)|individual stud(y|ies)|practicum|clerkship|service[- ]learning|military training)\b/i;

/** Des classes d'un lycée partenaire, et des cours suivis dans une université étrangère : ils ne se donnent pas aux étudiants de NYCU. */
const AILLEURS = /^(Foreign school|.*Senior High School)$/i;

const lecteur: LecteurOffre = {
  universite: 'nycu-tw',
  page: 'https://timetable.nycu.edu.tw/?r=main/index&flang=en-us',
  sessions: SESSIONS,
  regle: {
    texte: "College of Management: Enrollment is restricted to final-year undergraduate students, Master's, or Ph.D. students.",
    url: 'https://oia-sys.nycu.edu.tw/incoming/index/index',
  },
  portee: 'Tout l’horaire public, tous départements, pour l’automne 2026 et le printemps 2027. Les groupes d’un même cours sont réunis.',
  manque: 'L’université ne dit pas si un étudiant de bac en échange peut prendre un cours de cycles supérieurs : ils ne sont pas proposés. Le collège de gestion (codes « MG ») n’accepte que la dernière année du bac : ses cours ne sont pas proposés non plus, ni les classes de lycée et les cours suivis à l’étranger.',
  collecter: async (acces) => coursDuCorpus(acces, 'nycu-tw', SESSIONS).map((c) => enOffre(c)),
  ouvert: (c) => c.niveau === 'premier-cycle' && c.credits !== 0 && !/^MG/.test(c.id) && !HORS_COURS.test(c.titre) && !AILLEURS.test(c.departement),
};
export default lecteur;
