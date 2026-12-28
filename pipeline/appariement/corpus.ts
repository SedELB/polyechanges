/**
 * Tout ce que le moteur compare, lu une seule fois et de la même façon par `npm run donnees` (le site), `npm run banc`
 * (la mesure) et `npm run expliquer` : les cours de Poly avec leurs notions, et les cours des universités avec leurs textes.
 * Rien n'est téléchargé ici.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ChargeCours, CoursHote, Grille } from '../../shared/mvp/index.js';
import { lireCatalogue } from '../catalogue/titres.js';
import { createLocalEmbedder, type Embedder } from '../criterion/embedder.js';
import { loadCriterion, type LoadedCriterion } from '../criterion/loadCriterion.js';
import { avecDisque } from '../criterion/memoireVecteurs.js';
import { modelsDir } from '../criterion/modelsDir.js';
import { lireCopieEnregistree } from '../mvp/commun.js';
import {
  CRITERE,
  CYCLES_SUP_FERMES,
  DOSSIER_COLLECTE_HOTES,
  DOSSIER_COPIES_HOTES,
  DOSSIER_TRANSCRIPTIONS,
  DOSSIER_VECTEURS,
  LISTES_DE_SESSION,
  NOTIONS_AJOUTEES,
  PAGE_LOG,
  PROGRAMME_ACTIF,
  REGISTRE_GRILLES,
  TITRES_POLY_EN,
  TRADUCTIONS,
  TRADUCTIONS_HORS_GIT,
  UNIVERSITES,
  UNIVERSITES_RETENUES,
} from '../mvp/config.js';
import { ajouterCatalogue } from '../mvp/partenaires/ajoutCatalogue.js';
import { coursComparables, fermeturesCyclesSup, type CoursHoteCompare, type FermetureCyclesSup } from '../mvp/partenaires/correspondances.js';
import { lireCollecte, relireCopiesBrutes, sansCyclesSupAsie, type CollecteHotes } from '../mvp/partenaires/coursHotes.js';
import { ajouterTraductions, lireTraductions } from '../mvp/partenaires/traductions.js';
import { grillesTranscrites } from '../mvp/poly/grilles.js';
import { coursDesGrilles, lireNotionsAjoutees, type CoursPolyCompare } from '../mvp/poly/notions.js';
import { coursDesListes, lireListes } from '../mvp/poly/options.js';
import { lirePageCours, type CoursPage } from '../mvp/poly/pageCours.js';
import { lireRegistre } from '../mvp/poly/registreGrilles.js';
import { comparerNotions, type Ressemblances } from './ressemblances.js';
import { calculerSignaux, type HoteLu, type PolyLu, type Tableau } from './signaux.js';

export interface Collectes {
  collectes: CollecteHotes[];
  fermetures: FermetureCyclesSup[];
  /** L'université ferme-t-elle ses cours de cycles supérieurs aux étudiants de bac ? */
  ferme: (universite: string) => boolean;
}

/** Les cours des universités : collecte, catalogue et traductions réunis ; le texte des fiches POSTECH est relu dans data/raw. */
export async function chargerCollectes(universites: readonly string[] = UNIVERSITES_RETENUES): Promise<Collectes> {
  const fermetures = fermeturesCyclesSup(JSON.parse(readFileSync(UNIVERSITES, 'utf8')), CYCLES_SUP_FERMES);
  const traductions = { ...lireTraductions(TRADUCTIONS), ...lireTraductions(TRADUCTIONS_HORS_GIT) };
  const collectes = await Promise.all(
    universites.map(async (u) => {
      const collecte = await relireCopiesBrutes(lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)), DOSSIER_COPIES_HOTES);
      return ajouterTraductions(sansCyclesSupAsie(ajouterCatalogue(collecte, lireCatalogue(u), LISTES_DE_SESSION.has(u))), traductions);
    }),
  );
  return { collectes, fermetures, ferme: (u) => fermetures.some((f) => f.universite === u) };
}

export interface CoursDePoly extends ReturnType<typeof coursDesGrilles> {
  /** Cours au choix comparés en plus de ceux des grilles. */
  auChoix: CoursPolyCompare[];
  options: ReturnType<typeof coursDesListes>;
  listes: ReturnType<typeof lireListes>;
}

/** Les cours de Poly comparés, avec leurs notions : ceux du critère gelé, puis ceux de data/mvp/notions-ajoutees.json. */
export function chargerPoly(pageLog: string, pageCours: Map<string, CoursPage>, grilles: readonly Grille[], critere: LoadedCriterion): CoursDePoly {
  const ajoutees = lireNotionsAjoutees(NOTIONS_AJOUTEES);
  const desGrilles = coursDesGrilles(grilles, critere.notions, ajoutees, pageCours);
  const listes = lireListes(pageLog);
  const options = coursDesListes(listes, pageCours, critere.notions, ajoutees);
  const deGrille = new Set([...desGrilles.poly.map((p) => p.sigle), ...desGrilles.sansNotions]);
  return { ...desGrilles, listes, options, auChoix: options.compares.filter((p) => !deGrille.has(p.sigle)) };
}

