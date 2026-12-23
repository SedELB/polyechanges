import { describe, expect, it } from 'vitest';
import { GRILLE_A_REMPLIR, OPTIONS } from '../../testing/donnees-exemple';
import { casesDe, grilleAvecChoix, poser } from '../grille/auChoix';
import { CHOIX_VIDE, type ChoixGrille } from '../parcours/parcours';
import { blocsFaisables, creditsDuBloc, etatFaisable, nombreFaisables } from './faisables';

const cases = casesDe(GRILLE_A_REMPLIR, OPTIONS);
const [SPE, ORI, ORI_2, GESTION, LIBRE] = cases;
const option = (sigle: string) => OPTIONS.cours.find((c) => c.sigle === sigle)!;
const affichee = (choix: ChoixGrille) => grilleAvecChoix(GRILLE_A_REMPLIR, OPTIONS, choix);
const blocs = (sigles: string[], choix: ChoixGrille = CHOIX_VIDE) => blocsFaisables(cases, OPTIONS, affichee(choix), new Set(sigles), choix);
const resume = (b: ReturnType<typeof blocs>) => b.map((x) => [x.titre, x.cours.map((c) => c.sigle), x.total]);

describe('blocsFaisables', () => {
  it('range par case les cours qui ont un équivalent là-bas, l’orientation la mieux couverte d’abord', () => {
    expect(resume(blocs(['OPT1', 'OPT4', 'GES1', 'MAT1', 'MAT2']))).toEqual([
      ['Cours spécialisés', ['OPT1', 'OPT4'], 4],
      ['Cours au choix', ['OPT1', 'OPT4', 'MAT1', 'MAT2', 'GES1'], 10],
      ['Maths', ['MAT1', 'MAT2'], 2],
      ['Gestion', ['GES1'], 2],
      ['Orientation personnalisée', ['OPT1', 'OPT4', 'MAT1', 'MAT2', 'GES1'], 10],
    ]);
  });

  it('laisse de côté les cours que la grille impose déjà, les projets, et une case sans liste', () => {
    const b = blocs(['EXM3000', 'PRO1']);
    expect(b.filter((x) => !x.libre).flatMap((x) => x.cours)).toEqual([]);
    expect(b.flatMap((x) => x.cases)).not.toContain(cases[5]);
    expect(b.flatMap((x) => x.cases)).not.toContain(cases[6]);
    expect(b.some((x) => x.cours.some((c) => c.sigle === 'EXM3000'))).toBe(false);
  });

  it('compte une fois un cours présent dans plusieurs blocs', () => {
    expect(nombreFaisables(blocs(['OPT1', 'MAT1']))).toBe(2);
  });

  it('une orientation commencée cache les autres', () => {
    const choix = poser(CHOIX_VIDE, ORI, option('MAT1'), 'Maths');
    expect(blocs(['MAT1', 'GES1'], choix).filter((b) => b.orientation).map((b) => b.titre)).toEqual(['Maths']);
  });

  it('les cases d’une orientation vont ensemble, même celle qui n’en accepte qu’une', () => {
    expect(blocs([]).find((b) => b.titre === 'Gestion')?.cases).toEqual([ORI, ORI_2, GESTION]);
    expect(blocs([]).find((b) => b.titre === 'Maths')?.cases).toEqual([ORI, ORI_2]);
  });
});

describe('etatFaisable', () => {
  const etat = (sigle: string, titre: string, choix: ChoixGrille) => {
    const b = blocs(['OPT1', 'OPT2', 'OPT3', 'OPT4', 'MAT1', 'MAT2'], choix).find((x) => x.titre === titre)!;
    return { ...etatFaisable(option(sigle), b, OPTIONS, affichee(choix)), credits: creditsDuBloc(b, affichee(choix)) };
  };

  it('propose la première case qui a de la place', () => {
    expect(etat('MAT2', 'Maths', CHOIX_VIDE)).toMatchObject({ etat: 'possible', laCase: ORI, credits: { poses: 0, credits: 6 } });
    const un = poser(CHOIX_VIDE, ORI, option('MAT1'), 'Maths');
    expect(etat('MAT2', 'Maths', un)).toMatchObject({ etat: 'possible', laCase: ORI_2, credits: { poses: 3, credits: 6 } });
    expect(etat('MAT1', 'Maths', un)).toMatchObject({ etat: 'choisi', cours: { sigle: 'MAT1' } });
  });

  it('dit quand tout est plein, et où est un cours choisi pour une autre case', () => {
    const deux = poser(poser(CHOIX_VIDE, SPE, option('OPT1'), null), SPE, option('OPT2'), null);
    expect(etat('OPT4', 'Cours spécialisés', deux).etat).toBe('pleine');
    expect(etat('OPT1', 'Cours au choix', deux)).toMatchObject({ etat: 'ailleurs', cours: { case: SPE.cle } });
    expect(etat('OPT4', 'Cours au choix', deux)).toMatchObject({ etat: 'possible', laCase: LIBRE });
  });
});
