import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withHashLocation } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLE_EXEMPLE, monter, texte } from '../../testing/monter';
import { FICHIERS_LOURDS as lourds, servir } from '../../testing/servir';
import { App } from '../app';
import { routes } from '../app.routes';
import { CLE_MOUVEMENT } from '../mouvement/mouvement';
import { CLE_CHOIX, CLE_PROFIL, CLE_RETENUS, CLE_UNIVERSITE } from '../parcours/parcours';
import { CarteVoyage } from './carte';
import { EtapeAccueil } from '../etapes/accueil';
import { type Carte, type Trajet, VOYAGE_ENTRE_ETAPES, VoyageService } from './voyage';

/** Une carte sans dessin : elle retient ce qu'on lui demande, et le train arrive quand on le dit. */
class FausseCarte implements Carte {
  trajet: Trajet | null = null;
  arrivees = 0;
  fermetures = 0;
  readonly dossiers = signal(null);
  terminer = (): void => undefined;
  decouvrir = (): void => undefined;
  partir(trajet: Trajet): Promise<void> {
    this.trajet = trajet;
    return new Promise((ok) => (this.terminer = ok));
  }
  async arriver(decouvre: () => void): Promise<void> {
    this.arrivees++;
    this.decouvrir = decouvre;
  }
  fermer(): void {
    this.fermetures++;
    this.terminer();
  }
}

describe('le voyage d’une étape à la suivante', () => {
  afterEach(() => delete document.documentElement.dataset['voyage']);

  async function ouvrir(chemin: string, { mouvement = 'oui', entreEtapes = true, retenus = {} as Record<string, Record<string, string>>, universite = '' } = {}) {
    localStorage.clear();
    localStorage.setItem(CLE_MOUVEMENT, mouvement);
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ [CLE_EXEMPLE]: { dejaCompletes: [], aFaireEnEchange: ['EXM1000'] } }));
    localStorage.setItem(CLE_RETENUS, JSON.stringify(Object.fromEntries(Object.entries(retenus).map(([id, r]) => [`${CLE_EXEMPLE}/${id}`, r]))));
    if (universite) localStorage.setItem(CLE_UNIVERSITE, universite);
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes, withHashLocation()), provideHttpClient(), provideHttpClientTesting(), ...(entreEtapes ? [{ provide: VOYAGE_ENTRE_ETAPES, useValue: true }] : [])],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    const routeur = TestBed.inject(Router);
    const attendre = () => servir(TestBed.inject(HttpTestingController), fixture, lourds);
    await routeur.navigateByUrl(chemin);
    await attendre();
    const voyage = TestBed.inject(VoyageService);
    const carte = new FausseCarte();
    voyage.inscrire(carte);
    const element = fixture.nativeElement as HTMLElement;
    const suivant = () => element.querySelector<HTMLElement>('app-suite .principal')!.click();
    return { routeur, voyage, carte, element, suivant, attendre };
  }

  it('couvre la page, amène le train, puis change de page dessous', async () => {
    const { routeur, voyage, carte, suivant, attendre } = await ouvrir('/grille');
    suivant();
    await vi.waitFor(() => expect(carte.trajet).not.toBeNull());
    expect(carte.trajet).toMatchObject({ voie: '1-2', vers: 2, titre: 'Choisis ta 1re université', faites: ['0-1'] });
    expect(carte.trajet!.avant[2].etat).toBe('avenir');
    expect(carte.trajet!.apres[2].etat).toBe('ici');
    expect([routeur.url, voyage.actif(), carte.arrivees]).toEqual(['/grille', true, 0]);
    carte.terminer();
    await attendre();
    expect([routeur.url, carte.arrivees, document.documentElement.dataset['voyage']]).toEqual(['/universite', 1, '']);
    // Ce qu'on annonce attend que la page soit visible.
    let dit = false;
    void voyage.fini().then(() => (dit = true));
    await attendre();
    expect(dit).toBe(false);
    carte.decouvrir();
    await attendre();
    expect([dit, voyage.actif(), document.documentElement.dataset['voyage']]).toEqual([true, false, undefined]);
  });

  it('passe d’un choix d’université au suivant', async () => {
    const { voyage } = await ouvrir('/correspondance', { universite: 'exemple-aa', retenus: { 'exemple-aa': { EXM1000: 'h1' } } });
    expect(voyage.trajet('/correspondance', '/universite?choix=2')).toMatchObject({ voie: '3-4', faites: ['0-1', '1-2', '2-3'], titre: 'Choisis ta 2e université' });
    expect(voyage.trajet('/universite?choix=2', '/bilan')).toMatchObject({ voie: '3-8', titre: 'Vérifie ton bilan' });
    expect(voyage.trajet('/correspondance', '/grille')).toBeNull();
    expect(voyage.trajet('/bilan', '/dossier')).toMatchObject({ voie: '8-9', titre: 'Prépare ton dossier pour Université d’exemple AA' });
  });

  it('passe d’un dossier au suivant, sans montrer sa branche avant d’y arriver', async () => {
    const { voyage } = await ouvrir('/dossier', { universite: 'exemple-aa', retenus: { 'exemple-aa': { EXM1000: 'h1' }, 'exemple-bb': { EXM1000: 'h1' } } });
    const trajet = voyage.trajet('/dossier?piece=photo', '/dossier?choix=2')!;
    expect(trajet).toMatchObject({ voie: '9-10', vers: 10, titre: 'Prépare ton dossier pour Université d’exemple BB' });
    expect(trajet.faites).not.toContain('8-10');
    expect(trajet.apres[10].etat).toBe('ici');
  });

  it('ne se montre pas pour un lien de l’en-tête, un retour, ou sans animations', async () => {
    const { routeur, carte, element, attendre } = await ouvrir('/grille');
    element.querySelectorAll<HTMLElement>('nav.etapes a')[2].click();
    await attendre();
    expect(routeur.url).toBe('/universite');
    element.querySelector<HTMLElement>('app-suite .retour')!.click();
    await attendre();
    expect([routeur.url, carte.trajet]).toEqual(['/grille', null]);
  });

  it('par défaut, la page suivante s’ouvre tout de suite', async () => {
    const { routeur, carte, suivant, attendre } = await ouvrir('/grille', { entreEtapes: false });
    suivant();
    await attendre();
    expect([routeur.url, carte.trajet]).toEqual(['/universite', null]);
  });

  it('sans animations, la page change tout de suite', async () => {
    const { routeur, carte, suivant, attendre } = await ouvrir('/grille', { mouvement: 'non' });
    suivant();
    await attendre();
    expect([routeur.url, carte.trajet]).toEqual(['/universite', null]);
  });

  it('s’arrête si la personne part ailleurs pendant ce temps', async () => {
    const { routeur, voyage, carte, suivant, attendre } = await ouvrir('/grille');
    suivant();
    await vi.waitFor(() => expect(carte.trajet).not.toBeNull());
    await routeur.navigateByUrl('/profil');
    await attendre();
    expect([routeur.url, voyage.actif(), carte.fermetures, carte.arrivees]).toEqual(['/profil', false, 1, 0]);
    expect(document.documentElement.dataset['voyage']).toBeUndefined();
  });
});

