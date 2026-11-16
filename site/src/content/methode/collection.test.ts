import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkGuards } from '../../../../pipeline/collect/guards';
import { loadCriterion } from '../../../../pipeline/criterion/loadCriterion';
import type { HostCourseOut } from '../../../../shared/siteData';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import * as content from './collection';
import {
  COLLECTION_GUARDS,
  COMPARED_LANGUAGES,
  FROZEN_FILES,
  POLITE_FETCH,
  REFRESH_STEPS,
  REFUSALS,
  SAVED_PAGE_MAX_AGE_DAYS,
} from './collection';
import { CRITERION, FROZEN } from './criterion';

/** Fichier du dépôt, fins de ligne normalisées, apostrophes droites. */
const read = (file: string): string => readFileSync(resolve(file), 'utf8').replace(/\r\n/g, '\n').replace(/’/g, "'");

/** Groupes capturés par `re`, qui doit trouver une correspondance. */
function groups(text: string, re: RegExp): string[] {
  const m = re.exec(text);
  if (m === null) throw new Error(`Introuvable : ${re}`);
  return m.slice(1);
}

/** Tous les textes d'une valeur, en profondeur. */
const texts = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v !== null && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];

/** `n` cours, dont `empty` sans description. */
const courses = (n: number, empty = 0) => Array.from({ length: n }, (_, i) => ({ description: i < empty ? ' ' : 'Course description.' }));

