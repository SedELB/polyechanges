import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { SiteMeta } from '../../../shared/siteData';
import { Banner } from '../components/Banner';
import type { NavPage } from '../pages/types';
import { Link, useLocation } from '../router';
import { BrandMark } from './BrandMark';

export const NAV_ID = 'site-nav';

/** Publie la hauteur de l’en-tête collant dans --header-height (barres collantes, défilement vers le focus). */
function useHeaderHeight(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const header = ref.current;
    if (!header || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const update = () => root.style.setProperty('--header-height', `${Math.ceil(header.getBoundingClientRect().height)}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--header-height');
    };
  }, [ref]);
}

/**
 * En-tête collant : le bandeau non officiel (toujours visible), puis la marque et le menu des pages. Sur petit
 * écran, le bouton « Menu » ouvre et ferme le menu ; Échap, un toucher en dehors ou un changement de page le
 * referme.
 */
export function SiteHeader({ meta, nav }: { meta: SiteMeta | null; nav: readonly NavPage[] }) {
  const { path } = useLocation();
  // Tout changement de page (lien, Précédent, Suivant) referme le menu, même pour revenir à la page où il était
  // ouvert : l’état est ajusté pendant le rendu, sans effet de bord.
  const [open, setOpen] = useState(false);
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    setShownPath(path);
    setOpen(false);
  }
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useHeaderHeight(headerRef);

  // Menu ouvert : Échap le referme (focus rendu au bouton), comme un toucher en dehors de l’en-tête.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <header ref={headerRef} className="site-header">
      <Banner meta={meta} />
      <div className="container site-header__bar">
        <Link to="/" className="brand" aria-current={undefined}>
          <BrandMark className="brand__mark" />
          <span className="brand__name">Polyéchanges</span>
        </Link>
        <button
          ref={buttonRef}
          type="button"
          className="site-header__menu"
          aria-expanded={open}
          aria-controls={NAV_ID}
          onClick={() => setOpen(!open)}
        >
          <span className="site-header__menu-icon" aria-hidden="true" />
          Menu
        </button>
        <nav id={NAV_ID} className="site-nav" aria-label="Navigation principale" data-open={open ? 'true' : undefined}>
          <ul className="site-nav__list">
            {nav.map((page) => (
              <li key={page.path}>
                <Link to={page.path} className="site-nav__link" onClick={() => setOpen(false)}>
                  {page.nav.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
