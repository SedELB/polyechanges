/**
 * ETSETB (UPC, Barcelone) : les pages des masters de www.upc.edu donnent la langue et la liste des matières. Le catalogue
 * (infoteleco.upc.edu) et les guides (www.upc.edu/content) sont interdits par robots.txt : aucune description.
 */
import * as cheerio from 'cheerio';
import { html, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const MASTERS = ['advanced-telecommunication-technologies', 'cybersecurity', 'semiconductor-engineering-and-microelectronic-design'];
const adresse = (m: string): string => `https://www.upc.edu/en/masters/${m}`;
const HORS_SUJET = /thesis|internship|practicum|language|seminar/i;

export function lireMaster(source: string): { anglais: boolean; cours: { code: string; titre: string; credits: number | null }[] } {
  const $ = cheerio.load(source);
  $('script, style').remove();
  const anglais = /Language of instruction\s*English\s*Information on language/.test(normalizeText($('body').text()));
  const cours = $('a[data-id]')
    .toArray()
    .flatMap((a) => {
      const code = $(a).attr('data-id')!;
      const titre = normalizeText($(a).text());
      const credits = Number(normalizeText($(a).nextAll('span.pull-right').first().text()).replace(',', '.')) || null;
      return /^\d{6,7}$/.test(code) && titre && !HORS_SUJET.test(titre) ? [{ code, titre, credits }] : [];
    });
  return { anglais, cours };
}

const lecteur: LecteurEurope = {
  universite: 'universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es',
  preuveLangue: { texte: 'Language of instruction: English (page de chaque master).', url: adresse(MASTERS[0]!) },
  portee:
    'Matières des masters en télécommunications avancées, cybersécurité et semi-conducteurs, donnés en anglais. Aucune description (catalogue et guides interdits par robots.txt) ; licences non lues.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const m of MASTERS) {
      const page = await lire(adresse(m));
      const lu = lireMaster(html(page));
      if (!lu.anglais) continue;
      for (const c of lu.cours) {
        cours.push({ ...c, heures: null, niveau: 'cycles-superieurs', description: null, plan: null, langues: ['en'], langueDescription: 'autre', url: adresse(m), page });
      }
    }
    return cours;
  },
};
export default lecteur;
