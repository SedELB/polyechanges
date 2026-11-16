import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { University } from '../../../../shared/types';
import type { SharedSelection } from '../../logic/share/selection';
import { fixtureData } from '../../test/fixtures';
import { droppedLabels, readSharedLink, selectionSummary, universityNames } from './sharedLink';

const read = (query: string) => readSharedLink(new URLSearchParams(query), fixtureData);

const sel = (over: Partial<SharedSelection> = {}): SharedSelection => ({
  countryCode: null,
  term: 'automne',
  sigles: [],
  choices: [],
  step: 'pays',
  ...over,
});

describe('readSharedLink', () => {
  it.each(['', 'utm_source=courriel', 'pays=&cours=,,&choix=%20,&etape=', 'x=TW&Pays=TW'])(
    'rien à faire sans valeur du lien de partage : « %s »',
    (query) => {
      expect(read(query)).toBeNull();
    },
  );

  it('un pays seul et connu ouvre ses cours sans toucher au reste', () => {
    expect(read('pays=JP')).toEqual({ kind: 'pays', countryCode: 'JP' });
    expect(read('pays=%20TW%20&utm_source=courriel')).toEqual({ kind: 'pays', countryCode: 'TW' });
  });

  it('avec une autre clé, c’est une sélection complète', () => {
    expect(read('pays=TW&etape=pays')).toEqual({ kind: 'selection', selection: sel({ countryCode: 'TW' }), dropped: [] });
    expect(read('pays=TW&trimestre=hiver')).toEqual({
      kind: 'selection',
      selection: sel({ countryCode: 'TW', term: 'hiver', step: 'cours' }),
      dropped: [],
    });
  });

  it('relit la sélection et les valeurs écartées', () => {
    expect(read('pays=TW&trimestre=hiver&cours=INF3710,LOG3430,INF9999&choix=ntu-tw&etape=resultats')).toEqual({
      kind: 'selection',
      selection: sel({ countryCode: 'TW', term: 'hiver', sigles: ['INF3710', 'LOG3430'], choices: ['ntu-tw'], step: 'resultats' }),
      dropped: ['INF9999'],
    });
    // Sans pays, la sélection s’ouvre sur la carte, cours déjà cochés.
    expect(read('cours=INF3710')).toEqual({ kind: 'selection', selection: sel({ sigles: ['INF3710'] }), dropped: [] });
  });

  it('sans valeur que les données connaissent, ne change rien', () => {
    expect(read('pays=ZZ')).toEqual({ kind: 'rien', dropped: ['ZZ'] });
    expect(read('pays=ZZ&cours=INF9999&choix=mit-us')).toEqual({ kind: 'rien', dropped: ['ZZ', 'INF9999', 'mit-us'] });
    expect(read('etape=choix')).toEqual({ kind: 'rien', dropped: ['choix'] });
    // Valeurs par défaut seulement : rien à reprendre, rien à signaler.
    expect(read('trimestre=automne&etape=pays')).toEqual({ kind: 'rien', dropped: [] });
  });
});

describe('droppedLabels', () => {
  const labels = (query: string) => {
    const params = new URLSearchParams(query);
    const link = readSharedLink(params, fixtureData);
    return droppedLabels(link && link.kind !== 'pays' ? link.dropped : [], params, fixtureData);
  };

  it('nomme une étape comme les étapes de l’outil, une étape inconnue telle quelle', () => {
    expect(labels('pays=TW&cours=INF9999&etape=resultats')).toEqual(['INF9999', 'étape « Universités »']);
    expect(labels('pays=TW&cours=INF3710&etape=resul')).toEqual(['étape « resul »']);
    expect(labels('pays=TW&etape=choix')).toEqual(['étape « Mes choix »']);
  });

  it('nomme une université connue écartée car en trop ; laisse le reste tel quel', () => {
    expect(labels('choix=ntu-tw,nycu-tw,ncku-tw,tohoku-jp,mit-us&etape=choix')).toEqual(['Tohoku University', 'mit-us']);
    expect(labels('pays=KR&trimestre=ete&cours=INF3710,SSH3501')).toEqual(['KR', 'ete', 'SSH3501']);
    // « choix » écarté comme cours, sans étape demandée : pas une étape.
    expect(labels('pays=TW&cours=INF3710,choix')).toEqual(['choix']);
  });
});

describe('selectionSummary', () => {
  it('résume pays, départ, cours et universités gardées', () => {
    expect(
      selectionSummary(sel({ countryCode: 'TW', term: 'hiver', sigles: ['INF3710', 'LOG3430'], choices: ['ntu-tw'], step: 'resultats' })),
    ).toBe('Taïwan · départ en hiver · 2 cours de Poly · 1 université gardée');
    expect(selectionSummary(sel({ countryCode: 'JP', sigles: ['INF2610'], choices: ['tohoku-jp', 'ntu-tw'] }))).toBe(
      'Japon · départ en automne · 1 cours de Poly · 2 universités gardées',
    );
  });

  it('omet ce que le lien ne porte pas', () => {
    expect(selectionSummary(sel({ choices: ['ntu-tw'], step: 'choix' }))).toBe('départ en automne · 1 université gardée');
    expect(selectionSummary(sel({ term: 'hiver' }))).toBe('départ en hiver');
  });
});

describe('universityNames', () => {
  it('donne les noms dans l’ordre, l’identifiant d’une université inconnue tel quel', () => {
    expect(universityNames(['tohoku-jp', 'ntu-tw', 'mit-us'], fixtureData)).toEqual(['Tohoku University', 'National Taiwan University', 'mit-us']);
  });
});

describe('données réelles (site/public/data)', () => {
  const universities = JSON.parse(readFileSync(resolve('site/public/data/universities.json'), 'utf8')) as University[];
  const data = { ...fixtureData, universities };

  it('le lien « pays seul » d’une page d’université ouvre les cours de chaque pays des données', () => {
    const countries = [...new Set(universities.map((u) => u.countryCode))];
    expect(countries.length).toBeGreaterThan(1);
    for (const countryCode of countries) {
      expect(readSharedLink(new URLSearchParams(`pays=${countryCode}`), data), countryCode).toEqual({ kind: 'pays', countryCode });
    }
  });
});
