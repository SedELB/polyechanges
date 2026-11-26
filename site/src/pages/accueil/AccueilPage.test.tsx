import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteData } from '../../../../shared/siteData';
import { App } from '../../App';
import { fixtureData } from '../../test/fixtures';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { page } from '../accueil.page';
import { AccueilPage } from './AccueilPage';
import { LATE_DATA_TEXT } from './ExamplePair';
import { LATE_DATA_MS } from './useLateData';

const today = new Date('2026-11-10T12:00:00');
const renderHome = (data: SiteData | null) =>
  render(<AccueilPage data={data} today={today} params={{}} query={new URLSearchParams()} />);

const HERO_TITLE = 'Trouve les cours qui comptent pour ton échange, en quelques minutes';
const region = (name: string) => screen.getByRole('region', { name });
const figure = (key: string) => document.querySelector<HTMLElement>(`[data-figure="${key}"]`)!;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '#/');
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
  document.title = '';
});

describe('définition de la page', () => {
  it('accueil à la racine, hors du menu, affiché sans attendre les données', () => {
    expect(page).toMatchObject({ path: '/', title: 'Accueil', needsData: false });
    expect(page.nav).toBeUndefined();
    expect(page.Component).toBe(AccueilPage);
  });
});

describe('accueil avant les données', () => {
  it('l’en-tête, les étapes, les raisons et les publics sont là tout de suite, sans mot interdit', () => {
    const { container } = renderHome(null);
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent(HERO_TITLE);
    expect(screen.getByText('Échanges internationaux · génie logiciel')).toHaveClass('eyebrow');
    expect(screen.getByText(/compare les cours de Poly aux catalogues des universités partenaires/)).toHaveTextContent(
      'montre d’où vient chaque information et prépare l’ébauche de ton contrat d’études',
    );

    // Une seule région par section, chacune titrée par un h2.
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Exemple réel',
      'Ce que couvrent les données',
      'Comment ça marche',
      'Pourquoi s’y fier',
      'À qui s’adresse Polyéchanges',
      'Destinations',
      'Commence par choisir ta destination',
    ]);

    const steps = within(region('Comment ça marche')).getAllByRole('listitem');
    expect(steps.map((li) => within(li).getByRole('heading', { level: 3 }).textContent)).toEqual([
      'Étape 1 : Choisis ta destination',
      'Étape 2 : Coche tes cours de Poly',
      'Étape 3 : Compare les universités',
      'Étape 4 : Garde jusqu’à 3 universités',
    ]);
    expect(steps[2]).toHaveTextContent('niveau de chaque correspondance, charge de travail, dates du trimestre et source de chaque information');

    const trust = region('Pourquoi s’y fier');
    expect(within(trust).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Chaque cours cite sa source',
      'Une méthode publique, calibrée et gelée',
      'La décision reste humaine',
    ]);
    expect(trust).toHaveTextContent('calibré sur 120 paires de cours jugées à l’aveugle, puis gelé le 12 novembre 2026 (version v1)');
    expect(trust).toHaveTextContent('La personne coordonnatrice des échanges du département décide');

    expect(within(region('À qui s’adresse Polyéchanges')).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Étudiantes et étudiants',
      'Personnes coordonnatrices',
      'Polytechnique Montréal',
    ]);
    expectNoForbiddenWords(container);
  });

  it('ce qui vient des données attend à sa place : silhouettes et « chargement », aucun chiffre', () => {
    renderHome(null);
    const example = region('Exemple réel');
    expect(example).toHaveAttribute('aria-busy', 'true');
    expect(within(example).getByRole('status')).toHaveTextContent('Chargement de l’exemple…');
    expect(within(example).queryByRole('link')).toBeNull();

    const figures = within(region('Ce que couvrent les données')).getByRole('list');
    expect(figures).toHaveAttribute('aria-busy', 'true');
    expect(within(figures).getAllByRole('listitem')).toHaveLength(5);
    expect(within(figures).getAllByText('chargement')).toHaveLength(5);
    expect(within(figures).getByText('universités partenaires')).toBeInTheDocument();
    expect(figures.textContent).not.toMatch(/\d/);
    expect(screen.queryByText(/Données du/)).toBeNull();

    const destinations = region('Destinations');
    expect(within(destinations).getByText('Chargement des destinations…')).toBeInTheDocument();
    expect(within(destinations).queryByRole('link', { name: 'Taïwan' })).toBeNull();
  });

  it('si les données tardent, l’exemple invite à recharger la page, puis cède la place aux données', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = renderHome(null);
      const status = within(region('Exemple réel')).getByRole('status');
      act(() => vi.advanceTimersByTime(LATE_DATA_MS - 1));
      expect(status).toHaveTextContent('Chargement de l’exemple…');
      act(() => vi.advanceTimersByTime(1));
      expect(status).toHaveTextContent(LATE_DATA_TEXT);
      expect(document.querySelector('.accueil')).toHaveAttribute('data-late', 'true');

      rerender(<AccueilPage data={fixtureData} today={today} params={{}} query={new URLSearchParams()} />);
      expect(screen.queryByText(LATE_DATA_TEXT)).toBeNull();
      expect(document.querySelector('.accueil')).not.toHaveAttribute('data-late');
      expect(within(region('Exemple réel')).getByText('CSIE3010')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('accueil avec les données', () => {
  it('l’exemple réel est la correspondance la plus forte, avec son niveau, ses notions, sa charge et sa source', () => {
    const { container } = renderHome(fixtureData);
    const example = region('Exemple réel');
    expect(example).not.toHaveAttribute('aria-busy');
    expect(within(example).getByText('La correspondance la plus forte des données')).toBeInTheDocument();
    expect(within(example).getByText('INF3710')).toBeInTheDocument();
    expect(within(example).getByText('Fichiers et bases de données')).toBeInTheDocument();
    expect(within(example).getByText('Cours d’accueil · Taïwan')).toBeInTheDocument();
    expect(within(example).getByText('CSIE3010')).toBeInTheDocument();
    expect(within(example).getByText('Database Systems')).toHaveAttribute('lang', 'en');
    expect(within(example).getByText('National Taiwan University')).toBeInTheDocument();

    const facts = example.querySelector('dl')!;
    expect([...facts.querySelectorAll('dt')].map((dt) => dt.textContent)).toEqual(['Niveau', 'Contenu', 'Charge de travail']);
    expect(within(facts).getByText('élevée')).toHaveAttribute('data-level', 'elevee');
    expect(within(facts).getByText('4 notions sur 4')).toBeInTheDocument();
    expect(facts.querySelectorAll('.accueil-example__cell')).toHaveLength(4);
    expect(facts.querySelectorAll('.accueil-example__cell[data-found="true"]')).toHaveLength(4);
    expect(within(facts).getByText('conforme à celle de Poly')).toBeInTheDocument();

    const source = within(example).getByRole('link', { name: 'CSIE3010, page du cours (nouvel onglet)' });
    expect(source).toHaveAttribute('href', 'https://www.ntu.example/catalog/CSIE3010');
    expect(source).toHaveAttribute('target', '_blank');
    expect(source).toHaveAttribute('rel', 'noreferrer');
    expect(source.closest('p')).toHaveTextContent('collecté le 20 novembre 2026');
    expect(within(example).getByRole('link', { name: 'Comment le niveau est calculé' })).toHaveAttribute('href', '#/methode');
    expectNoForbiddenWords(container);
  });

  it('sans paire élevée, l’exemple prend la meilleure disponible ; sans aucune paire, il le dit', () => {
    const { unmount } = renderHome({ ...fixtureData, matches: fixtureData.matches.filter((m) => m.level !== 'elevee') });
    const example = region('Exemple réel');
    expect(within(example).getByText('LOG3430')).toBeInTheDocument();
    expect(within(example).getByText('moyenne')).toHaveAttribute('data-level', 'moyenne');
    expect(within(example).getByText('2 notions sur 3')).toBeInTheDocument();
    unmount();

    renderHome({ ...fixtureData, matches: [] });
    expect(within(region('Exemple réel')).getByText('Aucune correspondance n’est proposée dans les données actuelles.')).toBeInTheDocument();
  });

  it('les chiffres clés viennent des données, avec leur date et la version du critère', () => {
    renderHome(fixtureData);
    const figures = within(region('Ce que couvrent les données')).getByRole('list');
    expect(figures).not.toHaveAttribute('aria-busy');
    const tile = (key: string) => [
      figure(key).querySelector('.stat__value')!.textContent,
      figure(key).querySelector('.stat__label')!.textContent,
      figure(key).querySelector('.stat__hint')!.textContent,
    ];
    expect(tile('universites')).toEqual(['4', 'universités partenaires', 'catalogue lu pour 3 d’entre elles']);
    expect(tile('pays')).toEqual(['2', 'pays ou territoires', 'Japon et Taïwan']);
    expect(tile('anglais')).toEqual(['7', 'cours en anglais lus', 'sur 8 cours lus dans les catalogues']);
    expect(tile('poly')).toEqual(['3', 'cours de Poly comparés', 'chacun avec sa grille de notions']);
    expect(tile('paires')).toEqual(['7', 'correspondances proposées', '2 élevées, 3 moyennes et 2 faibles']);
    // Ni date des données ni version du critère sous les chiffres (demande de l’utilisateur).
    expect(screen.queryByText(/Données du|critère de comparaison v/)).toBeNull();
  });

  it('une carte par pays, avec ses universités, qui mène à la liste des universités du pays', () => {
    renderHome(fixtureData);
    const destinations = region('Destinations');
    const cards = within(destinations).getAllByRole('heading', { level: 3 }).map((h) => h.closest('li')!);
    expect(cards.map((card) => card.getAttribute('data-country'))).toEqual(['JP', 'TW']);

    const taiwan = within(cards[1]!);
    expect(taiwan.getByRole('link', { name: 'Taïwan' })).toHaveAttribute('href', '#/universites?pays=TW');
    expect(taiwan.getByText('3 universités')).toBeInTheDocument();
    expect(taiwan.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'National Cheng Kung University',
      'National Taiwan University',
      'National Yang Ming Chiao Tung University',
    ]);
    const japan = within(cards[0]!);
    expect(japan.getByRole('link', { name: 'Japon' })).toHaveAttribute('href', '#/universites?pays=JP');
    expect(japan.getByText('1 université')).toBeInTheDocument();
    expect(japan.getByText('Tohoku University')).toBeInTheDocument();

    expect(within(destinations).getByRole('link', { name: 'Voir toutes les universités partenaires' })).toHaveAttribute('href', '#/universites');
  });

  it('les actions et les publics mènent aux bonnes pages ; aucune ressource externe n’est chargée', () => {
    const { container } = renderHome(fixtureData);
    const hrefs = (name: string) => screen.getAllByRole('link', { name }).map((a) => a.getAttribute('href'));
    expect(hrefs('Trouver mes équivalences')).toEqual(['#/outil', '#/outil', '#/outil']);
    expect(hrefs('Comment ça marche')).toEqual(['#comment-ca-marche']);
    expect(hrefs('Lire le guide de l’échange')).toEqual(['#/guide', '#/guide']);
    expect(hrefs('Ouvrir l’espace coordination')).toEqual(['#/coordination']);
    expect(hrefs('Lire la présentation')).toEqual(['#/presentation']);
    expect(hrefs('Lire la méthode')).toEqual(['#/methode']);

    // Les liens externes s’ouvrent dans un nouvel onglet, sans référent ; rien n’est chargé d’ailleurs.
    for (const a of container.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a).toHaveAttribute('rel', 'noreferrer');
    }
    expect(container.querySelectorAll('img, iframe, script, link, object, embed, video, audio')).toHaveLength(0);
  });
});

