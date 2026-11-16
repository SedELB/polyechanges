import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Notion } from '../../../../shared/types';
import { round3 } from '../../../../shared/workload';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import * as content from './calibration';
import {
  CANDIDATES,
  EXCLUDED_MODELS,
  FREEZE_TARGET,
  GRID_CORRECTION,
  HIDDEN_FROM_JUDGES,
  JUDGED_PAIRS,
  JUDGMENTS,
  JUDGMENT_LABEL,
  LEVELS_AT_FREEZE,
  SAMPLES,
  STUDENT_CHOICE,
  THRESHOLD_GRID,
  TRIVIAL_BASELINE,
  V0_THRESHOLDS,
  WINNER,
  contestCandidate,
  type ConfusionMatrix,
  type DiskSize,
  type Judgment,
  type LevelCounts,
  type Thresholds,
} from './calibration';
import { CRITERION } from './criterion';

/** Fichier du dépôt, fins de ligne normalisées. */
const read = (file: string): string => readFileSync(resolve(file), 'utf8').replace(/\r\n/g, '\n');

/** Apostrophes droites : les textes du site écrivent « ’ », les sources l'une ou l'autre. */
const plain = (s: string): string => s.replace(/’/g, "'");

/** La même valeur, apostrophes droites dans tous ses textes. */
const plainData = <T>(value: T): T => JSON.parse(plain(JSON.stringify(value))) as T;

const report = plain(read('data/calibration/report.txt'));
const changelog = plain(read('data/criterion/CHANGELOG.txt'));
const excluded: unknown = JSON.parse(read('data/calibration/excluded.json'));

/** Groupes capturés par `re`, qui doit trouver une correspondance (un groupe facultatif absent vaut undefined). */
function groups(text: string, re: RegExp): string[] {
  const m = re.exec(text);
  if (m === null) throw new Error(`Introuvable : ${re}`);
  return m.slice(1);
}

/** Unique ligne de `text` qui commence par `start`, indentation retirée. */
function line(text: string, start: string): string {
  const found = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith(start));
  if (found.length !== 1) throw new Error(`${found.length} lignes commencent par « ${start} »`);
  return found[0];
}

/** Section d'un rapport : sa ligne de titre, puis les lignes qui la suivent jusqu'à la ligne vide. */
function section(text: string, title: string | RegExp): { title: string; lines: string[] } {
  const all = text.split('\n');
  const start = all.findIndex((l) => (typeof title === 'string' ? l === title : title.test(l)));
  if (start < 0) throw new Error(`Section absente : ${title}`);
  const end = all.findIndex((l, i) => i > start && l.trim() === '');
  return { title: all[start], lines: all.slice(start + 1, end < 0 ? undefined : end).map((l) => l.trim()) };
}

/** Tableau aligné d'un rapport (cellules séparées par au moins deux espaces) : un objet par ligne, clés de l'en-tête. */
function table(lines: string[]): Record<string, string>[] {
  const [header, ...rows] = lines.map((l) => l.split(/ {2,}/));
  return rows.map((cells) => {
    if (cells.length !== header.length) throw new Error(`Ligne mal alignée : ${cells.join(' | ')}`);
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]));
  });
}

/** « 3.2 s » donne 3.2 pour l'unité « s ». */
const withUnit = (cell: string, unit: string): number => Number(groups(cell, new RegExp(`^(\\d+(?:\\.\\d+)?) ${unit}$`))[0]);

/** « 437 Mo », « 1.26 Go », « 2,4 Go ». */
function diskSize(cell: string): DiskSize {
  const [value, unit] = groups(cell, /^(\d+(?:[.,]\d+)?) (Mo|Go)$/);
  return { value: Number(value.replace(',', '.')), unit: unit === 'Go' ? 'Go' : 'Mo' };
}

/** « élevée 0, moyenne 1 » donne [['élevée', 0], ['moyenne', 1]]. */
const entries = (list: string): [string, number][] =>
  list.split(', ').map((entry) => {
    const [name, n] = groups(entry, /^(.+) (\d+)$/);
    return [name, Number(n)];
  });

/** Décomptes du rapport, par nom de classe (« pas_equivalent »). */
const judgedByName = (list: string): Record<string, number> => Object.fromEntries(entries(list));

