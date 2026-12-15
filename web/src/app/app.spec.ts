import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withHashLocation } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes, withHashLocation()), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('montre les quatre étapes dans l’ordre du scénario', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const liens = [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav[aria-label="Étapes"] a')];
    expect(liens.map((a) => a.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '1 Profil',
      '2 Grille',
      '3 Université',
      '4 Correspondance',
    ]);
  });

  it('mène à chaque étape et marque l’étape courante', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    for (const [chemin, titre] of [
      ['profil', 'Profil'],
      ['grille', 'Grille'],
      ['universite', 'Université'],
      ['correspondance', 'Correspondance'],
    ]) {
      await router.navigateByUrl(`/${chemin}`);
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('main h1')?.textContent).toBe(titre);
      expect(element.querySelector('a[aria-current="step"]')?.textContent).toContain(titre);
    }
  });

  it('ouvre le profil par défaut', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('main h1')?.textContent).toBe('Profil');
  });

  it('affiche la mention « Projet étudiant non officiel »', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('footer')?.textContent).toContain('Projet étudiant non officiel');
  });

  it('a une bascule de thème', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const bouton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.bascule-theme');
    expect(bouton?.getAttribute('aria-pressed')).toBe('false');
    bouton?.click();
    await fixture.whenStable();
    expect(bouton?.getAttribute('aria-pressed')).toBe('true');
  });
});
