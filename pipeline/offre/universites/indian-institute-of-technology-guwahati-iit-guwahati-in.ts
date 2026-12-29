/** IIT Guwahati : les programmes et les pages de cours des départements, lus dans le corpus. */
import { coursDuCatalogue, estUnCours } from '../catalogue.js';
import type { LecteurOffre } from '../lecteur.js';

const ECHANGE = 'https://www.iitg.ac.in/aer/index_page_details.php';

const lecteur: LecteurOffre = {
  universite: 'indian-institute-of-technology-guwahati-iit-guwahati-in',
  page: 'https://www.iitg.ac.in/acad/',
  catalogue: {},
  sessions: [],
  regle: {
    texte: 'Courses of exchange semester may be negotiated between the applicant & Head of the concerned Department of IIT Guwahati through a Learning Agreement.',
    url: `${ECHANGE}?page=74&title=students-exchange-programme-sep-`,
  },
  langue: { texte: 'ENGLISH is the only language used for teaching', url: `${ECHANGE}?page=0039&title=inbound` },
  portee: 'Les cours d’informatique, de génie chimique, de mathématiques, de physique, de santé et de gestion, dans les documents de chaque département. Chaque cours donne le sien.',
  manque: 'Il n’y a pas de catalogue commun : les autres départements n’y sont pas. Les documents ne disent ni la session, ni si le cours est ouvert aux étudiants en échange.',
  collecter: async (acces) => coursDuCatalogue(acces, 'indian-institute-of-technology-guwahati-iit-guwahati-in', () => ({ anglais: true })),
  ouvert: estUnCours,
};
export default lecteur;
