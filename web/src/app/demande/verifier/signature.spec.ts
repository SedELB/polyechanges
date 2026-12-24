import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { champsRemplis, type Gris, type Modele } from './signature';
import { visages } from './visage';

/** Une fausse page lettre à 2 pixels par point : un titre, des lignes de « mots », et un cadre à signer sur fond gris. */
const L = 1224;
const H = 1584;
function page(): Gris {
  const pixels = new Uint8ClampedArray(L * H).fill(250);
  let g = 11;
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const bloc = (x: number, y: number, l: number, h: number, v: number) => {
    for (let j = Math.round(2 * y); j < 2 * (y + h); j++) pixels.fill(v, j * L + Math.round(2 * x), j * L + Math.round(2 * (x + l)));
  };
  bloc(40, 36, 520, 26, 150);
  for (let y = 90; y < 600; y += 13)
    for (let x = 50 + (y % 5) * 6, fin = 380 + alea() * 180; x < fin; ) {
      const mot = 8 + alea() * 34;
      bloc(x, y, mot, 5, 70);
      x += mot + 5;
    }
  bloc(48, 630, 516, 110, 30);
  bloc(50, 632, 512, 106, 215);
  bloc(63, 720, 245, 1, 20);
  bloc(328, 720, 220, 1, 20);
  return { largeur: L, hauteur: H, pixels };
}

const VIERGE = page();
const MODELE: Modele = {
  image: VIERGE,
  bloc: { x: 44, y: 626, l: 524, h: 118 },
  champs: { signature: { x: 63, y: 694, l: 245, h: 22 }, date: { x: 328, y: 694, l: 220, h: 22 } },
  temoin: { x: 312, y: 694, l: 12, h: 22 },
};

/** Un gribouillis au stylo, dans un champ. */
function signer(g: Gris, x0: number, l: number): Gris {
  const pixels = g.pixels.slice();
  for (let i = 0; i < l * 8; i++) {
    const x = 2 * x0 + i / 4;
    const y = 2 * 705 + 14 * Math.sin(i / 21);
    for (let d = 0; d < 9; d++) pixels[Math.round(y + (d % 3)) * L + Math.round(x + Math.floor(d / 3))] = 40;
  }
  return { ...g, pixels };
}

/** La page posée de travers sur une vitre plus grande. */
function scanner(g: Gris, angle: number, echelle: number, dx: number, dy: number): Gris {
  const pixels = new Uint8ClampedArray(L * H).fill(245);
  const c = Math.cos(angle) / echelle;
  const s = Math.sin(angle) / echelle;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < L; x++) {
      const u = Math.round(c * (x - L / 2 - dx) + s * (y - H / 2 - dy) + L / 2);
      const v = Math.round(-s * (x - L / 2 - dx) + c * (y - H / 2 - dy) + H / 2);
      if (u >= 0 && v >= 0 && u < L && v < H) pixels[y * L + x] = g.pixels[v * L + u];
    }
  return { largeur: L, hauteur: H, pixels };
}

describe('page signée', () => {
  it('voit quels champs sont remplis, même de travers', () => {
    const signee = signer(VIERGE, 100, 120);
    expect(champsRemplis(VIERGE, MODELE, false)?.remplis).toEqual({ signature: false, date: false });
    expect(champsRemplis(signee, MODELE, false)?.remplis).toEqual({ signature: true, date: false });
    expect(champsRemplis(scanner(signee, 0.025, 0.97, 14, -10), MODELE, false)?.remplis).toEqual({ signature: true, date: false });
    expect(champsRemplis(scanner(signer(signee, 350, 60), -0.02, 1, -8, 12), MODELE, false)?.remplis).toEqual({ signature: true, date: true });
  });

  it('ne reconnaît pas une autre page', () => {
    expect(champsRemplis({ largeur: L, hauteur: H, pixels: new Uint8ClampedArray(L * H).fill(240) }, MODELE, false)).toBeNull();
    const envers = { ...VIERGE, pixels: VIERGE.pixels.slice().reverse() };
    expect(champsRemplis(envers, MODELE, false)).toBeNull();
  });
});

it('ne voit aucun visage dans une page de texte', () => {
  const modele = readFileSync('public/modeles/visages.bin');
  const petite: Gris = { largeur: 306, hauteur: 396, pixels: Uint8ClampedArray.from({ length: 306 * 396 }, (_, i) => VIERGE.pixels[Math.floor(i / 306) * 4 * L + (i % 306) * 4]) };
  expect(visages(petite, modele.buffer.slice(modele.byteOffset, modele.byteOffset + modele.byteLength) as ArrayBuffer)).toEqual([]);
});
