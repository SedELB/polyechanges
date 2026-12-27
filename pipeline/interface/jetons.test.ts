import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Le système de design du site tient dans `web/src/styles.css`. Ces tests lisent les feuilles de style : aucune valeur
 * en dur dans les écrans, des échelles régulières, et des contrastes suffisants dans les deux thèmes (WCAG 2.2 AA).
 */
const RACINE = fileURLToPath(new URL('../../web/src/', import.meta.url));
const SYSTEME = readFileSync(join(RACINE, 'styles.css'), 'utf8');
const sansCommentaires = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const jetons = new Map(
  [...sansCommentaires(SYSTEME).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()] as const).reverse(),
);
const jeton = (nom: string): string => {
  const v = jetons.get(nom);
  if (v === undefined) throw new Error(`jeton absent : ${nom}`);
  return v;
};
const enPx = (rem: string) => Number.parseFloat(rem) * 16;

/** Les styles de chaque écran : fichiers `.css` et blocs `styles` des composants. */
const ecrans = readdirSync(join(RACINE, 'app'), { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.(css|ts)$/.test(f) && !f.endsWith('.spec.ts'))
  .flatMap((f) => {
    const texte = readFileSync(join(RACINE, 'app', f), 'utf8');
    const css = f.endsWith('.css') ? texte : (/styles: `([\s\S]*?)`/.exec(texte)?.[1] ?? '');
    return css === '' ? [] : [{ fichier: relative(RACINE, join(RACINE, 'app', f)).replaceAll('\\', '/'), css: sansCommentaires(css) }];
  });

const declarations = ecrans.flatMap(({ fichier, css }) =>
  [...css.matchAll(/(?<=[{;]\s*)([a-z-]+):\s*([^;{}]+);/g)].map((m) => ({ fichier, propriete: m[1], valeur: m[2].trim() })),
);
/** Les déclarations d'une famille de propriétés dont la valeur, jetons retirés, contient encore `interdit`. */
const enDur = (propriete: RegExp, interdit: RegExp): string[] =>
  declarations
    .filter((d) => propriete.test(d.propriete) && interdit.test(d.valeur.replace(/var\(--[\w-]+\)/g, '')))
    .map((d) => `${d.fichier} : ${d.propriete}: ${d.valeur}`);

const LONGUEUR = /(?<![\w.])-?(?:\d*\.)?\d+(px|rem|em|ch|vw|vh)\b/;

describe('aucune valeur en dur dans les écrans', () => {
  it('lit bien les écrans', () => {
    expect(ecrans.length).toBeGreaterThan(12);
    expect(declarations.length).toBeGreaterThan(300);
  });

  it('couleurs', () => {
    const NOMMEES = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|white|black|red|green|blue|gr[ae]y)\b/i;
    expect(enDur(/./, NOMMEES)).toEqual([]);
  });

  it('tailles de texte', () => {
    expect(enDur(/^(font-size|font)$/, LONGUEUR)).toEqual([]);
  });

  it('espacements', () => {
    expect(enDur(/^(gap|row-gap|column-gap|margin.*|padding.*)$/, LONGUEUR)).toEqual([]);
  });

  it('rayons', () => {
    expect(enDur(/^border.*-radius$/, LONGUEUR)).toEqual([]);
  });

  it('ombres : une ombre écrite sur place n’est qu’un trait net (sans flou)', () => {
    expect(enDur(/^box-shadow$/, /(?:^|,)\s*(?:inset\s+)?(?:-?[\d.]+(?:px|rem)?\s+){2}(?!0\s)[\d.]/)).toEqual([]);
  });

  it('durées et courbes', () => {
    expect(enDur(/^(transition|animation).*$/, /\b[\d.]+m?s\b|ease|cubic-bezier/)).toEqual([]);
  });

  it('seuils d’écran en em, pour suivre la taille de texte choisie dans le navigateur', () => {
    const seuils = [SYSTEME, ...ecrans.map((e) => e.css)].flatMap((css) => [...css.matchAll(/\((?:min|max)-width: ([^)]+)\)/g)].map((m) => m[1]));
    expect([...new Set(seuils)].sort()).toEqual(['47.99em', '48em', '64em', '80em']);
  });

  it('n’emploie que des jetons qui existent', () => {
    const locaux = new Set(ecrans.flatMap(({ css }) => [...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1])));
    const employes = ecrans.flatMap(({ css }) => [...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
    expect([...new Set(employes)].filter((n) => !jetons.has(n) && !locaux.has(n))).toEqual([]);
  });
});

describe('échelles', () => {
  it('texte : rapport 1,25', () => {
    const tailles = ['petit', 'corps', 'sous-titre', 'titre-3', 'titre-2', 'titre-1'].map((n) => enPx(jeton(`--t-${n}`)));
    expect(tailles).toEqual([13, 16, 20, 25, 31, 39]);
    tailles.slice(1).forEach((t, i) => expect(t / tailles[i]).toBeCloseTo(1.25, 1));
  });

  it('espacement : 4 à 64 px', () => {
    expect(Array.from({ length: 8 }, (_, i) => enPx(jeton(`--e${i + 1}`)))).toEqual([4, 8, 12, 16, 24, 32, 48, 64]);
  });

  it('cible tactile d’au moins 44 px', () => {
    expect(enPx(jeton('--cible'))).toBeGreaterThanOrEqual(44);
  });

  it('durées : 150, 300 et 400 ms', () => {
    expect(['court', 'moyen', 'long'].map((n) => jeton(`--d-${n}`))).toEqual(['150ms', '300ms', '400ms']);
  });
});

type Rvb = [number, number, number];
const THEMES = ['clair', 'sombre'] as const;

function couleur(nom: string, theme: (typeof THEMES)[number]): Rvb {
  const m = /^light-dark\((#\w+),\s*(#\w+)\)$/.exec(jeton(nom));
  if (!m) throw new Error(`${nom} n'a pas une couleur par thème`);
  const hex = theme === 'clair' ? m[1] : m[2];
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Rvb;
}
/** `color-mix(in srgb, a p, b)`. */
const melange = (a: Rvb, p: number, b: Rvb): Rvb => a.map((v, i) => v * p + b[i] * (1 - p)) as Rvb;
function luminance(c: Rvb): number {
  const [r, v, b] = c.map((x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}
function contraste(a: Rvb, b: Rvb): number {
  const [haut, bas] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (haut + 0.05) / (bas + 0.05);
}

describe('le mouvement ne casse pas la mise en page', () => {
  /** Les règles d'une feuille : sélecteur, puis déclarations. */
  const regles = (css: string) => [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map((m) => ({ selecteur: m[1].trim(), corps: m[2] }));

  it('un nom de transition ne va qu’à un seul élément : porté deux fois, le navigateur annule tout le passage', () => {
    const nommes = [{ css: sansCommentaires(SYSTEME) }, ...ecrans]
      .flatMap(({ css }) => regles(css))
      .filter(({ corps }) => /view-transition-name:(?!\s*none)/.test(corps))
      .map(({ selecteur }) => selecteur);
    expect(nommes.length).toBeGreaterThan(0);
    // Une classe seule (`.tete`) peut servir dans un écran aussi : on vise un composant, ou un enfant direct de l'application.
    for (const s of nommes) expect(s).toMatch(/^(app-root > \.[\w-]+|app-[\w-]+)$/);
  });

  it('le plan de la grille coupe ce qui bouge : une barre de défilement changerait sa mesure sans fin', () => {
    const { css } = ecrans.find((e) => e.fichier === 'app/grille/graphe.css')!;
    expect(regles(css).find((r) => r.selecteur === '.toile')?.corps).toMatch(/overflow: clip;/);
  });
});

describe.each(THEMES)('contrastes, thème %s', (theme) => {
  const c = (nom: string) => couleur(`--${nom}`, theme);
  const fonds: [string, Rvb][] = [
    ['fond', c('fond')],
    ['surface', c('surface')],
    ['bande de la grille', c('surface')],
    ['survol', melange(c('encre'), 0.08, c('surface'))],
    ['panneau', c('panneau')],
  ];

  it.each(['encre', 'secondaire', 'primaire', 'lien', 'echange', 'succes', 'alerte', 'erreur'])('texte %s : 4,5 partout', (nom) => {
    for (const [fond, valeur] of fonds) expect(contraste(c(nom), valeur), `${nom} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
  });

  it('texte sur les aplats : 4,5', () => {
    expect(contraste(c('sur-primaire'), c('primaire'))).toBeGreaterThanOrEqual(4.5);
    for (const nom of ['action', 'action-forte']) expect(contraste(c('sur-action'), c(nom)), nom).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c('sur-echange'), c('echange-fond'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c('fond'), c('encre'))).toBeGreaterThanOrEqual(4.5);
  });

  it('texte sur la couleur de chaque étape, et sur le bas de page : 4,5', () => {
    const regles = [...sansCommentaires(SYSTEME).matchAll(/--etape: var\(--(teinte-\d)\);\s*--sur-etape: var\(--(sur-\w+)\)/g)];
    expect(new Set(regles.map((m) => m[1])).size).toBe(4);
    for (const [, fond, texte] of regles) expect(contraste(c(texte), c(fond)), `${texte} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    for (const nom of ['sur-pied', 'pied-secondaire']) expect(contraste(c(nom), c('pied')), nom).toBeGreaterThanOrEqual(4.5);
  });

  it('contours, lignes de l’échange et repères du globe : 3', () => {
    for (const nom of ['contour', 'primaire', 'echange'])
      for (const [fond, valeur] of fonds.slice(0, 3)) expect(contraste(c(nom), valeur), `${nom} sur ${fond}`).toBeGreaterThanOrEqual(3);
  });
});
