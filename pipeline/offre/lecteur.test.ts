import { describe, expect, it } from 'vitest';
import { prouver, resumer } from './controle.js';
import { coursOffert, net, nombre, type PageLue, reunir } from './lecteur.js';
import { fichierOffre } from './modele.js';
import { versCoursLibres } from './publier.js';

const cours = (autres: Partial<Parameters<typeof coursOffert>[0]> = {}) =>
  coursOffert({ id: 'PH101', titre: ' Optics\n I ', departement: 'Physics', niveau: 'premier-cycle', sessions: ['2026-3'], ...autres });
const page = (texte: string, type = 'text/html'): { lire: () => Promise<PageLue> } => ({
  lire: async () => ({ url: 'https://exemple.test/', texte, corps: Buffer.from(texte), type, consulteLe: '2026-12-24T00:00:00.000Z' }),
});

describe('lecture d’une offre', () => {
  it('nettoie les textes et laisse vide ce qui n’est pas publié', () => {
    expect(net('A\u00a0 B\u200b\n')).toBe('A B');
    expect([nombre('7,5'), nombre('3.0'), nombre(''), nombre('n/a'), nombre(null)]).toEqual([7.5, 3, null, null, null]);
    expect(cours()).toEqual({
      id: 'PH101',
      titre: 'Optics I',
      titreOriginal: 'Optics I',
      departement: 'Physics',
      niveau: 'premier-cycle',
      deuxCycles: false,
      type: null,
      credits: null,
      heures: [0, 0],
      sessions: ['2026-3'],
      anglais: false,
    });
  });

  it('réunit les groupes, les sessions et les cycles, sans perdre une valeur publiée', () => {
    const [reuni, ...autres] = reunir([
      cours({ credits: 3, anglais: true, heures: [3, 1], type: 'Elective' }),
      cours({ titre: 'Optics 1', niveau: 'cycles-superieurs', sessions: ['2027-1'], francais: true }),
      cours({ id: 'PH099' }),
    ]).reverse();
    expect(autres.map((c) => c.id)).toEqual(['PH099']);
    expect(reuni).toMatchObject({ titre: 'Optics 1', niveau: 'premier-cycle', deuxCycles: true, credits: 3, heures: [3, 1], type: 'Elective', sessions: ['2026-3', '2027-1'], anglais: true, francais: true });
  });

  it('refuse une phrase officielle qui n’est pas dans sa page', async () => {
    const acces = page('<html><body><script>Exchange students may take law.</script><p>Exchange <b>students</b> may take undergraduate courses, except medicine.</p></body></html>');
    const url = 'https://exemple.test/';
    await expect(prouver(acces, { url, texte: 'Exchange students may take undergraduate courses, […] medicine' })).resolves.toMatchObject({ consulteLe: '2026-12-24T00:00:00.000Z' });
    await expect(prouver(acces, { url, texte: 'Exchange students may take law' })).rejects.toThrow('pas dans');
  });

  it('montre ce qui ne concorde pas avec le site', () => {
    const lus = [cours({ credits: 3 }), cours({ titre: 'Waves', credits: 3 }), cours({ id: 'CH1', titre: 'Dr. Exemple &amp; co' })];
    const offre = fichierOffre.parse({ universite: 'exemple-aa', source: { url: 'https://exemple.test/', consulteLe: '2026-12-24T00:00:00.000Z' }, sessions: ['2026-3'], cours: reunir(lus) });
    const resume = resumer(offre, lus, () => true, [{ id: 'PH101', titre: 'Optique', credits: 4 } as never, { id: 'ZZ9', titre: 'x', credits: 1 } as never]).join('\n');
    expect(resume).toContain('plusieurs titres pour un code : 1 : PH101');
    expect(resume).toContain('1 des 2 retrouvés ; titre différent 1');
    expect(resume).toContain('crédits différents 1 : PH101 4/3 ; absents 1 : ZZ9');
    expect(resume).toContain('suspects (balise, courriel, « Prof. ») : 1');
  });

  it('un catalogue annuel ne dit pas la saison, et le français se voit', () => {
    const offre = { universite: 'kaist-kr', source: { url: 'https://exemple.test/', consulteLe: '2026-12-24T00:00:00.000Z' }, sessions: ['2026-2027'], cours: [cours({ credits: 3, sessions: ['2026-2027'], francais: true })] };
    expect(versCoursLibres(fichierOffre.parse(offre), [], null).departements[0]!.cours).toEqual([{ id: 'PH101', titre: 'Optics I', credits: 3, heures: [0, 0], saisons: [], francais: true }]);
    expect(() => fichierOffre.parse({ ...offre, sessions: ['2026-2'] })).toThrow();
  });
});
