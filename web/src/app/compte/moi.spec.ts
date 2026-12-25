import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { monter, texte } from '../../testing/monter';
import { ParcoursService } from '../parcours/parcours';
import { CLE_THEME, ThemeService } from '../theme/theme';
import { OUVRIR_BASE } from './base';
import { CLE_COULEUR } from './identite';
import { MenuProfil } from './menu';
import { Moi } from './moi';

const ecrire = (element: HTMLElement, id: string, valeur: string) => {
  const champ = element.querySelector<HTMLInputElement>(`#${id}`)!;
  champ.value = valeur;
  champ.dispatchEvent(new Event('input'));
  champ.dispatchEvent(new Event('blur'));
};

describe('le menu du profil', () => {
  it('montre qui tu es et où tu en es, puis mène aux réglages', async () => {
    const { element, attendre } = await monter(MenuProfil, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' }, ailleurs: { 'exemple-bb': { EXM1000: 'x' } } });
    expect(texte(element.querySelector('.declencheur'))).toBe('Mon profil');
    expect(element.querySelector('app-rond app-icone')).not.toBeNull();
    TestBed.inject(ParcoursService).majDemande({ prenom: 'Camille', nom: 'Tremblay' });
    await attendre();
    expect(texte(element.querySelector('.declencheur'))).toBe('CT Camille');
    const panneau = element.querySelector('#menu-profil');
    expect(texte(panneau?.querySelector('.qui'))).toBe('CT Camille Tremblay Gardé dans ce navigateur');
    expect(texte(panneau?.querySelector('dl'))).toBe(
      'Programme Programme d’exemple A Cheminement A2000-H2001, Concentration d’exemple En échange 3 crédits Universités 1er : Université d’exemple AA 2e : Université d’exemple BB',
    );
    expect([...panneau!.querySelectorAll('li a')].map((a) => a.getAttribute('href'))).toEqual(['#/moi', '#/profil', '#/connexion']);
  });

  it('se ferme après un geste, sauf quand on change le thème', async () => {
    const { element, cliquer, bouton } = await monter(MenuProfil);
    let fermetures = 0;
    element.querySelector<HTMLElement>('#menu-profil')!.hidePopover = () => void fermetures++;
    await cliquer(bouton('Thème sombre'));
    expect(TestBed.inject(ThemeService).theme()).toBe('sombre');
    expect(fermetures).toBe(0);
    await cliquer(bouton('Personnaliser mon profil'));
    expect(fermetures).toBe(1);
  });

  it('sans programme ni comptes, n’offre ni de quitter ni de se connecter', async () => {
    TestBed.overrideProvider(OUVRIR_BASE, { useValue: null });
    const { element } = await monter(MenuProfil, { profil: false });
    expect([...element.querySelectorAll('#menu-profil li')].map(texte)).toEqual(['Personnaliser mon profil', 'Choisir mon programme', 'Mon trajet', 'Thème sombre', 'Activer les animations']);
  });
});

describe('Mes informations', () => {
  it('garde les coordonnées, et ne reproche pas un champ vide', async () => {
    const { element, attendre } = await monter(Moi);
    ecrire(element, 'c-prenom', 'Camille');
    ecrire(element, 'c-nom', '');
    ecrire(element, 'c-courriel', 'camille');
    await attendre();
    expect(TestBed.inject(ParcoursService).demande()).toMatchObject({ prenom: 'Camille', courriel: 'camille' });
    expect([...element.querySelectorAll('.erreur')].map(texte)).toEqual(['Écris ton courriel au complet, comme prenom.nom@polymtl.ca.']);
  });

  it('change la couleur du rond et le thème, et peut suivre l’appareil à nouveau', async () => {
    const { element, attendre, cliquer } = await monter(Moi);
    await cliquer(element.querySelector<HTMLElement>('input[value="vert"]'));
    expect(element.querySelector('app-rond')?.getAttribute('data-couleur')).toBe('vert');
    expect(localStorage.getItem(CLE_COULEUR)).toBe('vert');
    const theme = element.querySelector<HTMLSelectElement>('#m-theme')!;
    for (const [valeur, garde] of [['sombre', 'sombre'], ['', null]] as const) {
      theme.value = valeur;
      theme.dispatchEvent(new Event('change'));
      await attendre();
      expect(localStorage.getItem(CLE_THEME)).toBe(garde);
      expect(document.documentElement.dataset['theme'] ?? null).toBe(garde);
    }
  });

  it('sans compte ouvert, propose de se connecter', async () => {
    const { element } = await monter(Moi);
    expect(element.querySelector('app-depart')).toBeNull();
    expect(element.querySelector('[aria-labelledby="t-compte"] a')?.getAttribute('href')).toBe('#/connexion');
  });
});
