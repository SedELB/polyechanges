import type { Correspondance, CoursHote, CoursOffert, JugementRelecture } from '@shared/mvp';
import type { NomIcone } from '../commun/icone';

export const NIVEAU: Record<NonNullable<CoursHote['niveau']>, string> = {
  'premier-cycle': 'Premier cycle',
  'cycles-superieurs': 'Cycles supérieurs',
};

const LANGUES = { en: 'anglais', fr: 'français' } as const;
/** Les langues annoncées d'un cours de la liste officielle. */
export const languesOffertes = ({ anglais, francais }: Pick<CoursOffert, 'anglais' | 'francais'>): NonNullable<CoursHote['langues']> => [
  ...(anglais ? (['en'] as const) : []),
  ...(francais ? (['fr'] as const) : []),
];
/** « anglais ou français », ou `null` quand la page ne le dit pas. */
export const langueDuCours = (langues: CoursHote['langues']): string | null => langues?.map((l) => LANGUES[l]).join(' ou ') ?? null;

interface Avis {
  /** En tête d'une paire. */
  texte: string;
  /** Un mot, dans une liste. */
  court: string;
  ton: string;
  icone: NomIcone;
}

export const AVIS: Record<JugementRelecture, Avis> = {
  elevee: { texte: 'Équivalence élevée', court: 'élevée', ton: 'succes', icone: 'valide' },
  moyenne: { texte: 'Équivalence moyenne', court: 'moyenne', ton: 'succes', icone: 'valide' },
  faible: { texte: 'Équivalence faible', court: 'faible', ton: 'alerte', icone: 'alerte' },
  'pas-equivalent': { texte: 'Équivalence très faible', court: 'très faible', ton: 'secondaire', icone: 'fermer' },
};
const NON_RELU: Avis = { texte: 'Non relu', court: 'non relu', ton: 'secondaire', icone: 'aide' };

/** Avis de la relecture, ou « Non relu ». */
export const avisRelecture = (p: Correspondance): Avis => (p.relecture ? AVIS[p.relecture.jugement] : NON_RELU);
export const avisCourt = (p: Correspondance): string => avisRelecture(p).court;

/** Un cours du catalogue que les listes de cours donnés en 2026 ne nomment pas. */
export const HORS_LISTE =
  'Au catalogue, mais absent des listes de cours de 2026. Vérifie qu’il se donne pendant ton échange.';
