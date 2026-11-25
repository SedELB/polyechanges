import type { UniversityStats } from '../../logic/universities/stats';
import { LevelBadge, Section } from '../../ui';
import { countOf, formatCount } from '../universites/format';

/**
 * Cours de Poly qui ont au moins une correspondance probable dans l’université, par sigle : le cours d’accueil le plus
 * proche, son niveau et le nombre de correspondances du cours de Poly.
 */
export function CoverageSection({ stats, name, compared }: { stats: UniversityStats; name: string; compared: number }) {
  if (stats.coverage.length === 0) return null;
  return (
    <Section id="cours-poly" title="Cours de Poly avec au moins une correspondance">
      <p className="uni-section__lead">
        {`${countOf(stats.coverage.length, 'cours de Poly', 'cours de Poly')} sur ${countOf(compared, 'cours comparé', 'cours comparés')} ${
          stats.coverage.length >= 2 ? 'ont' : 'a'
        } au moins une correspondance probable à ${name}.`}
      </p>
      {/* Sur téléphone, le tableau défile dans son cadre : le cadre se parcourt aussi au clavier. */}
      <div className="table-wrap" role="region" aria-labelledby="uni-cours-poly-titre" tabIndex={0}>
        <table className="table uni-coverage">
          <caption id="uni-cours-poly-titre" className="visually-hidden">
            Cours de Poly avec au moins une correspondance probable à {name}
          </caption>
          <thead>
            <tr>
              <th scope="col">Cours de Poly</th>
              <th scope="col">Cours le plus proche ici</th>
              <th scope="col">Niveau</th>
              <th scope="col" className="num">
                Correspondances
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.coverage.map(({ poly, pairs, best }) => (
              <tr key={poly.sigle}>
                <th scope="row">
                  <span className="uni-coverage__code">{poly.sigle}</span> {poly.title}
                </th>
                <td>
                  <span className="uni-coverage__code">{best.course.code}</span> <span lang="en">{best.course.title}</span>
                </td>
                <td>
                  <LevelBadge level={best.match.level} />
                </td>
                <td className="num">{formatCount(pairs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
