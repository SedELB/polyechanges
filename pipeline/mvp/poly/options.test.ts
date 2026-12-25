import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FICHIERS, type FichierOptions, type Grille } from '../../../shared/mvp/index.js';
import { loadCriterion } from '../../criterion/loadCriterion.js';
import { CRITERE, DOSSIER_SORTIE, NOTIONS_AJOUTEES, PAGE_LOG, PROGRAMME_ACTIF, REGISTRE_GRILLES } from '../config.js';
import { vraiePageLog } from './fixtures/pageLog.js';
import { lireNotionsAjoutees } from './notions.js';
import { anneeDesListes, coursDesListes, lireListes, listesDeSection, listesDesSections } from './options.js';
import { lirePageCours } from './pageCours.js';
import { lireRegistre } from './registreGrilles.js';

const cours = (sigle: string): string => `<tr class="titre"><td class="sigle">${sigle}<br><div>x</div></td></tr>`;
const ligne = (t: string): string => `<tr class="titre"><td class="titre" colspan="7">${t}</td></tr>`;
const h2 = (t: string): string => `<h2 class="field-titre-groupe toggle">${t}</h2>`;
const h3 = (t: string): string => `<h3 class="field-titre-sous-groupe toggle">${t}</h3>`;
const table = (...l: string[]): string => `<table><tbody>${l.join('')}</tbody></table>`;

/** La forme de la page de Poly, en petit. */
const PAGE = [
  h2('Filière classique (93 crédits)'),
  table(cours('INF1007')),
  '<h3 class="field-sous-titre">3 crédits parmi les cours suivants</h3>',
  table(cours('PHS1101')),
  h2('Orientations thématiques (12 crédits)'),
  h3('2. Innovation (12 crédits)'),
  table(
    ligne('Cours obligatoires (6 crédits)'), cours('IND8137A'), ligne('et un des deux cours suivants :'), cours('IND8710'), cours('IND8711'),
    ligne('Cours à option (6 crédits parmi les suivants)'), cours('IND8108'), ligne("- Cours d'une autre université à faire approuver 3"),
  ),
  h3('6. Technologies de l’information pour ingénieurs (12 crédits)'),
  table(cours('LOG3000')),
  h3('7. Génie énergétique ( 12 crédits)'),
  table(ligne('Cours au choix ( 6 à 9 crédits ) :'), cours('ENE8220'), ligne('Étudiant en génie civil : cours au choix ( 0 à 3 crédits) :'), cours('CIV8310')),
  h2('Concentrations (27 crédits)'),
  h3('Multimédia (27 crédits)'),
  table(ligne('Cours au choix (12 crédits)'), cours('INF8770'), ligne('Cours au choix (6 crédits) - cours du baccalauréat offerts à Polytechnique - cours hors établissement')),
].join('');

