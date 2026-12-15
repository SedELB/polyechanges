import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { CoursGrille, Grille, PositionGrille, SectionVide, Source } from '../../../shared/mvp/index.js';
import { lireExigences } from './exigences.js';
import type { GrilleTelechargee } from './registreGrilles.js';

/**
 * Transcription d'une grille PDF. Les grilles de Poly n'ont pas de texte lisible par programme (images en
 * 2025-2026, dessins vectoriels en 2022-2024) : chaque grille est transcrite en regardant l'image de ses pages
 * (décision de l'utilisateur du 14 déc. 2026, pas d'OCR), puis ses PRE et CO sont contrôlés avec la page officielle.
 */
export const METHODE = "transcrit de l'image du PDF";

const colonne = z.strictObject({
  annee: z.number().int().min(1).max(5),
  trimestre: z.enum(['automne', 'hiver', 'ete']),
  /** En-tête de la colonne tel qu'il figure dans le PDF (`null` si le PDF n'en donne pas). */
  libelle: z.string().min(1).nullable(),
  /** Total de crédits indiqué par l'en-tête, s'il y en a un. */
  credits: z.number().nullable(),
});

const section = z.strictObject({
  colonne: z.string().nullable(),
  type: z.enum(['choix', 'specialises', 'orientations', 'projet-integrateur']),
  libelle: z.string().min(1),
  credits: z.number().nullable(),
});

