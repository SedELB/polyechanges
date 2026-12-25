import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { openDb } from '../db/open.js';
import { createPoliteFetcher } from '../fetch/politeFetch.js';
import { diffPartners, fetchMoveOnPartners } from '../partners/moveOn.js';
import { fetchDashboardPartners } from '../partners/moveOnDashboard.js';
import { mergeLatestDashboard, snapshotDashboard, latestDashboardEntries, snapshotDetails, mergeLatestDetails } from '../partners/moveOnSnapshot.js';
import { UNIVERSITIES_PATH, buildSkeleton, loadUniversities, parseUniversities } from '../partners/registry.js';

async function init(force: boolean): Promise<number> {
  if (existsSync(UNIVERSITIES_PATH) && !force) {
    console.error(`${UNIVERSITIES_PATH} existe déjà. Relance avec --force pour l'écraser.`);
    return 1;
  }
  const partners = await fetchMoveOnPartners(createPoliteFetcher());
  const universities = buildSkeleton(partners);
  mkdirSync(dirname(UNIVERSITIES_PATH), { recursive: true });
  writeFileSync(UNIVERSITIES_PATH, `${JSON.stringify(universities, null, 2)}\n`);
  console.log(`${universities.length} universités écrites dans ${UNIVERSITIES_PATH}`);
  return 0;
}

/** Compare le registre à la liste des échanges du tableau de bord MoveOn (toutes les universités, tous les pays). */
async function check(): Promise<number> {
  const registry = loadUniversities();
  const live = (await fetchDashboardPartners(createPoliteFetcher())).map((p) => ({ moveOnName: p.name }));
  const { missing, unknown } = diffPartners(registry, live);
  if (missing.length === 0 && unknown.length === 0) {
    console.log(`Le registre correspond à MoveOn (${registry.length} partenaires).`);
    return 0;
  }
  for (const name of missing) console.log(`Manquant sur MoveOn (dans le registre) : ${name}`);
  for (const name of unknown) console.log(`Inconnu du registre (sur MoveOn) : ${name}`);
  return 1;
}

/** Télécharge la liste des échanges du tableau de bord MoveOn, avec sa copie brute, et la résume. */
async function moveOn(): Promise<number> {
  mkdirSync('data', { recursive: true });
  const db = openDb(join('data', 'polyechanges.sqlite'));
  try {
    const { snapshot, partners } = await snapshotDashboard(db, createPoliteFetcher(), join('data', 'raw'));
    const countries = new Set(partners.map((p) => p.countryCode));
    const located = partners.filter((p) => p.lat !== null && p.lng !== null).length;
    console.log(`copie brute : ${join('data', 'raw', snapshot.path)} (sha256 ${snapshot.sha256})`);
    console.log(`${partners.length} universités d'échange dans ${countries.size} pays ; ${located} avec coordonnées.`);
    return 0;
  } finally {
    db.close();
  }
}

/**
 * Ajoute au registre les universités de la dernière copie MoveOn (sans télécharger) et l'écrit, après validation.
 * Les universités déjà présentes restent inchangées.
 */
async function moveOnWrite(): Promise<number> {
  const db = openDb(join('data', 'polyechanges.sqlite'));
  try {
    const { snapshot, universities, added, missing, invalidCoordinates } = await mergeLatestDashboard(
      db,
      join('data', 'raw'),
      loadUniversities(),
    );
    const details = await mergeLatestDetails(db, join('data', 'raw'), universities);
    parseUniversities(JSON.parse(JSON.stringify(details.universities)));
    writeFileSync(UNIVERSITIES_PATH, `${JSON.stringify(details.universities, null, 2)}
`);
    console.log(`${details.read.length} fiches détaillées lues.`);
    for (const name of details.unknown) console.log(`Fiche d'une université absente du registre : ${name}`);
    for (const field of details.withheld) console.log(`Non repris (adresse courriel) : ${field}`);
    for (const field of details.reservedWording) console.log(`Repris en citation (mot que le site n'écrit pas) : ${field}`);
    console.log(`copie lue : ${join('data', 'raw', snapshot.path)} (${snapshot.fetchedAt})`);
    console.log(`${added.length} universités ajoutées ; ${universities.length} dans ${UNIVERSITIES_PATH}.`);
    for (const id of missing) console.log(`Absente de la copie MoveOn (gardée) : ${id}`);
    for (const id of invalidCoordinates) console.log(`Coordonnées hors bornes dans MoveOn (laissées non publiées) : ${id}`);
    return 0;
  } finally {
    db.close();
  }
}

/**
 * Copie la fiche détaillée de chaque entente de la dernière liste MoveOn (sans retélécharger la liste).
 * Une requête à la fois, au rythme de politeFetch ; les fiches déjà copiées sont sautées.
 */
async function moveOnDetails(): Promise<number> {
  const db = openDb(join('data', 'polyechanges.sqlite'));
  try {
    const entries = latestDashboardEntries(db, join('data', 'raw'));
    let done = 0;
    const run = await snapshotDetails(db, createPoliteFetcher(), join('data', 'raw'), entries, (relationId, status) => {
      done += 1;
      console.log(`[${done}/${entries.length}] fiche ${relationId} : ${status}`);
    });
    console.log(`${run.copied.length} fiches copiées, ${run.skipped.length} déjà copiées, ${run.failed.length} en échec.`);
    for (const { relationId, error } of run.failed) console.log(`Échec ${relationId} : ${error}`);
    return run.failed.length === 0 ? 0 : 1;
  } finally {
    db.close();
  }
}

async function main(): Promise<number> {
  const [command, ...flags] = process.argv.slice(2);
  if (command === 'init') return init(flags.includes('--force'));
  if (command === 'check') return check();
  if (command === 'moveon') {
    if (flags.includes('--fiches')) return moveOnDetails();
    return flags.includes('--write') ? moveOnWrite() : moveOn();
  }
  console.error('Usage : npm run partners:init [-- --force] | npm run partners:check | npm run partners:moveon [-- --write | --fiches]');
  return 2;
}

process.exitCode = await main();
