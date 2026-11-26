import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SiteData } from '../../../../shared/siteData';
import type { CountryCode, PolyTerm } from '../../../../shared/types';
import type { Step } from '../../state';
import { fixtureData } from '../../test/fixtures';
import { MAX_CHOICES } from '../choices';
import { decodeSelection, encodeSelection, isEmptySelection, shareUrl, type SharedSelection } from './selection';

const STEPS: Step[] = ['pays', 'cours', 'resultats', 'choix'];

const sel = (over: Partial<SharedSelection> = {}): SharedSelection => ({
  countryCode: null,
  term: 'automne',
  sigles: [],
  choices: [],
  step: 'pays',
  ...over,
});

const decode = (query: string | URLSearchParams) => decodeSelection(query, fixtureData);
const roundTrip = (s: SharedSelection, data: SiteData = fixtureData) => decodeSelection(encodeSelection(s), data);

/** Ce qu'il faut pour ouvrir chaque étape. */
function opens(s: SharedSelection, step: Step): boolean {
  if (step === 'cours') return s.countryCode !== null;
  if (step === 'resultats') return s.countryCode !== null && s.sigles.length > 0;
  if (step === 'choix') return s.choices.length > 0;
  return true;
}

/** Étape attendue au retour : on recule tant que l'étape demandée ne peut pas s'ouvrir. */
function expectedStep(s: SharedSelection): Step {
  let step = s.step;
  while (!opens(s, step)) step = STEPS[STEPS.indexOf(step) - 1];
  return step;
}

const EXAMPLE = 'pays=TW&trimestre=hiver&cours=INF3710,LOG3430&choix=ntu-tw&etape=resultats';
const example = sel({
  countryCode: 'TW',
  term: 'hiver',
  sigles: ['INF3710', 'LOG3430'],
  choices: ['ntu-tw'],
  step: 'resultats',
});

describe('encodeSelection', () => {
  it("écrit l'exemple du format, clés dans l'ordre fixe", () => {
    expect(encodeSelection(example)).toBe(EXAMPLE);
  });

  it.each([
    ['', sel()],
    ['pays=TW', sel({ countryCode: 'TW', step: 'cours' })],
    ['trimestre=hiver', sel({ term: 'hiver' })],
    ['cours=INF3710', sel({ sigles: ['INF3710'] })],
    ['choix=ntu-tw', sel({ choices: ['ntu-tw'] })],
    ['pays=TW&choix=ntu-tw', sel({ countryCode: 'TW', choices: ['ntu-tw'], step: 'cours' })],
  ])('omet ce qui vaut la valeur par défaut : « %s »', (expected, s) => {
    expect(encodeSelection(s)).toBe(expected);
  });

  it.each([
    ['pays=TW&cours=INF3710&etape=cours', sel({ countryCode: 'TW', sigles: ['INF3710'], step: 'cours' })],
    ['pays=TW&cours=INF3710&etape=resultats', sel({ countryCode: 'TW', sigles: ['INF3710'], step: 'resultats' })],
    ['pays=TW&cours=INF3710&etape=pays', sel({ countryCode: 'TW', sigles: ['INF3710'], step: 'pays' })],
    ['pays=TW&etape=pays', sel({ countryCode: 'TW', step: 'pays' })],
    ['choix=ntu-tw&etape=choix', sel({ choices: ['ntu-tw'], step: 'choix' })],
  ])("écrit l'étape hors défaut, et toujours avec un pays et des cours : « %s »", (expected, s) => {
    expect(encodeSelection(s)).toBe(expected);
  });

  it("garde l'ordre des cours et des universités", () => {
    const s = sel({ countryCode: 'TW', sigles: ['LOG3430', 'INF3710'], choices: ['nycu-tw', 'ntu-tw'], step: 'resultats' });
    expect(encodeSelection(s)).toBe('pays=TW&cours=LOG3430,INF3710&choix=nycu-tw,ntu-tw&etape=resultats');
  });

  it('retire doublons et vides, garde 3 universités au plus', () => {
    const s = sel({
      countryCode: 'TW',
      sigles: ['INF3710', ' INF3710 ', '', 'LOG3430'],
      choices: ['ntu-tw', 'nycu-tw', 'ntu-tw', ' ', 'ncku-tw', 'tohoku-jp'],
      step: 'choix',
    });
    expect(MAX_CHOICES).toBe(3);
    expect(encodeSelection(s)).toBe('pays=TW&cours=INF3710,LOG3430&choix=ntu-tw,nycu-tw,ncku-tw&etape=choix');
  });

  it("ramène l'étape à la plus avancée qui peut s'ouvrir", () => {
    expect(encodeSelection(sel({ countryCode: 'TW', step: 'resultats' }))).toBe('pays=TW');
    expect(encodeSelection(sel({ countryCode: 'TW', sigles: ['INF3710'], step: 'choix' }))).toBe(
      'pays=TW&cours=INF3710&etape=resultats',
    );
    expect(encodeSelection(sel({ sigles: ['INF3710'], step: 'resultats' }))).toBe('cours=INF3710');
    expect(encodeSelection(sel({ step: 'choix' }))).toBe('');
  });

  it('est déterministe et ne modifie pas la sélection', () => {
    const messy = sel({ countryCode: 'TW', sigles: ['LOG3430', 'LOG3430', ' '], choices: ['ntu-tw', 'ntu-tw'] });
    const before = JSON.stringify(messy);
    expect(encodeSelection(messy)).toBe(encodeSelection(messy));
    expect(JSON.stringify(messy)).toBe(before);

    const reordered: SharedSelection = {
      step: 'resultats',
      choices: ['ntu-tw'],
      sigles: ['INF3710', 'LOG3430'],
      term: 'hiver',
      countryCode: 'TW',
    };
    expect(encodeSelection(reordered)).toBe(EXAMPLE);
    expect(encodeSelection(JSON.parse(JSON.stringify(example)) as SharedSelection)).toBe(EXAMPLE);
  });
});

