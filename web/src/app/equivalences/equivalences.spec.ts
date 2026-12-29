import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { CoursPolyResume, Equivalent, FichierEquivalences, MotsDuCours } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE, GRILLE_LOURDE, UNIVERSITES } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { GuideService } from '../parcours/guide';
import { CLE_UNIVERSITE } from '../parcours/parcours';
import { Equivalences } from './equivalences';

const cours = (sigle: string, titre: string, reste: Partial<CoursPolyResume> = {}): CoursPolyResume => ({
  sigle, titre, credits: 3, origine: 'grille', raison: null, equivalents: 0, elevees: 0, universites: 0, pays: {}, ...reste,
});
const equivalent = (universite: string, code: string, reste: Partial<Equivalent> = {}): Equivalent => ({
  universite, code, titre: `Cours ${code}`, credits: 7.5, heures: null, niveau: 'premier-cycle', lien: 'https://exemple.test/c', avis: 'elevee', raison: `Raison ${code}.`, pourcentage: 75, ...reste,
});
const fichier = (sigle: string, equivalents: Equivalent[], pistes: Equivalent[] = []): FichierEquivalences => ({ sigle, notions: ['tri', 'graphes', 'ensembles'], equivalents, pistes });

const GRILLE_EXEMPLE = 'data/grilles/EXA/A2000-H2001/exemple.json';
/** Assez de crédits en échange pour choisir une université. */
const PRET: Depart = { aFaireEnEchange: ['EXM1000'] };
const fichiers = {
  ...FICHIERS_EXEMPLE,
  [GRILLE_EXEMPLE]: GRILLE_LOURDE,
  'data/equivalences.json': [
    cours('EXM0500', 'Cours sans équivalent'),
    cours('EXM1000', 'Sécurité d’exemple', { equivalents: 3, elevees: 2, universites: 2, pays: { AA: [1, 0], BB: [2, 1] } }),
    cours('EXM9000', 'Projet d’exemple', { raison: 'projet-ou-stage' }),
  ],
  'data/equivalences/EXM1000.json': fichier('EXM1000', [equivalent('exemple-bb', 'B1', { langues: ['fr'] }), equivalent('exemple-aa', 'A1', { trouvees: [0, 2] }), equivalent('exemple-bb', 'B2', { avis: 'moyenne', horsListe: true, trouvees: [1], moinsSur: true })]),
  'data/recherche.json': {
    EXM0500: { titre: '', notions: [['arbres binaires', 'binary trees']], accueil: [] },
    EXM1000: { titre: 'Example Security', notions: [['tri', 'sorting'], ['graphes', 'graphs'], ['ensembles', 'sets']], accueil: [['exemple-bb', 'B1', 'Arbres et réseaux', 1], ['exemple-aa', 'A1', 'Network Trees', 0]] },
  } satisfies Record<string, MotsDuCours>,
  'data/equivalences/EXM0500.json': fichier('EXM0500', [], [equivalent('exemple-aa', 'A9', { avis: 'faible' }), equivalent('exemple-bb', 'B9', { avis: 'pas-equivalent', langues: ['fr'] })]),
};

