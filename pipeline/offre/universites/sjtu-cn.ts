/** Shanghai Jiao Tong University : les cours du Global College, session par session, lus dans le corpus. */
import { coursDuCorpus, enOffre } from '../corpus.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-1', '2026-3'];

const lecteur: LecteurOffre = {
  universite: 'sjtu-cn',
  page: 'https://gc.sjtu.edu.cn/academics/courses/present-course-offerings/',
  sessions: SESSIONS,
  regle: {
    texte: 'Exchange students coming to our university need to be admitted by a specific school. Once admitted, they can only choose courses from that school. […] Not all graduate courses are available to undergraduate exchange students, and vice versa.',
    url: 'https://en.sjtu.edu.cn/study-sjtu/prospective/non-degree-programs/281',
  },
  langue: {
    texte: 'All courses at Global College, including supporting recitation sessions, are taught exclusively in English using English-language textbooks and references.',
    url: 'https://gc.sjtu.edu.cn/ipo/study',
  },
  portee: 'Les cours de bac du Global College (génie mécanique, électrique, informatique et matériaux) au printemps et à l’automne 2026.',
  manque: 'Un étudiant en échange choisit ses cours dans l’école qui l’admet : les autres écoles ne sont pas proposées, ni la formation générale de l’université, donnée en chinois. Les cours donnés seulement l’été n’y sont pas. L’université demande de confirmer la liste de l’automne au moment de l’inscription.',
  // Les codes du Global College finissent par J.
  collecter: async (acces) => coursDuCorpus(acces, 'sjtu-cn', SESSIONS).filter((c) => c.faculte === 'SJTU Global College' && c.code.endsWith('J')).map((c) => enOffre(c)),
  ouvert: (c) => c.niveau === 'premier-cycle' && c.credits !== 0 && !/\b(?:capstone|thesis|independent stud(?:y|ies)|undergraduate research|internship)\b/i.test(c.titre),
};
export default lecteur;
