// Régénère data/sources/uppsala-se.json à partir du plan du site d'Uppsala (pages-dynamic-*.xml). À lancer à la main :
// npx tsx pipeline/readers/uppsala-se.discover.ts
// robots.txt de www.uu.se (26 nov. 2026) : /en/study/ et /sitemaps/ ne sont pas interdits.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createPoliteFetcher, type PoliteFetcher } from '../fetch/politeFetch.js';
import { courseUrl, currentSyllabusUrl, exchangeOffer } from './uppsala-se.js';

/**
 * Préfixes de codes retenus (Department of Information Technology) : 1DL (informatique), 1DT (systèmes
 * informatiques), 1TD (calcul scientifique), 1MD (interaction humain-machine et science des données).
 */
export const PREFIXES = ['1DL', '1DT', '1TD', '1MD'] as const;

const SITEMAP_INDEX = 'https://www.uu.se/sitemaps/index.xml';

/** Codes des pages de cours anglaises (`/en/study/course?query=<CODE>`) aux préfixes retenus, triés, sans doublon. */
export function codesFromSitemap(xmls: string[]): string[] {
  const codes = new Set<string>();
  for (const xml of xmls) {
    for (const m of xml.matchAll(/<loc>https:\/\/www\.uu\.se\/en\/study\/course\?query=([0-9A-Z]{6})<\/loc>/g)) {
      if (PREFIXES.some((p) => m[1].startsWith(p))) codes.add(m[1]);
    }
  }
  return [...codes].sort();
}

/**
 * Adresses de la source : pour chaque cours ayant une occurrence « For exchange students » en 2026/27, sa page de
 * cours puis son plan de cours en vigueur (le lecteur lit l'ouverture et les trimestres sur la première).
 */
export async function discoverUrls(fetcher: PoliteFetcher): Promise<string[]> {
  const index = (await fetcher.get(SITEMAP_INDEX)).body.toString();
  const maps = [...index.matchAll(/<loc>(https:\/\/www\.uu\.se\/sitemaps\/pages-dynamic-\d+\.xml)<\/loc>/g)].map((m) => m[1]);
  const xmls = [];
  for (const url of maps) xmls.push((await fetcher.get(url)).body.toString());
  const urls: string[] = [];
  for (const code of codesFromSitemap(xmls)) {
    const url = courseUrl(code);
    const page = { url, body: Buffer.from((await fetcher.get(url)).body), contentType: 'text/html' };
    const syllabus = currentSyllabusUrl(page);
    if (exchangeOffer(page).offer && syllabus) urls.push(url, syllabus);
  }
  if (urls.length === 0) throw new Error('Uppsala : aucun cours ouvert aux étudiants d’échange');
  return urls;
}

async function main(): Promise<void> {
  const path = 'data/sources/uppsala-se.json';
  const urls = await discoverUrls(createPoliteFetcher());
  const source = { id: 'uppsala-se', universityId: 'uppsala-universitet-se', kind: 'html', reader: 'uppsala-se', urls };
  try {
    Object.assign(source, { ...JSON.parse(readFileSync(path, 'utf8')), urls });
  } catch {
    // première découverte : fichier absent
  }
  writeFileSync(path, JSON.stringify(source, null, 2) + '\n');
  console.log(`${urls.length} adresses écrites dans ${path}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
