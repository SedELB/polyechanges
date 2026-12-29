/** Le catalogue d'IMT Mines Alès, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'imt-mines-ales-fr',
  page: 'https://www.imt-mines-ales.fr/programme-formation-dingenieur-generaliste',
  catalogue: {},
  sessions: [],
  regle: null,
  langue: { texte: 'For students who are not native French speakers, a minimum proficiency level (B2) is required before arrival in France.', url: 'https://www.imt-mines-ales.fr/en/international/international-students-imt-mines-ales-0' },
  portee: 'Les unités d’enseignement 2025-2026 de la formation d’ingénieur généraliste et du diplôme informatique et réseaux.',
  manque: 'L’école ne dit pas lesquelles sont ouvertes aux étudiants en échange.',
  collecter: async (acces) => coursDuCatalogue(acces, 'imt-mines-ales-fr'),
  ouvert: enCours,
};
export default lecteur;
