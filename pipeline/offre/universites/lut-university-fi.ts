/** LUT University, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'lut-university-fi',
  page: 'https://www.lut.fi/en/studies/exchange-studies',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Kindly note that if you are nominated to LUT University as a Bachelor‑level exchange student, you cannot select Master‑level courses.',
    url: 'https://www.lut.fi/en/studies/exchange-studies',
  },
  portee: 'Les cours de bac du programme 2026-2027 dans Sisu, le registre public, donnés en anglais.',
  manque: 'La liste propre à l’échange n’est pas reprise : la page de l’université la donne. Les cours de maîtrise, fermés à un étudiant de bac, sont laissés.',
  collecter: async (acces) => coursDuCatalogue(acces, 'lut-university-fi'),
  ouvert: (c) => enCours(c) && comprehensible(c) && c.niveau === 'premier-cycle',
};
export default lecteur;
