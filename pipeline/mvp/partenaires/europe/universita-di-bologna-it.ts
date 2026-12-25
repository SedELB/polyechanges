/**
 * Université de Bologne : les diagrammes de cours 2026-2027 (corsi.unibo.it) mènent à la fiche de chaque enseignement,
 * qui publie la langue, les crédits, les objectifs et le contenu.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const BASE = 'https://corsi.unibo.it/2cycle';
const PLANS = [
  'ArtificialIntelligence 6700/000',
  'ComputerScience 6698/991',
  'ComputerScience 6698/992',
  'ComputerScience 6698/A58',
  'ComputerEngineering 6719/D53',
  'ComputerEngineering 6719/D55',
  'ComputerScienceEngineering 6699/D45',
  'TelecommunicationsEngineering 6712/000',
  'AutomationEngineering 6711/C72',
  'ElectronicEngineering 6716/A75',
].map((p) => {
  const [diplome = '', plan = ''] = p.split(' ');
  const [code, cursus] = plan.split('/');
  const nom = diplome === 'ArtificialIntelligence' ? 'artificial-intelligence' : diplome;
  return `${BASE}/${nom}/course-structure-diagram/piano/2026/${code}/${cursus}/000/2026`;
});
const HORS_SUJET = /thesis|internship|traineeship|final examination|italian (language|culture)|seminar|project work|preparation for/i;

export function lireListe(page: string): { code: string; titre: string; url: string }[] {
  const $ = cheerio.load(page);
  return $('td.title a[href*="course-unit-catalogue?codiceMateria="]').toArray().flatMap((a) => {
    const url = $(a).attr('href')!;
    const titre = normalizeText($(a).text());
    return HORS_SUJET.test(titre) ? [] : [{ code: new URL(url).searchParams.get('codiceMateria')!, titre, url }];
  });
}

/** Retire les phrases qui désignent un enseignant par son titre, puis les noms connus. */
export function sansNomsNiTitres(texte: string, noms: readonly string[]): string {
  let net = texte
    .split(/(?<=[.!?])(?<!\b(?:[Pp]rof|Dr)\.)\s+/)
    .filter((p) => !/\b([Pp]rof(essor|\.ssa|\.)?|Dr\.)\s*\p{Lu}/u.test(p))
    .join(' ');
  for (const n of noms) {
    for (const forme of [n, n.split(' ').slice(1).join(' ')]) net = net.replace(new RegExp(`(?<![\\p{L}])${forme}(?![\\p{L}])`, 'gu'), '');
  }
  return normalizeText(net.replace(/\(\s*\)/g, ''));
}

export function lireFiche(page: string): (Omit<CoursEurope, 'url' | 'page' | 'niveau'> & { noms: string[] }) | null {
  const $ = cheerio.load(page);
  const m = /^([A-Z0-9]+) - (.+)$/.exec(normalizeText($('h1').first().text()));
  const champ = (nom: string): string =>
    normalizeText($('strong.title').filter((_, e) => normalizeText($(e).text()) === `${nom}:`).first().parent().text().replace(`${nom}:`, ''));
  if (!m || !/2026\/2027/.test($('h2.highlight').first().text()) || !/English/.test(champ('Language'))) return null;
  // Les enseignants liés à la fiche : leurs noms sont retirés du texte.
  const noms = $('a[href*="/sitoweb/"]').toArray().map((a) => normalizeText($(a).text())).filter((n) => n.includes(' '));
  const rubrique = (nom: string): string => {
    const suite = $('.description-text h2').filter((_, e) => normalizeText($(e).text()) === nom).first().nextUntil('h2');
    suite.find('br').replaceWith(' ');
    suite.find('p, li, div').append(' ');
    return sansNomsNiTitres(normalizeText(suite.text().replace(/\S+@\S+/g, '')), noms);
  };
  const contenu = rubrique('Course contents');
  const objectifs = rubrique('Learning outcomes');
  const credits = Number(champ('Credits'));
  return {
    noms,
    code: m[1]!,
    titre: m[2]!,
    credits: credits > 0 ? credits : null,
    heures: null,
    description: contenu.length >= 20 ? contenu : objectifs || null,
    plan: contenu.length >= 20 && objectifs ? objectifs : null,
    langues: ['en'],
    langueDescription: 'en',
  };
}

const lecteur: LecteurEurope = {
  universite: 'universita-di-bologna-it',
  preuveLangue: {
    texte: 'Champ « Language: English » de chaque fiche d’enseignement 2026/2027.',
    url: 'https://www.unibo.it/en/study/phd-professional-masters-specialisation-schools-and-other-programmes/course-unit-catalogue?codiceMateria=91248&annoAccademico=2026&codiceCorso=6700&single=True&search=True',
  },
  portee:
    'Cours 2026-2027 des masters en intelligence artificielle, informatique, génie informatique, télécommunications, automatique et électronique. Les heures ne sont pas sur les fiches ; les licences ne sont pas lues.',
  async collecter(lire) {
    const vus = new Map<string, string>();
    for (const plan of PLANS) {
      const page = await lireOuRien(lire, plan);
      if (page) for (const c of lireListe(html(page))) if (!vus.has(c.code)) vus.set(c.code, c.url);
    }
    const cours: CoursEurope[] = [];
    // Un enseignant d'une fiche peut être nommé dans le texte d'une autre.
    const connus = new Set<string>();
    for (const url of [...vus.values()].slice(0, 220)) {
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche) continue;
      const { noms, ...lu } = fiche;
      noms.forEach((n) => connus.add(n));
      cours.push({ ...lu, niveau: 'cycles-superieurs', url, page });
    }
    const net = (t: string | null): string | null => t && sansNomsNiTitres(t, [...connus]);
    return cours.map((c) => ({ ...c, description: net(c.description), plan: net(c.plan) }));
  },
};
export default lecteur;
