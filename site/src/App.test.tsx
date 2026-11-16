import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { fixtureData } from './test/fixtures';
import { expectNoForbiddenWords } from './test/forbiddenWords';

// Ces tests parcourent l’outil, qui est à « /outil ».
beforeEach(() => window.history.replaceState(null, '', '#/outil'));
afterEach(() => window.history.replaceState(null, '', '/'));

describe('App', () => {
  it('affiche le bandeau et la première question', async () => {
    render(<App load={async () => fixtureData} today={new Date('2026-11-10T12:00:00')} />);
    expect(await screen.findByText('Où voulez-vous aller ?')).toBeInTheDocument();
    expect(screen.getByText(/Projet étudiant non officiel/)).toBeInTheDocument();
    expect(screen.getByText(/critère v0/)).toBeInTheDocument();
    expect(screen.getByText(/Données du 10 novembre 2026/)).toBeInTheDocument();
    expectNoForbiddenWords(document.body);
  });

  it('affiche une erreur claire si les données ne chargent pas', async () => {
    render(<App load={async () => { throw new Error('404'); }} />);
    expect(await screen.findByText('Impossible de charger les données. Recharge la page.')).toBeInTheDocument();
    expect(screen.getByText(/Projet étudiant non officiel/)).toBeInTheDocument();
  });

  it('choisir un pays dans la carte quitte le premier écran', async () => {
    render(<App load={async () => fixtureData} today={new Date('2026-11-10T12:00:00')} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    expect(screen.queryByText('Où voulez-vous aller ?')).toBeNull();
    expect(screen.getByText(/Projet étudiant non officiel/)).toBeInTheDocument();
  });

  it('de la carte aux cours : choisir des cours active le bouton, et on peut revenir', async () => {
    render(<App load={async () => fixtureData} today={new Date('2026-11-10T12:00:00')} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    expect(screen.getByRole('heading', { name: 'Quels cours veux-tu faire là-bas ?' })).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Voir les universités' });
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /LOG3430/ }));
    expect(screen.getByText('6 crédits Poly')).toBeInTheDocument();
    expect(next).toBeEnabled();
    expectNoForbiddenWords(document.body);

    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByText('Où voulez-vous aller ?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Taïwan, 3 universités' }));
    expect(screen.getByText('6 crédits Poly')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
    expect(screen.queryByRole('heading', { name: 'Quels cours veux-tu faire là-bas ?' })).toBeNull();
  });
});

describe('App : résultats', () => {
  it('des cours aux résultats, et retour', async () => {
    render(<App load={async () => fixtureData} today={new Date('2026-11-10T12:00:00')} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /LOG3430/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));

    expect(screen.getByText('Niveaux calculés automatiquement, non vérifiés par un humain')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByText('2 cours sur 2 couverts')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'hiver' }));
    expect(screen.getByRole('button', { name: 'hiver' })).toHaveAttribute('aria-pressed', 'true');
    expectNoForbiddenWords(document.body);

    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByRole('heading', { name: 'Quels cours veux-tu faire là-bas ?' })).toBeInTheDocument();
    expect(screen.getByText('6 crédits Poly')).toBeInTheDocument();
  });

  it('sans équivalent, « Choisir un autre pays » ramène à la carte', async () => {
    render(<App load={async () => fixtureData} today={new Date('2026-11-10T12:00:00')} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Japon, 1 université' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /INF2610/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
    fireEvent.click(screen.getByRole('button', { name: 'Choisir un autre pays' }));
    expect(screen.getByText('Où voulez-vous aller ?')).toBeInTheDocument();
  });
});

describe('App : mes choix', () => {
  async function toResults() {
    render(<App load={async () => fixtureData} today={new Date('2026-11-10T12:00:00')} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Taïwan, 3 universités' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /INF3710/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /LOG3430/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Voir les universités' }));
  }

  it('garder une université mène à Mes choix, qui se souvient et permet de revenir', async () => {
    localStorage.clear();
    await toResults();
    expect(screen.queryByRole('button', { name: /Voir mes choix/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Garder National Taiwan University' }));
    expect(screen.getByRole('button', { name: 'Retirer National Taiwan University' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voir mes choix (1)' }));

    expect(screen.getByRole('heading', { name: 'Mes choix' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /National Taiwan University/ })).toBeInTheDocument();
    expect(screen.getByText(/Ébauche à recopier dans le formulaire officiel/)).toBeInTheDocument();
    expectNoForbiddenWords(document.body);

    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByText('Niveaux calculés automatiquement, non vérifiés par un humain')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retirer National Taiwan University' })).toBeInTheDocument();
  });

  it('un 4e choix est refusé avec un message clair', async () => {
    localStorage.setItem('polyechanges.choix.v1', JSON.stringify(['nycu-tw', 'ncku-tw', 'tohoku-jp']));
    await toResults();
    fireEvent.click(screen.getByRole('button', { name: 'Garder National Taiwan University' }));
    expect(screen.getByRole('alert')).toHaveTextContent('3 universités au maximum, comme la demande officielle');
    localStorage.clear();
  });
});
