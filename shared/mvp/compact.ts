/**
 * Forme abrégée des correspondances, pour les fichiers que le site télécharge : les notions d'un cours de Poly et la
 * charge de chaque cours n'y sont écrites qu'une fois. `developper(abreger(f, …))` redonne exactement `f`.
 */
import type { ChargeCours, Correspondance, DateIso, FichierCorrespondances, NotionCours, Relecture } from './contrat.js';

interface PaireAbregee {
  sigle: string;
  coursHote: string;
  /** Rang, dans `poly[sigle].notions`, des notions couvertes. */
  couvertes: number[];
  /** Rang des notions trouvées (`NotionVue.trouvee`). */
  trouvees?: number[];
  moinsSur?: true;
  horsListe?: true;
  plusProche?: true;
  titreSeul?: true;
  compatibilite?: number;
  ordre?: number;
  relecture: Relecture | null;
}

/** Fichiers : `correspondances/<universite>.json` et `correspondances-choix/<universite>.json`. */
export interface FichierCorrespondancesAbrege {
  universite: string;
  critere: string;
  calculeLe: DateIso;
  poly: Record<string, { charge: ChargeCours; notions: NotionCours[] }>;
  hotes: Record<string, ChargeCours>;
  paires: PaireAbregee[];
}

/** `notionsDe` : toutes les notions d'un cours de Poly, dans leur ordre ; celui des deux listes de chaque paire en découle. */
export function abreger(f: FichierCorrespondances, notionsDe: (sigle: string) => NotionCours[]): FichierCorrespondancesAbrege {
  const poly: FichierCorrespondancesAbrege['poly'] = {};
  const hotes: FichierCorrespondancesAbrege['hotes'] = {};
  const paires = f.correspondances.map((c): PaireAbregee => {
    poly[c.sigle] ??= { charge: c.poly, notions: notionsDe(c.sigle) };
    hotes[c.coursHote] ??= c.hote;
    const rang = new Map(poly[c.sigle].notions.map((n, i) => [n.id, i]));
    return {
      sigle: c.sigle,
      coursHote: c.coursHote,
      couvertes: c.notionsCouvertes.map((n) => rang.get(n.id)!),
      ...(c.notions && { trouvees: c.notions.filter((n) => n.trouvee).map((n) => rang.get(n.id)!) }),
      ...(c.moinsSur && { moinsSur: c.moinsSur }),
      ...(c.horsListe && { horsListe: c.horsListe }),
      ...(c.plusProche && { plusProche: c.plusProche }),
      ...(c.titreSeul && { titreSeul: c.titreSeul }),
      ...(c.compatibilite !== undefined && { compatibilite: c.compatibilite }),
      ...(c.ordre !== undefined && { ordre: c.ordre }),
      relecture: c.relecture,
    };
  });
  return { universite: f.universite, critere: f.critere, calculeLe: f.calculeLe, poly, hotes, paires };
}

export function developper(f: FichierCorrespondancesAbrege): FichierCorrespondances {
  const correspondances = f.paires.map(({ couvertes, trouvees, ...p }): Correspondance => {
    const { charge, notions } = f.poly[p.sigle];
    const dansLePourcentage = new Set(couvertes);
    return {
      ...p,
      pourcentage: p.titreSeul ? 0 : (couvertes.length / notions.length) * 100,
      notionsCouvertes: couvertes.map((i) => notions[i]),
      notionsManquantes: p.titreSeul ? [] : notions.filter((_, i) => !dansLePourcentage.has(i)),
      ...(trouvees && { notions: notions.map((n, i) => ({ ...n, trouvee: trouvees.includes(i) })) }),
      poly: charge,
      hote: f.hotes[p.coursHote],
    };
  });
  return { universite: f.universite, critere: f.critere, calculeLe: f.calculeLe, correspondances };
}
