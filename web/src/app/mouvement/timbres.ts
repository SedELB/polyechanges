/** Les images du vol, dessinées une seule fois : quatre timbres-poste qui racontent un échange, et la toque de la fin. */
export type Point = [x: number, y: number];
export type Couleur = (valeur: string) => string;

/** En unités CSS. */
export const TIMBRE = { l: 104, h: 128 };
export const TOQUE = 72;

const ICONES: Record<string, string> = {
  valise: 'M4 9h24v17H4zM11 9V5h10v4M10 9v17M22 9v17',
  repere: 'M16 29C9 20 6 16 6 12a10 10 0 0 1 20 0c0 4-3 8-10 17zM16 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  livre: 'M16 8C12 5 8 5 3 6v19c5-1 9-1 13 2 4-3 8-3 13-2V6c-5-1-9-1-13 2zM16 8v19',
  toque: 'M16 6L2 13l14 7 14-7zM8 16v7c4 4 12 4 16 0v-7M30 13v9',
};

/** Ce que l'avion colle sur son passage : du départ aux crédits reconnus. */
export const etapesDuVol = (pays: string | null): readonly { icone: string; titre: string; lieu: string }[] => [
  { icone: 'valise', titre: 'Départ', lieu: 'Montréal' },
  { icone: 'repere', titre: 'Arrivée', lieu: pays ?? 'Ailleurs' },
  { icone: 'livre', titre: 'Cours', lieu: 'Suivis' },
  { icone: 'toque', titre: 'Crédits', lieu: 'Reconnus' },
];

function toile(document: Document, l: number, h: number, densite: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const e = document.createElement('canvas');
  e.width = Math.ceil(l * densite);
  e.height = Math.ceil(h * densite);
  const c = e.getContext('2d')!;
  c.scale(densite, densite);
  return [e, c];
}

export function dessinerTimbres(document: Document, pays: string | null, densite: number, couleur: Couleur, police: string): HTMLCanvasElement[] {
  const { l, h } = TIMBRE;
  return etapesDuVol(pays).map(({ icone, titre, lieu }, i) => {
    const [e, c] = toile(document, l, h, densite);
    c.fillStyle = couleur('var(--sur-profond)');
    c.fillRect(0, 0, l, h);
    // Les dents du timbre : des demi-ronds retirés tout autour.
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    const dent = (x: number, y: number): void => {
      c.moveTo(x + 2.8, y);
      c.arc(x, y, 2.8, 0, 2 * Math.PI);
    };
    for (let x = 0; x <= l; x += 8) [0, h].forEach((y) => dent(x, y));
    for (let y = 8; y < h; y += 8) [0, l].forEach((x) => dent(x, y));
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = couleur(`var(--teinte-${i + 1})`);
    c.fillRect(9, 9, l - 18, 66);
    c.save();
    c.translate(l / 2 - 24, 18);
    c.scale(1.5, 1.5);
    c.strokeStyle = couleur(i === 0 ? 'var(--sur-profond)' : 'var(--sur-vif)');
    c.lineWidth = 2;
    c.lineJoin = c.lineCap = 'round';
    c.stroke(new Path2D(ICONES[icone]));
    c.restore();
    c.fillStyle = couleur('var(--sur-vif)');
    c.textAlign = 'center';
    c.font = `800 18px ${police}`;
    c.fillText(titre, l / 2, 95, l - 16);
    c.font = `500 13px ${police}`;
    c.fillText(lieu, l / 2, 113, l - 16);
    return e;
  });
}

/** Une toque de diplômé par couleur de gland. */
export function dessinerToques(document: Document, densite: number, couleur: Couleur): HTMLCanvasElement[] {
  return [1, 2, 3, 4].map((n) => {
    const [e, c] = toile(document, TOQUE, TOQUE, densite);
    c.lineJoin = c.lineCap = 'round';
    c.fillStyle = couleur('var(--sur-vif)');
    c.strokeStyle = couleur('var(--sur-profond)');
    c.lineWidth = 2.5;
    for (const d of ['M20 34v14c8 8 24 8 32 0V34z', 'M36 16L6 31l30 15 30-15z']) {
      const trace = new Path2D(d);
      c.fill(trace);
      c.stroke(trace);
    }
    c.strokeStyle = couleur(`var(--teinte-${n})`);
    c.lineWidth = 3.5;
    c.stroke(new Path2D('M36 31L59 37v15'));
    c.lineWidth = 7;
    c.stroke(new Path2D('M59 53v6'));
    return e;
  });
}
