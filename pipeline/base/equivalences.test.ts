import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { type CoursPolyResume, FICHIERS, type FichierCoursHotes, type FichierCoursLibres, type FichierEquivalences, type Universite } from '../../shared/mvp/index.js';
import { DOSSIER_SORTIE, UNIVERSITES_NON_LUES } from '../mvp/config.js';
import { lireOffre, universitesOffre } from '../offre/modele.js';
import { construireBase } from './construire.js';
import { apercu, couvertureUniversites, fichiersEquivalences, resumeEquivalences } from './equivalences.js';

const lire = <T>(chemin: string): T => JSON.parse(readFileSync(join(DOSSIER_SORTIE, chemin), 'utf8')) as T;
const { raisons } = JSON.parse(readFileSync(UNIVERSITES_NON_LUES, 'utf8')) as { raisons: Record<string, string> };

/** La base refaite en mémoire depuis les fichiers publiés : `npm run base` a bien été lancé après `npm run donnees`. */
describe('base des équivalences', () => {
  const db = construireBase(':memory:');
  afterAll(() => void db.close());
  const resume = resumeEquivalences(db);
  const fichiers = fichiersEquivalences(db);
  const couverture = couvertureUniversites(db, raisons);

  it('les fichiers de la page « Équivalences » sont ceux que donne la base', () => {
    expect(lire<CoursPolyResume[]>(FICHIERS.equivalences())).toEqual(resume);
    expect(lire(FICHIERS.couverture())).toEqual(couverture);
    expect(lire(FICHIERS.apercu())).toEqual(apercu(lire<Universite[]>(FICHIERS.universites()), couverture));
    expect(readdirSync(join(DOSSIER_SORTIE, 'equivalences')).sort()).toEqual(fichiers.map((f) => `${f.sigle}.json`).sort());
    for (const f of fichiers) expect(lire<FichierEquivalences>(FICHIERS.equivalencesDe(f.sigle)), f.sigle).toEqual(f);
  });

  it('compte pour chaque cours de Poly ce que son fichier contient', () => {
    const parSigle = new Map(fichiers.map((f) => [f.sigle, f]));
    for (const c of resume) {
      const f = parSigle.get(c.sigle);
      expect(f === undefined, c.sigle).toBe(c.raison !== null);
      expect(f?.equivalents.length ?? 0, c.sigle).toBe(c.equivalents);
      expect(new Set(f?.equivalents.map((e) => e.universite)).size, c.sigle).toBe(c.universites);
    }
  });

  it('ne donne comme équivalent qu’un cours jugé élevé ou moyen, du meilleur avis au moins bon, avec sa raison', () => {
    for (const { sigle, equivalents, pistes } of fichiers) {
      expect(equivalents.every((e) => (e.avis === 'elevee' || e.avis === 'moyenne') && e.raison), sigle).toBe(true);
      expect(equivalents.map((e) => e.avis), sigle).toEqual([...equivalents.map((e) => e.avis)].sort());
    }
  });

  it('donne au plus un cours proche par université sans équivalent, les faibles d’abord', () => {
    for (const { sigle, equivalents, pistes } of fichiers) {
      const avec = new Set(equivalents.map((e) => e.universite));
      expect(pistes.filter((e) => avec.has(e.universite)), sigle).toEqual([]);
      expect(new Set(pistes.map((e) => e.universite)).size, sigle).toBe(pistes.length);
      expect(pistes.map((e) => e.avis), sigle).toEqual([...pistes.map((e) => e.avis)].sort());
      expect(pistes.every((e) => (e.avis === 'faible' || e.avis === 'pas-equivalent') && e.raison), sigle).toBe(true);
    }
  });

  it('ne laisse aucun cours décrit sans réponse dans une université dont les descriptions sont lues', () => {
    // Là où seuls des titres ont été comparés, un cours de Poly peut n'avoir aucune paire.
    const comparees = Object.keys(couverture)
      .filter((id) => couverture[id].cours > 0 && lire<FichierCoursHotes>(FICHIERS.coursHotes(id)).cours.some((c) => c.comparaison === 'comparee'))
      .sort();
    const compares = new Set(resume.filter((c) => c.raison === null).map((c) => c.sigle));
    const decrits = fichiers.filter((x) => compares.has(x.sigle) && [...x.equivalents, ...x.pistes].some((e) => !e.titreSeul));
    expect(decrits.length).toBeGreaterThan(100);
    for (const f of decrits) {
      const repondent = new Set([...f.equivalents, ...f.pistes].map((e) => e.universite));
      expect(comparees.filter((u) => !repondent.has(u)), f.sigle).toEqual([]);
    }
  });

  it('dit d’une université soit ses cours, soit pourquoi ils manquent, jamais les deux', () => {
    const partenaires = new Set(lire<Universite[]>(FICHIERS.universites()).map((u) => u.id));
    for (const id of Object.keys(raisons)) expect(partenaires.has(id), id).toBe(true);
    for (const [id, c] of Object.entries(couverture)) expect(c.cours > 0, id).toBe(c.raison === undefined);
  });
});

describe('offres complètes dans la base', () => {
  const db = construireBase(':memory:');
  afterAll(() => void db.close());
  const n = (sql: string, ...valeurs: string[]): number => db.prepare(sql).pluck().get(...valeurs) as number;

  it.each(universitesOffre())('contient chaque cours de la liste officielle de %s, et propose ceux que publie le site', (universite) => {
    const libres = lire<FichierCoursLibres>(FICHIERS.coursLibres(universite));
    const DE_LISTE = 'SELECT count(*) FROM offre o JOIN cours c ON c.id = o.cours WHERE c.universite = ?';
    expect(n(DE_LISTE, universite)).toBe(lireOffre(universite)!.cours.length);
    expect(n(`${DE_LISTE} AND o.ouvert_echange = 1`, universite)).toBe(libres.departements.flatMap((d) => d.cours).length);
  });

  it('ne donne aucun lien aux cours qui ne viennent que de cette liste', () => {
    expect(n(`SELECT count(*) FROM liens l JOIN cours c ON c.id = l.cours WHERE c.non_compare = 'hors-du-site'`)).toBe(0);
  });
});
