import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { COHORTES } from '../../testing/donnees-exemple';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { monter, texte } from '../../testing/monter';
import { MessagesService } from '../commun/messages';
import { ParcoursService } from '../parcours/parcours';
import { EtapeProfil } from './profil';

describe('EtapeProfil', () => {
  const choisir = (select: HTMLSelectElement | null, valeur: string) => {
    if (!select) throw new Error('liste absente');
    select.value = valeur;
    select.dispatchEvent(new Event('change'));
  };

  it('montre les programmes ; ceux en construction sont à part et ne se choisissent pas', async () => {
    const { element } = await monter(EtapeProfil, { profil: false });
    const options = [...element.querySelectorAll<HTMLOptionElement>('#programme option')].slice(1);
    expect(options.map((o) => [texte(o), o.disabled])).toEqual([
      ['Programme d’exemple A', false],
      ['Programme d’exemple B', true],
    ]);
    expect(element.querySelector('#programme optgroup')?.getAttribute('label')).toBe('En construction');
    expect(element.querySelector('.pilules')).toBeNull();
    expect(texte(element.querySelector('app-suite'))).toContain('Choisis ton programme');
  });

  it('enchaîne programme, cohorte et concentration, dit ce qui manque, puis ouvre la grille', async () => {
    const { element, attendre } = await monter(EtapeProfil, { profil: false });
    const suite = () => texte(element.querySelector('app-suite'));
    const pilule = async (nom: string) => {
      [...element.querySelectorAll('.pilule')].find((p) => texte(p) === nom)!.querySelector('input')!.click();
      await attendre();
    };
    expect(suite()).toContain('Choisis ton programme');
    choisir(element.querySelector('#programme'), 'EXA');
    await attendre();
    await pilule('2000-2001');
    expect(suite()).toContain('Choisis ta concentration');
    expect(element.querySelector('app-suite a.principal')).toBeNull();
    await pilule('Concentration d’exemple');
    expect(TestBed.inject(ParcoursService).cleGrille()).toBe('EXA/A2000-H2001/exemple');
    expect(element.querySelector('app-suite a.principal')?.getAttribute('href')).toContain('/grille');
  });

  it('au doigt ou à la souris, le dernier choix ouvre la grille ; au clavier, on reste', async () => {
    for (const [geste, adresse] of [['pointerdown', '/grille'], ['keydown', '/']] as const) {
      TestBed.resetTestingModule();
      const { element, attendre } = await monter(EtapeProfil, { profil: false });
      choisir(element.querySelector('#programme'), 'EXA');
      await attendre();
      for (const nom of ['cohorte', 'concentration']) {
        const choix = element.querySelector<HTMLInputElement>(`input[name="${nom}"]`)!;
        choix.dispatchEvent(new Event(geste, { bubbles: true }));
        choix.click();
        await attendre();
      }
      expect(TestBed.inject(ParcoursService).cleGrille()).not.toBeNull();
      expect(TestBed.inject(Router).url).toBe(adresse);
    }
  });

  it('dessine la grille à côté des choix, sans lien de source', async () => {
    const vide = await monter(EtapeProfil, { profil: false });
    expect(vide.element.querySelector('.plan')?.classList).toContain('fantome');
    TestBed.resetTestingModule();
    const { element } = await monter(EtapeProfil);
    expect(texte(element.querySelector('#titre-apercu'))).toBe('2000-2001, Concentration d’exemple');
    expect(element.querySelector('.plan')?.getAttribute('aria-label')).toBe('Aperçu de la grille : 3 cours obligatoires, 1 à choisir');
    expect([...element.querySelectorAll('.tuile')].map(texte)).toEqual(['EXM1000', 'EXM2000', 'EXM3000', 'Section d’exemple']);
    expect(element.querySelector('app-source')).toBeNull();
  });

  it('ne propose plus les trois concentrations « orientation »', async () => {
    const [cohorte] = COHORTES;
    const retirees = ['orientations-thematiques', 'orientations-axes-de-specialite', 'orientations-de-specialite'];
    const avec = { ...cohorte, concentrations: [...cohorte.concentrations, ...retirees.map((id) => ({ id, nom: id }))] };
    const { element } = await monter(EtapeProfil, { fichiers: { ...FICHIERS_EXEMPLE, 'data/cohortes/EXA.json': [avec] } });
    expect([...element.querySelectorAll<HTMLInputElement>('input[name="concentration"]')].map((i) => i.value)).toEqual(['exemple']);
  });

  it('annule un changement de profil', async () => {
    const { element, attendre } = await monter(EtapeProfil);
    choisir(element.querySelector('#programme'), '');
    await attendre();
    const parcours = TestBed.inject(ParcoursService);
    expect(parcours.cleGrille()).toBeNull();
    TestBed.inject(MessagesService).annuler();
    expect(parcours.cleGrille()).toBe('EXA/A2000-H2001/exemple');
  });

  it('affiche « Non disponible » si la liste des programmes manque', async () => {
    const { ['data/programmes.json']: _, ...sans } = FICHIERS_EXEMPLE;
    const { element } = await monter(EtapeProfil, { fichiers: sans });
    expect(element.textContent).toContain('Programmes : Non disponible');
  });
});
