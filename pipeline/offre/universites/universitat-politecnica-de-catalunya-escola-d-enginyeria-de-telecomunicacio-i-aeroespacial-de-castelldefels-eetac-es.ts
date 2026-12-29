/** EETAC, l'école de télécommunications et d'aérospatiale de Castelldefels (UPC), lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es',
  page: 'https://eetac.upc.edu/en/mobility/incoming/teaching-language',
  sessions: SESSIONS,
  regle: { texte: 'What follows is a list of the courses offered in English in our Bachelor and Master’s degrees during the academic year 2026-27', url: 'https://eetac.upc.edu/en/mobility/incoming/teaching-language' },
  portee: 'La liste officielle de l’école pour les étudiants en échange, avec le semestre des groupes en anglais.',
  manque: 'Pas de description. Le master en aérospatiale, réservé aux étudiants d’un master du même domaine, est écarté.',
  collecter: async (acces) => coursOuverts(acces, 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
