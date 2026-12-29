import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { complet, Contenus, offresDe, regrouper, type Socle } from './assembler.js';
import { ajouterUniversite, creerBase, document, finir } from './construire.js';
import { ouvrirCopies, ouvrirVisite, ReponseRefusee } from './copies.js';
import type { Provenance } from './modele.js';
import { indexer, retirerConnus } from './noms.js';
import { enLignes, intercaler, type Mot, recoller, separer, vocabulaire } from './pdf.js';
import { lireKaist } from './universites/kaist.js';
import { lireKorea, type Section } from './universites/korea.js';
import { lirePlan, professeursPostech } from './universites/postech.js';
import { lireListeOfficielle, lireRecueil } from './universites/snu.js';
import { verifierBase, verifierNoms, verifierPersonnel } from './verifier.js';

const mot = (t: string, x: number, y: number, l = t.length * 5, h = 9.5): Mot => ({ t, x, y, l, h });
const p: Provenance = { session: '2026-3', source: 'https://exemple.test/plan', consulteLe: '2026-12-25T00:00:00Z' };

describe('visite d’un site', () => {
  const page = { body: Buffer.from('ok'), contentType: 'text/html', url: 'https://exemple.test/a' };
  /** Demande des pages jusqu'à la première reçue ; `echec` dit ce que répond le n-ième essai. */
  const visiter = async (echec: (essai: number) => Error | null) => {
    const pauses: number[] = [];
    let essai = 0;
    const visite = ouvrirVisite(ouvrirCopies('essai', ':memory:'), { attendre: async (ms) => void pauses.push(ms / 60_000) });
    for (let n = 0; n < 20; n++) {
      try {
        const { cle } = await visite.demander(`page/${n}`, async () => { const e = echec(essai++); if (e) throw e; return page; }, () => true);
        return { recue: cle, pauses };
      } catch (e) {
        if (!(e instanceof ReponseRefusee)) return { arret: (e as Error).message, pauses };
      }
    }
    return { pauses };
  };
  it('attend le retour de la connexion, puis reprend la même page', async () => {
    expect(await visiter((essai) => (essai < 19 ? new TypeError('fetch failed') : null))).toEqual({ recue: 'page/7', pauses: [1, 2] });
  });
  it('passe les pages qui n’existent pas sans s’arrêter', async () => {
    expect(await visiter((essai) => (essai < 24 ? new Error('HTTP 404 pour une page retirée') : null))).toEqual({ recue: 'page/12', pauses: [] });
  });
  it('s’arrête sans attendre quand le site refuse', async () => {
    expect(await visiter(() => new ReponseRefusee('page d’erreur'))).toEqual({ arret: 'Arrêt après 8 échecs de suite', pauses: [] });
  });
  it('finit par s’arrêter si la connexion ne revient pas', async () => {
    expect((await visiter(() => new TypeError('fetch failed'))).pauses).toEqual([1, 2, 5, 10, 20, 30, 60]);
  });
});

describe('mots d’un PDF', () => {
  it('remet la ponctuation à sa place', () => {
    expect(separer(mot('( )', 100, 10, 40)).map((m) => m.t)).toEqual(['(', ')']);
    const ligne = intercaler([mot('사회봉사와 리더십 국내봉사', 0, 0, 130, 10), mot('(', 87, 0, 3, 10), mot(')', 131, 0, 3, 10)]);
    expect(enLignes(ligne)[0]!.t).toBe('사회봉사와 리더십 (국내봉사)');
  });
  it('rattache un exposant et ignore les caractères invisibles', () => {
    expect(enLignes([mot('History of 20', 0, 100, 60), mot('th', 61, 104, 5, 5.8), mot('Century', 68, 100, 35), mot('대', 0, 94, 1, 1)]).map((l) => l.t)).toEqual(['History of 20th Century']);
  });
  it('recolle les mots coupés en fin de ligne', () => {
    const mots = vocabulaire(['process state-of-the-art 봉사활동 봉사활동 기회', 'processes']);
    expect(recoller(['the proc-', 'ess of state-of-the-', 'art work'], mots)).toBe('the process of state-of-the-art work');
    expect(recoller(['국내 봉', '사활동 기회', '를 제공'], mots)).toBe('국내 봉사활동 기회를 제공');
  });
});

