import type { SiteData } from '../../../../shared/siteData';
import type { Level } from '../../../../shared/types';
import { explainWorkload } from '../../../../shared/workload';
import { FactSource } from '../../components/FactSource';
import { CANDIDATES } from '../../content/methode/calibration';
import { BAND_LABEL, CRITERION, LEVEL_RULES, WORKLOAD_LABEL, type LevelRuleRow } from '../../content/methode/criterion';
import { formatCredits, formatDay } from '../../logic/format';
import { LevelBadge, Section } from '../../ui';
import type { Overview, WorkedExample } from './figures';
import { decimal, integer, NBSP, percent, tenth } from './format';
import { SECTIONS } from './sections';

/** « a, b ou c ». */
const orList = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ou ${items[items.length - 1]}`;

/** Bornes d'une bande, en pourcentage des notions de la grille. */
function bandRange(row: LevelRuleRow): string {
  if (row.belowScore === null) return `${percent(row.minScore, 0)} ou plus`;
  if (row.minScore === 0) return `moins de ${percent(row.belowScore, 0)}`;
  return `de ${percent(row.minScore, 0)} à moins de ${percent(row.belowScore, 0)}`;
}

/** Écart relatif signé : « −7,7 % ». */
const signedPercent = (gap: number): string => `${gap > 0 ? '+' : gap < 0 ? '−' : ''}${percent(Math.abs(gap))}`;

/** ECTS attendus par crédit Poly, lus dans la règle de charge partagée (shared/workload.ts). */
const ECTS_PER_POLY_CREDIT = explainWorkload({ system: 'ECTS', hostEcts: null, polyCredits: 1 }, 0).expected;

function LevelCell({ level }: { level: Level | null }) {
  return level === null ? <span className="muted">aucun niveau</span> : <LevelBadge level={level} />;
}

/** Tableau des niveaux : bande de contenu en ligne, charge en colonne, puis les deux règles sans niveau ou plafonné. */
export function LevelTable() {
  const nonConforme = orList(LEVEL_RULES.nonConformeWorkloads.map((w) => WORKLOAD_LABEL[w]));
  return (
    <div className="table-wrap">
      <table className="table methode-levels">
        <caption>Niveau d’une paire selon la part des notions trouvées et la charge de travail</caption>
        <thead>
          <tr>
            <th scope="col">Notions de la grille trouvées</th>
            <th scope="col">Charge conforme</th>
            <th scope="col">Charge {nonConforme}</th>
          </tr>
        </thead>
        <tbody>
          {LEVEL_RULES.rows.map((row) => (
            <tr key={row.band} data-band={row.band}>
              <th scope="row">
                {bandRange(row)} <span className="methode-band">bande « {BAND_LABEL[row.band]} »</span>
              </th>
              {row.conforme === null && row.nonConforme === null ? (
                <td colSpan={2} className="methode-levels__none">
                  Aucun niveau : la paire n’est pas proposée
                </td>
              ) : (
                <>
                  <td>
                    <LevelCell level={row.conforme} />
                  </td>
                  <td>
                    <LevelCell level={row.nonConforme} />
                  </td>
                </>
              )}
            </tr>
          ))}
          <tr data-band="titre">
            <th scope="row">
              Titre seul <span className="methode-band">description non publiée</span>
            </th>
            <td colSpan={2}>
              Niveau plafonné à <LevelBadge level={LEVEL_RULES.titleOnly.maxLevel} />, quels que soient le contenu et la charge : un
              titre ne permet pas de vérifier le contenu
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Ligne « contenu » de l'exemple. */
function contentText(example: WorkedExample): string {
  const total = example.found.length + example.missing.length;
  const share = `${integer(example.found.length)} notions trouvées sur ${integer(total)}, soit ${percent(example.match.contentScore)}`;
  const { band } = example;
  const range =
    band.belowScore === null
      ? `au moins ${percent(band.minScore, 0)}`
      : band.minScore === 0
        ? `moins de ${percent(band.belowScore, 0)}`
        : `entre ${percent(band.minScore, 0)} et ${percent(band.belowScore, 0)}`;
  return `${share} : ${range}, bande « ${BAND_LABEL[band.band]} ».`;
}

function WorkloadLines({ example, data }: { example: WorkedExample; data: SiteData }) {
  const { poly, host, university, workload: w, hoursSource } = example;
  const tolerance = percent(data.meta.workloadTolerance, 0);
  const [lecture, lab] = poly.triplet;
  const expected =
    w.kind === 'ECTS'
      ? `${tenth(ECTS_PER_POLY_CREDIT)} × ${formatCredits(poly.credits, ' Poly')} = ${tenth(w.expected)} ECTS`
      : `(${tenth(lecture)} h de cours + ${tenth(lab)} h de laboratoire) × ${integer(data.meta.polyWeeks)} semaines = ${tenth(w.expected)}${NBSP}h`;
  let here: string;
  if (hoursSource === 'ects') here = `${tenth(w.actual ?? 0)} ECTS publiés`;
  else if (hoursSource === 'heures_publiees') here = `${tenth(w.actual ?? 0)}${NBSP}h de contact publiées`;
  else if (hoursSource === 'heures_par_credit')
    here = `${formatCredits(host.credits ?? 0)} × ${tenth(university.contactHoursPerCredit ?? 0)}${NBSP}h de contact par crédit = ${tenth(w.actual ?? 0)}${NBSP}h`;
  else here = 'crédits ou heures non publiés';
  return (
    <ul className="methode-calc">
      <li>
        <span className="methode-calc__label">Attendu à Poly</span> {expected}
      </li>
      <li>
        <span className="methode-calc__label">Ici</span> {here}
        {hoursSource === 'heures_par_credit' && (
          <>
            {' '}
            <FactSource label="heures de contact par crédit" provenance={university.provenance.contactHoursPerCredit} />
          </>
        )}
      </li>
      <li>
        <span className="methode-calc__label">Verdict</span>{' '}
        {w.gap === null
          ? 'charge inconnue, comptée comme non conforme.'
          : `écart de ${signedPercent(w.gap)}, ${w.status === 'conforme' ? 'dans' : 'hors de'} la tolérance de ${tolerance} : charge ${WORKLOAD_LABEL[w.status]}.`}
      </li>
    </ul>
  );
}

function NotionList({ id, label, items, found }: { id: string; label: string; items: readonly string[]; found: boolean }) {
  if (items.length === 0) return null;
  return (
    <div className="methode-notions">
      <p id={id} className="methode-notions__label">
        {label}
      </p>
      <ul className="methode-notions__list" aria-labelledby={id} data-found={found ? 'true' : 'false'}>
        {items.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

/** Exemple de calcul : la correspondance la plus forte des données, pas à pas. */
export function WorkedExampleCard({ example, data }: { example: WorkedExample; data: SiteData }) {
  const { poly, host, university, match } = example;
  const conforme = match.workload === 'conforme';
  return (
    <article className="card methode-example" aria-labelledby="methode-exemple-titre">
      <header className="methode-example__head">
        <p className="eyebrow">Exemple tiré des données : la correspondance la plus forte</p>
        <h3 id="methode-exemple-titre" className="methode-example__title">
          {poly.sigle} {poly.title} <span className="methode-example__and">et</span> {host.code} {host.title}
        </h3>
        <p className="small">
          {university.name} ·{' '}
          <a href={host.sourceUrl} target="_blank" rel="noreferrer">
            {host.code}, page du cours
          </a>
          , collecté le {formatDay(host.collectedAt)}
          {host.sourceLine !== null && ` · ligne ${integer(host.sourceLine)} de la copie conservée`}
        </p>
      </header>
      <div className="methode-example__body">
        <div className="methode-example__notions">
          <h4 className="methode-example__step-title">Notions de la grille de {poly.sigle}</h4>
          <NotionList id="methode-exemple-trouvees" label={`Trouvées dans ${host.code} (${integer(example.found.length)})`} items={example.found} found />
          <NotionList
            id="methode-exemple-manquantes"
            label={`${example.missing.length >= 2 ? 'Manquantes' : 'Manquante'} (${integer(example.missing.length)})`}
            items={example.missing}
            found={false}
          />
        </div>
        <ol className="methode-example__steps">
          <li>
            <h4 className="methode-example__step-title">Contenu</h4>
            <p>{contentText(example)}</p>
          </li>
          <li>
            <h4 className="methode-example__step-title">Charge de travail</h4>
            <WorkloadLines example={example} data={data} />
          </li>
          <li>
            <h4 className="methode-example__step-title">Niveau</h4>
            <p>
              Bande « {BAND_LABEL[example.band.band]} » et charge {conforme ? 'conforme' : 'non conforme'} :{' '}
              {example.level === null ? 'aucun niveau.' : <LevelBadge level={example.level} />}
              {example.capped && ` (plafonné : seul le titre du cours d’accueil a été comparé)`}
            </p>
          </li>
        </ol>
      </div>
    </article>
  );
}

/** Section 3 : grilles, détection, bandes, charge, tableau des niveaux et exemple tiré des données. */
export function LevelSection({ data, figures, example }: { data: SiteData; figures: Overview; example: WorkedExample | null }) {
  const model = CANDIDATES.find((c) => c.slug === CRITERION.model.slug)?.name ?? CRITERION.model.id;
  const tres = LEVEL_RULES.rows.find((r) => r.band === 'tres');
  const partiel = LEVEL_RULES.rows.find((r) => r.band === 'partiel');
  const notionRange =
    figures.minNotions === figures.maxNotions ? `${integer(figures.minNotions)}` : `${integer(figures.minNotions)} à ${integer(figures.maxNotions)}`;
  const ects = figures.ectsUniversities;
  return (
    <Section id={SECTIONS.niveaux.id} title={SECTIONS.niveaux.title}>
      <p className="lead methode-lead">
        Chaque cours de Poly doté d’une grille est comparé à chaque cours d’accueil : {integer(figures.gridCourses)} ×{' '}
        {integer(figures.hostCourses)}, soit {integer(figures.comparedPairs)} paires. Le niveau d’une paire dépend de deux mesures : la
        part des notions du cours de Poly retrouvées dans le cours d’accueil, et l’écart de charge de travail.
      </p>
      <ol className="methode-method">
        <li className="card methode-method__step">
          <span className="methode-method__number" aria-hidden="true">
            1
          </span>
          <h3 className="methode-card__title">Une grille de notions par cours</h3>
          <p>
            Chacun des {integer(figures.gridCourses)} cours de Poly comparés a une grille de {notionRange} notions ({integer(figures.notions)}{' '}
            en tout), rédigées en français et en anglais, qui décrivent ce que couvre le cours.
          </p>
        </li>
        <li className="card methode-method__step">
          <span className="methode-method__number" aria-hidden="true">
            2
          </span>
          <h3 className="methode-card__title">Une notion est trouvée, ou non</h3>
          <p>
            Le texte du cours d’accueil (titre, description, et plan de cours quand il est publié) est découpé en courts passages. Le
            modèle de langue {model} mesure la ressemblance entre chaque notion, en anglais, et chaque passage : la notion est trouvée si
            la ressemblance atteint <strong>{decimal(CRITERION.detectThreshold, 2)}</strong> pour au moins un passage.
          </p>
          <p className="small">Ressemblance : similarité cosinus, de 0 à 1, entre les représentations numériques des deux textes.</p>
        </li>
        <li className="card methode-method__step">
          <span className="methode-method__number" aria-hidden="true">
            3
          </span>
          <h3 className="methode-card__title">La part trouvée donne une bande</h3>
          <p>
            Bande « {BAND_LABEL.tres} » à partir de <strong>{percent(tres?.minScore ?? CRITERION.bandHigh, 0)}</strong> des notions de la
            grille, « {BAND_LABEL.partiel} » à partir de <strong>{percent(partiel?.minScore ?? CRITERION.bandLow, 0)}</strong>, «{' '}
            {BAND_LABEL.aucun} » en dessous.
          </p>
        </li>
        <li className="card methode-method__step">
          <span className="methode-method__number" aria-hidden="true">
            4
          </span>
          <h3 className="methode-card__title">La charge de travail est comparée</h3>
          <p>
            Université en ECTS : {tenth(ECTS_PER_POLY_CREDIT)} ECTS attendus par crédit Poly. Sinon, les heures de contact du cours
            d’accueil (publiées, ou crédits × heures par crédit publiées par l’université) face aux heures de cours et de laboratoire du
            cours de Poly, multipliées par <strong>{integer(data.meta.polyWeeks)} semaines</strong>. Écart toléré :{' '}
            <strong>{percent(data.meta.workloadTolerance, 0)}</strong> de part et d’autre ; sans crédits ni heures publiés, la charge est
            inconnue.
          </p>
          <p className="small">
            {ects === 0
              ? `Aujourd’hui, aucune des ${integer(figures.creditSystemKnown)} universités dont le système de crédits est publié ne compte en ECTS : toutes sont comparées en heures de contact.`
              : `Aujourd’hui, ${integer(ects)} des ${integer(figures.creditSystemKnown)} universités dont le système de crédits est publié comptent en ECTS.`}
          </p>
        </li>
      </ol>
      <div className="card methode-card">
        <h3 className="methode-card__title">Du contenu et de la charge au niveau</h3>
        <LevelTable />
      </div>
      {example && <WorkedExampleCard example={example} data={data} />}
    </Section>
  );
}
