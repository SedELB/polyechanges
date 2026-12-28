/** Nanyang Technological University : le contenu publié des cours de bac, programme par programme, lu dans le corpus. */
import { coursDuCorpus, enOffre } from '../corpus.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];
/** La fiche de NTU pour les étudiants en échange (GEM Trailblazer, 2026-2027). */
const FICHE = 'https://gem.ntu.edu.sg/_customtags/ct_FileRetrieve.cfm?File_ID=21429';
/** Les codes du College of Computing and Data Science : informatique, génie informatique et le baccalauréat en technologie. */
const CCDS = /^(SC|CZ|CE|CT)\d/;
const HORS_COURS = /\b(internships?|thesis|dissertation|independent stud(y|ies)|final year project|professional attachment|graduation project)\b/i;

const lecteur: LecteurOffre = {
  universite: 'nanyang-technological-university-sg',
  page: 'https://wis.ntu.edu.sg/webexe/owa/aus_subj_cont.main',
  sessions: SESSIONS,
  regle: {
    texte: 'courses offered by NTU’s College of Computing and Data Science (CCDS) are temporarily unavailable to exchange students until further notice. […] Exchange students are strictly not allowed to apply for/read restricted courses and programmes.',
    url: FICHE,
  },
  langue: { texte: 'All courses, except language courses, are conducted in English.', url: FICHE },
  portee: 'Le contenu publié des cours de bac, tous programmes, pour août 2026 et janvier 2027. Un cours partagé par plusieurs programmes est rangé dans celui qui a le plus de cours du même sigle.',
  manque: 'Les cours du collège d’informatique (codes SC, CZ, CE et CT) sont fermés aux étudiants en échange, sauf entente entre les deux universités : ils ne sont pas proposés. La liste des autres cours réservés n’est pas publique. Les heures par semaine ne sont pas publiées.',
  collecter: async (acces) => coursDuCorpus(acces, 'nanyang-technological-university-sg', SESSIONS).map((c) => enOffre(c)),
  ouvert: (c) => c.credits !== 0 && !CCDS.test(c.id) && !HORS_COURS.test(c.titre),
};
export default lecteur;
