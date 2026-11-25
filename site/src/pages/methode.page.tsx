import { useEffect, useMemo } from 'react';
import type { SiteData } from '../../../shared/siteData';
import { CANDIDATES, FREEZE_TARGET, JUDGED_PAIRS, STUDENT_CHOICE, TRIVIAL_BASELINE } from '../content/methode/calibration';
import { CRITERION, LEVEL_LABEL, WORKLOAD_LABEL } from '../content/methode/criterion';
import { Link } from '../router';
import { Callout, PageHeader, Section, Stat } from '../ui';
import { CalibrationSection } from './methode/CalibrationSection';
import { EnBref } from './methode/EnBref';
import { FreezeSection } from './methode/FreezeSection';
import { LevelSection } from './methode/LevelSection';
import { Provenance } from './methode/Provenance';
import { Toc } from './methode/Toc';
import { UniversityChart } from './methode/UniversityChart';
import { LEVELS, overview, provenanceExample, tallyByUniversity, workedExample, type Overview } from './methode/figures';
import { count, decimal, integer, percent } from './methode/format';
import { goToSection, knownSection, SECTIONS } from './methode/sections';
import type { PageDefinition, PageProps } from './types';
import './methode/methode.css';

const minilm = CANDIDATES.find((c) => c.slug === STUDENT_CHOICE.slug);

/** Ce que donne le critère gelé sur les données publiées : niveaux, charge, et correspondances par université. */
function TodaySection({ data, figures }: { data: SiteData; figures: Overview }) {
  const rows = useMemo(
    () =>
      tallyByUniversity(data)
        .filter((t) => t.status === 'ok')
        .map((t) => ({ key: t.university.id, name: t.university.name, levels: t.levels, total: t.total })),
    [data],
  );
  const share = (n: number) => percent(figures.matches === 0 ? 0 : n / figures.matches, 0);
  return (
    <Section id={SECTIONS.aujourdhui.id} title={SECTIONS.aujourdhui.title}>
      <p className="methode-lead">
        Sur les {integer(figures.comparedPairs)} paires calculées ({count(figures.gridCourses, 'cours de Poly', 'cours de Poly')} ×{' '}
        {count(figures.hostCourses, 'cours d’accueil', 'cours d’accueil')}), {integer(figures.matches)} ont un niveau : ce
        sont les seules que le site propose.
      </p>
      <div className="methode-stats">
        {LEVELS.map((level) => (
          <Stat key={level} value={integer(figures.levels[level])} label={`niveau ${LEVEL_LABEL[level]}`} />
        ))}
        <Stat value={integer(figures.titleOnly)} label="calculées sur le titre seul" />
      </div>
      <h3 className="methode-card__title">Charge de travail des correspondances</h3>
      <ul className="methode-facts">
        {(Object.keys(figures.workloads) as (keyof Overview['workloads'])[]).map((w) => (
          <li key={w}>
            {WORKLOAD_LABEL[w]} : {integer(figures.workloads[w])} ({share(figures.workloads[w])})
          </li>
        ))}
      </ul>
      <h3 className="methode-card__title">Correspondances par université</h3>
      <UniversityChart
        summary={`Correspondances par université et par niveau, pour les ${integer(rows.length)} universités dont le catalogue a été lu.`}
        rows={rows}
        labels={LEVEL_LABEL}
      />
      <p className="methode-table-note">
        Chaque université a sa fiche, avec ses cours et ses correspondances : <Link to="/universites">Universités</Link>.
      </p>
    </Section>
  );
}

/** Ce que le critère ne sait pas faire, dit franchement, chiffres à l'appui. */
function LimitsSection({ figures }: { figures: Overview }) {
  const unknown = figures.workloads.inconnue;
  return (
    <Section id={SECTIONS.limites.id} title={SECTIONS.limites.title} tone="muted">
      <Callout tone="warning" title="Des pistes, pas des décisions">
        Les niveaux sont calculés automatiquement et ne sont vérifiés par aucun humain. Seule la personne
        coordonnatrice des échanges du département décide du contrat d’études.
      </Callout>
      <ul className="methode-facts">
        {minilm && (
          <li>
            Accord avec les jugements à l’aveugle : {decimal(minilm.agreement, 3)} sur {integer(JUDGED_PAIRS)} paires,
            sous la cible de {decimal(FREEZE_TARGET.agreement, 3)} fixée avant le gel (un critère qui répondrait « pas
            équivalent » partout obtiendrait {decimal(TRIVIAL_BASELINE.agreement, 3)}).
          </li>
        )}
        <li>
          Les seuils et la correction des grilles ont été choisis sur les mêmes paires que celles qui mesurent l’accord :
          le chiffre ci-dessus est donc optimiste.
        </li>
        <li>
          Le modèle ({CRITERION.model.id}) ne lit que l’anglais : un cours décrit dans une autre langue n’est comparé que
          par son titre ou pas du tout. {integer(figures.unknownLanguage)} cours d’accueil n’ont pas de langue
          d’enseignement publiée.
        </li>
        <li>
          {integer(figures.titleOnly)} correspondances reposent sur le titre seul (description non publiée) : leur niveau
          ne dépasse jamais « {LEVEL_LABEL[CRITERION.titleOnlyMaxLevel ?? 'faible']} ».
        </li>
        <li>
          La charge compare les heures de cours et de laboratoire de Poly sur {CRITERION.polyWeeks} semaines aux heures de
          contact de l’université, à {Math.round(CRITERION.workloadTolerance * 100)} % près. Le journal du critère note
          ces {CRITERION.polyWeeks} semaines « à vérifier ». {integer(unknown)} correspondances ont une charge inconnue
          (heures par crédit non publiées).
        </li>
        <li>
          Seuls les cours de Poly dotés d’une grille de notions sont comparés ({integer(figures.gridCourses)} sur{' '}
          {integer(figures.polyCourses)}) ; les autres s’ajoutent à la main dans l’ébauche de contrat.
        </li>
      </ul>
    </Section>
  );
}

function MethodePage({ data, query }: PageProps) {
  const site = data as SiteData;
  const figures = useMemo(() => overview(site), [site]);
  const example = useMemo(() => workedExample(site), [site]);
  const sourced = useMemo(() => provenanceExample(site, example?.university), [site, example]);

  // Une adresse « #/methode?section=… » ouvre la page sur sa section, sans voler le focus.
  const section = knownSection(query.get('section'));
  useEffect(() => {
    if (section) goToSection(section.id, false);
  }, [section]);

  return (
    <>
      <PageHeader
        eyebrow="Méthode"
        title="Comment les cours sont comparés"
        lead="D’où viennent les données, comment un niveau est calculé, comment le critère a été calibré à l’aveugle puis gelé, et ce qu’il ne sait pas faire."
      />
      <div className="container methode-layout">
        <Toc />
      </div>
      <EnBref />
      <Provenance figures={figures} example={sourced} />
      <LevelSection data={site} figures={figures} example={example} />
      <CalibrationSection />
      <FreezeSection data={site} figures={figures} />
      <TodaySection data={site} figures={figures} />
      <LimitsSection figures={figures} />
    </>
  );
}

export const page: PageDefinition = {
  path: '/methode',
  title: 'Méthode',
  nav: { label: 'Méthode', order: 40 },
  Component: MethodePage,
};
