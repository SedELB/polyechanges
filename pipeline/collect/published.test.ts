import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from '../db/open.js';
import { upsertUniversity } from '../db/universities.js';
import { lastRun } from '../db/runs.js';
import type { PoliteFetcher } from '../fetch/politeFetch.js';
import type { HostCourseOut } from '../../shared/siteData.js';
import type { University } from '../../shared/types.js';
import { collectUniversity } from './collect.js';
import { PUBLISHED_HOST_COURSES, sourcesToRead } from './published.js';
import { parseSourceFile, type SourceFile } from './sourceFile.js';

const university: University = {
  id: 'snu',
  name: 'SNU',
  moveOnName: 'SNU',
  countryCode: 'KR',
  city: 'Seoul',
  lat: 0,
  lng: 0,
  website: 'https://example.org',
  catalogUrl: null,
  creditSystem: 'local',
  contactHoursPerCredit: null,
  terms: { fall: null, spring: null },
  restrictions: null,
  exchangeContact: null,
  catalogPublic: true,
  provenance: {},
};

const published = (code: string, line: number, extra: Partial<HostCourseOut> = {}): HostCourseOut => ({
  id: line,
  universityId: 'snu',
  code,
  title: `Titre ${code}`,
  description: line === 1 ? '' : `Description de ${code}`,
  credits: 3,
  contactHours: null,
  language: 'en',
  terms: ['fall'],
  level: 'undergrad',
  sourceUrl: 'https://example.org/liste',
  collectedAt: '2026-11-13T02:22:32.941Z',
  sourcePage: 1,
  sourceLine: line,
  snapshotSha256: 'a'.repeat(64),
  ...extra,
});

const savedSource = (): SourceFile =>
  parseSourceFile({ id: 'snu', universityId: 'snu', kind: 'saved', urls: ['https://example.org/liste'], files: ['data/saved/snu/liste.txt'], reader: 'snu' });
const publishedSource = (): SourceFile =>
  parseSourceFile({ id: 'snu-published', universityId: 'snu', kind: 'published', urls: [], reader: 'published', publishedOn: '2026-11-13' });
const manualSource = (): SourceFile => parseSourceFile({ id: 'snu-manuel', universityId: 'snu', kind: 'manual', urls: [], reader: 'manual' });
const pdfSource = (): SourceFile =>
  parseSourceFile({ id: 'snu-catalogue', universityId: 'snu', kind: 'pdf', urls: ['https://example.org/c.pdf'], reader: 'snu-catalog', role: 'enrich' });

const noNetwork = {} as PoliteFetcher;
const NOW = '2026-11-26T19:00:00.000Z';

describe('fiche de source published', () => {
  it('exige une université, une date et aucune adresse ; publishedOn ne vaut que pour elle', () => {
    expect(publishedSource().publishedOn).toBe('2026-11-13');
    expect(() => parseSourceFile({ id: 'x', universityId: 'snu', kind: 'published', urls: [], reader: 'published' })).toThrow(/publishedOn/);
    expect(() =>
      parseSourceFile({ id: 'x', universityId: 'snu', kind: 'published', urls: ['https://example.org/'], reader: 'published', publishedOn: '2026-11-13' }),
    ).toThrow(/aucune adresse/);
    expect(() =>
      parseSourceFile({ id: 'x', universityId: 'snu', kind: 'html', urls: ['https://example.org/'], reader: 'r', publishedOn: '2026-11-13' }),
    ).toThrow(/publishedOn/);
  });
});

