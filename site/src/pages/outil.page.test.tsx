import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteData } from '../../../shared/siteData';
import { App } from '../App';
import { MANUAL_STORAGE_KEY, STORAGE_KEY } from '../logic/choices';
import { navigate } from '../router';
import { fixtureData } from '../test/fixtures';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { page } from './outil.page';
import { SHARE_COPIED, SHARE_HINT, SHARE_LABEL } from './outil/ShareLink';
import { IGNORED_TITLE, OPENED_TITLE, RESTORE_LABEL, UNCHANGED_TEXT } from './outil/SharedLinkNotice';

const today = new Date('2026-11-10T12:00:00');
const EXAMPLE = 'pays=TW&trimestre=hiver&cours=INF3710,LOG3430&choix=ntu-tw&etape=resultats';
const RESULTS = 'Où ces cours existent-ils ?';
const COURSES = 'Quels cours veux-tu faire là-bas ?';

/** Adresse de la page, telle que la donne le lien copié (sans recherche ni ancre). */
const pageUrl = () => `${window.location.origin}${window.location.pathname}`;

function openApp(hash: string, data: SiteData = fixtureData) {
  window.history.replaceState(null, '', hash);
  return render(<App load={async () => data} today={today} />);
}

/** Zone annoncée de l’avis du lien ouvert. */
const noticeStatus = () => document.querySelector<HTMLElement>('.outil-avis [role="status"]')!;
const kept = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as string[];
const writeText = () => vi.mocked(navigator.clipboard.writeText);

async function copyLink(): Promise<string> {
  fireEvent.click(screen.getByRole('button', { name: SHARE_LABEL }));
  expect(await screen.findByText(SHARE_COPIED)).toBeInTheDocument();
  return writeText().mock.calls.at(-1)![0];
}

beforeEach(() => {
  localStorage.clear();
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
  document.title = '';
});

