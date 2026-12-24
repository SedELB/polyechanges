import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { monter, texte } from '../../testing/monter';
import { coder } from '../demande/partage';
import { ParcoursService } from '../parcours/parcours';
import { EtapePartage } from './partage';

const LIEN = coder({
  profil: { programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' },
  aFaireEnEchange: ['EXM1000', 'EXM2000'],
  auChoix: {},
  orientation: null,
  universite: 'exemple-aa',
  retenus: { EXM1000: 'H1' },
});

describe('EtapePartage', () => {
  it('montre le plan reçu, et ne change rien avant un clic', async () => {
    const { element, cliquer, bouton } = await monter(EtapePartage, { profil: false, adresse: `plan=${LIEN}` });
    expect(texte(element)).toContain('Université d’exemple AA');
    expect([...element.querySelectorAll('li')].map(texte)).toEqual(['EXM1000 par H1', 'EXM2000 pas encore choisi']);
    expect(texte(element)).not.toContain('Garder le mien');
    const p = TestBed.inject(ParcoursService);
    expect(p.universite()).toBeNull();
    await cliquer(bouton('Ouvrir ce plan'));
    expect(p.universite()).toBe('exemple-aa');
    expect(p.retenus()).toEqual({ EXM1000: 'H1' });
  });

  it('prévient quand le plan prend la place du mien', async () => {
    const { element } = await monter(EtapePartage, { adresse: `plan=${LIEN}`, aFaireEnEchange: ['EXM3000'], universite: 'exemple-bb' });
    expect(texte(element)).toContain('Il prendra la place de tes cours en échange et de ton université.');
    expect(texte(element)).toContain('Garder le mien');
  });

  it('dit quoi faire d’un lien coupé', async () => {
    const { element } = await monter(EtapePartage, { adresse: `plan=${LIEN.slice(0, 40)}` });
    expect(texte(element.querySelector('h1'))).toBe('Ce lien est incomplet');
    expect(element.querySelector('app-suite')).toBeNull();
  });
});
