import type { SiteData } from '../../../../shared/siteData';
import type { Level } from '../../../../shared/types';
import { COUNTRY_LABEL } from '../../logic/coordination/labels';
import { COUNTRY_ORDER, comparableCourses, selectMatches } from '../../logic/coordination/selection';
import { Callout, Stat } from '../../ui';
import { LEVEL_COUNT, LEVELS, count, formatInt } from './text';

/** Chiffres de l’export, sans réglage : cours comparés, universités et pays, correspondances par niveau, cours lus. */
export function overviewFigures(data: SiteData) {
  const matches = selectMatches(data, { term: 'tous', cycle: 'tous' });
  const byLevel: Record<Level, number> = { elevee: 0, moyenne: 0, faible: 0 };
  for (const { candidate } of matches) byLevel[candidate.match.level] += 1;
  const codes = new Set(data.universities.map((u) => u.countryCode));
  return {
    courses: comparableCourses(data).length,
    universities: data.universities.length,
    countries: COUNTRY_ORDER.filter((code) => codes.has(code)).map((code) => COUNTRY_LABEL[code]),
    matches: matches.length,
    byLevel,
    hostCourses: data.hostCourses.filter((c) => data.universities.some((u) => u.id === c.universityId)).length,
  };
}

/** Introduction : ce que la page réunit, pour qui, et la mise en garde sur les niveaux ; puis les chiffres clés. */
export function Overview({ data }: { data: SiteData }) {
  const figures = overviewFigures(data);
  return (
    <>
      <div className="coord-intro">
        <div className="coord-intro__text">
          <p>
            Cette page s’adresse aux personnes coordonnatrices des échanges des départements et au personnel des
            relations internationales. Elle réunit, pour chaque cours de Poly comparé, les correspondances calculées dans
            chaque université partenaire, sans passer par les choix d’une étudiante ou d’un étudiant.
          </p>
          <ul className="coord-intro__list">
            <li>
              <strong>Matrice de couverture</strong> : pour chaque cours et chaque université, le meilleur niveau trouvé et
              le nombre de cours candidats ; une case ouvre le détail de ses candidats.
            </li>
            <li>
              <strong>Tableau des correspondances</strong> : chaque paire sur une ligne, à filtrer, à trier et à exporter
              pour Excel.
            </li>
            <li>
              <strong>Sources</strong> : chaque cours d’accueil renvoie à la page publiée par son université.
            </li>
          </ul>
        </div>
        <Callout tone="warning" title="Niveaux non vérifiés par un humain">
          <p>
            Les niveaux viennent d’une comparaison automatique des descriptions publiées par les universités avec une
            grille de notions propre à chaque cours de Poly. Aucune correspondance n’a été vérifiée par une personne : ces
            niveaux aident à repérer les cours à examiner, mais la décision d’accepter un cours au contrat d’études vous
            revient.
          </p>
          <p>Polyéchanges est un projet étudiant indépendant, ni publié ni validé par Polytechnique Montréal.</p>
        </Callout>
      </div>
      <ul className="coord-stats" aria-label="Chiffres clés de l’export">
        <li className="card">
          <Stat value={formatInt(figures.courses)} label="cours de Poly comparés" hint="chacun avec sa grille de notions" />
        </li>
        <li className="card">
          <Stat
            value={formatInt(figures.universities)}
            label="universités partenaires"
            hint={`${count(figures.countries.length, 'pays', 'pays')} : ${figures.countries.join(', ')}`}
          />
        </li>
        <li className="card">
          <Stat
            value={formatInt(figures.matches)}
            label="correspondances calculées"
            hint={LEVELS.map((level) => LEVEL_COUNT(level, figures.byLevel[level])).join(' · ')}
          />
        </li>
        <li className="card">
          <Stat value={formatInt(figures.hostCourses)} label="cours d’accueil comparés" hint="tirés des catalogues des universités" />
        </li>
      </ul>
    </>
  );
}
