import { describe, expect, it } from 'vitest';
import { GRILLE, GRILLE_A_REMPLIR, OPTIONS } from '../../testing/donnees-exemple';
import { CHOIX_VIDE, type ChoixGrille } from '../parcours/parcours';
import { casesDe, coursDe, creditsPoses, dAutreOrientation, estLibre, etatOption, grilleAvecChoix, orientationDe, poser, retirer } from './auChoix';
import { basculer, choixDansLaGrille, totalCredits } from './regles';

const cases = casesDe(GRILLE_A_REMPLIR, OPTIONS);
const [SPE, ORI, ORI_2, GESTION, LIBRE, PROJET, RIEN] = cases;
const option = (sigle: string) => OPTIONS.cours.find((c) => c.sigle === sigle)!;
const mettre = (choix: ChoixGrille, c: (typeof cases)[number], sigle: string, orientation: string | null = null) => poser(choix, c, option(sigle), orientation);
const affichee = (choix: ChoixGrille) => grilleAvecChoix(GRILLE_A_REMPLIR, OPTIONS, choix);

describe('casesDe', () => {
  it('relie chaque case à ses listes, et sépare les orientations', () => {
    expect(new Set(cases.map((c) => c.cle)).size).toBe(cases.length);
    expect(SPE.listes.map((l) => l.id)).toEqual(['spe']);
    expect(ORI.listes).toEqual([]);
    expect(ORI.orientations.map((o) => o.nom)).toEqual(['Orientation personnalisée', 'Maths', 'Gestion']);
    expect(RIEN).toMatchObject({ listes: [], orientations: [] });
  });

  it('une case sans liste publiée montre tous les cours au choix connus ; une liste d’une autre école, non', () => {
    expect(estLibre(LIBRE.listes[0])).toBe(true);
    expect(coursDe(LIBRE.listes[0], OPTIONS)).toHaveLength(OPTIONS.cours.length);
    expect(estLibre({ ...LIBRE.listes[0], autres: ['Cours 4-084-95 (HEC)'] })).toBe(false);
    expect(coursDe(SPE.listes[0], OPTIONS).map((c) => c.sigle)).toEqual(['OPT1', 'OPT2', 'OPT3', 'EXM3000', 'OPT4']);
  });
});

describe('remplir une case', () => {
  it('le cours choisi entre dans la grille, à la place de la case, et dans l’échange', () => {
    const choix = mettre({ ...CHOIX_VIDE, aFaireEnEchange: ['EXM1000'] }, SPE, 'OPT1');
    const g = affichee(choix);
    expect(choix.aFaireEnEchange).toEqual(['EXM1000', 'OPT1']);
    expect(g.cours.at(-1)).toMatchObject({ sigle: 'OPT1', case: SPE.cle, position: SPE.section.position, source: { url: 'https://example.org/OPT1' } });
    expect(totalCredits(g, choix, 'echange')).toBe(6);
    expect(creditsPoses(g, SPE.cle)).toBe(3);
  });

  it('un projet est placé sans entrer dans l’échange', () => {
    expect(mettre(CHOIX_VIDE, PROJET, 'PRO1')).toMatchObject({ aFaireEnEchange: [], auChoix: { [PROJET.cle]: ['PRO1'] } });
  });

  it('refuse une case pleine, mais accepte un cours trop gros tant qu’il reste de la place', () => {
    const trois = mettre(CHOIX_VIDE, SPE, 'OPT1');
    expect(etatOption('OPT3', SPE, affichee(trois))).toEqual({ etat: 'possible' });
    const plein = mettre(trois, SPE, 'OPT3');
    expect(creditsPoses(affichee(plein), SPE.cle)).toBe(7);
    expect(etatOption('OPT2', SPE, affichee(plein))).toEqual({ etat: 'pleine' });
    expect(etatOption('OPT3', SPE, affichee(plein))).toEqual({ etat: 'choisi' });
  });

  it('dit où est un cours déjà dans la grille ou dans une autre case', () => {
    const g = affichee(mettre(CHOIX_VIDE, LIBRE, 'OPT2'));
    expect(etatOption('EXM3000', SPE, g)).toMatchObject({ etat: 'ailleurs', cours: { sigle: 'EXM3000' } });
    expect(etatOption('OPT2', SPE, g)).toMatchObject({ etat: 'ailleurs', cours: { case: LIBRE.cle } });
  });

  it('une seule orientation : elle vaut pour toutes les cases, et se libère quand la dernière est vide', () => {
    expect(orientationDe(ORI, CHOIX_VIDE)).toBeNull();
    expect(orientationDe(GESTION, CHOIX_VIDE)?.nom).toBe('Gestion');
    const maths = mettre(mettre(CHOIX_VIDE, SPE, 'OPT1'), ORI, 'MAT1', 'Maths');
    expect(orientationDe(ORI_2, maths)?.nom).toBe('Maths');
    expect([ORI_2, GESTION, SPE].map((c) => dAutreOrientation(c, maths))).toEqual([false, true, false]);
    const apres = retirer(maths, ['MAT1'], cases);
    expect(apres).toMatchObject({ orientation: null, aFaireEnEchange: ['OPT1'] });
    expect(retirer(mettre(maths, ORI_2, 'MAT2'), ['MAT1'], cases).orientation).toBe('Maths');
  });

  it('retirer enlève le cours de sa case et de ce qui est coché', () => {
    const choix = { ...mettre(CHOIX_VIDE, SPE, 'OPT1'), dejaCompletes: ['OPT2'] };
    expect(retirer(choix, ['OPT1', 'OPT2'], cases)).toEqual({ dejaCompletes: [], aFaireEnEchange: [], auChoix: { [SPE.cle]: [] }, orientation: null });
  });

  it('ignore un cours ou une case qui n’existe plus, et un cours déjà dans la grille', () => {
    const choix = { ...CHOIX_VIDE, auChoix: { [SPE.cle]: ['ABSENT', 'EXM3000', 'OPT2'], 'ancienne case@': ['OPT1'] } };
    expect(affichee(choix).cours.map((c) => c.sigle)).toEqual(['EXM1000', 'EXM2000', 'EXM3000', 'OPT2']);
  });

  it('marque un cours que le site n’a pas comparé', () => {
    expect(affichee(mettre(CHOIX_VIDE, GESTION, 'GES2', 'Gestion')).cours.at(-1)?.sansComparaison).toBe(true);
  });
});

describe('avec les règles de la grille', () => {
  const choix = mettre(mettre(CHOIX_VIDE, SPE, 'OPT1'), ORI, 'MAT1', 'Maths');

  it('cocher un autre cours garde les cases remplies', () => {
    const r = basculer(affichee(choix), choix, 'EXM1000', 'complete');
    expect(r).toMatchObject({ accepte: true, choix: { auChoix: choix.auChoix, orientation: 'Maths' } });
  });

  it('un cours choisi reste coché quand la liste des cours au choix n’a pas pu être lue', () => {
    expect(choixDansLaGrille(GRILLE, { ...choix, dejaCompletes: ['DISPARU'] })).toEqual({ ...choix, dejaCompletes: [] });
  });

  it('un cours choisi suit les préalables comme les autres', () => {
    const r = basculer(affichee(choix), choix, 'OPT1', 'complete');
    expect(r).toMatchObject({ accepte: false, raison: 'prealables' });
  });
});
