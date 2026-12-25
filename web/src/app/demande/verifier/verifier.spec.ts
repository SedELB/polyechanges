import { readFileSync } from 'node:fs';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { dejaVu, estBon, estVerifie } from '../fichiers';
import { type Attendu, controler } from './controler';
import { controlerEcrit } from './ecrits';
import { controlerLangue, exigence, langueCommune, preuveDemandee } from './langue';
import { lignes } from './lecteur';
import type { Controle } from './lu';
import { langueDe, nomme, porteLeNom, reconnaitre } from './nature';
import { controlerPhoto } from './photo';
import { controlerReleve, trimestreDe, trimestres } from './releve';

const etats = (c: Controle[]) => c.map((x) => x.etat);
const textes = (c: Controle[]) => c.map((x) => x.texte).join(' ');

// Des documents inventés, avec tout ce qui pourrait tromper : l'école, une moyenne, des trimestres, des sigles, un score de langue.
const CV_FR = `Camille Tremblay
camille@exemple.ca | 514 555-0199 | github.com/exemple
FORMATION
Baccalauréat en génie logiciel, Polytechnique Montréal
Automne 2024 à hiver 2028, moyenne cumulative : 3,72 / 4
Relevé de notes sur demande. Cours suivis : INF2010, LOG2990, INF3405
EXPÉRIENCE PROFESSIONNELLE
Stagiaire en développement, Été 2026
Conception de 3 applications Web pour le suivi des commandes
PROJETS
LOG2990 Projet de logiciel d'application Web, automne 2025
COMPÉTENCES TECHNIQUES
TypeScript, Python, C++
LANGUES
Français, anglais (TOEFL iBT : 105, total score)`;
const CV_EN = `Camille Tremblay\nMontreal, QC | camille@exemple.ca\nEducation\nBachelor of Software Engineering, Polytechnique Montreal, Fall 2024 - Winter 2028, GPA 3.72\nWork Experience\nSoftware developer intern at a small company in the city, May 2026 to August 2026\nI worked on the design of the web application and the tests for it with a team of four\nSkills\nTypeScript, Python\nAwards\nDean's list 2025`;
const LETTRE = (ecole: string) => `Montréal, le 3 janvier 2027\n\nMadame, Monsieur,\n\nJe suis étudiante en génie logiciel à Polytechnique Montréal et je souhaite faire un trimestre d'échange à ${ecole}. Vos cours en systèmes répartis et en apprentissage automatique complètent bien ceux que j'ai suivis. Mon projet est de travailler dans ce domaine, et la qualité de vos laboratoires m'a convaincue. J'ai une bonne moyenne, je parle anglais et j'apprends le coréen depuis un an. Je serais heureuse de contribuer à la vie de votre campus et de faire connaître mon école.\n\nVeuillez agréer, Madame, Monsieur, mes salutations distinguées.\n\nCamille Tremblay`;
const LETTRE_EN = `Dear Exchange Office of KAIST,\n\nI am a software engineering student at Polytechnique Montreal and I would like to spend the fall semester of 2027 at KAIST. The courses that you offer in distributed systems and in machine learning are a great match for the ones that I have already taken. I hope to work in this field, and the quality of your laboratories is one of the reasons for my choice. I speak English every day and I have been learning Korean for a year. I would be happy to take part in the life of the campus.\n\nSincerely,\nCamille Tremblay`;
const SYLLABUS = `INF3405 Réseaux informatiques\nPolytechnique Montréal, automne 2026, 3 crédits\nObjectifs\nÀ la fin du cours, l'étudiant pourra expliquer les couches d'un réseau.\nÉvaluation\nExamen 40 %, travaux 60 %\nRéférences\nprof@exemple.ca`;
const FACTURE = 'Facture numéro 12 du 3 septembre 2026, payable avant la fin du mois. Total 45,00 $. Merci de votre achat, à bientôt dans notre magasin.';

