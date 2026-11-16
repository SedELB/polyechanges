import type { ReactNode } from 'react';

/** Icônes de l'accueil, dessin au trait de 24 unités, décoratives : le texte voisin dit toujours la même chose. */
function Icon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Page citée : document au coin replié, avec un maillon. */
export function SourceIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4" />
      <path d="M14 3v4a1 1 0 0 0 1 1h4" />
      <path d="M19 8v3" />
      <path d="M16.5 15.5h-1a2 2 0 0 0 0 4h1" />
      <path d="M19.5 15.5h1a2 2 0 0 1 0 4h-1" />
      <path d="M16.5 17.5h3" />
    </Icon>
  );
}

/** Méthode gelée : cadenas fermé sur une coche. */
export function FrozenIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <path d="m9.5 15.5 1.75 1.75 3.25-3.5" />
    </Icon>
  );
}

/** Décision humaine : silhouette et coche. */
export function PersonIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <circle cx="10" cy="7.5" r="3.5" />
      <path d="M3.5 20a6.5 6.5 0 0 1 11.2-4.5" />
      <path d="m15.5 18.5 2 2 3.75-4" />
    </Icon>
  );
}

/** Correspondance entre deux cours : deux flèches opposées. */
export function PairIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M7 4v16" />
      <path d="m3.5 16.5 3.5 3.5 3.5-3.5" />
      <path d="M17 20V4" />
      <path d="m13.5 7.5 3.5-3.5 3.5 3.5" />
    </Icon>
  );
}

/** Lien qui s'ouvre dans un nouvel onglet : flèche qui sort d'un cadre. */
export function ExternalIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </Icon>
  );
}
