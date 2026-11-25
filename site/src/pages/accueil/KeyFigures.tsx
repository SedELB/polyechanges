import { countryName } from '../../logic/countries';
import { useMemo, type ReactNode } from 'react';
import type { SiteData } from '../../../../shared/siteData';
import type { Level } from '../../../../shared/types';
import { formatDay } from '../../logic/format';
import { Section, Stat } from '../../ui';
import { formatCount, homeFigures, joinFr, LEVEL_ORDER, type HomeFigures } from './figures';

export const FIGURES_ID = 'chiffres';

const LEVEL_PLURAL: Record<Level, [string, string]> = {
  elevee: ['élevée', 'élevées'],
  moyenne: ['moyenne', 'moyennes'],
  faible: ['faible', 'faibles'],
};

/** « 11 élevées, 118 moyennes et 360 faibles ». */
function levelBreakdown(byLevel: Record<Level, number>): string {
  return joinFr(LEVEL_ORDER.map((level) => `${formatCount(byLevel[level])} ${LEVEL_PLURAL[level][byLevel[level] > 1 ? 1 : 0]}`));
}

interface Figure {
  key: string;
  value: (f: HomeFigures) => string;
  label: string;
  hint: (f: HomeFigures) => ReactNode;
}

const FIGURES: readonly Figure[] = [
  {
    key: 'universites',
    value: (f) => formatCount(f.universities),
    label: 'universités partenaires',
    hint: (f) =>
      f.catalogsRead === f.universities
        ? 'le catalogue de chacune a été lu'
        : `catalogue lu pour ${formatCount(f.catalogsRead)} d’entre elles`,
  },
  {
    key: 'pays',
    value: (f) => formatCount(f.countries.length),
    label: 'pays ou territoires',
    hint: (f) => joinFr(f.countries.map((code) => countryName(code))),
  },
  {
    key: 'anglais',
    value: (f) => formatCount(f.englishCourses),
    label: 'cours en anglais lus',
    hint: (f) => `sur ${formatCount(f.coursesRead)} cours lus dans les catalogues`,
  },
  {
    key: 'poly',
    value: (f) => formatCount(f.polyCompared),
    label: 'cours de Poly comparés',
    hint: () => 'chacun avec sa grille de notions',
  },
  {
    key: 'paires',
    value: (f) => formatCount(f.pairs),
    label: 'correspondances proposées',
    hint: (f) => levelBreakdown(f.pairsByLevel),
  },
];

/**
 * En attente des données : un trait neutre à l’écran. La valeur dit « chargement » aux lecteurs d’écran ; les
 * précisions (`wide`) restent muettes, pour ne pas le répéter.
 */
function Pending({ wide = false }: { wide?: boolean }) {
  return wide ? (
    <span className="accueil-skeleton accueil-skeleton--hint" aria-hidden="true" />
  ) : (
    <>
      <span className="accueil-skeleton accueil-skeleton--value" aria-hidden="true" />
      <span className="visually-hidden">chargement</span>
    </>
  );
}

/**
 * Chiffres clés tirés des données : universités, pays ou territoires, cours lus, cours de Poly comparés et
 * correspondances proposées, avec la date des données et la version du critère. Des traits neutres tiennent leur
 * place tant que les données chargent.
 */
export function KeyFigures({ data }: { data: SiteData | null }) {
  const figures = useMemo(() => (data ? homeFigures(data) : null), [data]);
  return (
    <Section id={FIGURES_ID} title="Ce que couvrent les données">
      <ul className="accueil-figures" role="list" aria-busy={figures === null ? 'true' : undefined}>
        {FIGURES.map((figure) => (
          <li key={figure.key} className="accueil-figures__item" data-figure={figure.key}>
            <Stat
              value={figures ? figure.value(figures) : <Pending />}
              label={figure.label}
              hint={figures ? figure.hint(figures) : <Pending wide />}
            />
          </li>
        ))}
      </ul>
      <p className="small accueil-figures__meta">
        {data ? (
          <>
            <span className="accueil-figures__meta-part">{`Données du ${formatDay(data.meta.generatedAt)}`}</span>
            {' · '}
            <span className="accueil-figures__meta-part">{`critère de comparaison ${data.meta.criterionVersion}`}</span>
          </>
        ) : (
          <Pending wide />
        )}
      </p>
    </Section>
  );
}