describe('ce que le document est vraiment', () => {
  const RELEVE = 'BULLETIN CUMULATIF\nTRIMESTRE D’AUTOMNE 2026\nLOG3430 Méthodes de test   3   B   3,00   OB   2,46\nINF3405 Réseaux   3   A   4,00   OB   3,15\nCRÉDITS ACQUIS: 6 SUR 6   MOYENNE: 3,50';
  const TOEFL = 'TOEFL iBT Test Taker Score Report\nTest Date: June 12, 2026\nReading 24\nTotal Score 95 out of 120';

  it('reconnaît chaque pièce, et ne confond pas un CV avec un relevé ou un test', () => {
    expect([CV_FR, CV_EN, LETTRE('KAIST'), LETTRE_EN, RELEVE, TOEFL].map(reconnaitre)).toEqual(['cv', 'cv', 'lettre', 'lettre', 'releve', 'test']);
    expect(reconnaitre('F O R M A T I O N\nBaccalauréat\nE X P É R I E N C E\nStage')).toBe('cv');
    expect([SYLLABUS, FACTURE, '', 'Automne 2026, moyenne 3,5, relevé de notes, Polytechnique'].map(reconnaitre)).toEqual([null, null, null, null]);
    expect(reconnaitre('Registrariat\nCONTRAT D’ÉTUDES HORS QUÉBEC\nÉtablissement d’accueil')).toBe('contrat');
    expect(reconnaitre('PROJET INTÉGRATEUR\nDANS LE CADRE D’UN PROGRAMME D’ÉCHANGES INTERNATIONAUX')).toBe('projet');
  });

  it('refuse le mauvais document dans chaque case, et dit ce que c’est', () => {
    const releve = { trimestre: 'l’automne 2026', matricule: '1234567', nom: '', prenom: '' };
    const langue = { demande: null, jour: '2026-12-24', nom: '', prenom: '' };
    const ecrit = { nom: '', prenom: '', premierChoix: null, langueCours: null };
    for (const cv of [CV_FR, CV_EN]) {
      expect(controlerReleve(cv, releve)).toEqual([{ etat: 'attention', texte: 'C’est un CV, pas un relevé de notes.' }]);
      expect(controlerLangue(cv, langue)).toEqual([{ etat: 'attention', texte: 'C’est un CV, pas une preuve de langue.' }]);
      expect(controlerEcrit('lettre', cv, ecrit)).toEqual([{ etat: 'attention', texte: 'C’est un CV, pas une lettre de motivation.' }]);
    }
    expect(controlerEcrit('cv', RELEVE, ecrit)).toEqual([{ etat: 'attention', texte: 'C’est un relevé de notes, pas un CV.' }]);
    expect(controlerEcrit('cv', LETTRE('KAIST'), ecrit)).toEqual([{ etat: 'attention', texte: 'C’est une lettre, pas un CV.' }]);
    for (const autre of [SYLLABUS, FACTURE])
      for (const c of [controlerReleve(autre, releve), controlerLangue(autre, langue), controlerEcrit('cv', autre, ecrit), controlerEcrit('lettre', autre, ecrit)]) {
        expect(etats(c)).toEqual(['attention']);
        expect(textes(c)).toContain('Je n’y reconnais pas');
      }
  });

  it('reconnaît la langue d’un texte', () => {
    expect([CV_EN, LETTRE('KAIST'), LETTRE_EN].map(langueDe)).toEqual(['en', 'fr', 'en']);
    expect(langueDe('TypeScript, Python, C++')).toBeNull();
    expect(langueCommune([['en'], ['en']])).toBe('en');
    expect([langueCommune([['en'], ['fr']]), langueCommune([['en'], null]), langueCommune([['en', 'fr']]), langueCommune([])]).toEqual([null, null, null, null]);
  });

  it('cherche un nom malgré les accents, l’ordre et les lettres écartées', () => {
    expect(porteLeNom('TREMBLAY-ROY, Zoé', 'Tremblay Roy', 'Zoe')).toBe(true);
    expect(porteLeNom('Z o é  T r e m b l a y', 'Tremblay', 'Zoé')).toBe(true);
    expect(porteLeNom('Alex Roy', 'Tremblay', 'Zoé')).toBe(false);
    expect(porteLeNom('Alex Roy', '', 'Zoé')).toBeNull();
  });
});

