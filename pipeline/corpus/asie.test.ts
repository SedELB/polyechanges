/** Les lecteurs des universités d'Asie, sur des pages et des guides inventés qui ont la forme des vrais. */
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Contenus } from './assembler.js';
import { document } from './construire.js';
import { ouvrirCopies } from './copies.js';
import { completerDuSite } from './deja-lues.js';
import { fichesDe, paragraphe, separateurAnglais } from './guides.js';
import type { Cours } from './modele.js';
import { champ, evaluationDe, langueDe, motifsDesNoms, semainesDe } from './nettoyage.js';
import { indexer, retirerConnus } from './noms.js';
import { nombre, programmeDe, socle } from './page.js';
import { uniteDe } from './sources.js';
import { lireRecueilChula } from './universites/chulalongkorn.js';
import { lireIitDelhi } from './universites/iit-delhi.js';
import { lireLivretBombay, lirePageBombay, lireProgrammeInde } from './universites/inde.js';
import { lignesCommunes, lireCityu, lireEcoleTongji, lireListeTohoku, lireListeVinuni, lireSessionTongji, lireTongji, tableauDeplie } from './universites/listes-echange.js';
import { lireGuideMalaya } from './universites/malaya.js';
import { lireNagoya, niveauNagoya, uniteDuCycle } from './universites/nagoya.js';
import { lireFicheNtuSg, lireNtuSg } from './universites/ntu-sg.js';
import { rangeesDe } from './universites/ntu-tw.js';
import { lireNtust } from './universites/ntust.js';
import { lireNycu } from './universites/nycu.js';
import { lireFicheSjtu, lirePlansMateriaux, lireSessionsSjtu, lireSjtu } from './universites/sjtu.js';
import { lignesDe, lirePlanTokyo } from './universites/science-tokyo.js';
import { lirePageSutd } from './universites/sutd.js';

const p = { session: '2026-1', source: 'https://exemple.test/', consulteLe: '2026-12-25T00:00:00Z' };
function copies(contenu: Record<string, unknown>) {
  const c = ouvrirCopies('essai', join(mkdtempSync(join(tmpdir(), 'corpus-')), 'essai.sqlite'));
  for (const [cle, corps] of Object.entries(contenu)) c.garder(cle, { url: 'https://exemple.test/', body: Buffer.from(typeof corps === 'string' ? corps : JSON.stringify(corps)) } as Parameters<typeof c.garder>[1]);
  return c;
}
const texteDe = (c: Cours, nature: string): string[] => c.textes.filter((t) => t.nature === nature).map((t) => t.texte);

describe('langues', () => {
  it('reconnaît le japonais, le chinois et le thaï', () => {
    expect(langueDe('オペレーティングシステムの構造を学ぶ', 'ja')).toBe('ja');
    expect(langueDe('本課程介紹作業系統的結構與排程', 'zh')).toBe('zh');
    expect(langueDe('ศึกษาโครงสร้างของระบบปฏิบัติการ')).toBe('th');
  });
  it('ne garde pas un champ vide écrit en japonais ou en chinois', () => {
    for (const t of ['なし', '特になし。', '無', '未定', '同上']) expect(champ(t)).toBeNull();
  });
  it('lit les semaines et l’évaluation', () => {
    expect(semainesDe('第1週 導論\n第2週 行程\n第3週 執行緒\n第4週 記憶體').map((s) => s.texte)).toEqual(['導論', '行程', '執行緒', '記憶體']);
    expect(evaluationDe('期中考30％、期末考40％、作業30％').map((e) => [e.element, e.poids])).toEqual([['期中考', 30], ['期末考', 40], ['作業', 30]]);
  });
  it('retire un nom en caractères chinois, avec ou sans espace', () => {
    const noms = indexer(['架空 太郎', '王小明']);
    expect(retirerConnus('講師：架空太郎、架空 太郎。王小明老師', noms)).toBe('講師：[nom]、[nom]。[nom]老師');
  });
  it('compte une seule fois un barème publié en deux langues', () => {
    const c = new Contenus([], 'ja');
    c.evaluationLibre('レポート40%、期末試験60%', p);
    c.evaluationLibre('Reports 40%, final examination 60%', p);
    expect(c.evaluations.map((e) => e.element)).toEqual(['レポート', '期末試験']);
    expect(c.textes).toHaveLength(2);
  });
  it('lit un nombre sans zéro devant', () => {
    expect([nombre('.80'), nombre('3.0 credits'), nombre('—'), nombre(null)]).toEqual([0.8, 3, null, null]);
  });
  it('écrit un document dans la langue du pays et un en anglais', () => {
    const c: Cours = { ...socle({ universite: 'nagoya-jp', cle: 'A', code: 'A', titreOriginal: '架空の講義', titreEn: 'Invented Course', niveau: 'premier-cycle', source: p.source, consulteLe: p.consulteLe }), textes: [{ ...p, nature: 'description', langue: 'ja', texte: 'グラフを学ぶ。' }], semaines: [], evaluations: [], manuels: [], planEnFichier: false };
    expect(document(c, 'ja')).toEqual({ texte: '架空の講義\n\n授業の概要: グラフを学ぶ。', richesse: 2 });
    expect(document(c, 'en')).toEqual({ texte: 'Invented Course', richesse: 1 });
  });
});