describe('ouvrir un lien de partage', () => {
  it('ouvre les résultats avec les cours, le trimestre et l’université du lien, puis remet l’adresse de l’outil', async () => {
    window.history.replaceState(null, '', `#/outil?${EXAMPLE}`);
    const entries = window.history.length;
    render(<App load={async () => fixtureData} today={today} />);

    expect(await screen.findByRole('heading', { level: 1, name: RESULTS })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'hiver' })).toHaveAttribute('aria-pressed', 'true');
    const ntu = screen.getByRole('article', { name: /National Taiwan University/ });
    expect(within(ntu).getByText('2 cours sur 2 couverts')).toBeInTheDocument();
    expect(within(ntu).getByRole('button', { name: /INF3710/ })).toBeInTheDocument();
    expect(within(ntu).getByRole('button', { name: /LOG3430/ })).toBeInTheDocument();
    expect(within(ntu).getByRole('button', { name: 'Retirer National Taiwan University' })).toBeInTheDocument();
    expect(kept()).toEqual(['ntu-tw']);

    // Avis poli : sélection ouverte et son résumé, rien d’écarté, rien de remplacé.
    expect(noticeStatus()).toHaveTextContent(OPENED_TITLE);
    expect(noticeStatus()).toHaveTextContent('Taïwan · départ en hiver · 2 cours de Poly · 1 université gardée');
    expect(noticeStatus()).not.toHaveTextContent(/non reprise|Les tiennes/);
    expect(screen.queryByRole('button', { name: RESTORE_LABEL })).toBeNull();

    // L’adresse redevient celle de l’outil, à la place de l’entrée du lien.
    expect(window.location.hash).toBe(`#${page.path}`);
    expect(window.history.length).toBe(entries);
    expectNoForbiddenWords(document.body);

    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByRole('heading', { name: COURSES })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /INF3710/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /LOG3430/ })).toBeChecked();
    expect(screen.getByText('6 crédits Poly')).toBeInTheDocument();
  });

  it('n’applique le lien qu’une fois : ce que la personne change ensuite reste', async () => {
    openApp(`#/outil?${EXAMPLE}`);
    await screen.findByRole('heading', { name: RESULTS });
    fireEvent.click(screen.getByRole('button', { name: 'automne' }));
    fireEvent.click(screen.getByRole('button', { name: 'Retirer National Taiwan University' }));

    act(() => navigate('/nulle-part'));
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Navigation principale' })).getByRole('link', { name: 'Équivalences' }));
    expect(screen.getByRole('heading', { name: RESULTS })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'automne' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Garder National Taiwan University' })).toBeInTheDocument();
    expect(kept()).toEqual([]);
    // L’avis appartenait à l’ouverture du lien : il ne revient pas.
    expect(screen.queryByText(OPENED_TITLE)).toBeNull();
  });

  it('signale avec douceur les valeurs du lien laissées de côté', async () => {
    openApp('#/outil?pays=TW&cours=INF3710,INF9999,SSH3501&choix=ntu-tw,mit-us&etape=resultats');
    await screen.findByRole('heading', { name: RESULTS });
    expect(noticeStatus()).toHaveTextContent(OPENED_TITLE);
    expect(noticeStatus()).toHaveTextContent(
      'Valeurs du lien non reprises (inconnues, non admissibles ou en trop) : INF9999, SSH3501, mit-us.',
    );
    // Avis discret, pas une alerte.
    expect(screen.queryByRole('alert')).toBeNull();
    const ntu = screen.getByRole('article', { name: /National Taiwan University/ });
    expect(within(ntu).getByText('1 cours sur 1 couvert')).toBeInTheDocument();
    expect(kept()).toEqual(['ntu-tw']);
    expectNoForbiddenWords(document.body);
  });

  it('une étape qui ne peut plus s’ouvrir est nommée comme dans les étapes de l’outil', async () => {
    openApp('#/outil?pays=TW&cours=INF9999&etape=resultats');
    expect(await screen.findByRole('heading', { name: COURSES })).toBeInTheDocument();
    expect(noticeStatus()).toHaveTextContent('Valeurs du lien non reprises (inconnues, non admissibles ou en trop) : INF9999, étape « Universités ».');
  });

  it('des universités gardées différentes : celles du lien l’emportent, l’avis le dit et permet de reprendre les siennes', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['tohoku-jp']));
    openApp(`#/outil?${EXAMPLE}`);
    await screen.findByRole('heading', { name: RESULTS });
    expect(kept()).toEqual(['ntu-tw']);
    expect(noticeStatus()).toHaveTextContent('Les universités gardées sont maintenant celles du lien. Les tiennes : Tohoku University.');
    expect(screen.getByRole('button', { name: 'Voir mes choix (1)' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: RESTORE_LABEL }));
    expect(kept()).toEqual(['tohoku-jp']);
    expect(noticeStatus()).toHaveTextContent('Tes universités gardées sont rétablies : Tohoku University.');
    expect(screen.queryByRole('button', { name: RESTORE_LABEL })).toBeNull();
    expect(screen.getByRole('button', { name: 'Fermer l’avis' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Garder National Taiwan University' })).toBeInTheDocument();
    // La sélection du lien (pays, cours, trimestre) reste ouverte.
    expect(screen.getByRole('button', { name: 'hiver' })).toHaveAttribute('aria-pressed', 'true');
    expectNoForbiddenWords(document.body);
  });

  it('mêmes universités gardées, dans un autre ordre : rien n’est remplacé', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['nycu-tw', 'ntu-tw']));
    openApp('#/outil?pays=TW&cours=INF3710&choix=ntu-tw,nycu-tw&etape=resultats');
    await screen.findByRole('heading', { name: RESULTS });
    expect(kept()).toEqual(['nycu-tw', 'ntu-tw']);
    expect(noticeStatus()).not.toHaveTextContent('Les tiennes');
    expect(screen.queryByRole('button', { name: RESTORE_LABEL })).toBeNull();
  });

  it('un lien sans université garde celles de la personne', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['tohoku-jp']));
    openApp('#/outil?pays=TW&cours=INF3710&etape=resultats');
    await screen.findByRole('heading', { name: RESULTS });
    expect(kept()).toEqual(['tohoku-jp']);
    expect(screen.getByRole('button', { name: 'Voir mes choix (1)' })).toBeInTheDocument();
    expect(noticeStatus()).toHaveTextContent('Taïwan · départ en automne · 1 cours de Poly');
    expect(noticeStatus()).not.toHaveTextContent('Les tiennes');
  });

  it('un lien vers Mes choix : reprendre ses universités rend aussi leurs cours ajoutés à la main', async () => {
    const entry = { kind: 'orientation', hostCode: 'JPN101', hostTitle: 'Japanese I', hostCredits: null, polyCredits: 3 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['tohoku-jp']));
    localStorage.setItem(MANUAL_STORAGE_KEY, JSON.stringify({ 'tohoku-jp': [entry] }));
    openApp('#/outil?pays=TW&cours=INF3710&choix=ntu-tw&etape=choix');

    expect(await screen.findByRole('heading', { level: 1, name: 'Mes choix' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /National Taiwan University/ })).toBeInTheDocument();
    // Mes choix oublie les ajouts des universités qui ne sont plus gardées…
    expect(localStorage.getItem(MANUAL_STORAGE_KEY)).toBe('{}');

    fireEvent.click(screen.getByRole('button', { name: RESTORE_LABEL }));
    // … et la reprise les rend.
    const table = screen.getByRole('table', { name: /Tohoku University/ });
    expect(within(table).getByText('JPN101')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: /National Taiwan University/ })).toBeNull();
    expect(JSON.parse(localStorage.getItem(MANUAL_STORAGE_KEY)!)).toEqual({ 'tohoku-jp': [entry] });
    expect(kept()).toEqual(['tohoku-jp']);
  });

  it('« Fermer » retire l’avis et rend le focus au contenu', async () => {
    openApp(`#/outil?${EXAMPLE}`);
    await screen.findByRole('heading', { name: RESULTS });
    fireEvent.click(screen.getByRole('button', { name: 'Fermer l’avis' }));
    expect(screen.queryByText(OPENED_TITLE)).toBeNull();
    expect(screen.getByRole('main')).toHaveFocus();
    // La zone annoncée reste, vide, pour un prochain lien.
    expect(noticeStatus()).toBeEmptyDOMElement();
  });

  it('un lien sans aucune valeur connue ne change rien et le dit', async () => {
    openApp('#/outil');
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));

    act(() => navigate('/outil?pays=ZZ&cours=INF9999'));
    expect(noticeStatus()).toHaveTextContent(IGNORED_TITLE);
    expect(noticeStatus()).toHaveTextContent('Valeurs du lien non reprises (inconnues, non admissibles ou en trop) : ZZ, INF9999.');
    expect(noticeStatus()).toHaveTextContent(UNCHANGED_TEXT);
    expect(screen.getByRole('heading', { name: COURSES })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /INF3710/ })).toBeChecked();
    expect(window.location.hash).toBe('#/outil');
    expectNoForbiddenWords(document.body);
  });

  it('applique de nouveau le même lien ouvert une seconde fois', async () => {
    openApp(`#/outil?${EXAMPLE}`);
    await screen.findByRole('heading', { name: RESULTS });
    fireEvent.click(screen.getByRole('button', { name: 'automne' }));
    act(() => navigate(`/outil?${EXAMPLE}`));
    expect(screen.getByRole('button', { name: 'hiver' })).toHaveAttribute('aria-pressed', 'true');
    expect(window.location.hash).toBe('#/outil');
  });

  it('en mode strict (effets rejoués), l’avis nomme bien les universités remplacées', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['tohoku-jp']));
    window.history.replaceState(null, '', `#/outil?${EXAMPLE}`);
    render(
      <StrictMode>
        <App load={async () => fixtureData} today={today} />
      </StrictMode>,
    );
    await screen.findByRole('heading', { name: RESULTS });
    expect(noticeStatus()).toHaveTextContent('Les tiennes : Tohoku University.');
    fireEvent.click(screen.getByRole('button', { name: RESTORE_LABEL }));
    expect(kept()).toEqual(['tohoku-jp']);
  });
});

