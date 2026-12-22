import { describe, expect, it } from 'vitest';
import type { Page } from './commun.js';
import { lireKorea, PAGES as KOREA } from './korea.js';
import { lireGuide, prealablesDe } from './postech.js';
import { lireElectrique, lireInformatique, PAGES as SNU } from './snu.js';

const page = (url: string, html = ''): Page => ({
  url, corps: Buffer.from(html), contentType: 'text/html', consulteLe: '2026-12-22T12:00:00.000Z', sha256: 'a'.repeat(64),
});

describe('Korea University', () => {
  it('lit type, code, titre et crédits de la page d’informatique ; une note « ※ » n’est pas une description', () => {
    const [c, ...reste] = lireKorea(
      page(KOREA.informatique, '<table><tr><th>Classification</th></tr><tr><td>Major Required</td><td>COSE213</td><td>DATA STRUCTURE</td><td>3(3)</td><td>※ Must complete DATA STRUCTURE until 2015</td></tr></table>'),
    );
    expect(reste).toEqual([]);
    expect(c).toMatchObject({ _id: 'korea-kr:COSE213', niveau: 'premier-cycle', titre: 'DATA STRUCTURE', credits: 3, description: null, type: { fr: 'Spécialité obligatoire' } });
  });

  it('lit les cours des cycles supérieurs, sans type', () => {
    const [c] = lireKorea(page(KOREA.informatiqueSup, '<table><tr><td>AAA604</td><td>NETWORK SECURITY</td><td>3</td><td>3</td></tr></table>'));
    expect(c).toMatchObject({ code: 'AAA604', niveau: 'cycles-superieurs', credits: 3, type: null });
  });

  it('lit la description de la page de génie électrique, et refuse un type inconnu', () => {
    const ligne = (type: string) => `<table><tr><td>${type}</td><td>KECE 203</td><td>Circuit Theory Ⅰ</td><td>Basic linear electric circuits analysis.</td></tr></table>`;
    expect(lireKorea(page(KOREA.electrique, ligne('Required courses')))[0]).toMatchObject({
      code: 'KECE203', departement: 'genie-electrique', credits: null, description: 'Basic linear electric circuits analysis.',
    });
    expect(() => lireKorea(page(KOREA.electrique, ligne('Mystery')))).toThrow(/Type de cours inconnu/);
  });
});

describe('POSTECH', () => {
  const CS = '2026 Department of Computer Science and Engineering';
  const lire = (...pages: string[][]) => lireGuide(pages, page('https://exemple.test/guide.pdf'), 'premier-cycle');

  it('lit les cours de la section « Course Description », sur plusieurs pages', () => {
    const lus = lire(
      [CS, '- 1 -', '4. Comprehensive List of Major Courses', 'MR', 'CSED331 Algorithms 3-0-3 Data Structures', 'ME CSED441 Vision 3-0-3', '5. Major Course List', '8. Course Description', 'CSED331 – Algorithms ········ (3-0-3)Recommended Prerequisite: CSED233 (Data Structures)', 'This course examines general strategies for wave-'],
      ['2026 Department of Physics', '- 2 -', 'PHYS101 – Physics (3-0-3)', 'Autre département, autre cours.'],
      [CS, '- 3 -', 'guides and design.', 'CSED499Ⅰ – Research ProjectⅠ ···· (0-2-1)', 'Students select a research topic.', '[Free Elective]', 'CSED999 Hors section (3-0-3)'],
    );
    expect(lus.map((c) => c.code)).toEqual(['CSED331', 'CSED499I']);
    expect(lus[0]).toMatchObject({
      titre: 'Algorithms', type: { original: 'Major Requirements', fr: 'Spécialité obligatoire' }, heures: { cours: 3, laboratoire: 0 }, credits: 3,
      recommandes: [{ code: 'CSED233', titre: 'Data Structures' }],
      description: 'This course examines general strategies for wave-guides and design.',
    });
  });

  it('continue une liste de préalables coupée, sans avaler la description', () => {
    const [a, b] = lire([
      CS, '- 1 -', '5. Course Description',
      'CSED425 – Embedded Systems (2-2-3)Recommended Prerequisite: CSED241 (Introduction to Computer Architecture), CSED312 (Operating', 'Systems)', 'This course covers the architecture of embedded systems.',
      'CSED610 Data Science (3-0-3)', 'Recommended Prerequisites : CSED538 (Deep Learning), CSED539(Computer Vision', 'This course will explore topics between two active research areas in AI and more.',
    ]);
    expect(a!.recommandes[1]).toEqual({ code: 'CSED312', titre: 'Operating Systems' });
    expect(a!.description).toBe('This course covers the architecture of embedded systems.');
    expect(b!.recommandes[1]).toEqual({ code: 'CSED539', titre: 'Computer Vision' });
    expect(b!.description).toMatch(/^This course will explore/);
  });

  it('garde le code du département et note l’autre ; ignore un tableau rendu en fin de page', () => {
    const lus = lire(
      ['2026 Department of Electrical Engineering', '- 1 -', '6. Course Description', 'EECE331 (SEMI205) – Electronic CircuitsⅠ ···· (3-0-3)', 'DISU101/EECE100 – Introduction to EE (1-0-1)', 'A seminar on electrical engineering.', 'Category Course Code Course Title Lecture–Lab', 'MATH230 Statistics 3-1-3'],
    );
    expect(lus).toHaveLength(2);
    expect(lus[0]).toMatchObject({ code: 'EECE331', autresCodes: ['SEMI205'], titre: 'Electronic CircuitsⅠ' });
    expect(lus[1]).toMatchObject({ code: 'EECE100', autresCodes: ['DISU101'], description: 'A seminar on electrical engineering.' });
  });

  it('lit un groupe de sujets « A/Z » ; la phrase d’un autre cours n’est pas sa description', () => {
    const lus = lire(['2026 Department of Electrical Engineering', '- 1 -', '6. Course Description', 'EECE695A/Z Advanced Topics A/Z (3-0-3)', 'Topics that are not taught in regular courses.', 'UNIV699 Master Thesis Research (1-9)', 'EECE750A/Z Special Topics A/Z (3-0-3)', 'A research course for Master’s thesis.']);
    expect(lus.map((c) => [c.code, c.titre, c.description])).toEqual([
      ['EECE695A-Z', 'Advanced Topics A/Z', 'Topics that are not taught in regular courses.'],
      ['EECE750A-Z', 'Special Topics A/Z', null],
    ]);
  });

  it('sépare les préalables, avec ou sans code', () => {
    expect(prealablesDe('MATH101 (Calculus) MATH230 (Probability, Statistics), Signals and Systems')).toEqual([
      { code: 'MATH101', titre: 'Calculus' },
      { code: 'MATH230', titre: 'Probability, Statistics' },
      { code: null, titre: 'Signals and Systems' },
    ]);
    expect(prealablesDe('Varies depending on the nature of the lecture')).toEqual([]);
  });
});

