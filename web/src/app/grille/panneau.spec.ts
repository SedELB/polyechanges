import { GestesService } from './gestes';
import { TestBed } from '@angular/core/testing';
import type { CoursOffert, CoursPolyResume, FichierCoursLibres } from '@shared/mvp';
import { describe, expect, it, vi } from 'vitest';
import { abrege, CORRESPONDANCES, COURS_HOTES, GRILLE_A_REMPLIR, OPTIONS, UNIVERSITES } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { EN_PANNE, FICHIERS_EXEMPLE } from '../../testing/servir';
import { EtapeBilan } from '../etapes/bilan';
import { EtapeCorrespondance } from '../etapes/correspondance';
import { EtapeGrille } from '../etapes/grille';
import { DossierService } from '../parcours/dossier';
import { CLE_CHOIX, ParcoursService } from '../parcours/parcours';

const resume = (sigle: string, universites: number): CoursPolyResume => ({
  sigle, titre: sigle, credits: 3, origine: 'choix', raison: null, equivalents: universites, elevees: 0, universites, pays: {},
});
const FICHIERS = {
  ...FICHIERS_EXEMPLE,
  'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_A_REMPLIR,
  'data/options/EXA.json': OPTIONS,
  'data/equivalences.json': [resume('OPT1', 2), resume('OPT2', 5), resume('OPT3', 0), resume('MAT1', 1), resume('MAT2', 3), resume('GES1', 1)],
};
const SPE = 'Cours spécialisés';
const LIBRE = '6 cr. au choix';

