/** L'offre de l'Université de Bologne, lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'universita-di-bologna-it',
  page: 'https://www.unibo.it/en/study/incoming-outgoing-international-mobility/incoming-exchange-students/exchange-students-unibo-finding-your-way',
  sessions: SESSIONS,
  regle: { texte: 'As an exchange student, you can choose course units from different Degree Programmes.', url: 'https://www.unibo.it/en/study/incoming-outgoing-international-mobility/incoming-exchange-students/exchange-students-unibo-finding-your-way' },
  portee: 'Tous les cours 2026-2027 donnés en anglais en ingénierie, sciences, statistique, économie et gestion.',
  manque: 'Les cours en italien et les autres domaines. Il faut choisir sur le campus et dans les domaines que prévoit l’entente.',
  collecter: async (acces) => coursOuverts(acces, 'universita-di-bologna-it', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
