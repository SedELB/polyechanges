import { signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNIVERSITES } from '../../testing/donnees-exemple';
import { FausseBase } from '../../testing/fausse-base';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { DossiersService } from '../demande/dossiers';
import { EtapeAccueil } from '../etapes/accueil';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { OUVRIR_BASE } from './base';
import { CompteService } from './compte';
import { Connexion } from './connexion';
import { Demandes } from './demandes';
import { type DemandeGardee, demandeVersBase, nouvelleDemande } from './modele';
import { Moi } from './moi';
import { manqueMotDePasse } from './mot-de-passe';

let base: FausseBase;
const champ = (e: HTMLElement, id: string, valeur: string) => {
  const c = e.querySelector<HTMLInputElement>(`#${id}`)!;
  c.value = valeur;
  c.dispatchEvent(new Event('input'));
  c.dispatchEvent(new Event('blur'));
};

beforeEach(() => {
  // jsdom n'ouvre pas les fenêtres.
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  base = new FausseBase();
  TestBed.configureTestingModule({ providers: [{ provide: OUVRIR_BASE, useValue: async () => base }] });
});
afterEach(() => vi.useRealTimers());

describe('Connexion', () => {
  it('explique ce qui manque au formulaire, et n’appelle personne avant', async () => {
    const { element, cliquer, bouton } = await monter(Connexion, { profil: false });
    const envoyer = () => element.querySelector<HTMLElement>('form button');
    await cliquer(envoyer());
    expect([...element.querySelectorAll('.erreur')].map(texte)).toEqual(['Écris ton courriel au complet, comme prenom.nom@polymtl.ca.', 'Écris ton mot de passe.']);
    await cliquer(bouton('Créer un compte'));
    champ(element, 'x-courriel', 'camille@exemple.ca');
    champ(element, 'x-mot', 'court');
    await cliquer(envoyer());
    expect(texte(element.querySelector('#x-e-mot'))).toBe('Il manque 5 caractères (10 au moins), une majuscule, un chiffre et un symbole (comme ! ? # ou -).');
    expect(base.appels).toEqual([]);
  });

  it('annonce la règle de mot de passe du projet Firebase, et compte les mêmes symboles que lui', async () => {
    const { element, cliquer, bouton } = await monter(Connexion, { profil: false });
    await cliquer(bouton('Créer un compte'));
    expect(texte(element.querySelector('#x-a-mot'))).toBe('Au moins 10 caractères, avec une majuscule, une minuscule, un chiffre et un symbole (comme ! ? # ou -).');
    expect(['Montreal-1', 'montreal-1', 'MONTREAL-1', 'Montreal--', 'Montreal+1', 'Montrea-1'].map(manqueMotDePasse)).toEqual([
      null,
      'Il manque une majuscule.',
      'Il manque une minuscule.',
      'Il manque un chiffre.',
      'Il manque un symbole (comme ! ? # ou -).',
      'Il manque 1 caractère (10 au moins).',
    ]);
    expect([...'^$*.[]{}()?"!@#%&/\\,><\':;|_~`-'].filter((s) => manqueMotDePasse(`Montreal1${s}`))).toEqual([]);
  });

  it('n’impose pas la règle à un compte qui existe déjà', async () => {
    const { element, cliquer } = await monter(Connexion, { profil: false });
    champ(element, 'x-courriel', 'camille@exemple.ca');
    champ(element, 'x-mot', 'court');
    await cliquer(element.querySelector<HTMLElement>('form button'));
    expect(element.querySelector('#x-e-mot')).toBeNull();
    expect(base.appels).toEqual(['connecter']);
  });

  it('crée un compte, puis attend la confirmation du courriel', async () => {
    const { element, cliquer, bouton } = await monter(Connexion, { profil: false });
    await cliquer(bouton('Créer un compte'));
    champ(element, 'x-courriel', ' camille@exemple.ca ');
    champ(element, 'x-mot', 'Une-phrase-assez-longue-1');
    await cliquer(element.querySelector<HTMLElement>('form button'));
    expect(base.appels).toEqual(['creer']);
    expect(texte(element.querySelector('h1'))).toBe('Confirme ton courriel');
    expect(texte(element.querySelector('.entree'))).toContain('camille@exemple.ca');
    await cliquer(bouton('C’est confirmé'));
    expect(texte(element.querySelector('[role=alert]'))).toContain('pas encore confirmé');
    await cliquer(bouton('Renvoyer le courriel'));
    expect(base.appels.at(-1)).toBe('renvoyer');
    await cliquer(bouton('Changer de compte'));
    expect(texte(element.querySelector('h1'))).toBe('Créer un compte');
  });

  it('garde ce qui est écrit après une erreur, et se tait si Google est refermé', async () => {
    const { element, cliquer, bouton } = await monter(Connexion, { profil: false });
    champ(element, 'x-courriel', 'camille@exemple.ca');
    champ(element, 'x-mot', 'pas-le-bon');
    base.erreur = 'auth/invalid-credential';
    await cliquer(element.querySelector<HTMLElement>('form button'));
    expect(texte(element.querySelector('[role=alert]'))).toBe('Courriel ou mot de passe incorrect.');
    expect(element.querySelector<HTMLInputElement>('#x-courriel')!.value).toBe('camille@exemple.ca');
    base.erreur = 'auth/popup-closed-by-user';
    await cliquer(bouton('Continuer avec Google'));
    expect(texte(element.querySelector('[role=alert]'))).toBe('');
  });

  it('envoie un lien pour un mot de passe oublié, sans dire si le compte existe', async () => {
    const { element, cliquer, bouton } = await monter(Connexion, { profil: false });
    await cliquer(bouton('Mot de passe oublié'));
    expect(element.querySelector('#x-mot')).toBeNull();
    champ(element, 'x-courriel', 'camille@exemple.ca');
    await cliquer(bouton('Envoyer le lien'));
    expect(base.appels).toEqual(['oublier camille@exemple.ca']);
    expect(texte(element.querySelector('[role=status]'))).toContain('Si ce courriel a un compte');
  });

  it('demande quoi faire d’un plan quand le compte a déjà des demandes', async () => {
    base.demandes.set('camille', { 1: demandeVersBase(nouvelleDemande([], 1)) });
    const { element, cliquer, bouton } = await monter(Connexion, { aFaireEnEchange: ['EXA1000', 'EXA2000'] });
    await cliquer(bouton('Continuer avec Google'));
    expect(texte(element.querySelector('h1'))).toBe('Que faire du plan de ce navigateur ?');
    expect(texte(element.querySelector('.entree'))).toContain('de 2 cours en échange.');
    await cliquer(bouton('En faire une nouvelle demande'));
    expect(TestBed.inject(CompteService).ouverte()).toBe('2');
  });
});

