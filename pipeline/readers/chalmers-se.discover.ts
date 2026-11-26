// Régénère la liste `urls` de data/sources/chalmers-se.json à partir des pages « Programme overview » de Chalmers
// (programmes d'informatique et de génie logiciel, toutes les années, 2026/2027). À lancer à la main :
// npx tsx pipeline/readers/chalmers-se.discover.ts
// robots.txt de www.chalmers.se (consulté le 26 nov. 2026) : tout permis sauf /sok/ et /en/search/.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import * as cheerio from 'cheerio';
import { createPoliteFetcher, type PoliteFetcher } from '../fetch/politeFetch.js';
import { ACADEMIC_YEAR } from './chalmers-se.js';

const BASE = 'https://www.chalmers.se/en/education/your-studies/find-course-and-programme-syllabi';

/**
 * Programmes lus, avec leur nombre d'années : TKITE (Software Engineering, premier cycle), TKDAT (Computer
 * Engineering, premier cycle), MPSOF (Software Engineering and Technology), MPALG (Computer Science - Algorithms,
 * Languages and Logic), MPCSC (Computer Systems and Cybersecurity), MPDSC (Data Science and AI), MPIDE
 * (Interaction Design and Technologies), MPHPC (High-Performance Computer Systems).
 */
export const PROGRAMMES: Record<string, number> = {
  TKITE: 3,
  TKDAT: 3,
  MPSOF: 2,
  MPALG: 2,
  MPCSC: 2,
  MPDSC: 2,
  MPIDE: 2,
  MPHPC: 2,
};

export const programmeUrl = (code: string, year: number): string =>
  `${BASE}/programme-overview/${code}/?acYear=${ACADEMIC_YEAR}&year=${year}`;

export const syllabusUrl = (code: string): string => `${BASE}/course-syllabus/${code}/?acYear=${ACADEMIC_YEAR}`;

/** Projets de fin d'études, mémoires et stages : jamais retenus (comme pour KTH et l'EPFL). */
const EXCLUDED_TITLE = /\b(thesis|degree project|bachelor'?s project|internship)\b/i;

/** Codes des cours cités par une page de programme (liens « course-syllabus/<code>/ »), sans projets ni mémoires. */
export function programmeCourses(html: string): string[] {
  const $ = cheerio.load(html);
  const codes = new Set<string>();
  $('a[href*="/course-syllabus/"]').each((_, a) => {
    const code = ($(a).attr('href') ?? '').match(/\/course-syllabus\/([A-Z0-9]+)\//)?.[1];
    if (code && !EXCLUDED_TITLE.test($(a).text())) codes.add(code);
  });
  return [...codes];
}

export async function discoverUrls(fetcher: PoliteFetcher): Promise<string[]> {
  const codes = new Set<string>();
  for (const [programme, years] of Object.entries(PROGRAMMES)) {
    for (let year = 1; year <= years; year++) {
      const res = await fetcher.get(programmeUrl(programme, year));
      for (const code of programmeCourses(new TextDecoder('utf-8').decode(res.body))) codes.add(code);
    }
  }
  if (codes.size === 0) throw new Error('Programmes Chalmers : aucun cours trouvé');
  return [...codes].sort().map(syllabusUrl);
}

async function main(): Promise<void> {
  const path = 'data/sources/chalmers-se.json';
  const urls = await discoverUrls(createPoliteFetcher());
  const source = JSON.parse(readFileSync(path, 'utf8'));
  source.urls = urls;
  writeFileSync(path, JSON.stringify(source, null, 2) + '\n');
  console.log(`${urls.length} adresses écrites dans ${path}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
