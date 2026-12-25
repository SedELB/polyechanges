import type { Grille } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE_A_REMPLIR, OPTIONS } from '../../testing/donnees-exemple';
import type { ChoixGrille } from '../parcours/parcours';
import { casesDe, grilleAvecChoix } from './auChoix';
import { direPrise, prendre } from './prendre';

const VIDE: ChoixGrille = { dejaCompletes: [], aFaireEnEchange: [] };
const essai = (sigles: string[], choix: ChoixGrille = VIDE, grille: Grille = GRILLE_A_REMPLIR) => prendre(grilleAvecChoix(grille, OPTIONS, choix), casesDe(grille, OPTIONS), OPTIONS, choix, sigles);
const sansOrientation: Grille = { ...GRILLE_A_REMPLIR, sectionsVides: GRILLE_A_REMPLIR.sectionsVides.filter((s) => s.type !== 'orientations') };
const cases = (c: ChoixGrille) => Object.fromEntries(Object.entries(c.auChoix ?? {}).map(([cle, l]) => [cle.split('@')[0], l]));

describe('prendre', () => {
  it('coche un cours de la grille, et range un cours au choix dans la première case qui l’accepte', () => {
    const { choix, ajoutes, sansPlace } = essai(['EXM1000', 'OPT1', 'MAT1']);
    expect(ajoutes).toEqual(['EXM1000', 'OPT1', 'MAT1']);
    expect(sansPlace).toEqual([]);
    expect(choix.aFaireEnEchange).toEqual(['EXM1000', 'OPT1', 'MAT1']);
    // MAT1 n'est pas de la concentration : il va dans les cours au choix, sans décider d'une orientation.
    expect(cases(choix)).toEqual({ 'Cours spécialisés — Suggestion : 6 cr.': ['OPT1'], '6 cr. au choix': ['MAT1'] });
    expect(choix.orientation).toBeNull();
  });

  it('ne déplace rien : la case déjà prise reste, et l’orientation commencée sert', () => {
    const { choix } = essai(['OPT2', 'MAT2'], { ...VIDE, aFaireEnEchange: ['OPT1'], auChoix: { 'Cours spécialisés — Suggestion : 6 cr.@2-hiver': ['OPT1'] }, orientation: 'Maths' });
    expect(choix.aFaireEnEchange).toEqual(['OPT1', 'OPT2', 'MAT2']);
    expect(Object.values(choix.auChoix ?? {}).flat()).toEqual(['OPT1', 'OPT2', 'MAT2']);
    expect(choix.orientation).toBe('Maths');
    expect(Object.keys(cases(choix))).toContain('Orientation — Suggestion : 3 / 6 cr.');
  });

  it('laisse un cours déjà fait, et dit ceux qui n’ont pas de place', () => {
    const prise = essai(['EXM1000', 'PRO1', 'OPT1', 'OPT2', 'OPT3', 'INCONNU'], { ...VIDE, dejaCompletes: ['EXM1000'] }, sansOrientation);
    expect(prise.faits).toEqual(['EXM1000']);
    expect(prise.choix.dejaCompletes).toEqual(['EXM1000']);
    // Deux cours de concentration seulement, et les cours au choix n'acceptent pas les autres.
    expect(prise.ajoutes).toEqual(['OPT1', 'OPT2']);
    expect(prise.sansPlace).toEqual(['PRO1', 'OPT3', 'INCONNU']);
    expect(direPrise(prise)).toBe('2 cours ajoutés à l’échange. EXM1000 est déjà fait. Pas de place dans ta grille pour PRO1, OPT3 et INCONNU');
  });

  it('sans autre place, commence une orientation personnalisée et le dit', () => {
    // Les deux cours au choix sont pris : il reste les cases d'orientation, qui gardent l'orientation commencée.
    const prise = essai(['MAT1', 'MAT2', 'GES1', 'OPT1']);
    expect(prise.choix.orientation).toBe('Orientation personnalisée');
    expect(prise.personnalises).toEqual(['GES1']);
    expect(prise.sansPlace).toEqual([]);
    expect(direPrise(prise)).toBe('4 cours ajoutés à l’échange. GES1 en orientation personnalisée');
    // Une orientation déjà commencée n'est jamais changée.
    expect(essai(['MAT1', 'MAT2', 'GES1'], { ...VIDE, orientation: 'Maths' }).choix.orientation).toBe('Maths');
  });

  it('un cours déjà dans l’échange n’est pas compté deux fois', () => {
    const prise = essai(['EXM1000', 'EXM1000'], { ...VIDE, aFaireEnEchange: ['EXM1000'] });
    expect(prise.choix.aFaireEnEchange).toEqual(['EXM1000']);
    expect(direPrise(prise)).toBe('Aucun cours de plus dans l’échange');
  });
});
