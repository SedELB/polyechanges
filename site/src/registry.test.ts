import { describe, expect, it } from 'vitest';
import type { PageDefinition } from './pages/types';
import { buildRegistry, NAV_PAGES, navPages, PAGES, type PageModule } from './registry';

const Component = () => null;
const def = (path: string, extra: Partial<PageDefinition> = {}) => ({ path, title: `Titre ${path}`, Component, ...extra }) as PageDefinition;
const modules = (pages: Record<string, PageDefinition>): Record<string, PageModule> =>
  Object.fromEntries(Object.entries(pages).map(([file, page]) => [file, { page }]));

describe('registre des pages', () => {
  it('découvre la page de l’outil, dans le menu, avec les données ; la racine est l’accueil, hors du menu', () => {
    const outil = PAGES.find((p) => p.path === '/outil');
    expect(outil).toMatchObject({ title: 'Trouver mes équivalences', nav: { label: 'Équivalences', order: 20 } });
    expect(outil?.needsData).not.toBe(false);
    expect(NAV_PAGES.find((p) => p.path === '/outil')?.nav.label).toBe('Équivalences');
    const racine = PAGES.find((p) => p.path === '/');
    expect(racine).toMatchObject({ title: 'Accueil', needsData: false });
    expect(racine?.Component).not.toBe(outil?.Component);
    expect(racine?.nav).toBeUndefined();
  });

  it('le menu du site suit le rang des pages', () => {
    const orders = NAV_PAGES.map((p) => p.nav.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });

  it('le menu ne garde que les pages qui ont un nav, par rang puis par libellé', () => {
    const pages = [
      def('/c', { nav: { label: 'C', order: 30 } }),
      def('/sans-menu'),
      def('/a', { nav: { label: 'A', order: 10 } }),
      def('/b2', { nav: { label: 'Bêta', order: 20 } }),
      def('/b1', { nav: { label: 'Alpha', order: 20 } }),
    ];
    expect(navPages(pages).map((p) => p.path)).toEqual(['/a', '/b1', '/b2', '/c']);
  });

  it('garde les pages valides, dans l’ordre des fichiers', () => {
    const pages = buildRegistry(modules({ './pages/b.page.tsx': def('/b'), './pages/a.page.tsx': def('/a', { needsData: false }) }));
    expect(pages.map((p) => p.path)).toEqual(['/a', '/b']);
  });

  it('refuse un fichier invalide en le nommant', () => {
    expect(() => buildRegistry({ './pages/vide.page.tsx': {} })).toThrow(/vide\.page\.tsx : le fichier doit exporter « page »/);
    expect(() => buildRegistry(modules({ './pages/x.page.tsx': def('x') }))).toThrow(/x\.page\.tsx : le chemin doit commencer par « \/ »/);
    expect(() => buildRegistry(modules({ './pages/t.page.tsx': def('/t', { title: ' ' }) }))).toThrow(/titre/);
    expect(() => buildRegistry(modules({ './pages/c.page.tsx': def('/c', { Component: undefined }) }))).toThrow(/Component/);
    expect(() => buildRegistry(modules({ './pages/n.page.tsx': def('/n', { nav: { label: '', order: 10 } }) }))).toThrow(/libellé/);
  });

  it('refuse un chemin déjà pris, même avec un autre nom de paramètre', () => {
    expect(() => buildRegistry(modules({ './pages/a.page.tsx': def('/a'), './pages/b.page.tsx': def('/a/') }))).toThrow(
      /b\.page\.tsx : le chemin \/a\/ est déjà pris par \.\/pages\/a\.page\.tsx/,
    );
    expect(() =>
      buildRegistry(modules({ './pages/u1.page.tsx': def('/universites/:id'), './pages/u2.page.tsx': def('/universites/:code') })),
    ).toThrow(/déjà pris/);
    expect(buildRegistry(modules({ './pages/u1.page.tsx': def('/universites/:id'), './pages/u2.page.tsx': def('/universites/comparer') }))).toHaveLength(2);
  });

  it('refuse une page du menu avec un paramètre', () => {
    expect(() => buildRegistry(modules({ './pages/u.page.tsx': def('/universites/:id', { nav: { label: 'Université', order: 30 } }) }))).toThrow(
      /une page du menu ne peut pas avoir de paramètre/,
    );
  });
});
