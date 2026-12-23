import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { UNIVERSITES } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { CLE_UNIVERSITE } from '../parcours/parcours';
import { Comparer } from './comparer';

const LONG = 'Texte d’exemple. '.repeat(10);
const universites: Universite[] = [
  { ...UNIVERSITES[0], moveOn: { ...UNIVERSITES[0].moveOn, tests: { texte: LONG, source: UNIVERSITES[0].moveOn.places!.source } } },
  UNIVERSITES[1],
  { ...UNIVERSITES[1], id: 'exemple-cc', nom: 'CC' },
  { ...UNIVERSITES[1], id: 'exemple-dd', nom: 'DD' },
];
const fichiers = {
  ...FICHIERS_EXEMPLE,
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
  it('met côte à côte les cours à faire et les faits MoveOn, avec leur source', async () => {
    const { element } = await rendre({ adresse: 'u=exemple-aa,exemple-bb,inconnue' });
    expect([...element.querySelectorAll('thead th a')].map(texte)).toEqual(universites.slice(0, 2).map((u) => u.nom));
    expect(ligne(element, 'Cours de ta grille')).toEqual(['2', 'Non comparés']);
    expect(ligne(element, 'EXM1000')).toEqual(['Équivalent', 'Non comparés']);
    expect(ligne(element, 'EXM2000')).toEqual(['Aucun', 'Non comparés']);
    expect(ligne(element, 'GPA')).toEqual(universites.slice(0, 2).map((u) => u.moveOn.gpa?.texte ?? 'Non disponible'));
    expect(ligne(element, 'Source')[0]).toContain('Fiche MoveOn');
  });

  it('replie un long texte MoveOn', async () => {
    const { element } = await rendre({ adresse: 'u=exemple-aa' });
    expect(texte(element.querySelector('tbody details summary'))).toBe('Lire le texte');
    expect(texte(element.querySelector('tbody details p'))).toBe(LONG.trim());
  });

  it('ajoute jusqu’à trois universités, et en retire, par l’adresse', async () => {
    const { element, attendre, cliquer, bouton } = await rendre({ adresse: 'u=exemple-aa,exemple-bb' });
    const ajout = element.querySelector<HTMLSelectElement>('#ajout')!;
    expect([...ajout.options].map((o) => o.value)).toEqual(['', 'exemple-cc', 'exemple-dd']);
    ajout.value = 'exemple-cc';
    ajout.dispatchEvent(new Event('change'));
    await attendre();
    expect(element.querySelectorAll('thead th')).toHaveLength(3);
    expect(element.querySelector('#ajout')).toBeNull();
    await cliquer(bouton('Retirer'));
    expect(TestBed.inject(Router).parseUrl(TestBed.inject(Router).url).queryParams['u']).toBe('exemple-bb,exemple-cc');
    expect(element.querySelectorAll('thead th')).toHaveLength(2);
  });

  it('choisit une université depuis la comparaison', async () => {
    const { element, cliquer, bouton } = await rendre({ adresse: 'u=exemple-aa' });
    await cliquer(bouton('Choisir AA') ?? bouton('Choisir'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-aa');
    expect(texte(element.querySelector('tfoot'))).toContain('Choisie');
  });

  it('dit quoi faire sans université à comparer', async () => {
    const { element } = await rendre();
    expect(texte(element.querySelector('.vide'))).toContain('Aucune université à comparer');
    expect(element.querySelector('table')).toBeNull();
  });
});
