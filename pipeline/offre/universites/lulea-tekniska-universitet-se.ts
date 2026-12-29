/** Luleå tekniska universitet, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'lulea-tekniska-universitet-se',
  page: 'https://www.ltu.se/en/education/exchange-studies',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: null,
  portee: 'Les cours que les pages officielles annoncent en anglais.',
  manque: 'La page d’un cours ne dit pas s’il est ouvert aux étudiants en échange.',
  collecter: async (acces) => coursDuCatalogue(acces, 'lulea-tekniska-universitet-se'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
