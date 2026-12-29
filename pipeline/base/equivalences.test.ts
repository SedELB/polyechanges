import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { type CoursPolyResume, developper, FICHIERS, type FichierCorrespondancesAbrege, type FichierCoursHotes, type FichierCoursLibres, type FichierEquivalences, type MotsDuCours, type Universite } from '../../shared/mvp/index.js';
import { DOSSIER_SORTIE, TITRES_POLY_EN, UNIVERSITES_NON_LUES } from '../mvp/config.js';
import { lirePhrase } from '../appariement/raisons.js';
import { codeAffiche } from '../mvp/partenaires/coursHotes.js';
import { lireOffre, universitesOffre } from '../offre/modele.js';
import { construireBase } from './construire.js';
import { apercu, couvertureUniversites, fichiersEquivalences, motsDeRecherche, rangerDansChaqueUniversite, resumeEquivalences } from './equivalences.js';

const lire = <T>(chemin: string): T => JSON.parse(readFileSync(join(DOSSIER_SORTIE, chemin), 'utf8')) as T;
const { raisons } = JSON.parse(readFileSync(UNIVERSITES_NON_LUES, 'utf8')) as { raisons: Record<string, string> };

/** La base refaite en mémoire depuis les fichiers publiés : `npm run base` a bien été lancé après `npm run donnees`. */
describe('base des équivalences', () => {
  const db = construireBase(':memory:');
  afterAll(() => void db.close());
  const resume = resumeEquivalences(db);
  const fichiers = fichiersEquivalences(db);
  const couverture = couvertureUniversites(db, raisons);
  // Plusieurs cours peuvent s'afficher « Sans code » : leur raison les distingue.
  const paires = new Map(
    ['correspondances', 'correspondances-choix'].flatMap((d) => readdirSync(join(DOSSIER_SORTIE, d)).flatMap((f) => {
      const { universite, correspondances } = developper(lire<FichierCorrespondancesAbrege>(`${d}/${f}`));
      return correspondances.map((c) => [`${c.sigle}/${universite}/${codeAffiche(c.coursHote)}/${c.relecture?.raison}`, c] as const);
    })),
  );

  it('les fichiers de la page « Équivalences » sont ceux que donne la base', () => {
    expect(lire<CoursPolyResume[]>(FICHIERS.equivalences())).toEqual(resume);
    expect(lire(FICHIERS.couverture())).toEqual(couverture);
    expect(lire(FICHIERS.apercu())).toEqual(apercu(lire<Universite[]>(FICHIERS.universites()), couverture));
    expect(readdirSync(join(DOSSIER_SORTIE, 'equivalences')).sort()).toEqual(fichiers.map((f) => `${f.sigle}.json`).sort());
    for (const f of fichiers) expect(lire<FichierEquivalences>(FICHIERS.equivalencesDe(f.sigle)), f.sigle).toEqual(f);
  });

  it('publie de quoi chercher par notion, en français et en anglais, et par cours d’accueil', () => {
    const { titres } = JSON.parse(readFileSync(TITRES_POLY_EN, 'utf8')) as { titres: Record<string, { en: string }> };
    const mots = motsDeRecherche(db, fichiers, titres);
    expect(lire<Record<string, MotsDuCours>>(FICHIERS.recherche())).toEqual(mots);
    for (const f of fichiers) {
      // Un cours sans notions n'a pas de titre anglais : il ne se cherche que par son titre français.
      expect(mots[f.sigle].titre !== '', f.sigle).toBe(f.notions.length > 0);
      expect(mots[f.sigle].notions.map(([fr]) => fr), f.sigle).toEqual(f.notions);
      expect(mots[f.sigle].notions.every(([, en]) => /^[a-z0-9 ]+$/.test(en)), f.sigle).toBe(true);
      expect(mots[f.sigle].accueil.map(([u, code]) => `${u}/${code}`), f.sigle).toEqual(f.equivalents.map((e) => `${e.universite}/${e.code}`));
    }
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

  it('range les universités selon le % de leur meilleur cours, comme avant le moteur', () => {
    let lues = 0;
    for (const { sigle, equivalents } of fichiers) {
      const universites = [...new Set(equivalents.map((e) => e.universite))];
      const rangs = universites.map((u) => {
        const siens = equivalents.filter((e) => e.universite === u);
        const tete = siens.filter((e) => e.avis === siens[0].avis && e.horsListe === siens[0].horsListe);
        return [siens[0].avis === 'elevee' ? 0 : 1, siens[0].horsListe ? 1 : 0, -Math.max(...tete.map((e) => e.pourcentage))];
      });
      lues += universites.length;
      expect(rangs, sigle).toEqual([...rangs].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]));
    }
    expect(lues).toBeGreaterThan(1000);
  });

  it('dans une université, range les cours de même avis selon le moteur', () => {
    const lignes = db.prepare('SELECT l.sigle, c.universite, c.code, coalesce(l.ordre, l.compatibilite) AS compatibilite FROM liens l JOIN cours c ON c.id = l.cours').all() as {
      sigle: string; universite: string; code: string; compatibilite: number | null;
    }[];
    const note = new Map(lignes.map((l) => [`${l.sigle}/${l.universite}/${codeAffiche(l.code)}`, l.compatibilite ?? 0]));
    for (const { sigle, equivalents } of fichiers) {
      for (const [i, e] of equivalents.entries()) {
        const suivant = equivalents.slice(i + 1).find((s) => s.universite === e.universite && s.avis === e.avis && s.horsListe === e.horsListe);
        if (suivant) expect(note.get(`${sigle}/${e.universite}/${e.code}`), `${sigle} ${e.code}`).toBeGreaterThanOrEqual(note.get(`${sigle}/${suivant.universite}/${suivant.code}`)!);
      }
    }
  });

  it('donne à chaque équivalent comparé les notions trouvées, dans l’ordre du cours de Poly, comme l’étape Correspondance', () => {
    let lus = 0;
    for (const { sigle, notions, equivalents, pistes } of fichiers) {
      expect(new Set(notions).size, sigle).toBe(notions.length);
      expect(pistes.some((e) => e.trouvees || e.moinsSur), sigle).toBe(false);
      for (const e of equivalents) {
        const p = paires.get(`${sigle}/${e.universite}/${e.code}/${e.raison}`)!;
        expect(e.trouvees === undefined, `${sigle} ${e.code}`).toBe(e.titreSeul === true);
        expect(e.trouvees?.map((i) => notions[i]), `${sigle} ${e.code}`).toEqual(p.notions?.filter((n) => n.trouvee).map((n) => n.libelle));
        expect(e.moinsSur, `${sigle} ${e.code}`).toBe(p.moinsSur);
        if (e.trouvees) lus++;
      }
    }
    expect(lus).toBeGreaterThan(1500);
  });

  it('les notions montrées ne contredisent pas la phrase des juges', () => {
    for (const p of paires.values()) {
      if (!p.notions) continue;
      const dites = lirePhrase(p.relecture!.raison, p.notions.map((n) => n.libelle));
      expect(p.notions.filter((n, i) => dites[i] !== null && dites[i] !== n.trouvee), `${p.sigle} ${p.coursHote}`).toEqual([]);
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

  it('le moteur choisit le cours faible montré sans changer les universités du filtre « en français »', () => {
    const lignes = db.prepare(
      `SELECT l.sigle, c.universite, max(l.pourcentage), coalesce(c.langues, '') LIKE '%fr%' AS enFrancais
       FROM liens l JOIN cours c ON c.id = l.cours WHERE l.avis = 'faible' AND l.titre_seul = 0
       GROUP BY l.sigle, c.universite HAVING count(DISTINCT coalesce(c.langues, '') LIKE '%fr%') = 2
         AND count(DISTINCT l.pourcentage) = count(*)`,
    ).all() as { sigle: string; universite: string; enFrancais: number }[];
    const parSigle = new Map(fichiers.map((f) => [f.sigle, f.pistes]));
    const montres = lignes.flatMap((l) => (parSigle.get(l.sigle) ?? []).filter((p) => p.universite === l.universite).map((p) => ({ ...l, piste: p })));
    expect(montres.length).toBeGreaterThan(10);
    for (const { sigle, piste, enFrancais } of montres) expect(piste.langues?.includes('fr') ?? false, `${sigle} ${piste.code}`).toBe(enFrancais === 1);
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

describe('ordre dans chaque université', () => {
  const l = (universite: string, code: string, ordre: number | null, groupe = 'moyenne') => ({ universite, code, ordre, groupe });
  const codes = (lignes: ReturnType<typeof l>[]) => rangerDansChaqueUniversite(lignes, (x) => x.groupe).map((x) => x.code);

  it('échange les cours d’une université sans déplacer les autres universités', () => {
    expect(codes([l('u1', 'a', 0.2), l('u2', 'b', 0.1), l('u1', 'c', 0.9), l('u3', 'd', 0.99)])).toEqual(['c', 'b', 'a', 'd']);
  });

  it('n’échange jamais deux cours de groupes différents', () => {
    expect(codes([l('u1', 'a', 0.1, 'elevee'), l('u1', 'b', 0.9)])).toEqual(['a', 'b']);
  });

  it('garde l’ordre reçu quand le moteur ne tranche pas', () => {
    expect(codes([l('u1', 'a', null), l('u1', 'b', null), l('u1', 'c', 0.5), l('u1', 'd', 0.5)])).toEqual(['c', 'd', 'a', 'b']);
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
