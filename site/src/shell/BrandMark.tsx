/**
 * Marque de Polyéchanges, dessin original : deux anneaux entrelacés, deux universités liées par l’échange. Terre cuite
 * de marque et accent sarcelle (variables CSS, donc adaptés au thème sombre). Décorative : le nom l’accompagne toujours.
 * Même dessin que public/favicon.svg.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path className="brand-mark__a" d="M11.88 23A7 7 0 1 1 18.62 18.28" />
      <path className="brand-mark__b" d="M20.12 9A7 7 0 1 1 13.38 13.72" />
    </svg>
  );
}
