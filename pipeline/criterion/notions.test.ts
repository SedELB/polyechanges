import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CRITERION_DIR, loadCriterion } from './loadCriterion.js';

/** Les sous-dossiers de data/criterion/ qui contiennent un criterion.json. */
function criterionVersionsOnDisk(): string[] {
  return readdirSync(CRITERION_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${CRITERION_DIR}/${d.name}/criterion.json`))
    .map((d) => d.name);
}

describe('grilles de notions', () => {
  // Lit les grilles versionnées (pas la base locale) : le test passe aussi dans GitHub Actions.
  // L'ancien export du site (site/public/data/poly-courses.json), qui donnait la liste des cours comparés, a été retiré
  // avec le site : chaque grille du critère est vérifiée.
  it.each(criterionVersionsOnDisk())(
    'critère %s : chaque grille a de 5 à 10 notions bilingues aux id uniques',
    (version) => {
      const { notions } = loadCriterion(version);
      expect(Object.keys(notions).length).toBeGreaterThan(0);
      for (const [sigle, g] of Object.entries(notions)) {
        expect(g.length, sigle).toBeGreaterThanOrEqual(5);
        expect(g.length, sigle).toBeLessThanOrEqual(10);
        expect(new Set(g.map((n) => n.id)).size, sigle).toBe(g.length);
        for (const n of g) {
          expect(n.fr.trim()).not.toBe('');
          expect(n.en.trim()).not.toBe('');
        }
      }
    },
  );
});
