/**
 * Centrale Méditerranée : le catalogue en ligne ; chaque fiche publie sa langue d’enseignement. La fiche anglaise est
 * préférée quand elle est remplie, beaucoup ne le sont pas.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type Page, type LangueCours, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';
import { langueTexte } from './telecom-paris-fr.js';

const BASE = 'https://syllabus.centrale-med.fr';
const LISTE = `${BASE}/`;
const LISTE_EN = `${BASE}/en/index.html`;
/** Informatique, données, mathématiques, signal, électronique, automatique : d’après l’adresse de la fiche (rubriques comprises). */
const UTILE =
  /info|comput|data|math|signal|image|electroni|network|web|graph|optimi|statisti|probabil|stochast|learning|intelligence|algorithm|program|numeric|software|secur|robot|control|automat|telecom|vision|cloud|model|donnee|apprentissage|reseau|traitement|embarqu|logiciel|logique|numerique/i;
const HORS = /projet|project|internship|stage|alternance|hackathon|metiers|professions|electifs-a-choisir|languages?-and|language-and-culture|sport|autonom|seminar|conference|\bmon-MD|work-study/i;

/** Noms d’intervenants glissés entre parenthèses dans le contenu (« 8H CM : A. Nom »). */
const INTERVENANT = /\s*[,:–-]?\s*(?:intervenant )?(?<![\p{L}])(?:[A-Z]\.\s?)+\p{Lu}[\p{Ll}'’-]+(?: PIIM)?(?=[^()]*\))/gu;

/** Fiches : les pages du catalogue qui n’en contiennent pas d’autres. */
export function lireListe(page: string): string[] {
  const $ = cheerio.load(page);
  const liens = [...new Set($('a[href^="/en/formation/"], a[href^="/fr/formations/"]').toArray().map((a) => $(a).attr('href')!.split(/[#?]/)[0]!))];
  return liens
    .filter((l) => l.endsWith('.html') && !liens.some((o) => o.startsWith(`${l.slice(0, -5)}/`)))
    .filter((l) => {
      const chemin = l.split(/-L3VLIMES\//)[1] ?? '';
      return UTILE.test(chemin) && !HORS.test(chemin.split('/').at(-1)!);
    })
    .sort();
}

export function lireFiche(page: string): (CoursLuAsie & { langues: LangueCours[] }) | null {
  const $ = cheerio.load(page);
  const titre = normalizeText($('h1').first().text());
  $('p, li, br, div, tr').after('\n');
  const rubriques = new Map<string, string>();
  $('.ametys-courses-single-two-columns-content__body > section').each((_, s) => {
    const nom = normalizeText($(s).find('h2').first().text()).toLowerCase();
    const texte = normalizeText($(s).find('.ametys-richtext').text().replace(/https?:\/\/\S+|\S+\s?@\s?\S+/g, '').replace(INTERVENANT, ''));
    if (texte) rubriques.set(nom, texte);
  });
  const cote = new Map<string, string>();
  $('aside tr').each((_, tr) => void cote.set(normalizeText($(tr).find('th').text()).toLowerCase(), normalizeText($(tr).find('td').last().text())));
  const publiee = cote.get('course langage') ?? cote.get('langue de cours') ?? '';
  const langues: LangueCours[] = [...(/english|anglais/i.test(publiee) ? (['en'] as const) : []), ...(/french|fran[cç]ais/i.test(publiee) ? (['fr'] as const) : [])];
  if (!titre || langues.length === 0) return null;
  const rubrique = (...noms: string[]): string | null => noms.map((n) => rubriques.get(n)).find(Boolean) ?? null;
  const programme = rubrique('description of the programme', 'description du programme');
  const objectifs = rubrique('learning objectives', 'objectifs d’apprentissage', "objectifs d'apprentissage");
  const description = programme ?? objectifs;
  const heures: string[] = [];
  const brutes = normalizeText($('.ametys-courses-single-two-columns-content__body').text());
  for (const [motif, nom] of [[/(?:Master class|Lectures?|Cours Magistral) ?(\d+)h/i, 'de cours'], [/(?:Directed study|Tutorials?|Guided work|Travaux Dirigés) ?(\d+)h/i, 'de TD'], [/(?:Practical work|Laboratory work|Lab work|Travaux Pratiques) ?(\d+)h/i, 'de TP']] as const) {
    const h = Number(motif.exec(brutes)?.[1]);
    if (h > 0) heures.push(`${h} h ${nom}`);
  }
  const ects = Number((cote.get('ects') ?? cote.get('credits') ?? '').replace(',', '.').match(/\d+(\.\d+)?/)?.[0]);
  return {
    code: '',
    titre,
    credits: ects > 0 ? ects : null,
    heures: heures.length > 0 ? `${heures.join(', ')} au total` : null,
    niveau: 'cycles-superieurs',
    description,
    plan: programme && objectifs ? objectifs : null,
    langues,
  };
}

const lecteur: LecteurEurope = {
  universite: 'centrale-mediterranee-ex-ecole-centrale-marseille-fr',
  preuveLangue: { texte: 'Rubrique « Langue de cours » (« Course langage » en anglais) de chaque fiche', url: LISTE },
  portee:
    'Cours d’informatique, mathématiques, signal et électronique de la formation d’ingénieur ; la fiche anglaise quand elle ' +
    'est remplie, sinon la française. Les fiches sans langue ou sans contenu ne sont pas gardées ; ECTS non publiés.',
  async collecter(lire) {
    /** Le code du cours est celui que l’adresse de la fiche publie ; les deux versions le partagent souvent. */
    const code = (lien: string): string => /-([A-Z0-9]{8})\.html$/.exec(lien)?.[1] ?? '';
    const anglaises = new Map(lireListe(html(await lire(LISTE_EN))).map((l) => [code(l), l]));
    const fiche = async (lien: string): Promise<{ f: CoursLuAsie & { langues: LangueCours[] }; page: Page; url: string } | null> => {
      const url = `${BASE}${lien}`;
      const page = await lireOuRien(lire, url);
      const f = page && lireFiche(html(page));
      return page && f?.description ? { f, page, url } : null;
    };
    const cours: CoursEurope[] = [];
    for (const lien of lireListe(html(await lire(LISTE)))) {
      const c = code(lien);
      if (!c) continue;
      const en = anglaises.get(c);
      const lu = (en ? await fiche(en) : null) ?? (await fiche(lien));
      if (lu) cours.push({ ...lu.f, code: c, langueDescription: langueTexte(lu.f.description!), url: lu.url, page: lu.page });
    }
    return cours;
  },
};

export default lecteur;
