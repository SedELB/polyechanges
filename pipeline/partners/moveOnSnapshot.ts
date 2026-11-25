import type { Db } from '../db/open.js';
import type { PoliteFetcher } from '../fetch/politeFetch.js';
import { readSnapshot, takeSnapshot, type RawSnapshot } from '../fetch/snapshots.js';
import { MOVEON_DASHBOARD_URL, MOVEON_FRAMEWORKS, dashboardForm, parseMoveOnDashboard, type DashboardPartner } from './moveOnDashboard.js';

/** Source de la liste des ententes d'échange : une seule pour tout le registre, rattachée à aucune université. */
export const MOVEON_DASHBOARD_SOURCE_ID = 'moveon-tableau-de-bord';

function isJson(body: Buffer): boolean {
  try {
    JSON.parse(body.toString('utf8'));
    return true;
  } catch {
    return false;
  }
}

export interface DashboardSnapshot {
  snapshot: RawSnapshot;
  partners: DashboardPartner[];
}

/**
 * Télécharge la liste des échanges étudiants du tableau de bord MoveOn (POST), la range comme copie brute
 * `<rawDir>/moveon-tableau-de-bord/<sha256>.json` avec sa ligne `snapshots`, et la lit.
 * Chaque valeur lue garde la ligne exacte de cette copie (`quote`), donc sa provenance.
 */
export async function snapshotDashboard(
  db: Db,
  fetcher: PoliteFetcher,
  rawDir: string,
  url: string = MOVEON_DASHBOARD_URL,
): Promise<DashboardSnapshot> {
  db.prepare(
    `INSERT INTO sources (id, university_id, kind, url, reader) VALUES (?, NULL, 'html', ?, 'moveon-dashboard')
     ON CONFLICT(id) DO NOTHING`,
  ).run(MOVEON_DASHBOARD_SOURCE_ID, url);
  // WordPress (admin-ajax.php) annonce `text/html` pour une réponse JSON : la copie est rangée et lue comme JSON
  // dès que le corps en est un, sinon les extraits « chemin = valeur » ne s'y retrouveraient pas.
  const asJson: PoliteFetcher = {
    get: (u) => fetcher.get(u),
    post: async (u, form) => {
      const result = await fetcher.post(u, form);
      return isJson(result.body) ? { ...result, contentType: 'application/json' } : result;
    },
  };
  const snapshot = await takeSnapshot(db, asJson, MOVEON_DASHBOARD_SOURCE_ID, url, rawDir, dashboardForm(MOVEON_FRAMEWORKS.exchange));
  const partners = parseMoveOnDashboard(readSnapshot(snapshot, rawDir).toString('utf8'));
  return { snapshot, partners };
}