describe('lireListes', () => {
  const listes = lireListes(PAGE);

  it('lit chaque liste avec son groupe et son intitulé, sans les cours obligatoires de la filière', () => {
    expect(listes.map((l) => [l.id, l.intitule, l.sigles])).toEqual([
      ['filiere-classique-1', '3 crédits parmi les cours suivants', ['PHS1101']],
      ['innovation-1', 'Cours obligatoires (6 crédits)', ['IND8137A']],
      ['innovation-2', 'et un des deux cours suivants', ['IND8710', 'IND8711']],
      ['innovation-3', 'Cours à option (6 crédits parmi les suivants)', ['IND8108']],
      ['genie-energetique-1', 'Cours au choix ( 6 à 9 crédits )', ['ENE8220']],
      ['multimedia-1', 'Cours au choix (12 crédits)', ['INF8770']],
      ['multimedia-2', 'Cours au choix (6 crédits)', []],
    ]);
  });

  it('garde les choix sans sigle tels que publiés', () => {
    expect(listes[3]!.autres).toEqual(["Cours d'une autre université à faire approuver"]);
    expect(listes[6]!.autres).toEqual(['cours du baccalauréat offerts à Polytechnique', 'cours hors établissement']);
  });

  it('laisse de côté l’orientation interdite aux étudiants de LOG et les listes d’autres programmes', () => {
    expect(listes.flatMap((l) => l.sigles)).not.toContain('LOG3000');
    expect(listes.flatMap((l) => l.sigles)).not.toContain('CIV8310');
  });

  it('relie une section à ses listes, avec la suite « un des deux cours »', () => {
    const de = (type: 'choix' | 'orientations' | 'specialises', libelle: string, concentration = 'orientations-thematiques') =>
      listesDeSection({ type, libelle }, concentration, listes);
    expect(de('orientations', "Innovation — Cours obligatoires d'orientation — Suggestion: 3 / 6 cr.")).toEqual(['innovation-1', 'innovation-2']);
    expect(de('orientations', "Innovation — Cours à option d'orientation — Suggestion: 3 / 6 cr.")).toEqual(['innovation-3']);
    expect(de('choix', 'Génie énergétique — Cours au choix (6 à 9 crédits) — Suggestion: 6 / 9 cr.')).toEqual(['genie-energetique-1']);
    expect(de('choix', '3 cr. au choix')).toEqual(['filiere-classique-1']);
    expect(de('specialises', 'Cours à option de concentration — Suggestion: 6 / 12 cr.', 'multimedia')).toEqual(['multimedia-1']);
    expect(de('choix', '6 cr. au choix', 'multimedia')).toEqual(['multimedia-2']);
    expect(de('orientations', 'Baccalauréat-maîtrise intégré (12 cr.)')).toEqual([]);
  });

  it('lit l’année des listes, et refuse d’en deviner une', () => {
    expect(anneeDesListes('<div>Automne 2026</div><div>Hiver 2027</div>')).toBe('2026-2027');
    expect(() => anneeDesListes('Automne 2026, Automne 2025')).toThrow(/incertaine/);
  });
});

describe('fichier publié (options/LOG.json)', () => {
  const lire = <T,>(chemin: string): T => JSON.parse(readFileSync(join(DOSSIER_SORTIE, chemin), 'utf8')) as T;
  const f = lire<FichierOptions>(FICHIERS.options(PROGRAMME_ACTIF));
  const grilles = lireRegistre(REGISTRE_GRILLES).grilles.map((g) => lire<Grille>(FICHIERS.grille(PROGRAMME_ACTIF, g.cohorte, g.concentration)));

  it('couvre chaque section vide des 28 grilles ; une seule n’a pas de liste publiée', () => {
    expect(grilles).toHaveLength(28);
    expect(f.sections).toEqual(listesDesSections(grilles, f.listes));
    expect(f.sections.filter((s) => s.listes.length === 0).map((s) => s.libelle)).toEqual([
      'Baccalauréat-maîtrise intégré — Baccalauréat-maîtrise intégré (12 cr.)',
    ]);
  });

  it('donne la fiche de chaque cours listé, sans exigence non lue passée sous silence', () => {
    expect(new Set(f.cours.map((c) => c.sigle))).toEqual(new Set(f.listes.flatMap((l) => l.sigles)));
    for (const c of f.cours) {
      expect(c.titre, c.sigle).not.toBe('');
      expect(c.credits, c.sigle).toBeGreaterThan(0);
      expect(c.lien, c.sigle).toMatch(/^https:\/\/www\.polymtl\.ca\//);
    }
  });

  it('compare chaque cours des filières et du bloc de 3 crédits, sauf les projets finaux', () => {
    const horsOrientation = new Set(f.listes.filter((l) => !/^\d+\./.test(l.groupe)).flatMap((l) => l.sigles));
    const nonCompares = f.cours.filter((c) => horsOrientation.has(c.sigle) && c.comparaison !== 'comparee');
    expect(nonCompares.map((c) => [c.sigle, c.comparaison])).toEqual(
      ['ING8971', 'LOG8970', 'LOG8975', 'LOG8980', 'LOG8985'].map((s) => [s, 'projet-ou-stage']),
    );
  });

  it('cite la page enregistrée', () => {
    expect(f.source).toEqual({ url: PAGE_LOG.url, consulteLe: PAGE_LOG.consulteLe });
    expect(f.annee).toBe('2026-2027');
  });

  const page = vraiePageLog();
  it.skipIf(page === null)('est bien ce que publie la vraie page', () => {
    const listes = lireListes(page!);
    expect(f.listes).toEqual(listes);
    expect(f.cours).toEqual(coursDesListes(listes, lirePageCours(page!, PAGE_LOG.url), loadCriterion(CRITERE).notions, lireNotionsAjoutees(NOTIONS_AJOUTEES)).cours);
  });
});