const schema = z.strictObject({
  cohorte: z.string().regex(/^A\d{4}-H\d{4}$/),
  concentration: z.string().regex(/^[a-z0-9-]+$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  methode: z.literal(METHODE),
  /** Pages du PDF regardées pour cette transcription. */
  pages: z.array(z.number().int().positive()).min(1),
  transcritLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Titre de la grille tel qu'il figure dans le PDF. */
  titre: z.string().min(1),
  colonnes: z.record(z.string(), colonne),
  cours: z.array(
    z.strictObject({
      colonne: z.string(),
      /** « ST01-LOG » : écrit ainsi (sic) sur la grille Multimédia 2022. */
      sigle: z.string().regex(/^(?:[A-Z]{3}\d{4}[A-Z]{0,2}|STG?\d{2}-[A-Z]{3})$/),
      titre: z.string().min(1),
      /** `null` : la grille n'imprime aucun nombre de crédits (stage « (4 mois) » des grilles 2022-2024). */
      credits: z.number().min(0).nullable(),
      /** Triplet tel qu'écrit dans le PDF (ex. « 3 - 1.5 - 4.5 », « 3-1,5-4,5 ») ; `null` s'il n'y en a pas. */
      heures: z.string().nullable(),
      /** PRE et CO écrits comme sur la grille, sigles complets (« INF1015 et INF1600 », « 55 crédits »). */
      pre: z.string().nullable(),
      co: z.string().nullable(),
      /**
       * Grille d'où le cours est repris (« <cohorte>/<concentration> ») quand celle-ci ne le dessine pas et y renvoie
       * (ex. « Pour les autres cours consulter le cheminement de la filière classique ») : sa source est alors ce PDF-là.
       */
      origine: z.string().regex(/^A\d{4}-H\d{4}\/[a-z0-9-]+$/).optional(),
    }),
  ),
  sections: z.array(section),
  /**
   * « Orientations thématiques » : une grille par orientation dans le même PDF, au tronc commun identique ; seules
   * certaines sections changent. `sections` garde les sections communes, chaque orientation les siennes.
   */
  orientations: z
    .array(z.strictObject({ nom: z.string().min(1), page: z.number().int().positive(), sections: z.array(section) }))
    .optional(),
  /** Ce que la transcription a dû interpréter (sigles abrégés, flèches, note de bas de page…). */
  notes: z.array(z.string()),
});

export type Transcription = z.infer<typeof schema>;

export function lireTranscription(chemin: string): Transcription {
  return schema.parse(JSON.parse(readFileSync(chemin, 'utf8')));
}

/** Triplet horaire au format du contrat : sans espaces, virgule décimale → point (« 3-1,5-4,5 » → « 3-1.5-4.5 »). */
export function heuresContrat(heures: string | null): string | null {
  return heures === null ? null : heures.replace(/\s+/g, '').replace(/,/g, '.');
}

/**
 * Convertit une transcription au format du contrat, après avoir vérifié qu'elle porte sur la copie du registre.
 * Un cours repris d'une autre grille (`origine`) garde la source de cette grille-là.
 */
export function versGrille(t: Transcription, registre: readonly GrilleTelechargee[], programme: string): Grille {
  const pdfDe = (cohorte: string, concentration: string): GrilleTelechargee => {
    const g = registre.find((x) => x.cohorte === cohorte && x.concentration === concentration);
    if (!g) throw new Error(`Grille ${cohorte}/${concentration} absente du registre`);
    return g;
  };
  const pdf = pdfDe(t.cohorte, t.concentration);
  if (t.sha256 !== pdf.sha256) {
    throw new Error(`Transcription ${t.cohorte}/${t.concentration} : elle ne porte pas sur la copie du registre`);
  }
  const position = (cle: string): PositionGrille => {
    const c = t.colonnes[cle];
    if (!c) throw new Error(`Transcription ${t.cohorte}/${t.concentration} : colonne inconnue « ${cle} »`);
    return { annee: c.annee, trimestre: c.trimestre, libelle: c.libelle };
  };
  const sourceDe = (g: GrilleTelechargee): Source => ({ url: g.url, consulteLe: g.consulteLe });
  const source = sourceDe(pdf);
  const vus = new Set<string>();
  const cours = t.cours.map((c): CoursGrille => {
    if (vus.has(c.sigle)) throw new Error(`Transcription ${t.cohorte}/${t.concentration} : ${c.sigle} en double`);
    vus.add(c.sigle);
    return {
      sigle: c.sigle,
      titre: c.titre,
      credits: c.credits,
      heures: heuresContrat(c.heures),
      position: position(c.colonne),
      prealables: lireExigences(c.pre),
      corequis: lireExigences(c.co),
      source: c.origine === undefined ? source : sourceDe(pdfDe(...(c.origine.split('/') as [string, string]))),
    };
  });
  const versSection = (s: Transcription['sections'][number], prefixe = ''): SectionVide => ({
    type: s.type,
    libelle: `${prefixe}${s.libelle}`,
    credits: s.credits,
    position: s.colonne === null ? null : position(s.colonne),
  });
  // Les sections propres à une orientation thématique portent son nom en tête de libellé.
  const sectionsVides = [
    ...t.sections.map((s) => versSection(s)),
    ...(t.orientations ?? []).flatMap((o) => o.sections.map((s) => versSection(s, `${o.nom} — `))),
  ];
  return { programme, cohorte: t.cohorte, concentration: t.concentration, pdf: source, cours, sectionsVides };
}

/**
 * Colonnes dont la somme des crédits (cours et sections) ne donne pas le total de l'en-tête. Avec des orientations
 * thématiques, chaque orientation est vérifiée avec ses propres sections (colonne « <orientation> : <colonne> »).
 */
export function ecartsDeTotaux(t: Transcription): { colonne: string; entete: number; somme: number }[] {
  const variantes = t.orientations?.length
    ? t.orientations.map((o) => ({ prefixe: `${o.nom} : `, sections: [...t.sections, ...o.sections] }))
    : [{ prefixe: '', sections: t.sections }];
  const ecarts: { colonne: string; entete: number; somme: number }[] = [];
  for (const v of variantes) {
    for (const [cle, c] of Object.entries(t.colonnes)) {
      if (c.credits === null) continue;
      const somme =
        t.cours.filter((x) => x.colonne === cle).reduce((s, x) => s + (x.credits ?? 0), 0) +
        v.sections.filter((x) => x.colonne === cle).reduce((s, x) => s + (x.credits ?? 0), 0);
      if (somme !== c.credits) ecarts.push({ colonne: `${v.prefixe}${cle}`, entete: c.credits, somme });
    }
  }
  return ecarts;
}
