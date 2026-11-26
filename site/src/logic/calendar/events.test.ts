import { describe, expect, it } from 'vitest';
import { GUIDE_SECTIONS } from '../../content/guide/guide';
import { fixtureData } from '../../test/fixtures';
import { depositEvents, parseDepositPeriod, termEvents } from './events';

describe('parseDepositPeriod', () => {
  it('lit une période dans un mois ou sur deux mois', () => {
    expect(parseDepositPeriod('période de dépôt du 4 au 18 janvier 2027.')).toEqual({ start: '2027-01-04', end: '2027-01-18' });
    expect(parseDepositPeriod('période de dépôt du 30 avril au 17 mai 2027.')).toEqual({ start: '2027-04-30', end: '2027-05-17' });
    expect(parseDepositPeriod('du 15 décembre au 10 janvier 2027')).toEqual({ start: '2026-12-15', end: '2027-01-10' });
  });

  it('ne devine rien quand l’extrait est incomplet', () => {
    expect(parseDepositPeriod('au mois de février')).toBeNull();
    expect(parseDepositPeriod('du 4 au 18 janvier')).toBeNull();
    expect(parseDepositPeriod('du 4 au 18 brumaire 2027')).toBeNull();
  });
});

describe('depositEvents', () => {
  it('reprend les périodes de dépôt du guide, chacune avec son extrait exact', () => {
    const events = depositEvents();
    expect(events.map((e) => [e.start, e.end])).toEqual([
      ['2027-01-04', '2027-01-18'],
      ['2027-04-30', '2027-05-17'],
    ]);
    const quotes = GUIDE_SECTIONS.flatMap((s) => s.facts).map((f) => f.quote);
    for (const e of events) {
      const quote = /extrait : « (.*) »/.exec(e.description)![1]!;
      expect(quotes).toContain(quote);
      expect(e.description).toContain('non officiel');
      expect(e.url).toMatch(/^https:\/\/etudiant\.polymtl\.ca\//);
    }
  });

  it('n’exporte pas un fait sans période complète', () => {
    const sections = [{ id: 'x', title: 'x', facts: [{ text: 't', page: 'preparer' as const, line: 1, quote: 'période de dépôt en janvier' }] }];
    expect(depositEvents(sections)).toEqual([]);
  });
});

describe('termEvents', () => {
  const tohoku = fixtureData.universities.find((u) => u.id === 'tohoku-jp')!;

  it('exporte les dates publiées du trimestre, avec leur source', () => {
    const events = termEvents(tohoku, 'fall');
    expect(events.map((e) => [e.start, e.summary])).toEqual([
      ['2026-10-01', 'Tohoku University : début du trimestre d’automne'],
      ['2027-02-05', 'Tohoku University : fin du trimestre d’automne'],
      ['2027-02-20', 'Tohoku University : fin des examens d’automne'],
    ]);
    expect(events[0]!.description).toContain('« Fall term begins Oct 1 »');
  });

  it('n’invente aucune date : non publiée, sans source ou extrait perdu, elle est omise', () => {
    const { 'terms.fall.end': _end, ...provenance } = tohoku.provenance;
    const u = {
      ...tohoku,
      terms: { ...tohoku.terms, fall: { ...tohoku.terms.fall!, start: null } },
      provenance: { ...provenance, 'terms.fall.examsEnd': { ...tohoku.provenance['terms.fall.examsEnd']!, stale: true as const } },
    };
    expect(termEvents(u, 'fall')).toEqual([]);
    expect(termEvents({ ...tohoku, terms: { fall: null, spring: null } }, 'spring')).toEqual([]);
  });
});
