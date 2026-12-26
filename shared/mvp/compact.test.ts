import { describe, expect, it } from 'vitest';
import { abreger, developper } from './compact.js';
import type { FichierCorrespondances } from './contrat.js';

const n = (id: string) => ({ id, libelle: `notion ${id}` });
const charge = { credits: 3, heures: '3-1.5-4.5' };
const fichier: FichierCorrespondances = {
  universite: 'exemple-aa',
  critere: 'v2',
  calculeLe: '2026-12-23',
  correspondances: [
    { sigle: 'INF1', coursHote: 'A1', pourcentage: (2 / 3) * 100, notionsCouvertes: [n('a'), n('c')], notionsManquantes: [n('b')], poly: charge, hote: { credits: 5, heures: null }, compatibilite: 0.812, ordre: 0.9005, notions: [{ ...n('a'), trouvee: true }, { ...n('b'), trouvee: true }, { ...n('c'), trouvee: false }], moinsSur: true, relecture: { jugement: 'elevee', raison: 'Même contenu.', relueLe: '2026-12-22' } },
    { sigle: 'INF1', coursHote: 'A2', pourcentage: 0, notionsCouvertes: [], notionsManquantes: [n('a'), n('b'), n('c')], poly: charge, hote: { credits: null, heures: null }, horsListe: true, relecture: null },
    { sigle: 'INF2', coursHote: 'A2', pourcentage: 0, notionsCouvertes: [], notionsManquantes: [n('a'), n('b'), n('c')], poly: charge, hote: { credits: null, heures: null }, plusProche: true, relecture: { jugement: 'pas-equivalent', raison: 'Autre matière.', relueLe: '2026-12-23' } },
  ],
};

describe('forme abrégée des correspondances', () => {
  it('redonne exactement les correspondances de départ', () => {
    expect(developper(abreger(fichier, () => [n('a'), n('b'), n('c')]))).toEqual(fichier);
  });

  it('n’écrit les notions d’un cours de Poly qu’une fois', () => {
    const { poly } = abreger(fichier, () => [n('a'), n('b'), n('c')]);
    expect(JSON.stringify(poly['INF1']).match(/notion a/g)).toHaveLength(1);
  });
});
