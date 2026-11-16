import { useEffect, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import type { SiteMeta } from '../../../shared/siteData';
import type { NavPage } from '../pages/types';
import { formatDocumentTitle } from './documentTitle';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import './shell.css';

export const MAIN_ID = 'contenu';

/**
 * Coquille de toutes les pages : lien d’évitement, en-tête collant, contenu, pied de page. À chaque changement de
 * page (pas au premier affichage), le site remonte en haut et place le focus sur le contenu ; le titre de l’onglet
 * suit la page.
 */
export function SiteShell({
  meta,
  nav,
  path,
  title,
  children,
}: {
  meta: SiteMeta | null;
  nav: readonly NavPage[];
  /** Chemin de la page affichée. */
  path: string;
  /** Titre de la page affichée (registre). */
  title: string;
  children: ReactNode;
}) {
  const mainRef = useRef<HTMLElement>(null);
  const shownPath = useRef(path);

  // Avant les effets des pages : une page peut ensuite préciser le titre (useDocumentTitle).
  useLayoutEffect(() => {
    document.title = formatDocumentTitle(title);
  }, [path, title]);

  useEffect(() => {
    if (shownPath.current === path) return;
    shownPath.current = path;
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [path]);

  // Le fragment de l’adresse reste celui de la page : le lien d’évitement déplace le focus lui-même.
  const skipToContent = (event: MouseEvent<HTMLAnchorElement>) => {
    const main = mainRef.current;
    if (!main) return;
    event.preventDefault();
    main.focus();
  };

  return (
    <>
      <a className="skip-link" href={`#${MAIN_ID}`} onClick={skipToContent}>
        Aller au contenu
      </a>
      <SiteHeader meta={meta} nav={nav} />
      <main id={MAIN_ID} ref={mainRef} tabIndex={-1} className="site-main">
        {children}
      </main>
      <SiteFooter meta={meta} nav={nav} />
    </>
  );
}
