import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lireCatalogue } from '../../catalogue/titres.js';
import { DOSSIER_COLLECTE_HOTES, LISTES_DE_SESSION, TRADUCTIONS, UNIVERSITES_RETENUES } from '../config.js';
import { ajouterCatalogue } from './ajoutCatalogue.js';
import { coursComparables } from './correspondances.js';
import { comparaison, type CoursCollecte, lireCollecte, versCoursHote } from './coursHotes.js';
import { ajouterTraductions, empreinteDescription, lireTraductions } from './traductions.js';

const source = { url: 'https://exemple.test/c', consulteLe: '2000-01-01' };
const cours: CoursCollecte = {
  code: 'C1',
  titre: 'Réseaux',
  credits: 3,
  heures: null,
  niveau: null,
  source,
  langues: ['fr'],
  description: { texte: 'Couches, routage et congestion des réseaux.', plan: null, langue: 'fr', source: { ...source, sha256: null } },
};
const collecte = { universite: 'exemple', cours: [cours] };
const traduction = { titre: 'Networks', texte: 'Network layers, routing and congestion.', plan: null, empreinte: empreinteDescription(cours) };

describe('descriptions traduites pour le calcul', () => {
  it('ne compare un cours décrit en français qu’avec sa traduction, et garde le texte publié pour les juges', () => {
    expect(coursComparables(collecte, false).cours).toEqual([]);
    const avec = ajouterTraductions(collecte, { 'exemple|C1': traduction });
    const [c] = coursComparables(avec, false).cours;
    expect(c.description).toBe(cours.description!.texte);
    expect(c.calcul).toEqual({ titre: traduction.titre, description: traduction.texte, plan: null });
    expect(versCoursHote(avec.cours[0], false)).toMatchObject({ titre: 'Réseaux', comparaison: 'comparee', descriptionTraduite: true });
  });

  it('compare aussi, par leur traduction, les descriptions en coréen et en chinois', () => {
    for (const langue of ['ko', 'zh', 'autre'] as const) {
      const c = { ...cours, description: { ...cours.description!, langue } };
      expect(comparaison(c, false)).not.toBe('comparee');
      expect(comparaison(ajouterTraductions({ ...collecte, cours: [c] }, { 'exemple|C1': traduction }).cours[0], false)).toBe('comparee');
    }
  });

  it('ignore la traduction d’un texte qui a changé', () => {
    const change = { ...cours, description: { ...cours.description!, texte: 'Un autre programme, publié depuis la traduction.' } };
    expect(coursComparables(ajouterTraductions({ ...collecte, cours: [change] }, { 'exemple|C1': traduction }), false).cours).toEqual([]);
  });

  it('chaque traduction versionnée correspond au texte publié', () => {
    const traductions = lireTraductions(TRADUCTIONS);
    const servies = new Set<string>();
    for (const u of UNIVERSITES_RETENUES)
      for (const c of ajouterTraductions(ajouterCatalogue(lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)), lireCatalogue(u), LISTES_DE_SESSION.has(u)), traductions).cours)
        if (c.pourCalcul) servies.add(`${u}|${c.code}`);
    expect(Object.keys(traductions).filter((k) => !servies.has(k))).toEqual([]);
  });
});
