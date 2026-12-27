import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { GRILLE_LOURDE } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { DossiersService } from '../demande/dossiers';
import { FichiersService } from '../demande/fichiers';
import { TelechargementService } from '../demande/telechargement';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { EtapeAccueil } from './accueil';

/** Un dossier déjà rempli ; `pret` dit si toutes ses pièces sont bonnes. */
function finir(pret = true) {
  const fini = signal(pret);
  const prets = [{ id: 'exemple-aa', nom: 'Université d’exemple AA', choix: '1er choix' }];
  Object.assign(TestBed.inject(DossiersService), { fini, tous: signal(prets), depot: signal({ libelle: 'du 4 au 18 janvier 2027' }) });
  const joint = (nom: string) => ({ nom, taille: 1, contenu: new Blob(['x']), lu: null, confirme: null });
  TestBed.inject(FichiersService).remplacer({ 'contrat/exemple-aa': joint('signe.pdf'), 'contrat/exemple-aa/2': joint('compte.pdf'), cv: joint('cv.pdf') });
  return fini;
}

describe('EtapeAccueil', () => {
  it('à la première visite, offre seulement « Commencer »', async () => {
    const { element } = await monter(EtapeAccueil, { profil: false });
    const actions = element.querySelector('.presentation .actions');
    expect(texte(actions)).toBe('Commencer');
    expect(actions?.querySelector('a')?.getAttribute('href')).toContain('/profil');
    expect(element.querySelectorAll('.plan li')).toHaveLength(6);
    // Les étapes s'expliquent ici ; seul le bouton y mène.
    expect(element.querySelector('.plan a')).toBeNull();
  });

  it('dit ce qui est couvert d’après les données, et que Poly décide', async () => {
    const { element } = await monter(EtapeAccueil, { profil: false });
    expect(texte(element.querySelector('.etendue'))).toBe('2 universités dans 2 pays, dont 1 aux cours déjà comparés.');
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
    expect([...element.querySelectorAll('.plan li.fait h3')].map(texte)).toEqual(['Profil', 'Grille']);
  });

  it('dit que c’est fini quand tous les dossiers sont prêts, avec le ZIP et la date du dépôt', async () => {
    const { element, attendre, cliquer, bouton } = await monter(EtapeAccueil, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' } });
    expect(texte(element.querySelector('h1'))).toBe('Trouve quels cours faire en échange');
    const pret = finir(false);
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

  it('sans compte, une nouvelle demande garde le profil et les pièces communes, et s’annule', async () => {
    const m = await monter(EtapeAccueil, { dejaCompletes: ['EXM2000'], aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' } });
    const [parcours, fichiers, guide, routeur] = [TestBed.inject(ParcoursService), TestBed.inject(FichiersService), TestBed.inject(GuideService), TestBed.inject(Router)];
    parcours.majDemande({ nom: 'Tremblay' });
    guide.noter('/dossier?piece=photo');
    const fini = finir();
    await vi.waitFor(async () => {
      await m.attendre();
      expect(m.bouton('Nouvelle demande')).not.toBeNull();
    });
    const dialogue = m.element.querySelector('dialog') as HTMLDialogElement;
    dialogue.showModal = () => undefined;
    await m.cliquer(m.bouton('Nouvelle demande'));
    expect(texte(dialogue)).toContain('Tes universités, leurs cours et leurs contrats seront effacés de ce navigateur. Télécharge ton ZIP avant.');
    expect(dialogue.querySelector('input')?.checked).toBe(true);
    fini.set(false);
    await m.cliquer(dialogue.querySelector<HTMLElement>('.danger'));
    expect(routeur.url).toBe('/grille?mode=echange');
    expect(parcours.choix()).toMatchObject({ dejaCompletes: ['EXM2000'], aFaireEnEchange: [] });
    expect([parcours.cleGrille(), parcours.universitesRetenues(), parcours.demande().nom]).toEqual([CLE_EXEMPLE, [], 'Tremblay']);
    // Le contrat d'une demande gardée dans un compte ne bouge pas.
    expect(Object.keys(fichiers.tous())).toEqual(['contrat/exemple-aa/2', 'cv']);
    // Rien ne renvoie au dossier d'avant.
    guide.noter('/grille');
    expect(guide.retour()).toBeNull();
    TestBed.inject(MessagesService).annuler();
    await m.attendre();
    expect(parcours.retenus()).toEqual({ EXM1000: 'h1' });
    expect(Object.keys(fichiers.tous())).toEqual(['contrat/exemple-aa', 'contrat/exemple-aa/2', 'cv']);
    expect(routeur.url).toBe('/');
  });

  it('sans garder le profil, une nouvelle demande efface tout', async () => {
    const m = await monter(EtapeAccueil, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' } });
    finir();
    await vi.waitFor(async () => {
      await m.attendre();
      expect(m.bouton('Nouvelle demande')).not.toBeNull();
    });
    const dialogue = m.element.querySelector('dialog') as HTMLDialogElement;
    dialogue.showModal = () => undefined;
    await m.cliquer(m.bouton('Nouvelle demande'));
    await m.cliquer(dialogue.querySelector('input'));
    expect(texte(dialogue.querySelector('.danger'))).toBe('Tout effacer');
    await m.cliquer(dialogue.querySelector<HTMLElement>('.danger'));
    expect(TestBed.inject(ParcoursService).cleGrille()).toBeNull();
    expect(TestBed.inject(FichiersService).tous()).toEqual({});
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
