// Régénère data/sources/lund-se.json à partir des listes de programmes de l'API LOT de LTH (2026/27). À lancer à la main :
// npx tsx pipeline/readers/lund-se.discover.ts
// api.lth.lu.se : pas de robots.txt (404, 26 nov. 2026) ; kurser.lth.se : « Allow: / », seul /lot-old/ interdit.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createPoliteFetcher, type PoliteFetcher } from '../fetch/politeFetch.js';
import { exchangeInfo, programmeApiUrl, syllabusUrl } from './lund-se.js';

/**
 * Programmes lus (liste https://api.lth.lu.se/lot/courses/programmes) : D (Computer Science and Engineering),
 * C (Information and Communication Engineering), MMSR (Master's programme in Machine Learning, Systems and Control),
 * MVAR (Master's Programme in Virtual Reality and Augmented Reality).
 */
export const PROGRAMMES = ['D', 'C', 'MMSR', 'MVAR'] as const;

/**
 * Adresses de la source : d'abord les listes de programmes (le lecteur y lit l'ouverture aux étudiants d'échange et
 * les trimestres), puis le plan de cours de chaque cours ouvert aux étudiants d'échange, hors projets de fin d'études.
 */
export async function discoverUrls(fetcher: PoliteFetcher): Promise<string[]> {
  const lists = [];
  for (const programme of PROGRAMMES) {
    const url = programmeApiUrl(programme);
    const res = await fetcher.get(url);
    lists.push({ url, body: Buffer.from(res.body), contentType: 'application/json' });
  }
  const codes = [...exchangeInfo(lists)].filter(([, info]) => info.suitable).map(([code]) => code);
  if (codes.length === 0) throw new Error('Programmes LTH : aucun cours ouvert aux étudiants d’échange');
  return [...lists.map((l) => l.url), ...codes.sort().map(syllabusUrl)];
}

async function main(): Promise<void> {
  const path = 'data/sources/lund-se.json';
  const urls = await discoverUrls(createPoliteFetcher());
  const source = { id: 'lund-se', universityId: 'lunds-universitet-se', kind: 'html', reader: 'lund-se', urls };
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