describe('sourcesToRead', () => {
  let tmp: string;
  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'polyechanges-published-'));
  });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  it('pages enregistrées absentes : la source published remplace les sources qu’on ne peut pas relire, les sources téléchargées restent', () => {
    const chosen = sourcesToRead([savedSource(), manualSource(), pdfSource(), publishedSource()], tmp);
    expect(chosen.published).toBe(true);
    expect(chosen.sources.map((s) => s.id)).toEqual(['snu-published', 'snu-catalogue']);
  });

  it('pages enregistrées présentes : elles remplacent la source published, qui n’est pas lue', () => {
    mkdirSync(join(tmp, 'data/saved/snu'), { recursive: true });
    writeFileSync(join(tmp, 'data/saved/snu/liste.txt'), 'x');
    const chosen = sourcesToRead([savedSource(), pdfSource(), publishedSource()], tmp);
    expect(chosen.published).toBe(false);
    expect(chosen.sources.map((s) => s.id)).toEqual(['snu', 'snu-catalogue']);
  });

  it('sans source published : les sources sont inchangées', () => {
    const sources = [savedSource(), pdfSource()];
    expect(sourcesToRead(sources, tmp)).toEqual({ sources, published: false });
  });
});

describe('collecte depuis les cours publiés', () => {
  let tmp: string;
  let db: Db;
  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'polyechanges-published-'));
    db = openDb(join(tmp, 'test.sqlite'));
    upsertUniversity(db, university);
    mkdirSync(join(tmp, 'site/public/data'), { recursive: true });
    const other = { ...published('X1', 9), universityId: 'autre' };
    writeFileSync(
      join(tmp, PUBLISHED_HOST_COURSES),
      JSON.stringify([published('A1', 1), published('A2', 2, { snapshotSha256: 'b'.repeat(64), sourceUrl: 'https://example.org/a2' }), other]),
    );
  });
  afterEach(() => {
    db.close();
    rmSync(tmp, { recursive: true, force: true });
  });

  it('réensemence la base avec les cours publiés de l’université, leur provenance et leur date de collecte d’origine', async () => {
    const res = await collectUniversity(db, noNetwork, [savedSource(), publishedSource()], join(tmp, 'raw'), NOW, { rootDir: tmp });
    expect(res.status).toBe('ok');
    expect(res.diff?.added).toEqual(['A1', 'A2']);
    expect(res.notes).toContain('Cours relus tels que publiés le 2026-11-13 (source snu-published) : pages enregistrées absentes de ce poste');
    const rows = db
      .prepare(
        `SELECT h.code, h.description, h.outline, h.source_url, h.collected_at, h.source_page, h.source_line, s.sha256, s.source_id, s.path
         FROM host_courses h JOIN snapshots s ON s.id = h.snapshot_id WHERE h.active = 1 ORDER BY h.code`,
      )
      .all();
    expect(rows).toEqual([
      { code: 'A1', description: '', outline: null, source_url: 'https://example.org/liste', collected_at: '2026-11-13T02:22:32.941Z', source_page: 1, source_line: 1, sha256: 'a'.repeat(64), source_id: 'snu-published', path: '' },
      { code: 'A2', description: 'Description de A2', outline: null, source_url: 'https://example.org/a2', collected_at: '2026-11-13T02:22:32.941Z', source_page: 1, source_line: 2, sha256: 'b'.repeat(64), source_id: 'snu-published', path: '' },
    ]);
    expect(lastRun(db, 'snu-published')?.status).toBe('ok');
    // La source enregistrée absente n'est pas lue : aucun historique.
    expect(lastRun(db, 'snu')).toBeNull();
  });

  it('une deuxième relecture ne change rien et réutilise les mêmes copies', async () => {
    await collectUniversity(db, noNetwork, [savedSource(), publishedSource()], join(tmp, 'raw'), NOW, { rootDir: tmp });
    const res = await collectUniversity(db, noNetwork, [savedSource(), publishedSource()], join(tmp, 'raw'), NOW, { rootDir: tmp });
    expect(res.diff).toEqual({ added: [], removed: [], modified: [] });
    expect(db.prepare('SELECT COUNT(*) AS n FROM snapshots').get()).toEqual({ n: 2 });
  });

  it('aucun cours publié pour l’université : échec nommé', async () => {
    writeFileSync(join(tmp, PUBLISHED_HOST_COURSES), '[]');
    const res = await collectUniversity(db, noNetwork, [savedSource(), publishedSource()], join(tmp, 'raw'), NOW, { rootDir: tmp });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/Aucun cours publié pour snu/);
  });
});
