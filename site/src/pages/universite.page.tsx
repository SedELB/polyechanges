import { useMemo } from 'react';
import type { University } from '../../../shared/types';
import { IN_COUNTRY } from '../content/universites/pays';
import { universityStats } from '../logic/universities/stats';
import { Link } from '../router';
import { useDocumentTitle } from '../shell/documentTitle';
import { PageHeader, Section } from '../ui';
import { CoursesSection } from './universite/CoursesSection';
import { CoverageSection } from './universite/CoverageSection';
import { FactsSection } from './universite/FactsSection';
import { PairsSection } from './universite/PairsSection';
import { TermsSection } from './universite/TermsSection';
import { COMPARE_LABEL, countryPath, toolPath, UniversityHeader } from './universite/UniversityHeader';
import type { DataPageProps, PageDefinition } from './types';
import './universites/universites.css';
import './universite/universite.css';

export const UNKNOWN_TITLE = 'Université introuvable';

/** Adresse qui ne désigne aucune université : un message et le chemin du répertoire. */
function UnknownUniversity({ id }: { id: string }) {
  const shown = id.length > 60 ? `${id.slice(0, 60)}…` : id;
  return (
    <PageHeader
      eyebrow="Universités partenaires"
      title={UNKNOWN_TITLE}
      lead={`Aucune université partenaire ne correspond à l’adresse « ${shown} » : le lien est peut-être incomplet ou ancien.`}
    >
      <Link to="/universites" className="btn">
        Voir les universités partenaires
      </Link>
    </PageHeader>
  );
}

/** Dernière section : comparer ses cours dans l’outil, ou revenir aux autres universités du pays. */
function NextSteps({ university }: { university: University }) {
  return (
    <Section id="suite" title="Comparer tes cours">
      <p className="uni-section__lead">
        L’outil classe les universités partenaires {IN_COUNTRY[university.countryCode]} selon les cours que tu choisis et
        prépare une ébauche de contrat d’études, à faire vérifier par la personne coordonnatrice des échanges du
        département.
      </p>
      <div className="uni-next">
        <Link to={toolPath(university)} className="btn btn--lg">
          {COMPARE_LABEL}
        </Link>
        <Link to={countryPath(university)} className="link-arrow">
          Autres universités {IN_COUNTRY[university.countryCode]}
        </Link>
      </div>
    </Section>
  );
}

/**
 * Fiche d’une université partenaire : faits relevés avec leur source, trimestres d’accueil, restrictions, cours
 * répertoriés, correspondances les plus fortes et cours de Poly concernés.
 */
function UniversitePage({ data, params, today }: DataPageProps) {
  const id = params.id ?? '';
  const university = data.universities.find((u) => u.id === id);
  useDocumentTitle(university ? university.name : UNKNOWN_TITLE);
  const stats = useMemo(() => universityStats(data), [data]);
  const compared = useMemo(() => data.polyCourses.filter((p) => p.compared).length, [data]);

  if (!university) return <UnknownUniversity id={id} />;
  const own = stats.get(university.id)!;

  return (
    <>
      <UniversityHeader university={university} stats={own} compared={compared} />
      <FactsSection university={university} />
      <TermsSection university={university} stats={own} today={today} />
      <CoursesSection university={university} stats={own} />
      <PairsSection stats={own} name={university.name} />
      <CoverageSection stats={own} name={university.name} compared={compared} />
      <NextSteps university={university} />
    </>
  );
}

export const page: PageDefinition = {
  path: '/universites/:id',
  title: 'Université partenaire',
  Component: UniversitePage,
};
