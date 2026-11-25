import type { Workload } from '../../../../shared/types';
import { CYCLE_LABEL } from '../../logic/format';
import type { UniversityPair, UniversityStats } from '../../logic/universities/stats';
import { Callout, LevelBadge, Section } from '../../ui';
import { countOf, formatPercent } from '../universites/format';
import { LevelCounts, totalOf } from '../universites/LevelCounts';

/** Charge d’une paire, mêmes mots que le détail des paires de l’outil. */
export const WORKLOAD_LABEL: Record<Workload, string> = {
  conforme: 'Charge conforme',
  trop_legere: 'Charge insuffisante',
  trop_lourde: 'Charge plus lourde que celle de Poly',
  inconnue: 'Charge inconnue',
};

export const AUTOMATIC_LEVELS =
  'Niveaux calculés automatiquement à partir des descriptions et des titres publiés, sans vérification humaine. La personne coordonnatrice des échanges du département décide des équivalences, au moment du contrat d’études.';

function PairItem({ pair }: { pair: UniversityPair }) {
  const { poly, course, match } = pair;
  return (
    <li className="uni-pair">
      <div className="uni-pair__courses">
        <p className="uni-pair__course">
          <span className="uni-pair__side">Cours de Poly</span>
          <span className="uni-pair__code">{poly.sigle}</span>
          <span className="uni-pair__title">{poly.title}</span>
        </p>
        <span className="uni-pair__arrow" aria-hidden="true" />
        <p className="uni-pair__course">
          <span className="uni-pair__side">
            <span className="visually-hidden">correspond probablement à </span>Cours de l’université
          </span>
          <a href={course.sourceUrl} target="_blank" rel="noreferrer" className="uni-pair__code">
            {course.code}
            <span className="visually-hidden"> (page du cours, nouvel onglet)</span>
          </a>
          <span className="uni-pair__title" lang="en">
            {course.title}
          </span>
          <span className="uni-pair__cycle">{CYCLE_LABEL[course.level]}</span>
        </p>
      </div>
      <p className="uni-pair__meta">
        <LevelBadge level={match.level} />
        <span>Contenu couvert à {formatPercent(match.contentScore)}</span>
        <span>{WORKLOAD_LABEL[match.workload]}</span>
        {match.textUsed === 'titre' && <span>Titre seul comparé</span>}
      </p>
    </li>
  );
}

/** Les paires les plus fortes de l’université, avec le nombre de correspondances de chaque niveau. */
export function PairsSection({ stats, name }: { stats: UniversityStats; name: string }) {
  const total = totalOf(stats.matches);
  return (
    <Section id="correspondances" title="Correspondances les plus fortes" tone="muted">
      {total === 0 ? (
        <p className="uni-section__lead">
          {stats.status === 'ok'
            ? 'Aucun cours répertorié de cette université ne correspond probablement à un cours de Poly comparé.'
            : 'Sans liste de cours, aucune correspondance n’a pu être calculée.'}
        </p>
      ) : (
        <>
          <div className="uni-pairs__summary">
            <p className="uni-section__lead">
              {countOf(total, 'correspondance probable', 'correspondances probables')} entre les cours de Poly comparés et
              ceux de {name}, par niveau :
            </p>
            <LevelCounts counts={stats.matches} />
          </div>
          <ol className="uni-pairs" aria-label={`Les ${stats.bestPairs.length} correspondances les plus fortes, par niveau puis par contenu couvert`}>
            {stats.bestPairs.map((pair) => (
              <PairItem key={`${pair.poly.sigle}-${pair.course.id}`} pair={pair} />
            ))}
          </ol>
          <Callout tone="info">
            <p>{AUTOMATIC_LEVELS}</p>
          </Callout>
        </>
      )}
    </Section>
  );
}