/** Classe d'un libellé du journal (« pas équivalent »). */
function judgmentOfLabel(label: string): Judgment {
  const found = JUDGMENTS.find((j) => JUDGMENT_LABEL[j] === label);
  if (found === undefined) throw new Error(`Libellé inconnu : ${label}`);
  return found;
}

/** « 62 280 » donne 62280. */
const integer = (s: string): number => Number(s.replace(/ /g, ''));

const f2 = (x: number): string => x.toFixed(2);
const f3 = (x: number): string => x.toFixed(3);
const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Tous les textes d'une valeur, en profondeur. */
const texts = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v !== null && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
const rowSum = (m: ConfusionMatrix, judged: Judgment): number => sum(JUDGMENTS.map((c) => m[judged][c]));
const columnSum = (m: ConfusionMatrix, computed: Judgment): number => sum(JUDGMENTS.map((j) => m[j][computed]));
const trace = (m: ConfusionMatrix): number => sum(JUDGMENTS.map((j) => m[j][j]));

/** Kappa de Cohen non pondéré d'une matrice de confusion, arrondi à trois décimales. */
function kappa(m: ConfusionMatrix): number {
  const n = sum(JUDGMENTS.map((j) => rowSum(m, j)));
  const chance = sum(JUDGMENTS.map((k) => (rowSum(m, k) / n) * (columnSum(m, k) / n)));
  return round3((trace(m) / n - chance) / (1 - chance));
}

/** Matrice de confusion d'un rapport, sous son titre. */
function reportMatrix(text: string, title: string): ConfusionMatrix {
  const rows = table(section(text, title).lines);
  const corner = 'jugé \\ calculé';
  expect(Object.keys(rows[0])).toEqual([corner, ...JUDGMENTS]);
  expect(rows.map((row) => row[corner])).toEqual(JUDGMENTS);
  return Object.fromEntries(
    rows.map((row) => [row[corner], Object.fromEntries(JUDGMENTS.map((c) => [c, Number(row[c])]))]),
  ) as ConfusionMatrix;
}

/** Tableau « Candidats » d'un rapport du concours, une ligne par version `contest-<slug>`. */
const candidateRows = (text: string): Record<string, string>[] => table(section(text, 'Candidats').lines);

const winner = contestCandidate(WINNER.slug);
const chosen = contestCandidate(STUDENT_CHOICE.slug);

describe('échantillons', () => {
  it('rapport et journal : fichiers, graine, taille, tirage, raison de l’ajout et jugements', () => {
    const expected = SAMPLES.map((_, i) => {
      const [n, pairs, file, seed, judgmentsFile, reportCounts] = groups(
        line(report, `échantillon ${i + 1} :`),
        /^échantillon (\d) : (\d+) paires décrites \(([^,]+), graine (\d+), [^)]+\), jugements (\S+) : (.+) ; critère trivial \d\.\d{3}\.$/,
      );
      const [m, journalFile, journalSeed, addedBecause, draw, journalCounts] = groups(
        line(changelog, `- échantillon ${i + 1} (`),
        /^- échantillon (\d) \(([^,]+), graine (\d+)\)(?:, ajouté parce que (.+?))? : (.+?)\. Jugements : (.+)\.$/,
      );
      const judged = judgedByName(reportCounts);
      expect([Number(n), Number(m)]).toEqual([i + 1, i + 1]);
      expect(entries(journalCounts).map(([label]) => label)).toEqual(JUDGMENTS.map((j) => JUDGMENT_LABEL[j]));
      const journalJudged = Object.fromEntries(entries(journalCounts).map(([label, count]) => [judgmentOfLabel(label), count]));
      expect([journalFile, Number(journalSeed), journalJudged]).toEqual([file, Number(seed), judged]);
      return {
        file,
        judgmentsFile,
        seed: Number(seed),
        pairs: Number(pairs),
        draw,
        ...(addedBecause === undefined ? {} : { addedBecause }),
        judged,
      };
    });
    expect(plainData(SAMPLES)).toEqual(expected);
    expect(SAMPLES[0].addedBecause).toBeUndefined();
  });

  it('fichiers de jugements et tirages : décomptes, graine et taille', () => {
    for (const s of SAMPLES) {
      const judgments = Object.values(JSON.parse(read(s.judgmentsFile)) as Record<string, { judgment: string }>);
      expect(judgments).toHaveLength(s.pairs);
      expect(Object.fromEntries(JUDGMENTS.map((j) => [j, judgments.filter((x) => x.judgment === j).length]))).toEqual(s.judged);
      const drawn = JSON.parse(read(s.file)) as { seed: number; pairs: unknown[] };
      expect([drawn.seed, drawn.pairs.length]).toEqual([s.seed, s.pairs]);
    }
  });

  it('120 paires en tout, chaque échantillon jugé à l’aveugle par un juge distinct', () => {
    const [pairs] = groups(line(report, 'Ensemble :'), /^Ensemble : (\d+) paires ;/);
    expect(Number(pairs)).toBe(JUDGED_PAIRS);
    expect(sum(SAMPLES.map((s) => s.pairs))).toBe(JUDGED_PAIRS);
    expect(changelog).toContain(`calibrée sur ${JUDGED_PAIRS} paires jugées à l'aveugle`);
    expect(changelog).toContain(
      `Deux échantillons de ${SAMPLES[0].pairs} paires décrites, chacun jugé par un juge distinct qui n'a vu ni ${HIDDEN_FROM_JUDGES.join(', ni ')} :`,
    );
    expect(report).toContain("Échantillons, chacun jugé à l'aveugle par un juge distinct (sans code, score ni modèle) :");
  });
});