describe('CV et lettre', () => {
  const kaist = { id: 'kaist-kr', nom: 'KAIST' };
  const attendu = { nom: 'Tremblay', prenom: 'Camille', premierChoix: kaist, langueCours: 'en' };

  it('vérifie le nom, la langue et l’université nommée', () => {
    expect(controlerEcrit('lettre', LETTRE_EN, attendu)).toEqual([
      { etat: 'ok', texte: 'C’est bien une lettre.' },
      { etat: 'ok', texte: 'Ton nom y est.' },
      { etat: 'ok', texte: 'Elle nomme KAIST.' },
      { etat: 'ok', texte: 'Elle est en anglais, comme tes cours là-bas.' },
    ]);
    expect(controlerEcrit('lettre', LETTRE('Tohoku University'), { ...attendu, nom: 'Roy' })).toEqual([
      { etat: 'ok', texte: 'C’est bien une lettre.' },
      { etat: 'attention', texte: 'Je n’y trouve pas « Camille Roy ».' },
      { etat: 'attention', texte: 'Elle ne nomme pas KAIST, ton 1er choix.' },
      { etat: 'attention', texte: 'Elle est en français, mais tes cours là-bas sont en anglais.' },
    ]);
    expect(etats(controlerEcrit('cv', CV_EN, attendu))).toEqual(['ok', 'ok', 'ok']);
    expect(controlerEcrit('cv', CV_FR, { ...attendu, nom: '', langueCours: null })).toEqual([{ etat: 'ok', texte: 'C’est bien un CV.' }]);
    expect(textes(controlerEcrit('cv', '', attendu))).toContain('Je n’arrive pas à lire');
  });

  it('chaque université se nomme par son nom publié, et jamais par celui d’une autre ville', () => {
    const universites = JSON.parse(readFileSync('public/data/universites.json', 'utf8')) as Universite[];
    expect(universites.filter((u) => !nomme(`Je veux étudier à ${u.nom}.`, u)).map((u) => u.nom)).toEqual([]);
    expect(universites.filter((u) => nomme('Je suis en génie logiciel à Polytechnique Montréal. I am an engineering student in science and technology.', u)).map((u) => u.nom)).toEqual([]);
    expect(nomme('The Korea Advanced Institute of Science and Technology', kaist)).toBe(true);
    expect(nomme('I would love to study at POSTECH', { id: 'postech-kr', nom: 'Pohang University of Science and Technology' })).toBe(true);
    expect(nomme('National Taiwan University', { id: 'snu-kr', nom: 'Seoul National University' })).toBe(false);
  });
});

