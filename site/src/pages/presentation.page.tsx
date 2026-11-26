import { useMemo } from 'react';
import type { SiteData } from '../../../shared/siteData';
import { FactSource } from '../components/FactSource';
import { ORIENTATION_CODE_RULE } from '../content/guide/contractRules';
import { GUIDE_SECTIONS, guideProvenance, type GuideFact } from '../content/guide/guide';
import { Link } from '../router';
import { Callout, PageHeader, Section, Stat } from '../ui';
import { overview } from './methode/figures';
import { integer } from './methode/format';
import type { PageDefinition, PageProps } from './types';
import './methode/methode.css';

/** Faits du Guide cités par la présentation, retrouvés par leur extrait exact (le test vérifie qu'ils existent). */
export const CITED_QUOTES = [
  'Vous devez compléter un contrat d’études pour chacun de vos choix de destination.',
  'sélectionner et mettre en ordre de préférence trois choix de destinations',
] as const;

const allFacts = GUIDE_SECTIONS.flatMap((s) => s.facts);
export const guideFactCount = allFacts.length;

export function citedFact(quote: string): GuideFact | undefined {
  return allFacts.find((f) => f.quote === quote);
}

function Cited({ quote }: { quote: string }) {
  const fact = citedFact(quote);
  if (!fact) return null;
  return (
    <li>
      {fact.text} <FactSource label={fact.text} provenance={guideProvenance(fact)} />
    </li>
  );
}

/** Présentation du projet aux personnes de Poly : problème, solution, fiabilité, chiffres et feuille de route. */
function PresentationPage({ data }: PageProps) {
  const site = data as SiteData;
  const figures = useMemo(() => overview(site), [site]);
  return (
    <>
      <PageHeader
        eyebrow="Présentation"
        title="Polyéchanges en bref"
        lead="Un site étudiant, non officiel, qui aide à préparer les contrats d’études d’un échange : ce qu’il résout, comment il fonctionne, ce qu’il vaut et ce qui vient ensuite."
      />
      <Section id="probleme" title="Le problème" narrow>
        <ul className="methode-facts">
          {CITED_QUOTES.map((q) => (
            <Cited key={q} quote={q} />
          ))}
          <li>
            Chaque contrat se prépare donc avant toute réponse, souvent pour trois universités, en cherchant soi-même
            des cours comparables dans des catalogues étrangers.
          </li>
          <li>
            Aucune liste de correspondances déjà acceptées n’est publiée pour s’appuyer sur les dossiers précédents,
            notamment en génie logiciel : les niveaux de ce site sont calculés, pas tirés de précédents.
          </li>
        </ul>
      </Section>
      <Section id="solution" title="Ce que fait le site" tone="muted" narrow>
        <ul className="methode-facts">
          <li>
            <Link to="/outil">L’outil Équivalences</Link> propose, pour chaque cours de Poly, des cours d’accueil
            comparables avec un niveau et la charge de travail, puis une ébauche de contrat à apporter à la personne
            coordonnatrice.
          </li>
          <li>
            L’ébauche signale les dépassements de crédits et les règles du Guide pour les contrats d’études, par
            exemple : {ORIENTATION_CODE_RULE.text}{' '}
            <FactSource label="Règle ING500x" provenance={ORIENTATION_CODE_RULE.provenance} />
          </li>
          <li>
            <Link to="/guide">Le Guide</Link> résume les étapes de l’échange en {integer(guideFactCount)} phrases, chacune
            avec sa page source sur le site étudiant de Poly.
          </li>
          <li>
            <Link to="/universites">Les fiches Universités</Link> et <Link to="/cours">les cours</Link> donnent les
            catalogues lus, avec leur source.
          </li>
        </ul>
      </Section>
      <Section id="fiabilite" title="Fiabilité" narrow>
        <Callout tone="warning" title="Des pistes, pas des décisions">
          Les niveaux sont calculés automatiquement et ne sont vérifiés par aucun humain. Seule la personne coordonnatrice
          des échanges du département décide du contrat d’études.
        </Callout>
        <p className="methode-lead">
          Le critère a été calibré à l’aveugle puis gelé ; ses limites sont publiées chiffres à l’appui. Tout est
          détaillé sur la page <Link to="/methode">Méthode</Link>.
        </p>
      </Section>
      <Section id="chiffres" title="En chiffres" tone="muted" narrow>
        <div className="methode-stats">
          <Stat value={integer(figures.universities)} label="universités partenaires" />
          <Stat value={integer(figures.catalogsRead)} label="catalogues lus" />
          <Stat value={integer(figures.hostCourses)} label="cours d’accueil" />
          <Stat value={integer(figures.gridCourses)} label="cours de Poly comparés" />
          <Stat value={integer(figures.matches)} label="correspondances proposées" />
          <Stat value={integer(figures.sourcedFacts)} label="faits sourcés sur les universités" />
        </div>
      </Section>
      <Section id="feuille-de-route" title="Feuille de route" narrow>
        <ul className="methode-facts">
          <li>Étendre l’annuaire aux autres universités d’échange de Poly, avec places, candidatures et moyenne requise.</li>
          <li>Lire leurs catalogues de cours, puis recalculer les correspondances avec le même critère gelé.</li>
          <li>Comparer deux ou trois universités côte à côte et signaler une correspondance douteuse.</li>
          <li>Exporter les dates limites et les trimestres dans un agenda (.ics).</li>
        </ul>
      </Section>
      <Section id="contact" title="Contact" tone="muted" narrow>
        <p className="methode-lead">
          Le code et le suivi du projet sont sur GitHub :{' '}
          <a href="https://github.com/SedELB/polyechanges" target="_blank" rel="noreferrer">
            github.com/SedELB/polyechanges
            <span className="visually-hidden"> (nouvel onglet)</span>
          </a>
          .
        </p>
      </Section>
    </>
  );
}

export const page: PageDefinition = {
  path: '/presentation',
  title: 'Présentation',
  Component: PresentationPage,
};
