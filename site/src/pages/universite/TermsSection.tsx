import type { HostTerm, University } from '../../../../shared/types';
import { FactSource } from '../../components/FactSource';
import { formatDay } from '../../logic/format';
import { UNIVERSITY_FACT_ROWS, type UniversityStats } from '../../logic/universities/stats';
import { Section } from '../../ui';
import { countOf, lowerFirst } from '../universites/format';
import { HOST_TERMS, TERM_DATE_ROWS, outdatedWarning, periodText, publishedDates, termFact } from './terms';

/** Libellé de la source d’une date, repris de la fiche : « début du trimestre d’automne ». */
function sourceLabel(host: HostTerm, key: (typeof TERM_DATE_ROWS)[number]['key']): string {
  const fact = termFact(host, key);
  return lowerFirst(UNIVERSITY_FACT_ROWS.find((row) => row.fact === fact)?.label ?? fact);
}

function TermCard({
  university,
  host,
  courses,
  today,
  listed,
}: {
  university: University;
  host: HostTerm;
  courses: number;
  today: Date;
  listed: boolean;
}) {
  const term = HOST_TERMS.find((t) => t.host === host)!;
  const dates = publishedDates(university.terms[host]);
  const period = periodText(dates);
  const warning = outdatedWarning(university, host, today);
  const titleId = `uni-trimestre-${host}`;
  return (
    <article className="card uni-term" aria-labelledby={titleId}>
      <header className="uni-term__head">
        <h3 id={titleId} className="uni-term__title">
          {term.title}
        </h3>
        <p className="uni-term__poly">Pour un départ de Poly {term.departure}</p>
      </header>
      {dates ? (
        <>
          {period && <p className="uni-term__period">{period}</p>}
          <dl className="uni-term__dates">
            {TERM_DATE_ROWS.map(({ key, label }) => {
              const day = dates[key];
              return (
                <div key={key} className="uni-term__date">
                  <dt>{label}</dt>
                  <dd>
                    {day === null ? (
                      <span className="uni-term__missing">non publiée</span>
                    ) : (
                      <>
                        {formatDay(day)}{' '}
                        <FactSource label={sourceLabel(host, key)} provenance={university.provenance[termFact(host, key)]} />
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
          {warning && <p className="uni-term__warning">{warning}</p>}
        </>
      ) : (
        <p className="uni-term__missing">Dates non publiées par l’université.</p>
      )}
      {listed && (
        <p className="uni-term__courses">
          {courses === 0
            ? 'Aucun cours répertorié à ce trimestre'
            : `${countOf(courses, 'cours répertorié', 'cours répertoriés')} à ce trimestre`}
        </p>
      )}
    </article>
  );
}

/** Trimestres d’accueil : dates publiées de l’automne et du printemps, chacune avec sa source, et dates à confirmer. */
export function TermsSection({ university, stats, today }: { university: University; stats: UniversityStats; today: Date }) {
  const listed = stats.status === 'ok' && stats.courses > 0;
  return (
    <Section id="trimestres" title="Trimestres d’accueil" tone="muted">
      <p className="uni-section__lead">
        Le trimestre d’automne de l’université accueille les départs d’automne de Poly ; son trimestre de printemps, les
        départs d’hiver.
      </p>
      <div className="uni-terms">
        <TermCard university={university} host="fall" courses={stats.fall} today={today} listed={listed} />
        <TermCard university={university} host="spring" courses={stats.spring} today={today} listed={listed} />
      </div>
      {listed && stats.termUnknown > 0 && (
        <p className="uni-section__note">
          {stats.termUnknown === stats.courses
            ? 'Aucun cours répertorié n’a de trimestre publié : l’offre de chaque trimestre est à vérifier dans le catalogue.'
            : `${countOf(stats.termUnknown, 'cours répertorié n’a', 'cours répertoriés n’ont')} pas de trimestre publié.`}
        </p>
      )}
    </Section>
  );
}
