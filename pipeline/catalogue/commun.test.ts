import { describe, expect, it } from 'vitest';
import type { CollecteHotes } from '../mvp/partenaires/coursHotes.js';
import { completer, coursLu, sansDoublons } from './commun.js';

const source = { url: 'https://exemple.test/', consulteLe: '2026-12-22T12:00:00.000Z', sha256: 'a'.repeat(64) };
const cours = (code: string, titre: string, plus = {}) =>
  coursLu({ universite: 'u-kr', departement: 'informatique', code, niveau: 'premier-cycle', titre, source, ...plus });
const hote = (code: string, titre: string, plus = {}): CollecteHotes['cours'][number] => ({
  code, titre, credits: 3, heures: null, niveau: 'premier-cycle', source: { url: 'https://liste.test/', consulteLe: '2026-11-12' }, description: null, ...plus,
});
const avec = (...c: CollecteHotes['cours']): CollecteHotes => ({ universite: 'u-kr', cours: c });

describe('compléter les pages avec les listes de session', () => {
  it('ajoute un cours absent des pages, sauf celui d’un département hors catalogue', () => {
    const lus = completer([], avec(hote('A1', 'Un'), hote('MATH1', 'Maths')), (c) => (c.startsWith('MATH') ? null : 'informatique'));
    expect(lus.map((c) => [c._id, c.credits, c.source.sha256])).toEqual([['u-kr:A1', 3, null]]);
  });

  it('garde l’anglais officiel d’un titre coréen, sauf si le titre de session est plus précis', () => {
    const lus = completer(
      [cours('A1', 'Signals and Systems'), cours('A2', '그래픽스특강', { titreAnglais: 'Topics in Graphics' })],
      avec(hote('A1', '신호 및 시스템'), hote('A2', '그래픽스특강 : 컴퓨테이셔널 이미징')),
      () => 'informatique',
    );
    expect(lus.map((c) => [c.titre, c.titreAnglais])).toEqual([
      ['신호 및 시스템', 'Signals and Systems'],
      ['그래픽스특강 : 컴퓨테이셔널 이미징', null],
    ]);
  });

  it('ne perd pas l’anglais officiel quand seuls les espaces du titre coréen changent', () => {
    const [c] = completer([cours('A1', '컴퓨터 비전', { titreAnglais: 'Computer Vision' })], avec(hote('A1', '컴퓨터비전')), () => null);
    expect([c!.titre, c!.titreAnglais]).toEqual(['컴퓨터 비전', 'Computer Vision']);
  });

  it('prend une description seulement si la page n’en a pas, et jamais une fiche gardée hors du dépôt', () => {
    const d = (texte?: string) => ({ ...(texte ? { texte } : {}), langue: 'en' as const, source: { url: 'https://d.test/', consulteLe: '2026-11-12', sha256: null } });
    const lus = completer(
      [cours('A1', 'Un', { description: 'La description de la page.' }), cours('A2', 'Deux'), cours('A3', 'Trois')],
      avec(
        hote('A1', 'Un', { description: d('Une autre description publiée.') }),
        hote('A2', 'Deux', { description: d('Une description publiée ailleurs.') }),
        hote('A3', 'Trois', { description: d() }),
      ),
      () => null,
    );
    expect(lus.map((c) => [c.description, c.sourceDescription?.url ?? null])).toEqual([
      ['La description de la page.', null],
      ['Une description publiée ailleurs.', 'https://d.test/'],
      [null, null],
    ]);
  });

  it('garde un seul exemplaire d’un cours lu deux fois, le mieux décrit', () => {
    expect(sansDoublons([cours('A1', 'Un'), cours('A1', 'Un', { description: 'Texte' })]).map((c) => c.description)).toEqual(['Texte']);
  });
});
