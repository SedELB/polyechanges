import * as cheerio from 'cheerio';
import { texte } from '../commun.js';

/** Un cours tel que la page du programme le publie (fiche sous la ligne du cours). */
export interface CoursPage {
  sigle: string;
  titre: string;
  credits: number | null;
  /** Triplet horaire tel que publié, espaces retirées (ex. « 3-1.5-4.5 », « .5-0-2.5 »). */
  heures: string | null;
  /** Texte « Préalables(s) : » tel que publié, sans l'intitulé ; vide s'il n'y en a pas. */
  prealables: string;
  /** Texte « Corequis : » tel que publié, sans l'intitulé ; vide s'il n'y en a pas. */
  corequis: string;
  /** Description officielle (paragraphe du cours, sans les liens ni intitulés). */
  description: string;
  /** Lien « Voir la fiche du cours » s'il y en a un, sinon la page du programme. */
  lien: string;
}

const SIGLE = /^[A-Z]{3}\d{4}[A-Z]{0,2}$|^STG\d{2}-[A-Z]{3}$/;

/**
 * Lit chaque cours de la page d'un programme de Poly : une ligne `tr.titre` (sigle, titre) suivie de sa fiche
 * `tr.contenu`. Un sigle qui apparaît dans plusieurs sections n'est lu qu'une fois (la fiche est la même).
 */
export function lirePageCours(html: string, urlPage: string): Map<string, CoursPage> {
  const $ = cheerio.load(html);
  const cours = new Map<string, CoursPage>();
  $('tr.titre').each((_, el) => {
    const ligne = $(el);
    const sigle = texte(ligne.children('td.sigle').first().clone().children().remove().end().text());
    const fiche = ligne.next('tr.contenu');
    if (!SIGLE.test(sigle) || fiche.length === 0 || cours.has(sigle)) return;
    const triplet = texte(fiche.find('.triplet').first().text());
    const credits = /Nombre de crédits\s*:\s*(\d+(?:[.,]\d+)?)/.exec(triplet);
    const heures = /\(\s*([\d.,]+)\s*-\s*([\d.,]+)\s*-\s*([\d.,]+)\s*\)/.exec(triplet);
    const champ = (intitule: RegExp): string => {
      let valeur = '';
      fiche.find('.details > div').each((_i, d) => {
        const div = $(d);
        if (intitule.test(texte(div.children('strong').first().text()))) {
          valeur = texte(div.clone().children('strong').remove().end().text());
        }
      });
      return valeur;
    };
    const desc = fiche.find('.desc').first().clone();
    desc.find('.lien-cours, strong').remove();
    const lien = fiche.find('.lien-cours a').first().attr('href');
    cours.set(sigle, {
      sigle,
      titre: texte(ligne.children('td.titre').first().text()),
      credits: credits ? Number(credits[1].replace(',', '.')) : null,
      heures: heures ? `${heures[1]}-${heures[2]}-${heures[3]}` : null,
      prealables: champ(/^Préalables?/i),
      corequis: champ(/^Corequis/i),
      description: texte(desc.text()),
      lien: lien ? new URL(lien, urlPage).href : urlPage,
    });
  });
  return cours;
}
