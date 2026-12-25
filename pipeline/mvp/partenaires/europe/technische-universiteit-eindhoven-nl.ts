/**
 * TU/e : le catalogue OSIRIS public rend chaque cours 2026-2027 à partir de son code. Sa recherche n'est pas lisible
 * par une simple adresse : les codes viennent du guide du master en informatique et d'une liste de codes de bachelier.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, pagesPdf, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';

const API = 'https://tue.osiris-student.nl/student/osiris/owc/cursussen/';
const GUIDE =
  'https://assets.w3.tue.nl/w/fileadmin/Education_Guide/Mathematics%20_%20Computer%20Science/M_CS%20-%20general%20department/Program%20Guide%202024%20-%20Version%201.0.pdf';
/** Codes de bachelier à essayer (informatique, science des données, mathématiques) ; ceux qui n'existent pas sont ignorés. */
const BACHELIER = [
  '2IL50', '2IPC0', '2IP90', '2IT60', '2IT80', '2IT90', '2IC30', '2IIC0', '2INC0', '2ID50', '2ILC0', '2IMC0', '2IS50', '2IRR00', '2ITX0',
  '2IPE0', '2IOA0', '2IIE0', '2IHA10', '2WF90', '2WBB0', '2DL10', '2DBI00', '2DBN00', '2DI90', '2MBA00',
  'JBI010', 'JBI020', 'JBI030', 'JBI040', 'JBI050', 'JBI060', 'JBI070', 'JBI080', 'JBI090', 'JBI100', 'JBM020', 'JBM050', 'JBM060', 'JBM150', 'JBG030', 'JBG040', 'JBG050',
];
/** Ajoutés un à un : analyse et énergie, que le filtre `HORS_DOMAINE` ne doit pas écarter. */
const AJOUTS = ['0EM140', '2MBA40', '2MBA60', '4EM70'];
const CODES = /\b(?:2[A-Z]{3}\d{2}|2I[A-Z]\d{2}|2[A-Z]{2}\d0|JBI\d{3})\b/g;
/** Mémoires, stages, séminaires et matières hors du domaine. */
const HORS_DOMAINE = /thesis|internship|seminar|graduation|preparation|final (bachelor )?project|master project|career orientation|\bstage\b|physic|chemi|biolog|mechanic|thermo|power|energy/i;

interface Champ {
  veld: string;
  waarde: unknown;
}
export interface Detail {
  items: { rubriek: string; velden?: Champ[] }[];
}

/** Texte d'un document HTML enregistré dans un champ, une ligne par paragraphe ou élément de liste. */
function texte(source: string): string {
  const h = source.replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$&\n');
  const $ = cheerio.load(h);
  $('style, title, script').remove();
  const lignes = $('body').text().split('\n').map(normalizeText);
  // Ce qui suit ces intertitres (personnes, déroulement) n'est plus le contenu du cours.
  const fin = lignes.findIndex((l) => /^(euroteq students|course structure:|peoples:|teaching methods?:)/i.test(l));
  return lignes
    .slice(0, fin < 0 ? lignes.length : fin)
    .filter((l) => !/\b(lecturer|teacher|coordinator|instructor)s?\b|\b(prof|dr)\.|@/i.test(l))
    .filter((l) => l && !/^(learning objectives and content|learning goals:?|objectives|content)$/i.test(l))
    .join('\n');
}

export type FicheLue = Omit<CoursEurope, 'page'>;

export function lireFiche(detail: Detail): FicheLue | null {
  const champs = new Map(detail.items.flatMap((r) => (r.velden ?? []).map((v) => [v.veld, v.waarde] as const)));
  const champ = (nom: string): string => {
    const v = champs.get(nom);
    return typeof v === 'string' ? v : '';
  };
  const langue = champ('item-voertaal-zoek');
  const langues: LangueCours[] = [];
  if (/English/i.test(langue)) langues.push('en');
  if (/French/i.test(langue)) langues.push('fr');
  const titre = normalizeText(champ('cursus_lange_naam'));
  const url = champ('deeplink_detailscherm_extern');
  if (!titre || !url || langues.length === 0) return null;
  const credits = /([\d.,]+)\s*EC/.exec(champ('item-punten-zoek'))?.[1];
  const type = champ('item-cursustype-zoek');
  const description = texte(champ('item-inhoud-2'));
  return {
    code: champ('cursus'),
    titre,
    credits: credits ? Number(credits.replace(',', '.')) : null,
    heures: null,
    niveau: /bachelor/i.test(type) ? 'premier-cycle' : /graduate|master/i.test(type) ? 'cycles-superieurs' : null,
    description: description || null,
    plan: texte(champ('item-inhoud-1')) || null,
    langues,
    langueDescription: 'en',
    url,
  };
}

/** Cours ajoutés : retire les examens, l'horaire et les noms entre parenthèses après chaque sujet. */
const sansDeroulement = (t: string): string =>
  t
    .split(/\nEXAMINATION AND GRADING/)[0]!
    .split('\n')
    .filter((l) => !/scheduled typically|hrs\. per week/i.test(l))
    .map((l) => l.replace(/ \([A-Z][a-z]+\)$/, ''))
    .join('\n');

const lecteur: LecteurEurope = {
  universite: 'technische-universiteit-eindhoven-nl',
  preuveLangue: { texte: 'Champ « Instruction language » de chaque cours du catalogue OSIRIS 2026-2027.', url: 'https://tue.osiris-student.nl/onderwijscatalogus/extern/cursus?cursuscode=2IL50&collegejaar=2026' },
  portee:
    'Cours 2026-2027 en anglais dont le code figure au guide 2024 du master en informatique ou dans une liste de codes de bachelier, plus quelques cours d’analyse et d’énergie. Le catalogue complet n’a pas pu être parcouru ; les heures ne sont pas lues.',
  async collecter(lire) {
    const guide = (await pagesPdf(await lire(GUIDE))).flat().join('\n');
    const codes = [...new Set([...BACHELIER, ...AJOUTS, ...(guide.match(CODES) ?? [])])].sort();
    const cours: CoursEurope[] = [];
    for (const code of codes) {
      const trouve = await lireOuRien(lire, `${API}${code}/2026`);
      if (!trouve) continue;
      const { id_cursus } = JSON.parse(html(trouve)) as { id_cursus?: number };
      if (!id_cursus) continue;
      const page = await lireOuRien(lire, `${API}${id_cursus}`);
      const fiche = page && lireFiche(JSON.parse(html(page)) as Detail);
      if (!page || !fiche || (HORS_DOMAINE.test(fiche.titre) && !AJOUTS.includes(code))) continue;
      const description = fiche.description && AJOUTS.includes(code) ? sansDeroulement(fiche.description) : fiche.description;
      cours.push({ ...fiche, description, page });
    }
    return cours;
  },
};

export default lecteur;
