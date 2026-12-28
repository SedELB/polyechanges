/** IIT Bombay : les cours publiés par trois départements, lus dans le corpus. */
import { coursDuCatalogue, estUnCours } from '../catalogue.js';
import type { LecteurOffre } from '../lecteur.js';

const ECHANGE = 'http://www.ir.iitb.ac.in';

const lecteur: LecteurOffre = {
  universite: 'indian-institute-of-technology-bombay-iit-bombay-in',
  page: 'https://www.ee.iitb.ac.in/academics/courses/',
  catalogue: {},
  sessions: [],
  regle: { texte: 'International students should consult with the Academic Office and their faculty advisor to finalize their course selection.', url: `${ECHANGE}/inbound-students` },
  langue: { texte: 'The medium of instruction in IITs is English', url: `${ECHANGE}/sites/default/files/2025-11/IITB_Partnership_Brochure_2023e-pdf.pdf` },
  portee: 'Les cours de génie électrique, d’informatique et de mathématiques que ces départements publient. Chaque cours donne la page qui le décrit ; le lien principal est celui du génie électrique.',
  manque: 'Le catalogue de toute l’université demande un compte : les autres départements n’y sont pas. Les pages ne disent ni la session, ni si le cours est ouvert aux étudiants en échange.',
  collecter: async (acces) => coursDuCatalogue(acces, 'indian-institute-of-technology-bombay-iit-bombay-in', () => ({ anglais: true })),
  ouvert: (c) => estUnCours(c) && !/project|non-credit/i.test(c.type ?? ''),
};
export default lecteur;
