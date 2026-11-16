import { describe, expect, it } from 'vitest';
import type { HostCourseOut, MatchOut, SiteData } from '../../../../shared/siteData';
import type { University } from '../../../../shared/types';
import { fixtureData } from '../../test/fixtures';
import {
  buildIndex,
  facets,
  highlightRanges,
  normalizeText,
  searchCourses,
  tokenize,
  type ExplorerIndex,
  type ExplorerQuery,
  type SearchOptions,
} from './search';

const index = buildIndex(fixtureData);
const ALL_CODES = ['CSIE3010', 'CSIE3020', 'CSIE3030', 'CSIE3040', 'CSIE3050', 'CSIE3060', 'DB101', 'ENG201'];
/** Caractères qui séparent les mots d'une recherche ; aucun mot n'en contient. */
const SEPARATOR = /[\s,;:!?"«»“”„]/u;

function codes(query: ExplorerQuery, options?: SearchOptions, idx: ExplorerIndex = index): string[] {
  return searchCourses(idx, query, options).results.map((h) => h.course.code);
}

function scores(idx: ExplorerIndex, text: string): [string, number][] {
  return searchCourses(idx, { text }).results.map((h) => [h.course.code, h.score]);
}

/** Cours d'accueil de test, sur le modèle du premier cours des fixtures (NTU, automne, 1er cycle). */
function host(id: number, code: string, title: string, description = '', extra: Partial<HostCourseOut> = {}): HostCourseOut {
  return { ...fixtureData.hostCourses[0], id, code, title, description, ...extra };
}

/** Fixtures avec ces seuls cours d'accueil, sans correspondances. */
function onlyCourses(hostCourses: HostCourseOut[], extra: Partial<SiteData> = {}): SiteData {
  return { ...fixtureData, hostCourses, matches: [], ...extra };
}

/** Positions [0, length[ couvertes par les plages. */
function covered(ranges: [number, number][], length: number): boolean[] {
  const marks = Array.from({ length }, () => false);
  for (const [start, end] of ranges) marks.fill(true, start, end);
  return marks;
}

/** Le compte des valeurs choisies (toutes, sans filtre) de chaque facette est le total de la recherche. */
function expectFacetsMatchTotal(idx: ExplorerIndex, query: ExplorerQuery): void {
  const { total } = searchCourses(idx, query);
  const f = facets(idx, query);
  const sum = (counts: Record<string, number>, keys: readonly string[] | undefined) =>
    (keys?.length ? keys : Object.keys(counts)).reduce((n, key) => n + (counts[key] ?? 0), 0);
  expect(sum(f.countryCode, query.countryCodes)).toBe(total);
  expect(sum(f.universityId, query.universityIds)).toBe(total);
  expect(sum(f.cycle, query.cycle && query.cycle !== 'tous' ? [query.cycle] : undefined)).toBe(total);
}

describe('normalizeText', () => {
  it('retire accents et casse, réduit les espaces', () => {
    expect(normalizeText('  Théorie   des\tRÉSEAUX\n électriques ')).toBe('theorie des reseaux electriques');
  });

  it('accents décomposés, espaces insécables et idéographiques, lettres qui se décomposent', () => {
    expect(normalizeText('Cafe\u{301}\u{a0}NOIR\u{3000}')).toBe('cafe noir');
    expect(normalizeText('Naïve Bayes – İstanbul')).toBe('naive bayes – istanbul');
    expect(normalizeText('檔案系統')).toBe('檔案系統');
  });

  it('syllabes coréennes décomposées (NFD), qu’elles arrivent composées ou non', () => {
    expect(normalizeText('데이터')).toBe('데이터'.normalize('NFD'));
    expect(normalizeText('데이터'.normalize('NFD'))).toBe(normalizeText('데이터'));
  });

  it('sigma final pris pour sigma : la minuscule ne dépend pas des lettres voisines', () => {
    expect(normalizeText('ΟΔΟΣ')).toBe('οδοσ');
    expect(normalizeText('οδος')).toBe('οδοσ');
  });
});

describe('tokenize', () => {
  it('coupe aux espaces, sans doublons', () => {
    expect(tokenize(' Base  de DONNÉES base ')).toEqual(['base', 'de', 'donnees']);
  });

  it('coupe aussi à la ponctuation de liste et aux guillemets', () => {
    expect(tokenize('«Réseaux», sécurité; "deep learning" : vision ! ?')).toEqual(['reseaux', 'securite', 'deep', 'learning', 'vision']);
  });

  it('garde la ponctuation des codes et des mots composés', () => {
    expect(tokenize('CS.10001 EE.49904(001) C++ e-learning')).toEqual(['cs.10001', 'ee.49904(001)', 'c++', 'e-learning']);
  });

  it('rien à chercher dans un texte vide, blanc ou de séparateurs', () => {
    expect(tokenize('')).toEqual([]);
    expect(tokenize(' \n\t ')).toEqual([]);
    expect(tokenize(' , ; ')).toEqual([]);
  });
});

describe('buildIndex', () => {
  it('range les cours par université puis code, chacun avec son université', () => {
    expect(index.courses.map((c) => [c.university.id, c.course.code])).toEqual([
      ['ntu-tw', 'CSIE3010'],
      ['ntu-tw', 'CSIE3020'],
      ['ntu-tw', 'CSIE3030'],
      ['ntu-tw', 'CSIE3040'],
      ['ntu-tw', 'CSIE3050'],
      ['ntu-tw', 'CSIE3060'],
      ['nycu-tw', 'DB101'],
      ['tohoku-jp', 'ENG201'],
    ]);
  });

  it('normalise les champs cherchés', () => {
    expect(index.courseById.get(1)?.normalized).toEqual({
      code: 'csie3010',
      title: 'database systems',
      description: 'relational model, sql, normalization and transactions.',
      universityName: 'national taiwan university',
    });
  });

  it('rattache à chaque cours ses correspondances : niveau, puis score de contenu décroissants, puis sigle', () => {
    const base = fixtureData.matches[0];
    const extra: MatchOut[] = [
      { ...base, polySigle: 'LOG3430', level: 'moyenne', contentScore: 0.9 },
      { ...base, polySigle: 'INF2610', level: 'faible', contentScore: 1 },
      { ...base, polySigle: 'INF3405', level: 'elevee', contentScore: 0.5 },
      { ...base, polySigle: 'INF1010', level: 'elevee', contentScore: 0.5 },
    ];
    const idx = buildIndex({ ...fixtureData, matches: [...extra, ...fixtureData.matches] });
    expect(idx.courseById.get(1)?.matches.map((m) => m.polySigle)).toEqual(['INF3710', 'INF1010', 'INF3405', 'LOG3430', 'INF2610']);
    expect(idx.courseById.get(7)?.matches.map((m) => m.polySigle)).toEqual(['INF3710']);
    expect(idx.courseById.get(8)?.matches).toEqual([]);
  });

  it('tables par identifiant et par sigle ; toutes les universités, par nom', () => {
    expect(index.courseById.get(7)?.course.code).toBe('DB101');
    expect(index.universityById.get('tohoku-jp')?.name).toBe('Tohoku University');
    expect(index.polyCourseBySigle.get('INF3710')?.title).toBe('Fichiers et bases de données');
    expect(index.universities.map((u) => u.id)).toEqual(['ncku-tw', 'ntu-tw', 'nycu-tw', 'tohoku-jp']);
  });

  it('écarte un cours dont l’université est inconnue, sans modifier les données', () => {
    const data = { ...fixtureData, hostCourses: [...fixtureData.hostCourses, host(99, 'ZZZ999', 'Orphan', '', { universityId: 'inconnue-xx' })] };
    const before = JSON.stringify(data);
    const idx = buildIndex(data);
    expect(idx.courses).toHaveLength(8);
    expect(idx.courseById.has(99)).toBe(false);
    expect(JSON.stringify(data)).toBe(before);
  });
});

describe('searchCourses', () => {
  it('sans texte : tous les cours filtrés, par université puis code, score 0', () => {
    const r = searchCourses(index, {});
    expect(r.total).toBe(8);
    expect(r.results.map((h) => h.course.code)).toEqual(ALL_CODES);
    expect(r.results.every((h) => h.score === 0)).toBe(true);
    expect(codes({ text: '  \n ' })).toEqual(ALL_CODES);
  });

  it('rend le cours, son université et ses correspondances, sans autre signalement', () => {
    const r = searchCourses(index, { text: 'csie3010' });
    expect(r.total).toBe(1);
    const [hit] = r.results;
    expect(Object.keys(hit)).toEqual(['course', 'university', 'matches', 'score']);
    expect(hit.course).toBe(fixtureData.hostCourses[0]);
    expect(hit.university.id).toBe('ntu-tw');
    expect(hit.matches.map((m) => [m.polySigle, m.hostCourseId])).toEqual([['INF3710', 1]]);
    expect(hit.score).toBe(120);
  });

  it('chaque mot doit se trouver dans le cours (ET)', () => {
    expect(codes({ text: 'relational' })).toEqual(['CSIE3010', 'CSIE3040', 'DB101']);
    expect(codes({ text: 'relational transactions' })).toEqual(['CSIE3010', 'DB101']);
    expect(searchCourses(index, { text: 'database thermodynamics' }).total).toBe(0);
  });

  it('cherche dans le code, le titre, la description et le nom de l’université', () => {
    expect(scores(index, 'csie3050')).toEqual([['CSIE3050', 120]]);
    expect(scores(index, 'thermodynamics')).toEqual([['ENG201', 30]]);
    expect(scores(index, 'sockets')).toEqual([['CSIE3050', 5]]);
    expect(scores(index, 'Tohoku')).toEqual([['ENG201', 10]]);
    expect(scores(index, 'national database')).toEqual([
      ['CSIE3010', 40],
      ['CSIE3040', 40],
      ['DB101', 40],
    ]);
  });

  it('ignore les accents et la casse, dans le cours comme dans la recherche', () => {
    const idx = buildIndex(
      onlyCourses([
        host(31, 'GEN100', 'Théorie des systèmes répartis', 'Étude de la tolérance aux pannes.'),
        host(32, 'GEN200', 'Naive Bayes'),
        host(33, 'GEN300', 'Re\u{301}seaux', 'Texte aux accents de\u{301}compose\u{301}s.'),
      ]),
    );
    expect(codes({ text: 'THEORIE systemes' }, {}, idx)).toEqual(['GEN100']);
    expect(codes({ text: 'étude TOLERANCE' }, {}, idx)).toEqual(['GEN100']);
    expect(codes({ text: 'naïve' }, {}, idx)).toEqual(['GEN200']);
    expect(codes({ text: 'réseaux décomposés' }, {}, idx)).toEqual(['GEN300']);
    expect(codes({ text: 'Dàtabase SŸSTEMS' })).toEqual(['CSIE3010']);
  });

  it('virgules et guillemets de la recherche ne bloquent pas', () => {
    expect(codes({ text: '"relational", transactions;' })).toEqual(['CSIE3010', 'DB101']);
  });

  const datalab: University = { ...fixtureData.universities[3], id: 'datalab-jp', name: 'Datalab Institute' };
  const points = buildIndex(
    onlyCourses(
      [
        host(41, 'XYZ1', 'Calculus', 'Big data pipelines.'),
        host(42, 'XYZ2', 'Calculus', 'Limits.', { universityId: 'datalab-jp' }),
        host(43, 'XYZ3', 'Metadata Design'),
        host(44, 'XYZ4', 'Data Mining'),
        host(45, 'BIGDATA1', 'Calculus'),
        host(46, 'DATA200', 'Calculus'),
        host(47, 'DATA', 'Data Mining', 'All about data.'),
      ],
      { universities: [...fixtureData.universities, datalab] },
    ),
  );

  it('chaque mot vaut les points du meilleur endroit où il se trouve, sans cumul', () => {
    expect(scores(points, 'data')).toEqual([
      ['DATA', 120],
      ['DATA200', 80],
      ['BIGDATA1', 40],
      ['XYZ4', 30],
      ['XYZ3', 20],
      ['XYZ2', 10],
      ['XYZ1', 5],
    ]);
  });

  it('le score d’un cours est la somme sur ses mots', () => {
    expect(scores(points, 'data mining')).toEqual([
      ['DATA', 150],
      ['XYZ4', 60],
    ]);
  });

  it('début d’un mot du titre : en tête, après une espace, une ponctuation ou un emoji, pas après une lettre', () => {
    const idx = buildIndex(
      onlyCourses([
        host(48, 'EE3410', 'Practice Sessions for Very-Large-Scale (VLSI) Design'),
        host(49, 'ZZ1', '\u{1F4D8}Data Science'),
        host(50, 'ZZ2', '\u{20000}data'),
        host(56, 'CS.10001', '프로그래밍기초'),
      ]),
    );
    expect(scores(idx, 'vlsi scale')).toEqual([['EE3410', 60]]);
    expect(scores(idx, 'arge')).toEqual([['EE3410', 20]]);
    expect(scores(idx, 'data')).toEqual([
      ['ZZ1', 30],
      ['ZZ2', 20],
    ]);
    expect(scores(idx, '프로그래')).toEqual([['CS.10001', 30]]);
    expect(scores(idx, '기초')).toEqual([['CS.10001', 20]]);
  });

  it('à points égaux : code (localeCompare), puis nom de l’université', () => {
    const idx = buildIndex(
      onlyCourses([
        host(51, 'MATH1008', 'Calculus II'),
        host(52, 'MATH203', 'Calculus I'),
        host(53, 'ALG10', 'Precalculus'),
        host(54, 'EE2021', 'Signals', '', { universityId: 'nycu-tw' }),
        host(55, 'EE2021', 'Signals'),
      ]),
    );
    expect(scores(idx, 'calculus')).toEqual([
      ['MATH1008', 30],
      ['MATH203', 30],
      ['ALG10', 20],
    ]);
    expect(searchCourses(idx, { text: 'ee2021' }).results.map((h) => [h.course.id, h.university.id])).toEqual([
      [55, 'ntu-tw'],
      [54, 'nycu-tw'],
    ]);
    expect(codes({}, {}, idx)).toEqual(['ALG10', 'EE2021', 'MATH1008', 'MATH203', 'EE2021']);
  });

  it('filtre par pays, université et cycle ; une liste vide ne filtre pas', () => {
    expect(codes({ countryCodes: ['JP'] })).toEqual(['ENG201']);
    expect(codes({ universityIds: ['tohoku-jp', 'nycu-tw'] })).toEqual(['DB101', 'ENG201']);
    expect(codes({ cycle: 'grad' })).toEqual(['CSIE3020']);
    expect(codes({ countryCodes: ['TW'], cycle: 'undergrad' })).toEqual(['CSIE3010', 'CSIE3030', 'CSIE3040', 'CSIE3050', 'CSIE3060', 'DB101']);
    expect(codes({ countryCodes: ['JP'], universityIds: ['ntu-tw'] })).toEqual([]);
    expect(codes({ countryCodes: [], universityIds: [], cycle: 'tous' })).toEqual(ALL_CODES);
  });

  it('trimestre : cours offerts ce trimestre ou dont le trimestre n’est pas publié', () => {
    expect(codes({ term: 'spring' })).toEqual(['CSIE3030', 'CSIE3040']);
    expect(codes({ term: 'fall' })).toEqual(ALL_CODES.filter((c) => c !== 'CSIE3040'));
    expect(codes({ term: 'tous' })).toEqual(ALL_CODES);
    expect(codes({ text: 'software', term: 'spring' })).toEqual(['CSIE3030']);
  });

  it('seulement les cours qui ont une description, ou une correspondance', () => {
    const idx = buildIndex({
      ...fixtureData,
      hostCourses: [...fixtureData.hostCourses, host(71, 'ROB100', 'Robotics'), host(72, 'VIS100', 'Vision', ' \n ')],
    });
    expect(searchCourses(idx, {}).total).toBe(10);
    expect(codes({ withDescription: true }, {}, idx)).toEqual(ALL_CODES);
    expect(codes({ withMatches: true })).toEqual(ALL_CODES.filter((c) => c !== 'ENG201'));
    expect(codes({ withMatches: true, withDescription: true }, {}, idx)).toEqual(ALL_CODES.filter((c) => c !== 'ENG201'));
  });

  it('pagination : décalage et limite, total avant pagination', () => {
    expect(codes({}, { limit: 3 })).toEqual(ALL_CODES.slice(0, 3));
    expect(codes({}, { offset: 3, limit: 3 })).toEqual(ALL_CODES.slice(3, 6));
    const last = searchCourses(index, {}, { offset: 6, limit: 3 });
    expect(last.total).toBe(8);
    expect(last.results.map((h) => h.course.code)).toEqual(['DB101', 'ENG201']);
    expect(searchCourses(index, {}, { offset: 20 })).toEqual({ total: 8, results: [] });
    expect(codes({}, { limit: 0 })).toEqual([]);
    expect(codes({}, { offset: -2, limit: 2.7 })).toEqual(ALL_CODES.slice(0, 2));
    expect(codes({}, { offset: Number.NaN, limit: Number.POSITIVE_INFINITY })).toEqual(ALL_CODES);
    expect(codes({ text: 'data' }, { offset: 1, limit: 2 }, points)).toEqual(['DATA200', 'BIGDATA1']);
  });

  it('les correspondances rendues sont une copie : la modifier ne change pas l’index', () => {
    const base = fixtureData.matches[0];
    const idx = buildIndex({ ...fixtureData, matches: [...fixtureData.matches, { ...base, polySigle: 'LOG3430', level: 'faible' }] });
    const [hit] = searchCourses(idx, { text: 'csie3010' }).results;
    hit.matches.reverse();
    expect(searchCourses(idx, { text: 'csie3010' }).results[0].matches.map((m) => m.polySigle)).toEqual(['INF3710', 'LOG3430']);
  });
});

describe('facets', () => {
  it('compte les cours par pays (les quatre), par université (zéro compris) et par cycle', () => {
    const f = facets(index, {});
    expect(f).toEqual({
      countryCode: { CN: 0, JP: 1, KR: 0, TW: 7 },
      universityId: { 'ncku-tw': 0, 'ntu-tw': 6, 'nycu-tw': 1, 'tohoku-jp': 1 },
      cycle: { undergrad: 7, grad: 1 },
    });
    expect(Object.keys(f.countryCode)).toEqual(['CN', 'JP', 'KR', 'TW']);
    expect(Object.keys(f.universityId)).toEqual(['ncku-tw', 'ntu-tw', 'nycu-tw', 'tohoku-jp']);
  });

  it('chaque facette ignore son propre filtre, pas les autres', () => {
    const query: ExplorerQuery = { countryCodes: ['TW'], universityIds: ['ntu-tw'], cycle: 'undergrad' };
    expect(facets(index, query)).toEqual({
      countryCode: { CN: 0, JP: 0, KR: 0, TW: 5 },
      universityId: { 'ncku-tw': 0, 'ntu-tw': 5, 'nycu-tw': 1, 'tohoku-jp': 0 },
      cycle: { undergrad: 5, grad: 1 },
    });
    expect(searchCourses(index, query).total).toBe(5);
  });

  it('un filtre seul ne change pas sa propre facette, mais change les autres', () => {
    const all = facets(index, {});
    const japan = facets(index, { countryCodes: ['JP'] });
    expect(japan.countryCode).toEqual(all.countryCode);
    expect(japan.universityId).toEqual({ 'ncku-tw': 0, 'ntu-tw': 0, 'nycu-tw': 0, 'tohoku-jp': 1 });
    expect(japan.cycle).toEqual({ undergrad: 1, grad: 0 });
    const ntu = facets(index, { universityIds: ['ntu-tw'] });
    expect(ntu.universityId).toEqual(all.universityId);
    expect(ntu.countryCode).toEqual({ CN: 0, JP: 0, KR: 0, TW: 6 });
    const grad = facets(index, { cycle: 'grad' });
    expect(grad.cycle).toEqual(all.cycle);
    expect(grad.universityId).toEqual({ 'ncku-tw': 0, 'ntu-tw': 1, 'nycu-tw': 0, 'tohoku-jp': 0 });
  });

  it('suit le texte et les filtres qui ne sont pas des facettes', () => {
    expect(facets(index, { text: 'database', term: 'spring' })).toEqual({
      countryCode: { CN: 0, JP: 0, KR: 0, TW: 1 },
      universityId: { 'ncku-tw': 0, 'ntu-tw': 1, 'nycu-tw': 0, 'tohoku-jp': 0 },
      cycle: { undergrad: 1, grad: 0 },
    });
    expect(facets(index, { withMatches: true }).countryCode).toEqual({ CN: 0, JP: 0, KR: 0, TW: 7 });
    expect(facets(index, { text: 'introuvable' }).cycle).toEqual({ undergrad: 0, grad: 0 });
  });

  it('le compte des valeurs choisies est le total de la recherche', () => {
    const queries: ExplorerQuery[] = [
      {},
      { text: 'software' },
      { countryCodes: ['TW'], cycle: 'grad' },
      { universityIds: ['ntu-tw', 'tohoku-jp'], term: 'fall' },
      { text: 'database', countryCodes: ['TW', 'JP'], universityIds: ['nycu-tw'], cycle: 'undergrad', withMatches: true },
    ];
    for (const query of queries) expectFacetsMatchTotal(index, query);
  });
});

describe('highlightRanges', () => {
  it('plages du texte d’origine, sans tenir compte des accents ni de la casse', () => {
    expect(highlightRanges('Théorie des systèmes', ['THEORIE', 'systemes'])).toEqual([
      [0, 7],
      [12, 20],
    ]);
    expect(highlightRanges('Naive Bayes', ['naïve'])).toEqual([[0, 5]]);
  });

  it('une marque combinante reste avec sa lettre ; seule en tête, elle est laissée de côté', () => {
    expect(highlightRanges('Cafe\u{301} noir', ['cafe'])).toEqual([[0, 5]]);
    expect(highlightRanges('re\u{301}seau', ['seau'])).toEqual([[3, 7]]);
    expect(highlightRanges('re\u{301}seau', ['RÉ'])).toEqual([[0, 3]]);
    expect(highlightRanges('\u{301}abc', ['abc'])).toEqual([[1, 4]]);
  });

  it('positions justes après des espaces répétés, un emoji, une lettre qui se décompose', () => {
    expect(highlightRanges('  Réseaux   informatiques', ['informatiques'])).toEqual([[12, 25]]);
    expect(highlightRanges('\u{1F4D8} Data', ['data'])).toEqual([[3, 7]]);
    expect(highlightRanges('İstanbul', ['istanbul'])).toEqual([[0, 8]]);
    expect(highlightRanges('ΟΔΟΣ', ['οδος'])).toEqual([[0, 4]]);
  });

  it('coréen : syllabes entières, même quand la dernière est encore en cours de frappe', () => {
    expect(highlightRanges('사물인터넷 데이터 사이언스', ['데이터'])).toEqual([[6, 9]]);
    expect(highlightRanges('프로그램 설계', ['프로그래'])).toEqual([[0, 4]]);
  });

  it('trie et fusionne les plages qui se chevauchent ou se touchent', () => {
    expect(highlightRanges('data base database', ['base', 'data'])).toEqual([
      [0, 4],
      [5, 9],
      [10, 18],
    ]);
    expect(highlightRanges('aaa', ['aa'])).toEqual([[0, 3]]);
  });

  it('coupe les mots comme une recherche ; rien sans mot ni occurrence', () => {
    expect(highlightRanges('Software Testing', ['software  TEST'])).toEqual([
      [0, 8],
      [9, 13],
    ]);
    expect(highlightRanges('Deep Learning', ['"deep,', 'learning"'])).toEqual([
      [0, 4],
      [5, 13],
    ]);
    expect(highlightRanges('Software Testing', [])).toEqual([]);
    expect(highlightRanges('Software Testing', ['  '])).toEqual([]);
    expect(highlightRanges('Software Testing', ['network'])).toEqual([]);
    expect(highlightRanges('', ['data'])).toEqual([]);
  });

  it('retrouve chaque mot d’un texte à sa place : tout est couvert sauf espaces et séparateurs', () => {
    const texts = [
      ...fixtureData.hostCourses.flatMap((c) => [c.code, c.title, c.description]),
      'Théorie des systèmes répartis',
      'Cafe\u{301} noir, re\u{301}seau',
      '\u{1F4D8} Data \u{23f1}\u{fe0f} Only 2 hours',
      '사물인터넷 데이터',
      'ΟΔΟΣ ΚΑΙ ΣΥΣΤΗΜΑ',
      'Electronics Design Lab 〈AI for Robot Intelligence: Perception, Planning and Control〉',
      '«Hello», "world"; done!',
    ];
    for (const text of texts) {
      const expected = Array.from({ length: text.length }, (_, i) => !SEPARATOR.test(text[i]));
      expect(covered(highlightRanges(text, tokenize(text)), text.length)).toEqual(expected);
    }
  });

  it('surligne chaque mot d’une recherche dans un des champs de chaque cours trouvé', () => {
    for (const text of ['data', 'national database', 'relational transactions', 'csie30']) {
      for (const { course, university } of searchCourses(index, { text }).results) {
        for (const token of tokenize(text)) {
          const fields = [course.code, course.title, course.description, university.name];
          expect(fields.some((f) => highlightRanges(f, [token]).length > 0)).toBe(true);
        }
      }
    }
  });
});
