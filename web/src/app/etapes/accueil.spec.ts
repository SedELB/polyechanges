import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { GRILLE_LOURDE } from '../../testing/donnees-exemple';
import { monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { DossiersService } from '../demande/dossiers';
import { FichiersService } from '../demande/fichiers';
import { TelechargementService } from '../demande/telechargement';
import { ParcoursService } from '../parcours/parcours';
import { EtapeAccueil } from './accueil';

describe('EtapeAccueil', () => {
  it('à la première visite, offre seulement « Commencer »', async () => {
    const { element } = await monter(EtapeAccueil, { profil: false });
    const actions = element.querySelector('.presentation .actions');
    expect(texte(actions)).toBe('Commencer');
    expect(actions?.querySelector('a')?.getAttribute('href')).toContain('/profil');
    expect(element.querySelectorAll('.plan li')).toHaveLength(6);
  });

  it('dit ce qui est couvert d’après les données, et que Poly décide', async () => {
    const { element } = await monter(EtapeAccueil, { profil: false });
    const limites = texte(element.querySelector('.limites'));
    expect(limites).toContain('2 universités dans 2 pays, dont 1 aux cours déjà comparés.');
    expect(limites).toContain('Poly a le dernier mot');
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

  it('dit que c’est fini quand tous les dossiers sont prêts, avec le ZIP et la date du dépôt', async () => {
    const { element, attendre, cliquer, bouton } = await monter(EtapeAccueil, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' } });
    expect(texte(element.querySelector('h1'))).toBe('Trouve quels cours faire en échange');
    const dossiers = TestBed.inject(DossiersService);
    const pret = signal(false);
    const prets = [{ id: 'exemple-aa', nom: 'Université d’exemple AA', choix: '1er choix' }];
    Object.assign(dossiers, { fini: pret, tous: signal(prets), depot: signal({ libelle: 'du 4 au 18 janvier 2027' }) });
    TestBed.inject(FichiersService).remplacer({ 'contrat/exemple-aa': { nom: 'signe.pdf', taille: 1, contenu: new Blob(['x']), lu: null, confirme: null } });
    // Un contrat ajouté ne suffit pas : il reste des pièces.
    await attendre();
    expect(texte(element.querySelector('h1'))).toBe('Trouve quels cours faire en échange');
    pret.set(true);
    await vi.waitFor(async () => {
      await attendre();
      expect(texte(element.querySelector('h1'))).toBe('C’est fini, ton dossier est prêt');
    });
    expect([...element.querySelectorAll('.vertical li')].map(texte)).toEqual(['Université d’exemple AA 1er choix, dossier complet', 'Dépôt sur MoveON du 4 au 18 janvier 2027']);
    expect(element.querySelectorAll('.plan:not(.vertical) li.fait')).toHaveLength(6);
    expect(bouton('Reprendre')).toBeNull();
    expect(bouton('Comment le déposer')?.getAttribute('href')).toContain('/dossier?piece=apres');
    const tout = vi.spyOn(TestBed.inject(TelechargementService), 'tout').mockResolvedValue(true);
    await cliquer(bouton('Télécharger mon dossier'));
    await vi.waitFor(() => expect(tout).toHaveBeenCalled());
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
