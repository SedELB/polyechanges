/** City University of Hong Kong : les cours ouverts aux étudiants en échange, département par département, lus dans le corpus. */
import { readFileSync } from 'node:fs';
import type { CoursHote } from '../../../shared/mvp/index.js';
import { coursDuCorpus, enOffre } from '../corpus.js';
import { coursOffert, type CoursOffre, type LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];
const SITE = 'https://www.cb.cityu.edu.hk/exchange';
const INFORMATIQUE = 'Department of Computer Science';

/** La liste d'échange du département d'informatique, lue le 13 novembre 2026 : crédits publiés, sans dire quand le cours se donne. */
const duDepartement = (): CoursOffre[] =>
  (JSON.parse(readFileSync('data/mvp/cours-hotes/cityu-hk.json', 'utf8')) as { cours: Pick<CoursHote, 'code' | 'titre' | 'credits'>[] }).cours.map((c) =>
    coursOffert({ id: c.code, titre: c.titre, titreOriginal: c.titre, departement: INFORMATIQUE, niveau: 'premier-cycle', deuxCycles: false, type: null, credits: c.credits, heures: [0, 0], sessions: ['2026-2027'], anglais: true }),
  );

const lecteur: LecteurOffre = {
  universite: 'cityu-hk',
  page: `${SITE}/international_student/information/application_semB`,
  sessions: [...SESSIONS, '2026-2027'],
  regle: {
    texte: 'Non-Business electives offered by other Colleges and Departments are also available to exchange students. […] Undergraduate exchange students are not allowed to take graduate-level courses at CityUHK.',
    url: `${SITE}/documents/CityU%20Fact%20Sheet%202026-27%20UG.pdf`,
  },
  langue: {
    texte: 'Unless otherwise determined by the Senate for a specific course or programme, the medium of instruction and assessment at the University is English.',
    url: `${SITE}/international_student/information/application_faq`,
  },
  portee: 'Les cours que 15 départements ouvrent aux étudiants en échange pour les semestres A et B de 2026-2027, et la liste d’échange du département d’informatique (codes CS), qui ne dit pas le semestre.',
  manque: 'La liste est tenue par le collège de commerce, pour ses propres étudiants en échange : un étudiant d’un autre programme doit la confirmer avec CityU. Les départements de génie n’y sont pas. Les heures, et les crédits des cours hors informatique, sont sur le site principal, qui bloque la lecture automatique.',
  collecter: async (acces) => {
    const informatique = new Map(duDepartement().map((c) => [c.id, c]));
    const cours = coursDuCorpus(acces, 'cityu-hk', SESSIONS).map((c) => enOffre(c, { credits: informatique.get(c.code)?.credits ?? c.credits }));
    const lus = new Set(cours.map((c) => c.id));
    return [...cours, ...[...informatique.values()].filter((c) => !lus.has(c.id))];
  },
  ouvert: () => true,
};
export default lecteur;