describe('decodeSelection', () => {
  it("relit l'exemple du format, quel que soit l'ordre des clés", () => {
    expect(decode(EXAMPLE)).toEqual({ selection: example, dropped: [] });
    expect(decode('etape=resultats&choix=ntu-tw&cours=INF3710,LOG3430&trimestre=hiver&pays=TW')).toEqual({
      selection: example,
      dropped: [],
    });
  });

  it('relit chaque sélection écrite (aller-retour)', () => {
    const countries: (CountryCode | null)[] = [null, 'TW', 'JP', 'tous'];
    const terms: PolyTerm[] = ['automne', 'hiver'];
    // LOG3900 : admissible mais non comparé ; ncku-tw : catalogue non public.
    const sigleSets: string[][] = [[], ['INF3710'], ['LOG3900', 'INF3710', 'LOG3430']];
    const choiceSets: string[][] = [[], ['tohoku-jp'], ['ncku-tw', 'tohoku-jp', 'ntu-tw']];
    let sameStep = 0;
    for (const countryCode of countries)
      for (const term of terms)
        for (const sigles of sigleSets)
          for (const choices of choiceSets)
            for (const step of STEPS) {
              const s = sel({ countryCode, term, sigles, choices, step });
              const back = roundTrip(s);
              expect(back, encodeSelection(s)).toEqual({ selection: { ...s, step: expectedStep(s) }, dropped: [] });
              expect(encodeSelection(back.selection)).toBe(encodeSelection(s));
              if (back.selection.step === step) sameStep += 1;
            }
    // 288 sélections (dont « tous les pays »), dont 210 dont l'étape peut s'ouvrir telle quelle.
    expect(sameStep).toBe(210);
  });

  it('écarte et signale les valeurs inconnues ou non admissibles', () => {
    // KR : aucune université de ce pays dans les données ; SSH3501 : cours de Poly non admissible.
    const { selection, dropped } = decode('pays=KR&trimestre=ete&cours=INF3710,INF9999,SSH3501&choix=ntu-tw,mit-us&etape=fin');
    expect(selection).toEqual(sel({ sigles: ['INF3710'], choices: ['ntu-tw'], step: 'choix' }));
    expect(dropped).toEqual(['KR', 'ete', 'INF9999', 'SSH3501', 'mit-us', 'fin']);
  });

  it("fusionne les doublons sans les signaler, dans l'ordre du lien", () => {
    expect(decode('pays=TW&cours=LOG3430,INF3710,LOG3430&cours=INF3710&choix=nycu-tw,nycu-tw,ntu-tw&etape=resultats')).toEqual({
      selection: sel({ countryCode: 'TW', sigles: ['LOG3430', 'INF3710'], choices: ['nycu-tw', 'ntu-tw'], step: 'resultats' }),
      dropped: [],
    });
  });

  it('signale une seule fois une valeur écartée répétée, même sous plusieurs clés', () => {
    const query = [
      'pays=ZZ&pays=ZZ',
      'cours=INF9999,INF9999&cours=INF9999',
      'choix=ntu-tw,nycu-tw,ncku-tw,tohoku-jp,tohoku-jp',
      'etape=fin&etape=fin',
    ].join('&');
    expect(decode(query)).toEqual({
      selection: sel({ choices: ['ntu-tw', 'nycu-tw', 'ncku-tw'], step: 'choix' }),
      dropped: ['ZZ', 'INF9999', 'tohoku-jp', 'fin'],
    });
    expect(decode('pays=ZZ&cours=ZZ&choix=ZZ&etape=ZZ').dropped).toEqual(['ZZ']);
    // Étape ramenée qui est aussi une valeur écartée d'une autre clé.
    expect(decode('cours=choix&etape=choix')).toEqual({ selection: sel(), dropped: ['choix'] });
  });

  it('écarte les noms hérités des objets JavaScript', () => {
    const query = 'pays=constructor&trimestre=__proto__&cours=toString,hasOwnProperty&choix=valueOf&etape=__proto__';
    expect(decode(query)).toEqual({
      selection: sel(),
      dropped: ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'],
    });
  });

  it('garde 3 universités au plus et signale les suivantes', () => {
    expect(decode('choix=ntu-tw,nycu-tw,ncku-tw,tohoku-jp&etape=choix')).toEqual({
      selection: sel({ choices: ['ntu-tw', 'nycu-tw', 'ncku-tw'], step: 'choix' }),
      dropped: ['tohoku-jp'],
    });
    // Doublons et inconnues ne comptent pas dans les 3.
    expect(decode('choix=fermee-tw,ntu-tw,ntu-tw,nycu-tw&choix=ncku-tw')).toEqual({
      selection: sel({ choices: ['ntu-tw', 'nycu-tw', 'ncku-tw'] }),
      dropped: ['fermee-tw'],
    });
  });

  const downgrades: [string, Step, string[]][] = [
    ['etape=cours', 'pays', ['cours']],
    ['cours=INF3710&etape=resultats', 'pays', ['resultats']],
    ['pays=TW&etape=resultats', 'cours', ['resultats']],
    ['pays=TW&cours=INF9999&etape=resultats', 'cours', ['INF9999', 'resultats']],
    ['pays=ZZ&cours=INF3710&etape=resultats', 'pays', ['ZZ', 'resultats']],
    ['pays=TW&cours=INF3710&etape=choix', 'resultats', ['choix']],
    ['pays=TW&cours=INF3710&choix=fermee-tw&etape=choix', 'resultats', ['fermee-tw', 'choix']],
    ['pays=TW&etape=choix', 'cours', ['choix']],
    ['etape=choix', 'pays', ['choix']],
    ['choix=ntu-tw&etape=choix', 'choix', []],
    ['pays=TW&etape=pays', 'pays', []],
  ];
  it.each(downgrades)("« %s » s'ouvre sur « %s »", (query, step, dropped) => {
    const back = decode(query);
    expect(back.selection.step).toBe(step);
    expect(back.dropped).toEqual(dropped);
  });

  const defaults: [string, Step][] = [
    ['', 'pays'],
    ['cours=INF3710', 'pays'],
    ['choix=ntu-tw', 'pays'],
    ['pays=TW', 'cours'],
    ['pays=TW&cours=INF3710', 'cours'],
    ['pays=TW&cours=INF3710&choix=ntu-tw', 'cours'],
  ];
  it.each(defaults)("sans étape, « %s » s'ouvre sur « %s »", (query, step) => {
    expect(decode(query)).toEqual({ selection: expect.objectContaining({ step }), dropped: [] });
  });

  it("une étape inconnue est signalée et ramenée à la plus avancée qui peut s'ouvrir", () => {
    expect(decode('pays=TW&cours=INF3710&etape=Resultats')).toEqual({
      selection: sel({ countryCode: 'TW', sigles: ['INF3710'], step: 'resultats' }),
      dropped: ['Resultats'],
    });
    // Lien coupé en fin d'adresse, là où s'écrit l'étape.
    expect(decode('pays=TW&cours=INF3710&etape=resul').selection.step).toBe('resultats');
    expect(decode('pays=TW&cours=INF3710&choix=ntu-tw&etape=fin').selection.step).toBe('choix');
    expect(decode('choix=ntu-tw&etape=fin').selection.step).toBe('choix');
    expect(decode('pays=TW&etape=fin').selection.step).toBe('cours');
    expect(decode('etape=fin')).toEqual({ selection: sel(), dropped: ['fin'] });
  });

  it("une étape reconnue l'emporte sur les inconnues ; une étape vide vaut une étape absente", () => {
    expect(decode('pays=TW&cours=INF3710&choix=ntu-tw&etape=fin&etape=cours')).toEqual({
      selection: sel({ countryCode: 'TW', sigles: ['INF3710'], choices: ['ntu-tw'], step: 'cours' }),
      dropped: ['fin'],
    });
    expect(decode('pays=TW&cours=INF3710&choix=ntu-tw&etape=%20')).toEqual({
      selection: sel({ countryCode: 'TW', sigles: ['INF3710'], choices: ['ntu-tw'], step: 'cours' }),
      dropped: [],
    });
  });

  it('accepte un « ? » de tête ou des URLSearchParams', () => {
    const expected = decode(EXAMPLE);
    expect(decode(`?${EXAMPLE}`)).toEqual(expected);
    expect(decode(new URLSearchParams(EXAMPLE))).toEqual(expected);
  });

  it('ignore sans les signaler les clés inconnues et les valeurs vides', () => {
    expect(decode('utm_source=courriel&pays=TW&cours=,INF3710,,%20,&choix=&trimestre=&etape=&x')).toEqual({
      selection: sel({ countryCode: 'TW', sigles: ['INF3710'], step: 'cours' }),
      dropped: [],
    });
  });

  it('pour une clé répétée, garde la première valeur reconnue et signale les autres', () => {
    const query = 'pays=ZZ&pays=TW&pays=JP&pays=TW&trimestre=hiver&trimestre=automne&etape=fin&etape=resultats&cours=INF3710';
    expect(decode(query)).toEqual({
      selection: sel({ countryCode: 'TW', term: 'hiver', sigles: ['INF3710'], step: 'resultats' }),
      dropped: ['ZZ', 'JP', 'automne', 'fin'],
    });
  });

  it('ignore les espaces autour des valeurs', () => {
    expect(decode('pays=+TW+&cours=INF3710,+LOG3430&cours=%20INF3405%20&etape=resultats%20')).toEqual({
      selection: sel({ countryCode: 'TW', sigles: ['INF3710', 'LOG3430', 'INF3405'], step: 'resultats' }),
      dropped: [],
    });
  });

  it('ne lève jamais sur un lien abîmé', () => {
    const back = decode('cours=50%&choix=%E0%A4%A&pays=%&etape=%%');
    expect(back.selection).toEqual(sel());
    expect(back.dropped).toHaveLength(4);
  });
});

