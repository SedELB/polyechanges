/**
 * EETAC (UPC, Castelldefels) : une page liste les cours donnés en anglais. Les guides sont sur www.upc.edu/content, que
 * son robots.txt interdit : aucune description.
 */
import * as cheerio from 'cheerio';
import { html, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const LISTE = 'https://eetac.upc.edu/en/mobility/incoming/teaching-language';
/** Matières d'aéronautique, de physique et de gestion hors du domaine. */
const HORS_DOMAINE =
  /mechanic|fluid|airport|meteorolog|struc|aerodyn|materials|propulsion|thermo|termo|air trans|transport|sustainab|airline|airspace|aircraft design|aerospace seminars|payload|chemi|physics|flight|astrodynamics|language|thesis|internship/i;

export interface LigneEetac {
  code: string;
  titre: string;
  credits: number | null;
  url: string;
  niveau: 'premier-cycle' | 'cycles-superieurs';
}

export function lireListe(source: string): LigneEetac[] {
  const $ = cheerio.load(source);
  return $('table')
    .toArray()
    .flatMap((table) => {
      const entete = $(table).find('thead').text() || $(table).find('tr').first().text();
      const niveau = /MASTER/i.test(entete) ? ('cycles-superieurs' as const) : /BSc/.test(entete) ? ('premier-cycle' as const) : null;
      if (!niveau) return [];
      return $(table)
        .find('tbody tr')
        .toArray()
        .flatMap((tr) => {
          const cellule = $(tr).children('td').eq(1);
          const url = cellule.find('a').attr('href')?.replace(/\s/g, '');
          const texte = normalizeText(cellule.text());
          const code = url && /w_codi_ud_p=(\d+)/.exec(url)?.[1];
          if (!url || !code) return [];
          const titre = normalizeText(texte.split(/\d{5,6}/)[0]!.replace(/\([A-Z0-9 -]+\)\s*$|[.*]+\s*$/g, ''));
          const credits = /(\d+(?:[.,]\d+)?)\s*ECTS/i.exec(texte)?.[1];
          if (!titre || HORS_DOMAINE.test(titre)) return [];
          return [{ code, titre, credits: credits ? Number(credits.replace(',', '.')) : null, url, niveau }];
        });
    });
}

const lecteur: LecteurEurope = {
  universite: 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es',
  preuveLangue: { texte: 'What follows is a list of the courses offered in English in our Bachelor and Master’s degrees.', url: LISTE },
  portee:
    'Cours informatiques, réseaux, télécommunications, signal et mathématiques de la liste des cours donnés en anglais. Aucune description : les guides sont sur www.upc.edu/content (robots.txt).',
  async collecter(lire) {
    const page = await lire(LISTE);
    return lireListe(html(page)).map(
      (l): CoursEurope => ({ ...l, heures: null, description: null, plan: null, langues: ['en'], langueDescription: 'autre', page }),
    );
  },
};
export default lecteur;
