/** Outils communs aux écoles de l'UPC. */
import * as cheerio from 'cheerio';
import { normalizeText } from './modele.js';

/** Texte d'un bloc HTML, une ligne par paragraphe ou élément de liste, sans adresses web ni courriels. */
export function texteBloc(source: string): string {
  const h = source.replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$&\n');
  return cheerio
    .load(h, null, false)
    .text()
    .split('\n')
    .map((l) => normalizeText(l.replace(/\S+@\S+|https?:\/\/\S+/g, '')))
    .filter(Boolean)
    .join('\n');
}
