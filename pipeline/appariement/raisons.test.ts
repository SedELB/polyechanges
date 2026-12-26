import { describe, expect, it } from 'vitest';
import { lirePhrase, raisonsDe } from './raisons.js';

const SEUILS = { forte: 0.8, probable: 0.5, possible: 0.1 };

describe('lirePhrase : ce que la phrase des juges dit de chaque notion', () => {
  it('sépare ce qui est couvert de ce qui manque, et se tait sur le reste', () => {
    const phrase = 'Listes, piles, files, tri et graphes couverts ; manquent arbres équilibrés, files de priorité.';
    expect(lirePhrase(phrase, ['structures séquentielles : listes, piles, files, vecteurs', 'arbres équilibrés', 'files de priorité', 'ensembles'])).toEqual([true, false, false, null]);
  });

  it.each([
    ['Tests et corrélation ; vecteurs aléatoires et théorèmes limites peu détaillés.', 'vecteurs aléatoires'],
    ['Requêtes et indexation communes ; administration de bases non mentionnée.', 'administration de bases'],
    ['Processus et mémoire couverts, sans ordonnancement temps réel.', 'ordonnancement temps réel'],
    ['Tri et recherche couverts mais pas le filtrage de chaînes.', 'filtrage de chaînes'],
    ['Algèbre linéaire couverte ; apprentissage profond absent.', 'apprentissage profond'],
  ])('« %s » : %s manque', (phrase, notion) => expect(lirePhrase(phrase, [notion])).toEqual([false]));

  it('ne prend pas « avec et sans contraintes » pour un manque', () => {
    expect(lirePhrase('Optimisation avec et sans contraintes couverte ; contrôle optimal absent.', ['optimisation avec et sans contraintes', 'contrôle optimal'])).toEqual([true, false]);
  });

  it('ne reconnaît pas une notion à un seul de ses mots, ni à un mot trop général', () => {
    expect(lirePhrase('Files et arbres couverts.', ['files de priorité', 'conception de systèmes'])).toEqual([null, null]);
  });
});

describe('raisonsDe', () => {
  const notions = [{ id: 'a', libelle: 'arbres équilibrés' }, { id: 'b', libelle: 'tri' }, { id: 'c', libelle: 'ensembles' }];
  const paire = { etats: ['ecrite', 'evoquee', 'ecrite'] as const, notions, probabilite: 0.9, longueur: 800 };

  it('la phrase des juges passe devant le moteur, dans les deux sens ; ailleurs, seule une notion écrite est trouvée', () => {
    const r = raisonsDe({ ...paire, relecture: { jugement: 'moyenne', raison: 'Tri couvert ; arbres équilibrés absents.' } }, SEUILS);
    expect(r.notions.map((n) => n.trouvee)).toEqual([false, true, true]);
    expect(raisonsDe({ ...paire, relecture: { jugement: 'moyenne', raison: 'Sujets communs.' } }, SEUILS).notions.map((n) => n.trouvee)).toEqual([true, false, true]);
  });

  it('dit « moins sûr » quand le calcul ou un texte trop court ne soutient pas une équivalence', () => {
    const moinsSur = (reste: object, jugement: 'elevee' | 'moyenne' | 'faible' = 'moyenne') => raisonsDe({ ...paire, relecture: { jugement, raison: 'x' }, ...reste }, SEUILS).moinsSur;
    expect(moinsSur({})).toBeUndefined();
    expect(moinsSur({ probabilite: 0.3 })).toBe(true);
    expect(moinsSur({ longueur: 60 })).toBe(true);
    // Un cours jugé faible n'est pas une équivalence : rien à nuancer.
    expect(moinsSur({ probabilite: 0.3 }, 'faible')).toBeUndefined();
  });
});
