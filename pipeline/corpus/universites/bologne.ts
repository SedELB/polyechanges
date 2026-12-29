/** Bologne : une fiche par cours, reçue de la recherche du catalogue (cours en anglais, quatre domaines). */
import type { Copies } from '../copies.js';
import { etiquettes, ficheDeCours, lignesDe, nomsDe, rubriques, sansDoublon } from '../fiche.js';
import type { Cours, Offre } from '../modele.js';
import { nombre } from '../page.js';

const BOLOGNE = 'universita-di-bologna-it';
const RUBRIQUES = etiquettes({
  objectifs: 'Learning outcomes',
  description: 'Course contents',
  manuels: 'Readings/Bibliography',
  methode: 'Teaching methods',
  evaluation: 'Assessment methods',
  prealables: 'Prerequisites|Prior knowledge',
  rien: 'Teaching tools|Links to further information|Office hours|SDGs|Students with learning disorders and\\or temporary or permanent disabilities|Students with learning disorders and/or temporary or permanent disabilities',
});
const MOIS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** « from Sep 14, 2026 to Dec 18, 2026 » : les semestres où le cours se donne. Un cours d'un an est aux deux. */
export function semestresBologne(lignes: readonly string[]): string[] {
  const vus = new Set<string>();
  for (const l of lignes) {
    const m = /^from (\w{3})\w* \d+, (\d{4}) to (\w{3})\w* \d+, (\d{4})$/.exec(l);
    if (!m) continue;
    const [de, a] = [Number(m[2]) * 12 + MOIS.indexOf(m[1]!), Number(m[4]) * 12 + MOIS.indexOf(m[3]!)];
    // Les cours d'automne finissent parfois en janvier.
    if (de < 2027 * 12) vus.add('2026-3');
    if (a >= 2027 * 12 + 2) vus.add('2027-1');
  }
  return [...vus].sort();
}

const champ = (lignes: readonly string[], nom: string): string | undefined => lignes.find((l) => l.startsWith(`- ${nom}: `))?.slice(nom.length + 4);
/** « Second cycle degree programme (LM) in Energy Engineering (cod. 6717) » */
const DIPLOME = /^(First|Second|Single) cycle degree programme \((\w+)\) in (.+?) \(cod\. \w+\)$/;

const lignesFiche = (corps: Buffer): string[] => {
  const l = lignesDe(corps.toString('utf8'));
  const i = l.findIndex((x, j) => /^Academic Year \d{4}\/\d{4}$/.test(x) && / - /.test(l[j - 1] ?? ''));
  return i > 0 ? l.slice(i - 1, l.indexOf('Follow us on:', i) > 0 ? l.indexOf('Follow us on:', i) : undefined) : [];
};

export const lireBologne = (copies: Copies): Cours[] => {
  const cours: Cours[] = [];
  for (const c of copies.toutes('page/')) {
    const l = lignesFiche(c.corps);
    const [, code, titre] = /^([A-Z\d]+) - (.+)$/.exec(l[0] ?? '') ?? [];
    if (!code || l[1] !== 'Academic Year 2026/2027' || !/English/.test(champ(l, 'Language') ?? '')) continue;
    const diplome = DIPLOME.exec(champ(l, 'Course') ?? '') ?? l.map((x) => DIPLOME.exec(x)).find(Boolean);
    cours.push(ficheDeCours({
      universite: BOLOGNE, code, titreEn: titre!.replace(/^"(.*)"$/, '$1'), departement: diplome?.[3] ?? null, credits: nombre(champ(l, 'Credits')),
      niveau: diplome?.[1] === 'Second' ? 'cycles-superieurs' : 'premier-cycle', langues: ['en'],
      offres: semestresBologne(l).map((session): Offre => ({ session, sections: 1, sectionsEnAnglais: 1 })), ouvertEchange: true,
    }, rubriques(l, RUBRIQUES), c));
  }
  return sansDoublon(cours);
};
export const professeursBologne = (copies: Copies): string[] =>
  copies.toutes('page/').flatMap((c) => lignesFiche(c.corps).flatMap((l) => nomsDe(/^(?:- Lecturers?: |See the website of )(.+)$/.exec(l)?.[1]?.replace(/\([^)]*\)/g, ''))));
