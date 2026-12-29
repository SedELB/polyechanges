import type { CoursPolyResume, MotsDuCours } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { indexer, chercher } from './chercher';

const cours = (sigle: string, titre: string): CoursPolyResume => ({ sigle, titre, credits: 3, origine: 'grille', raison: null, equivalents: 0, elevees: 0, universites: 0, pays: {} });
const COURS = [cours('INF2010', 'Structures de données et algorithmes'), cours('INF3405', 'Réseaux informatiques'), cours('LOG1810', 'Structures discrètes')];
const MOTS: Record<string, MotsDuCours> = {
  INF2010: { titre: 'Data Structures and Algorithms', notions: [['arbres et monceaux', 'trees heaps'], ['graphes', 'graphs']], accueil: [['kaist-kr', 'CS.20006', 'Data Structures', 0]] },
  INF3405: { titre: 'Telematics', notions: [['protocole TCP/IP', 'tcp ip']], accueil: [['snu-kr', 'M1522.001', 'Computer Networks', 0], ['lyon-fr', 'R1', 'Marbres et C++', 1]] },
  LOG1810: { titre: 'Discrete Structures', notions: [['graphes', 'graph theory']], accueil: [] },
};
const trouver = (mots: string, garde?: Parameters<typeof chercher>[3]): string[] => chercher(COURS, mots, indexer(MOTS), garde).map(({ cours: c, par }) => `${c.sigle}${par ? ` ${par.genre} ${par.genre === 'notion' ? par.libelle : par.code}` : ''}`);

describe('la recherche de la page « Équivalences »', () => {
  it('met le sigle et le titre d’abord, puis les notions, puis les cours d’accueil', () => {
    expect(trouver('structures')).toEqual(['INF2010', 'LOG1810']);
    expect(trouver('CS.20006 data')).toEqual(['INF2010 accueil CS.20006']);
    expect(trouver('graphes')).toEqual(['INF2010 notion graphes', 'LOG1810 notion graphes']);
  });
  it('le titre anglais compte comme le titre, avant une notion qui répond', () => {
    const deux = [cours('GCH2730', 'Énergie'), cours('MEC1210', 'Thermodynamique')];
    const index = indexer({
      GCH2730: { titre: 'Energy', notions: [['premier principe de la thermodynamique', 'first law of thermodynamics']], accueil: [] },
      MEC1210: { titre: 'Thermodynamics', notions: [], accueil: [['iit-in', 'MEL2011', 'Engineering Thermodynamics', 0]] },
    });
    expect(chercher(deux, 'thermodynamics', index).map((t) => [t.cours.sigle, t.par?.genre])).toEqual([['MEC1210', undefined], ['GCH2730', 'notion']]);
  });
  it('ne regarde ni les accents, ni le pluriel, ni l’ordre des mots', () => {
    expect(trouver('Réseau')).toEqual(['INF3405']);
    expect(trouver('monceau arbre')).toEqual(['INF2010 notion arbres et monceaux']);
    expect(trouver('graph')).toEqual(['INF2010 notion graphes', 'LOG1810 notion graphes']);
  });
  it('un mot doit commencer comme celui qu’on cherche : « arbre » ne trouve pas « marbre »', () => {
    expect(trouver('arbre')).toEqual(['INF2010 notion arbres et monceaux']);
  });
  it('un mot d’une ou deux lettres doit être entier', () => {
    expect(trouver('ip')).toEqual(['INF3405 notion protocole TCP/IP']);
    expect(trouver('c++')).toEqual(['INF3405 accueil R1']);
  });
  it('« IA » cherche l’intelligence artificielle, pas les « matériaux »', () => {
    const deux = [cours('MTR1000', 'Matériaux'), cours('INF8215', 'Méthodes')];
    const index = indexer({ INF8215: { titre: 'Methods', notions: [['Intelligence artificielle : agents', 'agents']], accueil: [] } });
    expect(chercher(deux, 'IA', index).map((t) => t.cours.sigle)).toEqual(['INF8215']);
    expect(chercher(deux, 'mt', index).map((t) => t.cours.sigle)).toEqual(['MTR1000']);
  });
  it('une abréviation se cherche dans les deux langues', () => {
    const un = [cours('INF8175', 'Intelligence artif.: méthodes')];
    const index = indexer({ INF8175: { titre: 'Artificial Intelligence: Methods', notions: [], accueil: [] } });
    for (const mots of ['IA', 'ai']) expect(chercher(un, mots, index)).toEqual([{ cours: un[0], par: null }]);
  });
  it('mêle le sigle et la notion, et lit un code avec ou sans ponctuation', () => {
    expect(trouver('log graphes')).toEqual(['LOG1810 notion graphes']);
    expect(trouver('cs20006')).toEqual(['INF2010 accueil CS.20006']);
    expect(trouver('CS.20006')).toEqual(['INF2010 accueil CS.20006']);
  });
  it('ne montre un cours d’accueil que s’il passe les filtres', () => {
    expect(trouver('network', () => false)).toEqual([]);
    expect(trouver('network', (a) => a.universite === 'snu-kr')).toEqual(['INF3405 accueil M1522.001']);
  });
  it('sans recherche, rend tout ; sans fichier, cherche par sigle et par titre', () => {
    expect(trouver('  ')).toEqual(['INF2010', 'INF3405', 'LOG1810']);
    expect(chercher(COURS, 'inf34', null).map((t) => t.cours.sigle)).toEqual(['INF3405']);
  });
});
