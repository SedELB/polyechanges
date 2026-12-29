/** Polytech Grenoble (Grenoble INP), lue dans le corpus. */
import { coursDuCorpus, enOffre } from '../corpus.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'grenoble-inp-polytech-grenoble-fr',
  page: 'https://polytech.grenoble-inp.fr/fr/international/international-students',
  sessions: SESSIONS,
  regle: {
    texte: 'Check our study program and find the courses you want',
    url: 'https://polytech.grenoble-inp.fr/fr/international/international-students',
  },
  langue: {
    texte: 'All courses are given in French',
    url: 'https://polytech.grenoble-inp.fr/fr/international/international-students',
  },
  portee: 'Les cours des syllabus de semestre de l’école, presque tous en français.',
  manque: 'L’école n’accepte pas un échange au printemps seulement, et conseille de rester dans une même année du même département. Elle ne publie pas les crédits d’un cours : la fiche ne donne que son poids dans une unité.',
  collecter: async (acces) => coursDuCorpus(acces, 'grenoble-inp-polytech-grenoble-fr', SESSIONS).map((c) => enOffre(c, { lien: c.source })),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
