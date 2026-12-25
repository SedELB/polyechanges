import { describe, expect, it } from 'vitest';
import { GRILLE, GRILLE_A_REMPLIR, OPTIONS } from '../../testing/donnees-exemple';
import { CHOIX_VIDE, type ChoixGrille } from '../parcours/parcours';
import { casesDe, cocherCase, coursDe, dAutreOrientation, emplacementsDe, estLibre, etatOption, grilleAvecChoix, orientationDe, poser, retirer } from './auChoix';
import { trimestresDe } from './disposition';
import { basculer, choixDansLaGrille, totalCredits } from './regles';

const cases = casesDe(GRILLE_A_REMPLIR, OPTIONS);
const [SPE, ORI, ORI_2, GESTION, LIBRE, PROJET, RIEN] = cases;
const option = (sigle: string) => OPTIONS.cours.find((c) => c.sigle === sigle)!;
const mettre = (choix: ChoixGrille, c: (typeof cases)[number], sigle: string, orientation: string | null = null, rang?: number) =>
  poser(choix, c, option(sigle), orientation, rang);
const place = (c: (typeof cases)[number], rang = 0) => ({ cle: c.cle, rang });
const affichee = (choix: ChoixGrille) => grilleAvecChoix(GRILLE_A_REMPLIR, OPTIONS, choix);

describe('casesDe', () => {
  it('relie chaque case à ses listes, et sépare les orientations', () => {
    expect(new Set(cases.map((c) => c.cle)).size).toBe(cases.length);
    expect(SPE.listes.map((l) => l.id)).toEqual(['spe']);
    expect(ORI.listes).toEqual([]);
    expect(ORI.orientations.map((o) => o.nom)).toEqual(['Orientation personnalisée', 'Maths', 'Gestion']);
    expect(RIEN).toMatchObject({ listes: [], orientations: [] });
  });

  it('une case sans liste publiée montre les cours au choix connus, sans les projets ni les cours de la concentration', () => {
    expect(estLibre(LIBRE.listes[0])).toBe(true);
    expect([...LIBRE.exclus]).toEqual(['OPT1', 'OPT2', 'OPT3', 'EXM3000', 'OPT4']);
    expect(coursDe(LIBRE.listes[0], OPTIONS, LIBRE.exclus).map((c) => c.sigle)).toEqual(['MAT1', 'MAT2', 'GES1', 'GES2']);
    expect(SPE.exclus.size).toBe(0);
  });

  it('une liste d’une autre école n’est pas libre, et garde son ordre', () => {
    expect(estLibre({ ...LIBRE.listes[0], autres: ['Cours 4-084-95 (HEC)'] })).toBe(false);
    expect(coursDe(SPE.listes[0], OPTIONS).map((c) => c.sigle)).toEqual(['OPT1', 'OPT2', 'OPT3', 'EXM3000', 'OPT4']);
  });
});

describe('un cours libre', () => {
  const [un, deux] = emplacementsDe(GRILLE_A_REMPLIR).filter((e) => e.cle === LIBRE.cle);

  it('va seulement dans une case où Poly accepte un autre établissement', () => {
    expect(cases.filter((c) => c.libre)).toEqual([LIBRE]);
  });

  it('entre dans la grille et dans l’échange, avec les crédits de sa case, chacun sous son nom', () => {
    const premier = cocherCase(CHOIX_VIDE, cases, GRILLE_A_REMPLIR, un, 'echange');
    const { sigle, choix } = cocherCase(premier.choix, cases, affichee(premier.choix), deux, 'echange');
    expect([premier.sigle, sigle]).toEqual(['Cours libre 1', 'Cours libre 2']);
    expect(choix.aFaireEnEchange).toEqual(['Cours libre 1', 'Cours libre 2']);
    expect(affichee(choix).cours.at(-1)).toMatchObject({ libre: true, credits: 3, case: LIBRE.cle, rang: 1, prealables: [] });
    expect(totalCredits(affichee(choix), choix, 'echange')).toBe(6);
  });

  it('laisse sa case vide dès qu’il sort de l’échange, et cède la place à un cours de Poly', () => {
    const { choix } = cocherCase(CHOIX_VIDE, cases, GRILLE_A_REMPLIR, un, 'echange');
    expect(affichee({ ...choix, aFaireEnEchange: [] }).cours).toHaveLength(GRILLE.cours.length);
    expect(mettre(choix, LIBRE, 'MAT1', null, 0)).toMatchObject({ aFaireEnEchange: ['MAT1'], auChoix: { [LIBRE.cle]: ['MAT1'] } });
  });

  it('« Déjà complétée », une case compte ses crédits sans dire quel cours ; un projet aussi', () => {
    const projet = emplacementsDe(GRILLE_A_REMPLIR).find((e) => e.cle === PROJET.cle)!;
    const premier = cocherCase(CHOIX_VIDE, cases, GRILLE_A_REMPLIR, un, 'complete');
    const { sigle, choix } = cocherCase(premier.choix, cases, affichee(premier.choix), projet, 'complete');
    expect([premier.sigle, sigle]).toEqual(['Cours libre 1', 'Projet intégrateur']);
    expect(choix).toMatchObject({ dejaCompletes: ['Cours libre 1', 'Projet intégrateur'], aFaireEnEchange: [] });
    expect(totalCredits(affichee(choix), choix, 'complete')).toBe(9);
    const vide = retirer(choix, ['Projet intégrateur'], cases);
    expect(affichee(vide).cours.some((c) => c.sigle === 'Projet intégrateur')).toBe(false);
  });

  it('ne se coche pas avec son trimestre', () => {
    const { choix } = cocherCase(CHOIX_VIDE, cases, GRILLE_A_REMPLIR, un, 'echange');
    const trimestre = trimestresDe(affichee(choix)).find((t) => t.elements.some((e) => e.cours?.libre));
    expect(trimestre?.sigles).toEqual([]);
  });
});

