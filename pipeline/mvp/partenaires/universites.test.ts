import { describe, expect, it } from 'vitest';
import { UNIVERSITES, UNIVERSITES_RETENUES } from '../config.js';
import { lireUniversites, versUniversites } from './universites.js';

describe('universités retenues (data/universities.json)', () => {
  const universites = lireUniversites(UNIVERSITES, UNIVERSITES_RETENUES);

  it('donne les 4 universités coréennes, avec coordonnées sourcées', () => {
    expect(universites.map((u) => u.id)).toEqual(['kaist-kr', 'korea-kr', 'postech-kr', 'snu-kr']);
    for (const u of universites) {
      expect(u.pays).toBe('KR');
      expect(u.coordonnees?.source.url).toMatch(/wikipedia\.org/);
    }
  });

  it('reprend les textes MoveOn tels quels, coquille comprise, chacun avec sa source', () => {
    const snu = universites.find((u) => u.id === 'snu-kr')!;
    expect(snu.moveOn.candidats?.texte).toBe('4 candidatures (2025-2026) ; 9 candidatures (20206-2027)');
    expect(snu.moveOn.places?.source.url).toBe('https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php');
    const kaist = universites.find((u) => u.id === 'kaist-kr')!;
    expect(kaist.moveOn.gpa?.texte).toBe('2.8/4');
    expect(kaist.moveOn.tests?.texte).toMatch(/^Oui : TOEFL IBT 80/);
  });

  it('ne reprend rien de nominatif (ni contact ni commentaires)', () => {
    const texte = JSON.stringify(universites);
    expect(texte).not.toMatch(/exchangeContact|Contact|comments|Dernière mise à jour/);
  });

  it('refuse un texte MoveOn sans source', () => {
    const brut = [{ id: 'x-kr', name: 'X', countryCode: 'KR', lat: null, lng: null, exchange: { places: '1 place', applications: null, gpa: null, languageRequirements: null }, provenance: {} }];
    expect(() => versUniversites(brut, ['x-kr'])).toThrow(/sans source/);
  });
});
