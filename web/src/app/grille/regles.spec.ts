import type { CoursGrille, Exigence, Grille } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE } from '../../testing/donnees-exemple';
import { avertissements, basculer, basculerTrimestre, choixDansLaGrille, completer, ecartDeCharge, exigencesManquantes, modeDe, texteExigence, totalCredits } from './regles';

const cours = (sigle: string, credits: number | null, prealables: Exigence[] = [], corequis: Exigence[] = []): CoursGrille => ({
  ...GRILLE.cours[0],
  sigle,
  credits,
  prealables,
  corequis,
});
const pre = (...sigles: string[]): Exigence => ({ type: 'cours', sigles });

/** A → B (PRE) ; C ↔ D (CO réciproques) ; E : PRE 6 crédits ; F : PRE hors grille (ZZZ9999) ou A. */
const grille: Grille = {
  ...GRILLE,
  cours: [
    cours('A', 3),
    cours('B', 4, [pre('A')]),
    cours('C', 3, [], [pre('D')]),
    cours('D', 3, [], [pre('C')]),
    cours('E', 3, [{ type: 'credits', credits: 6 }]),
    cours('F', 3, [pre('ZZZ9999')]),
  ],
};
const vide = { dejaCompletes: [], aFaireEnEchange: [] };

describe('basculer', () => {
  it('coche puis décoche dans le même mode', () => {
    const r1 = basculer(grille, vide, 'A', 'complete');
    expect(r1).toEqual({ accepte: true, choix: { dejaCompletes: ['A'], aFaireEnEchange: [] } });
    if (!r1.accepte) return;
    expect(basculer(grille, r1.choix, 'A', 'complete')).toEqual({ accepte: true, choix: vide });
  });

  it('bloque en « Déjà complété » tant qu’un préalable manque', () => {
    expect(basculer(grille, vide, 'B', 'complete')).toEqual({ accepte: false, raison: 'prealables', prealables: [pre('A')] });
    expect(basculer(grille, { dejaCompletes: [], aFaireEnEchange: ['A'] }, 'B', 'complete')).toEqual({
      accepte: false,
      raison: 'prealables',
      prealables: [pre('A')],
    });
    expect(basculer(grille, { dejaCompletes: ['A'], aFaireEnEchange: [] }, 'B', 'complete').accepte).toBe(true);
  });

  it('accepte en « À faire en échange » même si un préalable manque', () => {
    expect(basculer(grille, vide, 'B', 'echange')).toEqual({ accepte: true, choix: { dejaCompletes: [], aFaireEnEchange: ['B'] } });
  });

  it('fait passer au mode courant un cours coché dans l’autre mode, en un clic', () => {
    expect(basculer(grille, { dejaCompletes: ['A'], aFaireEnEchange: [] }, 'A', 'echange')).toEqual({
      accepte: true,
      choix: { dejaCompletes: [], aFaireEnEchange: ['A'] },
    });
    expect(basculer(grille, { dejaCompletes: [], aFaireEnEchange: ['A'] }, 'A', 'complete')).toEqual({
      accepte: true,
      choix: { dejaCompletes: ['A'], aFaireEnEchange: [] },
    });
  });

  it('ne bloque jamais sur un corequis (corequis réciproques)', () => {
    const r = basculer(grille, vide, 'C', 'complete');
    expect(r.accepte).toBe(true);
  });

  it('vérifie un préalable en crédits avec les crédits « Déjà complétés » seulement', () => {
    expect(basculer(grille, { dejaCompletes: ['A'], aFaireEnEchange: ['B'] }, 'E', 'complete').accepte).toBe(false);
    expect(basculer(grille, { dejaCompletes: ['A', 'C'], aFaireEnEchange: [] }, 'E', 'complete').accepte).toBe(true);
  });

  it('ne bloque pas sur un préalable absent de la grille', () => {
    expect(basculer(grille, vide, 'F', 'complete').accepte).toBe(true);
  });

  it('un clic décoche toujours, même si d’autres cours en dépendent', () => {
    const r = basculer(grille, { dejaCompletes: ['A', 'B'], aFaireEnEchange: [] }, 'A', 'complete');
    expect(r).toEqual({ accepte: true, choix: { dejaCompletes: ['B'], aFaireEnEchange: [] } });
  });
});

