import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { abrege, CORRESPONDANCES, COURS_HOTES } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_LOURDS } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { EtapeBilan } from './bilan';

/** Deux choix complets, avec les mêmes cours là-bas. */
const DEUX_CHOIX: Depart = {
  aFaireEnEchange: ['EXM1000', 'EXM2000'],
  universite: 'exemple-aa',
  retenus: { EXM1000: 'h1' },
  ailleurs: { 'exemple-bb': { EXM2000: 'h1' } },
  fichiers: {
    ...FICHIERS_LOURDS,
    'data/cours-hotes/exemple-bb.json': { ...COURS_HOTES, universite: 'exemple-bb' },
    'data/correspondances/exemple-bb.json': abrege({ ...CORRESPONDANCES, universite: 'exemple-bb' }),
  },
};

describe('EtapeBilan', () => {
  const adresse = () => TestBed.inject(Router).url;

  it('dit ce qui manque, dans l’ordre du parcours', async () => {
    const { element } = await monter(EtapeBilan, { aFaireEnEchange: ['EXM1000'] });
    expect(texte(element.querySelector('.vide'))).toContain('Il manque l’université où tu veux aller.');
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/universite');
  });

  it('ne compte que les cours retenus ; les autres sont à part', async () => {
    const { element } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM2000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1' },
    });
    expect(texte(element.querySelector('.charge'))).toBe('3 crédits il en manque 9');
    const ligne = texte(element.querySelector('.lignes li'));
    expect(ligne).toContain('EXM1000');
    expect(ligne).toContain('Équivalence élevée');
    expect(ligne).toContain('H1');
    expect([...element.querySelectorAll('.sans li')].map(texte)).toEqual(['EXM2000 : choisir un cours à Université d’exemple AA']);
    expect(texte(element.querySelector('.cote'))).toContain('3 crédits, il en manque 9');
    expect(texte(element.querySelector('.cote'))).toContain('Poly a le dernier mot');
    expect(element.textContent).not.toMatch(/\bIA\b/);
  });

  it('sous 12 crédits, mène aux cours à compléter plutôt qu’au dossier', async () => {
    const { element, cliquer, bouton } = await monter(EtapeBilan, { aFaireEnEchange: ['EXM1000', 'EXM2000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' } });
    expect(texte(element.querySelector('app-suite'))).toContain('Il manque 9 crédits');
    expect(element.querySelector('app-suite a.principal')).toBeNull();
    await cliquer(bouton('Compléter'));
    expect(adresse()).toBe('/correspondance?cours=EXM2000');
  });

  it('montre chaque choix en ordre, dans le plan et dans « Ton dossier », puis mène au dossier', async () => {
    const { element } = await monter(EtapeBilan, DEUX_CHOIX);
    expect([...element.querySelectorAll('.choix h2')].map(texte)).toEqual(['Université d’exemple AA', 'Université d’exemple BB']);
    expect([...element.querySelectorAll('.choix header .petit.secondaire')].map(texte)).toEqual(['1er choix', '2e choix']);
    expect([...element.querySelectorAll('.resume dt')].map(texte)).toEqual(['1er choix', '2e choix']);
    expect([...element.querySelectorAll('.resume')].map(texte)).toEqual([expect.stringContaining('12 crédits'), expect.stringContaining('12 crédits')]);
    expect(texte(element.querySelectorAll('.lignes')[1])).toMatch(/EXM2000.*Équivalence moyenne.*H1 Cours hôte d’exemple 1/);
    expect(texte(element.querySelector('app-suite'))).toContain('2 choix prêts');
    expect([...element.querySelectorAll('app-suite button')].map(texte)).toEqual(['Enregistrer et quitter', 'Imprimer']);
    expect(element.querySelector('app-suite a.principal')?.getAttribute('href')).toContain('/dossier');
  });

  it('ouvre le premier choix, garde les autres repliés, et chacun s’ouvre et se referme', async () => {
    const { element, cliquer } = await monter(EtapeBilan, DEUX_CHOIX);
    const ouverts = () => [...element.querySelectorAll('.plier')].map((b) => b.getAttribute('aria-expanded'));
    expect(ouverts()).toEqual(['true', 'false']);
    await cliquer(element.querySelectorAll<HTMLElement>('.plier')[1]);
    await cliquer(element.querySelectorAll<HTMLElement>('.plier')[0]);
    expect(ouverts()).toEqual(['false', 'true']);
    // Son nom, dans « Ton dossier », l'ouvre aussi.
    await cliquer(element.querySelector<HTMLElement>('.resume .lien'));
    expect(ouverts()).toEqual(['true', 'true']);
  });

  it('copie tous les choix d’un coup', async () => {
    const ecrire = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText: ecrire } });
    const { bouton, cliquer } = await monter(EtapeBilan, DEUX_CHOIX);
    await cliquer(bouton('Copier en texte'));
    vi.unstubAllGlobals();
    const copie = ecrire.mock.calls[0][0] as string;
    expect(copie).toMatch(/1er choix : Université d’exemple AA[^\n]*12 crédits[^\n]*\nEXM1000 [\s\S]*2e choix : Université d’exemple BB[^\n]*12 crédits[^\n]*\nEXM2000 /);
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('Plan copié, avec tes 2 choix');
  });

  it('un cours d’accueil disparu des données ne compte plus : le choix redevient à compléter', async () => {
    const { element } = await monter(EtapeBilan, { ...DEUX_CHOIX, ailleurs: { 'exemple-bb': { EXM2000: 'disparu' } } });
    expect(texte(element.querySelectorAll('.charge')[1])).toBe('0 crédits il en manque 12');
    expect(texte(element.querySelector('app-suite'))).toContain('Il manque 12 crédits au 2e choix');
  });

  it('un choix incomplet se complète ou se retire ; les autres restent', async () => {
    const { element, cliquer, bouton } = await monter(EtapeBilan, { ...DEUX_CHOIX, ailleurs: { 'exemple-bb': { EXM3000: 'h1' } } });
    expect(texte(element.querySelector('app-suite'))).toContain('Il manque 12 crédits au 2e choix');
    await cliquer(bouton('Retirer ce choix'));
    expect([...element.querySelectorAll('.choix h2')].map(texte)).toEqual(['Université d’exemple AA']);
    expect(texte(element.querySelector('app-suite'))).toContain('1 choix prêt');
  });

  it('signale un cours d’accueil retenu pour deux cours de Poly', async () => {
    const { element } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM3000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1', EXM3000: 'h1' },
    });
    expect(texte(element.querySelector('.alerte.avec-icone'))).toContain('H1 est retenu pour EXM1000 et EXM3000');
  });

  it('rappelle qu’un cours retenu est seulement au catalogue', async () => {
    const { element } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM3000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1', EXM3000: 'h1' },
    });
    const [donne, catalogue] = [...element.querySelectorAll('.lignes li')].map(texte);
    expect(donne).not.toContain('absent des listes');
    expect(catalogue).toContain('absent des listes de cours de 2026');
  });

  it('copie le plan en texte, avec les liens, sans les cours pas encore retenus', async () => {
    const ecrire = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText: ecrire } });
    const { bouton, cliquer } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM2000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1' },
    });
    await cliquer(bouton('Copier en texte'));
    vi.unstubAllGlobals();
    const copie = ecrire.mock.calls[0][0] as string;
    expect(copie).toMatch(/EXM1000 .* -> H1 /);
    expect(copie).toMatch(/\n {2}https:/);
    expect(copie).not.toContain('EXM2000');
    expect(copie).not.toMatch(/\bIA\b/);
  });

  it('n’offre ni copie ni impression sans cours retenu', async () => {
    const { element, bouton } = await monter(EtapeBilan, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa' });
    expect(texte(element.querySelector('.charge'))).toBe('0 crédits il en manque 12');
    expect(bouton('Imprimer')).toBeNull();
    expect(bouton('Copier')).toBeNull();
  });
});
