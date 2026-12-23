/** École polytechnique : catalogue synapses, de la même forme que celui de Télécom Paris (même lecture des fiches). */
import * as cheerio from 'cheerio';
import { html, lireOuRien, type LecteurEurope } from './modele.js';
import { langueTexte, lireFiche } from './telecom-paris-fr.js';

const BASE = 'https://synapses.polytechnique.fr';
const DIPLOMES = `${BASE}/catalogue/2026-2027/diplome`;
const BACHELOR = `${DIPLOMES}/12/BX-bachelor-of-science-de-l-ecole-polytechnique`;
const INGENIEUR = `${DIPLOMES}/1/X-titre-d-ingenieur-diplome-de-l-ecole-polytechnique`;
/** Informatique, mathématiques appliquées, électronique, mathématiques ; sans projets, stages ni modules de recherche. */
const UE = /\/ue\/\d+\/(APM|CSC|ECE|FMA)[^/]*$/;
const HORS = /projet|project|stage|modal|thesis|internship|formation-preparatoire|challenge|data-camp|seminaire|seminar/i;

export function lireListe(page: string): string[] {
  const $ = cheerio.load(page);
  const liens = $('a[href*="/ue/"]').toArray().map((a) => $(a).attr('href')!.split('?')[0]!);
  return [...new Set(liens)].filter((l) => UE.test(l) && !HORS.test(l)).sort();
}

const lecteur: LecteurEurope = {
  universite: 'ecole-polytechnique-fr',
  preuveLangue: { texte: 'Rubrique « Langues » de chaque fiche d’UE (par exemple « Langues : Anglais »)', url: BACHELOR },
  portee:
    'UE 2026-2027 d’informatique, mathématiques et électronique du Bachelor of Science et du cycle ingénieur, sans projets ni stages. ' +
    'Seules les UE dont la fiche publie la langue sont gardées.',
  async collecter(lire) {
    const bachelor = lireListe(html(await lire(BACHELOR)));
    const liens = [...new Set([...bachelor, ...lireListe(html(await lire(INGENIEUR)))])];
    const cours = [];
    for (const lien of liens) {
      const url = `${BASE}${lien}`;
      // Une fiche qui ne répond pas ne doit pas faire perdre les autres.
      const page = await lireOuRien(lire, url).catch((e: unknown) => (console.error(`${url} : ${String(e)}`), null));
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche) continue;
      // Codes 1 à 3 du Bachelor : premier cycle ; codes 5 : 3e année du cycle ingénieur (bac+5).
      const niveau = bachelor.includes(lien) ? ('premier-cycle' as const) : /^[A-Z]{3}_5/.test(fiche.code) ? ('cycles-superieurs' as const) : null;
      cours.push({ ...fiche, niveau, langueDescription: langueTexte(fiche.description ?? ''), url, page });
    }
    return cours;
  },
};

export default lecteur;
