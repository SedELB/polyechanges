import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type CouvertureUniversite, developper, type FichierCorrespondancesAbrege, type FichierOptions, type Grille, placeDe } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { blocsFaisables, etatFaisable } from '../correspondance/faisables';
import { CHOIX_VIDE } from '../parcours/parcours';
import { casesDe, coursDe, creditsPoses, etatOption, grilleAvecChoix, poser } from './auChoix';
import { disposer } from './disposition';

/** Les vraies grilles du site : chaque case doit pouvoir se remplir avec ce que Poly publie. */
const DONNEES = join(process.cwd(), 'public/data');
const lire = <T>(chemin: string): T => JSON.parse(readFileSync(join(DONNEES, chemin), 'utf8')) as T;
const options = lire<FichierOptions>('options/LOG.json');
const grilles = readdirSync(join(DONNEES, 'grilles/LOG'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'));

describe('les grilles publiées', () => {
  it('sont toutes là', () => expect(grilles).toHaveLength(28));

  it.each(grilles)('%s : chaque case se reconnaît et se remplit', (fichier) => {
    const grille = lire<Grille>(`grilles/LOG/${fichier}`);
    const cases = casesDe(grille, options);
    expect(new Set(cases.map((c) => c.cle)).size).toBe(cases.length);
    for (const c of cases) {
      const listes = [...c.listes, ...c.orientations.flatMap((o) => o.listes)];
      if (listes.length === 0) {
        // La seule case sans liste officielle.
        expect(c.section.libelle).toContain('Baccalauréat-maîtrise intégré');
        continue;
      }
      let choix = CHOIX_VIDE;
      const orientation = c.orientations.find((o) => o.listes.some((l) => coursDe(l, options).length > 0));
      for (const cours of (orientation?.listes ?? c.listes).flatMap((l) => coursDe(l, options))) {
        const affichee = grilleAvecChoix(grille, options, choix);
        if (etatOption(cours.sigle, c, affichee).etat === 'possible') choix = poser(choix, c, cours, orientation?.nom ?? null);
      }
      const affichee = grilleAvecChoix(grille, options, choix);
      expect(creditsPoses(affichee, c.cle), c.cle).toBeGreaterThanOrEqual(c.section.credits ?? 0);
      const places = disposer(affichee).noeuds.filter((n) => n.genre === 'cours' && n.cours.case === c.cle);
      expect(places.length > 0).toBe(c.section.position !== null);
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

  it.each(grilles)('%s : tout cours faisable a une case', (fichier) => {
    const grille = lire<Grille>(`grilles/LOG/${fichier}`);
    const cases = casesDe(grille, options);
    const couverts = new Set(comparees.flatMap(([, c]) => c.sigles));
    const blocs = blocsFaisables(cases, options, grille, couverts, CHOIX_VIDE);
    expect(blocs.length).toBeGreaterThan(1);
    for (const b of blocs) for (const c of b.cours) expect(etatFaisable(c, b, options, grille).etat, `${b.titre} ${c.sigle}`).toBe('possible');
  });
});
