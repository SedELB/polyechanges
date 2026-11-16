import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { fixtureData } from './test/fixtures';

// Lu sur le disque : sous Vitest, un import de CSS donne une chaîne vide. Les commentaires sont retirés.
const printCss = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'print.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const PRINT_CLASSES = [...new Set([...printCss.matchAll(/\.([a-z][\w-]*)/gi)].map((m) => m[1]!))].filter((c) => c !== 'is-printing');

const restriction = 'Exchange students are not allowed to enroll in graduate courses.';
const data = {
  ...fixtureData,
  universities: fixtureData.universities.map((u) =>
    u.id === 'ntu-tw' ? { ...u, restrictions: restriction, provenance: { ...u.provenance, restrictions: { ...u.provenance.name!, quote: restriction } } } : u,
  ),
};

const seen = new Set<string>();
const collectClasses = () => document.querySelectorAll('[class]').forEach((el) => el.classList.forEach((c) => seen.add(c)));

/** Parcourt l’outil jusqu’à Mes choix, en notant les classes rencontrées à l’étape des cours et à la dernière. */
async function toMyChoices() {
  window.history.replaceState(null, '', '#/outil');
  render(<App load={async () => data} today={new Date('2026-11-10T12:00:00')} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
  fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
  collectClasses();
  fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
  fireEvent.click(screen.getByRole('button', { name: 'Garder National Taiwan University' }));
  fireEvent.click(screen.getByRole('button', { name: 'Voir mes choix (1)' }));
  collectClasses();
}

beforeEach(() => {
  localStorage.clear();
  seen.clear();
});

describe('impression de l’ébauche dans la coquille du site', () => {
  it('chaque classe visée par print.css existe dans le site', async () => {
    await toMyChoices();
    expect(PRINT_CLASSES).toEqual(expect.arrayContaining(['site-header', 'site-footer', 'skip-link', 'stepper', 'contract-print']));
    expect(PRINT_CLASSES.filter((c) => !seen.has(c))).toEqual([]);
  });

  it('le tableau imprimé suit le chemin que décrivent les sélecteurs (« .page > .choices », etc.)', async () => {
    await toMyChoices();
    const printed = document.querySelector('.contract-print')!;
    expect(printed.parentElement).toHaveClass('contract');
    const university = printed.closest('.choices__uni')!;
    expect(university.querySelector(':scope > .restrictions')).not.toBeNull();
    expect(university.querySelector(':scope > .choices__head')).not.toBeNull();
    const choices = university.parentElement!;
    expect(choices).toHaveClass('choices');
    expect(choices.parentElement).toHaveClass('page');
    expect(choices.parentElement!.parentElement).toHaveClass('site-main');
    expect(document.querySelector('.page > .stepper')).not.toBeNull();
    expect(document.querySelector('.page > .btn--back')).not.toBeNull();
    expect(document.querySelector('.site-header > .banner')).not.toBeNull();
  });

  it('« Imprimer » marque le seul tableau à imprimer, le temps de l’impression', async () => {
    await toMyChoices();
    let marked = -1;
    window.print = vi.fn(() => {
      marked = document.querySelectorAll('.contract-print.is-printing').length;
    });
    fireEvent.click(screen.getByRole('button', { name: 'Imprimer' }));
    expect(window.print).toHaveBeenCalledTimes(1);
    expect(marked).toBe(1);
    expect(document.querySelector('.is-printing')).toBeNull();
  });
});
