import { describe, expect, it } from 'vitest';
import { fixtureData } from '../../test/fixtures';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { PAIRS_CSV_HEADER, exportNotice, formatCsvNumber, pairsCsv, toCsv } from './csv';
import { pairRows, type PairRow } from './pairs';

const BOM = String.fromCharCode(0xfeff);
const FULLWIDTH_EQUALS = String.fromCharCode(0xff1d);

/** Texte sans le BOM, après avoir vérifié qu'il est en tête. */
function body(csv: string): string {
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  return csv.slice(1);
}

/** Lecture RFC 4180 stricte (lignes terminées par CRLF), pour relire ce que `toCsv` écrit. */
function readCsv(text: string, separator = ';'): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let i = 0;
  const endField = () => {
    record.push(field);
    field = '';
  };
  while (i < text.length) {
    const c = text[i]!;
    if (c === '"' && field === '') {
      i += 1;
      for (;;) {
        if (i >= text.length) throw new Error('guillemet non fermé');
        if (text[i] === '"' && text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else if (text[i] === '"') {
          i += 1;
          break;
        } else {
          field += text[i];
          i += 1;
        }
      }
      if (i < text.length && text[i] !== separator && text[i] !== '\r') throw new Error('texte après un guillemet fermant');
    } else if (c === '"') {
      throw new Error('guillemet dans un champ sans guillemets');
    } else if (c === separator) {
      endField();
      i += 1;
    } else if (c === '\r' && text[i + 1] === '\n') {
      endField();
      records.push(record);
      record = [];
      i += 2;
    } else if (c === '\r' || c === '\n') {
      throw new Error('fin de ligne seule hors guillemets');
    } else {
      field += c;
      i += 1;
    }
  }
  if (field !== '' || record.length > 0) {
    endField();
    records.push(record);
  }
  return records;
}

describe('formatCsvNumber', () => {
  it('virgule décimale, au millième au plus', () => {
    expect([3, 1.5, 0.4285714, -2.25, 1 / 3, 0.667 * 100, 1234.5, -0.0001].map(formatCsvNumber)).toEqual([
      '3',
      '1,5',
      '0,429',
      '-2,25',
      '0,333',
      '66,7',
      '1234,5',
      '0',
    ]);
  });

  it('NaN et infini donnent un champ vide', () => {
    expect([NaN, Infinity, -Infinity].map(formatCsvNumber)).toEqual(['', '', '']);
  });
});

describe('toCsv', () => {
  it('BOM en tête, chaque ligne terminée par CRLF, nombres à virgule', () => {
    expect(toCsv(['a', 'b'], [['x', 1], ['y', 2.5]])).toBe(`${BOM}a;b\r\nx;1\r\ny;2,5\r\n`);
  });

  it('met entre guillemets les champs qui contiennent le séparateur, un guillemet, CR ou LF', () => {
    const csv = toCsv(
      ['v', 'w'],
      [
        ['a;b', 'dit "oui"'],
        ['ligne\nsuivante', 'retour\rchariot'],
        ['simple, virgule', 'sans rien'],
      ],
    );
    expect(body(csv)).toBe('v;w\r\n"a;b";"dit ""oui"""\r\n"ligne\nsuivante";"retour\rchariot"\r\nsimple, virgule;sans rien\r\n');
  });

  it('suit un autre séparateur, nombres compris', () => {
    expect(body(toCsv(['v', 'n'], [['a,b', 1.5], ['a;b', 2]], { separator: ',' }))).toBe('v,n\r\n"a,b","1,5"\r\na;b,2\r\n');
    expect(body(toCsv(['v', 'n'], [['a\tb', 'c']], { separator: '\t' }))).toBe('v\tn\r\n"a\tb"\tc\r\n');
  });

  it('null donne un champ vide ; un seul champ vide est mis entre guillemets', () => {
    expect(body(toCsv(['a', 'b', 'c'], [[null, 'x', null]]))).toBe('a;b;c\r\n;x;\r\n');
    expect(body(toCsv(['a'], [[null], [''], ['x']]))).toBe('a\r\n""\r\n""\r\nx\r\n');
  });

  it('avertissement seul sur la première ligne', () => {
    expect(body(toCsv(['a', 'b'], [['x', 'y']], { notice: 'Attention' }))).toBe('Attention\r\na;b\r\nx;y\r\n');
    expect(body(toCsv(['a', 'b'], [], { notice: 'a; b' }))).toBe('"a; b"\r\na;b\r\n');
    expect(body(toCsv(['a'], [], { notice: '' }))).toBe('a\r\n');
  });

  it('en-têtes seuls sans ligne, en-têtes mis entre guillemets au besoin', () => {
    expect(body(toCsv(['Titre; long', 'b'], []))).toBe('"Titre; long";b\r\n');
  });

  it('refuse un séparateur inutilisable', () => {
    for (const separator of ['', ';;', '"', '\n', '\r']) {
      expect(() => toCsv(['a'], [], { separator })).toThrow(/Séparateur CSV invalide/);
    }
  });

  it('refuse une ligne qui n’a pas autant de champs que les en-têtes', () => {
    expect(() => toCsv(['a', 'b'], [['x', 'y'], ['z']])).toThrow(/Ligne 2 du CSV : 1 champs pour 2 colonnes/);
  });

  it('neutralise à la demande les textes lus comme des formules', () => {
    const values = ['=1+1', '+33 1 23', '-x', '@SUM(A1)', `${FULLWIDTH_EQUALS}1`, '\tx', 'ok', 'a=b'];
    const rows = values.map((v) => [v]);
    expect(body(toCsv(['v'], rows, { escapeFormulas: true }))).toBe(
      `v\r\n'=1+1\r\n'+33 1 23\r\n'-x\r\n'@SUM(A1)\r\n'${FULLWIDTH_EQUALS}1\r\n'\tx\r\nok\r\na=b\r\n`,
    );
    expect(body(toCsv(['v'], [['\rx']], { escapeFormulas: true }))).toBe(`v\r\n"'\rx"\r\n`);
    expect(body(toCsv(['n'], [[-3]], { escapeFormulas: true }))).toBe('n\r\n-3\r\n');
    expect(body(toCsv(['v'], rows))).toBe(`v\r\n${values.join('\r\n')}\r\n`);
  });

  it('se relit tel quel', () => {
    const header = ['Texte', 'Nombre', 'Autre'];
    const tricky = ['simple', 'a;b', 'dit "oui"', 'deux\r\nlignes', 'fin"', '"début', ';', '"', ' espaces ', '', 'ligne\n', 'é ü ’ 기계'];
    const rows = tricky.map((t, i) => [t, i + 0.5, null]);
    expect(readCsv(body(toCsv(header, rows)))).toEqual([header, ...tricky.map((t, i) => [t, formatCsvNumber(i + 0.5), ''])]);
  });
});