describe('guides en PDF', () => {
  it('recolle les lignes et garde les listes', () => {
    expect(paragraphe(['Study of schedu-', 'ling and well-', 'known kernels.', '• paging', '• files'])).toBe('Study of scheduling and wellknown kernels.\n- paging\n- files');
  });
  it('un code cité dans les préalables n’ouvre pas une fiche', () => {
    const f = fichesDe([['ZZZ1001 Graphs', 'Prerequisite: YYY1000', 'YYY2000', 'Content', 'Trees.', 'ZZZ1002 Logic', 'Content', 'Proofs.']], {
      code: /^([A-Z]{3}\d{4})\b/, ignorer: /^$/, sansCode: ['prealables'], etiquettes: [['prealables', /^Prerequisite/], ['contenu', /^Content$/]] as const,
    });
    expect(f.map((x) => [x.code, x.tete, x.rubriques])).toEqual([
      ['ZZZ1001', ['Graphs'], { prealables: ['YYY1000', 'YYY2000'], contenu: ['Trees.'] }],
      ['ZZZ1002', ['Logic'], { contenu: ['Proofs.'] }],
    ]);
  });
  it('garde la moitié anglaise d’un guide en deux langues', () => {
    const malais = ['Kursus ini adalah untuk pelajar yang akan belajar pengurusan projek', 'dan kaedah pengurusan dalam kejuruteraan'];
    const anglais = ['This course is for students and will introduce the management of a project', 'and the methods of management in engineering'];
    const sep = separateurAnglais([[...malais, ...anglais], [...malais, ...anglais]]);
    expect(sep.lignes([...malais, ...anglais])).toEqual(anglais);
    expect(sep.titre('Pengurusan Projek / Project Management')).toBe('Project Management');
  });
  it('Universiti Malaya : titre, crédits, évaluation et semaines', () => {
    const [c] = lireGuideMalaya([['ZZA1001 INVENTED GRAPHS', 'Credit: 3', 'Synopsis of Course Contents', 'Planar graphs and colouring of maps.', 'Assessment Weightage', 'Continuous Assessment: 40%', 'Final Examination: 60%', 'Week', '1 Introduction', '2 Trees', '3 Planar graphs']]);
    expect(c).toMatchObject({ code: 'ZZA1001', titre: 'INVENTED GRAPHS', credits: 3, description: 'Planar graphs and colouring of maps.' });
    expect(evaluationDe(c!.evaluation).map((e) => e.poids)).toEqual([40, 60]);
    expect(c!.semaines.map((s) => s.texte)).toEqual(['Introduction', 'Trees', 'Planar graphs']);
  });
  it('IIT Guwahati : la charge 3-0-0-6 et le contenu avec ou sans étiquette', () => {
    const fiches = lireProgrammeInde([['ZZ101 Invented Graphs 3-0-0-6', 'Prerequisite: Nil', 'Planar graphs, colouring, flows and matchings in networks.', 'Texts:', '1. A. Author, Graphs for All, Invented Press, 2020.', 'ZZ102 In a table only']]);
    expect(fiches).toEqual([expect.objectContaining({ code: 'ZZ101', titre: 'Invented Graphs', credits: 6, heures: [3, 0, 0], prealables: '', description: 'Planar graphs, colouring, flows and matchings in networks.', manuels: ['A. Author, Graphs for All, Invented Press, 2020.'] })]);
  });
  it('IIT Bombay : le livret et les pages', () => {
    const [c] = lireLivretBombay([['Course Code ZZ 524', 'Course Name Invented', 'Graphs', 'Total Credits 6', 'Lecture 3', 'Tutorial 0', 'Practical 0', 'Prerequisite Nil', 'Text Reference', '1. A. Author, Graphs for All, 2020', 'Description', 'Planar graphs.', '4.2 Next chapter']]);
    expect(c).toMatchObject({ code: 'ZZ524', titre: 'Invented Graphs', credits: 6, heures: [3, 0, 0], description: 'Planar graphs.' });
    const page = lirePageBombay('<a>All Courses</a><p>ZZ601 Postgraduate</p><h1>Invented Signals</h1><p>Credits 6 Type Elective</p><h3>Course Content</h3><p>Sampling.</p><h3>Text / References</h3><p>1. A. Author, Signals for All, 2020</p><p>Back to Course List</p>');
    expect(page).toMatchObject({ code: 'ZZ601', titre: 'Invented Signals', credits: 6, type: 'Elective', cycle: 'cycles-superieurs', description: 'Sampling.', manuels: ['A. Author, Signals for All, 2020'] });
  });
  it('Chulalongkorn : l’abréviation du relevé et le titre du chapitre suivant ne sont pas dans le titre', () => {
    const titre = (...suite: string[]) => lireRecueilChula([['2199903 Invented Thesis 3(3-0-6)', ...suite]])[0]!.titre;
    expect([titre('INVTHE', 'A long text.'), titre('DEPARTMENT OF INVENTED', 'ENGINEERING'), titre('III', 'A long text.')]).toEqual(['Invented Thesis', 'Invented Thesis', 'Invented Thesis III']);
  });
  it('Chulalongkorn : un titre sur deux lignes, la condition à part, les tableaux ignorés', () => {
    const f = lireRecueilChula([['2199901* Invented Graphs and 3(3-0-6)', 'Network Flows', 'Condition : Prerequisite 2199900', 'Planar graphs; colouring of maps.', '2199902 INV GRAPH 3(3-0-6) 2199903 INV LOGIC 3(3-0-6)']]);
    expect(f).toEqual([{ code: '2199901', titre: 'Invented Graphs and Network Flows', credits: 3, heures: [3, 0, 6], prealables: 'Prerequisite 2199900', description: 'Planar graphs; colouring of maps.' }]);
  });
});

