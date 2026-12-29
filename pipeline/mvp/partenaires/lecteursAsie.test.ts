import { deflateRawSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOSSIER_COLLECTE_HOTES, UNIVERSITES_LUES } from '../config.js';
import { lireCollecte } from './coursHotes.js';
import * as l from './lecteursAsie.js';
import { lireFeuille } from './xlsx.js';

const TEXTE = 'Lists, stacks, queues, trees and graphs.';

describe('lecteurs des catalogues d’Asie', () => {
  it('écrit les heures publiées, et rien quand il n’y en a pas', () => {
    expect(l.heuresParSemaine(3, 0, 2)).toBe('3 h de cours et 2 h de laboratoire par semaine');
    expect(l.heuresParSemaine(2, 1, 1.5)).toBe('2 h de cours, 1 h de travaux dirigés et 1,5 h de laboratoire par semaine');
    expect(l.heuresParSemaine(0, 0, 0)).toBeNull();
  });

  it('garde la description la plus longue d’un cours lu deux fois, sans perdre crédits ni heures', () => {
    const c = { code: 'A1', titre: 'A', credits: 3, heures: 'h', niveau: null, description: null, plan: null };
    expect(l.sansDoublons([c, { ...c, credits: null, heures: null, description: TEXTE }])).toEqual([{ ...c, description: TEXTE }]);
  });

  it('NTU (Singapour) : un tableau par cours, seulement les matières visées', () => {
    const cours = (code: string): string =>
      `<TABLE><TR><TD><B><FONT>${code}</FONT></B></TD><TD><B><FONT>DATA STRUCTURES</FONT></B></TD><TD>3.0 AU</TD><TD>CCDS</TD></TR><TR><TD>Prerequisite:</TD></TR><TR><TD WIDTH="650">${TEXTE}</TD></TR></TABLE>`;
    expect(l.lireNtuSg(cours('SC1007') + cours('HW0288'))).toEqual([
      { code: 'SC1007', titre: 'DATA STRUCTURES', credits: 3, heures: null, niveau: 'premier-cycle', description: TEXTE, plan: null },
    ]);
  });

  it('SUTD : sépare la description des sujets ; le cycle des cours 51.xxx n’est pas publié', () => {
    const page = (code: string): string =>
      `<main><section><h1>${code} System Security</h1></section><section><span class="richText"><p>${TEXTE}</p><h4>Topics Covered</h4><ul><li>Hash tables and sorting</li><li>Graphs</li></ul></span></section></main>`;
    expect(l.lireSutd(page('50.004'))).toMatchObject({ code: '50.004', titre: 'System Security', niveau: 'premier-cycle', description: TEXTE, plan: 'Hash tables and sorting; Graphs' });
    expect(l.lireSutd(page('51.502'))?.niveau).toBeNull();
    expect(l.lireSutd('<h1>Page not found</h1>')).toBeNull();
  });

  it('IIT Delhi : crédits, heures et cycle ; les cours 5000 et 6000 sont fermés au bac', () => {
    const cours = (code: string): string => `<h4 class="ct">${code}: Topic</h4><div class="cct">${TEXTE}</div>`;
    expect(l.lireIitDelhi(['COL4010', 'MTL5010', 'COL6010', 'COL7010'].map(cours).join('')).map((c) => [c.niveau, c.fermeAuBac])).toEqual([
      ['premier-cycle', undefined],
      ['cycles-superieurs', true],
      ['cycles-superieurs', true],
      ['cycles-superieurs', undefined],
    ]);
    const html = `<h4 class="ct" id="COL1000">COL1000: Introduction to Programming</h4><div class="csub">4.00 credits (3.0-0.0-2.0)</div><div class="cct">${TEXTE}</div>`;
    expect(l.lireIitDelhi(html)).toEqual([
      { code: 'COL1000', titre: 'Introduction to Programming', credits: 4, heures: '3 h de cours et 2 h de laboratoire par semaine', niveau: 'premier-cycle', description: TEXTE, plan: null },
    ]);
  });

  it('IIT Guwahati : la fiche s’arrête avant la bibliographie, même collée au texte', () => {
    const fiche = (suite: string): string => `<table><tr><td>Course Code: CS1001 Syllabus: ${TEXTE}${suite}</td></tr></table>`;
    expect(l.lireFicheIitGuwahati(fiche('Texts: 1. A. Author, A Book'))).toBe(TEXTE);
    expect(l.lireFicheIitGuwahati(fiche(' References: 1. A. Author, A Book'))).toBe(TEXTE);
    const liste = '<table><tr><td><a href="CS2003">CS2003</a></td><td>Automata Theory</td><td>3</td><td>0</td><td>0</td><td>6</td></tr></table>';
    expect(l.lireListeIitGuwahati(liste)).toEqual([{ code: 'CS2003', titre: 'Automata Theory', credits: 6, heures: '3 h de cours par semaine', niveau: 'premier-cycle', lien: 'CS2003' }]);
  });

  it('IIT Bombay : ne reprend ni les heures, ni la parenthèse qui nomme un enseignant', () => {
    const cours = { crsecode: 'CS213', crsename: 'Data Structures', totcred: 6, lecture: 8, description: `<p>${TEXTE} (Proposed by Prof. Someone)</p>` };
    expect(l.lireIitBombay([cours])).toEqual([{ code: 'CS 213', titre: 'Data Structures', credits: 6, heures: null, niveau: null, description: TEXTE, plan: null }]);
  });

  it('Universiti Malaya : seulement les cours donnés en anglais', () => {
    const fiche = (code: string, langue: string): string[] => ['-'.repeat(40), `${code} DATA`, 'STRUCTURE', '-'.repeat(40), 'Credit: 5', `Medium of Instruction: ${langue}`, 'Learning Outcomes', '1. Explain.', 'Synopsis of Course Content', TEXTE, 'Assessment Methods', 'Final Examination: 50%'];
    expect(l.lireUm([[...fiche('WIA1002', 'English'), ...fiche('WIX9999', 'Malay')]])).toEqual([
      { code: 'WIA1002', titre: 'DATA STRUCTURE', credits: 5, heures: null, niveau: 'premier-cycle', description: TEXTE, plan: null },
    ]);
  });

  it('UTM : retire les préalables et le pied de page, prend les crédits du tableau', () => {
    const pages = [['1 SECJ2013 Data Structure and Algorithm 3 SECJ1023'], ['SECJ2013 - Data Structure and Algorithm', 'Pre-requisite: SECJ1023 Programming Technique II', TEXTE.slice(0, 14), `${TEXTE.slice(14)}Undergraduate Handbook (Curriculum and Syllabus) 2023/202446`, 'GRADUATION CHECKLIST', 'autre chose']];
    expect(l.lireUtm(pages)).toEqual([
      { code: 'SECJ2013', titre: 'Data Structure and Algorithm', credits: 3, heures: null, niveau: 'premier-cycle', description: TEXTE, plan: null },
    ]);
  });

  it('Chulalongkorn : la section ICE seulement, titre sur deux lignes compris', () => {
    const pages = [
      ['Bulletin'],
      ['241', 'COURSES DESCRIPTIONS IN', 'INFORMATION AND COMMUNICATION ENGINEERING', '2190221 Fundamental Data Structure 3(3-0-6)', 'and Algorithm', 'CONDITION: PRER 2190101', TEXTE],
      ['250', 'AEROSPACE ENGINEERING', '2190999 Other 3(3-0-6)', TEXTE],
    ];
    expect(l.lireChula(pages)).toEqual([
      { code: '2190221', titre: 'Fundamental Data Structure and Algorithm', credits: 3, heures: '3 h de cours par semaine', niveau: 'premier-cycle', description: TEXTE, plan: null },
    ]);
    expect(() => l.lireChula([['Bulletin']])).toThrow(/introuvable/);
  });

  it('VinUniversity : trouve les colonnes par leur titre', () => {
    const rangees = [['Fall'], ['No', 'Course Code', 'Course Title', 'Credit', 'Course Description'], ['1', 'COMP1020', 'Data Structures', '4', TEXTE], ['2', 'NURS1010', 'Nursing', '3', TEXTE], ['3', 'ELEC3030', '', '', '']];
    expect(l.lireVinuni(rangees)).toEqual([{ code: 'COMP1020', titre: 'Data Structures', credits: 4, heures: null, niveau: 'premier-cycle', description: TEXTE, plan: null }]);
  });

  it('lit une feuille d’un classeur Excel par son nom, cellules vides comprises', () => {
    const fichiers: [string, string][] = [
      ['xl/workbook.xml', '<workbook xmlns:r="r"><sheets><sheet name="CECS" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'],
      ['xl/sharedStrings.xml', '<sst><si><t>Code</t></si><si><r><t>Data </t></r><r><t>Structures</t></r></si></sst>'],
      ['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c><c r="D1"><v>4</v></c></row></sheetData></worksheet>'],
    ];
    const locaux: Buffer[] = [];
    const centraux: Buffer[] = [];
    let position = 0;
    for (const [nom, xml] of fichiers) {
      const corps = deflateRawSync(Buffer.from(xml));
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(nom.length, 26);
      const central = Buffer.alloc(46);
      central.writeUInt32LE(0x02014b50, 0);
      central.writeUInt16LE(8, 10);
      central.writeUInt32LE(corps.length, 20);
      central.writeUInt16LE(nom.length, 28);
      central.writeUInt32LE(position, 42);
      locaux.push(local, Buffer.from(nom), corps);
      centraux.push(central, Buffer.from(nom));
      position += 30 + nom.length + corps.length;
    }
    const fin = Buffer.alloc(22);
    fin.writeUInt32LE(0x06054b50, 0);
    fin.writeUInt16LE(fichiers.length, 10);
    fin.writeUInt32LE(position, 16);
    const classeur = Buffer.concat([...locaux, ...centraux, fin]);
    expect(lireFeuille(classeur, 'CECS')).toEqual([['Code', '', 'Data Structures', '4']]);
    expect(() => lireFeuille(classeur, 'Autre')).toThrow(/absente/);
  });
});

