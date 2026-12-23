import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { abrege, CORRESPONDANCES, GRILLE } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { EN_PANNE, FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { ParcoursService } from '../parcours/parcours';
import { EtapeCorrespondance } from './correspondance';

describe('EtapeCorrespondance', () => {
  async function rendre(depart: Depart = {}) {
    const m = await monter(EtapeCorrespondance, { universite: 'exemple-aa', ...depart });
    return {
      ...m,
      /** Les lignes de la liste de gauche, par section. */
      liste: () => [...m.element.querySelectorAll('.col-liste section')].map((s) => [texte(s.querySelector('h2')), [...s.querySelectorAll('li a')].map(texte)]),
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

  it('liste les cours en échange avec leur meilleur avis, puis ceux à envisager', async () => {
    const { liste, element } = await rendre({ aFaireEnEchange: ['EXM1000', 'EXM2000'] });
    expect(liste()).toEqual([
      ['Tes cours en échange', ['EXM1000 Cours d’exemple 1 équivalence élevée', 'EXM2000 Cours d’exemple 2 équivalence moyenne']],
      ['À envisager aussi', ['EXM3000 Cours d’exemple 3 équivalence moyenne']],
    ]);
    expect(element.textContent).toContain('jamais une équivalence officielle');
  });

  it('signale l’université où plus de tes cours ont un équivalent, avec le lien pour comparer', async () => {
    const couverture = { 'exemple-aa': { cours: 9, sigles: ['EXM1000'] }, 'exemple-bb': { cours: 9, sigles: ['EXM1000', 'EXM2000'] } };
    const fichiers = { ...FICHIERS_EXEMPLE, 'data/couverture.json': couverture };
    const { element } = await rendre({ fichiers, aFaireEnEchange: ['EXM1000', 'EXM2000'] });
    expect(texte(element.querySelector('.ailleurs'))).toContain('1 sur 2 ici, 2 sur 2 à Université d’exemple BB');
    expect(element.querySelector('.ailleurs a')?.getAttribute('href')).toContain('u=exemple-aa,exemple-bb');
    TestBed.resetTestingModule();
    expect((await rendre({ fichiers, aFaireEnEchange: ['EXM1000'] })).element.querySelector('.ailleurs')).toBeNull();
  });

  it('retient d’un coup le meilleur équivalent de chaque cours, et l’annule d’un coup', async () => {
    const correspondances = CORRESPONDANCES.correspondances.map((p) =>
      p.sigle === 'EXM2000' && p.coursHote === 'h2'
        ? { ...p, relecture: { jugement: 'moyenne' as const, raison: 'Raison d’exemple.', relueLe: '2000-01-01' } }
        : p,
    );
    const { cliquer, bouton, element } = await rendre({
      aFaireEnEchange: ['EXM1000', 'EXM2000'],
      fichiers: { ...FICHIERS_EXEMPLE, 'data/correspondances/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances }) },
    });
    const parcours = TestBed.inject(ParcoursService);
    await cliquer(bouton('Retenir les 2 meilleurs équivalents'));
    expect(parcours.retenus()).toEqual({ EXM1000: 'h1', EXM2000: 'h2' });
    expect(element.textContent).not.toContain('meilleurs équivalents');
    TestBed.inject(MessagesService).annuler();
    expect(parcours.retenus()).toEqual({});
  });

  it('ne propose pas deux fois le même cours d’accueil', async () => {
    const { element } = await rendre({ aFaireEnEchange: ['EXM1000', 'EXM2000'] });
    expect(element.textContent).not.toContain('meilleurs équivalents');
  });

  it('propose d’abord l’équivalence, même à 25 %, et met à part ce qui est faible ou non relu', async () => {
    const { premiere, groupes } = await rendre({ aFaireEnEchange: ['EXM2000'], adresse: 'cours=EXM2000' });
    expect(texte(premiere()?.querySelector('.avis'))).toBe('Équivalence moyenne');
    expect(texte(premiere()?.querySelector('.trajet .resume'))).toBe('1 notion repérée sur 4 (25 %) : voir');
    expect(groupes()).toEqual([['Cours qui ressemblent un peu (1)', ['H2 Cours hôte d’exemple 2 non relu']]]);
  });

  it('dessine à la demande les notions couvertes et manquantes', async () => {
    const { premiere, cliquer, bouton } = await rendre({ aFaireEnEchange: ['EXM1000'] });
    const arrets = () => [...(premiere()?.querySelectorAll('.trajet li:not(.bout)') ?? [])].map(texte);
    expect(arrets()).toEqual(['3 notions repérées sur 4 (75 %) : voir']);
    expect([...(premiere()?.querySelectorAll('.trajet .bout') ?? [])].map(texte)[1]).toContain('H1 Cours hôte d’exemple 1');
    await cliquer(bouton('3 notions repérées sur 4 (75 %) : voir'));
    expect(arrets().slice(1)).toEqual([
      'Notion d’exemple 0',
      'Notion d’exemple 1',
      'Notion d’exemple 2',
      'Notion d’exemple 3 (non repérée)',
    ]);
    expect(texte(premiere())).toContain('Description Non disponible');
    expect(texte(premiere()?.querySelector('dl'))).toContain('3 à Poly Non disponible à l’université d’accueil');
  });

  it('écarte un cours jugé non équivalent, mais le laisse visible avec sa raison', async () => {
    const correspondances = CORRESPONDANCES.correspondances.map((p) =>
      p.sigle === 'EXM1000' && p.coursHote === 'h1'
        ? { ...p, relecture: { jugement: 'pas-equivalent' as const, raison: 'Raison d’exemple.', relueLe: '2000-01-01' } }
        : p,
    );
    const { liste, groupes, element } = await rendre({
      aFaireEnEchange: ['EXM1000'],
      fichiers: { ...FICHIERS_EXEMPLE, 'data/correspondances/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances }) },
    });
    expect(liste()[0]).toEqual(['Tes cours en échange', ['EXM1000 Cours d’exemple 1 aucun équivalent trouvé']]);
    expect(groupes().at(-1)).toEqual(['Écartés après relecture (1)', ['H1 Cours hôte d’exemple 1 écarté']]);
    expect(element.textContent).toContain('Raison d’exemple.');
  });

  it('sans équivalent, montre le cours le plus proche sans le faire passer pour un équivalent', async () => {
    const avis = { jugement: 'pas-equivalent' as const, raison: 'Autre matière.', relueLe: '2000-01-01' };
    const correspondances = CORRESPONDANCES.correspondances.map((p) =>
      p.sigle === 'EXM1000' ? { ...p, relecture: avis, ...(p.coursHote === 'h2' && { plusProche: true as const }) } : p,
    );
    const { element, premiere, groupes, liste } = await rendre({
      aFaireEnEchange: ['EXM1000'],
      fichiers: { ...FICHIERS_EXEMPLE, 'data/correspondances/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances }) },
    });
    expect(liste()[0]).toEqual(['Tes cours en échange', ['EXM1000 Cours d’exemple 1 aucun équivalent trouvé']]);
    expect(texte(element.querySelector('.col-detail > h3'))).toBe('Le plus proche, pas un équivalent');
    expect(texte(premiere())).toContain('Pas équivalent Autre matière.');
    expect(texte(premiere())).toContain('H2 Cours hôte d’exemple 2');
    expect(premiere()?.querySelector('.actions .principal')).toBeNull();
    // Il n'est pas répété parmi les écartés.
    expect(groupes()).toEqual([['Écartés après relecture (1)', ['H1 Cours hôte d’exemple 1 écarté']]]);
  });

  it('ne dit pas « aucun équivalent » d’un cours que Poly ne décrit pas : il n’est pas comparé', async () => {
    const cours = GRILLE.cours.map((c) => (c.sigle === 'EXM1000' ? { ...c, sansDescription: true as const } : c));
    const { liste, element } = await rendre({
      aFaireEnEchange: ['EXM1000'],
      fichiers: {
        ...FICHIERS_EXEMPLE,
        'data/grilles/EXA/A2000-H2001/exemple.json': { ...GRILLE, cours },
        'data/correspondances/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances: [] }),
      },
    });
    expect(liste()[0][1]).toEqual(['EXM1000 Cours d’exemple 1 non comparé']);
    expect(texte(element.querySelector('.col-detail .vide'))).toContain('non comparé');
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

  it('ajoute à l’échange un cours seulement « à envisager » quand on retient son cours d’accueil, et le dit avant', async () => {
    const { cliquer, premiere } = await rendre({ aFaireEnEchange: ['EXM1000'], adresse: 'cours=EXM3000' });
    expect(texte(premiere())).toContain('EXM3000 sera ajouté à tes cours en échange.');
    await cliquer(premiere()?.querySelector<HTMLElement>('.actions button'));
    expect(TestBed.inject(ParcoursService).choix().aFaireEnEchange).toEqual(['EXM1000', 'EXM3000']);
  });

  it('résume les cours de l’université non comparés, avec la liste repliée', async () => {
    const { element } = await rendre({ aFaireEnEchange: ['EXM1000'] });
    const details = element.querySelector('details.non-comparees');
    expect(details?.hasAttribute('open')).toBe(false);
    expect(texte(details?.querySelector('summary'))).toBe('2 cours de Université d’exemple AA non comparés : description non disponible');
    expect([...(details?.querySelectorAll('li') ?? [])].map(texte)).toEqual(['H1 Cours hôte d’exemple 1', 'H2 Cours hôte d’exemple 2']);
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

  it('sans cours en échange, le dit et garde les cours à envisager', async () => {
    const { element, liste } = await rendre();
    expect(texte(element.querySelector('.aucun'))).toContain('Aucun pour l’instant');
    expect(liste()[1][1]).toHaveLength(3);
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
