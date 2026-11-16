import type { ReactNode } from 'react';

export interface PageHeaderProps {
  /** Petit libellé au-dessus du titre : rubrique, catégorie. */
  eyebrow?: ReactNode;
  /** Titre de la page, rendu dans le seul `h1` de la page. */
  title: ReactNode;
  /** Phrase d’introduction sous le titre. */
  lead?: ReactNode;
  /** Actions sous l’introduction : boutons, liens. */
  children?: ReactNode;
}

/**
 * En-tête d’une page : bande pleine largeur avec le titre (`h1`), une rubrique et une introduction facultatives.
 * Une page n’en affiche qu’un, en premier dans son contenu.
 */
export function PageHeader({ eyebrow, title, lead, children }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="container page-header__inner">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="page-header__title">{title}</h1>
        {lead ? <p className="lead page-header__lead">{lead}</p> : null}
        {children ? <div className="page-header__actions">{children}</div> : null}
      </div>
    </header>
  );
}