describe('Demandes et départ', () => {
  const demande = (d: Partial<DemandeGardee>): DemandeGardee => ({ ...nouvelleDemande([], 1), ...d });
  async function ouvrir(d: Partial<DemandeGardee>, depart: Depart = { profil: false }, ecran: Type<unknown> = Demandes) {
    base = new FausseBase({});
    base.demandes.set('camille', { 1: demandeVersBase(demande(d)) });
    base.comptes.set('camille', { nom: 'Tremblay', programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple', faits: '{}', modifieLe: 1 });
    const m = await monter(ecran, depart);
    await TestBed.inject(CompteService).ouvrir();
    await m.attendre();
    const dire = () => texte(m.element.querySelector('.a-faire'));
    const noms = () => [...m.element.querySelectorAll('.quoi a')].map(texte);
    return { ...m, dire, noms, compte: TestBed.inject(CompteService), annuler: async () => { TestBed.inject(MessagesService).annuler(); await m.attendre(); } };
  }
  const retenus = { [`${CLE_EXEMPLE}/a`]: { EXA1000: 'H1' }, [`${CLE_EXEMPLE}/z`]: { EXA1000: 'H1' } };
  const plan = { choix: { [CLE_EXEMPLE]: { dejaCompletes: [], aFaireEnEchange: ['EXA1000'] } }, universite: 'a', retenus, natures: {}, credits: {} };

  it('mène d’abord à la première université', async () => {
    const { dire, element } = await ouvrir({});
    expect(dire()).toContain('Choisis une première université.');
    expect(dire()).not.toContain('Je l’ai déposée');
    expect([...element.querySelectorAll('.libre')].map(texte)).toEqual(['1 Ajouter un 1er choix', '2 Ajouter un 2e choix', '3 Ajouter un 3e choix']);
  });

  it('change l’ordre des choix, en retire un, et annule', async () => {
    const { noms, bouton, element, cliquer, annuler, compte } = await ouvrir({ choix: ['a', 'b', 'c'], plan });
    const aria = (l: string) => element.querySelector<HTMLElement>(`[aria-label="${l}"]`);
    expect(noms()).toEqual(['a', 'b', 'c']);
    expect(aria('Monter a')).toHaveProperty('disabled', true);
    await cliquer(aria('Monter c'));
    expect(noms()).toEqual(['a', 'c', 'b']);
    await annuler();
    expect(noms()).toEqual(['a', 'b', 'c']);
    // « z » a un cours retenu, mais les trois places sont prises.
    expect(texte(element.querySelector('.autres'))).toContain('z');
    expect(bouton('Ajouter à mes choix')).toBeNull();
    await cliquer(aria('Retirer b de tes choix'));
    await cliquer(bouton('Ajouter à mes choix'));
    expect(compte.demande()?.choix).toEqual(['a', 'c', 'z']);
  });

  it('ajouter une université essayée où Poly ne nomme pas ton programme ouvre sa fiche, avec la question', async () => {
    const [aa] = UNIVERSITES;
    const nommant = { ...aa, moveOn: { ...aa.moveOn, programmes: { noms: ['Génie civil'], source: aa.moveOn.places!.source } } };
    const essai = { ...plan, universite: null, retenus: { [`${CLE_EXEMPLE}/exemple-aa`]: { EXA1000: 'H1' } } };
    const { bouton, cliquer, compte } = await ouvrir({ choix: ['a'], plan: essai }, { profil: false, fichiers: { ...FICHIERS_EXEMPLE, 'data/universites.json': [nommant] } });
    await cliquer(bouton('Ajouter à mes choix'));
    expect(compte.demande()?.choix).toEqual(['a']);
    expect(TestBed.inject(Router).url).toBe('/universite?fiche=exemple-aa');
    expect(TestBed.inject(GuideService).aConfirmer()).toBe('exemple-aa');
  });

  it('change l’ordre en glissant un choix par son numéro ; un geste interrompu ne change rien', async () => {
    const { noms, element, attendre } = await ouvrir({ choix: ['a', 'b', 'c'], plan });
    // jsdom ne met rien en page : des rangées de 100 px.
    [...element.querySelectorAll('.destinations > li')].forEach((li, i) => Object.defineProperty(li, 'offsetTop', { configurable: true, value: i * 100 }));
    const geste = async (type: string, y: number) => {
      element.querySelector('.poignee')!.dispatchEvent(new MouseEvent(type, { clientY: y, bubbles: true, cancelable: true }));
      await attendre();
    };
    await geste('pointerdown', 10);
    await geste('pointermove', 120);
    expect([...element.querySelectorAll<HTMLElement>('.destinations > li')].map((li) => li.style.translate)).toEqual(['0 110px', '0 -100px', '']);
    await geste('pointercancel', 120);
    expect(noms()).toEqual(['a', 'b', 'c']);
    await geste('pointerdown', 10);
    await geste('pointermove', 900);
    await geste('pointerup', 900);
    expect(noms()).toEqual(['b', 'c', 'a']);
  });

  it('suit une demande du dépôt au contrat approuvé, et revient en arrière', async () => {
    const { dire, bouton, cliquer, compte, element, annuler } = await ouvrir({ choix: ['a', 'b'], plan });
    await cliquer(bouton('Je l’ai déposée'));
    expect(compte.demande()?.etape).toBe('deposee');
    expect(element.querySelectorAll('.ordre')).toHaveLength(0);
    await cliquer(bouton('J’ai reçu une place'));
    expect(dire()).toBe('Où as-tu une place ? a b Pas maintenant');
    await cliquer([...element.querySelectorAll<HTMLElement>('.a-faire button')][1]);
    expect(compte.demande()).toMatchObject({ etape: 'place', prise: 'b' });
    expect(texte(element.querySelector('.prise'))).toContain('Place obtenue');
    expect(dire()).toContain('avant le 31 mai 2027');
    await cliquer(bouton('Mon contrat est approuvé'));
    expect(compte.demande()?.etape).toBe('approuvee');
    await cliquer(bouton('Revenir à l’étape d’avant'));
    await cliquer(bouton('Revenir à l’étape d’avant'));
    expect(compte.demande()).toMatchObject({ etape: 'deposee', prise: null });
    await cliquer(bouton('Je n’ai pas eu de place'));
    expect(dire()).toContain('Pas de place cette fois');
    await annuler();
    expect(compte.demande()?.etape).toBe('deposee');
  });

  it('demande où seulement s’il y a plusieurs choix', async () => {
    const { bouton, cliquer, compte } = await ouvrir({ choix: ['a'], plan, etape: 'deposee', deposeLe: '2027-01-10' });
    await cliquer(bouton('J’ai reçu une place'));
    expect(compte.demande()).toMatchObject({ etape: 'place', prise: 'a' });
  });

  it('crée, change de trimestre et supprime une demande', async () => {
    const { bouton, cliquer, compte, element, annuler, attendre } = await ouvrir({ choix: ['a'], plan });
    const onglets = () => [...element.querySelectorAll('.onglets button')].map(texte);
    await cliquer(bouton('Nouvelle demande'));
    expect(onglets()).toEqual(['Automne 2027', 'Hiver 2028']);
    const trimestre = element.querySelector<HTMLSelectElement>('#m-trimestre')!;
    trimestre.value = 'automne-2027';
    trimestre.dispatchEvent(new Event('change'));
    await attendre();
    expect(onglets()).toEqual(['Automne 2027', 'Automne 2027 (2)']);
    await cliquer(bouton('Supprimer cette demande'));
    expect(onglets()).toEqual(['Automne 2027']);
    await annuler();
    expect(onglets()).toEqual(['Automne 2027', 'Automne 2027 (2)']);
    expect(compte.ouverte()).toBe('2');
  });

  it('à l’accueil, un dossier fini ouvre une nouvelle demande sans perdre celle-ci', async () => {
    const { attendre, bouton, cliquer, compte, annuler } = await ouvrir({ choix: ['a'], plan }, undefined, EtapeAccueil);
    const guide = TestBed.inject(GuideService);
    guide.noter('/dossier');
    const dossiers = TestBed.inject(DossiersService);
    Object.assign(dossiers, { fini: signal(true), tous: signal([{ id: 'a', nom: 'A', choix: '1er choix' }]), depot: signal(null) });
    guide.dossiers.set(dossiers);
    await attendre();
    await cliquer(bouton('Nouvelle demande'));
    expect(TestBed.inject(Router).url).toBe('/grille?mode=echange');
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('Nouvelle demande : Hiver 2028');
    expect([compte.ouverte(), compte.demandes()['1'].choix, compte.demande()?.choix]).toEqual(['2', ['a'], []]);
    guide.noter('/grille');
    expect(guide.retour()).toBeNull();
    await annuler();
    expect(Object.keys(compte.demandes())).toEqual(['1']);
  });

  it('avertit avant de partir avec des changements pas encore envoyés', async () => {
    const { element, bouton, cliquer, compte } = await ouvrir({ choix: ['a'], plan }, undefined, Moi);
    base.enPanne = true;
    compte.suivre({ etape: 'deposee' });
    await cliquer(bouton('Se déconnecter'));
    const sortir = () => element.querySelector<HTMLElement>('dialog button:last-child');
    await cliquer(sortir());
    expect(texte(element.querySelector('dialog'))).toContain('ne sont pas encore partis');
    expect(compte.ouvert()).toBe(true);
    await cliquer(sortir());
    expect(compte.ouvert()).toBe(false);
    expect(TestBed.inject(ParcoursService).cleGrille()).toBeNull();
  });

  it('« Se déconnecter », dans le menu, ouvre la question une seule fois', async () => {
    await ouvrir({}, { profil: false, adresse: 'sortie=1' }, Moi);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(Router).url).toBe('/moi');
  });

  it('supprime le compte avec le bon mot de passe, et dit ce qui ne va pas sinon', async () => {
    const { element, bouton, cliquer, compte } = await ouvrir({ choix: ['a'], plan }, undefined, Moi);
    await cliquer(bouton('Supprimer mon compte'));
    const tout = () => cliquer(bouton('Tout supprimer'));
    await tout();
    expect(texte(element.querySelector('#s-erreur'))).toBe('Écris ton mot de passe.');
    champ(element, 's-mot', 'Une-phrase-assez-longue-1');
    base.erreur = 'auth/invalid-credential';
    await tout();
    expect(texte(element.querySelector('#s-erreur'))).toBe('Courriel ou mot de passe incorrect.');
    expect(base.comptes.size).toBe(1);
    await tout();
    expect(base.comptes.size).toBe(0);
    expect(compte.ouvert()).toBe(false);
  });
});
