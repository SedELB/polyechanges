import type { University, UniversityFact } from '../../../../shared/types';
import { FactSource } from '../../components/FactSource';
import { COLLECTION_GUARDS, POLITE_FETCH, REFRESH_STEPS, SAVED_PAGE_MAX_AGE_DAYS } from '../../content/methode/collection';
import { formatDay } from '../../logic/format';
import { Section } from '../../ui';
import { hostName, type Overview, type ProvenanceExample } from './figures';
import { integer, percent, tenth } from './format';
import { SECTIONS } from './sections';

/** Nom du fait, pour l'exemple. */
const FACT_LABEL: Partial<Record<UniversityFact, string>> = {
  contactHoursPerCredit: 'heures de contact par crédit',
  creditSystem: 'système de crédits',
  'terms.fall.start': 'début du trimestre d’automne',
  'terms.spring.start': 'début du trimestre de printemps',
  name: 'nom de l’université',
};

/** Valeur du fait telle que le site l'affiche. */
function factValue(u: University, fact: UniversityFact): string {
  switch (fact) {
    case 'contactHoursPerCredit':
      return u.contactHoursPerCredit === null ? 'non publié' : `${tenth(u.contactHoursPerCredit)} h de contact par crédit`;
    case 'creditSystem':
      if (u.creditSystem === null) return 'non publié';
      return u.creditSystem === 'ECTS' ? 'crédits ECTS' : 'crédits propres à l’université';
    case 'terms.fall.start':
      return u.terms.fall?.start ? `automne : début le ${formatDay(u.terms.fall.start)}` : 'non publié';
    case 'terms.spring.start':
      return u.terms.spring?.start ? `printemps : début le ${formatDay(u.terms.spring.start)}` : 'non publié';
    default:
      return u.name;
  }
}

/** Empreinte abrégée : ses 12 premiers caractères. */
const shortHash = (sha256: string): string => `${sha256.slice(0, 12)}…`;

/** Majuscule initiale. */
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function Chain({ example }: { example: ProvenanceExample | null }) {
  const p = example?.provenance;
  return (
    <div className="methode-chain-block">
      {example && p ? (
        <p className="methode-chain-block__intro">
          Exemple suivi d’un bout à l’autre : {FACT_LABEL[example.fact] ?? 'un fait'} de <strong>{example.university.name}</strong>.
        </p>
      ) : null}
      <ol className="methode-chain">
        <li className="methode-chain__step">
          <span className="methode-chain__number" aria-hidden="true">
            1
          </span>
          <h3 className="methode-chain__title">Catalogue officiel</h3>
          <p className="methode-chain__text">
            La page ou le PDF publié par l’université : catalogue des cours, calendrier, règles des crédits. Les sites qui bloquent les
            robots sont enregistrés à la main depuis un navigateur.
          </p>
          {p && (
            <p className="methode-chain__example">
              <span className="methode-chain__example-label">Exemple</span>
              <a href={p.url} target="_blank" rel="noreferrer">
                {hostName(p.url)}
              </a>
            </p>
          )}
        </li>
        <li className="methode-chain__step">
          <span className="methode-chain__number" aria-hidden="true">
            2
          </span>
          <h3 className="methode-chain__title">Copie brute horodatée</h3>
          <p className="methode-chain__text">
            Chaque page lue est conservée telle quelle, avec sa date et son empreinte SHA-256 : la moindre modification de la page donne
            une autre empreinte.
          </p>
          {p && (
            <p className="methode-chain__example">
              <span className="methode-chain__example-label">Exemple</span>
              <span>copie du {formatDay(p.retrievedAt)}</span>
              <span>
                empreinte <code className="methode-code">{shortHash(p.sha256)}</code>
              </span>
            </p>
          )}
        </li>
        <li className="methode-chain__step">
          <span className="methode-chain__number" aria-hidden="true">
            3
          </span>
          <h3 className="methode-chain__title">Extrait exact et numéro de ligne</h3>
          <p className="methode-chain__text">
            Chaque fait garde l’extrait, mot pour mot, et sa ligne dans le texte de la copie ; chaque cours garde la ligne où il apparaît.
          </p>
          {p && (
            <p className="methode-chain__example">
              <span className="methode-chain__example-label">Exemple</span>
              <q className="methode-chain__quote" lang="en">
                {p.quote}
              </q>
              <span>ligne {integer(p.locator.line)}</span>
            </p>
          )}
        </li>
        <li className="methode-chain__step">
          <span className="methode-chain__number" aria-hidden="true">
            4
          </span>
          <h3 className="methode-chain__title">Affichage avec lien et date</h3>
          <p className="methode-chain__text">
            Le site affiche le fait avec un lien « source » : l’adresse de la page, la date de consultation et l’extrait.
          </p>
          {example && p && (
            <p className="methode-chain__example">
              <span className="methode-chain__example-label">Exemple</span>
              <span>
                {factValue(example.university, example.fact)}{' '}
                <FactSource label={FACT_LABEL[example.fact] ?? 'fait'} provenance={p} />
              </span>
            </p>
          )}
        </li>
      </ol>
    </div>
  );
}

