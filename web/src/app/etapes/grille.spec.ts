import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { COHORTES, GRILLE } from '../../testing/donnees-exemple';
import { stabiliser } from '../../testing/stabiliser';
import { CLE_CHOIX, CLE_PROFIL } from '../parcours/parcours';
import { EtapeGrille } from './grille';

describe('EtapeGrille', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });

  async function rendre() {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    const fixture = TestBed.createComponent(EtapeGrille);
    fixture.detectChanges();
    http.expectOne('data/grilles/EXA/A2000-H2001/exemple.json').flush(GRILLE);
    http.expectOne('data/cohortes/EXA.json').flush(COHORTES);
    await stabiliser(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const carte = (sigle: string) => element.querySelector<HTMLButtonElement>(`button[aria-label^="${sigle},"]`);
    const cliquer = async (sigle: string) => {
      carte(sigle)?.click();
      await stabiliser(fixture);
    };
    const mode = async (valeur: 'complete' | 'echange') => {
      element.querySelector<HTMLInputElement>(`input[value="${valeur}"]`)?.click();
      await stabiliser(fixture);
    };
    return { element, carte, cliquer, mode };
  }

  it('demande le profil s’il est incomplet', async () => {
    const fixture = TestBed.createComponent(EtapeGrille);
    await stabiliser(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Choisis d’abord ton programme');
  });

  it('montre le lien vers le PDF, les cours et les sections vides', async () => {
    const { element } = await rendre();
    expect(element.querySelector('a[href="https://example.org/exemple"]')?.textContent).toContain('Grille officielle (PDF)');
    expect(element.querySelectorAll('button.cours')).toHaveLength(3);
    expect(element.textContent).toContain('Cohorte d’exemple · Concentration d’exemple');
    expect(element.textContent).toContain('Section d’exemple : crédits Non disponible');
  });

  it('bloque en « Déjà complété » tant qu’un préalable manque, puis coche et décoche', async () => {
    const { element, carte, cliquer } = await rendre();
    await cliquer('EXM2000');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('EXM2000 ne peut pas être coché « Déjà complété »');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('false');

    await cliquer('EXM1000');
    expect(element.querySelector('[role="alert"]')).toBeNull();
    await cliquer('EXM2000');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('true');
    expect(element.querySelector('.totaux')?.textContent).toContain('6 crédits');

    await cliquer('EXM2000');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('avertit en échange, sans bloquer, et garde les choix', async () => {
    const { element, carte, cliquer, mode } = await rendre();
    await mode('echange');
    await cliquer('EXM2000');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('true');
    expect(element.querySelector('.avertissements')?.textContent).toContain('préalable EXM1000 pas « Déjà complété »');
    expect(JSON.parse(localStorage.getItem(CLE_CHOIX) ?? '{}')).toEqual({
      'EXA/A2000-H2001/exemple': { dejaCompletes: [], aFaireEnEchange: ['EXM2000'] },
    });
  });

  it('affiche « Non disponible » pour des crédits non publiés et ne les compte pas', async () => {
    const sansCredits = { ...GRILLE, cours: GRILLE.cours.map((c) => (c.sigle === 'EXM3000' ? { ...c, credits: null } : c)) };
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ 'EXA/A2000-H2001/exemple': { dejaCompletes: [], aFaireEnEchange: ['EXM1000', 'EXM3000'] } }));
    const fixture = TestBed.createComponent(EtapeGrille);
    fixture.detectChanges();
    http.expectOne('data/grilles/EXA/A2000-H2001/exemple.json').flush(sansCredits);
    http.expectOne('data/cohortes/EXA.json').flush(COHORTES);
    await stabiliser(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const carte = element.querySelector('button[aria-label^="EXM3000,"]');
    expect(carte?.getAttribute('aria-label')).toContain('crédits Non disponible');
    expect(carte?.querySelector('.hors')?.textContent).toContain('Crédits : Non disponible');
    expect(carte?.querySelector('.credits')).toBeNull();
    expect([...element.querySelectorAll('.totaux dd')].map((d) => d.textContent?.trim())).toEqual([
      '0 crédits',
      '3 crédits',
      '1 cours sans crédits publiés',
    ]);
  });

  it('reprend les choix gardés et compte les crédits par mode', async () => {
    localStorage.setItem(
      CLE_CHOIX,
      JSON.stringify({ 'EXA/A2000-H2001/exemple': { dejaCompletes: ['EXM1000'], aFaireEnEchange: ['EXM3000', 'INCONNU'] } }),
    );
    const { element, carte } = await rendre();
    expect(carte('EXM1000')?.classList).toContain('complete');
    expect(carte('EXM3000')?.classList).toContain('echange');
    expect([...element.querySelectorAll('.totaux dd')].map((d) => d.textContent?.trim())).toEqual(['3 crédits', '3 crédits']);
    expect(element.querySelector('.messages')?.textContent).toContain('Moins de 12 crédits en échange');
    expect(element.querySelector('.messages a')?.getAttribute('href')).toContain('etudiant.polymtl.ca');
  });
});
