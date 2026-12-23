import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GRILLE_LOURDE } from '../../testing/donnees-exemple';
import { monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { ParcoursService } from '../parcours/parcours';
import { EtapeAccueil } from './accueil';

describe('EtapeAccueil', () => {
  it('à la première visite, offre seulement « Commencer »', async () => {
    const { element } = await monter(EtapeAccueil, { profil: false });
    const actions = element.querySelector('.presentation .actions');
    expect(texte(actions)).toBe('Commencer');
    expect(actions?.querySelector('a')?.getAttribute('href')).toContain('/profil');
    expect(element.querySelectorAll('.plan li')).toHaveLength(5);
  });

  it('dit ce qui est couvert d’après les données, et que Poly décide', async () => {
    const { element } = await monter(EtapeAccueil, { profil: false });
    const limites = texte(element.querySelector('.limites'));
    expect(limites).toContain('Programme d’exemple A. 2 universités partenaires dans 2 pays, dont 1 avec des cours comparés à ceux de Poly.');
    expect(limites).toContain('Les équivalences seront traitées par le registrariat');
  });

  it('ne télécharge pas les fiches des universités', async () => {
    const lus: string[] = [];
    const fichiers = new Proxy(FICHIERS_EXEMPLE, {
      has: (cible, cle) => {
        lus.push(String(cle));
        return cle in cible;
      },
    });
    await monter(EtapeAccueil, { fichiers });
    expect(lus).toContain('data/apercu.json');
    expect(lus).not.toContain('data/universites.json');
    expect(lus).not.toContain('data/couverture.json');
  });

  it('reprend à la première étape qui reste', async () => {
    // Moins de 12 crédits à faire en échange : la grille n'est pas finie.
    const peu = await monter(EtapeAccueil, { aFaireEnEchange: ['EXM1000'] });
    expect(peu.element.querySelector('.presentation a')?.getAttribute('href')).toContain('/grille');
    TestBed.resetTestingModule();
    const { element } = await monter(EtapeAccueil, { aFaireEnEchange: ['EXM1000'], fichiers: { ...FICHIERS_EXEMPLE, 'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_LOURDE } });
    const lien = element.querySelector('.presentation a');
    expect(texte(lien)).toBe('Reprendre');
    expect(lien?.getAttribute('href')).toContain('/universite');
    expect([...element.querySelectorAll('.plan li.fait a')].map(texte)).toEqual(['Profil', 'Grille']);
  });

  it('ne recommence qu’après confirmation, et « Annuler » remet tout', async () => {
    const { element, cliquer, bouton } = await monter(EtapeAccueil, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa' });
    const dialogue = element.querySelector('dialog') as HTMLDialogElement;
    // jsdom n'ouvre pas les dialogues : on note seulement la demande.
    let ouvert = false;
    dialogue.showModal = () => {
      ouvert = true;
    };
    const parcours = TestBed.inject(ParcoursService);
    await cliquer(bouton('Recommencer'));
    expect(ouvert).toBe(true);
    expect(parcours.universite()).toBe('exemple-aa');
    await cliquer(dialogue.querySelector<HTMLElement>('.danger'));
    expect(parcours.cleGrille()).toBeNull();
    expect(parcours.universite()).toBeNull();
    TestBed.inject(MessagesService).annuler();
    expect(parcours.choix().aFaireEnEchange).toEqual(['EXM1000']);
    expect(parcours.universite()).toBe('exemple-aa');
  });
});