/** Section 2 : provenance des données, garde-fous de la collecte, rafraîchissement annuel, cours retenus. */
export function Provenance({ figures, example }: { figures: Overview; example: ProvenanceExample | null }) {
  const guards = [
    {
      title: COLLECTION_GUARDS.minCourses === 1 ? 'Aucun cours lu' : `Moins de ${integer(COLLECTION_GUARDS.minCourses)} cours lus`,
      text: 'la page de la source a sans doute changé de forme.',
    },
    {
      title: `Plus de ${percent(COLLECTION_GUARDS.maxLoss, 0)} de cours en moins qu’à la collecte précédente`,
      text: 'sauf baisse voulue, déclarée avec sa raison.',
    },
    {
      title: `Plus de ${percent(COLLECTION_GUARDS.maxEmptyDescriptions, 0)} de descriptions vides`,
      text: 'sauf pour une source qui déclare ne publier aucune description.',
    },
  ];
  return (
    <Section id={SECTIONS.donnees.id} title={SECTIONS.donnees.title} tone="muted">
      <p className="lead methode-lead">
        {integer(figures.universities)} universités partenaires, {integer(figures.hostCourses)} cours d’accueil et{' '}
        {integer(figures.sourcedFacts)} faits sur les universités (calendrier des trimestres, système de crédits, contacts…) : chaque
        élément suit la même chaîne, de la page publiée par l’université jusqu’à l’affichage.
      </p>
      <Chain example={example} />
      <div className="methode-cards">
        <div className="card methode-card">
          <h3 className="methode-card__title">Garde-fous de la collecte</h3>
          <p>
            Une collecte qui enfreint l’une de ces règles échoue : les cours déjà en base restent tels quels, et l’export est refusé tant
            que la source n’a pas été relue avec succès.
          </p>
          <ul className="methode-rules">
            {guards.map((g) => (
              <li key={g.title}>
                <strong>{g.title}</strong> : {g.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="card methode-card">
          <h3 className="methode-card__title">Rafraîchissement annuel</h3>
          <p>Une fois par année, toute la chaîne est relancée dans cet ordre ; une étape qui échoue arrête les suivantes.</p>
          <ol className="methode-steps-list">
            {REFRESH_STEPS.map((s) => (
              <li key={s.script}>{capitalize(s.text)}.</li>
            ))}
          </ol>
          <p className="small">
            Les pages enregistrées à la main depuis plus de {integer(SAVED_PAGE_MAX_AGE_DAYS)} jours sont signalées, pour être enregistrées
            de nouveau.
          </p>
        </div>
        <div className="card methode-card">
          <h3 className="methode-card__title">Cours retenus et lecture des sites</h3>
          <p>
            Seuls les cours annoncés en anglais, ou dont la langue n’est pas publiée, sont comparés et affichés :{' '}
            {integer(figures.english)} en anglais et {integer(figures.unknownLanguage)} de langue non publiée.
          </p>
          <p>
            La collecte {POLITE_FETCH.respectsRobotsTxt ? 'respecte le fichier robots.txt de chaque site, ' : ''}attend au moins{' '}
            {integer(POLITE_FETCH.minDelaySeconds)} secondes entre deux requêtes au même site et se présente sous le nom{' '}
            <code className="methode-code">{POLITE_FETCH.userAgent}</code>.
          </p>
        </div>
      </div>
    </Section>
  );
}
