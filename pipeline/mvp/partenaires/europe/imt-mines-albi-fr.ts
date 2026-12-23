/**
 * IMT Mines Albi : le catalogue « synapses », comme Télécom Paris. Le cursus ingénieur est francophone ; les modules des
 * « English Tracks » se donnent en anglais.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, type CoursEurope, type LecteurEurope } from './modele.js';
import { langueTexte, lireFiche } from './telecom-paris-fr.js';

const BASE = 'https://synapses.mines-albi.fr';
const LISTE = `${BASE}/catalogue/2026-2027/diplome/4/INGE-diplome-d-ingenieur-imt-mines-albi`;
const CURSUS = 'https://www.imt-mines-albi.fr/en/fr/integrer-la-formation-ingenieur-generaliste-imt-mines-albi-avec-un-diplome-etranger';
const ENGLISH = 'https://www.imt-mines-albi.fr/sites/default/files/2026-06/ENGLISH-TRACKS-V0906-WEB.pdf';
const UTILE = /informati|algorithm|programm|math|statist|proba|analyse-.*donnees|sciences-des-donnees|bases-de-don|big-data|signal|image|securite|web|optimi|logiciel|-ia-|numeri|automati|robot|objet|business-intelligence|data-challenge|systeme-d-information/i;
/** Projets, droit, mécanique et thermique. */
const HORS = /-projetsi|droit|materiaux-pour|bases-des-materiaux|structures-mecaniques|mecanique-au-modele|batiment|fluides|chaleur|froid|solar|convermontecarlo/i;

export function lireListe(page: string): string[] {
  const $ = cheerio.load(page);
  const liens = $('a[href*="/ue/"]').toArray().map((a) => $(a).attr('href')!.split('?')[0]!);
  const utiles = liens.filter((l) => l.startsWith('/catalogue/2026-2027/') && l.includes('/MOD-'));
  return [...new Set(utiles)].filter((l) => UTILE.test(l.split('/').at(-1)!) && !HORS.test(l.split('/').at(-1)!)).sort();
}

const lecteur: LecteurEurope = {
  universite: 'imt-mines-albi-fr',
  preuveLangue: {
    texte: '« exchange partnership (French-speaking curriculum) » ; modules des « English Tracks » (brochure) en anglais',
    url: CURSUS,
  },
  portee:
    'Modules 2026-2027 d’informatique, mathématiques et automatique du diplôme d’ingénieur, sans les projets. Les modules ' +
    `indiqués « English Track » sont notés en anglais (${ENGLISH}).`,
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const lien of lireListe(html(await lire(LISTE)))) {
      const url = `${BASE}${lien}`;
      const page = await lireOuRien(lire, url);
      if (!page) continue;
      const source = html(page);
      const langue = /english track/i.test(source) ? 'Anglais' : 'Français';
      const publiee = source.includes('class="langues-occurrence"');
      const fiche = lireFiche(publiee ? source : `${source}<div class="langues-occurrence"><p>${langue}</p></div>`);
      if (!fiche) continue;
      // IFIE1 et IFIA1 : première année du cycle ingénieur (niveau licence).
      const niveau = /\/MOD-IFI[AE]1-/.test(lien) ? ('premier-cycle' as const) : ('cycles-superieurs' as const);
      cours.push({ ...fiche, niveau, langueDescription: langueTexte(fiche.description ?? ''), url, page });
    }
    return cours;
  },
};

export default lecteur;
