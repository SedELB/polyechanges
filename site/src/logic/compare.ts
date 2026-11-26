import type { PolyTerm, Provenance, University, Workload } from '../../../shared/types';
import { UNIVERSITY_FACT_ROWS, type DisplayedFact } from './universities/stats';
import type { ContractDraft } from './contract';
import { countryName } from './countries';
import { formatCredits, LEVEL_LABEL } from './format';
import { TERM_MAP, type RankedUniversity } from './rank';

/** Ce qu'affiche une case quand le fait n'est pas publié par sa source. */
export const NOT_PUBLISHED = 'non publié';

/** Une case du tableau : sa valeur et, pour un fait lu sur une page, la source de ce fait. */
export interface ComparisonCell {
  value: string;
  provenance?: Provenance;
}

export interface ComparisonRow {
  key: string;
  label: string;
  /** Une case par université, dans l'ordre donné. */
  cells: ComparisonCell[];
}

export interface ComparedUniversity {
  ranked: RankedUniversity;
  /** Ébauche de l'université (cours appariés et ajoutés à la main), pour les crédits et la charge. */
  draft: ContractDraft;
}

const WORKLOAD_SHORT: Record<Workload, string> = {
  conforme: 'conforme',
  trop_legere: 'insuffisante',
  trop_lourde: 'plus lourde que celle de Poly',
  inconnue: 'inconnue (crédits ou heures non publiés)',
};

const STATUS_TEXT: Record<Exclude<RankedUniversity['status'], 'ok'>, string> = {
  catalogue_non_public: 'catalogue non public',
  catalogue_non_lu: 'catalogue non lu cette année',
};

function factCell(university: University, fact: DisplayedFact): ComparisonCell {
  const value = UNIVERSITY_FACT_ROWS.find((row) => row.fact === fact)?.format(university) ?? null;
  return value === null ? { value: NOT_PUBLISHED } : { value, provenance: university.provenance[fact] };
}

/**
 * Tableau de comparaison de 2 ou 3 universités gardées, une colonne par université : couverture des cours choisis
 * et niveau de chaque paire, crédits et charge de l'ébauche, dates du trimestre d'accueil, langue, places,
 * candidatures et moyenne de l'entente MoveOn. Un fait absent des données s'affiche « non publié » : rien n'est
 * déduit ni complété.
 */
export function compareUniversities(items: readonly ComparedUniversity[], term: PolyTerm): ComparisonRow[] {
  const host = TERM_MAP[term];
  const termWord = host === 'fall' ? 'automne' : 'printemps';
  const sigles = items[0]?.ranked.pairs.map((p) => p.polySigle) ?? [];
  const row = (key: string, label: string, cell: (item: ComparedUniversity) => ComparisonCell): ComparisonRow => ({
    key,
    label,
    cells: items.map(cell),
  });
  const statusOf = ({ ranked }: ComparedUniversity) => (ranked.status === 'ok' ? null : STATUS_TEXT[ranked.status]);

  return [
    row('pays', 'Pays', ({ ranked }) => ({ value: countryName(ranked.university.countryCode) })),
    row('couverture', 'Cours couverts', (item) => ({
      value: statusOf(item) ?? `${item.ranked.covered} sur ${item.ranked.total}`,
    })),
    ...sigles.map((sigle) =>
      row(`paire-${sigle}`, sigle, (item) => {
        const status = statusOf(item);
        if (status) return { value: status };
        const best = item.ranked.pairs.find((p) => p.polySigle === sigle)?.best ?? null;
        return { value: best ? `${best.course.code} · ${LEVEL_LABEL[best.match.level]}` : 'aucun cours trouvé' };
      }),
    ),
    row('niveaux', 'Niveaux', ({ ranked }) => {
      const count = (level: keyof typeof LEVEL_LABEL) => ranked.pairs.filter((p) => p.best?.match.level === level).length;
      return { value: `${count('elevee')} élevée, ${count('moyenne')} moyenne, ${count('faible')} faible` };
    }),
    row('credits', 'Crédits Poly de l’ébauche', ({ draft }) => ({ value: formatCredits(draft.totalPolyCredits) })),
    row('charge', 'Charge du total', ({ draft }) => ({ value: WORKLOAD_SHORT[draft.workloadTotal] })),
    row('systeme', 'Système de crédits', ({ ranked }) => factCell(ranked.university, 'creditSystem')),
    row('debut', `Début du trimestre (${termWord})`, ({ ranked }) => factCell(ranked.university, `terms.${host}.start`)),
    row('fin', `Fin des examens (${termWord})`, ({ ranked }) => factCell(ranked.university, `terms.${host}.examsEnd`)),
    row('langue', 'Langue d’enseignement', ({ ranked }) => factCell(ranked.university, 'exchange.languages')),
    row('places', 'Places disponibles', ({ ranked }) => factCell(ranked.university, 'exchange.places')),
    row('candidatures', 'Candidatures reçues', ({ ranked }) => factCell(ranked.university, 'exchange.applications')),
    row('moyenne', 'Moyenne requise', ({ ranked }) => factCell(ranked.university, 'exchange.gpa')),
  ];
}