describe('remplir une case de la grille', () => {
  async function rendre(depart: Depart = {}) {
    const m = await monter(EtapeGrille, { fichiers: FICHIERS, adresse: 'mode=echange', ...depart });
    const cases = () => [...m.element.querySelectorAll<HTMLElement>('[data-case]')];
    const laCase = (debut: string, rang = 0) => cases().filter((c) => c.dataset['case']!.startsWith(debut))[rang];
    const panneau = () => m.element.querySelector<HTMLElement>('app-panneau-case');
    const cours = () => [...(panneau()?.querySelectorAll<HTMLElement>('.cours') ?? [])];
    const ligne = (sigle: string) => cours().find((l) => texte(l.querySelector('strong')) === sigle);
    return {
      ...m,
      laCase,
      panneau,
      cours: () => cours().map((l) => texte(l.querySelector('strong'))),
      ligne: (sigle: string) => texte(ligne(sigle)),
      /** Une case vide s'ouvre d'un clic ; remplie, c'est « Changer » qui l'ouvre. */
      ouvrir: (debut: string, rang = 0) => {
        const c = laCase(debut, rang);
        return m.cliquer(c.dataset['sigle'] ? (c.nextElementSibling as HTMLElement) : c);
      },
      agir: (sigle: string) => m.cliquer(ligne(sigle)?.querySelector('button')),
      dansLePanneau: (libelle: string) => m.cliquer([...panneau()!.querySelectorAll('button')].find((b) => texte(b).startsWith(libelle))),
      garde: () => JSON.parse(localStorage.getItem(CLE_CHOIX)!)[CLE_EXEMPLE],
      echange: () => texte(m.element.querySelectorAll('.modes .nombre')[1]),
    };
  }

  it('ne lit les cours au choix qu’à l’ouverture d’une case, et montre les mieux couverts d’abord', async () => {
    const { ouvrir, cours, ligne, panneau, laCase } = await rendre();
    expect(panneau()).toBeNull();
    await ouvrir(SPE);
    expect(laCase(SPE).getAttribute('aria-expanded')).toBe('true');
    expect(texte(panneau()?.querySelector('header'))).toBe('Cours de concentration Trimestre 4, 3 cr. Le cours choisi sera mis « À faire en échange ». Fermer');
    expect(cours()).toEqual(['OPT2', 'OPT1', 'OPT3', 'EXM3000', 'OPT4']);
    expect(ligne('OPT1')).toContain('2 universités avec un équivalent Préalable : EXM1000 et 70 crédits');
    expect(ligne('OPT3')).toContain('Pas encore d’équivalent');
    expect(ligne('OPT3')).toContain('Exigence écrite par Poly : « MTH9999 ou l’équivalent »');
    expect(ligne('OPT4')).toContain('Équivalents : Non disponible');
    expect(ligne('EXM3000')).toContain('Déjà dans ta grille : Automne 3');
    expect(texte(panneau())).toContain('Celle de ton année d’admission peut être différente.');
  });

  it('le cours choisi prend la place de la case, au même endroit, et entre dans l’échange ; « Annuler » rend la case', async () => {
    const { ouvrir, agir, element, echange, laCase, garde, attendre, panneau } = await rendre();
    const id = laCase(SPE).dataset['case']!;
    const ou = () => {
      const e = element.querySelector<HTMLElement>(`[data-sigle="OPT1"]`) ?? laCase(SPE).closest<HTMLElement>('app-case')!;
      return [e.style.left, e.style.top];
    };
    const avant = ou();
    await ouvrir(SPE);
    await agir('OPT1');
    const cours = element.querySelector<HTMLElement>('[data-sigle="OPT1"]')!;
    expect(cours.dataset['case']).toBe(id);
    expect(cours.classList).toContain('echange');
    expect(cours.classList).toContain('pose');
    expect(texte(cours.nextElementSibling)).toBe('Changer OPT1');
    expect(ou()).toEqual(avant);
    expect(element.querySelectorAll(`[data-case="${id}"]`)).toHaveLength(1);
    expect(texte(laCase(SPE, 1))).toContain('Choisir');
    expect(panneau()).toBeNull();
    expect(echange()).toContain('3 cr.');
    expect(garde()).toMatchObject({ aFaireEnEchange: ['OPT1'], auChoix: { [id.split('#')[0]]: ['OPT1'] } });
    expect(TestBed.inject(GestesService).dernier()?.texte).toBe('OPT1 choisi et ajouté à l’échange');
    TestBed.inject(GestesService).annuler();
    await attendre();
    expect(element.querySelector('[data-sigle="OPT1"]')).toBeNull();
    expect(echange()).toContain('0 cr.');
  });

  it('un deuxième clic sur un cours choisi le retire, dans les deux modes ; la case et les autres cours restent', async () => {
    const { ouvrir, agir, laCase, cliquer, garde, panneau, element, attendre } = await rendre();
    await ouvrir(SPE);
    await agir('OPT1');
    await ouvrir(SPE, 1);
    await agir('OPT2');
    // Le mode est « Déjà complété » alors que le cours est en échange.
    await cliquer(element.querySelector<HTMLElement>('input[value="complete"]'));
    document.body.append(element);
    await cliquer(laCase(SPE));
    expect(document.activeElement).toBe(laCase(SPE));
    element.remove();
    expect(texte(laCase(SPE))).toContain('Choisir');
    expect(laCase(SPE, 1).dataset['sigle']).toBe('OPT2');
    expect(panneau()).toBeNull();
    expect(garde()).toMatchObject({ aFaireEnEchange: ['OPT2'], dejaCompletes: [] });
    expect(TestBed.inject(GestesService).dernier()?.texte).toBe('OPT1 retiré');
    TestBed.inject(GestesService).annuler();
    await attendre();
    expect(laCase(SPE).dataset['sigle']).toBe('OPT1');
    await cliquer(element.querySelector<HTMLElement>('input[value="echange"]'));
    await cliquer(laCase(SPE));
    expect(texte(laCase(SPE))).toContain('Choisir');
  });

  it('« Changer » permet de le remplacer, sans toucher aux autres places', async () => {
    const { ouvrir, agir, panneau, ligne, garde, laCase } = await rendre();
    await ouvrir(SPE);
    await agir('OPT1');
    await ouvrir(SPE, 1);
    await agir('OPT2');
    await ouvrir(SPE);
    expect(texte(panneau()?.querySelector('.ton-choix h3'))).toBe('Ton choix : OPT1');
    expect(texte(panneau())).toContain('Le remplacer par');
    expect(ligne('OPT2')).toContain('Déjà choisi : Trimestre 4');
    await agir('OPT3');
    expect(garde()).toMatchObject({ aFaireEnEchange: ['OPT2', 'OPT3'], auChoix: { [laCase(SPE).dataset['case']!.split('#')[0]]: ['OPT3', 'OPT2'] } });
  });

  it('retirer rend la case vide, et l’autre cours ne bouge pas', async () => {
    const { ouvrir, agir, dansLePanneau, laCase } = await rendre();
    await ouvrir(SPE);
    await agir('OPT1');
    await ouvrir(SPE, 1);
    await agir('OPT2');
    await ouvrir(SPE);
    await dansLePanneau('Retirer OPT1');
    expect(texte(laCase(SPE))).toContain('Choisir');
    expect(laCase(SPE, 1).dataset['sigle']).toBe('OPT2');
  });

  it('un cours choisi se marque « Déjà complété », avec les mêmes règles que sur la grille', async () => {
    const { ouvrir, agir, panneau, garde, attendre } = await rendre();
    const marquer = async (libelle: string) => {
      const label = [...panneau()!.querySelectorAll('.ton-choix label')].find((l) => texte(l) === libelle)!;
      label.querySelector('input')!.click();
      await attendre();
    };
    await ouvrir(SPE);
    await agir('OPT1');
    await ouvrir(SPE);
    await marquer('Déjà complété');
    expect(texte(panneau()!.querySelector('[role="alert"]'))).toBe('Il faut d’abord avoir complété 70 crédits.');
    expect(garde().aFaireEnEchange).toEqual(['OPT1']);
    await marquer('À faire à Poly');
    expect(garde()).toMatchObject({ aFaireEnEchange: [], dejaCompletes: [] });
    expect(Object.values(garde().auChoix)).toEqual([['OPT1']]);
  });

  it('une orientation se choisit une fois pour toutes ses cases, et se change', async () => {
    const { ouvrir, agir, dansLePanneau, cours, panneau, laCase, echange } = await rendre();
    await ouvrir('Orientation');
    expect(texte(panneau())).toContain('Maths 2 cours, 2 avec un équivalent. Le mieux couvert : MAT2, 3 universités.');
    await dansLePanneau('Voir : Maths');
    expect(cours()).toEqual(['MAT2', 'MAT1']);
    await agir('MAT2');
    await ouvrir('Orientation', 1);
    expect(cours()).toEqual(['MAT2', 'MAT1']);
    expect(texte(laCase('Gestion'))).toContain('Autre orientation');
    await ouvrir('Gestion');
    expect(texte(panneau())).toContain('Ton orientation : Maths');
    await dansLePanneau('Changer d’orientation (retire 1 cours)');
    expect(echange()).toContain('0 cr.');
    expect(cours()).toEqual(['GES1', 'GES2']);
  });

  it('sans liste publiée, montre les cours connus, sans ceux de la concentration ni les projets, avec une recherche', async () => {
    const { ouvrir, cours, panneau, element, attendre, agir, laCase } = await rendre({ dejaCompletes: ['GES2'], auChoix: { [`${LIBRE}@`]: ['GES2'] } });
    await ouvrir(LIBRE);
    expect(cours().sort()).toEqual(['GES1', 'GES2', 'MAT1', 'MAT2']);
    expect(texte(panneau())).toContain('voici 4 cours connus, sans ceux de ta concentration.');
    const champ = element.querySelector<HTMLInputElement>('#recherche-case')!;
    champ.value = 'mat1';
    champ.dispatchEvent(new Event('input'));
    await attendre();
    expect(cours()).toEqual(['MAT1']);
    await agir('MAT1');
    expect(laCase(LIBRE).dataset['sigle']).toBe('MAT1');
  });

  it('un clic coche une case libre comme un cours, un deuxième la décoche ; en échange ou déjà complétée', async () => {
    const { laCase, cliquer, panneau, garde, echange, element } = await rendre({ adresse: 'mode=echange' });
    expect(element.querySelector<HTMLInputElement>('input[value="echange"]')?.checked).toBe(true);
    expect(texte(laCase(LIBRE))).toBe('Cours libre 3 cr.');
    expect(laCase(LIBRE).getAttribute('aria-pressed')).toBe('false');
    expect(texte(laCase(SPE))).toContain('Choisir');
    document.body.append(element);
    await cliquer(laCase(LIBRE));
    expect(document.activeElement).toBe(laCase(LIBRE));
    expect(panneau()).toBeNull();
    expect(garde().aFaireEnEchange).toEqual(['Cours libre 1']);
    expect(echange()).toContain('3 cr.');
    expect(laCase(LIBRE).nextElementSibling?.textContent).not.toContain('Changer');
    await cliquer(laCase(LIBRE));
    expect(garde().aFaireEnEchange).toEqual([]);
    await cliquer(element.querySelector<HTMLElement>('input[value="complete"]'));
    await cliquer(laCase(LIBRE, 1));
    expect(garde()).toMatchObject({ dejaCompletes: ['Cours libre 2'], aFaireEnEchange: [] });
    expect(echange()).toContain('0 cr.');
    element.remove();
  });

  it('en échange, un projet montre ses cours ; déjà complété, il se coche d’un clic', async () => {
    const { laCase, cliquer, panneau, garde, element } = await rendre({ adresse: 'mode=echange' });
    document.body.append(element);
    await cliquer(laCase('Projet'));
    expect(panneau()).not.toBeNull();
    await cliquer(element.querySelector<HTMLElement>('input[value="complete"]'));
    await cliquer(laCase('Projet'));
    expect(panneau()).toBeNull();
    expect(garde().dejaCompletes).toEqual(['Projet intégrateur']);
    element.remove();
  });

  it('pendant « Déjà complété », un cours choisi est marqué fait tout de suite, avec ses préalables', async () => {
    const { ouvrir, agir, panneau, garde } = await rendre({ adresse: '' });
    await ouvrir(SPE);
    expect(texte(panneau())).toContain('sera marqué « Déjà complété »');
    await agir('OPT2');
    expect(garde()).toMatchObject({ aFaireEnEchange: [], dejaCompletes: ['OPT2'] });
    // Il en faut 70 crédits : il prend sa case, sans être coché.
    await ouvrir(SPE, 1);
    await agir('OPT1');
    expect(garde()).toMatchObject({ aFaireEnEchange: [], dejaCompletes: ['OPT2'] });
    expect(Object.values(garde().auChoix)).toEqual([['OPT2', 'OPT1']]);
  });

  it('dit « Non disponible » quand Poly ne publie aucune liste', async () => {
    const { ouvrir, panneau } = await rendre();
    await ouvrir('Maîtrise');
    expect(texte(panneau())).toContain('Liste : Non disponible');
  });

  it('un projet est placé sans entrer dans l’échange', async () => {
    const { ouvrir, agir, echange, element } = await rendre({ adresse: 'mode=echange' });
    await ouvrir('Projet');
    await agir('PRO1');
    expect(element.querySelector('[data-sigle="PRO1"]')).not.toBeNull();
    expect(echange()).toContain('0 cr.');
    expect(TestBed.inject(GestesService).dernier()?.texte).toBe('PRO1 choisi');
  });

  it('choisir, ou Échap, ferme le panneau et rend le focus à la case', async () => {
    const { ouvrir, element, panneau, laCase, attendre, agir } = await rendre();
    document.body.append(element);
    await ouvrir(SPE);
    expect(document.activeElement?.id).toBe('titre-case');
    panneau()!.querySelector('dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await attendre();
    expect(panneau()).toBeNull();
    expect(document.activeElement).toBe(laCase(SPE));
    await ouvrir(SPE);
    await agir('OPT2');
    expect(document.activeElement).toBe(element.querySelector('[data-sigle="OPT2"]'));
    element.remove();
  });

  it('une lecture ratée se dit et se relance, sans perdre les cours choisis', async () => {
    const choisi = await rendre();
    await choisi.ouvrir(SPE);
    await choisi.agir('OPT1');
    const avant = localStorage.getItem(CLE_CHOIX)!;
    TestBed.resetTestingModule();

    const fichiers: Record<string, unknown> = { ...FICHIERS, 'data/options/EXA.json': EN_PANNE };
    const m = await rendre({ fichiers });
    TestBed.inject(ParcoursService).majChoix(JSON.parse(avant)[CLE_EXEMPLE]);
    await m.attendre();
    expect(texte(m.element)).toContain('Tes cours au choix : le chargement a échoué');
    await m.cliquer(m.element.querySelector<HTMLElement>('input[value="complete"]'));
    await m.cliquer(m.element.querySelector<HTMLElement>('[data-sigle="EXM1000"]'));
    expect(m.garde()).toMatchObject({ aFaireEnEchange: ['OPT1'], dejaCompletes: ['EXM1000'] });
    fichiers['data/options/EXA.json'] = OPTIONS;
    await m.cliquer(m.bouton('Réessayer'));
    expect(m.element.querySelector('[data-sigle="OPT1"]')).not.toBeNull();
  });
});

describe('un cours choisi, dans la suite du parcours', () => {
  const [modele] = CORRESPONDANCES.correspondances;
  const fichiers = {
    ...FICHIERS,
    'data/correspondances-choix/exemple-aa.json': abrege({
      ...CORRESPONDANCES,
      correspondances: [{ ...modele, sigle: 'OPT1', coursHote: 'h1', relecture: { jugement: 'elevee', raison: 'Raison d’exemple.', relueLe: '2000-01-01' } }],
    }),
  };
  async function rendre(ecran: typeof EtapeCorrespondance | typeof EtapeBilan, sigles: string[], retenus?: Record<string, string>) {
    const m = await monter<unknown>(ecran, { fichiers, universite: 'exemple-aa', retenus });
    TestBed.inject(ParcoursService).majChoix({ dejaCompletes: [], aFaireEnEchange: sigles, auChoix: { [`${LIBRE}@`]: sigles } });
    await m.attendre();
    return m;
  }

  it('a ses équivalents dans Correspondance, lus dans leur propre fichier', async () => {
    const { element } = await rendre(EtapeCorrespondance, ['OPT1']);
    expect(texte(element.querySelector('.col-liste li'))).toContain('OPT1');
    expect(texte(element.querySelector('.col-liste li'))).toContain('équivalence élevée');
  });

  it('non comparé, ne dit pas qu’il n’a pas d’équivalent', async () => {
    const { element } = await rendre(EtapeCorrespondance, ['GES2']);
    expect(texte(element.querySelector('.col-liste li'))).toContain('non comparé');
    expect(texte(element.querySelector('.col-detail'))).toContain('Cours d’orientation : non comparé');
  });

  it('entre dans le bilan avec le cours retenu', async () => {
    const { element, attendre } = await rendre(EtapeBilan, ['OPT1'], { OPT1: 'h1' });
    // Le bilan relit les correspondances, cette fois avec celles des cours au choix.
    await vi.waitFor(async () => {
      await attendre();
      expect(texte(element)).toContain('OPT1');
    });
    expect(texte(element)).toContain('Cours hôte d’exemple 1');
  });

  it('libre, se choisit parmi les cours de l’université qui ne valent pas un cours de la grille', async () => {
    const [h1] = COURS_HOTES.cours;
    const hotes = { ...COURS_HOTES, cours: [...COURS_HOTES.cours, { ...h1, id: 'h3', code: 'H3', titre: 'Cours hôte d’exemple 3', credits: 6 }] };
    const depart: Depart = {
      fichiers: { ...fichiers, 'data/cours-hotes/exemple-aa.json': hotes },
      universite: 'exemple-aa',
      aFaireEnEchange: ['EXM1000', 'Cours libre 1'],
      auChoix: { [`${LIBRE}@`]: ['Cours libre 1'] },
    };
    const m = await monter(EtapeCorrespondance, { ...depart, adresse: 'cours=Cours libre 1' });
    const cours = () => [...m.element.querySelectorAll('app-cours-libres li')].map(texte);
    // H1 vaut EXM1000 ; H2 en partage seulement le domaine : il vient en dernier.
    expect(cours()).toEqual([
      'H3 Cours hôte d’exemple 3 6 crédits là-bas Retenir H3',
      'H2 Cours hôte d’exemple 2 Crédits : Non disponible Même domaine que EXM1000, qui est dans ta grille Retenir H2',
    ]);
    await m.cliquer(m.element.querySelector<HTMLElement>('app-cours-libres li button'));
    expect(TestBed.inject(ParcoursService).retenus()).toEqual({ 'Cours libre 1': 'h3' });
    // On reste sur ce cours ; celui qui est retenu n'est plus proposé.
    expect(texte(m.element.querySelector('.col-detail h2'))).toContain('cours libre 1');
    expect(cours()).toHaveLength(1);
    expect([...m.element.querySelectorAll('.retirable a')].map(texte)[1]).toBe('Cours libre 1 H3 Cours hôte d’exemple 3 Retenu');
    await m.cliquer(m.element.querySelector<HTMLElement>('button[aria-label="Retirer Cours libre 1 de l’échange"]'));
    expect(TestBed.inject(ParcoursService).choix()).toMatchObject({ aFaireEnEchange: ['EXM1000'], auChoix: { [`${LIBRE}@`]: [] } });
    TestBed.resetTestingModule();
    const bilan = await monter(EtapeBilan, { ...depart, retenus: { 'Cours libre 1': 'h3' } });
    expect(texte(bilan.element.querySelector('.lignes li'))).toContain('Cours libre 1 Cours au choix 3 cr. à Poly vers Au choix H3 Cours hôte d’exemple 3');
  });

  describe('libre, dans une université qui publie toute son offre', () => {
    const cours = (id: string, reste: Partial<CoursOffert> = {}): CoursOffert => ({
      id, titre: `Titre ${id}`, credits: 3, heures: [3, 0], saisons: ['automne'], anglais: true, ...reste,
    });
    const OFFRE: FichierCoursLibres = {
      universite: 'exemple-aa',
      source: { url: 'https://example.org/liste', consulteLe: '2000-01-01T00:00:00.000Z' },
      sessions: ['2026-1', '2026-3'],
      departements: [
        { nom: 'Arts', cours: [cours('ART.1', { anglais: undefined }), cours('ART.2', { saisons: ['printemps', 'automne'], superieur: true })] },
        { nom: 'Maths', cours: [cours('MAT.1', { semblables: ['ABSENT', 'EXM2000'] }), cours('MAT.2', { credits: 1 })] },
      ],
    };
    const [h1] = COURS_HOTES.cours;
    const avecOffre: Record<string, unknown> = {
      ...fichiers,
      'data/cours-hotes/exemple-aa.json': { ...COURS_HOTES, cours: [h1, { ...h1, id: 'MAT.9', code: 'MAT.9', titre: 'Ancien cours' }], coursLibres: true },
      'data/cours-libres/exemple-aa.json': OFFRE,
    };
    const depart: Depart = {
      fichiers: avecOffre,
      universite: 'exemple-aa',
      aFaireEnEchange: ['EXM1000', 'Cours libre 1'],
      auChoix: { [`${LIBRE}@`]: ['Cours libre 1'] },
      adresse: 'cours=Cours libre 1',
    };
    const liste = (e: HTMLElement) => [...e.querySelectorAll('app-cours-libres li')].map(texte);

    it('se choisit parmi tous les cours, ceux en anglais d’abord et ceux du même sujet que la grille en dernier', async () => {
      const m = await monter(EtapeCorrespondance, depart);
      expect(liste(m.element)).toEqual([
        'ART.2 Titre ART.2 3 crédits là-bas · Cycles supérieurs, ouvert au bac · Donné en anglais, au printemps et à l’automne Retenir ART.2',
        'MAT.2 Titre MAT.2 1 crédit là-bas · Donné en anglais, à l’automne Retenir MAT.2',
        'ART.1 Titre ART.1 3 crédits là-bas · Donné à l’automne · Pas annoncé en anglais Retenir ART.1',
        'MAT.9 Ancien cours Crédits : Non disponible · Absent de la liste officielle Retenir MAT.9',
        'MAT.1 Titre MAT.1 3 crédits là-bas · Donné en anglais, à l’automne Même domaine que EXM2000, qui est dans ta grille Retenir MAT.1',
      ]);
      const lien = m.element.querySelector<HTMLAnchorElement>('app-cours-libres app-source a');
      expect([lien?.href, texte(lien)]).toEqual(['https://example.org/liste', 'Liste officielle : printemps 2026, automne 2026 (nouvel onglet)']);
    });

    it('se filtre par département, y compris les cours que la liste officielle n’a plus', async () => {
      const m = await monter(EtapeCorrespondance, depart);
      const choix = m.element.querySelector<HTMLSelectElement>('#departement-libre')!;
      expect([...choix.options].map((o) => o.text)).toEqual(['Tous', 'Arts', 'Maths']);
      choix.value = 'Maths';
      choix.dispatchEvent(new Event('change'));
      await m.attendre();
      expect(liste(m.element).map((l) => l.split(' ')[0])).toEqual(['MAT.2', 'MAT.9', 'MAT.1']);
      expect(texte(m.element.querySelector('app-cours-libres [role="status"]'))).toBe('3 cours');
      const recherche = m.element.querySelector<HTMLInputElement>('#recherche-libre')!;
      recherche.value = 'physique';
      recherche.dispatchEvent(new Event('input'));
      await m.attendre();
      expect(liste(m.element)).toEqual(['Aucun cours trouvé. Essaie en anglais.']);
    });

    it('se filtre par sujet, puis se trie', async () => {
      const m = await monter(EtapeCorrespondance, depart);
      const boutons = () => [...m.element.querySelectorAll<HTMLElement>('app-cours-libres .sujets button')];
      expect(boutons().map(texte)[0]).toMatch(/^Tous \d+$/);
      expect(boutons().map((b) => texte(b).replace(/ \d+$/, ''))).toEqual(['Tous', 'Mathématiques', 'Design, arts et culture']);
      await m.cliquer(boutons()[1]);
      expect(boutons()[1].getAttribute('aria-pressed')).toBe('true');
      expect(m.element.querySelector('#departement-libre')).toBeNull();
      expect(liste(m.element).map((l) => l.split(' ')[0])).toEqual(['MAT.2', 'MAT.9', 'MAT.1']);
      const tri = m.element.querySelector<HTMLSelectElement>('#tri-libre')!;
      const trier = async (valeur: string) => {
        tri.value = valeur;
        tri.dispatchEvent(new Event('change'));
        await m.attendre();
      };
      await trier('code');
      expect(liste(m.element).map((l) => l.split(' ')[0])).toEqual(['MAT.1', 'MAT.2', 'MAT.9']);
      await m.cliquer(boutons()[0]);
      await trier('sujet');
      expect([...m.element.querySelectorAll('app-cours-libres .titre-sujet')].map(texte)).toEqual(['Mathématiques', 'Design, arts et culture']);
    });

    it('dit la langue française et la saison inconnue d’un catalogue annuel', async () => {
      const annuelle = {
        ...OFFRE,
        sessions: ['2026-2027'],
        departements: [{ nom: 'Arts', cours: [cours('ART.1', { anglais: undefined, saisons: [] }), cours('ART.2', { anglais: undefined, francais: true }), cours('ART.3', { francais: true, saisons: [] })] }],
      };
      const m = await monter(EtapeCorrespondance, { ...depart, fichiers: { ...avecOffre, 'data/cours-libres/exemple-aa.json': annuelle } });
      expect(liste(m.element).slice(0, 3)).toEqual([
        'ART.2 Titre ART.2 3 crédits là-bas · Donné en français, à l’automne Retenir ART.2',
        'ART.3 Titre ART.3 3 crédits là-bas · Donné en anglais ou français · Saison : Non disponible Retenir ART.3',
        'ART.1 Titre ART.1 3 crédits là-bas · Pas annoncé en anglais ni en français · Saison : Non disponible Retenir ART.1',
      ]);
      expect(texte(m.element.querySelector('app-cours-libres app-source a'))).toBe('Liste officielle : année 2026-2027 (nouvel onglet)');
    });

    describe('ou seulement son catalogue, sans dire ce qu’elle ouvre aux échanges', () => {
      const catalogue = (change: FichierCoursLibres['catalogue']): FichierCoursLibres => ({
        ...OFFRE,
        catalogue: change,
        sessions: [],
        departements: [{ nom: 'Maths', cours: [
          cours('MAT.8', { anglais: undefined, saisons: [], superieur: true }),
          cours('MAT.1', { anglais: undefined, saisons: [], lien: 'https://example.org/recueil.pdf#page=7' }),
          cours('MAT.2', { saisons: [] }),
        ] }],
      });
      const avec = (change: FichierCoursLibres['catalogue']): Depart => ({ ...depart, fichiers: { ...avecOffre, 'data/cours-libres/exemple-aa.json': catalogue(change) } });

      it('le dit avant la liste, avec la page où vérifier', async () => {
        const m = await monter(EtapeCorrespondance, avec({ annees: '2024', verifier: 'https://example.org/echange' }));
        const avis = m.element.querySelector('app-cours-libres .avis');
        expect(texte(avis)).toBe(
          'Ouverture aux étudiants en échange non confirmée Ces cours viennent du catalogue de l’université. Demande-lui si tu peux prendre celui que tu choisis. Où vérifier (nouvel onglet)',
        );
        expect(avis?.querySelector('a')?.href).toBe('https://example.org/echange');
        expect(texte(m.element.querySelector('app-cours-libres app-source a'))).toBe('Catalogue officiel : 2024 (nouvel onglet)');
      });

      it('sans page ni années connues, n’en invente pas', async () => {
        const m = await monter(EtapeCorrespondance, avec({}));
        expect(m.element.querySelector('app-cours-libres .avis a')).toBeNull();
        expect(texte(m.element.querySelector('app-cours-libres app-source a'))).toBe('Catalogue officiel (nouvel onglet)');
      });

      it('ne promet rien sur un cours, et met les cycles supérieurs en dernier', async () => {
        const m = await monter(EtapeCorrespondance, avec({}));
        expect(liste(m.element)).toEqual([
          'MAT.2 Titre MAT.2 3 crédits là-bas · Donné en anglais · Saison : Non disponible Retenir MAT.2',
          'MAT.9 Ancien cours Crédits : Non disponible · Langue : Non disponible · Saison : Non disponible Retenir MAT.9',
          'MAT.1 Titre MAT.1 3 crédits là-bas · Langue : Non disponible · Saison : Non disponible Description de MAT.1 (nouvel onglet) Retenir MAT.1',
          'MAT.8 Titre MAT.8 3 crédits là-bas · Cycles supérieurs · Langue : Non disponible · Saison : Non disponible Retenir MAT.8',
        ]);
      });

      it('le bilan cite la page qui décrit le cours', async () => {
        const m = await monter(EtapeBilan, { ...avec({}), adresse: undefined, retenus: { 'Cours libre 1': 'MAT.1' } });
        expect(m.element.querySelector<HTMLAnchorElement>('.lignes li app-source a')?.href).toBe('https://example.org/recueil.pdf#page=7');
      });

      it('une liste officielle n’a pas cet avis', async () => {
        expect((await monter(EtapeCorrespondance, depart)).element.querySelector('app-cours-libres .avis')).toBeNull();
      });
    });

    it('en Europe, une case de 3 crédits demande environ 6 ECTS', async () => {
      const [h] = COURS_HOTES.cours;
      const avis = async (credits: number): Promise<string> => {
        TestBed.resetTestingModule();
        const libres = { ...COURS_HOTES, cours: [h, { ...h, id: 'E1', code: 'E1', titre: 'Cours E1', credits }] };
        const europe = { ...fichiers, 'data/universites.json': UNIVERSITES.map((u) => ({ ...u, pays: 'SE' })), 'data/cours-hotes/exemple-aa.json': libres };
        return texte((await monter(EtapeCorrespondance, { ...depart, fichiers: europe, retenus: { 'Cours libre 1': 'E1' } })).element.querySelector('app-cours-libres .choisi'));
      };
      expect(await avis(4)).toBe('Cours retenu E1 Cours E1 4 crédits là-bas, pour une case de 3 crédits, soit environ 6 ECTS : vérifie avec Poly. Enlever E1');
      expect(await avis(6)).toBe('Cours retenu E1 Cours E1 Enlever E1');
    });

    it('entre dans le bilan avec son titre et sa source', async () => {
      const m = await monter(EtapeBilan, { ...depart, adresse: undefined, retenus: { 'Cours libre 1': 'MAT.2' } });
      const ligne = m.element.querySelector('.lignes li');
      expect(texte(ligne)).toContain('MAT.2 Titre MAT.2');
      expect(ligne?.querySelector<HTMLAnchorElement>('app-source a')?.href).toBe('https://example.org/liste');
    });

    it('sans cours libre en échange, ne lit pas l’offre ; une lecture ratée se dit, et garde le cours retenu', async () => {
      const panne: Record<string, unknown> = { ...avecOffre, 'data/cours-libres/exemple-aa.json': EN_PANNE };
      const sans = await monter(EtapeCorrespondance, { ...depart, fichiers: panne, aFaireEnEchange: ['EXM1000'], auChoix: {}, adresse: undefined });
      expect(texte(sans.element)).not.toContain('le chargement a échoué');
      TestBed.resetTestingModule();
      const m = await monter(EtapeCorrespondance, { ...depart, fichiers: panne, retenus: { 'Cours libre 1': 'MAT.2' } });
      expect(texte(m.element)).toContain('Cours de l’université : le chargement a échoué');
      expect(TestBed.inject(DossierService).nombreRetenus()).toBe(1);
      panne['data/cours-libres/exemple-aa.json'] = OFFRE;
      await m.cliquer(m.bouton('Réessayer'));
      expect(texte(m.element.querySelector('app-cours-libres .choisi'))).toBe(
        'Cours retenu MAT.2 Titre MAT.2 1 crédit là-bas, pour une case de 3 crédits : vérifie avec Poly. Enlever MAT.2',
      );
    });
  });

  it('recommandé, prend une case vide de la grille quand on retient son cours d’accueil', async () => {
    const m = await monter(EtapeCorrespondance, { fichiers, universite: 'exemple-aa', aFaireEnEchange: ['EXM2000'], adresse: 'cours=OPT1' });
    expect(texte(m.element.querySelector('.col-detail'))).toContain('OPT1 prendra une case « Cours de concentration » de ta grille, en échange.');
    await m.cliquer(m.element.querySelector<HTMLElement>('.col-detail > app-paire .actions button'));
    const parcours = TestBed.inject(ParcoursService);
    const [cle] = Object.keys(parcours.choix().auChoix ?? {});
    expect(cle).toMatch(/^Cours spécialisés/);
    expect(parcours.choix()).toMatchObject({ aFaireEnEchange: ['EXM2000', 'OPT1'], auChoix: { [cle]: ['OPT1'] } });
    expect(parcours.retenus()).toEqual({ OPT1: 'h1' });
  });
});
