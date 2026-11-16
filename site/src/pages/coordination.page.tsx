import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { buildCoverage, coverageSummary } from '../logic/coordination/coverage';
import type { CycleFilter, TermFilter } from '../logic/coordination/selection';
import { navigate } from '../router';
import { PageHeader, Section } from '../ui';
import { CellDetail } from './coordination/CellDetail';
import { CoverageMatrix, MatrixLegend } from './coordination/CoverageMatrix';
import { LevelsGuide } from './coordination/LevelsGuide';
import { Overview } from './coordination/Overview';
import { NO_PAIRS_FILTERS, PairsSection, type PairsFilters } from './coordination/PairsSection';
import { Segmented } from './coordination/Segmented';
import { CYCLE_OPTIONS, TERM_OPTIONS, count, formatInt, viewPhrase } from './coordination/text';
import { cellKey, readView, sameCell, sameView, viewHref, type CellRef, type CoordinationView } from './coordination/view';
import './coordination/coordination.css';
import type { DataPageProps, PageDefinition } from './types';

/** Où rendre le focus après le prochain affichage. */
type FocusTarget = { kind: 'detail' } | { kind: 'cell'; cell: CellRef } | { kind: 'pairs' };

/**
 * Espace coordination, pour les personnes coordonnatrices des échanges et le personnel des relations
 * internationales : la couverture des cours de Poly comparés dans chaque université partenaire (matrice et détail
 * d’une case), le tableau de toutes les correspondances avec son export CSV, et la lecture des niveaux. Trimestre,
 * cycle et case ouverte vivent dans l’adresse, pour qu’une vue se partage.
 */
