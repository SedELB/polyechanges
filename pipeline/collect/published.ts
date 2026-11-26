import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Db } from '../db/open.js';
import type { HostCourseInput } from '../../shared/types.js';
import type { HostCourseOut } from '../../shared/siteData.js';
import type { LocatedCourse } from './merge.js';
import { missingSavedPages } from './saved.js';
import type { SourceFile } from './sourceFile.js';

/** Cours publiés par le site, relus par une source `published` (chemin depuis la racine du dépôt). */
export const PUBLISHED_HOST_COURSES = 'site/public/data/host-courses.json';

/**
 * Sources réellement lues pour une université. Une source `published` (cours tels que publiés par le site) ne sert
 * que si une page enregistrée d'une autre source manque sur ce poste : elle remplace alors les sources qu'on ne peut
 * pas relire (pages enregistrées, saisies manuelles), et les sources téléchargées (`html`, `pdf`) la complètent. Dès
 * que les pages enregistrées sont là, elles remplacent la source `published`, qui n'est plus lue.
 */
export function sourcesToRead(sources: SourceFile[], rootDir?: string): { sources: SourceFile[]; published: boolean } {
  const published = sources.filter((s) => s.kind === 'published');
  const others = sources.filter((s) => s.kind !== 'published');
  if (published.length === 0) return { sources, published: false };
  const absent = others.some((s) => missingSavedPages(s, rootDir).length > 0);
  if (!absent) return { sources: others, published: false };
  return { sources: [...published, ...others.filter((s) => s.kind === 'html' || s.kind === 'pdf')], published: true };
}

/**
 * Relit les cours publiés d'une université depuis `site/public/data/host-courses.json`, chacun avec sa provenance
 * publiée : adresse, empreinte de la copie brute, position et date de collecte d'origine. Chaque copie d'origine
 * devient une ligne `snapshots` de la source (sans fichier : la copie n'est pas sur ce poste, `path` vide), datée de
 * la collecte d'origine. Le résultat garde, par copie, cette date pour la base.
 */
export function readPublishedCourses(
  db: Db,
  source: SourceFile,
  rootDir?: string,
): { courses: LocatedCourse[]; collectedAt: Map<number, string> } {
  if (source.kind !== 'published' || source.universityId === null) {
    throw new Error(`La source ${source.id} n'est pas une source publiée d'une université`);
  }
  const path = rootDir === undefined ? PUBLISHED_HOST_COURSES : resolve(rootDir, PUBLISHED_HOST_COURSES);
  const all = JSON.parse(readFileSync(path, 'utf8')) as HostCourseOut[];
  const mine = all.filter((c) => c.universityId === source.universityId);
  if (mine.length === 0) throw new Error(`Aucun cours publié pour ${source.universityId} dans ${PUBLISHED_HOST_COURSES}`);
  const find = db.prepare('SELECT id FROM snapshots WHERE source_id = ? AND url = ? AND sha256 = ? AND fetched_at = ?');
  const insert = db.prepare(
    `INSERT INTO snapshots (source_id, url, fetched_at, sha256, path, content_type) VALUES (?, ?, ?, ?, '', NULL)`,
  );
  const collectedAt = new Map<number, string>();
  const courses = mine.map((c): LocatedCourse => {
    if (c.snapshotSha256 === null) throw new Error(`Cours publié ${c.universityId} ${c.code} sans copie brute : non relu`);
    const found = find.get(source.id, c.sourceUrl, c.snapshotSha256, c.collectedAt) as { id: number } | undefined;
    const snapshotId = found?.id ?? Number(insert.run(source.id, c.sourceUrl, c.collectedAt, c.snapshotSha256).lastInsertRowid);
    collectedAt.set(snapshotId, c.collectedAt);
    const course: HostCourseInput = {
      code: c.code,
      title: c.title,
      description: c.description,
      // Le plan de cours n'est pas publié : une source téléchargée de l'université peut le rendre.
      outline: null,
      credits: c.credits,
      contactHours: c.contactHours,
      language: c.language,
      terms: c.terms,
      level: c.level,
      sourceUrl: c.sourceUrl,
    };
    const locator = c.sourcePage !== null && c.sourceLine !== null ? { page: c.sourcePage, line: c.sourceLine } : null;
    return { course, snapshotId, locator };
  });
  return { courses, collectedAt };
}
