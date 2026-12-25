import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FausseBase } from '../../testing/fausse-base';
import { cleFichier, FichiersService } from '../demande/fichiers';
import { ParcoursService } from '../parcours/parcours';
import { messageErreur, OUVRIR_BASE } from './base';
import { CLE_COMPTE, CompteService, DELAI_ENVOI } from './compte';
import { demandeVersBase, lireCompte, lireDemandeGardee, nouvelleDemande } from './modele';

const CLE = 'LOG/A/x';
let base: FausseBase;

/** Démarre le site : `garder` reprend ce que le navigateur avait. */
function demarrer(ouvrir: (() => Promise<FausseBase>) | null = async () => base) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: OUVRIR_BASE, useValue: ouvrir }] });
  return { compte: TestBed.inject(CompteService), parcours: TestBed.inject(ParcoursService) };
}
/** Laisse passer les effets, les promesses et le délai d'envoi. */
async function passer(ms = DELAI_ENVOI): Promise<void> {
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(ms);
  TestBed.tick();
}
function planifier(p: ParcoursService, universite = 'kaist-kr'): void {
  p.choisirProgramme('LOG');
  p.choisirCohorte('A');
  p.choisirConcentration('x');
  p.majChoix({ dejaCompletes: ['INF1007'], aFaireEnEchange: ['LOG3430'] });
  p.choisirUniversite(universite);
  p.retenir('LOG3430', 'CS1');
  p.majDemande({ nom: 'Tremblay', matricule: '1234567' });
}
const dansLaBase = (n = '1') => lireDemandeGardee(base.demandes.get('camille')?.[n]);

