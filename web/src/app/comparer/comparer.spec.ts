import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE, GRILLE_A_REMPLIR, GRILLE_LOURDE, OPTIONS, UNIVERSITES } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { GuideService } from '../parcours/guide';
import { CLE_UNIVERSITE } from '../parcours/parcours';
import { Comparer } from './comparer';

const LONG = 'Texte d’exemple. '.repeat(10);
const universites: Universite[] = [
  { ...UNIVERSITES[0], moveOn: { ...UNIVERSITES[0].moveOn, tests: { texte: LONG, source: UNIVERSITES[0].moveOn.places!.source } } },
  UNIVERSITES[1],
  { ...UNIVERSITES[1], id: 'exemple-cc', nom: 'CC' },
  { ...UNIVERSITES[1], id: 'exemple-dd', nom: 'DD' },
];
const GRILLE_EXEMPLE = 'data/grilles/EXA/A2000-H2001/exemple.json';
const fichiers = {
  ...FICHIERS_EXEMPLE,
  [GRILLE_EXEMPLE]: GRILLE_LOURDE,
  'data/universites.json': universites,
  'data/couverture.json': {
    'exemple-aa': { cours: 4, sigles: ['EXM1000', 'EXM3000', 'HORS9999'] },
    'exemple-bb': { cours: 0, sigles: [] },
  },
};
const rendre = (depart: Depart = {}) => monter(Comparer, { fichiers, aFaireEnEchange: ['EXM1000', 'EXM2000'], ...depart });
const ligne = (element: HTMLElement, titre: string) => {
  const tr = [...element.querySelectorAll('tbody tr')].find((l) => texte(l.querySelector('th')).startsWith(titre));
  return [...(tr?.querySelectorAll('td') ?? [])].map(texte);
};

