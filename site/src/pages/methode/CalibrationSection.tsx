import {
  CANDIDATES,
  FREEZE_TARGET,
  GRID_CORRECTION,
  HIDDEN_FROM_JUDGES,
  JUDGED_PAIRS,
  JUDGMENTS,
  JUDGMENT_LABEL,
  LEVELS_AT_FREEZE,
  SAMPLES,
  STUDENT_CHOICE,
  THRESHOLD_GRID,
  TRIVIAL_BASELINE,
  WINNER,
  type ContestCandidate,
  type DiskSize,
  type Judgment,
} from '../../content/methode/calibration';
import { Callout, Section, Stat } from '../../ui';
import { BarChart } from './BarChart';
import type { BarDatum, ReferenceLine } from './chart';
import { decimal, integer, NBSP, tenth } from './format';
import { SECTIONS } from './sections';

const candidate = (slug: string): ContestCandidate => {
  const found = CANDIDATES.find((c) => c.slug === slug);
  if (!found) throw new Error(`Candidat inconnu : ${slug}`);
  return found;
};

const chosen = candidate(STUDENT_CHOICE.slug);
const winner = candidate(WINNER.slug);

/** Accord sur trois décimales : « 0,817 ». */
const agreement = (x: number): string => decimal(x, 3);

/** Seuil sur deux décimales : « 0,40 ». */
const threshold = (x: number): string => decimal(x, 2);

/** « 437 Mo », « 1,26 Go ». */
const disk = (d: DiskSize): string => `${String(d.value).replace('.', ',')}${NBSP}${d.unit}`;

/** Durée du calcul de toutes les paires : secondes sous la minute, minutes au-delà. */
const duration = (seconds: number): string => (seconds < 60 ? `${tenth(seconds)}${NBSP}s` : `${integer(Math.round(seconds / 60))}${NBSP}min`);

/** Paires où le niveau calculé est celui du jugement. */
const agreeing = (slug: string): number =>
  slug === STUDENT_CHOICE.slug ? JUDGED_PAIRS - STUDENT_CHOICE.disagreements : slug === WINNER.slug ? JUDGED_PAIRS - WINNER.disagreements : Math.round(candidate(slug).agreement * JUDGED_PAIRS);

/** Les candidats du meilleur accord au moins bon (à égalité, l'ordre du rapport). */
const RANKED = [...CANDIDATES].sort((a, b) => b.agreement - a.agreement);

const noteOf = (c: ContestCandidate): string | undefined =>
  c.slug === STUDENT_CHOICE.slug ? 'modèle retenu' : c.slug === WINNER.slug ? 'meilleur accord' : undefined;

const ROWS: BarDatum[] = RANKED.map((c) => ({
  key: c.slug,
  label: c.name,
  note: noteOf(c),
  value: c.agreement,
  figure: agreement(c.agreement),
  tone: c.slug === STUDENT_CHOICE.slug ? 'brand' : 'muted',
  strong: c.slug === STUDENT_CHOICE.slug,
}));

const REFERENCES: ReferenceLine[] = [
  { key: 'trivial', value: TRIVIAL_BASELINE.agreement, label: `Critère trivial ${agreement(TRIVIAL_BASELINE.agreement)}`, variant: 'dashed' },
  { key: 'cible', value: FREEZE_TARGET.agreement, label: `Cible du gel ${agreement(FREEZE_TARGET.agreement)}`, variant: 'solid' },
];

const TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1];

const SUMMARY = `Accord avec les jugements sur ${JUDGED_PAIRS} paires, par modèle : ${RANKED.map((c) => {
  const note = noteOf(c);
  return `${c.name} ${agreement(c.agreement)}${note ? ` (${note})` : ''}`;
}).join(' ; ')}. Critère trivial : ${agreement(TRIVIAL_BASELINE.agreement)}. Cible du gel : ${agreement(FREEZE_TARGET.agreement)}, ${
  FREEZE_TARGET.reached ? 'atteinte' : 'atteinte par aucun modèle'
}.`;

