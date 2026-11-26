import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SiteData } from '../../../shared/siteData';
import type { PolyTerm } from '../../../shared/types';
import { ContractDraftView } from '../components/ContractDraft';
import { Restrictions } from '../components/Restrictions';
import { loadManual, saveManual } from '../logic/choices';
import { buildContractDraft, type ManualEntry } from '../logic/contract';
import { rankUniversities, TERM_MAP, type RankedUniversity } from '../logic/rank';
import { Comparison } from './Comparison';
import { CalendarExport } from '../components/CalendarExport';
import { depositEvents, termEvents } from '../logic/calendar/events';
import './MyChoices.css';

export function MyChoices({
  data,
  ids,
  term,
  selectedSigles,
  onRemove,
  onBack,
  share,
}: {
  data: SiteData;
  ids: string[];
  term: PolyTerm;
  selectedSigles: string[];
  onRemove: (id: string) => void;
  onBack: () => void;
  /** Partage de la sélection (lien à copier), sous l’introduction ; absent tant qu’aucune université n’est gardée. */
  share?: ReactNode;
}) {
  const [manual, setManual] = useState<Record<string, ManualEntry[]>>(() => loadManual());

  // Les ajouts des universités qui ne sont plus gardées sont oubliés.
  useEffect(() => {
    setManual((prev) => {
      const kept = Object.fromEntries(Object.entries(prev).filter(([id]) => ids.includes(id)));
      if (Object.keys(kept).length === Object.keys(prev).length) return prev;
      saveManual(kept);
      return kept;
    });
  }, [ids]);

  const chosen = useMemo(() => {
    const out: RankedUniversity[] = [];
    for (const id of ids) {
      const university = data.universities.find((u) => u.id === id);
      if (!university) continue;
      const ranked = rankUniversities({ data, countryCode: university.countryCode, term, selectedSigles }).find(
        (r) => r.university.id === id,
      );
      if (ranked) out.push(ranked);
    }
    return out;
  }, [data, ids, term, selectedSigles]);

  if (chosen.length === 0) {
    return (
      <section className="choices stack" aria-labelledby="choices-title">
        <h1 id="choices-title" className="question">
          Mes choix
        </h1>
        <p className="lead">Tu n’as encore gardé aucune université.</p>
        <button type="button" className="btn" onClick={onBack}>
          Voir les résultats
        </button>
      </section>
    );
  }

  const drafts = chosen.map((r) =>
    buildContractDraft({
      university: r.university,
      pairs: r.pairs,
      polyCourses: data.polyCourses,
      manual: manual[r.university.id] ?? [],
      meta: data.meta,
    }),
  );

  return (
    <section className="choices stack" aria-labelledby="choices-title">
      <h1 id="choices-title" className="question">
        Mes choix
      </h1>
      <p className="notice">Niveaux calculés automatiquement, non vérifiés par un humain</p>
      <p className="small">Jusqu’à 3 universités, gardées dans ce navigateur. Les cours sont ceux que tu as sélectionnés, pour le trimestre {term}.</p>
      <div className="choices__actions">
        {share}
        <CalendarExport
          events={[...depositEvents(), ...chosen.flatMap((r) => termEvents(r.university, TERM_MAP[term]))]}
          fileName="polyechanges-mes-dates.ics"
        />
      </div>
      <Comparison items={chosen.map((ranked, i) => ({ ranked, draft: drafts[i]! }))} term={term} />
      {chosen.map((r, i) => {
        const entries = manual[r.university.id] ?? [];
        const draft = drafts[i]!;
        const update = (next: ManualEntry[]) => {
          const all = { ...manual, [r.university.id]: next };
          if (next.length === 0) delete all[r.university.id];
          setManual(all);
          saveManual(all);
        };
        return (
          <article key={r.university.id} className="choices__uni card" aria-label={r.university.name}>
            <header className="choices__head">
              <div>
                <h2 className="choices__name">{r.university.name}</h2>
                <p className="small">{r.university.city}</p>
              </div>
              <button type="button" className="btn btn--ghost" onClick={() => onRemove(r.university.id)}>
                {`Retirer ${r.university.name}`}
              </button>
            </header>
            <Restrictions university={r.university} />
            <ContractDraftView
              university={r.university}
              criterionVersion={data.meta.criterionVersion}
              draft={draft}
              pairs={r.pairs}
              onAddManual={(entry) => update([...entries, entry])}
              onRemoveManual={(index) => update(entries.filter((_, i) => i !== index))}
            />
          </article>
        );
      })}
    </section>
  );
}
