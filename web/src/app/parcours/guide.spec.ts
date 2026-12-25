import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrege, CORRESPONDANCES } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_LOURDS as lourds } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { EtapeAccueil } from '../etapes/accueil';
import { EtapeCorrespondance } from '../etapes/correspondance';
import { EtapeUniversite } from '../etapes/universite';
import { MouvementService } from '../mouvement/mouvement';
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
    expect(texte(m.element.querySelector('app-suite'))).toContain('Retiens au moins 12 crédits de cours');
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

  it('sous 12 crédits, retenir le dernier cours ne fait pas avancer : il manque des crédits ici', async () => {
    const m = await monter(EtapeCorrespondance, { aFaireEnEchange: ['EXM1000', 'EXM2000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' }, adresse: 'cours=EXM2000' });
    await retenirPremier(m);
    expect(guide().manqueDe('exemple-aa')).toBe(6);
    expect(adresse()).toBe('/');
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

/** Entre un choix et l'écran suivant, un instant laisse voir le choix. Ce que la personne fait pendant ce temps passe avant. */
describe('pendant l’instant qui laisse voir un choix', () => {
  type Ecran = Awaited<ReturnType<typeof monter>>;
  const parcours = () => TestBed.inject(ParcoursService);
  const aller = async (m: Ecran, url: string) => {
    await TestBed.inject(Router).navigateByUrl(url);
    await m.attendre();
  };
  const premier = (m: Ecran) => m.element.querySelector<HTMLElement>('.col-detail > app-paire .actions button');

  /** Arrête le temps au choix ; `finir` le laisse passer. */
  function arreterLeTemps(): (m: Ecran) => Promise<void> {
    const attentes: (() => void)[] = [];
    vi.spyOn(TestBed.inject(MouvementService), 'laisserVoir').mockImplementation(() => new Promise((fini) => attentes.push(fini)));
    return async (m) => {
      expect(attentes.length).toBeGreaterThan(0);
      for (const fini of attentes.splice(0)) fini();
      await m.attendre();
    };
  }

  // jsdom ne dit pas ce qui est visible : le globe l'est.
  const visible = HTMLElement.prototype.checkVisibility;
  afterEach(() => {
    HTMLElement.prototype.checkVisibility = visible;
    document.querySelectorAll('dialog.essai').forEach((d) => d.remove());
  });

  async function choisir() {
    HTMLElement.prototype.checkVisibility = () => true;
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: lourds, adresse: 'fiche=exemple-aa' });
    const finir = arreterLeTemps();
    await m.cliquer(m.bouton('Choisir cette université'));
    expect(adresse()).toBe('/?fiche=exemple-aa');
    return { m, finir };
  }

  async function retenir(depart: Depart = DEUX) {
    const m = await monter(EtapeCorrespondance, depart);
    const finir = arreterLeTemps();
    await m.cliquer(premier(m));
    return { m, finir };
  }

  it('sans autre geste, l’université choisie ouvre ses cours', async () => {
    const { m, finir } = await choisir();
    await finir(m);
    expect(adresse()).toBe('/correspondance');
    expect(message()).toBe('Université d’exemple AA : 1er choix');
  });

  it('partir ailleurs après avoir choisi une université : on y reste, le choix est gardé et peut s’annuler', async () => {
    const { m, finir } = await choisir();
    await aller(m, '/grille');
    await finir(m);
    expect(adresse()).toBe('/grille');
    expect(parcours().universite()).toBe('exemple-aa');
    expect(message()).toBe('Université d’exemple AA : 1er choix');
  });

  it('retirer l’université aussitôt : on reste, et le message ne dit pas le contraire', async () => {
    const { m, finir } = await choisir();
    await m.cliquer(m.bouton('Retirer de mes choix'));
    await finir(m);
    expect(adresse()).toBe('/?fiche=exemple-aa');
    expect(parcours().universite()).toBeNull();
    expect(message()).toBe('Université d’exemple AA retirée');
  });

  it('ouvrir une autre fiche aussitôt : elle reste ouverte', async () => {
    const { m, finir } = await choisir();
    await aller(m, '/?fiche=exemple-bb');
    await finir(m);
    expect(adresse()).toBe('/?fiche=exemple-bb');
    expect(parcours().universite()).toBe('exemple-aa');
  });

  it('changer autre chose ailleurs : le choix ne se dit plus, car « Annuler » effacerait aussi ce changement', async () => {
    const { m, finir } = await choisir();
    await aller(m, '/grille');
    parcours().majChoix({ ...parcours().choix(), dejaCompletes: ['EXM3000'] });
    await finir(m);
    expect(adresse()).toBe('/grille');
    expect(message()).toBeUndefined();
    expect(parcours().choix().dejaCompletes).toEqual(['EXM3000']);
  });

  it('ouvrir une fenêtre aussitôt : l’écran ne change pas dessous', async () => {
    const { m, finir } = await choisir();
    document.body.insertAdjacentHTML('beforeend', '<dialog class="essai" open></dialog>');
    await finir(m);
    expect(adresse()).toBe('/?fiche=exemple-aa');
    expect(message()).toBe('Université d’exemple AA : 1er choix');
  });

  it('partir ailleurs après avoir retenu un cours : l’adresse de l’autre écran ne change pas', async () => {
    const { m, finir } = await retenir();
    await aller(m, '/grille');
    await finir(m);
    expect(adresse()).toBe('/grille');
    expect(parcours().retenus()).toEqual({ EXM1000: 'h1' });
    expect(message()).toBe('H1 retenu pour EXM1000');
  });

  it('partir ailleurs après le dernier cours : le 2e choix ne s’ouvre pas', async () => {
    const { m, finir } = await retenir({ ...DEUX, aFaireEnEchange: ['EXM1000'] });
    await aller(m, '/grille');
    await finir(m);
    expect(adresse()).toBe('/grille');
    expect(message()).toBe('H1 retenu pour EXM1000');
  });

  it('ne plus retenir le cours aussitôt : on reste, et le message ne dit pas le contraire', async () => {
    const { m, finir } = await retenir();
    await m.cliquer(premier(m));
    await finir(m);
    expect(adresse()).toBe('/');
    expect(parcours().retenus()).toEqual({});
    expect(message()).toBe('H1 n’est plus retenu');
  });
});
