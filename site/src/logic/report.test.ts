import { describe, expect, it } from 'vitest';
import { fixtureData } from '../test/fixtures';
import { ISSUES_URL, pairReportUrl } from './report';

describe('pairReportUrl', () => {
  const university = fixtureData.universities[0]!;
  const poly = fixtureData.polyCourses.find((c) => c.sigle === 'INF3710')!;
  const course = fixtureData.hostCourses[0]!;
  const match = fixtureData.matches[0]!;
  const url = pairReportUrl({ university, poly, course, match, criterionVersion: 'v1' });
  const params = new URL(url).searchParams;

  it('ouvre une nouvelle issue du dépôt public', () => {
    expect(url.startsWith(`${ISSUES_URL}?`)).toBe(true);
  });

  it('pré-remplit université, cours de Poly, cours hôte, niveau et critère', () => {
    expect(params.get('title')).toBe('Erreur sur la paire INF3710 ↔ CSIE3010 (National Taiwan University)');
    const body = params.get('body')!;
    expect(body).toContain('Université : National Taiwan University (`ntu-tw`)');
    expect(body).toContain('Cours de Poly : INF3710');
    expect(body).toContain('Cours d’accueil : CSIE3010, Database Systems');
    expect(body).toContain('Niveau calculé : élevée (contenu couvert à 100 %)');
    expect(body).toContain('Critère : v1');
  });

  it('ne contient aucune donnée personnelle ni la sélection de l’étudiant', () => {
    expect([...params.keys()]).toEqual(['title', 'body']);
    expect(params.get('body')).not.toMatch(/@|choix=|cours=/);
  });
});
