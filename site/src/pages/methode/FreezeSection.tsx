import type { SiteData } from '../../../../shared/siteData';
import { CANDIDATES } from '../../content/methode/calibration';
import { REFUSALS } from '../../content/methode/collection';
import { CRITERION, FROZEN, LEVEL_LABEL } from '../../content/methode/criterion';
import { formatDay } from '../../logic/format';
import { Section } from '../../ui';
import type { Overview } from './figures';
import { decimal, integer, percent } from './format';
import { SECTIONS } from './sections';

/** « @huggingface/transformers@4.3.2 » devient « @huggingface/transformers 4.3.2 ». */
const library = (spec: string): string => spec.replace(/@(\d[\w.-]*)$/, ' $1');

/** Section 5 : version gelée, empreinte, ce qui est gelé et ce que la chaîne refuse. */
export function FreezeSection({ data, figures }: { data: SiteData; figures: Overview }) {
  const model = CANDIDATES.find((c) => c.slug === CRITERION.model.slug)?.name ?? CRITERION.model.id;
  const sameVersion = data.meta.criterionVersion === CRITERION.version;
  const frozen = [
    `Le modèle de langue, à sa révision exacte : ${CRITERION.model.id}, révision ${CRITERION.model.revision.slice(0, 7)}, via ${library(CRITERION.model.library)}.`,
    `Les seuils : détection d’une notion à ${decimal(CRITERION.detectThreshold, 2)}, bande « très » à partir de ${percent(CRITERION.bandHigh, 0)} des notions, « partiel » à partir de ${percent(CRITERION.bandLow, 0)}.`,
    `La règle de charge : ${percent(CRITERION.workloadTolerance, 0)} d’écart toléré, ${integer(CRITERION.polyWeeks)} semaines de session à Poly.`,
    `Le plafond des paires comparées sur le titre seul : « ${LEVEL_LABEL[CRITERION.titleOnlyMaxLevel]} ».`,
    `Les grilles de notions des ${integer(figures.gridCourses)} cours de Poly comparés (${integer(figures.notions)} notions).`,
  ];
  return (
    <Section id={SECTIONS.gel.id} title={SECTIONS.gel.title}>
      <p className="lead methode-lead">
        Les réglages du calcul sont gelés : la version {CRITERION.version}, retenue à l’issue de la calibration, ne change plus.
        L’empreinte SHA-256 de ses fichiers, consignée au gel, permet de vérifier qu’ils sont restés identiques.
      </p>
      <div className="methode-freeze">
        <div className="card methode-card methode-freeze__id">
          <h3 className="methode-card__title">Version gelée</h3>
          <dl className="methode-facts">
            <div>
              <dt>Version</dt>
              <dd>
                <strong>{CRITERION.version}</strong>
              </dd>
            </div>
            <div>
              <dt>Gelée le</dt>
              <dd>{formatDay(FROZEN.frozenAt)}</dd>
            </div>
            <div>
              <dt>Empreinte SHA-256</dt>
              <dd>
                <code className="methode-code">{FROZEN.paramsHash.slice(0, 12)}…</code>
                <span className="methode-hash">
                  <span className="visually-hidden">Empreinte complète : </span>
                  {FROZEN.paramsHash}
                </span>
              </dd>
            </div>
            <div>
              <dt>Modèle</dt>
              <dd>
                {model}
                <span className="methode-facts__more">
                  {CRITERION.model.sizeMillions} millions de paramètres, révision {CRITERION.model.revision.slice(0, 7)}
                </span>
              </dd>
            </div>
            <div>
              <dt>Données du site</dt>
              <dd data-warning={sameVersion ? undefined : 'true'}>
                {sameVersion
                  ? `calculées avec cette version`
                  : `calculées avec la version ${data.meta.criterionVersion}, et non avec la version gelée ${CRITERION.version}`}
              </dd>
            </div>
          </dl>
        </div>
        <div className="card methode-card">
          <h3 className="methode-card__title">Ce qui est gelé</h3>
          <ul className="methode-rules">
            {frozen.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
        <div className="card methode-card">
          <h3 className="methode-card__title">Ce que la chaîne refuse</h3>
          <p>La chaîne de données refuse :</p>
          <ul className="methode-rules">
            {REFUSALS.map((r, i) => (
              <li key={r.message}>
                {r.text}
                {i < REFUSALS.length - 1 ? ' ;' : '.'}
              </li>
            ))}
          </ul>
          <p className="small">Le site garde alors les données publiées précédemment.</p>
        </div>
      </div>
      <p className="methode-note">
        Le rafraîchissement annuel compare et exporte toujours avec la dernière version gelée. Changer un seuil, une notion ou le modèle
        demande une nouvelle version, consignée dans le journal du critère.
      </p>
    </Section>
  );
}
