import { TestBed } from '@angular/core/testing';
import type { CoursPolyResume } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { abrege, CORRESPONDANCES, GRILLE_A_REMPLIR, OPTIONS } from '../../testing/donnees-exemple';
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
      ouvrir: (debut: string, rang = 0) => m.cliquer(laCase(debut, rang)),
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
    expect(texte(panneau())).toContain('Trimestre 4');
    expect(cours()).toEqual(['OPT2', 'OPT1', 'OPT3', 'EXM3000', 'OPT4']);
    expect(ligne('OPT1')).toContain('2 universités avec un équivalent Préalable : EXM1000 et 70 crédits');
    expect(ligne('OPT3')).toContain('Aucun équivalent trouvé');
    expect(ligne('OPT3')).toContain('Exigence écrite par Poly : « MTH9999 ou l’équivalent »');
    expect(ligne('OPT4')).toContain('Équivalents : Non disponible');
    expect(ligne('EXM3000')).toContain('Déjà dans ta grille : Automne, année 2');
    expect(texte(panneau())).toContain('Celle de ton année d’admission peut être différente.');
  });

  it('choisir place le cours dans la grille et l’échange ; « Annuler » le retire', async () => {
    const { ouvrir, agir, element, echange, laCase, garde, attendre } = await rendre();
    await ouvrir(SPE);
    await agir('OPT1');
    const station = element.querySelector('[data-sigle="OPT1"]');
    expect(station?.classList.contains('echange')).toBe(true);
    expect(texte(laCase(SPE))).toContain('3 cr. sur 6 Choisir');
    expect(echange()).toBe('3 cr.');
    expect(garde()).toMatchObject({ aFaireEnEchange: ['OPT1'], auChoix: { [laCase(SPE).dataset['case']!]: ['OPT1'] } });
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('OPT1 choisi et ajouté à l’échange');
    TestBed.inject(MessagesService).annuler();
    await attendre();
    expect(element.querySelector('[data-sigle="OPT1"]')).toBeNull();
    expect(echange()).toBe('0 cr.');
  });

  it('dit qu’une case est pleine, écrit le dépassement, et permet de retirer', async () => {
    const { ouvrir, agir, ligne, laCase, panneau, element } = await rendre();
    await ouvrir(SPE);
    await agir('OPT1');
    await agir('OPT3');
    expect(ligne('OPT2')).toContain('Case pleine');
    expect(texte(laCase(SPE))).toContain('7 cr. sur 6 Changer');
    expect(texte(panneau()?.querySelector('app-jauge .alerte'))).toContain('7 cr. choisis sur 6');
    await agir('OPT3');
    expect(ligne('OPT2')).toContain('Choisir');
    expect(element.querySelector('[data-sigle="OPT3"]')).toBeNull();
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
    expect(echange()).toBe('0 cr.');
    expect(cours()).toEqual(['GES1', 'GES2']);
  });

  it('sans liste publiée, montre les cours connus, avec une recherche', async () => {
    const { ouvrir, cours, panneau, element, attendre, agir } = await rendre();
    await ouvrir(LIBRE);
    expect(cours()).toHaveLength(OPTIONS.cours.length);
    expect(texte(panneau())).toContain('Voici les 11 cours au choix que ce site connaît.');
    const champ = element.querySelector<HTMLInputElement>('#recherche-case')!;
    champ.value = 'opt4';
    champ.dispatchEvent(new Event('input'));
    await attendre();
    expect(cours()).toEqual(['OPT4']);
    await agir('OPT4');
    expect(texte(element.querySelector('.a-placer .pose'))).toContain('OPT4');
    // Choisir garde la recherche en place.
    expect(champ.value).toBe('opt4');
    expect(cours()).toEqual(['OPT4']);
  });

  it('montre le refus d’un cours choisi sans trimestre : il n’est pas dans le plan', async () => {
    const { ouvrir, agir, element, cliquer } = await rendre();
    await ouvrir(LIBRE);
    await agir('OPT1');
    await cliquer(element.querySelector<HTMLElement>('.pose'));
    expect(texte(element.querySelector('.a-placer [role="alert"]'))).toContain('il faut d’abord EXM1000');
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
    expect(echange()).toBe('0 cr.');
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('PRO1 choisi');
  });

  it('garde le focus sur le bouton après un choix ; Échap ferme le panneau et rend le focus à la case', async () => {
    const { ouvrir, element, panneau, laCase, attendre, agir } = await rendre();
    document.body.append(element);
    await ouvrir(SPE);
    expect(document.activeElement?.id).toBe('titre-case');
    const bouton = panneau()!.querySelector<HTMLElement>('.cours button')!;
    bouton.focus();
    await agir('OPT2');
    expect(texte(bouton)).toContain('Retirer');
    expect(document.activeElement).toBe(bouton);
    panneau()!.querySelector('dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await attendre();
    expect(panneau()).toBeNull();
    expect(document.activeElement).toBe(laCase(SPE));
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
});