describe('lien avec un pays seul (pages d’universités)', () => {
  it('ouvre les cours du pays choisi', async () => {
    openApp('#/outil?pays=JP');
    expect(await screen.findByRole('heading', { name: COURSES })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/outil');
    expect(screen.queryByText(OPENED_TITLE)).toBeNull();
    expect(screen.getByRole('button', { name: 'Voir les universités' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /INF2610/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
    expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-labelledby'))).toEqual(['uni-tohoku-jp']);
  });

  it('garde les cours cochés, le trimestre et les universités gardées', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['ntu-tw']));
    openApp('#/outil');
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
    fireEvent.click(screen.getByRole('button', { name: 'hiver' }));

    act(() => navigate('/outil?pays=JP'));
    expect(screen.getByRole('heading', { name: COURSES })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /INF3710/ })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
    expect(screen.getByRole('article', { name: /Tohoku University/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'hiver' })).toHaveAttribute('aria-pressed', 'true');
    expect(kept()).toEqual(['ntu-tw']);
  });
});

describe('copier le lien de ma sélection', () => {
  it('aux résultats : le lien rouvre la sélection affichée', async () => {
    openApp(`#/outil?${EXAMPLE}`);
    await screen.findByRole('heading', { name: RESULTS });
    const button = screen.getByRole('button', { name: SHARE_LABEL });
    expect(button).toHaveAccessibleDescription(SHARE_HINT);
    expect(screen.getByText(SHARE_HINT)).toBeInTheDocument();
    const url = await copyLink();
    expect(url).toBe(`${pageUrl()}#${page.path}?${EXAMPLE}`);
    expect(writeText()).toHaveBeenCalledTimes(1);
    expect(screen.getByText(SHARE_COPIED).closest('[role="status"]')).not.toBeNull();
    expectNoForbiddenWords(document.body);
  });

  it('dans Mes choix : le lien rouvre Mes choix', async () => {
    openApp(`#/outil?${EXAMPLE}`);
    await screen.findByRole('heading', { name: RESULTS });
    fireEvent.click(screen.getByRole('button', { name: 'Voir mes choix (1)' }));
    expect(screen.getByRole('heading', { name: 'Mes choix' })).toBeInTheDocument();
    expect(await copyLink()).toBe(`${pageUrl()}#/outil?pays=TW&trimestre=hiver&cours=INF3710,LOG3430&choix=ntu-tw&etape=choix`);
  });

  it('pas de bouton aux étapes du pays et des cours', async () => {
    openApp('#/outil');
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    expect(screen.queryByRole('button', { name: SHARE_LABEL })).toBeNull();
  });

  it('aller-retour : la sélection faite dans l’outil, copiée puis rouverte ailleurs, est la même', async () => {
    openApp('#/outil');
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /LOG3430/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
    fireEvent.click(screen.getByRole('button', { name: 'hiver' }));
    fireEvent.click(screen.getByRole('button', { name: 'Garder National Yang Ming Chiao Tung University' }));
    fireEvent.click(screen.getByRole('button', { name: 'Garder National Taiwan University' }));
    const url = await copyLink();
    expect(url).toBe(`${pageUrl()}#/outil?pays=TW&trimestre=hiver&cours=LOG3430,INF3710&choix=nycu-tw,ntu-tw&etape=resultats`);

    // Ailleurs : un autre navigateur, sans universités gardées.
    cleanup();
    localStorage.clear();
    openApp(new URL(url).hash);
    expect(await screen.findByRole('heading', { name: RESULTS })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'hiver' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Retirer National Taiwan University' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retirer National Yang Ming Chiao Tung University' })).toBeInTheDocument();
    expect(kept()).toEqual(['nycu-tw', 'ntu-tw']);
    expect(await copyLink()).toBe(url);

    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByRole('checkbox', { name: /INF3710/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /LOG3430/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /INF3405/ })).not.toBeChecked();
  });

  it('aller-retour depuis Mes choix, et retour sans pays vers la carte', async () => {
    openApp('#/outil?choix=tohoku-jp&etape=choix');
    expect(await screen.findByRole('heading', { name: 'Mes choix' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /Tohoku University/ })).toBeInTheDocument();
    const url = await copyLink();
    expect(url).toBe(`${pageUrl()}#/outil?choix=tohoku-jp&etape=choix`);
    // Sans pays, « Retour » ne mène pas à des résultats vides : il ramène à la carte.
    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByText('Où voulez-vous aller ?')).toBeInTheDocument();
  });
});

