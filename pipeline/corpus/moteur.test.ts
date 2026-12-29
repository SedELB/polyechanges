import { describe, expect, it } from 'vitest';
import nagoya, { RESERVE, reunirNupace } from '../offre/universites/nagoya-jp.js';
import ntuSg from '../offre/universites/nanyang-technological-university-sg.js';
import nycu from '../offre/universites/nycu-tw.js';
import tokyo, { reunirListes } from '../offre/universites/sciencetokyo-jp.js';
import { type CoursDuCorpus, lireCorpus } from '../offre/corpus.js';
import { complet, Contenus, type Socle } from './assembler.js';
import { ajouterUniversite, creerBase, finir } from './construire.js';
import { coursNouveaux } from './moteur.js';
import { coursNupace } from './universites/nagoya.js';

const p = { session: '2026-3', source: 'https://exemple.test/plan', consulteLe: '2026-12-25T00:00:00.000Z' };
const LONG = 'Processes, threads, scheduling, virtual memory, file systems and protection, with programming assignments in C.';
const socle = (code: string, autres: Partial<Socle> = {}): Socle => ({
  universite: 'nycu-tw', cle: code, code, codeAncien: null, titreOriginal: '作業系統', titreEn: 'Operating Systems', faculte: null, departement: 'Computer Science', departementOriginal: null, niveau: 'premier-cycle', type: 'Elective',
  credits: 3, heuresCours: 3, heuresLabo: null, offres: [{ session: '2026-3', sections: 2, sectionsEnAnglais: 1 }], source: p.source, consulteLe: p.consulteLe, planEnFichier: false, ...autres,
});
const cours = (s: Socle, texte = LONG, semaines = ['Processes', 'Threads', 'Memory']) => {
  const c = new Contenus([]);
  c.texte('description', texte, p);
  semaines.forEach((t, i) => c.semaine(i + 1, t, p));
  return complet(s, c);
};
const base = (id: Parameters<typeof ajouterUniversite>[1], ...liste: ReturnType<typeof cours>[]) => {
  const db = creerBase(':memory:');
  ajouterUniversite(db, id, liste);
  finir(db);
  return db;
};

describe('du corpus au moteur', () => {
  it('donne un cours dans le format des collectes du site', () => {
    const [c] = coursNouveaux(base('nycu-tw', cours(socle('CS1'))), 'nycu-tw');
    expect(c).toMatchObject({ code: 'CS1', titre: 'Operating Systems', credits: 3, niveau: 'premier-cycle', langues: ['en'], source: { url: p.source } });
    expect(c!.description).toMatchObject({ texte: LONG, plan: '1. Processes\n2. Threads\n3. Memory', langue: 'en' });
  });
  it('laisse de côté ce que le moteur ne peut pas lire, et ce que le site a déjà', () => {
    const db = base(
      'nycu-tw',
      cours(socle('CS1')),
      cours(socle('CS2', { niveau: 'cycles-superieurs' })),
      cours(socle('CS3', { offres: [{ session: '2026-3', sections: 1, sectionsEnAnglais: 0 }] })),
      cours(socle('CS4'), 'Too short.'),
      cours(socle('CS5'), '本課程介紹作業系統的基本概念，包括行程、執行緒、排程、記憶體管理、檔案系統與保護機制，並以程式作業加深理解。本課程介紹作業系統的基本概念，包括行程與執行緒。'),
    );
    expect(coursNouveaux(db, 'nycu-tw').map((c) => c.code)).toEqual(['CS1']);
    expect(coursNouveaux(db, 'nycu-tw', ['cs-1'])).toEqual([]);
  });
  it('prend un cours dont la langue n’est pas dite seulement là où tout se donne en anglais', () => {
    const sansSession = { offres: [], titreOriginal: null };
    expect(coursNouveaux(base('singapore-university-of-technology-and-design-sg', cours(socle('50.1', { ...sansSession, universite: 'singapore-university-of-technology-and-design-sg' }))), 'singapore-university-of-technology-and-design-sg')).toHaveLength(1);
    expect(coursNouveaux(base('nycu-tw', cours(socle('CS1', sansSession))), 'nycu-tw')).toEqual([]);
  });
  it('Europe : prend aussi le français et la maîtrise, mais pas un cours fermé aux échanges', () => {
    const id = 'universite-catholique-de-louvain-be' as 'nycu-tw';
    const un = (code: string, autres: Partial<Socle>) => cours(socle(code, { universite: id, titreOriginal: null, offres: [], ...autres }));
    const db = base(id, un('A1', { langues: ['fr'] }), un('A2', { langues: ['en', 'fr'], niveau: 'cycles-superieurs' }), un('A3', { langues: ['nl'] }), un('A4', { langues: ['en'], ouvertEchange: false }));
    expect(coursNouveaux(db, id).map((c) => [c.code, c.niveau, c.langues])).toEqual([['A1', 'premier-cycle', ['fr']], ['A2', 'cycles-superieurs', ['en', 'fr']]]);
  });
  it('garde le titre dans le code quand un même code sert à deux sujets, et jamais un plan d’une autre langue', () => {
    const db = base('nycu-tw', cours(socle('CS9', { cle: 'CS9 [Graphs]', titreEn: 'Graphs' }), LONG, ['行程管理', '記憶體管理', '檔案系統']), cours(socle('CS9', { cle: 'CS9 [Trees]', titreEn: 'Trees' }), LONG, ['Roots', 'Leaves']));
    expect(coursNouveaux(db, 'nycu-tw').map((c) => [c.code, c.description!.plan])).toEqual([['CS9 [Graphs]', null], ['CS9 [Trees]', null]]);
  });
});

