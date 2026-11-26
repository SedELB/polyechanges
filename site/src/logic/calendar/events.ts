import type { HostTerm, Provenance, TermDates, University, UniversityFact } from '../../../../shared/types';
import { GUIDE_SECTIONS, guideProvenance, type GuideSection } from '../../content/guide/guide';
import { formatDay } from '../format';
import type { CalendarEvent } from './ics';

/*
 * Événements du calendrier exporté. Chaque date vient d'un fait sourcé : une période de dépôt lue mot pour mot dans
 * un extrait du guide des échanges, ou une date de trimestre publiée par l'université avec sa source. Une date sans
 * source, ou dont l'extrait n'a plus été retrouvé, n'est pas exportée.
 */

const MONTHS: Readonly<Record<string, number>> = {
  janvier: 1,
  février: 2,
  mars: 3,
  avril: 4,
  mai: 5,
  juin: 6,
  juillet: 7,
  août: 8,
  septembre: 9,
  octobre: 10,
  novembre: 11,
  décembre: 12,
};

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Période écrite dans un extrait : « du 4 au 18 janvier 2027 », « du 30 avril au 17 mai 2027 ».
 * null si l'extrait n'en donne pas une complète (jours, mois et année).
 */
export function parseDepositPeriod(quote: string): { start: string; end: string } | null {
  const m = /du (\d{1,2})(?:er)?(?: ([a-zéû]+))? au (\d{1,2})(?:er)? ([a-zéû]+) (\d{4})/.exec(quote);
  if (!m) return null;
  const endMonth = MONTHS[m[4]!];
  const startMonth = m[2] === undefined ? endMonth : MONTHS[m[2]];
  if (endMonth === undefined || startMonth === undefined) return null;
  const year = Number(m[5]);
  // Une période qui commence en décembre et finit en janvier commence l'année d'avant.
  const startYear = startMonth > endMonth ? year - 1 : year;
  return { start: `${startYear}-${pad(startMonth)}-${pad(Number(m[1]))}`, end: `${year}-${pad(endMonth)}-${pad(Number(m[3]))}` };
}

function sourceText(p: Provenance): string {
  return `Source : ${p.url} (consultée le ${formatDay(p.retrievedAt.slice(0, 10))}), extrait : « ${p.quote} »`;
}

const NOTICE = 'Exporté de Polyéchanges, site étudiant non officiel : vérifie la date sur sa source.';

/** Périodes de dépôt de la demande d'échange publiées dans le guide, chacune avec son extrait. */
export function depositEvents(sections: readonly GuideSection[] = GUIDE_SECTIONS): CalendarEvent[] {
  return sections
    .flatMap((s) => s.facts)
    .flatMap((fact): CalendarEvent[] => {
      if (!fact.quote.includes('période de dépôt')) return [];
      const period = parseDepositPeriod(fact.quote);
      if (!period) return [];
      const provenance = guideProvenance(fact);
      return [
        {
          uid: `depot-${period.start}-${period.end}@polyechanges`,
          ...period,
          summary: 'Période de dépôt de la demande d’échange',
          description: [fact.text, sourceText(provenance), NOTICE].join('\n'),
          url: provenance.url,
        },
      ];
    });
}

const TERM_LABEL: Record<HostTerm, string> = { fall: 'd’automne', spring: 'de printemps' };
const DATE_LABEL: Record<keyof TermDates, string> = {
  start: 'début du trimestre',
  end: 'fin du trimestre',
  examsEnd: 'fin des examens',
};

/** Dates du trimestre d'accueil publiées par l'université : seulement celles qui ont une source. */
export function termEvents(university: University, term: HostTerm): CalendarEvent[] {
  const dates = university.terms[term];
  if (!dates) return [];
  return (Object.keys(DATE_LABEL) as (keyof TermDates)[]).flatMap((key): CalendarEvent[] => {
    const day = dates[key];
    const provenance = university.provenance[`terms.${term}.${key}` as UniversityFact];
    if (day === null || !provenance || provenance.stale) return [];
    return [
      {
        uid: `${university.id}-${term}-${key}@polyechanges`,
        start: day,
        summary: `${university.name} : ${DATE_LABEL[key]} ${TERM_LABEL[term]}`,
        description: [sourceText(provenance), NOTICE].join('\n'),
        url: provenance.url,
      },
    ];
  });
}