describe('critère trivial et cible du gel', () => {
  it('critère trivial : rapport, journal et décomptes des jugements', () => {
    const [overall] = groups(line(report, 'Ensemble :'), /critère trivial \(tout « pas_equivalent »\) (\d\.\d{3})\.$/);
    const bySample = SAMPLES.map((_, i) => Number(groups(line(report, `échantillon ${i + 1} :`), /critère trivial (\d\.\d{3})\.$/)[0]));
    expect(TRIVIAL_BASELINE).toEqual({ agreement: Number(overall), bySample });
    const [journal] = groups(changelog, /Un critère qui répondrait « pas équivalent » partout obtiendrait (\d\.\d{3})\./);
    expect(Number(journal)).toBe(TRIVIAL_BASELINE.agreement);
    expect(round3(sum(SAMPLES.map((s) => s.judged.pas_equivalent)) / JUDGED_PAIRS)).toBe(TRIVIAL_BASELINE.agreement);
    expect(SAMPLES.map((s) => round3(s.judged.pas_equivalent / s.pairs))).toEqual(TRIVIAL_BASELINE.bySample);
  });

  it('cible du gel : règle du rapport et du journal, non atteinte', () => {
    const [minAgreement, pairs, minMargin, target] = groups(
      line(report, 'Cible du gel :'),
      /^Cible du gel : accord d'au moins (\d\.\d+) sur les (\d+) paires et d'au moins (\d\.\d+) de plus que le critère trivial, soit (\d\.\d{3})\.$/,
    ).map(Number);
    const [winnerTarget, status] = groups(line(report, 'Gagnant :'), /; cible (\d\.\d{3}) : (non atteinte|atteinte)\)$/);
    expect(FREEZE_TARGET).toEqual({ minAgreement, minMargin, agreement: target, reached: status === 'atteinte' });
    expect([pairs, Number(winnerTarget)]).toEqual([JUDGED_PAIRS, target]);
    const journal = groups(
      changelog,
      /La barre fixée pour geler était (\d\.\d{3}) \((\d\.\d+), et (\d\.\d+) de plus que ce critère trivial\) : aucun candidat ne l'atteint\./,
    ).map(Number);
    expect(journal).toEqual([FREEZE_TARGET.agreement, FREEZE_TARGET.minAgreement, FREEZE_TARGET.minMargin]);
    expect(Math.max(FREEZE_TARGET.minAgreement, round3(TRIVIAL_BASELINE.agreement + FREEZE_TARGET.minMargin))).toBe(FREEZE_TARGET.agreement);
    expect(CANDIDATES.some((c) => c.agreement >= FREEZE_TARGET.agreement)).toBe(FREEZE_TARGET.reached);
  });
});