describe('garde-fous de la collecte : ceux de pipeline/collect/guards.ts', () => {
  const previous = 100;

  it('aucun cours lu : la collecte échoue', () => {
    expect(COLLECTION_GUARDS.minCourses).toBe(1);
    expect(checkGuards(courses(0), 0)).toEqual({ ok: false, reason: 'Aucun cours lu' });
    expect(checkGuards(courses(COLLECTION_GUARDS.minCourses), 0).ok).toBe(true);
  });

  it('perte : au plus 30 % de cours en moins que la fois précédente, sauf baisse déclarée', () => {
    const kept = Math.round(previous * (1 - COLLECTION_GUARDS.maxLoss));
    expect(checkGuards(courses(kept), previous)).toEqual({ ok: true });
    const blocked = checkGuards(courses(kept - 1), previous);
    expect(blocked.ok).toBe(false);
    expect(!blocked.ok && blocked.reason).toContain(`perte de plus de ${Math.round(COLLECTION_GUARDS.maxLoss * 100)} %`);
    expect(checkGuards(courses(kept - 1), previous, { acceptLoss: true })).toEqual({ ok: true, lossAccepted: true });
  });

  it('descriptions vides : au plus 30 % des cours lus, sauf source qui n’en publie aucune', () => {
    const allowed = Math.round(previous * COLLECTION_GUARDS.maxEmptyDescriptions);
    expect(checkGuards(courses(previous, allowed), previous)).toEqual({ ok: true });
    expect(checkGuards(courses(previous, allowed + 1), previous)).toEqual({
      ok: false,
      reason: `${allowed + 1} descriptions vides sur ${previous}`,
    });
    expect(checkGuards(courses(previous, previous), previous, { descriptionsPublished: false })).toEqual({ ok: true });
  });

  it('le commentaire du code dit la même chose', () => {
    // Commentaire sur plusieurs lignes : les débuts de ligne « * » sont retirés.
    const comment = read('pipeline/collect/guards.ts').replace(/\n\s*\* /g, ' ');
    const pct = (share: number) => Math.round(share * 100);
    expect(comment).toContain(
      `au moins un cours, perte d'au plus ${pct(COLLECTION_GUARDS.maxLoss)} % par rapport à la fois précédente, au plus ${pct(COLLECTION_GUARDS.maxEmptyDescriptions)} % de descriptions vides`,
    );
  });

  it('une collecte refusée est notée en échec, ce qui bloque l’export', () => {
    const collect = read('pipeline/collect/collect.ts');
    expect(collect).toMatch(/if \(!guard\.ok\) return fail\(guard\.reason\);/);
    expect(collect).toMatch(/const fail = \(reason: string\): CollectResult => \{\n\s+for \(const source of sources\) recordFailure\(/);
    expect(read('pipeline/export/export.ts')).toContain("if (lastRun(db, s.id)?.status === 'failed')");
  });
});

describe('lecture des sites : celle de pipeline/fetch/politeFetch.ts', () => {
  const polite = read('pipeline/fetch/politeFetch.ts');

  it('attente entre deux requêtes au même site, robots.txt et nom du collecteur', () => {
    const [ms] = groups(polite, /const minDelayMs = opts\.minDelayMs \?\? (\d+);/).map(Number);
    expect(ms / 1000).toBe(POLITE_FETCH.minDelaySeconds);
    expect(POLITE_FETCH.respectsRobotsTxt).toBe(true);
    expect(polite).toContain('if (robots && robots.isAllowed(url, USER_AGENT) === false) throw new RobotsDisallowedError(url);');
    expect(groups(polite, /export const USER_AGENT = '([^']+)';/)).toEqual([POLITE_FETCH.userAgent]);
  });

  it('toutes les lectures de la chaîne prennent les réglages par défaut', () => {
    for (const file of ['pipeline/cli/collect.ts', 'pipeline/cli/partners.ts', 'pipeline/cli/sources.ts']) {
      const calls = read(file).match(/createPoliteFetcher\(([^)]*)\)/g) ?? [];
      expect(calls.length, file).toBeGreaterThan(0);
      expect(calls.every((c) => c === 'createPoliteFetcher()'), file).toBe(true);
    }
  });
});

describe('rafraîchissement annuel : celui de pipeline/cli/refresh.ts', () => {
  const refresh = read('pipeline/cli/refresh.ts');

  it('étapes dans l’ordre, la comparaison et l’export avec la dernière version gelée', () => {
    const collectSteps = [...refresh.matchAll(/\{ label: '([^']+)', args: \['run', '([^']+)'/g)].map((m) => m[2]);
    const versionSteps = [...refresh.matchAll(/\{ label: `([a-z-]+) -- \$\{version\}`/g)].map((m) => m[1]);
    expect([...collectSteps, ...versionSteps]).toEqual(REFRESH_STEPS.map((s) => s.script));
    expect(refresh).toContain('const chosen = refreshVersion(process.argv[2], latestFrozenVersion());');
    expect(refresh).toContain('Les étapes suivantes n\'ont pas été lancées.');
  });

  it('pages enregistrées à la main : à réenregistrer après 300 jours (procédure annuelle)', () => {
    const saved = read('pipeline/collect/saved.ts');
    expect(groups(saved, /export const SAVED_MAX_AGE_DAYS = (\d+);/).map(Number)).toEqual([SAVED_PAGE_MAX_AGE_DAYS]);
    expect(saved).toContain('(procédure annuelle)');
  });
});

describe('cours comparés : en anglais ou de langue non publiée', () => {
  const quoted = COMPARED_LANGUAGES.map((l) => `'${l}'`);

  it('comparaison et export retiennent ces langues, et elles seules', () => {
    expect(read('pipeline/compare/compare.ts')).toContain(`.filter((c) => ${COMPARED_LANGUAGES.map((l) => `c.language === '${l}'`).join(' || ')})`);
    const exportSql = read('pipeline/export/export.ts').match(/h\.language IN \(([^)]+)\)/g) ?? [];
    expect(exportSql).toHaveLength(2);
    for (const clause of exportSql) expect(clause).toBe(`h.language IN (${quoted.join(', ')})`);
  });

  it('données du site : aucun cours d’une autre langue', () => {
    const hosts = JSON.parse(read('site/public/data/host-courses.json')) as HostCourseOut[];
    expect(hosts.length).toBeGreaterThan(0);
    expect(hosts.filter((h) => !COMPARED_LANGUAGES.includes(h.language))).toEqual([]);
    for (const language of COMPARED_LANGUAGES) expect(hosts.some((h) => h.language === language), language).toBe(true);
  });
});

describe('refus de la chaîne', () => {
  it.each(REFUSALS.map((r) => [r.message, r]))('« %s » : message du fichier nommé', (_message, refusal) => {
    expect(read(refusal.file)).toContain(refusal.message);
  });

  it('le gel couvre les réglages et les grilles : l’empreinte recalculée est celle de FROZEN.json', () => {
    const loaded = loadCriterion(CRITERION.version);
    expect(loaded.paramsHash).toBe(FROZEN.paramsHash);
    expect(loaded.frozen).toEqual(FROZEN);
    const loader = read('pipeline/criterion/loadCriterion.ts');
    for (const file of FROZEN_FILES) expect(loader).toContain(`read('${file}')`);
    expect(loader).toContain('.update(canonical({ criterion: rawParams, notions: rawNotions }))');
  });
});

describe('textes', () => {
  it('aucun mot interdit', () => {
    const all = texts(content);
    expect(all.length).toBeGreaterThan(10);
    const el = document.createElement('div');
    el.textContent = all.join('\n');
    expectNoForbiddenWords(el);
  });
});
