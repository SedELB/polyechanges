import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capLevel, contentBand, levelFor } from '../../../../pipeline/criterion/levels';
import type { MatchOut } from '../../../../shared/siteData';
import type { ContentBand, Level, Workload } from '../../../../shared/types';
import { round3 } from '../../../../shared/workload';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import * as content from './criterion';
import { BAND_LABEL, CRITERION, FROZEN, LEVEL_LABEL, LEVEL_RULES, type LevelRuleRow } from './criterion';

/** Fichier du dépôt, fins de ligne normalisées. */
const read = (file: string): string => readFileSync(resolve(file), 'utf8').replace(/\r\n/g, '\n');

/** Groupes capturés par `re`, qui doit trouver une correspondance. */
function groups(text: string, re: RegExp): string[] {
  const m = re.exec(text);
  if (m === null) throw new Error(`Introuvable : ${re}`);
  return m.slice(1);
}

/** Tous les textes d'une valeur, en profondeur. */
const texts = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v !== null && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];

const BANDS: ContentBand[] = ['tres', 'partiel', 'aucun'];
const WORKLOADS: Workload[] = ['conforme', 'trop_legere', 'trop_lourde', 'inconnue'];
const RANK: Record<Level, number> = { faible: 0, moyenne: 1, elevee: 2 };

/** Ligne du tableau d'une bande. */
function rowOf(band: ContentBand): LevelRuleRow {
  const found = LEVEL_RULES.rows.find((r) => r.band === band);
  if (found === undefined) throw new Error(`Bande absente du tableau : ${band}`);
  return found;
}

/** Niveau lu dans le tableau : ligne de la part des notions trouvées, colonne de la charge, puis plafond du titre seul. */
function tableLevel(m: Pick<MatchOut, 'contentScore' | 'workload' | 'textUsed'>): Level | null {
  const row = LEVEL_RULES.rows.find((r) => m.contentScore >= r.minScore && (r.belowScore === null || m.contentScore < r.belowScore));
  if (row === undefined) throw new Error(`Aucune ligne du tableau pour la part ${m.contentScore}`);
  const level = m.workload === 'conforme' ? row.conforme : row.nonConforme;
  const max = LEVEL_RULES.titleOnly.maxLevel;
  return m.textUsed === LEVEL_RULES.titleOnly.textUsed && level !== null && RANK[level] > RANK[max] ? max : level;
}

describe('critère gelé', () => {
  it('CRITERION et FROZEN sont les fichiers de data/criterion/v1', () => {
    expect(CRITERION).toEqual(JSON.parse(read('data/criterion/v1/criterion.json')));
    expect(FROZEN).toEqual(JSON.parse(read('data/criterion/v1/FROZEN.json')));
    expect(FROZEN.version).toBe(CRITERION.version);
  });

  it('est la dernière version gelée du dépôt', () => {
    const frozen = readdirSync('data/criterion')
      .filter((d) => /^v\d+$/.test(d) && existsSync(join('data/criterion', d, 'FROZEN.json')))
      .sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)));
    expect(frozen[0]).toBe(CRITERION.version);
  });

  it('a produit les données du site', () => {
    expect(JSON.parse(read('site/public/data/meta.json'))).toMatchObject({
      criterionVersion: CRITERION.version,
      polyWeeks: CRITERION.polyWeeks,
      workloadTolerance: CRITERION.workloadTolerance,
    });
  });

  it('est celui que décrit le journal du critère', () => {
    const section = read('data/criterion/CHANGELOG.txt')
      .split(/\n(?=v\d+ - )/)
      .find((s) => s.startsWith(`${CRITERION.version} - `));
    if (section === undefined) throw new Error(`Section ${CRITERION.version} absente du journal`);

    expect(groups(section, /^v\d+ - (\d{4}-\d{2}-\d{2})$/m)).toEqual([FROZEN.frozenAt]);

    const [id, revision, dtype, library, version] = groups(
      section,
      /Modèle : (\S+) \(révision ([0-9a-f]+), (\w+), moyenne des vecteurs, sans préfixe\), via (\S+) (\d+\.\d+\.\d+)\./,
    );
    expect({ id, revision, dtype, library: `${library}@${version}` }).toEqual({
      id: CRITERION.model.id,
      revision: CRITERION.model.revision,
      dtype: CRITERION.model.dtype,
      library: CRITERION.model.library,
    });
    expect(CRITERION.model.pooling).toBe('mean');
    expect(CRITERION.model.prefixes).toEqual({ notion: '', passage: '' });

    const [detect, high, low, tolerance, weeks] = groups(
      section,
      /Seuils : détection d'une notion (\d\.\d+), contenu « très » à partir de (\d\.\d+), « partiel » à partir de (\d\.\d+), tolérance de charge (\d+) %, (\d+) semaines de session à Poly\./,
    ).map(Number);
    expect({ detect, high, low, tolerance: tolerance / 100, weeks }).toEqual({
      detect: CRITERION.detectThreshold,
      high: CRITERION.bandHigh,
      low: CRITERION.bandLow,
      tolerance: CRITERION.workloadTolerance,
      weeks: CRITERION.polyWeeks,
    });
    expect(section).toContain(`contenu « ${BAND_LABEL.tres} » à partir de`);
    expect(section).toContain(`« ${BAND_LABEL.partiel} » à partir de`);

    const [cap] = groups(section, /une paire comparée sur le titre seul \(description non publiée\) ne dépasse pas le niveau « ([^»]+) »/);
    expect(cap).toBe(LEVEL_LABEL[CRITERION.titleOnlyMaxLevel]);
  });
});