describe('grille de calibration et seuils de départ', () => {
  const GRID = /détection (\d\.\d\d) à (\d\.\d\d), « très » (\d\.\d\d) à (\d\.\d\d), « partiel » (\d\.\d\d) à (\d\.\d\d), par pas de (\d\.\d\d)/;
  const grid = (text: string): typeof THRESHOLD_GRID => {
    const [d0, d1, h0, h1, l0, l1, step] = groups(text, GRID).map(Number);
    return { detectThreshold: { from: d0, to: d1 }, bandHigh: { from: h0, to: h1 }, bandLow: { from: l0, to: l1 }, step };
  };

  it('grille : rapport et journal', () => {
    expect(THRESHOLD_GRID).toEqual(grid(line(report, 'Grille :')));
    expect(THRESHOLD_GRID).toEqual(grid(changelog));
  });

  it('seuils calibrés de chaque candidat : sur la grille', () => {
    const keys: (keyof Thresholds)[] = ['detectThreshold', 'bandHigh', 'bandLow'];
    for (const c of CANDIDATES) {
      for (const key of keys) {
        const { from, to } = THRESHOLD_GRID[key];
        const t = c.thresholds[key];
        expect(t).toBeGreaterThanOrEqual(from);
        expect(t).toBeLessThanOrEqual(to);
        expect(Math.abs(Math.round((t - from) / THRESHOLD_GRID.step) * THRESHOLD_GRID.step + from - t)).toBeLessThan(1e-9);
      }
    }
  });

  it('seuils de départ : rapport, journal et critère v0', () => {
    const fromReport = groups(report, /seuils les plus proches de v0 \((\d\.\d+) \/ (\d\.\d+) \/ (\d\.\d+)\)/).map(Number);
    const fromJournal = groups(
      line(changelog, 'Seuils de départ :'),
      /^Seuils de départ : détection d'une notion (\d\.\d+), contenu « très » à partir de (\d\.\d+), « partiel » à partir de (\d\.\d+),/,
    ).map(Number);
    const v0 = JSON.parse(read('data/criterion/v0/criterion.json')) as Thresholds;
    const values = [V0_THRESHOLDS.detectThreshold, V0_THRESHOLDS.bandHigh, V0_THRESHOLDS.bandLow];
    expect(fromReport).toEqual(values);
    expect(fromJournal).toEqual(values);
    expect([v0.detectThreshold, v0.bandHigh, v0.bandLow]).toEqual(values);
  });
});

