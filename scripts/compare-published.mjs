// Compare les paires du critère v1 en base aux paires publiées (site/public/data/matches.json),
// restreintes aux universités dont le catalogue est en base. Lecture seule.
// Usage : node scripts/compare-published.mjs [version]
import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';

const version = process.argv[2] ?? 'v1';
const published = JSON.parse(readFileSync('site/public/data/matches.json', 'utf8'));
const hosts = new Map(JSON.parse(readFileSync('site/public/data/host-courses.json', 'utf8')).map((h) => [h.id, h]));
const db = new Database('data/polyechanges.sqlite', { readonly: true });

const loaded = new Set(db.prepare('SELECT DISTINCT university_id AS u FROM host_courses WHERE active = 1').all().map((r) => r.u));
const rows = db
  .prepare(
    `SELECT m.poly_sigle AS polySigle, h.university_id AS universityId, h.code, m.content_score AS contentScore, m.level
       FROM matches m JOIN host_courses h ON h.id = m.host_course_id AND h.active = 1
      WHERE m.criterion_version = ? AND m.level IS NOT NULL`,
  )
  .all(version);
const key = (u, code, sigle) => `${u}|${code}|${sigle}`;
const local = new Map(rows.map((r) => [key(r.universityId, r.code, r.polySigle), r]));

const stats = { comparees: 0, identiques: 0, niveauDiff: 0, scoreDiff: 0, absentes: 0, nouvelles: 0, horsBase: 0 };
const examples = { niveauDiff: [], scoreDiff: [], absentes: [], nouvelles: [] };
const seen = new Set();
for (const p of published) {
  const h = hosts.get(p.hostCourseId);
  if (!h || !loaded.has(h.universityId)) { stats.horsBase++; continue; }
  stats.comparees++;
  const k = key(h.universityId, h.code, p.polySigle);
  seen.add(k);
  const l = local.get(k);
  if (!l) { stats.absentes++; examples.absentes.push(k); continue; }
  const sameScore = Math.abs(l.contentScore - p.contentScore) < 1e-9;
  if (l.level !== p.level) { stats.niveauDiff++; examples.niveauDiff.push(`${k} ${p.level}→${l.level}`); }
  else if (!sameScore) { stats.scoreDiff++; examples.scoreDiff.push(`${k} ${p.contentScore}→${l.contentScore}`); }
  else stats.identiques++;
}
const publishedUnis = new Set(published.map((p) => hosts.get(p.hostCourseId)?.universityId));
for (const [k, r] of local) {
  if (publishedUnis.has(r.universityId) && !seen.has(k)) { stats.nouvelles++; examples.nouvelles.push(`${k} ${r.level}`); }
}
const perUni = {};
for (const r of rows) perUni[r.universityId] = (perUni[r.universityId] ?? 0) + 1;
console.log(JSON.stringify({ version, universitesEnBase: [...loaded].sort(), stats, pairesParUniversite: perUni }, null, 2));
for (const [name, list] of Object.entries(examples)) if (list.length) console.log(`${name} (${list.length}) :\n  ${list.slice(0, 15).join('\n  ')}`);
db.close();
