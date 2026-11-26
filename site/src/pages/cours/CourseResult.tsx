import { countryShortName } from '../../logic/countries';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { HostCourseOut, MatchOut, PolyCourseOut } from '../../../../shared/siteData';
import type { SearchHit } from '../../logic/explorer/search';
import { CYCLE_LABEL, formatDay } from '../../logic/format';
import { LevelBadge } from '../../ui';
import { excerptAround } from './excerpt';
import { creditsLabel, languageLabel, sourceHost, termsLabel } from './format';
import { Highlight } from './Highlight';

/** Correspondances montrées d’emblée ; les autres s’affichent à la demande. */
export const MATCHES_SHOWN = 3;
/**
 * Sans mesure de la mise en page (ResizeObserver absent), longueur au-delà de laquelle une description est tenue
 * pour plus longue que ses deux lignes.
 */
const LONG_DESCRIPTION = 160;

/**
 * Description repliée sur deux lignes (à partir du premier mot cherché s’il est loin), avec « Lire la suite » quand
 * elle dépasse ; dépliée, elle garde ses retours à la ligne.
 */
function Description({ course, tokens }: { course: HostCourseOut; tokens: readonly string[] }) {
  const text = course.description.trim();
  const id = `cours-${course.id}-description`;
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(() => text.length > LONG_DESCRIPTION);
  const ref = useRef<HTMLParagraphElement>(null);
  const excerpt = useMemo(() => excerptAround(text, tokens), [text, tokens]);

  // Repliée, la description dépasse-t-elle ses deux lignes ? Mesuré, et de nouveau quand la largeur change.
  useLayoutEffect(() => {
    const el = ref.current;
    if (open || !el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, excerpt]);

  if (text === '') return <p className="cours-desc cours-desc--missing">Description non publiée par l’université.</p>;
  return (
    <div className="cours-desc">
      <p id={id} ref={ref} className="cours-desc__text" data-open={open ? 'true' : undefined}>
        <Highlight text={open ? text : excerpt.text} tokens={tokens} />
      </p>
      {(open || overflows || excerpt.cut) && (
        <button type="button" className="cours-desc__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? 'Réduire' : 'Lire la suite'}
          <span className="visually-hidden">{` : description de ${course.code}`}</span>
        </button>
      )}
      {course.descriptionsDated !== undefined && (
        <p className="cours-desc__dated">{`Description tirée du catalogue ${course.descriptionsDated}.`}</p>
      )}
    </div>
  );
}

/** Correspondances probables avec les cours de Poly : niveau et part du contenu couverte. */
function Matches({ course, matches, polyCourseBySigle }: { course: HostCourseOut; matches: readonly MatchOut[]; polyCourseBySigle: ReadonlyMap<string, PolyCourseOut> }) {
  const [all, setAll] = useState(false);
  const listId = `cours-${course.id}-correspondances`;
  const shown = all ? matches : matches.slice(0, MATCHES_SHOWN);
  const hidden = matches.length - MATCHES_SHOWN;
  return (
    <div className="cours-matches">
      <h4 className="cours-matches__title">
        {matches.length > 1 ? `${matches.length} correspondances probables avec Poly` : 'Correspondance probable avec Poly'}
      </h4>
      <ul id={listId} className="cours-matches__list">
        {shown.map((match) => {
          const poly = polyCourseBySigle.get(match.polySigle);
          return (
            <li key={match.polySigle} className="cours-match">
              <span className="cours-match__poly">
                <strong className="cours-match__sigle">{match.polySigle}</strong>
                {poly ? <span className="cours-match__title">{poly.title}</span> : null}
              </span>
              <span className="cours-match__level">
                <span className="visually-hidden">niveau </span>
                <LevelBadge level={match.level} />
                <span className="cours-match__score">{`contenu couvert à ${Math.round(match.contentScore * 100)} %`}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <button type="button" className="cours-matches__more" aria-expanded={all} aria-controls={listId} onClick={() => setAll(!all)}>
          {all ? 'Masquer les autres correspondances' : hidden > 1 ? `Voir les ${hidden} autres correspondances` : 'Voir l’autre correspondance'}
        </button>
      )}
    </div>
  );
}

/**
 * Un cours d’accueil trouvé : code et titre (mots cherchés surlignés), université et pays, cycle, crédits,
 * trimestres et langue, extrait de la description, correspondances avec Poly et source.
 */
export function CourseResult({
  hit,
  tokens,
  polyCourseBySigle,
}: {
  hit: SearchHit;
  tokens: readonly string[];
  polyCourseBySigle: ReadonlyMap<string, PolyCourseOut>;
}) {
  const { course, university, matches } = hit;
  const titleId = `cours-${course.id}-titre`;
  const host = sourceHost(course.sourceUrl);
  return (
    <article className="cours-result" aria-labelledby={titleId} tabIndex={-1}>
      <div className="cours-result__head">
        <h3 id={titleId} className="cours-result__title">
          <span className="cours-result__code">
            <Highlight text={course.code} tokens={tokens} />
          </span>{' '}
          <span className="cours-result__name">
            <Highlight text={course.title} tokens={tokens} />
          </span>
        </h3>
        <p className="cours-result__university">
          <Highlight text={university.name} tokens={tokens} />
          <span className="cours-result__country">{countryShortName(university.countryCode)}</span>
        </p>
      </div>
      <dl className="cours-facts">
        <div className="cours-facts__item">
          <dt>Cycle</dt>
          <dd className="cycle" data-cycle={course.level}>
            {CYCLE_LABEL[course.level]}
          </dd>
        </div>
        <div className="cours-facts__item">
          <dt>Crédits</dt>
          <dd data-unknown={course.credits === null ? 'true' : undefined}>{creditsLabel(course.credits, university.creditSystem)}</dd>
        </div>
        <div className="cours-facts__item">
          <dt>Trimestre</dt>
          <dd data-unknown={course.terms.length === 0 ? 'true' : undefined}>{termsLabel(course.terms)}</dd>
        </div>
        <div className="cours-facts__item">
          <dt>Langue</dt>
          <dd data-unknown={course.language === 'en' ? undefined : 'true'}>{languageLabel(course.language)}</dd>
        </div>
      </dl>
      <Description course={course} tokens={tokens} />
      {matches.length > 0 && <Matches course={course} matches={matches} polyCourseBySigle={polyCourseBySigle} />}
      <p className="cours-result__source">
        {'Source : '}
        <a href={course.sourceUrl} target="_blank" rel="noreferrer" className="cours-result__link">
          {host ?? 'page du cours'}
          <span className="visually-hidden">{` : page de ${course.code} (nouvel onglet)`}</span>
        </a>
        {' · '}
        <span className="cours-result__date">
          {`relevé le ${formatDay(course.collectedAt)}`}
          {course.publishedOn !== undefined && `, tel que publié le ${formatDay(course.publishedOn)}`}
        </span>
      </p>
    </article>
  );
}
