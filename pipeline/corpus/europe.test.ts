import { describe, expect, it } from 'vitest';
import type { Copie, Copies } from './copies.js';
import { nomsDe, sansPhrases } from './fiche.js';
import { langueEurope, languesDe, languesDuPays, titreEnAnglais } from './langue-europe.js';
import { indexer, retirerConnus } from './noms.js';
import { enTexte, lettresNommees, signesRestes } from './page.js';
import { EUROPE } from './registre-europe.js';
import { chargeCvut, creditsTurin, livresCvut, lireChalmers, lireEpfl, lireLiege, lireLinz, lireLouvain, lireLulea, lireTum, lireVilnius, niveauCvut, nomsLiege, nomsLinz, professeursChalmers } from './universites/fiches-europe.js';
import { lireEurecom, lireGrenoble, lireInsa, professeursEurecom, professeursGrenoble, lireN7, lireEmse, lireSudParis, professeursEmse } from './universites/ecoles-francaises.js';
import { lireIst } from './universites/ist.js';
import { lireBruxelles } from './universites/bruxelles.js';
import { API_EMSE, matieresN7, miseAJour, fichesBologne, fichesEmse, pagesBologne } from './europe-listes.js';
import { semestresBologne } from './universites/bologne.js';
import { lignesEtsii, lignesEtsit, lignesIcai, lignesSeville, rubriquesMalaga } from './universites/espagne.js';
import { ligneEebe, lignesFib, lireEetac, lireFib, offresFib, professeursFib } from './universites/barcelone.js';
import { colonneValence } from './universites/valence.js';
import { ficheGand, ficheNantes, modulesDublin, programmeNantes } from './universites/pdf-europe.js';