describe('caractères inhabituels', () => {
  const ODD_SIGLES = ['A&B=C', 'x,y', '50%', '%2C', 'é ü', '中文', '#?/+', "l'été"];
  const ODD_IDS = ['u&v=w', 'a,b', '100%'];
  const [course] = fixtureData.polyCourses;
  const [university] = fixtureData.universities;
  const oddData: SiteData = {
    ...fixtureData,
    polyCourses: [...fixtureData.polyCourses, ...ODD_SIGLES.map((sigle) => ({ ...course, sigle }))],
    universities: [...fixtureData.universities, ...ODD_IDS.map((id) => ({ ...university, id }))],
  };
  const odd = sel({ countryCode: 'TW', term: 'hiver', sigles: ODD_SIGLES, choices: ODD_IDS, step: 'choix' });

  it("n'écrit que des caractères sûrs dans une adresse, sans clé parasite", () => {
    const query = encodeSelection(odd);
    expect(query).toMatch(/^[\w.!~*'()%=&,-]+$/);
    expect([...new URLSearchParams(query).keys()]).toEqual(['pays', 'trimestre', 'cours', 'choix', 'etape']);
  });

  it('relit chaque valeur telle quelle, virgules et « % » compris', () => {
    expect(roundTrip(odd, oddData)).toEqual({ selection: odd, dropped: [] });
    for (const sigle of ODD_SIGLES) {
      expect(roundTrip(sel({ sigles: [sigle] }), oddData).selection.sigles, sigle).toEqual([sigle]);
    }
    for (const id of ODD_IDS) expect(roundTrip(sel({ choices: [id] }), oddData).selection.choices, id).toEqual([id]);
  });

  it('encode une fois les caractères ordinaires, deux fois les virgules et « % » des éléments', () => {
    expect(encodeSelection(sel({ sigles: ['é ü'] }))).toBe('cours=%C3%A9%20%C3%BC');
    expect(encodeSelection(sel({ sigles: ['x,y', '50%'] }))).toBe('cours=x%252Cy,50%2525');
  });

  it("survit à l'analyse de l'adresse complète", () => {
    const url = new URL(shareUrl({ origin: 'https://exemple.github.io', pathname: '/polyechanges/' }, '/outil', odd));
    expect(decodeSelection(url.hash.slice(url.hash.indexOf('?')), oddData)).toEqual({ selection: odd, dropped: [] });
  });
});

describe('shareUrl', () => {
  const page = { origin: 'https://exemple.github.io', pathname: '/polyechanges/' };

  it("ajoute la route de l'outil et la sélection après le « # »", () => {
    expect(shareUrl(page, '/outil', example)).toBe(`https://exemple.github.io/polyechanges/#/outil?${EXAMPLE}`);
  });

  it('sans sélection, donne la route seule', () => {
    expect(shareUrl(page, '/outil', sel())).toBe('https://exemple.github.io/polyechanges/#/outil');
  });

  it("laisse de côté la recherche et l'ancre de la page", () => {
    const current = { ...page, search: '?utm_source=courriel', hash: '#/outil?pays=JP' };
    expect(shareUrl(current, '/outil', example)).toBe(`https://exemple.github.io/polyechanges/#/outil?${EXAMPLE}`);
  });

  it("se relit depuis l'adresse de la page courante", () => {
    const url = new URL(shareUrl(window.location, '/outil', example));
    expect(`${url.origin}${url.pathname}`).toBe(`${window.location.origin}${window.location.pathname}`);
    expect(url.search).toBe('');
    expect(decode(url.hash.slice(url.hash.indexOf('?')))).toEqual({ selection: example, dropped: [] });
  });
});

describe('isEmptySelection', () => {
  it("vrai quand le lien rouvrirait l'outil au départ", () => {
    expect(isEmptySelection(sel())).toBe(true);
    expect(isEmptySelection(sel({ step: 'resultats' }))).toBe(true);
    expect(isEmptySelection(sel({ sigles: ['', ' '], choices: [' '] }))).toBe(true);
  });

  it("faux dès qu'un pays, un cours, une université ou l'hiver est choisi", () => {
    expect(isEmptySelection(sel({ countryCode: 'TW', step: 'cours' }))).toBe(false);
    expect(isEmptySelection(sel({ sigles: ['INF3710'] }))).toBe(false);
    expect(isEmptySelection(sel({ choices: ['ntu-tw'] }))).toBe(false);
    expect(isEmptySelection(sel({ term: 'hiver' }))).toBe(false);
    expect(isEmptySelection(example)).toBe(false);
  });
});

/** Générateur pseudo-aléatoire à graine (mulberry32) : les mêmes tirages à chaque passage. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` éléments distincts de `items`, dans un ordre tiré au hasard. */
function sample<T>(random: () => number, items: readonly T[], count: number): T[] {
  const pool = [...items];
  for (let i = 0; i < Math.min(count, pool.length); i += 1) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

const readData = <T>(file: string): T => JSON.parse(readFileSync(resolve('site/public/data', `${file}.json`), 'utf8')) as T;

describe('données réelles (site/public/data)', () => {
  const real: SiteData = {
    meta: readData('meta'),
    universities: readData('universities'),
    polyCourses: readData('poly-courses'),
    hostCourses: readData('host-courses'),
    matches: readData('matches'),
    notions: readData('notions'),
  };
  const eligible = real.polyCourses.filter((c) => c.eligible).map((c) => c.sigle);
  const ineligible = real.polyCourses.filter((c) => !c.eligible).map((c) => c.sigle);
  const ids = real.universities.map((u) => u.id);
  const countries = [...new Set(real.universities.map((u) => u.countryCode))];
  const country = real.universities[0].countryCode;

  it("l'exemple du format se relit tel quel", () => {
    expect(decodeSelection(EXAMPLE, real)).toEqual({ selection: example, dropped: [] });
  });

  it("chaque cours admissible fait l'aller-retour, seul ou tous ensemble dans l'ordre donné", () => {
    expect(eligible.length).toBeGreaterThan(0);
    for (const sigle of eligible) {
      const s = sel({ countryCode: country, sigles: [sigle], step: 'resultats' });
      expect(roundTrip(s, real), sigle).toEqual({ selection: s, dropped: [] });
    }
    const all = sel({ countryCode: country, sigles: [...eligible].reverse(), step: 'resultats' });
    expect(roundTrip(all, real)).toEqual({ selection: all, dropped: [] });
  });

  it('les cours non admissibles sont écartés et signalés', () => {
    expect(ineligible.length).toBeGreaterThan(0);
    const { selection, dropped } = decodeSelection(`pays=${country}&cours=${[...ineligible, eligible[0]].join(',')}`, real);
    expect(selection.sigles).toEqual([eligible[0]]);
    expect(dropped).toEqual(ineligible);
  });

  it("chaque université fait l'aller-retour, seule ou par 3", () => {
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const s = sel({ choices: [id], step: 'choix' });
      expect(roundTrip(s, real), id).toEqual({ selection: s, dropped: [] });
    }
    for (let i = 0; i < ids.length; i += MAX_CHOICES) {
      const s = sel({ countryCode: country, choices: ids.slice(i, i + MAX_CHOICES), step: 'choix' });
      expect(roundTrip(s, real)).toEqual({ selection: s, dropped: [] });
    }
  });

  it("chaque pays d'au moins une université fait l'aller-retour", () => {
    for (const countryCode of countries) {
      const s = sel({ countryCode, step: 'cours' });
      expect(roundTrip(s, real), countryCode).toEqual({ selection: s, dropped: [] });
    }
  });

  it("sigles, identifiants et codes de pays réels s'écrivent tels quels dans le lien", () => {
    const choices = ids.slice(0, MAX_CHOICES);
    const query = encodeSelection(sel({ countryCode: country, term: 'hiver', sigles: eligible, choices, step: 'choix' }));
    expect(query).toBe(`pays=${country}&trimestre=hiver&cours=${eligible.join(',')}&choix=${choices.join(',')}&etape=choix`);
    expect(query).toMatch(/^[A-Za-z0-9=&,-]+$/);
  });

  it("des sélections tirées au hasard font l'aller-retour (graine fixe)", () => {
    const random = seeded(20261116);
    const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
    for (let i = 0; i < 500; i += 1) {
      const s = sel({
        countryCode: random() < 0.2 ? null : pick(countries),
        term: pick<PolyTerm>(['automne', 'hiver']),
        sigles: sample(random, eligible, Math.floor(random() * 6)),
        choices: sample(random, ids, Math.floor(random() * (MAX_CHOICES + 1))),
        step: pick(STEPS),
      });
      expect(roundTrip(s, real), encodeSelection(s)).toEqual({ selection: { ...s, step: expectedStep(s) }, dropped: [] });
    }
  });
});
