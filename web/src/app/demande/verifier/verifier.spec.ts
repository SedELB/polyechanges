import { readFileSync } from 'node:fs';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { type Attendu, controler } from './controler';
import { controlerLangue, exigence } from './langue';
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
      { etat: 'ok', texte: 'Tes notes de l’automne 2026 y sont.' },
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
    expect(textes(controlerReleve(sansNotes, attendu))).toContain('mais sans notes');
  });

  it('refuse le relevé de quelqu’un d’autre, un autre document, une image', () => {
    expect(textes(controlerReleve(RELEVE, { ...attendu, matricule: '7654321' }))).toContain('Le matricule n’est pas celui de ton contrat.');
    expect(textes(controlerReleve('Facture numéro 12, payable avant la fin du mois, merci de votre achat.', attendu))).toContain('ne ressemble pas à un relevé');
    expect(etats(controlerReleve('', attendu))).toEqual(['attention']);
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