describe('CompteService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-24T12:00:00Z') });
    localStorage.clear();
    base = new FausseBase();
  });
  afterEach(() => vi.useRealTimers());

  it('ne garde rien et n’appelle personne sans compte', async () => {
    const ouvrir = vi.fn(async () => base);
    const { compte, parcours } = demarrer(ouvrir);
    planifier(parcours);
    await passer();
    expect(ouvrir).not.toHaveBeenCalled();
    expect(localStorage.getItem(CLE_COMPTE)).toBeNull();
    expect(compte.ouvert()).toBe(false);
    expect(demarrer(null).compte.possible).toBe(false);
  });

  it('à la première connexion, le plan du navigateur devient la première demande', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    expect(compte.demande()).toMatchObject({ choix: ['kaist-kr'], etape: 'preparation', trimestre: 'automne-2027' });
    expect(dansLaBase()?.plan.retenus).toEqual({ [`${CLE}/kaist-kr`]: { LOG3430: 'CS1' } });
    expect(lireCompte(base.comptes.get('camille'))?.coordonnees).toMatchObject({ nom: 'Tremblay', matricule: '1234567' });
    expect(compte.enregistrement()).toBe('fait');
    expect(parcours.retenus()).toEqual({ LOG3430: 'CS1' });
  });

  it('attend la confirmation du courriel avant d’envoyer quoi que ce soit', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer({ confirme: false });
    await passer();
    expect(compte.aConfirmer()).toBe(true);
    expect(compte.ouvert()).toBe(false);
    expect(base.ecrits).toEqual([]);
    expect(await compte.verifierConfirmation()).toBe(false);
    base.present = { ...base.present!, confirme: true };
    expect(await compte.verifierConfirmation()).toBe(true);
    await passer();
    expect(base.ecrits).toEqual(['compte', '1']);
  });

  it('envoie une seule fois après plusieurs changements, et seulement ce qui a changé', async () => {
    const { compte, parcours } = demarrer();
    await compte.ouvrir();
    base.entrer();
    await passer();
    base.ecrits.length = 0;
    planifier(parcours);
    TestBed.tick();
    expect(compte.enregistrement()).toBe('en-cours');
    await passer();
    expect(base.ecrits.sort()).toEqual(['1', 'compte']);
    base.ecrits.length = 0;
    parcours.retenir('LOG3430', 'CS2');
    TestBed.tick();
    parcours.retenir('LOG3430', 'CS3');
    await passer();
    expect(base.ecrits).toEqual(['1']);
    expect(dansLaBase()?.plan.retenus[`${CLE}/kaist-kr`]).toEqual({ LOG3430: 'CS3' });
  });

  it('garde le changement hors ligne, et l’envoie au retour', async () => {
    const { compte, parcours } = demarrer();
    await compte.ouvrir();
    base.entrer();
    await passer();
    base.enPanne = true;
    planifier(parcours);
    await passer();
    expect(compte.enregistrement()).toBe('plus-tard');
    expect(dansLaBase()?.plan.universite).toBeNull();
    // Le site est fermé puis rouvert, toujours sans réseau.
    const suite = demarrer();
    await passer();
    expect(suite.compte.demande()?.plan.universite).toBe('kaist-kr');
    base.enPanne = false;
    await passer(60_000);
    expect(suite.compte.enregistrement()).toBe('fait');
    expect(dansLaBase()?.plan.universite).toBe('kaist-kr');
  });

  it('un site fermé n’écrit plus rien dans ce navigateur', async () => {
    const { compte, parcours } = demarrer();
    await compte.ouvrir();
    base.entrer();
    await passer();
    planifier(parcours);
    TestBed.tick();
    TestBed.resetTestingModule();
    localStorage.clear();
    await vi.advanceTimersByTimeAsync(DELAI_ENVOI);
    expect(localStorage.getItem(CLE_COMPTE)).toBeNull();
  });

  it('reprend sur un autre appareil le dernier changement', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    // Un autre appareil change la demande.
    const autre = dansLaBase()!;
    base.demandes.set('camille', { 1: demandeVersBase({ ...autre, plan: { ...autre.plan, universite: 'tum-de' }, modifieLe: Date.now() + 1 }) });
    const suite = demarrer();
    await passer();
    expect(suite.parcours.universite()).toBe('tum-de');
    expect(suite.compte.demande()?.plan.universite).toBe('tum-de');
  });

  it('un navigateur vide reprend la demande changée en dernier', async () => {
    const vieille = nouvelleDemande([], 1);
    base.demandes.set('camille', { 1: demandeVersBase({ ...vieille, modifieLe: 5 }), 2: demandeVersBase({ ...vieille, trimestre: 'hiver-2028', modifieLe: 9 }) });
    const { compte, parcours } = demarrer();
    await compte.ouvrir();
    base.entrer();
    await passer();
    expect(compte.ouverte()).toBe('2');
    expect(parcours.demande().trimestre).toBe('hiver-2028');
    expect(base.ecrits).toEqual([]);
  });

  it('demande quoi faire d’un plan local quand le compte a déjà des demandes', async () => {
    const remplir = () => base.demandes.set('camille', { 1: demandeVersBase(nouvelleDemande([], 1)) });
    remplir();
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    expect(compte.planARanger()).toBe(true);
    expect(base.ecrits).toEqual([]);
    const fichiers = TestBed.inject(FichiersService);
    const signe = { nom: 'signe.pdf', taille: 1, contenu: new Blob(['x']), lu: null, confirme: null };
    fichiers.remplacer({ 'contrat/kaist-kr': signe });
    compte.rangerPlan(true);
    // Le contrat signé suit le plan ; chaque demande a le sien, même pour la même université.
    expect(fichiers.tous()[cleFichier('contrat', 'kaist-kr', compte.ouverte())]).toBe(signe);
    expect(cleFichier('contrat', 'kaist-kr', '2')).not.toBe(cleFichier('contrat', 'kaist-kr', '1'));
    await passer();
    expect(compte.ouverte()).toBe('2');
    expect(dansLaBase('2')?.choix).toEqual(['kaist-kr']);
    expect(parcours.cleGrille()).toBe(CLE);

    localStorage.clear();
    base = new FausseBase();
    remplir();
    const s = demarrer();
    planifier(s.parcours);
    await s.compte.ouvrir();
    base.entrer();
    await passer();
    s.compte.rangerPlan(false);
    await passer();
    expect(s.compte.ouverte()).toBe('1');
    expect(s.parcours.universite()).toBeNull();
    expect(Object.keys(base.demandes.get('camille')!)).toEqual(['1']);
  });

  it('une nouvelle demande garde le cheminement, et s’annule', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    const annuler = compte.creerDemande();
    await passer();
    expect(compte.ouverte()).toBe('2');
    expect(parcours.choix()).toEqual({ dejaCompletes: ['INF1007'], aFaireEnEchange: [] });
    expect(parcours.demande()).toMatchObject({ nom: 'Tremblay', trimestre: 'hiver-2028' });
    expect(parcours.universite()).toBeNull();
    // Un cours fait vaut pour toutes les demandes.
    parcours.majChoix({ dejaCompletes: ['INF1007', 'LOG3430'], aFaireEnEchange: [] });
    await passer();
    compte.ouvrirDemande('1');
    await passer();
    expect(parcours.choix()).toEqual({ dejaCompletes: ['INF1007', 'LOG3430'], aFaireEnEchange: [] });
    annuler!();
    await passer();
    expect(Object.keys(base.demandes.get('camille')!)).toEqual(['1']);
  });

  it('une université entre dans les choix avec un premier cours, ou par « Ajouter un choix »', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    parcours.choisirUniversite('tum-de');
    TestBed.tick();
    expect(compte.demande()?.choix).toEqual(['kaist-kr']);
    parcours.retenir('LOG3430', 'IN2');
    TestBed.tick();
    expect(compte.demande()?.choix).toEqual(['kaist-kr', 'tum-de']);
    // Retirée des choix, elle n'y revient pas d'elle-même.
    const annuler = compte.suivre({ choix: ['kaist-kr'] });
    parcours.retenir('LOG3430', 'IN3');
    TestBed.tick();
    expect(compte.demande()?.choix).toEqual(['kaist-kr']);
    annuler();
    expect(compte.demande()?.choix).toEqual(['kaist-kr', 'tum-de']);
    compte.attendreUnChoix();
    parcours.choisirUniversite('eth-ch');
    TestBed.tick();
    expect(compte.demande()?.choix).toEqual(['kaist-kr', 'tum-de', 'eth-ch']);
  });

  it('se déconnecter envoie le reste, puis vide ce navigateur', async () => {
    const { compte, parcours } = demarrer();
    await compte.ouvrir();
    base.entrer();
    await passer();
    planifier(parcours);
    TestBed.tick();
    base.enPanne = true;
    expect(await compte.deconnecter(false)).toBe(false);
    expect(compte.ouvert()).toBe(true);
    base.enPanne = false;
    expect(await compte.deconnecter(false)).toBe(true);
    await passer();
    expect(dansLaBase()?.choix).toEqual(['kaist-kr']);
    expect(compte.ouvert()).toBe(false);
    expect(parcours.cleGrille()).toBeNull();
    expect(localStorage.getItem(CLE_COMPTE)).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain('Tremblay');
  });

  it('supprimer le compte efface tout dans la base, puis le compte', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    base.erreur = 'auth/invalid-credential';
    await expect(compte.supprimer('faux')).rejects.toMatchObject({ code: 'auth/invalid-credential' });
    expect(base.comptes.size).toBe(1);
    // Une demande ajoutée ailleurs, que ce navigateur ne connaît pas.
    await base.ecrireDemande('camille', '5', demandeVersBase(nouvelleDemande([], 1)));
    await compte.supprimer('bon');
    await passer();
    expect(base.demandes.get('camille')).toEqual({});
    expect(base.comptes.size).toBe(0);
    expect(base.appels.at(-1)).toBe('effacer');
    expect(compte.ouvert()).toBe(false);
    expect(parcours.cleGrille()).toBeNull();
  });

  it('une session finie ailleurs laisse le plan ici, sans plus rien envoyer', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    await base.deconnecter();
    base.ecrits.length = 0;
    parcours.retenir('LOG3430', 'CS9');
    await passer();
    expect(compte.ouvert()).toBe(false);
    expect(parcours.retenus()).toEqual({ LOG3430: 'CS9' });
    expect(base.ecrits).toEqual([]);
  });

  it('un autre onglet du même navigateur suit, changement par changement', async () => {
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    const copie = JSON.parse(localStorage.getItem(CLE_COMPTE)!);
    copie.demandes['1'].plan.universite = 'tum-de';
    copie.demandes['1'].modifieLe += 1;
    localStorage.setItem(CLE_COMPTE, JSON.stringify(copie));
    window.dispatchEvent(new StorageEvent('storage', { key: CLE_COMPTE }));
    await passer();
    expect(parcours.universite()).toBe('tum-de');
    expect(compte.demande()?.plan.universite).toBe('tum-de');
  });

  it('le plan d’une personne ne passe jamais dans le compte de la suivante', async () => {
    // Déconnexion dans un autre onglet, qui a vidé ce navigateur.
    for (const parEvenement of [true, false]) {
      localStorage.clear();
      base = new FausseBase();
      const { compte, parcours } = demarrer();
      planifier(parcours);
      await compte.ouvrir();
      base.entrer();
      await passer();
      localStorage.clear();
      if (parEvenement) window.dispatchEvent(new StorageEvent('storage', { key: CLE_COMPTE }));
      await base.deconnecter();
      await passer();
      expect(parcours.cleGrille()).toBeNull();
      base.entrer({ id: 'alex', courriel: 'alex@exemple.ca' });
      await passer();
      expect(JSON.stringify([...base.comptes.entries()].filter(([id]) => id === 'alex'))).not.toContain('Tremblay');
      expect(lireDemandeGardee(base.demandes.get('alex')?.['1'])?.plan.universite).toBeNull();
    }
    // Un autre compte prend la place sans déconnexion entre les deux.
    localStorage.clear();
    base = new FausseBase();
    const { compte, parcours } = demarrer();
    planifier(parcours);
    await compte.ouvrir();
    base.entrer();
    await passer();
    base.entrer({ id: 'alex', courriel: 'alex@exemple.ca' });
    await passer();
    expect(compte.courriel()).toBe('alex@exemple.ca');
    expect(parcours.universite()).toBeNull();
    expect(JSON.stringify(base.comptes.get('alex'))).not.toContain('Tremblay');
  });

  it('explique une erreur, et se tait quand la personne ferme la fenêtre de Google', () => {
    expect(messageErreur({ code: 'auth/email-already-in-use' })).toContain('déjà un compte');
    expect(messageErreur({ code: 'auth/popup-closed-by-user' })).toBeNull();
    expect(messageErreur({ code: 'auth/inconnu' })).toContain('Réessaie');
    expect(messageErreur(new TypeError('Failed to fetch'))).toContain('Internet');
  });
});
