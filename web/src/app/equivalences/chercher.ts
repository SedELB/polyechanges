import type { CoursPolyResume, MotsDuCours } from '@shared/mvp';
import { contient, plat } from '../commun/texte';

export interface CoursAccueilTrouve {
  universite: string;
  code: string;
  titre: string;
  enFrancais: boolean;
}

/** Ce qui a fait trouver le cours, quand ce n'est ni son sigle ni son titre. */
export type Par = { genre: 'notion'; libelle: string } | ({ genre: 'accueil' } & CoursAccueilTrouve);

export interface Trouve {
  cours: CoursPolyResume;
  par: Par | null;
}

interface Entree {
  mots: string[];
  par: Par;
}

/** Les mots de chaque cours de Poly, prêts à être comparés à chaque lettre tapée. */
export type Index = ReadonlyMap<string, { titre: string[]; notions: Entree[]; accueil: Entree[] }>;

const motsDe = (t: string): string[] => plat(t).split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);
/** « CS.20006 » se cherche aussi « CS20006 ». */
const motsDuCode = (code: string): string[] => [...motsDe(code), plat(code).replace(/[^\p{L}\p{N}]/gu, '')];

export function indexer(fichier: Record<string, MotsDuCours>): Index {
  return new Map(
    Object.entries(fichier).map(([sigle, { titre, notions, accueil }]) => [
      sigle,
      {
        titre: motsDe(titre),
        notions: notions.map(([libelle, anglais]): Entree => ({ mots: [...motsDe(libelle), ...motsDe(anglais)], par: { genre: 'notion', libelle } })),
        accueil: accueil.map(([universite, code, titre, enFrancais]): Entree => ({
          mots: [...motsDe(titre), ...motsDuCode(code)],
          par: { genre: 'accueil', universite, code, titre, enFrancais: enFrancais === 1 },
        })),
      },
    ]),
  );
}

const IA = ['intelligence artificielle', 'artificial intelligence'] as const;
/** Les abréviations que tout le monde tape, et qu'aucune description n'écrit : en français, puis en anglais. */
const ABREGES: Record<string, readonly [string, string]> = {
  ia: IA,
  ai: IA,
  ml: ['apprentissage automatique', 'machine learning'],
  bd: ['bases donnees', 'databases'],
  os: ['systemes exploitation', 'operating systems'],
};

/** Le pluriel ne compte pas ; un mot d'une ou deux lettres (« C », « IA ») doit être entier. */
const repond = (mots: readonly string[], cherches: readonly string[]): boolean =>
  cherches.every((c) => {
    const debut = c.length > 3 ? c.replace(/[sx]$/, '') : c;
    return mots.some((m) => (c.length < 3 ? m === c : m.startsWith(debut)));
  });

/**
 * Les cours qui répondent, ceux dont le sigle ou le titre répond en premier, puis ceux dont une notion répond, puis ceux qui
 * ont un équivalent dont le code ou le titre répond. `garde` : les cours d'accueil que les filtres laissent voir.
 */
export function chercher(cours: readonly CoursPolyResume[], recherche: string, index: Index | null, garde: (a: CoursAccueilTrouve) => boolean = () => true): Trouve[] {
  const tapes = motsDe(recherche);
  const langues = tapes.some((m) => ABREGES[m]) ? [0, 1] : [0];
  const cherches = langues.map((l) => tapes.flatMap((m) => ABREGES[m]?.[l].split(' ') ?? m));
  const trouve = (mots: readonly string[]): boolean => tapes.length > 0 && cherches.some((c) => repond(mots, c));
  const debutSigle = plat(recherche.trim());
  // Un bout de mot suffit dans le titre, à partir de trois lettres : « ia » est dans « matériaux ».
  const dansLeTitre = (c: CoursPolyResume): boolean =>
    tapes.some((m) => m.length < 3) ? plat(c.sigle).startsWith(debutSigle) : contient(`${c.sigle} ${c.titre}`, recherche.trim());
  const directs: Trouve[] = [];
  const parNotion: Trouve[] = [];
  const parAccueil: Trouve[] = [];
  for (const c of cours) {
    const mots = index?.get(c.sigle);
    const siens = motsDe(`${c.sigle} ${c.titre}`);
    if (dansLeTitre(c) || trouve(siens) || trouve([...motsDe(c.sigle), ...(mots?.titre ?? [])])) {
      directs.push({ cours: c, par: null });
      continue;
    }
    const notion = mots?.notions.find((n) => trouve([...siens, ...n.mots]));
    if (notion) parNotion.push({ cours: c, par: notion.par });
    else {
      const accueil = mots?.accueil.find((a) => a.par.genre === 'accueil' && garde(a.par) && trouve(a.mots));
      if (accueil) parAccueil.push({ cours: c, par: accueil.par });
    }
  }
  return [...directs, ...parNotion, ...parAccueil];
}