describe('listes de cours', () => {
  it('Tongji : les colonnes changent d’une école à l’autre', () => {
    const r = (...c: string[]) => `<tr>${c.map((x) => `<td>${x}</td>`).join('')}</tr>`;
    const lu = lireEcoleTongji(`<title>School of Invention - 同济大学</title><table>${r("Master's Courses", '')}${r('No.', 'New Course Code', 'Course Name (ENG)', 'Course Name (CHN)', 'Credits', 'Language', 'Semester')}${r('1', 'ZZ 001', 'Invented Graphs', '图论', '2', 'English', 'Fall')}</table>`);
    expect(lu).toMatchObject({ ecole: 'School of Invention', cours: [{ code: 'ZZ001', titreEn: 'Invented Graphs', titreZh: '图论', credits: 2, niveau: 'cycles-superieurs', anglais: true, sessions: [3] }] });
  });
  it('déplie les cases fusionnées : les colonnes restent alignées', () => {
    expect(tableauDeplie('<table><tr><td rowspan="2">Core</td><td colspan=2>A</td></tr><tr><td>B</td><td>C</td></tr><tr><td>D</td></tr></table>')).toEqual([['Core', 'A', 'A'], ['Core', 'B', 'C'], ['D']]);
  });
  it('Tongji : suit une catégorie fusionnée, joint les deux titres, et ne prend pas une séance pour un cours', async () => {
    const page = (ecole: string, lignes: string): string => `<title>${ecole} - 同济大学</title><table>${lignes}</table>`;
    const c = copies({
      'page/1': page('School of Invention', '<tr><td colspan=5>Courses at Bachelor Level:</td></tr><tr><td>Category</td><td>Course Code</td><td>Course Name</td><td>Credits</td><td>Semester</td></tr><tr><td rowspan=3>Core</td><td rowspan=2>10001</td><td>图论</td><td rowspan=2>2</td><td rowspan=2>Spring &amp; Fall</td></tr><tr><td>Invented Graphs</td></tr><tr><td>5.00018E+12</td><td>Invented Sets 集合论</td><td>1</td><td>Autumn</td></tr><tr><td colspan=5>* Invented note about every course.</td></tr>'),
      'page/2': page('College of Talks', '<tr><td>Semester</td><td>Module</td><td>Course Name</td></tr><tr><td>WS</td><td>1</td><td>- An Invented Talk</td></tr>'),
      'page/3': page('School of Codes', '<tr><td>Course Code</td><td>Course Name</td><td>Credit</td></tr><tr><td>ZZZ6001</td><td>Invented Proofs</td><td>2</td></tr>'),
    });
    const lus = await lireTongji(c);
    c.fermer();
    expect(lus.map((x) => [x.code, x.titreEn, x.titreOriginal, x.niveau, x.credits, x.offres.map((o) => o.session)])).toEqual([
      ['10001', 'Invented Graphs', '图论', 'premier-cycle', 2, ['2026-1', '2026-3']],
      ['—', 'Invented Sets', '集合论', 'premier-cycle', 1, ['2026-3']],
      ['ZZZ6001', 'Invented Proofs', null, 'cycles-superieurs', 2, []],
    ]);
  });
  it('Tongji : la liste d’une session, où un titre et des noms débordent sur la ligne suivante', () => {
    const lignes = ['AY Semester Course No.', '2026-2027 1 10001 图论(英) Invented Graphs Elective 32 2 English 1-8 Nobody Known', 'Somebody Else Jiading', '2025-2026 2 5.00024E+12 集合论 Invented Sets and', 'Proofs 16 1.5 Bilingual [4-11] Nobody Known Jiading', '2026 Autumn-English Course List'];
    expect(lireSessionTongji(lignes, 'premier-cycle')).toMatchObject([
      { code: '10001', titreEn: 'Invented Graphs', titreZh: '图论(英)', credits: 2, type: 'Elective', anglais: true, session: '2026-3' },
      { code: '', titreEn: 'Invented Sets and Proofs', titreZh: '集合论', credits: 1.5, type: null, anglais: false, session: '2026-1' },
    ]);
  });
  it('CityU : un tableau par département, et le code entier du lien', () => {
    const page = (s: string, annonce: string, ...codes: string[]): [string, string] => [`document/semestre-${s}`, `<h1>Tentative Course  Offered List of Semester ${s}, 2026/27</h1><h2>${annonce}</h2><table><tr><th>Course Code</th><th>Course Title</th></tr>${codes.map((x) => `<tr><td><a href="https://x.hk/course/${x}.htm">${x.slice(0, 5)}</a></td><td>Invented ${x}&nbsp;</td></tr>`).join('')}</table>`];
    const c = copies(Object.fromEntries([page('A', 'Department of  Inventions \u00e2\u0080\u0093 Two', 'zz4327', 'ZZ1001'), page('B', 'Language Centre', 'ZZ1001', 'ZZ2001')]));
    const lus = lireCityu(c);
    c.fermer();
    expect(lus.map((x) => [x.code, x.titreEn, x.departement, x.credits, x.offres.map((o) => [o.session, o.sectionsEnAnglais])])).toEqual([
      ['ZZ4327', 'Invented zz4327', 'Department of Inventions – Two', null, [['2026-3', 1]]],
      ['ZZ1001', 'Invented ZZ1001', 'Department of Inventions – Two', null, [['2027-1', 1], ['2026-3', 1]]],
      ['ZZ2001', 'Invented ZZ2001', 'Language Centre', null, [['2027-1', 0]]],
    ]);
  });
  it('Tohoku : une ligne qui revient dans cinq plans est du formulaire', () => {
    const plans = Array.from({ length: 5 }, (_, i) => ['Course Title', 'Course Title', `Invented Graphs ${i}`]);
    expect([...lignesCommunes(plans)]).toEqual(['Course Title']);
    expect([...lignesCommunes(plans.slice(1))]).toEqual([]);
  });
  it('VinUniversity : la feuille d’un collège', () => {
    expect(lireListeVinuni([['', 'Fall'], ['No', 'Course code', 'Course title', 'Credits', 'Prerequisites', 'Course description'], ['1', 'ZZZ1010', 'Invented Graphs', '4', 'None', 'Planar graphs.'], ['', '', 'Total']])).toEqual([{ code: 'ZZZ1010', titre: 'Invented Graphs', credits: 4, prealables: 'None', description: 'Planar graphs.' }]);
  });
  it('Tohoku : l’école n’est écrite qu’une fois', () => {
    const lues = lireListeTohoku('<tr><td>Science</td><td>Invented Graphs</td><td>ZZ1001</td><td>Mon</td><td>N. Nobody</td><td><a href="/a.pdf">PDF</a></td></tr><tr><td>Invented Logic (Quarter Subject)</td><td>ZZ1002</td><td>Tue</td><td>N. Nobody</td></tr><tr><td>Invented Sets<br>※Note: This semester&#39;s class has been canceled.</td><td>ZZ10F03</td></tr>');
    expect(lues.map((c) => [c.ecole, c.titre, c.code, c.plan, c.annule])).toEqual([['Science', 'Invented Graphs', 'ZZ1001', '/a.pdf', false], ['Science', 'Invented Logic', 'ZZ1002', null, false], ['Science', 'Invented Sets', 'ZZ10F03', null, true]]);
  });
  it('NTU Taïwan : une rangée par section, sans le professeur', () => {
    const cases = ['12345', 'Mathematics', 'ZZ1001', '01', 'Invented Graphs', '', '3.0', '201 10100', 'Half', 'Elective', 'Nobody Known', '', '', '', '', 'conducted in English', ''];
    expect(rangeesDe(`<tr>${cases.map((c) => `<td>${c}</td>`).join('')}</tr>`)).toEqual([{ numero: '12345', code: 'ZZ1001', departement: 'Mathematics', titre: 'Invented Graphs', credits: 3, identite: '201 10100', type: 'Elective', anglais: true }]);
  });
});