describe('SNU', () => {
  const fiche = (code: string) =>
    `$R[1]={code:"${code}",credit:3,grade:3,studentType:"UNDERGRADUATE",ko:$R[2]={name:"딥러닝의 기초",description:"딥러닝의 기본 개념과 응용을 배우는 과목으로 실습을 포함한다.",classification:"전공필수"},en:$R[3]={name:"Topics",description:"This course gives a practical introduction.",classification:"RM"}}`;

  it('informatique : titre coréen, anglais officiel, description anglaise', () => {
    expect(lireInformatique(page(SNU.informatique[0]!, fiche('M1522.000800')))[0]).toMatchObject({
      niveau: 'premier-cycle', titre: '딥러닝의 기초', titreAnglais: 'Topics', credits: 3, description: 'This course gives a practical introduction.', type: { fr: 'Spécialité obligatoire' },
    });
  });

  it('informatique : garde le coréen quand la fiche anglaise décrit un autre cours', () => {
    const [c] = lireInformatique(page(SNU.informatique[0]!, fiche('M2177.004300')));
    expect(c!.titreAnglais).toBeNull();
    expect(c!.description).toMatch(/^딥러닝의 기본/);
  });

  it('génie électrique, premier cycle : une fiche sans description, un cours du tableau sans fiche', () => {
    const lus = lireElectrique(
      page(SNU.electrique[0]!, '<ul><li><p class="subject"> Introduction to Photonics <span>430.423</span><em>↑ Top</em></p><p class="description">Reviews the fundamentals of optics.</p></li><li><p class="subject">Machine Learning <span>M2608.001300</span></p></li></ul><table><tr><td><a href="#430.423">Introduction to Photonics</a>, <a href="#430.215">Introduction Seminar</a>, <a href="#430.47">Code coupé</a></td></tr></table>'),
    );
    expect(lus.map((c) => [c.code, c.titre, c.description])).toEqual([
      ['430.423', 'Introduction to Photonics', 'Reviews the fundamentals of optics.'],
      ['M2608.001300', 'Machine Learning', null],
      ['430.215', 'Introduction Seminar', null],
    ]);
  });

  it('génie électrique, cycles supérieurs : un domaine vaut pour les lignes qui suivent', () => {
    const lus = lireElectrique(
      page(SNU.electrique[1]!, '<table><tr><th>Area</th></tr><tr><td rowspan="2"><strong>Semiconductor</strong></td><td><div>Digital Circuits<span>430.534A</span></div><p>We overview deep sub-micron CMOS devices.</p></td></tr><tr><td><div>Nanobiotechnology<span>M2608.000400</span></div><p> </p></td></tr></table>'),
    );
    expect(lus.map((c) => [c.code, c.titre, c.domainesPublies, c.niveau, c.description !== null])).toEqual([
      ['430.534A', 'Digital Circuits', ['Semiconductor'], 'cycles-superieurs', true],
      ['M2608.000400', 'Nanobiotechnology', ['Semiconductor'], 'cycles-superieurs', false],
    ]);
  });
});