describe('la carte du voyage', () => {
  const trace = { getTotalLength: () => 100, getPointAtLength: (l: number) => ({ x: l, y: 0 }) };
  afterEach(() => {
    for (const nom of Object.keys(trace)) delete (SVGElement.prototype as unknown as Record<string, unknown>)[nom];
    vi.restoreAllMocks();
  });

  it('se passe d’un clic, montre où on arrive, puis s’efface', async () => {
    Object.assign(SVGElement.prototype, trace);
    const m = await monter(CarteVoyage, { aFaireEnEchange: ['EXM1000'], fichiers: lourds });
    const trajet = TestBed.inject(VoyageService).trajet('/grille', '/universite')!;
    const arrive = m.fixture.componentInstance.partir(trajet);
    await vi.waitFor(() => expect(m.element.querySelector('.couche')).not.toBeNull());
    m.element.querySelector<HTMLElement>('.couche')!.click();
    const debut = performance.now();
    await arrive;
    expect(performance.now() - debut).toBeLessThan(500);
    await m.attendre();
    expect(texte(m.element.querySelector('.titre'))).toBe('Choisis ta 1re université');
    expect(m.element.querySelector('.couche')!.getAttribute('aria-hidden')).toBe('true');
    const decouvre = vi.fn();
    await m.fixture.componentInstance.arriver(decouvre);
    await m.attendre();
    expect(decouvre).toHaveBeenCalledOnce();
    expect(m.element.querySelector('.couche')).toBeNull();
  });

  it('« Mon trajet » montre tout le plan, avec un lien vers chaque arrêt atteint', async () => {
    const m = await monter(CarteVoyage, { dejaCompletes: ['EXM2000'], aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' }, etape: '/correspondance', fichiers: lourds });
    const voyage = TestBed.inject(VoyageService);
    voyage.ouvert.set(true);
    await m.attendre();
    const liens = [...m.element.querySelectorAll('dialog a')];
    expect(liens.map((a) => [a.getAttribute('aria-label'), a.getAttribute('href')])).toEqual([
      ['Profil 2000-2001, Concentration… (fait)', '#/profil'],
      ['Tes cours 1 fait, 1 en échange (fait)', '#/grille'],
      ['1re université Université d’exemple AA (fait)', '#/universite?fiche=exemple-aa'],
      ['Ses cours 1 cours, 12 crédits, 1er choix', '#/correspondance'],
    ]);
    expect(liens.map((a) => a.getAttribute('aria-current'))).toEqual([null, null, null, 'step']);
    expect([...m.element.querySelectorAll('dialog .nom')].map(texte)).toHaveLength(12);
    await m.cliquer(m.bouton('Fermer'));
    expect(voyage.ouvert()).toBe(false);
    expect(m.element.querySelector('dialog svg')).toBeNull();
  });

  it('l’accueil l’ouvre d’un clic, une fois le parcours commencé', async () => {
    const m = await monter(EtapeAccueil, { aFaireEnEchange: ['EXM1000'] });
    await m.cliquer(m.bouton('Voir mon trajet'));
    expect(TestBed.inject(VoyageService).ouvert()).toBe(true);
  });
});
