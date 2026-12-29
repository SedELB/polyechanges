/**
 * Remplit la base SQL des liens (`schema.sql`) à partir des fichiers versionnés : données du site (`web/public/data`),
 * catalogues traduits et classés (`data/catalogue`), cours collectés (`data/mvp/cours-hotes`) et offres complètes
 * (`data/offre`).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import {
  FICHIERS,
  raisonNonCompare,
  type FichierCoursHotes,
  type FichierOptions,
  type Grille,
  type Universite,
} from '../../shared/mvp/index.js';
import { CATEGORIES, type CoursCatalogue } from '../catalogue/modele.js';
import { lireCatalogue } from '../catalogue/titres.js';
import { DOSSIER_COLLECTE_HOTES, DOSSIER_SORTIE, PROGRAMME_ACTIF } from '../mvp/config.js';
import { lireCollecte, type CoursCollecte } from '../mvp/partenaires/coursHotes.js';
import { lireOffre } from '../offre/modele.js';
import { dejaConnus, ouvertEnEchange } from '../offre/publier.js';
import { lirePubliees } from '../mvp/partenaires/publiees.js';

export type Base = import('better-sqlite3').Database;

const lire = <T>(chemin: string): T => JSON.parse(readFileSync(join(DOSSIER_SORTIE, chemin), 'utf8')) as T;
const fichiersJson = (dossier: string): string[] =>
  readdirSync(join(DOSSIER_SORTIE, dossier), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json')).map((f) => join(dossier, f));

/** « 3 h de cours et 1 h de laboratoire par semaine » */
const heures = (cours: number, laboratoire: number): string => `${cours} h de cours et ${laboratoire} h de laboratoire par semaine`;

function remplirPoly(db: Base): void {
  const ajouter = db.prepare(
    'INSERT INTO cours_poly VALUES (@sigle, @titre, @credits, @heures, @origine, @nonCompare) ON CONFLICT (sigle) DO UPDATE SET credits = coalesce(credits, excluded.credits), heures = coalesce(heures, excluded.heures)',
  );
  // La grille la plus récente d'abord : elle donne le titre actuel du cours.
  const grilles = fichiersJson(`grilles/${PROGRAMME_ACTIF}`).sort().reverse().map((f) => lire<Grille>(f));
  for (const c of grilles.flatMap((g) => g.cours)) {
    ajouter.run({ sigle: c.sigle, titre: c.titre, credits: c.credits, heures: c.heures, origine: 'grille', nonCompare: raisonNonCompare(c) });
  }
  for (const c of lire<FichierOptions>(FICHIERS.options(PROGRAMME_ACTIF)).cours) {
    const nonCompare = c.comparaison === 'comparee' ? null : c.comparaison;
    ajouter.run({ sigle: c.sigle, titre: c.titre, credits: c.credits, heures: c.heures, origine: 'choix', nonCompare });
  }
}