describe('données réelles (site/public/data)', () => {
  const read = <T,>(file: string): T => JSON.parse(readFileSync(resolve('site/public/data', `${file}.json`), 'utf8')) as T;
  const real: SiteData = {
    meta: read('meta'),
    universities: read('universities'),
    polyCourses: read('poly-courses'),
    hostCourses: read('host-courses'),
    matches: read('matches'),
    notions: read('notions'),
  };

  it('l’exemple du format ouvre les résultats de Taïwan, en hiver, avec NTU gardée', async () => {
    openApp(`#/outil?${EXAMPLE}`, real);
    expect(await screen.findByRole('heading', { name: RESULTS })).toBeInTheDocument();
    const taiwan = real.universities.filter((u) => u.countryCode === 'TW');
    expect(screen.getAllByRole('article')).toHaveLength(taiwan.length);
    expect(screen.getByRole('button', { name: 'hiver' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Retirer National Taiwan University' })).toBeInTheDocument();
    expect(noticeStatus()).toHaveTextContent('Taïwan · départ en hiver · 2 cours de Poly · 1 université gardée');
    expect(noticeStatus()).not.toHaveTextContent('non reprise');
    expect(await copyLink()).toBe(`${pageUrl()}#/outil?${EXAMPLE}`);
    expectNoForbiddenWords(document.body);
  });
});
