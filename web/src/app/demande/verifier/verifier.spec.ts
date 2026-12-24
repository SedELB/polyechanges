import { readFileSync } from 'node:fs';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { type Attendu, controler } from './controler';
import { controlerLangue, exigence, preuveDemandee } from './langue';
import { lignes } from './lecteur';
import type { Controle } from './lu';
import { controlerPhoto } from './photo';
import { controlerReleve, trimestreDe, trimestres } from './releve';

const etats = (c: Controle[]) => c.map((x) => x.etat);
const textes = (c: Controle[]) => c.map((x) => x.texte).join(' ');

describe('relevé de notes', () => {
  const attendu = { trimestre: 'l’automne 2026', matricule: '1234567' };
  const RELEVE = 'Relevé de notes\nMatricule : 1234567\nHiver 2026\nINF1010 Programmation orientée objet 3 B+\nAutomne 2026\nINF2010 Structures de données 3 A\nLOG1000 Ingénierie logicielle 3 A*';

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
    const sansNotes = RELEVE.replace('3 A\n', '3\n').replace('3 A*', '3');
    expect(textes(controlerReleve(sansNotes, attendu))).toContain('mais pas encore tes notes');
  });

  it('refuse le relevé de quelqu’un d’autre, un autre document, une image', () => {
    expect(textes(controlerReleve(RELEVE, { ...attendu, matricule: '7654321' }))).toContain('le matricule 1234567, mais ton contrat dit 7654321');
    expect(textes(controlerReleve('Facture numéro 12, payable avant la fin du mois, merci de votre achat.', attendu))).toContain('ne ressemble pas à un relevé');
    expect(etats(controlerReleve('', attendu))).toEqual(['attention']);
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

  it('compare la note à celle de l’université', () => {
    expect(controlerLangue(TOEFL(95), demande('kaist-kr'), '2026-12-23')).toEqual([{ etat: 'ok', texte: 'TOEFL iBT : 95. L’université demande 80.' }]);
    expect(controlerLangue(TOEFL(72), demande('kaist-kr'), '2026-12-23')).toEqual([{ etat: 'attention', texte: 'TOEFL iBT : 72, mais l’université demande 80.' }]);
    expect(controlerLangue('IELTS Test Report Form, Academic module\nOverall Band Score 7.0  CEFR C1', demande('kaist-kr'), '2026-12-23')).toEqual([
      { etat: 'ok', texte: 'IELTS : 7,0. L’université demande 6,5.' },
    ]);
  });

  it('refuse un test de plus de deux ans seulement où l’université le dit', () => {
    expect(textes(controlerLangue(TOEFL(95, 'June 12, 2024'), demande('kaist-kr'), '2026-12-23'))).toContain('plus de 2 ans');
    expect(textes(controlerLangue(TOEFL(95, 'June 12, 2024'), demande('postech-kr'), '2026-12-23'))).not.toContain('2 ans');
  });

  it('dit ce qu’il ne peut pas vérifier, sans bloquer', () => {
    expect(etats(controlerLangue('', null, '2026-12-23'))).toEqual(['info']);
    expect(etats(controlerLangue('Relevé du cours d’anglais ANG201 suivi à l’Université, note finale B+', null, '2026-12-23'))).toEqual(['info']);
    expect(etats(controlerLangue('Cambridge English C1 Advanced, statement of results for the candidate', null, '2026-12-23'))).toEqual(['info']);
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
  const attendu: Attendu = { jour: '2026-12-23', releve: null, matricule: '', langue: null, empreinte: 'x' };
  const guide = (champs: Record<string, boolean> | null, reconnue = true) => controler('guide', { genre: 'signature', reconnue, champs }, attendu);

  it('dit ce qui manque sur la page 2 du guide', () => {
    expect(etats(guide({ signature: true, date: true, moins15: true, plus15: false }))).toEqual(['ok', 'ok', 'ok']);
    expect(textes(guide({ signature: false, date: false, moins15: false, plus15: false }))).toMatch(/Signature.*vide.*Date.*vide.*Coche une/);
    expect(textes(guide({ signature: true, date: true, moins15: true, plus15: true }))).toContain('il n’en faut qu’une');
  });

  it('ne se prononce pas sur une page qu’il ne reconnaît pas ou ne voit pas bien', () => {
    expect(textes(guide(null, false))).toContain('Je ne reconnais pas la page 2 du guide');
    expect(textes(guide(null))).toContain('trop brouillée');
  });

  it('un contrat signé vaut pour le plan du moment', () => {
    const contrat = (empreinte: string) => etats(controler('contrat', { genre: 'signature', reconnue: true, champs: { signature: true, date: true } }, attendu, empreinte));
    expect(contrat('x')).toEqual(['ok', 'ok']);
    expect(contrat('avant')).toEqual(['attention', 'ok', 'ok']);
  });
});
