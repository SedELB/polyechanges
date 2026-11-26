import { CalendarExport } from '../components/CalendarExport';
import { FactSource } from '../components/FactSource';
import { depositEvents } from '../logic/calendar/events';
import { GUIDE_PAGES, GUIDE_SECTIONS, guideProvenance } from '../content/guide/guide';
import { Link } from '../router';
import { Callout, PageHeader, Section } from '../ui';
import type { PageDefinition } from './types';
import './guide/guide.css';

const sources = Object.values(GUIDE_PAGES);

/** Les étapes d'un échange, de la demande au retour, chaque phrase avec sa source sur le site étudiant de Poly. */
function GuidePage() {
  return (
    <>
      <PageHeader
        eyebrow="Guide"
        title="L’échange, étape par étape"
        lead="Conditions, dates, dossier, sélection, argent, départ et retour : l’essentiel des pages du Programme d’échanges internationaux du site étudiant de Poly, chaque phrase avec sa source."
      />
      <Section narrow>
        <Callout tone="info" title="Les pages de Poly font foi">
          Ce résumé peut prendre du retard sur le site étudiant : vérifiez les dates et les règles sur la page citée
          (bouton « source ») avant de déposer votre demande. Pour les cours, voyez <Link to="/outil">l’outil Équivalences</Link>.
        </Callout>
      </Section>
      {GUIDE_SECTIONS.map((section, i) => (
        <Section key={section.id} id={section.id} title={section.title} tone={i % 2 === 1 ? 'muted' : 'default'} narrow>
          <ul className="guide-facts">
            {section.facts.map((fact) => (
              <li key={`${fact.page}-${fact.line}-${fact.quote}`}>
                {fact.text} <FactSource label={fact.text} provenance={guideProvenance(fact)} />
              </li>
            ))}
          </ul>
          {section.id === 'calendrier' && (
            <p>
              <CalendarExport events={depositEvents()} fileName="polyechanges-periodes-de-depot.ics" label="Ajouter les périodes de dépôt à mon agenda (.ics)" />
            </p>
          )}
        </Section>
      ))}
      <Section title="Pages consultées" narrow>
        <ul className="guide-sources">
          {sources.map((s) => (
            <li key={s.slug}>
              <a href={`https://etudiant.polymtl.ca/echanges-internationaux/${s.slug}`} target="_blank" rel="noreferrer">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
        <p className="guide-note">Copies du 25 novembre 2026.</p>
      </Section>
    </>
  );
}

export const page: PageDefinition = {
  path: '/guide',
  title: 'Guide de l’échange',
  nav: { label: 'Guide', order: 50 },
  needsData: false,
  Component: GuidePage,
};
