/** Tongji University : les cours que les écoles ouvrent aux étudiants en échange, lus dans le corpus. */
import { coursDuCorpus, enOffre } from '../corpus.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-1', '2026-3'];

const lecteur: LecteurOffre = {
  universite: 'tongji-cn',
  page: 'https://fao.tongji.edu.cn/INCOMING/Study_at_Tongji_University.htm',
  sessions: SESSIONS,
  regle: {
    texte: 'Bachelor students are not allowed to take courses at Master Level.',
    url: 'https://fao.tongji.edu.cn/info/1129/7950.htm',
  },
  portee: 'Les listes que le bureau des échanges publie pour chaque école, datées de mars 2026, avec la session et la langue de chaque cours.',
  manque: 'L’université dit que ces listes servent d’orientation : la liste définitive sort au début de chaque session. La règle du bac est écrite par le génie civil ; elle est appliquée à toutes les écoles. Les cours publiés sans code ou sans session ne sont pas proposés.',
  collecter: async (acces) => coursDuCorpus(acces, 'tongji-cn', SESSIONS).filter((c) => c.code !== '—').map((c) => enOffre(c)),
  ouvert: (c) => c.niveau === 'premier-cycle' && c.credits !== 0,
};
export default lecteur;