/** Classe calculée, en colonne : « pas équivalent » s'y lit « sans niveau ». */
const COMPUTED_LABEL: Record<Judgment, string> = { ...JUDGMENT_LABEL, pas_equivalent: 'sans niveau' };

/** Désaccord le plus fréquent de la matrice du modèle retenu. */
function topDisagreement(): { judged: Judgment; computed: Judgment; pairs: number } | null {
  let top: { judged: Judgment; computed: Judgment; pairs: number } | null = null;
  for (const judged of JUDGMENTS) {
    for (const computed of JUDGMENTS) {
      const pairs = STUDENT_CHOICE.confusion[judged][computed];
      if (judged !== computed && pairs > 0 && (top === null || pairs > top.pairs)) top = { judged, computed, pairs };
    }
  }
  return top;
}

function ResultsTable() {
  const cached = CANDIDATES.filter((c) => c.embeddedTexts === 0);
  const computedTexts = Math.max(...CANDIDATES.map((c) => c.embeddedTexts));
  return (
    <details className="methode-data">
      <summary>Données du graphique : résultats des {integer(CANDIDATES.length)} modèles</summary>
      <div className="table-wrap">
        <table className="table">
          <caption>Résultats des modèles sur les {integer(JUDGED_PAIRS)} paires jugées, avec leurs seuils calibrés</caption>
          <thead>
            <tr>
              <th scope="col">Modèle</th>
              <th scope="col" className="num">
                Accord
              </th>
              <th scope="col" className="num">
                Échantillon 1
              </th>
              <th scope="col" className="num">
                Échantillon 2
              </th>
              <th scope="col" className="num">
                Kappa
              </th>
              <th scope="col">Seuils (détection, « très », « partiel »)</th>
              <th scope="col" className="num">
                Paramètres
              </th>
              <th scope="col" className="num">
                Taille
              </th>
              <th scope="col" className="num">
                Calcul des paires
              </th>
            </tr>
          </thead>
          <tbody>
            {RANKED.map((c) => (
              <tr key={c.slug}>
                <th scope="row">
                  {c.name}
                  {noteOf(c) ? <span className="methode-table-note"> ({noteOf(c)})</span> : null}
                </th>
                <td className="num">{agreement(c.agreement)}</td>
                <td className="num">{agreement(c.bySample[0])}</td>
                <td className="num">{agreement(c.bySample[1])}</td>
                <td className="num">{agreement(c.kappa)}</td>
                <td>
                  {threshold(c.thresholds.detectThreshold)} ; {threshold(c.thresholds.bandHigh)} ; {threshold(c.thresholds.bandLow)}
                </td>
                <td className="num">
                  {integer(c.paramsMillions)}
                  {NBSP}M{c.paramsNote ? ` (${c.paramsNote})` : ''}
                </td>
                <td className="num">{disk(c.disk)}</td>
                <td className="num">{duration(c.passSeconds)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small methode-data__note">
        Accord : part des paires où le niveau calculé est celui du jugement ; kappa de Cohen (4 classes, non pondéré), pour information.
        Calcul des paires : les {integer(LEVELS_AT_FREEZE.pairs)} paires de la base au premier passage du modèle, chargement non compris.
        {cached.length > 0 &&
          ` Pour ${cached.map((c) => c.name).join(', ')}, les vecteurs des textes étaient déjà en cache : aucun texte calculé pendant ce passage, contre ${integer(computedTexts)} pour les autres.`}
      </p>
    </details>
  );
}

function ConfusionTable() {
  const m = STUDENT_CHOICE.confusion;
  const rowTotal = (j: Judgment) => JUDGMENTS.reduce((n, c) => n + m[j][c], 0);
  const columnTotal = (c: Judgment) => JUDGMENTS.reduce((n, j) => n + m[j][c], 0);
  return (
    <div className="table-wrap">
      <table className="table methode-confusion">
        <caption>
          Jugements (en ligne) et niveaux calculés par {chosen.name} (en colonne), sur les {integer(JUDGED_PAIRS)} paires
        </caption>
        <thead>
          <tr>
            <th scope="col">Jugé \ calculé</th>
            {JUDGMENTS.map((c) => (
              <th key={c} scope="col" className="num">
                {COMPUTED_LABEL[c]}
              </th>
            ))}
            <th scope="col" className="num">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {JUDGMENTS.map((j) => (
            <tr key={j}>
              <th scope="row">{JUDGMENT_LABEL[j]}</th>
              {JUDGMENTS.map((c) => (
                <td key={c} className="num" data-agree={j === c ? 'true' : undefined} data-zero={m[j][c] === 0 ? 'true' : undefined}>
                  {integer(m[j][c])}
                </td>
              ))}
              <td className="num">{integer(rowTotal(j))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            {JUDGMENTS.map((c) => (
              <td key={c} className="num">
                {integer(columnTotal(c))}
              </td>
            ))}
            <td className="num">{integer(JUDGED_PAIRS)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function ChoiceTable() {
  const rows: { label: string; chosen: string; winner: string }[] = [
    { label: `Accord sur ${integer(JUDGED_PAIRS)} paires`, chosen: agreement(chosen.agreement), winner: agreement(winner.agreement) },
    { label: 'Paires en accord', chosen: integer(agreeing(chosen.slug)), winner: integer(agreeing(winner.slug)) },
    { label: 'Kappa de Cohen', chosen: agreement(chosen.kappa), winner: agreement(winner.kappa) },
    { label: 'Paramètres', chosen: `${integer(chosen.paramsMillions)}${NBSP}M`, winner: `${integer(winner.paramsMillions)}${NBSP}M` },
    { label: 'Taille sur disque', chosen: disk(chosen.disk), winner: disk(winner.disk) },
    {
      label: 'Calcul de toutes les paires',
      chosen: `${duration(chosen.passSeconds)}${chosen.embeddedTexts === 0 ? ' (vecteurs en cache)' : ''}`,
      winner: `${duration(winner.passSeconds)}${winner.embeddedTexts === 0 ? ' (vecteurs en cache)' : ''}`,
    },
  ];
  return (
    <div className="table-wrap">
      <table className="table methode-choice">
        <caption>Les deux modèles en tête du concours</caption>
        <thead>
          <tr>
            <th scope="col">Mesure</th>
            <th scope="col" className="num">
              {chosen.name} <span className="methode-table-note">(retenu)</span>
            </th>
            <th scope="col" className="num">
              {winner.name} <span className="methode-table-note">(meilleur accord)</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td className="num">{r.chosen}</td>
              <td className="num">{r.winner}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Section 4 : concours des modèles, accord avec les jugements, matrice de confusion, choix et limites. */
export function CalibrationSection() {
  const [first, second] = SAMPLES;
  const sizes = first.pairs === second.pairs ? `${integer(first.pairs)} paires` : `${integer(first.pairs)} et ${integer(second.pairs)} paires`;
  const judged = (j: Judgment) => SAMPLES.reduce((n, s) => n + s.judged[j], 0);
  const top = topDisagreement();
  const g = THRESHOLD_GRID;
  return (
    <Section id={SECTIONS.calibration.id} title={SECTIONS.calibration.title} tone="muted">
      <p className="lead methode-lead">
        Avant le gel du critère, {integer(JUDGED_PAIRS)} paires ont été jugées à l’aveugle : {integer(SAMPLES.length)} échantillons de{' '}
        {sizes} dont le cours d’accueil a une description, chacun jugé par un juge distinct qui n’a vu ni {HIDDEN_FROM_JUDGES.join(', ni ')}.{' '}
        {integer(CANDIDATES.length)} modèles de langue ont ensuite calculé ces paires ; pour chacun, les seuils ont été cherchés sur une
        grille (détection de {threshold(g.detectThreshold.from)} à {threshold(g.detectThreshold.to)}, « très » de {threshold(g.bandHigh.from)}{' '}
        à {threshold(g.bandHigh.to)}, « partiel » de {threshold(g.bandLow.from)} à {threshold(g.bandLow.to)}, par pas de {threshold(g.step)}).
      </p>
      <div className="grid--4 methode-stats">
        <Stat value={integer(JUDGED_PAIRS)} label="paires jugées à l’aveugle" hint={`${integer(SAMPLES.length)} échantillons, un juge distinct pour chacun`} />
        <Stat value={agreement(chosen.agreement)} label="accord du modèle retenu" hint={`${integer(agreeing(chosen.slug))} paires sur ${integer(JUDGED_PAIRS)}, avec ${chosen.name}`} />
        <Stat value={agreement(TRIVIAL_BASELINE.agreement)} label="accord du critère trivial" hint="qui répondrait « pas équivalent » pour toutes les paires" />
        <Stat
          value={agreement(FREEZE_TARGET.agreement)}
          label="cible fixée pour le gel"
          hint={FREEZE_TARGET.reached ? 'atteinte' : 'atteinte par aucun modèle'}
        />
      </div>
      <div className="card methode-card">
        <h3 className="methode-card__title">Accord avec les jugements, par modèle</h3>
        <p className="small methode-card__intro">
          Part des {integer(JUDGED_PAIRS)} paires où le niveau calculé est celui du jugement, chaque modèle avec ses seuils calibrés. La
          cible du gel demandait au moins {decimal(FREEZE_TARGET.minAgreement, 2)}, et {decimal(FREEZE_TARGET.minMargin, 2)} de plus que le
          critère trivial.
        </p>
        <BarChart summary={SUMMARY} spec={{ rows: ROWS, max: 1, ticks: TICKS, tickLabel: (v) => (v === 0 || v === 1 ? String(v) : decimal(v, 1)), references: REFERENCES }} />
        <ResultsTable />
      </div>
      <div className="methode-split">
        <div className="card methode-card">
          <h3 className="methode-card__title">Où le modèle retenu se trompe</h3>
          <p className="small methode-card__intro">
            Sur la diagonale, les accords : {integer(agreeing(chosen.slug))} paires sur {integer(JUDGED_PAIRS)}.
          </p>
          <ConfusionTable />
          <p>{STUDENT_CHOICE.noFalseElevee}</p>
          {top && (
            <p className="small">
              Désaccord le plus fréquent : {integer(top.pairs)} paires jugées « {JUDGMENT_LABEL[top.judged]} »{' '}
              {top.computed === 'pas_equivalent' ? 'que le calcul laisse sans niveau' : `que le calcul classe « ${COMPUTED_LABEL[top.computed]} »`}.
            </p>
          )}
        </div>
        <div className="card methode-card">
          <h3 className="methode-card__title">
            Pourquoi {chosen.name} plutôt que {winner.name}
          </h3>
          <p>
            {winner.name} obtient le meilleur accord ; le modèle retenu pour le critère est {chosen.name}. Raison consignée dans le journal du
            critère :
          </p>
          <blockquote className="methode-quote">
            <p>{STUDENT_CHOICE.reason.text}</p>
          </blockquote>
          <ChoiceTable />
        </div>
      </div>
      <Callout tone="warning" title="Ce que la calibration ne garantit pas">
        <ul className="methode-callout-list">
          {!FREEZE_TARGET.reached && (
            <li>
              La cible du gel ({agreement(FREEZE_TARGET.agreement)}) n’est atteinte par aucun modèle : le meilleur obtient{' '}
              {agreement(winner.agreement)}, le modèle retenu {agreement(chosen.agreement)}.
            </li>
          )}
          <li>
            Les grilles de {integer(GRID_CORRECTION.courses.length)} cours ({integer(GRID_CORRECTION.notions)} notions) ont été précisées une
            fois, après un premier calcul de l’accord. {GRID_CORRECTION.limitation} Pour le modèle retenu, l’accord est passé de{' '}
            {agreement(GRID_CORRECTION.agreement.chosen.before)} à {agreement(GRID_CORRECTION.agreement.chosen.after)}.
          </li>
          <li>
            {integer(JUDGED_PAIRS)} paires, c’est peu : les échantillons ne comptaient que {integer(judged('elevee'))} paires jugées «{' '}
            {JUDGMENT_LABEL.elevee} » et {integer(judged('moyenne'))} jugées « {JUDGMENT_LABEL.moyenne} ».
          </li>
        </ul>
      </Callout>
    </Section>
  );
}
