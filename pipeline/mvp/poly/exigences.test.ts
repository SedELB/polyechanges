import { describe, expect, it } from 'vitest';
import { cleExigences, lireExigences, lireExigencesPage } from './exigences.js';

describe('lireExigences (texte des grilles)', () => {
  it('lit « et », « ou » et les préalables en crédits', () => {
    expect(lireExigences('INF1015 et INF1600')).toEqual([
      { type: 'cours', sigles: ['INF1015'] },
      { type: 'cours', sigles: ['INF1600'] },
    ]);
    expect(lireExigences('MTH1007 ou MTH1008')).toEqual([{ type: 'cours', sigles: ['MTH1007', 'MTH1008'] }]);
    expect(lireExigences('INF3405 et 60 crédits')).toEqual([
      { type: 'cours', sigles: ['INF3405'] },
      { type: 'credits', credits: 60 },
    ]);
    expect(lireExigences('55 crédits')).toEqual([{ type: 'credits', credits: 55 }]);
    expect(lireExigences('INF1015 et (MTH1006 ou MTH1007)')).toEqual([
      { type: 'cours', sigles: ['INF1015'] },
      { type: 'cours', sigles: ['MTH1006', 'MTH1007'] },
    ]);
  });

  it('rend une liste vide sans exigence', () => {
    expect(lireExigences(null)).toEqual([]);
    expect(lireExigences('')).toEqual([]);
  });

  it('refuse tout ce qui n’est ni un sigle ni des crédits', () => {
    expect(() => lireExigences('INF1015 et Voir note')).toThrow(/illisible/);
    expect(() => lireExigences('1810')).toThrow(/illisible/);
  });
});

describe('lireExigencesPage (texte de la page officielle)', () => {
  it('lit les formes de la page : virgules, mentions du bac, « cr. »', () => {
    expect(cleExigences(lireExigencesPage('INF1015, INF1205 ou INF2205, INF1600').exigences)).toEqual([
      'INF1015',
      'INF1205 ou INF2205',
      'INF1600',
    ]);
    expect(lireExigencesPage('INF3405 et 60 crédits pour les étudiants du baccalauréat.').exigences).toEqual([
      { type: 'cours', sigles: ['INF3405'] },
      { type: 'credits', credits: 60 },
    ]);
    expect(lireExigencesPage('27 cr.').exigences).toEqual([{ type: 'credits', credits: 27 }]);
    expect(lireExigencesPage('Aucun')).toEqual({ exigences: [], nonLu: [] });
    expect(cleExigences(lireExigencesPage('INF1500 et (INF1005C ou INF1007)').exigences)).toEqual([
      'INF1005C ou INF1007',
      'INF1500',
    ]);
  });

  it('signale ce qu’elle ne sait pas lire au lieu de le deviner', () => {
    const r = lireExigencesPage('Voir note et 70 crédits pour les étudiants au baccalauréat');
    expect(r.exigences).toEqual([{ type: 'credits', credits: 70 }]);
    expect(r.nonLu).toEqual(['Voir note']);
  });
});