describe('pages de cours', () => {
  it('NTU Singapour : préalables sur deux lignes et description en dernier', () => {
    const fiche = lireFicheNtuSg('<tr><td>ZZ1001</td><td>INVENTED GRAPHS</td><td>3.0 AU</td></tr><tr><td>Prerequisite:</td><td>ZZ0001 OR</td></tr><tr><td></td><td>ZZ0002</td></tr><tr><td colspan=3>Not offered as Unrestricted Elective</td></tr><tr><td colspan=3>Planar graphs.</td></tr>');
    expect(fiche).toMatchObject({ code: 'ZZ1001', credits: 3, prealables: 'ZZ0001 OR ZZ0002', notes: ['Not offered as Unrestricted Elective'], description: 'Planar graphs.' });
  });
  it('SUTD : le lien vers le plan réservé ne reste pas', () => {
    const page = lirePageSutd('<h1>99.001 Invented Graphs</h1><p>Planar graphs.</p><p><a href="https://edimension.sutd.edu.sg/">Login to the eDimension</a></p><h3>Learning objectives</h3><ul><li>Colour a map</li></ul><p>Number of credits: 12</p><a href="/profile/nobody">Nobody Known</a><div id="page-info"></div>');
    expect(page).toMatchObject({ code: '99.001', titre: 'Invented Graphs', credits: 12, professeurs: ['Nobody Known'], continu: false });
    expect(page!.textes[0]).toEqual({ nature: 'description', texte: 'Planar graphs.' });
    expect(JSON.stringify(page!.textes)).not.toMatch(/edimension/i);
  });
  it('IIT Delhi : charge, contenu et cycle', () => {
    const c = copies({ accueil: '<select id="au"><option value="ZZ">Invented Unit</option></select>', 'unite/ZZ': '<h4 id="ZZL7001">ZZL7001: Invented Graphs</h4><div class="csub">3.00 credits (3.0-0.0-0.0)<br>Preclusions: ZZL1002 <br>Pre-requisites: (ZZL1001&amp;ZZL1003) </div><div class="cct">Planar graphs.</div><div class="cclo">Colour a map.</div>' });
    const [cours] = lireIitDelhi(c);
    c.fermer();
    expect(cours).toMatchObject({ code: 'ZZL7001', titreEn: 'Invented Graphs', credits: 3, heuresCours: 3, niveau: 'cycles-superieurs', departement: 'Invented Unit' });
    expect([texteDe(cours!, 'description'), texteDe(cours!, 'objectifs')]).toEqual([['Planar graphs.'], ['Colour a map.']]);
  });
  it('Nagoya : les deux langues, sans le nom du professeur', () => {
    const r = (nom: string, valeur: string) => `<td class="line_x" colspan="3"></td></tr><tr><td class="label_kougi">${nom}</td><td class="line_y_label"></td><td>${valeur}</td></tr>`;
    const c = copies({
      accueil: '<a href="./data/2026/08_2026.html">架空学部<br>School of Invention</a>',
      'plan/08_2026_X1': [r('時間割コード<br>Registration Code', '0899901'), r('科目名 【日本語】<br>Course Title [JPN]', '架空グラフ論'), r('科目名 【英語】<br>Course Title [ENG]', 'Invented Graphs'), r('担当教員 【日本語】<br>Instructor [JPN]', '架空 太郎 ○'), r('単位数<br>Credits', '2'), r('開講期・開講時間帯<br>Term / Day', 'Ⅲ 月曜日 1時限'), r('学部・大学院区分<br>Undergraduate / Graduate', '学部'), r('授業の目的 【日本語】<br>Goals of the Course [JPN]', '架空太郎がグラフの彩色を教える。'), r('授業の目的 【英語】<br>Goals of the Course [ENG]', 'Colouring of graphs.')].join(''),
    });
    const [cours] = lireNagoya(c);
    c.fermer();
    expect(cours).toMatchObject({ code: '0899901', titreOriginal: '架空グラフ論', titreEn: 'Invented Graphs', faculte: 'School of Invention', credits: 2, niveau: 'premier-cycle', offres: [{ session: '2026-3', sections: 1 }] });
    expect(cours!.textes.map((t) => [t.langue, t.texte])).toEqual([['ja', '[nom]がグラフの彩色を教える。'], ['en', 'Colouring of graphs.']]);
  });
  it('Science Tokyo : les séances, sans un objectif encore vide', () => {
    expect(lignesDe('<tr><td>ZZZ.A101</td><td><a href="/courses/2026/1/2/3?hl=en">Invented  Graphs</a></td><td>Nobody Known</td><td>Mathematics</td><td>1Q</td></tr>')).toEqual([{ code: 'ZZZ.A101', chemin: '/courses/2026/1/2/3', titre: 'Invented Graphs', unite: 'Mathematics', trimestre: '1Q' }]);
    const plan = lirePlanTokyo('<h1 class="c-h1">Invented Graphs</h1><dl><dt>Credits</dt><dd>200</dd></dl><h3 class="c-h3">Course overview</h3><p>Planar graphs.</p><h3 class="c-h3">Course schedule/Objectives</h3><table><tr><td>Class 1</td><td>Trees</td><td>Draw a tree</td></tr><tr><td>Class 2</td><td>Maps</td><td>Details will be provided during each class session</td></tr></table><aside>');
    expect(plan).toMatchObject({ titre: 'Invented Graphs', entete: { Credits: '200' }, seances: [[1, 'Trees\nDraw a tree'], [2, 'Maps']] });
    expect(plan.rubriques['Course overview']).toBe('Planar graphs.');
  });
  it('Taiwan Tech : la liste dans les deux langues et la fiche', () => {
    const g = { Semester: '1151', CourseNo: 'ZZ1001301', CourseName: '虛構圖論', CourseTeacher: '王小明', CreditPoint: '3', RequireOption: 'E', CourseTimes: '3', PracticalTimes: '0', Contents: '全英語授課' };
    const c = copies({
      departements: [{ DeptNo: 'ZZ', EngDepartment: 'Invented Department', ChiDepartment: '虛構系' }],
      'liste/zh/1151/ZZ': [g], 'liste/en/1151/ZZ': [{ ...g, CourseName: 'Invented Graphs', CourseTeacher: 'Nobody Known' }], 'liste/bac/1151/ZZ': [g],
      'fiche/1151/ZZ1001301': [{ CourseObject: '王小明老師教平面圖與著色。', CourseContent: 'Planar graphs.', CourseTextbook: '無', CourseRefbook: null, CourseGrading: '期中考 40%\n期末考 60%', PreCourse: '', CoreAbility: null, CourseNote: null }],
    });
    const [cours] = lireNtust(c);
    c.fermer();
    expect(cours).toMatchObject({ code: 'ZZ1001', titreOriginal: '虛構圖論', titreEn: 'Invented Graphs', departement: 'Invented Department', niveau: 'premier-cycle', type: 'Elective', heuresCours: 3, offres: [{ session: '2026-3', sectionsEnAnglais: 1 }] });
    expect(texteDe(cours!, 'objectifs')).toEqual(['[nom]老師教平面圖與著色。']);
    expect([texteDe(cours!, 'manuels'), cours!.evaluations.map((e) => e.poids)]).toEqual([[], [40, 60]]);
  });
  it('NYCU : les crédits « .50 », la langue et le plan', () => {
    const s = { acy: '115', sem: '1', cos_id: '999001', cos_code: 'ZZZZ10001', cos_cname: '虛構圖論', cos_ename: 'Invented Graphs', cos_credit: '.50', cos_hours: '1.00', teacher: '王小明', cos_type_e: 'Elective' };
    const c = copies({
      'liste/1151/D1': { D1: { dep_ename: 'Invented Department', dep_cname: '虛構系', 1: { '1151_999001': s }, language: { '1151_999001': { 授課語言代碼: 'en-us' } } } },
      'plan/Description/1151/999001': { crs_outline: 'Planar graphs with 王小明.', crs_prerequisite: 'None', crs_textbook: '', crs_exam_score: 'Midterm 40%, Final 60%', crs_teach_method: '' },
      'plan/Syllabuses/1151/999001': [{ week_id: '1', class_data: 'Trees' }, { week_id: '2', class_data: 'Maps' }],
    });
    const [cours] = lireNycu(c);
    c.fermer();
    expect(cours).toMatchObject({ code: 'ZZZZ10001', titreOriginal: '虛構圖論', credits: 0.5, heuresCours: 1, niveau: 'premier-cycle', offres: [{ session: '2026-3', sectionsEnAnglais: 1 }] });
    expect(texteDe(cours!, 'description')).toEqual(['Planar graphs with [nom].']);
    expect(cours!.semaines.map((x) => x.texte)).toEqual(['Trees', 'Maps']);
  });
});

