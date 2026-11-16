import type { SiteData } from '../../../../shared/siteData';
import type { Level } from '../../../../shared/types';
import { thresholdsFor, type CriterionThresholds } from '../../content/coordination/criteres';
import { LEVEL_LABEL } from '../../logic/coordination/labels';
import { comparableCourses } from '../../logic/coordination/selection';
import { Link } from '../../router';
import { LevelBadge } from '../../ui';
import { LEVELS, capitalize, formatInt, formatPercent } from './text';

/** Règle de chaque niveau, avec les seuils de la version du critère quand ils sont connus. */
export function levelRules(thresholds: CriterionThresholds | null): Record<Level, string> {
  if (!thresholds) {
    return {
      elevee: 'Contenu largement couvert et charge conforme.',
      moyenne: 'Contenu largement couvert avec une charge différente ou inconnue, ou contenu en partie couvert avec une charge conforme.',
      faible: 'Contenu en partie couvert avec une charge différente ou inconnue.',
    };
  }
  const high = formatPercent(thresholds.bandHigh);
  const low = formatPercent(thresholds.bandLow);
  return {
    elevee: `Au moins ${high} des notions retrouvées et une charge conforme.`,
    moyenne: `Au moins ${high} des notions avec une charge différente ou inconnue, ou de ${low} à moins de ${high} avec une charge conforme.`,
    faible: `De ${low} à moins de ${high} des notions avec une charge différente ou inconnue.`,
  };
}

/** Taille des grilles de notions des cours comparés : « de 7 à 10 notions », « de 10 notions ». */
function gridSize(data: SiteData): string {
  const sizes = comparableCourses(data).map((c) => data.notions[c.sigle]?.length ?? 0);
  if (sizes.length === 0) return 'de notions';
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);
  return min === max ? `de ${formatInt(max)} notions` : `de ${formatInt(min)} à ${formatInt(max)} notions`;
}

/** « Comment lire ces niveaux » : contenu couvert, charge, règle de chaque niveau, et renvoi vers la méthode. */
export function LevelsGuide({ data }: { data: SiteData }) {
  const thresholds = thresholdsFor(data.meta.criterionVersion);
  const rules = levelRules(thresholds);
  const notes: string[] = [];
  if (thresholds) notes.push(`Sous ${formatPercent(thresholds.bandLow)} des notions, aucune correspondance n’est retenue.`);
  if (thresholds?.titleOnlyMaxLevel) {
    notes.push(
      `Une paire comparée sur le seul titre, faute de description publiée, ne dépasse pas le niveau « ${LEVEL_LABEL[thresholds.titleOnlyMaxLevel]} ».`,
    );
  }

  return (
    <div className="coord-guide card">
      <div className="coord-guide__intro">
        <p>
          {`Chaque cours de Poly comparé a une grille ${gridSize(data)}. Le contenu couvert est la part de ces notions retrouvées dans la description publiée du cours d’accueil. La charge compare les heures de contact du cours d’accueil, ou ses crédits ECTS, à celles attendues pour le cours de Poly, à ${formatPercent(data.meta.workloadTolerance)} près.`}
        </p>
        {notes.length > 0 && <p className="small">{notes.join(' ')}</p>}
        <p className="small">{`Version du critère : ${data.meta.criterionVersion}.`}</p>
        <Link to="/methode" className="link-arrow">
          Lire la méthode de comparaison
        </Link>
      </div>
      <dl className="coord-guide__levels">
        {LEVELS.map((level) => (
          <div key={level} className="coord-guide__level">
            <dt>
              <LevelBadge level={level} />
              <span className="visually-hidden"> : </span>
            </dt>
            <dd>{capitalize(rules[level])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
