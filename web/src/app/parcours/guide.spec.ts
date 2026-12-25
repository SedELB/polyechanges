import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { abrege, CORRESPONDANCES, GRILLE_LOURDE } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { EtapeAccueil } from '../etapes/accueil';
import { EtapeCorrespondance } from '../etapes/correspondance';
import { EtapeUniversite } from '../etapes/universite';
import { CLE_ETAPE, GuideService } from './guide';
import { ParcoursService } from './parcours';

const adresse = () => TestBed.inject(Router).url;
const message = () => TestBed.inject(MessagesService).courant()?.texte;
/** Une grille où un seul cours suffit pour les 12 crédits. */
const lourds = { ...FICHIERS_EXEMPLE, 'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_LOURDE };
/** La même, avec deux cours à faire là-bas. */
const DEUX: Depart = {
  aFaireEnEchange: ['EXM1000', 'EXM2000'],
  universite: 'exemple-aa',
  fichiers: { ...lourds, 'data/correspondances/exemple-aa.json': abrege(CORRESPONDANCES) },
};

describe('le parcours guidé', () => {
  const guide = () => TestBed.inject(GuideService);
  const parcours = () => TestBed.inject(ParcoursService);
  const retenirPremier = (m: Awaited<ReturnType<typeof monter>>) => m.cliquer(m.element.querySelector<HTMLElement>('.col-detail > app-paire .actions button'));

  it('choisir une université en fait le prochain choix et ouvre ses cours', async () => {
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: lourds, adresse: 'fiche=exemple-aa' });
    await m.cliquer(m.bouton('Choisir cette université'));
    expect(adresse()).toBe('/correspondance');
    expect(message()).toBe('Université d’exemple AA : 1er choix');
    expect(guide().rang('exemple-aa')).toBe('1er');
    TestBed.inject(MessagesService).annuler();
    await m.attendre();
    expect(adresse()).toBe('/universite?fiche=exemple-aa');
    expect(guide().choix()).toEqual([]);
  });

  it('un cours retenu mène au suivant ; après le dernier du 1er choix, au 2e choix', async () => {
    const m = await monter(EtapeCorrespondance, DEUX);
    expect(texte(m.element.querySelector('app-suite'))).toContain('Retiens au moins un cours');
    await retenirPremier(m);
    expect(adresse()).toBe('/correspondance?cours=EXM2000'.replace('/correspondance', '/'));
    expect(texte(m.element.querySelector('.col-detail h2'))).toContain('EXM2000');
    await retenirPremier(m);
    expect(adresse()).toBe('/universite?choix=2');
    expect(message()).toBe('Université d’exemple AA : tes cours sont choisis');
    TestBed.inject(MessagesService).annuler();
    await m.attendre();
    expect(adresse()).toBe('/correspondance?cours=EXM2000');
    expect(Object.keys(parcours().retenus())).toEqual(['EXM1000']);
  });

  it('changer un cours déjà retenu ne fait pas avancer', async () => {
    const m = await monter(EtapeCorrespondance, { ...DEUX, retenus: { EXM1000: 'h2', EXM2000: 'h1' }, adresse: 'cours=EXM1000' });
    await retenirPremier(m);
    expect(parcours().retenus()['EXM1000']).toBe('h1');
    expect(adresse()).toBe('/?cours=EXM1000');
  });

  it('au 2e choix, dit lequel on cherche, garde la fiche du premier fermée, et laisse passer au bilan', async () => {
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: lourds, universite: 'exemple-aa', retenus: { EXM1000: 'h1' }, adresse: 'choix=2' });
    expect(texte(m.element.querySelector('h1'))).toBe('Choisis ton 2e choix');
    expect(m.element.querySelector('.fiche')).toBeNull();
    expect(m.element.querySelector('app-suite a.principal')?.getAttribute('href')).toBe('#/bilan');
    expect(m.element.querySelector('app-suite .retour')?.getAttribute('href')).toBe('#/correspondance');
  });

  it('après trois choix, mène au bilan ; un choix sans cours passe avant', async () => {
    const trois = { 'exemple-bb': { EXM1000: 'x' }, 'exemple-cc': { EXM1000: 'y' } };
    await monter(EtapeCorrespondance, { ...DEUX, retenus: { EXM1000: 'h1' }, ailleurs: trois });
    expect(guide().choix()).toHaveLength(3);
    expect(guide().place()).toBe(false);
    expect(guide().apresCours()).toMatchObject({ libelle: 'Suivant : bilan', vers: '/bilan' });
    // Une quatrième université s'essaie sans prendre la place d'un choix.
    guide().choisir('exemple-dd');
    expect(guide().rang('exemple-dd')).toBeNull();
    expect(parcours().universite()).toBe('exemple-dd');
  });

  it('retirer un choix ouvre le premier qui reste, et s’annule', async () => {
    await monter(EtapeUniversite, { ...DEUX, retenus: { EXM1000: 'h1' }, ailleurs: { 'exemple-bb': { EXM1000: 'x' } } });
    const annuler = guide().retirer('exemple-aa');
    expect(guide().choix()).toEqual(['exemple-bb']);
    expect(parcours().universite()).toBe('exemple-bb');
    annuler();
    expect(guide().choix()).toEqual(['exemple-aa', 'exemple-bb']);
    expect(parcours().universite()).toBe('exemple-aa');
  });

  it('« Enregistrer et quitter » ramène à l’accueil, d’où « Reprendre » rouvre la même page', async () => {
    const m = await monter(EtapeCorrespondance, DEUX);
    guide().noter('/correspondance?cours=EXM2000');
    guide().noter('/equivalences');
    await m.cliquer(m.bouton('Enregistrer et quitter'));
    expect(adresse()).toBe('/');
    expect(message()).toContain('Enregistré dans ce navigateur');
    expect(localStorage.getItem(CLE_ETAPE)).toBe('/correspondance?cours=EXM2000');

    TestBed.resetTestingModule();
    const garde = localStorage.getItem(CLE_ETAPE)!;
    const accueil = await monter(EtapeAccueil, { ...DEUX, etape: garde });
    const lien = accueil.element.querySelector('.presentation a');
    expect(texte(lien)).toBe('Reprendre');
    expect(lien?.getAttribute('href')).toBe('#/correspondance?cours=EXM2000');
    expect(texte(accueil.element.querySelector('.presentation'))).toContain('Tu en es à l’étape');
  });

  it('ignore une dernière étape inconnue', async () => {
    await monter(EtapeAccueil, { etape: 'https://exemple.org/profil' });
    expect(guide().reprise()).toBeNull();
    expect(localStorage.getItem(`polyechanges.choix`)).toContain(CLE_EXEMPLE);
  });
});