describe('exigencesManquantes et avertissements', () => {
  it('avertit en échange quand le préalable n’est pas « Déjà complété »', () => {
    const choix = { dejaCompletes: [], aFaireEnEchange: ['A', 'B'] };
    expect(exigencesManquantes(grille, grille.cours[1], 'echange', choix)).toEqual([{ genre: 'prealable', exigence: pre('A') }]);
  });

  it('un corequis coché en échange compte pour un cours de l’échange, pas pour un cours déjà complété', () => {
    expect(exigencesManquantes(grille, grille.cours[2], 'echange', { dejaCompletes: [], aFaireEnEchange: ['C', 'D'] })).toEqual([]);
    expect(exigencesManquantes(grille, grille.cours[2], 'complete', { dejaCompletes: ['C'], aFaireEnEchange: ['D'] })).toEqual([
      { genre: 'corequis', exigence: pre('D') },
    ]);
  });

  it('avertit pour un corequis tant que l’autre cours n’est pas coché aussi', () => {
    expect(avertissements(grille, { dejaCompletes: ['C'], aFaireEnEchange: [] }).map((a) => a.cours.sigle)).toEqual(['C']);
    expect(avertissements(grille, { dejaCompletes: ['C', 'D'], aFaireEnEchange: [] })).toEqual([]);
  });

  it('avertit un cours déjà complété dont le préalable a été décoché', () => {
    const a = avertissements(grille, { dejaCompletes: ['B'], aFaireEnEchange: [] });
    expect(a).toEqual([{ cours: grille.cours[1], mode: 'complete', manquantes: [{ genre: 'prealable', exigence: pre('A') }] }]);
  });
});

describe('crédits non publiés (null)', () => {
  /** S : stage sans crédits publiés ; T : PRE 6 crédits. */
  const g: Grille = { ...grille, cours: [cours('A', 3), cours('S', null), cours('T', 3, [{ type: 'credits', credits: 6 }])] };

  it('ne compte pas un cours sans crédits dans le total', () => {
    const choix = { dejaCompletes: ['A', 'S'], aFaireEnEchange: ['S2'] };
    expect(totalCredits(g, choix, 'complete')).toBe(3);
  });

  it('vérifie un préalable en crédits avec les crédits connus seulement', () => {
    expect(basculer(g, { dejaCompletes: ['A', 'S'], aFaireEnEchange: [] }, 'T', 'complete')).toEqual({
      accepte: false,
      raison: 'prealables',
      prealables: [{ type: 'credits', credits: 6 }],
    });
  });
});

describe('basculerTrimestre', () => {
  it('coche tout, même un cours dont le préalable est dans le même trimestre, puis décoche tout', () => {
    const r = basculerTrimestre(grille, vide, ['B', 'A', 'C'], 'complete');
    expect(r).toMatchObject({ coche: true, refuses: [] });
    expect([...r.choix.dejaCompletes].sort()).toEqual(['A', 'B', 'C']);
    const apres = basculerTrimestre(grille, r.choix, ['B', 'A', 'C'], 'complete');
    expect(apres).toMatchObject({ coche: false, choix: { dejaCompletes: [] } });
  });

  it('complète un trimestre à moitié coché au lieu de le décocher', () => {
    const r = basculerTrimestre(grille, { ...vide, dejaCompletes: ['A'] }, ['A', 'C'], 'complete');
    expect(r).toMatchObject({ coche: true, sigles: ['C'] });
    expect(r.choix.dejaCompletes).toEqual(['A', 'C']);
  });

  it('coche aussi les préalables des trimestres passés, et le dit', () => {
    const r = basculerTrimestre(grille, vide, ['B'], 'complete');
    expect(r).toMatchObject({ sigles: ['B'], ajoutes: ['A'], refuses: [] });
    expect([...r.choix.dejaCompletes].sort()).toEqual(['A', 'B']);
    // En échange, un préalable qui manque ne se coche pas : il avertit.
    expect(basculerTrimestre(grille, vide, ['B'], 'echange')).toMatchObject({ sigles: ['B'], ajoutes: [], choix: { dejaCompletes: [] } });
  });

  it('dit les cours refusés, et ne met jamais en échange un cours que Poly refuse', () => {
    expect(basculerTrimestre(grille, vide, ['E', 'C'], 'complete')).toMatchObject({ sigles: ['C'], refuses: ['E'], manque: { sigle: 'E', credits: 6, actuels: 3 } });
    const g: Grille = { ...grille, cours: [cours('A', 3), cours('SSH3501', 2)] };
    expect(basculerTrimestre(g, vide, ['A', 'SSH3501'], 'echange').choix.aFaireEnEchange).toEqual(['A']);
  });
});