/** Des pages inventées, sans réseau ni fichier. */
const copies = (pages: Record<string, string>): Copies => {
  const toutes = (debut: string): Copie[] => Object.entries(pages).filter(([cle]) => cle.startsWith(debut)).map(([cle, t]) => ({ cle, url: cle.replace(/^(?:page|liste)\//, ''), corps: Buffer.from(t), consulteLe: '2026-12-28T00:00:00.000Z' }) as Copie);
  return { toutes, lire: (cle: string) => toutes(cle).find((c) => c.cle === cle) ?? null } as unknown as Copies;
};
const texte = (c: { textes: { nature: string; texte: string }[] } | undefined, nature: string): string | undefined => c?.textes.find((t) => t.nature === nature)?.texte;

describe('langue des textes européens', () => {
  it('reconnaît les petits mots, parmi les langues du pays seulement', () => {
    expect(langueEurope('The student will design and test a system for the course')).toBe('en');
    expect(langueEurope('Le cours présente les bases de la programmation et des algorithmes', 'en', languesDuPays('x-fr'))).toBe('fr');
    expect(langueEurope('Studenten ska kunna beskriva och analysera för att lösa', 'en', languesDuPays('x-se'))).toBe('sv');
    expect(languesDuPays('x-kr')).toEqual(['en']);
  });
  it('lit les langues annoncées', () => {
    expect(languesDe('English, French')).toEqual(['en', 'fr']);
    expect(languesDe(null)).toEqual([]);
  });
  it('distingue un titre anglais d’un titre français, et garde la langue annoncée sans indice', () => {
    expect(titreEnAnglais('Machine learning', false)).toBe(true);
    expect(titreEnAnglais('Traitement du signal', true)).toBe(false);
    expect(titreEnAnglais('Robots', false)).toBe(false);
  });
  it('retire une balise mal fermée, et garde un « < » de mathématiques', () => {
    expect(enTexte('Business </ b> a < b')).toBe('Business a < b');
  });
  it('remet les lettres accentuées écrites par leur nom', () => {
    expect(lettresNommees('&laquo; jouets &raquo; &lt;b&gt; m&sup2; &#8734; &#60;')).toBe('« jouets » &lt;b&gt; m² ∞ &#60;');
    expect(lettresNommees('cr&eacute;dits, Men&uuml;, &#226;&#128;&#162;')).toBe('crédits, Menü, •');
    expect(signesRestes('&lambda;-calcul, &Phi;(x), R&amp;amp;D, environ&shy;nement, 30&thinsp;min, Calculus I&II; S&P; a&b')).toBe('λ-calcul, Φ(x), R&D, environnement, 30 min, Calculus I&II; S&P; a&b');
  });
});

it('retire un nom connu partout dans une longue liste', () => {
  const liste = Array.from({ length: 30 }, (_, i) => `Invente${'abcdefghij'[i % 10]!}${'klm'[Math.floor(i / 10)]!} Personne`.replace(/^i/, 'I'));
  expect(retirerConnus(liste.join(', '), indexer(liste))).toBe(liste.map(() => '[nom]').join(', '));
});

it('retire un nom écrit sans accent ou en majuscules', () => {
  const noms = indexer(['Zdenka Pérotová']);
  expect(retirerConnus('Guests: Zdenka Perotova, and Zdenka PEROTOVA.', noms)).toBe('Guests: [nom], and [nom].');
});

describe('fiches européennes', () => {
  it('Lausanne : crédits, session, langue et rubriques', () => {
    const [c] = lireEpfl(copies({ 'page/https://edu.epfl.ch/x': `<h1>Robot kitchens</h1><p>ZZ-101 / <strong>4 credits</strong></p><p>Language: English</p><div class="course-summary"><h4>Summary</h4><p>Robots that cook in the kitchen.</p><h4>Content</h4><p>Ovens and pans.</p></div><div class="study-plans">2026-2027 Bachelor semester 4<br>Semester: Spring<br>Courses: 2 Hour(s) per week x 14 weeks<br>Exercises: 1 Hour(s) per week x 14 weeks</div>` }));
    expect(c).toMatchObject({ code: 'ZZ-101', titreEn: 'Robot kitchens', credits: 4, langues: ['en'], niveau: 'premier-cycle', heuresCours: 3, offres: [{ session: '2027-1', sections: 1, sectionsEnAnglais: 1 }] });
    expect(texte(c, 'description')).toContain('Ovens and pans.');
  });
  it('Chalmers : l’ouverture aux échanges est celle que la page écrit', () => {
    const page = (oui: string): string => `<h1>Course syllabus for Toy bridges</h1><p>Swedish name: Leksaksbroar</p><p>Code: ZZZ101</p><p>Credits: 7.5 Credits</p><p>Education cycle: First-cycle</p><p>Department: Toys</p><p>Teaching language: English</p><p>Open for exchange students: ${oui}</p><h2>Content</h2><p>Bridges made of paper.</p>`;
    expect(lireChalmers(copies({ 'page/a': page('Yes') }))[0]).toMatchObject({ code: 'ZZZ101', credits: 7.5, ouvertEchange: true, niveau: 'premier-cycle' });
    expect(lireChalmers(copies({ 'page/a': page('No') }))[0]?.ouvertEchange).toBe(false);
  });
  it('Prague : la charge et le cycle se lisent dans la liste', () => {
    expect(chargeCvut('2P+1C+1L')).toEqual({ heuresCours: 3, heuresLabo: 1 });
    expect(chargeCvut('14KP+6KC')).toEqual({ heuresCours: null, heuresLabo: null });
    expect([niveauCvut('B0B36DBS'), niveauCvut('BE4M36SAN'), niveauCvut('BIE-PA1.21'), niveauCvut('NIE-MLP'), niveauCvut('101XTPK')]).toEqual(['premier-cycle', 'cycles-superieurs', 'premier-cycle', 'cycles-superieurs', 'mixte']);
  });
  it('Prague : une liste de livres montrée telle qu’elle est rangée redevient lisible', () => {
    expect(livresCvut('&lt;literatura&gt;\n<kniha>\n<id_lit>1</id_lit>\n<autor>Exemple, A.</autor>\n<nazev>Graphs</nazev>\n<rok>2015</rok>\n<ISBN>1</ISBN>\n</kniha>\n</literatura>')).toBe('- Exemple, A., Graphs, 2015');
  });
  it('Liège : le total d’heures reste un total, et le français est gardé', () => {
    const [c] = lireLiege(copies({ 'page/a': '<p>2026-2027 / ZZZZ0001-1</p><p>Toy physics</p><p>Duration</p><p>30h Th</p><p>Number of credits</p><p>Bachelor in toys 5 crédits</p><p>Lecturer</p><p>X</p><p>Language(s) of instruction</p><p>French language</p><p>Organisation and examination</p><p>Teaching in the first semester</p><p>Learning unit contents</p><p>Falling toys and rolling toys.</p>' }));
    expect(c).toMatchObject({ code: 'ZZZZ0001-1', credits: 5, langues: ['fr'], niveau: 'premier-cycle', heuresCours: null });
    expect(texte(c, 'notes')).toBe('Duration: 30h Th');
  });
  it('Louvain : fermé dans un seul programme suffit pour fermer le cours', () => {
    const lien = (ouvert: string): string => `<a href="en-cours-2026-lzzz1001">x</a><img title="${ouvert} to incoming exchange students">`;
    const fiche = '<p>Toy networks</p><p>lzzz1001  2026-2027  Louvain-la-Neuve</p><p>5.00 credits</p><p>30.0 h + 15.0 h</p><p>Q1</p><p>Language</p><p>English</p><p>Content</p><p>Networks of toys and the wires between them.</p><p>Faculty or entity</p><p>TOYS</p><p>Title of the programme</p><p>Sigle</p><p>Credits</p><p>Prerequisites</p><p>Learning outcomes</p><p>Master [120] in Toys</p><p>TOYS2M</p><p>5</p>';
    const lire = (listes: Record<string, string>) => lireLouvain(copies({ 'page/a': fiche, ...listes }))[0];
    expect(lire({ 'liste/a': lien('Open') })).toMatchObject({ code: 'LZZZ1001', ouvertEchange: true, credits: 5, niveau: 'cycles-superieurs', titreEn: 'Toy networks' });
    expect(lire({ 'liste/a': lien('Open'), 'liste/b': lien('Not open') })?.ouvertEchange).toBe(false);
    expect(lire({})).not.toHaveProperty('ouvertEchange');
  });
  it('Luleå : le plan donne la matière, le département, les préalables et les remarques', () => {
    const etat = (o: object): string => `registerInitialState('a',${JSON.stringify(o)});`;
    const page = `<h1>Compilers</h1><script>${etat({ type: 'course', id: 'D9999E', level: 'First cycle', credits: '7,5 credits' })}${etat({ opportunityItems: { a: [{ language: 'English', semester: 'Autumn 2026', period: 'Period 1' }] } })}</script>`;
    const plan = { data: { subject: 'Computer Science', courseProvider: 'Department of Computers', requirements: 'Basic programming.', courseContent: { content: '<p>Parsing and code generation.</p>' }, remarks: { content: null }, revision: 'Personne Inventée 2025' } };
    const [c] = lireLulea(copies({ 'page/https://exemple/d9999e': page, 'plan/D9999E': JSON.stringify(plan) }));
    expect(c).toMatchObject({ code: 'D9999E', credits: 7.5, departement: 'Computer Science', faculte: 'Department of Computers', langues: ['en'], offres: [{ session: '2026-3', sectionsEnAnglais: 1 }] });
    expect([texte(c, 'description'), texte(c, 'prealables'), texte(c, 'notes')]).toEqual(['Parsing and code generation.', 'Basic programming.', undefined]);
    expect(JSON.stringify(c)).not.toContain('Inventée');
  });
  it('Munich : la version anglaise d’abord, le nom du professeur hors du département', () => {
    const [c] = lireTum(copies({ 'page/a': JSON.stringify({ module_code: 'ZZ1', module_title: 'Spielzeug', module_title_en: 'Toys', module_credits: '6', module_levels: [{ title: 'Master' }], language_tags: ['de'], module_cycle: null, org: { org_name_en: 'Chair of Toys (Prof. Exemple)' }, module_content: '<p>Die Räder und das Holz</p>', module_content_en: '<p>The wheels and the wood</p>' }) }));
    expect(c).toMatchObject({ code: 'ZZ1', departement: 'Chair of Toys', credits: 6, langues: ['de'], niveau: 'cycles-superieurs' });
    expect(texte(c, 'description')).toBe('The wheels and the wood');
  });
  it('Vilnius : un cours des deux saisons n’est gardé qu’une fois', () => {
    const page = '<table><tr><td>Department of Toys</td><td>TOYSB24001</td><td>Toy cars</td><td>Bachelor Degree Studies</td><td>6</td><td>Annotation of Course<br>The wheels of toy cars.</td></tr></table>';
    const lus = lireVilnius(copies({ 'page/https://x/courses-taught-in-english-autumn-semester/a': page, 'page/https://x/courses-taught-in-english-spring-semester/a': page }));
    expect(lus).toHaveLength(1);
    expect(lus[0]).toMatchObject({ departement: 'Department of Toys', credits: 6, ouvertEchange: true });
    expect(lus[0]!.offres.map((o) => o.session).sort()).toEqual(['2026-3', '2027-1']);
  });
  it('Lisbonne : l’interface ne dit pas la langue, et la base ne l’invente pas', () => {
    const [c] = lireIst(copies({ programmes: '[{"id":"1","typeName":"Bologna Master Degree"}]', 'programme/1': '[{"id":"7","acronym":"Toy","name":"Toys","credits":"6.0","academicTerm":"1º Semestre 2026/2027"}]', 'cours/7': '{"competences":[{"program":"Rodas e madeira"}]}' }));
    expect(c).toMatchObject({ code: 'Toy', credits: 6, niveau: 'cycles-superieurs', offres: [{ session: '2026-3', sections: 1, sectionsEnAnglais: null }] });
    expect(c!.langues ?? null).toBeNull();
  });
  it('Turin : les crédits de chaque secteur s’additionnent, même égaux', () => {
    const page = (cfu: string): string => `<table><thead><tr><th>SSD</th> <th>CFU</th> <th>Area</th></tr><thead><tbody> <td>A-1<br />A-1</td> <td>${cfu}</td> <td>B</td></tr></tbody></table>`;
    expect([page('6<br />6'), page('2<br />4'), page('7,5'), '<p>CFU</p>'].map(creditsTurin)).toEqual([12, 6, 7.5, null]);
    // Deux modules : le total répété, ou la part de chacun, selon les heures.
    const modules = (cfu: string, heures: number): string => `<p>Teaching</p><p>Hours</p><p>Lezioni</p><p>${heures}</p><p>Tutoraggio</p><p>90</p><p>Lecturers</p>${page(cfu)}`.repeat(2);
    expect([modules('12', 60), modules('5', 50), page('4') + page('6')].map(creditsTurin)).toEqual([12, 10, 10]);
  });
  it('Linz : « 1,5 ECTS » garde sa demie', () => {
    const [c] = lireLinz(copies({ 'page/https://exemple/1': "<p>Positionsanzeige</p><p>Toys</p><p>Inhalt [ ZZTOYS1 ] VL Toy Topics</p><p>1,5 ECTS B2 - Bachelor's programme 2. year Toys 0,5 hpw Exemple</p>" }));
    expect(c).toMatchObject({ code: 'ZZTOYS1', titreEn: 'Toy Topics', credits: 1.5, heuresCours: 0.5, niveau: 'premier-cycle' });
  });
  it('Dublin : crédits avant ou après la session, et rien pour une ligne sans crédits', () => {
    expect(modulesDublin('Junior Fresh (1st Year) ZZU11E01 Toy Cars I 5 Semester 1 81 19 Senior Fresh (2nd Year) ZZU11002 Toy History This module is long.')).toEqual([{ code: 'ZZU11E01', titre: 'Toy Cars I', credits: 5, sessions: ['2026-3'] }]);
    expect(modulesDublin('ZZU1100Y Toy Language 1 Full Year 10 0 100 Senior Fresh (2nd Year) ZZU22001 Toy Boats (10 ECT) Full Year 10 0 100 Junior Fresh (1st Year) ZZU12050 Toys, 1800-1921 Semester 1 5')).toEqual([
      { code: 'ZZU1100Y', titre: 'Toy Language 1', credits: 10, sessions: ['2026-3', '2027-1'] },
      { code: 'ZZU22001', titre: 'Toy Boats', credits: 10, sessions: ['2026-3', '2027-1'] },
      { code: 'ZZU12050', titre: 'Toys, 1800-1921', credits: 5, sessions: ['2026-3'] },
    ]);
    expect(modulesDublin('ZZU34503 Toy Models 5 Smester 1 100 0')).toEqual([{ code: 'ZZU34503', titre: 'Toy Models', credits: 5, sessions: ['2026-3'] }]);
  });
  it('Bruxelles : la langue et le semestre viennent du programme de 2026-2027', () => {
    const cours = (annee: number, code: string, langue: string): string => `<div class="prg-coursMnemonique">${code}</div> <div class="prg-coursLangue" id="langa${annee}b1c1"> <span>${langue}</span> </div> <span class="prg-coursQuadrimestreCarte">second term</span>`;
    const page = '<h1>Toy databases</h1><h3>Course teacher(s)</h3> Ada EXEMPLE (Coordinator) </div><h3>ECTS credits</h3><p>5</p><h3>Language(s) of instruction</h3><p>english</p><h2 class="paragraphe__titre--1">Course content</h2><div>Tables of toys and the queries on them.</div><div id="redacteur-date-impression">';
    const lus = lireBruxelles(copies({ 'liste/x?anet%3DMA-TOYS%26': JSON.stringify({ html: cours(2026, 'TOYS-H101', 'en') + cours(2025, 'TOYS-H102', 'fr') }), 'page/https://x/toys-h101': page, 'page/https://x/toys-h102': page }));
    expect(lus.map((c) => c.code)).toEqual(['TOYS-H101']);
    expect(lus[0]).toMatchObject({ departement: 'TOYS', credits: 5, langues: ['en'], niveau: 'cycles-superieurs', offres: [{ session: '2027-1', sectionsEnAnglais: 1 }] });
    expect(texte(lus[0], 'description')).toBe('Tables of toys and the queries on them.');
    expect(JSON.stringify(lus)).not.toContain('EXEMPLE');
  });
  it('Gand : la fiche garde la langue, la session et ses rubriques, sans le nom du professeur', () => {
    const fiche = ['Toy Networks (Z000001)', 'Course', 'Course offerings in academic year 2026-2027', 'A (semester 2) English Gent', 'Lecturers in academic year 2026-2027', 'Exemple, Ada ZZ01 lecturer-in-charge', 'Offered in the following programmes in 2026-2027 crdts offering', 'Master of Science in Toys 6 A', 'Credits 6.0', 'Teaching languages', 'English', 'Keywords', 'Toys', 'Contents', 'Networks of toys and their wires.', 'Study material', 'None'];
    const c = ficheGand(fiche, { url: 'u', consulteLe: '2026-12-28T00:00:00.000Z' });
    expect(c).toMatchObject({ code: 'Z000001', titreEn: 'Toy Networks', departement: 'Master of Science in Toys', credits: 6, langues: ['en'], niveau: 'cycles-superieurs', offres: [{ session: '2027-1' }] });
    expect(JSON.stringify(c)).not.toContain('Exemple');
    expect(ficheGand(fiche.map((l) => (l.startsWith('Master of') ? 'null' : l)), { url: 'u', consulteLe: '2026-12-28T00:00:00.000Z' })!.departement).toBeNull();
  });
});

it('chaque université européenne inscrite dit ce qui a été lu', () => {
  for (const [id, u] of Object.entries(EUROPE)) expect(u.couverture.length, id).toBeGreaterThan(40);
  expect(Object.keys(EUROPE).length).toBeGreaterThan(55);
});

describe('les noms à masquer', () => {
  it('retire le titre, jamais le début d’un nom', () => {
    expect(nomsDe('doc. Dr. Petr Dréxemple, Ph.D. ; Ada Ingénia')).toEqual(['Petr Dréxemple', 'Ada Ingénia']);
  });
  it('ne prend pas une phrase ni une matière pour une personne', () => {
    expect(sansPhrases(['Examen final', 'En Physique', 'Elements of physics', 'Ada de la Fiction', 'An Van exemple', 'Jean MODÈLE'])).toEqual(['Ada de la Fiction', 'An Van exemple', 'Jean MODÈLE']);
  });
  it('laisse une fonction ou un département écrit à la place d’un nom', () => {
    const noms = indexer(['指導教員', '醫學系', 'Academic Supervisor', '見本一郎', 'Ada Exemple']);
    expect(retirerConnus('Consult your Academic Supervisor (指導教員) or Ada Exemple. 見本一郎先生、醫學系', noms)).toBe('Consult your Academic Supervisor (指導教員) or [nom]. [nom]先生、醫學系');
  });
  it('à Liège, garde les personnes et pas les matières devant elles', () => {
    const page = '<h3 id="rubm_ens">Lecturer</h3><p>Clinical and Forensic Autopsies, Documentary Research : <a href="https://annuaire.uliege.be/U1">Ada&nbsp;<span>Exemple</span></a>, Jean&nbsp;Modèle<br>Research Plan : <br></p></section>';
    expect(new Set(nomsLiege(page))).toEqual(new Set(['Ada Exemple', 'Jean Modèle']));
  });
  it('à Linz, lit la case de la personne, sans son titre ni la matière', () => {
    expect(nomsLinz('<td>Computer Science</td><td> Univ.-Prof. Mag. Ada Maria Exemple </td><td>2 hpw</td>')).toEqual(['Ada Maria Exemple', 'Maria Exemple', 'Ada Exemple']);
    expect(nomsLinz('<td>Social Science</td><td>N.N.</td><td>1,5 hpw</td>')).toEqual([]);
  });
  it('à Chalmers, ne prend pas le département d’une personne', () => {
    const html = '<h3>Examiner</h3><div data-variant="person"><h3 class="x">Ada Exemple</h3><ul><li>Full Professor, Computer Science, Data Science</li></ul></div>';
    const copie = { url: 'https://example.org/', consulteLe: '2026-01-01', corps: Buffer.from(html) } as unknown as Copie;
    expect(professeursChalmers({ toutes: () => [copie] } as unknown as Copies)).toEqual(['Ada Exemple']);
  });
});

describe('les écoles françaises lues par leurs pages de programme', () => {
  const grenoble = (code: string, emploi: number, semestre: number, drapeau = 'uk'): string => `<body class="cours"><h1>Example modeling - ${code}</h1>
    <h3>Number of hours</h3><ul id="volume_horaire"><li><span class="fiche-definition__label">Lectures</span> 30.0</li></ul><div id="credits_ects">ECTS 3.0</div>
    <div class="hsep"><h2>Goal(s)</h2><p>The student will design and test a small system for the course</p></div><div class="hsep"><h2>Responsible(s)</h2><p>Ada EXEMPLE</p></div>
    <div class="hsep"><h2>Content(s)</h2><p>Curves and surfaces of the world, and how to store them</p></div>
    <div class="hsep"><h2>Calendar</h2><p>The course exists in the following branches:<ul><li>Curriculum - Example Systems - Semester ${semestre}</li></ul>see the course schedule for ${emploi}-${emploi + 1}</p></div>
    <div class="hsep"><h2>Additional Information</h2><p>Course ID : <strong>${code}</strong><br>Course language(s): <img src="/images/drapeaux/${drapeau === 'uk' ? 'en' : 'fr'}.png"></p></div></body>`;
  it('à Grenoble, lit le cycle dans le code, la session dans le semestre, et laisse les vieilles fiches', () => {
    const c = copies({ 'page/https://example.org/a': grenoble('5MMEX1', 2026, 9), 'page/https://example.org/b': grenoble('3MMEX2', 2025, 6), 'page/https://example.org/c': grenoble('4MMEX3', 2021, 7) });
    const [a, b, ...autres] = lireGrenoble('x-fr')(c);
    expect(autres).toEqual([]);
    expect(a).toMatchObject({ code: '5MMEX1', titreEn: 'Example modeling', credits: 3, niveau: 'cycles-superieurs', departement: 'Example Systems', offres: [{ session: '2026-3' }] });
    expect(b).toMatchObject({ code: '3MMEX2', niveau: 'premier-cycle', offres: [{ session: '2026-1' }] });
    expect(texte(a, 'description')).toBe('Curves and surfaces of the world, and how to store them');
    expect(professeursGrenoble(c)).toContain('Ada EXEMPLE');
    expect(lireGrenoble('x-fr', { creditsPublies: false })(c)[0]?.credits).toBeNull();
    expect(lireGrenoble('x-fr', { anneeMin: 2021 })(c).map((x) => x.code)).toContain('4MMEX3');
  });
  it('à Toulouse, ne garde que les cours cités par un programme, une fois chacun', () => {
    const page = (titre: string): string => `<h1>${titre}</h1><h3>Description</h3><p>Les bases de la programmation et des algorithmes</p><h3>Objectifs</h3><p>Écrire un programme</p><h3>Évaluation</h3><p>L’évaluation des acquis d’apprentissage est réalisée en continu tout le long du semestre.</p><h3>En bref</h3><p>Crédits ECTS : 5.0</p><p>Nombre d’heures : 61.0</p>`;
    const base = 'https://www.example.org';
    const c = copies({
      [`liste/${base}/formation/ingenieur-specialite-genie-civil-par-apprentissage/`]: '<a href="/unite_denseignement/algo-1/">A</a><a href="/unite_denseignement/algo-1-2/">A</a>',
      [`page/${base}/unite_denseignement/algo-1/`]: page('Algorithmique 1'), [`page/${base}/unite_denseignement/algo-1-2/`]: page('Algorithmique 1'), [`page/${base}/unite_denseignement/ancien/`]: page('Ancien cours'),
    });
    const lus = lireInsa(c);
    expect(lus).toHaveLength(1);
    expect(lus[0]).toMatchObject({ code: 'algo-1', titreOriginal: 'Algorithmique 1', departement: 'Génie civil (apprentissage)', credits: 5, niveau: 'cycles-superieurs', langues: ['fr'] });
    expect(texte(lus[0], 'notes')).toBe('Volume horaire : 61 heures');
    expect(texte(lus[0], 'evaluation')).toBeUndefined();
  });
  it('à EURECOM, dit ouvert ce que cite le cursus des étudiants en échange, avec ses crédits', () => {
    const champ = (nom: string, t: string): string => `<div class="field field--name-field-${nom} field--type-x"><div class="field--item">${t}</div></div>`;
    const page = (code: string): string => `<h1 class="page-header">Example systems</h1>${champ('code', code)}${champ('auteur-eurecom', 'EXEMPLE Ada')}${champ('abstract', '<p>Abstract</p><p>The course shows how a system is built and tested for the student</p>')}<footer></footer>`;
    const c = copies({
      'liste/https://example.org/cursus-6-12-month': '<table><tr><td><a href="/en/course/exsys-2025fall">ExSys</a></td><td>Example systems</td><td>2.50</td></tr></table>',
      'page/https://example.org/en/course/exsys-2025fall': page('ExSys'), 'page/https://example.org/en/course/other-2026spring': page('Other'),
    });
    const [autre, ouvert] = lireEurecom(c);
    expect(ouvert).toMatchObject({ code: 'ExSys', credits: 2.5, ouvertEchange: true, offres: [{ session: '2025-3' }] });
    expect(autre).toMatchObject({ code: 'Other', credits: null, offres: [{ session: '2026-1' }] });
    expect(autre?.ouvertEchange).toBeUndefined();
    expect(texte(ouvert, 'description')).toBe('The course shows how a system is built and tested for the student');
    expect(professeursEurecom(c)).toEqual(['Ada EXEMPLE', 'Ada EXEMPLE']);
  });
});

describe('les syllabus en PDF de Centrale Nantes', () => {
  const fiche = (nom: string): Pick<Copie, 'cle' | 'consulteLe'> => ({ cle: `page/https://example.org/${nom}`, consulteLe: '2026-01-01' });
  it('lit une option, dont les rubriques sont dans l’ordre', () => {
    const lignes = ['Example systems [EXSYS]', 'LEAD PROFESSOR(S): Ada EXEMPLE', 'Year 2 / Year 3 - Autumn Semester - Course Unit73 / 93', 'ENGINEERING - OD EXEMPLE', 'Requirements', 'Matrix calculation.', 'Objectives', 'To show how a system is built.', 'Course contents',
      'Graph theory and codes.', '8ENGINEERING PROGRAMME - OD EXEMPLE - 10/12/2026', 'Skills assessed through this course', 'No skill observed', 'Assessment', 'Individual assessment: (coefficient 1.0)EVI 1', 'French 3 22 hrs 8 hrs 0 hrs 0 hrs 2 hrs', 'LANGUAGE OF', 'INSTRUCTION ECTS CREDITS LECTURES TUTORIALS LAB PROJECT EXAM'];
    const c = ficheNantes(lignes, 'Computer Science for Examples 2026-2027', fiche('syllabus-od-exemple-en'))!;
    expect(c).toMatchObject({ code: 'EXSYS', titreEn: 'Example systems', departement: 'Computer Science for Examples', credits: 3, langues: ['fr'], niveau: 'cycles-superieurs', ouvertEchange: true, offres: [{ session: '2026-3', sectionsEnAnglais: 0 }] });
    expect([texte(c, 'prealables'), texte(c, 'objectifs'), texte(c, 'description')]).toEqual(['Matrix calculation.', 'To show how a system is built.', 'Graph theory and codes.']);
    expect(texte(c, 'notes')).toBe('Volume horaire : 22 h de cours, 8 h de travaux dirigés, 2 h d’examen');
    expect(JSON.stringify(c)).not.toContain('EXEMPLE,');
  });
  it('lit le bac, dont le texte vient avant le nom des rubriques et le titre', () => {
    const lignes = ['After this lecture, students should be able to program a controller.', 'Basic structures', 'Further reading: a handbook of control', 'Requirements', 'Objectives', 'Course contents', 'LEAD PROFESSOR(S): Ada EXEMPLE', 'Example Automation [BSC_EX]', '2025/2026 - Year 2 - Spring Semester - UE31', 'BACHELOR OF SCIENCE IN ENGINEERING', 'A book of controllers, 2nd edition', 'Course material', 'English - 10 hrs 8 hrs 4 hrs 0 hrs null hrs'];
    const c = ficheNantes(lignes, 'Bachelor of Science in Engineering 2025-2026', fiche('syllabus-bsc2-2025-26'))!;
    expect(c).toMatchObject({ code: 'BSC_EX', titreEn: 'Example Automation', credits: null, langues: ['en'], niveau: 'premier-cycle', ouvertEchange: true, offres: [{ session: '2026-1', sectionsEnAnglais: 1 }] });
    expect(texte(c, 'description')).toBe('After this lecture, students should be able to program a controller.\nBasic structures');
    expect(texte(c, 'notes')).toBe('Volume horaire : 10 h de cours, 8 h de travaux dirigés, 4 h de laboratoire');
    expect(c.manuels.length + c.textes.filter((t) => t.nature === 'manuels').length).toBeGreaterThan(0);
    expect(ficheNantes(lignes, '', fiche('syllabus-bsc1-2025-26-en'))?.ouvertEchange).toBeUndefined();
  });
  it('trouve le nom du programme sur la page de titre', () => {
    expect(programmeNantes(['ENGINEERING PROGRAMME', '2026-2027', 'Ada EXEMPLE', 'OD EX', 'Specialisation option', 'Computer Science for', 'Examples'], '')).toBe('Computer Science for Examples 2026-2027');
    expect(programmeNantes(['MASTER OF SCIENCE,', 'CONTROL AND EXAMPLES', 'YEAR 1', '2026-2027'], '')).toBe('Control and examples 2026-2027');
  });
});

describe('les listes suivies', () => {
  it('lit la date au pied d’un programme, dans les deux langues', () => {
    expect(miseAJour('<p>Update - <b>15/07/2026</b></p>')).toBe(2026);
    expect(miseAJour('Mise à jour - 03/01/2015')).toBe(2015);
    expect(miseAJour('<p>rien</p>')).toBeNull();
  });
  it('à l’ENSEEIHT, une seule page par matière, même sous plusieurs parcours', () => {
    const page = 'https://example.org/en/diplome-M34HIZJJ.html';
    const html = ['s7-M8FQ4WAJ/circuits-N7EE06/pll-N7EE06B.html', 's8-M8FP0UH7/circuits-N7EE06/pll-N7EE06B.html', 's7-M8FQ4WAJ/circuits-N7EE06.html'].map((l) => `<a href="/en/diplome-M34HIZJJ/${l}">x</a>`).join('') + '<a href="/en/autre-M99HIZJJ.html">x</a>';
    expect(matieresN7(html, page)).toEqual(['https://example.org/en/diplome-M34HIZJJ/s7-M8FQ4WAJ/circuits-N7EE06/pll-N7EE06B.html', 'https://example.org/en/diplome-M34HIZJJ/s7-M8FQ4WAJ/circuits-N7EE06.html']);
  });
});

describe('la liste de Valence', () => {
  const mot = (t: string, x: number, y: number) => ({ t, x, y, l: 50, h: 11 });
  it('range chaque cours sous son école et son diplôme, avec les titres sur deux lignes', () => {
    const mots = [
      mot('SCHOOL OF EXAMPLES', 106, 300), mot('AND TESTS (EX)', 106, 280), mot("Bachelor's Degree in", 102, 260), mot('Examples', 102, 245), mot('CODE', 119, 230), mot('COURSES', 248, 230), mot('CRED', 523, 230), mot('SEMESTER', 590, 230),
      mot('10001', 119, 210), mot('Control of examples with', 248, 210.4), mot('4,5', 531, 210), mot('A', 615, 210), mot('a second line', 248, 200),
      mot('10002/10003', 119, 185), mot('Examples II', 248, 185), mot('6', 535, 185), mot('All year', 600, 185),
      mot('-', 130, 170), mot('No code here', 248, 170), mot('6', 535, 170), mot('B', 615, 170),
    ];
    const commun = { diplome: "Bachelor's Degree in Examples", ecole: 'SCHOOL OF EXAMPLES AND TESTS (EX)' };
    expect(colonneValence(mots)).toEqual([
      { code: '10001', titre: 'Control of examples with a second line', credits: 4.5, semestre: 'A', ...commun },
      { code: '10002', titre: 'Examples II', credits: 6, semestre: 'All year', ...commun },
    ]);
  });
});

describe('le catalogue d’échange de Barcelone', () => {
  const ligne = (nom: string, sigle: string, semestre: string, langue: string, restriction = ''): string =>
    `<tr class="Q1  "><td><a href="https://example.org/syllabus/${sigle}">${nom}</a></td><td>${sigle}</td><td>2703120</td><td class="number">6.0</td><td>90</td><td></td><td></td><td>${semestre}</td><td>${langue}</td><td>${restriction}</td></tr>`;
  const catalogue = `<tbody class="pla1"><tr><th colspan=7><h2>Bachelor&#x27;s Degree in Bioinformatics</h2></th></tr>${ligne('Examples in Biology', 'EX-BBI', 'Q2', 'English', 'Only for some students')}</tbody>
    <tbody class="pla2"><tr><th colspan=7><h2>Master&#x27;s Degree in Examples</h2></th></tr>${ligne('Web Examples', 'WEX', 'Q1, Q2', 'Q1: Catalan, English / Q2: Catalan')}</tbody>`;
  const fiche = `<h1>Web Examples</h1><ul><li><a href="#t">Teachers</a></li></ul><div>Credits</div><div>6</div><div>Department</div><div>EXE</div><div>The course builds small web examples from scratch.</div><h2>Teachers</h2><h3>Person in charge</h3><ul><li>Ada Exemple ( <a>ada@example.org</a> )</li></ul>
    <h2>Weekly hours</h2><h5>Theory</h5><div>2</div><h5>Laboratory</h5><div>1.5</div><h2>Objectives</h2><ol><li>Build a page<br>Related competences: CT1 ,</li></ol><h2>Contents</h2><ol><li><h3>Pages</h3><p>Links and forms</p></li></ol><h2>Activities</h2><p>x</p>`;
  const c = copies({ 'document/echange.html': catalogue, 'page/https://example.org/syllabus/WEX': fiche });
  it('lit la langue de chaque semestre', () => {
    expect(lignesFib(catalogue).map((l) => l.code)).toEqual(['EX-BBI', 'WEX']);
    expect(offresFib({ semestres: 'Q1, Q2', langues: 'Q1: Catalan, English / Q2: Catalan' })).toEqual([{ session: '2026-3', sections: 1, sectionsEnAnglais: 1 }, { session: '2027-1', sections: 1, sectionsEnAnglais: 0 }]);
  });
  it('joint la fiche au catalogue, sans les noms', () => {
    const [bio, web] = lireFib(c);
    expect(bio).toMatchObject({ code: 'EX-BBI', ouvertEchange: false });
    expect(web).toMatchObject({ code: 'WEX', titreEn: 'Web Examples', departement: "Master's Degree in Examples", credits: 6, niveau: 'cycles-superieurs', langues: ['en', 'ca'], ouvertEchange: true });
    expect([texte(web, 'description'), texte(web, 'notes')]).toEqual(['The course builds small web examples from scratch.', 'Par semaine : 2 h de théorie, 1,5 h de laboratoire']);
    expect(texte(web, 'horaire')).toContain('Links and forms');
    expect(texte(web, 'objectifs')).not.toContain('Related');
    expect(professeursFib(c)).toContain('Ada Exemple');
    expect(JSON.stringify(web)).not.toContain('Ada');
  });
});

describe('les unités de l’ENSEEIHT', () => {
  const page = (titre: string, corps: string): string => `<header><h1>${titre}</h1><footer><a>Download</a></footer></header><div class="ametys-main-content course">${corps}</div><footer>x</footer>`;
  const c = copies({
    'page/https://example.org/informatique-et-telecommunications/reseaux-N7EN03.html': page('Example networks', '<h2>ECTS</h2><p>5 credits</p><h2>Semester</h2><p>Automne</p><h2>List of courses</h2><ul><li>Routing examples</li></ul>'),
    'page/https://example.org/informatique-et-telecommunications/reseaux-N7EN03/routage-N7EN03A.html': page('Routing examples', '<h2>Semester</h2><p>Automne</p><h2>Description</h2><p>How packets find their way.</p><a>Read more</a>'),
    'page/https://example.org/informatique-et-telecommunications/s7-M8FQ73FU.html': page('Semestre 7 - Examples', '<h2>ECTS</h2><p>30 credits</p>'),
  });
  it('donne à l’unité les matières pour plan, et laisse les regroupements', () => {
    const cours = lireN7(c);
    expect(cours.map((x) => x.code)).toEqual(['N7EN03', 'N7EN03A']);
    expect(cours[0]).toMatchObject({ credits: 5, langues: ['fr'], ouvertEchange: true, departement: 'Informatique et télécommunications', offres: [{ session: '2026-3' }] });
    expect(texte(cours[0], 'horaire')).toBe('Routing examples\nHow packets find their way.');
    expect(cours[1]).toMatchObject({ credits: null, ouvertEchange: false });
    expect(texte(cours[1], 'description')).toBe('How packets find their way.');
  });
});

describe('les listes des autres écoles de Barcelone', () => {
  it('EEBE : code, sigle, titre, cycle et remarque sur une ligne', () => {
    expect(ligneEebe('820073 EXA EXAMPLE COMMUNICATION BACHELOR ENGLISH GUIDE Only for students with B1 level.')).toEqual({ code: '820073', titre: 'EXAMPLE COMMUNICATION', master: false, note: 'Only for students with B1 level.' });
    expect(ligneEebe('295103 295II013 SIMULATION & EXAMPLES (Limited places) MASTER ENGLISH_GUIDE')).toEqual({ code: '295103', titre: 'SIMULATION & EXAMPLES', master: true, note: 'Limited places' });
    expect(ligneEebe('CODE ACRONYM SUBJECT NAME LEVEL STUDY GUIDE')).toBeNull();
  });
  it('EETAC : le semestre des groupes en anglais, et le master réservé', () => {
    const table = (diplome: string, ligne: string): string => `<table><thead><tr><th colspan="3">${diplome}</th></tr></thead><tbody>${ligne}</tbody></table>`;
    const c = copies({
      'document/anglais.html': table('BSc EXAMPLES', '<tr><td>1B</td><td><strong><a>FLUID EXAMPLES</a></strong><br />300211 - MF - Exemples - 7,5 ECTS</td><td><strong>Fall and Spring</strong> (all groups)</td></tr>') +
        table("MASTER'S DEGREE IN EXAMPLES (MAST) (available only for some students)", '<tr><td>1A</td><td>SPACE EXAMPLES<br />19900 - AS - Seminars</td><td>Fall (all groups)</td></tr>'),
    });
    expect(lireEetac(c)).toMatchObject([
      { code: '300211', titreEn: 'FLUID EXAMPLES', departement: 'BSc EXAMPLES', credits: 7.5, niveau: 'premier-cycle', ouvertEchange: true, offres: [{ session: '2026-3' }, { session: '2027-1' }] },
      { code: '19900', titreEn: 'SPACE EXAMPLES', credits: null, niveau: 'cycles-superieurs', ouvertEchange: false, offres: [{ session: '2026-3' }] },
    ]);
  });
});

describe('les écoles espagnoles', () => {
  it('Comillas : la langue, les semestres et la remarque de chaque cours', () => {
    const ligne = (code: string, titre: string, langue: string, semestre: string, note = ''): string =>
      `<tr><td class="col-code" data-label="x">${code}</td><td class="col-subject"><a href="https://exemple.org/?a=${code}&amp;c=2027">${titre}</a></td><td class="col-type"><span>Master</span></td><td class="col-ects">4.5</td><td class="col-semester">${semestre}</td><td class="col-language"><span>${langue}</span></td><td class="col-note">${note}</td></tr>`;
    const html = `<table>${ligne('EXE-1', 'Exemples', 'English', 'Fall', '<button data-comentario="Permission needed.">!</button>')}${ligne('EXE-2', 'Ejemplos', 'Spanish', 'Full year')}</table>`;
    expect(lignesIcai(html)).toMatchObject([
      { code: 'EXE-1', titre: 'Exemples', credits: 4.5, master: true, langues: ['en'], note: 'Permission needed.', offres: [{ session: '2026-3', sectionsEnAnglais: 1 }] },
      { code: 'EXE-2', langues: ['es'], note: null, offres: [{ session: '2026-3', sectionsEnAnglais: 0 }, { session: '2027-1', sectionsEnAnglais: 0 }] },
    ]);
  });
  it('ETSIT : le code perd son étoile, et le guide devient une adresse complète', () => {
    const html = '<table><tr><td></td><td>93000960*</td><td>2º</td><td>EXAMPLES OF THINGS</td><td>EXA</td><td>3,0</td><td><a href="/fileadmin/exemple.pdf">x</a></td></tr></table>';
    expect(lignesEtsit(html, 'Master')).toEqual([{ code: '93000960', titre: 'EXAMPLES OF THINGS', credits: 3, diplome: 'Master', semestre: 2, guide: 'https://www.etsit.upm.es/fileadmin/exemple.pdf' }]);
  });
  it('ETSII : le diplôme et le semestre viennent des titres au-dessus, et les commentaires ne comptent pas', () => {
    const a = (texte: string, u = texte.slice(0, 8)): string => `<a href="https://exemple.org/comun_gauss/${u}.pdf">${texte}</a>`;
    const html = `<h2>Master in Examples</h2><h6>1<sup></sup>st Semester</h6><h6>1st Semester</h6>${a('53000001 – M5 Example Systems')}<!--${a('53000009 Hidden')}--><p>2nd&nbsp;Semester</p>${a('53000002 Biology and')}${a('Examples', '53000002')}`;
    expect(lignesEtsii(html)).toMatchObject([
      { code: '53000001', titre: 'Example Systems', diplome: 'Master in Examples', semestre: 1 },
      { code: '53000002', titre: 'Biology and Examples', semestre: 2 },
    ]);
  });
});

describe('Bologne', () => {
  it('le semestre vient des dates du cours', () => {
    expect(semestresBologne(['from Sep 14, 2026 to Dec 18, 2026'])).toEqual(['2026-3']);
    expect(semestresBologne(['from Oct 1, 2026 to Jan 20, 2027'])).toEqual(['2026-3']);
    expect(semestresBologne(['from Feb 22, 2027 to Jun 4, 2027'])).toEqual(['2027-1']);
    expect(semestresBologne(['from Sep 21, 2026 to May 28, 2027'])).toEqual(['2026-3', '2027-1']);
    expect(semestresBologne(['Course Timetable'])).toEqual([]);
  });
  it('la recherche rend toutes ses pages, et une fiche par code', () => {
    expect(pagesBologne(4)('<div class="result">Results 205</div>', '')).toHaveLength(3);
    const lien = (n: number, code: string): string => `<span class="teachingname"><a href="https://exemple.org/course-unit/2026/${n}">${code} - Exemple</a></span>`;
    expect(fichesBologne(lien(1, '00001') + lien(2, '00001') + lien(3, 'B0002'), '')).toEqual(['https://exemple.org/course-unit/2026/1', 'https://exemple.org/course-unit/2026/3']);
  });
});

describe('Málaga', () => {
  it('la description vient des objectifs, et les thèmes deviennent le plan', () => {
    const lu = rubriquesMalaga({ description: 'Lectures and practical work.', plan: 'This course develops the fundamentals of examples in depth.\nContents:\n1. First example.\n2. Second example.' });
    expect([...lu]).toEqual([['description', 'This course develops the fundamentals of examples in depth.'], ['notes', 'Lectures and practical work.'], ['horaire', '1. First example.\n2. Second example.']]);
    expect([...rubriquesMalaga({ description: 'The course explains examples.', plan: null })]).toEqual([['description', 'The course explains examples.']]);
  });
});

describe('Séville', () => {
  it('chaque tableau de la liste a ses propres colonnes', () => {
    const liste = [
      'Bachelor\'s degree in Examples', 'Code Name in Spanish Name in English', '1000001 Ejemplos Examples', '2', 'Jefatura de Estudios', '1000002 Más ejemplos', 'More examples',
      'Master’s degree in Models', 'Code Name in Spanish Name in English Semester', '50000001 Modelos de', 'ejemplo', 'Example models', '1', '50000002 Emprendimiento entrepreneurship 2', 'All subjects have 5 ECTS except Entrepreneurship (3 ECTS)',
      'Master’s Degree Ejemplo', 'Code Name In English ECTS Semester', '50000003 Digital Examples 4,5 1', 'C1: October 9th',
    ];
    expect(lignesSeville(liste).map(({ code, titre, credits, session }) => [code, titre, credits, session])).toEqual([
      ['1000001', null, null, null], ['1000002', null, null, null], ['50000001', null, 5, '2026-3'], ['50000002', null, 3, '2027-1'], ['50000003', 'Digital Examples', 4.5, '2026-3'],
    ]);
  });
});

describe('Télécom SudParis et Mines Saint-Étienne', () => {
  it('SudParis : tous les cours du tableau, langues et projets compris', () => {
    const html = '<p>Language of instruction: English</p><table><tr><td>EXA 7001</td><td>Example systems</td><td>4</td></tr><tr><td>HUM7002</td><td>Example project</td><td>2.5</td></tr></table>';
    const cours = lireSudParis(copies({ 'document/x': html }));
    expect(cours.map((c) => [c.code, c.titreEn, c.credits, c.langues])).toEqual([['EXA 7001', 'Example systems', 4, ['en']], ['HUM7002', 'Example project', 2.5, ['en']]]);
  });
  const menu = JSON.stringify({
    1: { type: 'gp', code: 'G', nom: 'Examples S5', cycle: 'ISMIN', parent: null, enfants: [] }, 2: { type: 'up', code: 'EXA.S5', nom: 'First example', cycle: 'ISMIN', parent: 1 },
    3: { type: 'up', code: null, nom: 'Second example', cycle: 'ISMIN', parent: null }, autres: [],
  });
  it('Saint-Étienne : le menu suffit quand la fiche manque', () => {
    expect(fichesEmse(menu)).toEqual([`${API_EMSE}/modules/2?lang=en`, `${API_EMSE}/modules/3?lang=en`]);
    const fiche = JSON.stringify({ data: { nom: 'First example', code: 'EXA.S5', nb_heures: 12, credits: null, parent_id: 1, langue_ens: [{ value: 'en' }], description: '<p>The course presents the examples.</p>', objectifs: null, programme: null, responsables: [{ displayName: 'EXEMPLE Ada' }] } });
    const c = copies({ 'liste/menu': menu, [`page/${API_EMSE}/modules/2?lang=en`]: fiche });
    expect(lireEmse(c).map((x) => [x.code, x.titreEn, x.departement, x.niveau, x.langues])).toEqual([
      ['EXA.S5', 'First example', 'Examples S5', 'premier-cycle', ['en']], ['ISMIN-3', 'Second example', null, 'cycles-superieurs', ['fr']],
    ]);
    expect(professeursEmse(c)).toEqual(['EXEMPLE Ada', 'Ada EXEMPLE']);
  });
});
