import { useId, type ReactNode } from 'react';

export interface SectionProps {
  /** Identifiant de la section (ancre interne). */
  id?: string;
  /** Titre de la section, en `h2` ; il nomme aussi la région pour les lecteurs d’écran. */
  title?: ReactNode;
  /** `muted` : fond teinté et filets, pour alterner avec les sections voisines. Par défaut, aucun fond. */
  tone?: 'default' | 'muted';
  /** Colonne de lecture (46 rem) au lieu de la colonne de page (72 rem). */
  narrow?: boolean;
  children: ReactNode;
}

/** Bande pleine largeur d’une page, avec son contenu centré dans la colonne et un titre facultatif. */
export function Section({ id, title, tone = 'default', narrow = false, children }: SectionProps) {
  const autoId = useId();
  const titleId = `${id ?? autoId}-titre`;
  return (
    <section
      id={id}
      className={tone === 'muted' ? 'section section--muted' : 'section'}
      aria-labelledby={title ? titleId : undefined}
    >
      <div className={`container${narrow ? ' container--narrow' : ''} section__inner`}>
        {title ? (
          <h2 id={titleId} className="section__title">
            {title}
          </h2>
        ) : null}
        {children}
      </div>
    </section>
  );
}
