import { describe, expect, it } from 'vitest';
import { CHARGE_ECHANGE, jamaisAuContrat, raisonNonCompare } from '../../shared/mvp/index.js';

const cours = (sigle: string, titre: string, credits: number | null) => ({ sigle, titre, credits });

describe('règles officielles', () => {
  it('SSH3501 et la communication de 1 crédit ne vont jamais au contrat, quelle que soit la cohorte', () => {
    expect(jamaisAuContrat(cours('SSH3501', "Éthique appl. à l'ingénierie", 2))).toBe(true);
    expect(jamaisAuContrat(cours('LOG3005', 'Communication écrite et orale', 1))).toBe(true);
    expect(jamaisAuContrat(cours('LOG3005', 'Communic. écrite et orale', 1))).toBe(true);
    expect(jamaisAuContrat(cours('INF2205', 'Hab. trav. équipe collaboratif', 1))).toBe(false);
    expect(jamaisAuContrat(cours('XXX3005', 'Communication écrite et orale', 3))).toBe(false);
  });

  it('un projet, un stage ou un cours sans crédit n’est pas comparé', () => {
    expect(raisonNonCompare(cours('LOG3900', "Projet d'évolution d'un logiciel", 4))).toBe('projet-ou-stage');
    expect(raisonNonCompare(cours('STG01-LOG', 'Stage I en génie logiciel', 9))).toBe('projet-ou-stage');
    // Titre abrégé dans les grilles de 2022 à 2024.
    expect(raisonNonCompare(cours('INF1900', 'Proj. initial syst. embarqué', 3))).toBe('projet-ou-stage');
    expect(raisonNonCompare(cours('LOG3005A', 'Ateliers en CÉO', 0))).toBe('sans-credit');
    expect(raisonNonCompare(cours('LOG3005', 'Communication écrite et orale', 1))).toBe('jamais-au-contrat');
    expect(raisonNonCompare(cours('INF2010', 'Structures de données et algorithmes', 3))).toBeNull();
    expect(raisonNonCompare(cours('INF2010', 'Structures de données et algorithmes', null))).toBeNull();
  });

  it('un cours dont Poly ne publie pas la description n’est pas comparé, sauf raison plus forte', () => {
    expect(raisonNonCompare({ ...cours('LOG8371E', 'Soft. Quality Engineering', 3), sansDescription: true })).toBe('sans-description');
    expect(raisonNonCompare({ ...cours('LOG3005A', 'Ateliers en CÉO', 0), sansDescription: true })).toBe('sans-credit');
  });

  it('la charge vient de l’extrait cité', () => {
    expect(CHARGE_ECHANGE.texte).toContain(`${CHARGE_ECHANGE.min} et ${CHARGE_ECHANGE.max}`);
  });
});
