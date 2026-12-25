import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { texte } from '../../testing/monter';
import { VISITES } from './arrets';
import { CLE_VISITES, Visite } from './visite';

describe('Visite', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
    // jsdom n'ouvre pas les fenêtres.
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = function () {
      this.dispatchEvent(new Event('close'));
    };
  });

  async function monter(chemin: string) {
    const f = TestBed.createComponent(Visite);
    f.componentRef.setInput('chemin', chemin);
    await f.whenStable();
    const e = f.nativeElement as HTMLElement;
    const cliquer = async (s: string) => {
      e.querySelector<HTMLElement>(s)?.click();
      await f.whenStable();
    };
    return { e, cliquer, phrase: () => texte(e.querySelector('dialog p')) };
  }

  it('n’a pas de bouton là où il n’y a rien à montrer', async () => {
    expect((await monter('/profil')).e.querySelector('.declencheur')).toBeNull();
  });

  it('passe d’un arrêt à l’autre, saute ce qui n’est pas à l’écran, et finit', async () => {
    document.body.insertAdjacentHTML('beforeend', '<div class="arrets"></div><div class="modes"></div><div class="vers-charge"></div>');
    const { e, cliquer, phrase } = await monter('/grille');
    await cliquer('.declencheur');
    expect(e.querySelectorAll('dialog li')).toHaveLength(2);
    expect(phrase()).toBe(VISITES['/grille'][0].texte);
    await cliquer('dialog .principal');
    expect(phrase()).toBe(VISITES['/grille'][3].texte);
    expect(texte(e.querySelector('dialog .principal'))).toBe('Terminer');
    await cliquer('[aria-label="Arrêt précédent"]');
    expect(phrase()).toBe(VISITES['/grille'][0].texte);
    await cliquer('dialog .principal');
    await cliquer('dialog .principal');
    expect(e.querySelector('dialog .panneau')).toBeNull();
  });

  it('n’appelle plus une fois faite, même au prochain passage', async () => {
    document.body.insertAdjacentHTML('beforeend', '<div class="arrets"></div>');
    const { e, cliquer } = await monter('/dossier');
    expect(e.querySelector('.neuf')).not.toBeNull();
    await cliquer('.declencheur');
    expect(e.querySelector('.neuf')).toBeNull();
    expect(JSON.parse(localStorage.getItem(CLE_VISITES)!)).toEqual(['/dossier']);
    expect((await monter('/dossier')).e.querySelector('.neuf')).toBeNull();
  });
});
