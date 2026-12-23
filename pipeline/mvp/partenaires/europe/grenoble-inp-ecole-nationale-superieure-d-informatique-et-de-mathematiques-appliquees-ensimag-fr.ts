/** Ensimag (Grenoble INP) : les listes de tous les cours, en français et en anglais, puis une fiche par cours. */
import { lireCours, lireIndex, sansNoms } from './grenobleInp.js';
import { html, type LecteurEurope } from './modele.js';

const BASE = 'https://ensimag.grenoble-inp.fr/fr/formation';
const LISTE_FR = `${BASE}/liste-des-cours-version-francaise`;
const LISTE_EN = `${BASE}/course-list-english-version`;
/** D'après le titre français : sports, langues, stages, projets de fin d'études, vie étudiante, finance, gestion, société. */
const HORS = /sport|activités physiques|anglais|english|allemand|espagnol|fran[cç]ais|langue vivante|tandem|stage|internship|soutien|entrepreneur|engagement|art et études|mooc|graduate school|projet de fin|période entreprise|analyse de la pratique|apprentissage 5|culture and communication|accompagnement|tables rondes|recrutement|conférences|ev[eé]nements|retour d'expérience|financ|marchés?\b|dérivés|obligataire|options américaines|placement|couverture|structuré|stratég|manag|gestion d.entreprise|droit|research project|^project$|recherche en laboratoire|technical writing|controverses|sociologie|socio-économie|économie|politique|société|vivant|faire équipe|transition|fabrique des sciences|low-tech|valeur service|cas fil rouge/i;
/** Cours de physique des fluides et des plasmas, mutualisés avec d'autres écoles. */
const HORS_CODE = /^PAX/;
const MAX = 200;
/** Masters internationaux d'abord, première année en dernier : on s'arrête à 300 pages. */
const rang = (code: string): number => (/^W/.test(code) ? 0 : /^4/.test(code) ? 1 : /^5/.test(code) ? 2 : 3);

const lecteur: LecteurEurope = {
  universite: 'grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr',
  preuveLangue: { texte: 'Rubrique « Langue(s) d’enseignement » (« Course language(s) ») de chaque fiche, donnée par un drapeau français ou anglais', url: LISTE_EN },
  portee:
    'Fiches de la liste des cours dont l’emploi du temps cité est 2025-2026 ou plus récent, avec description et langue ; ' +
    'sans les langues, sports, stages, cours de finance, de gestion et de société.',
  async collecter(lire) {
    const francais = new Map(lireIndex(html(await lire(LISTE_FR)), LISTE_FR).map((c) => [c.code, c]));
    const liens = lireIndex(html(await lire(LISTE_EN)), LISTE_EN)
      .map((c) => ({ ...c, fr: francais.get(c.code) }))
      .filter((c) => !HORS_CODE.test(c.code) && !HORS.test(c.fr?.titre || c.titre))
      .sort((a, b) => rang(a.code) - rang(b.code));
    let pages = 2;
    const compter: typeof lire = (url) => (pages++, lire(url));
    const cours = [];
    for (const c of liens) {
      if (cours.length >= MAX || pages >= 298) break;
      // Sans titre anglais, la fiche anglaise est vide : la française directement.
      const lu = await lireCours(compter, c.titre ? c.url : (c.fr?.url ?? c.url), 2025);
      if (lu) cours.push(lu);
    }
    return sansNoms(cours);
  },
};

export default lecteur;
