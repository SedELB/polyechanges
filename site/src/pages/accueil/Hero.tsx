import type { MouseEvent } from 'react';
import type { SiteData } from '../../../../shared/siteData';
import { Link } from '../../router';
import { ExamplePair } from './ExamplePair';

/** Ancre de la section « Comment ça marche ». */
export const HOW_ID = 'comment-ca-marche';

/**
 * Mène à une section de la page sans toucher au fragment de l’adresse, qui porte la page (comme le lien
 * d’évitement) : défilement doux, sauf mouvement réduit, et focus sur la section. Ctrl, Cmd, Maj ou le clic du
 * milieu gardent leur effet habituel.
 */
export function goToSection(event: MouseEvent<HTMLAnchorElement>, id: string): void {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // jsdom ne connaît pas scrollIntoView.
  target.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

/**
 * En-tête de l’accueil : rubrique, titre (le seul `h1`), introduction et actions, à côté d’un exemple réel tiré des
 * données. Le texte s’affiche tout de suite ; l’exemple garde sa place tant que les données chargent.
 */
export function Hero({ data, late = false }: { data: SiteData | null; late?: boolean }) {
  return (
    <div className="accueil-hero">
      <div className="container accueil-hero__inner">
        <header className="accueil-hero__text">
          <p className="eyebrow">Échanges internationaux · génie logiciel</p>
          <h1 className="accueil-hero__title">Trouve les cours qui comptent pour ton échange, en quelques minutes</h1>
          <p className="lead accueil-hero__lead">
            Polyéchanges compare les cours de Poly aux catalogues des universités partenaires, montre d’où vient
            chaque information et prépare l’ébauche de ton contrat d’études.
          </p>
          <div className="accueil-hero__actions">
            <Link to="/outil" className="btn btn--lg">
              Trouver mes équivalences
            </Link>
            <a href={`#${HOW_ID}`} className="btn btn--secondary btn--lg" onClick={(event) => goToSection(event, HOW_ID)}>
              Comment ça marche
            </a>
          </div>
        </header>
        <ExamplePair data={data} late={late} />
      </div>
    </div>
  );
}
