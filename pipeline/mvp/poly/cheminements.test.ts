import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { identifiant } from '../commun.js';
import { dernieresCohortes, lireCheminements, versCohortes } from './cheminements.js';

const PAGE = 'https://www.polymtl.ca/programmes/programmes/bc-logiciel';
const extrait = readFileSync('pipeline/mvp/poly/fixtures/cheminement-LOG.html', 'utf8');

describe('lireCheminements (extrait réel de la page LOG)', () => {
  const cohortes = lireCheminements(extrait, PAGE);

  it('lit les cohortes dans l’ordre de la page, la plus récente d’abord', () => {
    expect(cohortes.map((c) => c.id).slice(0, 6)).toEqual([
      'A2026-H2027',
      'A2025-H2026',
      'A2024-H2025',
      'A2023-H2024',
      'A2022-H2023',
      'A2021-H2022',
    ]);
    expect(cohortes[0].libelle).toBe("Année d'admission A2026-H2027");
  });

  it('garde les 5 dernières cohortes et toutes leurs concentrations publiées', () => {
    const cinq = dernieresCohortes(cohortes, 5);
    expect(cinq.map((c) => c.id)).toEqual(['A2026-H2027', 'A2025-H2026', 'A2024-H2025', 'A2023-H2024', 'A2022-H2023']);
    expect(cinq.map((c) => c.grilles.length)).toEqual([5, 5, 6, 6, 6]);
    expect(cinq[0].grilles.map((g) => g.nom)).toEqual([
      'Classique',
      'Multimédia',
      'I.A. et science des données',
      'Sécurité et mobilité en logiciel',
      'Orientations thématiques',
    ]);
    expect(cinq[2].grilles.map((g) => g.nom)).toContain('Orientations - Axes de spécialité');
    expect(cinq[4].grilles.map((g) => g.nom)).toContain('Orientations de spécialité');
  });

  it('rend des adresses absolues valides (espace encodé, &amp; décodé)', () => {
    const multi = cohortes[0].grilles.find((g) => g.nom === 'Multimédia');
    expect(multi?.url).toBe(
      'https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/etudes-web/documentLibrary/cheminement/bac/logiciel/Log26_%20MULTI.pdf?guest=true',
    );
    const ancienne = cohortes.find((c) => c.id === 'A2020-H2021')?.grilles[0];
    expect(ancienne?.url).toMatch(/Log20a_CLASS\.pdf\?a=true&guest=true$/);
  });

  it('refuse une page sans section Cheminement', () => {
    expect(() => lireCheminements('<html><body><p>rien</p></body></html>', PAGE)).toThrow(/Cheminement/);
  });
});

describe('identifiant', () => {
  it('tire un identifiant de fichier d’un nom publié', () => {
    expect(identifiant('I.A. et science des données')).toBe('i-a-et-science-des-donnees');
    expect(identifiant('Orientations - Axes de spécialité')).toBe('orientations-axes-de-specialite');
    expect(identifiant('Multimédia')).toBe('multimedia');
  });
  it('refuse un nom vide', () => {
    expect(() => identifiant(' - ')).toThrow();
  });
});

describe('versCohortes', () => {
  it('donne les concentrations publiées de chaque cohorte, avec la page du programme comme source', () => {
    const [derniere] = versCohortes(dernieresCohortes(lireCheminements(extrait, PAGE), 1), {
      url: PAGE,
      consulteLe: '2026-11-26',
    });
    expect(derniere.id).toBe('A2026-H2027');
    expect(derniere.concentrations[2]).toEqual({ id: 'i-a-et-science-des-donnees', nom: 'I.A. et science des données' });
    expect(derniere.source).toEqual({ url: PAGE, consulteLe: '2026-11-26' });
  });
});