describe('« Comment ça marche »', () => {
  const scrollIntoView = vi.fn();
  beforeEach(() => {
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).scrollIntoView;
    delete (window as Partial<Window>).matchMedia;
  });

  it('mène à la section des étapes et lui donne le focus, sans changer l’adresse', () => {
    renderHome(null);
    const link = screen.getByRole('link', { name: 'Comment ça marche' });
    const section = region('Comment ça marche');
    expect(section).toHaveAttribute('id', 'comment-ca-marche');
    expect(fireEvent.click(link)).toBe(false);
    expect(section).toHaveFocus();
    expect(section).toHaveAttribute('tabindex', '-1');
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(window.location.hash).toBe('#/');
  });

  it('défile sans animation quand le mouvement est réduit ; Ctrl garde l’effet du navigateur', () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as unknown as typeof window.matchMedia;
    renderHome(null);
    const link = screen.getByRole('link', { name: 'Comment ça marche' });
    fireEvent.click(link);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });

    scrollIntoView.mockClear();
    expect(fireEvent.click(link, { ctrlKey: true })).toBe(true);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('accueil dans le site', () => {
  it('à la racine, l’accueil s’affiche avant les données, sans attendre comme une page de données', () => {
    render(<App load={() => new Promise(() => {})} today={today} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(HERO_TITLE);
    expect(screen.queryByText('Chargement…')).toBeNull();
    expect(document.title).toBe('Accueil · Polyéchanges');
    expect(screen.getAllByText(/Projet étudiant non officiel/)).toHaveLength(1);
    expectNoForbiddenWords(document.body);
  });

  it('les données arrivées, l’exemple et les chiffres remplacent leurs silhouettes', async () => {
    render(<App load={async () => fixtureData} today={today} />);
    expect(await within(region('Exemple réel')).findByText('CSIE3010')).toBeInTheDocument();
    expect(figure('universites').querySelector('.stat__value')).toHaveTextContent('4');
    expect(within(region('Destinations')).getByRole('link', { name: 'Taïwan' })).toBeInTheDocument();
    expectNoForbiddenWords(document.body);
  });

  it('la marque de l’en-tête ramène de l’outil à l’accueil ; l’accueil mène à l’outil', async () => {
    window.history.replaceState(null, '', '#/outil');
    render(<App load={async () => fixtureData} today={today} />);
    await screen.findByText('Où voulez-vous aller ?');
    const header = document.querySelector<HTMLElement>('header.site-header')!;
    fireEvent.click(within(header).getByRole('link', { name: 'Polyéchanges' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(HERO_TITLE);
    expect(window.location.hash).toBe('#/');
    expect(document.title).toBe('Accueil · Polyéchanges');
    expect(screen.getByRole('main')).toHaveFocus();

    fireEvent.click(screen.getAllByRole('link', { name: 'Trouver mes équivalences' })[0]!);
    expect(screen.getByText('Où voulez-vous aller ?')).toBeInTheDocument();
    expect(document.title).toBe('Trouver mes équivalences · Polyéchanges');
  });

  it('une destination mène à la liste des universités du pays', async () => {
    render(<App load={async () => fixtureData} today={today} />);
    fireEvent.click(await screen.findByRole('link', { name: 'Taïwan' }));
    expect(window.location.hash).toBe('#/universites?pays=TW');
  });
});
