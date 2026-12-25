/**
 * FIB (UPC, Barcelone) : le catalogue des cours pour étudiants en échange donne la langue de chaque cours ; la fiche
 * (version anglaise) publie la présentation, le contenu et les heures par semaine.
 */
import * as cheerio from 'cheerio';
import { heuresParSemaine, html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';
import { texteBloc } from './upc.js';

const CATALOGUE = 'https://mobility.fib.upc.edu/course_catalogue/';
/** Langues, travaux de fin d'études, stages. */
const HORS_SUJET = /thesis|internship|\bspanish\b|\bcatalan\b|final (degree|master)/i;

export interface LigneFib {
  code: string;
  titre: string;
  credits: number | null;
  url: string;
  niveau: 'premier-cycle' | 'cycles-superieurs';
}

/** Cours dont une ligne du catalogue dit qu'ils se donnent en anglais ; les cours réservés à la bio-informatique sont écartés. */
export function lireCatalogueFib(source: string): LigneFib[] {
  const $ = cheerio.load(source);
  return $('tbody')
    .toArray()
    .flatMap((groupe) => {
      const diplome = $(groupe).find('h2').first().text();
      if (/Bioinformatics/i.test(diplome)) return [];
      const niveau = /^\s*Master/i.test(diplome) ? ('cycles-superieurs' as const) : ('premier-cycle' as const);
      return $(groupe)
        .find('tr')
        .toArray()
        .flatMap((tr) => {
          const td = $(tr).children('td');
          const url = td.eq(0).find('a').attr('href');
          const titre = normalizeText(td.eq(0).text());
          const code = normalizeText(td.eq(1).text());
          if (!url || !code || !/English/i.test(td.eq(8).text()) || HORS_SUJET.test(titre)) return [];
          return [{ code, titre, credits: Number(normalizeText(td.eq(3).text())) || null, url, niveau }];
        });
    });
}

export function lireFiche(source: string): { heures: string | null; description: string | null; plan: string | null } {
  const $ = cheerio.load(source);
  const heures = new Map(
    $('#hores_setmanals b')
      .toArray()
      .map((b) => [normalizeText($(b).text()), Number(normalizeText($(b).parent().next().text()))]),
  );
  const contenu = $('#continguts li')
    .toArray()
    .map((li) => texteBloc($(li).html() ?? '').replace(/\n/, ': ').replace(/\n/g, ' '))
    .join('\n');
  return {
    heures: heuresParSemaine(heures.get('Theory') ?? 0, heures.get('Problems') ?? 0, heures.get('Laboratory') ?? 0),
    description: texteBloc($('#descripcio').html() ?? '') || null,
    plan: contenu || null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es',
  preuveLangue: { texte: 'Colonne « Language » du catalogue des cours pour les étudiants en échange (FIB).', url: CATALOGUE },
  portee:
    "Cours du catalogue d'échange de la FIB (licences et masters) offerts en anglais ; les cours réservés à la bio-informatique sont écartés. Les cours dont la fiche est sur www.upc.edu (robots.txt) restent sans description.",
  async collecter(lire) {
    const vus = new Map<string, LigneFib>();
    const catalogue = await lire(CATALOGUE);
    for (const l of lireCatalogueFib(html(catalogue))) if (!vus.has(l.code)) vus.set(l.code, l);
    const cours: CoursEurope[] = [];
    for (const { url, ...l } of vus.values()) {
      // Certaines lignes renvoient aux guides de www.upc.edu, que son robots.txt interdit : cours gardé sans description.
      const page = url.startsWith('https://www.fib.upc.edu/') ? await lireOuRien(lire, url) : null;
      const fiche = page ? lireFiche(html(page)) : { heures: null, description: null, plan: null };
      cours.push({ ...l, ...fiche, langues: ['en'], langueDescription: 'en', url, page: page ?? catalogue });
    }
    return cours;
  },
};
export default lecteur;