describe('emplacementsDe', () => {
  it('une place par cours de 3 crédits, une seule pour un projet ; ce que Poly ne place pas va en dernière année', () => {
    const e = emplacementsDe(GRILLE_A_REMPLIR);
    const de = (c: (typeof cases)[number]) => e.filter((x) => x.cle === c.cle).map((x) => [x.credits, `${x.position.annee}-${x.position.trimestre}`]);
    expect(de(SPE)).toEqual([[3, '2-hiver'], [3, '2-hiver']]);
    expect(de(LIBRE)).toEqual([[3, '4-automne'], [3, '4-automne']]);
    expect(de(PROJET)).toEqual([[6, '4-hiver']]);
    expect(de(RIEN).map(([, t]) => t)).toEqual(['4-automne', '4-automne', '4-hiver', '4-hiver']);
    expect(new Set(e.map((x) => x.id)).size).toBe(e.length);
  });
});

describe('remplir une case', () => {
  it('le cours choisi entre dans la grille, à la place de la case, et dans l’échange', () => {
    const choix = mettre({ ...CHOIX_VIDE, aFaireEnEchange: ['EXM1000'] }, SPE, 'OPT1');
    const g = affichee(choix);
    expect(choix.aFaireEnEchange).toEqual(['EXM1000', 'OPT1']);
    expect(g.cours.at(-1)).toMatchObject({ sigle: 'OPT1', case: SPE.cle, position: SPE.section.position, source: { url: 'https://example.org/OPT1' } });
    expect(totalCredits(g, choix, 'echange')).toBe(6);
  });

  it('un projet est placé sans entrer dans l’échange', () => {
    expect(mettre(CHOIX_VIDE, PROJET, 'PRO1')).toMatchObject({ aFaireEnEchange: [], auChoix: { [PROJET.cle]: ['PRO1'] } });
  });

  it('choisir un autre cours pour la même place enlève le premier de l’échange', () => {
    const choix = mettre(mettre({ ...CHOIX_VIDE, dejaCompletes: ['EXM1000'] }, SPE, 'OPT1', null, 0), SPE, 'OPT3', null, 0);
    expect(choix).toMatchObject({ dejaCompletes: ['EXM1000'], aFaireEnEchange: ['OPT3'], auChoix: { [SPE.cle]: ['OPT3'] } });
    expect(etatOption('OPT3', place(SPE), affichee(choix))).toEqual({ etat: 'choisi' });
    expect(etatOption('OPT3', place(SPE, 1), affichee(choix)).etat).toBe('ailleurs');
    expect(etatOption('OPT1', place(SPE), affichee(choix))).toEqual({ etat: 'possible' });
  });

  it('chaque place garde son cours quand une autre se vide', () => {
    const deux = mettre(mettre(CHOIX_VIDE, SPE, 'OPT1', null, 0), SPE, 'OPT2', null, 1);
    const apres = retirer(deux, ['OPT1'], cases);
    const occupants = (choix: ChoixGrille) => emplacementsDe(affichee(choix)).filter((e) => e.cle === SPE.cle).map((e) => e.cours?.sigle ?? null);
    expect(occupants(deux)).toEqual(['OPT1', 'OPT2']);
    expect(occupants(apres)).toEqual([null, 'OPT2']);
    // Sans place précisée, le cours suivant prend la première libre.
    expect(occupants(mettre(apres, SPE, 'OPT3'))).toEqual(['OPT3', 'OPT2']);
  });

  it('dit où est un cours déjà dans la grille ou dans une autre case', () => {
    const g = affichee(mettre(CHOIX_VIDE, LIBRE, 'OPT2'));
    expect(etatOption('EXM3000', place(SPE), g)).toMatchObject({ etat: 'ailleurs', cours: { sigle: 'EXM3000' } });
    expect(etatOption('OPT2', place(SPE), g)).toMatchObject({ etat: 'ailleurs', cours: { case: LIBRE.cle } });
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