describe('Comparer', () => {
  it('ne cherche pas d’équivalent pour un cours libre', async () => {
    const { element } = await rendre({
      adresse: 'u=exemple-aa',
      aFaireEnEchange: ['EXM1000', 'Cours libre 1'],
      auChoix: { '6 cr. au choix@': ['Cours libre 1'] },
      fichiers: { ...fichiers, [GRILLE_EXEMPLE]: GRILLE_A_REMPLIR, 'data/options/EXA.json': OPTIONS },
    });
    expect(ligne(element, 'EXM1000')).toEqual(['Bonne équivalence']);
    expect(texte(element)).not.toContain('Cours libre');
  });

  it('met côte à côte les cours à faire et les faits MoveOn, avec leur source', async () => {
    const { element } = await rendre({ adresse: 'u=exemple-aa,exemple-bb,inconnue' });
    expect([...element.querySelectorAll('thead th a')].map(texte)).toEqual(universites.slice(0, 2).map((u) => u.nom));
    expect(ligne(element, 'Cours de ta grille')).toEqual(['2', 'Non comparés']);
    expect(ligne(element, 'EXM1000')).toEqual(['Bonne équivalence', 'Non comparés']);
    expect(ligne(element, 'EXM2000')).toEqual(['Équivalence faible', 'Non comparés']);
    expect(ligne(element, 'GPA')).toEqual(universites.slice(0, 2).map((u) => u.moveOn.gpa?.texte ?? 'Non disponible'));
    expect(ligne(element, 'Source')[0]).toContain('Répertoire MoveOn de Poly');
  });

  it('replie un long texte MoveOn', async () => {
    const { element } = await rendre({ adresse: 'u=exemple-aa' });
    expect(texte(element.querySelector('tbody details summary'))).toBe('Lire le texte');
    expect(texte(element.querySelector('tbody details p'))).toBe(LONG.trim());
  });

  it('ajoute des universités jusqu’à cinq, et en retire, par l’adresse', async () => {
    const { element, attendre, cliquer, bouton } = await rendre({ adresse: 'u=exemple-aa,exemple-bb' });
    const ajout = element.querySelector<HTMLInputElement>('#ajout')!;
    const proposes = () => [...element.querySelectorAll('#ajout-liste li')].map(texte);
    const ecrire = async (mots: string) => {
      ajout.value = mots;
      ajout.dispatchEvent(new Event('input'));
      await attendre();
    };
    // Par le pays, puis par le nom.
    await ecrire('barb');
    expect(proposes()).toEqual(['CC Barbade', 'DD Barbade']);
    await ecrire('cc');
    expect(proposes()).toEqual(['CC Barbade']);
    ajout.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await attendre();
    expect(element.querySelectorAll('thead th')).toHaveLength(3);
    expect(element.querySelector('#ajout')).not.toBeNull();
    await cliquer(bouton('Retirer'));
    expect(TestBed.inject(Router).parseUrl(TestBed.inject(Router).url).queryParams['u']).toBe('exemple-bb,exemple-cc');
    expect(element.querySelectorAll('thead th')).toHaveLength(2);
  });

  it('choisit une université depuis la comparaison', async () => {
    const { element, cliquer, bouton } = await rendre({ adresse: 'u=exemple-aa' });
    await cliquer(bouton('Choisir AA') ?? bouton('Choisir'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-aa');
    expect(texte(element.querySelector('tfoot'))).toContain('1er choix');
  });

  it('une université sans cours ne se choisit pas : sa fiche dit pourquoi', async () => {
    const { element, bouton } = await rendre({ adresse: 'u=exemple-bb' });
    expect(bouton('Choisir')).toBeNull();
    expect(bouton('Voir sa fiche')?.getAttribute('href')).toContain('/universite?fiche=exemple-bb');
    expect(texte(element.querySelector('tfoot'))).not.toContain('Remplacer');
  });

  it('dit les programmes que Poly nomme ; sans le tien, « Choisir » ouvre la fiche avec la question', async () => {
    const nommant = { ...universites[0], moveOn: { ...universites[0].moveOn, programmes: { noms: ['Génie civil', 'Génie chimique'], source: UNIVERSITES[0].moveOn.places!.source } } };
    const { element, cliquer, bouton } = await rendre({ adresse: 'u=exemple-aa', fichiers: { ...fichiers, 'data/universites.json': [nommant, ...universites.slice(1)] } });
    expect(ligne(element, 'Programmes de génie offerts')).toEqual(['Génie civil et chimique']);
    await cliquer(bouton('Choisir'));
    expect(TestBed.inject(GuideService).choix()).toEqual([]);
    expect(TestBed.inject(GuideService).aConfirmer()).toBe('exemple-aa');
    expect(TestBed.inject(Router).url).toBe('/universite?fiche=exemple-aa');
  });

  it('ajoute d’un coup ses autres choix à la comparaison, devant', async () => {
    const { element, cliquer, bouton } = await rendre({ adresse: 'u=exemple-cc', universite: 'exemple-bb' });
    await cliquer(bouton('Ajouter mon autre choix'));
    expect([...element.querySelectorAll('thead th a')].map(texte)).toEqual(['Université d’exemple BB', 'CC']);
    expect(bouton('Ajouter mon autre choix')).toBeNull();
  });

  it('ne laisse pas choisir avant 12 crédits à faire en échange', async () => {
    const { bouton, element } = await rendre({ adresse: 'u=exemple-aa', fichiers: { ...fichiers, [GRILLE_EXEMPLE]: GRILLE } });
    expect(bouton('Choisir')).toBeNull();
    expect(texte(element.querySelector('.conseil'))).toContain('Choisis d’abord 12 crédits à faire en échange');
  });

  it('ramène à la fiche de la première université comparée, ou à la liste', async () => {
    const { element } = await rendre({ adresse: 'u=exemple-bb,exemple-aa' });
    const retour = () => element.querySelector('a.retour');
    expect(texte(retour())).toBe('Retour à Université d’exemple BB');
    expect(retour()?.getAttribute('href')).toContain('/universite?fiche=exemple-bb');
    TestBed.resetTestingModule();
    expect(texte((await rendre()).element.querySelector('a.retour'))).toBe('Retour aux universités');
  });

  it('dit quoi faire sans université à comparer', async () => {
    const { element } = await rendre();
    expect(texte(element.querySelector('.vide'))).toContain('Aucune université à comparer');
    expect(element.querySelector('table')).toBeNull();
  });

  it('propose de commencer par ses choix', async () => {
    const { element, cliquer, bouton } = await rendre({ universite: 'exemple-bb' });
    expect(texte(element.querySelector('.vide .actions'))).toContain('Université d’exemple BB');
    await cliquer(bouton('Université d’exemple BB'));
    expect(element.querySelectorAll('thead th')).toHaveLength(1);
  });
});
