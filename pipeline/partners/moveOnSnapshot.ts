import { createHash } from 'node:crypto';
import type { University } from '../../shared/types.js';
import type { Db } from '../db/open.js';
import { RobotsDisallowedError, type PoliteFetcher } from '../fetch/politeFetch.js';
import { readSnapshot, takeSnapshot, type RawSnapshot } from '../fetch/snapshots.js';
import { snapshotText } from '../provenance/snapshotText.js';
import { mergeDashboard, mergeDetails, type DashboardCopy, type DashboardMerge, type DetailCopy, type DetailsMerge } from './dashboardRegistry.js';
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
  const partner = readDetail(snapshot, rawDir, ids);
  if (partner === undefined) throw new Error(`Fiche MoveOn inattendue pour relation_id ${ids.relationId}`);
  return { snapshot, partner };
}

/** L'entente lue dans une copie de fiche, si la copie porte exactement celle-là (une seule entrée). */
function readDetail(snapshot: RawSnapshot, rawDir: string, ids: { coreId: string; relationId: string }): DashboardPartner | undefined {
  let partners: DashboardPartner[];
  try {
    partners = parseMoveOnDashboard(readSnapshot(snapshot, rawDir).toString('utf8'));
  } catch {
    return undefined;
  }
  const [partner] = partners;
  return partners.length === 1 && partner.relationId === ids.relationId && partner.coreId === ids.coreId ? partner : undefined;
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

/** Ententes (core_id, relation_id) de la dernière copie de la liste MoveOn, après vérification de son empreinte. */
export function latestDashboardEntries(db: Db, rawDir: string): { coreId: string; relationId: string; name: string }[] {
  const snapshot = latestDashboardSnapshot(db);
  if (snapshot === undefined) throw new Error('Aucune copie de la liste MoveOn : lance d’abord npm run partners:moveon');
  const body = readSnapshot(snapshot, rawDir);
  const sha256 = createHash('sha256').update(body).digest('hex');
  if (sha256 !== snapshot.sha256) throw new Error(`Copie modifiée : ${snapshot.path} (sha256 ${sha256}, attendu ${snapshot.sha256})`);
  return parseMoveOnDashboard(body.toString('utf8')).map((p) => ({ coreId: p.coreId, relationId: p.relationId, name: p.name }));
}

/** Échecs consécutifs au-delà desquels la collecte des fiches s'arrête. */
export const MAX_FAILURES_IN_A_ROW = 3;

export interface DetailsRun {
  copied: string[];
  skipped: string[];
  failed: { relationId: string; error: string }[];
}

/**
 * Copie, une à une (le délai par hôte de politeFetch s'applique entre chaque), la fiche détaillée de chaque entente.
 * Une fiche déjà copiée (copie lisible qui porte bien cette entente) est sautée : relancer la commande reprend
 * là où elle s'était arrêtée, et redemande les fiches refusées.
 * Une fiche en échec est notée et la suite continue ; un refus de robots.txt, ou trois échecs de suite
 * (serveur qui refuse ou ne répond plus), arrête tout : rien d'autre n'est demandé.
 */
export async function snapshotDetails(
  db: Db,
  fetcher: PoliteFetcher,
  rawDir: string,
  entries: { coreId: string; relationId: string }[],
  onProgress?: (relationId: string, status: 'copiée' | 'déjà copiée' | 'échec') => void,
  url: string = MOVEON_DASHBOARD_URL,
): Promise<DetailsRun> {
  const run: DetailsRun = { copied: [], skipped: [], failed: [] };
  const copies = db.prepare(
    `SELECT id, source_id AS sourceId, url, fetched_at AS fetchedAt, sha256, path, content_type AS contentType
     FROM snapshots WHERE source_id = ?`,
  );
  const alreadyCopied = (ids: { coreId: string; relationId: string }) =>
    (copies.all(detailSourceId(ids.relationId)) as RawSnapshot[]).some((copy) => readDetail(copy, rawDir, ids) !== undefined);
  let failuresInARow = 0;
  for (const ids of entries) {
    if (alreadyCopied(ids)) {
      run.skipped.push(ids.relationId);
      onProgress?.(ids.relationId, 'déjà copiée');
      continue;
    }
    try {
      await snapshotDetail(db, fetcher, rawDir, ids, url);
      run.copied.push(ids.relationId);
      failuresInARow = 0;
      onProgress?.(ids.relationId, 'copiée');
    } catch (error) {
      if (error instanceof RobotsDisallowedError) throw error;
      run.failed.push({ relationId: ids.relationId, error: error instanceof Error ? error.message : String(error) });
      onProgress?.(ids.relationId, 'échec');
      failuresInARow += 1;
      if (failuresInARow >= MAX_FAILURES_IN_A_ROW) throw new Error(`${MAX_FAILURES_IN_A_ROW} fiches en échec de suite : collecte arrêtée`);
    }
  }
  return run;
}

/** Copie vérifiée (empreinte) et son texte, prête à citer. */
async function verifiedCopy(snapshot: RawSnapshot, rawDir: string): Promise<{ body: Buffer; copy: DashboardCopy }> {
  const body = readSnapshot(snapshot, rawDir);
  const sha256 = createHash('sha256').update(body).digest('hex');
  if (sha256 !== snapshot.sha256) throw new Error(`Copie modifiée : ${snapshot.path} (sha256 ${sha256}, attendu ${snapshot.sha256})`);
  return { body, copy: { url: snapshot.url, retrievedAt: snapshot.fetchedAt, sha256, pages: await snapshotText(body, 'application/json') } };
}

/**
 * Fusionne au registre la dernière copie lisible de chaque fiche détaillée (sources `moveon-fiche-*`), sans rien
 * télécharger ; une fiche refusée (autre entente) est ignorée, une copie modifiée arrête tout.
 */
export async function mergeLatestDetails(db: Db, rawDir: string, registry: University[]): Promise<DetailsMerge> {
  const rows = db
    .prepare(
      `SELECT id, source_id AS sourceId, url, fetched_at AS fetchedAt, sha256, path, content_type AS contentType
       FROM snapshots WHERE source_id LIKE 'moveon-fiche-%' ORDER BY source_id, fetched_at DESC, id DESC`,
    )
    .all() as RawSnapshot[];
  const details: DetailCopy[] = [];
  const done = new Set<string>();
  for (const snapshot of rows) {
    if (done.has(snapshot.sourceId)) continue;
    const relationId = snapshot.sourceId.slice('moveon-fiche-'.length);
    const { body, copy } = await verifiedCopy(snapshot, rawDir);
    let partners: DashboardPartner[];
    try {
      partners = parseMoveOnDashboard(body.toString('utf8'));
    } catch {
      continue;
    }
    if (partners.length !== 1 || partners[0].relationId !== relationId) continue;
    done.add(snapshot.sourceId);
    details.push({ copy, partner: partners[0] });
  }
  return mergeDetails(registry, details);
}
