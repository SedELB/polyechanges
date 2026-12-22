import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assembler, comparer, empreinteDe } from './assembler.js';
import { chargeDe, type Page } from './commun.js';
import { lireKaist, sessionsDe } from './kaist.js';
import { coursCatalogue, type FichierTraductions } from './modele.js';

const page = (nom: string, url: string): Page => ({
  url,
  corps: readFileSync(new URL(`../readers/fixtures/kaist-kr-${nom}.html`, import.meta.url)),
  contentType: 'text/html',
  consulteLe: '2026-12-22T12:00:00.000Z',
  sha256: 'a'.repeat(64),
});
const PAGES = [
  page('cs-undergraduate', 'https://cs.kaist.ac.kr/education/undergraduate'),
  page('cs-graduate', 'https://cs.kaist.ac.kr/education/graduate'),
  page('ee-undergraduate-1', 'https://ee.kaist.ac.kr/en/under-curr-list?page=1'),
  page('ee-undergraduate-special', 'https://ee.kaist.ac.kr/en/under-curr-list?page=3'),
  page('ee-graduate-1', 'https://ee.kaist.ac.kr/en/graduate-curr-list?page=1'),
  page('ee-graduate-thesis', 'https://ee.kaist.ac.kr/en/graduate-curr-list?page=9'),
];
const lus = lireKaist(PAGES);
const cours = (code: string) => lus.find((c) => c.code === code)!;
const SANS_TRADUCTION: FichierTraductions = { par: 'IA', le: '2026-12-22', cours: {} };

/** Fiche minimale du génie électrique, dans la forme du site. */
const fiche = (code: string, titre: string, description: string) => `<article class="ecs-post-loop">
  <div class="elementor-widget elementor-widget-text-editor curr-list-category"><div>Signal</div></div>
  <div class="elementor-widget elementor-widget-text-editor curr-list-category"><div>Elective</div></div>
  <div class="elementor-widget elementor-widget-text-editor curr-list-category"><div>3credits</div></div>
  <div class="elementor-widget"><div>${code}</div></div>
  <div class="elementor-widget"><h2 class="elementor-heading-title"><a href="#">${titre}</a></h2></div>
  <div class="elementor-widget under-curr-list-video"><div>${description}</div></div></article>`;
const pageElectrique = (...fiches: string[]): Page => ({ ...PAGES[4]!, corps: Buffer.from(fiches.join('')) });

describe('lecture des pages de KAIST', () => {
  it('lit les champs publiés par le département d’informatique', () => {
    const c = lus.find((x) => x.departement === 'informatique' && x.niveau === 'premier-cycle')!;
    expect(c._id).toBe(`kaist-kr:${c.code}`);
    expect(c.titre).toMatch(/\p{Script=Hangul}/u);
    expect(c.heures).not.toBeNull();
    expect(c.sessions).not.toBeNull();
    expect(c.type?.fr).toBeTruthy();
  });

  it('lit les cours recommandés et les préalables du génie électrique, sans les mélanger', () => {
    const c = cours('EE.50011');
    expect(c.niveau).toBe('cycles-superieurs');
    expect(c.credits).toBe(3);
    expect(c.recommandes[0]).toEqual({ code: null, titre: 'Circuit Theory' });
    expect(c.prealables).toEqual([
      { code: 'EE.30003', titre: 'Digital System Design' },
      { code: 'EE.30012', titre: 'Introduction to Computer Architecture' },
    ]);
    expect(cours('EE.20001').prealables).toEqual([]);
    expect(cours('EE.20001').recommandes).toEqual([]);
  });

  it('garde la recherche et les stages, même avec l’ancien code, sans inventer de crédits', () => {
    expect(cours('EE960').titre).toBe('M.S. Thesis Research');
    expect(cours('EE960').credits).toBeNull();
    expect(cours('EE960').type).toBeNull();
    expect(lus.some((c) => c.titre.startsWith('Internship Program'))).toBe(true);
  });

  it('garde deux cours différents sous le même code, et un seul exemplaire d’un cours répété', () => {
    const r = lireKaist([
      pageElectrique(
        fiche('EE.89907', 'Special Topics in Signal Processing', 'Général.'),
        fiche('EE.89907', 'Special Topics in Signal Processing〈Stochastic Control〉', 'Commande.'),
        fiche('EE.49904(041)', 'Topics 〈AI Convergence Design〉', 'Court.'),
        fiche('EE.49904(041)', 'Topics 〈AI ConvergenceDesign〉', 'Une description plus longue.'),
      ),
    ]);
    expect(r.map((c) => c._id)).toEqual(['kaist-kr:EE.49904(041)', 'kaist-kr:EE.89907', 'kaist-kr:EE.89907:stochastic-control']);
    expect(r[0]!.description).toBe('Une description plus longue.');
  });

  it('refuse une page vide plutôt que d’écrire un catalogue incomplet', () => {
    expect(() => lireKaist([pageElectrique('<p>Maintenance</p>')])).toThrow(/Aucun cours lu/);
  });

  it('distingue « et » de « ou » dans les sessions, et lit la charge', () => {
    expect(sessionsDe('봄 & 가을학기')?.texte).toBe('Printemps et automne');
    expect(sessionsDe('봄 or 가을학기')?.texte).toBe('Printemps ou automne');
    expect(sessionsDe('')).toBeNull();
    expect(chargeDe('2:3:3')).toEqual({ heures: { cours: 2, laboratoire: 3 }, credits: 3 });
    expect(chargeDe('::')).toEqual({ heures: null, credits: null });
  });
});

describe('assemblage avec les traductions', () => {
  const lu = cours('EE.50011');
  const traduit: FichierTraductions = {
    ...SANS_TRADUCTION,
    cours: { [lu._id]: { empreinte: empreinteDe(lu), titre: { fr: 'Architecture' }, description: { fr: 'Texte.' }, categories: ['architecture'] } },
  };

  it('garde l’original anglais comme version anglaise', () => {
    const [c] = assembler([lu], traduit);
    expect(c!.titre).toEqual({ original: lu.titre, langueOriginale: 'en', fr: 'Architecture', en: lu.titre, enPublie: true });
    expect(c!.traitement).toEqual({ par: 'IA', le: '2026-12-22' });
    expect(coursCatalogue.parse(c)).toEqual(c);
  });

  it('ignore une traduction quand le texte publié a changé, et le signale', () => {
    const avant = assembler([lu], traduit);
    const apres = assembler([{ ...lu, description: 'Un autre contenu.' }], traduit);
    expect(apres[0]!.titre.fr).toBeNull();
    expect(apres[0]!.categories).toBeNull();
    expect(comparer(avant, apres)).toEqual({ nouveaux: [], disparus: [], modifies: [lu._id], aTraduire: [lu._id] });
    expect(comparer(avant, avant)).toEqual({ nouveaux: [], disparus: [], modifies: [], aTraduire: [] });
  });

  it('signale les cours nouveaux et disparus', () => {
    const c = assembler([lu], traduit);
    expect(comparer([], c).nouveaux).toEqual([lu._id]);
    expect(comparer(c, []).disparus).toEqual([lu._id]);
  });
});
