import { describe, expect, it } from 'vitest';
import { echelleEntiere, echelleVoyage, ETROITE, LARGE, viser } from './geometrie';
import { arretDe, arretsDe, type Avancement, type Choix, titreDe, voieEntre, voiesFaites } from './plan';

const choix = (id: string, plus: Partial<Choix> = {}): Choix => ({ id, nom: id.toUpperCase(), cours: 4, credits: 12, complet: true, ...plus });
const avancement = (plus: Partial<Avancement> = {}): Avancement => ({ profil: 'A2024', grille: '8 faits, 4 en échange', choix: [], bilan: false, ...plus });
const etats = (a: Avancement, ici: number | null) => arretsDe(a, ici).map((x) => x.etat[0]).join('');

describe('le plan du trajet', () => {
  it('sait à quel arrêt mène chaque page', () => {
    const de = (url: string, ouverte: string | null = null, ids = ['a', 'b']) => arretDe(url, ids, ouverte);
    expect(['/profil', '/grille', '/bilan', '/dossier?piece=contrat'].map((u) => de(u))).toEqual([0, 1, 8, 9]);
    expect(de('/universite?choix=3')).toBe(6);
    expect(de('/universite', 'a')).toBe(2);
    expect(de('/universite?fiche=x', null, [])).toBe(2);
    expect(de('/correspondance?cours=INF2610', 'b')).toBe(5);
    // Une université à l'essai n'est pas un des choix : elle n'a pas d'arrêt. Les autres pages non plus.
    expect([de('/correspondance', 'z'), de('/'), de('/equivalences')]).toEqual([null, null, null]);
  });

  it('avance d’un arrêt à la fois, et va au bilan par le dernier choix fait', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((de) => voieEntre(de, de + 1, 3))).toEqual(['0-1', '1-2', '2-3', '3-4', '4-5', '5-6', '6-7']);
    expect([voieEntre(7, 8, 3), voieEntre(8, 9, 3)]).toEqual(['7-8', '8-9']);
    // « Passer au bilan », depuis le choix qu'on laisse vide.
    expect([voieEntre(4, 8, 1), voieEntre(3, 8, 1), voieEntre(6, 8, 2)]).toEqual(['3-8', '3-8', '5-8']);
    // Reculer, sauter ou venir d'ailleurs ne fait pas un voyage.
    expect([voieEntre(3, 2, 1), voieEntre(1, 3, 1), voieEntre(3, 8, 3), voieEntre(null, 1, 0), voieEntre(2, null, 0)]).toEqual([null, null, null, null, null]);
  });

  it('montre ce qui est fait, où on est, et ce qui reste', () => {
    expect(etats(avancement({ profil: null, grille: null }), 0)).toBe('iaaaaaaaaa');
    expect(etats(avancement({ choix: [choix('kaist'), choix('tum', { cours: 3, credits: 9, complet: false })] }), 5)).toBe('fffffiaaaa');
    const [, , , , , tum] = arretsDe(avancement({ choix: [choix('kaist'), choix('tum', { cours: 3, credits: 9, complet: false })] }), 1);
    expect(tum).toMatchObject({ etat: 'avenir', detail: '3 cours, 9 sur 12 crédits', vers: '/correspondance' });
  });

  it('mène aux arrêts atteints seulement', () => {
    const a = arretsDe(avancement({ choix: [choix('kaist')] }), 4);
    expect(a.map((x) => x.vers)).toEqual(['/profil', '/grille', '/universite', '/correspondance', '/universite', null, null, null, null, null]);
    expect(a[2].params).toEqual({ fiche: 'kaist' });
    expect(a[4].params).toEqual({ choix: '2' });
  });

  it('efface les choix laissés vides une fois au bilan', () => {
    const un = avancement({ choix: [choix('kaist')] });
    expect(arretsDe(un, 4).some((x) => x.saute)).toBe(false);
    expect(arretsDe(un, 8).flatMap((x) => (x.saute ? [x.rang] : []))).toEqual([4, 5, 6, 7]);
    expect(voiesFaites(un, 8)).toEqual(['0-1', '1-2', '2-3', '3-8']);
    expect(voiesFaites(avancement({ choix: [choix('a'), choix('b')], bilan: true }), 9)).toEqual(['0-1', '1-2', '2-3', '3-4', '4-5', '5-8', '8-9']);
    expect(arretsDe(avancement({ choix: [choix('a'), choix('b')], bilan: true }), 9)[8]).toMatchObject({ etat: 'fait', detail: '2 choix prêts' });
  });

  it('dit où on arrive', () => {
    const c = [choix('kaist')];
    expect([0, 1, 2, 3, 4, 6, 8, 9].map((n) => titreDe(n, c))).toEqual([
      'Définis ton profil',
      'Coche tes cours faits et à faire',
      'Choisis ta 1re université',
      'Choisis tes cours à KAIST',
      'Choisis ta 2e université',
      'Choisis ta 3e université',
      'Vérifie ton bilan',
      'Prépare ton dossier',
    ]);
  });
});

