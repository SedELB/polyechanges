import type { University } from '../../../../shared/types';
import { CATALOG_STATUS_LABEL, CATALOG_STATUS_NOTE } from '../../content/universites/catalogue';
import type { UniversityStats } from '../../logic/universities/stats';
import { Callout, Section, Stat } from '../../ui';
import { countOf, formatCount, formatPeriod } from '../universites/format';
import { ExternalLink } from './ExternalLink';

/** Phrase d’introduction : combien de cours, quand ils ont été relevés et dans quelle langue. */
function coursesLead(stats: UniversityStats): string {
  const when = stats.oldestCollectedAt && stats.latestCollectedAt ? ` ${formatPeriod(stats.oldestCollectedAt, stats.latestCollectedAt)}` : '';
  const where = `${when} dans le catalogue de l’université`;
  if (stats.english === stats.courses) return `${countOf(stats.courses, 'cours en anglais relevé', 'cours en anglais relevés')}${where}.`;
  const courses = countOf(stats.courses, 'cours relevé', 'cours relevés');
  if (stats.english === 0) return `${courses}${where} ; la source ne précise pas leur langue d’enseignement.`;
  return `${courses}${where}, dont ${formatCount(stats.english)} en anglais ; la source ne précise pas la langue des autres.`;
}

/** Cours dont seul le titre a pu être comparé, faute de description publiée. */
function descriptionNote(stats: UniversityStats): string | null {
  const missing = stats.courses - stats.withDescription;
  if (missing === 0) return null;
  if (stats.withDescription === 0) {
    return 'Aucun de ces cours n’a de description publiée : seuls les titres ont été comparés, ce qui rend les correspondances moins sûres.';
  }
  return `${countOf(missing, 'cours n’a', 'cours n’ont')} pas de description publiée : pour ${missing >= 2 ? 'eux' : 'lui'}, seul le titre a été comparé.`;
}

/** Cours répertoriés de l’université : par cycle, avec ou sans description, date de relevé ; ou l’état du catalogue. */
export function CoursesSection({ university, stats }: { university: University; stats: UniversityStats }) {
  if (stats.status !== 'ok') {
    return (
      <Section id="cours" title="Cours répertoriés">
        <Callout tone="warning" title={CATALOG_STATUS_LABEL[stats.status]}>
          <p>{CATALOG_STATUS_NOTE[stats.status]}</p>
        </Callout>
      </Section>
    );
  }
  const note = descriptionNote(stats);
  const catalog = university.catalogUrl && (
    <p>
      <ExternalLink href={university.catalogUrl} className="uni-section__link">
        Consulter le catalogue de l’université
      </ExternalLink>
    </p>
  );
  if (stats.courses === 0) {
    return (
      <Section id="cours" title="Cours répertoriés">
        <p className="uni-section__lead">Aucun cours de cette université n’est répertorié.</p>
        {catalog}
      </Section>
    );
  }
  return (
    <Section id="cours" title="Cours répertoriés">
      <p className="uni-section__lead">{coursesLead(stats)}</p>
      <div className="grid--3 uni-figures">
        <Stat value={formatCount(stats.undergrad)} label="Cours de 1er cycle" />
        <Stat value={formatCount(stats.grad)} label="Cours de cycles supérieurs" />
        <Stat value={formatCount(stats.withDescription)} label="Cours avec une description publiée" hint={`sur ${formatCount(stats.courses)}`} />
      </div>
      {note && <p className="uni-section__note">{note}</p>}
      {catalog}
    </Section>
  );
}
