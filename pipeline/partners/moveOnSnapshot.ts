import { createHash } from 'node:crypto';
import type { University } from '../../shared/types.js';
import type { Db } from '../db/open.js';
import type { PoliteFetcher } from '../fetch/politeFetch.js';
import { readSnapshot, takeSnapshot, type RawSnapshot } from '../fetch/snapshots.js';
import { snapshotText } from '../provenance/snapshotText.js';
import { mergeDashboard, type DashboardCopy, type DashboardMerge } from './dashboardRegistry.js';
import { MOVEON_DASHBOARD_URL, MOVEON_FRAMEWORKS, dashboardForm, detailForm, parseMoveOnDashboard, type DashboardPartner } from './moveOnDashboard.js';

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

/**
 * WordPress (admin-ajax.php) annonce `text/html` pour une réponse JSON : la copie est rangée et lue comme JSON
 * dès que le corps en est un, sinon les extraits « chemin = valeur » ne s'y retrouveraient pas.
 */
function asJson(fetcher: PoliteFetcher): PoliteFetcher {
  return {
    get: (u) => fetcher.get(u),
    post: async (u, form) => {
      const result = await fetcher.post(u, form);
      return isJson(result.body) ? { ...result, contentType: 'application/json' } : result;
    },
  };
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
  const snapshot = await takeSnapshot(db, asJson(fetcher), MOVEON_DASHBOARD_SOURCE_ID, url, rawDir, dashboardForm(MOVEON_FRAMEWORKS.exchange));
  const partners = parseMoveOnDashboard(readSnapshot(snapshot, rawDir).toString('utf8'));
  return { snapshot, partners };
}

/** Source d'une fiche détaillée MoveOn : une par entente (`relation_id`), toutes à la même adresse POST. */
export function detailSourceId(relationId: string): string {
  if (!/^\d+$/.test(relationId)) throw new Error(`relation_id MoveOn invalide : ${relationId}`);
  return `moveon-fiche-${relationId}`;
}

export interface DetailSnapshot {
  snapshot: RawSnapshot;
  partner: DashboardPartner;
}

/**
 * Télécharge la fiche détaillée d'une entente (POST `detailForm`), la range comme copie brute
 * `<rawDir>/moveon-fiche-<relation_id>/<sha256>.json` avec sa ligne `snapshots`, et la lit.
 * Refuse une réponse qui ne porte pas exactement cette entente.
 */
export async function snapshotDetail(
  db: Db,
  fetcher: PoliteFetcher,
  rawDir: string,
  ids: { coreId: string; relationId: string },
  url: string = MOVEON_DASHBOARD_URL,
): Promise<DetailSnapshot> {
  const sourceId = detailSourceId(ids.relationId);
  db.prepare(
    `INSERT INTO sources (id, university_id, kind, url, reader) VALUES (?, NULL, 'html', ?, 'moveon-fiche')
     ON CONFLICT(id) DO NOTHING`,
  ).run(sourceId, url);
  const snapshot = await takeSnapshot(db, asJson(fetcher), sourceId, url, rawDir, detailForm(ids.coreId, ids.relationId));
  const partners = parseMoveOnDashboard(readSnapshot(snapshot, rawDir).toString('utf8'));
  if (partners.length !== 1 || partners[0].relationId !== ids.relationId || partners[0].coreId !== ids.coreId) {
    throw new Error(`Fiche MoveOn inattendue pour relation_id ${ids.relationId} : ${partners.length} entrée(s)`);
  }
  return { snapshot, partner: partners[0] };
}

/** Dernière copie enregistrée de la liste MoveOn (la plus récente, puis la dernière insérée). */
export function latestDashboardSnapshot(db: Db): RawSnapshot | undefined {
  return db
    .prepare(
      `SELECT id, source_id AS sourceId, url, fetched_at AS fetchedAt, sha256, path, content_type AS contentType
       FROM snapshots WHERE source_id = ? ORDER BY fetched_at DESC, id DESC LIMIT 1`,
    )
    .get(MOVEON_DASHBOARD_SOURCE_ID) as RawSnapshot | undefined;
}

export interface LatestMerge extends DashboardMerge {
  snapshot: RawSnapshot;
}

/**
 * Fusionne au registre la dernière copie de la liste MoveOn, sans rien télécharger : chaque fait ajouté cite
 * cette copie (url, date, sha256, extrait). L'empreinte de la copie est vérifiée avant la lecture.
 */
export async function mergeLatestDashboard(db: Db, rawDir: string, registry: University[]): Promise<LatestMerge> {
  const snapshot = latestDashboardSnapshot(db);
  if (snapshot === undefined) throw new Error('Aucune copie de la liste MoveOn : lance d’abord npm run partners:moveon');
  const body = readSnapshot(snapshot, rawDir);
  const sha256 = createHash('sha256').update(body).digest('hex');
  if (sha256 !== snapshot.sha256) throw new Error(`Copie modifiée : ${snapshot.path} (sha256 ${sha256}, attendu ${snapshot.sha256})`);
  const partners = parseMoveOnDashboard(body.toString('utf8'));
  const copy: DashboardCopy = {
    url: snapshot.url,
    retrievedAt: snapshot.fetchedAt,
    sha256,
    pages: await snapshotText(body, 'application/json'),
  };
  return { snapshot, ...mergeDashboard(registry, partners, copy) };
}
