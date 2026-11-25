import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from '../db/open.js';
import type { PoliteFetcher } from '../fetch/politeFetch.js';
import { MOVEON_DASHBOARD_URL, dashboardForm, MOVEON_FRAMEWORKS } from './moveOnDashboard.js';
import { MOVEON_DASHBOARD_SOURCE_ID, latestDashboardSnapshot, mergeLatestDashboard, snapshotDashboard } from './moveOnSnapshot.js';
import { parseUniversities } from './registry.js';

const sample = readFileSync(new URL('./fixtures/dashboard-sample.json', import.meta.url));

let tmp: string;
let db: Db;
const calls: { method: string; url: string; form?: Record<string, string> }[] = [];
const fetcher: PoliteFetcher = {
  get: async (url) => {
    calls.push({ method: 'GET', url });
    throw new Error('GET inattendu');
  },
  post: async (url, form) => {
    calls.push({ method: 'POST', url, form });
    return { body: sample, contentType: 'application/json; charset=UTF-8', url };
  },
};

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'polyechanges-moveon-'));
  db = openDb(':memory:');
  calls.length = 0;
});
afterEach(() => {
  db.close();
  rmSync(tmp, { recursive: true, force: true });
});

describe('snapshotDashboard', () => {
  it('demande la liste des échanges en POST, la range en .json et la lit', async () => {
    const { snapshot, partners } = await snapshotDashboard(db, fetcher, tmp);
    expect(calls).toEqual([{ method: 'POST', url: MOVEON_DASHBOARD_URL, form: dashboardForm(MOVEON_FRAMEWORKS.exchange) }]);
    expect(snapshot.path).toBe(`${MOVEON_DASHBOARD_SOURCE_ID}/${snapshot.sha256}.json`);
    expect(readdirSync(join(tmp, MOVEON_DASHBOARD_SOURCE_ID))).toEqual([`${snapshot.sha256}.json`]);
    expect(partners.map((p) => p.name)).toEqual(expect.arrayContaining([expect.stringContaining('Stellenbosch')]));
  });

  it('range en .json une réponse JSON annoncée text/html (admin-ajax.php de WordPress)', async () => {
    const html: PoliteFetcher = { ...fetcher, post: async (url) => ({ body: sample, contentType: 'text/html; charset=UTF-8', url }) };
    const { snapshot, partners } = await snapshotDashboard(db, html, tmp);
    expect(snapshot.path).toBe(`${MOVEON_DASHBOARD_SOURCE_ID}/${snapshot.sha256}.json`);
    expect(snapshot.contentType).toBe('application/json');
    expect(partners.length).toBeGreaterThan(0);
  });

  it('garde text/html quand le corps n’est pas du JSON', async () => {
    const page: PoliteFetcher = { ...fetcher, post: async (url) => ({ body: Buffer.from('<p>0</p>'), contentType: 'text/html', url }) };
    await expect(snapshotDashboard(db, page, tmp)).rejects.toThrow();
    expect(readdirSync(join(tmp, MOVEON_DASHBOARD_SOURCE_ID))[0]).toMatch(/\.html$/);
  });

  it('crée une seule source, rattachée à aucune université, même après deux téléchargements', async () => {
    await snapshotDashboard(db, fetcher, tmp);
    await snapshotDashboard(db, fetcher, tmp);
    expect(db.prepare('SELECT id, university_id, url FROM sources').all()).toEqual([
      { id: MOVEON_DASHBOARD_SOURCE_ID, university_id: null, url: MOVEON_DASHBOARD_URL },
    ]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM snapshots').get()).toEqual({ n: 2 });
  });
});

describe('mergeLatestDashboard', () => {
  it('sans copie enregistrée : erreur qui dit quoi lancer', async () => {
    expect(latestDashboardSnapshot(db)).toBeUndefined();
    await expect(mergeLatestDashboard(db, tmp, [])).rejects.toThrow(/partners:moveon/);
  });

  it('lit la dernière copie, sans télécharger, et chaque fait ajouté la cite', async () => {
    await snapshotDashboard(db, fetcher, tmp);
    const { snapshot: second } = await snapshotDashboard(db, fetcher, tmp);
    calls.length = 0;
    const { snapshot, universities, added, missing } = await mergeLatestDashboard(db, tmp, []);
    expect(calls).toEqual([]);
    expect(snapshot.id).toBe(second.id);
    expect(missing).toEqual([]);
    expect(added.length).toBe(universities.length);
    expect(added.length).toBeGreaterThan(0);
    expect(parseUniversities(JSON.parse(JSON.stringify(universities)))).toHaveLength(added.length);
    const sources = JSON.stringify(universities);
    expect(sources).toContain(second.sha256);
    expect(sources).toContain(second.fetchedAt);
    expect(sources).toContain(MOVEON_DASHBOARD_URL);
  });

  it('refuse une copie modifiée après son enregistrement', async () => {
    const { snapshot } = await snapshotDashboard(db, fetcher, tmp);
    appendFileSync(join(tmp, snapshot.path), ' ');
    await expect(mergeLatestDashboard(db, tmp, [])).rejects.toThrow(/Copie modifiée/);
  });
});
