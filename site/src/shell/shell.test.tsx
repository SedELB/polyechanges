import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type { PageProps } from '../pages/types';
import { NAV_PAGES } from '../registry';
import { navigate } from '../router';
import { fixtureData } from '../test/fixtures';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { useDocumentTitle } from './documentTitle';
import { PageView } from './PageView';
import { INDEPENDENCE_STATEMENT } from './SiteFooter';
import { SiteShell } from './SiteShell';

const today = new Date('2026-11-10T12:00:00');
const renderApp = (load: () => Promise<typeof fixtureData> = async () => fixtureData) => render(<App load={load} today={today} />);
/** L’outil (à « /outil »), une fois ses données chargées. */
const loadedApp = async () => {
  window.history.replaceState(null, '', '#/outil');
  renderApp();
  await screen.findByText('Où voulez-vous aller ?');
};

const siteHeader = () => document.querySelector<HTMLElement>('header.site-header')!;
const siteFooter = () => document.querySelector<HTMLElement>('footer.site-footer')!;

beforeEach(() => localStorage.clear());

afterEach(() => {
  window.history.replaceState(null, '', '/');
  document.title = '';
});

describe('coquille du site', () => {
  it('le lien d’évitement est le premier élément focalisable et mène au contenu', async () => {
    await loadedApp();
    const focusable = document.body.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])');
    const skip = screen.getByRole('link', { name: 'Aller au contenu' });
    expect(focusable[0]).toBe(skip);
    expect(skip).toHaveAttribute('href', '#contenu');

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'contenu');
    expect(main).toHaveAttribute('tabindex', '-1');
    fireEvent.click(skip);
    expect(main).toHaveFocus();
    // L’adresse garde la page : le lien n’y laisse pas « #contenu ».
    expect(window.location.hash).not.toBe('#contenu');
  });

  it('l’en-tête porte le bandeau non officiel, une seule fois, et la marque', async () => {
    await loadedApp();
    expect(screen.getAllByText(/Projet étudiant non officiel/)).toHaveLength(1);
    expect(screen.getAllByText(/Données du/)).toHaveLength(1);
    const header = siteHeader();
    expect(screen.getByRole('banner')).toBe(header);
    expect(within(header).getByText('Projet étudiant non officiel · critère v0')).toBeInTheDocument();
    expect(within(header).getByText('Données du 10 novembre 2026')).toBeInTheDocument();
    const brand = within(header).getByRole('link', { name: 'Polyéchanges' });
    expect(brand).toHaveAttribute('href', '#/');
    expect(brand.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('pendant le chargement, le bandeau reste et la page attend, sans mot interdit', () => {
    window.history.replaceState(null, '', '#/outil');
    renderApp(() => new Promise(() => {}));
    expect(screen.getByRole('status')).toHaveTextContent('Chargement…');
    expect(within(siteHeader()).getByText('Projet étudiant non officiel')).toBeInTheDocument();
    expect(within(siteFooter()).getByText(INDEPENDENCE_STATEMENT)).toBeInTheDocument();
    expectNoForbiddenWords(document.body);
  });

  it('le pied de page dit que le projet est indépendant, avec la date des données et la version du critère', async () => {
    await loadedApp();
    const footer = screen.getByRole('contentinfo');
    expect(footer).toBe(siteFooter());
    expect(INDEPENDENCE_STATEMENT).toBe(
      'Polyéchanges est un projet étudiant indépendant : il n’est ni publié ni validé par Polytechnique Montréal. Il ne remplace ni la personne coordonnatrice des échanges du département, ni le contrat d’études officiel.',
    );
    expect(within(footer).getByText(INDEPENDENCE_STATEMENT)).toBeInTheDocument();
    expect(within(footer).getByText(/Données exportées le 10 novembre 2026/)).toHaveTextContent('version du critère de comparaison : v0');
    expect(within(footer).queryByText(/Projet étudiant non officiel/)).toBeNull();
    const links = within(within(footer).getByRole('navigation', { name: 'Pages du site' })).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(NAV_PAGES.map((p) => p.nav.label));
    expectNoForbiddenWords(document.body);
  });

  it('le menu de l’en-tête vient du registre et marque la page courante', async () => {
    await loadedApp();
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(NAV_PAGES.map((p) => p.nav.label));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(NAV_PAGES.map((p) => `#${p.path}`));
    act(() => navigate('/outil'));
    expect(within(nav).getByRole('link', { name: 'Équivalences' })).toHaveAttribute('aria-current', 'page');
  });

  it('le bouton « Menu » ouvre et ferme le menu ; Échap le referme et rend le focus au bouton', async () => {
    await loadedApp();
    const button = within(siteHeader()).getByRole('button', { name: 'Menu' });
    const nav = document.getElementById(button.getAttribute('aria-controls')!)!;
    expect(nav).toHaveAttribute('aria-label', 'Navigation principale');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(nav).not.toHaveAttribute('data-open');

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(nav).toHaveAttribute('data-open', 'true');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(button);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('changer de page ou toucher en dehors de l’en-tête referme le menu', async () => {
    await loadedApp();
    const button = within(siteHeader()).getByRole('button', { name: 'Menu' });
    fireEvent.click(button);
    fireEvent.pointerDown(within(siteHeader()).getByRole('navigation'));
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.pointerDown(screen.getByRole('main'));
    expect(button).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(button);
    act(() => navigate('/nulle-part'));
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('revenir avec Précédent à la page où le menu était ouvert le laisse fermé', async () => {
    await loadedApp();
    const button = within(siteHeader()).getByRole('button', { name: 'Menu' });
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const before = window.location.hash;
    act(() => navigate('/nulle-part'));
    act(() => {
      window.history.replaceState(null, '', before || '#/');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('une page peut préciser le titre de l’onglet (useDocumentTitle), après celui du registre', () => {
    function Detail() {
      useDocumentTitle('National Taiwan University');
      return <p>Détail</p>;
    }
    const { rerender } = render(
      <SiteShell meta={null} nav={[]} path="/universites/ntu-tw" title="Université">
        <Detail />
      </SiteShell>,
    );
    expect(document.title).toBe('National Taiwan University · Polyéchanges');
    rerender(
      <SiteShell meta={null} nav={[]} path="/methode" title="Méthode">
        <p>Méthode</p>
      </SiteShell>,
    );
    expect(document.title).toBe('Méthode · Polyéchanges');
  });

  it('une adresse inconnue affiche « Page introuvable » et un lien vers l’accueil', async () => {
    window.history.replaceState(null, '', '#/nulle-part');
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    expect(document.title).toBe('Page introuvable · Polyéchanges');
    expect(screen.getAllByText(/Projet étudiant non officiel/)).toHaveLength(1);
    expectNoForbiddenWords(document.body);

    const back = screen.getByRole('link', { name: 'Revenir à l’accueil' });
    expect(back).toHaveAttribute('href', '#/');
    fireEvent.click(back);
    expect(await screen.findByRole('heading', { level: 1, name: /Trouve les cours qui comptent pour ton échange/ })).toBeInTheDocument();
    expect(document.title).toBe('Accueil · Polyéchanges');
  });

  it('le titre de l’onglet suit la page ; le focus va au contenu à chaque changement de page, pas à l’ouverture', async () => {
    await loadedApp();
    expect(document.title).toBe('Trouver mes équivalences · Polyéchanges');
    const main = screen.getByRole('main');
    expect(main).not.toHaveFocus();

    const scrollTo = vi.spyOn(window, 'scrollTo');
    act(() => navigate('/nulle-part'));
    expect(main).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(document.title).toBe('Page introuvable · Polyéchanges');

    // Un changement de requête seule ne compte pas comme un changement de page.
    main.blur();
    scrollTo.mockClear();
    act(() => navigate('/nulle-part?x=1', { replace: true }));
    expect(main).not.toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();
    scrollTo.mockRestore();
  });

  it('l’état de l’outil survit à un passage par une autre page', async () => {
    await loadedApp();
    fireEvent.click(screen.getByRole('button', { name: 'Taïwan, 3 universités' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
    act(() => navigate('/nulle-part'));
    expect(screen.queryByRole('heading', { name: 'Quels cours veux-tu faire là-bas ?' })).toBeNull();

    fireEvent.click(within(siteHeader()).getByRole('link', { name: 'Équivalences' }));
    expect(screen.getByRole('heading', { name: 'Quels cours veux-tu faire là-bas ?' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /INF3710/ })).toBeChecked();
    expect(screen.getByText('3 crédits Poly')).toBeInTheDocument();
  });

  it('les étapes de l’outil marquent l’étape en cours, sans rien de cliquable', async () => {
    await loadedApp();
    const steps = screen.getByRole('list', { name: 'Étapes' });
    const items = within(steps).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['1 Destination', '2 Cours', '3 Universités', '4 Mes choix']);
    expect(items[0]).toHaveAttribute('aria-current', 'step');
    expect(within(steps).queryAllByRole('button')).toHaveLength(0);
    expect(within(steps).queryAllByRole('link')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Taïwan, 3 universités' }));
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).not.toHaveAttribute('aria-current');
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
    expect(items[2]).toHaveAttribute('aria-current', 'step');
  });
});

describe('PageView', () => {
  const query = new URLSearchParams('pays=TW');
  function Probe({ data, params, query: q }: PageProps) {
    return <p>{`${data ? 'données' : 'sans données'} · ${params.id ?? '-'} · ${q.get('pays')}`}</p>;
  }

  it('une page sans besoin de données s’affiche tout de suite, avec ses paramètres', () => {
    const page = { path: '/a/:id', title: 'A', needsData: false as const, Component: Probe };
    const { rerender } = render(<PageView page={page} params={{ id: 'x' }} query={query} loaded={{ status: 'loading' }} today={today} />);
    expect(screen.getByText('sans données · x · TW')).toBeInTheDocument();
    rerender(<PageView page={page} params={{ id: 'x' }} query={query} loaded={{ status: 'ready', data: fixtureData }} today={today} />);
    expect(screen.getByText('données · x · TW')).toBeInTheDocument();
  });

  it('une page qui a besoin des données attend, ou dit l’erreur avec les textes de l’outil', () => {
    const page = { path: '/b', title: 'B', Component: Probe };
    const { rerender } = render(<PageView page={page} params={{}} query={query} loaded={{ status: 'loading' }} today={today} />);
    expect(screen.getByRole('status')).toHaveTextContent('Chargement…');
    expect(screen.queryByText(/données ·/)).toBeNull();
    rerender(<PageView page={page} params={{}} query={query} loaded={{ status: 'error' }} today={today} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger les données. Recharge la page.');
    rerender(<PageView page={page} params={{}} query={query} loaded={{ status: 'ready', data: fixtureData }} today={today} />);
    expect(screen.getByText('données · - · TW')).toBeInTheDocument();
  });
});
