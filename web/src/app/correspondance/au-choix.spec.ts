import { TestBed } from '@angular/core/testing';
import type { Correspondance, JugementRelecture } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { abrege, CORRESPONDANCES, GRILLE_A_REMPLIR, OPTIONS } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { EN_PANNE, FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { EtapeCorrespondance } from '../etapes/correspondance';
import { ParcoursService } from '../parcours/parcours';
import { AuChoix } from './au-choix';

const [modele] = CORRESPONDANCES.correspondances;
const paire = (sigle: string, coursHote: string, jugement: JugementRelecture, pourcentage = 50): Correspondance => ({
  ...modele, sigle, coursHote, pourcentage, relecture: { jugement, raison: `Raison ${sigle} ${coursHote}.`, relueLe: '2000-01-01' },
});
const fichiersAvec = (correspondances: Correspondance[]) => ({
  ...FICHIERS_EXEMPLE,
  'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_A_REMPLIR,
  'data/options/EXA.json': OPTIONS,
  'data/couverture.json': { 'exemple-aa': { cours: 2, sigles: ['EXM1000', ...new Set(correspondances.filter((p) => p.relecture?.jugement !== 'faible').map((p) => p.sigle))] } },
  'data/correspondances-choix/exemple-aa.json': abrege({ ...CORRESPONDANCES, correspondances }),
});
const FICHIERS = fichiersAvec([
  paire('OPT1', 'h1', 'moyenne'),
  paire('OPT1', 'h2', 'moyenne', 25),
  paire('OPT2', 'h2', 'elevee'),
  paire('OPT4', 'h1', 'faible'),
  paire('MAT1', 'h1', 'elevee'),
  paire('MAT2', 'h2', 'moyenne'),
  paire('GES1', 'h1', 'moyenne'),
]);

describe('AuChoix', () => {
  async function rendre(depart: Depart = {}) {
    const m = await monter(AuChoix, { fichiers: FICHIERS, universite: 'exemple-aa', ...depart });
    const parcours = TestBed.inject(ParcoursService);
    const blocs = () => [...m.element.querySelectorAll<HTMLElement>('.col-detail section.carte:not([aria-labelledby="orientation"]), details.orientation')];
    const bloc = (titre: string) => blocs().find((b) => texte(b.querySelector('h2, summary strong')) === titre);
    const ligne = (titre: string, sigle: string) =>
      [...(bloc(titre)?.querySelectorAll<HTMLElement>('.lignes > li') ?? [])].find((l) => texte(l.querySelector('strong')) === sigle);
    return {
      ...m,
      parcours,
      blocs: () => blocs().map((b) => [texte(b.querySelector('h2, summary strong')), [...b.querySelectorAll('.lignes > li')].map((l) => texte(l.querySelector('strong')))]),
      bloc: (titre: string) => texte(bloc(titre)),
      ligne: (titre: string, sigle: string) => texte(ligne(titre, sigle)),
      bouton: (titre: string, sigle: string) => ligne(titre, sigle)?.querySelector<HTMLButtonElement>('.fin button') ?? null,
      agir: (titre: string, sigle: string) => m.cliquer(ligne(titre, sigle)?.querySelector('.fin button')),
      cases: () => [...m.element.querySelectorAll('.cases li')].map(texte),
    };
  }

  it('demande ce qui manque, avec le lien qui débloque', async () => {
    const sansProfil = await rendre({ profil: false });
    expect(sansProfil.element.querySelector('.vide a')?.getAttribute('href')).toContain('/profil');
    TestBed.resetTestingModule();
    const { element } = await rendre({ universite: undefined });
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/universite');
  });

  it('montre par case les cours faisables, les meilleurs d’abord, et les cases à gauche', async () => {
    const { blocs, bloc, ligne, element, cases } = await rendre();
    expect(texte(element.querySelector('.intro'))).toContain('Cours au choix faisables à Université d’exemple AA 5 cours peuvent remplir tes cases et ont un équivalent ici.');
    expect(blocs()).toEqual([
      ['Cours spécialisés', ['OPT2', 'OPT1']],
      ['Cours au choix', ['OPT2', 'MAT1', 'OPT1', 'MAT2', 'GES1']],
      ['Maths', ['MAT1', 'MAT2']],
      ['Gestion', ['GES1']],
      ['Orientation personnalisée', ['OPT2', 'MAT1', 'OPT1', 'MAT2', 'GES1']],
    ]);
    expect(bloc('Cours spécialisés')).toContain('0 cr. choisis sur 6. 2 cours sur 4 faisables ici.');
    expect(bloc('Cours au choix')).toContain('Poly ne publie pas de liste : 5 des 10 cours connus de ce site sont faisables ici.');
    expect(ligne('Cours spécialisés', 'OPT1')).toContain('H1 Crédits : Non disponible Cours hôte d’exemple 1 Équivalence moyenne Raison OPT1 h1.');
    expect(ligne('Cours spécialisés', 'OPT1')).toContain('1 autre équivalent possible ici');
    expect(cases()).toEqual([
      'Cours spécialisés Trimestre 4 0 cr. choisis sur 6',
      'Orientation Trimestre 4 0 cr. choisis sur 3',
      'Orientation Trimestre 4 0 cr. choisis sur 3',
      'Cours au choix Sans trimestre précis 0 cr. choisis sur 6',
      'Maîtrise intégrée Sans trimestre précis 0 cr. choisis sur 12',
      'Orientation Pas encore commencée',
    ]);
  });

  it('« Ajouter » pose le cours, le met en échange et retient le cours d’accueil ; « Annuler » défait les trois', async () => {
    const { agir, ligne, parcours, cases, bouton, attendre, element } = await rendre();
    await agir('Cours spécialisés', 'OPT1');
    expect(parcours.choix()).toMatchObject({ aFaireEnEchange: ['OPT1'], auChoix: { 'Cours spécialisés — Suggestion : 6 cr.@2-hiver': ['OPT1'] } });
    expect(parcours.retenus()).toEqual({ OPT1: 'h1' });
    expect(cases()[0]).toBe('Cours spécialisés Trimestre 4 3 cr. choisis sur 6 OPT1');
    expect(ligne('Cours spécialisés', 'OPT1')).toContain('Retirer : OPT1 Placé : Trimestre 4 H1 retenu');
    // Le même cours, dans un bloc qui l'accepte aussi.
    expect(ligne('Cours au choix', 'OPT1')).toContain('Déjà choisi : Trimestre 4');
    expect(bouton('Cours au choix', 'OPT1')).toBeNull();
    expect(texte(element.querySelector('app-suite'))).toContain('1 cours retenu sur 1');
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('OPT1 ajouté à l’échange, H1 retenu');
    TestBed.inject(MessagesService).annuler();
    await attendre();
    expect(parcours.choix().aFaireEnEchange).toEqual([]);
    expect(parcours.retenus()).toEqual({});
    expect(texte(bouton('Cours spécialisés', 'OPT1'))).toContain('Ajouter');
  });

  it('« Retirer » enlève le cours de la case, de l’échange et du bilan', async () => {
    const { agir, parcours } = await rendre();
    await agir('Cours spécialisés', 'OPT2');
    await agir('Cours spécialisés', 'OPT2');
    expect(parcours.choix().aFaireEnEchange).toEqual([]);
    expect(parcours.retenus()).toEqual({});
  });

  it('ne retient pas deux fois le même cours d’accueil : passe au suivant, sinon le dit', async () => {
    const { agir, ligne, parcours, blocs } = await rendre();
    const avant = blocs()[0];
    await agir('Maths', 'MAT1');
    expect(ligne('Cours spécialisés', 'OPT1')).toContain('H2');
    await agir('Cours spécialisés', 'OPT2');
    expect(blocs()[0]).toEqual(avant);
    expect(ligne('Cours spécialisés', 'OPT1')).toContain('H1 est déjà retenu pour MAT1');
    await agir('Cours spécialisés', 'OPT1');
    expect(parcours.choix().aFaireEnEchange).toContain('OPT1');
    expect(parcours.retenus()).toEqual({ MAT1: 'h1', OPT2: 'h2' });
    expect(ligne('Cours spécialisés', 'OPT1')).toContain('Choisir son cours d’accueil');
  });

  it('remplit la deuxième case quand la première est pleine, puis dit « Case pleine »', async () => {
    const { agir, ligne, bouton } = await rendre();
    await agir('Orientation personnalisée', 'OPT1');
    await agir('Orientation personnalisée', 'OPT2');
    expect(ligne('Orientation personnalisée', 'MAT1')).toContain('Case pleine');
    expect(bouton('Orientation personnalisée', 'MAT1')?.disabled).toBe(true);
  });

  it('une orientation commencée cache les autres, et reste ouverte quand on retire son dernier cours', async () => {
    const { agir, blocs, element, cases } = await rendre();
    await agir('Gestion', 'GES1');
    expect(blocs().map(([t]) => t)).toEqual(['Cours spécialisés', 'Cours au choix', 'Gestion']);
    expect(texte(element.querySelector('[aria-labelledby="orientation"]'))).toContain('les autres sont cachées');
    expect(cases().some((c) => c.startsWith('Gestion'))).toBe(true);
    await agir('Gestion', 'GES1');
    const ouvertes = [...element.querySelectorAll<HTMLDetailsElement>('details.orientation')].filter((d) => d.open).map((d) => texte(d.querySelector('strong')));
    expect(ouvertes).toEqual(['Maths', 'Gestion']);
  });

  it('nomme les orientations sans rien ici, et le dit quand il n’y a rien du tout', async () => {
    const un = await rendre({ fichiers: fichiersAvec([paire('MAT1', 'h1', 'elevee')]) });
    expect(texte(un.element.querySelector('[aria-labelledby="orientation"]'))).toContain('Aucun cours faisable ici : Gestion.');
    expect(un.bloc('Cours spécialisés')).toContain('Aucun des 4 cours n’a d’équivalent trouvé ici.');
    TestBed.resetTestingModule();
    const rien = await rendre({ fichiers: fichiersAvec([]) });
    expect(texte(rien.element.querySelector('.vide'))).toContain('Aucun cours au choix faisable ici');
  });

  it('une lecture ratée se dit et se relance', async () => {
    const fichiers: Record<string, unknown> = { ...FICHIERS, 'data/options/EXA.json': EN_PANNE };
    const { element, cliquer, blocs } = await rendre({ fichiers });
    expect(texte(element)).toContain('le chargement a échoué');
    fichiers['data/options/EXA.json'] = OPTIONS;
    await cliquer([...element.querySelectorAll('button')].find((b) => texte(b).includes('Réessayer')));
    expect(blocs().length).toBeGreaterThan(0);
  });
});

describe('le bouton dans Correspondance', () => {
  it('annonce le nombre de cours au choix faisables et mène à leur page', async () => {
    const { bouton } = await monter(EtapeCorrespondance, { fichiers: FICHIERS, universite: 'exemple-aa', aFaireEnEchange: ['EXM1000'] });
    expect(bouton('5 cours au choix faisables ici')?.getAttribute('href')).toContain('/correspondance/au-choix');
  });

  it('ne s’affiche pas quand il n’y en a aucun', async () => {
    const { element } = await monter(EtapeCorrespondance, { fichiers: fichiersAvec([]), universite: 'exemple-aa', aFaireEnEchange: ['EXM1000'] });
    expect(texte(element)).not.toContain('au choix faisable');
  });
});
