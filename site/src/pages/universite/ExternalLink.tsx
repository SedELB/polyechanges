import type { ReactNode } from 'react';

/** Lien vers un site externe, ouvert dans un nouvel onglet ; le nom du lien le dit, l’icône le montre. */
export function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className ? `uni-external ${className}` : 'uni-external'}>
      {children}
      <span className="visually-hidden"> (nouvel onglet)</span>
      <svg className="uni-external__icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M9.5 2.5h4v4M13.5 2.5 7.5 8.5M12 9.5V13a.5.5 0 0 1-.5.5h-8A.5.5 0 0 1 3 13V5a.5.5 0 0 1 .5-.5H7" />
      </svg>
    </a>
  );
}
