import { describe, expect, it } from 'vitest';
import { DEMANDE_VIDE } from '../demande/demande';
import { type EtatParcours, PROFIL_VIDE } from '../parcours/parcours';
import {
  ajouterChoix, composer, type CompteGarde, compteVersBase, demandeDe, type DemandeGardee, demandeVersBase, empreinteDe, lireCompte, lireDemandeGardee, nouvelleDemande, numeroLibre, parcoursVide,
  periodeDe, separer, titres,
} from './modele';

const CLE = 'LOG/A2024-H2025/multimedia';
const VIDE: EtatParcours = { profil: PROFIL_VIDE, choix: {}, universite: null, retenus: {}, demande: DEMANDE_VIDE };
const PLEIN: EtatParcours = {
  profil: { programme: 'LOG', cohorte: 'A2024-H2025', concentration: 'multimedia' },
  choix: {
    [CLE]: {
      dejaCompletes: ['INF1007', 'INF8480'],
      aFaireEnEchange: ['LOG3430', 'INF8225'],
      auChoix: { 'Cours au choix/1': ['INF8480', 'INF8225', ''], 'Cours au choix/2': ['', 'LOG8371'] },
      orientation: 'innovation',
    },
  },
  universite: 'kaist-kr',
  retenus: { [`${CLE}/kaist-kr`]: { LOG3430: 'CS.30800' }, [`${CLE}/tum-de`]: { LOG3430: 'IN2' }, [`${CLE}/eth-ch`]: {} },
  demande: { ...DEMANDE_VIDE, nom: 'Tremblay', prenom: 'Camille', matricule: '1234567', courriel: 'camille@exemple.ca', trimestre: 'hiver-2028', natures: { 'kaist-kr/HSS': 'hors-genie' }, credits: { 'tum-de/IN2': '6' } },
};
const demande = (d: Partial<DemandeGardee> = {}): DemandeGardee => ({ ...nouvelleDemande([], 1), ...d });

describe('séparer et recoller un parcours', () => {
  it('redonne le même parcours, sans les listes vides', () => {
    const { compte, plan, trimestre } = separer(PLEIN);
    const refait = composer(compte, { plan, trimestre });
    expect(refait).toEqual({ ...PLEIN, retenus: { [`${CLE}/kaist-kr`]: { LOG3430: 'CS.30800' }, [`${CLE}/tum-de`]: { LOG3430: 'IN2' } } });
    expect(empreinteDe(separer(refait))).toBe(empreinteDe(separer(PLEIN)));
  });

  it('met les cours faits et les coordonnées dans le compte, le reste dans la demande', () => {
    const { compte, plan } = separer(PLEIN);
    expect(compte.faits[CLE]).toEqual({ dejaCompletes: ['INF1007', 'INF8480'], aFaireEnEchange: [], auChoix: { 'Cours au choix/1': ['INF8480', '', ''] }, orientation: 'innovation' });
    expect(plan.choix[CLE].aFaireEnEchange).toEqual(['LOG3430', 'INF8225']);
    expect(plan.choix[CLE].dejaCompletes).toEqual([]);
    expect(JSON.stringify(plan)).not.toMatch(/Tremblay|1234567|exemple\.ca/);
  });

  it('un cours fait depuis sort des cours en échange d’une autre demande, et garde sa case', () => {
    const autre = separer(PLEIN).plan;
    const compte = { ...separer(PLEIN).compte, faits: { [CLE]: { dejaCompletes: ['LOG3430', 'INF8225'], aFaireEnEchange: [], auChoix: { 'Cours au choix/1': ['INF8225'] } } } };
    const c = composer(compte, { plan: autre, trimestre: 'automne-2027' }).choix[CLE];
    expect(c.aFaireEnEchange).toEqual([]);
    expect(c.auChoix?.['Cours au choix/1']).toEqual(['INF8225', '', '']);
  });

  it('reconnaît un parcours vide', () => {
    expect(parcoursVide(VIDE)).toBe(true);
    expect(parcoursVide(PLEIN)).toBe(false);
    expect(parcoursVide({ ...VIDE, demande: { ...DEMANDE_VIDE, nom: 'T' } })).toBe(false);
  });
});

