// Régénère la liste `urls` de data/sources/aalto-fi.json à partir de la recherche publique de Sisu (API JSON kori),
// pour les cours d'informatique (CS-) de l'année 2026-2027. À lancer à la main :
// npx tsx pipeline/readers/aalto-fi.discover.ts
// sisu.aalto.fi n'a pas de robots.txt (404, consulté le 26 nov. 2026) ; l'API répond sans connexion.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createPoliteFetcher, type PoliteFetcher } from '../fetch/politeFetch.js';
import { CURRICULUM_PERIOD_ID } from './aalto-fi.js';

const API = 'https://sisu.aalto.fi/kori/api';
/** La recherche rend au plus 100 résultats par page. */
const PAGE_SIZE = 100;

export function searchUrl(start: number): string {
  const params = new URLSearchParams({
    uiLang: 'en',
    universityOrgId: 'aalto-university-root-id',
    curriculumPeriodId: CURRICULUM_PERIOD_ID,
    fullTextQuery: 'CS-',
    limit: String(PAGE_SIZE),
    start: String(start),
  });
  return `${API}/course-unit-search?${params}`;
}

export const courseUnitUrl = (id: string): string => `${API}/course-units/${encodeURIComponent(id)}`;

/**
 * Cours retenus : codes CS-A (premier cycle, base), CS-C (premier cycle) et CS-E (deuxième cycle) suivis de chiffres.
 * Écartés : CS-L (études doctorales), CS-EJ et CS-AJ (formation continue, souvent en finnois).
 */
const KEPT_CODE = /^CS-[ACE]\d{3,6}$/;

interface SearchPage {
  total?: number;
  searchResults?: { id?: string; code?: string }[];
}

/** Identifiants de fiche des cours retenus d'une page de recherche, avec le total annoncé. */
export function keptUnits(page: SearchPage): { total: number; units: { id: string; code: string }[] } {
  if (!Array.isArray(page.searchResults)) throw new Error('Recherche Sisu illisible : pas de searchResults');
  const units = page.searchResults
    .filter((r): r is { id: string; code: string } => typeof r.id === 'string' && typeof r.code === 'string')
    .filter((r) => KEPT_CODE.test(r.code))
    .map(({ id, code }) => ({ id, code }));
  return { total: page.total ?? 0, units };
}

export async function discoverUrls(fetcher: PoliteFetcher): Promise<string[]> {
  const byCode = new Map<string, string>();
  for (let start = 0; ; start += PAGE_SIZE) {
    const res = await fetcher.get(searchUrl(start));
    const { total, units } = keptUnits(JSON.parse(new TextDecoder('utf-8').decode(res.body)));
    for (const u of units) if (!byCode.has(u.code)) byCode.set(u.code, courseUnitUrl(u.id));
    if (start + PAGE_SIZE >= total) break;
  }
  if (byCode.size === 0) throw new Error('Recherche Sisu : aucun cours retenu');
  return [...byCode.keys()].sort().map((code) => byCode.get(code)!);
}

async function main(): Promise<void> {
  const path = 'data/sources/aalto-fi.json';
  const urls = await discoverUrls(createPoliteFetcher());
  const source = JSON.parse(readFileSync(path, 'utf8'));
  source.urls = urls;
  writeFileSync(path, JSON.stringify(source, null, 2) + '\n');
  console.log(`${urls.length} adresses écrites dans ${path}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
