import { describe, expect, it } from 'vitest';
import { RELECTURE } from '../config.js';
import { ajouterRelectures, avisRetenu, empreintePaire, lireRelecture, type FichierRelecture, type PaireRelue } from './relecture.js';

const textes = { poly: 'a', hote: { titre: 't', description: 'd', plan: null } };
const paire = (over: Partial<PaireRelue> = {}): PaireRelue => ({
  universite: 'u', sigle: 'EXM1000', coursHote: 'H1', empreinte: empreintePaire(textes), temoin: false,
  avis: [{ jugement: 'moyenne', raison: 'Raison.' }], ...over,
});
const fichier = (p: PaireRelue): FichierRelecture => ({ methode: 'm', relueLe: '2000-01-01', paires: [p] });
const c = {
  sigle: 'EXM1000', coursHote: 'H1', pourcentage: 80, notionsCouvertes: [], notionsManquantes: [],
  poly: { credits: 3, heures: null }, hote: { credits: 3, heures: null },
};

describe('relecture', () => {
  it('deux avis : le plus sévère est retenu', () => {
    const avis = [{ jugement: 'elevee' as const, raison: 'A' }, { jugement: 'faible' as const, raison: 'B' }];
    expect(avisRetenu(paire({ avis }))).toEqual({ jugement: 'faible', raison: 'B' });
  });

  it('ajoute la relecture à la paire', () => {
    const [r] = ajouterRelectures('u', [c], fichier(paire()), () => empreintePaire(textes));
    expect(r.relecture).toEqual({ jugement: 'moyenne', raison: 'Raison.', relueLe: '2000-01-01' });
  });

  it('une description changée, ou une paire absente, reste non relue', () => {
    const autre = empreintePaire({ ...textes, poly: 'b' });
    expect(ajouterRelectures('u', [c], fichier(paire()), () => autre)[0].relecture).toBeNull();
    expect(ajouterRelectures('v', [c], fichier(paire()), () => empreintePaire(textes))[0].relecture).toBeNull();
  });

  it('le fichier du dépôt se lit, et tous les témoins sont jugés non équivalents', () => {
    const f = lireRelecture(RELECTURE);
    const temoins = f.paires.filter((p) => p.temoin);
    expect(temoins.length).toBeGreaterThan(0);
    expect(temoins.every((p) => avisRetenu(p).jugement === 'pas-equivalent')).toBe(true);
    // Une raison ne nomme jamais une adresse courriel et ne cite pas de %.
    expect(f.paires.flatMap((p) => p.avis).some((a) => /@|\d\s?%/.test(a.raison))).toBe(false);
  });
});