describe('recueil de SNU', () => {
  const page = (mots: Mot[]) => ({ largeur: 595, hauteur: 842, mots: [mot('공과대학(College of Engineering)', 42, 803, 120, 9), mot('컴퓨터공학부(Dept. of Computer Science)', 420, 803, 140, 9), ...mots] });
  const fiches = lireRecueil([
    page([
      mot('★4190.307', 46, 700, 45, 9), mot('운영체제', 103, 700, 36, 9), mot('3-3-0', 145, 700, 21, 9), mot('Operating Systems', 103, 682, 80, 9),
      // Un code cité au bord du texte n'est pas un nouveau cours.
      mot('운영체제를 배운다. 대상은', 52, 662, 110), mot('300.214 (또는 884.002)를 수강한 학생', 42, 650, 200),
      mot('This course studies operating systems.', 52, 628, 180),
      // Un titre sur deux lignes entoure son code.
      mot('기초연구를 위한 자기공명', 103, 605, 100, 9), mot('M1932.003600', 46, 600, 55, 9), mot('이론과 실습 3-2-1', 103, 595, 70, 9), mot('Magnetic Resonance', 103, 580, 90, 9), mot('자기공명을 배운다.', 52, 560, 90),
    ]),
  ]);
  it('sépare les fiches, les titres et les langues', () => {
    expect(fiches.map((f) => [f.code, f.titreOriginal, f.titreEn, f.charge])).toEqual([
      ['4190.307', '운영체제', 'Operating Systems', '3-3-0'],
      ['M1932.003600', '기초연구를 위한 자기공명 이론과 실습', 'Magnetic Resonance', '3-2-1'],
    ]);
    expect(fiches[0]!.ko).toBe('운영체제를 배운다. 대상은 300.214 (또는 884.002)를 수강한 학생');
    expect(fiches[0]!.en).toBe('This course studies operating systems.');
    expect(fiches[0]!.departement).toBe('컴퓨터공학부(Dept. of Computer Science)');
  });
  it('lit la liste officielle', () => {
    const lues = lireListeOfficielle([{ largeur: 595, hauteur: 842, mots: [
      mot('학사과정', 43, 806, 40, 9), mot('공과대학', 260, 806, 40, 9), mot('4190. 컴퓨터공학부', 480, 806, 80, 9),
      mot('Undergraduate Courses', 43, 795, 90, 9), mot('College of Engineering', 250, 795, 90, 9), mot('Department of Computer Science', 440, 795, 110, 9),
      mot('4190.999 자료구조(Data', 46, 700, 100, 9), mot('Structures) 3－3－0', 85, 690, 90, 9), mot('4190.111*', 46, 650, 40, 9),
    ] }]);
    expect(lues).toMatchObject([{ code: '4190.999', titreOriginal: '자료구조', titreEn: 'Data Structures', charge: '3-3-0', niveau: 'premier-cycle', departement: 'Department of Computer Science', departementOriginal: '컴퓨터공학부' }]);
  });
});

describe('regroupement', () => {
  const lire = (s: { code: string; titre: string; session: string }) => s;
  it('garde un seul cours quand le titre change avec le temps, plusieurs quand le sujet varie', () => {
    expect([...regrouper([{ code: 'A1', titre: 'Old name', session: '2025-1' }, { code: 'A1', titre: 'New name', session: '2026-1' }], lire)].map(([c, s]) => [c, s[0]!.titre])).toEqual([['A1', 'New name']]);
    expect([...regrouper([{ code: 'B1', titre: '특강<보안>', session: '2025-1' }, { code: 'B1', titre: '특강<그래프>', session: '2026-1' }], lire).keys()]).toEqual(['B1 [특강<그래프>]', 'B1 [특강<보안>]']);
    expect(regrouper([{ code: 'C1', titre: 'X', session: '2026-1' }, { code: 'C1', titre: 'Y', session: '2026-1' }], lire).size).toBe(2);
  });
  it('compte les sections par session', () => {
    expect(offresDe(['2026-1', '2026-3', '2026-3'], (session) => ({ session, anglais: session === '2026-3' }))).toEqual([
      { session: '2026-3', sections: 2, sectionsEnAnglais: 2 }, { session: '2026-1', sections: 1, sectionsEnAnglais: 0 },
    ]);
  });
});