describe.each([
  ['ordinateur', LARGE],
  ['téléphone', ETROITE],
])('le tracé sur un %s', (_, g) => {
  it('relie chaque arrêt au suivant, et les deux détours', () => {
    const suites = [...Array(9)].map((_, i) => `${i}-${i + 1}`);
    expect(Object.keys(g.voies).sort()).toEqual([...suites, '3-8', '5-8'].sort());
    for (const [voie, d] of Object.entries(g.voies)) {
      const [de, vers] = voie.split('-').map((r) => g.arrets[Number(r)]);
      expect(d.startsWith(`M${de[0]} ${de[1]}H`)).toBe(true);
      expect(d.endsWith(`H${vers[0]}`)).toBe(true);
    }
  });

  it('tient dans son cadre, arrêts, voies et noms compris', () => {
    const [gauche, droite] = [g.centre[0] - g.taille[0] / 2, g.centre[0] + g.taille[0] / 2];
    const x = Object.values(g.voies).flatMap((d) => [...d.matchAll(/[MQH ](\d+) \d+|H(\d+)/g)].map((m) => Number(m[1] ?? m[2])));
    expect(Math.min(...x)).toBeGreaterThan(gauche);
    expect(Math.max(...x)).toBeLessThan(droite);
    // Le nom le plus long, sous l'arrêt le plus proche du bord (une lettre fait à peu près la moitié de sa hauteur).
    const demi = (g.texte.max * g.texte.detail * 0.5) / 2;
    expect(Math.min(...g.arrets.map((a) => a[0])) - demi).toBeGreaterThan(gauche);
    expect(Math.max(...g.arrets.map((a) => a[0])) + demi).toBeLessThan(droite);
  });
});

describe('la caméra', () => {
  it('voit large : plusieurs arrêts à la fois, sur un téléphone comme sur un grand écran', () => {
    for (const l of [1024, 1440, 1920]) expect(l / echelleVoyage(LARGE, l)).toBeGreaterThan(1650);
    for (const l of [320, 375, 430]) expect(l / echelleVoyage(ETROITE, l)).toBeGreaterThan(700);
  });

  it('montre tout le plan si l’écran est assez haut, sinon le garde lisible', () => {
    expect(echelleEntiere(LARGE, 1440, 840) * LARGE.taille[1]).toBeCloseTo(840);
    expect(echelleEntiere(ETROITE, 375, 750) * ETROITE.taille[0]).toBeCloseTo(375);
    expect(echelleEntiere(LARGE, 812, 314) * LARGE.taille[1]).toBeGreaterThan(314);
  });

  it('ne laisse pas plus d’un quart de l’écran vide', () => {
    const [x, y] = viser(LARGE, LARGE.arrets[0], 0.82, 1440, 900);
    expect(y - 900 / 0.82 / 2).toBeCloseTo(LARGE.centre[1] - LARGE.taille[1] / 2 - 900 / 0.82 / 4);
    expect(x).toBeGreaterThan(LARGE.arrets[0][0]);
    expect(viser(LARGE, LARGE.arrets[4], 0.82, 1440, 900)).toEqual(LARGE.arrets[4]);
  });
});