describe('pairsCsv', () => {
  const rows = pairRows(fixtureData);
  const records = readCsv(body(pairsCsv(rows, fixtureData.meta)));
  const fieldsOf = (code: string) => {
    const record = records.find((r) => r[5] === code)!;
    return Object.fromEntries(PAIRS_CSV_HEADER.map((h, i) => [h, record[i]]));
  };

  it('écrit l’avertissement, les en-têtes et une ligne par paire', () => {
    const nycu = pairRows(fixtureData, { universityIds: ['nycu-tw'] });
    expect(pairsCsv(nycu, fixtureData.meta)).toBe(
      BOM +
        'Projet étudiant non officiel · critère v0 · niveaux non vérifiés par un humain\r\n' +
        'Cours Poly;Titre Poly;Crédits Poly;Université;Pays;Cours d’accueil;Titre d’accueil;Crédits d’accueil;Cycle;' +
        'Trimestres;Niveau;Contenu couvert (%);Charge;Texte comparé;Notions trouvées;Source;Collecté le\r\n' +
        'INF3710;Fichiers et bases de données;3;National Yang Ming Chiao Tung University;Taïwan;DB101;Database Management;' +
        '6;1er cycle;automne;élevée;75;conforme;description et plan de cours;3 sur 4;https://www.nycu.example/catalog/DB101;' +
        '20 novembre 2026\r\n',
    );
  });

  it('garde l’ordre des lignes reçues et le nombre de colonnes', () => {
    expect(records).toHaveLength(rows.length + 2);
    expect(records[0]).toEqual([exportNotice(fixtureData.meta)]);
    expect(records[1]).toEqual(PAIRS_CSV_HEADER);
    expect(records.slice(2).map((r) => r[5])).toEqual(rows.map((r) => r.hostCode));
    expect(records.slice(2).every((r) => r.length === PAIRS_CSV_HEADER.length)).toBe(true);
  });

  it('écrit les valeurs en français', () => {
    expect(fieldsOf('CSIE3030')).toMatchObject({
      'Crédits d’accueil': '',
      Cycle: '1er cycle',
      Trimestres: 'non publié',
      Niveau: 'faible',
      'Contenu couvert (%)': '66,7',
      Charge: 'inconnue',
      'Texte comparé': 'description',
      'Notions trouvées': '2 sur 3',
    });
    expect(fieldsOf('CSIE3020')).toMatchObject({ Cycle: 'Cycles supérieurs', Niveau: 'moyenne', Charge: 'conforme' });
    expect(fieldsOf('CSIE3050')).toMatchObject({ Charge: 'trop légère', 'Contenu couvert (%)': '50' });
    expect(fieldsOf('CSIE3040')).toMatchObject({ Trimestres: 'printemps', Niveau: 'moyenne' });
    expect(fieldsOf('CSIE3010')).toMatchObject({ 'Crédits Poly': '3', 'Crédits d’accueil': '3', 'Contenu couvert (%)': '100' });
    const both: PairRow = { ...rows[0]!, hostTerms: ['spring', 'fall'], workload: 'trop_lourde', textUsed: 'titre' };
    const [, , fields] = readCsv(body(pairsCsv([both], fixtureData.meta)));
    expect([fields![9], fields![12], fields![13]]).toEqual(['automne, printemps', 'trop lourde', 'titre seulement']);
  });

  it('neutralise un texte de catalogue qui commence comme une formule', () => {
    const hostile: PairRow = { ...rows[0]!, hostCode: '-1', hostTitle: '=HYPERLINK("http://exemple.test")' };
    const csv = pairsCsv([hostile], fixtureData.meta);
    expect(csv).toContain(`;'-1;"'=HYPERLINK(""http://exemple.test"")";`);
    const [, , fields] = readCsv(body(csv));
    expect([fields![5], fields![6]]).toEqual(["'-1", `'=HYPERLINK("http://exemple.test")`]);
  });

  it('n’emploie aucun mot interdit', () => {
    const container = document.createElement('div');
    container.textContent = pairsCsv(rows, fixtureData.meta);
    expect(() => expectNoForbiddenWords(container)).not.toThrow();
  });

  it('avertissement : projet non officiel, critère, niveaux non vérifiés', () => {
    expect(exportNotice({ ...fixtureData.meta, criterionVersion: 'v1' })).toBe(
      'Projet étudiant non officiel · critère v1 · niveaux non vérifiés par un humain',
    );
  });
});
