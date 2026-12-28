import { type Couleur, dessinerTimbres, dessinerToques, type Point, TIMBRE, TOQUE } from './timbres';

/**
 * L'avion du logo part en échange : il traverse la page, sort à droite et revient par la gauche, comme on fait le tour du monde. Chaque
 * étape de l'échange colle un timbre sur son passage, et des toques volent quand il se pose.
 * Dessiné sur un canevas posé par-dessus tout, qui ne prend aucun clic et disparaît à la fin.
 */
const VOL = 8600;
/** Les toques partent un peu avant que l'avion se pose, et retombent après. */
const TOQUES = { depart: VOL - 1500, nombre: 18, gravite: 1500 };
const DUREE = VOL + 1500;
/** L'angle du nez de l'avion dans le logo : il en part et y revient dans cet axe. */
const NEZ = -0.74;
/** Distance entre deux points du trajet, en pixels. */
const PAS = 4;

const borner = (x: number, min = 0, max = 1): number => Math.max(min, Math.min(max, x));
const doux = (x: number): number => borner(x) ** 2 * (3 - 2 * borner(x));

/** Un trajet en points à distance égale, avec sa direction (sans saut d'un tour à l'autre) et l'instant où l'avion y passe, de 0 à 1. */
export interface Trajet {
  points: Point[];
  angles: number[];
  instants: number[];
}

function espacer(brut: readonly Point[], pas: number): Point[] {
  const cumul = [0];
  for (let i = 1; i < brut.length; i++) cumul.push(cumul[i - 1] + Math.hypot(brut[i][0] - brut[i - 1][0], brut[i][1] - brut[i - 1][1]));
  const total = cumul[cumul.length - 1];
  const n = Math.max(2, Math.round(total / pas));
  let j = 0;
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const d = (i / n) * total;
    while (j < cumul.length - 2 && cumul[j + 1] < d) j++;
    const t = borner((d - cumul[j]) / (cumul[j + 1] - cumul[j] || 1));
    return [brut[j][0] + (brut[j + 1][0] - brut[j][0]) * t, brut[j][1] + (brut[j + 1][1] - brut[j][1]) * t];
  });
}

/** Arrondit une ligne brisée : quelques moyennes glissantes, plus étroites près des bouts, qui ne bougent pas. */
function arrondir(points: Point[], rayon: number): Point[] {
  let p = points;
  for (let passe = 0; passe < 3; passe++) {
    const [sx, sy] = [[0], [0]];
    for (const [x, y] of p) {
      sx.push(sx[sx.length - 1] + x);
      sy.push(sy[sy.length - 1] + y);
    }
    p = p.map((_, i): Point => {
      const r = Math.min(rayon, i, p.length - 1 - i);
      const n = 2 * r + 1;
      return [(sx[i + r + 1] - sx[i - r]) / n, (sy[i + r + 1] - sy[i - r]) / n];
    });
  }
  return espacer(p, PAS);
}

function directions(points: readonly Point[]): number[] {
  let avant = 0;
  return points.map((_, i) => {
    const [a, b] = [points[Math.max(0, i - 3)], points[Math.min(points.length - 1, i + 3)]];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    avant = i === 0 ? angle : angle + 2 * Math.PI * Math.round((avant - angle) / (2 * Math.PI));
    return avant;
  });
}