describe('candidats', () => {
  it('tableau du rapport : modèle, taille, disque, durées, accords, kappa et seuils', () => {
    const expected = candidateRows(report).map((row) => {
      const [modelId, revision] = row['modèle@révision'].split('@');
      return {
        slug: groups(row.candidat, /^contest-(.+)$/)[0],
        modelId,
        revision,
        paramsMillions: withUnit(row.taille, 'M'),
        disk: diskSize(row.disque),
        loadSeconds: withUnit(row.chargement, 's'),
        passSeconds: withUnit(row['durée'], 's'),
        embeddedTexts: Number(row.textes),
        agreement: Number(row.accord),
        bySample: [Number(row['éch. 1']), Number(row['éch. 2'])],
        kappa: Number(row.kappa),
        thresholds: { detectThreshold: Number(row['détection']), bandHigh: Number(row['très']), bandLow: Number(row.partiel) },
      };
    });
    expect(CANDIDATES.map(({ name: _name, recent: _recent, paramsNote: _note, ...rest }) => rest)).toEqual(expected);
  });

  it('journal : six candidats, noms, paramètres et modèles plus récents', () => {
    const roster = line(changelog, 'Six candidats,');
    expect(CANDIDATES).toHaveLength(6);
    const [recentPart] = groups(roster, /deux modèles plus récents : ([^.]+)\./);
    for (const c of CANDIDATES) {
      const [params, note] = groups(roster, new RegExp(`${escapeRegExp(c.name)} \\((\\d+) M(?: de paramètres)?(?: (.+?))?\\)`));
      expect({ paramsMillions: Number(params), paramsNote: note }, c.slug).toEqual({ paramsMillions: c.paramsMillions, paramsNote: c.paramsNote });
      expect(recentPart.includes(`${c.name} (`), c.slug).toBe(c.recent);
    }
    expect(CANDIDATES.filter((c) => c.recent)).toHaveLength(2);
  });

  it('journal : accord et kappa de chacun, avec les grilles corrigées', () => {
    const lines = changelog.split('\n').map((l) => l.trim());
    const header = lines.indexOf(`Accord sur les ${JUDGED_PAIRS} paires, avec les grilles corrigées (kappa de Cohen entre parenthèses) :`);
    expect(header).toBeGreaterThan(-1);
    const scores = lines[header + 1].replace(/\.$/, '').split(' ; ');
    expect([...scores].sort()).toEqual(CANDIDATES.map((c) => `${c.name} ${f3(c.agreement)} (${f3(c.kappa)})`).sort());
  });

  it('fichiers du concours : modèle épinglé, durées et taille sur disque', () => {
    const runs = JSON.parse(read('data/calibration/runs.json')) as Record<
      string,
      { pairs: number; loadSeconds: number; compareSeconds: number; embeddedTexts: number; diskBytes: number }
    >;
    for (const c of CANDIDATES) {
      const model = JSON.parse(read(`data/criterion/candidates/${c.slug}.json`)) as { slug: string; id: string; revision: string; sizeMillions: number };
      expect([model.slug, model.id, model.sizeMillions]).toEqual([c.slug, c.modelId, c.paramsMillions]);
      expect(c.revision).toHaveLength(7);
      expect(model.revision.startsWith(c.revision)).toBe(true);
      const run = runs[c.slug];
      expect([run.loadSeconds, run.compareSeconds, run.embeddedTexts, run.pairs]).toEqual([
        c.loadSeconds,
        c.passSeconds,
        c.embeddedTexts,
        LEVELS_AT_FREEZE.pairs,
      ]);
      const mo = run.diskBytes / 1e6;
      expect(c.disk).toEqual(mo >= 1000 ? { value: Number((mo / 1000).toFixed(2)), unit: 'Go' } : { value: Math.round(mo), unit: 'Mo' });
    }
  });
});

