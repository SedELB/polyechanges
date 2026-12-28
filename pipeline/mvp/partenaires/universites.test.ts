import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARTENAIRES, UNIVERSITES, UNIVERSITES_COREE } from '../config.js';
import { lireUniversites, versUniversites } from './universites.js';

describe('universités partenaires (data/mvp/partenaires.json)', () => {
  const universites = lireUniversites(PARTENAIRES);

  it('donne les 136 partenaires de 36 pays, chaque position avec sa source', () => {
    expect(universites).toHaveLength(136);
    expect(new Set(universites.map((u) => u.pays)).size).toBe(36);
    const placees = universites.filter((u) => u.coordonnees !== null);
    expect(placees).toHaveLength(122);
    for (const u of placees) {
      expect(Math.abs(u.coordonnees!.lat), u.id).toBeLessThanOrEqual(90);
      expect(Math.abs(u.coordonnees!.lng), u.id).toBeLessThanOrEqual(180);
      expect(u.coordonnees!.source.url, u.id).toMatch(/^https:\/\//);
    }
  });

  it('garde les 4 universités coréennes, identiques à data/universities.json', () => {
    const coree = universites.filter((u) => u.pays === 'KR');
    expect(coree.map((u) => u.id)).toEqual([...UNIVERSITES_COREE]);
    expect(coree).toEqual(versUniversites(JSON.parse(readFileSync(UNIVERSITES, 'utf8'))));
  });

  it('« 0.0 / 0.0 » dans MoveOn n’est pas une position', () => {
    expect(universites.find((u) => u.id === 'telecom-sudparis-fr')?.coordonnees).toBeNull();
  });

  it('reprend les textes MoveOn tels quels, coquille comprise, chacun avec sa source', () => {
    const snu = universites.find((u) => u.id === 'snu-kr')!;
    expect(snu.moveOn.candidats?.texte).toBe('4 candidatures (2025-2026) ; 9 candidatures (20206-2027)');
    expect(snu.moveOn.places?.source.url).toBe('https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php');
    const kaist = universites.find((u) => u.id === 'kaist-kr')!;
    expect(kaist.moveOn.gpa?.texte).toBe('2.8/4');
    expect(kaist.moveOn.tests?.texte).toMatch(/^Oui : TOEFL IBT 80/);
  });

  it('dit quels programmes de génie Poly nomme dans chaque université, avec la source', () => {
    const nommes = universites.filter((u) => u.moveOn.programmes);
    expect(nommes).toHaveLength(104);
    expect(nommes.filter((u) => u.moveOn.programmes!.noms.includes('Génie logiciel'))).toHaveLength(49);
    expect(universites.find((u) => u.id === 'rheinisch-westfalische-technische-hochschule-aachen-de')?.moveOn.programmes).toEqual({
      noms: ['Génie civil'],
      source: { url: 'https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php', consulteLe: '2026-11-25T18:41:38.357Z' },
    });
    expect(universites.find((u) => u.id === 'aalto-university-fi')?.moveOn.programmes).toBeNull();
  });

  it('ne reprend rien de nominatif (ni contact ni commentaires)', () => {
    const texte = JSON.stringify(universites);
    expect(texte).not.toMatch(/exchangeContact|Contact|comments|Dernière mise à jour|@|mailto/);
    expect(readFileSync(PARTENAIRES, 'utf8')).not.toMatch(/exchangeContact|comments|@|mailto/);
  });

  it('refuse un texte MoveOn sans source', () => {
    const brut = [{ id: 'x-kr', name: 'X', countryCode: 'KR', lat: null, lng: null, exchange: { places: '1 place', applications: null, gpa: null, languageRequirements: null, programs: null }, provenance: {} }];
    expect(() => versUniversites(brut)).toThrow(/sans source/);
  });
});
