import type { ReactNode } from 'react';
import type { University } from '../../../../shared/types';
import { FactSource } from '../../components/FactSource';
import { Restrictions } from '../../components/Restrictions';
import { factRows, type FactRow } from '../../logic/universities/stats';
import { Section } from '../../ui';
import { displayUrl, lowerFirst } from '../universites/format';

/** Faits de la fiche hors trimestres (section suivante) et restrictions (sous le tableau). */
export function sheetRows(university: University): FactRow[] {
  return factRows(university).filter((row) => !row.fact.startsWith('terms.') && row.fact !== 'restrictions');
}

const EMAIL = /([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/;

/** Texte publié dont les adresses courriel deviennent des liens. */
function withEmailLinks(text: string): ReactNode[] {
  return text.split(EMAIL).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={`mailto:${part}`}>
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/** Valeur d’un fait : lien pour une adresse web, courriel cliquable pour le contact, texte sinon. */
function FactValue({ row }: { row: FactRow }) {
  if (row.fact === 'website' || row.fact === 'catalogUrl') {
    return (
      <a href={row.value} target="_blank" rel="noreferrer" className="uni-facts__url">
        {displayUrl(row.value)}
        <span className="visually-hidden"> (nouvel onglet)</span>
      </a>
    );
  }
  if (row.fact === 'exchangeContact') return <span lang="en">{withEmailLinks(row.value)}</span>;
  return <>{row.value}</>;
}

/** Fiche de l’université : chaque fait publié avec sa source, puis les restrictions pour les étudiants d’échange. */
export function FactsSection({ university }: { university: University }) {
  const rows = sheetRows(university);
  const restrictions = university.restrictions?.trim();
  return (
    <Section id="fiche" title="Fiche de l’université">
      <p className="uni-section__lead">
        Chaque information vient d’une page de l’université ; « source » donne l’adresse, la date de consultation et
        l’extrait exact.
      </p>
      <div className="uni-sheet">
      <div className="table-wrap">
        <table className="table uni-facts">
          <caption className="visually-hidden">Fiche de {university.name}, avec la source de chaque information</caption>
          <thead>
            <tr>
              <th scope="col">Information</th>
              <th scope="col">Valeur relevée</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.fact}>
                <th scope="row">{row.label}</th>
                <td>
                  <FactValue row={row} /> <FactSource label={lowerFirst(row.label)} provenance={row.provenance} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {university.exchange !== undefined && (
        <p className="uni-facts__none">
          Les coordonnées de personnes publiées dans MoveOn ne sont pas reprises ici : consultez la fiche de l’entente
          publiée par Poly dans MoveOn.
        </p>
      )}
      {restrictions ? (
        <Restrictions university={university} />
      ) : (
        <p className="uni-facts__none">Aucune restriction pour les étudiants d’échange relevée dans les sources consultées.</p>
      )}
      </div>
    </Section>
  );
}
