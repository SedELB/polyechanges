import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CLE_CHOIX, CLE_DEMANDE, CLE_PROFIL, CLE_RETENUS, CLE_UNIVERSITE, ParcoursService } from './parcours';

describe('ParcoursService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('remet la cohorte et la concentration à zéro quand le programme ou la cohorte change', () => {
    const p = TestBed.inject(ParcoursService);
    p.choisirProgramme('LOG');
    p.choisirCohorte('A2026-H2027');
    p.choisirConcentration('classique');
    expect(p.cleGrille()).toBe('LOG/A2026-H2027/classique');
    p.choisirCohorte('A2025-H2026');
    expect(p.profil()).toEqual({ programme: 'LOG', cohorte: 'A2025-H2026', concentration: null });
    expect(p.cleGrille()).toBeNull();
    p.choisirProgramme('AUT');
    expect(p.profil()).toEqual({ programme: 'AUT', cohorte: null, concentration: null });
  });

  it('garde les choix d’une grille séparés de ceux d’une autre', () => {
    const p = TestBed.inject(ParcoursService);
    p.choisirProgramme('LOG');
    p.choisirCohorte('A');
    p.choisirConcentration('x');
    p.majChoix({ dejaCompletes: ['LOG1000'], aFaireEnEchange: [] });
    p.choisirConcentration('y');
    expect(p.choix()).toEqual({ dejaCompletes: [], aFaireEnEchange: [] });
    p.choisirConcentration('x');
    expect(p.choix()).toEqual({ dejaCompletes: ['LOG1000'], aFaireEnEchange: [] });
  });

  it('garde profil, choix et université entre deux visites', () => {
    const p = TestBed.inject(ParcoursService);
    p.choisirProgramme('LOG');
    p.choisirCohorte('A');
    p.choisirConcentration('x');
    p.majChoix({ dejaCompletes: ['LOG1000'], aFaireEnEchange: ['LOG2000'] });
    p.choisirUniversite('kaist-kr');

    TestBed.resetTestingModule();
    const q = TestBed.inject(ParcoursService);
    expect(q.cleGrille()).toBe('LOG/A/x');
    expect(q.choix()).toEqual({ dejaCompletes: ['LOG1000'], aFaireEnEchange: ['LOG2000'] });
    expect(q.universite()).toBe('kaist-kr');

    q.choisirUniversite(null);
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBeNull();
  });

  it('retient un cours par cours de Poly, séparément par université, entre deux visites', () => {
    const p = TestBed.inject(ParcoursService);
    p.retenir('LOG1000', 'h1');
    expect(p.retenus()).toEqual({});
    p.choisirProgramme('LOG');
    p.choisirCohorte('A');
    p.choisirConcentration('x');
    p.choisirUniversite('kaist-kr');
    p.retenir('LOG1000', 'h1');
    p.retenir('LOG1000', 'h2');
    p.retenir('LOG2000', 'h3');
    p.choisirUniversite('snu-kr');
    expect(p.retenus()).toEqual({});

    TestBed.resetTestingModule();
    const q = TestBed.inject(ParcoursService);
    q.choisirUniversite('kaist-kr');
    expect(q.retenus()).toEqual({ LOG1000: 'h2', LOG2000: 'h3' });
    q.retenir('LOG1000', null);
    expect(q.retenus()).toEqual({ LOG2000: 'h3' });
  });

  it('revient à une photo des choix, même après avoir tout effacé', () => {
    const p = TestBed.inject(ParcoursService);
    p.choisirProgramme('LOG');
    p.choisirCohorte('A');
    p.choisirConcentration('x');
    p.majChoix({ dejaCompletes: [], aFaireEnEchange: ['LOG1000'] });
    p.choisirUniversite('kaist-kr');
    p.retenir('LOG1000', 'h1');
    const avant = p.photo();
    p.recommencer();
    expect(p.cleGrille()).toBeNull();
    expect(p.universite()).toBeNull();
    p.restaurer(avant);
    expect(p.choix().aFaireEnEchange).toEqual(['LOG1000']);
    expect(p.retenus()).toEqual({ LOG1000: 'h1' });
  });

  it('ignore des valeurs mémorisées illisibles', () => {
    localStorage.setItem(CLE_PROFIL, '{pas du json');
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ 'LOG/A/x': { dejaCompletes: [1, 'LOG1000'], aFaireEnEchange: 'non' } }));
    const p = TestBed.inject(ParcoursService);
    expect(p.profil()).toEqual({ programme: null, cohorte: null, concentration: null });
    p.choisirProgramme('LOG');
    p.choisirCohorte('A');
    p.choisirConcentration('x');
    expect(p.choix()).toEqual({ dejaCompletes: ['LOG1000'], aFaireEnEchange: [] });
  });
});

