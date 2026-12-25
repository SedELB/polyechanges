import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOSSIER_COLLECTE_HOTES, DOSSIER_SORTIE } from '../config.js';
import { LIEN_DE_REUNION, sansAdresse, sansLienDeReunion } from './reprise.js';

describe('liens vers une salle de cours en ligne', () => {
  it('retire l’adresse et garde le reste du texte', () => {
    expect(sansLienDeReunion('Online (09:30)\nLink: https://meet.google.com/abc-defg-hij\n1. Sensors')).toBe('Online (09:30)\nLink:\n1. Sensors');
    expect(sansLienDeReunion('Join https://nycu.zoom.us/j/123?pwd=x now')).toBe('Join now');
  });

  it('retire la phrase qui donne un courriel, et garde les autres', () => {
    expect(sansAdresse('Node.js basics. Ask help.desk@exemple.test for v2.0 access. Then graphs.')).toBe('Node.js basics. Then graphs.');
    expect(sansAdresse('Email a@b.test\nTopics: sorting')).toBe('\nTopics: sorting');
    expect(sansAdresse('Recall, i.e. R@k metrics')).toBe('Recall, i.e. R@k metrics');
  });

  it('garde les autres liens', () => {
    const texte = 'Slides: https://www.youtube.com/playlist?list=PL1';
    expect(sansLienDeReunion(texte)).toBe(texte);
  });

  it.each([DOSSIER_COLLECTE_HOTES, 'data/catalogue', DOSSIER_SORTIE])('aucun dans %s', (dossier) => {
    const fichiers = readdirSync(dossier, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'));
    expect(fichiers.length).toBeGreaterThan(0);
    expect(fichiers.filter((f) => readFileSync(join(dossier, f), 'utf8').search(LIEN_DE_REUNION) >= 0)).toEqual([]);
  });
});
