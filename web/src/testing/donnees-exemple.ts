/**
 * Données d'exemple RÉSERVÉES AUX TESTS : fictives, jamais servies par `npm run dev` ni copiées dans le site
 * (elles ne sont pas dans `web/public/`). Typées par le contrat `shared/mvp` : un changement du contrat qui les
 * rend invalides fait échouer la compilation des tests.
 */
import { abreger } from '@shared/mvp';
import type {
  Cohorte,
  Correspondance,
  FichierCorrespondances,
  FichierCorrespondancesAbrege,
  FichierCoursHotes,
  Grille,
  JugementRelecture,
  Programme,
  Source,
  Universite,
} from '@shared/mvp';

const SOURCE: Source = { url: 'https://example.org/exemple', consulteLe: '2000-01-01' };

export const PROGRAMMES: Programme[] = [
  { code: 'EXA', nom: 'Programme d’exemple A', statut: 'actif', source: SOURCE },
  { code: 'EXB', nom: 'Programme d’exemple B', statut: 'en-construction', source: SOURCE },
];

export const COHORTES: Cohorte[] = [
  {
    id: 'A2000-H2001',
    libelle: 'Cohorte d’exemple',
    concentrations: [{ id: 'exemple', nom: 'Concentration d’exemple' }],
    source: SOURCE,
  },
];

export const GRILLE: Grille = {
  programme: 'EXA',
  cohorte: 'A2000-H2001',
  concentration: 'exemple',
  pdf: SOURCE,
  cours: [
    {
      sigle: 'EXM1000',
      titre: 'Cours d’exemple 1',
      credits: 3,
      heures: null,
      position: { annee: 1, trimestre: 'automne', libelle: null },
      prealables: [],
      corequis: [],
      source: SOURCE,
    },
    {
      sigle: 'EXM2000',
      titre: 'Cours d’exemple 2',
      credits: 3,
      heures: null,
      position: { annee: 1, trimestre: 'hiver', libelle: null },
      prealables: [{ type: 'cours', sigles: ['EXM1000'] }, { type: 'credits', credits: 1 }],
      corequis: [],
      source: SOURCE,
    },
    {
      sigle: 'EXM3000',
      titre: 'Cours d’exemple 3',
      credits: 3,
      heures: null,
      position: { annee: 2, trimestre: 'automne', libelle: null },
      prealables: [],
      corequis: [{ type: 'cours', sigles: ['EXM2000'] }],
      source: SOURCE,
    },
  ],
  sectionsVides: [{ type: 'choix', libelle: 'Section d’exemple', credits: null, position: null }],
};

export const UNIVERSITES: Universite[] = [
  {
    id: 'exemple-aa',
    nom: 'Université d’exemple AA',
    pays: 'AA',
    coordonnees: null,
    moveOn: { places: { texte: 'Texte d’exemple', source: SOURCE }, gpa: null, tests: null, candidats: null },
  },
  {
    id: 'exemple-bb',
    nom: 'Université d’exemple BB',
    pays: 'BB',
    coordonnees: null,
    moveOn: { places: null, gpa: null, tests: null, candidats: null },
  },
];

export const COURS_HOTES: FichierCoursHotes = {
  universite: 'exemple-aa',
  cours: [
    { id: 'h1', code: 'H1', titre: 'Cours hôte d’exemple 1', credits: null, heures: null, lienDescription: null, niveau: null, comparaison: 'description-absente', descriptionGenerale: false, source: SOURCE },
    { id: 'h2', code: 'H2', titre: 'Cours hôte d’exemple 2', credits: null, heures: null, lienDescription: null, niveau: null, comparaison: 'description-absente', descriptionGenerale: false, source: SOURCE },
  ],
};

function paire(sigle: string, coursHote: string, couvertes: number, manquantes: number, jugement: JugementRelecture | null): Correspondance {
  const notion = (i: number) => ({ id: `n${i}`, libelle: `Notion d’exemple ${i}` });
  return {
    sigle,
    coursHote,
    pourcentage: (couvertes / (couvertes + manquantes)) * 100,
    notionsCouvertes: Array.from({ length: couvertes }, (_, i) => notion(i)),
    notionsManquantes: Array.from({ length: manquantes }, (_, i) => notion(couvertes + i)),
    poly: { credits: 3, heures: null },
    hote: { credits: null, heures: null },
    relecture: jugement && { jugement, raison: 'Raison d’exemple.', relueLe: '2000-01-01' },
  };
}

/** L'avis décide, pas le % : une bonne paire à 25 %, et une paire à 100 % pas encore relue. */
export const CORRESPONDANCES: FichierCorrespondances = {
  universite: 'exemple-aa',
  critere: 'exemple',
  calculeLe: '2000-01-01',
  correspondances: [
    paire('EXM1000', 'h1', 3, 1, 'elevee'), // 75 %
    paire('EXM1000', 'h2', 2, 2, 'faible'), // 50 %
    paire('EXM2000', 'h1', 1, 3, 'moyenne'), // 25 %
    paire('EXM2000', 'h2', 4, 0, null), // 100 %
    { ...paire('EXM3000', 'h1', 2, 1, 'moyenne'), horsListe: true }, // 66,7 %
  ],
};

/** Le fichier que le site lit : la forme abrégée de ces correspondances. */
export const abrege = (f: FichierCorrespondances): FichierCorrespondancesAbrege =>
  abreger(f, (sigle) => {
    const p = f.correspondances.find((c) => c.sigle === sigle)!;
    return [...p.notionsCouvertes, ...p.notionsManquantes];
  });
