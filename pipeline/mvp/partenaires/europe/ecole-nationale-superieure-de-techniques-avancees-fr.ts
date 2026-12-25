/**
 * ENSTA : le catalogue « synapses », comme Télécom Paris. Peu de fiches publient leur langue : la fiche d’information
 * officielle dit que la 1re et la 2e année (numéros 3xxx et 4xxx) se donnent en français, la 3e en français ou en anglais.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, type CoursEurope, type LecteurEurope } from './modele.js';
import { langueTexte, lireFiche } from './telecom-paris-fr.js';

const BASE = 'https://synapses.ensta-paris.fr';
const LISTE = `${BASE}/catalogue/2026-2027/diplome/2/DIPINGENSTA-diplome-d-ingenieur-de-l-ecole-nationale-superieure-de-techniques-avancees-institut-polytechnique-de-paris`;
/** UE propres à l’ENSTA (suffixe TA) en informatique, mathématiques appliquées, électronique et mathématiques. */
const UE = /\/ue\/\d+\/(APM|CSC|ECE|FMA)-\w+-TA-/;
const HORS = /projet|project|stage|-IT-/;
const FICHE_ECOLE = 'https://www.ensta.fr/sites/default/files/content/sidebar/documents/ENSTA%20FACT%20SHEET%202026-27%20Free%20Movers_0.pdf';

/** Après ces mentions : tableau des UE liées (avec leurs responsables), liens et consignes. */
const propre = (t: string | null): string | null =>
  t && (t.split(/Unités constitutives|Lien vers le site|Espace pédagogique|Consignes BYOD/)[0]!.replace(/www\.\S+/g, '').trim() || null);

export function lireListe(page: string): string[] {
  const $ = cheerio.load(page);
  const liens = $('a[href*="/ue/"]').toArray().map((a) => $(a).attr('href')!.split('?')[0]!);
  return [...new Set(liens)].filter((l) => l.startsWith('/catalogue/2026-2027/') && UE.test(l) && !HORS.test(l)).sort();
}

const lecteur: LecteurEurope = {
  universite: 'ecole-nationale-superieure-de-techniques-avancees-fr',
  preuveLangue: {
    texte: '« Year 1 at ENSTA (in French) », « Year 2 at ENSTA (in French) » ; en 3e année, la rubrique « Langues » de la fiche',
    url: FICHE_ECOLE,
  },
  portee:
    'UE 2026-2027 de l’ENSTA (Palaiseau) en informatique, mathématiques appliquées et électronique, sans les projets ni les UE ' +
    'des écoles voisines. En 3e année, seules les UE dont la fiche publie la langue sont gardées.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const lien of lireListe(html(await lire(LISTE)))) {
      const url = `${BASE}${lien}`;
      const page = await lireOuRien(lire, url);
      if (!page) continue;
      const source = html(page);
      // Sans langue publiée, la règle de l’école vaut pour la 1re et la 2e année seulement.
      const regle = /\/(APM|CSC|ECE|FMA)-[34]/.test(lien) && !source.includes('class="langues-occurrence"');
      const fiche = lireFiche(regle ? `${source}<div class="langues-occurrence"><p>Français</p></div>` : source);
      if (!fiche) continue;
      // Numéro 4xxx ou 5xxx : 2e et 3e années du cycle ingénieur.
      const niveau = /^[A-Z]{3}[-_][45]/.test(fiche.code) ? ('cycles-superieurs' as const) : null;
      const description = propre(fiche.description);
      cours.push({ ...fiche, description, plan: propre(fiche.plan), niveau, langueDescription: langueTexte(description ?? ''), url, page });
    }
    return cours;
  },
};

export default lecteur;