describe('cours lus en Asie (data/mvp/cours-hotes)', () => {
  it('reprend tous les cours, en anglais, chacun avec l’adresse, la date et l’empreinte de sa copie', () => {
    const nombres = UNIVERSITES_LUES.map((u) => {
      const { cours } = lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`));
      for (const c of cours) {
        expect(c.titre, `${u} ${c.code}`).not.toBe('');
        expect(c.source.url, `${u} ${c.code}`).toMatch(/^https:\/\//);
        if (c.description) expect(c.description, `${u} ${c.code}`).toMatchObject({ langue: 'en', source: { sha256: expect.stringMatching(/^[0-9a-f]{64}$/) } });
      }
      return [u.split('-').at(-1), cours.length, cours.filter((c) => c.description).length, cours.filter((c) => c.heures).length];
    });
    expect(nombres).toEqual([
      ['sg', 227, 227, 0],
      ['sg', 66, 66, 0],
      ['in', 332, 332, 332],
      ['in', 111, 106, 55],
      ['in', 166, 149, 6],
      ['my', 103, 103, 0],
      ['my', 120, 120, 0],
      ['th', 69, 69, 69],
      ['vn', 48, 48, 0],
    ]);
  });

  it('ne contient ni nom d’enseignant ni adresse courriel', () => {
    for (const u of UNIVERSITES_LUES) expect(readFileSync(join(DOSSIER_COLLECTE_HOTES, `${u}.json`), 'utf8'), u).not.toMatch(/@|\bProf\.? [A-Z]/);
  });
});