function remplirCours(db: Base, universite: string): void {
  const ajouter = db.prepare(`INSERT INTO cours (universite, code, titre, titre_fr, titre_publie, description_fr, description_en, niveau, langues, credits, heures, lien, source, consulte_le, non_compare)
    VALUES (@universite, @code, @titre, @titreFr, @titrePublie, @descriptionFr, @descriptionEn, @niveau, @langues, @credits, @heures, @lien, @source, @consulteLe, @nonCompare)`);
  const categorie = db.prepare('INSERT INTO cours_categories VALUES (?, ?, ?)');
  const catalogue = new Map(lireCatalogue(universite).map((c) => [c.code, c]));
  const collectes = new Map<string, CoursCollecte>(lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${universite}.json`)).cours.map((c) => [c.code, c]));
  const classer = (id: number | bigint, c: CoursCatalogue | undefined): void => c?.categories?.forEach((cle, i) => categorie.run(id, cle, i + 1));

  for (const c of lire<FichierCoursHotes>(FICHIERS.coursHotes(universite)).cours) {
    const fiche = catalogue.get(c.code);
    const lue = collectes.get(c.code)?.description;
    const { lastInsertRowid } = ajouter.run({
      universite,
      code: c.id,
      titre: c.titre,
      titreFr: fiche?.titre.fr ?? null,
      titrePublie: c.titreOriginal ?? c.titre,
      descriptionFr: fiche?.description?.fr ?? (lue?.langue === 'fr' ? (lue.texte ?? null) : null),
      descriptionEn: fiche?.description?.en ?? (lue?.langue === 'en' ? (lue.texte ?? null) : null),
      niveau: c.niveau,
      langues: c.langues?.join(',') ?? null,
      credits: c.credits,
      heures: c.heures,
      lien: c.lienDescription,
      source: c.source.url,
      consulteLe: c.source.consulteLe,
      nonCompare: c.comparaison === 'comparee' ? null : c.comparaison,
    });
    classer(lastInsertRowid, fiche);
    catalogue.delete(c.code);
  }
  // Cours du catalogue complet que le site n'affiche pas (Corée) : dans la base, sans lien.
  for (const c of catalogue.values()) {
    const { lastInsertRowid } = ajouter.run({
      universite,
      code: c.code,
      titre: c.titre.fr ?? c.titre.original,
      titreFr: c.titre.fr,
      titrePublie: c.titre.original,
      descriptionFr: c.description?.fr ?? null,
      descriptionEn: c.description?.en ?? null,
      niveau: c.niveau,
      langues: null,
      credits: c.credits,
      heures: c.heures && heures(c.heures.cours, c.heures.laboratoire),
      lien: c.description ? (c.sourceDescription ?? c.source).url : null,
      source: c.source.url,
      consulteLe: c.source.consulteLe,
      nonCompare: 'hors-du-site',
    });
    classer(lastInsertRowid, c);
  }
  // L'offre complète, si elle est collectée : les cours pas encore dans la base s'ajoutent, sans lien.
  const offre = lireOffre(universite);
  if (!offre) return;
  const connus = db.prepare('SELECT id AS rang, code AS id, titre_publie AS titre FROM cours WHERE universite = ?').all(universite) as { rang: number; id: string; titre: string }[];
  const rangs = new Map(connus.map((c) => [c.id, c.rang]));
  const idConnu = dejaConnus(connus);
  const ouvert = ouvertEnEchange(universite);
  const decrire = db.prepare('INSERT INTO offre VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const c of offre.cours) {
    const rang =
      rangs.get(idConnu(c)) ??
      ajouter.run({
        universite,
        code: c.id,
        titre: c.titre,
        titreFr: null,
        titrePublie: c.titre,
        descriptionFr: null,
        descriptionEn: null,
        niveau: c.niveau,
        langues: [c.anglais && 'en', c.francais && 'fr'].filter(Boolean).join(',') || null,
        credits: c.credits,
        heures: c.heures.some(Boolean) ? heures(...c.heures) : null,
        lien: c.lien ?? null,
        source: c.lien ?? offre.source.url,
        consulteLe: offre.source.consulteLe,
        nonCompare: 'hors-du-site',
      }).lastInsertRowid;
    decrire.run(rang, c.id, c.titreOriginal, c.departement, c.type, Number(c.deuxCycles), Number(c.anglais), c.sessions.join(','), Number(ouvert(c)));
  }
}

function remplirLiens(db: Base, universite: string): void {
  const cours = new Map(
    (db.prepare('SELECT code, id FROM cours WHERE universite = ?').all(universite) as { code: string; id: number }[]).map((c) => [c.code, c.id]),
  );
  const lien = db.prepare('INSERT INTO liens VALUES (@sigle, @cours, @pourcentage, @avis, @raison, @reluLe, @horsListe, @plusProche, @titreSeul, @compatibilite, @ordre, @moinsSur)');
  const notion = db.prepare('INSERT OR IGNORE INTO notions VALUES (?, ?, ?, ?)');
  const lienNotion = db.prepare('INSERT INTO liens_notions VALUES (?, ?, ?, ?, ?)');
  for (const c of lirePubliees(universite).correspondances) {
    const id = cours.get(c.coursHote);
    if (id === undefined) throw new Error(`${universite} : la correspondance ${c.sigle} vise un cours absent (${c.coursHote})`);
    lien.run({
      sigle: c.sigle,
      cours: id,
      pourcentage: c.pourcentage,
      avis: c.relecture?.jugement ?? null,
      raison: c.relecture?.raison ?? null,
      reluLe: c.relecture?.relueLe ?? null,
      horsListe: c.horsListe ? 1 : 0,
      plusProche: c.plusProche ? 1 : 0,
      titreSeul: c.titreSeul ? 1 : 0,
      compatibilite: c.compatibilite ?? null,
      ordre: c.ordre ?? null,
      moinsSur: c.moinsSur ? 1 : 0,
    });
    const couvertes = new Set(c.notionsCouvertes.map((n) => n.id));
    for (const [rang, n] of (c.notions ?? []).entries()) {
      notion.run(c.sigle, n.id, n.libelle, rang);
      lienNotion.run(c.sigle, id, n.id, Number(couvertes.has(n.id)), Number(n.trouvee));
    }
  }
}

/** Construit la base dans `chemin` (`:memory:` pour les tests) ; le fichier ne doit pas exister. */
export function construireBase(chemin: string): Base {
  const db = new Database(chemin);
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const universites = fichiersJson('cours-hotes').map((f) => f.replace(/^.*[\\/]|\.json$/g, '')).sort();
  db.transaction(() => {
    const ajouter = db.prepare('INSERT INTO universites VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const u of lire<Universite[]>(FICHIERS.universites())) {
      ajouter.run(u.id, u.nom, u.pays, u.coordonnees?.lat ?? null, u.coordonnees?.lng ?? null, u.moveOn.places?.texte ?? null, u.moveOn.gpa?.texte ?? null, u.moveOn.tests?.texte ?? null);
    }
    const categorie = db.prepare('INSERT INTO categories VALUES (?, ?)');
    for (const [cle, nom] of Object.entries(CATEGORIES)) categorie.run(cle, nom);
    remplirPoly(db);
    for (const u of universites) {
      remplirCours(db, u);
      remplirLiens(db, u);
    }
  })();
  return db;
}
