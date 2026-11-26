// Régénère la liste `urls` de data/sources/kth-se.json à partir de la recherche de cours de KTH
// (www.kth.se/student/kurser/sokkurs, option « cours donnés en anglais »). À lancer à la main :
// npx tsx pipeline/readers/kth-se.discover.ts
// robots.txt de www.kth.se (consulté le 26 nov. 2026) : /student/kurser/ n'est pas interdit.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createPoliteFetcher, type PoliteFetcher } from '../fetch/politeFetch.js';

const SEARCH = 'https://www.kth.se/student/kurser/intern-api/sok/en';
const COURSE_PAGE = 'https://www.kth.se/student/kurser/kurs/';

/**
 * Préfixes de codes retenus (informatique, génie électrique et informatique, mathématiques) : D* (informatique),
 * I* (TIC), E* (génie électrique), SF (mathématiques). La recherche exige au moins 3 caractères : on interroge
 * chaque préfixe suivi de 1 (premier cycle) et de 2 (deuxième cycle).
 */
export const CODE_PREFIXES = ['DD', 'DH', 'DT', 'ID', 'IK', 'IL', 'II', 'EI', 'EL', 'EP', 'EQ', 'EH', 'EJ', 'EK', 'EG', 'SF'];
export const CYCLES = ['1', '2'] as const;

export interface SearchResult {
  kod?: string;
  benamning?: string;
  courseHasNoInstances?: boolean;
}

export function searchUrl(pattern: string): string {
  return `${SEARCH}?pattern=${encodeURIComponent(pattern)}&showOptions%5B%5D=onlyEnglish`;
}

export function courseUrl(code: string): string {
  return `${COURSE_PAGE}${code}?l=en`;
}

/** Codes retenus d'une réponse : code du préfixe interrogé, au moins une occurrence, pas un projet de fin d'études. */
export function codesFromSearch(json: unknown, pattern: string): string[] {
  const results = (json as { searchData?: { results?: SearchResult[] } })?.searchData?.results;
  if (!Array.isArray(results)) throw new Error(`Réponse de la recherche KTH illisible pour « ${pattern} »`);
  return results
    .filter((r) => typeof r.kod === 'string' && r.kod.startsWith(pattern))
    .filter((r) => r.courseHasNoInstances !== true)
    .filter((r) => !/degree project|thesis/i.test(r.benamning ?? ''))
    .map((r) => r.kod as string);
}

export async function discoverUrls(fetcher: PoliteFetcher): Promise<string[]> {
  const codes = new Set<string>();
  for (const prefix of CODE_PREFIXES) {
    for (const cycle of CYCLES) {
      const pattern = `${prefix}${cycle}`;
      const res = await fetcher.get(searchUrl(pattern));
      for (const code of codesFromSearch(JSON.parse(new TextDecoder('utf-8').decode(res.body)), pattern)) codes.add(code);
    }
  }
  return [...codes].sort().map(courseUrl);
}

async function main(): Promise<void> {
  const path = 'data/sources/kth-se.json';
  const urls = await discoverUrls(createPoliteFetcher());
  const source = JSON.parse(readFileSync(path, 'utf8'));
  source.urls = urls;
  writeFileSync(path, JSON.stringify(source, null, 2) + '\n');
  console.log(`${urls.length} adresses écrites dans ${path}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
