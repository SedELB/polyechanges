import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { abrege, CORRESPONDANCES, GRILLE, GRILLE_LOURDE } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { EN_PANNE, FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { EtapeCorrespondance } from './correspondance';

describe('EtapeCorrespondance', () => {
  async function rendre(depart: Depart = {}) {
    const m = await monter(EtapeCorrespondance, { universite: 'exemple-aa', ...depart });
    return {
      ...m,
      /** Les lignes de la liste de gauche, par section. */
      liste: () => [...m.element.querySelectorAll('.col-liste section')].map((s) => [texte(s.querySelector('h2')), [...s.querySelectorAll('.liste a')].map(texte)]),
      /** Les cases « Choisir un autre cours ». */
      cases: () => [...m.element.querySelectorAll('.cases a')].map((a) => a.getAttribute('href')),
      /** Les groupes de droite : titre, puis codes. */
      groupes: () =>
        [...m.element.querySelectorAll('details.groupe')].map((g) => [
          texte(g.querySelector('summary')),
          [...g.querySelectorAll('details.autre > summary')].map(texte),
        ]),
      premiere: () => m.element.querySelector('.col-detail > app-paire'),
    };
  }

  it('demande ce qui manque, avec le lien qui débloque', async () => {
    const sansProfil = await rendre({ profil: false });
    expect(sansProfil.element.querySelector('.vide a')?.getAttribute('href')).toContain('/profil');
    TestBed.resetTestingModule();
    const { element } = await monter(EtapeCorrespondance);
    expect(texte(element.querySelector('.vide'))).toContain('Il manque une université');
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/universite');
  });

  describe('une université sans cours sur le site, choisie avant qu’on la bloque', () => {
    const fichiers = {
      ...FICHIERS_EXEMPLE,
      'data/couverture.json': { 'exemple-aa': { cours: 4, sigles: ['EXM1000'] }, 'exemple-bb': { cours: 0, sigles: [], raison: 'Raison d’exemple.' } },
    };
    const ouvrir = (depart: Depart = {}) => rendre({ universite: 'exemple-bb', aFaireEnEchange: ['EXM1000'], fichiers, ...depart });
    const choix = () => TestBed.inject(GuideService).choix();

    it('dit pourquoi la page est vide, au lieu de « Non disponible »', async () => {
      const { element, bouton } = await ouvrir();
      expect(texte(element.querySelector('.vide h2'))).toBe('Pas encore de cours pour Université d’exemple BB');
      expect(texte(element.querySelector('.vide'))).toContain('Raison d’exemple.');
      expect(texte(element)).not.toContain('Non disponible');
      expect(bouton('Retirer de mes choix')).toBeNull();
      expect(bouton('Répertoire MoveOn de Poly')?.getAttribute('href')).toBe('https://polymtl.adv-pub.moveonca.com/report-page-3030/');
    });

    it('« Changer d’université » libère sa place et ouvre sa fiche, où sont les plus proches ; « Annuler » la remet', async () => {
      const { cliquer, bouton, attendre } = await ouvrir();
      await cliquer(bouton('Changer d’université'));
      expect(choix()).toEqual([]);
      expect(TestBed.inject(Router).url).toBe('/universite?fiche=exemple-bb');
      TestBed.inject(MessagesService).annuler();
      await attendre();
      expect(choix()).toEqual(['exemple-bb']);
    });

    it('« Retirer de mes choix » passe aux cours d’un autre choix', async () => {
      const { element, cliquer, bouton, liste } = await ouvrir({ ailleurs: { 'exemple-aa': {}, 'exemple-bb': {} } });
      await cliquer(bouton('Retirer de mes choix'));
      expect(choix()).toEqual(['exemple-aa']);
      expect(liste()[0][0]).toBe('Tes cours en échange');
      expect(document.activeElement).toBe(element.querySelector('h1'));
    });
  });

  it('liste les cours en échange avec leur meilleur avis, puis les cours recommandés ici', async () => {
    const { liste, element } = await rendre({ aFaireEnEchange: ['EXM1000', 'EXM2000'] });
    expect(liste()).toEqual([
      ['Tes cours en échange', ['EXM1000 Cours d’exemple 1 équivalence élevée', 'EXM2000 Cours d’exemple 2 équivalence moyenne']],
      ['Recommandés ici', ['H1 Cours hôte d’exemple 1 Pour EXM3000 , Cours d’exemple 3 équivalence moyenne']],
    ]);
    expect(element.textContent).not.toMatch(/meilleurs équivalents|non comparés/);
  });

  it('un cours retenu montre son propre avis, pas le meilleur possible', async () => {
    const { liste } = await rendre({ aFaireEnEchange: ['EXM2000'], retenus: { EXM2000: 'h2' } });
    expect(liste()[0]).toEqual(['Tes cours en échange', ['EXM2000 Cours d’exemple 2 équivalence non relu Retenu']]);
  });

  it('sous 12 crédits, une case par cours qui manque mène à la grille, en mode échange', async () => {
    const { cases, element, cliquer } = await rendre({ aFaireEnEchange: ['EXM1000', 'EXM2000'] });
    expect(texte(element.querySelector('.manque'))).toBe('Il te manque 6 crédits : Poly en demande au moins 12.');
    expect(cases()).toEqual(Array(2).fill('#/grille?mode=echange'));
    await cliquer(element.querySelector<HTMLElement>('button[aria-label="Retirer EXM1000 de l’échange"]'));
    expect(cases()).toHaveLength(3);
    TestBed.resetTestingModule();
    const assez = await rendre({ aFaireEnEchange: ['EXM1000'], fichiers: { ...FICHIERS_EXEMPLE, 'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_LOURDE } });
    expect(assez.cases()).toEqual([]);
    expect(assez.element.querySelector('.manque')).toBeNull();
  });

  it('ne recommande pas un cours d’accueil déjà retenu pour un autre', async () => {
    const { liste } = await rendre({ aFaireEnEchange: ['EXM1000'], retenus: { EXM1000: 'h1' } });
    expect(liste().map(([titre]) => titre)).toEqual(['Tes cours en échange']);
  });

  it('propose d’abord la meilleure équivalence, même à 25 %, puis les autres', async () => {
    const { premiere, groupes } = await rendre({ aFaireEnEchange: ['EXM2000'], adresse: 'cours=EXM2000' });
    expect(texte(premiere()?.querySelector('.avis'))).toBe('Équivalence moyenne');
    expect(texte(premiere()?.querySelector('.trajet .resume summary'))).toBe('1 notion sur 4 trouvée');
    expect(groupes()).toEqual([['Autres équivalences possibles (1)', ['H2 Cours hôte d’exemple 2 non relu']]]);
  });

  it('montre les notions trouvées en points, et les nomme à la demande', async () => {
    const { premiere, cliquer } = await rendre({ aFaireEnEchange: ['EXM1000'] });
    const bloc = () => premiere()!.querySelector<HTMLDetailsElement>('.trajet .resume details')!;
    expect(texte(bloc().querySelector('summary'))).toBe('3 notions sur 4 trouvées');
    expect([...bloc().querySelectorAll('summary i')].map((p) => p.className)).toEqual(['', '', '', 'a-verifier']);
    expect(bloc().open).toBe(false);
    expect([...(premiere()?.querySelectorAll('.trajet .bout') ?? [])].map(texte)[1]).toContain('H1 Cours hôte d’exemple 1');
    await cliquer(bloc().querySelector<HTMLElement>('summary'));
    expect(bloc().open).toBe(true);
    expect([...bloc().querySelectorAll('app-ligne li')].map(texte)).toEqual([
      'Notion d’exemple 0',
      'Notion d’exemple 1',
      'Notion d’exemple 2',
      'Notion d’exemple 3 (à vérifier)',
    ]);
    expect(texte(premiere())).not.toMatch(/%|repérée/);
    expect(texte(premiere())).toContain('Description non disponible');
    expect(texte(premiere()?.querySelector('dl'))).toContain('3 à Poly Non disponible à l’université d’accueil');
  });

  it('sans bonne équivalence, propose la faible comme une équivalence, puis les très faibles, repliées', async () => {
    const correspondances = CORRESPONDANCES.correspondances.map((p) =>
      p.sigle === 'EXM1000' && p.coursHote === 'h1'
        ? { ...p, relecture: { jugement: 'pas-equivalent' as const, raison: 'Raison d’exemple.', relueLe: '2000-01-01' } }
        : p,
    );
    const { liste, groupes, premiere, element } = await rendre({
      aFaireEnEchange: ['EXM1000'],
      fichiers: { ...FICHIERS_EXEMPLE, 'data/correspondances/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances }) },
    });
    expect(liste()[0]).toEqual(['Tes cours en échange', ['EXM1000 Cours d’exemple 1 équivalence faible']]);
    expect(texte(premiere()?.querySelector('.avis'))).toBe('Équivalence faible');
    expect(premiere()?.querySelector('.actions .principal')).not.toBeNull();
    expect(groupes()).toEqual([['Équivalences très faibles (1)', ['H1 Cours hôte d’exemple 1 très faible']]]);
    expect(element.querySelector<HTMLDetailsElement>('details.groupe')?.open).toBe(false);
    expect(element.textContent).not.toMatch(/aucun équivalent/i);
  });

  it('quand rien ne ressemble, montre le cours le plus proche comme équivalence très faible', async () => {
    const avis = { jugement: 'pas-equivalent' as const, raison: 'Autre matière.', relueLe: '2000-01-01' };
    const correspondances = CORRESPONDANCES.correspondances.map((p) =>
      p.sigle === 'EXM1000' ? { ...p, relecture: avis, ...(p.coursHote === 'h2' && { plusProche: true as const }) } : p,
    );
    const { premiere, groupes, liste } = await rendre({
      aFaireEnEchange: ['EXM1000'],
      fichiers: { ...FICHIERS_EXEMPLE, 'data/correspondances/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances }) },
    });
    expect(liste()[0]).toEqual(['Tes cours en échange', ['EXM1000 Cours d’exemple 1 équivalence très faible']]);
    expect(texte(premiere())).toContain('Équivalence très faible Autre matière.');
    expect(texte(premiere())).toContain('H2 Cours hôte d’exemple 2');
    expect(premiere()?.querySelector('.actions .principal')).toBeNull();
    expect(groupes()).toEqual([['Équivalences très faibles (1)', ['H1 Cours hôte d’exemple 1 très faible']]]);
  });

  it('un cours qu’aucune paire ne couvre dit qu’il n’est pas encore comparé, et où il l’est', async () => {
    const { liste, element } = await rendre({
      aFaireEnEchange: ['EXM1000'],
      fichiers: { ...FICHIERS_EXEMPLE, 'data/correspondances/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances: [] }) },
    });
    expect(liste()[0][1]).toEqual(['EXM1000 Cours d’exemple 1 pas encore comparé']);
    expect(texte(element.querySelector('.col-detail .vide'))).toContain('Pas encore comparé ici');
    expect(element.querySelector('.col-detail .vide a')?.getAttribute('href')).toContain('/equivalences?cours=EXM1000');
  });

  it('retient un cours, le montre dans la liste, et « Annuler » revient en arrière', async () => {
    const { cliquer, premiere, liste, attendre } = await rendre({ aFaireEnEchange: ['EXM1000'] });
    await cliquer(premiere()?.querySelector<HTMLElement>('.actions button'));
    const parcours = TestBed.inject(ParcoursService);
    expect(parcours.retenus()).toEqual({ EXM1000: 'h1' });
    expect(liste()[0][1][0]).toContain('Retenu');
    TestBed.inject(MessagesService).annuler();
    await attendre();
    expect(parcours.retenus()).toEqual({});
  });

  it('ajoute à l’échange un cours recommandé quand on retient son cours d’accueil, et le dit avant', async () => {
    const { cliquer, premiere } = await rendre({ aFaireEnEchange: ['EXM1000'], adresse: 'cours=EXM3000' });
    expect(texte(premiere())).toContain('EXM3000 sera ajouté à tes cours en échange.');
    await cliquer(premiere()?.querySelector<HTMLElement>('.actions button'));
    expect(TestBed.inject(ParcoursService).choix().aFaireEnEchange).toEqual(['EXM1000', 'EXM3000']);
  });

  it('enlève un cours de l’échange avec sa croix, son cours retenu aussi, et « Annuler » les remet', async () => {
    const { cliquer, element, liste, attendre } = await rendre({ aFaireEnEchange: ['EXM1000', 'EXM2000'], retenus: { EXM1000: 'h1' }, adresse: 'cours=EXM1000' });
    const parcours = TestBed.inject(ParcoursService);
    await cliquer(element.querySelector<HTMLElement>('button[aria-label="Retirer EXM1000 de l’échange"]'));
    expect(parcours.choix().aFaireEnEchange).toEqual(['EXM2000']);
    expect(parcours.retenus()).toEqual({});
    expect(liste()[0][1]).toHaveLength(1);
    expect(texte(element.querySelector('.col-detail h2'))).toContain('EXM2000');
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('EXM1000 retiré de l’échange');
    TestBed.inject(MessagesService).annuler();
    await attendre();
    expect(parcours.choix().aFaireEnEchange).toEqual(['EXM1000', 'EXM2000']);
    expect(parcours.retenus()).toEqual({ EXM1000: 'h1' });
  });

  it('ne remplace pas par un autre un cours de l’adresse qui n’est pas dans les listes : il le dit', async () => {
    const horsGrille = await rendre({ aFaireEnEchange: ['EXM1000'], adresse: 'cours=EXM8000' });
    const detail = horsGrille.element.querySelector('.col-detail');
    expect(texte(detail)).toContain('EXM8000 n’est pas dans ta grille');
    expect(texte(detail)).not.toContain('EXM1000');
    expect(horsGrille.bouton('Voir ses équivalents')?.getAttribute('href')).toContain('/equivalences?cours=EXM8000');
    document.body.append(horsGrille.element);
    await horsGrille.cliquer(horsGrille.element.querySelector<HTMLElement>('.col-liste li a'));
    expect(texte(document.activeElement)).toBe('Pour EXM1000, Cours d’exemple 1');
    horsGrille.element.remove();
    TestBed.resetTestingModule();
    const dejaFait = await rendre({ dejaCompletes: ['EXM1000'], adresse: 'cours=EXM1000' });
    expect(texte(dejaFait.element.querySelector('.col-detail'))).toContain('EXM1000 n’est pas dans tes cours en échange');
  });

  it('sans cours en échange, montre quatre cases à choisir et ouvre la première recommandation', async () => {
    const { element, liste, cases } = await rendre();
    expect(cases()).toHaveLength(4);
    expect(liste()[1][1]).toHaveLength(3);
    expect(texte(element.querySelector('.col-detail h2'))).toBe('Pour EXM1000, Cours d’exemple 1');
  });

  it('offre « Réessayer » après une erreur, et relit vraiment le fichier', async () => {
    const fichiers: Record<string, unknown> = { ...FICHIERS_EXEMPLE, 'data/correspondances/exemple-aa.json': EN_PANNE };
    const { element, cliquer, bouton } = await rendre({ aFaireEnEchange: ['EXM1000'], fichiers });
    expect(texte(element.querySelector('[role="alert"]'))).toContain('Cours de l’université : le chargement a échoué');
    fichiers['data/correspondances/exemple-aa.json'] = abrege(CORRESPONDANCES);
    await cliquer(bouton('Réessayer'));
    expect(element.querySelector('[role="alert"]')).toBeNull();
    expect(element.querySelector('app-paire')).not.toBeNull();
  });
});