describe('du corpus à l’offre du site', () => {
  it('garde les sessions demandées, et range un cours des deux cycles au bac', () => {
    const sessions = ['2025-3', '2026-3', '2027-1'].map((session) => ({ session, sections: 1, sectionsEnAnglais: session === '2025-3' ? 1 : 0 }));
    const { cours: lus, consulteLe } = lireCorpus(base('nycu-tw', cours(socle('CS1', { niveau: 'mixte', offres: sessions })), cours(socle('CS2', { offres: [sessions[0]!] }))), 'nycu-tw', ['2026-3', '2027-1']);
    // En anglais à l'automne 2025 seulement : rien ne le promet pour les sessions gardées.
    expect(lus).toMatchObject([{ id: 'CS1', titreOriginal: '作業系統', niveau: 'premier-cycle', deuxCycles: true, heures: [3, 0], sessions: ['2026-3', '2027-1'], anglais: false }]);
    expect(consulteLe).toBe(p.consulteLe);
  });
  it('garde le nom d’origine d’un programme qui n’a pas de nom anglais', () => {
    const c = socle('CS1', { departement: '1', departementOriginal: '電機工程學系', offres: [{ session: '2026-3', sections: 1, sectionsEnAnglais: 0 }] });
    expect(lireCorpus(base('nycu-tw', cours(c)), 'nycu-tw', ['2026-3']).cours.map((x) => x.departement)).toEqual(['電機工程學系']);
  });

  const lu = (code: string, autres: Partial<CoursDuCorpus> = {}): CoursDuCorpus => ({ cle: code, code, faculte: null, source: p.source, ouvertEchange: null, id: code, titre: 'Signals', titreOriginal: 'Signals', departement: 'Engineering', niveau: 'cycles-superieurs', deuxCycles: false, type: null, credits: 2, heures: [0, 0], sessions: ['2026-3'], anglais: false, ...autres });

  it('Nagoya : suit la liste officielle, et ferme les cours réservés aux cycles supérieurs', () => {
    const lien = (f: string, titre: string): string => `<td><b><a href="https://syllabus.adm.nagoya-u.ac.jp/data/2026/${f}.html" target="_blank"> ${titre}</font></b></td>`;
    const html = [lien('01_2026_A', 'Signals'), lien('20_2026_B', 'Seminar II &lt;G&gt;'), lien('01_2026_C', 'Japanese I &lt;J&gt;'), lien('01_2026_D', 'Not in the corpus')].join('\n');
    expect(coursNupace(html).map((c) => [c.fichier, c.reserve, c.japonais])).toEqual([['01_2026_A', false, false], ['20_2026_B', true, false], ['01_2026_C', false, true], ['01_2026_D', false, false]]);
    const lus = reunirNupace(html, [lu('1', { cle: '01_2026_A', titre: '[remote][G30]Signals', faculte: 'School of Science' }), lu('2', { cle: '20_2026_B' }), lu('3', { cle: '01_2026_C' }), lu('4', { cle: '01_2026_Z' })]);
    expect(lus.map((c) => [c.id, c.titre, c.departement, c.anglais, c.type, nagoya.ouvert(c)])).toEqual([['1', 'Signals', 'School of Science', true, null, true], ['2', 'Signals', 'Engineering', true, RESERVE, false], ['3', 'Signals', 'Engineering', false, null, true]]);
  });
  it('Science Tokyo : seuls les cours des listes, à la session de la liste', () => {
    const listes = new Map([['2026-1', new Set(['CSC.T421'])], ['2026-3', new Set(['CSC.T421', 'MTH.A403'])]]);
    const lus = reunirListes(listes, [lu('CSC.T421'), lu('MTH.A403', { titre: 'Research Project' }), lu('CSC.T100')]);
    expect(lus.map((c) => [c.id, c.sessions, c.anglais, tokyo.ouvert(c)])).toEqual([['CSC.T421', ['2026-1', '2026-3'], true, true], ['MTH.A403', ['2026-3'], true, false]]);
  });
  it('NYCU et NTU Singapour : les unités fermées par leur règle ne sont pas proposées', () => {
    const bac = { niveau: 'premier-cycle' as const };
    expect(['CSCS10001', 'MGIF10001'].map((c) => nycu.ouvert(lu(c, bac)))).toEqual([true, false]);
    expect(nycu.ouvert(lu('CSCS30001'))).toBe(false);
    expect(['Foreign school', 'Taichung First Senior High School', 'School of Medicine'].map((departement) => nycu.ouvert(lu('X1', { ...bac, departement })))).toEqual([false, false, true]);
    expect(['EE2005', 'SC2001', 'CT2001', 'CS4061'].map((c) => ntuSg.ouvert(lu(c, bac)))).toEqual([true, false, false, true]);
  });
});
