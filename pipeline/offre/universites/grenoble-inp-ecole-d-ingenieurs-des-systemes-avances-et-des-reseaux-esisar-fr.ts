/** Esisar (Grenoble INP), lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr',
  page: 'https://esisar.grenoble-inp.fr/en/coming-to-esisar/exchange-students',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les fiches de cours de 2022-2023 et de 2023-2024, les dernières publiées.',
  manque: 'L’école ouvre tous ses cours aux échanges (« you can follow 20 to 35 ECTS across all our courses »), mais n’a pas publié les fiches de ses spécialités ouvertes depuis 2024 : un cours peut avoir changé.',
  collecter: async (acces) => coursDuCatalogue(acces, 'grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