/** L'aller sort par la droite, le retour entre par la gauche et finit dans l'axe du logo. */
export function tourDuMonde(depart: Point, arrivee: Point, l: number, h: number): { aller: Trajet; retour: Trajet; escales: Point[] } {
  const [x0, y0] = depart;
  const x = (part: number): number => x0 + part * (l - x0);
  const r = Math.min(l, h) * 0.17;
  const [cx, bas] = [x(0.6), h * 0.72];
  const looping = Array.from({ length: 17 }, (_, i): Point => {
    const a = (i / 16) * 2 * Math.PI;
    return [cx + r * Math.sin(a), bas - r + r * Math.cos(a)];
  });
  const escales: Point[] = [
    [x(0.2), h * 0.34],
    [x(0.4), h * 0.66],
    [x(0.8), h * 0.62],
    [x(0.84), h * 0.3],
  ];
  const rayon = Math.round((Math.min(l, h) * 0.055) / PAS);
  const aller = arrondir(espacer([depart, [x0 + 24, y0 - 14], [x0 + 60, y0 + 4], escales[0], escales[1], ...looping, escales[2], escales[3], [l + 90, h * 0.14]], PAS), rayon);
  const axe = (d: number): Point => [arrivee[0] - d * Math.cos(NEZ), arrivee[1] - d * Math.sin(NEZ)];
  const retour = arrondir(
    espacer([[-90, h * 0.8], [x(0.18), h * 0.78], [x(0.36), h * 0.56], [x(0.32), h * 0.3], [x(0.1), h * 0.22], [-40, h * 0.22 + 20], axe(150), arrivee], PAS),
    rayon,
  );

  // L'avion prend de la vitesse en descendant, en perd en montant ; il démarre et se pose en douceur.
  const total = aller.length + retour.length;
  let temps = 0;
  const instants = [...aller, ...retour].map(([, y], i) => {
    const elan = Math.sqrt(0.7 + 1.5 * borner(y / h));
    const douceur = Math.sqrt(borner(Math.min((i + 1) / (total * 0.07), (total - i) / (total * 0.13)), 0.008));
    temps += 1 / (elan * douceur);
    return temps;
  });
  const [debut, fin] = [instants[0], instants[instants.length - 1]];
  const parts = instants.map((t) => (t - debut) / (fin - debut));
  return {
    aller: { points: aller, angles: directions(aller), instants: parts.slice(0, aller.length) },
    retour: { points: retour, angles: directions(retour), instants: parts.slice(aller.length) },
    escales,
  };
}

/** Le rang (à virgule) du point où l'avion se trouve à cet instant : négatif avant le trajet, au-delà du dernier après. */
function rang({ instants }: Trajet, t: number): number {
  const n = instants.length - 1;
  if (t <= instants[0]) return t < instants[0] ? -1 : 0;
  // Sorti de l'écran : la traînée continue de le suivre.
  if (t >= instants[n]) return n + (t - instants[n]) / (instants[n] - instants[n - 1]);
  let [a, b] = [0, n];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (instants[m] <= t) a = m;
    else b = m;
  }
  return a + (t - instants[a]) / (instants[b] - instants[a] || 1);
}

function lire({ points, angles }: Trajet, i: number): { x: number; y: number; angle: number } {
  const a = Math.floor(borner(i, 0, points.length - 1));
  const b = Math.min(points.length - 1, a + 1);
  const f = borner(i - a);
  const entre = (u: number, v: number): number => u + (v - u) * f;
  return { x: entre(points[a][0], points[b][0]), y: entre(points[a][1], points[b][1]), angle: entre(angles[a], angles[b]) };
}

/** `depart` : où l'avion se trouve ; `repos` : sa place dans le logo ; `echelle` : la taille du logo, en pixels par unité de son dessin. */
export interface Piste {
  depart: Point;
  repos: Point;
  echelle: number;
}

