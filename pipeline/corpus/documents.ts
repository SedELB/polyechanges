/**
 * Les documents officiels des universités sans recherche de cours publique : guides et programmes en PDF, listes Excel et
 * pages de département. Chacun est gardé sous `document/<nom>` ou, pour les pages suivies depuis une liste, `page/<adresse>`.
 */
import { gunzipSync } from 'node:zlib';
import { avancer, ouvrirCopies, ouvrirVisite } from './copies.js';

/** Les adresses que donne une page de liste. Avec `puis`, ce sont d'autres listes (diplômes, départements) : la dernière donne les cours. */
export type Extraire = (corps: string, url: string) => string[];
export interface Sources {
  /** nom → adresse d'un document, lu tel quel. */
  documents?: Record<string, string>;
  /** Des pages de liste : les liens qui répondent au motif, ou les adresses que `extraire` y trouve, sont lus à leur tour, une page par cours. */
  listes?: ({ url: string } & ({ liens: RegExp } | { extraire: Extraire; puis?: Extraire[] }))[];
  /** Ce qui prouve qu'une page de cours est arrivée en entier, pour un site qui ne ferme pas ses pages. */
  complet?: (corps: string) => boolean;
  delaiMs?: number;
}

const estHtml = (c: string): boolean => /<\/(?:html|body)>/i.test(c);
/** Certains plans de site sont servis compressés. */
const enClair = (b: Buffer): string => (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8');
/** Une page, un plan du site ou une réponse JSON reçus jusqu'au bout. */
const estComplet = (c: string): boolean => estHtml(c.slice(-3000)) || /<\/(?:urlset|sitemapindex)>\s*(?:<!--[^>]*-->\s*)?$/.test(c) || (/^\s*[[{]/.test(c) && /[\]}]\s*$/.test(c));

export async function telechargerDocuments(universite: string, { documents = {}, listes = [], complet = estComplet, delaiMs = 1500 }: Sources): Promise<void> {
  const copies = ouvrirCopies(universite);
  const visite = ouvrirVisite(copies, { delaiMs });
  await avancer(`${universite} documents`, Object.entries(documents), async ([nom, url]) => {
    await visite.demander(`document/${nom}`, (f) => f.get(url), (c) => c.length > 500 && (!/\.(?:pdf|xlsx)$/i.test(url) || !estHtml(c.slice(-3000))));
  });
  const pages = new Set<string>();
  for (const liste of listes) {
    const { url } = liste;
    const r = await visite.demander(`liste/${url}`, (f) => f.get(url), url.endsWith('.gz') ? () => true : estComplet);
    const corps = enClair(r.corps);
    if ('extraire' in liste) {
      let adresses = [...new Set(liste.extraire(corps, url))];
      for (const suivant of liste.puis ?? []) {
        const trouvees = new Set<string>();
        await avancer(`${universite} listes`, adresses, async (u) => {
          const c = await visite.demander(`liste/${u}`, (f) => f.get(u), estComplet);
          for (const x of suivant(enClair(c.corps), u)) trouvees.add(x);
        });
        adresses = [...trouvees];
      }
      for (const u of adresses) pages.add(u);
      continue;
    }
    const { liens } = liste;
    for (const m of corps.matchAll(/href=["']([^"']+)["']/g)) {
      const cible = new URL(m[1]!.replaceAll('&amp;', '&'), url).href.replace(/#.*$/, '');
      if (liens.test(cible)) pages.add(cible);
    }
  }
  if (pages.size) await avancer(`${universite} pages`, [...pages], async (url) => void (await visite.demander(`page/${url}`, (f) => f.get(url), (c) => (/\.pdf$/i.test(url) ? !estHtml(c.slice(-3000)) : complet(c)))));
  copies.fermer();
}
