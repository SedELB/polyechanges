/**
 * Remplit la base du corpus (`schema.sql`) à partir des copies officielles (`data/raw/corpus`), des catalogues déjà traduits
 * et classés (`data/catalogue`) et des paires déjà jugées (`data/mvp/relecture-LOG.json`).
 */
import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { lireCatalogue } from '../catalogue/titres.js';
import { loadCriterion } from '../criterion/loadCriterion.js';
import { lireCopieEnregistree } from '../mvp/commun.js';
import { CRITERE, NOTIONS_AJOUTEES, PAGE_LOG } from '../mvp/config.js';
import { lirePageCours } from '../mvp/poly/pageCours.js';
import { parCle, titreNu } from './assembler.js';
import { langueEurope } from './langue-europe.js';
import type { CoursCatalogue } from '../catalogue/modele.js';
import type { Cours, Langue, Nature, Texte } from './modele.js';
import { champ, langueDe } from './nettoyage.js';
import { indexer, type NomsConnus, retirerConnus } from './noms.js';
import { programmeDe } from './page.js';
import { type IdUniversite, universite } from './registre.js';

export type Base = import('better-sqlite3').Database;

export function creerBase(chemin: string): Base {
  const db = new Database(chemin);
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  return db;
}

/** Les langues d'un document : celle du pays et l'anglais. */
type LangueDocument = Exclude<Langue, 'mixte'>;
const ASIE: readonly Langue[] = ['ko', 'ja', 'zh', 'th'];
type Rubriques = Record<'description' | 'objectifs' | 'prealables' | 'plan', string>;
/** Une langue sans traduction ici garde les étiquettes anglaises : le modèle les connaît, le texte reste d'origine. */
const RUBRIQUES: Partial<Record<LangueDocument, Rubriques>> & { en: Rubriques } = {
  fr: { description: 'Description', objectifs: 'Objectifs', prealables: 'Préalables', plan: 'Plan par semaine' },
  ko: { description: '교과목 개요', objectifs: '강의 목표', prealables: '선수 과목', plan: '주별 계획' },
  ja: { description: '授業の概要', objectifs: '到達目標', prealables: '履修条件', plan: '授業計画' },
  zh: { description: '課程概述', objectifs: '課程目標', prealables: '先修課程', plan: '每週進度' },
  th: { description: 'คำอธิบายรายวิชา', objectifs: 'วัตถุประสงค์', prealables: 'วิชาบังคับก่อน', plan: 'แผนการสอน' },
  en: { description: 'Description', objectifs: 'Objectives', prealables: 'Prerequisites', plan: 'Weekly plan' },
};

/** Le texte d'un cours dans une langue : le plus long texte de chaque nature, puis les semaines du plan le plus complet. */
export function document(c: Cours, langue: LangueDocument): { texte: string; richesse: number } | null {
  const [sien, autre] = langue === 'en' ? [c.titreEn, c.titreOriginal] : [c.titreOriginal, c.titreEn];
  const rubriques = RUBRIQUES[langue] ?? RUBRIQUES.en;
  const choisir = (nature: Nature): string | null => {
    const siens = c.textes.filter((t) => t.nature === nature);
    const dans = siens.filter((t) => t.langue === langue);
    const mixtes = siens.filter((t) => t.langue === 'mixte');
    return (dans.length ? dans : mixtes).map((t) => t.texte).sort((a, b) => b.length - a.length)[0] ?? null;
  };
  const parties = (['description', 'objectifs', 'prealables'] as const).flatMap((nature) => {
    const t = choisir(nature);
    return t ? [{ nature, texte: `${rubriques[nature]}: ${t}` }] : [];
  });
  const sessions = parCle(c.semaines, (s) => s.session ?? '');
  const plans = [...sessions.values()].filter((s) => {
    const t = s.map((x) => x.texte).join('\n');
    const l: Langue = langue === 'en' || ASIE.includes(langue) ? langueDe(t, langue === 'ja' ? 'ja' : 'zh') : langueEurope(t, 'en', ['en', langue]);
    return l === langue || l === 'mixte';
  });
  const plan = plans.sort((a, b) => new Set(b.map((s) => s.numero)).size - new Set(a.map((s) => s.numero)).size)[0];
  const horaire = plan ? plan.sort((a, b) => a.numero - b.numero).map((s) => `${s.numero}. ${s.texte}`).join('\n') : choisir('horaire');
  if (!sien && !parties.length && !horaire) return null;
  // Un titre publié dans une seule langue sert aussi à l'autre : un texte sans titre serait plus trompeur.
  const titre = sien ?? autre;
  const decrit = parties.some((p) => p.nature !== 'prealables');
  const texte = [
    [titre, langue === 'en' ? c.departement : c.departementOriginal].filter(Boolean).join(' — '),
    ...parties.map((p) => p.texte),
    ...(horaire ? [`${rubriques.plan}:\n${horaire}`] : []),
  ].join('\n\n');
  return { texte, richesse: decrit && horaire ? 3 : decrit || horaire ? 2 : 1 };
}