describe('relevé de notes', () => {
  const attendu = { trimestre: 'l’automne 2026', matricule: '1234567', nom: 'Tremblay', prenom: 'Camille' };
  const RELEVE = 'Relevé de notes, Polytechnique Montréal\nMatricule : 1234567\nHiver 2026\nINF1010 Programmation orientée objet 3 B+\nINF1600 Architecture des micro-ordinateurs 3 A\nAutomne 2026\nINF2010 Structures de données 3 A\nLOG1000 Ingénierie logicielle 3 A*';

  it('lit un trimestre sous toutes ses formes', () => {
    for (const t of ['Automne 2026', 'AUTOMNE  2026', 'A2026', 'A-2026', 'Fall 2026', '2026 Automne', '20263']) expect(trimestres(t).map((x) => x.quand), t).toEqual([20263]);
    expect(trimestres('Été 2026, H2026')).toMatchObject([{ quand: 20262 }, { quand: 20261 }]);
    expect(trimestres('Date : 2026-12-23, INF2026, 1202634')).toEqual([]);
    expect(trimestreDe('l’hiver 2027')).toBe(20271);
  });

  it('accepte le dernier relevé, avec ses notes et le bon matricule', () => {
    expect(controlerReleve(RELEVE, attendu)).toEqual([
      { etat: 'ok', texte: 'Tes notes de l’automne 2026 y sont, pour 2 cours.' },
      { etat: 'ok', texte: 'C’est bien ton matricule.' },
    ]);
    expect(etats(controlerReleve(RELEVE.replace('1234567', '1 234 567'), attendu))).toEqual(['ok', 'ok']);
  });

  it('refuse un vieux relevé et dit où il s’arrête', () => {
    const vieux = RELEVE.slice(0, RELEVE.indexOf('Automne'));
    expect(textes(controlerReleve(vieux, attendu))).toContain('L’automne 2026 n’y est pas : il s’arrête à l’hiver 2026.');
    expect(etats(controlerReleve(vieux, { ...attendu, trimestre: null }))).toEqual(['ok']);
  });

  it('voit qu’il manque les notes du dernier trimestre', () => {
    const sansNotes = RELEVE.replace('données 3 A\n', 'données 3\n').replace('3 A*', '3');
    expect(textes(controlerReleve(sansNotes, attendu))).toContain('mais pas encore tes notes');
  });

  it('refuse le relevé de quelqu’un d’autre, un autre document, une image', () => {
    expect(textes(controlerReleve(RELEVE, { ...attendu, matricule: '7654321' }))).toContain('le matricule 1234567, mais ton contrat dit 7654321');
    expect(textes(controlerReleve(FACTURE, attendu))).toContain('Je n’y reconnais pas le relevé de Poly');
    expect(etats(controlerReleve('', attendu))).toEqual(['attention']);
    // Sans matricule au contrat, le nom sert.
    expect(textes(controlerReleve(`TREMBLAY, Camille\n${RELEVE}`, { ...attendu, matricule: '' }))).toContain('Il est à ton nom.');
    expect(etats(controlerReleve(RELEVE, { ...attendu, matricule: '' }))).toEqual(['ok', 'attention']);
  });

  // La mise en page du bulletin de Poly ; la personne et ses notes sont inventées.
  const entete = (n: number) => `PAGE ${n} DE 2\nTREMBLAY, Camille   POLYTECHNIQUE   1234567\n1 rue Exemple   2004/01/02\nTREC02010400\nBULLETIN CUMULATIF\n`;
  const pied = (date: string) => `\nSOMMAIRE\nMOYENNE CUMULATIVE : 3,28\nCOPIE NON-OFFICIELLE   Date d'émission: ${date}`;
  const HIVER = "TRIMESTRE D'HIVER 2026\nINF3405 Réseaux informatiques   3   B   3,00   OB   3,15\nLOG3000 Processus du génie logiciel   3   A*   4,00   OB   3,37\nCRÉDITS ACQUIS: 6 SUR 6   MOYENNE: 3,50";
  const inscrits = "\n- - - FIN DU RELEVÉ - - -\n***   CHOIX DE COURS   ***\nTRIMESTRE D'AUTOMNE 2026\nLOG3430 Méthodes de test et de validation du logiciel   3   OB\nLOG3005I Communication   0   OB";
  const notees = "\nTRIMESTRE D'AUTOMNE 2026\nLOG3430 Méthodes de test et de validation du logiciel   3   c   2,00   oB   2,46\nLOG3005I Communication   0   P   oB\nCRÉDITS ACQUIS: 3 SUR 3   MOYENNE: 2,00\n- - FIN DU RELEVÉ - -\n*** CHOIX DE COURS ***\nTRIMESTRE D'HIVER 2027\nLOG3210 Éléments de langages   3   OB";
  const bulletin = (p1: string, p2: string, date = '2026/09/03') => `${entete(1)}${p1}${pied(date)}\f${entete(2)}${p2}${pied(date)}`;

  it('lit le bulletin de Poly : un cours sous « Choix de cours » n’a pas encore de note', () => {
    expect(controlerReleve(bulletin(HIVER, inscrits), attendu, true)).toEqual([
      {
        etat: 'attention',
        texte: 'Ce relevé date du 3 septembre 2026 : tes cours de l’automne 2026 y sont, mais pas encore tes notes. Reprends-le dans ton dossier étudiant quand tes notes sont sorties.',
      },
      { etat: 'ok', texte: 'C’est bien ton matricule.' },
    ]);
    expect(controlerReleve(bulletin(HIVER, notees, '2027/01/06'), attendu, true)).toEqual([
      { etat: 'ok', texte: 'Tes notes de l’automne 2026 y sont, pour 2 cours.' },
      { etat: 'ok', texte: 'C’est bien ton matricule.' },
    ]);
  });

  it('nomme le cours qui n’a pas de note ; sur une image, sans bloquer', () => {
    const trou = notees.replace('3   c   2,00   oB   2,46', '3   OB');
    expect(controlerReleve(bulletin(HIVER, trou), attendu)[0]).toEqual({
      etat: 'attention',
      texte: 'Pour l’automne 2026, je ne vois pas de note à côté de LOG3430. Vérifie avant de l’envoyer.',
    });
    expect(controlerReleve(bulletin(HIVER, trou), attendu, true)[0].etat).toBe('info');
    expect(textes(controlerReleve(bulletin(HIVER, trou.replace('LOG3430', 'LOG343')), attendu))).toContain('à côté de 1 cours');
    // Un cours mal lu ne se compte pas : le total des crédits ne tombe plus juste.
    expect(controlerReleve(bulletin(HIVER, notees.replace('LOG3430', '|0G3A30')), attendu, true)[0]).toEqual({ etat: 'ok', texte: 'Tes notes de l’automne 2026 y sont.' });
  });

  it('voit une page qui manque ou qui ne se lit pas, sans inventer la suite', () => {
    const page1 = bulletin(HIVER, inscrits).split('\f')[0];
    expect(controlerReleve(page1, attendu, true).map((c) => c.texte)).toEqual(['Il manque la page 2 : mets tout le relevé dans un seul PDF.', 'C’est bien ton matricule.']);
    expect(controlerReleve(`${page1}\f`, attendu, true)[0].texte).toBe('Je n’arrive pas à lire la page 2. Vérifie que tes notes de l’automne 2026 y sont.');
  });

  it('ne s’affole pas d’un matricule mal lu une fois sur une photo', () => {
    const mal = (p: string) => p.replace('1234567', '1284567');
    const [p1, p2] = bulletin(HIVER, notees).split('\f');
    expect(controlerReleve(`${mal(p1)}\f${p2}`, attendu, true)[1].etat).toBe('ok');
    expect(controlerReleve(`${mal(p1)}\f${p2.replace('1234567', '')}`, attendu, true)[1]).toEqual({ etat: 'info', texte: 'Je lis mal le matricule sur cette image. Vérifie que c’est le tien.' });
    expect(controlerReleve(`${mal(p1)}\f${mal(p2)}`, attendu, true)[1].etat).toBe('attention');
  });

  it('remet un tableau dans l’ordre des lignes imprimées', () => {
    const m = (str: string, x: number, y: number) => ({ str, transform: [1, 0, 0, 1, x, y] });
    expect(lignes([m('A', 300, 500.5), m('INF2010', 50, 500), m('Automne 2026', 50, 520), m(' ', 0, 0)])).toBe('Automne 2026\nINF2010 A');
  });
});