describe('POSTECH', () => {
  it('lit les rubriques et les tableaux d’un plan', () => {
    const boite = (titre: string, corps: string) => `<div class="box"><h4>${titre}</h4>${corps}</div>`;
    const plan = lirePlan(`<div class="form-syllabus">
      ${boite('1. 수업정보', '<table><tr><th>학수번호</th><td>CSED312</td><th>선수과목</th><td>CSED211</td></tr></table>')}
      ${boite('2. 강의교수 정보', '<table><tr><th>이름</th><td>김철수</td></tr></table>')}
      ${boite('3. 강의목표', '<div class="textarea">Line one<br>Line two</div>')}
      ${boite('5. 성적평가', '<table><thead><tr><th>중간고사</th><th>과제</th><th>계</th></tr></thead><tbody><tr><td>40</td><td></td><td>40</td></tr></tbody></table>')}
      ${boite('6. 강의교재', '<table><thead><tr><th>도서명</th></tr></thead><tbody><tr><td>OS Concepts</td><td>Silberschatz</td><td>Wiley</td><td>2018</td><td></td></tr></tbody></table>')}</div>`);
    expect(plan).toMatchObject({ professeurs: ['김철수'], prealables: 'CSED211', poids: [{ element: '중간고사', poids: '40' }], livres: [{ titre: 'OS Concepts', auteur: 'Silberschatz', annee: '2018' }] });
    expect(plan.textes.get(3)).toBe('Line one\nLine two');
    const anglais = lirePlan(`<div class="form-syllabus">${boite('2.Instructor', '<table><tr><th>Name</th><td>Hong Gildong</td></tr></table>')}
      ${boite('5.Grading', '<table><thead><tr><th>Final Exam</th><th>Total</th></tr></thead><tbody><tr><td>100</td><td>100</td></tr></tbody></table>')}</div>`);
    expect(professeursPostech('<th>Name</th>\n<td> Hong  Gildong </td><th>이름</th><td>홍길동</td>')).toEqual(['Hong Gildong', '홍길동']);
    expect(anglais).toMatchObject({ professeurs: ['Hong Gildong'], poids: [{ element: 'Final Exam', poids: '100' }] });
  });
});

/** Des copies en mémoire disque, dans un dossier temporaire. */
function copies(universite: string, contenu: Record<string, unknown>) {
  const c = ouvrirCopies(universite, join(mkdtempSync(join(tmpdir(), 'corpus-')), 'essai.sqlite'));
  for (const [cle, corps] of Object.entries(contenu)) c.garder(cle, { url: 'https://exemple.test/', body: Buffer.from(JSON.stringify(corps)) } as Parameters<typeof c.garder>[1]);
  return c;
}

describe('KAIST', () => {
  const s = { syy: '2026', smtDivCd: '3', subjtCd: 'CS.30300', subjtNo: 'CS330', subjtNm: '운영체제 및 실험', corseDvclsNo: null, deprtCd: '3000', deprtNm: '전산학부', subjtCrseDivNm: '학사과정', subjcDivNm: '전공필수', englSubjtYn: '1', cdt: 4, lctreHrs: 3, experHrs: 3, chrgInstrNmLisup: '홍길동' };
  it('réunit la liste et le plan, sans le professeur', () => {
    const c = copies('kaist-kr', {
      'liste/ko/2026-3': { dsSles205: [s] },
      'liste/en/2026-3': { dsSles205: [{ ...s, subjtNm: 'Operating Systems and Lab', deprtNm: 'School of Computing', subjcDivNm: 'Major Required', chrgInstrNmLisup: 'Hong, Gildong' }] },
      'plan/2026-3/3000/CS.30300/': { dsSles300: [{ lctreOutliDesc: 'Prof. Gildong Hong teaches processes, threads and memory.', lctreRatprDesc: 'Week 1: Intro\nWeek 2: Processes\nWeek 3: Threads\nWeek 4: Memory', gradeEvlMthdDesc: 'Midterm 40%, Final 60%', attflNm: 'x.pdf' }] },
    });
    const [cours] = lireKaist(c);
    c.fermer();
    expect(cours).toMatchObject({ cle: 'CS.30300', codeAncien: 'CS330', titreEn: 'Operating Systems and Lab', departement: 'School of Computing', type: 'Major Required', niveau: 'premier-cycle', credits: 4, heuresLabo: 3, planEnFichier: true });
    expect(cours!.textes.find((t) => t.nature === 'description')!.texte).toBe('Prof. [nom] teaches processes, threads and memory.');
    expect(cours!.semaines.map((w) => w.texte)).toEqual(['Intro', 'Processes', 'Threads', 'Memory']);
    expect(cours!.evaluations.map((e) => e.poids)).toEqual([40, 60]);
  });
});

