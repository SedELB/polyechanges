import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOSSIER_COLLECTE_HOTES, TRADUCTIONS, UNIVERSITES_RETENUES } from '../config.js';
import { coursComparables } from './correspondances.js';
import { type CoursCollecte, lireCollecte, versCoursHote } from './coursHotes.js';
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

  it('ignore la traduction d’un texte qui a changé', () => {
    const change = { ...cours, description: { ...cours.description!, texte: 'Un autre programme, publié depuis la traduction.' } };
    expect(coursComparables(ajouterTraductions({ ...collecte, cours: [change] }, { 'exemple|C1': traduction }), false).cours).toEqual([]);
  });

  it('chaque traduction versionnée correspond au texte publié', () => {
    const traductions = lireTraductions(TRADUCTIONS);
    const servies = new Set<string>();
    for (const u of UNIVERSITES_RETENUES)
      for (const c of ajouterTraductions(lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)), traductions).cours)
        if (c.pourCalcul) servies.add(`${u}|${c.code}`);
    expect(Object.keys(traductions).filter((k) => !servies.has(k))).toEqual([]);
  });
});
