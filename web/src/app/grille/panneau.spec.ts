import { TestBed } from '@angular/core/testing';
import type { CoursPolyResume } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { abrege, CORRESPONDANCES, COURS_HOTES, GRILLE_A_REMPLIR, OPTIONS } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { EN_PANNE, FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { EtapeBilan } from '../etapes/bilan';
import { EtapeCorrespondance } from '../etapes/correspondance';
import { EtapeGrille } from '../etapes/grille';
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
    const m = await monter(EtapeGrille, { fichiers: FICHIERS, ...depart });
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
      echange: () => texte(m.element.querySelectorAll('.totaux dd.nombre')[1]),
    };
  }

  it('ne lit les cours au choix qu’à l’ouverture d’une case, et montre les mieux couverts d’abord', async () => {
    const { ouvrir, cours, ligne, panneau, laCase } = await rendre();
    expect(panneau()).toBeNull();
    await ouvrir(SPE);
    expect(laCase(SPE).getAttribute('aria-expanded')).toBe('true');
    expect(texte(panneau()?.querySelector('header'))).toBe('Cours de concentration Trimestre 4, 3 cr. Fermer');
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
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('OPT1 choisi et ajouté à l’échange');
    TestBed.inject(MessagesService).annuler();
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
    // Le mode est resté « Déjà complété » alors que le cours est en échange.
    document.body.append(element);
    await cliquer(laCase(SPE));
    expect(document.activeElement).toBe(laCase(SPE));
    element.remove();
    expect(texte(laCase(SPE))).toContain('Choisir');
    expect(laCase(SPE, 1).dataset['sigle']).toBe('OPT2');
    expect(panneau()).toBeNull();
    expect(garde()).toMatchObject({ aFaireEnEchange: ['OPT2'], dejaCompletes: [] });
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('OPT1 retiré');
    TestBed.inject(MessagesService).annuler();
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
    expect(texte(panneau()!.querySelector('[role="alert"]'))).toBe('Il faut d’abord avoir complété EXM1000 et 70 crédits.');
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
    expect(texte(panneau())).toContain('Tu as commencé l’orientation Maths');
    await dansLePanneau('Changer d’orientation (retire 1 cours)');
    expect(echange()).toContain('0 cr.');
    expect(cours()).toEqual(['GES1', 'GES2']);
  });

  it('sans liste publiée, montre les cours connus, sans ceux de la concentration ni les projets, avec une recherche', async () => {
    const { ouvrir, cours, panneau, element, attendre, agir, laCase } = await rendre();
    await ouvrir(LIBRE);
    expect(cours().sort()).toEqual(['GES1', 'GES2', 'MAT1', 'MAT2']);
    expect(texte(panneau())).toContain('Voici 4 cours au choix que ce site connaît, sans ceux de ta concentration.');
    const champ = element.querySelector<HTMLInputElement>('#recherche-case')!;
    champ.value = 'mat1';
    champ.dispatchEvent(new Event('input'));
    await attendre();
    expect(cours()).toEqual(['MAT1']);
    await agir('MAT1');
    expect(laCase(LIBRE).dataset['sigle']).toBe('MAT1');
  });

  it('en mode échange, un clic coche une case libre, un deuxième la décoche ; « Changer » ouvre ses cours', async () => {
    const { laCase, cliquer, ouvrir, panneau, garde, echange, dansLePanneau, element } = await rendre({ adresse: 'mode=echange' });
    expect(element.querySelector<HTMLInputElement>('input[value="echange"]')?.checked).toBe(true);
    expect(texte(laCase(LIBRE))).toContain('Cocher');
    expect(texte(laCase(SPE))).toContain('Choisir');
    document.body.append(element);
    await cliquer(laCase(LIBRE));
    expect(document.activeElement).toBe(laCase(LIBRE));
    element.remove();
    expect(panneau()).toBeNull();
    expect(garde().aFaireEnEchange).toEqual(['Cours libre 1']);
    expect(echange()).toContain('3 cr.');
    await ouvrir(LIBRE);
    expect(texte(panneau()?.querySelector('.ton-choix'))).toContain('Ton choix : Cours libre 1 N’importe quel cours de ton université d’accueil.');
    expect(panneau()?.querySelector('fieldset')).toBeNull();
    expect(panneau()?.querySelector('.libre')).toBeNull();
    await dansLePanneau('Retirer');
    expect(garde().aFaireEnEchange).toEqual([]);
    expect(texte(laCase(LIBRE))).toContain('Cours au choix');
    await dansLePanneau('Fermer');
    await cliquer(laCase(LIBRE));
    expect(garde().aFaireEnEchange).toEqual(['Cours libre 1']);
    await cliquer(laCase(LIBRE));
    expect(garde().aFaireEnEchange).toEqual([]);
  });

  it('en mode « Déjà complété », le panneau propose d’abord le cours libre', async () => {
    const { ouvrir, panneau, cliquer, garde, laCase } = await rendre();
    await ouvrir(LIBRE, 1);
    await cliquer(panneau()?.querySelector<HTMLElement>('.libre button'));
    expect(garde()).toMatchObject({ aFaireEnEchange: ['Cours libre 2'] });
    expect(texte(laCase(LIBRE, 1))).toContain('Cours libre 2');
    expect(panneau()).toBeNull();
  });

  it('dit « Non disponible » quand Poly ne publie aucune liste', async () => {
    const { ouvrir, panneau } = await rendre();
    await ouvrir('Maîtrise');
    expect(texte(panneau())).toContain('Liste : Non disponible');
  });

  it('un projet est placé sans entrer dans l’échange', async () => {
    const { ouvrir, agir, echange, element } = await rendre();
    await ouvrir('Projet');
    await agir('PRO1');
    expect(element.querySelector('[data-sigle="PRO1"]')).not.toBeNull();
    expect(echange()).toContain('0 cr.');
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('PRO1 choisi');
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
    const { element } = await rendre(EtapeBilan, ['OPT1'], { OPT1: 'h1' });
    expect(texte(element)).toContain('OPT1');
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
    expect(cours()).toHaveLength(1);
    expect([...m.element.querySelectorAll('.retirable a')].map(texte)[1]).toBe('Cours libre 1 H3 Cours hôte d’exemple 3 Retenu');
    await m.cliquer(m.element.querySelector<HTMLElement>('button[aria-label="Retirer Cours libre 1 de l’échange"]'));
    expect(TestBed.inject(ParcoursService).choix()).toMatchObject({ aFaireEnEchange: ['EXM1000'], auChoix: { [`${LIBRE}@`]: [] } });
    TestBed.resetTestingModule();
    const bilan = await monter(EtapeBilan, { ...depart, retenus: { 'Cours libre 1': 'h3' } });
    expect(texte(bilan.element.querySelector('.lignes li'))).toContain('Cours libre 1 Cours au choix 3 cr. à Poly vers Au choix H3 Cours hôte d’exemple 3');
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
