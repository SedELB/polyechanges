import { TestBed } from '@angular/core/testing';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE_LOURDE, UNIVERSITES } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { EN_PANNE, FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { GuideService } from '../parcours/guide';
import { CLE_UNIVERSITE } from '../parcours/parcours';
import { EtapeUniversite } from './universite';

/** Les universités d'exemple, la première placée sur le globe. */
const universites: Universite[] = [
  { ...UNIVERSITES[0], pays: 'KR', coordonnees: { lat: 37.5, lng: 127, source: UNIVERSITES[0].moveOn.places!.source } },
  UNIVERSITES[1],
];

const GRILLE_EXEMPLE = 'data/grilles/EXA/A2000-H2001/exemple.json';

describe('EtapeUniversite', () => {
  const base = { ...FICHIERS_EXEMPLE, [GRILLE_EXEMPLE]: GRILLE_LOURDE, 'data/universites.json': universites };
  async function rendre(depart: Depart = {}) {
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: base, ...depart });
    const champ = (id: string) => m.element.querySelector<HTMLInputElement>(`#${id}`)!;
    return {
      ...m,
      champ,
      lignes: () => [...m.element.querySelectorAll('.col-liste .liste a')].map(texte),
      /** Écrit dans une liste à taper et prend la première réponse. */
      filtrer: async (id: string, mots: string) => {
        champ(id).value = mots;
        champ(id).dispatchEvent(new Event('input'));
        await m.attendre();
        const proposes = [...m.element.querySelectorAll(`#${id}-liste li`)].map(texte);
        champ(id).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await m.attendre();
        return proposes;
      },
    };
  }

  it('attend 12 crédits à faire en échange, et dit combien il en manque', async () => {
    const { element } = await rendre({ fichiers: { ...base, [GRILLE_EXEMPLE]: FICHIERS_EXEMPLE[GRILLE_EXEMPLE] } });
    expect(texte(element.querySelector('.vide'))).toContain('Choisis d’abord 12 crédits à faire en échange');
    expect(texte(element.querySelector('.vide'))).toContain('Il t’en manque 9.');
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/grille');
    expect(element.querySelector('app-globe')).toBeNull();
    expect(element.querySelector('app-suite')).toBeNull();
    TestBed.resetTestingModule();
    const sansProfil = await rendre({ profil: false });
    expect(sansProfil.element.querySelector('.vide a')?.getAttribute('href')).toContain('/profil');
  });

  it('filtre par pays en écrivant son nom français, sans accents', async () => {
    const { lignes, filtrer, champ, element } = await rendre();
    expect(lignes()).toHaveLength(2);
    expect(await filtrer('pays', 'coree')).toEqual(['Corée du Sud 1 université']);
    expect(champ('pays').value).toBe('Corée du Sud');
    expect(lignes()).toHaveLength(1);
    expect(texte(element.querySelector('#titre-liste'))).toBe('1 université');
  });

  it('retrouve le pays dans l’adresse, et le garde quand une fiche s’ouvre', async () => {
    const { element, cliquer, champ, lignes } = await rendre({ adresse: 'pays=KR' });
    expect(champ('pays').value).toBe('Corée du Sud');
    await cliquer(element.querySelector<HTMLElement>('.liste a'));
    expect(element.querySelector('.fiche')).not.toBeNull();
    expect(lignes()).toHaveLength(1);
  });

  it('ignore un pays inconnu dans l’adresse', async () => {
    expect((await rendre({ adresse: 'pays=XX' })).lignes()).toHaveLength(2);
  });

  it('dit dans la liste quelle université n’est pas sur le globe', async () => {
    const { lignes } = await rendre();
    expect(lignes().find((l) => l.includes('AA'))).not.toContain('pas sur le globe');
    expect(lignes().find((l) => l.includes('BB'))).toContain('pas sur le globe');
  });

  const fichiers = {
    ...base,
    'data/couverture.json': {
      'exemple-aa': { cours: 0, sigles: [], raison: 'Raison d’exemple.' },
      'exemple-bb': { cours: 9, sigles: ['EXM1000', 'EXM2000', 'HORS9999'] },
    },
  };

  it('classe les universités par nombre de cours équivalents', async () => {
    const { lignes } = await rendre({ fichiers });
    expect(lignes()[0]).toContain('BB');
    expect(lignes()[0]).toContain('1 équivalent sur 1');
    expect(lignes()[1]).toContain('sans cours');
  });

  it('dit, cours par cours, ce qui a une bonne équivalence dans l’université ouverte', async () => {
    const { element } = await rendre({ fichiers, aFaireEnEchange: ['EXM1000', 'EXM3000'], adresse: 'fiche=exemple-bb' });
    const bloc = element.querySelector('.fiche section');
    expect(texte(bloc)).toContain('Tes cours à faire en échange 1 sur 2 a une bonne équivalence ici.');
    expect([...bloc!.querySelectorAll('li')].map(texte)).toEqual(['EXM1000 bonne équivalence', 'EXM3000 faible']);
  });

  it('filtre par cours à écrire : seulement ceux qui ont une bonne équivalence quelque part, l’échange d’abord', async () => {
    const { lignes, filtrer, element, cliquer } = await rendre({ fichiers, aFaireEnEchange: ['EXM2000'] });
    expect(await filtrer('cours', 'exm')).toEqual(['EXM2000 Cours d’exemple 2 en échange', 'EXM1000 Cours d’exemple 1']);
    expect(lignes()).toHaveLength(1);
    expect(lignes()[0]).toContain('BB');
    await cliquer(element.querySelector<HTMLElement>('button[aria-label="Effacer : Équivalent de"]'));
    expect(lignes()).toHaveLength(2);
  });

  it('tourne les universités par pages de cinq, et s’ouvre à la page de celle qu’on regarde', async () => {
    const beaucoup = Array.from({ length: 30 }, (_, i) => ({ ...UNIVERSITES[0], id: `u${i}`, nom: `Université ${String(i).padStart(2, '0')}` }));
    const { lignes, element, cliquer, filtrer } = await rendre({ fichiers: { ...base, 'data/universites.json': beaucoup }, adresse: 'fiche=u26' });
    const page = () => texte(element.querySelector('app-pages p'));
    expect(lignes()).toHaveLength(5);
    expect(page()).toBe('26 à 30 sur 30 universités');
    await cliquer(element.querySelector<HTMLElement>('[aria-label="Précédents, universités"]'));
    expect(page()).toBe('21 à 25 sur 30 universités');
    expect(lignes()[0]).toContain('Université 20');
    await filtrer('pays', UNIVERSITES[0].pays);
    expect(lignes()).toHaveLength(5);
  });

  it('dit pourquoi les cours d’une université manquent', async () => {
    const { element } = await rendre({ fichiers, adresse: 'fiche=exemple-aa' });
    expect(texte(element.querySelector('.fiche section'))).toContain('Raison d’exemple.');
  });

  it('ouvre la fiche par l’adresse, « Non disponible » pour ce que MoveOn ne dit pas', async () => {
    const { element } = await rendre({ adresse: 'fiche=exemple-bb' });
    expect(texte(element.querySelector('.fiche h2'))).toBe('Université d’exemple BB');
    expect(element.querySelectorAll('.fiche dd.non-disponible')).toHaveLength(5);
    expect(element.querySelector('.liste a[aria-current="true"]')?.textContent).toContain('BB');
  });

  it('sans fiche ouverte, invite à en ouvrir une', async () => {
    const { element } = await rendre();
    expect(element.querySelector('.fiche')).toBeNull();
    expect(texte(element.querySelector('.col-detail .vide'))).toContain('Choisis dans la liste ou sur le globe');
    expect(texte(element.querySelector('app-suite'))).toContain('Aucun choix encore');
    expect(texte(element.querySelector('h1'))).toBe('Choisis ton 1er choix');
    expect([...element.querySelectorAll('app-mes-choix li')].map(texte)).toEqual(['1er À choisir maintenant', '2e Ensuite', '3e Ensuite']);
  });

  it('retire l’université choisie, et « Annuler » la remet', async () => {
    const { element, cliquer, attendre, bouton } = await rendre({ universite: 'exemple-aa' });
    expect(texte(element.querySelector('.fiche h2'))).toBe('Université d’exemple AA');
    expect(texte(element.querySelector('.fiche .texte-moveon'))).toBe('Texte d’exemple');
    const source = [...element.querySelectorAll('.fiche app-source a')].find((a) => texte(a).startsWith('Répertoire MoveOn de Poly'));
    expect(source?.getAttribute('href')).toBe('https://example.org/exemple');
    expect(element.querySelector('app-suite a.principal')?.getAttribute('href')).toContain('/correspondance');
    await cliquer(bouton('Retirer de mes choix'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBeNull();
    TestBed.inject(MessagesService).annuler();
    await attendre();
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-aa');
  });

  it('trois choix faits : une quatrième prend la place de l’un d’eux, ou se regarde sans compter', async () => {
    const quatre = [...universites, { ...UNIVERSITES[1], id: 'u3', nom: 'Trois' }, { ...UNIVERSITES[1], id: 'u4', nom: 'Quatre' }];
    const { element, cliquer, bouton } = await rendre({
      fichiers: { ...base, 'data/universites.json': quatre },
      universite: 'exemple-aa',
      ailleurs: { 'exemple-aa': {}, 'exemple-bb': {}, u3: {} },
      adresse: 'fiche=u4',
    });
    const places = () => [...element.querySelectorAll('app-mes-choix li strong')].map(texte);
    expect(places()).toEqual(['Université d’exemple AA', 'Université d’exemple BB', 'Trois']);
    expect(texte(element.querySelector('.remplacer'))).toContain('elle n’ira pas dans ta demande');
    await cliquer(bouton('2e Université d’exemple BB'));
    expect(places()).toEqual(['Université d’exemple AA', 'Quatre', 'Trois']);
    await cliquer(element.querySelector<HTMLElement>('[aria-label="Passer avant : Quatre"]'));
    expect(places()).toEqual(['Quatre', 'Université d’exemple AA', 'Trois']);
  });

  describe('la liste des programmes de Poly', () => {
    const { source } = UNIVERSITES[0].moveOn.places!;
    /** La première université, avec les programmes que Poly y nomme. */
    const nommant = (...noms: string[]): Universite[] => [{ ...universites[0], moveOn: { ...universites[0].moveOn, programmes: { noms, source } } }, universites[1]];
    const ouvrir = (liste: Universite[], depart: Depart = {}) => rendre({ fichiers: { ...base, 'data/universites.json': liste }, adresse: 'fiche=exemple-aa', ...depart });
    const choix = () => TestBed.inject(GuideService).choix();

    it('se lit dans la fiche, en premier, avec le titre de Poly', async () => {
      const { element } = await ouvrir(nommant('Génie civil', 'Génie des mines', 'Génie informatique'));
      expect(texte(element.querySelector('.fiche dt'))).toBe('Programmes de génie offerts (à titre indicatif)');
      expect(texte(element.querySelector('.fiche dd'))).toBe('Génie civil, des mines et informatique');
    });

    it('sans ton programme, « Choisir » pose la question avant de choisir', async () => {
      const { element, cliquer, bouton } = await ouvrir(nommant('Génie civil', 'Génie informatique'));
      await cliquer(bouton('En faire mon 1er choix'));
      expect(choix()).toEqual([]);
      expect(texte(element.querySelector('.question h3'))).toBe('Le programme d’exemple A n’est pas dans la liste de Poly');
      expect(texte(element.querySelector('.question p'))).toBe('Elle nomme le génie informatique. Cette liste est indicative : demande à Poly avant de bâtir ton plan ici.');
      expect(document.activeElement).toBe(element.querySelector('.question h3'));
      expect(bouton('En faire mon 1er choix')).toBeNull();
      await cliquer(bouton('Choisir quand même'));
      expect(choix()).toEqual(['exemple-aa']);
      expect(element.querySelector('.question')).toBeNull();
      expect(texte(element.querySelector('.fiche .actions'))).toContain('Ton 1er choix');
    });

    it('« Annuler » ne choisit rien, et rend le focus au bouton', async () => {
      const { element, cliquer, bouton } = await ouvrir(nommant('Génie civil'));
      await cliquer(bouton('En faire mon 1er choix'));
      expect(texte(element.querySelector('.question p'))).not.toContain('informatique');
      await cliquer(bouton('Annuler'));
      expect(choix()).toEqual([]);
      expect(document.activeElement).toBe(bouton('En faire mon 1er choix'));
    });

    it('la question ne suit pas sur une autre fiche', async () => {
      const { element, cliquer, bouton } = await ouvrir(nommant('Génie civil'));
      await cliquer(bouton('En faire mon 1er choix'));
      const [aa, bb] = ['AA', 'BB'].map((nom) => [...element.querySelectorAll<HTMLElement>('.col-liste .liste a')].find((a) => texte(a).includes(nom)));
      await cliquer(bb);
      expect(element.querySelector('.question')).toBeNull();
      await cliquer(aa);
      expect(element.querySelector('.question')).toBeNull();
    });

    it('avec ton programme, ou sans liste chez Poly, on choisit d’un clic', async () => {
      const nomme = await ouvrir(nommant('Programme d’exemple A'));
      await nomme.cliquer(nomme.bouton('En faire mon 1er choix'));
      expect(choix()).toEqual(['exemple-aa']);
      TestBed.resetTestingModule();
      const sansListe = await ouvrir(universites);
      await sansListe.cliquer(sansListe.bouton('En faire mon 1er choix'));
      expect(choix()).toEqual(['exemple-aa']);
    });

    it('pose aussi la question avant de remplacer un des trois choix', async () => {
      const [aa, bb] = nommant('Génie civil');
      const quatre = [aa, bb, { ...bb, id: 'u3', nom: 'Trois' }, { ...bb, id: 'u4', nom: 'Quatre' }];
      const { cliquer, bouton } = await ouvrir(quatre, { universite: 'exemple-bb', ailleurs: { 'exemple-bb': {}, u3: {}, u4: {} } });
      await cliquer(bouton('2e Trois'));
      expect(choix()).toEqual(['exemple-bb', 'u3', 'u4']);
      await cliquer(bouton('Annuler'));
      expect(document.activeElement).toBe(bouton('2e Trois'));
      await cliquer(bouton('2e Trois'));
      await cliquer(bouton('Choisir quand même'));
      expect(choix()).toEqual(['exemple-bb', 'exemple-aa', 'u4']);
    });
  });

  describe('une université sans cours sur le site', () => {
    const lieu = (lat: number, lng: number) => ({ lat, lng, source: UNIVERSITES[0].moveOn.places!.source });
    const placees: Universite[] = [
      { ...UNIVERSITES[0], pays: 'KR', coordonnees: lieu(37.5, 127) },
      { ...UNIVERSITES[1], coordonnees: lieu(35.7, 139.7) },
      { ...UNIVERSITES[1], id: 'pres', nom: 'Tout près', coordonnees: lieu(37.51, 127.01) },
      { ...UNIVERSITES[1], id: 'sans-equivalent', nom: 'Sans équivalent', coordonnees: lieu(37.5, 127) },
      { ...UNIVERSITES[1], id: 'loin', nom: 'Loin', coordonnees: lieu(48.8, 2.3) },
      { ...UNIVERSITES[1], id: 'plus-loin', nom: 'Plus loin', coordonnees: lieu(-33, -70) },
      { ...UNIVERSITES[1], id: 'nulle-part', nom: 'Nulle part' },
    ];
    const lue = { cours: 9, sigles: ['EXM1000'] };
    const couverture = { ...fichiers['data/couverture.json'], 'exemple-bb': lue, pres: lue, 'sans-equivalent': { cours: 9, sigles: [] }, loin: lue, 'plus-loin': lue, 'nulle-part': lue };
    const ouvrir = (depart: Depart = {}) => rendre({ fichiers: { ...base, 'data/universites.json': placees, 'data/couverture.json': couverture }, adresse: 'fiche=exemple-aa', ...depart });

    it('ne se choisit pas, et dit pourquoi', async () => {
      const { element, bouton } = await ouvrir();
      expect(bouton('En faire mon')).toBeNull();
      expect(texte(element.querySelector('.refus h3'))).toBe('Tu ne peux pas la choisir');
      expect(texte(element.querySelector('.refus'))).toContain('Il te faut 12 crédits de cours, et les siens ne sont pas sur le site.');
      expect(texte(element.querySelector('.refus'))).toContain('Raison d’exemple.');
      expect(element.querySelector('.fiche .sigles')).toBeNull();
    });

    it('mène aux trois plus proches où tu as tes 12 crédits', async () => {
      const { element, cliquer } = await ouvrir();
      const proches = () => [...element.querySelectorAll<HTMLElement>('.proches a')];
      expect(proches().map(texte)).toEqual([
        'Tout près Barbade, à moins de 10 km 1 équivalent sur 1',
        'Université d’exemple BB Barbade, à 1 200 km 1 équivalent sur 1',
        'Loin Barbade, à 9 000 km 1 équivalent sur 1',
      ]);
      await cliquer(proches()[1]);
      expect(texte(element.querySelector('.fiche h2'))).toBe('Université d’exemple BB');
    });

    it('ne propose pas une université déjà choisie', async () => {
      const { element } = await ouvrir({ universite: 'pres' });
      expect([...element.querySelectorAll('.proches .nom')].map(texte)).toEqual(['Université d’exemple BB', 'Loin', 'Plus loin']);
    });

    it('déjà choisie, elle se retire, et le reste est expliqué', async () => {
      const { element, cliquer, bouton } = await ouvrir({ universite: 'exemple-aa' });
      expect(texte(element.querySelector('.refus h3'))).toBe('Aucun cours à choisir ici');
      await cliquer(bouton('Retirer de mes choix'));
      expect(TestBed.inject(GuideService).choix()).toEqual([]);
    });

    it('trois choix faits : elle ne prend la place d’aucun, et ne s’essaie pas', async () => {
      const { element, bouton } = await ouvrir({ universite: 'exemple-bb', ailleurs: { 'exemple-bb': {}, pres: {}, loin: {} } });
      expect(element.querySelector('.remplacer')).toBeNull();
      expect(bouton('Regarder ses cours')).toBeNull();
      expect(element.querySelector('.refus')).not.toBeNull();
    });

    it('tant qu’on ne sait pas quelles universités ont des cours, rien n’est bloqué', async () => {
      const { element, bouton } = await ouvrir({ fichiers: { ...base, 'data/universites.json': placees, 'data/couverture.json': EN_PANNE } });
      expect(element.querySelector('.refus')).toBeNull();
      expect(bouton('En faire mon 1er choix')).not.toBeNull();
    });
  });
});
