/** Institute of Science Tokyo : les cours en anglais ouverts aux étudiants de bac en échange, avec le détail lu dans le corpus. */
import { codesEchange, LISTES_ECHANGE, PAGE_ECHANGE } from '../../corpus/universites/science-tokyo.js';
import { type CoursDuCorpus, coursDuCorpus, enOffre } from '../corpus.js';
import type { CoursOffre, LecteurOffre } from '../lecteur.js';

const SESSIONS = Object.keys(LISTES_ECHANGE);
/** Pas des cours libres : recherche encadrée, séminaires de mémoire, stages. */
const HORS_COURS = /\b(internships?|thesis|dissertation|independent stud(y|ies)|research projects?|off-campus project)\b/i;

/** Les cours des listes officielles ; la session est celle de la liste. */
export function reunirListes(listes: ReadonlyMap<string, ReadonlySet<string>>, corpus: readonly CoursDuCorpus[]): CoursOffre[] {
  return corpus.flatMap((c) => {
    const sessions = [...listes].filter(([, codes]) => codes.has(c.code)).map(([s]) => s);
    return sessions.length ? [enOffre(c, { sessions, anglais: true })] : [];
  });
}

const lecteur: LecteurOffre = {
  universite: 'sciencetokyo-jp',
  page: PAGE_ECHANGE,
  sessions: SESSIONS,
  regle: {
    texte: 'List of Graduate Courses available to Undergraduate-level International Exchange Students […] Taking the following courses is NOT PERMITTED under any circumstances. […] Any course that is NOT included in the above List of Courses.',
    url: PAGE_ECHANGE,
  },
  langue: { texte: 'All courses on this list will be taught in English in principle.', url: PAGE_ECHANGE },
  portee: 'Les deux listes officielles de cours de cycles supérieurs ouverts aux étudiants de bac en échange, pour le printemps et l’automne 2026. Le titre, les crédits et la filière viennent du plan de chaque cours.',
  manque: 'Le guide de l’université réserve ces cours à la dernière année du bac ; avant, il ne reste que des cours de bac, surtout en japonais (niveau N1). Les listes de 2027 ne sont pas encore publiées.',
  collecter: async (acces) => {
    const listes = new Map<string, ReadonlySet<string>>();
    for (const [session, url] of Object.entries(LISTES_ECHANGE)) listes.set(session, await codesEchange((await acces.lire(url)).corps));
    return reunirListes(listes, coursDuCorpus(acces, 'sciencetokyo-jp', SESSIONS));
  },
  ouvert: (c) => c.credits !== 0 && !HORS_COURS.test(c.titre),
};
export default lecteur;
