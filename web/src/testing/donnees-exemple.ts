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
  CoursOption,
  FichierCoursHotes,
  FichierOptions,
  Grille,
  JugementRelecture,
  ListeCours,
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

/** La même grille avec des cours de 12 crédits : un seul en échange suffit pour choisir une université. */
export const GRILLE_LOURDE: Grille = { ...GRILLE, cours: GRILLE.cours.map((c) => ({ ...c, credits: 12 })) };

export const UNIVERSITES: Universite[] = [
  {
    id: 'exemple-aa',
    nom: 'Université d’exemple AA',
    pays: 'AA',
    coordonnees: null,
    moveOn: { programmes: null, places: { texte: 'Texte d’exemple', source: SOURCE }, gpa: null, tests: null, candidats: null },
  },
  {
    id: 'exemple-bb',
    nom: 'Université d’exemple BB',
    pays: 'BB',
    coordonnees: null,
    moveOn: { programmes: null, places: null, gpa: null, tests: null, candidats: null },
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
    notions: Array.from({ length: couvertes + manquantes }, (_, i) => ({ ...notion(i), trouvee: i < couvertes })),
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

const option = (sigle: string, reste: Partial<CoursOption> = {}): CoursOption => ({
  sigle, titre: `Cours au choix ${sigle}`, credits: 3, heures: null, prealables: [], corequis: [], exigencesNonLues: [],
  lien: `https://example.org/${sigle}`, comparaison: 'comparee', ...reste,
});
const liste = (id: string, groupe: string, intitule: string | null, sigles: string[], autres: string[] = []): ListeCours => ({ id, groupe, intitule, sigles, autres });
const hiver = { annee: 2, trimestre: 'hiver', libelle: 'Trimestre 4' } as const;

/** La grille d'exemple, avec des cases à remplir : liste fermée, orientation (deux fois), choix libre, projet, et rien de publié. */
export const GRILLE_A_REMPLIR: Grille = {
  ...GRILLE,
  sectionsVides: [
    { type: 'specialises', libelle: 'Cours spécialisés — Suggestion : 6 cr.', credits: 6, position: hiver },
    { type: 'orientations', libelle: 'Orientation — Suggestion : 3 / 6 cr.', credits: 3, position: { ...hiver, annee: 3 } },
    { type: 'orientations', libelle: 'Orientation — Suggestion : 3 / 6 cr.', credits: 3, position: { ...hiver, annee: 4 } },
    { type: 'orientations', libelle: 'Gestion — Cours obligatoires', credits: 3, position: { ...hiver, annee: 4 } },
    { type: 'choix', libelle: '6 cr. au choix', credits: 6, position: null },
    { type: 'projet-integrateur', libelle: 'Projet intégrateur final', credits: 6, position: { ...hiver, annee: 4 } },
    { type: 'orientations', libelle: 'Maîtrise intégrée', credits: 12, position: null },
  ],
};

export const OPTIONS: FichierOptions = {
  programme: 'EXA',
  annee: '2026-2027',
  source: SOURCE,
  listes: [
    liste('spe', 'Cours spécialisés (15 crédits)', 'Cours au choix (6 crédits)', ['OPT1', 'OPT2', 'OPT3', 'EXM3000', 'OPT4']),
    liste('perso', 'Orientation personnalisée (12 crédits)', null, [], ['cours du baccalauréat offerts à Polytechnique Montréal']),
    liste('math-1', '3. Maths (12 crédits)', 'Cours communs', ['MAT1', 'MAT2']),
    liste('gestion-1', '4. Gestion ( 12 crédits)', 'Cours obligatoires (6 crédits)', ['GES1', 'GES2'], ['Cours 4-084-95 (HEC)']),
    liste('libre', 'Exemple (27 crédits)', 'Cours au choix (6 crédits)', [], ['cours du baccalauréat offerts à Polytechnique Montréal', 'cours hors établissement offerts via le BCI']),
    liste('projet', 'Exemple (27 crédits)', '6 crédits parmi les suivants', ['PRO1', 'PRO2']),
  ],
  cours: [
    option('OPT1', { prealables: [{ type: 'cours', sigles: ['EXM1000'] }, { type: 'credits', credits: 70 }] }),
    option('OPT2'),
    option('OPT3', { credits: 4, exigencesNonLues: ['MTH9999 ou l’équivalent'] }),
    option('OPT4'),
    option('EXM3000'),
    option('MAT1'),
    option('MAT2'),
    option('GES1'),
    option('GES2', { comparaison: 'orientation' }),
    option('PRO1', { titre: 'Projet final d’exemple', credits: 6, comparaison: 'projet-ou-stage' }),
    option('PRO2', { titre: 'Autre projet d’exemple', credits: 6, comparaison: 'projet-ou-stage' }),
  ],
  sections: [
    { concentration: 'exemple', type: 'specialises', libelle: 'Cours spécialisés — Suggestion : 6 cr.', listes: ['spe'] },
    { concentration: 'exemple', type: 'orientations', libelle: 'Orientation — Suggestion : 3 / 6 cr.', listes: ['perso', 'math-1', 'gestion-1'] },
    { concentration: 'exemple', type: 'orientations', libelle: 'Gestion — Cours obligatoires', listes: ['gestion-1'] },
    { concentration: 'exemple', type: 'choix', libelle: '6 cr. au choix', listes: ['libre'] },
    { concentration: 'exemple', type: 'projet-integrateur', libelle: 'Projet intégrateur final', listes: ['projet'] },
    { concentration: 'exemple', type: 'orientations', libelle: 'Maîtrise intégrée', listes: [] },
  ],
};
