import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { MouvementService } from './mouvement';

export type Place = readonly [x: number, y: number];

/** Durée du passage, et part de cette durée qui sépare le départ du premier point de celui du dernier. */
const DUREE = 700;
const TRAINE = 0.3;

const adoucir = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const borner = (t: number): number => Math.min(1, Math.max(0, t));

/** Où est chaque point quand le passage en est à `avance` (0 à 1), et quelle part de son chemin il a faite. */
export function balancer(de: readonly Place[], vers: readonly Place[], avance: number, dernierDabord = false): { place: Place; part: number }[] {
  const n = Math.max(1, vers.length - 1);
  return vers.map((v, i) => {
    const rang = (dernierDabord ? n - i : i) / n;
    const part = adoucir(borner(avance * (1 + TRAINE) - TRAINE * rang));
    return { place: [de[i][0] + (v[0] - de[i][0]) * part, de[i][1] + (v[1] - de[i][1]) * part], part };
  });
}

/**
 * Un bloc qui s'ouvre en changeant sa bande de points (`app-bande`, dans le résumé) en ligne (`app-ligne`, dans le contenu), et
 * l'inverse. Les vrais points restent ceux de la page ; un dessin, posé sur le résumé, fait le trajet entre les deux. Sans
 * animations, ou sans points, le bloc s'ouvre comme les autres.
 */
@Directive({ selector: 'details[appDeplie]', host: { '(click)': 'basculer($event)' } })
export class Deplie {
  private readonly bloc = inject<ElementRef<HTMLDetailsElement>>(ElementRef).nativeElement;
  private readonly mouvement = inject(MouvementService);
  private readonly document = inject(DOCUMENT);
  private readonly vue = this.document.defaultView;
  private image = 0;
  private dessin: SVGSVGElement | null = null;
  private places: Place[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.finir());
  }

  protected basculer(e: Event): void {
    const resume = this.bloc.querySelector<HTMLElement>(':scope > summary');
    if (!resume?.contains(e.target as Node) || this.mouvement.reduit()) return;
    const groupe = (): HTMLElement[] => [...this.bloc.querySelectorAll<HTMLElement>(this.bloc.open ? 'app-ligne i' : 'app-bande i')];
    const depart = groupe();
    if (depart.length === 0) return;

    e.preventDefault();
    const compte = resume.querySelector<HTMLElement>('.compte-notions');
    const de = this.dessin ? this.places : this.lire(resume, depart);
    const xCompte = compte?.getBoundingClientRect().left ?? 0;
    this.finir();
    this.bloc.open = !this.bloc.open;
    const arrivee = groupe();
    const vers = this.lire(resume, arrivee);
    // Le compte laisse passer les points : il part après eux à l'ouverture, avant eux à la fermeture.
    compte?.animate?.([{ transform: `translateX(${xCompte - compte.getBoundingClientRect().left}px)` }, { transform: 'none' }], {
      duration: 450,
      delay: this.bloc.open ? 200 : 0,
      easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
      fill: 'backwards',
    });
    if (this.bloc.open) this.nommer();
    this.jouer(resume, de, vers, arrivee.map((p) => !p.closest('.a-verifier')), this.bloc.open);
  }

  /** Le centre de chaque point, compté depuis le coin du résumé : la page peut défiler pendant le passage. */
  private lire(resume: HTMLElement, points: readonly HTMLElement[]): Place[] {
    const coin = resume.getBoundingClientRect();
    return points.map((p) => {
      const r = p.getBoundingClientRect();
      return [r.left + r.width / 2 - coin.left, r.top + r.height / 2 - coin.top];
    });
  }

  /** Chaque nom paraît quand son arrêt se pose. */
  private nommer(): void {
    const noms = [...this.bloc.querySelectorAll<HTMLElement>('app-ligne .nom')];
    noms.forEach((nom, i) => {
      const pose = (DUREE * (1 + (TRAINE * i) / Math.max(1, noms.length - 1))) / (1 + TRAINE);
      nom.animate?.([{ opacity: 0, transform: 'translateX(-0.5rem)' }, { opacity: 1, transform: 'none' }], { duration: 250, delay: pose - 100, easing: 'ease-out', fill: 'backwards' });
    });
  }

  private jouer(resume: HTMLElement, de: readonly Place[], vers: readonly Place[], trouvees: readonly boolean[], ouvre: boolean): void {
    const vue = this.vue!;
    const creer = <K extends 'svg' | 'line' | 'circle'>(nom: K, classe: string, dans?: SVGElement): SVGElementTagNameMap[K] => {
      const e = this.document.createElementNS('http://www.w3.org/2000/svg', nom);
      e.setAttribute('class', classe);
      dans?.append(e);
      return e;
    };
    const svg = creer('svg', 'passage-notions');
    svg.setAttribute('aria-hidden', 'true');
    const traits = vers.slice(1).map((_, i) => ({
      plein: creer('line', 'plein', svg),
      // Vers une notion à vérifier, le trait devient pointillé en arrivant sur la ligne.
      pointille: trouvees[i] && trouvees[i + 1] ? null : creer('line', 'pointille', svg),
    }));
    const ronds = trouvees.map((t) => creer('circle', t ? 'trouvee' : 'a-verifier', svg));
    this.dessin = svg;
    this.bloc.dataset['passage'] = '';
    resume.append(svg);

    const dessiner = (avance: number): void => {
      const points = balancer(de, vers, avance, !ouvre);
      this.places = points.map((p) => p.place);
      ronds.forEach((r, i) => {
        r.setAttribute('cx', `${points[i].place[0]}`);
        r.setAttribute('cy', `${points[i].place[1]}`);
      });
      traits.forEach(({ plein, pointille }, i) => {
        const [a, b] = [points[i], points[i + 1]];
        const enLigne = ouvre ? (a.part + b.part) / 2 : 1 - (a.part + b.part) / 2;
        for (const trait of [plein, pointille]) {
          trait?.setAttribute('x1', `${a.place[0]}`);
          trait?.setAttribute('y1', `${a.place[1]}`);
          trait?.setAttribute('x2', `${b.place[0]}`);
          trait?.setAttribute('y2', `${b.place[1]}`);
        }
        plein.style.opacity = `${pointille ? 0.45 * (1 - enLigne) : 0.45 + 0.55 * enLigne}`;
        if (pointille) pointille.style.opacity = `${enLigne}`;
      });
    };
    // La première image porte une heure d'avant le clic ; l'agrandissement du bloc part à la deuxième, les points aussi. Partis du
    // clic, ils sortaient du bloc sur un appareil lent.
    let debut: number | null = null;
    const suivre = (t: number): void => {
      debut ??= t;
      const avance = (t - debut) / DUREE;
      if (avance >= 1) return this.finir();
      dessiner(avance);
      this.image = vue.requestAnimationFrame(suivre);
    };
    dessiner(0);
    this.image = vue.requestAnimationFrame(() => (this.image = vue.requestAnimationFrame(suivre)));
  }

  private finir(): void {
    if (this.image) this.vue?.cancelAnimationFrame(this.image);
    this.image = 0;
    this.dessin?.remove();
    this.dessin = null;
    delete this.bloc.dataset['passage'];
  }
}
