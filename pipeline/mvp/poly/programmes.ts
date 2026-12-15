import * as cheerio from 'cheerio';
import type { Programme } from '../../../shared/mvp/index.js';
import type { CopieEnregistree } from '../config.js';
import { texte } from '../commun.js';

/**
 * Les programmes de bac proposés dans le profil. La page « Programmes d'études offerts » enregistrée ne contient pas
 * la liste des baccalauréats (preuve : data/preuves/programmes-poly.md) : en attendant que l'utilisateur l'enregistre
 * avec le filtre « Baccalauréat », seul Génie logiciel est publié, lu sur la page de son programme (décision du
 * 14 déc. 2026). Aucun autre programme n'est inventé.
 */
export function lireProgrammeActif(html: string, page: CopieEnregistree, code: string): Programme {
  const $ = cheerio.load(html);
  const titres = $('h1')
    .map((_, h) => texte($(h).text()))
    .get()
    .map((t) => /^Baccalauréat en (.+)$/.exec(t))
    .filter((m): m is RegExpExecArray => m !== null);
  if (titres.length !== 1) throw new Error(`Titre « Baccalauréat en … » introuvable ou ambigu sur ${page.fichier}`);
  return { code, nom: titres[0][1], statut: 'actif', source: { url: page.url, consulteLe: page.consulteLe } };
}