describe('Shanghai Jiao Tong', () => {
  const fiche = `<div class="course-info"> <h2>ZZ2810J - Invented Structures</h2> <p> <strong>Instructors:</strong></p> <p><a href="#">Ada Fictive</a>;<a href="#">Bob Imagine</a></p> <p> <strong>Credits:</strong></p> <p> 4 credits</p> <p> <strong>Pre-requisites:</strong></p> <p> ZZ1010J</p> <p> <strong>Description:</strong></p> <div>Invented lists and trees, taught by Ada Fictive.</div> <p> <strong>Course Topics:</strong></p> <ol><li>Lists</li><li>Trees</li></ol></div></article>`;
  const annonce = '<h3>Courses Offered in Fall 2026</h3><table><tr><td>Course Code</td><td>Course Title -CHN</td><td>Course Title -ENG</td><td>Crs</td><td>Instructor(s)</td></tr><tr><td rowspan="2">ZZ2810J</td><td rowspan="2">结构</td><td rowspan="2">Invented Structures</td><td rowspan="2">4</td><td>Ada Fictive</td></tr><tr><td>Bob Imagine</td></tr></table><h3>Courses Offered in Spring 2026</h3><table><tr><td>ZZ1109/S023</td><td>能源</td><td>Invented Energy</td><td>2</td><td>Ada Fictive</td></tr></table>';
  it('lit une fiche du Global College', () => {
    const f = lireFicheSjtu(fiche)!;
    expect([f.code, f.titre, f.rubriques.get('credits'), f.professeurs]).toEqual(['ZZ2810J', 'Invented Structures', '4 credits', ['Ada Fictive', 'Bob Imagine']]);
    expect(lireFicheSjtu('<h2>Not Found</h2>')).toBeNull();
  });
  it('lit les cours annoncés par session, une rangée par section', () => {
    expect(lireSessionsSjtu(annonce).map((s) => [s.session, s.code, s.credits])).toEqual([['2026-3', 'ZZ2810J', 4], ['2026-3', 'ZZ2810J', 4], ['2026-1', 'ZZ1109', 2]]);
  });
  it('joint les fiches et les sessions, sans nom de professeur ; un cours de la formation générale n’est pas en anglais', async () => {
    const cours = await lireSjtu(copies({ 'document/global-college-sessions': annonce, 'page/x?id=1': fiche }));
    expect(cours.map((c) => [c.code, c.offres])).toEqual([
      ['ZZ2810J', [{ session: '2026-3', sections: 2, sectionsEnAnglais: 2 }]], ['ZZ1109', [{ session: '2026-1', sections: 1, sectionsEnAnglais: 0 }]],
    ]);
    expect(texteDe(cours[0]!, 'description')).toEqual(['Invented lists and trees, taught by [nom].\nCourse topics:\n- Lists\n- Trees']);
  });
  it('joint un cours annoncé sous un autre code : même numéro et même titre', async () => {
    const cours = await lireSjtu(copies({ 'document/global-college-sessions': annonce.replaceAll('ZZ2810J', 'ECE2810J'), 'page/x?id=1': fiche.replace('ZZ2810J', 'CS2810J'), 'page/x?id=2': fiche.replace('ZZ2810J - Invented Structures', 'HIS2810J - Invented Past') }));
    const [sansCredit] = await lireSjtu(copies({ 'page/x?id=1': fiche.replace('4 credits', 'No credits are counted for those who have completed ZZ260') }));
    expect(sansCredit!.credits).toBeNull();
    expect(cours.map((c) => [c.code, c.codeAncien, c.departement, c.offres.length])).toEqual([['CS2810J', 'ECE2810J', 'Computer Science', 1], ['HIS2810J', null, 'History', 0], ['ZZ1109', null, null, 1]]);
  });
  it('lit un plan des matériaux dont une étiquette est coupée', () => {
    const lignes = ['Syllabus of “Invented Materials” ........ 1', '1 / 63', 'Syllabus of "Invented Materials (Pilot)"', 'Course Information', 'Course', 'Code MSE 2601 Credit Hours 48 Credi', 'ts 4', 'Course', 'Name Invented Materials (IM)', 'Course', 'Type Compulsory', 'Prerequisi', 'te', 'College Physics', 'post Other', 'Instructor Ada Fictive (Course', 'Descripti', 'on', 'Atoms and', 'crystals.', 'Course objectives and contents', 'Course', 'Objective', 's', '1. Understand atoms.', 'Class', 'Schedule', '1 Introduction 2'];
    expect(lirePlansMateriaux(lignes)).toEqual([{ code: 'MSE2601', titre: 'Invented Materials (IM)', credits: 4, prealables: 'College Physics', description: 'Atoms and crystals.', objectifs: '1. Understand atoms.', professeurs: ['Ada Fictive'] }]);
  });
});
describe('cycle et programme d’un cours', () => {
  it('un guide sans département prend l’unité dont le site le publie', () => {
    expect(['https://ee.um.edu.my/files/a.pdf', 'https://www.cse.iitb.ac.in/academics/courses#a', 'https://www.iitg.ac.in/cse/CS1001', 'https://www.iitg.ac.in/maths/acads/a.pdf', 'https://exemple.test/'].map(uniteDe)).toEqual([
      'Department of Electrical Engineering', 'Department of Computer Science and Engineering', 'Department of Computer Science and Engineering', 'Department of Mathematics', null,
    ]);
  });
  it('Nagoya : lit le cycle japonais, et sinon le numéro de l’école', () => {
    expect(['工学部', '人文・博前', '学部・博前'].map((c) => niveauNagoya(c, '08_2026_X1'))).toEqual(['premier-cycle', 'cycles-superieurs', 'mixte']);
    expect(['00_2026_W1', '34_2026_X1'].map((f) => niveauNagoya('', f))).toEqual(['premier-cycle', 'cycles-superieurs']);
    const droit = 'School of Law/Graduate School of Law/Graduate School of Law professional degree';
    expect([uniteDuCycle(droit, false), uniteDuCycle(droit, true)]).toEqual(['School of Law', 'Graduate School of Law / Graduate School of Law professional degree']);
    expect(uniteDuCycle('Liberal Arts & Sciences', true)).toBe('Liberal Arts & Sciences');
  });
  it('ne prend pas pour un nom anglais un numéro ou un nom écrit dans une autre langue', () => {
    expect(programmeDe({ departement: '1', departementOriginal: '電機工程學系' })).toEqual({ departement: null, departementOriginal: '電機工程學系' });
    expect(programmeDe({ departement: '교직팀', departementOriginal: null })).toEqual({ departement: null, departementOriginal: '교직팀' });
    expect(programmeDe({ departement: '1', departementOriginal: null })).toEqual({ departement: null, departementOriginal: null });
    expect(programmeDe({ departement: 'Physics', departementOriginal: '物理學系' })).toEqual({ departement: 'Physics', departementOriginal: '物理學系' });
  });
  it('NTU Singapour : range un cours partagé dans le programme qui a le plus de cours du même sigle', () => {
    const cours = (code: string): string => `<table><tr><td>${code}</td><td>TITLE ${code}</td><td>3.0 AU</td></tr></table>`;
    const c = copies({
      formulaire: '<option value="CSC;;1;F">Computer Science Year 1</option><option value="BUS;BAF;1;F">Business (BAF) Year 1</option><option value="BCE;;1;F">Business And Computing Year 1</option><option value="MIN;;X;F">Minor in Computing</option>',
      'page/2026_1/CSC;;1;F': cours('SC1001') + cours('SC1002'),
      'page/2026_1/BUS;BAF;1;F': cours('SC1001') + cours('BF1001'),
      'page/2026_1/BCE;;1;F': cours('SC1001') + cours('SC1002') + cours('BF1001'),
      'page/2026_1/MIN;;X;F': cours('SC1003'),
    });
    const lus = lireNtuSg(c);
    c.fermer();
    expect(lus.map((x) => [x.code, x.departement])).toEqual([['SC1001', 'Computer Science'], ['SC1002', 'Computer Science'], ['BF1001', 'Business'], ['SC1003', 'Minor in Computing']]);
  });
});