/** Un cours comparé, avec ce qu'il faut pour le vérifier et l'expliquer. */
export interface CoursLu extends HoteLu {
  /** Textes publiés, ceux que les juges ont lus. */
  publie: CoursHoteCompare;
  charge: ChargeCours;
  niveau: CoursHote['niveau'];
  langues: CoursHote['langues'];
  langueDescription: string;
  lien: string;
}

/** Les cours comparés de toutes les universités, à la suite. Le titre anglais du catalogue remplace un titre publié en coréen ou en chinois. */
export function coursLus({ collectes, ferme }: Pick<Collectes, 'collectes' | 'ferme'>): CoursLu[] {
  return collectes.flatMap((c) => {
    const collecte = new Map(c.cours.map((x) => [x.code, x]));
    const titresAnglais = new Map(lireCatalogue(c.universite).map((x) => [x.code, x.titre.en]));
    return coursComparables(c, ferme(c.universite)).cours.map((publie): CoursLu => {
      const { niveau, langues, description } = collecte.get(publie.id)!;
      const textes = publie.calcul ?? { titre: publie.titre, description: publie.description, plan: publie.plan };
      return {
        universite: c.universite,
        id: publie.id,
        titre: titresAnglais.get(publie.id) ?? textes.titre,
        textes,
        publie,
        charge: publie.charge,
        niveau,
        langues,
        langueDescription: description!.langue,
        lien: description!.source.url,
      };
    });
  });
}

/** Titres anglais des cours de Poly. Une traduction faite pour un autre titre français ne sert plus : le calcul s'arrête. */
export function polyLus(poly: readonly CoursPolyCompare[], page: ReadonlyMap<string, CoursPage>): PolyLu[] {
  const { titres } = JSON.parse(readFileSync(TITRES_POLY_EN, 'utf8')) as { titres: Record<string, { fr: string; en: string }> };
  return poly.map(({ sigle, notions }) => {
    const titre = page.get(sigle)!.titre;
    if (titres[sigle]?.fr !== titre) throw new Error(`${sigle} : « ${titre} » n'a pas de titre anglais dans ${TITRES_POLY_EN}`);
    return { sigle, titre: titres[sigle].en, notions };
  });
}

export interface Corpus {
  critere: LoadedCriterion;
  page: Map<string, CoursPage>;
  /** Cours des grilles, puis cours au choix. */
  poly: CoursPolyCompare[];
  polyLus: PolyLu[];
  hotes: CoursLu[];
  embedder: Embedder;
}

/** Tout ce qu'il faut pour noter des paires, hors du calcul du site. `enPlus` : des cours que le site n'a pas encore (`pipeline/corpus/moteur.ts`). */
export async function chargerCorpus(enPlus: readonly CollecteHotes[] = []): Promise<Corpus> {
  const html = lireCopieEnregistree(PAGE_LOG);
  const page = lirePageCours(html, PAGE_LOG.url);
  const { grilles } = grillesTranscrites(lireRegistre(REGISTRE_GRILLES).grilles, DOSSIER_TRANSCRIPTIONS, PROGRAMME_ACTIF, page);
  const critere = loadCriterion(CRITERE);
  const p = chargerPoly(html, page, grilles, critere);
  const poly = [...p.poly, ...p.auChoix];
  const embedder = avecDisque(await createLocalEmbedder(critere.params.model, modelsDir()), DOSSIER_VECTEURS);
  const { collectes, ferme } = await chargerCollectes();
  return { critere, page, poly, polyLus: polyLus(poly, page), hotes: coursLus({ collectes: [...collectes, ...enPlus], ferme }), embedder };
}

export interface CorpusNote extends Corpus {
  ressemblances: Ressemblances;
  tableau: Tableau;
}

/** Le corpus et les signaux de toutes ses paires : une vingtaine de secondes, une fois les vecteurs gardés. */
export async function noterCorpus(enPlus: readonly CollecteHotes[] = []): Promise<CorpusNote> {
  const corpus = await chargerCorpus(enPlus);
  const ressemblances = await comparerNotions(corpus.poly, corpus.hotes.map((h) => h.textes), corpus.embedder);
  return { ...corpus, ressemblances, tableau: await calculerSignaux(corpus.polyLus, corpus.hotes, ressemblances, corpus.embedder) };
}
