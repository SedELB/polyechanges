import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withHashLocation } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { GRILLE_LOURDE } from '../testing/donnees-exemple';
import { FICHIERS_EXEMPLE, servir } from '../testing/servir';
import { FausseBase } from '../testing/fausse-base';
import { App } from './app';
import { routes } from './app.routes';
import { OUVRIR_BASE } from './compte/base';
import { CLE_CHOIX, CLE_PROFIL, CLE_UNIVERSITE } from './parcours/parcours';

const ECRANS = [
  ['profil', 'Quelle grille suis-tu\u00a0?', 'Profil'],
  ['grille', 'Coche tes cours', 'Grille'],
  ['universite', 'Choisis ton université', 'Université'],
  ['correspondance', 'Choisis tes cours d’accueil', 'Correspondance'],
  ['bilan', 'Ton plan d’échange', 'Bilan'],
  ['dossier', 'Ton dossier d’échange', 'Dossier'],
];

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes, withHashLocation()), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  async function rendre(chemin = '/', fichiers = FICHIERS_EXEMPLE) {
    const fixture = TestBed.createComponent(App);
    const aller = async (vers: string) => {
      await TestBed.inject(Router).navigateByUrl(vers);
      await servir(TestBed.inject(HttpTestingController), fixture, fichiers);
    };
    await aller(chemin);
    const element = fixture.nativeElement as HTMLElement;
    return { element, aller, fixture };
  }
  const texte = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim();

  it('montre les six étapes dans l’ordre, dans l’en-tête et dans la barre du bas', async () => {
    const { element } = await rendre();
    expect([...element.querySelectorAll('nav.etapes a')].map(texte)).toEqual([
      '1 Profil',
      '2 Grille',
      'Université (après 12 crédits à faire en échange)',
      '4 Correspondance',
      '5 Bilan',
      '6 Dossier',
    ]);
    expect([...element.querySelectorAll('nav.barre a')].map(texte)).toEqual(['Profil', 'Grille', 'Université', 'Cours', 'Bilan', 'Dossier']);
  });

  it('mène à chaque étape, marque l’étape courante et met le focus sur son titre', async () => {
    const { element, aller } = await rendre();
    document.body.append(element);
    for (const [chemin, titre, etape] of ECRANS) {
      await aller(`/${chemin}`);
      expect(element.querySelector('main h1')?.textContent).toBe(titre);
      expect(element.querySelector('nav.etapes a[aria-current="step"]')?.textContent).toContain(etape);
      expect(document.activeElement?.textContent).toBe(titre);
    }
    element.remove();
  });

  it('ouvre l’accueil par défaut, sans fil d’Ariane', async () => {
    const { element } = await rendre('/inconnu');
    expect(element.querySelector('main h1')?.textContent).toBe('Trouve quels cours faire en échange');
    expect(element.querySelector('app-fil')).toBeNull();
  });

  it('rappelle les choix en clair, chacun menant à l’étape où le changer', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ 'EXA/A2000-H2001/exemple': { dejaCompletes: [], aFaireEnEchange: ['EXM1000'] } }));
    localStorage.setItem(CLE_UNIVERSITE, 'exemple-aa');
    const { element } = await rendre('/grille', { ...FICHIERS_EXEMPLE, 'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_LOURDE });
    const liens = [...element.querySelectorAll('nav[aria-label="Tes choix"] a')];
    expect(liens.map((a) => a.getAttribute('href'))).toEqual(['#/profil', '#/profil', '#/universite?fiche=exemple-aa']);
    expect(texte(liens[1])).toBe('A2000-H2001, Concentration d’exemple');
    expect([...element.querySelectorAll('nav.etapes li.fait a')].map(texte)).toEqual([
      '1 Profil (fait)',
      '2 Grille (fait)',
      '3 Université (fait)',
    ]);
  });

  it('montre l’étape Université fermée tant que la grille n’a pas 12 crédits en échange', async () => {
    const { element } = await rendre();
    const etape = [...element.querySelectorAll('nav.etapes li')][2];
    expect(etape.classList).toContain('ferme');
    expect(texte(etape)).toBe('Université (après 12 crédits à faire en échange)');
  });

  it('n’a pas de bas de page', async () => {
    const { element } = await rendre('/profil');
    expect(element.querySelector('footer')).toBeNull();
    expect(element.textContent).not.toContain('non officiel');
  });

  it('a une bascule de thème', async () => {
    const { element, fixture } = await rendre();
    const bouton = element.querySelector<HTMLButtonElement>('button.bascule-theme');
    expect(bouton?.getAttribute('aria-pressed')).toBe('false');
    bouton?.click();
    await fixture.whenStable();
    expect(bouton?.getAttribute('aria-pressed')).toBe('true');
  });

  it('ne parle pas de comptes tant que le site n’en a pas', async () => {
    TestBed.overrideProvider(OUVRIR_BASE, { useValue: null });
    const { element, aller } = await rendre();
    expect(texte(element.querySelector('#menu-profil'))).not.toMatch(/connecter|demandes/);
    expect(element.querySelector('.limites a[href*="confidentialite"]')).toBeNull();
    await aller('/connexion');
    expect(element.querySelector('main h1')?.textContent).toBe('Trouve quels cours faire en échange');
  });

  it('mène à la connexion, puis aux demandes', async () => {
    const base = new FausseBase();
    TestBed.overrideProvider(OUVRIR_BASE, { useValue: async () => base });
    const { element, aller } = await rendre();
    const liens = () => [...element.querySelectorAll('#menu-profil a')].map((a) => a.getAttribute('href'));
    expect(liens()).toContain('#/connexion');
    expect(element.querySelector('.limites a[href*="confidentialite"]')).not.toBeNull();
    await aller('/demandes');
    expect(element.querySelector('main h1')?.textContent).toBe('Se connecter');
    base.entrer();
    await aller('/connexion');
    await aller('/demandes');
    expect(element.querySelector('main h1')?.textContent).toBe('Mes demandes');
    expect(liens()).toContain('#/demandes');
    expect(liens()).not.toContain('#/connexion');
    expect(element.querySelector('app-fil')).toBeNull();
  });
});
