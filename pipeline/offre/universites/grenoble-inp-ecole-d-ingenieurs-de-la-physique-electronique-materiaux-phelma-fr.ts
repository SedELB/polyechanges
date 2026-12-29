/** Phelma (Grenoble INP), lue dans le corpus. */
import { coursDuCorpus, enOffre } from '../corpus.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2025-3', '2026-1', '2026-3', '2027-1'];
const PAGE = 'https://phelma.grenoble-inp.fr/en/studies/as-an-exchange-student';

const lecteur: LecteurOffre = {
  universite: 'grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr',
  page: PAGE,
  sessions: SESSIONS,
  regle: {
    texte: 'courses from Engineering degree and International Master degrees are open to exchange students',
    url: PAGE,
  },
  langue: {
    texte: 'B2 French level is recommended if you want to follow courses taught in French',
    url: PAGE,
  },
  portee: 'Les cours des programmes d’ingénieur et de master mis à jour depuis 2025.',
  manque: 'Les fiches ne disent pas la langue du cours : il est en français, sauf dans les masters internationaux, en anglais. Pour les cours de deuxième année, l’école demande un baccalauréat déjà obtenu.',
  // Une fiche sans langue vient du cycle d'ingénieur ou d'un master de l'école : en français, d'après sa page.
  collecter: async (acces) => coursDuCorpus(acces, 'grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr', SESSIONS).map((c) => enOffre(c, { lien: c.source, ...(!c.anglais && { francais: true }) })),
  ouvert: enCours,
};
export default lecteur;