describe('preuve de langue', () => {
  const universites = JSON.parse(readFileSync('public/data/universites.json', 'utf8')) as Universite[];
  const demande = (id: string) => universites.find((u) => u.id === id)!.moveOn.tests!.texte;

  it('trouve la note demandée (TOEFL iBT, IELTS, TOEIC) dans les vrais textes de MoveOn, relus un par un', () => {
    const lues = Object.fromEntries(
      universites.flatMap((u) => {
        const t = u.moveOn.tests?.texte;
        const n = t ? [exigence(t, 'TOEFL iBT'), exigence(t, 'IELTS'), exigence(t, 'TOEIC')] : [];
        return n.some((x) => x !== null && x !== undefined) ? [[u.id, n]] : [];
      }),
    );
    expect(lues).toEqual({
      'centrale-lille-institut-fr': [null, 6.5, null],
      'chalmers-tekniska-hogskola-se': [90, 6.5, null],
      'chulalongkorn-university-th': [79, 6, null],
      'cityu-hk': [79, 6.5, null],
      'doshisha-jp': [79, 6, 750],
      'eurecom-fr': [72, 5.5, 750],
      'ho-chi-minh-city-university-of-technology-vn': [79, 6, null],
      'kaist-kr': [80, 6.5, 720],
      'lut-university-fi': [90, 6.5, null],
      'nagoya-jp': [79, 6, 780],
      'nanyang-technological-university-sg': [90, 6, null],
      'postech-kr': [79, 6, null],
      'royal-melbourne-institute-of-technology-rmit-au': [79, 6, null],
      'sjtu-cn': [null, 6, null],
      'snu-kr': [88, 6, null],
      'telecom-sudparis-fr': [72, 5.5, 750],
      'tohoku-jp': [79, null, null],
      'trinity-college-dublin-ie': [90, 6.5, null],
      'universiti-malaya-um-my': [null, 6, null],
      'university-of-new-mexico-us': [68, 6, null],
      'university-of-technology-sydney-au': [null, 6.5, null],
      'vinuniversity-vn': [79, 6.5, null],
    });
  });

  it('ne demande une preuve pour des cours en français que si l’université y tient, textes relus un par un', () => {
    const francais = [['fr'], ['fr']];
    const demandees = universites.filter((u) => ['FR', 'BE', 'CH', 'LU'].includes(u.pays) && preuveDemandee(francais, u.moveOn.tests?.texte ?? null)).map((u) => u.id);
    expect(demandees).toEqual([
      'agro-paris-tech-institut-des-sciences-et-industries-du-vivant-et-de-l-environnement-fr',
      'ecole-nationale-superieure-de-techniques-avancees-fr',
      'ecole-nationale-superieure-des-arts-et-metiers-ensam-fr',
      'ecole-polytechnique-fr',
      'eurecom-fr',
      'ghent-university-be',
      'grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr',
      'inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr',
      'telecom-paris-fr',
      'telecom-sudparis-fr',
      'universite-catholique-de-louvain-be',
      'universite-de-liege-be',
      'universite-du-luxembourg-lu',
    ]);
  });

  it('en demande une dès qu’un cours n’est pas donné en français : c’est la règle de Poly', () => {
    expect(preuveDemandee([['fr'], ['en']], 'Non')).toBe(true);
    expect(preuveDemandee([['fr'], ['en', 'fr']], null)).toBe(true);
    // Langue non publiée, ou aucun cours retenu : dans le doute, la carte reste.
    expect(preuveDemandee([['fr'], null], null)).toBe(true);
    expect(preuveDemandee([], null)).toBe(true);
    expect(preuveDemandee([['fr']], null)).toBe(false);
  });

  const TOEFL = (note: number, date = 'June 12, 2026') => `TOEFL iBT Test Taker Score Report\nTest Date: ${date}\nReading 24\nTotal Score ${note} out of 120`;

  const attendu = (d: string | null) => ({ demande: d, jour: '2026-12-23', nom: '', prenom: '' });

  it('compare la note à celle de l’université', () => {
    expect(controlerLangue(TOEFL(95), attendu(demande('kaist-kr')))).toEqual([{ etat: 'ok', texte: 'TOEFL iBT : 95. L’université demande 80.' }]);
    expect(controlerLangue(TOEFL(72), attendu(demande('kaist-kr')))).toEqual([{ etat: 'attention', texte: 'TOEFL iBT : 72, mais l’université demande 80.' }]);
    expect(controlerLangue('IELTS Test Report Form, Academic module\nOverall Band Score 7.0  CEFR C1', attendu(demande('kaist-kr')))).toEqual([
      { etat: 'ok', texte: 'IELTS : 7,0. L’université demande 6,5.' },
    ]);
  });

  it('refuse un test de plus de deux ans seulement où l’université le dit', () => {
    expect(textes(controlerLangue(TOEFL(95, 'June 12, 2024'), attendu(demande('kaist-kr'))))).toContain('plus de 2 ans');
    expect(textes(controlerLangue(TOEFL(95, 'June 12, 2024'), attendu(demande('postech-kr'))))).not.toContain('2 ans');
  });

  it('accepte les trois preuves de Poly, et rien d’autre', () => {
    const bulletin = (cours: string) => `BULLETIN CUMULATIF\nTRIMESTRE D’AUTOMNE 2026\n${cours}   3   A   4,00   OB   3,46\nINF3405 Réseaux   3   A   4,00   OB   3,15\nCRÉDITS ACQUIS: 6 SUR 6`;
    expect(textes(controlerLangue(bulletin('ANG2100 Anglais avancé'), attendu(null)))).toContain('Un relevé avec un cours de langue');
    expect(controlerLangue(bulletin('LOG3430 Méthodes de test'), attendu(null))).toEqual([{ etat: 'attention', texte: 'Ce relevé ne montre aucun cours de langue.' }]);
    expect(etats(controlerLangue(LETTRE('KAIST'), attendu(null)))).toEqual(['ok']);
    expect(etats(controlerLangue('', attendu(null)))).toEqual(['attention']);
    expect(textes(controlerLangue('Cambridge English C1 Advanced, statement of results for the candidate', attendu(null)))).toContain('C’est bien une attestation Cambridge');
  });

  it('voit une attestation au nom de quelqu’un d’autre', () => {
    const nom = (n: string) => controlerLangue(`${TOEFL(95)}\nName: ${n}`, { ...attendu(null), nom: 'Tremblay', prenom: 'Camille' });
    expect(etats(nom('Tremblay, Camille'))).toEqual(['ok', 'ok']);
    expect(etats(nom('Roy, Alex'))).toEqual(['ok', 'attention']);
  });
});

