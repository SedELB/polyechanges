import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CALIBRATION_PAIRS, FROZEN_CRITERION } from './methode';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const json = <T>(path: string): T => JSON.parse(read(path)) as T;

describe('faits de la méthode cités par l’accueil', () => {
  it('le gel du critère est celui de data/criterion, et la version des données publiées', () => {
    const frozen = json<{ version: string; frozenAt: string }>('data/criterion/v1/FROZEN.json');
    expect(FROZEN_CRITERION).toEqual({ version: frozen.version, frozenAt: frozen.frozenAt });
    expect(FROZEN_CRITERION.frozenAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(json<{ version: string }>('data/criterion/v1/criterion.json').version).toBe(FROZEN_CRITERION.version);
    // Les niveaux affichés par le site sont ceux de ce critère.
    expect(json<{ criterionVersion: string }>('site/public/data/meta.json').criterionVersion).toBe(FROZEN_CRITERION.version);
    // Le journal des versions date la version gelée du même jour.
    expect(read('data/criterion/CHANGELOG.txt')).toContain(`${FROZEN_CRITERION.version} - ${FROZEN_CRITERION.frozenAt}\n  Version gelée`);
  });

  it('la calibration compte les paires du rapport, jugées une à une dans les deux échantillons', () => {
    expect(read('data/calibration/report.txt')).toContain(`Ensemble : ${CALIBRATION_PAIRS} paires`);
    expect(read('data/criterion/CHANGELOG.txt')).toContain(`calibrée sur ${CALIBRATION_PAIRS} paires jugées à l'aveugle`);
    const judged = ['data/calibration/judgments.json', 'data/calibration/judgments-2.json'].map(
      (file) => Object.keys(json<Record<string, unknown>>(file)).length,
    );
    expect(judged[0]! + judged[1]!).toBe(CALIBRATION_PAIRS);
  });
});