/** Les descriptions du catalogue déjà relu : le texte officiel d'une autre page du département, et nos traductions. */
function textesDuCatalogue(c: Cours, fiche: CoursCatalogue, han: 'zh' | 'ja', noms: NomsConnus): (Texte & { traduit: boolean })[] {
  const d = fiche.description;
  if (!d) return [];
  const { url: source, consulteLe } = fiche.sourceDescription ?? fiche.source;
  const deja = new Set(c.textes.map((t) => titreNu(t.texte)));
  const versions = [
    { brut: d.original, langue: null, traduit: false },
    { brut: d.en === d.original ? null : d.en, langue: 'en', traduit: !d.enPublie },
    { brut: d.fr === d.original ? null : d.fr, langue: 'fr', traduit: true },
  ] as const;
  return versions.flatMap(({ brut, langue, traduit }) => {
    const lu = champ(brut);
    if (!lu || deja.has(titreNu(lu))) return [];
    const texte = retirerConnus(lu, noms);
    if (deja.has(titreNu(texte))) return [];
    return [{ nature: 'description', langue: langue ?? langueDe(texte, han), texte, session: null, traduit, source, consulteLe }];
  });
}

/** Ajoute les cours d'une université. `noms` : ses professeurs, à retirer des textes du catalogue. Rend le nombre de cours. */
export function ajouterUniversite(db: Base, id: IdUniversite, cours: readonly Cours[], noms: NomsConnus = indexer([])): number {
  const { nom, pays, langue: langueLocale, couverture } = universite(id);
  const inserer = {
    cours: db.prepare(`INSERT INTO cours (universite, cle, code, code_ancien, titre_original, titre_en, titre_fr, faculte, departement, departement_original, niveau, type, credits, heures_cours, heures_labo, donne_en_anglais, langues, ouvert_echange, plan_en_fichier, source, consulte_le)
      VALUES (@universite, @cle, @code, @codeAncien, @titreOriginal, @titreEn, @titreFr, @faculte, @departement, @departementOriginal, @niveau, @type, @credits, @heuresCours, @heuresLabo, @anglais, @langues, @ouvert, @planEnFichier, @source, @consulteLe)`),
    offre: db.prepare('INSERT INTO offres VALUES (?, ?, ?, ?)'),
    texte: db.prepare('INSERT INTO textes (cours_id, nature, langue, texte, session, traduit, source, consulte_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    semaine: db.prepare('INSERT INTO semaines VALUES (?, ?, ?, ?, ?, ?)'),
    evaluation: db.prepare('INSERT INTO evaluations VALUES (?, ?, ?, ?, ?, ?, ?)'),
    manuel: db.prepare('INSERT INTO manuels VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    categorie: db.prepare('INSERT INTO categories VALUES (?, ?, ?)'),
    document: db.prepare('INSERT INTO documents VALUES (?, ?, ?, ?, ?)'),
  };
  const catalogue = parCle(lireCatalogue(id), (c) => c.code);
  db.transaction(() => {
    db.prepare('INSERT INTO universites VALUES (?, ?, ?, ?, ?)').run(id, nom, pays, langueLocale, couverture);
    for (const lu of cours) {
      const c = { ...lu, ...programmeDe(lu) };
      // Une fiche du catalogue ne vaut que pour le même titre, si le code sert à plusieurs sujets.
      const fiches = catalogue.get(c.code) ?? [];
      const fiche = c.cle === c.code ? fiches[0] : fiches.find((f) => titreNu(f.titre.original) === titreNu(c.titreOriginal ?? '') || titreNu(f.titre.original) === titreNu(c.titreEn ?? ''));
      const ajoutes = fiche ? textesDuCatalogue(c, fiche, langueLocale === 'ja' ? 'ja' : 'zh', noms) : [];
      const { offres, textes, semaines, evaluations, manuels, ouvertEchange: _ouvert, ...socle } = c;
      const n = inserer.cours.run({
        ...socle,
        titreFr: fiche?.titre.fr ?? null,
        planEnFichier: Number(c.planEnFichier),
        anglais: offres.some((o) => o.sectionsEnAnglais !== null) ? Number(offres.some((o) => (o.sectionsEnAnglais ?? 0) > 0)) : c.langues?.length ? Number(c.langues.includes('en')) : null,
        langues: c.langues?.join(',') || null,
        ouvert: lu.ouvertEchange === undefined ? null : Number(lu.ouvertEchange),
      }).lastInsertRowid;
      for (const o of offres) inserer.offre.run(n, o.session, o.sections, o.sectionsEnAnglais);
      for (const t of [...textes, ...ajoutes]) inserer.texte.run(n, t.nature, t.langue, t.texte, t.session, Number('traduit' in t && t.traduit), t.source, t.consulteLe);
      for (const s of semaines) inserer.semaine.run(n, s.session, s.numero, s.texte, s.source, s.consulteLe);
      for (const e of evaluations) inserer.evaluation.run(n, e.session, e.element, e.nature, e.poids, e.source, e.consulteLe);
      for (const m of manuels) inserer.manuel.run(n, m.session, m.role, m.titre, m.auteur, m.editeur, m.annee, m.isbn, m.source, m.consulteLe);
      fiche?.categories?.forEach((cle, i) => inserer.categorie.run(n, cle, i + 1));
      for (const langue of new Set<LangueDocument>([langueLocale, 'en'])) {
        const d = document({ ...c, textes: [...textes, ...ajoutes.filter((t) => !t.traduit)] }, langue);
        if (d) inserer.document.run(n, langue, d.texte, d.texte.length, d.richesse);
      }
    }
  })();
  return cours.length;
}

interface Paire {
  universite: string;
  sigle: string;
  coursHote: string;
  temoin: boolean;
  avis: { jugement: string; raison: string }[];
}

/** Les cours de Poly, ce qu'ils enseignent, et les paires déjà jugées. */
export function ajouterPoly(db: Base): { cours: number; paires: number; reliees: number } {
  const lireJson = <T>(chemin: string): T => JSON.parse(readFileSync(chemin, 'utf8')) as T;
  const page = lirePageCours(lireCopieEnregistree(PAGE_LOG), PAGE_LOG.url);
  type Ajout = { description?: string; notions: { fr: string; en: string }[] };
  const ajoutes = lireJson<{ cours: Record<string, Ajout> }>(NOTIONS_AJOUTEES).cours;
  const notions: Record<string, { fr: string; en: string }[]> = { ...Object.fromEntries(Object.entries(ajoutes).map(([s, a]) => [s, a.notions])), ...loadCriterion(CRITERE).notions };
  const { paires } = lireJson<{ paires: Paire[] }>('data/mvp/relecture-LOG.json');
  const inserer = {
    cours: db.prepare('INSERT INTO poly_cours VALUES (?, ?, ?, ?, ?, ?, ?)'),
    notion: db.prepare('INSERT INTO poly_notions VALUES (?, ?, ?, ?)'),
    paire: db.prepare('INSERT INTO paires_jugees VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
  };
  const hote = db.prepare('SELECT id FROM cours WHERE universite = ? AND (cle = ? OR code = ? OR code_ancien = ?) ORDER BY cle = ? DESC, id LIMIT 1').pluck();
  let reliees = 0;
  let avis = 0;
  db.transaction(() => {
    for (const p of page.values()) {
      inserer.cours.run(p.sigle, p.titre, p.credits, p.heures, p.prealables || null, p.description || ajoutes[p.sigle]?.description || null, p.lien);
      (notions[p.sigle] ?? []).forEach((n, i) => inserer.notion.run(p.sigle, i + 1, n.fr, n.en));
    }
    for (const p of paires) {
      const id = (hote.get(p.universite, p.coursHote, p.coursHote, p.coursHote, p.coursHote) as number | undefined) ?? null;
      if (id !== null) reliees++;
      p.avis.forEach((a, i) => inserer.paire.run(p.sigle, p.universite, p.coursHote, id, a.jugement, a.raison, i + 1, Number(p.temoin)));
      avis += p.avis.length;
    }
  })();
  return { cours: page.size, paires: avis, reliees };
}

export function finir(db: Base): void {
  db.exec("INSERT INTO recherche (recherche) VALUES ('rebuild'); ANALYZE; VACUUM;");
}