describe('les cours choisis pour les cases', () => {
  const lire = (choix: unknown) => {
    localStorage.clear();
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'C', concentration: 'x' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ 'EXA/C/x': choix }));
    TestBed.resetTestingModule();
    return TestBed.inject(ParcoursService).choix();
  };

  it('relit un ancien choix tel quel, et les cases remplies', () => {
    expect(lire({ dejaCompletes: ['A'], aFaireEnEchange: [] })).toEqual({ dejaCompletes: ['A'], aFaireEnEchange: [] });
    const choix = { dejaCompletes: [], aFaireEnEchange: ['B'], auChoix: { 'case@4-hiver': ['B'] }, orientation: 'Maths' };
    expect(lire(choix)).toEqual(choix);
  });

  it('suit un cours retiré des grilles vers celui qu’il doublait, avec son cours retenu', () => {
    expect(lire({ dejaCompletes: ['A'], aFaireEnEchange: ['LOG8371E', 'LOG8371', 'B'] })).toEqual({ dejaCompletes: ['A'], aFaireEnEchange: ['LOG8371', 'B'] });
    expect(lire({ dejaCompletes: ['LOG8371E'], aFaireEnEchange: ['LOG8371'] })).toEqual({ dejaCompletes: ['LOG8371'], aFaireEnEchange: [] });
    localStorage.setItem(CLE_UNIVERSITE, 'u');
    localStorage.setItem(CLE_RETENUS, JSON.stringify({ 'EXA/C/x/u': { LOG8371E: 'h1' } }));
    TestBed.resetTestingModule();
    expect(TestBed.inject(ParcoursService).retenus()).toEqual({ LOG8371: 'h1' });
  });

  it('ignore une valeur illisible', () => {
    expect(lire({ dejaCompletes: [], aFaireEnEchange: [], auChoix: { a: 'B', c: [1, 'D'] }, orientation: 3 })).toMatchObject({
      auChoix: { a: [], c: ['D'] },
      orientation: null,
    });
    expect(lire({ dejaCompletes: [], aFaireEnEchange: [], auChoix: 'x' })).toEqual({ dejaCompletes: [], aFaireEnEchange: [] });
  });
});

describe('le dossier et le plan reçu par lien', () => {
  const CLE = 'LOG/A/x';
  const PLAN = {
    profil: { programme: 'LOG', cohorte: 'A', concentration: 'x' },
    aFaireEnEchange: ['LOG3000', 'OPT1'],
    auChoix: { 'section-1': ['OPT1'] },
    orientation: null,
    universite: 'kaist-kr',
    retenus: { LOG3000: 'c1' },
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('garde les réponses du dossier entre deux visites, et les efface avec le reste', () => {
    TestBed.inject(ParcoursService).majDemande({ nom: 'Tremblay', trimestre: 'hiver-2028' });
    TestBed.resetTestingModule();
    const p = TestBed.inject(ParcoursService);
    expect(p.demande()).toMatchObject({ nom: 'Tremblay', prenom: '', trimestre: 'hiver-2028' });
    p.recommencer();
    expect(p.demande().nom).toBe('');
    expect(localStorage.getItem(CLE_DEMANDE)).toBeNull();
  });

  it('connaît les universités où un cours est retenu, pour cette grille seulement', () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify(PLAN.profil));
    localStorage.setItem(CLE_RETENUS, JSON.stringify({ [`${CLE}/kaist-kr`]: { A: 'c1' }, [`${CLE}/snu-kr`]: {}, 'LOG/B/x/postech-kr': { A: 'c1' } }));
    expect(TestBed.inject(ParcoursService).universitesRetenues()).toEqual(['kaist-kr']);
  });

  it('ouvre un plan reçu sans toucher aux cours complétés, aux autres universités ni aux coordonnées, et s’annule', () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify(PLAN.profil));
    localStorage.setItem(CLE_UNIVERSITE, 'snu-kr');
    localStorage.setItem(
      CLE_CHOIX,
      JSON.stringify({ [CLE]: { dejaCompletes: ['LOG1000', 'LOG3000'], aFaireEnEchange: ['LOG2000'], auChoix: { 'section-1': ['OPT9', 'OPT8'] } } }),
    );
    localStorage.setItem(CLE_RETENUS, JSON.stringify({ [`${CLE}/snu-kr`]: { LOG2000: 's1' } }));
    const p = TestBed.inject(ParcoursService);
    p.majDemande({ nom: 'Tremblay' });
    const avant = p.photo();
    p.ouvrirPlan(PLAN);
    expect(p.choix().dejaCompletes).toEqual(['LOG1000']);
    expect(p.choix().aFaireEnEchange).toEqual(['LOG3000', 'OPT1']);
    expect(p.choix().auChoix).toEqual({ 'section-1': ['OPT1', 'OPT8'] });
    expect(p.universite()).toBe('kaist-kr');
    expect(p.retenus()).toEqual({ LOG3000: 'c1' });
    expect(p.universitesRetenues()).toEqual(['snu-kr', 'kaist-kr']);
    expect(p.demande().nom).toBe('Tremblay');
    p.restaurer(avant);
    expect(p.photo()).toEqual(avant);
  });
});
