import type { PolyTerm } from '../../../shared/types';
import { FactSource } from '../components/FactSource';
import { compareUniversities, type ComparedUniversity } from '../logic/compare';

/**
 * Les universités gardées côte à côte (2 ou 3) : une colonne par université, une ligne par critère. Un fait que la
 * source ne publie pas s'affiche « non publié » ; un fait lu sur une page garde sa source.
 */
export function Comparison({ items, term }: { items: ComparedUniversity[]; term: PolyTerm }) {
  if (items.length < 2) return null;
  const rows = compareUniversities(items, term);
  return (
    <section className="stack" aria-labelledby="comparison-title">
      <h2 id="comparison-title">Comparer côte à côte</h2>
      <div className="table-wrap">
        <table className="table choices__compare">
          <caption>{`Comparaison de ${items.length} universités, trimestre ${term}`}</caption>
          <thead>
            <tr>
              <th scope="col">Critère</th>
              {items.map(({ ranked }) => (
                <th key={ranked.university.id} scope="col">
                  {ranked.university.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {row.cells.map((cell, i) => (
                  <td key={items[i]!.ranked.university.id}>
                    {cell.value}
                    {cell.provenance && (
                      <>
                        {' '}
                        <FactSource label={`${row.label.toLowerCase()}, ${items[i]!.ranked.university.name}`} provenance={cell.provenance} />
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">« non publié » : la source de l’université ou MoveOn ne donne pas ce fait.</p>
    </section>
  );
}
