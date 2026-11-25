import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SITE_DATA_FILES, type SiteData } from '../../../../shared/siteData';
import { countryName } from '../../logic/countries';
import { formatDay } from '../../logic/format';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { AccueilPage } from './AccueilPage';
import { destinations, formatCount, homeFigures, notionCounts, strongestPair } from './figures';

// Les données publiées du site (site/public/data), lues sur le disque comme le site les charge.
const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'public', 'data');
const KEY_OF_FILE: Record<(typeof SITE_DATA_FILES)[number], keyof SiteData> = {
  meta: 'meta',
  universities: 'universities',
  'poly-courses': 'polyCourses',
  'host-courses': 'hostCourses',
  matches: 'matches',
  notions: 'notions',
};
const data = Object.fromEntries(
  SITE_DATA_FILES.map((file) => [KEY_OF_FILE[file], JSON.parse(readFileSync(join(dataDir, `${file}.json`), 'utf8'))]),
) as unknown as SiteData;

describe('accueil sur les données publiées', () => {
  it('les chiffres clés se recoupent avec les fichiers exportés', () => {
    const f = homeFigures(data);
    expect(f.universities).toBe(data.universities.length);
    expect(f.universities).toBeGreaterThan(0);
    expect(f.countries).toHaveLength(new Set(data.universities.map((u) => u.countryCode)).size);
    expect(f.countries.every((code) => countryName(code) !== code)).toBe(true);
    expect(f.catalogsRead).toBeLessThanOrEqual(f.universities);
    expect(f.coursesRead).toBe(data.hostCourses.length);
    expect(f.englishCourses).toBe(data.hostCourses.filter((c) => c.language === 'en').length);
    expect(f.englishCourses).toBeLessThanOrEqual(f.coursesRead);
    // Chaque cours de Poly comparé a sa grille de notions dans l’export, et chaque grille est celle d’un cours comparé.
    expect(f.polyCompared).toBe(data.polyCourses.filter((c) => c.compared).length);
    expect(f.polyCompared).toBe(Object.keys(data.notions).length);
    // Chaque correspondance exportée a ses deux cours : aucune n’est perdue au comptage.
    expect(f.pairs).toBe(data.matches.length);
    expect(f.pairsByLevel.elevee + f.pairsByLevel.moyenne + f.pairsByLevel.faible).toBe(f.pairs);
  });

  it('l’exemple est une paire élevée, celle qui couvre la plus grande part de sa grille, avec une source datée', () => {
    const pair = strongestPair(data)!;
    expect(pair.match.level).toBe('elevee');
    const best = Math.max(...data.matches.filter((m) => m.level === 'elevee').map((m) => m.contentScore));
    expect(pair.match.contentScore).toBe(best);
    const { found, total } = notionCounts(pair.match);
    expect(total).toBe(data.notions[pair.poly.sigle]!.length);
    expect(found / total).toBeCloseTo(pair.match.contentScore, 3);
    expect(pair.course.sourceUrl).toMatch(/^https:\/\//);
    expect(formatDay(pair.course.collectedAt)).toMatch(/^\d{1,2}(er)? [a-zéû]+ \d{4}$/);
  });

  it('chaque université figure une fois, sous son pays', () => {
    const list = destinations(data);
    const ids = list.flatMap((d) => d.universities.map((u) => u.id));
    expect(ids).toHaveLength(data.universities.length);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of list) expect(d.universities.every((u) => u.countryCode === d.countryCode)).toBe(true);
  });

  it('la page rendue montre ces chiffres et cet exemple, sans mot interdit', () => {
    const { container } = render(<AccueilPage data={data} today={new Date()} params={{}} query={new URLSearchParams()} />);
    const f = homeFigures(data);
    const value = (key: string) => container.querySelector(`[data-figure="${key}"] .stat__value`)!.textContent;
    expect(value('universites')).toBe(formatCount(f.universities));
    expect(value('pays')).toBe(formatCount(f.countries.length));
    expect(value('anglais')).toBe(formatCount(f.englishCourses));
    expect(value('poly')).toBe(formatCount(f.polyCompared));
    expect(value('paires')).toBe(formatCount(f.pairs));

    const pair = strongestPair(data)!;
    const example = screen.getByRole('region', { name: 'Exemple réel' });
    expect(within(example).getByText(pair.poly.sigle)).toBeInTheDocument();
    expect(within(example).getByText(pair.course.code)).toBeInTheDocument();
    expect(within(example).getByText(pair.university.name)).toBeInTheDocument();

    const cards = within(screen.getByRole('region', { name: 'Destinations' })).getAllByRole('heading', { level: 3 });
    expect(cards).toHaveLength(f.countries.length);
    expectNoForbiddenWords(container);
  });
});
