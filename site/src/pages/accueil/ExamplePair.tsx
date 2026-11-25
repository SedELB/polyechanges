import { countryName } from '../../logic/countries';
import { useMemo } from 'react';
import type { SiteData } from '../../../../shared/siteData';
import type { Workload } from '../../../../shared/types';
import { formatDay } from '../../logic/format';
import { Link } from '../../router';
import { LevelBadge } from '../../ui';
import { notionCounts, strongestPair, type HomePair } from './figures';
import { ExternalIcon, PairIcon } from './icons';

export const EXAMPLE_TITLE_ID = 'accueil-exemple-titre';

/** Message quand les données tardent : chargement lent ou échoué, l’accueil ne peut pas savoir lequel. */
export const LATE_DATA_TEXT = 'Les données tardent à arriver : recharge la page si l’exemple et les chiffres ne s’affichent pas.';

/** Verdict de charge, après « Charge de travail ». */
const WORKLOAD_VERDICT: Record<Workload, string> = {
  conforme: 'conforme à celle de Poly',
  trop_legere: 'plus légère qu’à Poly',
  trop_lourde: 'plus lourde qu’à Poly',
  inconnue: 'inconnue : crédits ou heures non publiés',
};

/** Jauge des notions : une case par notion de la grille, pleine si elle est trouvée. Le texte voisin dit le compte. */
function NotionGauge({ found, total }: { found: number; total: number }) {
  if (total === 0 || total > 24) return null;
  return (
    <span className="accueil-example__gauge" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="accueil-example__cell" data-found={i < found ? 'true' : undefined} />
      ))}
    </span>
  );
}

function PairBody({ pair }: { pair: HomePair }) {
  const { match, poly, course, university } = pair;
  const { found, total } = notionCounts(match);
  const country = countryName(university.countryCode);
  return (
    <>
      <div className="accueil-example__courses">
        <div className="accueil-example__course">
          <p className="accueil-example__where">Cours de Poly</p>
          <p className="accueil-example__code">{poly.sigle}</p>
          <p className="accueil-example__name">{poly.title}</p>
        </div>
        <span className="accueil-example__link" aria-hidden="true">
          <PairIcon className="accueil-example__link-icon" />
        </span>
        <div className="accueil-example__course">
          <p className="accueil-example__where">{`Cours d’accueil · ${country}`}</p>
          <p className="accueil-example__code">{course.code}</p>
          <p className="accueil-example__name" lang={course.language === 'en' ? 'en' : undefined}>
            {course.title}
          </p>
          <p className="accueil-example__university" lang="en">
            {university.name}
          </p>
        </div>
      </div>
      <dl className="accueil-example__facts">
        <div className="accueil-example__fact">
          <dt>Niveau</dt>
          <dd>
            <LevelBadge level={match.level} />
          </dd>
        </div>
        <div className="accueil-example__fact">
          <dt>Contenu</dt>
          <dd>
            <span className="accueil-example__count">{`${found} notions sur ${total}`}</span>
            <NotionGauge found={found} total={total} />
          </dd>
        </div>
        <div className="accueil-example__fact">
          <dt>Charge de travail</dt>
          <dd>{WORKLOAD_VERDICT[match.workload] ?? match.workload}</dd>
        </div>
      </dl>
      <div className="accueil-example__foot">
        <p className="small accueil-example__source">
          Source :{' '}
          <a href={course.sourceUrl} target="_blank" rel="noreferrer" className="accueil-external">
            {`${course.code}, page du cours`}{' '}
            <span className="visually-hidden">(nouvel onglet)</span>
            <ExternalIcon className="accueil-external__icon" />
          </a>
          {', collecté le '}
          <span className="accueil-nowrap">{formatDay(course.collectedAt)}</span>
        </p>
        <Link to="/methode" className="link-arrow accueil-example__method">
          Comment le niveau est calculé
        </Link>
      </div>
    </>
  );
}

/** Silhouette de la carte pendant le chargement des données : mêmes blocs, sans texte. */
function PairPlaceholder() {
  return (
    <div className="accueil-example__placeholder" aria-hidden="true">
      <div className="accueil-example__courses">
        <div className="accueil-example__course">
          <span className="accueil-skeleton accueil-skeleton--label" />
          <span className="accueil-skeleton accueil-skeleton--code" />
          <span className="accueil-skeleton accueil-skeleton--text" />
        </div>
        <span className="accueil-example__link">
          <PairIcon className="accueil-example__link-icon" />
        </span>
        <div className="accueil-example__course">
          <span className="accueil-skeleton accueil-skeleton--label" />
          <span className="accueil-skeleton accueil-skeleton--code" />
          <span className="accueil-skeleton accueil-skeleton--text" />
          <span className="accueil-skeleton accueil-skeleton--label" />
        </div>
      </div>
      <div className="accueil-example__facts">
        <span className="accueil-skeleton accueil-skeleton--fact" />
        <span className="accueil-skeleton accueil-skeleton--fact" />
        <span className="accueil-skeleton accueil-skeleton--fact" />
      </div>
      <div className="accueil-example__foot">
        <span className="accueil-skeleton accueil-skeleton--text" />
        <span className="accueil-skeleton accueil-skeleton--label" />
      </div>
    </div>
  );
}

/**
 * Exemple réel : la correspondance la plus forte des données, avec ses deux cours, son niveau, ses notions, sa charge
 * et sa source. Une silhouette tient sa place tant que les données chargent ; si elles tardent (`late`), un message
 * l’explique, dans une zone annoncée par les lecteurs d’écran.
 */
export function ExamplePair({ data, late = false }: { data: SiteData | null; late?: boolean }) {
  const pair = useMemo(() => (data ? strongestPair(data) : null), [data]);
  return (
    <section className="accueil-example" aria-labelledby={EXAMPLE_TITLE_ID} aria-busy={data === null ? 'true' : undefined}>
      <div className="accueil-example__head">
        <h2 id={EXAMPLE_TITLE_ID} className="accueil-example__title">
          Exemple réel
        </h2>
        <p className="small accueil-example__subtitle">La correspondance la plus forte des données</p>
      </div>
      {data === null ? (
        <>
          <p className={late ? 'notice accueil-example__late' : 'visually-hidden'} role="status">
            {late ? LATE_DATA_TEXT : 'Chargement de l’exemple…'}
          </p>
          <PairPlaceholder />
        </>
      ) : pair ? (
        <PairBody pair={pair} />
      ) : (
        <p className="accueil-example__empty">Aucune correspondance n’est proposée dans les données actuelles.</p>
      )}
    </section>
  );
}