describe('Korea University', () => {
  const s: Section = { annee: '2026', trimestre: '2R', cycle: '0136', departement: '5722', code: 'COSE341', section: '01', nomDepartement: 'Computer Science', titre: 'OPERATING SYSTEMS(English)', credits: '3', heures: '3(3)', type: 'Major Required', anglais: true, echange: false, campus: 'Seoul', ecole: '' };
  it('réunit la description dans les deux langues et le plan', () => {
    const info = { per001KorNm: 'Cheolsu Kim', per001EmailAddr: 'x@korea.ac.kr', thryHrs: 3, prctsHrs: 0 };
    const c = copies('korea-kr', {
      'infos/2026-3/5722/COSE341/01': { dsSles361: [{ ...info, subjtNm: 'OPERATING SYSTEMS', profSylblCtnt: 'Structure of operating systems.', lrnGoalCtnt: 'Taught by Cheolsu Kim.' }] },
      'infos-ko/2026-3/5722/COSE341/01': { dsSles361: [{ ...info, subjtNm: '운영체제(영강)', estblDeprtNm: '컴퓨터학과', profSylblCtnt: '운영체제의 구조를 배운다.' }] },
      'plan/2026-3/5722/COSE341/01': { dsSles361: [{ syllaAddEngCtntB1: 'C language' }], dsSles366: [{ lessnWkOdr: 1, lctreCtnt: 'Introduction' }], dsSles364: [{ evlItemCtnt: '출석', evlSco: 5 }], dsSles373: [{ referBookDivcd: '1', referBookNm: 'Three Easy Pieces', authrNm: 'Arpaci-Dusseau', publnYyVal: '2020' }] },
    });
    const [cours] = lireKorea(c, [s]);
    c.fermer();
    expect(cours).toMatchObject({ titreEn: 'OPERATING SYSTEMS', titreOriginal: '운영체제', departementOriginal: '컴퓨터학과', heuresCours: 3, credits: 3, offres: [{ session: '2026-3', sectionsEnAnglais: 1 }] });
    expect(cours!.textes.map((t) => [t.nature, t.langue])).toEqual([['description', 'en'], ['description', 'ko'], ['objectifs', 'en'], ['prealables', 'en']]);
    expect(JSON.stringify(cours)).not.toMatch(/Cheolsu|korea\.ac\.kr"/);
    expect(cours!.manuels[0]).toMatchObject({ titre: 'Three Easy Pieces', auteur: 'Arpaci-Dusseau', role: 'principal' });
  });
});

describe('base', () => {
  const socle: Socle = { universite: 'kaist-kr', cle: 'ZZ.1', code: 'ZZ.1', codeAncien: null, titreOriginal: '그래프', titreEn: 'Graphs', faculte: null, departement: 'Math', departementOriginal: null, niveau: 'premier-cycle', type: null, credits: 3, heuresCours: 3, heuresLabo: 0, offres: [{ session: '2026-3', sections: 1, sectionsEnAnglais: 1 }], source: p.source, consulteLe: p.consulteLe, planEnFichier: false };
  const remplir = (texte: string, noms: RegExp[] = []) => {
    const c = new Contenus(noms);
    c.texte('description', texte, p);
    for (let i = 1; i <= 4; i++) c.semaine(i, `Topic ${i}`, p);
    const db = creerBase(':memory:');
    ajouterUniversite(db, 'kaist-kr', [complet(socle, c)]);
    finir(db);
    return db;
  };
  it('se remplit, se cherche et passe ses propres contrôles', () => {
    const db = remplir('Planar graphs, colouring and network flows.');
    expect(db.prepare("SELECT c.code FROM recherche r JOIN documents d ON d.rowid = r.rowid JOIN cours c ON c.id = d.cours_id WHERE recherche MATCH 'colouring'").pluck().all()).toEqual(['ZZ.1']);
    expect(db.prepare('SELECT avec_description, avec_semaines FROM couverture').get()).toEqual({ avec_description: 1, avec_semaines: 1 });
    expect([...verifierBase(db), ...verifierPersonnel(db)].filter((e) => e.nombre > 0)).toEqual([]);
  });
  it('voit une valeur vide écrite « null »', () => {
    const db = remplir('Planar graphs, colouring and network flows.');
    db.prepare("UPDATE cours SET departement = 'null'").run();
    expect(verifierBase(db).filter((e) => e.nombre > 0).map((e) => e.controle)).toEqual(['valeur vide écrite en toutes lettres']);
  });
  it('voit un nom ou un courriel qui aurait échappé au nettoyage', async () => {
    const db = remplir('Planar graphs with Gildong Hong.');
    db.prepare("INSERT INTO textes (cours_id, nature, langue, texte, source, consulte_le) VALUES (1, 'notes', 'en', 'write to a@kaist.ac.kr or 042-350-1234, 홍길동 교수', 'https://x', 'x')").run();
    const noms = indexer(['홍길동', 'Hong, Gildong']);
    expect([...verifierPersonnel(db), ...(await verifierNoms(db, () => noms))].filter((e) => e.nombre > 0).map((e) => [e.controle, e.nombre])).toEqual([['personnel : courriel', 1], ['personnel : téléphone', 1], ['noms de professeurs', 2]]);
    const liste = 'Speakers: Younghee Park, Gil-Dong Hong, Seo Cheolsu. 홍길동 대면, 홍길동 교수';
    expect(retirerConnus(liste, noms)).toBe('Speakers: Younghee Park, [nom], Seo Cheolsu. [nom] 대면, [nom] 교수');
  });
  it('ne mélange pas les plans de deux sections d’une même session', () => {
    const c = new Contenus([]);
    for (const sujet of ['Graphs', 'Trees']) {
      c.nouveauPlan();
      c.semaine(1, sujet, p);
      c.evaluationLibre(`Exam on ${sujet} 60%\nHomework 40%`, p);
    }
    expect(c.semaines.map((s) => s.texte)).toEqual(['Graphs']);
    expect(c.evaluations.map((e) => e.element)).toEqual(['Exam on Graphs', 'Homework']);
    c.semaine(1, 'Trees', { ...p, session: '2026-1' });
    expect(c.semaines).toHaveLength(2);
  });
  it('écrit un document par langue', () => {
    const c = new Contenus([]);
    c.texte('description', '평면 그래프와 채색, 네트워크 흐름을 배운다.', p);
    c.texte('description', 'Planar graphs.', p);
    c.semaine(1, 'Trees', p);
    const cours = complet(socle, c);
    expect(document(cours, 'en')).toEqual({ texte: 'Graphs — Math\n\nDescription: Planar graphs.\n\nWeekly plan:\n1. Trees', richesse: 3 });
    expect(document(cours, 'ko')).toMatchObject({ richesse: 2, texte: '그래프\n\n교과목 개요: 평면 그래프와 채색, 네트워크 흐름을 배운다.' });
    expect(document({ ...cours, titreEn: null }, 'en')!.texte).toMatch(/^그래프 — Math\n/);
    expect(document({ ...cours, titreEn: null, textes: [], semaines: [] }, 'en')).toBeNull();
  });
});