export function envol(document: Document, piste: Piste, pays: string | null): Promise<void> {
  const fenetre = document.defaultView;
  const toile = document.createElement('canvas');
  const c = toile.getContext('2d');
  if (!fenetre || !c) return Promise.resolve();
  const [l, h, densite] = [document.documentElement.clientWidth, fenetre.innerHeight, Math.min(2, fenetre.devicePixelRatio || 1)];
  toile.width = l * densite;
  toile.height = h * densite;
  Object.assign(toile.style, { position: 'fixed', top: '0', left: '0', width: `${l}px`, height: `${h}px`, zIndex: '60', pointerEvents: 'none' });
  toile.setAttribute('aria-hidden', 'true');

  const sonde = document.createElement('i');
  document.body.append(toile, sonde);
  const couleur: Couleur = (valeur) => {
    sonde.style.color = valeur;
    return fenetre.getComputedStyle(sonde).color;
  };
  const police = fenetre.getComputedStyle(document.body).fontFamily;
  const bandes = [1, 2, 3, 4].map((n) => couleur(`var(--teinte-${n})`));
  const papier = couleur('var(--teinte-4)');
  const contour = couleur('var(--sur-profond)');
  const ombre = couleur('var(--sur-vif)');
  const pli = couleur('color-mix(in srgb, var(--teinte-4) 60%, var(--sur-vif))');
  const timbres = dessinerTimbres(document, pays, densite, couleur, police);
  const toques = dessinerToques(document, densite, couleur);
  sonde.remove();

  const petit = l < 768;
  const grandeur = petit ? 1.35 : 1.9;
  const { aller, retour, escales } = tourDuMonde(piste.depart, piste.repos, l, h);
  const longueur = Math.min(640, l * 0.9) / PAS;
  const largeur = petit ? 4 : 5.5;

  const taille = petit ? 0.9 : 1.15;
  const marge = (TIMBRE.l * taille) / 2 + 12;
  const collages = escales.map(([x, y], n) => {
    const proche = aller.points.reduce((m, p, i) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(aller.points[m][0] - x, aller.points[m][1] - y) ? i : m), 0);
    return { x: borner(x, marge, l - marge), y, instant: aller.instants[proche] * VOL, angle: [-0.12, 0.09, -0.07, 0.13][n] };
  });

  const poser = (ms: number): void => {
    for (const [n, { x, y, instant, angle }] of collages.entries()) {
      const age = ms - instant;
      // Ils se décollent l'un après l'autre quand les toques partent.
      const chute = Math.max(0, ms - TOQUES.depart - 250 - n * 110) / 1000;
      if (age < 0 || chute > 1.4) continue;
      const pose = borner(age / 260);
      const ressort = 1 + 2.2 * (pose - 1) ** 3 + 1.2 * (pose - 1) ** 2;
      const echelle = taille * (1.7 - 0.7 * ressort);
      if (age < 520) {
        c.globalAlpha = 0.5 * (1 - age / 520);
        c.strokeStyle = contour;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(x, y, 60 + 60 * (1 - (1 - age / 520) ** 3), 0, 2 * Math.PI);
        c.stroke();
      }
      c.globalAlpha = borner(age / 90);
      c.save();
      c.translate(x, y - 90 * chute + 900 * chute * chute);
      c.rotate(angle + chute * (n % 2 ? 1.1 : -1.1));
      c.scale(echelle, echelle);
      c.drawImage(timbres[n], -TIMBRE.l / 2, -TIMBRE.h / 2, TIMBRE.l, TIMBRE.h);
      c.restore();
    }
    c.globalAlpha = 1;
  };

  /** Quatre rubans pleins, qui s'affinent vers la fin : aucune transparence, donc aucune couture. */
  const tracer = (trajet: Trajet, tete: number, force: number): void => {
    const fin = Math.min(tete - (11 * grandeur) / PAS, trajet.points.length - 1);
    const debut = Math.max(0, tete - longueur * force);
    if (fin - debut < 2) return;
    const n = 80;
    const bords = Array.from({ length: n + 1 }, (_, k) => {
      const p = lire(trajet, debut + ((fin - debut) * k) / n);
      const demi = largeur * (k / n) ** 0.7 * force;
      return { x: p.x, y: p.y, nx: -Math.sin(p.angle) * demi, ny: Math.cos(p.angle) * demi };
    });
    for (const [b, teinte] of bandes.entries()) {
      // Chaque ruban passe un peu sous le suivant.
      const [e1, e2] = [b - 2, b === 3 ? 2 : b - 0.9];
      c.beginPath();
      for (const p of bords) c.lineTo(p.x + p.nx * e1, p.y + p.ny * e1);
      for (let k = n; k >= 0; k--) c.lineTo(bords[k].x + bords[k].nx * e2, bords[k].y + bords[k].ny * e2);
      c.closePath();
      c.fillStyle = teinte;
      c.fill();
    }
  };

  const silhouette = new Path2D('M0 14L35 0L29 31L16 22L10 33L11 20Z');
  const ailes = new Path2D('M0 14L35 0L11 20ZM35 0L16 22L29 31Z');
  const quille = new Path2D('M35 0L11 20L10 33Z');
  const avion = (trajet: Trajet, i: number, t: number): void => {
    const { x, y, angle } = lire(trajet, i);
    // Au départ et à l'arrivée, il a la taille et l'angle du logo.
    const plein = doux(Math.min(t / 0.09, (1 - t) / 0.12));
    const droit = NEZ + 2 * Math.PI * Math.round((angle - NEZ) / (2 * Math.PI));
    const cap = droit + (angle - droit) * plein;
    // Il se penche dans les virages.
    const virage = Math.abs(lire(trajet, i + 9).angle - lire(trajet, i - 9).angle);
    const echelle = piste.echelle + (grandeur - piste.echelle) * plein;
    const dessiner = (): void => {
      c.rotate(cap);
      c.scale(echelle, echelle * (1 - 0.38 * borner(virage) * plein));
      c.rotate(-NEZ);
      c.translate(-17.5, -16.5);
    };
    c.save();
    c.translate(x + 9 * plein, y + 16 * plein);
    dessiner();
    c.globalAlpha = 0.16 * plein;
    c.fillStyle = ombre;
    c.fill(silhouette);
    c.restore();
    c.save();
    c.translate(x, y);
    dessiner();
    c.lineJoin = 'round';
    c.lineWidth = 3 * plein;
    c.strokeStyle = contour;
    if (plein > 0.03) c.stroke(silhouette);
    c.fillStyle = papier;
    c.fill(ailes);
    c.fillStyle = pli;
    c.fill(quille);
    c.restore();
  };

  const lancer = (ms: number): void => {
    for (let n = 0; n < TOQUES.nombre; n++) {
      // Des valeurs bien réparties, toujours les mêmes.
      const [a, b, d] = [(n * 0.8192) % 1, (n * 0.671 + 0.3) % 1, (n * 0.5497 + 0.6) % 1];
      const s = (ms - TOQUES.depart - d * 380) / 1000;
      if (s < 0) continue;
      const elan = Math.sqrt(2 * TOQUES.gravite * h * (0.5 + 0.38 * b));
      const y = h + TOQUE - elan * s + (TOQUES.gravite * s * s) / 2;
      if (y > h + TOQUE) continue;
      const e = (petit ? 0.75 : 1.05) * (0.8 + 0.4 * a);
      c.save();
      c.translate(l * (0.06 + 0.88 * a) + (b - 0.5) * 160 * s, y);
      c.rotate((n % 2 ? 1 : -1) * (0.3 + (1.6 + 2 * b) * s));
      c.scale(e, e);
      c.drawImage(toques[n % toques.length], -TOQUE / 2, -TOQUE / 2, TOQUE, TOQUE);
      c.restore();
    }
  };

  return new Promise((fini) => {
    let debut = 0;
    const image = (maintenant: number): void => {
      debut ||= maintenant;
      const ms = maintenant - debut;
      if (ms >= DUREE) {
        toile.remove();
        fini();
        return;
      }
      const t = borner(ms / VOL);
      const [i, j] = [rang(aller, t), rang(retour, t)];
      const force = doux((1 - t) / 0.12);
      c.clearRect(0, 0, l, h);
      poser(ms);
      tracer(aller, i, 1);
      if (j >= 0) tracer(retour, j, force);
      lancer(ms);
      if (j >= 0) avion(retour, j, t);
      else if (i < aller.points.length) avion(aller, i, t);
      fenetre.requestAnimationFrame(image);
    };
    fenetre.requestAnimationFrame(image);
  });
}
