import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOSSIER_TRANSCRIPTIONS, PROGRAMME_ACTIF, REGISTRE_GRILLES } from '../config.js';
import { controlerGrille } from './controle.js';
import { coursPageLog } from './fixtures/pageLog.js';
import { grillesTranscrites, plusComplet } from './grilles.js';
import { lireRegistre } from './registreGrilles.js';
import { ecartsDeTotaux, heuresContrat, lireTranscription, METHODE, versGrille } from './transcription.js';

// Les vraies transcriptions (data/mvp/transcriptions/LOG) et les cours de la page officielle (extrait versionné).
const registre = lireRegistre(REGISTRE_GRILLES).grilles;
const page = coursPageLog();
const transcription = (cohorte: string, concentration: string) =>
  lireTranscription(join(DOSSIER_TRANSCRIPTIONS, cohorte, `${concentration}.json`));
const pdf = (cohorte: string, concentration: string) =>
  registre.find((g) => g.cohorte === cohorte && g.concentration === concentration)!;

describe('transcriptions des grilles LOG', () => {
  const { grilles } = grillesTranscrites(registre, DOSSIER_TRANSCRIPTIONS, PROGRAMME_ACTIF, page);

  it('donnent une grille par entrée du registre, sourcée par l’URL du PDF', () => {
    expect(grilles).toHaveLength(registre.length);
    for (const [i, g] of grilles.entries()) {
      expect(g.pdf).toEqual({ url: registre[i]!.url, consulteLe: registre[i]!.consulteLe });
      expect(g.cours.length).toBeGreaterThan(30);
      const t = transcription(g.cohorte, g.concentration);
      expect(t.methode).toBe(METHODE);
      expect(t.sha256).toBe(registre[i]!.sha256);
    }
  });

  it('refuse une transcription qui ne porte pas sur la copie du registre', () => {
    const t = { ...transcription('A2026-H2027', 'classique'), sha256: '0'.repeat(64) };
    expect(() => versGrille(t, registre, 'LOG')).toThrow(/copie du registre/);
  });

  it('lit LOG3900 2026-2027 comme sur le PDF : 4 cr., 1.5-6-4.5, PRE LOG2995, CO LOG3005 et LOG3000', () => {
    const g = grilles.find((x) => x.cohorte === 'A2026-H2027' && x.concentration === 'classique')!;
    expect(g.cours.find((c) => c.sigle === 'LOG3900')).toMatchObject({
      credits: 4,
      heures: '1.5-6-4.5',
      position: { annee: 3, trimestre: 'hiver' },
      prealables: [{ type: 'cours', sigles: ['LOG2995'] }],
      corequis: [
        { type: 'cours', sigles: ['LOG3005'] },
        { type: 'cours', sigles: ['LOG3000'] },
      ],
    });
  });

  it('additionne cours et sections au total de chaque en-tête 2025-2027, sauf la colonne du stage (0 cr. affiché)', () => {
    for (const g of registre.filter((x) => x.cohorte >= 'A2025')) {
      const ecarts = ecartsDeTotaux(transcription(g.cohorte, g.concentration));
      expect(ecarts.every((e) => /ETE$/.test(e.colonne) && e.entete === 0 && e.somme === 9)).toBe(true);
    }
  });

  it('laisse null les crédits du stage que les grilles 2022-2024 ne donnent pas', () => {
    for (const g of grilles.filter((x) => x.cohorte < 'A2025')) {
      const stage = g.cours.find((c) => /^STG?01-LOG$/.test(c.sigle))!;
      expect(stage.credits).toBeNull();
      expect(stage.position).toEqual({ annee: 2, trimestre: 'ete', libelle: null });
    }
  });

  it('garde la source de la Classique pour un cours que la grille reprend en y renvoyant', () => {
    const g = grilles.find((x) => x.cohorte === 'A2024-H2025' && x.concentration === 'multimedia')!;
    expect(g.cours.find((c) => c.sigle === 'INF1007')!.source.url).toBe(pdf('A2024-H2025', 'classique').url);
    expect(g.cours.find((c) => c.sigle === 'INF2705')!.source.url).toBe(pdf('A2024-H2025', 'multimedia').url);
  });

  it('préfixe les sections propres à une orientation thématique par son nom', () => {
    const g = grilles.find((x) => x.cohorte === 'A2026-H2027' && x.concentration === 'orientations-thematiques')!;
    expect(g.sectionsVides.filter((s) => s.libelle.startsWith('Génie énergétique — '))).toHaveLength(3);
  });
});

describe('heuresContrat', () => {
  it('enlève les espaces et met un point décimal', () => {
    expect(heuresContrat('3 - 1.5 - 4.5')).toBe('3-1.5-4.5');
    expect(heuresContrat('3-1,5-4,5')).toBe('3-1.5-4.5');
    expect(heuresContrat(null)).toBeNull();
  });
});

describe('controlerGrille', () => {
  it('note les écarts avec la page officielle sans corriger la grille', () => {
    const ecarts = controlerGrille(transcription('A2026-H2027', 'classique'), page);
    expect(ecarts).toContainEqual(expect.objectContaining({ sigle: 'LOG2995', champ: 'absent de la page' }));
    expect(ecarts).toContainEqual(expect.objectContaining({ sigle: 'LOG3005A', champ: 'PRE', grille: 'LOG3005I', page: '(vide)' }));
    expect(ecarts.some((e) => e.sigle === 'LOG3420' || e.sigle === 'INF1015')).toBe(false);
  });

  it('ne contrôle pas deux fois un cours repris d’une autre grille', () => {
    expect(controlerGrille(transcription('A2024-H2025', 'securite-et-mobilite-en-logiciel'), page)).toEqual([]);
  });
});

describe('le titre complet d’un cours', () => {
  it('vient de la page du programme, sauf quand elle abrège plus que la grille', () => {
    expect(plusComplet('Fichiers et bases de données', 'Fichiers et bases de donn.')).toBe(true);
    expect(plusComplet('Anal. et conc. des interfaces utilisateurs', 'Conc. des interfaces utilisat.')).toBe(true);
    expect(plusComplet('Méthod. de dévelop. et conc. d’applic. Web', 'Méth. développ. conception applications Web')).toBe(false);
    expect(plusComplet('Ateliers en CÉO', 'Ateliers de communication écrite et orale')).toBe(false);
    expect(plusComplet('Infographie', 'Infographie')).toBe(false);
  });
});