describe('cours déjà connus du site', () => {
  const source = { url: 'https://exemple.test/a', consulteLe: '2026-12-01T00:00:00Z' };
  const cours = (code: string, titre: string, texte: string | null) => ({ code, titre, credits: 3, heures: null, niveau: 'premier-cycle', source, description: texte ? { texte, plan: null, langue: 'en', source: { ...source, sha256: null } } : null });
  const lu = (code: string, codeAncien: string | null, textes: Cours['textes'] = []): Cours => ({ ...socle({ universite: 'essai', cle: code, code, codeAncien, titreEn: 'Read', niveau: 'premier-cycle', ...p }), textes, semaines: [], evaluations: [], manuels: [], planEnFichier: false });
  it('complète sans jamais remplacer ce qui a été lu', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'site-'));
    const decrit = 'Planar graphs and colouring of maps.';
    writeFileSync(join(dossier, 'essai.json'), JSON.stringify({ universite: 'essai', cours: [cours('ZZ 1', 'One', decrit), cours('ZZ2', 'Two', decrit), cours('ZZ3', 'Three', decrit), cours('OLD4', 'Four', decrit)] }));
    const texte = { ...p, nature: 'description', langue: 'en', texte: 'From the university.' } as const;
    const tous = completerDuSite('essai', [{ ...lu('ZZ1', null, [texte]), credits: 4 }, lu('ZZ2', null), lu('ZZ4', 'OLD4')], dossier);
    expect(tous.map((c) => [c.code, texteDe(c, 'description')])).toEqual([['ZZ1', ['From the university.']], ['ZZ2', [decrit]], ['ZZ4', [decrit]], ['ZZ3', [decrit]]]);
    expect(tous.map((c) => c.credits)).toEqual([4, 3, 3, 3]);
    expect(completerDuSite('absente', [], dossier)).toEqual([]);
  });
});

it('un nom publié en capitales est retiré', () => {
  const c = new Contenus(motifsDesNoms(['NOBODY KNOWN']), 'ja');
  c.texte('description', 'Taught by Nobody Known since 2020.', p);
  expect(c.textes[0]!.texte).toBe('Taught by [nom] since 2020.');
});
