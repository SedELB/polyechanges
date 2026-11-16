import type { NavPage, PageDefinition } from './pages/types';

/**
 * Registre des pages : chaque fichier `pages/<nom>.page.tsx` est découvert à la construction et exporte `page`.
 * Ajouter une page ne demande que ce fichier (voir pages/types.ts) ; ni App.tsx, ni le routeur, ni l’en-tête ne
 * changent.
 */

/** Module d’une page, tel que le livre `import.meta.glob`. */
export interface PageModule {
  page?: PageDefinition;
}

function invalid(file: string, why: string): never {
  throw new Error(`${file} : ${why} (voir site/src/pages/types.ts).`);
}

/** Forme d’un chemin, sans les noms des paramètres : « /universites/:id » et « /universites/:code » se confondent. */
function patternKey(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => (segment.startsWith(':') ? ':' : segment))
    .join('/');
}

/**
 * Vérifie et rassemble les pages (clé : nom du fichier). Un fichier invalide arrête tout, en le nommant : les tests
 * et la publication échouent plutôt que de livrer un site à moitié cassé.
 */
export function buildRegistry(modules: Record<string, PageModule>): PageDefinition[] {
  const taken = new Map<string, string>();
  const pages: PageDefinition[] = [];
  for (const file of Object.keys(modules).sort()) {
    const page = modules[file]?.page;
    if (!page || typeof page !== 'object') invalid(file, 'le fichier doit exporter « page »');
    if (typeof page.path !== 'string' || !page.path.startsWith('/')) invalid(file, `le chemin doit commencer par « / » (${String(page.path)})`);
    if (typeof page.title !== 'string' || page.title.trim() === '') invalid(file, 'la page doit avoir un titre');
    if (typeof page.Component !== 'function' && typeof page.Component !== 'object') invalid(file, 'la page doit fournir « Component »');
    if (page.nav) {
      if (typeof page.nav.label !== 'string' || page.nav.label.trim() === '' || !Number.isFinite(page.nav.order)) {
        invalid(file, '« nav » demande un libellé et un rang');
      }
      if (page.path.includes(':')) invalid(file, `une page du menu ne peut pas avoir de paramètre (${page.path})`);
    }
    const key = patternKey(page.path);
    const owner = taken.get(key);
    if (owner) invalid(file, `le chemin ${page.path} est déjà pris par ${owner}`);
    taken.set(key, file);
    pages.push(page);
  }
  return pages;
}

/** Pages du menu, par rang croissant (puis par libellé). */
export function navPages(pages: readonly PageDefinition[]): NavPage[] {
  return pages
    .filter((page): page is NavPage => page.nav !== undefined)
    .sort((a, b) => a.nav.order - b.nav.order || a.nav.label.localeCompare(b.nav.label, 'fr'));
}

const modules = import.meta.glob<PageModule>('./pages/*.page.tsx', { eager: true });

/** Toutes les pages du site. */
export const PAGES: readonly PageDefinition[] = buildRegistry(modules);

/** Pages de l’en-tête et du pied de page, dans l’ordre du menu. */
export const NAV_PAGES: readonly NavPage[] = navPages(PAGES);
