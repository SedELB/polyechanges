/**
 * NTNU : la recherche du catalogue est refusée par robots.txt ; les codes viennent des pages de programme en anglais,
 * de la page de choix de cours en informatique et d'une liste de codes à essayer. Chaque fiche publie sa langue.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const BASE = 'https://www.ntnu.edu/studies/';
const LISTES = [
  'https://i.ntnu.no/wiki/-/wiki/English/Selecting+Courses+for+Master+in+Informatics+%E2%80%93+IDI',
  `${BASE}msmnfma/structure`,
  `${BASE}exchange/ie`,
];
const serie = (prefixe: string, numeros: string): string[] => numeros.split(' ').map((n) => prefixe + n);
const CANDIDATS = [
  ...serie('TDT', '4100 4102 4109 4110 4117 4120 4121 4127 4136 4137 4140 4145 4150 4160 4165 4171 4172 4173 4175 4186 4195 4200 4205 4215 4225 4230 4237 4240 4242 4245 4250 4255 4258 4259 4260 4265 4287 4300 4305 4310'),
  ...serie('TTM', '4100 4105 4110 4115 4120 4133 4135 4137 4140 4150 4155 4165 4175 4180 4185 4195 4200 4205 4280 4285'),
  ...serie('TTK', '4101 4105 4115 4130 4135 4147 4155 4160 4175 4190 4195 4200 4205 4210 4215 4225 4230 4235 4240 4250 4255 4260 4265 4270 4275 4550'),
  ...serie('TMA', '4100 4105 4110 4115 4120 4130 4135 4140 4145 4150 4155 4160 4165 4170 4180 4185 4190 4195 4205 4212 4215 4220 4225 4230 4240 4245 4250 4255 4265 4267 4268 4275 4285 4295 4300 4305 4315 4320'),
];
/** Autres sujets cherchés (énergie, transport, gestion, innovation), retenus cours par cours. */
const SUJETS = new Set([
  ...serie('TEP', '4130 4170 4185 4215 4220 4222 4223 4235 4240 4245 4255 4260 4270 4290'),
  ...serie('TIØ', '4145 4146 4180 4195 4235 4251 4285 5201'),
  ...serie('TPK', '4120 4135 4140 4160 5100 5115'),
  ...serie('TMM', '4220 4245'),
  ...serie('TBA', '4225 4315'),
  'TBM4345', 'AAR4225', 'TMR4280',
]);
const CODES = /\b(?:TDT|TTM|TMA|TTK|IT|IMT|MA)\d{4}\b/g;
/** Mémoires, projets de spécialisation, stages et matières hors du domaine. */
const HORS_DOMAINE = /thesis|internship|seminar|specialization project|specialisation project|master's project|physic|chemi|biolog|mechanic|thermo|power|energy/i;

/** Texte d'un bloc, une ligne par paragraphe ou élément de liste. */
function texte(source: string): string {
  const h = source.replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$&\n');
  return cheerio.load(h, null, false).text().split('\n').map(normalizeText).filter(Boolean).join('\n');
}

export type FicheLue = Omit<CoursEurope, 'url' | 'page' | 'code'>;

export function lireFiche(source: string): FicheLue | null {
  const $ = cheerio.load(source);
  const fait = (nom: string): string =>
    normalizeText(
      $('.course-fact')
        .filter((_, e) => normalizeText($(e).find('.course-fact-label').text()) === nom)
        .first()
        .find('.course-fact-value')
        .text(),
    );
  const titre = normalizeText($('h1').map((_, e) => $(e).text()).toArray().find((t) => t.startsWith('Course - ')) ?? '')
    .replace(/^Course - /, '')
    .replace(/ - [A-ZØ]+\d+[A-Z]*$/, '');
  const langue = fait('Language of instruction');
  const niveau = fait('Level');
  // Les cours de doctorat et ceux dont la langue ne comprend pas l'anglais sont écartés.
  if (!titre || !/English/i.test(langue) || /third degree|doctora/i.test(niveau)) return null;
  const rubrique = (id: string): string => {
    const bloc = $(`#${id}`).clone();
    bloc.find('h3').remove();
    return texte(bloc.html() ?? '');
  };
  const credits = /[\d.]+/.exec(fait('Credits'))?.[0];
  const description = rubrique('course-content-toggler');
  return {
    titre,
    credits: credits ? Number(credits) : null,
    heures: null,
    niveau: /second degree/i.test(niveau) ? 'cycles-superieurs' : /level I|foundation|intermediate|third-year/i.test(niveau) ? 'premier-cycle' : null,
    description: description || null,
    plan: rubrique('learning-goal-toggler') || null,
    langues: ['en'],
    langueDescription: 'en',
  };
}

const lecteur: LecteurEurope = {
  universite: 'norges-teknisk-naturvitenskapelige-universitet-no',
  preuveLangue: { texte: 'Rubrique « Language of instruction » de chaque fiche de cours.', url: `${BASE}courses/TDT4173` },
  portee:
    'Cours TDT, TTM, TTK, TMA, IT, IMT et MA en anglais, à partir de pages de programme et d’une liste de codes, plus un choix de cours d’énergie, de transport et de gestion. La recherche du catalogue est refusée par robots.txt : des cours peuvent manquer. Les heures ne sont pas publiées.',
  async collecter(lire) {
    const codes = new Set([...CANDIDATS, ...SUJETS]);
    for (const liste of LISTES) {
      const page = await lireOuRien(lire, liste);
      for (const code of (page && html(page).match(CODES)) || []) codes.add(code);
    }
    const cours: CoursEurope[] = [];
    for (const code of [...codes].sort()) {
      const url = `${BASE}courses/${encodeURIComponent(code)}`;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche || (!SUJETS.has(code) && HORS_DOMAINE.test(fiche.titre))) continue;
      cours.push({ code, ...fiche, url, page });
    }
    return cours;
  },
};

export default lecteur;
