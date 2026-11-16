/**
 * Pages du site.
 *
 * AJOUTER UNE PAGE : créer un seul fichier `site/src/pages/<nom>.page.tsx` qui exporte `page` (voir
 * `PageDefinition`). Le registre (`site/src/registry.ts`) le découvre à la construction ; l’en-tête et le pied de
 * page listent les pages qui ont un `nav`, triées par `nav.order`. Rien d’autre à modifier : ni `App.tsx`, ni le
 * routeur, ni l’en-tête.
 *
 * ```tsx
 * // site/src/pages/methode.page.tsx
 * import { Link } from '../router';
 * import { PageHeader, Section } from '../ui';
 * import type { PageDefinition, PageProps } from './types';
 * import './methode.css'; // styles propres à la page, si besoin
 *
 * function MethodePage({ data }: PageProps) {
 *   return (
 *     <>
 *       <PageHeader eyebrow="Méthode" title="Comment les cours sont comparés" lead="…" />
 *       <Section title="Les étapes">…</Section>
 *     </>
 *   );
 * }
 *
 * export const page: PageDefinition = {
 *   path: '/methode',
 *   title: 'Méthode',
 *   nav: { label: 'Méthode', order: 40 },
 *   needsData: false,
 *   Component: MethodePage,
 * };
 * ```
 *
 * Règles :
 * - `path` commence par « / » et n’est pris que par une page ; « /universites/:id » donne `params.id` (décodé).
 *   Un segment fixe l’emporte sur un paramètre (« /universites/comparer » avant « /universites/:id »).
 *   Une page du menu (`nav`) n’a pas de paramètre. Le registre refuse un fichier qui enfreint ces règles.
 * - `nav.order` : ordre dans le menu, par pas de 10 ; « Équivalences » (l’outil) est à 20.
 * - `title` : titre de l’onglet, affiché « <title> · Polyéchanges ». Pour un titre qui dépend des données ou des
 *   paramètres, la page appelle `useDocumentTitle('…')` (shell/documentTitle).
 * - La page rend son unique `h1` (`PageHeader`, ou un `h1` à elle) dans `<main id="contenu">` ; à chaque
 *   changement de page, le site remonte en haut, met le titre de l’onglet à jour et place le focus sur `<main>`.
 *   Mise en page : `PageHeader` puis des `Section`, ou une colonne `.page` / `.container` ; voir styles.css.
 * - `needsData` (vrai par défaut) : tant que les données chargent, le site affiche « Chargement… » (ou l’erreur)
 *   à la place de la page ; la page reçoit alors toujours `data`. Avec `needsData: false`, la page s’affiche tout
 *   de suite et `data` vaut `null` jusqu’au chargement.
 * - Liens internes : `<Link to="/chemin">` et `navigate('/chemin?x=1')` (site/src/router). Une page ne doit pas
 *   importer le registre.
 * - État de l’outil (étape, cours, universités gardées) : `useToolState()` (site/src/toolState), conservé d’une
 *   page à l’autre.
 * - Tests : `<nom>.page.test.tsx` à côté de la page, en rendant `page.Component` avec `fixtureData`
 *   (site/src/test/fixtures), ou `<App load={async () => fixtureData} />` après
 *   `window.history.replaceState(null, '', '#/chemin')`. Le texte affiché passe `expectNoForbiddenWords`.
 */
import type { ComponentType } from 'react';
import type { SiteData } from '../../../shared/siteData';

/** Ce que reçoit chaque page. */
export interface PageProps {
  /** Données du site ; jamais nulles pour une page qui en a besoin (`needsData`, vrai par défaut). */
  data: SiteData | null;
  /** Date du jour (fixée par les tests). */
  today: Date;
  /** Paramètres du chemin : `{ id: 'ntu-tw' }` pour « /universites/:id » ; vide sans paramètre. */
  params: Record<string, string>;
  /** Paramètres après « ? » dans l’adresse : `#/universites?pays=TW` donne `query.get('pays') === 'TW'`. */
  query: URLSearchParams;
}

/** Propriétés d’une page qui a besoin des données : `data` y est garanti. */
export interface DataPageProps extends PageProps {
  data: SiteData;
}

/** Entrée du menu de l’en-tête et du pied de page. */
export interface PageNav {
  /** Libellé du lien, court. */
  label: string;
  /** Rang dans le menu, croissant (par pas de 10). */
  order: number;
}

interface PageBase {
  /** Motif du chemin : « / », « /methode », « /universites/:id ». */
  path: string;
  /** Titre de l’onglet, sans « · Polyéchanges ». */
  title: string;
  /** Présente dans le menu si renseigné. */
  nav?: PageNav;
}

/** Page qui a besoin des données (cas par défaut) : elle s’affiche une fois les données chargées. */
export interface DataPageDefinition extends PageBase {
  needsData?: true;
  Component: ComponentType<DataPageProps>;
}

/** Page qui s’affiche sans attendre les données (`data` peut être nul). */
export interface StaticPageDefinition extends PageBase {
  needsData: false;
  Component: ComponentType<PageProps>;
}

/** Ce qu’exporte chaque fichier `pages/<nom>.page.tsx`, sous le nom `page`. */
export type PageDefinition = DataPageDefinition | StaticPageDefinition;

/** Page présente dans le menu. */
export type NavPage = PageDefinition & { nav: PageNav };
