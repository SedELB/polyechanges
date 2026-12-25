import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CoursCatalogue } from '../../catalogue/modele.js';
import type { CoursHote } from '../../../shared/mvp/index.js';
import { DESCRIPTION_D_UN_AUTRE_COURS, UNIVERSITES_COREE } from '../config.js';
import { ajouterCatalogue } from './ajoutCatalogue.js';
import { coursComparables } from './correspondances.js';
import type { CollecteHotes } from './coursHotes.js';
import { lirePubliees } from './publiees.js';

const source = { url: 'https://x.test/catalogue', consulteLe: '2026-12-22', sha256: 'a'.repeat(64) };
const duCatalogue = (code: string, plus: Partial<CoursCatalogue> = {}): CoursCatalogue => ({
  _id: `x-kr:${code}`, universite: 'x-kr', departement: 'informatique', code, autresCodes: [], niveau: 'premier-cycle',
  titre: { original: '운영체제', langueOriginale: 'ko', fr: 'Systèmes d’exploitation', en: 'Operating Systems', enPublie: true },
  description: { original: 'Processes, threads and memory.', langueOriginale: 'en', fr: 'Processus.', en: 'Processes, threads and memory.', enPublie: true },
  categories: ['systemes'], credits: 3, heures: { cours: 3, laboratoire: 0 }, type: null, sessions: null, domainesPublies: [],
  prealables: [], recommandes: [], source, sourceDescription: null, traitement: null, ...plus,
});
const collecte: CollecteHotes = {
  universite: 'x-kr',
  cours: [{ code: 'A1', titre: 'Graphs', credits: 3, heures: null, niveau: 'premier-cycle', source: { url: 'https://x.test/2026', consulteLe: '2026-11-10' }, description: null }],
};

describe('cours du catalogue ajoutés à la comparaison', () => {
  it('ajoute les cours décrits, avec leur source, et signale qu’ils ne sont pas dans les listes de session', () => {
    const r = ajouterCatalogue(collecte, [duCatalogue('B1')], true);
    expect(r.cours.map((c) => c.code)).toEqual(['A1', 'B1']);
    expect(r.cours[1]).toMatchObject({ titre: '운영체제', heures: '3 h de cours par semaine', horsListe: true, description: { langue: 'en', source } });
    expect(coursComparables(r, false).cours).toMatchObject([{ id: 'B1', horsListe: true }]);
  });

  it('ne marque rien quand la liste du site est déjà un catalogue', () => {
    expect(ajouterCatalogue(collecte, [duCatalogue('B1')], false).cours[1]).not.toHaveProperty('horsListe');
  });

  it('laisse de côté un cours sans description, ou déjà sur le site, même sous un autre code', () => {
    const lus = [duCatalogue('B1', { description: null }), duCatalogue('A1'), duCatalogue('B2', { autresCodes: ['A1'] })];
    expect(ajouterCatalogue(collecte, lus, true).cours.map((c) => c.code)).toEqual(['A1']);
  });

  it('donne à un cours sans description anglaise celle du catalogue, seulement si l’université la publie en anglais', () => {
    const [a1] = collecte.cours;
    const ko = { texte: '운영체제의 기본 개념과 구조를 배운다.', plan: '1주 소개', langue: 'ko' as const, source };
    const en = { texte: 'Processes and memory, from the course page.', plan: null, langue: 'en' as const, source };
    const de = (description: (typeof a1)['description'], lu: CoursCatalogue) =>
      ajouterCatalogue({ ...collecte, cours: [{ ...a1, description }] }, [lu], true).cours[0];
    const anglais = { texte: 'Processes, threads and memory.', plan: null, langue: 'en', source };
    expect(de(ko, duCatalogue('A1', { heures: null }))).toEqual({ ...a1, description: anglais });
    expect(de(null, duCatalogue('A1')).description).toEqual(anglais);
    expect(de(en, duCatalogue('A1')).description).toEqual(en);
    const traduite = { original: ko.texte, langueOriginale: 'ko' as const, fr: 'x', en: 'Our translation.', enPublie: false };
    expect(de(ko, duCatalogue('A1', { description: traduite })).description).toEqual(ko);
  });

  it('donne à un cours sans heures celles du catalogue, avec leur source, et garde celles qu’il a', () => {
    const [a1] = collecte.cours;
    const de = (heures: string | null, lu: CoursCatalogue) => ajouterCatalogue({ ...collecte, cours: [{ ...a1, heures }] }, [lu], true).cours[0];
    const { url, consulteLe } = source;
    expect(de(null, duCatalogue('A1'))).toMatchObject({ heures: '3 h de cours par semaine', sourceHeures: { url, consulteLe }, source: a1.source });
    expect(de('4', duCatalogue('A1')).heures).toBe('4');
    expect(de('4', duCatalogue('A1'))).not.toHaveProperty('sourceHeures');
    expect(de(null, duCatalogue('A1', { heures: null }))).toMatchObject({ heures: null });
  });

  it('écrit les heures de cours et de laboratoire, ou rien', () => {
    const h = (cours: number, laboratoire: number) => ajouterCatalogue(collecte, [duCatalogue('B1', { heures: { cours, laboratoire } })], true).cours[1]?.heures;
    expect([h(2, 2), h(0, 2), h(0, 0)]).toEqual(['2 h de cours et 2 h de laboratoire par semaine', '2 h de laboratoire par semaine', null]);
  });
});