describe('completer', () => {
  const loin = (c: CoursGrille, annee: number): CoursGrille => ({ ...c, position: { ...c.position, annee } });
  const chaine: Grille = {
    ...GRILLE,
    cours: [
      loin(cours('P', 3), 1),
      loin(cours('CO', 3), 1),
      loin(cours('Q', 3, [pre('P')], [pre('CO')]), 2),
      loin(cours('R', 3, [pre('ABSENT', 'Q')], [pre('S')]), 3),
      loin(cours('S', 3), 3),
      loin(cours('T', 3, [pre('P'), { type: 'credits', credits: 60 }]), 4),
    ],
  };

  it('remonte toute la chaîne, avec les corequis des trimestres passés, pas ceux du même trimestre', () => {
    const r = completer(chaine, vide, ['R']);
    expect([...r.choix.dejaCompletes].sort()).toEqual(['CO', 'P', 'Q', 'R']);
    expect([...r.ajoutes].sort()).toEqual(['CO', 'P', 'Q']);
  });

  it('un préalable mis en échange devient fait ; un cours refusé pour ses crédits ne coche rien', () => {
    expect(completer(chaine, { ...vide, aFaireEnEchange: ['P'] }, ['Q']).choix).toMatchObject({ aFaireEnEchange: [] });
    expect(completer(chaine, vide, ['T'])).toMatchObject({ sigles: [], refuses: ['T'], choix: { dejaCompletes: [] }, manque: { credits: 60 } });
  });
});

describe('outils', () => {
  it('totalise les crédits par mode', () => {
    const choix = { dejaCompletes: ['A', 'B'], aFaireEnEchange: ['C'] };
    expect(totalCredits(grille, choix, 'complete')).toBe(7);
    expect(totalCredits(grille, choix, 'echange')).toBe(3);
  });

  it('dit le mode d’un cours', () => {
    expect(modeDe('A', { dejaCompletes: ['A'], aFaireEnEchange: [] })).toBe('complete');
    expect(modeDe('A', { dejaCompletes: [], aFaireEnEchange: ['A'] })).toBe('echange');
    expect(modeDe('A', vide)).toBeNull();
  });

  it('écrit une exigence en texte', () => {
    expect(texteExigence(pre('INF1005C', 'INF1007'))).toBe('INF1005C ou INF1007');
    expect(texteExigence({ type: 'credits', credits: 55 })).toBe('55 crédits');
  });

  it('oublie les sigles qui ne sont plus dans la grille', () => {
    expect(choixDansLaGrille(grille, { dejaCompletes: ['A', 'X'], aFaireEnEchange: ['Y', 'C'] })).toEqual({
      dejaCompletes: ['A'],
      aFaireEnEchange: ['C'],
    });
  });
});

describe('règles officielles de l’échange', () => {
  const avecExclus: Grille = {
    ...GRILLE,
    cours: [cours('A', 3), { ...cours('SSH3501', 2), titre: 'Éthique' }, { ...cours('LOG3005', 1), titre: 'Communic. écrite et orale' }],
  };

  it('refuse SSH3501 et la communication de 1 crédit en échange, pas en « Déjà complété »', () => {
    expect(basculer(avecExclus, vide, 'SSH3501', 'echange')).toEqual({ accepte: false, raison: 'jamais-au-contrat' });
    expect(basculer(avecExclus, vide, 'LOG3005', 'echange')).toEqual({ accepte: false, raison: 'jamais-au-contrat' });
    expect(basculer(avecExclus, vide, 'SSH3501', 'complete').accepte).toBe(true);
  });

  it('oublie un cours exclu coché en échange avant cette règle', () => {
    expect(choixDansLaGrille(avecExclus, { dejaCompletes: ['LOG3005'], aFaireEnEchange: ['A', 'SSH3501'] })).toEqual({
      dejaCompletes: ['LOG3005'],
      aFaireEnEchange: ['A'],
    });
  });

  it('signale moins de 12 et plus de 15 crédits, rien tant qu’aucun cours n’est coché', () => {
    expect([0, 3, 11, 12, 15, 16].map(ecartDeCharge)).toEqual([null, 'sous', 'sous', null, null, 'au-dessus']);
  });
});