describe('LEVEL_RULES', () => {
  it('une ligne par bande, de « très » à « aucun », qui couvrent les parts de 0 à 1 sans trou', () => {
    expect(LEVEL_RULES.rows.map((r) => r.band)).toEqual(BANDS);
    expect(LEVEL_RULES.rows[0].belowScore).toBeNull();
    LEVEL_RULES.rows.slice(1).forEach((r, i) => expect(r.belowScore).toBe(LEVEL_RULES.rows[i].minScore));
    expect(LEVEL_RULES.rows[LEVEL_RULES.rows.length - 1].minScore).toBe(0);
  });

  it('non conforme : toutes les charges sauf la charge conforme', () => {
    expect([...LEVEL_RULES.nonConformeWorkloads].sort()).toEqual(WORKLOADS.filter((w) => w !== 'conforme').sort());
  });

  it.each(BANDS.flatMap((band) => WORKLOADS.map((workload) => [band, workload] as const)))(
    'bande %s, charge %s : le niveau de levelFor',
    (band, workload) => {
      const r = rowOf(band);
      expect(workload === 'conforme' ? r.conforme : r.nonConforme).toBe(levelFor(band, workload));
    },
  );

  it('bornes des bandes : celles de contentBand avec les seuils du critère gelé', () => {
    const band = (score: number) => contentBand(score, CRITERION.bandHigh, CRITERION.bandLow);
    for (const r of LEVEL_RULES.rows) {
      expect(band(r.minScore)).toBe(r.band);
      if (r.belowScore === null) {
        expect(band(1)).toBe(r.band);
      } else {
        // Les parts sont arrondies au millième.
        expect(band(round3(r.belowScore - 0.001))).toBe(r.band);
        expect(band(r.belowScore)).not.toBe(r.band);
      }
    }
    expect([rowOf('tres').minScore, rowOf('partiel').minScore]).toEqual([CRITERION.bandHigh, CRITERION.bandLow]);
  });

  it('titre seul : capLevel au plafond du critère gelé, une paire sans niveau le reste', () => {
    const max = LEVEL_RULES.titleOnly.maxLevel;
    expect(max).toBe(CRITERION.titleOnlyMaxLevel);
    for (const band of BANDS) {
      for (const workload of WORKLOADS) {
        const level = levelFor(band, workload);
        expect(capLevel(level, max)).toBe(level !== null && RANK[level] > RANK[max] ? max : level);
        expect(capLevel(level, undefined)).toBe(level);
      }
    }
    expect(capLevel('elevee', max)).toBe('faible');
  });

  it('donne le niveau de chaque paire des données du site', () => {
    const matches = JSON.parse(read('site/public/data/matches.json')) as MatchOut[];
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.some((m) => m.textUsed === LEVEL_RULES.titleOnly.textUsed)).toBe(true);
    const wrong = matches.filter((m) => tableLevel(m) !== m.level);
    expect(wrong).toEqual([]);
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
