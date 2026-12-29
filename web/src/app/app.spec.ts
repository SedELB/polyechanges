import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withHashLocation } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { GRILLE_LOURDE, UNIVERSITES } from '../testing/donnees-exemple';
import { FICHIERS_EXEMPLE, servir } from '../testing/servir';
import { FausseBase } from '../testing/fausse-base';
import { App } from './app';
import { routes } from './app.routes';
import { MessagesService } from './commun/messages';
import { OUVRIR_BASE } from './compte/base';
import { CLE_CHOIX, CLE_PROFIL, CLE_RETENUS, CLE_UNIVERSITE, ParcoursService } from './parcours/parcours';

const CLE = 'EXA/A2000-H2001/exemple';
const LOURDS = { ...FICHIERS_EXEMPLE, 'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_LOURDE };

const ECRANS = [
  ['profil', 'Quelle grille suis-tu\u00a0?', 'Profil'],
  ['grille', 'Qu’as-tu déjà complété ?', 'Grille'],
  ['universite', 'Choisis ton 2e choix', 'Université'],
  ['correspondance', 'Choisis tes cours d’accueil', 'Correspondance'],
  ['bilan', 'Ton plan d’échange', 'Bilan'],
  ['dossier', 'Ton dossier d’échange', 'Dossier'],
];

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes, withHashLocation()), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  async function rendre(chemin = '/', fichiers = FICHIERS_EXEMPLE) {
    const fixture = TestBed.createComponent(App);
    const aller = async (vers: string) => {
      await TestBed.inject(Router).navigateByUrl(vers);
      await servir(TestBed.inject(HttpTestingController), fixture, fichiers);
    };
    await aller(chemin);
    const element = fixture.nativeElement as HTMLElement;
    return { element, aller, fixture };
  }
  const texte = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim();

  it('montre les six étapes dans l’ordre, dans l’en-tête et dans la barre du bas', async () => {
    const { element } = await rendre('/profil');
    expect([...element.querySelectorAll('nav.etapes a')].map(texte)).toEqual([
      '1 Profil',
      'Grille (après ton programme, ton année et ta concentration)',
      'Université (après 12 crédits à faire en échange)',
      'Correspondance (après le choix d’une université)',
      'Bilan (après 12 crédits de cours retenus)',
      'Dossier (après 12 crédits de cours retenus)',
    ]);
    expect([...element.querySelectorAll('nav.barre a')].map((a) => texte(a)?.split(' (')[0])).toEqual(['Profil', 'Grille', 'Université', 'Cours', 'Bilan', 'Dossier']);
  });

  it('ne montre pas les étapes sur l’accueil, ni ailleurs avant d’avoir commencé', async () => {
    const { element, aller } = await rendre();
    const navs = () => element.querySelectorAll('nav.etapes, nav.barre').length;
    expect(navs()).toBe(0);
    await aller('/equivalences');
    expect(navs()).toBe(0);
    await aller('/profil');
    expect(navs()).toBe(2);
  });

  it('l’accueil mène aux équivalences et au trajet ; pendant le parcours, c’est le menu du profil', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    const { element, aller } = await rendre();
    const pages = () => [...element.querySelectorAll('header .pages > *')].map(texte);
    expect(pages()).toEqual(['Polyéchanges', 'Équivalences', 'Mon trajet']);
    await aller('/grille');
    expect(pages()).toEqual(['Polyéchanges']);
    expect([...element.querySelectorAll('#menu-profil li')].slice(0, 2).map(texte)).toEqual(['Équivalences', 'Mon trajet']);
  });

  it('les montre hors du parcours une fois commencé, mais pas sur l’accueil', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    const { element, aller } = await rendre('/equivalences');
    expect(element.querySelector('nav.etapes')).not.toBeNull();
    await aller('/');
    expect(element.querySelector('nav.etapes')).toBeNull();
  });

  it('la ligne des étapes prend la couleur de ce qui est fait ou ouvert, et reste grise après', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    const { element } = await rendre('/grille');
    const ici = [...element.querySelectorAll<HTMLElement>('nav.etapes li')].map((li) => li.style.getPropertyValue('--ici'));
    expect(ici).toEqual(['var(--teinte-1)', 'var(--teinte-2)', 'var(--ligne)', 'var(--ligne)', 'var(--ligne)', 'var(--ligne)']);
  });

  /** Un plan où tout est prêt jusqu'au dossier. */
  const toutPret = () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ [CLE]: { dejaCompletes: [], aFaireEnEchange: ['EXM1000'] } }));
    localStorage.setItem(CLE_UNIVERSITE, 'exemple-aa');
    localStorage.setItem(CLE_RETENUS, JSON.stringify({ [`${CLE}/exemple-aa`]: { EXM1000: 'h1' } }));
  };

  it('une étape fermée n’est pas un lien, et dit ce qu’elle attend', async () => {
    const { element, fixture } = await rendre('/profil');
    const [profil, , , , bilan] = element.querySelectorAll<HTMLElement>('nav.etapes a');
    expect(profil.getAttribute('href')).toBe('#/profil');
    expect([bilan.getAttribute('href'), bilan.getAttribute('aria-disabled')]).toEqual([null, 'true']);
    bilan.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/profil');
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('Bilan s’ouvre après 12 crédits de cours retenus');
  });

  it('un lien direct vers une étape fermée mène à celle qui reste à finir', async () => {
    const { aller } = await rendre('/dossier');
    expect(TestBed.inject(Router).url).toBe('/profil');
    localStorage.clear();
    TestBed.inject(ParcoursService).choisirProgramme('EXA');
    TestBed.inject(ParcoursService).choisirCohorte('A2000-H2001');
    TestBed.inject(ParcoursService).choisirConcentration('exemple');
    await aller('/bilan');
    expect(TestBed.inject(Router).url).toBe('/grille');
  });

  it('ouvre les étapes une à une, et laisse revenir en arrière', async () => {
    toutPret();
    localStorage.removeItem(CLE_RETENUS);
    const { element, aller } = await rendre('/correspondance', LOURDS);
    expect(TestBed.inject(Router).url).toBe('/correspondance');
    const fermees = () => [...element.querySelectorAll('nav.etapes li.ferme')].map((li) => li.getAttribute('data-etape'));
    expect(fermees()).toEqual(['bilan', 'dossier']);
    await aller('/profil');
    expect(TestBed.inject(Router).url).toBe('/profil');
    TestBed.inject(ParcoursService).retenir('EXM1000', 'h1');
    await aller('/bilan');
    expect(TestBed.inject(Router).url).toBe('/bilan');
    expect(fermees()).toEqual([]);
    // Sous 12 crédits, la suite se referme sans rien perdre, et ne se dit plus faite.
    const parcours = TestBed.inject(ParcoursService);
    await aller('/grille');
    parcours.majChoix({ ...parcours.choix(), aFaireEnEchange: [] });
    await aller('/profil');
    expect(fermees()).toEqual(['universite', 'correspondance', 'bilan', 'dossier']);
    expect([...element.querySelectorAll('nav.etapes li.fait')].map((li) => li.getAttribute('data-etape'))).toEqual(['profil']);
    expect(parcours.retenus()).toEqual({ EXM1000: 'h1' });
  });

  it('« Choisir » dans le comparateur mène à la question, pas au titre de la page', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ [CLE]: { dejaCompletes: [], aFaireEnEchange: ['EXM1000'] } }));
    const [aa, ...autres] = UNIVERSITES;
    const nommant = { ...aa, moveOn: { ...aa.moveOn, programmes: { noms: ['Génie civil'], source: aa.moveOn.places!.source } } };
    const fichiers = { ...LOURDS, 'data/universites.json': [nommant, ...autres] };
    const { element, fixture } = await rendre('/comparer?u=exemple-aa', fichiers);
    document.body.append(element);
    [...element.querySelectorAll<HTMLElement>('tfoot button')].find((b) => texte(b)?.startsWith('Choisir'))!.click();
    await servir(TestBed.inject(HttpTestingController), fixture, fichiers);
    expect(TestBed.inject(Router).url).toBe('/universite?fiche=exemple-aa');
    expect(texte(document.activeElement)).toBe('Le programme d’exemple A n’est pas dans la liste de Poly');
    element.remove();
  });

  it('mène à chaque étape, marque l’étape courante et met le focus sur son titre', async () => {
    toutPret();
    const { element, aller } = await rendre('/', LOURDS);
    document.body.append(element);
    for (const [chemin, titre, etape] of ECRANS) {
      await aller(`/${chemin}`);
      expect(element.querySelector('main h1')?.textContent).toBe(titre);
      expect(element.querySelector('nav.etapes a[aria-current="step"]')?.textContent).toContain(etape);
      expect(document.activeElement?.textContent).toBe(titre);
    }
    element.remove();
  });

  it('ouvre l’accueil par défaut', async () => {
    const { element } = await rendre('/inconnu');
    expect(element.querySelector('main h1')?.textContent).toBe('Trouve quels cours faire en échange');
  });

  it('sur la grille, ne montre pas les universités, et marque les étapes faites', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ [CLE]: { dejaCompletes: [], aFaireEnEchange: ['EXM1000'] } }));
    localStorage.setItem(CLE_UNIVERSITE, 'exemple-aa');
    const { element } = await rendre('/grille', LOURDS);
    expect(element.querySelector('nav[aria-label="Tes universités"]')).toBeNull();
    expect([...element.querySelectorAll('nav.etapes li.fait a')].map(texte)).toEqual([
      'Profil (fait)',
      '2 Grille (fait)',
      'Université (fait)',
    ]);
  });

  it('avec plusieurs universités, passe de l’une à l’autre et marque celle qui est ouverte', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ [CLE]: { dejaCompletes: [], aFaireEnEchange: ['EXM1000'] } }));
    localStorage.setItem(CLE_UNIVERSITE, 'exemple-aa');
    localStorage.setItem(CLE_RETENUS, JSON.stringify({ [`${CLE}/exemple-aa`]: { EXM1000: 'h1' }, [`${CLE}/exemple-bb`]: { EXM1000: 'h1' } }));
    const { element, aller } = await rendre('/correspondance', LOURDS);
    const liens = [...element.querySelectorAll('nav[aria-label="Tes universités"] a')];
    // La troisième place mène au choix qui manque.
    expect(liens.map((a) => a.getAttribute('href'))).toEqual(['#/correspondance', '#/correspondance', '#/universite?choix=3']);
    expect(liens.map((a) => a.getAttribute('aria-current'))).toEqual(['true', null, null]);
    // Le profil et la grille valent pour les trois : ils n'y sont pas.
    await aller('/grille');
    expect(element.querySelector('app-mes-choix')).toBeNull();
  });

  it('dit en bas de chaque page que c’est un projet étudiant, et que Poly a le dernier mot', async () => {
    const { element, aller } = await rendre();
    for (const chemin of ['/', '/profil', '/equivalences']) {
      await aller(chemin);
      expect(element.querySelectorAll('footer')).toHaveLength(1);
      expect(texte(element.querySelector('footer .mention'))).toBe(
        'Projet étudiant, sans lien officiel avec Polytechnique Montréal. Les équivalences sont des estimations : Poly a le dernier mot.',
      );
    }
  });

  it('donne à la page la couleur de l’étape ouverte', async () => {
    toutPret();
    const { element, aller } = await rendre('/', LOURDS);
    expect(element.getAttribute('data-etape')).toBeNull();
    for (const [chemin] of ECRANS) {
      await aller(`/${chemin}`);
      expect(element.getAttribute('data-etape')).toBe(chemin);
    }
  });

  it('montre l’étape Université fermée tant que la grille n’a pas 12 crédits en échange', async () => {
    const { element } = await rendre('/profil');
    const etape = [...element.querySelectorAll('nav.etapes li')][2];
    expect(etape.classList).toContain('ferme');
    expect(texte(etape)).toBe('Université (après 12 crédits à faire en échange)');
  });

  it('a une bascule de thème', async () => {
    const { element, fixture } = await rendre();
    const bouton = element.querySelector<HTMLButtonElement>('button.bascule-theme');
    expect(bouton?.getAttribute('aria-pressed')).toBe('false');
    bouton?.click();
    await fixture.whenStable();
    expect(bouton?.getAttribute('aria-pressed')).toBe('true');
  });

  it('ne parle pas de comptes tant que le site n’en a pas', async () => {
    TestBed.overrideProvider(OUVRIR_BASE, { useValue: null });
    const { element, aller } = await rendre();
    expect(texte(element.querySelector('#menu-profil'))).not.toMatch(/connecter|demandes/);
    expect(element.querySelector('footer a[href*="confidentialite"]')).toBeNull();
    await aller('/connexion');
    expect(element.querySelector('main h1')?.textContent).toBe('Trouve quels cours faire en échange');
  });

  it('mène à la connexion, puis aux demandes', async () => {
    const base = new FausseBase();
    TestBed.overrideProvider(OUVRIR_BASE, { useValue: async () => base });
    const { element, aller } = await rendre();
    const liens = () => [...element.querySelectorAll('#menu-profil a')].map((a) => a.getAttribute('href'));
    expect(liens()).toContain('#/connexion');
    expect(element.querySelector('footer a[href*="confidentialite"]')).not.toBeNull();
    await aller('/demandes');
    expect(element.querySelector('main h1')?.textContent).toBe('Se connecter');
    base.entrer();
    await aller('/connexion');
    await aller('/demandes');
    expect(element.querySelector('main h1')?.textContent).toBe('Mes demandes');
    expect(liens()).toContain('#/demandes');
    expect(liens()).not.toContain('#/connexion');
  });
});