describe('gagnant', () => {
  it('rapport : version, accord et désaccords', () => {
    const [slug, agreement, pairs] = groups(line(report, 'Gagnant :'), /^Gagnant : contest-(\S+) \(accord (\d\.\d{3}) sur (\d+) paires ;/);
    const { title, lines } = section(report, /^Paires en désaccord pour le gagnant \(\d+\)$/);
    const [disagreements] = groups(title, /\((\d+)\)$/).map(Number);
    expect(WINNER).toEqual({ slug, disagreements });
    expect([winner.agreement, JUDGED_PAIRS]).toEqual([Number(agreement), Number(pairs)]);
    expect(lines).toHaveLength(disagreements);
  });

  it('meilleur accord du concours, désaccords cohérents', () => {
    const others = CANDIDATES.filter((c) => c.slug !== WINNER.slug);
    expect(others.every((c) => c.agreement < winner.agreement)).toBe(true);
    expect(Math.round(JUDGED_PAIRS * (1 - winner.agreement))).toBe(WINNER.disagreements);
  });
});

describe('choix des étudiants', () => {
  const disagreementsSection = () => section(report, new RegExp(`^Paires en désaccord pour contest-${STUDENT_CHOICE.slug} \\(\\d+\\)$`));

  it('journal : modèle préféré au gagnant, raison et constat, mot pour mot', () => {
    const [chosenName, chosenAgreement, chosenKappa, winnerName, winnerAgreement, text, pairsBehind, pairs, chosenMo, winnerGo, winnerMinutes, noFalse] =
      groups(
        line(changelog, 'Choix des étudiants :'),
        /^Choix des étudiants : (.+?) \((\d\.\d{3}), kappa (\d\.\d{3})\) plutôt que (.+?) \((\d\.\d{3})\)\. (L'écart est de (\d+) paires sur (\d+), et MiniLM est bien plus léger pour les cohortes suivantes : (\d+) Mo et moins d'une minute de calcul, contre (\d+,\d) Go et (\d+) minutes\.) (.+)$/,
      );
    expect([chosenName, Number(chosenAgreement), Number(chosenKappa)]).toEqual([chosen.name, chosen.agreement, chosen.kappa]);
    expect([winnerName, Number(winnerAgreement)]).toEqual([winner.name, winner.agreement]);
    expect(Number(pairs)).toBe(JUDGED_PAIRS);
    expect(plainData(STUDENT_CHOICE.reason)).toEqual({
      pairsBehindWinner: Number(pairsBehind),
      disk: { chosen: diskSize(`${chosenMo} Mo`), winner: diskSize(`${winnerGo} Go`) },
      minutes: { chosenUnder: 1, winner: Number(winnerMinutes) },
      text,
    });
    expect(STUDENT_CHOICE.noFalseElevee).toBe(noFalse);
  });

  it('rapport : seuils, écart, taille et durée', () => {
    const [slug, agreement, detect, high, low, agreementAgain, winnerAgreement, pairsBehind, pairs, chosenMo, winnerGo, winnerMinutes] = groups(
      line(report, 'Choix des étudiants :'),
      /^Choix des étudiants : contest-(\S+) \(accord (\d\.\d{3}) ; seuils (\d\.\d\d) \/ (\d\.\d\d) \/ (\d\.\d\d)\) : accord presque égal à celui du gagnant \((\d\.\d{3}) contre (\d\.\d{3}), (\d+) paires sur (\d+)\) pour un modèle bien plus léger \((\d+) Mo, moins d'une minute par passage, contre (\d+,\d) Go et (\d+) minutes\)$/,
    );
    expect(slug).toBe(STUDENT_CHOICE.slug);
    expect([Number(agreement), Number(agreementAgain), Number(winnerAgreement)]).toEqual([chosen.agreement, chosen.agreement, winner.agreement]);
    expect({ detectThreshold: Number(detect), bandHigh: Number(high), bandLow: Number(low) }).toEqual(chosen.thresholds);
    const { reason } = STUDENT_CHOICE;
    expect([Number(pairsBehind), Number(pairs)]).toEqual([reason.pairsBehindWinner, JUDGED_PAIRS]);
    expect([diskSize(`${chosenMo} Mo`), diskSize(`${winnerGo} Go`)]).toEqual([reason.disk.chosen, reason.disk.winner]);
    expect([reason.minutes.chosenUnder, Number(winnerMinutes)]).toEqual([1, reason.minutes.winner]);
  });

  it('raison : chiffres arrondis du tableau des candidats', () => {
    const { reason } = STUDENT_CHOICE;
    expect(Math.round((winner.agreement - chosen.agreement) * JUDGED_PAIRS)).toBe(reason.pairsBehindWinner);
    expect(reason.disk.chosen).toEqual(chosen.disk);
    expect(reason.disk.winner).toEqual({ value: Math.round(winner.disk.value * 10) / 10, unit: winner.disk.unit });
    expect(Math.round(winner.passSeconds / 60)).toBe(reason.minutes.winner);
    expect(chosen.passSeconds).toBeLessThan(reason.minutes.chosenUnder * 60);
  });

  it('matrice de confusion et nombre de désaccords : ceux du rapport', () => {
    const title = `Matrice de confusion de contest-${STUDENT_CHOICE.slug} (lignes : jugement ; colonnes : niveau calculé)`;
    expect(STUDENT_CHOICE.confusion).toEqual(reportMatrix(report, title));
    expect(STUDENT_CHOICE.disagreements).toBe(Number(groups(disagreementsSection().title, /\((\d+)\)$/)[0]));
  });

  it('matrice : 120 paires, jugements des échantillons, accord et kappa du candidat', () => {
    const m = STUDENT_CHOICE.confusion;
    expect(sum(JUDGMENTS.map((j) => rowSum(m, j)))).toBe(JUDGED_PAIRS);
    for (const j of JUDGMENTS) expect(rowSum(m, j)).toBe(sum(SAMPLES.map((s) => s.judged[j])));
    expect(round3(trace(m) / JUDGED_PAIRS)).toBe(chosen.agreement);
    expect(kappa(m)).toBe(chosen.kappa);
    expect(JUDGED_PAIRS - trace(m)).toBe(STUDENT_CHOICE.disagreements);
  });

  it('matrice : hors diagonale, les paires en désaccord listées par le rapport', () => {
    const { lines } = disagreementsSection();
    expect(lines).toHaveLength(STUDENT_CHOICE.disagreements);
    const off = new Map<string, number>();
    for (const l of lines) {
      const [computed, judged] = groups(l, / : calculé (\w+), jugé (\w+)\./);
      off.set(`${judged}>${computed}`, (off.get(`${judged}>${computed}`) ?? 0) + 1);
    }
    for (const j of JUDGMENTS) {
      for (const c of JUDGMENTS) {
        if (j !== c) expect(STUDENT_CHOICE.confusion[j][c], `${j} jugé, ${c} calculé`).toBe(off.get(`${j}>${c}`) ?? 0);
      }
    }
  });

  it('aucune paire jugée faible ou pas équivalent ne sort élevée', () => {
    expect(STUDENT_CHOICE.confusion.faible.elevee).toBe(0);
    expect(STUDENT_CHOICE.confusion.pas_equivalent.elevee).toBe(0);
    expect(STUDENT_CHOICE.noFalseElevee).toBe(
      `Aucune paire jugée « ${JUDGMENT_LABEL.faible} » ou « ${JUDGMENT_LABEL.pas_equivalent} » ne sort « ${JUDGMENT_LABEL.elevee} » avec MiniLM.`,
    );
  });

  it('est le critère gelé : même modèle, mêmes seuils', () => {
    expect(chosen.slug).toBe(CRITERION.model.slug);
    expect(chosen.modelId).toBe(CRITERION.model.id);
    expect(CRITERION.model.revision.startsWith(chosen.revision)).toBe(true);
    expect(chosen.paramsMillions).toBe(CRITERION.model.sizeMillions);
    expect(chosen.thresholds).toEqual({ detectThreshold: CRITERION.detectThreshold, bandHigh: CRITERION.bandHigh, bandLow: CRITERION.bandLow });
  });
});

describe('niveaux de la base au gel', () => {
  it('journal : v1 puis v0 sur les mêmes paires', () => {
    const n = groups(
      changelog,
      /Résultats sur la base au gel \((\d[\d ]*) paires\) : élevée (\d[\d ]*), moyenne (\d[\d ]*), faible (\d[\d ]*), sans niveau (\d[\d ]*) \(v0 : élevée (\d[\d ]*), moyenne (\d[\d ]*), faible (\d[\d ]*), sans niveau (\d[\d ]*)\)\./,
    ).map(integer);
    const level = (k: number): LevelCounts => ({ elevee: n[k], moyenne: n[k + 1], faible: n[k + 2], none: n[k + 3] });
    expect(LEVELS_AT_FREEZE).toEqual({ pairs: n[0], v1: level(1), v0: level(5) });
  });

  it('rapport : niveaux v0', () => {
    const [pairs, list] = groups(line(report, 'Niveaux v0 '), /^Niveaux v0 sur la base actuelle \((\d+) paires\) : (.+)\.$/);
    expect(Number(pairs)).toBe(LEVELS_AT_FREEZE.pairs);
    const { none, ...levels } = LEVELS_AT_FREEZE.v0;
    expect(judgedByName(list)).toEqual({ aucun: none, ...levels });
  });

  it('chaque version classe toutes les paires', () => {
    for (const counts of [LEVELS_AT_FREEZE.v1, LEVELS_AT_FREEZE.v0]) {
      expect(counts.elevee + counts.moyenne + counts.faible + counts.none).toBe(LEVELS_AT_FREEZE.pairs);
    }
  });
});

describe('modèles écartés', () => {
  it('ceux de data/calibration/excluded.json, dans l’ordre', () => {
    expect(EXCLUDED_MODELS).toEqual(excluded);
  });

  it('ceux du rapport', () => {
    expect(section(report, 'Candidats écartés').lines).toEqual(EXCLUDED_MODELS.map((e) => plain(`${e.model} : ${e.reason}`)));
  });
});

describe('correction des grilles', () => {
  const [gridCourses, notions, courseCount, courses, scope, before, after, limitationSentence] = groups(
    line(changelog, 'Grilles de notions : les '),
    /^Grilles de notions : les (\d+) cours comparés\. Celles de v0, corrigées une fois après le premier calcul de l'accord : (\d+) notions dans (\d+) cours \(([^)]+)\)\. (.+?) \(par exemple « (.+?) » devient « (.+?) »\)\. (.+)$/,
  );
  const [winnerBefore, winnerAfter, chosenBefore, chosenAfter] = groups(
    limitationSentence,
    /^Les mêmes jugements ont servi à corriger et à mesurer : le gain \((\d\.\d{3}) à (\d\.\d{3}) pour le meilleur modèle, (\d\.\d{3}) à (\d\.\d{3}) pour MiniLM\) est donc optimiste\.$/,
  ).map(Number);

  it('journal : cours, notions, exemple, accords avant et après, limite', () => {
    expect(plainData(GRID_CORRECTION)).toEqual({
      gridCourses: Number(gridCourses),
      notions: Number(notions),
      courses: courses.split(', '),
      scope,
      example: { before, after },
      agreement: { winner: { before: winnerBefore, after: winnerAfter }, chosen: { before: chosenBefore, after: chosenAfter } },
      limitation: limitationSentence.replace(/ \([^)]*\)/, ''),
    });
    expect(Number(courseCount)).toBe(GRID_CORRECTION.courses.length);
  });

  it('rapport : notions et cours corrigés', () => {
    const [n, count, list] = groups(
      line(report, 'Grilles de notions :'),
      /^Grilles de notions : celles de v0 corrigées une fois après le premier calcul de l'accord \((\d+) notions dans (\d+) cours : ([^)]+)\)\.$/,
    );
    expect([Number(n), Number(count), list.split(', ')]).toEqual([GRID_CORRECTION.notions, GRID_CORRECTION.courses.length, GRID_CORRECTION.courses]);
  });

  it('accords après correction : ceux du tableau des candidats ; avant : ceux du rapport avant correction', () => {
    const { agreement } = GRID_CORRECTION;
    expect([agreement.winner.after, agreement.chosen.after]).toEqual([winner.agreement, chosen.agreement]);
    const before = plain(read('data/calibration/report-avant-correction.txt'));
    expect(line(before, 'Grilles de notions :')).toBe('Grilles de notions : celles de v0.');
    const agreementBefore = (slug: string): number => {
      const row = candidateRows(before).find((r) => r.candidat === `contest-${slug}`);
      if (row === undefined) throw new Error(`contest-${slug} absent du rapport avant correction`);
      return Number(row.accord);
    };
    expect([agreement.winner.before, agreement.chosen.before]).toEqual([agreementBefore(WINNER.slug), agreementBefore(STUDENT_CHOICE.slug)]);
  });

  it('grilles de v0 et de v1 : les notions corrigées, et elles seules', () => {
    const grids = (version: string) => JSON.parse(read(`data/criterion/${version}/notions.json`)) as Record<string, Notion[]>;
    const v0 = grids('v0');
    const v1 = grids('v1');
    expect(Object.keys(v1)).toHaveLength(GRID_CORRECTION.gridCourses);
    expect(Object.keys(v0).sort()).toEqual(Object.keys(v1).sort());
    const changed = Object.entries(v1).flatMap(([sigle, list]) => {
      expect(list.map((n) => n.id)).toEqual(v0[sigle].map((n) => n.id));
      const old = new Map(v0[sigle].map((n) => [n.id, n]));
      return list
        .filter((n) => old.get(n.id)?.en !== n.en || old.get(n.id)?.fr !== n.fr)
        .map((n) => ({ sigle, before: old.get(n.id)?.en, after: n.en }));
    });
    expect(changed).toHaveLength(GRID_CORRECTION.notions);
    expect([...new Set(changed.map((c) => c.sigle))].sort()).toEqual([...GRID_CORRECTION.courses].sort());
    expect(changed.map((c) => ({ before: c.before, after: c.after }))).toContainEqual(GRID_CORRECTION.example);
  });
});

describe('textes', () => {
  it('aucun mot interdit', () => {
    const all = texts(content);
    expect(all.length).toBeGreaterThan(20);
    const el = document.createElement('div');
    el.textContent = all.join('\n');
    expectNoForbiddenWords(el);
  });
});
