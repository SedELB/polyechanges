import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from '../db/open.js';
import type { PoliteFetcher } from '../fetch/politeFetch.js';
import { MOVEON_DASHBOARD_URL, dashboardForm, detailForm, MOVEON_FRAMEWORKS } from './moveOnDashboard.js';
import { RobotsDisallowedError } from '../fetch/politeFetch.js';
import { MOVEON_DASHBOARD_SOURCE_ID, detailSourceId, latestDashboardEntries, latestDashboardSnapshot, mergeLatestDashboard, mergeLatestDetails, snapshotDashboard, snapshotDetail, snapshotDetails } from './moveOnSnapshot.js';
import { parseUniversities } from './registry.js';

const sample = readFileSync(new URL('./fixtures/dashboard-sample.json', import.meta.url));
const detail = readFileSync(new URL('./fixtures/detail-sample.json', import.meta.url));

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

describe('snapshotDetail', () => {
  const ids = { coreId: '369', relationId: '1195' };
  const detailFetcher: PoliteFetcher = {
    ...fetcher,
    post: async (url, form) => {
      calls.push({ method: 'POST', url, form });
      return { body: detail, contentType: 'text/html; charset=UTF-8', url };
    },
  };

  it('demande la fiche en POST, la range en .json sous sa propre source et la lit', async () => {
    const { snapshot, partner } = await snapshotDetail(db, detailFetcher, tmp, ids);
    expect(calls).toEqual([{ method: 'POST', url: MOVEON_DASHBOARD_URL, form: detailForm('369', '1195') }]);
    expect(snapshot.sourceId).toBe('moveon-fiche-1195');
    expect(snapshot.path).toBe(`moveon-fiche-1195/${snapshot.sha256}.json`);
    expect(partner.fields.housing?.value).toBe('Oui');
    const source = db.prepare('SELECT university_id AS u, reader FROM sources WHERE id = ?').get('moveon-fiche-1195');
    expect(source).toEqual({ u: null, reader: 'moveon-fiche' });
  });

  it('refuse une fiche qui porte une autre entente', async () => {
    await expect(snapshotDetail(db, detailFetcher, tmp, { coreId: '369', relationId: '9999' })).rejects.toThrow(/inattendue/);
  });

  it('refuse un relation_id qui ne serait pas un nombre (nom de dossier)', () => {
    expect(() => detailSourceId('../x')).toThrow(/invalide/);
  });
});

describe('snapshotDetails', () => {
  const good = { coreId: '369', relationId: '1195' };
  const bad = (n: number) => ({ coreId: '1', relationId: String(9000 + n) });
  const detailFetcher: PoliteFetcher = {
    ...fetcher,
    post: async (url, form) => {
      calls.push({ method: 'POST', url, form });
      return { body: detail, contentType: 'text/html; charset=UTF-8', url };
    },
  };

  it('copie chaque fiche une fois, saute celles déjà copiées et note les échecs sans s’arrêter', async () => {
    const seen: string[] = [];
    const first = await snapshotDetails(db, detailFetcher, tmp, [good, bad(1)], (id, status) => seen.push(`${id} ${status}`));
    expect(first.copied).toEqual(['1195']);
    expect(first.failed.map((f) => f.relationId)).toEqual(['9001']);
    expect(seen).toEqual(['1195 copiée', '9001 échec']);
    calls.length = 0;
    const second = await snapshotDetails(db, detailFetcher, tmp, [good, bad(1)]);
    expect(second.skipped).toEqual(['1195']);
    expect(second.failed.map((f) => f.relationId)).toEqual(['9001']); // la fiche refusée est redemandée
    expect(calls).toHaveLength(1);
  });

  it('s’arrête après trois échecs de suite', async () => {
    await expect(snapshotDetails(db, detailFetcher, tmp, [bad(1), bad(2), bad(3), good])).rejects.toThrow(/3 fiches en échec/);
    expect(calls).toHaveLength(3);
  });

  it('s’arrête tout de suite si robots.txt interdit la page', async () => {
    const refused: PoliteFetcher = { ...fetcher, post: async (url) => { calls.push({ method: 'POST', url }); throw new RobotsDisallowedError(url); } };
    await expect(snapshotDetails(db, refused, tmp, [good, good])).rejects.toBeInstanceOf(RobotsDisallowedError);
    expect(calls).toHaveLength(1);
  });

  it('lit les ententes de la dernière copie de la liste, et refuse une copie modifiée', async () => {
    const { snapshot, partners } = await snapshotDashboard(db, fetcher, tmp);
    expect(latestDashboardEntries(db, tmp)).toEqual(partners.map((p) => ({ coreId: p.coreId, relationId: p.relationId, name: p.name })));
    appendFileSync(join(tmp, snapshot.path), ' ');
    expect(() => latestDashboardEntries(db, tmp)).toThrow(/modifiée/);
  });

  it('sans copie de la liste, demande de la télécharger d’abord', () => {
    expect(() => latestDashboardEntries(db, tmp)).toThrow(/partners:moveon/);
  });
});

describe('mergeLatestDetails', () => {
  const detailFetcher: PoliteFetcher = { ...fetcher, post: async (url) => ({ body: detail, contentType: 'text/html', url }) };

  it('fusionne la dernière copie de chaque fiche, et refuse une copie modifiée', async () => {
    const { snapshot, partner } = await snapshotDetail(db, detailFetcher, tmp, { coreId: '369', relationId: '1195' });
    const registry = parseUniversities([
      {
        id: 'stellenbosch-za', name: partner.name, moveOnName: partner.name, countryCode: 'ZA', city: '', lat: null, lng: null,
        website: '', catalogUrl: null, creditSystem: null, contactHoursPerCredit: null, terms: { fall: null, spring: null },
        restrictions: null, exchangeContact: null, catalogPublic: true,
      },
    ]);
    const merged = await mergeLatestDetails(db, tmp, registry);
    expect(merged.read).toEqual(['stellenbosch-za']);
    expect(merged.universities[0].provenance['exchange.housing']?.sha256).toBe(snapshot.sha256);
    appendFileSync(join(tmp, snapshot.path), ' ');
    await expect(mergeLatestDetails(db, tmp, registry)).rejects.toThrow(/modifiée/);
  });
});
