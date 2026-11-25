import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { hrefFor, navigate, parseHash, samePath, useLocation } from './router';

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** Destination interne : « /chemin », avec au besoin « ?requête ». */
  to: string;
}

/**
 * Lien interne : `<a href="#/chemin">`, avec `aria-current="page"` quand il mène à la page affichée. Un clic simple
 * change de page sans attendre l’évènement du navigateur ; Ctrl, Cmd, Maj ou le clic du milieu gardent leur effet
 * habituel (nouvel onglet, nouvelle fenêtre).
 */
export function Link({ to, onClick, ...rest }: LinkProps) {
  const location = useLocation();
  const current = samePath(parseHash(hrefFor(to)).path, location.path);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (rest.target && rest.target !== '_self') return;
    event.preventDefault();
    navigate(to);
  };

  return <a href={hrefFor(to)} aria-current={current ? 'page' : undefined} {...rest} onClick={handleClick} />;
}
