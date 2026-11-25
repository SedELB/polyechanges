import { useMemo, useSyncExternalStore } from 'react';

/**
 * Routeur minimal par fragment d’adresse : « #/chemin?requête ». Le site reste un seul fichier statique (GitHub Pages
 * ne connaît pas les routes), et chaque page garde une adresse que l’on peut partager ou recharger.
 */

/** Emplacement courant, lu dans le fragment de l’adresse. */
export interface AppLocation {
  /** Chemin normalisé, toujours en « / » et sans « / » final : « / », « /universites/ntu-tw ». */
  path: string;
  /** Paramètres placés après « ? » dans le fragment. */
  query: URLSearchParams;
}

/** Vrai pour un fragment qui désigne une page (« », « # », « #/… ») ; faux pour une ancre interne (« #contenu »). */
function isRouteHash(hash: string): boolean {
  return hash === '' || hash === '#' || hash.startsWith('#/');
}

/** Fragment d’adresse d’une destination interne : « /methode » (ou « methode ») donne « #/methode ». */
export function hrefFor(to: string): string {
  return `#${to.startsWith('/') ? to : `/${to}`}`;
}

/** Lit « #/chemin?requête » (le « # » est facultatif). Un fragment qui n’est pas un chemin donne la page « / ». */
export function parseHash(hash: string): AppLocation {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const cut = raw.indexOf('?');
  const pathPart = cut === -1 ? raw : raw.slice(0, cut);
  const queryPart = cut === -1 ? '' : raw.slice(cut + 1);
  const path = pathPart.startsWith('/') ? `/${pathPart.split('/').filter(Boolean).join('/')}` : '/';
  return { path, query: new URLSearchParams(queryPart) };
}

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function segmentsOf(path: string): string[] {
  return path.split('/').filter(Boolean);
}

/** Deux chemins mènent-ils à la même page ? Les segments sont comparés décodés (« /r%C3%A9sum%C3%A9 » = « /résumé »). */
export function samePath(a: string, b: string): boolean {
  const left = segmentsOf(a);
  const right = segmentsOf(b);
  return left.length === right.length && left.every((segment, i) => (safeDecode(segment) ?? segment) === (safeDecode(right[i]) ?? right[i]));
}

/**
 * Compare un chemin à un motif (« /universites/:id »). Rend les paramètres décodés (`{ id: 'ntu-tw' }`), un objet vide
 * pour un motif sans paramètre, ou `null` si le chemin ne correspond pas.
 */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const wanted = segmentsOf(pattern);
  const got = segmentsOf(path);
  if (wanted.length !== got.length) return null;
  const params: Record<string, string> = {};
  for (const [i, segment] of wanted.entries()) {
    const value = safeDecode(got[i]!);
    if (value === null) return null;
    if (segment.startsWith(':')) params[segment.slice(1)] = value;
    else if (segment !== value) return null;
  }
  return params;
}

/**
 * Route qui correspond au chemin. Un segment fixe l’emporte sur un paramètre (« /universites/comparer » avant
 * « /universites/:id ») ; à égalité, la première de la liste.
 */
export function resolveRoute<T extends { path: string }>(routes: readonly T[], path: string): { route: T; params: Record<string, string> } | null {
  let best: { route: T; params: Record<string, string> } | null = null;
  let bestScore = -1;
  for (const route of routes) {
    const params = matchPath(route.path, path);
    if (params === null) continue;
    const score = segmentsOf(route.path).filter((s) => !s.startsWith(':')).length;
    if (score > bestScore) {
      best = { route, params };
      bestScore = score;
    }
  }
  return best;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('hashchange', listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('hashchange', listener);
    window.removeEventListener('popstate', listener);
  };
}

/** Dernier fragment de page vu : une ancre interne (« #contenu ») ne change pas de page. */
let lastRouteHash = '';

function getSnapshot(): string {
  const hash = window.location.hash;
  if (isRouteHash(hash)) lastRouteHash = hash;
  return lastRouteHash;
}

/** Emplacement courant ; le composant se met à jour à chaque changement de fragment (liens, précédent, suivant). */
export function useLocation(): AppLocation {
  const hash = useSyncExternalStore(subscribe, getSnapshot);
  return useMemo(() => parseHash(hash), [hash]);
}

/**
 * Va à `to` (« /chemin?requête »). Par défaut ajoute une entrée à l’historique ; `replace` remplace l’entrée courante
 * (filtres d’une page, par exemple).
 */
export function navigate(to: string, { replace = false }: { replace?: boolean } = {}): void {
  const hash = hrefFor(to);
  if (replace) window.history.replaceState(window.history.state, '', hash);
  else if (window.location.hash !== hash) window.location.hash = hash;
  // L’évènement « hashchange » arrive plus tard (et jamais après replaceState) : la mise à jour est immédiate.
  for (const listener of [...listeners]) listener();
}