describe('Équivalences par cours', () => {
  const rendre = async (depart: Depart = {}) => {
    const ecran = await monter(Equivalences, { fichiers, ...depart });
    const liste = () => [...ecran.element.querySelectorAll('.liste a')].map(texte);
    const chercher = async (mots: string) => {
      const champ = ecran.element.querySelector<HTMLInputElement>('#recherche')!;
      champ.value = mots;
      champ.dispatchEvent(new Event('input'));
      await ecran.attendre();
    };
    return { ...ecran, liste, chercher };
  };

  it('liste les cours comparés, ceux qui ont un équivalent d’abord, et met les autres à part', async () => {
    const { liste, element } = await rendre();
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple 3 équiv.', 'EXM0500 Cours sans équivalent faibles']);
    expect(texte(element.querySelector('.non-compares'))).toBe('Cours de Poly non comparés (1) Projet ou stage EXM9000 Projet d’exemple');
  });

  it('montre une matière à la fois ; la recherche les traverse toutes', async () => {
    const deux = { ...fichiers, 'data/equivalences.json': [...fichiers['data/equivalences.json'], cours('ZZZ1000', 'Autre matière')] };
    const { liste, chercher, element, cliquer, bouton } = await rendre({ fichiers: deux });
    expect([...element.querySelectorAll('.matieres button')].map(texte)).toEqual(['EXM', 'ZZZ']);
    expect(liste()).toHaveLength(2);
    await cliquer(bouton('ZZZ'));
    expect(liste()).toEqual(['ZZZ1000 Autre matière faibles']);
    expect(texte(element.querySelector('.col-detail h2'))).toContain('EXM1000');
    await chercher('exemple');
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple 3 équiv.']);
    await cliquer(bouton('ZZZ'));
    expect(element.querySelector<HTMLInputElement>('#recherche')!.value).toBe('');
    expect(liste()).toHaveLength(1);
  });

  it('résume chaque université en une ligne, et ne montre les cases que si on les demande', async () => {
    const { element, attendre } = await rendre({ adresse: 'cours=EXM1000' });
    const blocs = [...element.querySelectorAll<HTMLDetailsElement>('.bloc > details')];
    expect(blocs.map((b) => b.open)).toEqual([false, false]);
    expect(texte(blocs[0].querySelector('summary'))).toBe('Université d’exemple BB Barbade B1 Cours B1 et 1 autre élevée');
    expect(element.querySelector('.cochable input')).toBeNull();
    element.querySelector<HTMLInputElement>('#plusieurs')!.click();
    await attendre();
    expect(element.querySelectorAll('.cochable input')).toHaveLength(2);
  });

  it('regroupe les équivalents par université, celle du meilleur en premier', async () => {
    const { element } = await rendre({ adresse: 'cours=EXM1000' });
    const cartes = [...element.querySelectorAll('.col-detail .bloc')];
    expect(cartes.map((c) => c.getAttribute('aria-label'))).toEqual(['Université d’exemple BB', 'Université d’exemple AA']);
    expect(cartes[0].querySelectorAll(':scope > details > ul > li')).toHaveLength(2);
    expect(texte(cartes[0])).toContain('7,5 crédits là-bas · Premier cycle · Donné en français');
    expect(texte(cartes[0])).toContain('Vérifie qu’il se donne pendant ton échange');
  });

  it('montre les notions trouvées avant d’ouvrir un cours, les nomme ensuite, et dit quand c’est moins sûr', async () => {
    const { element } = await rendre({ adresse: 'cours=EXM1000' });
    const [b1, b2, a1] = [...element.querySelectorAll('.col-detail .hote')];
    expect(texte(b1.querySelector('summary'))).toBe('B1 Cours B1 élevée');
    expect(b1.querySelector('app-bande, app-ligne, app-surete')).toBeNull();
    expect(texte(b2.querySelector('summary'))).toBe('B2 Cours B2 1 notion sur 3 trouvée moyenne moins sûr');
    expect(texte(b2.querySelector('app-surete'))).toContain('Lis la description');
    expect([...a1.querySelectorAll('summary i')].map((p) => p.className)).toEqual(['', '', 'a-verifier']);
    expect([...a1.querySelectorAll('app-ligne li')].map(texte)).toEqual(['tri', 'ensembles', 'graphes (à vérifier)']);
    expect(texte(a1.querySelector('app-surete'))).toBe('Les lectures et le calcul sont d’accord.');
    expect(texte(element.querySelector('.col-detail'))).not.toMatch(/%|repérée/);
  });

  it('ne garde que les cours donnés en français, dans la liste et dans le détail', async () => {
    const { liste, element, attendre, cliquer, bouton } = await rendre({ adresse: 'cours=EXM0500' });
    const cocher = async () => {
      element.querySelector<HTMLInputElement>('#francais')!.click();
      await attendre();
    };
    await cocher();
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple 1 équiv.']);
    await cliquer(element.querySelector<HTMLElement>('.liste a'));
    expect([...element.querySelectorAll('.col-detail .bloc')].map((c) => c.getAttribute('aria-label'))).toEqual(['Université d’exemple BB']);
    expect(element.querySelectorAll('.col-detail .bloc li')).toHaveLength(1);
    expect(bouton('Voir tous les équivalents')).toBeNull();
  });

  it('trouve un cours sans les accents, et le dit quand rien ne répond', async () => {
    const { liste, chercher, element } = await rendre();
    await chercher('securite exm1');
    expect(liste()).toHaveLength(1);
    await chercher('zzz');
    expect(texte(element.querySelector('.col-liste'))).toContain('Aucun cours ne répond à ces filtres');
  });

  it('trouve un cours par ce qu’il enseigne, en français ou en anglais, et dit par quoi', async () => {
    const { liste, chercher } = await rendre();
    await chercher('graphe');
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple Notion : graphes 3 équiv.']);
    await chercher('sorting');
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple Notion : tri 3 équiv.']);
    // Une notion passe devant le titre d'un cours d'accueil.
    await chercher('arbres');
    expect(liste()).toEqual(['EXM0500 Cours sans équivalent Notion : arbres binaires faibles', 'EXM1000 Sécurité d’exemple B1 Arbres et réseaux, Université d’exemple BB 3 équiv.']);
  });

  it('trouve un cours de Poly par un cours d’accueil, dans le pays et la langue choisis', async () => {
    const { liste, chercher } = await rendre({ adresse: 'pays=AA' });
    await chercher('a1');
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple A1 Network Trees, Université d’exemple AA 1 équiv.']);
    await chercher('b1');
    expect(liste()).toEqual([]);
  });

  it('cherche encore par sigle et par titre si le fichier des notions manque', async () => {
    const { ['data/recherche.json']: _, ...sans } = fichiers;
    const { liste, chercher } = await rendre({ fichiers: sans });
    await chercher('securite');
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple 3 équiv.']);
    await chercher('graphe');
    expect(liste()).toEqual([]);
  });

  it('sans bonne équivalence, montre la faible de chaque université, avec son avis et sa raison', async () => {
    const { element } = await rendre({ adresse: 'cours=EXM0500' });
    expect(texte(element.querySelector('.col-detail'))).toContain('Seulement des équivalences faibles');
    const proches = [...element.querySelectorAll('.pistes li')].map(texte);
    expect(proches[0]).toContain('A9 Cours A9 faible Raison A9.');
    expect(proches[1]).toContain('B9 Cours B9 très faible Raison B9.');
    expect(element.querySelector('.pistes')?.closest('details')?.open).toBe(true);
  });

  it('replie les équivalences faibles quand il y en a de bonnes ailleurs, et suit le filtre du français', async () => {
    const proches = [equivalent('exemple-aa', 'A9', { avis: 'faible' }), equivalent('exemple-bb', 'B9', { avis: 'pas-equivalent', langues: ['fr'] })];
    const avec = { ...fichiers, 'data/equivalences/EXM1000.json': fichier('EXM1000', [equivalent('exemple-cc', 'C1', { langues: ['fr'] })], proches) };
    const { element, attendre } = await rendre({ adresse: 'cours=EXM1000', fichiers: avec });
    const bloc = () => element.querySelector('.pistes')!.closest('details')!;
    expect(bloc().open).toBe(false);
    expect(texte(bloc().querySelector('summary'))).toBe('Équivalences faibles : 2 universités');
    element.querySelector<HTMLInputElement>('#francais')!.click();
    await attendre();
    expect(texte(bloc().querySelector('summary'))).toBe('Équivalences faibles : 1 université');
  });

  it('sans bonne équivalence, tourne les faibles par pages de cinq', async () => {
    const proches = Array.from({ length: 13 }, (_, i) => equivalent(`u${i}`, `C${i}`, { avis: 'faible' }));
    const { element, cliquer } = await rendre({
      adresse: 'cours=EXM0500',
      fichiers: { ...fichiers, 'data/equivalences/EXM0500.json': fichier('EXM0500', [], proches) },
    });
    expect(element.querySelectorAll('.pistes li')).toHaveLength(5);
    await cliquer(element.querySelector<HTMLElement>('[aria-label="Suivants, universités"]'));
    expect(texte(element.querySelector('.pistes li'))).toContain('C5');
  });

  it('ne laisse pas choisir une université avant 12 crédits à faire en échange, et dit pourquoi', async () => {
    const { bouton, element } = await rendre({ adresse: 'cours=EXM1000', fichiers: { ...fichiers, [GRILLE_EXEMPLE]: GRILLE } });
    expect(bouton('Choisir cette université')).toBeNull();
    expect(texte(element.querySelector('.col-detail'))).toContain('Choisis d’abord 12 crédits à faire en échange.');
  });

  it('filtre par pays en écrivant son nom', async () => {
    const { element, attendre, liste } = await rendre();
    const champ = element.querySelector<HTMLInputElement>('#pays-equivalences')!;
    champ.value = 'aa';
    champ.dispatchEvent(new Event('input'));
    champ.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await attendre();
    expect(TestBed.inject(Router).url).toBe('/?pays=AA');
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple 1 équiv.']);
  });

  it('choisit l’université depuis une carte', async () => {
    const { cliquer, bouton } = await rendre({ adresse: 'cours=EXM1000', ...PRET });
    await cliquer(bouton('Choisir cette université : Université d’exemple BB'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-bb');
    expect(TestBed.inject(Router).url).toBe('/correspondance?cours=EXM1000');
  });

  it('si Poly n’y nomme pas ton programme, la question se pose sur sa fiche avant de choisir', async () => {
    const [aa, bb] = UNIVERSITES;
    const nommant = { ...bb, moveOn: { ...bb.moveOn, programmes: { noms: ['Génie civil'], source: aa.moveOn.places!.source } } };
    const { cliquer, bouton } = await rendre({ adresse: 'cours=EXM1000', ...PRET, fichiers: { ...fichiers, 'data/universites.json': [aa, nommant] } });
    await cliquer(bouton('Choisir cette université : Université d’exemple BB'));
    expect(TestBed.inject(GuideService).choix()).toEqual([]);
    expect(TestBed.inject(GuideService).aConfirmer()).toBe('exemple-bb');
    expect(TestBed.inject(Router).url).toBe('/universite?fiche=exemple-bb');
  });

  it('un cours hors de la grille : choisit l’université et reste ici, sans ouvrir un autre cours', async () => {
    const auChoix = {
      ...fichiers,
      'data/equivalences.json': [cours('EXM8000', 'Cours au choix d’exemple', { origine: 'choix', equivalents: 1, universites: 1, pays: { AA: [1, 0] } })],
      'data/equivalences/EXM8000.json': fichier('EXM8000', [equivalent('exemple-aa', 'A8')]),
    };
    const { cliquer, bouton } = await rendre({ adresse: 'cours=EXM8000', fichiers: auChoix, aFaireEnEchange: ['EXM1000'] });
    await cliquer(bouton('Choisir cette université : Université d’exemple AA'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-aa');
    expect(TestBed.inject(Router).url).toBe('/?cours=EXM8000');
    await cliquer(bouton('Voir l’université : Université d’exemple AA'));
    expect(TestBed.inject(Router).url).toBe('/universite?fiche=exemple-aa');
  });

  it('un cours déjà fait ne s’ouvre pas non plus dans l’étape Correspondance', async () => {
    const { cliquer, bouton } = await rendre({ adresse: 'cours=EXM1000', dejaCompletes: ['EXM1000'], aFaireEnEchange: ['EXM2000'] });
    await cliquer(bouton('Choisir cette université : Université d’exemple BB'));
    expect(TestBed.inject(Router).url).toBe('/?cours=EXM1000');
  });

  it('tourne les universités par pages de cinq, et revient au début pour un autre cours', async () => {
    const pays = Array.from({ length: 13 }, (_, i) => equivalent(`u${i}`, `C${i}`));
    const { element, cliquer } = await rendre({
      adresse: 'cours=EXM1000',
      fichiers: { ...fichiers, 'data/equivalences/EXM1000.json': fichier('EXM1000', pays) },
    });
    const noms = () => [...element.querySelectorAll('.col-detail .bloc')].map((b) => b.getAttribute('aria-label'));
    const page = () => texte(element.querySelector('app-pages p'));
    expect(noms()).toEqual(['u0', 'u1', 'u2', 'u3', 'u4']);
    expect(page()).toBe('1 à 5 sur 13 universités');
    expect(element.querySelector<HTMLElement>('[aria-label="Précédents, universités"]')?.getAttribute('aria-disabled')).toBe('true');
    for (let i = 0; i < 3; i++) await cliquer(element.querySelector<HTMLElement>('[aria-label="Suivants, universités"]'));
    expect(noms()).toEqual(['u10', 'u11', 'u12']);
    expect(page()).toBe('11 à 13 sur 13 universités');
    expect(element.querySelector<HTMLElement>('[aria-label="Suivants, universités"]')?.getAttribute('aria-disabled')).toBe('true');
    const [premier, autre] = element.querySelectorAll<HTMLElement>('.liste a');
    await cliquer(autre);
    await cliquer(premier);
    expect(page()).toBe('1 à 5 sur 13 universités');
  });

  describe('plusieurs cours', () => {
    const deux = {
      ...fichiers,
      'data/equivalences.json': [
        cours('EXM1000', 'Sécurité d’exemple', { equivalents: 2, universites: 2, pays: { AA: [1, 0], BB: [1, 1] } }),
        cours('EXM2000', 'Réseaux d’exemple', { equivalents: 1, universites: 1, pays: { BB: [1, 0] } }),
      ],
      'data/equivalences/EXM1000.json': fichier('EXM1000', [equivalent('exemple-aa', 'A1'), equivalent('exemple-bb', 'B1')]),
      'data/equivalences/EXM2000.json': fichier('EXM2000', [equivalent('exemple-bb', 'B2')], [equivalent('exemple-aa', 'A9', { avis: 'faible' })]),
    };
    const ouvrir = async (depart: Depart = {}) => {
      const ecran = await rendre({ fichiers: deux, ...depart });
      const cocher = async (sigle: string) => {
        const plusieurs = ecran.element.querySelector<HTMLInputElement>('#plusieurs')!;
        if (!plusieurs.checked) plusieurs.click();
        await ecran.attendre();
        [...ecran.element.querySelectorAll('.cochable')].find((li) => texte(li).includes(sigle))!.querySelector('input')!.click();
        await ecran.attendre();
      };
      const universites = () => [...ecran.element.querySelectorAll('.universites > li')].map((li) => texte(li.querySelector('.tete')));
      return { ...ecran, cocher, universites, adresse: () => TestBed.inject(Router).url, barre: () => texte(ecran.element.querySelector('app-suite')) };
    };

    it('cocher deux cours classe les universités qui les donnent, et l’adresse les garde', async () => {
      const { cocher, universites, adresse, barre, element, cliquer, bouton } = await ouvrir();
      expect(element.querySelector('app-suite')).toBeNull();
      await cocher('EXM2000');
      expect(texte(element.querySelector('.col-detail h2'))).toContain('EXM2000');
      expect(barre()).toContain('1 cours : coches-en un autre');
      expect(bouton('Voir où les faire')).toHaveProperty('disabled', true);
      await cocher('EXM1000');
      expect(adresse()).toBe('/?avec=EXM2000,EXM1000');
      expect(texte(element.querySelector('.reponse'))).toBe('Les 2 se font ensemble dans 1 université.');
      expect(universites()).toEqual(['Université d’exemple BB Barbade 2 sur 2', 'Université d’exemple AA AA 1 sur 2 sans EXM2000']);
      expect([...element.querySelectorAll('.universites > li:last-child .ligne > li')].map((li) => li.classList.contains('plein'))).toEqual([false, true]);
      await cliquer(bouton('Voir où les faire'));
      expect(adresse()).toBe('/?avec=EXM2000,EXM1000&voir=1');
      expect(document.activeElement).toBe(element.querySelector('app-plusieurs h2'));
      expect(element.querySelector('.deux')?.getAttribute('data-vue')).toBe('detail');
      await cliquer(element.querySelector<HTMLElement>('[aria-label="Retirer EXM2000"]'));
      expect(texte(element.querySelector('.col-detail h2'))).toContain('EXM1000');
    });

    it('commence la demande avec les cours cochés : la grille d’abord, ou le profil s’il manque', async () => {
      const avec = await ouvrir({ adresse: 'avec=EXM1000,EXM2000' });
      await avec.cliquer(avec.bouton('Commencer avec ces cours'));
      expect(avec.adresse()).toBe('/grille');
      expect(TestBed.inject(GuideService).prevus()).toEqual(['EXM1000', 'EXM2000']);
      TestBed.resetTestingModule();
      const sans = await ouvrir({ adresse: 'avec=EXM1000,EXM2000', profil: false });
      await sans.cliquer(sans.bouton('Commencer avec ces cours'));
      expect(sans.adresse()).toBe('/profil');
      expect(TestBed.inject(MessagesService).courant()?.texte).toContain('tes 2 cours y seront cochés');
      TestBed.resetTestingModule();
      const suite = await ouvrir({ adresse: 'avec=EXM1000,EXM2000', ...PRET });
      expect(suite.bouton('Ajouter à mon échange')).not.toBeNull();
    });

    it('un cours ouvert seul ramène aux cours cochés', async () => {
      const { element, bouton, cliquer, universites } = await ouvrir({ adresse: 'avec=EXM1000,EXM2000,EXM9999&cours=EXM1000' });
      expect(texte(element.querySelector('.col-detail h2'))).toContain('EXM1000');
      await cliquer(element.querySelector<HTMLElement>('.ensemble'));
      expect(universites()).toHaveLength(2);
      expect(bouton('Décocher')).toBeNull();
      expect(bouton('Commencer avec ces cours')).not.toBeNull();
    });

    it('suit les filtres, et choisit une université', async () => {
      const { universites, cliquer, bouton, adresse, element } = await ouvrir({ adresse: 'avec=EXM1000,EXM2000&pays=AA', ...PRET });
      expect(universites()).toEqual(['Université d’exemple AA AA 1 sur 2 sans EXM2000']);
      expect(texte(element.querySelector('.reponse'))).toBe('Aucune université ne les a tous : au mieux 1 sur 2, dans 1 université.');
      await cliquer(bouton('Choisir : Université d’exemple AA'));
      expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-aa');
      expect(adresse()).toBe('/correspondance?cours=EXM1000');
    });
  });
});
