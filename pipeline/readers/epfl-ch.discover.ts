// Régénère la liste `urls` de data/sources/epfl-ch.json à partir du plan du site du livret des cours de l'EPFL
// (https://edu.epfl.ch/sitemap.xml, pages anglaises seulement). À lancer à la main :
// npx tsx pipeline/readers/epfl-ch.discover.ts
// robots.txt de edu.epfl.ch (consulté le 26 nov. 2026) : seul /export est interdit ; il annonce ce plan du site.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createPoliteFetcher, type PoliteFetcher } from '../fetch/politeFetch.js';

export const SITEMAP = 'https://edu.epfl.ch/sitemap.xml';
const COURSE_PAGE = 'https://edu.epfl.ch/coursebook/en/';

/** Sections retenues : informatique (CS), systèmes de communication (COM), génie électrique (EE). */
export const CODE_PREFIXES = ['CS', 'COM', 'EE'];

/**
 * Projets encadrés individuellement, qui ne sont pas des cours : projets de master, stages, projets de recherche
 * et projets de semestre (titre qui commence par « Project »), repérés par le titre que porte l'adresse.
 * Gardés : les cours dont le titre finit par « project » (ex. Interactive Theorem Proving Project, Transdisciplinary project).
 */
const NOT_A_COURSE = /\/en\/(?:project-|.*(?:master-project|internship|research-project))/;

export function isNotACourse(url: string): boolean {
  return NOT_A_COURSE.test(url);
}

/** Adresses anglaises du livret dont le code (fin de l'adresse) commence par un préfixe retenu, triées et sans doublon. */
export function courseUrlsFromSitemap(xml: string): string[] {
  const urls = new Set<string>();
  for (const [, loc] of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    if (!loc.startsWith(COURSE_PAGE)) continue;
    const code = loc.match(/-([A-Z]{2,6})-[A-Z0-9]{2,6}$/);
    if (code && CODE_PREFIXES.includes(code[1]) && !isNotACourse(loc)) urls.add(loc);
  }
  if (urls.size === 0) throw new Error('Plan du site EPFL illisible : aucun cours retenu');
  return [...urls].sort();
}

export async function discoverUrls(fetcher: PoliteFetcher): Promise<string[]> {
  const res = await fetcher.get(SITEMAP);
  return courseUrlsFromSitemap(new TextDecoder('utf-8').decode(res.body));
}

async function main(): Promise<void> {
  const path = 'data/sources/epfl-ch.json';
  const urls = await discoverUrls(createPoliteFetcher());
  const source = JSON.parse(readFileSync(path, 'utf8'));
  source.urls = urls;
  writeFileSync(path, JSON.stringify(source, null, 2) + '\n');
  console.log(`${urls.length} adresses écrites dans ${path}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
