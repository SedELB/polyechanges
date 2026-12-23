/**
 * Politecnico di Torino : les « programme curriculum » de polito.it listent les cours ; la fiche 2026-2027 de
 * didattica.polito.it publie la langue, les heures totales et le contenu en anglais.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const PROGRAMMES = 'https://www.polito.it/en/education';
const FICHE = 'https://didattica.polito.it/pls/portal30/sviluppo.guide.visualizza';
const LISTES = [
  'master-s-degree-programmes/computer-engineering',
  'master-s-degree-programmes/data-science-and-engineering',
  'master-s-degree-programmes/cybersecurity-engineering',
  'master-s-degree-programmes/communications-engineering',
  'master-s-degree-programmes/mechatronic-engineering',
  'bachelor-s-degree-programmes/computer-engineering',
  'bachelor-s-degree-programmes/electronic-and-communications-engineering',
];
const HORS_SUJET = /thesis|internship|traineeship|final (project|examination|work)|free ects|language|challenge|chemistry/i;
const HEURES: Record<string, string> = {
  Lezioni: 'h de cours',
  'Esercitazioni in aula': "h d'exercices",
  'Esercitazioni in laboratorio': 'h de laboratoire',
};

/** Cours d'un programme donnés en anglais (drapeau), avec leurs crédits. */
export function lireListe(page: string): { code: string; titre: string; credits: number | null }[] {
  const $ = cheerio.load(page);
  return $('a[href*="guide.visualizza?p_cod_ins="]').toArray().flatMap((a) => {
    const code = /p_cod_ins=([A-Z0-9]+)/.exec($(a).attr('href')!)![1]!;
    const titre = normalizeText($(a).text());
    const ligne = $(a).closest('tr');
    if (HORS_SUJET.test(titre) || !ligne.find('.pol-course-programme--item-language-flag__en').length) return [];
    // Une ligne à choix (« or ») empile les cours et leurs crédits dans le même ordre.
    const piles = normalizeText(ligne.find('td.pol-course-programme--item-credits').last().text()).split(' ');
    const rang = ligne.find('a[href*="p_cod_ins="]').index(a);
    const credits = Number(piles.length > 1 ? piles[rang] : piles[0]);
    return [{ code, titre, credits: credits > 0 ? credits : null }];
  });
}

export function lireFiche(page: string): Omit<CoursEurope, 'code' | 'niveau' | 'url' | 'page' | 'credits'> | null {
  const $ = cheerio.load(page);
  const rubrique = (nom: string): cheerio.Cheerio<any> =>
    $('div.row').filter((_, r) => normalizeText($(r).children('div').first().text()) === nom).first();
  if (!/A\.A\. 2026\/27/.test($.text()) || !/Inglese/.test(rubrique('Course Language').text())) return null;
  const anglais = (nom: string): string => {
    const bloc = $('div.row').filter((_, r) => normalizeText($(r).find('em').first().text()) === nom).last().children('div.testo_en.formattata');
    bloc.find('br, p, li, div').append(' ');
    return normalizeText(bloc.text().replace(/\S+@\S+/g, ''));
  };
  const heures = rubrique('Course structure').find('tr').toArray().flatMap((tr) => {
    const [genre = '', n = ''] = $(tr).children('td').toArray().map((td) => normalizeText($(td).text()));
    return HEURES[genre] && Number(n) > 0 ? [`${n} ${HEURES[genre]}`] : [];
  });
  const presentation = anglais('Course description');
  const plan = [anglais('Course topics'), anglais('Expected Learning Outcomes')].filter(Boolean).join(' ');
  return {
    titre: normalizeText($('h3').first().text()),
    heures: heures.length ? `${heures.join(', ')} au total` : null,
    description: presentation.length >= 20 ? presentation : plan || null,
    plan: presentation.length >= 20 && plan ? plan : null,
    langues: ['en'],
    langueDescription: 'en',
  };
}

const lecteur: LecteurEurope = {
  universite: 'politecnico-di-torino-it',
  preuveLangue: {
    texte: 'Rubrique « Course Language : Inglese » de chaque fiche de cours 2026/27.',
    url: `${FICHE}?p_cod_ins=01DSHYG&p_a_acc=2027&p_lang=EN`,
  },
  portee:
    "Fiches 2026-2027 en anglais des cours des programmes d'informatique, données, cybersécurité, communications, mécatronique et électronique. Les crédits viennent de la liste du programme (année suivante).",
  async collecter(lire) {
    const vus = new Map<string, ReturnType<typeof lireListe>[number] & { niveau: CoursEurope['niveau'] }>();
    for (const liste of LISTES) {
      const page = await lire(`${PROGRAMMES}/${liste}/programme-curriculum`);
      const niveau = liste.startsWith('master') ? 'cycles-superieurs' : 'premier-cycle';
      // Un même cours porte un code par programme : un seul exemplaire par titre.
      for (const c of lireListe(html(page))) if (!vus.has(c.titre.toLowerCase())) vus.set(c.titre.toLowerCase(), { ...c, niveau });
    }
    const cours: CoursEurope[] = [];
    for (const { code, niveau, credits } of [...vus.values()].slice(0, 200)) {
      const url = `${FICHE}?p_cod_ins=${code}&p_a_acc=2027&p_lang=EN`;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (page && fiche) cours.push({ ...fiche, code, niveau, credits, url, page });
    }
    return cours;
  },
};
export default lecteur;