describe('fichiers du site', () => {
  const lire = (chemin: string) => JSON.parse(readFileSync(chemin, 'utf8'));

  it('ne comparent pas un cours publié avec la description d’un autre', () => {
    const lettres = (t: string) => t.toLowerCase().replace(/[^a-z]/g, '');
    for (const [id, autre] of Object.entries(DESCRIPTION_D_UN_AUTRE_COURS)) {
      const [universite, code] = id.split(':');
      const catalogue = lire(`data/catalogue/${universite}.json`) as CoursCatalogue[];
      const texte = (x: string) => lettres(catalogue.find((c) => c._id === x)?.description?.original ?? '');
      // Si l'université corrige sa page, ce test échoue : retirer l'exception.
      expect(texte(id)).toBe(texte(autre));
      const c = lire(`web/public/data/cours-hotes/${universite}.json`).cours.find((x: { code: string }) => x.code === code);
      // Un cours de cycles supérieurs n'est plus publié du tout.
      if (catalogue.find((x) => x._id === id)?.niveau === 'cycles-superieurs') expect(c).toBeUndefined();
      else expect(c).toMatchObject({ comparaison: 'description-absente', lienDescription: null });
    }
  });

  it('ne disent pas « Non disponible » pour des heures que le catalogue publie', () => {
    for (const universite of UNIVERSITES_COREE) {
      const catalogue = new Map((lire(`data/catalogue/${universite}.json`) as CoursCatalogue[]).map((c) => [c.code, c.heures]));
      const oublies = (lire(`web/public/data/cours-hotes/${universite}.json`).cours as CoursHote[]).filter((c) => {
        const h = catalogue.get(c.code);
        return c.heures === null && h && h.cours + h.laboratoire > 0;
      });
      expect(oublies.map((c) => c.code), universite).toEqual([]);
    }
  });

  it('contiennent tous les cours décrits des catalogues, une seule fois, sans ceux de cycles supérieurs', () => {
    for (const u of ['kaist-kr', 'korea-kr', 'postech-kr', 'snu-kr']) {
      const codes: string[] = lire(`web/public/data/cours-hotes/${u}.json`).cours.map((c: { code: string }) => c.code);
      expect(new Set(codes).size, u).toBe(codes.length);
      const catalogue = lire(`data/catalogue/${u}.json`) as CoursCatalogue[];
      const sup = new Set(catalogue.filter((c) => c.niveau === 'cycles-superieurs').map((c) => c.code));
      expect(codes.filter((c) => sup.has(c)), u).toEqual([]);
      expect(catalogue.filter((c) => c.description && !sup.has(c.code) && ![c.code, ...c.autresCodes].some((x) => codes.includes(x))).map((c) => c._id)).toEqual([]);
    }
  });

  it('marquent « hors liste » exactement les paires dont le cours manque aux listes de session', () => {
    for (const u of ['kaist-kr', 'korea-kr', 'postech-kr', 'snu-kr']) {
      const collectes = new Set(lire(`data/mvp/cours-hotes/${u}.json`).cours.map((c: { code: string }) => c.code));
      const paires = lirePubliees(u).correspondances;
      expect(paires.filter((p) => (p.horsListe ?? false) !== (u !== 'kaist-kr' && !collectes.has(p.coursHote)))).toEqual([]);
    }
  });
});
