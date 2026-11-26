import { useMemo, useState, type ReactNode } from 'react';
import type { SiteData } from '../../../shared/siteData';
import type { CountryCode, PolyTerm } from '../../../shared/types';
import { TermToggle } from '../components/TermToggle';
import { UniversityCard } from '../components/UniversityCard';
import { countryShortName, isAllCountries } from '../logic/countries';
import { rankUniversities, type RankedUniversity } from '../logic/rank';
import { departureYear as defaultDepartureYear } from '../logic/termDates';
import './Results.css';

export function Results({
  data,
  countryCode,
  term,
  selectedSigles,
  departureYear,
  today,
  onTermChange,
  onOtherCountry,
  choices = [],
  choiceError = null,
  onToggleChoice,
  onOpenChoices,
  share,
}: {
  data: SiteData;
  countryCode: CountryCode;
  term: PolyTerm;
  selectedSigles: string[];
  departureYear?: number;
  today?: Date;
  onTermChange: (term: PolyTerm) => void;
  onOtherCountry: () => void;
  choices?: string[];
  choiceError?: string | null;
  onToggleChoice?: (universityId: string) => void;
  onOpenChoices?: () => void;
  /** Partage de la sélection (lien à copier), rangé avec « Voir mes choix ». */
  share?: ReactNode;
}) {
  const ranked = useMemo(
    () => rankUniversities({ data, countryCode, term, selectedSigles }),
    [data, countryCode, term, selectedSigles],
  );
  const year = departureYear ?? defaultDepartureYear(term, today);
  const nothingCovered = ranked.every((r) => r.covered === 0);
  const world = isAllCountries(countryCode);
  const [showAll, setShowAll] = useState(false);
  // Tous les pays : seules les universités qui couvrent au moins un cours, les autres sur demande.
  const hidden = world && !showAll ? ranked.filter((r) => r.covered === 0).length : 0;
  const shown = hidden > 0 ? ranked.filter((r) => r.covered > 0) : ranked;
  const showChoices = onOpenChoices !== undefined && choices.length > 0;

  return (
    <section className="results stack" aria-labelledby="results-title">
      <h1 id="results-title" className="question">
        Où ces cours existent-ils ?
      </h1>
      <p className="notice results__note">Niveaux calculés automatiquement, non vérifiés par un humain</p>
      {world && (
        <p className="small">
          Universités de tous les pays, classées par nombre de cours couverts pour le trimestre choisi.
        </p>
      )}
      <TermToggle term={term} onChange={onTermChange} universities={shown.map((r) => r.university)} departureYear={year} />
      {nothingCovered && (
        <div className="notice results__empty">
          <p>
            {world
              ? 'Aucun équivalent trouvé, dans aucun pays, pour les cours choisis.'
              : 'Aucun équivalent trouvé dans ce pays pour les cours choisis.'}
          </p>
          <button type="button" className="btn" onClick={onOtherCountry}>
            {world ? 'Choisir un pays' : 'Choisir un autre pays'}
          </button>
        </div>
      )}
      {choiceError && (
        <p role="alert" className="notice">
          {choiceError}
        </p>
      )}
      {(showChoices || share) && (
        <div className="results__actions">
          {showChoices && (
            <button type="button" className="btn" onClick={onOpenChoices}>
              {`Voir mes choix (${choices.length})`}
            </button>
          )}
          {share}
        </div>
      )}
      <div className="results__list">
        {shown.map((r) => (
          <UniversityCard
            key={r.university.id}
            ranked={world ? withCountry(r) : r}
            data={data}
            chosen={choices.includes(r.university.id)}
            onToggleChoice={onToggleChoice ? () => onToggleChoice(r.university.id) : undefined}
          />
        ))}
      </div>
      {hidden > 0 && !nothingCovered && (
        <button type="button" className="btn btn--ghost" onClick={() => setShowAll(true)}>
          {hidden === 1 ? "Voir aussi l’université sans équivalent pour ces cours" : `Voir aussi les ${hidden} universités sans équivalent pour ces cours`}
        </button>
      )}
    </section>
  );
}

/** Tous les pays : la ville de la carte porte aussi le pays (« Taipei · Taïwan »), la carte restant inchangée. */
function withCountry(r: RankedUniversity): RankedUniversity {
  const { university } = r;
  return { ...r, university: { ...university, city: [university.city, countryShortName(university.countryCode)].filter(Boolean).join(' · ') } };
}
