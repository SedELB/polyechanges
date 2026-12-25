import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { type CouvertureUniversite, type CoursPolyResume, developper, type FichierCorrespondancesAbrege, type FichierOptions, type Grille, placeDe } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { CHOIX_VIDE, concentrationRetiree } from '../parcours/parcours';
import { prendre } from './prendre';
import { casesDe, coursDe, emplacementsDe, estLibre, etatOption, grilleAvecChoix, poser } from './auChoix';
import { disposer, trimestresDe } from './disposition';

/** Les vraies grilles du site : chaque case doit pouvoir se remplir avec ce que Poly publie. */
const DONNEES = join(process.cwd(), 'public/data');
const lire = <T>(chemin: string): T => JSON.parse(readFileSync(join(DONNEES, chemin), 'utf8')) as T;
const options = lire<FichierOptions>('options/LOG.json');
const grilles = readdirSync(join(DONNEES, 'grilles/LOG'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'));
/** Celles que l'étape Profil propose. */
const proposees = grilles.filter((f) => !concentrationRetiree(basename(f)));

describe('les grilles publiées', () => {
  it.each(proposees)('%s : un cours coché dans « Équivalences » trouve sa place', (fichier) => {
    const grille = lire<Grille>(`grilles/LOG/${fichier}`);
    const cases = casesDe(grille, options);
    const compares = lire<CoursPolyResume[]>('equivalences.json').filter((c) => c.raison === null).map((c) => c.sigle);
    const connus = compares.filter((s) => grille.cours.some((c) => c.sigle === s) || options.cours.some((c) => c.sigle === s));
    expect(connus.length).toBeGreaterThan(100);
    expect(connus.filter((s) => prendre(grille, cases, options, CHOIX_VIDE, [s]).sansPlace.length > 0)).toEqual([]);
  });

  it('sont toutes là', () => expect(grilles).toHaveLength(28));

  it.each(grilles)('%s : chaque case se remplit, au même endroit, sans allonger la grille', (fichier) => {
    const grille = lire<Grille>(`grilles/LOG/${fichier}`);
    const cases = casesDe(grille, options);
    expect(new Set(cases.map((c) => c.cle)).size).toBe(cases.length);
    const vide = disposer(grille);
    let choix = CHOIX_VIDE;
    for (const { cle, rang } of emplacementsDe(grille)) {
      const c = cases.find((x) => x.cle === cle)!;
      const orientation = c.orientations.length === 1 ? c.orientations[0] : c.orientations.find((o) => o.nom === choix.orientation) ?? c.orientations.find((o) => o.listes.some((l) => l.sigles.length > 0));
      const listes = orientation?.listes ?? c.listes;
      if (listes.length === 0) {
        // La seule case sans liste officielle.
        expect(c.section.libelle).toContain('Baccalauréat-maîtrise intégré');
        continue;
      }
      const affichee = grilleAvecChoix(grille, options, choix);
      const cours = listes.flatMap((l) => coursDe(l, options, c.exclus)).find((o) => etatOption(o.sigle, { cle, rang }, affichee).etat === 'possible');
      if (cours) choix = poser(choix, c, cours, orientation?.nom ?? null, rang);
      // Les cases d'une autre orientation, déjà vidée de ses cours, peuvent manquer de cours libres.
      else expect(c.orientations.length, `${cle} ${rang}`).toBeGreaterThan(0);
    }
    const plein = disposer(grilleAvecChoix(grille, options, choix));
    const places = (d: typeof plein) => d.noeuds.map((n) => [n.emplacement?.id ?? n.cours?.sigle, n.x, n.y]);
    expect(places(plein)).toEqual(places(vide));
    expect(plein.noeuds.some((n) => n.emplacement?.cours)).toBe(vide.noeuds.some((n) => n.emplacement));
  });

  it.each(proposees)('%s : aucun trimestre vide ni plus haut que l’écran, l’été dans l’hiver qui le précède', (fichier) => {
    const colonnes = trimestresDe(lire<Grille>(`grilles/LOG/${fichier}`));
    expect(colonnes.map((c) => c.trimestre)).toEqual(Array.from({ length: 8 }, (_, i) => (i % 2 ? 'hiver' : 'automne')));
    for (const c of colonnes) {
      expect(c.elements.length, c.titre).toBeGreaterThanOrEqual(3);
      expect(c.elements.length, c.titre).toBeLessThanOrEqual(8);
    }
  });

  it.each(proposees)('%s : aucun cours en double sous un sigle anglais, et deux cours libres dans une concentration', (fichier) => {
    const grille = lire<Grille>(`grilles/LOG/${fichier}`);
    const sigles = grille.cours.map((c) => c.sigle);
    expect(sigles.filter((s) => s.endsWith('E') && sigles.includes(s.slice(0, -1)))).toEqual([]);
    const libres = casesDe(grille, options).filter((c) => c.libre).map((c) => c.cle);
    expect(emplacementsDe(grille).filter((e) => libres.includes(e.cle))).toHaveLength(basename(fichier) === 'classique.json' ? 0 : 2);
  });

  it.each(proposees)('%s : un cours de la concentration n’est pas proposé comme cours au choix', (fichier) => {
    const cases = casesDe(lire<Grille>(`grilles/LOG/${fichier}`), options);
    const concentration = cases.filter((c) => c.section.type === 'specialises').flatMap((c) => c.listes.flatMap((l) => l.sigles));
    for (const c of cases.filter((x) => x.section.type === 'choix')) {
      const proposes = c.listes.flatMap((l) => coursDe(l, options, c.exclus)).map((o) => o.sigle);
      // Une case suit la liste courte de Poly ; les autres acceptent tout cours du baccalauréat.
      expect(proposes.length, c.cle).toBeGreaterThan(c.listes.some(estLibre) ? 10 : 3);
      expect(proposes.filter((s) => concentration.includes(s))).toEqual([]);
    }
  });
});

describe('les cours au choix par université', () => {
  const couverture = lire<Record<string, CouvertureUniversite>>('couverture.json');
  const comparees = Object.entries(couverture).filter(([, c]) => c.cours > 0);

  it('le nombre annoncé avant d’ouvrir la page est celui des équivalents qu’elle montre', () => {
    for (const [id, { sigles }] of comparees) {
      const paires = ['correspondances', 'correspondances-choix'].flatMap(
        (d) => developper(lire<FichierCorrespondancesAbrege>(`${d}/${id}.json`)).correspondances,
      );
      expect([...new Set(paires.filter((p) => placeDe(p) === 'equivalente').map((p) => p.sigle))].sort(), id).toEqual([...sigles].sort());
    }
  });
});