describe('les demandes', () => {
  it('la première reprend le plan du navigateur et ses universités', () => {
    expect(demandeDe(PLEIN, 5)).toMatchObject({ trimestre: 'hiver-2028', choix: ['kaist-kr', 'tum-de'], etape: 'preparation', creeLe: 5 });
  });

  it('une nouvelle garde le cheminement, pas les cours en échange', () => {
    const { compte } = separer(PLEIN);
    const n = nouvelleDemande([demandeDe({ ...PLEIN, demande: { ...PLEIN.demande, trimestre: 'automne-2027' } }, 1)], 2);
    expect(n.trimestre).toBe('hiver-2028');
    const etat = composer(compte, n);
    expect(etat.profil).toEqual(PLEIN.profil);
    expect(etat.demande.nom).toBe('Tremblay');
    expect(etat.choix[CLE].dejaCompletes).toEqual(['INF1007', 'INF8480']);
    expect(etat.choix[CLE].aFaireEnEchange).toEqual([]);
    expect(etat.universite).toBeNull();
  });

  it('ne dépasse ni trois choix ni dix demandes', () => {
    expect(ajouterChoix(['a'], ['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c']);
    expect(ajouterChoix(['a', 'b', 'c'], ['d'])).toEqual(['a', 'b', 'c']);
    expect(numeroLibre({ 1: 0, 3: 0 })).toBe('2');
    expect(numeroLibre(Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 0])))).toBeNull();
  });

  it('distingue deux demandes du même trimestre', () => {
    expect([...titres({ 2: demande({ creeLe: 9 }), 1: demande({ creeLe: 3 }), 3: demande({ creeLe: 4, trimestre: 'hiver-2028' }) })]).toEqual([
      ['1', 'Automne 2027'], ['3', 'Hiver 2028'], ['2', 'Automne 2027 (2)'],
    ]);
  });

  it('donne la période où la demande a été déposée, puis la prochaine sinon', () => {
    expect(periodeDe(demande({ trimestre: 'hiver-2028' }), '2027-02-01')?.du).toBe('2027-04-30');
    expect(periodeDe(demande({ trimestre: 'hiver-2028', deposeLe: '2027-01-10' }), '2027-06-01')?.du).toBe('2027-01-04');
    expect(periodeDe(demande({ trimestre: 'hiver-2028', deposeLe: '2027-05-20' }), '2027-06-01')?.du).toBe('2027-04-30');
    expect(periodeDe(demande(), '2027-06-01')).toBeNull();
  });
});

describe('la base', () => {
  it('relit ce qu’elle a gardé', () => {
    const { compte, plan, trimestre } = separer(PLEIN);
    const c: CompteGarde = { ...compte, modifieLe: 7 };
    const d = demande({ plan, trimestre, choix: ['tum-de', 'kaist-kr'], etape: 'place', prise: 'tum-de', deposeLe: '2027-01-10' });
    expect(lireCompte(JSON.parse(JSON.stringify(compteVersBase(c))))).toEqual(c);
    expect(lireDemandeGardee(JSON.parse(JSON.stringify(demandeVersBase(d))))).toEqual(d);
  });

  it('ignore ce qui est abîmé', () => {
    expect(lireCompte(undefined)).toBeNull();
    expect(lireCompte({ nom: 3, faits: '{', programme: 'LOG' })).toEqual({ profil: { ...PROFIL_VIDE, programme: 'LOG' }, coordonnees: { nom: '', prenom: '', matricule: '', courriel: '', sigleProgramme: '' }, faits: {}, modifieLe: 0 });
    expect(lireDemandeGardee({ trimestre: 'x', choix: ['a', 'a', 4, 'b', 'c', 'd'], etape: 'vol', deposeLe: 'hier', plan: '[]' })).toEqual({ ...demande(), choix: ['a', 'b', 'c'], creeLe: 0, modifieLe: 0 });
  });
});