function CoordinationPage({ data, query, today }: DataPageProps) {
  const [view, setView] = useState<CoordinationView>(() => readView(query));
  const [pairsFilters, setPairsFilters] = useState<PairsFilters>(NO_PAIRS_FILTERS);
  const [announcement, setAnnouncement] = useState('');
  // Un même message répété change d’une espace insécable, pour être annoncé de nouveau.
  const announce = useCallback((message: string) => setAnnouncement((prev) => (prev === message ? `${message} ` : message)), []);

  // L’adresse a changé sans passer par la page (saisie, lien) : la vue la suit.
  const queryKey = query.toString();
  useEffect(() => {
    const next = readView(new URLSearchParams(queryKey));
    setView((prev) => (sameView(prev, next) ? prev : next));
  }, [queryKey]);

  const coverage = useMemo(() => buildCoverage(data, { term: view.term, cycle: view.cycle }), [data, view.term, view.cycle]);
  const summary = useMemo(() => coverageSummary(coverage), [coverage]);
  const settings = viewPhrase(view.term, view.cycle);
  const universities = useMemo(() => coverage.columns.map((c) => c.university), [coverage]);

  // Une case inconnue des données (adresse ancienne ou modifiée) n’ouvre rien.
  const selected =
    view.cell !== null &&
    coverage.rows.some((r) => r.sigle === view.cell!.sigle) &&
    coverage.columns.some((c) => c.university.id === view.cell!.universityId)
      ? view.cell
      : null;

  const figures = useMemo(() => {
    const cells = coverage.rows.flatMap((row) => coverage.columns.map((c) => coverage.cells[row.sigle]![c.university.id]!));
    return {
      covered: cells.filter((cell) => cell.best !== null).length,
      total: cells.length,
      matches: cells.reduce((sum, cell) => sum + cell.candidates.length, 0),
      uncovered: coverage.rows.filter((row) => summary.bySigle[row.sigle]!.universitiesCovered === 0).length,
    };
  }, [coverage, summary]);

  const update = (next: CoordinationView) => {
    setView(next);
    navigate(viewHref(next), { replace: true });
  };
  const setTerm = (term: TermFilter) => update({ ...view, cell: selected, term });
  const setCycle = (cycle: CycleFilter) => update({ ...view, cell: selected, cycle });

  // Changement de trimestre ou de cycle : la nouvelle couverture est annoncée.
  const settingsKey = `${view.term}|${view.cycle}`;
  const announcedSettings = useRef(settingsKey);
  useEffect(() => {
    if (announcedSettings.current === settingsKey) return;
    announcedSettings.current = settingsKey;
    announce(
      `${settings} : ${count(figures.covered, 'case couverte', 'cases couvertes')} sur ${formatInt(figures.total)}, ${count(figures.matches, 'correspondance')}.`,
    );
  }, [settingsKey, settings, figures, announce]);

  // Focus : sur le titre du détail à l’ouverture, sur la case à la fermeture, sur le tableau quand une case y renvoie.
  const pendingFocus = useRef<FocusTarget | null>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const pairsStatus = useRef<HTMLParagraphElement>(null);
  const matrixArea = useRef<HTMLDivElement>(null);
  const cellButtons = useRef(new Map<string, HTMLButtonElement>()).current;
  useEffect(() => {
    const target = pendingFocus.current;
    if (target === null) return;
    pendingFocus.current = null;
    if (target.kind === 'detail') detailHeading.current?.focus();
    else if (target.kind === 'pairs') pairsStatus.current?.focus();
    else {
      const fallback = matrixArea.current?.querySelector<HTMLElement>('button[tabindex="0"], [role="region"][tabindex="0"]');
      (cellButtons.get(cellKey(target.cell)) ?? fallback)?.focus();
    }
  });

  const toggleCell = (cell: CellRef) => {
    if (sameCell(selected, cell)) {
      pendingFocus.current = { kind: 'cell', cell };
      update({ ...view, cell: null });
    } else {
      pendingFocus.current = { kind: 'detail' };
      update({ ...view, cell });
    }
  };
  const closeDetail = () => {
    if (!selected) return;
    pendingFocus.current = { kind: 'cell', cell: selected };
    update({ ...view, cell: null });
  };
  const showPairs = () => {
    if (!selected) return;
    pendingFocus.current = { kind: 'pairs' };
    setPairsFilters({ ...NO_PAIRS_FILTERS, sigle: selected.sigle, universityId: selected.universityId });
  };

  // Adresse partagée qui ouvre une case : le détail est amené à l’écran, sans déplacer le focus.
  const detailId = useId();
  const detailArea = useRef<HTMLDivElement>(null);
  const openedOnArrival = useRef(selected !== null);
  useEffect(() => {
    if (openedOnArrival.current) detailArea.current?.scrollIntoView?.({ block: 'start' });
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Coordination des échanges"
        title="Espace coordination"
        lead="Vue d’ensemble des correspondances calculées pour les cours de Poly comparés, par université partenaire, pour préparer l’examen des contrats d’études."
      />

      <Section id="apercu" title="Ce que présente cette page">
        <Overview data={data} />
      </Section>

      <Section id="reglages" title="Trimestre et cycle d’études" tone="muted">
        <p className="coord-lead">
          Ces réglages s’appliquent à la matrice et au tableau des correspondances. L’adresse de la page les garde : vous
          pouvez la copier pour partager une vue.
        </p>
        <div className="card coord-controls">
          <Segmented
            legend="Trimestre de départ à Poly"
            options={TERM_OPTIONS}
            value={view.term}
            onChange={setTerm}
            hint="Automne : cours offerts au trimestre d’automne de l’université d’accueil ; hiver : à son trimestre de printemps. Un cours dont le trimestre n’est pas publié reste affiché."
          />
          <Segmented
            legend="Cycle du cours d’accueil"
            options={CYCLE_OPTIONS}
            value={view.cycle}
            onChange={setCycle}
            hint="Cycle d’études publié par l’université pour chaque cours."
          />
          <p className="coord-controls__summary">
            <span className="coord-controls__figure">
              <strong>{formatInt(figures.covered)}</strong>
              {` ${figures.covered >= 2 ? 'cases couvertes' : 'case couverte'} sur ${formatInt(figures.total)}`}
            </span>
            <span className="coord-controls__figure">
              <strong>{formatInt(figures.matches)}</strong>
              {` ${figures.matches >= 2 ? 'correspondances' : 'correspondance'}`}
            </span>
            <span className="coord-controls__figure">
              <strong>{formatInt(figures.uncovered)}</strong>
              {' cours de Poly sans candidat'}
            </span>
          </p>
        </div>
      </Section>

      <Section id="matrice" title="Matrice de couverture">
        <p className="coord-lead">
          Une ligne par cours de Poly comparé, une colonne par université partenaire, regroupées par pays. Chaque case
          donne le meilleur niveau trouvé et le nombre de cours candidats ; sélectionnez une case pour voir tous ses
          candidats sous la matrice.
        </p>
        <MatrixLegend unknownCatalogs={coverage.columns.some((c) => c.status !== 'ok')} />
        <div ref={matrixArea}>
          <CoverageMatrix
            coverage={coverage}
            summary={summary}
            settings={settings}
            selected={selected}
            detailId={detailId}
            onToggle={toggleCell}
            cellButtons={cellButtons}
          />
        </div>
        <div id={detailId} ref={detailArea} className="coord-detail-area" hidden={selected === null}>
          {selected && (
            <CellDetail
              cell={selected}
              coverage={coverage}
              settings={settings}
              headingRef={detailHeading}
              onClose={closeDetail}
              onShowPairs={showPairs}
            />
          )}
        </div>
      </Section>

      <Section id="correspondances" title="Tableau des correspondances" tone="muted">
        <p className="coord-lead">
          Chaque correspondance calculée sur une ligne. Contrairement à l’outil des étudiants, aucun cours d’accueil n’est
          réservé à un seul cours de Poly : il apparaît pour chaque cours auquel il correspond.
        </p>
        <PairsSection
          data={data}
          term={view.term}
          cycle={view.cycle}
          today={today}
          courses={coverage.rows}
          universities={universities}
          settings={settings}
          filters={pairsFilters}
          onFiltersChange={setPairsFilters}
          statusRef={pairsStatus}
          announce={announce}
        />
      </Section>

      <Section id="lecture" title="Comment lire ces niveaux">
        <LevelsGuide data={data} />
      </Section>

      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </>
  );
}

export const page: PageDefinition = {
  path: '/coordination',
  title: 'Espace coordination',
  nav: { label: 'Coordination', order: 60 },
  Component: CoordinationPage,
};
