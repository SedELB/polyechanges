import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { abrege, CORRESPONDANCES, UNIVERSITES } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_LOURDS as lourds } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { EtapeAccueil } from '../etapes/accueil';
import { EtapeCorrespondance } from '../etapes/correspondance';
import { EtapeUniversite } from '../etapes/universite';
import { DossierService } from './dossier';
import { CLE_ETAPE, GuideService } from './guide';
import { ParcoursService } from './parcours';

const adresse = () => TestBed.inject(Router).url;
const message = () => TestBed.inject(MessagesService).courant()?.texte;
/** Deux cours à faire là-bas, dans une grille où un seul suffit pour les 12 crédits. */
const DEUX: Depart = {
  aFaireEnEchange: ['EXM1000', 'EXM2000'],
  universite: 'exemple-aa',
  fichiers: { ...lourds, 'data/correspondances/exemple-aa.json': abrege(CORRESPONDANCES) },
};

describe('le parcours guidé', () => {
  const guide = () => TestBed.inject(GuideService);
  const parcours = () => TestBed.inject(ParcoursService);
  const retenirPremier = (m: Awaited<ReturnType<typeof monter>>) => m.cliquer(m.element.querySelector<HTMLElement>('.col-detail > app-paire .actions button'));

  it('choisir une université en fait le prochain choix, et reste sur la page : « Suivant » mène à ses cours', async () => {
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: lourds, adresse: 'fiche=exemple-aa' });
    await m.cliquer(m.bouton('En faire mon 1er choix'));
    expect(adresse()).toBe('/?fiche=exemple-aa');
    expect(message()).toBe('Université d’exemple AA : 1er choix');
    expect(guide().rang('exemple-aa')).toBe('1er');
    expect(m.bouton('En faire mon')).toBeNull();
    expect(m.element.querySelector('app-suite a.principal')?.getAttribute('href')).toBe('#/correspondance');
    TestBed.inject(MessagesService).annuler();
    await m.attendre();
    expect(adresse()).toBe('/?fiche=exemple-aa');
    expect(guide().choix()).toEqual([]);
  });

  it('la question d’avant choix ne se pose que pour un nouveau choix : pas pour un choix déjà fait, ni sans place', async () => {
    const [aa, bb] = UNIVERSITES;
    const nommant = { ...bb, moveOn: { ...bb.moveOn, programmes: { noms: ['Génie civil'], source: aa.moveOn.places!.source } } };
    const fichiers = { ...lourds, 'data/universites.json': [aa, nommant] };
    await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers, universite: 'exemple-aa', ailleurs: { 'exemple-aa': {}, 'exemple-bb': {} } });
    expect(guide().arreter('exemple-bb')).toBe(false);
    TestBed.resetTestingModule();
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers, universite: 'u1', ailleurs: { u1: {}, u2: {}, u3: {} } });
    expect(guide().arreter('exemple-bb')).toBe(false);
    guide().retirer('u3');
    expect(guide().arreter('exemple-bb')).toBe(true);
    await m.attendre();
    expect(adresse()).toBe('/universite?fiche=exemple-bb');
    expect(guide().aConfirmer()).toBe('exemple-bb');
  });

  it('sans compte, garde plusieurs universités choisies de suite, trois au plus, et chacune s’annule', async () => {
    await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: lourds });
    guide().choisir('exemple-aa');
    const annuler = guide().choisir('exemple-bb');
    expect(guide().choix()).toEqual(['exemple-aa', 'exemple-bb']);
    expect(guide().apresCours()).toMatchObject({ libelle: 'Suivant : cours du 1er choix', universite: 'exemple-aa' });
    annuler();
    expect(guide().choix()).toEqual(['exemple-aa']);
    guide().choisir('exemple-bb');
    guide().choisir('exemple-cc');
    guide().choisir('exemple-dd');
    expect(guide().choix()).toEqual(['exemple-aa', 'exemple-bb', 'exemple-cc']);
    expect(guide().rang('exemple-dd')).toBeNull();
    // Une place se libère : l'université qu'on essaie la prend.
    guide().retirer('exemple-bb');
    expect(guide().choix()).toEqual(['exemple-aa', 'exemple-cc', 'exemple-dd']);
  });

  it('le 2e choix fait, la suite est ses cours, pas le bilan', async () => {
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: lourds, universite: 'exemple-aa', retenus: { EXM1000: 'h1' }, adresse: 'choix=2&fiche=exemple-bb' });
    await m.cliquer(m.bouton('En faire mon 2e choix'));
    expect(adresse()).toBe('/?fiche=exemple-bb');
    expect(message()).toBe('Université d’exemple BB : 2e choix');
    expect(m.element.querySelector('app-suite a.principal')?.getAttribute('href')).toBe('#/correspondance');
    expect(texte(m.element.querySelector('app-suite .principal'))).toBe('Suivant : cours du 2e choix');
    expect(parcours().universite()).toBe('exemple-bb');
  });

  it('retenir un cours ne change pas d’écran ; le bouton du bas dit où il mène, et y mène', async () => {
    const m = await monter(EtapeCorrespondance, DEUX);
    expect(texte(m.element.querySelector('app-suite'))).toContain('Retiens au moins 12 crédits de cours');
    await retenirPremier(m);
    expect(adresse()).toBe('/');
    expect(message()).toBe('H1 retenu pour EXM1000');
    expect(texte(m.element.querySelector('.col-detail h2'))).toContain('EXM1000');
    // Assez de crédits ici : la suite est le 2e choix, et l'autre cours reste proposé à côté.
    expect(texte(m.element.querySelector('app-suite .principal'))).toBe('Suivant : 2e choix');
    await m.cliquer(m.bouton('Choisir aussi EXM2000'));
    expect(adresse()).toBe('/?cours=EXM2000');
    await retenirPremier(m);
    expect(adresse()).toBe('/?cours=EXM2000');
    await m.cliquer(m.bouton('Suivant : 2e choix'));
    expect(adresse()).toBe('/universite?choix=2');
  });

  it('les cadenas ne clignotent pas pendant qu’une autre grille se lit', async () => {
    const m = await monter(EtapeCorrespondance, { ...DEUX, retenus: { EXM1000: 'h1' } });
    const etapes = () => [[...guide().fermees().keys()], [...guide().faites()]];
    const avant = etapes();
    parcours().choisirConcentration('autre');
    await m.attendre();
    expect(TestBed.inject(DossierService).grille()).toBeNull();
    expect(etapes()).toEqual(avant);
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

  it('sous 12 crédits, dit combien il en manque ici, et comment compléter', async () => {
    const m = await monter(EtapeCorrespondance, { aFaireEnEchange: ['EXM1000', 'EXM2000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' }, adresse: 'cours=EXM2000' });
    await retenirPremier(m);
    expect(guide().manqueDe('exemple-aa')).toBe(6);
    expect(adresse()).toBe('/?cours=EXM2000');
    expect(texte(m.element.querySelector('app-suite'))).toContain('6 crédits sur 12 : il en manque 6');
    expect(m.bouton('Compléter')).not.toBeNull();
  });

  it('un autre choix sous 12 crédits passe avant un nouveau choix', async () => {
    await monter(EtapeCorrespondance, { ...DEUX, retenus: { EXM1000: 'h1' }, ailleurs: { 'exemple-bb': { EXM9999: 'x' } } });
    expect(guide().apresCours()).toMatchObject({ libelle: 'Suivant : cours du 2e choix', vers: '/correspondance', universite: 'exemple-bb' });
    await guide().continuer();
    expect(parcours().universite()).toBe('exemple-bb');
  });

  it('revenu du dossier pour corriger, on y retourne directement, à la même pièce', async () => {
    await monter(EtapeCorrespondance, { ...DEUX, retenus: { EXM1000: 'h1' } });
    guide().noter('/dossier?piece=releve');
    guide().noter('/correspondance');
    expect(guide().apresCours()).toEqual({ libelle: 'Revenir au dossier', vers: '/dossier', params: { piece: 'releve' } });
    // Un détour plus loin en arrière ne change pas la destination.
    guide().noter('/grille');
    expect(guide().apresGrille()).toMatchObject({ libelle: 'Suivant : cours du 1er choix', params: { cours: 'EXM2000' } });
    guide().noter('/correspondance?cours=EXM2000');
    expect(guide().apresCours().vers).toBe('/dossier');
    guide().noter('/dossier');
    expect(guide().apresCours().libelle).toBe('Suivant : 2e choix');
  });

  it('en avançant normalement, la grille mène à l’université', async () => {
    await monter(EtapeCorrespondance, { ...DEUX, retenus: { EXM1000: 'h1' } });
    guide().noter('/profil');
    guide().noter('/grille');
    expect(guide().apresGrille()).toEqual({ libelle: 'Suivant : université', vers: '/universite', params: {} });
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
