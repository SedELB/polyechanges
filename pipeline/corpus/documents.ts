/**
 * Les documents officiels des universités sans recherche de cours publique : guides et programmes en PDF, listes Excel et
 * pages de département. Chacun est gardé sous `document/<nom>` ou, pour les pages suivies depuis une liste, `page/<adresse>`.
 */
import { avancer, ouvrirCopies, ouvrirVisite } from './copies.js';

export interface Sources {
  /** nom → adresse d'un document, lu tel quel. */
  documents?: Record<string, string>;
  /** Des pages de liste : les liens qui répondent au motif sont lus à leur tour, une page par cours. */
  listes?: { url: string; liens: RegExp }[];
  delaiMs?: number;
}

const estHtml = (c: string): boolean => /<\/(?:html|body)>/i.test(c);

export async function telechargerDocuments(universite: string, { documents = {}, listes = [], delaiMs = 1500 }: Sources): Promise<void> {
  const copies = ouvrirCopies(universite);
  const visite = ouvrirVisite(copies, { delaiMs });
  await avancer(`${universite} documents`, Object.entries(documents), async ([nom, url]) => {
    await visite.demander(`document/${nom}`, (f) => f.get(url), (c) => c.length > 500 && (!/\.(?:pdf|xlsx)$/i.test(url) || !estHtml(c.slice(-3000))));
  });
  const pages = new Set<string>();
  for (const { url, liens } of listes) {
    const r = await visite.demander(`liste/${url}`, (f) => f.get(url), estHtml);
    for (const m of r.corps.toString('utf8').matchAll(/href=["']([^"']+)["']/g)) {
      const cible = new URL(m[1]!.replaceAll('&amp;', '&'), url).href.replace(/#.*$/, '');
      if (liens.test(cible)) pages.add(cible);
    }
  }
  if (pages.size) await avancer(`${universite} pages`, [...pages], async (url) => void (await visite.demander(`page/${url}`, (f) => f.get(url), (c) => estHtml(c.slice(-3000)) !== /\.pdf$/i.test(url))));
  copies.fermer();
}