describe('photo', () => {
  const photo = (o: Partial<{ largeur: number; hauteur: number; visages: number[] | null }> = {}) =>
    etats(controlerPhoto({ genre: 'photo', largeur: 600, hauteur: 800, visages: [0.5], ...o }));

  it('vérifie le visage, le format et la taille', () => {
    expect(photo()).toEqual(['ok', 'ok']);
    expect(photo({ visages: [] })).toEqual(['attention', 'ok']);
    expect(photo({ visages: [0.5, 0.4] })).toEqual(['attention', 'ok']);
    expect(photo({ visages: [0.1] })).toEqual(['attention', 'ok']);
    expect(photo({ visages: null })).toEqual(['info', 'ok']);
    expect(photo({ largeur: 800 })).toEqual(['ok', 'attention']);
    expect(photo({ largeur: 150, hauteur: 200 })).toEqual(['ok', 'ok', 'attention']);
  });
});

describe('pages à signer', () => {
  const attendu: Attendu = {
    jour: '2026-12-23', releve: null, nom: '', prenom: '', matricule: '', langue: null, langueCours: null, premierChoix: null,
    universite: 'KAIST', sigles: ['CS.30300', 'CS.30800'], empreinte: 'x',
  };
  const guide = (champs: Record<string, boolean> | null, reconnue = true) => controler('guide', { genre: 'signature', reconnue, champs }, attendu);

  it('dit ce qui manque sur la page 2 du guide', () => {
    expect(etats(guide({ signature: true, date: true, moins15: true, plus15: false }))).toEqual(['ok', 'ok', 'ok']);
    expect(textes(guide({ signature: false, date: false, moins15: false, plus15: false }))).toMatch(/manque ta signature.*manque la date.*Coche une/);
    expect(textes(guide({ signature: true, date: true, moins15: true, plus15: true }))).toContain('il n’en faut qu’une');
  });

  it('ne se prononce pas sur une page qu’il ne reconnaît pas ou ne voit pas bien', () => {
    expect(textes(guide(null, false))).toContain('Je n’y reconnais pas la page 2 du guide');
    expect(textes(guide(null))).toContain('trop brouillée');
  });

  it('un contrat signé vaut pour le plan du moment', () => {
    const contrat = (empreinte: string) => etats(controler('contrat', { genre: 'signature', reconnue: true, champs: { signature: true, date: true } }, attendu, empreinte));
    expect(contrat('x')).toEqual(['ok', 'ok']);
    expect(contrat('avant')).toEqual(['attention', 'ok', 'ok']);
  });

  it('cherche les cours du plan sur le contrat signé, malgré un 0 lu O', () => {
    const contrat = (texte: string) =>
      controler('contrat', { genre: 'signature', reconnue: true, champs: { signature: true, date: true }, texte: `${'contrat d’études hors Québec, établissement d’accueil '.repeat(6)}${texte}` }, attendu, 'x').slice(2);
    expect(contrat('CS.30300 Operating Systems\nCS.3O8OO Computer Vision')).toEqual([{ etat: 'ok', texte: 'Tes 2 cours pour KAIST y sont.' }]);
    expect(contrat('CS.30300 Operating Systems')).toEqual([{ etat: 'info', texte: 'Je n’arrive pas à y lire CS.30800.' }]);
    expect(contrat('EECE343 Operating Systems')).toEqual([{ etat: 'attention', texte: 'Je n’y trouve aucun de tes cours pour KAIST. Est-ce le bon contrat ?' }]);
  });

  it('demande aussi la signature du professeur pour le projet intégrateur', () => {
    const projet = (professeur: boolean, dateProfesseur: boolean) => controler('projet', { genre: 'signature', reconnue: true, champs: { signature: true, date: true, professeur, dateProfesseur } }, attendu);
    expect(etats(projet(true, true))).toEqual(['ok', 'ok', 'ok']);
    expect(textes(projet(false, false))).toContain('Il manque la signature du professeur.');
    expect(textes(projet(true, false))).toContain('Il manque la date du professeur.');
  });

  it('ne dit « vérifié » que si quelque chose l’est', () => {
    const joint = (confirme: string | null) => ({ nom: 'x.pdf', taille: 1, contenu: new Blob(), lu: { genre: 'texte' as const, texte: '' }, confirme });
    const [ok, info, alerte]: Controle[] = [{ etat: 'ok', texte: 'a' }, { etat: 'info', texte: 'b' }, { etat: 'attention', texte: 'c' }];
    expect([[ok], [ok, info], [info], [ok, alerte], []].map((c) => estVerifie(joint(null), c))).toEqual([true, true, false, false, false]);
    expect([estBon(joint('b'), [info]), estBon(joint('c'), [ok, alerte]), estBon(joint('b'), [ok, alerte]), estBon(joint(''), [])]).toEqual([true, true, false, false]);
  });

  it('un fichier gardé pour un choix le reste, même si un autre choix alerte autrement', () => {
    const joint = (confirme: string | null) => ({ nom: 'x.pdf', taille: 1, contenu: new Blob(), lu: null, confirme });
    expect([dejaVu(joint('a\nb'), 'a'), dejaVu(joint('a\nb'), 'b\na'), dejaVu(joint('a'), 'a\nb'), dejaVu(joint(null), 'a')]).toEqual([true, true, false, false]);
  });
});
