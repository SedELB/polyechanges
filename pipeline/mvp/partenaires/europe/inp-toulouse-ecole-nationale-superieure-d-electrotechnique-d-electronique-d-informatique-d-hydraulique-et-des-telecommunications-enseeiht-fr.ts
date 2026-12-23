/**
 * ENSEEIHT (Toulouse INP) : le catalogue en ligne (Ametys ODF) ; la page du diplôme Informatique et
 * Télécommunications liste les UE et leurs matières, une page chacune.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';
import { langueTexte } from './telecom-paris-fr.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://formations.enseeiht.fr';
const DIPLOME =
  `${BASE}/enseeiht/en/index/diplome-d-ingenieur-FI/ingenieur-enseeiht-informatique-et-telecommunications-M34Z6WPP/` +
  'ingenieur-enseeiht-informatique-et-telecommunications-M34Z6WXB';
const PREUVE = 'https://www.inp-toulouse.fr/en/international/international-students/training.html';
/** Langues, sports, sciences humaines, gestion, projets et stages. */
const HORS =
  /anglais|english|spanish|portuguese|chinese|italian|japonese|russian|german|french|second.language|nd.language|LSF|FSL|sports|soft.and.human|SHS|leadership|entrepreneu?r?ship|citizenship|managership|management-(part|p\d)|project|projet|stage|internship|soutien|element-a-choix|general.training|formation.generale|soft.skills|pfe/i;

/** Adresses des UE et matières du diplôme, sans les rubriques écartées. */
export function lireDiplome(page: string): string[] {
  const $ = cheerio.load(page);
  const prefixe = `${new URL(DIPLOME).pathname}/`;
  const liens = $('a[href$=".html"]').toArray().map((a) => new URL($(a).attr('href')!, BASE).pathname);
  return [...new Set(liens)]
    .filter((l) => l.startsWith(prefixe) && /-[A-Z0-9]{6,10}\.html$/.test(l) && !HORS.test(l.split('/').pop()!) && !/soft-and-human|shs-/i.test(l))
    .map((l) => `${BASE}${l}`);
}

export function lireFiche(page: string): (Pick<CoursLuAsie, 'titre' | 'credits' | 'heures' | 'description' | 'plan'> & { code: string | null }) | null {
  const $ = cheerio.load(page);
  const titre = normalizeText($('h1').first().text());
  if (!titre) return null;
  const rubrique = (nom: RegExp): string => {
    const bloc = $('h2.ametys-section-sub-title').filter((_, h) => nom.test(normalizeText($(h).text()))).first().parent().clone();
    bloc.children('h2').remove();
    bloc.find('style, script, button, a.read-more, .ametys-readmore, [data-toggle]').remove();
    bloc.find('p, li, div, br, h3, h4, tr').before('\n').after('\n');
    return normalizeText(bloc.text().replace(/Read (more|less)/g, ' ').replace(/https?:\/\/\S+|\S+@\S+/g, ''));
  };
  const objectifs = rubrique(/^objectives?$/i);
  const description = rubrique(/^description$/i);
  const tout = normalizeText($('body').text());
  const ects = Number(/ECTS\s*(\d+(?:\.\d+)?)\s*credits?/i.exec(tout)?.[1]);
  const heures = /PLUGINS_ODF_COURSE_NBHOURS_TXT\s*(.+?)\s*(?:Code ELP|Open to|Contacts|$)/.exec(tout)?.[1] ?? null;
  return {
    code: /Code ELP\s*([A-Z0-9]{6,10})\b/.exec(tout)?.[1] ?? null,
    titre,
    credits: ects > 0 ? ects : null,
    heures: heures && heures.length < 80 ? heures : null,
    description: description || objectifs || null,
    plan: description && objectifs ? objectifs : null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr',
  preuveLangue: { texte: 'Toulouse INP, section ENSEEIHT, cours ouverts aux échanges : « All these courses are taught in French »', url: PREUVE },
  portee:
    'Matières (et UE sans matière décrite) du diplôme d’ingénieur Informatique et Télécommunications, lues en anglais ; ' +
    'sans les langues, sciences humaines, projets et stages.',
  async collecter(lire) {
    const adresses = lireDiplome(html(await lire(`${DIPLOME}.html`)));
    // Matières d'abord : une UE n'est gardée que si aucune de ses matières n'est décrite.
    adresses.sort((a, b) => b.split('/').length - a.split('/').length);
    const cours: CoursEurope[] = [];
    const uesDecrites = new Set<string>();
    const vus = new Set<string>();
    for (const url of adresses.slice(0, 290)) {
      if (cours.length >= 200) break;
      if (uesDecrites.has(url.replace(/\.html$/, ''))) continue;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche?.description) continue;
      uesDecrites.add(url.slice(0, url.lastIndexOf('/')));
      const code = fiche.code ?? /-([A-Z0-9]{6,10})\.html$/.exec(url)![1]!;
      const cle = `${fiche.titre.toLowerCase()}|${fiche.description}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      cours.push({
        ...fiche,
        code,
        // Semestres 5 et 6 (codes N5, N6) : première année du cycle ingénieur.
        niveau: /^N[56]/.test(code) ? 'premier-cycle' : /^N([789]|10)/.test(code) ? 'cycles-superieurs' : null,
        langues: ['fr'],
        langueDescription: langueTexte(fiche.description),
        url,
        page,
      });
    }
    return cours;
  },
};

export default lecteur;
